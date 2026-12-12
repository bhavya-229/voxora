import { useEffect } from 'react';
import { io } from 'socket.io-client';

const protocol = window.location.protocol.startsWith('https') ? 'https' : 'http';

const getWSUrl = () => {
  if (import.meta.env.VITE_WS_URL) {
    return import.meta.env.VITE_WS_URL.replace(/^https?:/, protocol + ':');
  }
  const host = window.location.hostname;
  if (host === 'localhost' || host === '127.0.0.1' || host.startsWith('192.168.') || host.startsWith('10.') || host.startsWith('172.')) {
    return `${protocol}://${host}:3002`;
  }
  const apiBase = import.meta.env.VITE_API_BASE_URL || host;
  return `${protocol}://${apiBase}`;
};

export function useChatSocket({
  socketRef,
  activeSessionRef,
  staffUserRef,
  setChatMessages,
  playMessageBeep,
  showWarning,
  setActiveSession,
  audio,
  fetchAllPoolQueues,
  setShowFeedback,
  handleWebRTCSignal,
  stopRinger,
  stopP2PCall
}) {
  useEffect(() => {
    socketRef.current = io(getWSUrl(), { withCredentials: true, transports: ['websocket', 'polling'] });

    socketRef.current.on('incoming_chat_message', (msg) => {
      const cur = activeSessionRef.current;
      if (!cur) return;
      if (!msg.sessionId || String(msg.sessionId).toLowerCase() === String(cur.id).toLowerCase()) {
        const role = msg.role || msg.from || 'user';
        setChatMessages(prev => [...prev, { role, content: msg.content, sent_at: msg.sent_at || new Date().toISOString() }]);

        const isClientMsg = role === 'user' || role === 'client' || role === 'customer';
        if (isClientMsg && playMessageBeep) {
          playMessageBeep();
        }
      }
    });

    socketRef.current.on('agent_assigned', ({ sessionId, assignedStaffId }) => {
      const cur = activeSessionRef.current;
      const me = staffUserRef.current;
      if (cur && String(sessionId).toLowerCase() === String(cur.id).toLowerCase()) {
        if (me && assignedStaffId && String(assignedStaffId) !== String(me.id)) {
          showWarning("This session has been taken over by another agent.", "Session Taken Over");
          setActiveSession(null);
          setChatMessages([]);
          if (audio) {
            audio.silence();
            audio.stopListening();
            audio.setVoiceModeActive(false);
          }
          fetchAllPoolQueues();
        }
      }
    });

    socketRef.current.on('session_terminated', ({ sessionId }) => {
      const cur = activeSessionRef.current;
      if (cur && String(sessionId).toLowerCase() === String(cur.id).toLowerCase()) {
        setChatMessages(prev => [...prev, { role: 'system', content: '🚨 The customer has left the session.', sent_at: new Date().toISOString() }]);
        setActiveSession(prev => prev ? { ...prev, status: 'completed' } : null);
        setShowFeedback(true);
      }
      fetchAllPoolQueues();
    });

    socketRef.current.on('new_session_awaiting', ({ sessionId, poolId, channel }) => {
      console.log(`📥 New session awaiting agent: ${sessionId} (pool: ${poolId}, channel: ${channel})`);
      fetchAllPoolQueues();
    });

    socketRef.current.on('session_queue_updated', ({ sessionId, status }) => {
      console.log(`🔄 Session queue updated: ${sessionId} → ${status}`);
      fetchAllPoolQueues();
    });

    socketRef.current.on('webrtc_signal', ({ signal }) => {
      if (handleWebRTCSignal) {
        handleWebRTCSignal(signal);
      }
    });

    return () => {
      if (socketRef.current) socketRef.current.disconnect();
      if (stopRinger) stopRinger();
      if (stopP2PCall) stopP2PCall();
    };
  }, []);
}
