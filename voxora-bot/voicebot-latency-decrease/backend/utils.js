function detectLanguage(text) {
    text = (text || "").toString().trim().toLowerCase();
    if (!text) {
        return "en-IN";
    }

    // Unicode checks
    let gujaratiCount = 0;
    let hindiCount = 0;
    
    for (let i = 0; i < text.length; i++) {
        const code = text.charCodeAt(i);
        if (code >= 0x0A80 && code <= 0x0AFF) {
            gujaratiCount++;
        } else if (code >= 0x0900 && code <= 0x097F) {
            hindiCount++;
        }
    }

    if (gujaratiCount > 0 || hindiCount > 0) {
        if (gujaratiCount > hindiCount) {
            return "gu-IN";
        }
        return "hi-IN";
    }

    // Romanized keyword checks
    const romanHindiKeywords = new Set([
        "kaise", "kya", "hai", "tum", "main", "namaste", "acha", "aap", "ho", "hu", 
        "samajh", "batao", "sunlo", "bol", "kar", "bahut", "achha", "shukriya", "dost"
    ]);
    
    const romanGujaratiKeywords = new Set([
        "kem", "cho", "tame", "hu", "che", "su", "shu", "nathi", "avjo", "maru", 
        "tmaru", "kharu", "maja", "ma", "tane", "kemcho"
    ]);

    const words = text.split(/\s+/);
    let hindiHits = 0;
    let gujHits = 0;

    for (const w of words) {
        if (romanHindiKeywords.has(w)) hindiHits++;
        if (romanGujaratiKeywords.has(w)) gujHits++;
    }

    if (gujHits > 0 || hindiHits > 0) {
        if (gujHits > hindiHits) {
            return "gu-IN";
        }
        return "hi-IN";
    }

    return "en-IN";
}

const EMOTION_TTS_MAP = {
    cheerful: { pace: 1.15, temperature: 0.70, name: "cheerful" },
    calm: { pace: 0.95, temperature: 0.40, name: "calm" },
    gentle: { pace: 0.98, temperature: 0.45, name: "gentle" },
    relaxed: { pace: 0.92, temperature: 0.35, name: "relaxed" },
    default: { pace: 1.08, temperature: 0.55, name: "default" }
};

function analyzeEmotion(text) {
    if (!text) return EMOTION_TTS_MAP.default;
    
    const sentenceLower = text.toLowerCase();
    
    const cheerfulWords = ['congrats', 'great', 'happy', 'cheerful', 'awesome', 'wonderful', 'ખૂબ સરસ', 'અદ્ભુત', 'બહુ સારું', 'બધાઈ', 'congratulations', 'badhai'];
    const gentleWords = ['sorry', 'unfortunately', 'sad', 'apologize', 'માફ કરજો', 'દિલગીર', 'maaf', 'khed'];
    const calmWords = ['relax', 'calm', 'peace', 'quiet', 'slow', 'શાંત', 'ધીમે', 'shant'];
    
    if (text.includes('!') || cheerfulWords.some(w => sentenceLower.includes(w))) {
        return EMOTION_TTS_MAP.cheerful;
    }
    if (gentleWords.some(w => sentenceLower.includes(w))) {
        return EMOTION_TTS_MAP.gentle;
    }
    if (calmWords.some(w => sentenceLower.includes(w))) {
        return EMOTION_TTS_MAP.calm;
    }
    
    return EMOTION_TTS_MAP.default;
}

module.exports = { detectLanguage, analyzeEmotion };
