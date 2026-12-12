const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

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

async function test() {
  try {
    const userId = "8b9462ce-943c-4a07-b772-1802d041ee7d"; // check Sumit's userId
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
    console.log('Fetched agents:', agents.length);
    const formatted = agents.map(formatAgent);
    console.log('Formatted successfully:', formatted.length);
  } catch (err) {
    console.error('CRASH DETECTED:', err);
  }
}

test();
