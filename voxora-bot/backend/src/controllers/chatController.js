const prisma = require('../lib/prisma');
const { checkWalletBalance, deductChatSession } = require('../services/billingService');
const { findOwnedAgent } = require('../utils/agentOwnership');
const { executeFixedFlow } = require('../services/fixedFlowEngine');
const { executeAgenticFlow } = require('../services/agentFlowEngine');
const sendEmail = require('../utils/sendEmail');
const { callGroq } = require('../services/llmService');

const isValidUUID = (id) => {
  if (!id || typeof id !== 'string') return false;
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id);
};

const createSession = async (req, res) => {
  try {
    const { agent_id, channel, user_identifier, active_flow_id } = req.body;
    let resolvedAgentId = agent_id;

    // 🟢 SAFE GUARD: Handle local simulation blocks gracefully if user auth headers are missing
    const currentUserId = req.user?.id;

    let agent = null;
    const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(resolvedAgentId);

    if (isUuid) {
      agent = await prisma.agent.findUnique({ where: { id: resolvedAgentId } });
    }

    if (!agent) {
      return res.status(400).json({ error: 'Valid Agent UUID is required to start a chat session.' });
    }

    // Only force ownership verification if a logged-in user context is running the query
    if (currentUserId) {
      const agent = await findOwnedAgent(resolvedAgentId, currentUserId);
      if (!agent) {
        return res.status(403).json({ error: 'Agent not found or unauthorized' });
      }
    }

    if (agent && agent.createdById) {
      const hasBalance = await checkWalletBalance(agent.createdById);
      if (!hasBalance) {
        return res.status(402).json({ error: "INSUFFICIENT_WALLET_BALANCE", message: "We are currently experiencing high volume. Please try again later." });
      }
    }

    // Fetch agent variables to initialize default values in the session
    const agentVariables = await prisma.agentVariable.findMany({
      where: { agentId: resolvedAgentId }
    });

    const initialVariables = active_flow_id ? { sys_active_flow_id: active_flow_id } : {};
    agentVariables.forEach(v => {
      if (v.value !== null && v.value !== undefined && v.value !== '') {
        initialVariables[v.name] = v.value;
      }
    });

    const session = await prisma.chatSession.create({
      data: {
        agentId: resolvedAgentId,
        channel: channel || 'chat',
        userIdentifier: user_identifier || null,
        status: 'active_bot', // Seeds baseline automated tracking enum
        variablesSnapshot: initialVariables
      },
    });

    let parsedVars = session.variablesSnapshot;
    if (typeof parsedVars === 'string') {
      try { parsedVars = JSON.parse(parsedVars); } catch(e) { parsedVars = {}; }
    }
    
    return res.json({ id: session.id, variablesSnapshot: parsedVars || {} });
  } catch (err) {
    console.error('Create Session Error:', err);
    return res.status(500).json({ error: 'Failed to create session' });
  }
};

