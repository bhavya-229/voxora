import React from 'react';
import { RefreshCcw, Layers, MessageSquare } from 'lucide-react';

const s = {
  queue: { width: '280px', background: 'white', borderRight: '1px solid #e2e8f0', display: 'flex', flexDirection: 'column', flexShrink: 0 },
  queueHeader: { padding: '14px 16px', borderBottom: '1px solid #f1f5f9', display: 'flex', alignItems: 'center', justifyContent: 'space-between' },
  sessionCard: (active, finished) => ({
    padding: '12px', borderRadius: '12px', border: '1px solid',
    borderColor: finished ? '#e2e8f0' : active ? '#714B67' : '#e2e8f0',
    background: finished ? '#f8fafc' : 'white',
    cursor: finished ? 'not-allowed' : 'pointer',
    opacity: finished ? 0.6 : 1,
    marginBottom: '8px',
    boxShadow: active ? '0 2px 12px rgba(255,90,95,0.15)' : '0 1px 3px rgba(0,0,0,0.04)',
    transition: 'all 0.15s'
  }),
};

export default function QueuePanel({
  selectedPool,
  incomingSessions,
  activeSession,
  handleSelectSession,
  fetchAllPoolQueues
}) {
  return (
    <div style={s.queue}>
      <div style={s.queueHeader}>
        <div>
          <p style={{ fontSize: '11px', fontWeight: 800, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.08em', margin: 0 }}>
            {selectedPool ? selectedPool.name : 'Select a Pool'}
          </p>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
          <span style={{ fontSize: '10px', padding: '2px 8px', borderRadius: '999px', background: '#fef2f2', color: '#ef4444', fontWeight: 800, border: '1px solid #fecaca' }}>
            {incomingSessions.filter(s => !['completed', 'closed', 'agent_connected'].includes(s.status)).length} Waiting
          </span>
          {selectedPool && (
            <button onClick={fetchAllPoolQueues} style={{ padding: '4px', background: 'none', border: 'none', cursor: 'pointer', color: '#94a3b8' }}>
              <RefreshCcw size={12} />
            </button>
          )}
        </div>
      </div>

      <div style={{ flex: 1, overflowY: 'auto', padding: '12px' }}>
        {!selectedPool ? (
          <div style={{ textAlign: 'center', padding: '40px 16px', color: '#94a3b8' }}>
            <Layers size={28} style={{ margin: '0 auto 10px', color: '#e2e8f0' }} />
            <p style={{ fontSize: '12px', fontWeight: 700 }}>Select a pool from the sidebar</p>
          </div>
        ) : incomingSessions.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '40px 16px', color: '#94a3b8', border: '1px dashed #e2e8f0', borderRadius: '12px', marginTop: '8px' }}>
            <MessageSquare size={24} style={{ margin: '0 auto 8px', color: '#e2e8f0' }} />
            <p style={{ fontSize: '11px', fontWeight: 700 }}>Queue is clear</p>
            <p style={{ fontSize: '11px', marginTop: '4px' }}>No sessions waiting</p>
          </div>
        ) : (
          incomingSessions.map(session => {
            const finished = ['completed', 'closed', 'missed_call', 'voicemail'].includes(session.status);
            const isActive = activeSession?.id === session.id;
            const isMissed = session.status === 'missed_call';
            const isVoicemail = session.status === 'voicemail';
            return (
              <div
                key={session.id}
                onClick={() => handleSelectSession(session)}
                style={s.sessionCard(isActive, finished)}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '6px' }}>
                  <span style={{ fontSize: '11px', fontWeight: 800, color: '#1e293b', maxWidth: '140px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {session.userIdentifier || 'Guest'}
                  </span>
                  <span style={{
                    fontSize: '8px', fontWeight: 800, padding: '2px 6px', borderRadius: '4px', textTransform: 'uppercase', letterSpacing: '0.06em',
                    background: isVoicemail ? '#ede9fe' : isMissed ? '#fee2e2' : finished ? '#fef3c7' : session.status === 'agent_connected' ? '#dcfce7' : '#fff7ed',
                    color: isVoicemail ? '#6d28d9' : isMissed ? '#991b1b' : finished ? '#92400e' : session.status === 'agent_connected' ? '#166534' : '#9a3412',
                    border: `1px solid ${isVoicemail ? '#c4b5fd' : isMissed ? '#fca5a5' : finished ? '#fde68a' : session.status === 'agent_connected' ? '#bbf7d0' : '#fed7aa'}`
                  }}>
                    {isVoicemail ? '📨 Voicemail' : isMissed ? 'Missed' : finished ? 'Done' : session.status === 'agent_connected' ? 'Live' : 'Waiting'}
                  </span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span style={{ fontSize: '9px', color: '#94a3b8', fontFamily: 'monospace' }}>#{session.id.slice(0, 8)}</span>
                  <span style={{
                    fontSize: '8px', fontWeight: 800, padding: '1px 5px', borderRadius: '4px', textTransform: 'uppercase',
                    background: session.channel === 'voice' ? '#fce7f3' : '#ede9fe',
                    color: session.channel === 'voice' ? '#9d174d' : '#5b21b6',
                    border: session.channel === 'voice' ? '1px solid #fbcfe8' : '1px solid #ddd6fe'
                  }}>
                    {session.channel === 'voice' ? '📞 Call' : '💬 Chat'}
                  </span>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
