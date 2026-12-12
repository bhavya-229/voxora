const express = require('express');
const router = express.Router();
const multer = require('multer');
const fs = require('fs');
const path = require('path');
const prisma = require('../lib/prisma');
const { ElevenLabsClient } = require('@elevenlabs/elevenlabs-js');

// Ensure temp upload directory exists
const tempDir = path.join(__dirname, '../../../uploads/temp');
if (!fs.existsSync(tempDir)) {
  fs.mkdirSync(tempDir, { recursive: true });
}

const upload = multer({ dest: tempDir });

router.post('/', upload.single('audio'), async (req, res) => {
  let originalPath = null;
  let tempWavPath = null;

  const cleanupFiles = () => {
    try {
      if (originalPath && fs.existsSync(originalPath)) {
        fs.unlinkSync(originalPath);
      }
      if (tempWavPath && fs.existsSync(tempWavPath)) {
        fs.unlinkSync(tempWavPath);
      }
    } catch (err) {
      console.error('[STT Cleanup] Error cleaning up files:', err);
    }
  };

  try {
    const { agentId, staffId } = req.body;
    if (!req.file) {
      return res.status(400).json({ error: 'Audio file is required' });
    }

    originalPath = req.file.path;
    let inputPath = originalPath;

    // Convert WebM audio (from browser MediaRecorder) to WAV via ffmpeg to avoid corruption errors in ElevenLabs / Sarvam
    const isWebm = req.file.mimetype?.includes('webm') || req.file.originalname?.endsWith('.webm') || req.file.mimetype === 'audio/octet-stream';
    if (isWebm) {
      try {
        const { execSync } = require('child_process');
        tempWavPath = originalPath + '.wav';
        console.log(`[STT] Normalizing container: converting WebM to WAV via ffmpeg: ${originalPath} -> ${tempWavPath}`);
        execSync(`ffmpeg -y -i "${originalPath}" -ar 16000 -ac 1 "${tempWavPath}"`, { stdio: 'ignore' });
        inputPath = tempWavPath;
        // Update multer req.file settings to point to the newly created WAV file
        req.file.path = tempWavPath;
        req.file.mimetype = 'audio/wav';
      } catch (ffmpegErr) {
        console.error('[STT] FFmpeg conversion failed, trying raw file:', ffmpegErr.message);
      }
    }

    let customSttModel = null;
    let userId = null;
    let voiceLang = 'hi-IN';

    if (staffId) {
      try {
        const staff = await prisma.liveChatStaff.findUnique({
          where: { id: staffId },
          select: { sttModel: true }
        });
        if (staff && staff.sttModel) {
          const user = await prisma.user.findFirst();
          if (user) {
            userId = user.id;
            const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(staff.sttModel);
            if (isUuid) {
              customSttModel = await prisma.managedModel.findFirst({
                where: {
                  userId: userId,
                  category: 'stt',
                  id: staff.sttModel,
                  status: 'active'
                },
                include: { apiKey: true }
              });
            }
            if (!customSttModel) {
              customSttModel = await prisma.managedModel.findFirst({
                where: {
                  userId: userId,
                  category: 'stt',
                  modelId: staff.sttModel,
                  status: 'active'
                },
                include: { apiKey: true }
              });
            }
          }
        }
      } catch (err) {
        console.error('[STT] Error fetching staff STT settings:', err);
      }
    }

    if (!customSttModel && agentId) {
      const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(agentId);
      if (isUuid) {
        try {
          const agent = await prisma.agent.findUnique({
            where: { id: agentId },
            select: { createdById: true, sttModel: true, voiceLang: true }
          });
          if (agent) {
            userId = agent.createdById;
            if (agent.voiceLang) {
              voiceLang = agent.voiceLang;
            }
            if (agent.sttModel) {
              const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(agent.sttModel);
              if (isUuid) {
                customSttModel = await prisma.managedModel.findFirst({
                  where: {
                    userId: userId,
                    category: 'stt',
                    id: agent.sttModel,
                    status: 'active'
                  },
                  include: { apiKey: true }
                });
              }
              if (!customSttModel) {
                customSttModel = await prisma.managedModel.findFirst({
                  where: {
                    userId: userId,
                    category: 'stt',
                    modelId: agent.sttModel,
                    status: 'active'
                  },
                  include: { apiKey: true }
                });
              }
            }
          }
        } catch (err) {
          console.error('[STT] Error fetching agent owner/settings:', err);
        }
      }
    }

    if (!customSttModel && userId) {
      customSttModel = await prisma.managedModel.findFirst({
        where: {
          userId: userId,
          category: 'stt',
          status: 'active'
        },
        include: { apiKey: true }
      });
    }

    // ── CASE 1: ElevenLabs STT ──
    if (customSttModel && customSttModel.provider.toLowerCase() === 'elevenlabs') {
      const apiKey = customSttModel.apiKey ? customSttModel.apiKey.value : process.env.ELEVENLABS_API_KEY;
      const modelId = customSttModel.modelId || 'scribe_v2';

      if (apiKey) {
        console.log(`[STT] Invoking ElevenLabs STT for model: ${modelId}`);
        try {
          const elevenlabs = new ElevenLabsClient({ apiKey });
          const response = await elevenlabs.speechToText.convert({
            file: fs.createReadStream(inputPath),
            modelId: modelId
          });

          if (response && response.text) {
            // Log STT usage
            const durationSeconds = req.file ? Math.max(1.0, req.file.size / 32000) : 5.0;
            prisma.voiceLog.create({
              data: {
                agentId: agentId || null,
                userId: userId || null,
                provider: 'elevenlabs',
                type: 'stt',
                seconds: durationSeconds,
                cost: durationSeconds * 0.0001
              }
            }).catch(err => console.error('[STT Log] Error saving VoiceLog:', err));

            return res.status(200).json({ 
              text: response.text,
              charactersUsed: response.text.length
            });
          } else {
            console.warn('[STT] ElevenLabs transcription returned empty. Falling back to Groq.');
            return await transcribeWithGroq(inputPath, voiceLang, res, 'ElevenLabs returned empty transcription');
          }
        } catch (elevenErr) {
          console.error('[STT] ElevenLabs failed. Falling back to Groq:', elevenErr.message);
          return await transcribeWithGroq(inputPath, voiceLang, res, `ElevenLabs API failed: ${elevenErr.message}`);
        }
      }
    }

    // ── CASE 2: Sarvam STT ──
    if (customSttModel && (customSttModel.provider.toLowerCase() === 'sarvam' || customSttModel.provider.toLowerCase() === 'sarvamai')) {
      const apiKey = customSttModel.apiKey ? customSttModel.apiKey.value : process.env.SARVAM_API_KEY;
      const modelId = customSttModel.modelId || 'saaras:v3';

      if (apiKey) {
        console.log(`[STT] Invoking Sarvam STT for model: ${modelId}, language: ${voiceLang}`);
        try {
          const fileBuffer = fs.readFileSync(inputPath);
          const fileBlob = new Blob([fileBuffer], { type: 'audio/wav' });

          const formData = new FormData();
          formData.append('file', fileBlob, 'audio.wav');
          formData.append('model', modelId);
          formData.append('language_code', voiceLang);

          const response = await fetch('https://api.sarvam.ai/speech-to-text', {
            method: 'POST',
            headers: {
              'api-subscription-key': apiKey
            },
            body: formData
          });

          if (response.ok) {
            const data = await response.json();
            if (data && data.transcript) {
              // Log STT usage
              const durationSeconds = req.file ? Math.max(1.0, req.file.size / 32000) : 5.0;
              prisma.voiceLog.create({
                data: {
                  agentId: agentId || null,
                  userId: userId || null,
                  provider: 'sarvam',
                  type: 'stt',
                  seconds: durationSeconds,
                  cost: durationSeconds * 0.0001
                }
              }).catch(err => console.error('[STT Log] Error saving VoiceLog:', err));

              return res.status(200).json({ 
                text: data.transcript,
                charactersUsed: data.transcript.length
              });
            } else {
              console.warn('[STT] Sarvam returned empty transcription. Falling back to Groq.');
              return await transcribeWithGroq(inputPath, voiceLang, res, 'Sarvam returned empty response structure');
            }
          } else {
            const errText = await response.text();
            console.error('[STT] Sarvam STT API failed. Falling back to Groq:', errText);
            return await transcribeWithGroq(inputPath, voiceLang, res, `Sarvam STT failed: ${errText}`);
          }
        } catch (sarvamErr) {
          console.error('[STT] Sarvam failed. Falling back to Groq:', sarvamErr.message);
          return await transcribeWithGroq(inputPath, voiceLang, res, `Sarvam connection error: ${sarvamErr.message}`);
        }
      }
    }

    // ── CASE 3: No STT match or config found ──
    if (process.env.GROQ_API_KEY) {
      return await transcribeWithGroq(inputPath, voiceLang, res, 'No configured voice model provider found');
    }
    return res.status(400).json({ error: 'No active STT configuration found.' });
  } catch (error) {
    console.error('[STT] Route error:', error);
    return res.status(500).json({ error: error.message });
  } finally {
    cleanupFiles();
  }
});

