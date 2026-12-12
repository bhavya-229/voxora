const express = require('express');
const router = express.Router();
const jwt = require('jsonwebtoken');
const prisma = require('../lib/prisma');

const JWT_SECRET = process.env.JWT_SECRET || 'livechat_staff_secret_key_change_in_prod';

const isValidUUID = (id) => {
  return typeof id === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id);
};

// 🛡️ Middleware helper to mock/validate user presence for your MVP
const requireUserAuth = async (req, res, next) => {
  try {
    let userId = null;
    let staffId = null;
    const authHeader = req.headers.authorization;
    
    if (authHeader && authHeader.startsWith('Bearer ')) {
      const token = authHeader.split(' ')[1];
      try {
        const decoded = jwt.verify(token, JWT_SECRET);
        if (decoded && decoded.staffId && isValidUUID(decoded.staffId)) {
          staffId = decoded.staffId;
        }
      } catch (e) {
        // Not a staff token, or expired. Fallback to MVP mock admin auth
      }
    }
    
    const user = await prisma.user.findFirst();
    if (user) userId = user.id;
    
    if (!userId) {
      return res.status(401).json({ error: "No system users available to handle routing context." });
    }
    
    req.userId = userId;
    req.staffId = staffId;
    next();
  } catch (err) {
    next(err);
  }
};

// ── 1. GET ALL AGENT ROUTING POOLS ──
router.get('/pools', requireUserAuth, async (req, res, next) => {
  try {
    let pools = await prisma.agentPool.findMany({
      orderBy: { createdAt: 'asc' }
    });
    
    if (pools.length === 0) {
      const sampleAgent = await prisma.agent.findFirst();
      if (sampleAgent) {
        pools = await prisma.$transaction([
          prisma.agentPool.create({ data: { agentId: sampleAgent.id, name: 'Tech Support Pool' } }),
          prisma.agentPool.create({ data: { agentId: sampleAgent.id, name: 'Billing Node' } }),
          prisma.agentPool.create({ data: { agentId: sampleAgent.id, name: 'Sales Vector' } })
        ]);
      }
    }
    
    return res.status(200).json(pools);
  } catch (err) {
    next(err);
  }
});

// ── 2. POST /api/livechat/pools
router.post('/pools', requireUserAuth, async (req, res, next) => {
  try {
    const { name } = req.body;
    
    if (!name || !name.trim()) {
      return res.status(400).json({ error: "Pool identifier name string cannot be blank." });
    }

    const fallbackAgent = await prisma.agent.findFirst();
    if (!fallbackAgent) {
      return res.status(400).json({ error: "Deploy an AI agent prior to creating operational pools." });
    }

    const newPool = await prisma.agentPool.create({
      data: {
        name: name.trim(),
        agentId: fallbackAgent.id
      }
    });

    return res.status(201).json(newPool);
  } catch (err) {
    next(err);
  }
});

// ── 3. DELETE /api/livechat/pools/:poolId
router.delete('/pools/:poolId', requireUserAuth, async (req, res, next) => {
  try {
    const { poolId } = req.params;
    if (!isValidUUID(poolId)) {
      return res.status(400).json({ error: "Invalid pool ID format." });
    }
    await prisma.agentPool.delete({ where: { id: poolId } });
    return res.status(200).json({ success: true, message: "Pool segment dropped cleanly." });
  } catch (err) {
    next(err);
  }
});

