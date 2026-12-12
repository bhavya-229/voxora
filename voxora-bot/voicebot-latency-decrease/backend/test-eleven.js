require('dotenv').config();
const { streamElevenLabs } = require('./elevenlabs');

async function test() {
  const apiKey = process.env.ELEVENLABS_API_KEY;
  if (!apiKey) {
    console.log("No ElevenLabs API Key found.");
    return;
  }

  // Mock response object
  const mockRes = {
    setHeader: (k, v) => console.log(`Header set: ${k} = ${v}`),
    write: (chunk) => console.log(`Received chunk of size: ${chunk.length}`),
    end: () => console.log("Stream ended successfully!"),
    headersSent: false,
    status: (code) => {
      console.log(`Status set to ${code}`);
      return { json: (obj) => console.log("JSON response:", obj) };
    }
  };

  try {
    console.log("Testing eleven_multilingual_v2...");
    await streamElevenLabs("Hello testing", { name: "default" }, "eleven_multilingual_v2", "21m00Tcm4TlvDq8ikWAM", apiKey, mockRes);
    
    console.log("Testing eleven_turbo_v2_5...");
    await streamElevenLabs("Hello testing", { name: "default" }, "eleven_turbo_v2_5", "21m00Tcm4TlvDq8ikWAM", apiKey, mockRes);
  } catch (err) {
    console.error("Test failed:", err);
  }
}

test();
