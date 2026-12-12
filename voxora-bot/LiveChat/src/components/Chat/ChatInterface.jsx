import React, { useEffect, useRef } from 'react';
import { Phone, Bot, AlertOctagon, UserCheck, Mic, MicOff } from 'lucide-react';
import InlineFeedback from '../InlineFeedback';

const s = {
  chat: { flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', background: '#f8fafc' },
  chatHeader: (isVoice) => ({
    padding: '14px 20px', borderBottom: '1px solid #e2e8f0',
    background: isVoice ? 'rgba(254,226,226,0.6)' : 'rgba(238,242,255,0.6)',
    display: 'flex', alignItems: 'center', justifyContent: 'space-between'
  }),
  msg: (role, isVoice) => ({
    maxWidth: '68%', padding: '10px 14px', borderRadius: '16px',
    fontSize: '12px', fontWeight: 500, lineHeight: 1.6,
    wordBreak: 'break-word', overflowWrap: 'break-word',
    background: role === 'user'
      ? (isVoice ? 'rgba(254,226,226,0.8)' : 'white')
      : role === 'bot' ? (isVoice ? '#ef4444' : '#6366f1')
        : 'transparent',
    color: ['bot'].includes(role) ? 'white' : role === 'system' ? '#64748b' : '#1e293b',
    border: role === 'user' ? '1px solid #e2e8f0' : 'none',
    boxShadow: role !== 'system' ? '0 1px 4px rgba(0,0,0,0.06)' : 'none'
  })
};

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
      <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
        {imageUrl && (
          <img
            src={imageUrl}
            alt="media"
            style={{ maxWidth: '100%', maxHeight: '200px', borderRadius: '8px', objectFit: 'cover' }}
          />
        )}
        {text && <div style={{ whiteSpace: 'pre-wrap' }}>{text}</div>}
        {buttons && buttons.length > 0 && (
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', marginTop: '4px' }}>
            {buttons.map((btn, idx) => {
              const label = typeof btn === 'string' ? btn : btn.label || btn.text || btn.title || JSON.stringify(btn);
              return (
                <span
                  key={idx}
                  style={{
                    padding: '4px 10px',
                    borderRadius: '8px',
                    fontSize: '11px',
                    fontWeight: 700,
                    background: role === 'bot' ? 'rgba(255, 255, 255, 0.22)' : 'rgba(99, 102, 241, 0.1)',
                    color: role === 'bot' ? '#ffffff' : '#4f46e5',
                    border: role === 'bot' ? '1px solid rgba(255, 255, 255, 0.35)' : '1px solid rgba(99, 102, 241, 0.2)',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '4px',
                    boxShadow: '0 1px 2px rgba(0,0,0,0.05)'
                  }}
                >
                  🔘 {label}
                </span>
              );
            })}
          </div>
        )}
        {!text && !imageUrl && (!buttons || buttons.length === 0) && (
          <div style={{ whiteSpace: 'pre-wrap' }}>
            {typeof content === 'string' ? content : JSON.stringify(parsed, null, 2)}
          </div>
        )}
      </div>
    );
  }

  return <div style={{ whiteSpace: 'pre-wrap' }}>{String(content)}</div>;
}

