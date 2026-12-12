const prisma = require('../lib/prisma');
const express = require('express');
const router = express.Router({ mergeParams: true });
const { protect } = require('../middleware/auth');

// GET /api/agents/:agentId/prompts
router.get('/', protect, async (req, res) => {
  try {
    const { agentId } = req.params;
    const prompts = await prisma.agentPromptTemplate.findMany({
      where: { agentId },
      orderBy: { updatedAt: 'desc' }
    });
    res.json(prompts);
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: 'Failed to fetch prompt templates' });
  }
});

// POST /api/agents/:agentId/prompts
router.post('/', protect, async (req, res) => {
  try {
    const { agentId } = req.params;
    const { name, category, prompt, postProcessingSnippetId, model, temperature, maxTokens, topP, frequencyPenalty, presencePenalty, stopSequence } = req.body;
    if (!name || !prompt) {
      return res.status(400).json({ error: 'Name and prompt text are required' });
    }
    const template = await prisma.agentPromptTemplate.create({
      data: { 
        agentId, 
        name, 
        category: category || 'Custom', 
        prompt, 
        postProcessingSnippetId: postProcessingSnippetId || null,
        model: model || 'gemini-3.5-flash',
        temperature: temperature ?? 0.7,
        maxTokens: maxTokens ?? 200,
        topP: topP ?? 0.9,
        frequencyPenalty: frequencyPenalty ?? 0,
        presencePenalty: presencePenalty ?? 0,
        stopSequence: stopSequence || null
      }
    });
    return res.status(201).json(template);
  } catch (err) {
    if (err.code === 'P2002') {
      return res.status(409).json({ error: 'Prompt name already exists' });
    }
    console.error(err);
    return res.status(500).json({ error: 'Failed to create prompt template' });
  }
});

// PUT /api/agents/:agentId/prompts/:id
router.put('/:id', protect, async (req, res) => {
  try {
    const { agentId, id } = req.params;
    const { name, category, prompt, postProcessingSnippetId, model, temperature, maxTokens, topP, frequencyPenalty, presencePenalty, stopSequence } = req.body;
    
    const existing = await prisma.agentPromptTemplate.findFirst({ where: { id, agentId } });
    if (!existing) return res.status(404).json({ error: 'Prompt template not found' });
    
    const updated = await prisma.agentPromptTemplate.update({
      where: { id },
      data: { 
        name, 
        category, 
        prompt, 
        postProcessingSnippetId: postProcessingSnippetId || null,
        model,
        temperature,
        maxTokens,
        topP,
        frequencyPenalty,
        presencePenalty,
        stopSequence: stopSequence || null
      }
    });
    res.json(updated);
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: 'Failed to update prompt template' });
  }
});

// DELETE /api/agents/:agentId/prompts/:id
router.delete('/:id', protect, async (req, res) => {
  try {
    const { agentId, id } = req.params;
    const existing = await prisma.agentPromptTemplate.findFirst({ where: { id, agentId } });
    if (!existing) return res.status(404).json({ error: 'Prompt template not found' });
    
    await prisma.agentPromptTemplate.delete({ where: { id } });
    return res.status(204).send();
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: 'Failed to delete prompt template' });
  }
});

module.exports = router;
