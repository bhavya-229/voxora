const express = require('express');
const router = express.Router();
const prisma = require('../lib/prisma');
const { executeFixedFlow } = require('../services/fixedFlowEngine');
const { executeAgenticFlow } = require('../services/agentFlowEngine');
const { sendWhatsAppReplyIfWhatsAppSession, sendWhatsAppMessage } = require('../utils/whatsappHelper');
const authenticateToken = require('../middleware/authMiddleware');

// GET /api/whatsapp/config -> Get User WhatsApp settings
router.get('/config', authenticateToken, async (req, res) => {
  try {
    const userId = req.user.id;
    let config = await prisma.userWhatsappConfig.findUnique({
      where: { userId }
    });
    
    if (!config) {
      return res.status(200).json({
        whatsappApiKey: '',
        whatsappPhoneId: '',
        verifyToken: '',
        activeAgentId: '',
        preferredModel: 'gemini-3.5-flash'
      });
    }
    
    return res.status(200).json(config);
  } catch (error) {
    console.error('[WhatsApp Config] Error fetching config:', error);
    return res.status(500).json({ error: 'Server error while fetching WhatsApp configuration' });
  }
});

// POST /api/whatsapp/config -> Save User WhatsApp settings
router.post('/config', authenticateToken, async (req, res) => {
  try {
    const userId = req.user.id;
    const { whatsappApiKey, whatsappPhoneId, verifyToken, activeAgentId, preferredModel } = req.body;

    const config = await prisma.userWhatsappConfig.upsert({
      where: { userId },
      update: {
        whatsappApiKey: whatsappApiKey || null,
        whatsappPhoneId: whatsappPhoneId || null,
        verifyToken: verifyToken || null,
        activeAgentId: activeAgentId || null,
        preferredModel: preferredModel || 'gemini-3.5-flash'
      },
      create: {
        userId,
        whatsappApiKey: whatsappApiKey || null,
        whatsappPhoneId: whatsappPhoneId || null,
        verifyToken: verifyToken || null,
        activeAgentId: activeAgentId || null,
        preferredModel: preferredModel || 'gemini-3.5-flash'
      }
    });

    return res.status(200).json({ success: true, data: config });
  } catch (error) {
    console.error('[WhatsApp Config] Error saving config:', error);
    return res.status(500).json({ error: 'Server error while saving WhatsApp configuration' });
  }
});

// GET /api/whatsapp/webhook -> Challenge Handshake Verification
router.get('/webhook', async (req, res) => {
  const mode = req.query['hub.mode'];
  const token = req.query['hub.verify_token'];
  const challenge = req.query['hub.challenge'];

  const defaultVerifyToken = process.env.WHATSAPP_VERIFY_TOKEN || 'liverestro_token';

  if (mode === 'subscribe') {
    let isVerified = false;
    if (token === defaultVerifyToken) {
      isVerified = true;
    } else {
      const match = await prisma.userWhatsappConfig.findFirst({
        where: { verifyToken: token }
      });
      if (match) {
        isVerified = true;
      }
    }

    if (isVerified) {
      console.log('[WhatsApp Webhook] Verification successful!');
      return res.status(200).send(challenge);
    } else {
      console.error('[WhatsApp Webhook] Verification failed. Received token:', token);
      return res.status(403).send('Forbidden');
    }
  } else {
    return res.status(400).send('Bad Request');
  }
});

// POST /api/whatsapp/webhook -> Event Receipt & Automation Loop
router.post('/webhook', async (req, res) => {
  try {
    const { body } = req;

    console.log('[WhatsApp Webhook] Received webhook event payload:', JSON.stringify(body, null, 2));

    // Verify this is a WhatsApp status or message change event
    if (body.object !== 'whatsapp_business_account') {
      return res.sendStatus(404);
    }

    // Acknowledge Meta immediately to avoid duplicate retries (must return 200 OK within 3s)
    res.sendStatus(200);

    // Process events in the background
    processWebhookEvent(body).catch(err => {
      console.error('[WhatsApp Webhook] Background process error:', err);
    });
  } catch (error) {
    console.error('[WhatsApp Webhook] Error receiving webhook:', error);
    if (!res.headersSent) {
      res.sendStatus(500);
    }
  }
});

