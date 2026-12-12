const express = require('express');
const prisma = require('../lib/prisma');
const { protect } = require('../middleware/auth'); // ✅ use 'protect' (the correct export name)

const router = express.Router({ mergeParams: true });

const processValue = (type, val) => {
  if (val === undefined || val === null) return null;
  if (type === 'json') {
    if (typeof val === 'string') {
      if (val.trim() === '') return null;
      try {
        return JSON.parse(val);
      } catch (e) {
        return val;
      }
    }
    return val;
  }
  if (type === 'number') {
    const num = Number(val);
    return isNaN(num) ? val : num;
  }
  if (type === 'boolean') {
    if (typeof val === 'string') {
      return val.toLowerCase() === 'true';
    }
    return Boolean(val);
  }
  return val;
};

// GET /api/agents/:agentId/variables
router.get('/', protect, async (req, res) => {
  try {
    const { agentId } = req.params;
    const variables = await prisma.agentVariable.findMany({
      where: { agentId },
      orderBy: { name: 'asc' }
    });
    res.json(variables);
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: 'Failed to fetch variables' });
  }
});

// POST /api/agents/:agentId/variables
router.post('/', protect, async (req, res) => {
  try {
    const { agentId } = req.params;
    const { name, type, value } = req.body;
    if (!name) return res.status(400).json({ error: 'Variable name required' });
    if (!/^[a-zA-Z_][a-zA-Z0-9_]*$/.test(name)) {
      return res.status(400).json({ error: 'Invalid variable name' });
    }
    const processedVal = processValue(type || 'string', value !== undefined ? value : '');
    const variable = await prisma.agentVariable.create({
      data: { agentId, name, type: type || 'string', value: processedVal }
    });
    return res.status(201).json(variable);
  } catch (err) {
    if (err.code === 'P2002') {
      return res.status(409).json({ error: 'Variable name already exists' });
    }
    console.error(err);
    return res.status(500).json({ error: 'Failed to create variable' });
  }
});

// PUT /api/agents/:agentId/variables/:id
router.put('/:id', protect, async (req, res) => {
  try {
    const { agentId, id } = req.params;
    const { name, type, value } = req.body;
    const existing = await prisma.agentVariable.findFirst({ where: { id, agentId } });
    if (!existing) return res.status(404).json({ error: 'Variable not found' });
    const processedVal = processValue(type, value);
    const updated = await prisma.agentVariable.update({
      where: { id },
      data: { name, type, value: processedVal }
    });
    res.json(updated);
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: 'Failed to update variable' });
  }
});


// DELETE /api/agents/:agentId/variables/:id
router.delete('/:id', protect, async (req, res) => {
  try {
    const { agentId, id } = req.params;
    const existing = await prisma.agentVariable.findFirst({ where: { id, agentId } });
    if (!existing) return res.status(404).json({ error: 'Variable not found' });
    await prisma.agentVariable.delete({ where: { id } });
    return res.status(204).send();
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: 'Failed to delete variable' });
  }
});

module.exports = router;