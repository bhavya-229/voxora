const express = require('express');
const router = express.Router();
const prisma = require('../lib/prisma');
const { ElevenLabsClient } = require('@elevenlabs/elevenlabs-js');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const CACHE_DIR = path.join(__dirname, '..', '..', 'cache', 'tts');
if (!fs.existsSync(CACHE_DIR)) {
  fs.mkdirSync(CACHE_DIR, { recursive: true });
}


router.post('/', async (req, res) => {
  try {
    let { text, voice, agentId, staffId } = req.body;

    if (!text) {
      return res.status(400).json({ error: 'Text is required' });
    }

    if (typeof text === 'string') {
      const trimmed = text.trim();
      if ((trimmed.startsWith('{') && trimmed.endsWith('}')) || (trimmed.startsWith('[') && trimmed.endsWith(']'))) {
        try {
          const parsed = JSON.parse(trimmed);
          if (parsed) {
            const intro = (parsed.text || parsed.content || parsed.message || '').trim();
            
            let optionList = [];
            if (Array.isArray(parsed.replies)) {
              optionList = parsed.replies;
            } else if (Array.isArray(parsed.buttons)) {
              optionList = parsed.buttons;
            } else if (Array.isArray(parsed.options)) {
              optionList = parsed.options;
            }

            const replies = optionList
              .map(r => (typeof r === 'object' ? (r.label || r.text || r.title || '') : r))
              .map(s => s.trim())
              .filter(s => s.length > 0)
              .join(', ');

            if (intro && replies) {
              text = `${intro}. Your options are: ${replies}`;
            } else if (replies) {
              text = `Your options are: ${replies}`;
            } else if (intro) {
              text = intro;
            }
          }
        } catch (e) {
          // Keep raw text
        }
      }
    }

    // 1. Check if there is an active Voice Agent model configured in ManagedModel
    let customVoiceModel = null;
    let userId = null;
    let agentVoiceSettings = null;

    if (staffId) {
      try {
        const staff = await prisma.liveChatStaff.findUnique({
          where: { id: staffId },
          select: { voiceModel: true }
        });
        if (staff && staff.voiceModel) {
          const user = await prisma.user.findFirst();
          if (user) {
            userId = user.id;
            const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(staff.voiceModel);
            if (isUuid) {
              customVoiceModel = await prisma.managedModel.findFirst({
                where: {
                  userId: userId,
                  category: { in: ['tts', 'voice'] },
                  id: staff.voiceModel,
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
                  modelId: staff.voiceModel,
                  status: 'active'
                },
                include: { apiKey: true }
              });
            }
          }
        }
      } catch (err) {
        console.error('[TTS] Error fetching staff voice settings:', err);
      }
    }

    if (!customVoiceModel && agentId) {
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
          console.error('[TTS] Error fetching agent owner/settings:', err);
        }
      }
    }

    if (userId) {
      try {
        // If agent has configured a specific voice model, check that first
        if (agentVoiceSettings && agentVoiceSettings.voiceModel) {
          const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(agentVoiceSettings.voiceModel);
          if (isUuid) {
            // 1. Try finding by database ID (UUID)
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
          
          // 2. Fall back to finding by modelId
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

        // Otherwise fall back to any active voice model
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
        console.error('[TTS] Error fetching voice managed model:', err);
      }
    }

    // 2. If ElevenLabs is configured, invoke ElevenLabs API
    if (customVoiceModel && customVoiceModel.provider.toLowerCase() === 'elevenlabs') {
      const apiKey = customVoiceModel.apiKey ? customVoiceModel.apiKey.value : process.env.ELEVENLABS_API_KEY;
      
      let voiceId = '21m00Tcm4TlvDq8ikWAM'; // default Rachel voice ID
      let modelId = 'eleven_multilingual_v2';
      let outputFormat = 'mp3_44100_128';

      if (customVoiceModel.modelId) {
        const parts = customVoiceModel.modelId.split(':');
        if (parts[0]) voiceId = parts[0];
        if (parts[1]) modelId = parts[1];
        if (parts[2]) outputFormat = parts[2];
      }

      if (apiKey) {
        const hash = crypto.createHash('md5').update(`${text}_${voiceId}_${modelId}_${outputFormat}`).digest('hex');
        const cachePath = path.join(CACHE_DIR, `${hash}.mp3`);

        if (fs.existsSync(cachePath)) {
          console.log(`[TTS] Cache HIT for text: "${text.substring(0, 30)}..." - serving from cache.`);
          const buffer = fs.readFileSync(cachePath);
          res.set('Content-Type', 'audio/mpeg');
          res.set('X-TTS-Characters-Used', '0');
          res.set('Access-Control-Expose-Headers', 'X-TTS-Characters-Used');
          return res.send(buffer);
        }

        console.log(`[TTS] Invoking ElevenLabs TTS for voice: ${voiceId}, model: ${modelId}, format: ${outputFormat}`);
        try {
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

          // Save generated buffer to disk cache
          fs.writeFileSync(cachePath, buffer);

          // Log ElevenLabs TTS usage
          prisma.voiceLog.create({
            data: {
              agentId: agentId || null,
              userId: userId || null,
              provider: 'elevenlabs',
              type: 'tts',
              characters: text.length,
              cost: (text.length / 1000) * 0.015
            }
          }).catch(err => console.error('[TTS Log] Error saving VoiceLog:', err));

          res.set('Content-Type', 'audio/mpeg');
          res.set('X-TTS-Characters-Used', text.length.toString());
          res.set('Access-Control-Expose-Headers', 'X-TTS-Characters-Used');
          return res.send(buffer);
        } catch (err) {
          console.error('[TTS] ElevenLabs API connection error:', err);
          return res.status(200).json({ fallback: true, error: err.message });
        }
      }
    }

    // 3. If OpenAI is configured, invoke OpenAI Audio Speech API
    if (customVoiceModel && (customVoiceModel.provider.toLowerCase() === 'openai' || customVoiceModel.provider.toLowerCase() === 'openai-tts')) {
      const apiKey = customVoiceModel.apiKey ? customVoiceModel.apiKey.value : process.env.OPENAI_API_KEY;
      const voiceId = customVoiceModel.modelId || 'alloy'; // default alloy voice (alloy, echo, fable, onyx, nova, shimmer)

      if (apiKey) {
        const hash = crypto.createHash('md5').update(`${text}_${voiceId}`).digest('hex');
        const cachePath = path.join(CACHE_DIR, `${hash}_openai.mp3`);

        if (fs.existsSync(cachePath)) {
          console.log(`[TTS] OpenAI Cache HIT for text: "${text.substring(0, 30)}..." - serving from cache.`);
          const buffer = fs.readFileSync(cachePath);
          res.set('Content-Type', 'audio/mpeg');
          res.set('X-TTS-Characters-Used', '0');
          res.set('Access-Control-Expose-Headers', 'X-TTS-Characters-Used');
          return res.send(buffer);
        }

        console.log(`[TTS] Invoking OpenAI TTS for voice: ${voiceId}`);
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
            const arrayBuffer = await response.arrayBuffer();
            const buffer = Buffer.from(arrayBuffer);
            fs.writeFileSync(cachePath, buffer);
            res.set('Content-Type', 'audio/mpeg');
            res.set('X-TTS-Characters-Used', text.length.toString());
            res.set('Access-Control-Expose-Headers', 'X-TTS-Characters-Used');
            return res.send(buffer);
          } else {
            const errText = await response.text();
            console.error('[TTS] OpenAI TTS API failed:', errText);
            return res.status(200).json({ fallback: true, error: 'OpenAI TTS API failed' });
          }
        } catch (err) {
          console.error('[TTS] OpenAI TTS connection error:', err);
          return res.status(200).json({ fallback: true, error: err.message });
        }
      }
    }

    // 5. If Local or HuggingFace is configured, forward to our local voice server
    if (customVoiceModel && (customVoiceModel.provider.toLowerCase() === 'local' || customVoiceModel.provider.toLowerCase() === 'huggingface' || customVoiceModel.provider.toLowerCase() === 'localvoice')) {
      const targetUrl = 'http://localhost:5002/api/tts';
      const voiceLang = agentVoiceSettings ? agentVoiceSettings.voiceLang : 'en-US';
      const modelId = customVoiceModel.modelId || 'default';
      const hash = crypto.createHash('md5').update(`${text}_${modelId}_${voiceLang}`).digest('hex');
      const cachePath = path.join(CACHE_DIR, `${hash}_local.mp3`);

      if (fs.existsSync(cachePath)) {
        console.log(`[TTS] Local Cache HIT for text: "${text.substring(0, 30)}..." - serving from cache.`);
        const buffer = fs.readFileSync(cachePath);
        res.set('Content-Type', 'audio/mpeg');
        res.set('X-TTS-Characters-Used', '0');
        res.set('Access-Control-Expose-Headers', 'X-TTS-Characters-Used');
        return res.send(buffer);
      }

      console.log(`[TTS] Forwarding request to Local Voice Server for model: ${modelId}`);
      try {
        const response = await fetch(targetUrl, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({
            text: text,
            model_id: modelId,
            language: voiceLang
          })
        });

        if (response.ok) {
          const arrayBuffer = await response.arrayBuffer();
          const buffer = Buffer.from(arrayBuffer);
          fs.writeFileSync(cachePath, buffer);
          res.set('Content-Type', 'audio/mpeg');
          res.set('X-TTS-Characters-Used', text.length.toString());
          res.set('Access-Control-Expose-Headers', 'X-TTS-Characters-Used');
          return res.send(buffer);
        } else {
          const errText = await response.text();
          console.error('[TTS] Local Voice Server failed:', errText);
          return res.status(200).json({ fallback: true, error: 'Local Voice Server failed' });
        }
      } catch (err) {
        console.error('[TTS] Local Voice Server connection error:', err);
        return res.status(200).json({ fallback: true, error: err.message });
      }
    }

    // 4. If Mistral is configured, invoke Mistral Audio Speech API
    if (customVoiceModel && (customVoiceModel.provider.toLowerCase() === 'mistral' || customVoiceModel.provider.toLowerCase() === 'mistral-tts')) {
      const apiKey = customVoiceModel.apiKey ? customVoiceModel.apiKey.value : process.env.MISTRAL_API_KEY;
      const voiceId = customVoiceModel.modelId || 'ref-french-accent'; // default voice ID

      if (apiKey) {
        const hash = crypto.createHash('md5').update(`${text}_${voiceId}`).digest('hex');
        const cachePath = path.join(CACHE_DIR, `${hash}_mistral.mp3`);

        if (fs.existsSync(cachePath)) {
          console.log(`[TTS] Mistral Cache HIT for text: "${text.substring(0, 30)}..." - serving from cache.`);
          const buffer = fs.readFileSync(cachePath);
          res.set('Content-Type', 'audio/mpeg');
          res.set('X-TTS-Characters-Used', '0');
          res.set('Access-Control-Expose-Headers', 'X-TTS-Characters-Used');
          return res.send(buffer);
        }

        console.log(`[TTS] Invoking Mistral TTS for voice: ${voiceId}`);
        try {
          const response = await fetch('https://api.mistral.ai/v1/audio/speech', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'Authorization': `Bearer ${apiKey}`
            },
            body: JSON.stringify({
              model: 'voxtral-mini-tts-2603',
              input: text,
              voice_id: voiceId,
              response_format: 'mp3'
            })
          });

          if (response.ok) {
            const arrayBuffer = await response.arrayBuffer();
            const buffer = Buffer.from(arrayBuffer);
            fs.writeFileSync(cachePath, buffer);
            res.set('Content-Type', 'audio/mpeg');
            res.set('X-TTS-Characters-Used', text.length.toString());
            res.set('Access-Control-Expose-Headers', 'X-TTS-Characters-Used');
            return res.send(buffer);
          } else {
            const errText = await response.text();
            console.error('[TTS] Mistral TTS API failed:', errText);
            return res.status(200).json({ fallback: true, error: 'Mistral TTS API failed' });
          }
        } catch (err) {
          console.error('[TTS] Mistral TTS connection error:', err);
          return res.status(200).json({ fallback: true, error: err.message });
        }
      }
    }

    // 6. If Sarvam is configured, invoke Sarvam AI API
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
        const hash = crypto.createHash('md5').update(`${text}_${voiceId}_${sarvamModel}_${langCode}`).digest('hex');
        const cachePath = path.join(CACHE_DIR, `${hash}_sarvam.wav`);

        if (fs.existsSync(cachePath)) {
          console.log(`[TTS] Sarvam Cache HIT for text: "${text.substring(0, 30)}..." - serving from cache.`);
          const buffer = fs.readFileSync(cachePath);
          res.set('Content-Type', 'audio/wav');
          res.set('X-TTS-Characters-Used', '0');
          res.set('Access-Control-Expose-Headers', 'X-TTS-Characters-Used');
          return res.send(buffer);
        }

        console.log(`[TTS] Invoking Sarvam AI for speaker: ${voiceId}, model: ${sarvamModel}, lang: ${langCode}`);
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
              res.set('Content-Type', 'audio/wav');
              res.set('X-TTS-Characters-Used', text.length.toString());
              res.set('Access-Control-Expose-Headers', 'X-TTS-Characters-Used');
              return res.send(buffer);
            } else {
              console.error('[TTS] Sarvam API returned empty audio array.');
              return res.status(200).json({ fallback: true, error: 'Sarvam API returned no audio' });
            }
          } else {
            const errText = await response.text();
            console.error('[TTS] Sarvam API failed:', errText);
            return res.status(200).json({ fallback: true, error: `Sarvam API failed: ${errText}` });
          }
        } catch (err) {
          console.error('[TTS] Sarvam AI connection error:', err);
          return res.status(200).json({ fallback: true, error: err.message });
        }
      }
    }

    // Final fallback: Send 200 OK with fallback indicator to let frontend use browser speechSynthesis silently
    const fallbackReason = !customVoiceModel 
      ? 'No active Voice/TTS model configuration found.' 
      : `No voice integration handler implemented for provider: ${customVoiceModel.provider}`;
    return res.status(200).json({ fallback: true, message: 'TTS fallback triggered.', reason: fallbackReason });
  } catch (error) {
    console.error('[TTS] Generation route error:', error);
    return res.status(200).json({ fallback: true, error: error.message });
  }
});

