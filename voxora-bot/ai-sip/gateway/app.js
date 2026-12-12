require("dotenv").config({ path: require("path").resolve(__dirname, "../.env") });
const express = require("express");
const cors = require("cors");
const bodyParser = require("body-parser");
const http = require("http");
const socketIo = require("socket.io");
const { SarvamAIClient } = require("sarvamai");

// Shared Library & Configs
const config = require("./packages/shared/config");
const { connectMongo, connectRedis, models } = require("./packages/shared/db");
const logger = require("./packages/shared/logger")("API-GATEWAY");

// Services
const SessionManager = require("./services/telephony/SessionManager");

let systemLogsBuffer = [];

const { execSync } = require("child_process");

// Programmatically release port if locked by stale node instance (prevents EADDRINUSE)
function freePort(port) {
    try {
        if (process.platform === "win32") {
            const output = execSync(`netstat -ano | findstr :${port}`).toString();
            const lines = output.split("\n");
            const pids = new Set();
            for (const line of lines) {
                const parts = line.trim().split(/\s+/);
                if (parts.length >= 5) {
                    const localAddress = parts[1];
                    const pid = parts[parts.length - 1];
                    if (localAddress.endsWith(`:${port}`) && pid !== "0" && parseInt(pid, 10) !== process.pid) {
                        pids.add(parseInt(pid, 10));
                    }
                }
            }
            for (const pid of pids) {
                try {
                    execSync(`taskkill /F /PID ${pid}`);
                } catch (_) { }
            }
        } else {
            execSync(`fuser -k ${port}/tcp 2>/dev/null || true`);
        }
    } catch (_) { }
}

