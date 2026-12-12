const express = require('express');
const router = express.Router();
const cors = require('cors');
const prisma = require('../lib/prisma');
const { getWidgetSchema } = require('../controllers/widgetPublicController');
const {
  createSession,
  saveMessage,
  interceptTransfer,
  updateSession,
  extractSessionTranscript
} = require('../controllers/chatController');

const multer = require('multer');
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
const { exec } = require('child_process');
const util = require('util');
const execPromise = util.promisify(exec);

const CACHE_DIR = path.join(__dirname, '..', '..', 'cache', 'tts');
if (!fs.existsSync(CACHE_DIR)) {
  fs.mkdirSync(CACHE_DIR, { recursive: true });
}

// Ensure upload directory exists
const uploadDir = path.join(__dirname, '../../../uploads/recordings');
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

// Multer Storage Configuration
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, uploadDir);
  },
  filename: (req, file, cb) => {
    const { sessionId } = req.params;
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    const ext = path.extname(file.originalname) || '.wav';
    cb(null, `recording-${sessionId}-${uniqueSuffix}${ext}`);
  }
});

const upload = multer({ storage });



// Map endpoints natively to what your SimulatorWidget needs and what your backend flow engine runs
router.get('/agents/:agentId/init', getWidgetSchema);
router.post('/chat/sessions', createSession);
router.post('/chat/sessions/:sessionId/messages', saveMessage);
router.patch('/chat/sessions/:sessionId/transfer', interceptTransfer);
router.patch('/chat/sessions/:sessionId', updateSession);
router.post('/chat/sessions/:sessionId', updateSession); // Alias for navigator.sendBeacon
router.post('/chat/sessions/:sessionId/extract', extractSessionTranscript);

// Endpoint to handle call recording uploads
router.post('/chat/sessions/:sessionId/recording', upload.single('recording'), async (req, res, next) => {
  try {
    const { sessionId } = req.params;
    const { duration } = req.body; // In seconds
    
    if (!req.file) {
      return res.status(400).json({ error: 'No audio file received.' });
    }

    const originalPath = req.file.path;
    const ext = path.extname(originalPath).toLowerCase();
    
    if (ext === '.webm') {
      // Check magic bytes to ensure it's actually a WebM file (starts with 1A 45 DF A3)
      let isWebM = false;
      try {
        const stats = fs.statSync(originalPath);
        const buffer = Buffer.alloc(16);
        const fd = fs.openSync(originalPath, 'r');
        const bytesRead = fs.readSync(fd, buffer, 0, 16, 0);
        fs.closeSync(fd);
        console.log(`[Recording Upload] Uploaded file size: ${stats.size} bytes. First 16 bytes: ${buffer.slice(0, bytesRead).toString('hex')}`);
        isWebM = bytesRead >= 4 && buffer[0] === 0x1A && buffer[1] === 0x45 && buffer[2] === 0xDF && buffer[3] === 0xA3;
      } catch (readErr) {
        console.error("[Recording Upload] Failed to read magic bytes of uploaded file:", readErr);
      }

      if (isWebM) {
        const tempPath = `${originalPath}.tmp.webm`;
        
        // Rename original file to temp path
        fs.renameSync(originalPath, tempPath);
        
        try {
          // Remux WebM using ffmpeg to correct metadata (duration, cues/index for seeking)
          console.log(`[FFmpeg] Remuxing WebM to restore seekability metadata: ${originalPath}`);
          await execPromise(`ffmpeg -y -i "${tempPath}" -c copy "${originalPath}"`);
          console.log(`[FFmpeg] WebM remuxing successful.`);
          
          // Clean up temp file
          if (fs.existsSync(tempPath)) {
            fs.unlinkSync(tempPath);
          }
        } catch (ffmpegErr) {
          if (ffmpegErr.message && (ffmpegErr.message.includes('not recognized') || ffmpegErr.message.includes('ENOENT') || ffmpegErr.message.includes('not found') || ffmpegErr.message.includes('not recognized as an internal or external command'))) {
            console.warn("[FFmpeg] Warning: ffmpeg is not installed or not in System PATH. Skipping WebM metadata restoration and using raw recording.");
          } else {
            console.error("[FFmpeg] Failed to remux WebM:", ffmpegErr.message || ffmpegErr);
          }
          // Fallback: restore original file from temp path if ffmpeg fails
          if (fs.existsSync(tempPath)) {
            if (fs.existsSync(originalPath)) {
              fs.unlinkSync(originalPath);
            }
            fs.renameSync(tempPath, originalPath);
          }
        }
      } else {
        console.warn(`[Recording Upload] Uploaded file has .webm extension but lacks WebM magic signature. Skipping FFmpeg remuxing.`);
      }
    } else {
      console.log(`[Recording Upload] Uploaded file format is ${ext}. Skipping FFmpeg remuxing.`);
    }

    const relativeUrl = `/api/uploads/recordings/${req.file.filename}`;
    
    const updated = await prisma.chatSession.update({
      where: { id: sessionId },
      data: {
        recordingUrl: relativeUrl,
        recordingDuration: duration ? parseInt(duration, 10) : null
      }
    });

    if (global.io) {
      global.io.emit('session_queue_updated', { sessionId, status: updated.status });
    }

    return res.status(200).json({
      success: true,
      recordingUrl: relativeUrl,
      recordingDuration: updated.recordingDuration
    });
  } catch (error) {
    next(error);
  }
});