const saveMessage = async (req, res) => {
  try {
    const { sessionId } = req.params;
    if (!isValidUUID(sessionId)) {
      return res.status(400).json({ error: 'Invalid Session ID format.' });
    }
    const { role, content, node_id, isSilent } = req.body;

    const session = await prisma.chatSession.findUnique({
      where: { id: sessionId },
      include: { agent: true },
    });

    if (!session) {
      return res.status(404).json({ error: 'Session context mapping dropped.' });
    }

    if (session.endedAt) {
      return res.json({
        success: true,
        botMessage: {
          id: `ended-${Date.now()}`,
          role: 'bot',
          content: 'This conversation has ended. No further messages can be sent.',
          sentAt: new Date()
        },
        isEnded: true
      });
    }

    // Save the incoming user message (only if NOT silent)
    let createdMessage = null;
    if (!isSilent) {
      createdMessage = await prisma.chatMessage.create({
        data: {
          sessionId,
          role,
          content,
          nodeId: node_id || null,
        },
      });
    }

    // If an agent/staff has intercepted or is queued to intercept this conversation, skip bot logic completely!
    if (role === 'user' && (session.status === 'agent_connected' || session.status === 'awaiting_agent')) {
      console.log(`💬 [LIVE CHAT LOCK] Session ${sessionId} in status "${session.status}". Halting bot workflow execution.`);
      
      // Tell the LiveChat dashboard about this new user message!
      if (global.io && createdMessage) {
        global.io.to(sessionId).emit('incoming_chat_message', createdMessage);
      }

      return res.json({ 
        success: true, 
        message: createdMessage,
        liveChatRedirect: session.status === 'awaiting_agent',
        liveChatStatus: session.status
      });
    }

    // ⏳ If session is currently waiting for a background webhook/API response:
    if (session.status === 'waiting_for_response') {
      console.log(`⏳ [WEBHOOK LOCK] Session ${sessionId} is waiting for background webhook response. Generating dynamic wait response via LLM.`);
      
      const rawHistory = await prisma.chatMessage.findMany({
        where: { sessionId },
        orderBy: { sentAt: 'desc' },
        take: 8
      });
      const history = rawHistory.reverse();

      // Retrieve agent flows to maintain exact persona/system prompt
      const agentFlows = await prisma.agentFlow.findMany({
        where: { agentId: session.agent.id }
      });
      let agentFlow = null;
      let activeFlowId = null;
      try {
        const snap = typeof session.variablesSnapshot === 'string'
          ? JSON.parse(session.variablesSnapshot)
          : session.variablesSnapshot;
        activeFlowId = snap?.sys_active_flow_id;
      } catch (e) {}

      if (activeFlowId) {
        agentFlow = agentFlows.find(f => f.id === activeFlowId);
      }
      if (!agentFlow && agentFlows.length > 0) {
        agentFlow = agentFlows.find(f => 
          f.variantName.toLowerCase().includes('booking') || 
          f.variantName.toLowerCase().includes('default')
        ) || agentFlows[0];
      }

      let systemPrompt = `You are a helpful AI assistant. The system is currently executing a background API call/webhook request to retrieve the requested information or perform the requested action.
The user might ask for updates, say "ok", "fine", "still waiting?", or talk about unrelated topics.
You MUST be polite, explain that the API/system is still running the task, and ask them to hold on for a moment.
Keep your response brief, friendly, and natural. Do NOT make up any details or pretend you have the results yet.`;

      if (agentFlow) {
        const nodes = typeof agentFlow.nodes === 'string' ? JSON.parse(agentFlow.nodes) : (agentFlow.nodes || []);
        const startNode = nodes.find(n => n.type === 'startNode');
        const globalSettings = startNode?.data || {};
        
        if (globalSettings.globalSystemPrompt) {
          systemPrompt = `[AGENT SYSTEM CONTEXT & PERSONA]
${globalSettings.globalSystemPrompt}

[SYSTEM STATUS & INSTRUCTIONS]
The system is currently running a background webhook/API query to fetch coordinates, book tables, or process operations.
The user might say "ok", "fine", "still waiting?", or engage you while you wait.
You MUST stay entirely in character/persona, acknowledge their statement, and politely explain that you are still processing their request and ask them to wait just a brief moment.
Keep the response natural, highly conversational, and brief.`;
        }
      }

      const chatMessages = [
        { role: 'system', content: systemPrompt }
      ];
      history.forEach(m => {
        if (m.role === 'user' || m.role === 'bot') {
          chatMessages.push({ role: m.role === 'bot' ? 'assistant' : 'user', content: m.content });
        }
      });

      let waitingText = "Please wait, I am still processing your request...";
      try {
        const llmResponse = await callGroq(chatMessages, {
          model: 'gemini-3.5-flash',
          temperature: 0.3,
          maxTokens: 150,
          agentId: session.agentId
        });
        if (llmResponse && llmResponse.trim()) {
          waitingText = llmResponse.trim();
        }
      } catch (err) {
        console.error("LLM evaluation failed during waiting_for_response lock:", err);
      }

      const botMsg = await prisma.chatMessage.create({
        data: {
          sessionId,
          role: 'bot',
          content: waitingText,
          nodeId: session.currentNodeId || null
        }
      });

      if (global.io) {
        global.io.to(sessionId).emit('incoming_chat_message', {
          id: botMsg.id,
          role: 'bot',
          content: botMsg.content,
          sent_at: botMsg.sentAt || new Date().toISOString()
        });
      }

      return res.json({
        success: true,
        message: createdMessage,
        botMessages: [botMsg],
        botMessage: botMsg
      });
    }

    // 🛑 If message is NOT a user message, just save it and skip engine execution
    if (role !== 'user') {
      if (createdMessage) {
        const { sendWhatsAppReplyIfWhatsAppSession } = require('../utils/whatsappHelper');
        await sendWhatsAppReplyIfWhatsAppSession(sessionId, content, role);
      }
      return res.json({ success: true, message: createdMessage });
    }

    // 🟢 HANDLE AGENTIC FLOW FRAMEWORK
    if (session.agent.framework === 'agenticflow') {
      // Safety guard check to ensure function exists before invoking
      if (typeof executeAgenticFlow === 'function') {
        const botResponses = await executeAgenticFlow(sessionId, content, req.body.simulatorContext);
        
        if (botResponses && botResponses.length > 0) {
          const updatedSession = await prisma.chatSession.findUnique({
            where: { id: sessionId }
          });
          const isLiveRedirect = updatedSession.status === 'awaiting_agent' || updatedSession.status === 'agent_connected';
          
          return res.json({ 
            success: true, 
            botMessages: botResponses, 
            isEnded: !!updatedSession.endedAt,
            liveChatRedirect: isLiveRedirect,
            liveChatStatus: updatedSession.status
          });
        }
      }
    } 
    
    // 🟢 HANDLE FIXED FLOW FRAMEWORK
    else if (session.agent.framework === 'fixedflow') {
      // 💡 STEP 2: Invoke your newly imported execution engine
      const botResponses = await executeFixedFlow(sessionId, content, req.body.simulatorContext);
      
      if (botResponses && botResponses.length > 0) {
        const savedMessages = [];
        const { sendWhatsAppReplyIfWhatsAppSession } = require('../utils/whatsappHelper');
        
        // Loop through the messages array generated by the engine loop and commit them to DB
        for (const resp of botResponses) {
          const botMsg = await prisma.chatMessage.create({
            data: {
              sessionId,
              role: resp.role,
              content: resp.content,
              nodeId: resp.node_id || null,
            }
          });
          savedMessages.push(botMsg);
          await sendWhatsAppReplyIfWhatsAppSession(sessionId, resp.content, resp.role);
        }
        
        const updatedSession = await prisma.chatSession.findUnique({
          where: { id: sessionId }
        });
        
        // If the flow engine auto-completed the session (e.g. stepIndex === 9999)
        // Ensure we instantly trigger billing since the user won't click "End Chat"
        if (updatedSession.endedAt && updatedSession.channel === 'chat') {
           const durationSeconds = Math.round((new Date(updatedSession.endedAt).getTime() - new Date(updatedSession.startedAt).getTime()) / 1000);
           deductChatSession(sessionId, durationSeconds).catch(err => {
             console.error("Error in automatic chat session billing:", err);
           });
        }
        
        const isLiveRedirect = updatedSession.status === 'awaiting_agent' || updatedSession.status === 'agent_connected';
        // Return your array layout response safely to your SimulatorWidget front-end!
        return res.json({ 
          success: true, 
          botMessages: savedMessages, 
          botMessage: savedMessages[savedMessages.length - 1],
          liveChatRedirect: isLiveRedirect,
          liveChatStatus: updatedSession.status,
          isEnded: !!updatedSession.endedAt
        });
      } else {
        const fallbackMsg = await prisma.chatMessage.create({
          data: {
            sessionId,
            role: 'bot',
            content: "I didn't quite catch that. Could you try again or pick an option?",
            nodeId: session.currentNodeId || null
          }
        });
        const { sendWhatsAppReplyIfWhatsAppSession } = require('../utils/whatsappHelper');
        await sendWhatsAppReplyIfWhatsAppSession(sessionId, fallbackMsg.content, fallbackMsg.role);
        return res.json({
          success: true,
          botMessages: [fallbackMsg],
          botMessage: fallbackMsg,
          liveChatRedirect: false,
          liveChatStatus: updatedSession.status,
          isEnded: false
        });
      }
    }

    // Fallback catch-all if no bot response was generated
    return res.json({ success: true, message: createdMessage });

  } catch (err) {
    console.error("Error inside saveMessage controller:", err);
    return res.status(500).json({ error: 'Failed to save message' });
  }
};

