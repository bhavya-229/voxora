const BaseAdapter = require("./BaseAdapter");
const { validateAsteriskConfig } = require("./Validator");

class Adapter extends BaseAdapter {
    constructor() {
        super();
        this.moduleUrl = process.env._MODULE_URL || "http://chatbot:5005";
    }

    getModuleName() {
        return "";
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
            console.error(`[Adapter] Health check failed for ${this.moduleUrl}:`, err.message);
            return false;
        }
    }

    async handleVoiceRequest(request, res) {
        const targetUrl = `${this.moduleUrl}/api/chat`;
        console.log(`[Adapter] Forwarding voice request to  chatbot: ${targetUrl}`);

        try {
            const response = await fetch(targetUrl, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify(request)
            });

            if (!response.ok) {
                const errBody = await response.text().catch(() => "");
                console.error(`[Adapter] Backend returned error status: ${response.status} - ${errBody}`);
                res.status(response.status).send(` chatbot error: ${errBody}`);
                return;
            }

            // Set SSE Headers
            res.setHeader("Content-Type", "text/event-stream");
            res.setHeader("Cache-Control", "no-cache, no-transform");
            res.setHeader("Connection", "keep-alive");
            res.setHeader("X-Accel-Buffering", "no");
            res.flushHeaders();

            // Pipe stream
            const reader = response.body.getReader();
            const decoder = new TextDecoder();

            while (true) {
                const { done, value } = await reader.read();
                if (done) break;
                res.write(value);
            }
            res.end();
        } catch (err) {
            console.error("[Adapter] Error proxying voice request:", err);
            if (!res.headersSent) {
                res.status(500).json({ error: " chatbot connection failure", details: err.message });
            } else {
                res.end();
            }
        }
    }

    async handleCallStart(callContext) {
        console.log(`[Adapter] Call started hook triggered: CallId=${callContext.callId}`);
    }

    async handleCallEnd(callContext) {
        console.log(`[Adapter] Call ended hook triggered: CallId=${callContext.callId}`);
    }
}

module.exports = Adapter;
