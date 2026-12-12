class RtpEngine {
    /**
     * Parses a raw buffer representing an RTP packet.
     * @param {Buffer} buffer - The raw UDP payload
     * @returns {Object|null} Parsed RTP packet metadata and payload
     */
    static parse(buffer) {
        if (!buffer || buffer.length < 12) return null;

        const firstByte = buffer[0];
        const version = (firstByte >> 6) & 0x03;
        const padding = (firstByte >> 5) & 0x01;
        const extension = (firstByte >> 4) & 0x01;
        const cc = firstByte & 0x0f;

        const secondByte = buffer[1];
        const marker = (secondByte >> 7) & 0x01;
        const payloadType = secondByte & 0x7f;

        const sequenceNumber = buffer.readUInt16BE(2);
        const timestamp = buffer.readUInt32BE(4);
        const ssrc = buffer.readUInt32BE(8);

        // Determine actual payload offset based on CSRC count (CC)
        let payloadOffset = 12 + cc * 4;

        // Skip RTP extension header if present
        if (extension && buffer.length >= payloadOffset + 4) {
            const extLength = buffer.readUInt16BE(payloadOffset + 2);
            payloadOffset += 4 + extLength * 4;
        }

        if (buffer.length <= payloadOffset) return null;
        const payload = buffer.subarray(payloadOffset);

        return {
            version,
            padding,
            extension,
            csrcCount: cc,
            marker,
            payloadType,
            sequenceNumber,
            timestamp,
            ssrc,
            payload
        };
    }

    /**
     * Constructs a valid RTP packet from a payload and header fields.
     * @param {Buffer} payload - Raw audio bytes (PCM or G711)
     * @param {Object} options - RTP header configuration values
     * @returns {Buffer} Raw RTP packet ready for transmission
     */
    static build(payload, { sequenceNumber, timestamp, ssrc, payloadType = 10, marker = 0 }) {
        const header = Buffer.alloc(12);
        
        // Version 2, CC = 0, extension = 0, padding = 0 -> 0x80
        header[0] = 0x80;
        
        // Marker bit and payload type
        header[1] = (marker ? 0x80 : 0x00) | (payloadType & 0x7f);

        header.writeUInt16BE(sequenceNumber & 0xffff, 2);
        header.writeUInt32BE((timestamp & 0xffffffff) >>> 0, 4);
        header.writeUInt32BE((ssrc & 0xffffffff) >>> 0, 8);

        return Buffer.concat([header, payload]);
    }
}

module.exports = RtpEngine;
