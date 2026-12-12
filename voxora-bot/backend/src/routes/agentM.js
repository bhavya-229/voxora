const express = require('express');
const prisma = require('../lib/prisma');   // we'll create this file next
const router = express.Router({ mergeParams: true });
const { protect } = require('../middleware/auth');

// GET all Agent M agents
router.get('/', protect, async (req, res) => {
  try {
    const { agentId } = req.params;
    const agents = await prisma.agentMAgent.findMany({
      where: { agentId },
      orderBy: { createdAt: 'desc' }
    });
    
    // Sort Master_agent to always be first
    agents.sort((a, b) => {
      if (a.name === 'Master_agent') return -1;
      if (b.name === 'Master_agent') return 1;
      return 0;
    });

    res.json(agents);
  } catch (err) {
    console.error('GET /agentm error:', err);
    return res.status(500).json({ error: err.message });
  }
});

// POST new Agent M agent
router.post('/', protect, async (req, res) => {
  try {
    const { agentId } = req.params;
    const { name, prompt, tools, model, temperature, maxTokens, topP, frequencyPenalty, presencePenalty, stopSequence, transitionTarget, voiceModel, sttModel, voiceRate, voicePitch, voiceLang } = req.body;
    if (!name || !prompt) {
      return res.status(400).json({ error: 'Name and prompt are required' });
    }
    const agent = await prisma.agentMAgent.create({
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
        stopSequence,
        transitionTarget,
        voiceModel: voiceModel || null,
        sttModel: sttModel || null,
        voiceRate: voiceRate !== undefined ? Number(voiceRate) : 1.0,
        voicePitch: voicePitch !== undefined ? Number(voicePitch) : 1.0,
        voiceLang: voiceLang || 'en-US'
      }
    });
    return res.status(201).json(agent);
  } catch (err) {
    console.error('POST /agentm error:', err);
    return res.status(500).json({ error: err.message });
  }
});

// PUT update Agent M agent
router.put('/:id', protect, async (req, res) => {
  try {
    const { agentId, id } = req.params;
    const { name, prompt, tools, model, temperature, maxTokens, topP, frequencyPenalty, presencePenalty, stopSequence, transitionTarget, voiceModel, sttModel, voiceRate, voicePitch, voiceLang } = req.body;
    const existing = await prisma.agentMAgent.findFirst({ where: { id, agentId } });
    if (!existing) return res.status(404).json({ error: 'Agent not found' });
    
    // Prevent renaming the Master_agent
    if (existing.name === 'Master_agent' && name !== 'Master_agent') {
      return res.status(400).json({ error: 'Cannot rename Master_agent' });
    }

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
        stopSequence, 
        transitionTarget,
        voiceModel: voiceModel !== undefined ? voiceModel : existing.voiceModel,
        sttModel: sttModel !== undefined ? sttModel : existing.sttModel,
        voiceRate: voiceRate !== undefined ? Number(voiceRate) : existing.voiceRate,
        voicePitch: voicePitch !== undefined ? Number(voicePitch) : existing.voicePitch,
        voiceLang: voiceLang !== undefined ? voiceLang : existing.voiceLang
      }
    });
    res.json(updated);
  } catch (err) {
    console.error('PUT /agentm error:', err);
    return res.status(500).json({ error: err.message });
  }
});

// DELETE Agent M agent
router.delete('/:id', protect, async (req, res) => {
  try {
    const { agentId, id } = req.params;
    const existing = await prisma.agentMAgent.findFirst({ where: { id, agentId } });
    if (!existing) return res.status(404).json({ error: 'Agent not found' });
    
    if (existing.name === 'Master_agent') {
      return res.status(400).json({ error: 'Cannot delete Master_agent' });
    }

    await prisma.agentMAgent.delete({ where: { id } });
    return res.status(204).send();
  } catch (err) {
    console.error('DELETE /agentm error:', err);
    return res.status(500).json({ error: err.message });
  }
});

module.exports = router;