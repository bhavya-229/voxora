// G.711 PCMU and PCMA translation layer
// Bi-directional conversion between 16-bit linear PCM and 8-bit log-PCM (mu-law and A-law)

const SIGN_BIT = 0x80;
const QUANT_MASK = 0xf;
const SEG_SHIFT = 4;
const SEG_MASK = 0x70;

const muLawDecompressionTable = new Int16Array(256);
const aLawDecompressionTable = new Int16Array(256);

// Initialize decompress lookup tables for maximum speed in media engine loop
for (let i = 0; i < 256; i++) {
    // Mu-law lookup initialization
    let mu = ~i;
    let sign = (mu & 0x80);
    let exponent = (mu & 0x70) >> 4;
    let mantissa = mu & 0x0f;
    let sample = (mantissa << 3) + 33;
    sample <<= exponent;
    sample -= 33;
    muLawDecompressionTable[i] = sign ? (33 - sample) : (sample - 33);

    // A-law lookup initialization
    let a = i ^ 0x55;
    let aSign = a & 0x80;
    let aExponent = (a & 0x70) >> 4;
    let aMantissa = a & 0x0f;
    let aSample = aExponent ? ((aMantissa << 4) + 264) << (aExponent - 1) : (aMantissa << 4) + 8;
    aLawDecompressionTable[i] = aSign ? -aSample : aSample;
}

class G711Codec {
    /**
     * Decodes a buffer of G.711 PCMU (mu-law) bytes to PCM 16-bit Little-Endian.
     * @param {Buffer} muLawBuffer
     * @returns {Buffer} Raw PCM 16-bit LE
     */
    static decodeMuLaw(muLawBuffer) {
        const decoded = Buffer.alloc(muLawBuffer.length * 2);
        for (let i = 0; i < muLawBuffer.length; i++) {
            const pcmVal = muLawDecompressionTable[muLawBuffer[i]];
            decoded.writeInt16LE(pcmVal, i * 2);
        }
        return decoded;
    }

    /**
     * Encodes a buffer of PCM 16-bit Little-Endian to G.711 PCMU (mu-law).
     * @param {Buffer} pcmBuffer
     * @returns {Buffer} PCMU bytes
     */
    static encodeMuLaw(pcmBuffer) {
        const encoded = Buffer.alloc(pcmBuffer.length / 2);
        for (let i = 0; i < encoded.length; i++) {
            const sample = pcmBuffer.readInt16LE(i * 2);
            encoded[i] = G711Codec.linearToMuLaw(sample);
        }
        return encoded;
    }

    /**
     * Decodes a buffer of G.711 PCMA (a-law) bytes to PCM 16-bit Little-Endian.
     * @param {Buffer} aLawBuffer
     * @returns {Buffer} Raw PCM 16-bit LE
     */
    static decodeALaw(aLawBuffer) {
        const decoded = Buffer.alloc(aLawBuffer.length * 2);
        for (let i = 0; i < aLawBuffer.length; i++) {
            const pcmVal = aLawDecompressionTable[aLawBuffer[i]];
            decoded.writeInt16LE(pcmVal, i * 2);
        }
        return decoded;
    }

    /**
     * Converts a single 16-bit linear PCM value to mu-law byte.
     * @param {number} number
     * @returns {number}
     */
    static linearToMuLaw(number) {
        let sign = (number >> 8) & SIGN_BIT;
        if (sign !== 0) number = -number;
        if (number > 32635) number = 32635;
        number += 132;
        let exponent = 7;
        for (let shift = 0x4000; (number & shift) === 0; shift >>= 1) {
            exponent--;
        }
        let mantissa = (number >> (exponent + 3)) & QUANT_MASK;
        return ~(sign | (exponent << SEG_SHIFT) | mantissa) & 0xff;
    }
}

module.exports = G711Codec;