// =======================================================
// Mock Restaurant API Endpoints for testing
// =======================================================
// Helper to parse and convert time entries
function normalizeTime(timeStr) {
  if (!timeStr) return null;
  const cleanStr = timeStr.trim().toLowerCase();
  
  // 1. Match 24-hour time entries (e.g., "19:00", "19", "07:30")
  const match24 = cleanStr.match(/^(\d{1,2})(?::(\d{2}))?$/);
  if (match24) {
    let hours = parseInt(match24[1], 10);
    let minutes = match24[2] ? parseInt(match24[2], 10) : 0;
    
    if (hours >= 0 && hours < 24 && minutes >= 0 && minutes < 60) {
      const ampm = hours >= 12 ? 'PM' : 'AM';
      hours = hours % 12;
      hours = hours ? hours : 12; // Convert 0 to 12
      const minStr = minutes ? `:${minutes.toString().padStart(2, '0')}` : '';
      return `${hours}${minStr} ${ampm}`;
    }
  }
  
  // 2. Validate standard 12-hour entries (e.g. "7 PM", "9:30 AM")
  if (cleanStr.includes('am') || cleanStr.includes('pm')) {
    const match12 = cleanStr.match(/^(\d{1,2})(?::(\d{2}))?\s*(am|pm)$/);
    if (match12) {
      const hours = parseInt(match12[1], 10);
      if (hours >= 1 && hours <= 12) {
        return timeStr.toUpperCase();
      }
    }
  }
  
  return null; // Return null if format is invalid
}

router.get('/restaurant/check-availability', (req, res) => {
  const partySize = parseInt(req.query.party_size || '2', 10);
  const rawTime = req.query.booking_time || '';
  
  // Normalize the input time
  const bookingTime = normalizeTime(rawTime);
  
  // If the time is invalid, return a specific error flag in the response
  if (!bookingTime) {
    console.log(`[Restaurant API] Invalid time format received: "${rawTime}"`);
    return res.status(200).json({
      available: false,
      invalid_time: true,
      message: "Please enter a valid time slot (e.g., 7 PM or 19:00)."
    });
  }
  
  console.log(`[Restaurant API] Checking availability for Party of ${partySize} at ${bookingTime}`);
  
  // Rule: We are fully booked at "9 PM" or for groups of exactly 13
  if (bookingTime.includes('9 PM') || bookingTime.includes('9:00 PM') || bookingTime.includes('9 pm') || bookingTime.includes('9:00 pm') || bookingTime.includes('9:00pm')  ) {
    return res.status(200).json({
      available: false,
      reason: "No tables left for this time slot or size."
    });
  }
  
  return res.status(200).json({
    available: true,
    table_id: `Table-${Math.floor(Math.random() * 20) + 1}`,
    message: `Slot available at ${bookingTime}!`,
    normalized_time: bookingTime
  });
});

