require("dotenv").config({ path: require("path").resolve(__dirname, "../../../.env") });

const config = {
    appName: process.env.APP_NAME || " AI",
    port: parseInt(process.env.PORT || "5000", 10),
    maxConcurrentCalls: parseInt(process.env.MAX_CONCURRENT_CALLS || "1000", 10),
    
    // Database Configs
    mongoUri: process.env.MONGO_URI || "mongodb://127.0.0.1:27017/ai-sip",
    redisUrl: process.env.REDIS_URL || "redis://127.0.0.1:6379",

    // Asterisk ARI Configs
    ariHost: process.env.ARI_HOST || "127.0.0.1",
    ariPort: parseInt(process.env.ARI_PORT || "8088", 10),
    ariUsername: process.env.ARI_USERNAME || "ai",
    ariPassword: process.env.ARI_PASSWORD || "passwd123",
    ariApp: process.env.ARI_APP || "-ai",

    // SIP Configs
    sipUsername: process.env.SIP_USERNAME || "ai09",
    sipDomain: process.env.SIP_DOMAIN || "sip.linphone.org",

    // Media Processing & Audio Configs
    phoneSampleRate: 8000,
    sttSampleRate: 16000,
    audioChannels: 1,
    bytesPerSample: 2,
    rtpFrameMs: 20,
    rtpFrameBytes: 320,
    sttChunkMs: 100,
    sttChunkBytes: 1600,
    turnBufferMs: 150,

    // Voice Activity Detection (VAD) Defaults
    vadThreshold: parseInt(process.env.VAD_THRESHOLD || "400", 10),
    vadSilenceTimeoutMs: parseInt(process.env.VAD_SILENCE_TIMEOUT_MS || "500", 10),

    // AI Engine API Configs
    sarvamApiKey: process.env.SARVAM_API_KEY || "",
    sttModel: process.env.STT_MODEL || "saaras:v3",
    chatModel: process.env.CHAT_MODEL || "sarvam-30b",
    ttsModel: process.env.TTS_MODEL || "bulbul:v3",
    ttsSpeaker: process.env.TTS_SPEAKER || "shubh",
    ttsLanguage: process.env.TTS_LANGUAGE || "en-IN",

    // Decoupled Chatbot URL Configuration
    chatbotUrl: process.env.CHATBOT_URL || "http://localhost:5005/api/chat"
};

module.exports = config;