const getMessages = async (req, res) => {
  try {
    const { sessionId } = req.params;
    if (!isValidUUID(sessionId)) {
      return res.status(400).json({ error: 'Invalid Session ID format.' });
    }

    const session = await prisma.chatSession.findUnique({
      where: { id: sessionId },
      include: { agent: true },
    });

    // 🟢 SIMULATOR HANDLER: Let operators extract logs safely across operational modes
    if (!session) {
      return res.status(404).json({ error: 'Session tracking data missing.' });
    }

    const messages = await prisma.chatMessage.findMany({
      where: { sessionId },
      orderBy: { sentAt: 'asc' },
    });

    return res.json(
      messages.map((m) => ({
        id: m.id,
        session_id: m.sessionId,
        role: m.role,
        content: m.content,
        sent_at: m.sentAt,
        node_id: m.nodeId,
      }))
    );
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: 'Failed to fetch messages' });
  }
};

const listSessions = async (req, res) => {
  try {
    const sessions = await prisma.chatSession.findMany({
      where: { agent: { createdById: req.user?.id } },
      orderBy: { startedAt: 'desc' },
      include: { agent: { select: { id: true, name: true } } },
    });

    return res.json(
      sessions.map((s) => ({
        id: s.id,
        agent_id: s.agentId,
        agent_name: s.agent.name,
        channel: s.channel,
        user_identifier: s.userIdentifier,
        started_at: s.startedAt,
        ended_at: s.endedAt,
        status: s.status,
        variables_snapshot: s.variablesSnapshot,
        feedback_score: s.feedbackScore,
        is_extracted: s.isExtracted,
        extracted_email: s.extractedEmail,
        recordingUrl: s.recordingUrl,
        recordingDuration: s.recordingDuration,
      }))
    );
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: 'Failed to fetch sessions list' });
  }
};

