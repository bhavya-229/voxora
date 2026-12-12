const prisma = require('../lib/prisma');
const express = require('express');
const router = express.Router({ mergeParams: true });
const { protect } = require('../middleware/auth');

// GET /api/agents/:agentId/snippets
router.get('/', protect, async (req, res) => {
  try {
    const { agentId } = req.params;
    const snippets = await prisma.agentSnippet.findMany({
      where: { agentId },
      orderBy: { updatedAt: 'desc' }
    });
    res.json(snippets);
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: 'Failed to fetch snippets' });
  }
});

// POST /api/agents/:agentId/snippets
router.post('/', protect, async (req, res) => {
  try {
    const { agentId } = req.params;
    const { name, code, description, testCases } = req.body;
    if (!name || !code) {
      return res.status(400).json({ error: 'Name and code are required' });
    }
    const snippet = await prisma.agentSnippet.create({
      data: { agentId, name, code, description, testCases: testCases || [] }
    });
    return res.status(201).json(snippet);
  } catch (err) {
    if (err.code === 'P2002') {
      return res.status(409).json({ error: 'Snippet name already exists' });
    }
    console.error(err);
    return res.status(500).json({ error: 'Failed to create snippet' });
  }
});

// PUT /api/agents/:agentId/snippets/:id
router.put('/:id', protect, async (req, res) => {
  try {
    const { agentId, id } = req.params;
    const { name, code, description, testCases } = req.body;
    const existing = await prisma.agentSnippet.findFirst({ where: { id, agentId } });
    if (!existing) return res.status(404).json({ error: 'Snippet not found' });
    const updated = await prisma.agentSnippet.update({
      where: { id },
      data: { name, code, description, testCases }
    });
    res.json(updated);
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: 'Failed to update snippet' });
  }
});

// DELETE /api/agents/:agentId/snippets/:id
router.delete('/:id', protect, async (req, res) => {
  try {
    const { agentId, id } = req.params;
    const existing = await prisma.agentSnippet.findFirst({ where: { id, agentId } });
    if (!existing) return res.status(404).json({ error: 'Snippet not found' });
    await prisma.agentSnippet.delete({ where: { id } });
    return res.status(204).send();
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: 'Failed to delete snippet' });
  }
});

module.exports = router;