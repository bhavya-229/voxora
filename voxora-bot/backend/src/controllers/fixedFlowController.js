const prisma = require('../lib/prisma');
const { findOwnedAgent, findOwnedFixedFlowGroup } = require('../utils/agentOwnership');
const { logGenericAudit, logFixedFlowChanges } = require('../utils/auditLogger');

async function requireOwnedAgent(req, res) {
  const agent = await findOwnedAgent(req.params.agentId, req.user.id);
  if (!agent) {
    return res.status(404).json({ error: 'Agent not found or unauthorized' });
    return null;
  }
  return agent;
}

const getFixedFlow = async (req, res, next) => {
  try {
    const { agentId } = req.params;

    const agent = await requireOwnedAgent(req, res);
    if (!agent) return;

    const groups = await prisma.fixedFlowGroup.findMany({
      where: { agentId: agent.id },
      orderBy: { sortOrder: 'asc' },
      include: {
        flows: { orderBy: { sortOrder: 'asc' } },
      },
    });

    return res.status(200).json({ success: true, groups });
  } catch (error) {
    next(error);
  }
};

const createGroup = async (req, res, next) => {
  try {
    const agent = await requireOwnedAgent(req, res);
    if (!agent) return;

    const { name } = req.body;
    const count = await prisma.fixedFlowGroup.count({ where: { agentId: agent.id } });

    const group = await prisma.$transaction(async (tx) => {
      const g = await tx.fixedFlowGroup.create({
        data: {
          agentId: agent.id,
          name: name || 'Untitled Group',
          sortOrder: count,
        },
      });
      await tx.fixedFlowFlow.create({
        data: {
          groupId: g.id,
          name: 'Untitled Flow',
          steps: [],
          isEntryPoint: false,
          sortOrder: 0,
        },
      });
      return tx.fixedFlowGroup.findUnique({
        where: { id: g.id },
        include: { flows: { orderBy: { sortOrder: 'asc' } } },
      });
    });

    logGenericAudit(agent.id, req.user.email, 'Created Fixed Flow Group', `Created a new directory group: "${name || 'Untitled Group'}"`);

    return res.status(201).json({ success: true, group });
  } catch (error) {
    next(error);
  }
};

const renameGroup = async (req, res, next) => {
  try {
    const agent = await requireOwnedAgent(req, res);
    if (!agent) return;

    const { groupId } = req.params;
    const { name } = req.body;

    const group = await findOwnedFixedFlowGroup(groupId, agent.id);
    if (!group) {
      return res.status(404).json({ error: 'Group not found' });
    }

    await prisma.fixedFlowGroup.update({
      where: { id: groupId },
      data: { name },
    });

    logGenericAudit(agent.id, req.user.email, 'Renamed Fixed Flow Group', `Renamed group from "${group.name}" to "${name}"`);

    return res.json({ success: true, message: 'Folder renamed successfully' });
  } catch (error) {
    next(error);
  }
};

const createFlow = async (req, res, next) => {
  try {
    const agent = await requireOwnedAgent(req, res);
    if (!agent) return;

    const { groupId } = req.params;
    const { name } = req.body;

    const group = await findOwnedFixedFlowGroup(groupId, agent.id);
    if (!group) {
      return res.status(404).json({ error: 'Group not found' });
    }

    const count = await prisma.fixedFlowFlow.count({ where: { groupId } });
    const flow = await prisma.fixedFlowFlow.create({
      data: {
        groupId,
        name: name || `Untitled Flow${count > 0 ? count : ''}`,
        steps: [],
        isEntryPoint: false,
        sortOrder: count,
      },
    });

    logGenericAudit(agent.id, req.user.email, 'Created Fixed Flow', `Created a new intent flow: "${flow.name}" in group "${group.name}"`);

    return res.status(201).json({ success: true, flow });
  } catch (error) {
    next(error);
  }
};

