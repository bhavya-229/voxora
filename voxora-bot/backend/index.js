const express = require('express');
require('dns').setDefaultResultOrder('ipv4first');
const dotenv = require('dotenv');
const cookieParser = require('cookie-parser');
const cors = require('cors');
const http = require('http');
const { Server } = require('socket.io');
const { PrismaClient } = require('@prisma/client');
const { errorHandler } = require('./src/middleware/errorHandler');
const pool = require('./src/config/db');
const { startCronJobs } = require('./src/services/cronService');

dotenv.config();

const app = express();
const PORT = process.env.PORT || 3001;

// 🛡️ Initialize Prisma Client safely
const prisma = new PrismaClient();

// ==========================================
// 🛡️ 1. DYNAMIC CORS PROTECTION DEFINITIONS
// ==========================================
const allowedOrigins = [
  process.env.CLIENT_URL,
  'http://192.168.1.15:5173', 
  'http://192.168.1.15:5174',
  'http://192.168.1.15:3000',

  'http://localhost:5173',
  'http://localhost:5174',
  'http://localhost:5175',
  'http://localhost:5180',
  'http://localhost:3000',
  'http://127.0.0.1:5173',
  'http://127.0.0.1:5174',
  'http://127.0.0.1:5175',
  'http://127.0.0.1:5180',
  'http://127.0.0.1:3000',
  'http://159.65.147.176',
  'https://159.65.147.176',
  'http://159.65.147.176:5173',
  'https://159.65.147.176:5173',
  'http://159.65.147.176:5174',
  'https://159.65.147.176:5174',
  'http://159.65.147.176:5175',
  'https://159.65.147.176:5175',
  'http://supportadmin.liveposs.com',
  'https://supportadmin.liveposs.com',
  'http://www.supportadmin.liveposs.com',
  'https://www.supportadmin.liveposs.com',
  'http://agent.liveposs.com',
  'https://agent.liveposs.com',
  'http://www.agent.liveposs.com',
  'https://www.agent.liveposs.com',
  'http://agent.voxora.com',
  'https://agent.voxora.com',
  'http://bot.voxora.com',
  'https://bot.voxora.com',
  'http://voxora.com',
  'https://voxora.com',
  'http://www.voxora.com',
  'https://www.voxora.com',
  'http://admin.voxora.com',
  'https://admin.voxora.com',
  'http://agent.voxora.com',
  'https://agent.voxora.com',
].filter(Boolean); // Cleans out undefined/empty environment strings

const corsOptionsDelegate = function (req, callback) {
  const origin = req.header('Origin');
  const isPublicRoute = req.path.startsWith('/api/public') || req.path.startsWith('/public');

  const isAllowedOrigin =
    isPublicRoute ||
    !origin ||
    allowedOrigins.indexOf(origin) !== -1 ||
    (origin && (
      origin.startsWith('http://localhost:') ||
      origin.startsWith('http://127.0.0.1:') ||
      origin.startsWith('http://192.168.') ||
      origin.startsWith('https://192.168.') ||
      origin.startsWith('http://10.') ||
      origin.startsWith('https://10.') ||
      origin.startsWith('http://172.') ||
      origin.startsWith('https://172.') ||
      origin.endsWith('.voxora.com') ||
      origin.endsWith('.liveposs.com') ||
      origin === 'https://voxora.com' ||
      origin === 'https://liveposs.com' ||
      origin === 'http://voxora.com' ||
      origin === 'http://liveposs.com'
    ));

  let corsOptions;
  if (isAllowedOrigin) {
    corsOptions = {
      origin: true,
      credentials: true,
      methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization', 'Cookie']
    };
  } else {
    corsOptions = { origin: false };
  }
  callback(null, corsOptions);
};

// Apply standard Express CORS layout configurations
app.use(cors(corsOptionsDelegate));

// ── 🟢 2. WRAP EXPRESS APP IN AN HTTP SERVER LAYOUT ──
const server = http.createServer(app);
const { initVoiceWebSocket } = require('./src/controllers/voiceSocketController');
initVoiceWebSocket(server);

// ── 🟢 3. MOUNT SOCKET.IO ON A SEPARATE HTTP SERVER (PORT 3002) ──
const socketServer = http.createServer();
const io = new Server(socketServer, {
  cors: {
    origin: function (origin, callback) {
      // Dynamically allow any origin for real-time widget sessions
      callback(null, true);
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'Cookie']
  },
  transports: ['websocket', 'polling'] // 💡 FORCE WebSockets as primary engine to bypass socket loops
});

