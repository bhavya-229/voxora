const express = require('express');
const router = express.Router();
const protect = require('../middleware/authMiddleware');
const personaService = require('../services/personaService');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const prisma = require('../lib/prisma');

// Get all personas for current user
router.get('/', protect, async (req, res) => {
  try {
    const personas = await personaService.getPersonasForUser(req.user.id);
    res.json(personas);
  } catch (error) {
    console.error('Fetch Personas Error:', error);
    return res.status(500).json({ error: error.message });
  }
});

// Get a single persona by ID
router.get('/:id', protect, async (req, res) => {
  try {
    const persona = await personaService.getPersona(req.params.id, req.user.id);
    if (!persona) {
      return res.status(404).json({ error: 'Persona not found' });
    }
    res.json(persona);
  } catch (error) {
    console.error('Fetch Persona Error:', error);
    return res.status(500).json({ error: error.message });
  }
});

// Create new persona
router.post('/', protect, async (req, res) => {
  try {
    const { name, description, voiceId, voiceSettings, voiceProvider } = req.body;
    if (!name || !voiceId) {
      return res.status(400).json({ error: 'Name and voiceId are required.' });
    }
    const newPersona = await personaService.createPersona(req.user.id, {
      name,
      description,
      voiceId,
      voiceSettings,
      voiceProvider,
    });
    return res.status(201).json(newPersona);
  } catch (error) {
    console.error('Create Persona Error:', error);
    return res.status(500).json({ error: error.message });
  }
});

// Update a persona
router.put('/:id', protect, async (req, res) => {
  try {
    const { name, description, voiceId, voiceSettings, voiceProvider } = req.body;
    const updatedPersona = await personaService.updatePersona(req.params.id, req.user.id, {
      name,
      description,
      voiceId,
      voiceSettings,
      voiceProvider,
    });
    res.json(updatedPersona);
  } catch (error) {
    console.error('Update Persona Error:', error);
    if (error.message.includes('not found')) {
      return res.status(404).json({ error: error.message });
    }
    return res.status(500).json({ error: error.message });
  }
});

// Delete a persona
router.delete('/:id', protect, async (req, res) => {
  try {
    await personaService.deletePersona(req.params.id, req.user.id);
    res.json({ success: true, message: 'Persona deleted successfully' });
  } catch (error) {
    console.error('Delete Persona Error:', error);
    if (error.message.includes('not found')) {
      return res.status(404).json({ error: error.message });
    }
    return res.status(500).json({ error: error.message });
  }
});

// Test persona voice config with ElevenLabs API
router.post('/test', protect, async (req, res) => {
  try {
    const { voiceId, apiKeyId, text, voiceSettings } = req.body;
    if (!voiceId || !text) {
      return res.status(400).json({ error: 'voiceId and text are required.' });
    }

    let apiKey = process.env.ELEVENLABS_API_KEY;
    if (apiKeyId) {
      const keyRecord = await prisma.apiKey.findFirst({
        where: { id: apiKeyId, userId: req.user.id }
      });
      if (keyRecord) apiKey = keyRecord.value;
    }

    if (!apiKey) {
      return res.status(400).json({ error: 'ElevenLabs API Key is required to test voices.' });
    }

    // 1. Caching logic - md5 of voiceId, text, and voiceSettings
    const hash = crypto.createHash('md5')
      .update(`${voiceId}_${text}_${JSON.stringify(voiceSettings || {})}`)
      .digest('hex');
    const CACHE_DIR = path.join(__dirname, '..', '..', 'cache', 'personas_test');
    if (!fs.existsSync(CACHE_DIR)) {
      fs.mkdirSync(CACHE_DIR, { recursive: true });
    }
    const cachePath = path.join(CACHE_DIR, `${hash}.mp3`);

    if (fs.existsSync(cachePath)) {
      console.log('[TTS Test] Serving cached audio for test.');
      const buffer = fs.readFileSync(cachePath);
      res.set('Content-Type', 'audio/mpeg');
      return res.send(buffer);
    }

    // 2. ElevenLabs convert
    const { ElevenLabsClient } = require('@elevenlabs/elevenlabs-js');
    const elevenlabs = new ElevenLabsClient({ apiKey });

    const stability = voiceSettings?.stability !== undefined ? voiceSettings.stability : 0.5;
    const similarity_boost = voiceSettings?.similarity_boost !== undefined ? voiceSettings.similarity_boost : 0.75;
    const style = voiceSettings?.style !== undefined ? voiceSettings.style : 0.0;
    const use_speaker_boost = voiceSettings?.use_speaker_boost !== undefined ? voiceSettings.use_speaker_boost : true;

    console.log(`[TTS Test] Requesting audio from ElevenLabs for voice ${voiceId}`);
    const audioStream = await elevenlabs.textToSpeech.convert(voiceId, {
      text,
      modelId: 'eleven_multilingual_v2',
      outputFormat: 'mp3_44100_128',
      voice_settings: {
        stability,
        similarity_boost,
        style,
        use_speaker_boost
      }
    });

    const chunks = [];
    for await (const chunk of audioStream) {
      chunks.push(chunk);
    }
    const buffer = Buffer.concat(chunks);

    // Write to cache
    fs.writeFileSync(cachePath, buffer);

    res.set('Content-Type', 'audio/mpeg');
    return res.send(buffer);
  } catch (error) {
    console.error('Test Persona Voice Error:', error);
    return res.status(500).json({ error: error.message });
  }
});

module.exports = router;