export default function ChatInterface({
  activeSession,
  isP2PCallActive,
  p2pCallStatus,
  handleEnd,
  handleTakeover,
  chatMessages,
  showFeedback,
  setShowFeedback,
  setFeedbackRating,
  hasSubmittedFeedback,
  setHasSubmittedFeedback,
  extractionEmail,
  setExtractionEmail,
  extractionLoading,
  setExtractionLoading,
  extractionDone,
  setExtractionDone,
  handleToggleAgentMicrophone,
  audio,
  speakerOn,
  setSpeakerOn,
  replyText,
  setReplyText,
  handleSend
}) {
  const chatEndRef = useRef(null);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [chatMessages]);

  return (
    <div style={s.chat}>
      {activeSession ? (
        <>
          {/* Chat Header */}
          <div style={s.chatHeader(activeSession.channel === 'voice')}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
              <div style={{
                width: '40px', height: '40px', borderRadius: '50%',
                background: activeSession.channel === 'voice' ? '#fecaca' : '#e0e7ff',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
              }}>
                {activeSession.channel === 'voice' ? <Phone size={18} color="#dc2626" /> : <Bot size={18} color="#6366f1" />}
              </div>
              <div>
                <h3 style={{ fontSize: '13px', fontWeight: 800, color: '#1e293b', margin: 0 }}>
                  {activeSession.userIdentifier || 'Customer Session'}
                </h3>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginTop: '2px' }}>
                  <span style={{
                    fontSize: '9px', fontWeight: 800, padding: '2px 7px', borderRadius: '4px', textTransform: 'uppercase',
                    background: activeSession.status === 'voicemail' ? '#ede9fe' : activeSession.status === 'missed_call' ? '#fee2e2' : activeSession.status === 'completed' ? '#fef3c7' : activeSession.status === 'agent_connected' ? '#dcfce7' : '#fff7ed',
                    color: activeSession.status === 'voicemail' ? '#6d28d9' : activeSession.status === 'missed_call' ? '#991b1b' : activeSession.status === 'completed' ? '#92400e' : activeSession.status === 'agent_connected' ? '#166534' : '#9a3412',
                    border: activeSession.status === 'voicemail' ? '1px solid #c4b5fd' : activeSession.status === 'missed_call' ? '1px solid #fca5a5' : activeSession.status === 'completed' ? '1px solid #fde68a' : activeSession.status === 'agent_connected' ? '1px solid #bbf7d0' : '1px solid #fed7aa'
                  }}>
                    {activeSession.status === 'voicemail' ? '📨 VOICEMAIL' : activeSession.status === 'missed_call' ? 'MISSED CALL' : activeSession.status?.toUpperCase()}
                  </span>
                  {activeSession.channel === 'voice' && activeSession.status === 'agent_connected' && (
                    <span style={{
                      fontSize: '9px', fontWeight: 800, padding: '2px 7px', borderRadius: '4px', textTransform: 'uppercase',
                      background: isP2PCallActive ? '#dcfce7' : '#fee2e2',
                      color: isP2PCallActive ? '#15803d' : '#b91c1c',
                      border: isP2PCallActive ? '1px solid #bbf7d0' : '1px solid #fecaca',
                    }}>
                      {isP2PCallActive && !p2pCallStatus.startsWith('reconnecting') ? '📞 P2P Call Connected' : `📞 P2P Call: ${p2pCallStatus.toUpperCase()}`}
                    </span>
                  )}
                  <span style={{ fontSize: '9px', color: '#94a3b8', fontFamily: 'monospace' }}>#{activeSession.id.slice(0, 8)}</span>
                </div>
              </div>
            </div>
            <div style={{ display: 'flex', gap: '8px' }}>
              {activeSession.status === 'agent_connected' && (
                <button onClick={handleEnd} style={{ display: 'flex', alignItems: 'center', gap: '6px', padding: '8px 14px', background: '#ef4444', color: 'white', border: 'none', borderRadius: '10px', fontSize: '11px', fontWeight: 800, cursor: 'pointer', fontFamily: 'inherit' }}>
                  <AlertOctagon size={12} /> End
                </button>
              )}
              {activeSession.status === 'voicemail' && (
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px', padding: '8px 14px', background: '#ede9fe', color: '#6d28d9', border: '1px solid #c4b5fd', borderRadius: '10px', fontSize: '11px', fontWeight: 800, fontFamily: 'inherit' }}>
                  📨 Voicemail Recording
                </div>
              )}
              {!['agent_connected', 'completed', 'closed', 'missed_call', 'voicemail'].includes(activeSession.status) && (
                <button onClick={handleTakeover} style={{ display: 'flex', alignItems: 'center', gap: '6px', padding: '8px 14px', background: '#1e293b', color: 'white', border: 'none', borderRadius: '10px', fontSize: '11px', fontWeight: 800, cursor: 'pointer', fontFamily: 'inherit' }}>
                  <UserCheck size={12} /> Intercept
                </button>
              )}
            </div>
          </div>

          {/* Voicemail Info Banner */}
          {activeSession.status === 'voicemail' && (
            <div style={{
              padding: '14px 20px', background: 'linear-gradient(135deg, #ede9fe, #f5f3ff)',
              borderBottom: '1px solid #c4b5fd', display: 'flex', flexDirection: 'column', gap: '10px'
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
                <span style={{ fontSize: '18px' }}>📨</span>
                <div style={{ flex: 1 }}>
                  <p style={{ fontSize: '11px', fontWeight: 800, color: '#4c1d95', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: '2px', marginTop: 0 }}>
                    Voicemail Recording
                  </p>
                  {activeSession.extractedEmail && (
                    <p style={{ fontSize: '11px', color: '#6d28d9', fontWeight: 600, margin: 0 }}>
                      ✉️ Email: <span style={{ fontWeight: 800 }}>{activeSession.extractedEmail}</span>
                    </p>
                  )}
                  {activeSession.recordingDuration && (
                    <p style={{ fontSize: '10px', color: '#7c3aed', fontWeight: 600, marginTop: '1px', marginBottom: 0 }}>
                      Duration: {Math.floor(activeSession.recordingDuration / 60)}:{String(Math.floor(activeSession.recordingDuration % 60)).padStart(2, '0')}
                    </p>
                  )}
                </div>
              </div>
              {activeSession.recordingUrl && (
                <audio
                  controls
                  src={(() => {
                    const path = activeSession.recordingUrl;
                    if (path.startsWith('http://') || path.startsWith('https://')) return path;
                    const apiBase = import.meta.env.VITE_API_BASE_URL || 'localhost:3001';
                    const isDev = apiBase.includes('localhost') || apiBase.includes('127.0.0.1');
                    const protocol = window.location.protocol.startsWith('https') ? 'https' : 'http';
                    const base = isDev 
                      ? `${protocol}://${apiBase}` 
                      : (apiBase.startsWith('http') ? apiBase : `${protocol}://${apiBase}`);
                    const cleanBase = base.endsWith('/') ? base.slice(0, -1) : base;
                    const cleanPath = path.startsWith('/') ? path : '/' + path;
                    return cleanBase + cleanPath;
                  })()}
                  style={{ width: '100%', height: '36px', borderRadius: '8px' }}
                />
              )}
            </div>
          )}

          {/* Messages */}
          <div style={{ flex: 1, overflowY: 'auto', padding: '20px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
            {chatMessages.map((msg, i) => {
              if (msg.role === 'system') {
                return (
                  <div key={i} style={{ textAlign: 'center' }}>
                    <span style={{ fontSize: '9px', fontWeight: 800, fontFamily: 'monospace', padding: '3px 10px', borderRadius: '6px', background: '#f1f5f9', color: '#64748b', border: '1px dashed #e2e8f0', textTransform: 'uppercase', letterSpacing: '0.06em' }}>
                      {msg.content}
                    </span>
                  </div>
                );
              }
              const isUser = msg.role === 'user';
              return (
                <div key={i} style={{ display: 'flex', flexDirection: 'column', alignItems: isUser ? 'flex-start' : 'flex-end' }}>
                  <div style={s.msg(msg.role, activeSession.channel === 'voice')}>
                    <MessageContent content={msg.content} role={msg.role} />
                  </div>
                  <span style={{ fontSize: '9px', fontFamily: 'monospace', color: '#94a3b8', marginTop: '4px', padding: '0 4px' }}>
                    {new Date(msg.sent_at || Date.now()).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </span>
                </div>
              );
            })}
            <div ref={chatEndRef} />
          </div>

          {/* Input Panel */}
          {showFeedback ? (
            <InlineFeedback
              sessionId={activeSession?.id}
              onClose={() => setShowFeedback(false)}
              onRatingSubmit={(rating) => setFeedbackRating(rating)}
              hasSubmittedFeedback={hasSubmittedFeedback}
              setHasSubmittedFeedback={setHasSubmittedFeedback}
              extractionEmail={extractionEmail}
              setExtractionEmail={setExtractionEmail}
              extractionLoading={extractionLoading}
              setExtractionLoading={setExtractionLoading}
              extractionDone={extractionDone}
              setExtractionDone={setExtractionDone}
            />
          ) : (
            <div style={{ padding: '14px', borderTop: '1px solid #e2e8f0', background: 'white', display: 'flex', gap: '8px', alignItems: 'center' }}>
              {activeSession?.channel === 'voice' && (
                <>
                  <button
                    type="button"
                    onClick={handleToggleAgentMicrophone}
                    disabled={activeSession.status !== 'agent_connected'}
                    style={{
                      width: '42px', height: '42px', borderRadius: '10px',
                      display: 'flex', alignItems: 'center', justifyContent: 'center',
                      border: '1px solid #e2e8f0', cursor: 'pointer',
                      background: audio.voiceModeActive ? '#ef4444' : '#f1f5f9',
                      color: audio.voiceModeActive ? 'white' : '#64748b',
                      transition: 'all 0.15s',
                      boxShadow: audio.voiceModeActive ? '0 0 12px rgba(239, 68, 68, 0.4)' : 'none'
                    }}
                    title={audio.voiceModeActive ? "Mute Microphone" : "Unmute Microphone"}
                  >
                    {audio.voiceModeActive ? <Mic size={16} /> : <MicOff size={16} style={{ opacity: 0.6 }} />}
                  </button>
                  <button
                    type="button"
                    onClick={() => setSpeakerOn(prev => !prev)}
                    disabled={activeSession.status !== 'agent_connected'}
                    style={{
                      width: '42px', height: '42px', borderRadius: '10px',
                      display: 'flex', alignItems: 'center', justifyContent: 'center',
                      border: '1px solid #e2e8f0', cursor: 'pointer',
                      background: speakerOn ? '#6366f1' : '#f1f5f9',
                      color: speakerOn ? 'white' : '#64748b',
                      transition: 'all 0.15s',
                      boxShadow: speakerOn ? '0 0 12px rgba(99, 102, 241, 0.4)' : 'none'
                    }}
                    title={speakerOn ? "Mute Speaker" : "Unmute Speaker"}
                  >
                    {speakerOn ? (
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                        <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"></polygon>
                        <path d="M19.07 4.93a10 10 0 0 1 0 14.14M15.54 8.46a5 5 0 0 1 0 7.07"></path>
                      </svg>
                    ) : (
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" style={{ opacity: 0.6 }}>
                        <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"></polygon>
                        <line x1="23" y1="9" x2="17" y2="15"></line>
                        <line x1="17" y1="9" x2="23" y2="15"></line>
                      </svg>
                    )}
                  </button>
                </>
              )}
              <input
                type="text"
                value={replyText}
                onChange={e => setReplyText(e.target.value)}
                onKeyDown={e => e.key === 'Enter' && handleSend()}
                disabled={activeSession.status !== 'agent_connected'}
                placeholder={
                  activeSession.status === 'voicemail' ? 'Voicemail — read-only transcript.'
                    : activeSession.status === 'missed_call' ? 'Call unanswered / missed.'
                      : activeSession.status === 'completed' ? 'Session closed.'
                        : activeSession.status !== 'agent_connected' ? 'Click Intercept to join...'
                          : audio.voiceModeActive ? 'Voice capture streaming live...'
                            : 'Type your response...'
                }
                style={{
                  flex: 1, padding: '10px 14px', borderRadius: '10px',
                  border: '1px solid #e2e8f0', background: '#f8fafc',
                  fontSize: '16px', fontWeight: 600, color: '#1e293b',
                  outline: 'none', fontFamily: 'inherit',
                  opacity: activeSession.status !== 'agent_connected' ? 0.5 : 1
                }}
              />
              <button
                onClick={handleSend}
                disabled={activeSession.status !== 'agent_connected' || !replyText.trim()}
                style={{
                  padding: '10px 20px', borderRadius: '10px',
                  background: activeSession.status !== 'agent_connected' || !replyText.trim() ? '#cbd5e1' : '#1e293b',
                  color: 'white', border: 'none', fontWeight: 700, fontSize: '13px',
                  cursor: activeSession.status !== 'agent_connected' || !replyText.trim() ? 'not-allowed' : 'pointer',
                  transition: 'background 0.2s', fontFamily: 'inherit'
                }}
              >
                Send
              </button>
            </div>
          )}
        </>
      ) : (
        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', color: '#94a3b8' }}>
          <img
            src="https://cdn-icons-png.flaticon.com/512/3237/3237472.png"
            alt="Select Session"
            style={{ width: '80px', opacity: 0.2, marginBottom: '20px', filter: 'grayscale(100%)' }}
          />
          <h2 style={{ fontSize: '18px', fontWeight: 800, color: '#cbd5e1', margin: 0 }}>No Session Selected</h2>
          <p style={{ fontSize: '13px', fontWeight: 500, marginTop: '8px' }}>Select a chat or call from the queue to start assisting.</p>
        </div>
      )}
    </div>
  );
}