// Expose io instance globally for other real-time operational handlers
global.io = io;

// ==========================================
// 🛠️ 2. GLOBAL PARSERS & ROUTE MIDDLEWARE
// ==========================================
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ limit: '50mb', extended: true }));
app.use(cookieParser());
const path = require('path');
const protect = require('./src/middleware/authMiddleware');
app.use('/api/uploads/recordings', express.static(path.join(__dirname, '../uploads/recordings')));
app.use('/api/uploads', protect, express.static(path.join(__dirname, '../uploads')));
app.use('/public', express.static(path.join(__dirname, '../frontend/dist-widget')));
app.use('/', express.static(path.join(__dirname, '../frontend/dist-widget')));


// ==========================================
// 🌐 3. ROUTER PIPELINE DEFINITIONS
// ==========================================
const widgetPublicRouter = require('./src/routes/widgetPublic');
const authRouter = require('./src/routes/auth');
const agentsRouter = require('./src/routes/agents');
const flowRouter = require('./src/routes/flow');
const fixedFlowRouter = require('./src/routes/fixedflow');
const chatRouter = require('./src/routes/chat');
const llmRouter = require('./src/routes/llm');
const variablesRouter = require('./src/routes/variables');
const snippetsRouter = require('./src/routes/snippets');
const promptsRouter = require('./src/routes/prompts');
const multiAgentsRouter = require('./src/routes/multiAgents');
const liveChatRouter = require('./src/routes/livechat');
const agentMRouter = require('./src/routes/agentM');
const knowledgeRouter = require('./src/routes/knowledge');
const intentsRouter = require('./src/routes/intents');
const intentGroupsRouter = require('./src/routes/intentGroups');
const entitiesRouter = require('./src/routes/entities');
const apiKeysRouter = require('./src/routes/apiKeys');
const managedModelsRouter = require('./src/routes/managedModels');
const ttsRouter = require('./src/routes/tts');
const sttRouter = require('./src/routes/stt');
const liveChatStaffRouter = require('./src/routes/livechatStaff');
const aiArchitectRouter = require('./src/routes/aiArchitect');
const personasRouter = require('./src/routes/personas');
const campaignRouter = require('./src/routes/campaign');
const ttsStreamRouter = require('./src/routes/ttsStream');
const restaurantRouter = require('./src/routes/restaurant');
// Mount Routers (Cleaned out all copy-paste route duplication lines)
app.use('/api/public', widgetPublicRouter);
app.use('/api/auth', authRouter);
app.use('/api/chat', chatRouter);
app.use('/api/livechat', liveChatRouter);
app.use('/api/livechat-staff', liveChatStaffRouter);
app.use('/api/agents', agentsRouter);
app.use('/api/llm', llmRouter);
app.use('/api/knowledge', knowledgeRouter);
app.use('/api/api-keys', apiKeysRouter);
app.use('/api/managed-models', managedModelsRouter);
app.use('/api/tts', ttsRouter);
app.use('/api/tts-stream', ttsStreamRouter);
app.use('/api/stt', sttRouter);
app.use('/api/ai-architect', aiArchitectRouter);
app.use('/api/personas', personasRouter);
app.use('/api/campaign', campaignRouter);
app.use('/api/admin', require('./src/routes/admin'));
app.use('/api/wallet', require('./src/routes/wallet'));
app.use('/api/whatsapp', require('./src/routes/whatsappWebhook'));
app.use('/api/restaurant', restaurantRouter);

// Nested Agent parameters layout mappings
app.use('/api/agents/:agentId/flow', flowRouter);
app.use('/api/agents/:agentId/fixedflow', fixedFlowRouter);
app.use('/api/agents/:agentId/snippets', snippetsRouter);
app.use('/api/agents/:agentId/prompts', promptsRouter);
app.use('/api/agents/:agentId/multi-agents', multiAgentsRouter);
app.use('/api/agents/:agentId/intents', intentsRouter);
app.use('/api/agents/:agentId/intent-groups', intentGroupsRouter);
app.use('/api/agents/:agentId/entities', entitiesRouter);
app.use('/api/agents/:agentId/variables', variablesRouter);
app.use('/api/agents/:agentId/agentm', agentMRouter);

// Health Check Matrix Monitor
app.get('/api/health', (req, res) => {
  res.status(200).json({ success: true, message: 'LivePOS Backend Architecture Online' });
});

