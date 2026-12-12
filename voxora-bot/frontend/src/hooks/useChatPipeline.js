import { useState, useRef, useEffect, useCallback } from 'react';
import axios from 'axios';
import { io } from 'socket.io-client';
import { useVoiceEngine } from './useVoiceEngine';

const extractJSON = (str) => {
  if (typeof str !== 'string') return null;
  let cleanStr = str.trim();
  if (cleanStr.startsWith('```')) {
    cleanStr = cleanStr.replace(/^```(?:json)?\n?/i, '');
    cleanStr = cleanStr.replace(/\n?```$/, '');
    cleanStr = cleanStr.trim();
  }
  if (cleanStr.startsWith('{') && cleanStr.endsWith('}')) {
    try {
      return JSON.parse(cleanStr);
    } catch (e) {
      return null;
    }
  }
  return null;
};

const extractSpeakableText = (msg) => {
  if (!msg) return '';
  const rawContent = msg.content || msg.text || '';
  if (typeof rawContent === 'object' && rawContent !== null) {
    return rawContent.text || '';
  }
  const parsed = extractJSON(rawContent);
  if (parsed) {
    return parsed.text || '';
  }
  return rawContent;
};

const getMessageSignature = (msg) => {
  if (!msg) return '';
  const idVal = msg.id !== undefined && msg.id !== null ? String(msg.id) : '';
  const contentVal = msg.content ? (typeof msg.content === 'object' ? JSON.stringify(msg.content) : String(msg.content)) : '';
  return idVal || contentVal || '';
};

