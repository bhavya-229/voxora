const express = require("express");
const cors = require("cors");
const bodyParser = require("body-parser");
const redis = require("redis");


const AIAdapter = require("./AIAdapter");
const BhavyAdapter = require("./BhavyAdapter");
const GenericAdapter = require("./GenericAdapter");
const LiveBotAdapter = require("./LiveBotAdapter");

const app = express();
app.use(cors());
app.use(bodyParser.json());

const PORT = process.env.PORT || 5006;
const ACTIVE_AI_MODULE = (process.env.ACTIVE_AI_MODULE || "").toLowerCase();

const ASTERISK_SERVER_IP = process.env.ASTERISK_SERVER_IP || "asterisk";
const ASTERISK_SERVER_PORT = process.env.ASTERISK_SERVER_PORT || "8088";
const REDIS_URL = process.env.REDIS_URL || "redis://redis:6379";

// Instantiate adapters
const adapters = {
    default: new AIAdapter(),
    bhavy: new BhavyAdapter(),
    livebot: new LiveBotAdapter()
};

// Select active adapter
let activeAdapter = adapters[ACTIVE_AI_MODULE];
if (!activeAdapter) {
    console.log(`[MODULE-ROUTER] Active chatbot "${ACTIVE_AI_MODULE}" is not hardcoded (/bhavy). Falling back to dynamically instantiating GenericAdapter...`);
    activeAdapter = new GenericAdapter(ACTIVE_AI_MODULE);
}

console.log(`[MODULE-ROUTER] Active AI Module selected: "${activeAdapter.getModuleName().toUpperCase()}"`);

// 1. Redis Subscriber for lifecycle call hooks
let redisSubscriber;
if (REDIS_URL) {
    redisSubscriber = redis.createClient({ url: REDIS_URL });
    redisSubscriber.on("error", (err) => {
        console.error("[MODULE-ROUTER] Redis client error:", err.message);
    });

    redisSubscriber.connect()
        .then(() => {
            console.log(`[MODULE-ROUTER] Connected to Redis at ${REDIS_URL} for call hooks`);
            redisSubscriber.subscribe("telephony_events", (message) => {
                try {
                    const { type, data } = JSON.parse(message);
                    if (type === "call_started") {
                        activeAdapter.handleCallStart(data).catch(err => {
                            console.error("[MODULE-ROUTER] Error in handleCallStart hook:", err.message);
                        });
                    } else if (type === "call_ended") {
                        activeAdapter.handleCallEnd(data).catch(err => {
                            console.error("[MODULE-ROUTER] Error in handleCallEnd hook:", err.message);
                        });
                    }
                } catch (err) {
                    console.error("[MODULE-ROUTER] Failed to parse Redis message:", err.message);
                }
            }).catch(err => {
                console.error("[MODULE-ROUTER] Failed to subscribe to Redis channel:", err.message);
            });
        })
        .catch(err => {
            console.warn(`[MODULE-ROUTER] Redis connection failed (${err.message}). Call lifecycle hooks will not trigger.`);
        });
}

// 2. REST Endpoints
// a. Main voice request router endpoint
app.post("/api/chat", async (req, res) => {
    const { callId, text } = req.body;
    console.log(`[MODULE-ROUTER] Received voice request for Call ID: ${callId || "unknown"} - Text: "${text || ""}"`);

    // Verify active chatbot health before forwarding to prevent silent failures
    const isModuleHealthy = await activeAdapter.getHealthStatus();
    if (!isModuleHealthy) {
        const errorMsg = `[MODULE-ROUTER] ERROR: Selected module "${ACTIVE_AI_MODULE}" chatbot backend is down or unreachable.`;
        console.error(errorMsg);
        return res.status(503).json({
            error: "Service Unavailable",
            message: `The active AI chatbot module (${ACTIVE_AI_MODULE}) is currently unreachable. Check backend container status.`,
            active_module: ACTIVE_AI_MODULE
        });
    }

    try {
        await activeAdapter.handleVoiceRequest(req.body, res);
    } catch (err) {
        console.error(`[MODULE-ROUTER] Exception handling voice request for module "${ACTIVE_AI_MODULE}":`, err);
        if (!res.headersSent) {
            res.status(500).json({ error: "Internal router error", details: err.message });
        }
    }
});

// b. Health endpoint executing Asterisk connectivity and active chatbot checks
app.get("/api/health", async (req, res) => {
    console.log("[MODULE-ROUTER] Running health diagnostics...");

    let asteriskReachable = false;
    let moduleReachable = false;

    // Check Asterisk connectivity
    try {
        asteriskReachable = await activeAdapter.validateAsteriskConfig({
            ip: ASTERISK_SERVER_IP,
            port: ASTERISK_SERVER_PORT
        });
    } catch (err) {
        console.error("[MODULE-ROUTER] Asterisk check exception:", err.message);
    }

    // Check active module connectivity
    try {
        moduleReachable = await activeAdapter.getHealthStatus();
    } catch (err) {
        console.error("[MODULE-ROUTER] Active chatbot check exception:", err.message);
    }

    const healthStatus = {
        status: (asteriskReachable && moduleReachable) ? "healthy" : "unhealthy",
        timestamp: new Date().toISOString(),
        active_module: ACTIVE_AI_MODULE,
        asterisk_config: {
            ip: ASTERISK_SERVER_IP,
            port: ASTERISK_SERVER_PORT,
            reachable: asteriskReachable
        },
        chatbot_service: {
            url: activeAdapter.moduleUrl,
            reachable: moduleReachable
        }
    };

    if (healthStatus.status === "healthy") {
        res.json(healthStatus);
    } else {
        console.warn("[MODULE-ROUTER] Health diagnostic failed:", JSON.stringify(healthStatus));
        res.status(503).json(healthStatus);
    }
});

// Start express server
const server = app.listen(PORT, () => {
    console.log(`[MODULE-ROUTER] Express router server listening on port: ${PORT}`);
    
    // Initial validation diagnostics on startup
    console.log("[MODULE-ROUTER] Performing startup checks...");
    activeAdapter.validateAsteriskConfig({ ip: ASTERISK_SERVER_IP, port: ASTERISK_SERVER_PORT })
        .then(ok => {
            if (!ok) console.warn(`[MODULE-ROUTER] Startup WARNING: Asterisk server is not reachable at ${ASTERISK_SERVER_IP}:${ASTERISK_SERVER_PORT}`);
        });

    activeAdapter.getHealthStatus()
        .then(ok => {
            if (!ok) console.warn(`[MODULE-ROUTER] Startup WARNING: Chatbot service is not reachable at ${activeAdapter.moduleUrl}`);
        });
});

// Graceful Shutdown
const shutdown = () => {
    console.log("[MODULE-ROUTER] Shutting down Express server...");
    if (redisSubscriber) {
        redisSubscriber.quit().catch(() => {});
    }
    server.close(() => {
        console.log("[MODULE-ROUTER] Stopped.");
        process.exit(0);
    });
};

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
