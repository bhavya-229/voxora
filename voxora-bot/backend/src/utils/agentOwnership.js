const prisma = require('../lib/prisma');

/**
 * Returns the agent row if it belongs to the user; otherwise null.
 */
async function findOwnedAgent(agentId, userId) {
  if (!agentId || agentId === 'default-local-agent-id') {
    return null;
  }

  return prisma.agent.findFirst({
    where: {
      id: agentId,
      createdById: userId,
    },
  });
}

/**
 * Ensures a fixed-flow group belongs to the given agent.
 */
async function findOwnedFixedFlowGroup(groupId, agentId) {
  return prisma.fixedFlowGroup.findFirst({
    where: { id: groupId, agentId },
  });
}

module.exports = {
  findOwnedAgent,
  findOwnedFixedFlowGroup,
};