async function startEngine() {
    logger.info("Initializing  AI Voice Gateway...");

    // Auto-free port if occupied
    freePort(config.port || 5000);

    // 1. Connect MongoDB & Redis
    await connectMongo();
    const redisClient = await connectRedis();

    // 2. Clear Active Call Logs on Startup
    try {
        const resetResult = await models.CallLog.updateMany(
            { status: "active" },
            { status: "completed", endTime: new Date() }
        );
        if (resetResult.modifiedCount > 0) {
            logger.info(`Cleared ${resetResult.modifiedCount} stale active call documents`);
        }
    } catch (err) {
        logger.error("Error resetting stale call logs", err);
    }

    // 3. Setup Express REST API
    const app = express();
    app.use(cors());
    app.use(bodyParser.json());

    // REST ENDPOINTS
    // a. System Health Metrics Status
    app.get("/api/status", async (req, res) => {
        try {
            const activeCount = await models.CallLog.countDocuments({ status: "active" });
            const totalCalls = await models.CallLog.countDocuments();

            const stats = await models.CallLog.aggregate([
                { $match: { status: "completed" } },
                { $group: { _id: null, avgDuration: { $avg: "$durationSeconds" } } }
            ]);
            const avgDuration = stats[0] ? Math.round(stats[0].avgDuration) : 0;

            res.json({
                status: "online",
                activeCalls: activeCount,
                totalCalls,
                avgDurationSeconds: avgDuration
            });
        } catch (err) {
            res.status(500).json({ error: err.message });
        }
    });

    // b. Retrieve Active Calls (for polling fallbacks)
    app.get("/api/active-calls", async (req, res) => {
        try {
            const calls = await models.CallLog.find({ status: "active" }).sort({ startTime: -1 });
            res.json({ calls });
        } catch (err) {
            res.status(500).json({ error: err.message });
        }
    });

    // c. Paginated Call Logs History
    app.get("/api/calls", async (req, res) => {
        try {
            const page = parseInt(req.query.page, 10) || 1;
            const limit = parseInt(req.query.limit, 10) || 10;
            const skip = (page - 1) * limit;

            const calls = await models.CallLog.find()
                .sort({ startTime: -1 })
                .skip(skip)
                .limit(limit);

            const total = await models.CallLog.countDocuments();

            res.json({
                calls,
                page,
                limit,
                total,
                totalPages: Math.ceil(total / limit)
            });
        } catch (err) {
            res.status(500).json({ error: err.message });
        }
    });

    // d. Inspect Transcript of Specific Call
    app.get("/api/calls/:callId", async (req, res) => {
        try {
            const call = await models.CallLog.findOne({ callId: req.params.callId });
            if (!call) {
                return res.status(404).json({ error: "Call log record not found" });
            }

            const transcript = await models.TranscriptLine.find({ callId: req.params.callId }).sort({ timestamp: 1 });
            res.json({ call, transcript });
        } catch (err) {
            res.status(500).json({ error: err.message });
        }
    });

    // e. Get LLM Settings Prompt Configurations
    app.get("/api/config", async (req, res) => {
        try {
            let sysConfig = await models.SystemConfig.findOne();
            if (!sysConfig) {
                sysConfig = new models.SystemConfig({
                    systemPrompt: "You are  AI, a real-time phone voice assistant. Your goal is to answer the caller's questions politely and helpfully."
                });
                await sysConfig.save();
            }
            res.json(sysConfig);
        } catch (err) {
            res.status(500).json({ error: err.message });
        }
    });

    // f. Update LLM Prompt Settings Configurations
    app.post("/api/config", async (req, res) => {
        try {
            const { systemPrompt, ttsSpeaker, ttsLanguage } = req.body;
            let sysConfig = await models.SystemConfig.findOne();
            if (!sysConfig) {
                sysConfig = new models.SystemConfig({});
            }

            if (systemPrompt !== undefined) sysConfig.systemPrompt = systemPrompt;
            if (ttsSpeaker !== undefined) sysConfig.ttsSpeaker = ttsSpeaker;
            if (ttsLanguage !== undefined) sysConfig.ttsLanguage = ttsLanguage;
            sysConfig.updatedAt = new Date();

            await sysConfig.save();

            // Notify dashboard of update
            sessionManager.broadcast("config_updated", sysConfig);

            res.json({ success: true, config: sysConfig });
        } catch (err) {
            res.status(500).json({ error: err.message });
        }
    });

    // SSE Event Streams for Dashboard clients
    let sseClients = [];
    app.get("/api/calls/active/stream", (req, res) => {
        res.setHeader("Content-Type", "text/event-stream");
        res.setHeader("Cache-Control", "no-cache, no-transform");
        res.setHeader("Connection", "keep-alive");
        res.setHeader("X-Accel-Buffering", "no");
        res.setHeader("Access-Control-Allow-Origin", "*");
        res.flushHeaders();

        sseClients.push(res);
        logger.info(`SSE client connection opened. Total listeners: ${sseClients.length}`);

        // Send snapshots immediately
        res.write(`event: system_logs_snapshot\ndata: ${JSON.stringify(systemLogsBuffer)}\n\n`);

        models.CallLog.find({ status: "active" }).then((activeCalls) => {
            res.write(`event: active_calls_snapshot\ndata: ${JSON.stringify(activeCalls)}\n\n`);
        });

        // 15s Heartbeat Ping to prevent Nginx/browser timeouts
        const pingInterval = setInterval(() => {
            try {
                res.write(": ping\n\n");
            } catch (_) {
                clearInterval(pingInterval);
            }
        }, 15000);

        req.on("close", () => {
            clearInterval(pingInterval);
            sseClients = sseClients.filter((c) => c !== res);
            logger.info(`SSE client connection closed. Total listeners: ${sseClients.length}`);
        });
    });

    // Intercept console.log and console.error to broadcast structured log messages to the UI developer logs panel
    const origLog = console.log;
    console.log = function (...args) {
        origLog.apply(console, args);
        const text = args.map((a) => (typeof a === "object" ? JSON.stringify(a) : String(a))).join(" ");
        const logItem = { timestamp: new Date().toLocaleTimeString(), message: text };
        systemLogsBuffer.push(logItem);
        if (systemLogsBuffer.length > 50) systemLogsBuffer.shift();

        sseClients.forEach((res) => {
            try {
                res.write(`event: system_log\ndata: ${JSON.stringify(logItem)}\n\n`);
            } catch (_) { }
        });
    };

    // 4. Setup Redis Subscriber to share events (e.g. transcript updates from Chatbot service or calls)
    if (redisClient) {
        const redisSubscriber = redisClient.duplicate();
        await redisSubscriber.connect();
        await redisSubscriber.subscribe("telephony_events", (message) => {
            const { type, data } = JSON.parse(message);
            sseClients.forEach((res) => {
                try {
                    res.write(`event: ${type}\ndata: ${JSON.stringify(data)}\n\n`);
                } catch (_) { }
            });
        });
    }

    // 5. Start Telephony SessionManager
    const sarvamClient = new SarvamAIClient({
        apiSubscriptionKey: config.sarvamApiKey
    });

    const sessionManager = new SessionManager({
        client: sarvamClient
    });

    await sessionManager.init();
    sessionManager.connect();

    // 5b. Outbound Campaign Call Origination API
    app.post("/api/calls/originate", async (req, res) => {
        try {
            const { phoneNumber, callerId, variables, endpoint, customGreeting } = req.body;
            if (!phoneNumber && !endpoint) {
                return res.status(400).json({ error: "Missing required field: phoneNumber or endpoint" });
            }

            const channel = await sessionManager.originateOutboundCall({
                phoneNumber,
                callerId,
                variables,
                endpoint,
                customGreeting
            });

            res.json({
                success: true,
                message: `Outbound call initiated to ${phoneNumber || endpoint}`,
                channelId: channel?.id,
                channel
            });
        } catch (err) {
            logger.error("Failed to originate outbound call", err);
            res.status(500).json({ error: err.message });
        }
    });

    // 6. Boot Gateway server
    const server = http.createServer(app);
    const io = socketIo(server, { cors: { origin: "*" } });

    io.on("connection", (socket) => {
        logger.info("WebSocket Dashboard Admin connected");
        socket.on("disconnect", () => logger.info("WebSocket Dashboard Admin disconnected"));
    });

    server.listen(config.port, () => {
        logger.info(` AI Voice Gateway listening on port: ${config.port}`);
    });

    // Handle Graceful Termination
    const shutdown = () => {
        logger.info("Shutdown signal received. Releasing ports and sockets...");
        sessionManager.stop?.() || sessionManager.ws?.close();
        server.close(() => {
            logger.info(" AI Voice Gateway engines stopped.");
            process.exit(0);
        });
    };

    process.on("SIGINT", shutdown);
    process.on("SIGTERM", shutdown);
}

startEngine().catch((err) => {
    logger.error("CRITICAL ENGINE START ERROR", err);
});
