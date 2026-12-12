import { useState, useRef, useEffect } from 'react';
import API from '../utils/apiClient';

const getIceServers = () => [
  { urls: 'stun:stun.l.google.com:19302' },
  { urls: 'stun:stun1.l.google.com:19302' },
  ...(import.meta.env.VITE_TURN_URL ? [{
    urls:       import.meta.env.VITE_TURN_URL,
    username:   import.meta.env.VITE_TURN_USERNAME  || '',
    credential: import.meta.env.VITE_TURN_CREDENTIAL || ''
  }] : [])
];

export function useWebRTCP2P({
  socketRef,
  activeSessionRef,
  audio,
  fetchAllPoolQueues,
  injectSystemMessage,
  hangupSipCall
}) {
  const [isP2PCallActive, setIsP2PCallActive] = useState(false);
  const [p2pCallStatus, setP2PCallStatus] = useState('idle');
  
  const peerConnectionRef = useRef(null);
  const localStreamRef = useRef(null);
  const remoteAudioRef = useRef(null);
  const remoteCandidatesQueueRef = useRef([]);
  const reconnectTimeoutRef = useRef(null);

  const stopP2PCall = () => {
    console.log('📞 Stopping WebRTC P2P Call.');
    setIsP2PCallActive(false);
    setP2PCallStatus('idle');
    
    if (reconnectTimeoutRef.current) {
      clearTimeout(reconnectTimeoutRef.current);
      reconnectTimeoutRef.current = null;
    }
    
    remoteCandidatesQueueRef.current = [];
    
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
      if (remoteAudioRef.current.parentNode) {
        remoteAudioRef.current.parentNode.removeChild(remoteAudioRef.current);
      }
      remoteAudioRef.current = null;
    }
    
    if (hangupSipCall) {
      hangupSipCall();
    }
  };

  useEffect(() => {
    if (!isP2PCallActive) return;
    
    const handleOffline = () => {
      console.warn("🌐 Agent browser went offline.");
      setP2PCallStatus('reconnecting (your internet unstable)');
      injectSystemMessage('WebRTC connection lost: reconnecting (your internet unstable)...');
      
      if (reconnectTimeoutRef.current) clearTimeout(reconnectTimeoutRef.current);
      reconnectTimeoutRef.current = setTimeout(() => {
        console.error("❌ Offline timeout exceeded. Closing call.");
        injectSystemMessage('Call was disconnected due to an error');
        stopP2PCall();
        if (activeSessionRef.current) {
          const sid = activeSessionRef.current.id;
          API.patch(`/chat/sessions/${sid}/transfer`, { status: 'completed' })
            .then(() => fetchAllPoolQueues())
            .catch(err => console.error(err));
        }
      }, 10000);
    };

    const handleOnline = () => {
      console.log("🌐 Agent browser went online.");
      if (peerConnectionRef.current && peerConnectionRef.current.iceConnectionState === 'connected') {
        setP2PCallStatus('connected');
        injectSystemMessage('WebRTC connection re-established.');
        if (reconnectTimeoutRef.current) {
          clearTimeout(reconnectTimeoutRef.current);
          reconnectTimeoutRef.current = null;
        }
      }
    };

    window.addEventListener('offline', handleOffline);
    window.addEventListener('online', handleOnline);

    return () => {
      window.removeEventListener('offline', handleOffline);
      window.removeEventListener('online', handleOnline);
    };
  }, [isP2PCallActive, injectSystemMessage, fetchAllPoolQueues, activeSessionRef]);

  const startP2PCall = async (sessionId) => {
    try {
      console.log('📞 Initiating WebRTC P2P Call for session:', sessionId);
      setP2PCallStatus('connecting');
      
      if (peerConnectionRef.current) {
        peerConnectionRef.current.close();
        peerConnectionRef.current = null;
      }

      const pc = new RTCPeerConnection({ iceServers: getIceServers() });
      peerConnectionRef.current = pc;

      const localStream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true }
      });
      localStreamRef.current = localStream;
      localStream.getTracks().forEach(track => pc.addTrack(track, localStream));

      pc.onicecandidate = (event) => {
        if (event.candidate && socketRef.current) {
          socketRef.current.emit('webrtc_signal', { sessionId, signal: { candidate: event.candidate } });
        }
      };

      pc.onconnectionstatechange = () => {
        console.log('📞 [WebRTC] Connection state:', pc.connectionState);
        if (pc.connectionState === 'connected') {
          console.log('%c📞 [WebRTC P2P] Call fully established!', 'color:#10b981;font-weight:bold;');
          setIsP2PCallActive(true);
          setP2PCallStatus('connected');
          injectSystemMessage('WebRTC voice call connected.');
          if (reconnectTimeoutRef.current) {
            clearTimeout(reconnectTimeoutRef.current);
            reconnectTimeoutRef.current = null;
          }
        } else if (pc.connectionState === 'failed') {
          console.error('❌ [WebRTC] Connection failed permanently.');
          if (reconnectTimeoutRef.current) {
            clearTimeout(reconnectTimeoutRef.current);
            reconnectTimeoutRef.current = null;
          }
          injectSystemMessage('Call was disconnected due to a network error.');
          stopP2PCall();
          if (activeSessionRef.current) {
            const sid = activeSessionRef.current.id;
            API.patch(`/chat/sessions/${sid}/transfer`, { status: 'completed' })
              .then(() => fetchAllPoolQueues())
              .catch(err => console.error(err));
          }
        }
      };

      pc.oniceconnectionstatechange = () => {
        console.log('📞 [WebRTC] ICE connection state:', pc.iceConnectionState);
        if (pc.iceConnectionState === 'disconnected') {
          const isLocalDisconnected = socketRef.current && !socketRef.current.connected;
          const statusText = isLocalDisconnected
            ? 'reconnecting (your internet unstable)'
            : 'reconnecting (user internet unstable)';
          setP2PCallStatus(statusText);
          injectSystemMessage(`WebRTC connection lost: ${statusText}...`);
          
          if (reconnectTimeoutRef.current) clearTimeout(reconnectTimeoutRef.current);
          reconnectTimeoutRef.current = setTimeout(() => {
            if (pc.iceConnectionState === 'disconnected' || pc.iceConnectionState === 'failed') {
              console.error('❌ WebRTC: Reconnection timed out.');
              injectSystemMessage('Call was disconnected due to an error.');
              stopP2PCall();
              if (activeSessionRef.current) {
                const sid = activeSessionRef.current.id;
                API.patch(`/chat/sessions/${sid}/transfer`, { status: 'completed' })
                  .then(() => fetchAllPoolQueues())
                  .catch(err => console.error(err));
              }
            }
          }, 10000);
        } else if (pc.iceConnectionState === 'connected' || pc.iceConnectionState === 'completed') {
          if (reconnectTimeoutRef.current) {
            clearTimeout(reconnectTimeoutRef.current);
            reconnectTimeoutRef.current = null;
          }
        }
      };

      pc.ontrack = (event) => {
        console.log('%c📞 [WebRTC] Remote audio track received — piping customer audio.', 'color:#3b82f6;font-weight:bold;');
        if (audio) {
          audio.silence();
          audio.stopListening();
          audio.setVoiceModeActive(false);
        }

        if (!remoteAudioRef.current) {
          const audioEl = document.createElement('audio');
          audioEl.autoplay   = true;
          audioEl.playsInline = true;
          audioEl.style.display = 'none';
          document.body.appendChild(audioEl);
          remoteAudioRef.current = audioEl;
        }
        remoteAudioRef.current.srcObject = event.streams[0];
      };

      const offer = await pc.createOffer();
      await pc.setLocalDescription(offer);

      if (socketRef.current) {
        socketRef.current.emit('webrtc_signal', { sessionId, signal: { offer } });
      }
    } catch (err) {
      console.error('❌ Failed to establish WebRTC P2P Call:', err);
      setP2PCallStatus('idle');
    }
  };

  const handleWebRTCSignal = async (signal) => {
    const pc = peerConnectionRef.current;
    if (!pc) return;
    try {
      if (signal.offer) {
        await pc.setRemoteDescription(new RTCSessionDescription(signal.offer));
        while (remoteCandidatesQueueRef.current.length > 0) {
          const candidate = remoteCandidatesQueueRef.current.shift();
          await pc.addIceCandidate(new RTCIceCandidate(candidate))
            .catch(e => console.warn('[WebRTC] Queued ICE candidate rejected:', e.message));
        }
        const answer = await pc.createAnswer();
        await pc.setLocalDescription(answer);
        if (socketRef.current && activeSessionRef.current) {
          socketRef.current.emit('webrtc_signal', {
            sessionId: activeSessionRef.current.id,
            signal: { answer }
          });
        }
      } else if (signal.answer) {
        await pc.setRemoteDescription(new RTCSessionDescription(signal.answer));
        while (remoteCandidatesQueueRef.current.length > 0) {
          const candidate = remoteCandidatesQueueRef.current.shift();
          await pc.addIceCandidate(new RTCIceCandidate(candidate))
            .catch(e => console.warn('[WebRTC] Queued ICE candidate rejected:', e.message));
        }
      } else if (signal.candidate) {
        if (pc.remoteDescription) {
          await pc.addIceCandidate(new RTCIceCandidate(signal.candidate))
            .catch(e => console.warn('[WebRTC] ICE candidate rejected:', e.message));
        } else {
          remoteCandidatesQueueRef.current.push(signal.candidate);
        }
      }
    } catch (err) {
      console.error('❌ Error handling WebRTC signal on Agent side:', err);
    }
  };

  return {
    isP2PCallActive,
    setIsP2PCallActive,
    p2pCallStatus,
    setP2PCallStatus,
    startP2PCall,
    stopP2PCall,
    handleWebRTCSignal,
    remoteAudioRef
  };
}
