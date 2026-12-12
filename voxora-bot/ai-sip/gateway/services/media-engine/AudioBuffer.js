class AudioBuffer {
    constructor() {
        this.buffer = Buffer.alloc(0);
    }

    /**
     * Appends a chunk of raw linear PCM audio to the buffer.
     * @param {Buffer} data
     */
    append(data) {
        if (!data || data.length === 0) return;
        this.buffer = Buffer.concat([this.buffer, data]);
    }

    /**
     * Extracts a frame of a specific size.
     * @param {number} size - Desired chunk size in bytes
     * @returns {Buffer|null} Extracted frame or null if insufficient data
     */
    extract(size) {
        if (this.buffer.length < size) {
            return null;
        }
        const chunk = this.buffer.subarray(0, size);
        this.buffer = this.buffer.subarray(size);
        return chunk;
    }

    /**
     * Clears the entire audio buffer.
     */
    clear() {
        this.buffer = Buffer.alloc(0);
    }

    /**
     * Returns current length of the buffer in bytes.
     */
    get length() {
        return this.buffer.length;
    }
}

module.exports = AudioBuffer;
