const WebSocket = require('ws');
const prisma = require('../lib/prisma');
const { checkWalletBalance, deductVoiceCall } = require('../services/billingService');
const { detectLanguage } = require('../utils/voiceUtils');
const { executeFixedFlow } = require('../services/fixedFlowEngine');
const { executeAgenticFlow } = require('../services/agentFlowEngine');

const sessionTimeouts = {};
const sessionLocks = new Set();
function initVoiceWebSocket(server) {
  const wss = new WebSocket.Server({ noServer: true });

  server.on('upgrade', (request, socket, head) => {
    if (request.url === '/voice-stream') {
      wss.handleUpgrade(request, socket, head, (ws) => {
        wss.emit('connection', ws, request);
      });
    }
  });

  wss.on('connection', (ws) => {
    console.log('Client connected to local Voice WebSocket server');

    let sarvamWs = null;
    let isConnecting = false;
    let bufferedChunks = [];
    let lastDetectedLanguage = 'en-IN';
    
    // Session context
    let activeSessionId = null;
    let agentId = null;
    let agentFramework = null;
    let connectionStartTime = null;

    function safeSend(socket, payload) {
      if (socket && socket.readyState === WebSocket.OPEN) {
        try {
          socket.send(JSON.stringify(payload));
        } catch (err) {
          console.error("Error in safeSend:", err.message);
        }
      }
    }

    function initSarvamConnection() {
      if (sarvamWs || isConnecting) return;
      
      const sarvamKey = process.env.SARVAM_API_KEY;
      if (!sarvamKey || sarvamKey === 'your_sarvam_api_key_here') {
        console.warn("No valid SARVAM_API_KEY. STT WebSocket streaming will be disabled.");
        safeSend(ws, { type: 'stt-error', message: 'Missing Sarvam API Key on server.' });
        return;
      }

      isConnecting = true;
      console.log("Connecting dynamically to Sarvam STT WebSocket...");

      try {
        const sarvamUrl = 'wss://api.sarvam.ai/speech-to-text/ws?model=saaras:v3&mode=transcribe&sample_rate=16000';
        sarvamWs = new WebSocket(sarvamUrl, {
          headers: {
            'api-subscription-key': sarvamKey
          }
        });

        sarvamWs.on('open', () => {
          console.log('Sarvam STT WebSocket connected');
          isConnecting = false;

          // Flush any buffered chunks captured during connection opening
          while (bufferedChunks.length > 0) {
            const chunk = bufferedChunks.shift();
            if (sarvamWs && sarvamWs.readyState === WebSocket.OPEN) {
              try {
                const base64Audio = chunk.toString('base64');
                const audioPayload = {
                  audio: {
                    data: base64Audio,
                    sample_rate: "16000",
                    encoding: "audio/wav"
                  }
                };
                sarvamWs.send(JSON.stringify(audioPayload));
              } catch (e) {
                console.error("Error sending buffered chunk to Sarvam:", e.message);
              }
            }
          }
        });

        sarvamWs.on('message', async (data) => {
          try {
            const parsed = JSON.parse(data.toString());
            
            if (parsed.type === 'data' && parsed.data && parsed.data.transcript) {
              const transcriptText = parsed.data.transcript;
              
              // Relay STT transcript message back to frontend client as final
              safeSend(ws, {
                type: 'stt-response',
                transcript: transcriptText,
                is_final: true
              });

              console.log(`Speech turn final transcript received: "${transcriptText}".`);
              
              if (!activeSessionId) {
                  console.warn("Received transcript but no active session ID is set for this WS connection.");
                  return;
              }

              // Debounce logic to prevent fragmented STT from executing multiple overlapping engine calls
              if (sessionTimeouts[activeSessionId]) {
                  clearTimeout(sessionTimeouts[activeSessionId]);
              }

              sessionTimeouts[activeSessionId] = setTimeout(async () => {
                  delete sessionTimeouts[activeSessionId];

                  // Execution Lock: If the engine is already processing a message, ignore new overlapping requests
                  if (sessionLocks.has(activeSessionId)) {
                      console.log(`[voiceSocketController] Engine is already processing for session ${activeSessionId}. Skipping delayed chunk.`);
                      return;
                  }
                  sessionLocks.add(activeSessionId);

                  try {
                      // Save the incoming user message
                      const createdMessage = await prisma.chatMessage.create({
                        data: {
                          sessionId: activeSessionId,
                          role: 'user',
                          content: transcriptText,
                        },
                      });

                      if (global.io) {
                        global.io.to(activeSessionId).emit('incoming_chat_message', {
                          id: createdMessage.id,
                          role: createdMessage.role,
                          content: createdMessage.content,
                          sent_at: createdMessage.sentAt || new Date().toISOString()
                        });
                      }

                      // LIVE CALL LOCK: Check if agent is connected
                      const currentSession = await prisma.chatSession.findUnique({
                        where: { id: activeSessionId }
                      });
                      
                      if (currentSession && (currentSession.status === 'agent_connected' || currentSession.status === 'awaiting_agent')) {
                         console.log(`[LIVE CALL LOCK] Session ${activeSessionId} is ${currentSession.status}. Aborting AI Voice execution.`);
                         return; // Stop LLM and TTS, let the human agent reply via the dashboard.
                      }

                      // Route the transcript into the correct Flow Engine
                      let botResponses = [];
                      if (agentFramework === 'agenticflow' && typeof executeAgenticFlow === 'function') {
                          botResponses = await executeAgenticFlow(activeSessionId, transcriptText);
                      } else if (agentFramework === 'fixedflow') {
                          const rawResponses = await executeFixedFlow(activeSessionId, transcriptText);
                          if (rawResponses && rawResponses.length > 0) {
                              for (const resp of rawResponses) {
                                  const botMsg = await prisma.chatMessage.create({
                                      data: {
                                          sessionId: activeSessionId,
                                          role: resp.role,
                                          content: resp.content,
                                          nodeId: resp.node_id || null,
                                      }
                                  });
                                  botResponses.push(botMsg);
                              }
                          } else {
                              const fallbackMsg = await prisma.chatMessage.create({
                                  data: {
                                      sessionId: activeSessionId,
                                      role: 'bot',
                                      content: "I didn't quite catch that. Could you try again?",
                                  }
                              });
                              botResponses.push(fallbackMsg);
                          }
                      }

                      if (botResponses && botResponses.length > 0) {
                          // Get the final bot message content (ignoring UI buttons for voice if possible, or extracting just text)
                          const lastMessage = botResponses[botResponses.length - 1];
                          
                          let replyText = lastMessage.content;
                          try {
                              if (typeof replyText === 'string' && replyText.startsWith('{')) {
                                  const parsedContent = JSON.parse(replyText);
                                  if (parsedContent.text) {
                                      replyText = parsedContent.text;
                                  }
                              }
                          } catch (e) {}

                          let detectedLanguage = detectLanguage(transcriptText);
                          
                          safeSend(ws, {
                              type: 'bot-response',
                              text: replyText,
                              language: detectedLanguage,
                              originalMessages: botResponses // Frontend can use this to update chat UI
                          });

                          if (global.io) {
                              // Emit to any open LiveChat instances watching this session
                              botResponses.forEach(bm => {
                                  global.io.to(activeSessionId).emit('incoming_chat_message', {
                                      id: bm.id,
                                      role: bm.role,
                                      content: bm.content,
                                      sent_at: bm.sentAt || new Date().toISOString()
                                  });
                              });
                          }
                      }
                      
                      // Check if session got auto-ended by the flow engine
                      const sessionCheck = await prisma.chatSession.findUnique({
                          where: { id: activeSessionId },
                          select: { endedAt: true }
                      });
                      
                      if (sessionCheck && sessionCheck.endedAt) {
                          console.log(`[VoiceSocket] Session ${activeSessionId} was ended by the flow engine. Terminating socket.`);
                          safeSend(ws, { type: 'session_ended' });
                          // Close the socket to trigger teardown and billing
                          ws.close();
                      }
                  } catch (e) {
                      console.error("[voiceSocketController] Error executing flow:", e);
                  } finally {
                      sessionLocks.delete(activeSessionId);
                  }
              }, 800);
            }
          } catch (err) {
            console.error("Error processing Sarvam STT message:", err);
          }
        });

        sarvamWs.on('error', (err) => {
          console.error("Sarvam STT WebSocket error:", err);
          safeSend(ws, {
            type: 'stt-error',
            message: err.message || 'Sarvam STT connection error'
          });
          isConnecting = false;
        });

        sarvamWs.on('close', (code, reason) => {
          const reasonStr = reason ? reason.toString() : '';
          console.log(`Sarvam STT WebSocket closed. Code: ${code}, Reason: ${reasonStr || 'None'}`);
          
          if (code !== 1000 || reasonStr.toLowerCase().includes('error') || reasonStr.toLowerCase().includes('limit')) {
            safeSend(ws, {
              type: 'stt-error',
              message: reasonStr || `Sarvam STT closed (code ${code})`
            });
          }
          
          sarvamWs = null;
          isConnecting = false;
        });

      } catch (err) {
        console.error("Error establishing connection to Sarvam STT:", err);
        safeSend(ws, {
          type: 'stt-error',
          message: 'Could not connect to Sarvam STT server'
        });
        isConnecting = false;
      }
    }

    ws.on('message', async (message, isBinary) => {
      // If client sends binary audio (PCM buffer), pipe it to Sarvam STT
      if (isBinary) {
        if (!sarvamWs && !isConnecting) {
          initSarvamConnection();
        }

        if (sarvamWs && sarvamWs.readyState === WebSocket.OPEN) {
          try {
            const base64Audio = message.toString('base64');
            const audioPayload = {
              audio: {
                data: base64Audio,
                sample_rate: "16000",
                encoding: "audio/wav"
              }
            };
            sarvamWs.send(JSON.stringify(audioPayload));
          } catch (err) {
            console.error("Error sending message buffer to Sarvam:", err.message);
          }
        } else if (isConnecting) {
          bufferedChunks.push(message);
        }
      } else {
        // Handle control string inputs
        try {
          const data = JSON.parse(message.toString());
          if (data.type === 'init') {
              activeSessionId = data.sessionId;
              if (activeSessionId) {
                  // Fetch session and agent framework
                  const session = await prisma.chatSession.findUnique({
                      where: { id: activeSessionId },
                      include: { agent: true }
                  });
                  if (session && session.agent) {
                      if (session.agent.createdById) {
                          const hasBalance = await checkWalletBalance(session.agent.createdById);
                          if (!hasBalance) {
                              console.log(`[Voice WS] Blocked session ${activeSessionId} due to insufficient balance.`);
                              safeSend(ws, { type: 'stt-error', message: 'We are currently experiencing high volume. Please try again later.' });
                              ws.close();
                              return;
                          }
                      }
                      agentId = session.agent.id;
                      agentFramework = session.agent.framework;
                      connectionStartTime = Date.now();
                      console.log(`Voice WS initialized for Session ${activeSessionId} [Framework: ${agentFramework}]`);
                  }
              }
          } else if (data.type === 'ping') {
            safeSend(ws, { type: 'pong', timestamp: Date.now() });
          } else if (data.type === 'interrupt') {
            console.log("Barge-in: client requested interruption of playback");
            if (activeSessionId && sessionTimeouts[activeSessionId]) {
              clearTimeout(sessionTimeouts[activeSessionId]);
              delete sessionTimeouts[activeSessionId];
            }
            bufferedChunks = [];
          } else if (data.type === 'flush') {
            console.log("Client requested flush (user stopped speaking)");
            if (sarvamWs && sarvamWs.readyState === WebSocket.OPEN) {
              sarvamWs.send(JSON.stringify({ flush_signal: true }));
            }
          }
        } catch (e) {
          console.error("Error parsing message from client:", e);
        }
      }
    });

    ws.on('close', () => {
      console.log('Client disconnected from local Voice WebSocket');
      if (activeSessionId && connectionStartTime) {
        const durationSeconds = Math.round((Date.now() - connectionStartTime) / 1000);
        deductVoiceCall(activeSessionId, durationSeconds).catch(err => {
          console.error("Error in background voice call billing:", err);
        });
      }
      if (sarvamWs) {
        try {
          sarvamWs.terminate();
        } catch (e) {}
        sarvamWs = null;
      }
    });
  });
}

module.exports = { initVoiceWebSocket };