// ==========================================
// 🛰️ 4. REAL-TIME EVENT STREAM INTERCEPT ROUTER
// ==========================================
io.on('connection', (socket) => {
  console.log(`🔌 Live real-time WS connection secured on ID: ${socket.id}`);

  socket.on('join_session', ({ sessionId }) => {
    socket.join(sessionId);
    console.log(`📥 Socket hook ${socket.id} isolated inside room: ${sessionId}`);
  });

  socket.on('operator_takeover', ({ sessionId }) => {
    io.to(sessionId).emit('handoff_unlocked', { status: 'agent_connected' });
    console.log(`🚀 Operator command pushed to session channel: ${sessionId}`);
  });

  socket.on('send_chat_message', ({ sessionId, role, content }) => {
    socket.to(sessionId).emit('incoming_chat_message', {
      role,
      content,
      sent_at: new Date().toISOString()
    });
  });

  socket.on('webrtc_signal', ({ sessionId, signal }) => {
    socket.to(sessionId).emit('webrtc_signal', { signal });
  });

  socket.on('disconnect', () => {
    console.log(`❌ Link severed for connection handle: ${socket.id}`);
  });
});

// ==========================================
// 🧹 PERIODIC CONVERSATION CLEANUP TASK (3-Hour Threshold)
// ==========================================
/*
const CLEANUP_INTERVAL = 5 * 60 * 1000; // Run every 5 minutes
const AGE_THRESHOLD = 3 * 60 * 60 * 1000; // 3 hours

setInterval(async () => {
  try {
    const cutOffTime = new Date(Date.now() - AGE_THRESHOLD);
    
    const expiredSessions = await prisma.chatSession.findMany({
      where: {
        endedAt: null,
        startedAt: { lt: cutOffTime }
      },
      select: { id: true }
    });

    if (expiredSessions.length > 0) {
      console.log(`🧹 [Cleanup] Found ${expiredSessions.length} active sessions older than 3 hours. Closing...`);
      
      const sessionIds = expiredSessions.map(s => s.id);
      
      await prisma.chatSession.updateMany({
        where: { id: { in: sessionIds } },
        data: {
          status: 'completed',
          endedAt: new Date()
        }
      });

      if (global.io) {
        sessionIds.forEach(id => {
          global.io.to(id).emit('session_terminated', { sessionId: id });
        });
        global.io.emit('session_queue_updated', { status: 'completed' });
      }
    }
  } catch (err) {
    console.error('❌ [Cleanup Error] Failed to auto-terminate stale sessions:', err);
  }
}, CLEANUP_INTERVAL);
*/

// ==========================================
// 🚨 PERIODIC MISSED CALL CHECKER (Dynamic Agent-Configured Threshold)
// ==========================================
/*
const MISSED_CALL_INTERVAL = 60 * 1000; // Check every minute

setInterval(async () => {
  try {
    const unansweredSessions = await prisma.chatSession.findMany({
      where: {
        status: 'awaiting_agent',
        endedAt: null
      },
      include: {
        agent: true,
        messages: {
          orderBy: {
            sentAt: 'desc'
          },
          take: 1
        }
      }
    });

    const now = Date.now();
    const missedSessions = unansweredSessions.filter(session => {
      const timeoutMinutes = session.agent?.missedCallTimeout ?? 20;
      const thresholdMs = timeoutMinutes * 60 * 1000;
      const referenceTime = session.messages && session.messages.length > 0
        ? new Date(session.messages[0].sentAt).getTime()
        : new Date(session.startedAt).getTime();
      return (now - referenceTime) > thresholdMs;
    });

    if (missedSessions.length > 0) {
      console.log(`🚨 [Missed Call] Found ${missedSessions.length} unanswered sessions older than their agent threshold. Marking missed...`);
      const sessionIds = missedSessions.map(s => s.id);

      await prisma.chatSession.updateMany({
        where: { id: { in: sessionIds } },
        data: {
          status: 'missed_call',
          endedAt: new Date()
        }
      });

      if (global.io) {
        sessionIds.forEach(id => {
          global.io.to(id).emit('session_missed', { sessionId: id });
        });
        global.io.emit('session_queue_updated', { status: 'missed_call' });
      }
    }
  } catch (err) {
    console.error('❌ [Missed Call Error] Failed to handle unanswered sessions:', err);
  }
}, MISSED_CALL_INTERVAL);
*/


// ==========================================
// 🚨 5. CENTRALIZED ERROR HANDLING SYSTEM
// ==========================================