// ── 🟢 NEW INTERCEPT TRANSFER METHOD FOR AUTOMATED TRANSFER NODES ──
const interceptTransfer = async (req, res) => {
  try {
    const { sessionId } = req.params;
    if (!isValidUUID(sessionId)) {
      return res.status(400).json({ error: 'Invalid Session ID format.' });
    }
    const { status, target_group_id } = req.body;

    const session = await prisma.chatSession.findUnique({
      where: { id: sessionId }
    });

    if (!session) {
      return res.status(404).json({ error: 'Target conversation session vector not found.' });
    }

    const updatedSession = await prisma.chatSession.update({
      where: { id: sessionId },
      data: {
        status: status || 'awaiting_agent',
        currentPoolId: target_group_id || null
      }
    });

    if (global.io && status === 'completed') {
      global.io.to(sessionId).emit('session_terminated', { sessionId });
      console.log(`📡 [WS Emit] Server pushed session_terminated signal to session: ${sessionId}`);
    }

    // 📡 Push real-time alert to ALL staff when a session enters the handoff queue
    if (global.io && (status === 'awaiting_agent' || updatedSession.status === 'awaiting_agent')) {
      global.io.emit('new_session_awaiting', {
        sessionId,
        poolId: target_group_id || null,
        channel: updatedSession.channel || 'chat'
      });
      console.log(`📡 [WS Emit] Server pushed new_session_awaiting (interceptTransfer) for session: ${sessionId}`);
      
      const { pushNotifyAgents } = require('../services/fcmService');
      if (target_group_id) {
        pushNotifyAgents(target_group_id, sessionId, updatedSession.channel || 'chat').catch(() => {});
      }
    }

    return res.json({ success: true, session: updatedSession });
  } catch (err) {
    console.error('Pipeline handoff escalation error:', err);
    return res.status(500).json({ error: 'Failed to process operator escalation transfer.' });
  }
};

