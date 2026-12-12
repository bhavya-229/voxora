const express = require('express');
const router = express.Router();
const qdrantService = require('../services/qdrantService');
const prisma = require('../lib/prisma');
const { callGroq } = require('../services/llmService');

router.post('/generate', async (req, res) => {
  try {
    const { prompt, userMessage, temperature, maxTokens, model, stopSequence, agentId, cognitiveSearchEnabled } = req.body;

    // Validate input
    if (!prompt && !userMessage) {
      return res.status(400).json({ error: 'Missing prompt or userMessage' });
    }

    let finalPrompt = prompt || '';

    if (agentId && userMessage && cognitiveSearchEnabled === true) {
      try {
        const matches = await qdrantService.searchKnowledge(agentId, userMessage, 3);
        if (matches && matches.length > 0) {
          const contextStr = matches.map(m => `Title: ${m.title}\nContent: ${m.content}`).join('\n\n');
          finalPrompt += `\n\n[KNOWLEDGE BASE CONTEXT]\nUse the following verified knowledge base snippets to answer the user's query if relevant. If it is not relevant to their question, ignore it.\n\n${contextStr}`;
        }
      } catch (err) {
        console.error('[Qdrant LLM Injection Error]', err);
      }
    }

    const messages = [
      { role: 'system', content: finalPrompt },
      { role: 'user', content: userMessage || '' }
    ];

    console.log(`[llmRoute] Calling callGroq with model: ${model}, agentId: ${agentId}`);

    const result = await callGroq(messages, {
      model: model,
      temperature: temperature,
      maxTokens: maxTokens,
      stopSequences: stopSequence,
      agentId: agentId
    });

    // Handle prompt token usage tracking
    if (req.body.promptTemplateId && result) {
      try {
        // Approximate tokens used (4 chars = 1 token roughly)
        const tokensUsed = Math.ceil((finalPrompt.length + (userMessage || '').length + result.length) / 4);
        await prisma.agentPromptTemplate.update({
          where: { id: req.body.promptTemplateId },
          data: { tokensUsed: { increment: tokensUsed } }
        });
      } catch (e) {
        console.error('Failed to increment tokens:', e);
      }
    }

    res.json({ response: result });
  } catch (error) {
    console.error('LLM generation route error:', error);
    return res.status(500).json({ error: error.message });
  }
});

module.exports = router;