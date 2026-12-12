const express = require('express');
const router = express.Router();
const prisma = require('../lib/prisma');
const authenticateToken = require('../middleware/authMiddleware');
const {
  createSession,
  saveMessage,
  getMessages,
  listSessions,
  interceptTransfer,
  extractSessionTranscript,
  updateSession,
  generateAgentAssist
} = require('../controllers/chatController');

router.use(authenticateToken);

router.get('/sessions', listSessions);
router.post('/sessions', createSession);
router.get('/sessions/:sessionId/messages', getMessages);
router.post('/sessions/:sessionId/messages', saveMessage);
router.post('/sessions/:sessionId/extract', extractSessionTranscript);
router.patch('/sessions/:sessionId/transfer', interceptTransfer);
router.patch('/sessions/:sessionId', updateSession);
router.post('/sessions/:sessionId/agent-assist', generateAgentAssist);

module.exports = router;
