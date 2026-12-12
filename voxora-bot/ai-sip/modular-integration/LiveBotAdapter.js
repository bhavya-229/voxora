const BaseAdapter = require("./BaseAdapter");
const { validateAsteriskConfig } = require("./Validator");

class LiveBotAdapter extends BaseAdapter {
    constructor() {
        super();
        this.moduleUrl = process.env.LIVEBOT_MODULE_URL || "http://host.docker.internal:3001";
        this.agentId = process.env.AGENT_ID || "";
        this.sessionsMap = new Map(); // maps callId -> livebot sessionId
    }

    getModuleName() {
        return "livebot";
    }

    async validateAsteriskConfig({ ip, port }) {
        return await validateAsteriskConfig({ ip, port });
    }

    async getHealthStatus() {
        try {
            // Verify LiveBot backend is reachable by checking the agent initialization endpoint
            const res = await fetch(`${this.moduleUrl}/api/public/agents/${this.agentId}/init`, { method: "GET" });
            return res.ok;
        } catch (err) {
            console.error(`[LiveBotAdapter] Health check failed for agent ${this.agentId} at ${this.moduleUrl}:`, err.message);
            return false;
        }
    }

    async handleCallStart(callContext) {
        const callId = callContext.callId;
        const callerUri = callContext.callerUri || "Unknown";
        const dynamicAgentId = callContext.variables?.target_agent_id || this.agentId;
        console.log(`[LiveBotAdapter] Call started: CallId=${callId}, Caller=${callerUri}, TargetAgent=${dynamicAgentId}`);

        try {
            // Create a ChatSession on the LiveBot backend
            const response = await fetch(`${this.moduleUrl}/api/public/chat/sessions`, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({
                    agent_id: dynamicAgentId,
                    channel: "voice",
                    user_identifier: callerUri
                })
            });

            if (!response.ok) {
                throw new Error(`Failed to create LiveBot session. Status: ${response.status}`);
            }

            const data = await response.json();
            if (data && data.id) {
                this.sessionsMap.set(callId, data.id);
                console.log(`[LiveBotAdapter] Mapped Call ID ${callId} to LiveBot Session ID ${data.id}`);
            }
        } catch (err) {
            console.error("[LiveBotAdapter] Error creating LiveBot session on call start:", err.message);
        }
    }

    async handleCallEnd(callContext) {
        const callId = callContext.callId;
        console.log(`[LiveBotAdapter] Call ended: CallId=${callId}`);
        this.sessionsMap.delete(callId);
    }

    async handleVoiceRequest(request, res) {
        const { callId, text } = request;
        console.log(`[LiveBotAdapter] VOICE REQUEST - CallId=${callId} | Input Speech Text: "${text}"`);

        let sessionId = this.sessionsMap.get(callId);

        // Fallback session creation if mapping is missing
        if (!sessionId) {
            console.warn(`[LiveBotAdapter] Session ID not found for callId ${callId}. Creating new session on-the-fly...`);
            try {
                const dynamicAgentId = request.variables?.target_agent_id || this.agentId;
                const response = await fetch(`${this.moduleUrl}/api/public/chat/sessions`, {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/json"
                    },
                    body: JSON.stringify({
                        agent_id: dynamicAgentId,
                        channel: "voice",
                        user_identifier: request.callerUri || "Unknown"
                    })
                });
                if (response.ok) {
                    const data = await response.json();
                    if (data && data.id) {
                        sessionId = data.id;
                        this.sessionsMap.set(callId, sessionId);
                        console.log(`[LiveBotAdapter] On-the-fly session mapping successful. SessionId=${sessionId}`);
                    }
                } else {
                    console.error(`[LiveBotAdapter] On-the-fly session creation failed with status: ${response.status}`);
                }
            } catch (err) {
                console.error("[LiveBotAdapter] On-the-fly session creation failed with error:", err.message);
            }
        }

        if (!sessionId) {
            console.error(`[LiveBotAdapter] Failed to resolve conversation session for callId ${callId}. Cannot forward message.`);
            res.status(500).json({ error: "Failed to map/create conversation session" });
            return;
        }

        try {
            // Forward message to LiveBot backend (saveMessage endpoint running the flow engine)
            const targetUrl = `${this.moduleUrl}/api/public/chat/sessions/${sessionId}/messages`;
            const dynamicAgentId = request.variables?.target_agent_id || this.agentId;
            console.log(`[LiveBotAdapter] Forwarding message to LiveBot agent "${dynamicAgentId}" at: ${targetUrl}`);
            
            const response = await fetch(targetUrl, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({
                    role: "user",
                    content: text
                })
            });

            if (!response.ok) {
                const errBody = await response.text().catch(() => "");
                console.error(`[LiveBotAdapter] LiveBot backend returned failure: ${response.status} - ${errBody}`);
                res.status(response.status).send(`LiveBot chatbot error: ${errBody}`);
                return;
            }

            const data = await response.json();

            // Set SSE Headers
            res.setHeader("Content-Type", "text/event-stream");
            res.setHeader("Cache-Control", "no-cache, no-transform");
            res.setHeader("Connection", "keep-alive");
            res.setHeader("X-Accel-Buffering", "no");
            res.flushHeaders();

            // Handle call transfer
            if (data.liveChatRedirect) {
                console.log(`[LiveBotAdapter] Intercepted human transfer request for callId=${callId}`);
                res.write(`event: sentence\ndata: ${JSON.stringify({ 
                    text: "[TRANSFER]", 
                    languageCode: request.languageCode || "en-IN" 
                })}\n\n`);
                res.write(`event: done\ndata: ${JSON.stringify({ fullText: "[TRANSFER]" })}\n\n`);
                res.end();
                return;
            }

            // Extract responses
            const botMessages = data.botMessages || [];
            const responseText = botMessages
                .filter(msg => msg.role === "bot" || msg.role === "system")
                .map(msg => msg.content)
                .join(" ");

            console.log(`[LiveBotAdapter] BOT RESPONSE - CallId=${callId} | Reply: "${responseText}"`);

            // Split sentences for streaming playout compatibility
            const sentences = responseText.match(/[^.!?。।]+[.!?。।]*/g) || [responseText];

            for (const sentence of sentences) {
                const cleanSentence = sentence.trim();
                if (!cleanSentence) continue;

                console.log(`[LiveBotAdapter] Streaming response sentence: "${cleanSentence}"`);
                res.write(`event: sentence\ndata: ${JSON.stringify({ 
                    text: cleanSentence, 
                    languageCode: request.languageCode || "en-IN" 
                })}\n\n`);
            }

            res.write(`event: done\ndata: ${JSON.stringify({ fullText: responseText })}\n\n`);
            res.end();

        } catch (err) {
            console.error("[LiveBotAdapter] Error proxying voice request to LiveBot:", err);
            if (!res.headersSent) {
                res.status(500).json({ error: "LiveBot connection failure", details: err.message });
            } else {
                res.end();
            }
        }
    }
}

module.exports = LiveBotAdapter;
