const express = require('express');
const cors = require('cors');
const dotenv = require('dotenv');
const http = require('http');
const WebSocket = require('ws');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const { GoogleGenAI } = require('@google/genai');
const { detectLanguage, analyzeEmotion } = require('./utils');
const { streamElevenLabs } = require('./elevenlabs');

dotenv.config();

// Global In-Memory Cache for LLM text responses
const llmCache = new Map();


function writeWavHeader(pcmBuffer, sampleRate = 16000, numChannels = 1, bitsPerSample = 16) {
  const fileLength = pcmBuffer.length + 44;
  const header = Buffer.alloc(44);
  
  header.write('RIFF', 0);
  header.writeUInt32LE(fileLength - 8, 4);
  header.write('WAVE', 8);
  header.write('fmt ', 12);
  header.writeUInt32LE(16, 16); // Chunk size
  header.writeUInt16LE(1, 20);  // Audio format (1 = PCM)
  header.writeUInt16LE(numChannels, 22);
  header.writeUInt32LE(sampleRate, 24);
  header.writeUInt32LE(sampleRate * numChannels * (bitsPerSample / 8), 28); // Byte rate
  header.writeUInt16LE(numChannels * (bitsPerSample / 8), 32);             // Block align
  header.writeUInt16LE(bitsPerSample, 34);
  header.write('data', 36);
  header.writeUInt32LE(pcmBuffer.length, 40);
  
  return Buffer.concat([header, pcmBuffer]);
}

const app = express();
app.use(cors());
app.use(express.json());

const PORT = process.env.PORT || 5000;

// Static response template library based on the guideline files
const RESPONSE_CACHE = {
  greeting: "Hello! Welcome. How can I help you today?",
  services: "We offer consulting, training, and support services.",
  pricing: "Our basic plan starts at $99 per month.",
  product: "We provide solutions for business optimization and efficiency.",
  support: "I'm here to help you with that.",
  followup: "Perfect. Let me assist you.",
  clarification: "Can you repeat that please?",
  escalation: "Let me connect you with a specialist.",
  close: "Thank you for calling. Have a great day!",
  paragraph: "Artificial intelligence is transforming the way people communicate and work. Voice chatbots enable natural conversations by combining speech recognition, language understanding, and speech synthesis. Improving response speed and accuracy enhances user experience, making interactions more efficient, engaging, and reliable for applications such as customer support, virtual assistants, and automation."
};

// Query Ollama local LLM running llama3.2:3b
/*
async function queryLocalLLM(prompt) {
  try {
    const response = await fetch('http://127.0.0.1:11434/api/generate', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        model: 'llama3.2:3b',
        prompt: `System: You are  AI, a low-latency conversational voice assistant. Give extremely short, direct, and conversational responses (max 1 or 2 sentences). Do not use markdown formatting like asterisks or bullet points.\n\nUser: ${prompt}`,
        stream: false
      })
    });

    if (!response.ok) {
      throw new Error(`Ollama API error: ${response.status}`);
    }

    const data = await response.json();
    return data.response.trim();
  } catch (err) {
    console.warn("Ollama local LLM connection failed, falling back to static matching:", err.message);
    const category = quickCategorize(prompt);
    return RESPONSE_CACHE[category];
  }
}
*/

// Query Groq API for low-latency cloud inference
/*
async function queryGroqLLM(prompt) {
  try {
    const groqKey = process.env.GROQ_API_KEY;
    const response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${groqKey}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        model: 'llama-3.1-8b-instant',
        messages: [
          {
            role: 'system',
            content: 'You are  AI, a low-latency conversational voice assistant. Give extremely short, direct, and conversational responses (max 1 or 2 sentences). Do not use markdown formatting like asterisks or bullet points.'
          },
          {
            role: 'user',
            content: prompt
          }
        ],
        temperature: 0.5,
        max_tokens: 150
      })
    });

    if (!response.ok) {
      throw new Error(`Groq API error: ${response.status}`);
    }

    const data = await response.json();
    return data.choices[0].message.content.trim();
  } catch (err) {
    console.warn("Groq API connection failed, falling back to static matching:", err.message);
    const category = quickCategorize(prompt);
    return RESPONSE_CACHE[category];
  }
}
*/

