const express = require('express');
const router = express.Router();
const prisma = require('../lib/prisma');
const protect = require('../middleware/authMiddleware');

// Get all managed models for authenticated user
router.get('/', protect, async (req, res) => {
  try {
    const models = await prisma.managedModel.findMany({
      where: { userId: req.user.id },
      include: {
        apiKey: {
          select: {
            id: true,
            name: true,
            provider: true,
            category: true
          }
        }
      },
      orderBy: { createdAt: 'desc' },
    });
    res.json(models);
  } catch (error) {
    console.error('Fetch Managed Models Error:', error);
    return res.status(500).json({ error: error.message });
  }
});

// Create managed model configuration
router.post('/', protect, async (req, res) => {
  try {
    const { name, provider, modelId, category, apiKeyId, status } = req.body;
    if (!name || !provider || !modelId) {
      return res.status(400).json({ error: 'Name, provider, and modelId are required.' });
    }
    const model = await prisma.managedModel.create({
      data: {
        name,
        provider,
        modelId,
        category: category || 'chat',
        apiKeyId: apiKeyId || null,
        userId: req.user.id,
        status: status || 'active'
      },
      include: {
        apiKey: {
          select: {
            id: true,
            name: true,
            provider: true,
            category: true
          }
        }
      }
    });
    return res.status(201).json(model);
  } catch (error) {
    console.error('Create Managed Model Error:', error);
    return res.status(500).json({ error: error.message });
  }
});

// Update managed model
router.put('/:id', protect, async (req, res) => {
  try {
    const { name, provider, modelId, category, apiKeyId, status } = req.body;
    const existing = await prisma.managedModel.findFirst({
      where: { id: req.params.id, userId: req.user.id }
    });
    if (!existing) return res.status(404).json({ error: 'Managed model not found' });

    const updated = await prisma.managedModel.update({
      where: { id: req.params.id },
      data: {
        name: name !== undefined ? name : existing.name,
        provider: provider !== undefined ? provider : existing.provider,
        modelId: modelId !== undefined ? modelId : existing.modelId,
        category: category !== undefined ? category : existing.category,
        apiKeyId: apiKeyId !== undefined ? apiKeyId : existing.apiKeyId,
        status: status !== undefined ? status : existing.status
      },
      include: {
        apiKey: {
          select: {
            id: true,
            name: true,
            provider: true,
            category: true
          }
        }
      }
    });
    res.json(updated);
  } catch (error) {
    console.error('Update Managed Model Error:', error);
    return res.status(500).json({ error: error.message });
  }
});

// Delete managed model
router.delete('/:id', protect, async (req, res) => {
  try {
    const existing = await prisma.managedModel.findFirst({
      where: { id: req.params.id, userId: req.user.id }
    });
    if (!existing) return res.status(404).json({ error: 'Managed model not found' });

    await prisma.managedModel.delete({
      where: { id: req.params.id }
    });
    res.json({ success: true, message: 'Managed model configuration deleted' });
  } catch (error) {
    console.error('Delete Managed Model Error:', error);
    return res.status(500).json({ error: error.message });
  }
});

// GET /elevenlabs/voices - Proxy to fetch voices from ElevenLabs for a given ApiKey
router.get('/elevenlabs/voices', protect, async (req, res) => {
  try {
    const { apiKeyId } = req.query;
    if (!apiKeyId) {
      return res.status(400).json({ error: 'apiKeyId is required' });
    }

    const apiKeyRecord = await prisma.apiKey.findFirst({
      where: { id: apiKeyId, userId: req.user.id }
    });

    if (!apiKeyRecord) {
      return res.status(404).json({ error: 'API key not found' });
    }

    const { fetchVoices } = require('../services/elevenLabsService');
    const voices = await fetchVoices(apiKeyRecord.value);
    res.json(voices);
  } catch (error) {
    console.error('Fetch ElevenLabs Voices Error:', error);
    return res.status(500).json({ error: error.message });
  }
});

// POST /elevenlabs/voices/:voiceId/edit - Proxy to edit voice details on ElevenLabs
router.post('/elevenlabs/voices/:voiceId/edit', protect, async (req, res) => {
  try {
    const { voiceId } = req.params;
    const { apiKeyId, name, description } = req.body;

    if (!apiKeyId || !name) {
      return res.status(400).json({ error: 'apiKeyId and name are required' });
    }

    const apiKeyRecord = await prisma.apiKey.findFirst({
      where: { id: apiKeyId, userId: req.user.id }
    });

    if (!apiKeyRecord) {
      return res.status(404).json({ error: 'API key not found' });
    }

    const { editVoice } = require('../services/elevenLabsService');
    const result = await editVoice(apiKeyRecord.value, voiceId, name, description);
    res.json(result);
  } catch (error) {
    console.error('Edit ElevenLabs Voice Error:', error);
    return res.status(500).json({ error: error.message });
  }
});

// POST /elevenlabs/voices/design - Proxy to generate voice previews from prompt
router.post('/elevenlabs/voices/design', protect, async (req, res) => {
  try {
    const { apiKeyId, voice_description, text } = req.body;
    if (!apiKeyId || !voice_description) {
      return res.status(400).json({ error: 'apiKeyId and voice_description are required' });
    }

    const apiKeyRecord = await prisma.apiKey.findFirst({
      where: { id: apiKeyId, userId: req.user.id }
    });

    if (!apiKeyRecord) {
      return res.status(404).json({ error: 'API key not found' });
    }

    const { designVoice } = require('../services/elevenLabsService');
    const result = await designVoice(apiKeyRecord.value, voice_description, text);
    res.json(result);
  } catch (error) {
    console.error('Design ElevenLabs Voice Error:', error);
    return res.status(500).json({ error: error.message });
  }
});

// POST /elevenlabs/voices/design/create - Proxy to save designed voice to library
router.post('/elevenlabs/voices/design/create', protect, async (req, res) => {
  try {
    const { apiKeyId, voice_name, voice_description, generated_voice_id } = req.body;
    if (!apiKeyId || !voice_name || !generated_voice_id) {
      return res.status(400).json({ error: 'apiKeyId, voice_name, and generated_voice_id are required' });
    }

    const apiKeyRecord = await prisma.apiKey.findFirst({
      where: { id: apiKeyId, userId: req.user.id }
    });

    if (!apiKeyRecord) {
      return res.status(404).json({ error: 'API key not found' });
    }

    const { createDesignedVoice } = require('../services/elevenLabsService');
    const result = await createDesignedVoice(apiKeyRecord.value, voice_name, voice_description, generated_voice_id);
    res.json(result);
  } catch (error) {
    console.error('Create Designed ElevenLabs Voice Error:', error);
    return res.status(500).json({ error: error.message });
  }
});

module.exports = router;
