const express = require('express');
const router = express.Router({ mergeParams: true });
const prisma = require('../lib/prisma');
const authenticateToken = require('../middleware/authMiddleware');
const { findOwnedAgent } = require('../utils/agentOwnership');
const { logFlowChanges } = require('../utils/auditLogger');

router.use(authenticateToken);

router.get('/', async (req, res, next) => {
  try {
    const { agentId } = req.params;

    const agent = await findOwnedAgent(agentId, req.user.id);
    if (!agent) {
      return res.status(404).json({ error: 'Agent not found or unauthorized' });
    }

    const flows = await prisma.agentFlow.findMany({
      where: { agentId: agent.id },
      orderBy: { id: 'asc' },
    });

    const formattedGroups = flows.map((f) => {
      const parsedNodes = typeof f.nodes === 'string' ? JSON.parse(f.nodes) : f.nodes;
      const parsedEdges = typeof f.edges === 'string' ? JSON.parse(f.edges) : f.edges;

      return {
        id: f.id,
        name: f.variantName,
        canvasData: { nodes: parsedNodes || [], edges: parsedEdges || [] },
      };
    });

    return res.status(200).json({ success: true, data: formattedGroups });
  } catch (error) {
    console.error('GET Flow Database Error:', error);
    next(error);
  }
});

router.put('/', async (req, res, next) => {
  try {
    const { agentId } = req.params;
    const { groups } = req.body;

    const agent = await findOwnedAgent(agentId, req.user.id);
    if (!agent) {
      return res.status(404).json({ error: 'Agent not found or unauthorized' });
    }

    if (!groups || groups.length === 0) {
      return res.status(400).json({ error: 'Cannot sync empty workflow datasets.' });
    }

    const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

    for (const group of groups) {
      const isValidUUID = uuidRegex.test(group.id);

      if (!isValidUUID) {
        const newNodes = group.canvasData?.nodes || [];
        logFlowChanges(agent.id, req.user.email, [], newNodes);

        await prisma.agentFlow.create({
          data: {
            agentId: agent.id,
            variantName: group.name || 'Default Variant',
            nodes: group.canvasData?.nodes || [],
            edges: group.canvasData?.edges || [],
          },
        });
      } else {
        const existingFlow = await prisma.agentFlow.findFirst({
          where: { id: group.id, agentId: agent.id },
        });

        if (existingFlow) {
          const oldNodes = typeof existingFlow.nodes === 'string' ? JSON.parse(existingFlow.nodes) : (existingFlow.nodes || []);
          const newNodes = group.canvasData?.nodes || [];
          logFlowChanges(agent.id, req.user.email, oldNodes, newNodes);

          await prisma.agentFlow.update({
            where: { id: group.id },
            data: {
              variantName: group.name,
              nodes: group.canvasData?.nodes || [],
              edges: group.canvasData?.edges || [],
              version: { increment: 1 },
            },
          });
        } else {
          const newNodes = group.canvasData?.nodes || [];
          logFlowChanges(agent.id, req.user.email, [], newNodes);

          await prisma.agentFlow.create({
            data: {
              agentId: agent.id,
              variantName: group.name || 'Default Variant',
              nodes: group.canvasData?.nodes || [],
              edges: group.canvasData?.edges || [],
            },
          });
        }
      }
    }

    return res.status(200).json({ success: true, message: 'Synced!' });
  } catch (error) {
    console.error('PUT Flow Database Error:', error);
    return res.status(500).json({ error: error.message || 'Failed to save flow' });
  }
});

router.delete('/:variantId', async (req, res, next) => {
  try {
    const { agentId, variantId } = req.params;

    const agent = await findOwnedAgent(agentId, req.user.id);
    if (!agent) {
      return res.status(404).json({ error: 'Agent not found or unauthorized' });
    }

    const existingFlow = await prisma.agentFlow.findFirst({
      where: { id: variantId, agentId: agent.id },
    });

    if (!existingFlow) {
      return res.status(404).json({ error: 'Variant not found in database.' });
    }

    await prisma.agentFlow.delete({ where: { id: variantId } });

    return res.status(200).json({ success: true, message: 'Variant deleted successfully.' });
  } catch (error) {
    console.error('DELETE Flow Error:', error);
    return res.status(500).json({ error: 'Failed to delete variant.' });
  }
});

router.get('/audit-logs', async (req, res, next) => {
  try {
    const { agentId } = req.params;
    const agent = await findOwnedAgent(agentId, req.user.id);
    if (!agent) {
      return res.status(404).json({ error: 'Agent not found or unauthorized' });
    }
    const { getAuditLogs } = require('../utils/auditLogger');
    const logs = getAuditLogs(agent.id);
    return res.status(200).json({ success: true, data: logs });
  } catch (error) {
    console.error('GET Audit Logs Error:', error);
    next(error);
  }
});

module.exports = router;
