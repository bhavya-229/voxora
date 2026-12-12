const prisma = require('../lib/prisma');
const { findOwnedAgent } = require('../utils/agentOwnership');

// Top-level mapper used for listing agents (e.g., in getAgents)
const formatAgent = (agent) => {
  let isEmpty = true;
  if (agent.framework === 'agenticflow') {
    if (agent.flows && agent.flows.length > 0) {
      isEmpty = agent.flows.every(f => {
        let nodesList = [];
        if (typeof f.nodes === 'string') {
          try {
            nodesList = JSON.parse(f.nodes);
          } catch (e) {
            nodesList = [];
          }
        } else if (Array.isArray(f.nodes)) {
          nodesList = f.nodes;
        }
        return nodesList.length === 0 || nodesList.every(n => n.type === 'startNode');
      });
    }
  } else if (agent.framework === 'fixedflow') {
    if (agent.fixedFlowGroups && agent.fixedFlowGroups.length > 0) {
      isEmpty = agent.fixedFlowGroups.every(g => {
        if (!g.flows || g.flows.length === 0) return true;
        return g.flows.every(f => {
          let stepsList = [];
          if (typeof f.steps === 'string') {
            try {
              stepsList = JSON.parse(f.steps);
            } catch (e) {
              stepsList = [];
            }
          } else if (Array.isArray(f.steps)) {
            stepsList = f.steps;
          }
          return stepsList.length <= 1;
        });
      });
    }
  }

  return {
    id: agent.id,
    name: agent.name,
    framework: agent.framework,
    status: agent.status,
    workspace_id: agent.workspaceId,
    created_by: agent.createdById,
    created_at: agent.createdAt,
    updated_at: agent.updatedAt,
    is_empty: isEmpty
  };
};

async function getOrCreateUserWorkspace(userId, businessName) {
  let workspace = await prisma.workspace.findFirst({
    where: { ownerId: userId },
    orderBy: { createdAt: 'asc' },
  });

  if (!workspace) {
    workspace = await prisma.workspace.create({
      data: {
        name: businessName ? `${businessName} Workspace` : 'Enterprise Workspace',
        planType: 'enterprise',
        ownerId: userId,
      },
    });
  }

  return workspace;
}
const deleteAgent = async (req, res) => {
  try {
    const { agentId } = req.params;
    const agent = await findOwnedAgent(agentId, req.user.id);

    if (!agent) {
      return res.status(404).json({ error: 'Agent not found or unauthorized' });
    }

    // Prisma deleteMany does not support relation filters. 
    // We must fetch the relation IDs first.
    const sessions = await prisma.chatSession.findMany({ 
      where: { agentId }, 
      select: { id: true } 
    });
    const sessionIds = sessions.map(s => s.id);

    const groups = await prisma.fixedFlowGroup.findMany({ 
      where: { agentId }, 
      select: { id: true } 
    });
    const groupIds = groups.map(g => g.id);

    // Manual cascading deletes inside a single database transaction to guarantee cleanup
    await prisma.$transaction([
      prisma.chatMessage.deleteMany({
        where: {
          sessionId: { in: sessionIds }
        }
      }),
      prisma.chatSession.deleteMany({
        where: {
          agentId: agentId
        }
      }),
      prisma.fixedFlowFlow.deleteMany({
        where: {
          groupId: { in: groupIds }
        }
      }),
      prisma.fixedFlowGroup.deleteMany({
        where: {
          agentId: agentId
        }
      }),
      prisma.agentFlow.deleteMany({
        where: {
          agentId: agentId
        }
      }),
      prisma.agent.delete({
        where: {
          id: agentId
        }
      })
    ]);

    return res.status(200).json({ success: true, message: 'Agent deleted successfully' });
  } catch (error) {
    console.error('Delete Agent Error:', error);
    return res.status(500).json({ error: 'Server error while deleting agent' });
  }
};
const getAgents = async (req, res) => {
  try {
    const userId = req.user.id;

    const agents = await prisma.agent.findMany({
      where: { 
        createdById: userId,
        status: {
          notIn: ['inactive', 'Inactive']
        }
      },
      orderBy: { createdAt: 'desc' },
      include: {
        flows: {
          select: { nodes: true }
        },
        fixedFlowGroups: {
          include: {
            flows: {
              select: { id: true, steps: true }
            }
          }
        }
      }
    });

    return res.status(200).json(agents.map(formatAgent));
  } catch (error) {
    console.error('Get Agents Error:', error);
    return res.status(500).json({ error: 'Server error while fetching agents' });
  }
};

