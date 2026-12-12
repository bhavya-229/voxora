const WebSocket = require('ws');

const sarvamKey = 'sk_g4yx1lkt_MZJ7AP75tK3a6KphlBx5iuEI';
const sarvamUrl = 'wss://api.sarvam.ai/speech-to-text/ws?model=saaras:v3&mode=transcribe&sample_rate=16000';

const ws = new WebSocket(sarvamUrl, {
  headers: {
    'api-subscription-key': sarvamKey
  }
});

ws.on('open', () => {
  console.log('Direct Sarvam STT WebSocket connected successfully!');
  
  // Send 1 second of silence
  const silence = Buffer.alloc(32000);
  const base64Audio = silence.toString('base64');
  const audioPayload = {
    audio: {
      data: base64Audio,
      sample_rate: "16000",
      encoding: "audio/wav"
    }
  };
  console.log('Sending silence payload...');
  ws.send(JSON.stringify(audioPayload));
});

ws.on('message', (data) => {
  console.log('Received raw message:', data.toString());
});

ws.on('error', (err) => {
  console.error('WebSocket Error:', err.message);
});

ws.on('close', (code, reason) => {
  console.log(`WebSocket Closed: code=${code}, reason=${reason}`);
});

setTimeout(() => {
  console.log('Timeout close...');
  ws.close();
}, 5000);
