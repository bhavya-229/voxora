const BaseAdapter = require("./BaseAdapter");
const { validateAsteriskConfig } = require("./Validator");

class GenericAdapter extends BaseAdapter {
    constructor(botName) {
        super();
        this.botName = botName;
        
        // Form environment key names based on naming conventions:
        // custom-bot -> CUSTOM_BOT_PORT / CUSTOM_BOT_MODULE_URL
        const normalizedName = botName.toUpperCase().replace(/[^A-Z0-9]/g, '_');
        const portKey = `${normalizedName}_PORT`;
        const urlKey = `${normalizedName}_MODULE_URL`;
        
        const port = process.env[portKey] || 5003;
        this.moduleUrl = process.env[urlKey] || `http://${botName}:${port}`;
    }

    getModuleName() {
        return this.botName;
    }

    async validateAsteriskConfig({ ip, port }) {
        return await validateAsteriskConfig({ ip, port });
    }

    async getHealthStatus() {
        try {
            // Check health status of custom bot
            const res = await fetch(`${this.moduleUrl}/api/status`, { method: "GET" });
            return res.ok;
        } catch (err) {
            console.error(`[GenericAdapter:${this.botName}] Health check failed for ${this.moduleUrl}:`, err.message);
            return false;
        }
    }

    async handleVoiceRequest(request, res) {
        const targetUrl = `${this.moduleUrl}/api/chat`;
        console.log(`[GenericAdapter:${this.botName}] Forwarding voice request to: ${targetUrl}`);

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
                console.error(`[GenericAdapter:${this.botName}] Backend returned error status: ${response.status} - ${errBody}`);
                res.status(response.status).send(`Chatbot error: ${errBody}`);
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
            while (true) {
                const { done, value } = await reader.read();
                if (done) break;
                res.write(value);
            }
            res.end();
        } catch (err) {
            console.error(`[GenericAdapter:${this.botName}] Error proxying voice request:`, err);
            if (!res.headersSent) {
                res.status(500).json({ error: "Chatbot connection failure", details: err.message });
            } else {
                res.end();
            }
        }
    }

    async handleCallStart(callContext) {
        console.log(`[GenericAdapter:${this.botName}] Call started hook triggered: CallId=${callContext.callId}`);
    }

    async handleCallEnd(callContext) {
        console.log(`[GenericAdapter:${this.botName}] Call ended hook triggered: CallId=${callContext.callId}`);
    }
}

module.exports = GenericAdapter;
