const { SarvamAIClient } = require("sarvamai");
const logger = require("../../packages/shared/logger")("STT-SERVICE");

class SttService {
    constructor({ client, config, onTranscript }) {
        this.client = client || new SarvamAIClient({ apiSubscriptionKey: config.sarvamApiKey });
        this.config = config;
        this.onTranscript = onTranscript;
        this.socket = null;
        this.closed = true;
        this.audioQueue = []; // Queue to buffer audio before connection is open
    }

    async start() {
        logger.info("Initializing Sarvam STT WebSocket client connection...");
        try {
            this.socket = await this.client.speechToTextStreaming.connect({
                model: this.config.sttModel || "saaras:v3",
                mode: "transcribe",
                "language-code": "unknown",
                sample_rate: this.config.sttSampleRate || 16000,
                input_audio_codec: "pcm_s16le"
            });

            logger.info("Waiting for STT WebSocket to open...");
            await this.socket.waitForOpen();
            this.closed = false;
            logger.info("STT WebSocket fully connected and open");

            // Flush buffered audio queue
            if (this.audioQueue.length > 0) {
                logger.info(`[STT] Flushing ${this.audioQueue.length} buffered audio chunks after open`);
                for (const chunk of this.audioQueue) {
                    this.sendAudioRaw(chunk);
                }
                this.audioQueue = [];
            }

            this.socket.on("message", (message) => {
                // logger.info(`STT WebSocket message event: ${JSON.stringify(message)}`);
                if (message.type !== "data") {
                    if (message.type === "error") {
                        logger.error("STT WebSocket data error event received", message);
                    }
                    return;
                }

                const transcript = message.data?.transcript?.trim();
                if (transcript && this.onTranscript) {
                    this.onTranscript(transcript);
                }
            });

            this.socket.on("error", (err) => {
                logger.error("STT WebSocket encountered an error event", err);
            });

            this.socket.on("close", () => {
                if (!this.closed) {
                    this.closed = true;
                    logger.warn("STT WebSocket connection closed by remote server");
                }
            });
        } catch (err) {
            logger.error("Failed to establish STT WebSocket connection", err);
            this.closed = true;
        }
    }

    sendAudio(audioBuffer16k) {
        if (this.closed || !this.socket) {
            // Buffer the audio if socket is initializing
            if (this.socket) {
                this.audioQueue.push(audioBuffer16k);
                // Keep queue bounded to max 5 seconds (250 chunks of 20ms)
                if (this.audioQueue.length > 250) {
                    this.audioQueue.shift();
                }
            } else {
                logger.warn(`[STT] sendAudio skipped: closed=${this.closed}, socket=${!!this.socket}`);
            }
            return;
        }

        this.sendAudioRaw(audioBuffer16k);
    }

    sendAudioRaw(audioBuffer16k) {
        try {
            // logger.info(`[STT] Sending audio chunk of size: ${audioBuffer16k.length} bytes`);
            this.socket.transcribe({
                audio: audioBuffer16k.toString("base64"),
                sample_rate: this.config.sttSampleRate || 16000,
                encoding: "audio/wav"
            });
        } catch (err) {
            logger.error("Error transcribing audio chunk", err);
        }
    }

    flush() {
        if (this.socket && !this.closed) {
            try {
                this.socket.flush();
                logger.info("[STT] Socket flush signaled");
            } catch (err) {
                logger.error("Error sending flush signal", err);
            }
        }
    }

    close() {
        if (this.socket) {
            try {
                if (typeof this.socket.close === "function") {
                    this.socket.close();
                }
            } catch (_) {}
            this.socket = null;
            this.closed = true;
            logger.info("STT Service connection released");
        }
    }
}

module.exports = {
    SttService
};
