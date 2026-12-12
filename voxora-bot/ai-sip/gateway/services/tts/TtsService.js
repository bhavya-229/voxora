const { SarvamAIClient } = require("sarvamai");
const logger = require("../../packages/shared/logger")("TTS-SERVICE");

/**
 * Parses a WAV buffer returned by Sarvam SDK.
 * Returns { pcmData, sampleRate } with raw PCM and actual sample rate.
 */
function parseWav(buffer) {
    if (buffer.length < 44) {
        return { pcmData: buffer, sampleRate: 16000 };
    }

    const magic = buffer.slice(0, 4).toString("ascii");
    if (magic !== "RIFF") {
        // Already raw PCM — no header to strip
        return { pcmData: buffer, sampleRate: 16000 };
    }

    // Read actual sample rate from WAV header (bytes 24-27)
    const sampleRate = buffer.readUInt32LE(24);

    // Walk sub-chunks to find the "data" chunk
    let offset = 12;
    while (offset < buffer.length - 8) {
        const chunkId = buffer.slice(offset, offset + 4).toString("ascii");
        const chunkSize = buffer.readUInt32LE(offset + 4);
        if (chunkId === "data") {
            const pcmData = buffer.slice(offset + 8, offset + 8 + chunkSize);
            logger.info(`WAV parsed: sampleRate=${sampleRate}Hz pcmBytes=${pcmData.length}`);
            return { pcmData, sampleRate };
        }
        offset += 8 + chunkSize;
    }

    // Fallback: standard 44-byte skip
    logger.warn("WAV 'data' chunk not found — skipping 44-byte header");
    return { pcmData: buffer.slice(44), sampleRate };
}

class TtsService {
    constructor({ client, config }) {
        this.client = client || new SarvamAIClient({ apiSubscriptionKey: config.sarvamApiKey });
        this.config = config;
    }

    /**
     * Synthesizes text and returns { pcmData, sampleRate }.
     * pcmData = raw 16-bit mono PCM LE at the actual sampleRate.
     */
    async speak(text, languageCode = "en-IN") {
        logger.info(`Synthesizing: "${text}" [Lang: ${languageCode}]`);
        try {
            const response = await this.client.textToSpeech.convert({
                inputs: [text],
                model: this.config.ttsModel || "bulbul:v3",
                speaker: this.config.ttsSpeaker || "shubh",
                languageCode: languageCode,
                audioFormat: "pcm",
                sampleRate: 16000,
                pace: parseFloat(process.env.TTS_PACE || "1.15")
            });

            if (!response || !response.audios || !response.audios[0]) {
                throw new Error("Empty audio response from TTS API");
            }

            const rawBuffer = Buffer.from(response.audios[0], "base64");
            return parseWav(rawBuffer);

        } catch (err) {
            logger.error(`TTS synthesis failed: "${text}"`, err);
            // Return 100ms silence at 22050Hz so pipeline doesn't break
            return { pcmData: Buffer.alloc(4410 * 2), sampleRate: 22050 };
        }
    }
}

module.exports = { TtsService };

