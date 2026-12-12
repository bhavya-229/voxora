const express = require('express');
const router = express.Router({ mergeParams: true });
const prisma = require('../lib/prisma');
const authenticateToken = require('../middleware/authMiddleware');

// GET /api/agents/:agentId/entities
router.get('/', authenticateToken, async (req, res) => {
  try {
    const { agentId } = req.params;
    const entities = await prisma.agentEntity.findMany({
      where: { agentId },
      orderBy: { createdAt: 'desc' }
    });
    res.json(entities);
  } catch (error) {
    console.error('Error fetching entities:', error);
    return res.status(500).json({ error: 'Failed to fetch entities' });
  }
});

// POST /api/agents/:agentId/entities
router.post('/', authenticateToken, async (req, res) => {
  try {
    const { agentId } = req.params;
    const { name, rows } = req.body;

    const entity = await prisma.agentEntity.create({
      data: {
        agentId,
        name,
        rows
      }
    });
    return res.status(201).json(entity);
  } catch (error) {
    console.error('Error creating entity:', error);
    return res.status(500).json({ error: 'Failed to create entity' });
  }
});

// PUT /api/agents/:agentId/entities/:id
router.put('/:id', authenticateToken, async (req, res) => {
  try {
    const { agentId, id } = req.params;
    const { name, rows } = req.body;

    const existing = await prisma.agentEntity.findFirst({ where: { id, agentId } });
    if (!existing) return res.status(404).json({ error: 'Entity not found' });

    const updated = await prisma.agentEntity.update({
      where: { id },
      data: {
        name,
        rows
      }
    });
    res.json(updated);
  } catch (error) {
    console.error('Error updating entity:', error);
    return res.status(500).json({ error: 'Failed to update entity' });
  }
});

// DELETE /api/agents/:agentId/entities/:id
router.delete('/:id', authenticateToken, async (req, res) => {
  try {
    const { agentId, id } = req.params;
    const existing = await prisma.agentEntity.findFirst({ where: { id, agentId } });
    if (!existing) return res.status(404).json({ error: 'Entity not found' });

    await prisma.agentEntity.delete({ where: { id } });
    res.json({ success: true });
  } catch (error) {
    console.error('Error deleting entity:', error);
    return res.status(500).json({ error: 'Failed to delete entity' });
  }
});

module.exports = router;