// ── 4. GET ACTIVE CUSTOMER HANDOFF QUEUES ──
router.get('/sessions', requireUserAuth, async (req, res, next) => {
  try {
    const { poolId } = req.query;
    const isPoolIdValid = isValidUUID(poolId);

    // Build the status + pool filter.
    // Sessions with currentPoolId = null (unassigned / bot flow had no pool configured)
    // must be visible in ALL pool queues so staff never miss incoming handoffs.
    let poolFilter = {};
    if (poolId && isPoolIdValid) {
      poolFilter = {
        OR: [
          { currentPoolId: poolId },
          { currentPoolId: null }   // 🔑 Show unassigned sessions to every pool
        ]
      };
    }

    // Base where clause — merge pool filter at the top level
    let whereClause = {
      status: { in: ['awaiting_agent', 'agent_connected', 'missed_call', 'voicemail'] },
      ...poolFilter
    };

    // If a logged-in staff member is making the request:
    // • Show all 'awaiting_agent', 'missed_call' & 'voicemail' sessions (anyone can see/view them)
    // • Only show 'agent_connected' sessions that belong to THIS staff member
    if (req.staffId && isValidUUID(req.staffId)) {
      const staffOrClause = [
        // Any awaiting, missed, or voicemail session (optionally scoped to the requested pool)
        (poolId && isPoolIdValid)
          ? { status: { in: ['awaiting_agent', 'missed_call', 'voicemail'] }, OR: [{ currentPoolId: poolId }, { currentPoolId: null }] }
          : { status: { in: ['awaiting_agent', 'missed_call', 'voicemail'] } },
        // Agent-connected sessions only if assigned to THIS staff member
        (poolId && isPoolIdValid)
          ? { status: 'agent_connected', assignedStaffId: req.staffId, OR: [{ currentPoolId: poolId }, { currentPoolId: null }] }
          : { status: 'agent_connected', assignedStaffId: req.staffId }
      ];
      whereClause = { OR: staffOrClause };
    }

    const activeSessions = await prisma.chatSession.findMany({
      where: whereClause,
      include: {
        agent: { select: { name: true } }
      },
      orderBy: { startedAt: 'desc' }
    });

    return res.status(200).json(activeSessions);
  } catch (err) {
    next(err);
  }
});

// ── 5. OPERATOR OVERRIDE CONTROL WITH WS TRIGGER ──
router.post('/sessions/:sessionId/takeover', requireUserAuth, async (req, res, next) => {
  try {
    const { sessionId } = req.params;
    if (!isValidUUID(sessionId)) {
      return res.status(400).json({ error: "Invalid session ID format." });
    }

    const existingSession = await prisma.chatSession.findUnique({
      where: { id: sessionId }
    });

    if (!existingSession) {
      return res.status(404).json({ error: "Session not found." });
    }

    // Check if session is already connected/assigned to another staff member
    if (existingSession.status === 'agent_connected' && existingSession.assignedStaffId && existingSession.assignedStaffId !== req.staffId) {
      return res.status(409).json({ error: "This session has already been taken by another agent." });
    }

    const dataToUpdate = {
      status: 'agent_connected',
      assignedUserId: req.userId
    };

    if (req.staffId && isValidUUID(req.staffId)) {
      dataToUpdate.assignedStaffId = req.staffId;
    }

    const updatedSession = await prisma.chatSession.update({
      where: { id: sessionId },
      data: dataToUpdate
    });

    // Automatically log a system notification in the chat message log database
    await prisma.chatMessage.create({
      data: {
        sessionId: sessionId,
        role: 'system',
        content: '🤖 Automated bot bypassed. A live agent representative has assumed control of this conversation thread.'
      }
    });

    // ── 🚀 WS INJECTION VECTOR ──
    // If the front-end forgot to emit 'operator_takeover', the backend forces it down the WebSocket line here!
    if (global.io) {
      global.io.to(sessionId).emit('handoff_unlocked', { status: 'agent_connected' });
      global.io.to(sessionId).emit('agent_assigned', { sessionId, assignedStaffId: req.staffId });
      // Broadcast to ALL connected staff that this session has been taken (so queue updates)
      global.io.emit('session_queue_updated', { sessionId, status: 'agent_connected', assignedStaffId: req.staffId });
      console.log(`📡 [WS Emit] Server pushed takeover/assignment signal to session: ${sessionId}`);
    }

    return res.status(200).json({ success: true, session: updatedSession });
  } catch (err) {
    next(err);
  }
});

module.exports = router;