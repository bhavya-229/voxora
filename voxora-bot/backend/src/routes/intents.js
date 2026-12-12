const express = require('express');
const router = express.Router({ mergeParams: true });
const prisma = require('../lib/prisma');
const authenticateToken = require('../middleware/authMiddleware');

// GET /api/agents/:agentId/intents
router.get('/', authenticateToken, async (req, res) => {
  try {
    const { agentId } = req.params;
    const intents = await prisma.agentIntent.findMany({
      where: { agentId },
      orderBy: { createdAt: 'desc' }
    });
    res.json(intents);
  } catch (error) {
    console.error('Error fetching intents:', error);
    return res.status(500).json({ error: 'Failed to fetch intents' });
  }
});

// POST /api/agents/:agentId/intents
router.post('/', authenticateToken, async (req, res) => {
  try {
    const { agentId } = req.params;
    const { name, query, variations, useUserInput, replyType, replyText, replyFlowName, replyDialog, slots } = req.body;

    const intent = await prisma.agentIntent.create({
      data: {
        agentId,
        name,
        query,
        variations: variations || [],
        useUserInput,
        replyType,
        replyText,
        replyFlowName,
        replyDialog,
        slots: slots || []
      }
    });
    return res.status(201).json(intent);
  } catch (error) {
    console.error('Error creating intent:', error);
    return res.status(500).json({ error: 'Failed to create intent' });
  }
});

// PUT /api/agents/:agentId/intents/:id
router.put('/:id', authenticateToken, async (req, res) => {
  try {
    const { agentId, id } = req.params;
    const { name, query, variations, useUserInput, replyType, replyText, replyFlowName, replyDialog, slots } = req.body;

    const existing = await prisma.agentIntent.findFirst({ where: { id, agentId } });
    if (!existing) return res.status(404).json({ error: 'Intent not found' });

    const updated = await prisma.agentIntent.update({
      where: { id },
      data: {
        name,
        query,
        variations: variations || existing.variations,
        useUserInput,
        replyType,
        replyText,
        replyFlowName,
        replyDialog,
        slots: slots !== undefined ? slots : existing.slots
      }
    });
    res.json(updated);
  } catch (error) {
    console.error('Error updating intent:', error);
    return res.status(500).json({ error: 'Failed to update intent' });
  }
});

// DELETE /api/agents/:agentId/intents/:id
router.delete('/:id', authenticateToken, async (req, res) => {
  try {
    const { agentId, id } = req.params;
    const existing = await prisma.agentIntent.findFirst({ where: { id, agentId } });
    if (!existing) return res.status(404).json({ error: 'Intent not found' });

    await prisma.agentIntent.delete({ where: { id } });
    res.json({ success: true });
  } catch (error) {
    console.error('Error deleting intent:', error);
    return res.status(500).json({ error: 'Failed to delete intent' });
  }
});

module.exports = router;
