const logger = require("../../packages/shared/logger")("JITTER-BUFFER");

class JitterBuffer {
    constructor({ minDelayMs = 40, maxDelayMs = 200, frameSizeMs = 20 } = {}) {
        this.minDelayMs = minDelayMs;
        this.maxDelayMs = maxDelayMs;
        this.frameSizeMs = frameSizeMs;
        
        this.buffer = new Map(); // sequenceNumber -> packet
        this.lastPlayedSeq = -1;
        this.playoutStartTime = null;
        this.packetLossCount = 0;
        this.receivedCount = 0;
    }

    /**
     * Pushes a new packet into the jitter buffer, sorting it automatically.
     */
    push(packet) {
        this.receivedCount++;
        const { sequenceNumber } = packet;

        // Ignore duplicate packets or late packets that have already been played
        if (this.lastPlayedSeq !== -1 && this.isSeqBefore(sequenceNumber, this.lastPlayedSeq)) {
            logger.warn(`Late packet dropped: seq ${sequenceNumber} (last played was ${this.lastPlayedSeq})`);
            return;
        }

        // Prevent buffer from growing infinitely (drop oldest packets if capacity exceeded)
        if (this.buffer.size > (this.maxDelayMs / this.frameSizeMs)) {
            const oldestSeq = Array.from(this.buffer.keys()).sort((a, b) => a - b)[0];
            this.buffer.delete(oldestSeq);
        }

        this.buffer.set(sequenceNumber, packet);
    }

    /**
     * Retrieves the next packet in the sequence. If a packet is lost, returns null (allowing PLC).
     */
    pop() {
        if (this.buffer.size === 0) return null;

        // Initialize lastPlayedSeq with the smallest sequence number in buffer if not set
        if (this.lastPlayedSeq === -1) {
            const sortedSeqs = Array.from(this.buffer.keys()).sort((a, b) => this.compareSeq(a, b));
            this.lastPlayedSeq = sortedSeqs[0] - 1;
        }

        const nextTargetSeq = (this.lastPlayedSeq + 1) % 65536;

        if (this.buffer.has(nextTargetSeq)) {
            const packet = this.buffer.get(nextTargetSeq);
            this.buffer.delete(nextTargetSeq);
            this.lastPlayedSeq = nextTargetSeq;
            return packet;
        }

        // Packet loss detected
        this.packetLossCount++;
        logger.warn(`Packet loss detected. Expected seq: ${nextTargetSeq}`);
        this.lastPlayedSeq = nextTargetSeq; // Skip over the lost packet
        return null;
    }

    // Circular sequence number arithmetic helper methods
    compareSeq(a, b) {
        const diff = (a - b) & 0xffff;
        if (diff === 0) return 0;
        return diff < 32768 ? 1 : -1;
    }

    isSeqBefore(a, b) {
        return this.compareSeq(a, b) < 0;
    }

    getPacketLossRate() {
        if (this.receivedCount === 0) return 0;
        return this.packetLossCount / (this.receivedCount + this.packetLossCount);
    }
}

module.exports = JitterBuffer;