// Query Gemini API for multi-lingual native generation
async function queryGeminiLLM(prompt, language) {
  try {
    const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
    const langMap = { "en-IN": "English", "hi-IN": "Hindi", "gu-IN": "Gujarati" };
    const langName = langMap[language] || "English";
    
    let systemInstruction = `You are  AI, a low-latency conversational voice assistant. Give extremely short, direct, and conversational responses (max 1 or 2 sentences). Do not use markdown formatting.
The user's current language is ${langName}. Reply only in ${langName}. 
CRITICAL RULE: Always respond using the native alphabet/script of the language (e.g. Devanagari for Hindi, Gujarati script for Gujarati). NEVER use English/Latin letters to write Hindi or Gujarati (No Hinglish or Gujlish). Never explain your reasoning.`;

    const response = await ai.models.generateContent({
        model: 'gemini-3.1-flash-lite',
        contents: prompt,
        config: {
            systemInstruction: systemInstruction,
            maxOutputTokens: 150,
            temperature: 0.3
        }
    });
    return response.text.trim();
  } catch (err) {
    console.warn("Gemini API connection failed, falling back to static matching:", err.message);
    const category = quickCategorize(prompt);
    return RESPONSE_CACHE[category] || "Sorry, I couldn't process that.";
  }
}


// Map user transcript keywords to categories
function quickCategorize(text = '') {
  const lower = text.toLowerCase().trim();
  if (!lower) return 'clarification';

  if (/\b(hello|hi|hey|greetings)\b/.test(lower)) return 'greeting';
  if (/\b(service|services|offer|what do you do)\b/.test(lower)) return 'services';
  if (/\b(price|cost|rate|fee|pricing|money)\b/.test(lower)) return 'pricing';
  if (/\b(product|solution|feature|software)\b/.test(lower)) return 'product';
  if (/\b(help|assist|support|problem|issue|trouble)\b/.test(lower)) return 'support';
  if (/\b(thanks|thank you|goodbye|bye|done|exit|close)\b/.test(lower)) return 'close';
  if (/\b(paragraph)\b/.test(lower)) return 'paragraph';
  
  return 'clarification';
}