// Add a catch-all fallback for the SPA frontend routing (fixes page refresh errors like 404s/site can't be reached)
app.use((req, res, next) => {
  if (req.originalUrl.startsWith('/api')) {
    return res.status(404).json({ error: 'API endpoint not found' });
  }
  res.sendFile(path.join(__dirname, '../frontend/dist-widget/index.html'));
});

app.use(errorHandler);

// ==========================================
// 1. RENAME FOLDER (GROUP) ENDPOINT
// ==========================================
app.put('/api/agents/:agentId/fixedflow/groups/:groupId', async (req, res) => {
  try {
    const { agentId, groupId } = req.params;
    const { name } = req.body;

    await pool.query(
      'UPDATE fixedflow_groups SET name = $1 WHERE id = $2',
      [name, groupId]
    );

    res.json({ success: true, message: "Folder renamed successfully" });
  } catch (err) {
    console.error("Rename Folder Error:", err);
    res.status(500).json({ error: "Failed to rename folder" });
  }
});

// ==========================================
// 2. CREATE NEW CHAT SESSION
// ==========================================
app.post('/api/chat/sessions', async (req, res) => {
  try {
    const { agent_id, channel, user_identifier } = req.body;

    if (!agent_id || agent_id === 'default-local-agent-id') {
      const fallbackAgent = await pool.query('SELECT id FROM agents LIMIT 1');

      if (fallbackAgent.rows.length === 0) {
        return res.status(400).json({ error: "You must create at least one Agent in the database first!" });
      }

      const result = await pool.query(
        `INSERT INTO chat_sessions (agent_id, channel, user_identifier) 
                VALUES ($1, $2, $3) RETURNING id`,
        [fallbackAgent.rows[0].id, channel || 'chat', user_identifier]
      );
      return res.json({ id: result.rows[0].id });
    }

    const result = await pool.query(
      `INSERT INTO chat_sessions (agent_id, channel, user_identifier) 
             VALUES ($1, $2, $3) RETURNING id`,
      [agent_id, channel || 'chat', user_identifier]
    );

    res.json({ id: result.rows[0].id });
  } catch (err) {
    console.error("Create Session Error:", err);
    res.status(500).json({ error: "Failed to create session" });
  }
});

// ==========================================
// 3. SAVE A CHAT MESSAGE
// ==========================================
app.post('/api/chat/sessions/:sessionId/messages', async (req, res) => {
  try {
    const { sessionId } = req.params;
    const { role, content, node_id } = req.body;

    await pool.query(
      `INSERT INTO chat_messages (session_id, role, content, node_id) 
             VALUES ($1, $2, $3, $4)`,
      [sessionId, role, content, node_id]
    );

    res.json({ success: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to save message" });
  }
});

// ==========================================
// 4. GET CHAT HISTORY
// ==========================================
app.get('/api/chat/sessions/:sessionId/messages', async (req, res) => {
  try {
    const { sessionId } = req.params;

    const result = await pool.query(
      `SELECT * FROM chat_messages WHERE session_id = $1 ORDER BY sent_at ASC`,
      [sessionId]
    );

    res.json(result.rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to fetch messages" });
  }
});

// ==========================================
// 5. GET ALL PAST CONVERSATIONS (SESSIONS)
// ==========================================
app.get('/api/chat/sessions', async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT * FROM chat_sessions ORDER BY started_at DESC`
    );
    res.json(result.rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to fetch sessions list" });
  }
});

// ==========================================
// SERVER INITIALIZATION EXECUTION LOOP
// ==========================================

// Start background cron jobs
startCronJobs();

// Listen on HTTP wrapper engine
// server.listen(PORT, '127.0.0.1', () => {
server.listen(PORT, '0.0.0.0', () => {
  console.log(`====================================================`);
  console.log(` LivePOS API Express Server Online                  `);
  console.log(` Running safely on runtime network port: ${PORT}   `);
  console.log(`====================================================`);
});

// Listen on WS socket server port
const WS_PORT = process.env.WS_PORT || 3002;
// socketServer.listen(WS_PORT, '127.0.0.1', () => {
socketServer.listen(WS_PORT, '0.0.0.0', () => {
  console.log(`====================================================`);
  console.log(` Voxora WS Socket Server Online                 `);
  console.log(` Running safely on socket network port: ${WS_PORT}  `);
  console.log(`====================================================`);
});

// 💡 Single clean structural export definition at the absolute bottom
module.exports = { app, server, prisma };