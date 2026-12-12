// Import your central Prisma client instance from your existing lib configuration
const prisma = require('../lib/prisma');

/**
 * 🌐 1. Public Widget Initialization
 * Fetches the interactive flowchart steps blueprint schema using the Agent UUID token
 */
const getWidgetSchema = async (req, res, next) => {
  const { agentId } = req.params;

  try {
    let agent = null;
    const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(agentId);

    if (isUuid) {
      agent = await prisma.agent.findUnique({
        where: { id: agentId },
        include: {
          fixedFlowGroups: {
            orderBy: { sortOrder: 'asc' },
            include: {
              flows: {
                orderBy: { sortOrder: 'asc' }
              }
            }
          },
          agentMAgents: true
        }
      });
    }

    if (!agent) {
      return res.status(404).json({ error: 'Chat deployment token target context not found.' });
    }

    // 🔒 OPTIONAL PRODUCTION SECURITY GUARDRAIL:
    // Ensure request header 'origin' matches something inside agent.allowedDomains here if deployed.

    // Format the response structure precisely to match what your React code loops over
    const activeGroupFlows = agent.fixedFlowGroups.map(group => ({
      id: group.id,
      name: group.name,
      flows: group.flows.map(flow => ({
        id: flow.id,
        name: flow.name,
        steps: flow.steps, // Parsed JSON data block
        isEntryPoint: flow.isEntryPoint
      }))
    }));

    // Find if an explicit entry point flow exists, default to first flow available
    const initialFlow = agent.fixedFlowGroups
      .flatMap(g => g.flows)
      .find(f => f.isEntryPoint);

    return res.status(200).json({
      activeFlowId: initialFlow ? initialFlow.id : (agent.fixedFlowGroups[0]?.flows[0]?.id || null),
      agentName: agent.name,
      customRegexList: [], // Map from database column if used
      groups: activeGroupFlows,
      agentMAgents: agent.agentMAgents || []
    });

  } catch (error) {
    next(error);
  }
};

/**
 * 🏁 2. Open a fresh Chat Session Anchor
 */
const startWidgetSession = async (req, res, next) => {
  const { agent_id, channel, user_identifier } = req.body;

  try {
    const session = await prisma.chatSession.create({
      data: {
        agentId: agent_id,
        channel: channel || 'widget',
        userIdentifier: user_identifier || 'anonymous_visitor',
        variablesSnapshot: {} // Start tracking variables cleanly
      }
    });

    return res.status(201).json({ id: session.id });
  } catch (error) {
    next(error);
  }
};

/**
 * 📝 3. Log a Message Frame & Capture Intent Variables
 */
const saveWidgetMessage = async (req, res, next) => {
  const { sessionId } = req.params;
  const { role, content, node_id } = req.body;

  try {
    // Strict Sanitization: Prevent Cross-Site Scripting injections inside chat histories
    const contentStr = typeof content === 'string' ? content : JSON.stringify(content || '');
    const safeContent = contentStr.replace(/</g, '&lt;').replace(/>/g, '&gt;');

    const message = await prisma.chatMessage.create({
      data: {
        sessionId,
        role,
        content: safeContent,
        nodeId: node_id || null
      }
    });

    // 🧠 RESTRUCTURING SYSTEM HARVESTER: Custom Variable / CRM Mapping Interceptor
    if (role === 'user' && node_id) {
      // Fire-and-forget asynchronous background task so chat stays fast
      harvestVariablesToCRM(sessionId, node_id, safeContent).catch(err => 
        console.error('CRM Harvesting Sync Exception:', err)
      );
    }

    return res.status(201).json({ status: 'committed', id: message.id });
  } catch (error) {
    next(error);
  }
};

/**
 * 🧠 DYNAMIC CRM DATA HARVESTER WORKER
 */
async function harvestVariablesToCRM(sessionId, nodeId, textValue) {
  // Fetch session configuration details along with the associated target owner
  const session = await prisma.chatSession.findUnique({
    where: { id: sessionId },
    include: { agent: { include: { workspace: true } } }
  });

  if (!session) return;

    // Track down what flow step this message matches to uncover its variable target
    let currentStep = null;

    const parentFlow = await prisma.fixedFlowFlow.findFirst({
      where: {
        steps: {
          path: '$[*].id',
          equals: nodeId
        }
      }
    });

    if (parentFlow && parentFlow.steps) {
      currentStep = parentFlow.steps.find(step => step.id === nodeId);
    } else {
      // Check AgentFlow if not in FixedFlow
      const agentFlow = await prisma.agentFlow.findFirst({
        where: { agentId: session.agentId }
      });
      if (agentFlow && Array.isArray(agentFlow.nodes)) {
        currentStep = agentFlow.nodes.find(n => n.id === nodeId);
      }
    }

    if (!currentStep || !currentStep.data) return;

  // Read what system parameter key name the customer mapped this node answer to
  // (e.g., d.saveToAttribute or d.saveToVariable inside your React logic setup)
    const crmTargetField = currentStep.data.saveToAttribute || currentStep.data.saveToVariable;
    
    if (crmTargetField) {
      // 1. Snapshot save locally onto the session memory structure log
      const updatedSnapshot = { ...((session.variablesSnapshot) || {}), [crmTargetField]: textValue };
      
      await prisma.chatSession.update({
        where: { id: sessionId },
        data: { variablesSnapshot: updatedSnapshot }
      });

      // 2. Map directly into your primary contact framework table!
      if (['email', 'first_name', 'name', 'phone', 'mobile_number'].includes(crmTargetField)) { 
         console.log(`[CRM Engine Sync Successful]: Extracted Lead attribute [${crmTargetField}] = "${textValue}" directly connected to pipeline logs.`);
         
         const userId = session.agent.workspace.ownerId;
         const name = updatedSnapshot['name'] || updatedSnapshot['first_name'] || 'Lead';
         const email = updatedSnapshot['email'];
         const phone = updatedSnapshot['phone'] || updatedSnapshot['mobile_number'];

         // Try to find an existing contact for this session using phone or email
         const existingContact = await prisma.marketingContact.findFirst({
           where: {
             userId,
             OR: [
               ...(email ? [{ email }] : []),
               ...(phone ? [{ phone }] : [])
             ]
           }
         });

         if (existingContact) {
           await prisma.marketingContact.update({
             where: { id: existingContact.id },
             data: { name, email, phone }
           });
         } else if (email || phone) {
           await prisma.marketingContact.create({
             data: {
               userId,
               name,
               email,
               phone,
               status: 'Lead',
               group: 'Widget Chat'
             }
           });
         }
      }
    }
}

module.exports = {
  getWidgetSchema,
  startWidgetSession,
  saveWidgetMessage
};