router.post('/restaurant/book', (req, res) => {
  const { user_name, party_size, booking_time, special_requests } = req.body;
  
  console.log(`[Restaurant API] Creating booking for ${user_name} (Party size: ${party_size})`);
  
  const bookingId = `RES-${Math.floor(1000 + Math.random() * 9000)}`;
  
  return res.status(200).json({
    status: "confirmed",
    booking_id: bookingId,
    message: `Table booked successfully for ${user_name || 'Guest'}!`
  });
});

router.post('/restaurant/cancel', (req, res) => {
  const { booking_id } = req.body;
  
  console.log(`[Restaurant API] Cancelling booking: ${booking_id}`);
  
  if (!booking_id) {
    return res.status(400).json({ error: "Missing booking_id" });
  }
  
  return res.status(200).json({
    status: "cancelled",
    message: `Reservation ${booking_id} has been successfully cancelled.`
  });
});

router.get('/agents/:agentId/voice-settings', async (req, res) => {
  try {
    const { agentId } = req.params;
    const agent = await prisma.agent.findUnique({
      where: { id: agentId },
      select: {
        voiceModel: true,
        voiceRate: true,
        voicePitch: true,
        voiceLang: true,
        sttModel: true,
        missedCallTimeout: true,
        voicemailTimeout: true
      }
    });
    if (!agent) {
      return res.status(404).json({ error: 'Agent not found' });
    }
    return res.status(200).json(agent);
  } catch (err) {
    console.error('[Public API] Error fetching agent voice settings:', err);
    return res.status(500).json({ error: err.message });
  }
});

// Public text-to-speech route for landing page voice demos & embeddable widgets
// Helper to split text into chunks strictly under Google Translate's 200-character limit
function splitTextIntoChunks(text, maxLength = 180) {
  const sentences = text.match(/[^.!?]+[.!?]+|[^.!?]+/g) || [text];
  const chunks = [];
  let currentChunk = '';

  for (let sentence of sentences) {
    sentence = sentence.trim();
    if (!sentence) continue;

    if ((currentChunk + ' ' + sentence).length <= maxLength) {
      currentChunk = currentChunk ? currentChunk + ' ' + sentence : sentence;
    } else {
      if (currentChunk) {
        chunks.push(currentChunk);
      }
      if (sentence.length > maxLength) {
        let words = sentence.split(' ');
        let subChunk = '';
        for (let word of words) {
          if ((subChunk + ' ' + word).length <= maxLength) {
            subChunk = subChunk ? subChunk + ' ' + word : word;
          } else {
            chunks.push(subChunk);
            subChunk = word;
          }
        }
        if (subChunk) {
          currentChunk = subChunk;
        } else {
          currentChunk = '';
        }
      } else {
        currentChunk = sentence;
      }
    }
  }
  if (currentChunk) {
    chunks.push(currentChunk);
  }
  return chunks;
}

// Helper to stream Google TTS audio as a reliable fallback when premium APIs fail or run out of quota
async function streamGoogleTtsFallback(text, res, originalReason) {
  console.warn(`[Public TTS Fallback] Routing request to Google TTS due to: ${originalReason}`);
  try {
    const chunks = splitTextIntoChunks(text, 170);
    const buffers = [];
    console.log(`[Public TTS Fallback] Splitting text into ${chunks.length} chunks for Google Translate...`);

    for (const chunk of chunks) {
      const googleTtsUrl = `https://translate.google.com/translate_tts?ie=UTF-8&tl=en&client=tw-ob&q=${encodeURIComponent(chunk)}`;
      const ttsResponse = await fetch(googleTtsUrl, {
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/100.0.0.0 Safari/537.36'
        }
      });
      if (ttsResponse.ok) {
        const arrayBuffer = await ttsResponse.arrayBuffer();
        buffers.push(Buffer.from(arrayBuffer));
      } else {
        console.error(`[Public TTS Fallback] Failed to fetch chunk: "${chunk}"`);
      }
    }

    if (buffers.length === 0) {
      throw new Error('Failed to fetch any audio chunks from Google Translate TTS');
    }

    const mergedBuffer = Buffer.concat(buffers);
    res.set('Content-Type', 'audio/mpeg');
    res.set('X-TTS-Characters-Used', text.length.toString());
    res.set('Access-Control-Expose-Headers', 'X-TTS-Characters-Used');
    return res.send(mergedBuffer);
  } catch (googleErr) {
    console.error('[Public TTS Fallback] Google TTS connection error:', googleErr);
    return res.status(500).json({ error: `Google TTS fallback failed: ${googleErr.message}` });
  }
}