// Groq Whisper STT Fallback Handler (completely free/generous quota)
async function transcribeWithGroq(inputPath, voiceLang, res, originalReason) {
  const groqApiKey = process.env.GROQ_API_KEY;
  if (!groqApiKey) {
    console.error(`[STT Fallback] Groq fallback failed: GROQ_API_KEY not set in env. Original error: ${originalReason}`);
    return res.status(500).json({ error: `Primary STT failed (${originalReason}) and no Groq fallback configured.` });
  }

  console.log(`[STT Fallback] Routing request to Groq Whisper API (Reason: ${originalReason})`);
  try {
    const fileBuffer = fs.readFileSync(inputPath);
    const fileBlob = new Blob([fileBuffer], { type: 'audio/wav' });

    const formData = new FormData();
    formData.append('file', fileBlob, 'audio.wav');
    formData.append('model', 'whisper-large-v3');
    
    if (voiceLang) {
      const lang = voiceLang.split('-')[0];
      formData.append('language', lang);
    }

    const response = await fetch('https://api.groq.com/openai/v1/audio/transcriptions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${groqApiKey}`
      },
      body: formData
    });

    if (response.ok) {
      const data = await response.json();
      if (data && data.text) {
        console.log(`[STT Fallback] Groq Whisper transcribed successfully: "${data.text.trim()}"`);
        return res.status(200).json({
          text: data.text.trim(),
          charactersUsed: data.text.length,
          fallbackUsed: true
        });
      }
    }
    const errText = await response.text();
    console.error(`[STT Fallback] Groq API error response:`, errText);
    return res.status(500).json({ error: `Groq Whisper STT fallback failed: ${errText}` });
  } catch (err) {
    console.error('[STT Fallback] Groq API connection error:', err);
    return res.status(500).json({ error: `Groq Whisper connection error: ${err.message}` });
  }
}

module.exports = router;
