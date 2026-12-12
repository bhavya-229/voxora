import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import API from '../utils/apiClient';
import { useVoiceEngine } from '../hooks/useVoiceEngine';
import { useSIPClient } from '../hooks/useSIPClient';
import { showAlert, showWarning, showError } from '../utils/alertHelper';
import { useWebRTCP2P } from '../hooks/useWebRTCP2P';
import { useChatSocket } from '../hooks/useChatSocket';
import WorkspaceSidebar from '../components/Sidebar/WorkspaceSidebar';
import QueuePanel from '../components/Sidebar/QueuePanel';
import ChatInterface from '../components/Chat/ChatInterface';
import { Phone } from 'lucide-react';

export default function ChatWorkspace() {
  const navigate = useNavigate();

  // ── AUTH STATE ──
  const [staffUser, setStaffUser] = useState(() => {
    try { return JSON.parse(localStorage.getItem('livechat_staff_user')) || null; }
    catch { return null; }
  });

  // ── VIEW STATE ──
  const [selectedPool, setSelectedPool] = useState(null);
  const [incomingSessions, setIncomingSessions] = useState([]);
  const [activeSession, setActiveSession] = useState(null);
  const [chatMessages, setChatMessages] = useState([]);
  const [replyText, setReplyText] = useState('');
  const [showFeedback, setShowFeedback] = useState(false);
  const [feedbackRating, setFeedbackRating] = useState(null);
  const [hasSubmittedFeedback, setHasSubmittedFeedback] = useState(false);
  
  // Feedback modals
  const [extractionEmail, setExtractionEmail] = useState('');
  const [extractionLoading, setExtractionLoading] = useState(false);
  const [extractionDone, setExtractionDone] = useState(false);
  const [speakerOn, setSpeakerOn] = useState(true);

  // Global pool queues mapping: poolId -> sessions list
  const [poolsQueues, setPoolsQueues] = useState({});

  const socketRef = useRef(null);
  const activeSessionRef = useRef(null);
  const selectedPoolRef = useRef(null);
  const staffUserRef = useRef(null);
  const knownIdsRef = useRef(new Set());

  // Audio refs
  const ringerAudioContextRef = useRef(null);
  const activeRingerSourceRef = useRef(null);
  const sharedAudioContextRef = useRef(null);

  useEffect(() => { activeSessionRef.current = activeSession; }, [activeSession]);
  useEffect(() => { selectedPoolRef.current = selectedPool; }, [selectedPool]);
  useEffect(() => { staffUserRef.current = staffUser; }, [staffUser]);

  // Voice Engine
  const audio = useVoiceEngine({
    lang: 'en-US',
    rate: 1.0,
    pitch: 1.0,
    agentId: activeSession?.agentId || 'default-local-agent-id',
    staffId: staffUser?.id || '',
    speakerOn: speakerOn,
    onSilenceCutCall: () => {
      handleEnd();
    }
  });

  // ── SIP & RTC HOOKS ──
  const [sipIncomingCall, setSipIncomingCall] = useState(null);

  const {
    isRegistered: sipRegistered,
    connectAndRegister: connectToSIP,
    answerCall: sipAnswerCall,
    hangupCall: sipHangupCall,
    disconnect: disconnectSIP
  } = useSIPClient({
    sipServerUrl: import.meta.env.VITE_SIP_WSS_URL || 'wss://asterisk:8089/ws',
    sipUser: import.meta.env.VITE_SIP_USER || '200',
    sipPassword: import.meta.env.VITE_SIP_PASSWORD || 'localpassword123',
    onIncomingCall: (details) => setSipIncomingCall(details),
    onCallHangup: () => {
      setSipIncomingCall(null);
      setIsP2PCallActive(false);
      setP2PCallStatus('idle');
    }
  });

  const fetchAllPoolQueuesRef = useRef(null);
  
  const {
    isP2PCallActive,
    setIsP2PCallActive,
    p2pCallStatus,
    setP2PCallStatus,
    startP2PCall,
    stopP2PCall,
    handleWebRTCSignal,
    remoteAudioRef
  } = useWebRTCP2P({
    socketRef,
    activeSessionRef,
    audio,
    fetchAllPoolQueues: () => { if(fetchAllPoolQueuesRef.current) fetchAllPoolQueuesRef.current() },
    injectSystemMessage: async (text) => {
      setChatMessages(prev => [...prev, { role: 'system', content: text, sent_at: new Date().toISOString() }]);
      if (activeSessionRef.current) {
        API.post(`/chat/sessions/${activeSessionRef.current.id}/messages`, { role: 'system', content: text }).catch(e => console.warn(e));
      }
    },
    hangupSipCall: () => sipHangupCall()
  });

  useChatSocket({
    socketRef,
    activeSessionRef,
    staffUserRef,
    setChatMessages,
    playMessageBeep: () => playMessageBeep(),
    showWarning,
    setActiveSession,
    audio,
    fetchAllPoolQueues: () => { if(fetchAllPoolQueuesRef.current) fetchAllPoolQueuesRef.current() },
    setShowFeedback,
    handleWebRTCSignal,
    stopRinger: () => stopRinger(),
    stopP2PCall
  });

  useEffect(() => {
    if (import.meta.env.VITE_SIP_WSS_URL) connectToSIP();
    return () => disconnectSIP();
  }, [connectToSIP, disconnectSIP]);

  const answerSipCall = async () => {
    if (!sipIncomingCall) return;
    
    // Stop local voice engine's synthesis & listening to avoid interference
    audio.silence();
    audio.stopListening();
    audio.setVoiceModeActive(false);

    if (!remoteAudioRef.current) {
      const audioEl = document.createElement('audio');
      audioEl.autoplay = true;
      document.body.appendChild(audioEl);
      remoteAudioRef.current = audioEl;
    }

    await sipAnswerCall(remoteAudioRef.current);
    
    const callerClean = sipIncomingCall.caller.replace('sip:', '').split('@')[0];
    const match = incomingSessions.find(s => s.userIdentifier?.includes(callerClean) || s.id?.includes(callerClean));
    if (match) setActiveSession(match);
    
    setSipIncomingCall(null);
    setIsP2PCallActive(true);
    setP2PCallStatus('connected');
  };

  const hangupSipCall = () => {
    sipHangupCall();
    if (remoteAudioRef.current) remoteAudioRef.current.srcObject = null;
    setSipIncomingCall(null);
    setIsP2PCallActive(false);
    setP2PCallStatus('idle');
  };

  const getAudioContext = () => {
    if (!sharedAudioContextRef.current) {
      try {
        const AudioContextClass = window.AudioContext || window.webkitAudioContext;
        if (AudioContextClass) sharedAudioContextRef.current = new AudioContextClass();
      } catch (e) {
        console.warn("Failed to create AudioContext:", e);
      }
    }
    if (sharedAudioContextRef.current && sharedAudioContextRef.current.state === 'suspended') {
      sharedAudioContextRef.current.resume().catch(e => console.warn(e));
    }
    return sharedAudioContextRef.current;
  };

  const playBeepSound = () => {
    try {
      const ctx = getAudioContext();
      if (!ctx) return;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(880, ctx.currentTime);
      gain.gain.setValueAtTime(0.1, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.3);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.3);
    } catch (e) {
      console.warn("Audio Context blocked:", e);
    }
  };

  const playMessageBeep = () => {
    try {
      const ctx = getAudioContext();
      if (!ctx) return;
      const playSingle = (delay) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "sine";
        osc.frequency.setValueAtTime(880, ctx.currentTime + delay);
        gain.gain.setValueAtTime(0, ctx.currentTime + delay);
        gain.gain.setValueAtTime(0.08, ctx.currentTime + delay + 0.01);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + delay + 0.15);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(ctx.currentTime + delay);
        osc.stop(ctx.currentTime + delay + 0.2);
      };
      playSingle(0); playSingle(0.20); playSingle(0.40);
    } catch (e) { console.warn("Audio Context blocked:", e); }
  };

  const startRinger = () => {
    if (activeRingerSourceRef.current) return;
    try {
      const ctx = getAudioContext();
      if (!ctx) return;
      const osc1 = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      const gainNode = ctx.createGain();
      const lfo = ctx.createOscillator();
      const lfoGain = ctx.createGain();

      osc1.frequency.value = 440;
      osc2.frequency.value = 480;
      lfo.frequency.value = 0.5;
      lfoGain.gain.value = 0.04;

      osc1.connect(gainNode);
      osc2.connect(gainNode);
      gainNode.connect(ctx.destination);
      lfo.connect(lfoGain);
      lfoGain.connect(gainNode.gain);

      gainNode.gain.setValueAtTime(0.04, ctx.currentTime);
      osc1.start(); osc2.start(); lfo.start();

      activeRingerSourceRef.current = {
        stop: () => { try { osc1.stop(); osc2.stop(); lfo.stop(); } catch(e){} }
      };
    } catch (e) { console.warn("Ringer blocked:", e); }
  };

  const stopRinger = () => {
    if (activeRingerSourceRef.current) {
      activeRingerSourceRef.current.stop();
      activeRingerSourceRef.current = null;
    }
  };

  const assignedPools = staffUser?.pools || [];
  useEffect(() => { document.title = 'LiveChat — Support Desk'; }, []);

  // ── GLOBAL QUEUE POLLING ──
  const fetchAllPoolQueues = async () => {
    if (assignedPools.length === 0) return;
    try {
      const updatedQueues = {};
      let hasGlobalNewVoice = false;
      let hasGlobalNewChat = false;
      let globalUnresolvedVoiceCount = 0;

      await Promise.all(assignedPools.map(async (pool) => {
        const res = await API.get(`/livechat/sessions?poolId=${pool.id}`);
        const sessions = res.data || [];
        updatedQueues[pool.id] = sessions;

        sessions.forEach(s => {
          if (!['completed', 'closed', 'agent_connected', 'missed_call', 'voicemail'].includes(s.status)) {
            if (!knownIdsRef.current.has(s.id)) {
              knownIdsRef.current.add(s.id);
              if (s.channel === 'voice') hasGlobalNewVoice = true;
              else hasGlobalNewChat = true;
            }
            if (s.channel === 'voice') globalUnresolvedVoiceCount++;
          }
        });
      }));

      setPoolsQueues(updatedQueues);
      if (globalUnresolvedVoiceCount > 0) startRinger();
      else stopRinger();
      if (hasGlobalNewChat) playBeepSound();

      if (selectedPoolRef.current) {
        if (selectedPoolRef.current.id === 'missed_calls') {
          const allMissed = [];
          Object.values(updatedQueues).forEach(sessions => {
            sessions.forEach(s => { if (s.status === 'missed_call' && !allMissed.some(am => am.id === s.id)) allMissed.push(s); });
          });
          setIncomingSessions(allMissed);
        } else if (selectedPoolRef.current.id === 'voicemails') {
          const allVoicemails = [];
          Object.values(updatedQueues).forEach(sessions => {
            sessions.forEach(s => { if (s.status === 'voicemail' && !allVoicemails.some(av => av.id === s.id)) allVoicemails.push(s); });
          });
          setIncomingSessions(allVoicemails);
        } else {
          const selectedSessions = updatedQueues[selectedPoolRef.current.id] || [];
          setIncomingSessions(selectedSessions.filter(s => s.status !== 'missed_call' && s.status !== 'voicemail'));
        }

        if (activeSessionRef.current) {
          let match = null;
          Object.values(updatedQueues).forEach(sessions => {
            const found = sessions.find(s => s.id === activeSessionRef.current.id);
            if (found) match = found;
          });
          if (!match) {
            setActiveSession(null);
            setChatMessages([]);
            audio.silence();
            audio.stopListening();
            audio.setVoiceModeActive(false);
          } else if (
            match.status !== activeSessionRef.current.status ||
            match.recordingUrl !== activeSessionRef.current.recordingUrl ||
            match.extractedEmail !== activeSessionRef.current.extractedEmail ||
            match.recordingDuration !== activeSessionRef.current.recordingDuration
          ) {
            setActiveSession(match);
          }
        }
      }
    } catch (err) {
      console.error("Fetch all queues error:", err);
    }
  };

  fetchAllPoolQueuesRef.current = fetchAllPoolQueues;

  useEffect(() => {
    if (assignedPools.length === 0) return;
    fetchAllPoolQueues();
    const interval = setInterval(fetchAllPoolQueues, 4000);
    return () => clearInterval(interval);
  }, [assignedPools.length]);

  // Unlock audio contexts on user interaction
  useEffect(() => {
    const handleUnlock = () => {
      setHasInteracted(true);
      window.removeEventListener('click', handleUnlock);
      window.removeEventListener('keydown', handleUnlock);
      getAudioContext();
      if (fetchAllPoolQueuesRef.current) fetchAllPoolQueuesRef.current();
    };
    window.addEventListener('click', handleUnlock);
    window.addEventListener('keydown', handleUnlock);
    return () => {
      window.removeEventListener('click', handleUnlock);
      window.removeEventListener('keydown', handleUnlock);
    };
  }, []);

  // ── ROOM JOIN ──
  useEffect(() => {
    if (activeSession && socketRef.current) {
      API.get(`/chat/sessions/${activeSession.id}/messages`).then((res) => {
        setChatMessages(res.data || []);
        socketRef.current.emit('join_session', { sessionId: activeSession.id });
      }).catch(err => console.error(err));
    }
  }, [activeSession?.id]);

  // ── 🎙️ AUTOMATED OPERATOR HANDS-FREE VOICE WAKE-UP LOOP ──
  useEffect(() => {
    if (activeSession?.status === 'agent_connected' && audio.voiceModeActive && !audio.isListening && !isP2PCallActive) {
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
  }, [activeSession?.status, audio.voiceModeActive, audio.isListening, isP2PCallActive]);

  const handleDirectVoiceSubmission = async (spokenText) => {
    if (!spokenText || !spokenText.trim() || !activeSessionRef.current) return;
    try {
      const textToSend = spokenText.trim();
      const timestamp = new Date().toISOString();
      const currentId = activeSessionRef.current.id;

      if (socketRef.current) {
        socketRef.current.emit("send_chat_message", { sessionId: currentId, role: 'bot', content: textToSend });
      }

      setChatMessages(prev => [...prev, { role: 'bot', content: textToSend, sent_at: timestamp }]);
      await API.post(`/chat/sessions/${currentId}/messages`, { role: 'bot', content: textToSend });
    } catch (err) { console.error("Voice submission error:", err); }
  };

  const handleSend = async () => {
    if (!replyText.trim() || !activeSession) return;
    const text = replyText.trim();
    setReplyText('');
    const ts = new Date().toISOString();
    if (socketRef.current) socketRef.current.emit('send_chat_message', { sessionId: activeSession.id, role: 'bot', content: text });
    setChatMessages(prev => [...prev, { role: 'bot', content: text, sent_at: ts }]);
    try { await API.post(`/chat/sessions/${activeSession.id}/messages`, { role: 'bot', content: text }); }
    catch (err) { console.error('Send error:', err); }
  };

  const requestMicPermission = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      stream.getTracks().forEach(track => track.stop());
      return true;
    } catch (e) {
      console.warn("⚠️ Microphone access denied:", e);
      showAlert("Microphone permission is required.", "Microphone Required", "warning");
      return false;
    }
  };

  const handleSelectSession = async (session) => {
    if (['completed', 'closed'].includes(session.status)) return;
    stopP2PCall();
    setActiveSession(session);
    
    if (session.status === 'agent_connected' && session.channel === 'voice') {
      const allowed = await requestMicPermission();
      if (allowed) {
        audio.setVoiceModeActive(true);
        startP2PCall(session.id);
      }
    } else {
      audio.silence();
      audio.stopListening();
      audio.setVoiceModeActive(false);
    }
  };

  const handleTakeover = async () => {
    if (!activeSession) return;
    try {
      await API.post(`/livechat/sessions/${activeSession.id}/takeover`);
      stopRinger();

      const isVoice = activeSession.channel === 'voice';
      let allowed = true;
      if (isVoice) allowed = await requestMicPermission();

      setActiveSession(prev => {
        const next = prev ? { ...prev, status: 'agent_connected' } : null;
        if (next && next.channel === 'voice' && allowed) audio.setVoiceModeActive(true);
        else audio.setVoiceModeActive(false);
        return next;
      });
      if (socketRef.current) socketRef.current.emit('operator_takeover', { sessionId: activeSession.id });
      if (isVoice && allowed) startP2PCall(activeSession.id);
      fetchAllPoolQueues();
    } catch (err) {
      showError(err?.response?.data?.error || 'Takeover failed.', "Takeover Failed");
      setActiveSession(null); setChatMessages([]);
      audio.silence(); audio.stopListening(); audio.setVoiceModeActive(false);
      stopP2PCall(); fetchAllPoolQueues();
    }
  };

  const handleEnd = async () => {
    if (!activeSessionRef.current || !window.confirm('End this conversation?')) return;
    const sid = activeSessionRef.current.id;
    
    audio.silence(); audio.stopListening(); audio.setVoiceModeActive(false); stopP2PCall();

    if (socketRef.current) {
      socketRef.current.emit('send_chat_message', { sessionId: sid, role: 'system', content: 'session ended' });
    }
    setActiveSession(null);
    setChatMessages([]);
    try {
      await API.patch(`/chat/sessions/${sid}`, { status: 'completed' });
      await API.post(`/chat/sessions/${sid}/messages`, { role: 'system', content: '🛑 Session closed by live agent.' });
      fetchAllPoolQueues();
    } catch (err) { console.error('End error:', err); }
  };

  const handleToggleAgentMicrophone = async () => {
    if (audio.voiceModeActive) {
      audio.stopListening(); audio.silence(); audio.setVoiceModeActive(false);
    } else {
      const allowed = await requestMicPermission();
      if (allowed) audio.setVoiceModeActive(true);
    }
  };

  const handleSelectPool = (pool) => {
    setSelectedPool(pool);
    setActiveSession(null);
    setChatMessages([]);
    if (pool.id === 'missed_calls') {
      const allMissed = [];
      Object.values(poolsQueues).forEach(sessions => {
        sessions.forEach(s => { if (s.status === 'missed_call' && !allMissed.some(am => am.id === s.id)) allMissed.push(s); });
      });
      setIncomingSessions(allMissed);
    } else if (pool.id === 'voicemails') {
      const allVoicemails = [];
      Object.values(poolsQueues).forEach(sessions => {
        sessions.forEach(s => { if (s.status === 'voicemail' && !allVoicemails.some(av => av.id === s.id)) allVoicemails.push(s); });
      });
      setIncomingSessions(allVoicemails);
    } else {
      setIncomingSessions((poolsQueues[pool.id] || []).filter(s => s.status !== 'missed_call' && s.status !== 'voicemail'));
    }
  };

  const handleLogout = () => {
    localStorage.removeItem('livechat_staff_token');
    localStorage.removeItem('livechat_staff_user');
    navigate('/login', { replace: true });
  };

  const s = {
    root: { display: 'flex', height: '100vh', width: '100vw', background: '#f0f4fc', fontFamily: "'Plus Jakarta Sans', 'Inter', sans-serif", overflow: 'hidden', color: '#1e293b' }
  };

  return (
    <div style={s.root}>
      <WorkspaceSidebar
        staffUser={staffUser}
        sipRegistered={sipRegistered}
        isConnectingSIP={!sipRegistered}
        connectToSIP={connectToSIP}
        assignedPools={assignedPools}
        poolsQueues={poolsQueues}
        selectedPool={selectedPool}
        handleSelectPool={handleSelectPool}
        handleLogout={handleLogout}
      />
      <QueuePanel
        selectedPool={selectedPool}
        incomingSessions={incomingSessions}
        activeSession={activeSession}
        handleSelectSession={handleSelectSession}
        fetchAllPoolQueues={fetchAllPoolQueues}
      />
      <ChatInterface
        activeSession={activeSession}
        isP2PCallActive={isP2PCallActive}
        p2pCallStatus={p2pCallStatus}
        handleEnd={handleEnd}
        handleTakeover={handleTakeover}
        chatMessages={chatMessages}
        showFeedback={showFeedback}
        setShowFeedback={setShowFeedback}
        setFeedbackRating={setFeedbackRating}
        hasSubmittedFeedback={hasSubmittedFeedback}
        setHasSubmittedFeedback={setHasSubmittedFeedback}
        extractionEmail={extractionEmail}
        setExtractionEmail={setExtractionEmail}
        extractionLoading={extractionLoading}
        setExtractionLoading={setExtractionLoading}
        extractionDone={extractionDone}
        setExtractionDone={setExtractionDone}
        handleToggleAgentMicrophone={handleToggleAgentMicrophone}
        audio={audio}
        speakerOn={speakerOn}
        setSpeakerOn={setSpeakerOn}
        replyText={replyText}
        setReplyText={setReplyText}
        handleSend={handleSend}
      />
      
      {/* SIP Telephony Incoming Call Overlay Dialog */}
      {sipIncomingCall && (
        <div style={{
          position: 'fixed', top: '24px', right: '24px', zIndex: 1000,
          background: 'rgba(255, 255, 255, 0.95)', backdropFilter: 'blur(10px)',
          borderRadius: '16px', boxShadow: '0 10px 25px rgba(0,0,0,0.15)',
          padding: '20px', border: '1px solid #e2e8f0', minWidth: '300px',
          animation: 'slideIn 0.3s ease'
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '16px' }}>
            <div style={{ width: '40px', height: '40px', borderRadius: '50%', background: '#22c55e', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'white' }}>
              <Phone size={20} />
            </div>
            <div>
              <h4 style={{ margin: 0, fontSize: '14px', fontWeight: 800 }}>Incoming Telephony Call</h4>
              <p style={{ margin: '2px 0 0', fontSize: '12px', color: '#64748b' }}>{sipIncomingCall.caller}</p>
            </div>
          </div>
          <div style={{ display: 'flex', gap: '8px' }}>
            <button
              onClick={answerSipCall}
              style={{ flex: 1, padding: '10px', borderRadius: '10px', border: 'none', background: '#22c55e', color: 'white', fontWeight: 700, cursor: 'pointer' }}
            >
              Answer
            </button>
            <button
              onClick={hangupSipCall}
              style={{ flex: 1, padding: '10px', borderRadius: '10px', border: 'none', background: '#ef4444', color: 'white', fontWeight: 700, cursor: 'pointer' }}
            >
              Decline
            </button>
          </div>
        </div>
      )}
    </div>
  );
}