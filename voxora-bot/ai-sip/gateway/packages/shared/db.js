const mongoose = require("mongoose");
const redis = require("redis");
const config = require("./config");
const logger = require("./logger")("DATABASE");

let mongoConnected = false;
async function connectMongo() {
    if (mongoConnected) return;
    try {
        await mongoose.connect(config.mongoUri);
        mongoConnected = true;
        logger.info(`Successfully connected to MongoDB at ${config.mongoUri}`);
    } catch (err) {
        logger.error("Failed to connect to MongoDB", err);
        throw err;
    }
}

let redisClient = null;
let redisHasConnected = false;

async function connectRedis() {
    if (redisClient) return redisClient;
    try {
        const client = redis.createClient({
            url: config.redisUrl,
            socket: {
                connectTimeout: 1000,
                reconnectStrategy: (retries) => {
                    // Do not retry on startup if connection fails
                    if (!redisHasConnected) {
                        return false;
                    }
                    if (retries > 3) {
                        return new Error("Connection failed");
                    }
                    return Math.min(retries * 500, 2000);
                }
            }
        });
        
        client.on("error", (err) => {
            // Only log warnings if we had successfully connected once
            if (redisHasConnected) {
                logger.warn(`Redis connection event: ${err.message}`);
            }
        });
        
        await Promise.race([
            client.connect(),
            new Promise((_, reject) => setTimeout(() => reject(new Error("Timeout")), 1500))
        ]);
        
        redisClient = client;
        redisHasConnected = true;
        logger.info(`Successfully connected to Redis at ${config.redisUrl}`);
        return redisClient;
    } catch (err) {
        logger.info("Redis offline. Operating in single-node mode.");
        return null;
    }
}

const CallLogSchema = new mongoose.Schema({
    callId: { type: String, required: true, unique: true },
    caller: { type: String, default: "Unknown" },
    callerUri: { type: String, default: "Unknown" },
    startTime: { type: Date, default: Date.now },
    endTime: { type: Date },
    durationSeconds: { type: Number, default: 0 },
    status: { type: String, enum: ["active", "completed", "failed"], default: "active" },
    latencyStats: {
        avgSttMs: { type: Number, default: 0 },
        avgGeminiMs: { type: Number, default: 0 },
        avgTtsMs: { type: Number, default: 0 },
        totalLatencyMs: { type: Number, default: 0 }
    },
    audioStats: {
        packetLoss: { type: Number, default: 0 },
        jitterMs: { type: Number, default: 0 },
        mosScore: { type: Number, default: 4.5 }
    },
    callSource: { type: String, enum: ["sip", "gsm"], default: "sip" },
    gateway: { type: String, default: "" },
    simSlot: { type: Number, default: 0 },
    carrier: { type: String, default: "" },
    gatewayIP: { type: String, default: "" },
    signalStrength: { type: String, default: "" }
});

const TranscriptSchema = new mongoose.Schema({
    callId: { type: String, required: true, index: true },
    role: { type: String, enum: ["user", "assistant", "system"], required: true },
    content: { type: String, required: true },
    timestamp: { type: Date, default: Date.now },
    languageCode: { type: String, default: "en-IN" }
});

const SystemConfigSchema = new mongoose.Schema({
    systemPrompt: { type: String, required: true },
    ttsSpeaker: { type: String, default: "shubh" },
    ttsLanguage: { type: String, default: "en-IN" },
    updatedAt: { type: Date, default: Date.now }
});

const CallLog = mongoose.models.CallLog || mongoose.model("CallLog", CallLogSchema);
const TranscriptLine = mongoose.models.TranscriptLine || mongoose.model("TranscriptLine", TranscriptSchema);
const SystemConfig = mongoose.models.SystemConfig || mongoose.model("SystemConfig", SystemConfigSchema);

module.exports = {
    connectMongo,
    connectRedis,
    models: {
        CallLog,
        TranscriptLine,
        SystemConfig
    }
};
