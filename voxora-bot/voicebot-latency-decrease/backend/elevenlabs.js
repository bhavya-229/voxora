async function streamElevenLabs(text, emotionParams, model, voiceId, apiKey, res, writeStream) {
    let taggedText = text;


    const ttsModel = model || "eleven_multilingual_v2";
    const ttsVoice = voiceId || "21m00Tcm4TlvDq8ikWAM"; // Default to a standard voice (Rachel) if none provided

    try {
        const response = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${ttsVoice}/stream?optimize_streaming_latency=3`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'xi-api-key': apiKey
            },
            body: JSON.stringify({
                text: taggedText,
                model_id: ttsModel,
                voice_settings: {
                    stability: 0.5,
                    similarity_boost: 0.75
                }
            })
        });

        if (!response.ok) {
            const errBody = await response.text();
            throw new Error(`ElevenLabs API error: ${response.status} - ${errBody}`);
        }

        // Pipe the audio stream directly to the Express response object and the cache writeStream
        res.setHeader('Content-Type', 'audio/mpeg');
        for await (const chunk of response.body) {
            res.write(chunk);
            if (writeStream) writeStream.write(chunk);
        }
        res.end();
        if (writeStream) writeStream.end();

    } catch (err) {
        if (writeStream) writeStream.end();
        console.error("ElevenLabs streaming failed:", err.message);
        if (!res.headersSent) {
            res.status(500).json({ error: "TTS Streaming failed", details: err.message });
        } else {
            res.end();
        }
    }
}

module.exports = { streamElevenLabs };
