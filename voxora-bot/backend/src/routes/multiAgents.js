const express = require('express');
const prisma = require('../lib/prisma');
const { protect } = require('../middleware/auth');

const router = express.Router({ mergeParams: true });

// GET /api/agents/:agentId/multi-agents/:id
router.get('/:id', protect, async (req, res) => {
  try {
    const { agentId, id } = req.params;
    const multiAgent = await prisma.agentMAgent.findFirst({
      where: { id, agentId }
    });
    if (!multiAgent) return res.status(404).json({ error: 'Multi-agent not found' });
    res.json(multiAgent);
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: 'Failed to fetch multi-agent' });
  }
});

// POST /api/agents/:agentId/multi-agents
router.post('/', protect, async (req, res) => {
  try {
    const { agentId } = req.params;
    const { name, prompt, tools, model, temperature, maxTokens, topP, frequencyPenalty, presencePenalty, stopSequence } = req.body;

    if (!name || !prompt) {
      return res.status(400).json({ error: 'Name and prompt are required' });
    }

    const multiAgent = await prisma.agentMAgent.create({
      data: {
        agentId,
        name,
        prompt,
        tools: tools || [],
        model: model || 'gemini-3.5-flash',
        temperature: temperature ?? 0.7,
        maxTokens: maxTokens ?? 200,
        topP: topP ?? 0.9,
        frequencyPenalty: frequencyPenalty ?? 0,
        presencePenalty: presencePenalty ?? 0,
        stopSequence: stopSequence || null
      }
    });
    return res.status(201).json(multiAgent);
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: 'Failed to create multi-agent' });
  }
});

// PUT /api/agents/:agentId/multi-agents/:id
router.put('/:id', protect, async (req, res) => {
  try {
    const { agentId, id } = req.params;
    const { name, prompt, tools, model, temperature, maxTokens, topP, frequencyPenalty, presencePenalty, stopSequence } = req.body;

    const existing = await prisma.agentMAgent.findFirst({ where: { id, agentId } });
    if (!existing) return res.status(404).json({ error: 'Multi-agent not found' });

    const updated = await prisma.agentMAgent.update({
      where: { id },
      data: {
        name,
        prompt,
        tools,
        model,
        temperature,
        maxTokens,
        topP,
        frequencyPenalty,
        presencePenalty,
        stopSequence
      }
    });
    res.json(updated);
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: 'Failed to update multi-agent' });
  }
});

// DELETE /api/agents/:agentId/multi-agents/:id
router.delete('/:id', protect, async (req, res) => {
  try {
    const { agentId, id } = req.params;
    const existing = await prisma.agentMAgent.findFirst({ where: { id, agentId } });
    if (!existing) return res.status(404).json({ error: 'Multi-agent not found' });
    await prisma.agentMAgent.delete({ where: { id } });
    return res.status(204).send();
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: 'Failed to delete multi-agent' });
  }
});

module.exports = router;