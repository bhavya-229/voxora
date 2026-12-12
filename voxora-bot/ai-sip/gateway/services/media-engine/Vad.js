class Vad {
    constructor({ threshold = 400, silenceTimeoutMs = 500, onSpeechStarted, onSilenceDetected } = {}) {
        this.threshold = threshold;
        this.silenceTimeoutMs = silenceTimeoutMs;
        this.onSpeechStarted = onSpeechStarted;
        this.onSilenceDetected = onSilenceDetected;

        this.isUserSpeaking = false;
        this.silenceTimer = null;
        this.consecutiveActiveFrames = 0;
        this.activationFramesNeeded = 3; // 3 frames * 20ms = 60ms of continuous energy required to trigger speech
    }

    /**
     * Analyzes a raw PCM 16-bit LE audio buffer.
     * @param {Buffer} pcmBuffer
     */
    process(pcmBuffer) {
        if (!pcmBuffer || pcmBuffer.length < 2) return;

        let sum = 0;
        const sampleCount = pcmBuffer.length / 2;
        for (let i = 0; i < pcmBuffer.length; i += 2) {
            const sample = pcmBuffer.readInt16LE(i);
            sum += sample * sample;
        }

        // Root Mean Square (RMS) energy level
        const rms = Math.sqrt(sum / sampleCount);

        if (rms > this.threshold) {
            this.consecutiveActiveFrames++;

            // Cancel silence timer since energy exceeded threshold
            if (this.silenceTimer) {
                clearTimeout(this.silenceTimer);
                this.silenceTimer = null;
            }

            if (!this.isUserSpeaking) {
                if (this.consecutiveActiveFrames >= this.activationFramesNeeded) {
                    this.isUserSpeaking = true;
                    if (this.onSpeechStarted) {
                        this.onSpeechStarted();
                    }
                }
            }
        } else {
            this.consecutiveActiveFrames = 0; // reset consecutive active frames on silence

            // If user is speaking, wait for silence timeout before declaring speech ended
            if (this.isUserSpeaking && !this.silenceTimer) {
                this.silenceTimer = setTimeout(() => {
                    this.isUserSpeaking = false;
                    this.silenceTimer = null;
                    if (this.onSilenceDetected) {
                        this.onSilenceDetected();
                    }
                }, this.silenceTimeoutMs);
            }
        }
    }

    /**
     * Resets the VAD state.
     */
    reset() {
        if (this.silenceTimer) {
            clearTimeout(this.silenceTimer);
            this.silenceTimer = null;
        }
        this.isUserSpeaking = false;
        this.consecutiveActiveFrames = 0;
    }
}

module.exports = Vad;