export function useChatPipeline({
  hostUrl = '',
  apiBaseUrl = '/chat/sessions',
  agentId,
  botName = 'AI Agent',
  welcomeMessage = '',
  simulatorContext = null,
  customAxios = null
}) {
  const axiosInstance = customAxios || axios;

  const [isOpen, setIsOpen] = useState(false);
  const [sessionId, setSessionId] = useState(null);
  const [messages, setMessages] = useState([]);
  const [inputText, setInputText] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const [isEnded, setIsEnded] = useState(false);
  const [agentName, setAgentName] = useState(botName);
  const [waitingType, setWaitingType] = useState(null);
  const [userInteracted, setUserInteracted] = useState(false);

  const [handoffStartTime, setHandoffStartTime] = useState(null);
  const [voicemailEmail, setVoicemailEmail] = useState('');
  const voicemailEmailRef = useRef('');
  useEffect(() => { voicemailEmailRef.current = voicemailEmail; }, [voicemailEmail]);

  const [isMuted, setIsMuted] = useState(false);
  const [isVoiceCall, setIsVoiceCall] = useState(false);
  const [isMinimized, setIsMinimized] = useState(false);

  const isVoiceCallRef = useRef(false);
  const isMutedRef = useRef(false);
  useEffect(() => { isVoiceCallRef.current = isVoiceCall; }, [isVoiceCall]);
  useEffect(() => { 
    isMutedRef.current = isMuted; 
    if (localStreamRef.current) {
      localStreamRef.current.getAudioTracks().forEach(track => {
        track.enabled = !isMuted;
      });
    }
  }, [isMuted]);

  const socketRef = useRef(null);
  const sessionIdRef = useRef(null);
  const spokenMessageIdsRef = useRef(new Set());
  const pendingSpeechMsgIdsRef = useRef(new Set());

  // WebRTC Audio Call States
  const [isP2PCallActive, setIsP2PCallActive] = useState(false);
  const [p2pCallStatus, setP2PCallStatus] = useState('idle');
  const peerConnectionRef = useRef(null);
  const localStreamRef = useRef(null);
  const remoteAudioRef = useRef(null);
  const remoteCandidatesQueueRef = useRef([]);
  const ringerRef = useRef(null);
  const reconnectTimeoutRef = useRef(null);
  const isP2PCallActiveRef = useRef(false);
  const isTypingRef = useRef(isTyping);
  useEffect(() => { isP2PCallActiveRef.current = isP2PCallActive; }, [isP2PCallActive]);
  useEffect(() => { isTypingRef.current = isTyping; }, [isTyping]);

  const [sttChars, setSttChars] = useState(0);
  const [ttsChars, setTtsChars] = useState(0);
  const sttCharsRef = useRef(0);
  const ttsCharsRef = useRef(0);
  useEffect(() => { sttCharsRef.current = sttChars; }, [sttChars]);
  useEffect(() => { ttsCharsRef.current = ttsChars; }, [ttsChars]);

  // Dispatch session sync to parent window for cross-origin billing reliability
  useEffect(() => {
    if (sessionId) {
      window.parent.postMessage({
        type: 'AWZ_SESSION_SYNC',
        sessionId: sessionId,
        sttChars: sttChars,
        ttsChars: ttsChars
      }, '*');
    }
  }, [sessionId, sttChars, ttsChars]);

  useEffect(() => {
    const handleBeforeUnload = () => {
      if (sessionIdRef.current && !isEnded) {
        const payload = JSON.stringify({ 
          status: 'completed',
          variables: { 
            sys_stt_chars: sttCharsRef.current, 
            sys_tts_chars: ttsCharsRef.current 
          }
        });
        const blob = new Blob([payload], { type: 'application/json' });
        
        let beaconBase = hostUrl || '';
        if (customAxios && customAxios.defaults && customAxios.defaults.baseURL) {
          beaconBase = customAxios.defaults.baseURL;
        }
        
        // Remove trailing slash from base if present, and ensure apiBaseUrl starts with slash
        const cleanBase = beaconBase.replace(/\/$/, '');
        const cleanPath = apiBaseUrl.startsWith('/') ? apiBaseUrl : `/${apiBaseUrl}`;
        
        navigator.sendBeacon(`${cleanBase}${cleanPath}/${sessionIdRef.current}`, blob);
      }
    };
    
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => {
      window.removeEventListener('beforeunload', handleBeforeUnload);
    };
  }, [hostUrl, apiBaseUrl, isEnded]);

  const waitingTypeRef = useRef(waitingType);
  useEffect(() => { waitingTypeRef.current = waitingType; }, [waitingType]);

  const injectSystemMessage = async (text) => {
    setMessages(prev => [...prev, { id: Date.now(), role: 'system', content: text }]);
    if (sessionIdRef.current) {
      try {
        await axiosInstance.post(`${customAxios ? "" : hostUrl}${apiBaseUrl}/${sessionIdRef.current}/messages`, {
          role: 'system',
          content: text
        }, { withCredentials: true });
      } catch (err) {
        console.error("Failed to post system message:", err);
      }
    }
  };

  const stopP2PCall = useCallback(() => {
    if (peerConnectionRef.current) {
      peerConnectionRef.current.close();
      peerConnectionRef.current = null;
    }
    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach(track => track.stop());
      localStreamRef.current = null;
    }
    if (remoteAudioRef.current) {
      remoteAudioRef.current.srcObject = null;
    }
    setIsP2PCallActive(false);
    setP2PCallStatus('idle');
    remoteCandidatesQueueRef.current = [];
  }, []);

  const startClientRinger = useCallback(() => {
    if (ringerRef.current) return;
    const ringer = new Audio('/audio/phone-ringing.mp3');
    ringer.loop = true;
    ringer.play().catch(e => console.log('Audio play prevented:', e));
    ringerRef.current = ringer;
  }, []);

  const stopClientRinger = useCallback(() => {
    if (ringerRef.current) {
      ringerRef.current.pause();
      ringerRef.current.currentTime = 0;
      ringerRef.current = null;
    }
  }, []);

  const handleWebRTCSignal = async (signal) => {
    try {
      if (signal.offer) {
        console.log('📞 Received WebRTC offer from agent on client side.');
        setP2PCallStatus('connecting');
        if (peerConnectionRef.current) {
          peerConnectionRef.current.close();
        }

        // FIX #1: Use STUN + optional TURN for symmetric-NAT environments
        const iceServers = [
          { urls: 'stun:stun.l.google.com:19302' },
          { urls: 'stun:stun1.l.google.com:19302' },
          ...(import.meta.env.VITE_TURN_URL ? [{
            urls:       import.meta.env.VITE_TURN_URL,
            username:   import.meta.env.VITE_TURN_USERNAME   || '',
            credential: import.meta.env.VITE_TURN_CREDENTIAL || ''
          }] : [])
        ];
        const pc = new RTCPeerConnection({ iceServers });
        peerConnectionRef.current = pc;

        pc.onicecandidate = (event) => {
          if (event.candidate && socketRef.current) {
            socketRef.current.emit('webrtc_signal', {
              sessionId: sessionIdRef.current,
              signal: { candidate: event.candidate }
            });
          }
        };

        // FIX #9: Use onconnectionstatechange for reliable 'connected'/'failed' events.
        // iceConnectionState='connected' can fire before DTLS handshake completes;
        // connectionState='connected' is the definitive "call is alive" signal.
        pc.onconnectionstatechange = () => {
          console.log('📞 [WebRTC] Connection state:', pc.connectionState);
          if (pc.connectionState === 'connected') {
            console.log('%c📞 [WebRTC P2P] Call fully established!', 'color:#10b981;font-weight:bold;');
            setIsP2PCallActive(true);
            setP2PCallStatus('connected');
            injectSystemMessage('Voice call with agent connected.');
            if (reconnectTimeoutRef.current) {
              clearTimeout(reconnectTimeoutRef.current);
              reconnectTimeoutRef.current = null;
            }
            audio.silence();
            audio.stopListening();
          } else if (pc.connectionState === 'failed') {
            console.error('❌ [WebRTC] Connection failed permanently.');
            if (reconnectTimeoutRef.current) {
              clearTimeout(reconnectTimeoutRef.current);
              reconnectTimeoutRef.current = null;
            }
            injectSystemMessage('Call was disconnected due to a network error.');
            stopP2PCall();
          }
        };

        // Keep iceConnectionState only for transient 'disconnected' monitoring
        pc.oniceconnectionstatechange = () => {
          console.log('📞 [WebRTC] ICE connection state:', pc.iceConnectionState);
          if (pc.iceConnectionState === 'disconnected') {
            const isLocalDisconnected = socketRef.current && !socketRef.current.connected;
            const statusText = isLocalDisconnected
              ? 'reconnecting (your internet unstable)'
              : 'reconnecting (agent internet unstable)';
            setP2PCallStatus(statusText);
            injectSystemMessage(`WebRTC connection lost: ${statusText}...`);
            if (reconnectTimeoutRef.current) clearTimeout(reconnectTimeoutRef.current);
            reconnectTimeoutRef.current = setTimeout(() => {
              if (pc.iceConnectionState === 'disconnected' || pc.iceConnectionState === 'failed') {
                console.error('❌ WebRTC: Reconnection timed out.');
                injectSystemMessage('Call was disconnected due to an error.');
                stopP2PCall();
              }
            }, 10000);
          } else if (pc.iceConnectionState === 'connected' || pc.iceConnectionState === 'completed') {
            if (reconnectTimeoutRef.current) {
              clearTimeout(reconnectTimeoutRef.current);
              reconnectTimeoutRef.current = null;
            }
          }
        };

        // FIX #5 + #7: ontrack must NOT set connected state (racy with ICE);
        // audio element must be appended to DOM for autoplay policy compliance.
        pc.ontrack = (event) => {
          console.log('%c📞 [WebRTC] Remote audio track received — streaming agent voice directly.', 'color:#3b82f6;font-weight:bold;');
          audio.silence();
          audio.stopListening();

          // Create a DOM-attached <audio> element.
          // A detached element is silently blocked by Chrome autoplay policy.
          if (!remoteAudioRef.current) {
            const audioEl = document.createElement('audio');
            audioEl.autoplay    = true;
            audioEl.playsInline = true;
            audioEl.style.display = 'none';
            document.body.appendChild(audioEl);
            remoteAudioRef.current = audioEl;
          }
          remoteAudioRef.current.srcObject = event.streams[0];

          if (event.streams?.[0]) {
            audio.mixRemoteAudioStream(event.streams[0]);
          }
        };

        // Tracks are added BEFORE setRemoteDescription (getUserMedia is order-independent
        // for the answerer since addTrack populates local offer; setRemoteDescription
        // triggers ICE gathering from the remote SDP)
        let localStream;
        try {
          localStream = await navigator.mediaDevices.getUserMedia({
            audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true }
          });
        } catch (mediaErr) {
          console.error('❌ Microphone access denied or unavailable:', mediaErr);
          if (!navigator.mediaDevices) {
            injectSystemMessage('❌ Microphone access failed. You must use HTTPS or localhost to use voice features.');
          } else {
            injectSystemMessage('❌ Microphone access failed: ' + mediaErr.message);
          }
          stopP2PCall();
          return;
        }
        localStreamRef.current = localStream;
        localStream.getTracks().forEach(track => pc.addTrack(track, localStream));

        await pc.setRemoteDescription(new RTCSessionDescription(signal.offer));
        // Flush any candidates that arrived before remote description was set
        while (remoteCandidatesQueueRef.current.length > 0) {
          const candidate = remoteCandidatesQueueRef.current.shift();
          // FIX #4: log ICE candidate errors instead of silently swallowing them
          await pc.addIceCandidate(new RTCIceCandidate(candidate))
            .catch(e => console.warn('[WebRTC] Queued ICE candidate rejected:', e.message));
        }

        const answer = await pc.createAnswer();
        await pc.setLocalDescription(answer);

        if (socketRef.current) {
          socketRef.current.emit('webrtc_signal', {
            sessionId: sessionIdRef.current,
            signal: { answer }
          });
        }
      } else if (signal.candidate) {
        if (peerConnectionRef.current && peerConnectionRef.current.remoteDescription) {
          await peerConnectionRef.current.addIceCandidate(new RTCIceCandidate(signal.candidate))
            .catch(e => console.warn('[WebRTC] ICE candidate rejected:', e.message));
        } else {
          remoteCandidatesQueueRef.current.push(signal.candidate);
        }
      }
    } catch (err) {
      console.error('❌ Error handling WebRTC signal:', err);
      injectSystemMessage('Failed to establish voice call: ' + err.message);
      stopP2PCall();
    }
  };
  const handleSilenceCutCall = useCallback(async () => {
    setIsEnded(true);
    if (sessionIdRef.current) {
      try {
        await axiosInstance.patch(`${hostUrl}${apiBaseUrl.replace('/messages', '')}/${sessionIdRef.current}`, { 
          status: 'completed',
          variables: {
            sys_stt_chars: sttCharsRef.current,
            sys_tts_chars: ttsCharsRef.current
          }
        }, { withCredentials: true });
      } catch (err) {}
    }
  }, [hostUrl, apiBaseUrl]);

  const onTtsTimeoutRef = useRef(null);
  const audio = useVoiceEngine({ 
    lang: 'en-US', 
    rate: 1.0, 
    pitch: 1.0, 
    onSilenceCutCall: handleSilenceCutCall, 
    agentId: agentId,
    sessionId: sessionId,
    hostUrl: hostUrl,
    speakerOn: isVoiceCall,
    isP2PCallActive: isP2PCallActive,
    disableSilenceTimeout: isTyping || !!waitingType || isP2PCallActive || waitingType === 'voicemail_decision' || waitingType === 'voicemail_email_input' || waitingType === 'voicemail_recording',
    onTranscriptReceived: (transcript) => {
      setIsTyping(true);
    },
    onTtsTimeout: () => {
      if (onTtsTimeoutRef.current) onTtsTimeoutRef.current();
    }
  });

  const [isSpeakingSpeechQueue, setIsSpeakingSpeechQueue] = useState(false);
  const speechQueueRef = useRef([]);
  const isSpeakingQueueRef = useRef(false);
  const mountedRef = useRef(true);
  const engineStartIdRef = useRef(0);
  const isSpeakingRef = useRef(audio.isSpeaking || isSpeakingSpeechQueue);
  useEffect(() => { isSpeakingRef.current = audio.isSpeaking || isSpeakingSpeechQueue; }, [audio.isSpeaking, isSpeakingSpeechQueue]);

  useEffect(() => {
    const handleBargeIn = () => {
      console.log("[useChatPipeline] Barge-in detected, clearing speech queue.");
      speechQueueRef.current = [];
      isSpeakingQueueRef.current = false;
      setIsSpeakingSpeechQueue(false);
    };
    window.addEventListener('barge-in-detected', handleBargeIn);
    return () => window.removeEventListener('barge-in-detected', handleBargeIn);
  }, []);

  const processSpeechQueue = useCallback(async () => {
    if (isSpeakingQueueRef.current || speechQueueRef.current.length === 0) return;
    isSpeakingQueueRef.current = true;
    setIsSpeakingSpeechQueue(true);
    while (speechQueueRef.current.length > 0) {
      if (!mountedRef.current) break;
      const nextItem = speechQueueRef.current[0];
      if (!nextItem.text || nextItem.text.trim() === '') {
        speechQueueRef.current.shift();
        continue;
      }
      try {
        await audio.speak(nextItem.text, { force: true });
        speechQueueRef.current.shift();
      } catch (err) {
        speechQueueRef.current.shift();
      }
    }
    isSpeakingQueueRef.current = false;
    setIsSpeakingSpeechQueue(false);
  }, [audio]);

  const queueSpeech = useCallback(async (text, messageObj = null) => {
    speechQueueRef.current.push({ text: text || '', messageObj });
    if (!isSpeakingRef.current && speechQueueRef.current.length === 1) {
      processSpeechQueue();
    }
  }, [processSpeechQueue]);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      speechQueueRef.current = [];
      isSpeakingQueueRef.current = false;
      audio.silence();
      audio.stopListening();
      if (sessionIdRef.current) {
        audio.stopRecording(sessionIdRef.current);
      }
      audio.setVoiceModeActive(false);
      setIsVoiceCall(false);
      isVoiceCallRef.current = false;
      setIsMuted(false);
      isMutedRef.current = false;
      if (socketRef.current) socketRef.current.disconnect();
    };
  }, []);

  const processBotMessages = useCallback((botMessages) => {
    if (!botMessages || botMessages.length === 0) return;
    if (isVoiceCallRef.current && !isMutedRef.current) {
      for (const m of botMessages) {
        const msgSig = getMessageSignature(m);
        if (spokenMessageIdsRef.current.has(msgSig)) {
          setMessages(prev => {
            if (prev.some(x => x.id === msgSig)) return prev;
            return [...prev, { ...m, id: msgSig }];
          });
          continue;
        }
        spokenMessageIdsRef.current.add(msgSig);
        const text = extractSpeakableText(m);
        setIsTyping(true);
        pendingSpeechMsgIdsRef.current.add(msgSig);
        setMessages(prev => {
          if (prev.some(x => x.id === msgSig)) return prev;
          return [...prev, { ...m, id: msgSig, metadata: { ...m.metadata } }];
        });
        queueSpeech(text, { ...m, id: msgSig });
        pendingSpeechMsgIdsRef.current.delete(msgSig);
        if (pendingSpeechMsgIdsRef.current.size === 0 && waitingTypeRef.current !== 'handoff_lock') {
          setIsTyping(false);
        }
      }
    } else {
      setMessages(prev => {
        const mapped = botMessages.map(m => {
          const msgSig = getMessageSignature(m);
          spokenMessageIdsRef.current.add(msgSig);
          return { ...m, id: msgSig, metadata: { ...m.metadata } };
        });
        const merged = [...prev];
        mapped.forEach(nm => {
          const idx = merged.findIndex(em => em.id === nm.id || (em.content || em.text) === nm.content);
          if (idx > -1) {
            merged[idx] = { ...nm, metadata: { ...nm.metadata, ...merged[idx].metadata } };
          } else {
            merged.push(nm);
          }
        });
        return merged;
      });
    }
  }, [queueSpeech]);

  useEffect(() => {
    if (!sessionId) return;
    const isDev = hostUrl.includes('localhost') || hostUrl.includes('127.0.0.1');
    let socketServerUrl = isDev ? hostUrl.replace(/localhost/, '127.0.0.1').replace(/(:(5000|3001|5173))$/, ':3002') : hostUrl;
    
    if (customAxios && customAxios.defaults && customAxios.defaults.baseURL) {
       try {
         const url = new URL(customAxios.defaults.baseURL);
         if (url.hostname === 'localhost' || url.hostname === '127.0.0.1') {
            // Node server explicitly binds to 127.0.0.1, so avoid 'localhost' which may resolve to ::1
            socketServerUrl = `${url.protocol}//127.0.0.1:3002`;
         } else if (url.hostname.startsWith('192.168.')) {
            socketServerUrl = `${url.protocol}//${url.hostname}:3002`;
         } else {
            socketServerUrl = url.origin;
         }
       } catch(e) {}
    }
    
    socketRef.current = io(socketServerUrl, {
      withCredentials: true,
      transports: ['websocket', 'polling']
    });
    socketRef.current.emit("join_session", { sessionId });
    
    socketRef.current.on("session_terminated", () => setIsEnded(true));
    
    socketRef.current.on("handoff_unlocked", () => {
      setWaitingType('live_chat_passthrough');
      setIsTyping(false);
    });
    
    socketRef.current.on("webrtc_signal", ({ signal }) => {
      handleWebRTCSignal(signal);
    });
    
    socketRef.current.on("incoming_chat_message", (msg) => {
      if (msg.role === 'user') return; // Ignore user messages echoed back from the server (handled locally)
      if (waitingTypeRef.current !== 'handoff_lock') setIsTyping(false);
      if (msg.role === 'system' && msg.content.includes("session ended")) {
        setWaitingType(null);
        setMessages(prev => {
          if (prev.some(m => (m.content || m.text || '').includes("ended by the representative"))) return prev;
          return [...prev, { id: `sys-end-${Date.now()}`, role: 'system', content: "🛑 This support session has been ended by the representative. Returning to bot automation." }];
        });
        setIsEnded(true);
        const endMsgSig = `sys-end-${msg.sent_at || msg.sentAt || Date.now()}`;
        if (!spokenMessageIdsRef.current.has(endMsgSig)) {
          spokenMessageIdsRef.current.add(endMsgSig);
          if (isVoiceCallRef.current && !isMutedRef.current) {
            queueSpeech("Your support session has been closed by the agent.");
          }
        }
        return;
      }

      const msgSignature = getMessageSignature(msg);
      if (pendingSpeechMsgIdsRef.current.has(msgSignature)) return;
      
      if (!spokenMessageIdsRef.current.has(msgSignature)) {
         spokenMessageIdsRef.current.add(msgSignature);
         if (isVoiceCallRef.current && !isMutedRef.current && !isP2PCallActiveRef.current && msg.role !== 'user' && msg.role !== 'system') {
            const text = extractSpeakableText(msg);
            if (text) {
               setIsTyping(true);
               pendingSpeechMsgIdsRef.current.add(msgSignature);
               setMessages(prev => {
                  if (prev.some(m => m.id === msgSignature)) return prev;
                  return [...prev, { id: msg.id, role: msg.role, content: msg.content, metadata: { ...msg.metadata } }];
               });
               queueSpeech(text, msg);
               pendingSpeechMsgIdsRef.current.delete(msgSignature);
               setIsTyping(false);
               setMessages(prev => prev.map(m => m.id === msgSignature ? { ...m, metadata: { ...m.metadata } } : m));
               return;
            }
         }
      }
      setMessages(prev => {
        if (prev.some(m => m.id === msgSignature)) return prev;
        return [...prev, { id: msgSignature, role: msg.role || 'bot', content: msg.content }];
      });
    });

    return () => {
      if (socketRef.current) socketRef.current.disconnect();
    };
  }, [sessionId, hostUrl]);

  useEffect(() => {
    sessionIdRef.current = sessionId;
  }, [sessionId]);

  const startEngine = async (voiceModeSelected = false) => {
    engineStartIdRef.current += 1;
    const currentStartId = engineStartIdRef.current;
    
    speechQueueRef.current = [];
    isSpeakingQueueRef.current = false;
    setIsSpeakingSpeechQueue(false);
    if (audio.unlockAudio) audio.unlockAudio();
    setIsOpen(true);
    setIsMinimized(false);
    setMessages([]);
    setIsEnded(false);
    setWaitingType(null);
    setIsTyping(true);
    setUserInteracted(false);
    setIsMuted(false);
    isMutedRef.current = false;
    setIsVoiceCall(voiceModeSelected);
    
    isVoiceCallRef.current = voiceModeSelected;
    audio.silence();
    audio.setVoiceModeActive(voiceModeSelected);

    if (voiceModeSelected) {
      audio.startRecording();
    } else {
      if (sessionIdRef.current) {
        audio.stopRecording(sessionIdRef.current);
      }
    }

    if (window._chatPipelineAbortController) {
      window._chatPipelineAbortController.abort();
    }
    const abortController = new AbortController();
    window._chatPipelineAbortController = abortController; 

    try {
      const initUrl = apiBaseUrl.includes('/public') ? `${customAxios ? "" : hostUrl + "/api"}/public/agents/${agentId}/init` : `${customAxios ? "" : hostUrl + "/api"}/agents/${agentId}`;
      const agentRes = await axiosInstance.get(initUrl, { 
        withCredentials: true,
        signal: abortController.signal
      }).catch(() => null);
      
      if (agentRes && agentRes.data && (agentRes.data.agentName || agentRes.data.name)) {
        setAgentName(botName || agentRes.data.agentName || agentRes.data.name);
      }

      const sessionRes = await axiosInstance.post(`${customAxios ? "" : hostUrl}${apiBaseUrl}`, {
        agent_id: agentId,
        channel: voiceModeSelected ? 'voice' : 'chat'
      }, { 
        withCredentials: true,
        signal: abortController.signal
      });
      
      if (currentStartId !== engineStartIdRef.current || !mountedRef.current) return;
      
      const newSessionId = sessionRes.data.id;
      setSessionId(newSessionId);
      setMessages([]);
      
      if (voiceModeSelected) audio.startListening(null, newSessionId);

      const startRes = await axiosInstance.post(`${customAxios ? "" : hostUrl}${apiBaseUrl}/${newSessionId}/messages`, {
        role: 'user',
        content: 'Hello',
        isSilent: true,
        simulatorContext
      }, { 
        withCredentials: true,
        signal: abortController.signal
      });
      
      if (currentStartId !== engineStartIdRef.current || !mountedRef.current) return;
      
      if (startRes.data) {
        let messagesToAdd = [];
        if (startRes.data.botMessages && startRes.data.botMessages.length > 0) {
          messagesToAdd = startRes.data.botMessages;
        } else if (startRes.data.botMessage) {
          messagesToAdd = [startRes.data.botMessage];
        }

        if (welcomeMessage && messagesToAdd.length === 0) {
          messagesToAdd = [{ id: `welcome-${Date.now()}`, role: 'bot', content: JSON.stringify({ type: 'text', text: welcomeMessage }) }];
        } else if (welcomeMessage && messagesToAdd.length > 0) {
          messagesToAdd = [{ id: `welcome-${Date.now()}`, role: 'bot', content: JSON.stringify({ type: 'text', text: welcomeMessage }) }, ...messagesToAdd];
        }

        if (messagesToAdd.length > 0) processBotMessages(messagesToAdd);
        if (startRes.data.isEnded) setIsEnded(true);
        if (startRes.data.liveChatRedirect) {
          if (startRes.data.liveChatStatus === 'agent_connected') {
            setWaitingType('live_chat_passthrough');
            setIsTyping(false);
          } else {
            setWaitingType('handoff_lock');
            setIsTyping(true);
          }
        }
      }
    } catch (err) {
      if (axios.isCancel(err) || err.name === 'CanceledError') {
        // Safe to ignore in React Strict Mode double-mount
        return;
      }
      console.error('Failed to initialize session:', err);
      setMessages(prev => [...prev, { id: `err-${Date.now()}`, role: 'system', content: "❌ Failed to connect to server. Please check your connection and try again." }]);
    } finally {
      setIsTyping(false);
    }
  };

  const sendMessage = async (val, isDirectVoice = false) => {
    if (waitingType === 'voicemail_recording') return;
    if (!val || !val.trim() || !sessionId || isEnded) return;

    if (audio.isSpeaking || isTyping) {
      if (typeof audio.stopSpeaking === 'function') audio.stopSpeaking();
      setIsTyping(false);
    }
    if (!isDirectVoice) {
      setInputText('');
    }
    audio.silence();

    setUserInteracted(true);
    setIsTyping(true);
    setMessages(prev => [...prev, { id: Date.now(), role: 'user', content: val }]);

    if (waitingType === 'live_chat_passthrough') {
      if (socketRef.current) socketRef.current.emit("send_chat_message", { sessionId, role: 'user', content: val });
      setIsTyping(false);
      return;
    }

    if (isDirectVoice) {
      // Backend voiceSocketController automatically handles flow execution for STT messages.
      // Do not send an HTTP request here, or it will execute the flow twice and cause duplicates.
      return;
    }

    try {
      const res = await axiosInstance.post(`${customAxios ? "" : hostUrl}${apiBaseUrl}/${sessionId}/messages`, {
        role: 'user',
        content: val,
        simulatorContext
      }, { withCredentials: true });

      if (res.data) {
        if (res.data.liveChatRedirect) {
          if (res.data.botMessages && res.data.botMessages.length > 0) processBotMessages(res.data.botMessages);
          if (res.data.liveChatStatus === 'agent_connected') {
            setWaitingType('live_chat_passthrough');
            setIsTyping(false);
          } else {
            setWaitingType('handoff_lock');
            setIsTyping(true);
          }
          return;
        }

        let messagesToAdd = [];
        if (res.data.botMessages && res.data.botMessages.length > 0) messagesToAdd = res.data.botMessages;
        else if (res.data.botMessage) messagesToAdd = [res.data.botMessage];
        
        if (messagesToAdd.length > 0) processBotMessages(messagesToAdd);
        if (res.data.isEnded) setIsEnded(true);
        
        // Ensure waitingType is updated if backend status has changed
        if (res.data.liveChatStatus === 'agent_connected' && waitingType !== 'live_chat_passthrough') {
          setWaitingType('live_chat_passthrough');
          setIsTyping(false);
        } else if (res.data.liveChatStatus === 'awaiting_agent' && waitingType !== 'handoff_lock') {
          setWaitingType('handoff_lock');
          setIsTyping(true);
        }
      }
    } catch (err) {
      console.error('Widget send message failed:', err);
    } finally {
      // Use the ref to check the LATEST waiting type, not the stale closure state
      if (waitingTypeRef.current !== 'handoff_lock') {
        const hasPendingSpeech = pendingSpeechMsgIdsRef.current.size > 0;
        if (!hasPendingSpeech || !(isVoiceCallRef.current && !isMutedRef.current)) setIsTyping(false);
      }
    }
  };

  const pushMessage = useCallback((msgObj) => {
    setMessages(prev => [...prev, msgObj]);
  }, []);

  return {
    isOpen, setIsOpen,
    isMinimized, setIsMinimized,
    sessionId, setSessionId,
    messages, setMessages, pushMessage,
    inputText, setInputText,
    isTyping, setIsTyping,
    isEnded, setIsEnded,
    agentName, setAgentName,
    waitingType, setWaitingType,
    userInteracted, setUserInteracted,
    isMuted, setIsMuted,
    isVoiceCall, setIsVoiceCall,
    startEngine,
    sendMessage,
    audio,
    p2pCallStatus,
    sttChars, ttsChars,
    isSpeakingSpeechQueue
  };
}
