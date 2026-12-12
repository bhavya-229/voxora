const express = require('express');
const router = express.Router({ mergeParams: true });
const prisma = require('../lib/prisma');
const authenticateToken = require('../middleware/authMiddleware');

// GET /api/agents/:agentId/intent-groups
router.get('/', authenticateToken, async (req, res) => {
  try {
    const { agentId } = req.params;
    const groups = await prisma.agentIntentGroup.findMany({
      where: { agentId },
      orderBy: { createdAt: 'desc' }
    });
    res.json(groups);
  } catch (error) {
    console.error('Error fetching intent groups:', error);
    return res.status(500).json({ error: 'Failed to fetch intent groups' });
  }
});

// POST /api/agents/:agentId/intent-groups
router.post('/', authenticateToken, async (req, res) => {
  try {
    const { agentId } = req.params;
    const { name, intentIds } = req.body;

    const group = await prisma.agentIntentGroup.create({
      data: {
        agentId,
        name,
        intentIds: intentIds || []
      }
    });
    return res.status(201).json(group);
  } catch (error) {
    console.error('Error creating intent group:', error);
    return res.status(500).json({ error: 'Failed to create intent group' });
  }
});

// PUT /api/agents/:agentId/intent-groups/:id
router.put('/:id', authenticateToken, async (req, res) => {
  try {
    const { agentId, id } = req.params;
    const { name, intentIds } = req.body;

    const existing = await prisma.agentIntentGroup.findFirst({ where: { id, agentId } });
    if (!existing) return res.status(404).json({ error: 'Group not found' });

    const updated = await prisma.agentIntentGroup.update({
      where: { id },
      data: {
        name,
        intentIds: intentIds || existing.intentIds
      }
    });
    res.json(updated);
  } catch (error) {
    console.error('Error updating intent group:', error);
    return res.status(500).json({ error: 'Failed to update intent group' });
  }
});

// DELETE /api/agents/:agentId/intent-groups/:id
router.delete('/:id', authenticateToken, async (req, res) => {
  try {
    const { agentId, id } = req.params;
    const existing = await prisma.agentIntentGroup.findFirst({ where: { id, agentId } });
    if (!existing) return res.status(404).json({ error: 'Group not found' });

    await prisma.agentIntentGroup.delete({ where: { id } });
    res.json({ success: true });
  } catch (error) {
    console.error('Error deleting intent group:', error);
    return res.status(500).json({ error: 'Failed to delete intent group' });
  }
});

module.exports = router;
