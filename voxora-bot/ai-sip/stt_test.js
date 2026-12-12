const { SarvamAIClient } = require('sarvamai');
const client = new SarvamAIClient({ apiSubscriptionKey: 'sk_g4yx1lkt_MZJ7AP75tK3a6KphlBx5iuEI' });

async function run() {
    try {
        console.log("Connecting to Sarvam STT...");
        const socket = await client.speechToTextStreaming.connect({
            model: "saaras:v3",
            mode: "transcribe",
            "language-code": "unknown",
            sample_rate: 16000,
            input_audio_codec: "pcm_s16le"
        });

        console.log("Waiting for open...");
        await socket.waitForOpen();
        console.log("Connected successfully!");

        socket.on("message", (msg) => {
            console.log("Message received:", JSON.stringify(msg));
        });

        socket.on("error", (err) => {
            console.error("Socket error:", err.message);
        });

        socket.on("close", (code, reason) => {
            console.log(`Socket closed: code=${code}, reason=${reason}`);
        });

        // Send 1 second of silence (16000 samples * 2 bytes = 32000 bytes)
        const silence = Buffer.alloc(32000);
        console.log("Sending silence...");
        socket.transcribe({
            audio: silence.toString("base64"),
            sample_rate: 16000,
            encoding: "audio/wav"
        });

        console.log("Waiting 5 seconds for response...");
        await new Promise(r => setTimeout(r, 5000));
        
        console.log("Closing...");
        socket.close();
    } catch (err) {
        console.error("Test failed:", err);
    }
}

run();