// POST /public - Public endpoint for landing page preview (unauthenticated)
router.post('/public', async (req, res) => {
  try {
    const { text, voice } = req.body;
    if (!text) {
      return res.status(400).json({ error: 'Text is required' });
    }

    const sarvamApiKey = process.env.SARVAM_API_KEY || 'sk_x7o7idmd_Ir8cZ3AovwzcxQaKKxIbzzpN';
    const speaker = voice || 'shubh';
    const model = 'bulbul:v3';
    const lang = 'hi-IN';

    const hash = crypto.createHash('md5').update(`${text}_${speaker}_${model}_${lang}`).digest('hex');
    const cachePath = path.join(CACHE_DIR, `${hash}_public_sarvam.wav`);

    if (fs.existsSync(cachePath)) {
      console.log(`[TTS Public] Cache HIT for text: "${text.substring(0, 30)}..." - serving from cache.`);
      const buffer = fs.readFileSync(cachePath);
      res.set('Content-Type', 'audio/wav');
      return res.send(buffer);
    }
    
    console.log(`[TTS Public] Calling Sarvam AI for text: "${text.substring(0, 30)}..." with voice: ${speaker}`);
    
    const response = await fetch('https://api.sarvam.ai/text-to-speech', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'api-subscription-key': sarvamApiKey
      },
      body: JSON.stringify({
        text: text,
        target_language_code: lang,
        speaker: speaker,
        model: model,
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
        const base64Audio = data.audios[0];
        const buffer = Buffer.from(base64Audio, 'base64');
        fs.writeFileSync(cachePath, buffer);
        res.set('Content-Type', 'audio/wav');
        return res.send(buffer);
      } else {
        console.error('[TTS Public] Sarvam API returned no audio data:', data);
        return res.status(500).json({ error: 'Sarvam AI returned no audio' });
      }
    } else {
      const errText = await response.text();
      console.error('[TTS Public] Sarvam API call failed:', errText);
      return res.status(response.status).json({ error: `Sarvam AI API failed: ${errText}` });
    }
  } catch (error) {
    console.error('[TTS Public] Error:', error);
    return res.status(500).json({ error: error.message });
  }
});

module.exports = router;
