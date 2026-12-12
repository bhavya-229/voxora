const express = require('express');
const router = express.Router();
const prisma = require('../lib/prisma');
const protect = require('../middleware/authMiddleware');

// Get all API keys for authenticated user
router.get('/', protect, async (req, res) => {
  try {
    const keys = await prisma.apiKey.findMany({
      where: { userId: req.user.id },
      orderBy: { createdAt: 'desc' },
    });
    // Mask API key values for safety when displaying, except when editing/requesting details explicitly
    const maskedKeys = keys.map(k => ({
      ...k,
      value: k.value.length > 8 ? `${k.value.substring(0, 4)}...${k.value.substring(k.value.length - 4)}` : '***'
    }));
    res.json(maskedKeys);
  } catch (error) {
    console.error('Fetch API Keys Error:', error);
    return res.status(500).json({ error: error.message });
  }
});

// Get raw API key details (for form editing or testing if needed)
router.get('/:id', protect, async (req, res) => {
  try {
    const key = await prisma.apiKey.findFirst({
      where: { id: req.params.id, userId: req.user.id },
    });
    if (!key) return res.status(404).json({ error: 'API key not found' });
    res.json(key);
  } catch (error) {
    return res.status(500).json({ error: error.message });
  }
});

// Create API key
router.post('/', protect, async (req, res) => {
  try {
    const { name, provider, category, value } = req.body;
    if (!name || !provider || !value) {
      return res.status(400).json({ error: 'Name, provider, and value are required.' });
    }
    const newKey = await prisma.apiKey.create({
      data: {
        name,
        provider,
        category: category || 'chat',
        value,
        userId: req.user.id
      }
    });
    return res.status(201).json(newKey);
  } catch (error) {
    console.error('Create API Key Error:', error);
    return res.status(500).json({ error: error.message });
  }
});

// Update API key
router.put('/:id', protect, async (req, res) => {
  try {
    const { name, provider, category, value } = req.body;
    const existing = await prisma.apiKey.findFirst({
      where: { id: req.params.id, userId: req.user.id }
    });
    if (!existing) return res.status(404).json({ error: 'API key not found' });

    const updated = await prisma.apiKey.update({
      where: { id: req.params.id },
      data: {
        name: name !== undefined ? name : existing.name,
        provider: provider !== undefined ? provider : existing.provider,
        category: category !== undefined ? category : existing.category,
        value: value !== undefined ? value : existing.value
      }
    });
    res.json(updated);
  } catch (error) {
    console.error('Update API Key Error:', error);
    return res.status(500).json({ error: error.message });
  }
});

// Delete API key
router.delete('/:id', protect, async (req, res) => {
  try {
    const existing = await prisma.apiKey.findFirst({
      where: { id: req.params.id, userId: req.user.id }
    });
    if (!existing) return res.status(404).json({ error: 'API key not found' });

    await prisma.apiKey.delete({
      where: { id: req.params.id }
    });
    res.json({ success: true, message: 'API key deleted successfully' });
  } catch (error) {
    console.error('Delete API Key Error:', error);
    return res.status(500).json({ error: error.message });
  }
});

module.exports = router;
