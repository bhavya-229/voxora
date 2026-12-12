const express = require('express');
const router = express.Router();
const { getAgents, getAgentById, createAgent, deleteAgent, updatePipeline, updateConfidence, updateVoiceSettings } = require('../controllers/agentController');
const { executePipeline } = require('../services/aiPipelineService');
const { executeWebhook } = require('../services/webhookExecutionService');
const authenticateToken = require('../middleware/authMiddleware');

router.get('/', authenticateToken, getAgents);
router.get('/:agentId', authenticateToken, getAgentById);
router.post('/', authenticateToken, createAgent);
router.delete('/:agentId', authenticateToken, deleteAgent);
router.put('/:agentId/pipeline', authenticateToken, updatePipeline);
router.put('/:agentId/confidence', authenticateToken, updateConfidence);
router.put('/:agentId/voice-settings', authenticateToken, updateVoiceSettings);

// New AI Pipeline execution route (can be used by simulator or real chat)
router.post('/:agentId/chat/pipeline', authenticateToken, async (req, res) => {
  try {
    const { agentId } = req.params;
    const { text, intentGroupId, history, variables } = req.body;
    
    if (!text) {
      return res.status(400).json({ error: "Text is required" });
    }

    const result = await executePipeline(agentId, text, intentGroupId, history, variables);
    return res.status(200).json(result);
  } catch (err) {
    console.error("Pipeline Execution Error:", err);
    return res.status(500).json({ error: "Pipeline execution failed" });
  }
});

// New API Test Webhook route
router.post('/test-webhook', authenticateToken, async (req, res) => {
  try {
    const config = req.body;

    if (!config.url) {
      return res.status(400).json({ error: "Webhook URL is required" });
    }

    // Define dummy variables context for test interpolation
    const dummyVariables = {
      sys_first_name: "John",
      sys_last_name: "Doe",
      sys_user_message: "Hello this is a test message",
      sys_chat_channel: "chat",
      sys_current_date: new Date().toLocaleDateString(),
      sys_current_time: new Date().toLocaleTimeString(),
      sys_session_id: "test-session-12345",
      ...(config.simulatorVariables || {})
    };

    const result = await executeWebhook(config, dummyVariables);
    return res.status(200).json(result);
  } catch (err) {
    console.error("Test Webhook Error:", err);
    return res.status(200).json({
      success: false,
      error: err.message
    });
  }
});

module.exports = router;