const updateFlow = async (req, res, next) => {
  try {
    const agent = await requireOwnedAgent(req, res);
    if (!agent) return;

    const { groupId, flowId } = req.params;
    const { steps, name, isEntryPoint } = req.body;

    const group = await findOwnedFixedFlowGroup(groupId, agent.id);
    if (!group) {
      return res.status(404).json({ error: 'Group not found' });
    }

    const flow = await prisma.fixedFlowFlow.findFirst({
      where: { id: flowId, groupId },
    });
    if (!flow) {
      return res.status(404).json({ error: 'Flow not found' });
    }

    if (isEntryPoint === true) {
      const groups = await prisma.fixedFlowGroup.findMany({
        where: { agentId: agent.id },
        select: { id: true }
      });
      const groupIds = groups.map(g => g.id);
      await prisma.fixedFlowFlow.updateMany({
        where: { groupId: { in: groupIds } },
        data: { isEntryPoint: false }
      });
    }

    const updated = await prisma.fixedFlowFlow.update({
      where: { id: flowId },
      data: {
        ...(steps !== undefined && { steps }),
        ...(name !== undefined && { name }),
        ...(isEntryPoint !== undefined && { isEntryPoint }),
      },
    });

    if (name !== undefined && name !== flow.name) {
      logGenericAudit(agent.id, req.user.email, 'Updated Fixed Flow', `Renamed flow from "${flow.name}" to "${name}"`);
    }

    if (isEntryPoint === true) {
      logGenericAudit(agent.id, req.user.email, 'Updated Fixed Flow Entry Point', `Set flow "${flow.name}" as initial entry point`);
    }

    if (steps !== undefined) {
      logFixedFlowChanges(agent.id, req.user.email, flow.name, flow.steps, steps);
    }

    return res.status(200).json({ success: true, flow: updated });
  } catch (error) {
    next(error);
  }
};

const deleteGroup = async (req, res, next) => {
  try {
    const agent = await requireOwnedAgent(req, res);
    if (!agent) return;

    const { groupId } = req.params;
    const group = await findOwnedFixedFlowGroup(groupId, agent.id);
    if (!group) {
      return res.status(404).json({ error: 'Group not found' });
    }

    await prisma.fixedFlowGroup.delete({ where: { id: groupId } });
    logGenericAudit(agent.id, req.user.email, 'Deleted Fixed Flow Group', `Deleted directory group: "${group.name}"`);
    return res.status(200).json({ success: true, message: 'Group deleted' });
  } catch (error) {
    next(error);
  }
};

const deleteFlow = async (req, res, next) => {
  try {
    const agent = await requireOwnedAgent(req, res);
    if (!agent) return;

    const { groupId, flowId } = req.params;
    const group = await findOwnedFixedFlowGroup(groupId, agent.id);
    if (!group) {
      return res.status(404).json({ error: 'Group not found' });
    }

    const flow = await prisma.fixedFlowFlow.findUnique({ where: { id: flowId } });
    if (!flow) {
      return res.status(404).json({ error: 'Flow not found' });
    }

    await prisma.fixedFlowFlow.delete({ where: { id: flowId } });
    logGenericAudit(agent.id, req.user.email, 'Deleted Fixed Flow', `Deleted intent flow: "${flow.name}"`);
    return res.status(200).json({ success: true, message: 'Flow deleted' });
  } catch (error) {
    next(error);
  }
};

const copyFlow = async (req, res, next) => {
  try {
    const agent = await requireOwnedAgent(req, res);
    if (!agent) return;

    const { target_group_id, source_flow_id, new_flow_name } = req.body;

    const targetGroup = await findOwnedFixedFlowGroup(target_group_id, agent.id);
    if (!targetGroup) {
      return res.status(404).json({ success: false, error: 'Target group not found' });
    }

    const source = await prisma.fixedFlowFlow.findFirst({
      where: { id: source_flow_id, group: { agentId: agent.id } },
    });

    if (!source) {
      return res.status(404).json({ success: false, error: 'Source flow not found' });
    }

    const count = await prisma.fixedFlowFlow.count({ where: { groupId: target_group_id } });
    const copied = await prisma.fixedFlowFlow.create({
      data: {
        groupId: target_group_id,
        name: new_flow_name || `${source.name} (Copy)`,
        steps: source.steps,
        isEntryPoint: false,
        sortOrder: count,
      },
    });

    logGenericAudit(agent.id, req.user.email, 'Copied Fixed Flow', `Copied flow "${source.name}" to "${copied.name}"`);

    return res.status(201).json({ success: true, flow: copied });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getFixedFlow,
  createGroup,
  renameGroup,
  createFlow,
  updateFlow,
  deleteGroup,
  deleteFlow,
  copyFlow,
};

