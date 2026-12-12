class Resampler {
    /**
     * Resamples 8kHz mono 16-bit PCM audio to 16kHz mono 16-bit PCM.
     * @param {Buffer} input - 8kHz PCM LE buffer
     * @returns {Buffer} 16kHz PCM LE buffer
     */
    static upsample8kTo16k(input) {
        const inputSamples = Math.floor(input.length / 2);
        const output = Buffer.alloc(inputSamples * 4);

        for (let i = 0; i < inputSamples; i++) {
            const current = input.readInt16LE(i * 2);
            const next = (i + 1 < inputSamples) ? input.readInt16LE((i + 1) * 2) : current;

            // Sample 1 (Original)
            output.writeInt16LE(current, i * 4);

            // Sample 2 (Interpolated midpoint)
            output.writeInt16LE(Math.round((current + next) / 2), i * 4 + 2);
        }
        return output;
    }

    /**
     * Downsamples 16kHz mono 16-bit PCM audio to 8kHz mono 16-bit PCM.
     * @param {Buffer} input - 16kHz PCM LE buffer
     * @returns {Buffer} 8kHz PCM LE buffer
     */
    static downsample16kTo8k(input) {
        const inputSamples = Math.floor(input.length / 2);
        const outputSamples = Math.floor(inputSamples / 2);
        const output = Buffer.alloc(outputSamples * 2);

        for (let i = 0; i < outputSamples; i++) {
            // Decimate by simple averaging of every 2 consecutive samples
            const sample1 = input.readInt16LE(i * 4);
            const sample2 = input.readInt16LE(i * 4 + 2);
            output.writeInt16LE(Math.round((sample1 + sample2) / 2), i * 2);
        }
        return output;
    }

    /**
     * Arbitrary sample rate converter using linear interpolation.
     * @param {Buffer} inputBuffer - Mono 16-bit PCM Little Endian buffer
     * @param {number} fromRate - Source sample rate (e.g. 22050)
     * @param {number} toRate - Target sample rate (e.g. 8000)
     * @returns {Buffer} Resampled PCM LE buffer
     */
    static resample(inputBuffer, fromRate, toRate) {
        if (fromRate === toRate) return inputBuffer;
        
        const inputSamples = Math.floor(inputBuffer.length / 2);
        const ratio = fromRate / toRate;
        const outputSamples = Math.floor(inputSamples / ratio);
        const output = Buffer.alloc(outputSamples * 2);

        for (let i = 0; i < outputSamples; i++) {
            const inputIndex = i * ratio;
            const indexBelow = Math.floor(inputIndex);
            const indexAbove = Math.min(indexBelow + 1, inputSamples - 1);
            const weight = inputIndex - indexBelow;

            const sampleBelow = inputBuffer.readInt16LE(indexBelow * 2);
            const sampleAbove = inputBuffer.readInt16LE(indexAbove * 2);

            const interpolatedSample = Math.round(sampleBelow * (1 - weight) + sampleAbove * weight);
            output.writeInt16LE(interpolatedSample, i * 2);
        }
        return output;
    }
}

module.exports = Resampler;