// Sarvam AI TTS function
async function synthesizeSarvam(text, apiKey) {
  const url = 'https://api.sarvam.ai/text-to-speech';
  
  const payload = {
    text: text,
    target_language_code: "en-IN", // "en-IN" or "hi-IN"
    speaker: "shubh",
    model: "bulbul:v3",
    speech_sample_rate: 24000,
    pace: 1.1
  };

  const response = await fetch(url, {
    method: 'POST',
    headers: {
      'api-subscription-key': apiKey,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify(payload)
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`Sarvam API returned error: ${response.status} - ${errorText}`);
  }

  const data = await response.json();
  if (data && data.audios && data.audios[0]) {
    return data.audios[0]; // base64 encoded audio string
  }
  throw new Error("No audio returned in Sarvam AI response");
}

// ElevenLabs TTS function (to compare timing)
async function synthesizeElevenLabs(text, apiKey) {
  // Voice ID for pre-selected ElevenLabs voice (e.g., Rachel or a fast voice)
  const voiceId = '21m00Tcm4TlvDq8ikWAM'; 
  const url = `https://api.elevenlabs.io/v1/text-to-speech/${voiceId}/stream`;

  const response = await fetch(url, {
    method: 'POST',
    headers: {
      'xi-api-key': apiKey,
      'Content-Type': 'application/json',
      'accept': 'audio/mpeg'
    },
    body: JSON.stringify({
      text: text,
      model_id: 'eleven_monolingual_v1',
      voice_settings: {
        stability: 0.5,
        similarity_boost: 0.75
      }
    })
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`ElevenLabs API returned error: ${response.status} - ${errorText}`);
  }

  const buffer = await response.arrayBuffer();
  return Buffer.from(buffer).toString('base64');
}

// Endpoint to process call text
app.post('/api/chat', async (req, res) => {
  const startTime = Date.now();
  const { text, provider } = req.body;
  
  try {
    const detectedLanguage = detectLanguage(text);
    const category = quickCategorize(text);
    
    // Normalize transcript for caching (lowercase, strip punctuation, trim whitespace)
    const normalizedText = text.toLowerCase().replace(/[^\w\s\u0900-\u0A7F]/g, '').trim();
    const cacheKey = `${detectedLanguage}:${normalizedText}`;

    let matchedText = "";
    
    // Check LLM Cache first
    if (llmCache.has(cacheKey)) {
      matchedText = llmCache.get(cacheKey);
      console.log(`[CACHE HIT] Returning cached LLM response for: "${normalizedText}"`);
    } else {
      if (process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY !== 'your_gemini_api_key_here') {
        matchedText = await queryGeminiLLM(text, detectedLanguage);
      } else {
        // Fallback
        matchedText = RESPONSE_CACHE[category] || "Sorry, I couldn't process that.";
      }
      
      // Store in cache for future identical requests
      if (matchedText) {
        llmCache.set(cacheKey, matchedText);
        console.log(`[CACHE MISS] Cached new LLM response for: "${normalizedText}"`);
      }
    }
    
    const categoryTime = Date.now() - startTime;

    const sarvamKey = process.env.SARVAM_API_KEY;
    const elevenKey = process.env.ELEVENLABS_API_KEY;

    let selectedProvider = provider || 'mock';
    let fallback = false;
    let fallbackReason = '';

    if (selectedProvider === 'sarvam' && (!sarvamKey || sarvamKey === 'your_sarvam_api_key_here')) {
      selectedProvider = 'mock';
      fallback = true;
      fallbackReason = "Missing or placeholder Sarvam AI API Key in backend .env. Reverting to mock.";
    } else if (selectedProvider === 'elevenlabs' && (!elevenKey || elevenKey === 'your_elevenlabs_api_key_here')) {
      selectedProvider = 'mock';
      fallback = true;
      fallbackReason = "Missing or placeholder ElevenLabs API Key in backend .env. Reverting to mock.";
    }

    const totalServerLatency = Date.now() - startTime;

    res.json({
      text: matchedText,
      category: category,
      provider: selectedProvider,
      language: detectedLanguage,
      fallback,
      fallbackReason,
      latency: {
        categorization_ms: categoryTime,
        server_total_ms: totalServerLatency
      }
    });

  } catch (error) {
    console.error("Server processing error:", error);
    res.status(500).json({ error: "Internal server error", details: error.message });
  }
});

// Endpoint to fetch available ElevenLabs voices
app.get('/api/elevenlabs/voices', async (req, res) => {
  const elevenKey = process.env.ELEVENLABS_API_KEY;
  if (!elevenKey) {
    return res.status(400).json({ error: "Missing ELEVENLABS_API_KEY" });
  }
  
  try {
    const response = await fetch('https://api.elevenlabs.io/v1/voices', {
      headers: { 'xi-api-key': elevenKey }
    });
    if (!response.ok) {
      throw new Error(`ElevenLabs API returned ${response.status}`);
    }
    const data = await response.json();
    res.json(data);
  } catch (err) {
    console.error("Failed to fetch ElevenLabs voices:", err.message);
    res.status(500).json({ error: err.message });
  }
});

// Endpoint to stream TTS audio
app.get('/api/tts-stream', async (req, res) => {
  const { text, provider, language, model, voiceId } = req.query;
  const targetLanguage = language || "en-IN";
  const sarvamKey = process.env.SARVAM_API_KEY;
  const elevenKey = process.env.ELEVENLABS_API_KEY;

  const emotionParams = analyzeEmotion(text);

  // Generate MD5 hash for the cache key
  const cacheString = `${text}_${provider}_${targetLanguage}_${model}_${voiceId}_${emotionParams.pace}`;
  const cacheHash = crypto.createHash('md5').update(cacheString).digest('hex');
  const cacheFilePath = path.join(__dirname, 'cache', 'audio', `${cacheHash}.mp3`);

  // Check if audio is already cached on disk
  if (fs.existsSync(cacheFilePath)) {
    console.log(`[CACHE HIT] Streaming cached audio for hash: ${cacheHash}`);
    res.setHeader('Content-Type', 'audio/mpeg');
    const readStream = fs.createReadStream(cacheFilePath);
    readStream.pipe(res);
    return;
  }

  console.log(`[CACHE MISS] Generating new audio for hash: ${cacheHash}`);
  
  // Create write stream to save audio for future requests
  const writeStream = fs.createWriteStream(cacheFilePath);
  
  // Clean up cache file if streaming fails midway
  res.on('close', () => {
    if (!res.writableEnded) {
      writeStream.end();
      fs.unlink(cacheFilePath, () => {});
    }
  });

  if (provider === 'elevenlabs' && elevenKey) {
    await streamElevenLabs(text, emotionParams, model, voiceId, elevenKey, res, writeStream);
    return;
  }

  if (provider === 'sarvam' && sarvamKey) {
    try {
      res.setHeader('Content-Type', 'audio/mpeg');
      const payload = {
        text: text,
        target_language_code: targetLanguage,
        speaker: "shubh",
        model: "bulbul:v3",
        speech_sample_rate: 24000,
        pace: emotionParams.pace
      };

      const response = await fetch('https://api.sarvam.ai/text-to-speech/stream', {
        method: 'POST',
        headers: {
          'api-subscription-key': sarvamKey,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(payload)
      });

      if (!response.ok) {
        throw new Error(`Sarvam Stream API returned error: ${response.status}`);
      }

      for await (const chunk of response.body) {
        res.write(chunk);
        writeStream.write(chunk);
      }
      res.end();
      writeStream.end();
      return;
    } catch (err) {
      writeStream.end();
      fs.unlink(cacheFilePath, () => {}); // Delete corrupted cache file
      console.error("Sarvam stream error:", err.message);
      if (!res.headersSent) {
          res.status(500).send("Sarvam stream failed: " + err.message);
      } else {
          res.end();
      }
      return;
    }
  }

  res.status(400).send("Invalid provider or missing key");
});

// Create server and WebSocket server for streaming audio/commands (useful for VAD/barge-in later)
const server = http.createServer(app);
const wss = new WebSocket.Server({ server });

wss.on('connection', (ws) => {
  console.log('Client connected to local WebSocket server');

  let sarvamWs = null;
  let isConnecting = false;
  let bufferedChunks = [];
  let lastDetectedLanguage = 'en-IN';

  function safeSend(socket, payload) {
    if (socket && socket.readyState === WebSocket.OPEN) {
      try {
        socket.send(JSON.stringify(payload));
      } catch (err) {
        console.error("Error in safeSend:", err.message);
      }
    }
  }

  function initSarvamConnection() {
    if (sarvamWs || isConnecting) return;
    
    const sarvamKey = process.env.SARVAM_API_KEY;
    if (!sarvamKey || sarvamKey === 'your_sarvam_api_key_here') {
      console.warn("No valid SARVAM_API_KEY. STT WebSocket streaming will be disabled.");
      return;
    }

    isConnecting = true;
    console.log("Connecting dynamically to Sarvam STT WebSocket...");

    try {
      // Removed language_code=en-IN to allow Sarvam saaras:v3 to auto-detect and output native Gujarati/Hindi scripts
      const sarvamUrl = 'wss://api.sarvam.ai/speech-to-text/ws?model=saaras:v3&mode=transcribe&sample_rate=16000';
      sarvamWs = new WebSocket(sarvamUrl, {
        headers: {
          'api-subscription-key': sarvamKey
        }
      });

      sarvamWs.on('open', () => {
        console.log('Sarvam STT WebSocket connected');
        isConnecting = false;

        // Flush any buffered chunks captured during connection opening
        while (bufferedChunks.length > 0) {
          const chunk = bufferedChunks.shift();
          if (sarvamWs && sarvamWs.readyState === WebSocket.OPEN) {
            try {
              const base64Audio = chunk.toString('base64');
              const audioPayload = {
                audio: {
                  data: base64Audio,
                  sample_rate: "16000",
                  encoding: "audio/wav"
                }
              };
              sarvamWs.send(JSON.stringify(audioPayload));
            } catch (e) {
              console.error("Error sending buffered chunk to Sarvam:", e.message);
            }
          }
        }
      });

      sarvamWs.on('message', async (data) => {
        try {
          console.log("Sarvam STT raw packet received:", data.toString());
          const parsed = JSON.parse(data.toString());
          
          if (parsed.type === 'data' && parsed.data && parsed.data.transcript) {
            const transcriptText = parsed.data.transcript;
            
            // Relay STT transcript message back to frontend client as final
            safeSend(ws, {
              type: 'stt-response',
              transcript: transcriptText,
              is_final: true
            });

            console.log(`Speech turn final transcript received: "${transcriptText}".`);
            
            // Detect language
            let detectedLanguage = detectLanguage(transcriptText);
            
            // If English is detected but it's a very short phrase (e.g. "Shampoo"), 
            // stick to the last detected language to maintain conversation context
            const wordsCount = transcriptText.trim().split(/\s+/).length;
            if (detectedLanguage === 'en-IN' && wordsCount <= 2 && lastDetectedLanguage !== 'en-IN') {
              detectedLanguage = lastDetectedLanguage;
            } else {
              lastDetectedLanguage = detectedLanguage;
            }
            
            console.log(`Detected Language: ${detectedLanguage}`);

            // Query LLM (Prefer Gemini if API key exists, fallback to local Ollama)
            let replyText = "";
            let usedModel = "";
            const llmStartTime = Date.now();
            
            // Normalize transcript for caching
            const normalizedText = transcriptText.toLowerCase().replace(/[^\w\s\u0900-\u0A7F]/g, '').trim();
            const cacheKey = `${detectedLanguage}:${normalizedText}`;

            if (llmCache.has(cacheKey)) {
              replyText = llmCache.get(cacheKey);
              usedModel = 'cache';
              console.log(`[CACHE HIT] Returning cached LLM response for: "${normalizedText}"`);
            } else {
              if (process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY !== 'your_gemini_api_key_here') {
                replyText = await queryGeminiLLM(transcriptText, detectedLanguage);
                usedModel = 'gemini';
              } else {
                const category = quickCategorize(transcriptText);
                replyText = RESPONSE_CACHE[category] || "Sorry, I couldn't process that.";
                usedModel = 'static';
              }
              if (replyText) llmCache.set(cacheKey, replyText);
            }
            
            const serverTotalMs = Date.now() - llmStartTime;

            safeSend(ws, {
              type: 'bot-response',
              text: replyText,
              category: usedModel,
              userText: transcriptText,
              language: detectedLanguage,
              latency: {
                categorization_ms: serverTotalMs,
                server_total_ms: serverTotalMs
              }
            });
          }
        } catch (err) {
          console.error("Error processing Sarvam STT message:", err);
        }
      });

      sarvamWs.on('error', (err) => {
        if (err.message.includes('closed before the connection was established')) {
          console.log("Sarvam STT connection aborted (client disconnected early).");
        } else {
          console.error("Sarvam STT WebSocket error:", err);
        }
        
        safeSend(ws, {
          type: 'stt-error',
          message: err.message || 'Sarvam STT connection error'
        });
        isConnecting = false;
      });

      sarvamWs.on('close', (code, reason) => {
        const reasonStr = reason ? reason.toString() : '';
        console.log(`Sarvam STT WebSocket closed. Code: ${code}, Reason: ${reasonStr || 'None'}`);
        
        // Notify the frontend client if it closed with an error code (non-normal close or with error reason)
        if (code !== 1000 || reasonStr.toLowerCase().includes('error') || reasonStr.toLowerCase().includes('limit')) {
          safeSend(ws, {
            type: 'stt-error',
            message: reasonStr || `Sarvam STT closed (code ${code})`
          });
        }
        
        sarvamWs = null;
        isConnecting = false;
      });

    } catch (err) {
      console.error("Error establishing connection to Sarvam STT:", err);
      safeSend(ws, {
        type: 'stt-error',
        message: 'Could not connect to Sarvam STT server'
      });
      isConnecting = false;
    }
  }

  ws.on('message', (message) => {
    // If client sends binary audio (PCM buffer), pipe it to Sarvam STT
    if (Buffer.isBuffer(message)) {
      if (!sarvamWs && !isConnecting) {
        initSarvamConnection();
      }

      if (sarvamWs && sarvamWs.readyState === WebSocket.OPEN) {
        try {
          const base64Audio = message.toString('base64');
          const audioPayload = {
            audio: {
              data: base64Audio,
              sample_rate: "16000",
              encoding: "audio/wav"
            }
          };
          sarvamWs.send(JSON.stringify(audioPayload));
        } catch (err) {
          console.error("Error sending message buffer to Sarvam:", err.message);
        }
      } else if (isConnecting) {
        bufferedChunks.push(message);
      }
    } else {
      // Handle control string inputs
      try {
        const data = JSON.parse(message.toString());
        if (data.type === 'ping') {
          safeSend(ws, { type: 'pong', timestamp: Date.now() });
        } else if (data.type === 'interrupt') {
          console.log("Barge-in: client requested interruption of playback");
          if (sarvamWs) {
            try {
              sarvamWs.terminate();
            } catch (e) {}
            sarvamWs = null;
          }
          bufferedChunks = [];
        } else if (data.type === 'flush') {
          console.log("Client requested flush (user stopped speaking)");
          if (sarvamWs && sarvamWs.readyState === WebSocket.OPEN) {
            sarvamWs.send(JSON.stringify({ flush_signal: true }));
          }
        }
      } catch (e) {
        console.error("Error parsing message from client:", e);
      }
    }
  });

  ws.on('close', () => {
    console.log('Client disconnected from local WebSocket');
    if (sarvamWs) {
      try {
        sarvamWs.terminate();
      } catch (e) {}
      sarvamWs = null;
    }
  });
});

server.listen(PORT, () => {
  console.log(`Backend server running on http://localhost:${PORT}`);
});