router.post('/tts', async (req, res) => {
  try {
    const { text, option, agentId } = req.body;
    if (!text) {
      return res.status(400).json({ error: 'Text is required' });
    }

    // ── CASE 1: If it's a widget request with agentId ──
    if (agentId) {
      console.log(`[Public TTS] Processing widget speech request for agentId: ${agentId}`);
      
      let customVoiceModel = null;
      let userId = null;
      let agentVoiceSettings = null;

      const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(agentId);
      if (isUuid) {
        try {
          const agent = await prisma.agent.findUnique({
            where: { id: agentId },
            select: {
              createdById: true,
              voiceModel: true,
              voiceRate: true,
              voicePitch: true,
              voiceLang: true
            }
          });
          if (agent) {
            userId = agent.createdById;
            agentVoiceSettings = agent;
          }
        } catch (err) {
          console.error('[Public TTS] Error fetching agent owner/settings:', err);
        }
      }

      if (userId) {
        try {
          if (agentVoiceSettings && agentVoiceSettings.voiceModel) {
            const isModelUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(agentVoiceSettings.voiceModel);
            if (isModelUuid) {
              customVoiceModel = await prisma.managedModel.findFirst({
                where: {
                  userId: userId,
                  category: { in: ['tts', 'voice'] },
                  id: agentVoiceSettings.voiceModel,
                  status: 'active'
                },
                include: { apiKey: true }
              });
            }
            if (!customVoiceModel) {
              customVoiceModel = await prisma.managedModel.findFirst({
                where: {
                  userId: userId,
                  category: { in: ['tts', 'voice'] },
                  modelId: agentVoiceSettings.voiceModel,
                  status: 'active'
                },
                include: { apiKey: true }
              });
            }
          }

          if (!customVoiceModel) {
            customVoiceModel = await prisma.managedModel.findFirst({
              where: {
                userId: userId,
                category: { in: ['tts', 'voice'] },
                status: 'active'
              },
              include: { apiKey: true }
            });
          }
        } catch (err) {
          console.error('[Public TTS] Error fetching voice managed model:', err);
        }
      }

      // If ElevenLabs is configured for the agent
      if (customVoiceModel && customVoiceModel.provider.toLowerCase() === 'elevenlabs') {
        const apiKey = customVoiceModel.apiKey ? customVoiceModel.apiKey.value : process.env.ELEVENLABS_API_KEY;
        const CACHE_DIR = path.join(__dirname, '..', '..', 'cache', 'tts');
        if (!fs.existsSync(CACHE_DIR)) {
          fs.mkdirSync(CACHE_DIR, { recursive: true });
        }

        let voiceId = '21m00Tcm4TlvDq8ikWAM';
        let modelId = 'eleven_multilingual_v2';
        let outputFormat = 'mp3_44100_128';

        if (customVoiceModel.modelId) {
          const parts = customVoiceModel.modelId.split(':');
          if (parts[0]) voiceId = parts[0];
          if (parts[1]) modelId = parts[1];
          if (parts[2]) outputFormat = parts[2];
        }

        if (apiKey) {
          const crypto = require('crypto');
          const hash = crypto.createHash('md5').update(`${text}_${voiceId}_${modelId}_${outputFormat}`).digest('hex');
          const cachePath = path.join(CACHE_DIR, `${hash}.mp3`);

          if (fs.existsSync(cachePath)) {
            console.log(`[Public TTS] Cache HIT - serving from cache.`);
            const buffer = fs.readFileSync(cachePath);
            prisma.voiceLog.create({
              data: {
                agentId: agentId || null,
                userId: userId || null,
                provider: 'elevenlabs',
                type: 'tts',
                characters: text.length,
                cost: 0.0
              }
            }).catch(err => console.error('[Public TTS Log] Error saving cache voiceLog:', err));

            res.set('Content-Type', 'audio/mpeg');
            res.set('X-TTS-Characters-Used', '0');
            res.set('Access-Control-Expose-Headers', 'X-TTS-Characters-Used');
            return res.send(buffer);
          }

          console.log(`[Public TTS] Invoking ElevenLabs for voice: ${voiceId}`);
          try {
            const { ElevenLabsClient } = require('@elevenlabs/elevenlabs-js');
            const elevenlabs = new ElevenLabsClient({ apiKey });
            const audioStream = await elevenlabs.textToSpeech.convert(voiceId, {
              text: text,
              modelId: modelId,
              outputFormat: outputFormat
            });

            const chunks = [];
            for await (const chunk of audioStream) {
              chunks.push(chunk);
            }
            const buffer = Buffer.concat(chunks);
            
            // Check if ElevenLabs actually returned a JSON error payload instead of audio
            if (buffer.length > 0 && buffer[0] === 123) { // 123 is '{'
              const textContent = buffer.toString('utf8');
              try {
                const parsed = JSON.parse(textContent);
                if (parsed.detail || parsed.error) {
                  throw new Error(parsed.detail?.message || parsed.error?.message || textContent);
                }
              } catch (jsonErr) {
                throw new Error("Received invalid audio format (likely API error): " + textContent.substring(0, 150));
              }
            }

            fs.writeFileSync(cachePath, buffer);
            prisma.voiceLog.create({
              data: {
                agentId: agentId || null,
                userId: userId || null,
                provider: 'elevenlabs',
                type: 'tts',
                characters: text.length,
                cost: (text.length / 1000) * 0.015
              }
            }).catch(err => console.error('[Public TTS Log] Error saving voiceLog:', err));

            res.set('Content-Type', 'audio/mpeg');
            res.set('X-TTS-Characters-Used', text.length.toString());
            res.set('Access-Control-Expose-Headers', 'X-TTS-Characters-Used');
            return res.send(buffer);
          } catch (err) {
            console.error('[Public TTS] ElevenLabs generation failed:', err);
            return await streamGoogleTtsFallback(text, res, `ElevenLabs API error: ${err.message}`);
          }
        }
      }

      // OpenAI Fallback for Agent
      if (customVoiceModel && (customVoiceModel.provider.toLowerCase() === 'openai' || customVoiceModel.provider.toLowerCase() === 'openai-tts')) {
        const apiKey = customVoiceModel.apiKey ? customVoiceModel.apiKey.value : process.env.OPENAI_API_KEY;
        const voiceId = customVoiceModel.modelId || 'alloy';
        if (apiKey) {
          try {
            const response = await fetch('https://api.openai.com/v1/audio/speech', {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${apiKey}`
              },
              body: JSON.stringify({
                model: 'tts-1',
                input: text,
                voice: voiceId
              })
            });
            if (response.ok) {
              const buffer = await response.arrayBuffer();
              prisma.voiceLog.create({
                data: {
                  agentId: agentId || null,
                  userId: userId || null,
                  provider: 'openai',
                  type: 'tts',
                  characters: text.length,
                  cost: (text.length / 1000) * 0.015
                }
              }).catch(err => console.error('[Public OpenAI TTS Log] Error saving voiceLog:', err));

              res.set('Content-Type', 'audio/mpeg');
              res.set('X-TTS-Characters-Used', text.length.toString());
              res.set('Access-Control-Expose-Headers', 'X-TTS-Characters-Used');
              return res.send(Buffer.from(buffer));
            } else {
              const errText = await response.text();
              console.error('[Public TTS] OpenAI generation failed:', errText);
              return await streamGoogleTtsFallback(text, res, `OpenAI API failed: ${errText}`);
            }
          } catch (err) {
            console.error('[Public TTS] OpenAI generation error:', err);
            return await streamGoogleTtsFallback(text, res, `OpenAI connection error: ${err.message}`);
          }
        }
      }
      
      // Sarvam AI for Agent
      if (customVoiceModel && (customVoiceModel.provider.toLowerCase() === 'sarvam' || customVoiceModel.provider.toLowerCase() === 'sarvam-tts' || customVoiceModel.provider.toLowerCase() === 'sarvamai')) {
        const apiKey = customVoiceModel.apiKey ? customVoiceModel.apiKey.value : process.env.SARVAM_API_KEY;
        
        let voiceId = 'shubh';
        let sarvamModel = 'bulbul:v3';
        let langCode = agentVoiceSettings?.voiceLang || 'hi-IN';

        if (customVoiceModel.modelId) {
          if (customVoiceModel.modelId.includes(';')) {
            const parts = customVoiceModel.modelId.split(';');
            if (parts[0]) voiceId = parts[0];
            if (parts[1]) sarvamModel = parts[1];
            if (parts[2]) langCode = parts[2];
          } else if (customVoiceModel.modelId.includes(':')) {
            const parts = customVoiceModel.modelId.split(':');
            if (parts.length === 4) {
              voiceId = parts[0];
              sarvamModel = `${parts[1]}:${parts[2]}`;
              langCode = parts[3];
            } else {
              if (parts[0]) voiceId = parts[0];
              if (parts[1]) sarvamModel = parts[1];
              if (parts[2]) langCode = parts[2];
            }
          } else {
            voiceId = customVoiceModel.modelId;
          }
        }

        if (apiKey) {
          const cachePath = path.join(CACHE_DIR, `sarvam_${voiceId}_${Buffer.from(text).toString('base64').substring(0, 100)}.wav`);
          if (fs.existsSync(cachePath)) {
            console.log(`[Public TTS] Cache HIT for Sarvam - serving from cache: ${cachePath}`);
            const buffer = fs.readFileSync(cachePath);
            prisma.voiceLog.create({
              data: {
                agentId: agentId || null,
                userId: userId || null,
                provider: 'sarvam',
                type: 'tts',
                characters: text.length,
                cost: 0.0
              }
            }).catch(err => console.error('[Public Sarvam TTS Log] Error saving cache voiceLog:', err));

            res.set('Content-Type', 'audio/wav');
            res.set('X-TTS-Characters-Used', '0');
            res.set('Access-Control-Expose-Headers', 'X-TTS-Characters-Used');
            return res.send(buffer);
          }

          console.log(`[Public TTS] Cache MISS - Invoking Sarvam AI for speaker: ${voiceId}, model: ${sarvamModel}, lang: ${langCode}`);
          try {
            const response = await fetch('https://api.sarvam.ai/text-to-speech', {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                'api-subscription-key': apiKey
              },
              body: JSON.stringify({
                text: text,
                target_language_code: langCode,
                speaker: voiceId,
                model: sarvamModel,
                properties: {
                  pace: 1.0,
                  temperature: 0.6,
                  output_audio_codec: 'wav',
                  speech_sample_rate: 24000
                }
              })
            });

            if (response.ok) {
              const data = await response.json();
              if (data.audios && data.audios[0]) {
                const buffer = Buffer.from(data.audios[0], 'base64');
                fs.writeFileSync(cachePath, buffer);
                prisma.voiceLog.create({
                  data: {
                    agentId: agentId || null,
                    userId: userId || null,
                    provider: 'sarvam',
                    type: 'tts',
                    characters: text.length,
                    cost: (text.length / 1000) * 0.01 // simulated cost for Sarvam AI
                  }
                }).catch(err => console.error('[Public Sarvam TTS Log] Error saving voiceLog:', err));

                res.set('Content-Type', 'audio/wav');
                res.set('X-TTS-Characters-Used', text.length.toString());
                res.set('Access-Control-Expose-Headers', 'X-TTS-Characters-Used');
                return res.send(buffer);
              } else {
                console.error('[Public TTS] Sarvam API returned empty audio array.');
                return await streamGoogleTtsFallback(text, res, 'Sarvam API returned no audio');
              }
            } else {
              const errText = await response.text();
              console.error('[Public TTS] Sarvam API failed:', errText);
              return await streamGoogleTtsFallback(text, res, `Sarvam API failed: ${errText}`);
            }
          } catch (err) {
            console.error('[Public TTS] Sarvam AI connection error:', err);
            return await streamGoogleTtsFallback(text, res, `Sarvam AI connection error: ${err.message}`);
          }
        }
      }

      // Final Google TTS Fallback (ensures audio always works even without premium API keys!)
      console.log(`[Public TTS] No active voice model found. Using Google TTS fallback for text: ${text}`);
      return await streamGoogleTtsFallback(text, res, 'No active voice model integration available');

      return res.status(200).json({ fallback: true, reason: 'No active voice model integration available.' });
    }

    // ── CASE 2: Landing page demo request (option 1, 2, or 3) ──
    if (!option) {
      return res.status(400).json({ error: 'Option (1, 2, or 3) or agentId is required.' });
    }

    const apiKey = process.env.SARVAM_API_KEY || 'sk_x7o7idmd_Ir8cZ3AovwzcxQaKKxIbzzpN';
    if (!apiKey) {
      console.error('[Public TTS] SARVAM_API_KEY is not defined');
      return res.status(500).json({ error: 'Sarvam AI is not configured on the server.' });
    }

    let speaker = 'shubh';
    const optStr = String(option).toLowerCase();
    if (optStr === '1' || optStr === 'shreya' || optStr === 'neha') {
      speaker = 'shreya';
    } else if (optStr === '2' || optStr === 'shubh') {
      speaker = 'shubh';
    } else if (optStr === '3' || optStr === 'ishita') {
      speaker = 'ishita';
    }

    const hash = crypto.createHash('md5').update(`${text}_${speaker}_bulbul:v3_hi-IN`).digest('hex');
    const cachePath = path.join(CACHE_DIR, `${hash}.wav`);

    if (fs.existsSync(cachePath)) {
      console.log(`[Public TTS] Cache HIT for speaker ${speaker} - serving from cache.`);
      const buffer = fs.readFileSync(cachePath);
      res.set('Content-Type', 'audio/wav');
      return res.send(buffer);
    }

    console.log(`[Public TTS] Generating speech using landing page option ${option} (Speaker: ${speaker})`);
    const response = await fetch('https://api.sarvam.ai/text-to-speech', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'api-subscription-key': apiKey
      },
      body: JSON.stringify({
        text: text,
        target_language_code: 'hi-IN',
        speaker: speaker,
        model: 'bulbul:v3',
        properties: {
          pace: 1.0,
          temperature: 0.6,
          output_audio_codec: 'wav',
          speech_sample_rate: 24000
        }
      })
    });

    if (response.ok) {
      const data = await response.json();
      if (data.audios && data.audios[0]) {
        const buffer = Buffer.from(data.audios[0], 'base64');
        fs.writeFileSync(cachePath, buffer);
        res.set('Content-Type', 'audio/wav');
        return res.send(buffer);
      } else {
        console.error('[Public TTS] Sarvam API returned empty audio array.');
        return res.status(500).json({ error: 'Sarvam API returned no audio.' });
      }
    } else {
      const errText = await response.text();
      console.error('[Public TTS] Sarvam demo API failed:', errText);
      return res.status(500).json({ error: `Failed to synthesize speech using Sarvam demo: ${errText}` });
    }
  } catch (err) {
    console.error('[Public TTS] Error during synthesis:', err);
    return res.status(500).json({ error: err.message });
  }
});

// 🌐 Public "Custom Plan" quote request from the landing page (no login required)
router.post('/public-custom-quote', require('../controllers/authController').requestPublicCustomQuote);

module.exports = router;