const extractSessionTranscript = async (req, res) => {
  try {
    const { sessionId } = req.params;
    if (!isValidUUID(sessionId)) {
      return res.status(400).json({ error: 'Invalid Session ID format.' });
    }
    const { email } = req.body;

    if (!email) {
      return res.status(400).json({ error: 'Email is required' });
    }

    const session = await prisma.chatSession.findUnique({
      where: { id: sessionId },
      include: { 
        agent: true,
        messages: {
          orderBy: { sentAt: 'asc' }
        }
      },
    });

    if (!session) {
      return res.status(404).json({ error: 'Session not found' });
    }

    const agentName = session.agent.name;
    const startTimeStr = new Date(session.startedAt).toLocaleString();
    
    let chatHtml = '';
    session.messages.forEach(msg => {
      const isUser = msg.role === 'user' || msg.role === 'client' || msg.role === 'customer';
      const sender = isUser ? 'User' : `AI Agent (${agentName})`;
      const bubbleColor = isUser ? '#f1f5f9' : '#dbeafe';
      const textColor = '#1e293b';
      const alignment = isUser ? 'left' : 'right';
      const timeStr = new Date(msg.sentAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      
      let contentText = msg.content;
      try {
        if (typeof msg.content === 'string' && msg.content.startsWith('{')) {
          const parsed = JSON.parse(msg.content);
          if (parsed.text) {
            contentText = parsed.text;
          }
        }
      } catch (e) {}

      chatHtml += `
        <div style="margin-bottom: 15px; text-align: ${alignment};">
          <div style="display: inline-block; max-width: 80%; text-align: left; background-color: ${bubbleColor}; color: ${textColor}; padding: 10px 14px; border-radius: 12px; font-family: sans-serif; font-size: 14px; line-height: 1.5; box-shadow: 0 1px 2px rgba(0,0,0,0.05);">
            <strong style="font-size: 11px; color: #64748b; display: block; margin-bottom: 4px;">${sender} &bull; ${timeStr}</strong>
            <span>${contentText}</span>
          </div>
        </div>
      `;
    });

    const emailHtml = `
      <div style="max-width: 600px; margin: 0 auto; border: 1px solid #e2e8f0; border-radius: 16px; overflow: hidden; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;">
        <div style="background-color: #3b82f6; color: white; padding: 24px; text-align: center;">
          <h2 style="margin: 0; font-size: 20px; font-weight: 700;">Voxora Chat Transcript</h2>
          <p style="margin: 4px 0 0 0; font-size: 13px; opacity: 0.9;">Session ID: ${session.id}</p>
        </div>
        <div style="padding: 24px; background-color: #fafafa; min-height: 250px;">
          <div style="margin-bottom: 20px; padding-bottom: 12px; border-bottom: 1px solid #e2e8f0; font-size: 12px; color: #64748b; font-weight: 600;">
            SESSION STARTED: ${startTimeStr} <br/>
            AGENT NAME: ${agentName}
          </div>
          <div>
            ${chatHtml}
          </div>
        </div>
        <div style="background-color: #f1f5f9; padding: 16px; text-align: center; font-size: 11px; color: #94a3b8; border-top: 1px solid #e2e8f0;">
          This email was sent automatically by Voxora at user's request.
        </div>
      </div>
    `;

    await sendEmail({
      email,
      subject: `Chat Transcript with ${agentName} (Session: ${session.id.slice(0,8)})`,
      message: emailHtml
    });

    await prisma.chatSession.update({
      where: { id: sessionId },
      data: {
        isExtracted: true,
        extractedEmail: email
      }
    });

    return res.json({ success: true, message: 'Transcript emailed successfully' });
  } catch (err) {
    console.error('Extract Session Transcript Error:', err);
    return res.status(500).json({ error: 'Failed to extract transcript' });
  }
};

const updateSession = async (req, res, next) => {
  try {
    const { sessionId } = req.params;
    if (!isValidUUID(sessionId)) {
      return res.status(400).json({ error: 'Invalid Session ID format.' });
    }
    const { status, feedbackScore, variables, extractedEmail } = req.body;

    const session = await prisma.chatSession.findUnique({ 
      where: { id: sessionId },
      include: { agent: true }
    });
    if (!session) {
      return res.status(404).json({ error: 'Session not found' });
    }

    const updateData = {};
    if (status !== undefined) {
      if (session.status === 'missed_call') {
        updateData.status = 'missed_call';
      } else if (session.status === 'voicemail') {
        updateData.status = 'voicemail';
      } else if (status === 'completed' && session.status === 'awaiting_agent') {
        const elapsedMs = Date.now() - new Date(session.startedAt).getTime();
        const timeoutMinutes = session.agent?.missedCallTimeout ?? 20;
        const timeoutMs = timeoutMinutes * 60 * 1000;
        if (elapsedMs >= timeoutMs) {
          updateData.status = 'missed_call';
        } else {
          updateData.status = 'completed';
        }
      } else {
        updateData.status = status;
      }
      if (updateData.status === 'completed' || updateData.status === 'missed_call' || updateData.status === 'voicemail') {
        updateData.endedAt = new Date();
      }
    }
    if (feedbackScore !== undefined) updateData.feedbackScore = parseInt(feedbackScore);
    if (extractedEmail !== undefined) updateData.extractedEmail = extractedEmail;
    if (variables !== undefined) {
      let currentVars = {};
      if (session.variablesSnapshot) {
        try {
          currentVars = typeof session.variablesSnapshot === 'string'
            ? JSON.parse(session.variablesSnapshot)
            : session.variablesSnapshot;
        } catch (e) {
          currentVars = {};
        }
      }
      updateData.variablesSnapshot = { ...currentVars, ...variables };
    }

    const updatedSession = await prisma.chatSession.update({
      where: { id: sessionId },
      data: updateData
    });

    if (updatedSession.endedAt && !session.endedAt) {
      const durationSeconds = Math.round((new Date(updatedSession.endedAt).getTime() - new Date(session.startedAt).getTime()) / 1000);
      // Only bill chat sessions here. Voice sessions are billed in voiceSocketController.js upon disconnect
      if (updatedSession.channel === 'chat') {
        deductChatSession(updatedSession.id, durationSeconds).catch(err => {
          console.error("Error in background chat session billing:", err);
        });
      }
    }

    if (global.io) {
      global.io.to(sessionId).emit('session_terminated', { sessionId });
      if (updatedSession.status === 'missed_call' || updatedSession.status === 'voicemail') {
        global.io.emit('session_queue_updated', { sessionId, status: updatedSession.status });
      }
    }

    return res.status(200).json({ success: true, session: updatedSession });
  } catch (error) {
    next(error);
  }
};

const generateAgentAssist = async (req, res, next) => {
  try {
    const { sessionId } = req.params;
    if (!isValidUUID(sessionId)) {
      return res.status(400).json({ error: 'Invalid Session ID format.' });
    }

    const session = await prisma.chatSession.findUnique({
      where: { id: sessionId },
      include: {
        agent: { select: { createdById: true } }
      }
    });

    if (!session) {
      return res.status(404).json({ error: 'Session not found.' });
    }

    const messages = await prisma.chatMessage.findMany({
      where: { sessionId },
      orderBy: { sentAt: 'asc' },
      take: 20
    });

    if (messages.length === 0) {
      return res.status(400).json({ error: 'No messages to analyze.' });
    }

    const transcript = messages.map(m => `[${m.role.toUpperCase()}]: ${m.content}`).join('\n');

    const prompt = `You are an expert customer support supervisor AI. Analyze the following conversation transcript between a USER and an AGENT. 
Output a JSON object with strictly these fields:
{
  "suggested_responses": ["string", "string", "string"], // 3 contextually appropriate responses the agent could say next
  "sentiment_score": 0.0, // float from 0 to 1 where 0 is negative, 0.5 is neutral, 1 is positive
  "sentiment_label": "Positive" | "Neutral" | "Negative",
  "intent": "string", // Short 3-5 word summary of user's core intent
  "context_brief": "string" // 1-2 sentence summary of current state
}

TRANSCRIPT:
${transcript}`;

    const llmMessages = [{ role: 'user', content: prompt }];
    
    // Call LLM using JSON mode
    const responseText = await callGroq(llmMessages, {
      userId: session.agent.createdById,
      agentId: session.agentId,
      model: 'gemini-3.5-flash',
      jsonMode: true
    });

    let parsedResponse;
    try {
      parsedResponse = JSON.parse(responseText);
    } catch (e) {
      // Fallback default
      parsedResponse = {
        suggested_responses: ["Let me check on that for you.", "Could you provide more details?", "I understand your concern, I will escalate this."],
        sentiment_score: 0.5,
        sentiment_label: "Neutral",
        intent: "Unknown Intent",
        context_brief: "Unable to parse AI response."
      };
    }

    return res.json({ success: true, assistData: parsedResponse });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  createSession,
  saveMessage,
  getMessages,
  listSessions,
  interceptTransfer,
  extractSessionTranscript,
  updateSession,
  generateAgentAssist
};