const getAgentById = async (req, res) => {
  try {
    const { agentId } = req.params;
    const userId = req.user.id;

    // 1. Fetch the baseline agent record with deep relational lookups
    const agent = await prisma.agent.findUnique({
      where: { id: agentId },
      include: {
        fixedFlowGroups: {
          include: {
            flows: true 
          }
        },
        flows: true ,
        fixedFlowGroups: {
          include: {
            flows: true 
          }
        },
        flows: true 
      }
    });

    // 2. Security validation fallback check
    if (!agent || agent.createdById !== userId) {
      return res.status(404).json({ error: 'Agent not found or unauthorized' });
    }

    // 3. Transform relational schema maps into the specific unified frontend payload fields
    let formattedGroups = [];
    let discoveredActiveFlowId = undefined;

    if (agent.framework === 'fixedflow') {
      formattedGroups = (agent.fixedFlowGroups || []).map(group => ({
        id: group.id,
        name: group.name,
        flows: (group.flows || []).map(flow => {
          if (flow.isEntryPoint) {
            discoveredActiveFlowId = flow.id; 
          }
          return {
            id: flow.id,
            name: flow.name,
            steps: typeof flow.steps === 'string' ? JSON.parse(flow.steps) : flow.steps
          };
        })
      }));

      if (!discoveredActiveFlowId && formattedGroups[0]?.flows?.[0]) {
        discoveredActiveFlowId = formattedGroups[0].flows[0].id;
      }
    } else {
      // Standardize AgenticFlow structures to match the Group/Flow system layout
      formattedGroups = [{
        id: 'agenticflow-root-group-id',
        name: 'Agentic Flow Framework Profiles',
        flows: (agent.flows || []).map(flow => ({
          id: flow.id,
          name: flow.variantName || 'Default Variant Strategy',
          steps: typeof flow.nodes === 'string' ? JSON.parse(flow.nodes) : flow.nodes,
          edges: typeof flow.edges === 'string' ? JSON.parse(flow.edges) : flow.edges
        }))
      }];

      if (formattedGroups[0].flows.length > 0) {
        discoveredActiveFlowId = formattedGroups[0].flows[0].id;
      }
    }

    // 4. Return the completely populated infrastructure matrix object structure to the client layout
    return res.status(200).json({
      id: agent.id,
      name: agent.name,
      framework: agent.framework,
      status: agent.status,
      workspace_id: agent.workspaceId,
      created_by: agent.createdById,
      created_at: agent.createdAt,
      updated_at: agent.updatedAt,
      useCase: agent.useCase,
      aiPipeline: typeof agent.aiPipeline === 'string' ? JSON.parse(agent.aiPipeline) : agent.aiPipeline,
      groups: formattedGroups,          
      activeFlowId: discoveredActiveFlowId,
      voiceModel: agent.voiceModel,
      sttModel: agent.sttModel,
      voiceRate: agent.voiceRate,
      voicePitch: agent.voicePitch,
      voiceLang: agent.voiceLang,
      missedCallTimeout: agent.missedCallTimeout,
      voicemailTimeout: agent.voicemailTimeout
    });

  } catch (error) {
    console.error('Get Agent Error:', error);
    return res.status(500).json({ error: 'Server error while fetching agent' });
  }
};

const createAgent = async (req, res) => {
  try {
    // 1. Destructure the new options sent by the onboarding wizard
    const { name, framework, useCase, description, allowedDomains } = req.body;
    const userId = req.user.id;

    if (!name?.trim()) {
      return res.status(400).json({ error: 'Agent name is required.' });
    }

    const user = await prisma.user.findUnique({ where: { id: userId } });
    const workspace = await getOrCreateUserWorkspace(userId, user?.businessName);

    const targetFramework = framework || 'fixedflow';

    // 2. Dynamically adjust the initial greeting text depending on the chosen Use Case!
    let welcomeMessage = "Hi, I am a chatbot. How can I help you today?";
    
    if (useCase && useCase !== "Custom / Create Your Own") {
      welcomeMessage = `Welcome! I am your AI Assistant specialized in ${useCase}. How can I assist you?`;
    }

    // 3. Create agent transaction
    const agent = await prisma.agent.create({
      data: {
        name: name.trim(),
        framework: targetFramework,
        workspaceId: workspace.id,
        createdById: userId,
        status: 'active',
        useCase: useCase || null,
        allowedDomains: allowedDomains || ['chat'],
        agentMAgents: targetFramework === 'fixedflow' ? {
          create: {
            name: "Master_agent",
            prompt: "You are the core logic engine. Ensure all tasks adhere to safety guidelines and company policy.",
            model: "gemini-3.5-flash"
          }
        } : undefined
      },
      include: {
        flows: {
          select: { nodes: true }
        },
        fixedFlowGroups: {
          include: {
            flows: {
              select: { id: true, steps: true }
            }
          }
        }
      }
    });

    return res.status(201).json(formatAgent(agent));
  } catch (error) {
    // Cleaned up the double console.error duplicate block here
    console.error('Create Agent Error:', error);
    return res.status(500).json({ error: 'Server error while creating agent' });
  }
};

