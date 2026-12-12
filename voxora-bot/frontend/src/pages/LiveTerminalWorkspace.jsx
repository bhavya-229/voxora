import { showAlert, showSuccess, showError, showWarning, showConfirm } from '../utils/alertHelper';
import React, { useState, useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { 
  Bot, Headphones, LogOut, Settings, Clock, UserCheck, 
  ChevronRight, Send, ArrowLeft, RefreshCcw, Plus, Trash2, X, AlertOctagon,
  Mic, MicOff
} from "lucide-react";
import API from "../utils/apiClient";
import { io } from "socket.io-client";
import { useVoiceEngine } from "../hooks/useVoiceEngine"; 

function MessageContent({ content, role }) {
  if (!content) return null;

  let parsed = null;
  if (typeof content === 'string' && (content.trim().startsWith('{') || content.trim().startsWith('['))) {
    try {
      parsed = JSON.parse(content);
    } catch {
      parsed = null;
    }
  } else if (typeof content === 'object') {
    parsed = content;
  }

  if (parsed && typeof parsed === 'object') {
    const text = parsed.text || parsed.message || parsed.content || parsed.response || parsed.title || '';
    const buttons = Array.isArray(parsed.buttons)
      ? parsed.buttons
      : Array.isArray(parsed.options)
      ? parsed.options
      : Array.isArray(parsed.quick_replies)
      ? parsed.quick_replies
      : null;
    const imageUrl = parsed.image || parsed.imageUrl || parsed.url;

    return (
      <div className="flex flex-col gap-2">
        {imageUrl && (
          <img
            src={imageUrl}
            alt="media"
            className="max-w-full max-h-48 rounded-lg object-cover"
          />
        )}
        {text && <div className="whitespace-pre-wrap">{text}</div>}
        {buttons && buttons.length > 0 && (
          <div className="flex flex-wrap gap-1.5 mt-1">
            {buttons.map((btn, idx) => {
              const label = typeof btn === 'string' ? btn : btn.label || btn.text || btn.title || JSON.stringify(btn);
              return (
                <span
                  key={idx}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold inline-flex items-center gap-1 shadow-sm ${
                    role === 'bot'
                      ? 'bg-white/20 text-white border border-white/30 backdrop-blur-sm'
                      : 'bg-indigo-50 text-indigo-700 border border-indigo-200'
                  }`}
                >
                  🔘 {label}
                </span>
              );
            })}
          </div>
        )}
        {!text && !imageUrl && (!buttons || buttons.length === 0) && (
          <div className="whitespace-pre-wrap">
            {typeof content === 'string' ? content : JSON.stringify(parsed, null, 2)}
          </div>
        )}
      </div>
    );
  }

  return <div className="whitespace-pre-wrap">{String(content)}</div>;
}

export default function LiveTerminalWorkspace() {
  const navigate = useNavigate();
  const [pools, setPools] = useState([]);
  const [activePoolId, setActivePoolId] = useState(null);
  const [incomingSessions, setIncomingSessions] = useState([]);
  const [activeSession, setActiveSession] = useState(null);
  const [chatMessages, setChatMessages] = useState([]);
  const [agentReplyText, setAgentReplyText] = useState("");
  
  // ── AGENT POOL CREATION MODAL STATES ──
  const [isPoolModalOpen, setIsPoolModalOpen] = useState(false);
  const [newPoolName, setNewPoolName] = useState("");
  const [isCreatingPool, setIsCreatingPool] = useState(false);

  const chatEndRef = useRef(null);
  const poolingIntervalRef = useRef(null);
  const socketRef = useRef(null);
  const activeSessionRef = useRef(null);
  const knownSessionIdsRef = useRef(new Set());
  const ringerAudioContextRef = useRef(null);
  const activeRingerSourceRef = useRef(null);

  // 🎙️ Connect centralized speech driver tools
  const audio = useVoiceEngine({ lang: 'en-US', rate: 1.0, pitch: 1.0, agentId: activeSession?.agentId });

  useEffect(() => {
    activeSessionRef.current = activeSession;
  }, [activeSession]);

  // ── Document Title Notification Dot Updater ──
  useEffect(() => {
    document.title = "Live Support Console";
  }, []);

  // ── Sound Synthesizer Functions (Web Audio API) ──
  const playBeepSound = () => {
    try {
      const ctx = new (window.AudioContext || window.webkitAudioContext)();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(880, ctx.currentTime); // High pitch notification beep
      gain.gain.setValueAtTime(0.1, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.3);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.3);
    } catch (e) {
      console.warn("Audio Context blocked by browser autoplay policy:", e);
    }
  };

  const startRinger = () => {
    if (activeRingerSourceRef.current) return;
    try {
      const ctx = new (window.AudioContext || window.webkitAudioContext)();
      ringerAudioContextRef.current = ctx;

      // Create a double-tone oscillator for telephone ring sound
      const osc1 = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      const gainNode = ctx.createGain();
      
      osc1.type = "sine";
      osc1.frequency.value = 440;
      osc2.type = "sine";
      osc2.frequency.value = 480;

      gainNode.gain.setValueAtTime(0, ctx.currentTime);

      osc1.connect(gainNode);
      osc2.connect(gainNode);
      gainNode.connect(ctx.destination);

      osc1.start();
      osc2.start();

      // Ringing cadence function: 1.5s ring, 2s silence
      const playCadence = () => {
        if (!ringerAudioContextRef.current) return;
        const now = ctx.currentTime;
        gainNode.gain.setValueAtTime(0.08, now);
        gainNode.gain.setValueAtTime(0, now + 1.2);
      };

      playCadence();
      const intervalId = setInterval(() => {
        if (ringerAudioContextRef.current) {
          playCadence();
        } else {
          clearInterval(intervalId);
        }
      }, 3000);

      activeRingerSourceRef.current = {
        stop: () => {
          clearInterval(intervalId);
          try {
            osc1.stop();
            osc2.stop();
            ctx.close();
          } catch(e){}
        }
      };
    } catch (e) {
      console.warn("Audio Context blocked by browser autoplay policy:", e);
    }
  };

  const stopRinger = () => {
    if (activeRingerSourceRef.current) {
      activeRingerSourceRef.current.stop();
      activeRingerSourceRef.current = null;
    }
    ringerAudioContextRef.current = null;
  };

  const peerConnectionRef = useRef(null);
  const localStreamRef = useRef(null);
  const remoteAudioRef = useRef(null);
  const remoteCandidatesQueueRef = useRef([]);

  const stopWebRTC = () => {
    if (peerConnectionRef.current) {
      peerConnectionRef.current.close();
      peerConnectionRef.current = null;
    }
    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach(t => t.stop());
      localStreamRef.current = null;
    }
    if (remoteAudioRef.current) {
      remoteAudioRef.current.srcObject = null;
    }
  };

  const startWebRTCOffer = async (sessionId) => {
    try {
      console.log("📞 Initiating WebRTC P2P Call for session", sessionId);
      stopWebRTC();

      const pc = new RTCPeerConnection({
        iceServers: [{ urls: 'stun:stun.l.google.com:19302' }]
      });
      peerConnectionRef.current = pc;

      pc.onicecandidate = (event) => {
        if (event.candidate && socketRef.current) {
          socketRef.current.emit('webrtc_signal', {
            sessionId,
            signal: { candidate: event.candidate }
          });
        }
      };

      pc.oniceconnectionstatechange = () => {
        console.log("📞 Agent WebRTC Ice Connection State:", pc.iceConnectionState);
      };

      pc.ontrack = (event) => {
        console.log("🎵 Received remote audio track from User");
        if (!remoteAudioRef.current) {
          const audioEl = document.createElement('audio');
          audioEl.autoplay = true;
          remoteAudioRef.current = audioEl;
        }
        remoteAudioRef.current.srcObject = event.streams[0];
        // Don't mix this into useVoiceEngine, we just want to play it out loud.
      };

      const localStream = await navigator.mediaDevices.getUserMedia({ audio: true });
      localStreamRef.current = localStream;
      localStream.getTracks().forEach(track => pc.addTrack(track, localStream));

      const offer = await pc.createOffer();
      await pc.setLocalDescription(offer);

      socketRef.current.emit('webrtc_signal', {
        sessionId,
        signal: { offer }
      });
      
      console.log("✅ WebRTC Offer sent.");
    } catch (err) {
      console.error("❌ Failed to start WebRTC Call:", err);
    }
  };

  const handleWebRTCAnswer = async (signal) => {
    if (signal.answer && peerConnectionRef.current) {
      await peerConnectionRef.current.setRemoteDescription(new RTCSessionDescription(signal.answer));
      while (remoteCandidatesQueueRef.current.length > 0) {
        const candidate = remoteCandidatesQueueRef.current.shift();
        await peerConnectionRef.current.addIceCandidate(new RTCIceCandidate(candidate)).catch(e => {});
      }
    } else if (signal.candidate) {
      if (peerConnectionRef.current && peerConnectionRef.current.remoteDescription) {
        await peerConnectionRef.current.addIceCandidate(new RTCIceCandidate(signal.candidate)).catch(e => {});
      } else {
        remoteCandidatesQueueRef.current.push(signal.candidate);
      }
    }
  };
  // Stop ringer when call is selected/taken over
  useEffect(() => {
    if (activeSession && activeSession.status === 'agent_connected') {
      stopRinger();
    }
  }, [activeSession]);

  // Clean up ringer on unmount
  useEffect(() => {
    return () => stopRinger();
  }, []);

  // ── 🎙️ AUTOMATED OPERATOR HANDS-FREE VOICE WAKE-UP LOOP ──
  useEffect(() => {
    // Microphone capture loop only turns on if mic switch is actively engaged
    if (activeSession?.status === 'agent_connected' && audio.voiceModeActive && !audio.isListening) {
      const wakeTimer = setTimeout(() => {
        console.log("🎙️ Operator Voice Loop active. Resuming microphone stream...");
        audio.startListening((transcript) => {
          
          if (transcript && transcript.trim().split(/\s+/).length >= 2) {
            handleDirectVoiceSubmission(transcript.trim());
          } else {
            console.log("🧼 Dropped minor microphone noise artifact.");
          }

        });
      }, 400);

      return () => clearTimeout(wakeTimer);
    }
  }, [activeSession?.status, audio.voiceModeActive, audio.isListening]);

  // 1. Initialize Real-time Sockets and Pools Layout on Mount
  useEffect(() => {
    fetchAgentPools();

    const currentHost = window.location.hostname; 
    const currentProtocol = window.location.protocol; 
    const wsTargetServer = `${currentProtocol}//${currentHost}:3002`;

    console.log(`📡 Spawning Core Operator WS Link Target: ${wsTargetServer}`);
    
    socketRef.current = io(wsTargetServer, { 
      withCredentials: true,
      transports: ['websocket', 'polling']
    });

    // ── 🟢 REAL-TIME MSG INTERCEPT ROUTER ──
    socketRef.current.on("incoming_chat_message", (msg) => {
      console.log("📥 [WS Message Received] Raw Payload arriving:", msg);
      const currentSession = activeSessionRef.current;
      
      if (!currentSession) return;

      if (!msg.sessionId || String(msg.sessionId).toLowerCase() === String(currentSession.id).toLowerCase()) {
        const resolvedRole = msg.role || msg.from || 'user';

        setChatMessages(prev => [
          ...prev, 
          { 
            role: resolvedRole, 
            content: msg.content, 
            sent_at: msg.sent_at || new Date().toISOString() 
          }
        ]);

        // 💡 HYBRID AUDIO FIX: Speak aloud ANY client message arriving while connected,
        // completely bypassing whether the agent's outgoing mic toggle is on or off!
        const isClientMsg = resolvedRole === 'user' || resolvedRole === 'client' || resolvedRole === 'customer';
        if (currentSession.status === 'agent_connected' && isClientMsg) {
          console.log("🔊 Global Terminal Audio Speaker reading out customer text: ", msg.content);
          audio.speak(msg.content);
        }
      }
    });

    // ── 💡 REAL-TIME TERMINATION HOOK ──
    socketRef.current.on("session_terminated", ({ sessionId }) => {
      const currentSession = activeSessionRef.current;
      if (currentSession && String(sessionId).toLowerCase() === String(currentSession.id).toLowerCase()) {
        setChatMessages(prev => [...prev, { role: 'system', content: "🚨 The user has closed the chat window or left the session.", sent_at: new Date().toISOString() }]);
        setActiveSession(prev => prev ? { ...prev, status: 'completed' } : null);
        audio.silence();
        audio.stopListening();
        audio.setVoiceModeActive(false);
        stopWebRTC();
      }
      fetchIncomingQueues();
    });

    socketRef.current.on("session_queue_updated", () => {
      fetchIncomingQueues();
    });

    socketRef.current.on("webrtc_signal", ({ signal }) => {
      handleWebRTCAnswer(signal);
    });

    return () => {
      clearInterval(poolingIntervalRef.current);
      if (socketRef.current) {
        socketRef.current.off("incoming_chat_message");
        socketRef.current.off("session_terminated");
        socketRef.current.off("webrtc_signal");
        socketRef.current.disconnect();
      }
    };
  }, []);

  // 2. Queue List Monitor: Runs background polling clock
  useEffect(() => {
    clearInterval(poolingIntervalRef.current);
    if (!activePoolId) return;

    fetchIncomingQueues();

    poolingIntervalRef.current = setInterval(() => {
      fetchIncomingQueues();
    }, 4000);

    return () => clearInterval(poolingIntervalRef.current);
  }, [activePoolId, activeSession?.id, activeSession?.status]);

  // 3. Room Alignment Watcher
  useEffect(() => {
    if (activeSession && socketRef.current) {
      fetchChatMessages(); 
      socketRef.current.emit("join_session", { sessionId: activeSession.id });
    }
  }, [activeSession?.id]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [chatMessages]);

  const fetchAgentPools = async () => {
    try {
      const res = await API.get("/livechat/pools");
      const data = res.data || [];
      setPools(data);
      if (data.length > 0) {
        setActivePoolId(data[0].id); 
      }
    } catch (err) {
      console.error("Agent pool lookup error:", err);
    }
  };

  const fetchIncomingQueues = async () => {
    if (!activePoolId) return;
    try {
      const res = await API.get(`/livechat/sessions?poolId=${activePoolId}`);
      const sessions = res.data || [];
      
      // If viewing voicemails virtual pool, only show voicemail sessions
      if (activePoolId === 'voicemails') {
        setIncomingSessions(sessions.filter(s => s.status === 'voicemail'));
      } else {
        setIncomingSessions(sessions.filter(s => s.status !== 'voicemail'));
      }
      
      // Determine if there are new sessions to sound alerts
      let hasNewVoice = false;
      let hasNewChat = false;

      sessions.forEach(session => {
        if (!['completed', 'closed', 'agent_connected', 'missed_call', 'voicemail'].includes(session.status)) {
          if (!knownSessionIdsRef.current.has(session.id)) {
            knownSessionIdsRef.current.add(session.id);
            if (session.channel === 'voice') {
              hasNewVoice = true;
            } else {
              hasNewChat = true;
            }
          }
        }
      });

      // Sound alerts
      if (hasNewVoice) {
        startRinger();
      } else if (hasNewChat) {
        playBeepSound();
      }

      // If ringer is playing, but all voice sessions in queue are handled or closed, stop it
      const unresolvedVoiceSessions = sessions.filter(s => s.channel === 'voice' && !['completed', 'closed', 'agent_connected', 'missed_call', 'voicemail'].includes(s.status));
      if (unresolvedVoiceSessions.length === 0) {
        stopRinger();
      }
      
      if (activeSessionRef.current) {
        const matchingSession = sessions.find(s => s.id === activeSessionRef.current.id);
        if (matchingSession && matchingSession.status !== activeSessionRef.current.status) {
          setActiveSession(matchingSession);
        }
      }
    } catch (err) {
      console.error("Queue trace synchronization dropped:", err);
    }
  };

  const fetchChatMessages = async () => {
    if (!activeSession) return;
    try {
      const res = await API.get(`/chat/sessions/${activeSession.id}/messages`);
      setChatMessages(res.data || []);
    } catch (err) {
      console.error("Failed to fetch messages context stream:", err);
    }
  };

  const handleSelectSession = (session) => {
    if (session.status === 'completed' || session.status === 'closed') return;
    audio.silence();
    audio.stopListening();
    if (session.channel === 'voice' && session.status !== 'voicemail') {
      audio.setVoiceModeActive(true);
    } else {
      audio.setVoiceModeActive(false);
    }
    setActiveSession(session);
  };

  const handleCreatePool = async (e) => {
    e.preventDefault();
    if (!newPoolName.trim()) return;
    setIsCreatingPool(true);
    try {
      const res = await API.post("/livechat/pools", { name: newPoolName.trim() });
      const targetPool = res.data.pool || res.data;
      setPools([...pools, targetPool]);
      if (!activePoolId) setActivePoolId(targetPool.id);
      setNewPoolName("");
      setIsPoolModalOpen(false);
    } catch (err) {
      showError("Failed to build pool node.");
    } finally {
      setIsCreatingPool(false);
    }
  };

  const handleDeletePool = async (poolId, e) => {
    e.stopPropagation(); 
    if (!(await showConfirm("Purge selected routing pool?")).isConfirmed) return;
    try {
      await API.delete(`/livechat/pools/${poolId}`);
      const remainingPools = pools.filter(p => p.id !== poolId);
      setPools(remainingPools);
      if (activePoolId === poolId) {
        setActivePoolId(remainingPools[0]?.id || null);
        setActiveSession(null);
      }
    } catch (err) {
      showError("Pool clearance rejected.");
    }
  };

  const handleTakeOverConversation = async () => {
    if (!activeSession) return;
    try {
      await API.post(`/livechat/sessions/${activeSession.id}/takeover`);
      setActiveSession({ ...activeSession, status: 'agent_connected' });
      if (activeSession.channel === 'voice') {
        audio.setVoiceModeActive(true);
        startWebRTCOffer(activeSession.id);
      }
      if (socketRef.current) {
        socketRef.current.emit("operator_takeover", { sessionId: activeSession.id });
      }
      fetchIncomingQueues();
    } catch (err) {
      showError("Takeover request rejected.");
    }
  };

  const handleSendAgentReply = async () => {
    if (!agentReplyText.trim() || !activeSession) return;
    try {
      const textToSend = agentReplyText.trim();
      setAgentReplyText(""); 
      
      const timestamp = new Date().toISOString();

      if (socketRef.current) {
        socketRef.current.emit("send_chat_message", {
          sessionId: activeSession.id,
          role: 'bot',
          content: textToSend
        });
      }

      setChatMessages(prev => [...prev, { role: 'bot', content: textToSend, sent_at: timestamp }]);
      await API.post(`/chat/sessions/${activeSession.id}/messages`, { role: 'bot', content: textToSend });
    } catch (err) {
      console.error("Message pipe break:", err);
    }
  };

  const handleDirectVoiceSubmission = async (spokenText) => {
    if (!spokenText || !spokenText.trim() || !activeSessionRef.current) return;
    try {
      const textToSend = spokenText.trim();
      const timestamp = new Date().toISOString();
      const currentId = activeSessionRef.current.id;

      if (socketRef.current) {
        socketRef.current.emit("send_chat_message", {
          sessionId: currentId,
          role: 'bot',
          content: textToSend
        });
      }

      setChatMessages(prev => [...prev, { role: 'bot', content: textToSend, sent_at: timestamp }]);
      await API.post(`/chat/sessions/${currentId}/messages`, { role: 'bot', content: textToSend });
    } catch (err) {
      console.error("Automated audio processing pipe broke down:", err);
    }
  };

  const handleEndConversation = async () => {
    if (!activeSession) return;
    if (!(await showConfirm("Terminate active conversation channel?")).isConfirmed) return;

    try {
      const targetSessionId = activeSession.id;
      const closingLogText = "🛑 Live customer session ended. Manual operator override link terminated successfully.";

      audio.silence();
      audio.stopListening();
      audio.setVoiceModeActive(false);

      if (socketRef.current) {
        socketRef.current.emit("send_chat_message", {
          sessionId: targetSessionId,
          role: 'system',
          content: "session ended"
        });
      }

      setActiveSession(prev => prev ? { ...prev, status: 'completed' } : null);
      stopWebRTC();

      await API.patch(`/chat/sessions/${targetSessionId}/transfer`, { status: 'completed' });
      await API.post(`/chat/sessions/${targetSessionId}/messages`, { role: 'system', content: closingLogText });

      fetchIncomingQueues();
    } catch (err) {
      console.error("Clean wrap pipeline warning:", err);
    }
  };

  const handleToggleAgentMicrophone = () => {
    if (audio.voiceModeActive) {
      audio.stopListening();
      audio.silence();
      audio.setVoiceModeActive(false);
    } else {
      audio.setVoiceModeActive(true);
    }
  };

  return (
    <div className="flex h-screen bg-[#f4f7fc] font-sans overflow-hidden select-none text-slate-700">
      
      {/* ── LEFT ARCHITECTURE POOLS SIDEBAR ── */}
      <aside className="w-64 bg-white border-r border-slate-200 flex flex-col shadow-sm z-20 shrink-0">
        <div className="h-16 flex items-center px-6 border-b border-slate-100 gap-3">
          <button onClick={() => navigate("/dashboard")} className="p-1.5 hover:bg-slate-50 text-slate-500 rounded-lg border">
            <ArrowLeft size={14} />
          </button>
          <span className="text-sm font-black tracking-tight text-slate-800">Dashboard</span>
        </div>
        
        <div className="p-4 flex-1 overflow-y-auto flex flex-col justify-between">
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <label className="text-[10px] font-black uppercase tracking-widest text-slate-400 block">Operational Pools</label>
              <button onClick={() => setIsPoolModalOpen(true)} className="p-1 text-[#714B67] hover:bg-red-50 rounded border border-[#714B67]/30/50" title="Create Routing Pool">
                <Plus size={12} />
              </button>
            </div>

            <div className="flex flex-col gap-1.5">
              {pools.length === 0 ? (
                <p className="text-xs text-slate-400 font-medium italic p-2 bg-slate-50 rounded-xl text-center">No active queues inside engine database.</p>
              ) : (
                pools.map(pool => (
                  <div 
                    key={pool.id}
                    onClick={() => { setActivePoolId(pool.id); setActiveSession(null); }}
                    className={`w-full flex items-center justify-between px-4 py-2.5 rounded-xl text-xs font-bold border transition-all cursor-pointer group ${activePoolId === pool.id ? 'bg-[#714B67] border-[#714B67] text-white shadow-md' : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'}`}
                  >
                    <span className="truncate pr-2">{pool.name}</span>
                    <button 
                      onClick={(e) => handleDeletePool(pool.id, e)}
                      className={`p-1 rounded opacity-0 group-hover:opacity-100 transition-opacity ${activePoolId === pool.id ? 'text-white/80 hover:text-white hover:bg-white/10' : 'text-slate-400 hover:text-rose-500 hover:bg-rose-50'}`}
                    >
                      <Trash2 size={11} />
                    </button>
                  </div>
                ))
              )}
            </div>

            {/* Virtual Voicemails Pool */}
            <div 
              onClick={() => { setActivePoolId('voicemails'); setActiveSession(null); }}
              className={`w-full flex items-center justify-between px-4 py-2.5 rounded-xl text-xs font-bold border transition-all cursor-pointer group ${activePoolId === 'voicemails' ? 'bg-[#714B67] border-[#714B67] text-white shadow-md' : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'}`}
            >
              <span className="flex items-center gap-2 truncate pr-2">
                <span style={{ fontSize: '14px' }}>📨</span>
                <span style={{ color: activePoolId === 'voicemails' ? 'white' : '#8b5cf6', fontWeight: 700 }}>Voicemails</span>
              </span>
            </div>
          </div>
        </div>
      </aside>

      {/* CORE CONTROL ROOM DESK CHAT LAYOUT */}
      <div className="flex-1 flex flex-col h-screen overflow-hidden">
        <header className="h-16 bg-white border-b border-slate-200 px-6 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2 text-sm font-semibold text-slate-500">
            <Headphones size={16}/> <span>&gt; Live Support Desk Console Matrix</span>
          </div>
          <button onClick={fetchIncomingQueues} className="p-2 text-slate-400 hover:text-slate-600 bg-slate-50 border rounded-lg shadow-sm">
            <RefreshCcw size={14} />
          </button>
        </header>

        <div className="flex flex-1 overflow-hidden bg-white">
          {/* QUEUE SEQUENCE TIMELINE STRIPS */}
          <div className="w-80 border-r border-slate-200 bg-slate-50/50 flex flex-col h-full">
            <div className="p-4 border-b border-slate-200 bg-white flex justify-between items-center shrink-0">
              <span className="text-[10px] font-black uppercase tracking-widest text-slate-400">Escalation Channels</span>
              <span className="text-xs px-2.5 py-0.5 rounded-full font-bold bg-rose-50 text-rose-500 border border-rose-100">{incomingSessions.length} Registered</span>
            </div>

            <div className="flex-1 overflow-y-auto p-3 space-y-2">
              {incomingSessions.length === 0 ? (
                <div className="p-8 text-center text-xs text-slate-400 font-semibold border border-dashed rounded-xl bg-white mt-2 shadow-sm">
                  Queue tracking clear. No incoming customer streams require support injection.
                </div>
              ) : (
                incomingSessions.map(session => {
                  const isFinished = ['completed', 'closed', 'missed_call', 'voicemail'].includes(session.status);
                  const isMissed = session.status === 'missed_call';
                  const isVoicemail = session.status === 'voicemail';
                  return (
                    <div 
                      key={session.id}
                      onClick={() => handleSelectSession(session)}
                      className={`p-4 rounded-xl border transition-all bg-white shadow-sm ${
                        isFinished 
                          ? 'opacity-60 border-slate-200 bg-slate-100/40 cursor-pointer' 
                          : activeSession?.id === session.id 
                            ? 'border-[#714B67] ring-1 ring-[#714B67]/30 cursor-pointer' 
                            : 'border-slate-200/80 hover:border-slate-300 cursor-pointer'
                      }`}
                    >
                      <div className="flex justify-between items-start mb-1">
                        <span className="text-xs font-black text-slate-800 truncate max-w-[140px]">{session.userIdentifier || "Guest Vector Thread"}</span>
                        <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded ${
                          isVoicemail
                            ? 'bg-violet-100 text-violet-800 border border-violet-300'
                            : isMissed
                              ? 'bg-rose-100 text-rose-800 border border-rose-300'
                              : isFinished
                                ? 'bg-amber-100 text-amber-700 border border-amber-300/60 font-black shadow-sm'
                                : session.status === 'agent_connected' 
                                  ? 'bg-green-50 text-green-600 border border-green-100' 
                                  : 'bg-amber-50 text-amber-600 border border-amber-100 animate-pulse'
                        }`}>
                          {isVoicemail ? '📨 Voicemail' : isMissed ? 'Missed' : isFinished ? 'Completed' : session.status === 'agent_connected' ? 'Connected' : 'In Queue'}
                        </span>
                      </div>
                      <div className="flex justify-between items-center text-[9px] font-mono mt-1 text-slate-400">
                        <span className="truncate max-w-[150px]">Hook Token: {session.id.slice(0, 8)}...</span>
                        <span className={`px-1.5 py-0.5 rounded text-[8px] font-black uppercase tracking-wider ${
                          session.channel === 'voice' 
                            ? 'bg-rose-100 text-rose-600 border border-rose-200' 
                            : session.channel === 'chat'
                              ? 'bg-purple-100 text-purple-600 border border-purple-200'
                              : session.channel === 'web_demo'
                                ? 'bg-blue-100 text-blue-600 border border-blue-200'
                                : 'bg-emerald-100 text-emerald-600 border border-emerald-200'
                        }`}>
                          {session.channel === 'voice' ? 'Call' : session.channel === 'chat' ? 'Text' : session.channel === 'web_demo' ? 'Demo' : 'Widget'}
                        </span>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {/* DYNAMIC FEED DESK TERMINAL */}
          <div className="flex-1 flex flex-col h-full bg-slate-50/30">
            {activeSession ? (
              <>
                {/* DYNAMIC HEADER BASED ON CALL VS CHAT */}
                <div className={`border-b px-6 py-4 flex items-center justify-between shadow-sm z-10 shrink-0 transition-all duration-300 ${
                  activeSession.channel === 'voice' 
                    ? 'bg-rose-50/60 border-rose-200 text-rose-900' 
                    : 'bg-indigo-50/60 border-indigo-200 text-indigo-900'
                }`}>
                  <div className="flex items-center gap-3">
                    <div className={`w-10 h-10 rounded-full flex items-center justify-center border shadow-sm ${
                      activeSession.channel === 'voice' 
                        ? 'bg-rose-100 border-rose-300 text-rose-600 animate-pulse' 
                        : 'bg-indigo-100 border-indigo-300 text-indigo-600'
                    }`}>
                      {activeSession.channel === 'voice' ? <Headphones size={20} /> : <Bot size={20} />}
                    </div>
                    <div>
                      <h3 className="text-xs font-black uppercase tracking-wider text-slate-800 flex items-center gap-1.5">
                        {activeSession.userIdentifier || "Customer Handshake Instance"}
                        <span className={`px-2 py-0.5 rounded text-[8px] font-black uppercase tracking-widest ${
                          activeSession.channel === 'voice'
                            ? 'bg-rose-600 text-white animate-bounce'
                            : 'bg-indigo-600 text-white'
                        }`}>
                          {activeSession.channel === 'voice' ? '📞 LIVE CALL SESSION' : '💬 TEXT CHAT SESSION'}
                        </span>
                      </h3>
                      <div className="flex items-center gap-2 mt-1">
                        <span className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-md ${
                          activeSession.status === 'voicemail'
                            ? 'bg-violet-100 border border-violet-300 text-violet-700 font-black shadow-sm'
                            : activeSession.status === 'missed_call'
                              ? 'bg-rose-100 border border-rose-300 text-rose-700 font-black shadow-sm'
                              : activeSession.status === 'completed'
                                ? 'bg-amber-100 border border-amber-300/80 text-amber-700 font-black shadow-sm'
                                : 'bg-slate-100 border border-slate-200 text-slate-500 font-mono'
                        }`}>
                          Status: {activeSession.status === 'voicemail' ? '📨 Voicemail' : activeSession.status === 'missed_call' ? 'Missed Call' : activeSession.status === 'completed' ? 'Completed Archive' : activeSession.status?.toUpperCase()}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    {activeSession.status === 'agent_connected' && (
                      <button 
                        onClick={handleEndConversation}
                        className="flex items-center gap-2 text-xs font-black uppercase tracking-wider px-4 py-2.5 rounded-xl shadow-sm transition-all bg-rose-600 hover:bg-rose-700 text-white border border-rose-700 shadow-md"
                      >
                        <AlertOctagon size={13}/> Terminate Session
                      </button>
                    )}

                    {activeSession.status === 'completed' && (
                      <div className="flex items-center gap-2 bg-amber-50 text-amber-600 border border-amber-200 text-xs font-black uppercase tracking-widest px-4 py-2.5 rounded-xl shadow-sm select-none">
                        🔒 Session Locked & Completed
                      </div>
                    )}

                    {activeSession.status === 'missed_call' && (
                      <div className="flex items-center gap-2 bg-rose-50 text-rose-600 border border-rose-200 text-xs font-black uppercase tracking-widest px-4 py-2.5 rounded-xl shadow-sm select-none">
                        🔒 Unanswered Missed Call
                      </div>
                    )}

                    {activeSession.status === 'voicemail' && (
                      <div className="flex items-center gap-2 bg-violet-50 text-violet-600 border border-violet-200 text-xs font-black uppercase tracking-widest px-4 py-2.5 rounded-xl shadow-sm select-none">
                        📨 Voicemail Recording
                      </div>
                    )}

                    {!['agent_connected', 'completed', 'missed_call', 'voicemail'].includes(activeSession.status) && (
                      <button 
                        onClick={handleTakeOverConversation}
                        className="flex items-center gap-2 bg-slate-900 hover:bg-slate-800 text-white text-xs font-black uppercase tracking-wider px-5 py-2.5 rounded-xl shadow-md hover:scale-[1.02] active:scale-95 transition-all duration-150"
                      >
                        <UserCheck size={14} className="animate-pulse"/> Intercept & Claim Session
                      </button>
                    )}
                  </div>
                </div>

                {/* CALL INDICATOR ALERTER */}
                {activeSession.channel === 'voice' && activeSession.status === 'agent_connected' && (
                  <div className="bg-gradient-to-r from-rose-500 to-pink-500 text-white px-6 py-2 flex items-center justify-between text-xs font-bold shadow-inner shrink-0">
                    <span className="flex items-center gap-2 animate-pulse">
                      <Mic size={14} /> Telephony Channel Audio Streaming Live — Microphone Auto-engaged
                    </span>
                    <span className="text-[10px] font-black font-mono tracking-widest bg-black/20 px-2 py-0.5 rounded">
                      VOICE MODEM ACTIVE
                    </span>
                  </div>
                )}

                {/* VOICEMAIL INFO BANNER */}
                {activeSession.status === 'voicemail' && (
                  <div className="border-b border-violet-200 bg-gradient-to-r from-violet-50 to-purple-50 px-6 py-4 shrink-0">
                    <div className="flex items-center gap-3 flex-wrap">
                      <span className="text-lg">📨</span>
                      <div className="flex-1">
                        <p className="text-[11px] font-black uppercase tracking-wider text-violet-900 mb-0.5">
                          Voicemail Recording
                        </p>
                        {activeSession.extractedEmail && (
                          <p className="text-[11px] text-violet-700 font-semibold">
                            ✉️ Email: <span className="font-black">{activeSession.extractedEmail}</span>
                          </p>
                        )}
                        {activeSession.recordingDuration && (
                          <p className="text-[10px] text-violet-600 font-semibold mt-0.5">
                            Duration: {Math.floor(activeSession.recordingDuration / 60)}:{String(Math.floor(activeSession.recordingDuration % 60)).padStart(2, '0')}
                          </p>
                        )}
                      </div>
                    </div>
                    {activeSession.recordingUrl && (
                      <audio
                        controls
                        src={activeSession.recordingUrl}
                        className="w-full mt-2"
                        style={{ height: '36px', borderRadius: '8px' }}
                      />
                    )}
                  </div>
                )}

                {/* VISUAL TRANSCRIPT DISPLAY BOX (LIGHT BG) */}
                <div className="flex-1 overflow-y-auto px-6 py-6 space-y-4 bg-slate-50/60">
                  {chatMessages.map((msg, index) => {
                    if (msg.role === 'system') {
                      return (
                        <div key={index} className="flex justify-center my-1">
                          <span className="px-3 py-1 text-[9px] font-black font-mono rounded-md uppercase tracking-wider border border-dashed bg-slate-200/60 text-slate-500 border-slate-300">
                            {msg.content}
                          </span>
                        </div>
                      );
                    }

                    const isUser = msg.role === 'user';
                    return (
                      <div key={index} className={`flex flex-col ${isUser ? 'items-start' : 'items-end'}`}>
                        <div className={`max-w-[70%] px-4 py-2.5 rounded-2xl text-xs font-medium leading-relaxed shadow-sm transition-all duration-200 ${
                          activeSession.channel === 'voice'
                            ? isUser
                              ? 'bg-rose-50/80 border border-rose-200 text-rose-950 rounded-bl-sm'
                              : 'bg-rose-600 text-white rounded-br-sm shadow-md'
                            : isUser
                              ? 'bg-white border border-slate-200 text-slate-800 rounded-bl-sm'
                              : 'bg-indigo-600 text-white rounded-br-sm'
                        }`}>
                          <MessageContent content={msg.content} role={msg.role} />
                        </div>
                        <span className="text-[9px] font-mono mt-1 px-1 text-slate-400">
                          {new Date(msg.sent_at || Date.now()).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}
                        </span>
                      </div>
                    );
                  })}
                  <div ref={chatEndRef} />
                </div>

                {/* TEXT INPUT ENGINE WRAPPER CONTROL INTERFACE */}
                <div className="p-4 border-t shrink-0 bg-white border-slate-200">
                  <div className="flex gap-2 items-center">
                    
                    {activeSession.channel === 'voice' && (
                      <button 
                        type="button"
                        onClick={handleToggleAgentMicrophone}
                        disabled={activeSession.status !== 'agent_connected' || ['completed', 'missed_call'].includes(activeSession.status)}
                        className={`w-11 h-11 rounded-xl flex items-center justify-center border transition-all shrink-0 ${
                          audio.voiceModeActive 
                            ? 'bg-rose-500 text-white border-rose-500 animate-pulse shadow-md' 
                            : 'bg-slate-100 text-slate-400 border-slate-200 hover:bg-slate-200'
                        } disabled:opacity-40`}
                        title={audio.voiceModeActive ? "Continuous Voice Active" : "Speak response"}
                      >
                        {audio.voiceModeActive ? <Mic size={16} /> : <MicOff size={16} className="opacity-60" />}
                      </button>
                    )}

                    <input 
                      type="text" 
                      value={agentReplyText} 
                      onChange={(e) => setAgentReplyText(e.target.value)} 
                      onKeyDown={(e) => e.key === 'Enter' && handleSendAgentReply()} 
                      disabled={activeSession.status !== 'agent_connected' || ['completed', 'missed_call', 'voicemail'].includes(activeSession.status)} 
                      placeholder={
                        activeSession.status === 'missed_call'
                          ? "Call unanswered / missed."
                          : activeSession.status === 'completed' 
                            ? "This conversation is closed." 
                            : activeSession.status !== 'agent_connected' 
                              ? "Automation override required..." 
                              : audio.voiceModeActive 
                                ? "Voice capture streaming live..." 
                                : "Type response to customer..."
                      } 
                      className={`flex-1 border rounded-xl px-4 py-3 text-xs font-bold focus:outline-none disabled:opacity-50 transition-colors ${
                        activeSession.channel === 'voice'
                          ? 'bg-slate-50 border-rose-200 focus:border-rose-500 focus:bg-white text-slate-800 placeholder-slate-400'
                          : 'bg-slate-50 border-slate-200 focus:border-indigo-500 focus:bg-white text-slate-800'
                      }`} 
                    />
                    <button 
                      onClick={handleSendAgentReply} 
                      disabled={activeSession.status !== 'agent_connected' || ['completed', 'missed_call', 'voicemail'].includes(activeSession.status) || !agentReplyText.trim()} 
                      className={`px-5 h-11 text-xs font-bold rounded-xl disabled:opacity-40 transition-all shadow-sm ${
                        activeSession.channel === 'voice'
                          ? 'bg-rose-600 hover:bg-rose-700 text-white'
                          : 'bg-indigo-600 hover:bg-indigo-700 text-white'
                      }`}
                    >
                      Send Message
                    </button>
                  </div>
                </div>
              </>
            ) : (
              <div className="flex-1 flex flex-col items-center justify-center text-slate-400">
                <Headphones size={40} className="text-slate-200 mb-3 animate-pulse" style={{ animationDuration: '4s' }} />
                <p className="text-xs font-bold uppercase tracking-wider">No active pipeline context loaded</p>
                <p className="text-[11px] text-slate-400 mt-1 text-center max-w-xs">Select an escalation feed ticket from the queue timeline to view transcripts or override the bot handler.</p>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* ── AGENT WORKSPACE POOL NODE CREATION MODAL ── */}
      {isPoolModalOpen && (
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm z-[60] flex items-center justify-center p-4">
          <form onSubmit={handleCreatePool} className="bg-white rounded-2xl shadow-2xl w-full max-w-md overflow-hidden text-slate-700">
            <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between bg-slate-50">
              <h2 className="text-sm font-black uppercase tracking-wider text-slate-800">Deploy Routing Pool Node</h2>
              <button type="button" onClick={() => setIsPoolModalOpen(false)} className="text-slate-400 hover:text-slate-600 transition-colors">
                <X size={18} />
              </button>
            </div>
            
            <div className="p-6 space-y-4">
              <div>
                <label className="text-[10px] font-black uppercase tracking-wider text-slate-400 block mb-1">Pool Name / Department Identifier</label>
                <input 
                  type="text" 
                  autoFocus 
                  placeholder="e.g. Technical Escalations..." 
                  value={newPoolName} 
                  onChange={e => setNewPoolName(e.target.value)} 
                  className="w-full text-xs font-bold bg-slate-50 border rounded-lg px-4 py-2.5 outline-none focus:border-[#714B67] focus:bg-white text-slate-700" 
                  required 
                />
              </div>

              <button 
                type="submit" 
                disabled={isCreatingPool || !newPoolName.trim()} 
                className="w-full mt-2 py-3 bg-slate-900 text-white rounded-lg font-black text-xs uppercase tracking-widest shadow-sm hover:bg-slate-800 disabled:opacity-50 transition-all"
              >
                {isCreatingPool ? "Deploying Node Vector..." : "Commit Pool Architecture Configuration"}
              </button>
            </div>
          </form>
        </div>
      )}

    </div>
  );
}