async function processWebhookEvent(body) {
  if (!body.entry || body.entry.length === 0) return;
  const entry = body.entry[0];
  if (!entry.changes || entry.changes.length === 0) return;
  const change = entry.changes[0];
  const value = change.value;

  // We only handle incoming message payloads
  if (!value || !value.messages || value.messages.length === 0) {
    // This could be a status update (delivered, read, sent). Ignore.
    return;
  }

  const message = value.messages[0];
  const from = message.from; // Sender's phone number (e.g. "919876543210")
  
  // Extract content
  let text = '';
  if (message.type === 'text') {
    text = message.text?.body;
  } else if (message.type === 'interactive') {
    const interactive = message.interactive;
    if (interactive.type === 'button_reply') {
      text = interactive.button_reply?.title;
    } else if (interactive.type === 'list_reply') {
      text = interactive.list_reply?.title;
    }
  }

  if (!text || !text.trim()) {
    console.log(`[WhatsApp Webhook] Empty or unsupported message type received (${message.type}). Ignoring.`);
    return;
  }

  console.log(`[WhatsApp Webhook] Incoming text from ${from}: "${text}"`);

  const recipientPhoneId = value.metadata?.phone_number_id;

  // Intercept restart commands
  const cleanedText = text.trim().toLowerCase();
  if (['restart', 'reset', 'clear', '/restart', '/reset'].includes(cleanedText)) {
    console.log(`[WhatsApp Webhook] Restart command detected from ${from}. Terminating active sessions.`);
    
    await prisma.chatSession.updateMany({
      where: {
        channel: 'whatsapp',
        userIdentifier: from,
        endedAt: null
      },
      data: {
        endedAt: new Date(),
        status: 'completed'
      }
    });

    let apiKey = process.env.WHATSAPP_API_KEY;
    let phoneId = process.env.WHATSAPP_PHONE_NUMBER_ID;
    
    if (recipientPhoneId) {
      const config = await prisma.userWhatsappConfig.findFirst({
        where: { whatsappPhoneId: recipientPhoneId }
      });
      if (config) {
        if (config.whatsappApiKey) apiKey = config.whatsappApiKey;
        if (config.whatsappPhoneId) phoneId = config.whatsappPhoneId;
      }
    }

    if (apiKey && phoneId) {
      await sendWhatsAppMessage(from, "🔄 Resetting chat session...", phoneId, apiKey);
    }

    // Set input text to a generic welcome trigger so that the new active agent starts its welcome flow
    text = "Hi";
  }

  // Find active WhatsApp session for this user identifier
  let session = await prisma.chatSession.findFirst({
    where: {
      channel: 'whatsapp',
      userIdentifier: from,
      endedAt: null
    },
    include: { agent: true }
  });

  // Automatically detect and switch sessions if the active agent was changed in configuration
  if (session) {
    let currentConfiguredAgentId = null;
    if (recipientPhoneId) {
      const config = await prisma.userWhatsappConfig.findFirst({
        where: { whatsappPhoneId: recipientPhoneId }
      });
      if (config) {
        currentConfiguredAgentId = config.activeAgentId;
      }
    }

    if (currentConfiguredAgentId && session.agentId !== currentConfiguredAgentId) {
      console.log(`[WhatsApp Webhook] Configured agent changed from ${session.agentId} to ${currentConfiguredAgentId}. Closing old session ${session.id} automatically.`);
      await prisma.chatSession.update({
        where: { id: session.id },
        data: {
          endedAt: new Date(),
          status: 'completed'
        }
      });
      session = null;
    }
  }

  // If no active session exists, create a new one
  if (!session) {
    let agentId = null;

    if (recipientPhoneId) {
      const config = await prisma.userWhatsappConfig.findFirst({
        where: { whatsappPhoneId: recipientPhoneId }
      });
      if (config) {
        agentId = config.activeAgentId;
      }
    }

    if (!agentId) {
      agentId = process.env.WHATSAPP_DEFAULT_AGENT_ID;
    }
    
    // Fallback: pick the first agent if not specified
    if (!agentId) {
      const defaultAgent = await prisma.agent.findFirst({
        orderBy: { createdAt: 'asc' }
      });
      if (!defaultAgent) {
        console.error('[WhatsApp Webhook] Cannot instantiate session: No agents exist in the database.');
        return;
      }
      agentId = defaultAgent.id;
    }

    // Load agent variables to seed initial snapshot
    const agentVariables = await prisma.agentVariable.findMany({
      where: { agentId }
    });

    const initialVariables = {};
    agentVariables.forEach(v => {
      if (v.value !== null && v.value !== undefined && v.value !== '') {
        initialVariables[v.name] = v.value;
      }
    });

    session = await prisma.chatSession.create({
      data: {
        agentId,
        channel: 'whatsapp',
        userIdentifier: from,
        status: 'active_bot',
        variablesSnapshot: initialVariables
      },
      include: { agent: true }
    });
    console.log(`[WhatsApp Webhook] Created new session ${session.id} for ${from}`);
  }

  // Save the user's incoming message
  const userMsg = await prisma.chatMessage.create({
    data: {
      sessionId: session.id,
      role: 'user',
      content: text
    }
  });

  // Emit the message via WebSockets so the live chat terminal screen updates in real-time
  if (global.io) {
    global.io.to(session.id).emit('incoming_chat_message', {
      id: userMsg.id,
      role: 'user',
      content: userMsg.content,
      sent_at: userMsg.sentAt || new Date().toISOString()
    });
  }

  // If session is connected to/taken over by a live support agent, halt automatic bot response
  if (session.status === 'agent_connected' || session.status === 'awaiting_agent') {
    console.log(`[WhatsApp Webhook] Live agent bypass active for session ${session.id}. Suppressing bot response.`);
    return;
  }

  // Inject preferred model dynamically from configuration to control latency/costs
  let preferredModel = 'gemini-3.5-flash';
  if (recipientPhoneId) {
    const config = await prisma.userWhatsappConfig.findFirst({
      where: { whatsappPhoneId: recipientPhoneId }
    });
    if (config && config.preferredModel) {
      preferredModel = config.preferredModel;
    }
  } else if (session.agent?.createdById) {
    const config = await prisma.userWhatsappConfig.findUnique({
      where: { userId: session.agent.createdById }
    });
    if (config && config.preferredModel) {
      preferredModel = config.preferredModel;
    }
  }

  let currentSnapshot = (typeof session.variablesSnapshot === 'string'
    ? JSON.parse(session.variablesSnapshot)
    : session.variablesSnapshot) || {};
  
  currentSnapshot.sys_preferred_model = preferredModel;

  await prisma.chatSession.update({
    where: { id: session.id },
    data: {
      variablesSnapshot: currentSnapshot
    }
  });

  // Execute Bot Workflow Engines
  if (session.agent.framework === 'agenticflow') {
    console.log(`[WhatsApp Webhook] Executing Agentic Flow for session ${session.id} (Using model: ${preferredModel})...`);
    // executeAgenticFlow handles message creation, WebSocket emit, and WhatsApp send internally (via our modified saveAndEmitMessage)
    const result = await executeAgenticFlow(session.id, text);
    
    if (result && result.content) {
      console.log(`[WhatsApp Webhook] Early exit from agentic flow: "${result.content}"`);
      const botMsg = await prisma.chatMessage.create({
        data: {
          sessionId: session.id,
          role: result.role || 'bot',
          content: result.content
        }
      });

      if (global.io) {
        global.io.to(session.id).emit('incoming_chat_message', {
          id: botMsg.id,
          role: botMsg.role,
          content: botMsg.content,
          sent_at: botMsg.sentAt || new Date().toISOString()
        });
      }

      await sendWhatsAppReplyIfWhatsAppSession(session.id, result.content, result.role || 'bot');
    }
  } else if (session.agent.framework === 'fixedflow') {
    console.log(`[WhatsApp Webhook] Executing Fixed Flow for session ${session.id}...`);
    const botResponses = await executeFixedFlow(session.id, text);
    
    if (botResponses && botResponses.length > 0) {
      for (const resp of botResponses) {
        // Save to DB
        const botMsg = await prisma.chatMessage.create({
          data: {
            sessionId: session.id,
            role: resp.role,
            content: resp.content,
            nodeId: resp.node_id || null
          }
        });

        // Emit to Live Terminal dashboard
        if (global.io) {
          global.io.to(session.id).emit('incoming_chat_message', {
            id: botMsg.id,
            role: botMsg.role,
            content: botMsg.content,
            sent_at: botMsg.sentAt || new Date().toISOString()
          });
        }

        // Send Outbound Meta WhatsApp message
        await sendWhatsAppReplyIfWhatsAppSession(session.id, resp.content, resp.role);
      }
    } else {
      // Fallback response if no match
      const fallbackText = "I didn't quite catch that. Could you please try again?";
      const fallbackMsg = await prisma.chatMessage.create({
        data: {
          sessionId: session.id,
          role: 'bot',
          content: fallbackText
        }
      });

      if (global.io) {
        global.io.to(session.id).emit('incoming_chat_message', {
          id: fallbackMsg.id,
          role: 'bot',
          content: fallbackMsg.content,
          sent_at: fallbackMsg.sentAt || new Date().toISOString()
        });
      }

      await sendWhatsAppReplyIfWhatsAppSession(session.id, fallbackText, 'bot');
    }
  }
}

module.exports = router;