const updatePipeline = async (req, res) => {
  try {
    const { agentId } = req.params;
    const { pipeline } = req.body;
    const userId = req.user.id;

    const agent = await prisma.agent.findUnique({ where: { id: agentId } });
    if (!agent || agent.createdById !== userId) {
      return res.status(404).json({ error: 'Agent not found or unauthorized' });
    }

    let sanitizedPipeline = [];
    if (Array.isArray(pipeline)) {
      const hasClassification = pipeline.some(i => {
        const id = typeof i === 'string' ? i : (i?.id);
        return id === 'classification';
      });
      const hasCS = pipeline.some(i => {
        const id = typeof i === 'string' ? i : (i?.id);
        return id === 'cognitive_search';
      });
      const hasPrompt = pipeline.some(i => {
        const id = typeof i === 'string' ? i : (i?.id);
        return id === 'prompt';
      });

      if (hasCS && !hasPrompt) {
        return res.status(400).json({ error: 'Cognitive Search requires a Prompt module to generate and output responses to the user.' });
      }

      if (hasClassification) {
        sanitizedPipeline.push(pipeline.find(i => (typeof i === 'string' ? i : i.id) === 'classification'));
      }
      if (hasCS) {
        sanitizedPipeline.push(pipeline.find(i => (typeof i === 'string' ? i : i.id) === 'cognitive_search'));
      }
      if (hasPrompt) {
        sanitizedPipeline.push(pipeline.find(i => (typeof i === 'string' ? i : i.id) === 'prompt'));
      }
    } else {
      sanitizedPipeline = pipeline;
    }

    const updated = await prisma.agent.update({
      where: { id: agentId },
      data: { aiPipeline: sanitizedPipeline }
    });

    return res.status(200).json({ success: true, aiPipeline: updated.aiPipeline });
  } catch (error) {
    console.error('Update Pipeline Error:', error);
    return res.status(500).json({ error: 'Server error while updating pipeline' });
  }
};

const updateConfidence = async (req, res) => {
  try {
    const { agentId } = req.params;
    const { confidence } = req.body;
    const userId = req.user.id;

    const agent = await prisma.agent.findUnique({ where: { id: agentId } });
    if (!agent || agent.createdById !== userId) {
      return res.status(404).json({ error: 'Agent not found or unauthorized' });
    }

    const updated = await prisma.agent.update({
      where: { id: agentId },
      data: { aiConfidence: confidence }
    });

    return res.status(200).json({ success: true, aiConfidence: updated.aiConfidence });
  } catch (error) {
    console.error('Update Confidence Error:', error);
    return res.status(500).json({ error: 'Server error while updating confidence' });
  }
};

const updateVoiceSettings = async (req, res) => {
  try {
    const { agentId } = req.params;
    const { voiceModel, sttModel, voiceRate, voicePitch, voiceLang, missedCallTimeout, voicemailTimeout } = req.body;
    const userId = req.user.id;

    const agent = await prisma.agent.findUnique({ where: { id: agentId } });
    if (!agent || agent.createdById !== userId) {
      return res.status(404).json({ error: 'Agent not found or unauthorized' });
    }

    const updated = await prisma.agent.update({
      where: { id: agentId },
      data: {
        voiceModel: voiceModel !== undefined ? voiceModel : agent.voiceModel,
        sttModel: sttModel !== undefined ? sttModel : agent.sttModel,
        voiceRate: voiceRate !== undefined ? parseFloat(voiceRate) : agent.voiceRate,
        voicePitch: voicePitch !== undefined ? parseFloat(voicePitch) : agent.voicePitch,
        voiceLang: voiceLang !== undefined ? voiceLang : agent.voiceLang,
        missedCallTimeout: missedCallTimeout !== undefined ? parseInt(missedCallTimeout, 10) : agent.missedCallTimeout,
        voicemailTimeout: voicemailTimeout !== undefined ? parseInt(voicemailTimeout, 10) : agent.voicemailTimeout,
      }
    });

    return res.status(200).json({ success: true, agent: updated });
  } catch (error) {
    console.error('Update Voice Settings Error:', error);
    return res.status(500).json({ error: 'Server error while updating voice settings' });
  }
};

module.exports = {
  getAgents,
  getAgentById,
  createAgent,
  deleteAgent,
  updatePipeline,
  updateConfidence,
  updateVoiceSettings
};