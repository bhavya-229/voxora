const BaseAdapter = require("./BaseAdapter");
const { validateAsteriskConfig } = require("./Validator");

class BhavyAdapter extends BaseAdapter {
    constructor() {
        super();
        this.moduleUrl = process.env.BHAVY_MODULE_URL || "http://bhavy-chatbot:5001";
    }

    getModuleName() {
        return "bhavy";
    }

    async validateAsteriskConfig({ ip, port }) {
        return await validateAsteriskConfig({ ip, port });
    }

    async getHealthStatus() {
        try {
            // A simple GET to the root. If it responds (even with 404), it is reachable.
            await fetch(this.moduleUrl, { method: "GET" });
            return true;
        } catch (err) {
            console.error(`[BhavyAdapter] Health check failed for ${this.moduleUrl}:`, err.message);
            return false;
        }
    }

    async handleVoiceRequest(request, res) {
        const targetUrl = `${this.moduleUrl}/api/chat`;
        console.log(`[BhavyAdapter] Forwarding voice request to Bhavy backend: ${targetUrl}`);

        try {
            const provider = process.env.BHAVY_PROVIDER || "mock";
            const response = await fetch(targetUrl, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({
                    text: request.text,
                    provider: provider,
                    callId: request.callId,
                    variables: request.variables,
                    isOutbound: request.isOutbound
                })
            });

            if (!response.ok) {
                const errBody = await response.text().catch(() => "");
                console.error(`[BhavyAdapter] Backend returned error status: ${response.status} - ${errBody}`);
                res.status(response.status).send(`Bhavy chatbot error: ${errBody}`);
                return;
            }

            const data = await response.json();
            const responseText = data.text || "";

            // Set SSE Headers for Gateway compatibility
            res.setHeader("Content-Type", "text/event-stream");
            res.setHeader("Cache-Control", "no-cache, no-transform");
            res.setHeader("Connection", "keep-alive");
            res.setHeader("X-Accel-Buffering", "no");
            res.flushHeaders();

            // Split the response text into sentences for streaming compatibility
            // Splits on standard punctuation (. ? !) as well as Hindi/Gujarati markers (। 。)
            const sentences = responseText.match(/[^.!?。।]+[.!?。।]*/g) || [responseText];

            for (const sentence of sentences) {
                const cleanSentence = sentence.trim();
                if (!cleanSentence) continue;

                // Emulate  SSE sentence event format
                res.write(`event: sentence\ndata: ${JSON.stringify({ 
                    text: cleanSentence, 
                    languageCode: request.languageCode || "en-IN" 
                })}\n\n`);
            }

            // Emulate done event format
            res.write(`event: done\ndata: ${JSON.stringify({ fullText: responseText })}\n\n`);
            res.end();

        } catch (err) {
            console.error("[BhavyAdapter] Error translating voice request:", err);
            if (!res.headersSent) {
                res.status(500).json({ error: "Bhavy chatbot connection failure", details: err.message });
            } else {
                res.end();
            }
        }
    }

    async handleCallStart(callContext) {
        console.log(`[BhavyAdapter] Call started hook triggered: CallId=${callContext.callId}`);
    }

    async handleCallEnd(callContext) {
        console.log(`[BhavyAdapter] Call ended hook triggered: CallId=${callContext.callId}`);
    }
}

module.exports = BhavyAdapter;
