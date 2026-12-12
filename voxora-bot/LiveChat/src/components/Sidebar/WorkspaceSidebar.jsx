import React from 'react';
import { Headphones, LogOut, Phone, Layers, ChevronRight, AlertOctagon } from 'lucide-react';

const s = {
  sidebar: { width: '260px', background: 'white', borderRight: '1px solid #e2e8f0', display: 'flex', flexDirection: 'column', flexShrink: 0 },
  sidebarHeader: { padding: '16px', borderBottom: '1px solid #f1f5f9', display: 'flex', alignItems: 'center', gap: '10px' },
  logoBox: { width: '36px', height: '36px', borderRadius: '10px', background: 'linear-gradient(135deg, #714B67, #e0484d)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 },
  logoText: { fontSize: '14px', fontWeight: 900, color: '#1e293b', lineHeight: 1 },
  logoSub: { fontSize: '10px', color: '#94a3b8', fontWeight: 600, marginTop: '2px' },
  sidebarSection: { padding: '16px', flex: 1, overflowY: 'auto' },
  sectionLabel: { fontSize: '9px', fontWeight: 800, color: '#94a3b8', letterSpacing: '0.12em', textTransform: 'uppercase', marginBottom: '8px', display: 'block' },
  poolBtn: (active) => ({
    display: 'flex', alignItems: 'center', justifyContent: 'space-between',
    width: '100%', padding: '10px 12px', borderRadius: '10px', border: 'none',
    cursor: 'pointer', transition: 'all 0.15s',
    background: active ? '#714B67' : '#f8fafc',
    color: active ? 'white' : '#475569',
    fontWeight: 700, fontSize: '12px',
    marginBottom: '4px', textAlign: 'left', fontFamily: 'inherit',
    boxShadow: active ? '0 4px 12px rgba(255,90,95,0.3)' : 'none'
  }),
  sidebarFooter: { padding: '12px 16px', borderTop: '1px solid #f1f5f9' },
};

export default function WorkspaceSidebar({
  staffUser,
  sipRegistered,
  isConnectingSIP,
  connectToSIP,
  assignedPools,
  poolsQueues,
  selectedPool,
  handleSelectPool,
  handleLogout
}) {
  return (
    <aside style={s.sidebar}>
      <div style={s.sidebarHeader}>
        <div style={s.logoBox}>
          <Headphones size={18} color="white" />
        </div>
        <div>
          <div style={s.logoText}>Live<span style={{ color: '#714B67' }}>Chat</span></div>
          <div style={s.logoSub}>Support Desk</div>
        </div>
      </div>

      <div style={s.sidebarSection}>
        {/* Staff info */}
        <div style={{ padding: '10px 12px', background: '#f8fafc', borderRadius: '10px', marginBottom: '16px', border: '1px solid #e2e8f0' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <div style={{ width: '30px', height: '30px', borderRadius: '8px', background: 'linear-gradient(135deg, #334155, #0f172a)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'white', fontWeight: 900, fontSize: '12px' }}>
              {(staffUser?.displayName || staffUser?.username || 'S').charAt(0).toUpperCase()}
            </div>
            <div>
              <p style={{ fontSize: '12px', fontWeight: 700, color: '#1e293b', margin: 0 }}>{staffUser?.displayName || staffUser?.username}</p>
              <p style={{ fontSize: '10px', color: '#94a3b8', fontWeight: 600, margin: 0 }}>Support Agent</p>
            </div>
          </div>
        </div>
        
        {/* SIP Telephony Status Panel */}
        <div style={{ padding: '10px 12px', background: '#f0fdf4', borderRadius: '10px', marginBottom: '16px', border: '1px solid #bbf7d0', display: 'flex', flexDirection: 'column', gap: '6px' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
              <Phone size={14} style={{ color: sipRegistered ? '#16a34a' : '#64748b' }} />
              <span style={{ fontSize: '11px', fontWeight: 700, color: '#1e293b' }}>SIP VoIP (Ext)</span>
            </div>
            <span style={{
              width: '8px', height: '8px', borderRadius: '50%',
              background: sipRegistered ? '#22c55e' : (isConnectingSIP ? '#eab308' : '#ef4444'),
              boxShadow: sipRegistered ? '0 0 6px #22c55e' : 'none'
            }} />
          </div>
          <p style={{ fontSize: '10px', color: '#475569', margin: 0 }}>
            Status: <strong>{sipRegistered ? 'Registered (Online)' : (isConnectingSIP ? 'Connecting SIP...' : 'Offline')}</strong>
          </p>
          {!sipRegistered && (
            <button
              onClick={connectToSIP}
              style={{
                padding: '4px 8px', borderRadius: '6px', border: 'none', background: '#16a34a',
                color: 'white', fontSize: '10px', fontWeight: 700, cursor: 'pointer', textAlign: 'center'
              }}
            >
              Go Online
            </button>
          )}
        </div>

        <span style={s.sectionLabel}>My Pools</span>
        {assignedPools.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '24px 8px', color: '#94a3b8', fontSize: '12px', fontWeight: 600 }}>
            <Layers size={24} style={{ margin: '0 auto 8px', color: '#cbd5e1' }} />
            No pools assigned.<br />Contact your admin.
          </div>
        ) : (
          <>
            {assignedPools.map(pool => {
              const sessions = poolsQueues[pool.id] || [];
              const waitingSessions = sessions.filter(s => !['completed', 'closed', 'agent_connected', 'missed_call', 'voicemail'].includes(s.status));
              const waitingCount = waitingSessions.length;
              const hasVoice = waitingSessions.some(s => s.channel === 'voice');

              return (
                <button
                  key={pool.id}
                  onClick={() => handleSelectPool(pool)}
                  style={s.poolBtn(selectedPool?.id === pool.id)}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flex: 1, overflow: 'hidden' }}>
                    <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{pool.name}</span>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                    {waitingCount > 0 && (
                      <span style={{
                        width: '18px', height: '18px', borderRadius: '50%',
                        background: hasVoice ? '#ef4444' : '#6366f1',
                        color: 'white', display: 'flex', alignItems: 'center',
                        justifyContent: 'center', fontSize: '9px', fontWeight: 800,
                        boxShadow: hasVoice ? '0 0 8px rgba(239, 68, 68, 0.6)' : '0 0 8px rgba(99, 102, 241, 0.6)',
                      }}>
                        {waitingCount}
                      </span>
                    )}
                    <ChevronRight size={12} style={{ opacity: 0.6 }} />
                  </div>
                </button>
              );
            })}

            {/* Virtual Missed Chats/Calls Pool */}
            {(() => {
              let totalMissedCount = 0;
              Object.values(poolsQueues).forEach(sessions => {
                totalMissedCount += sessions.filter(s => s.status === 'missed_call').length;
              });

              return (
                <button
                  onClick={() => handleSelectPool({ id: 'missed_calls', name: 'Missed Chats/Calls' })}
                  style={s.poolBtn(selectedPool?.id === 'missed_calls')}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flex: 1, overflow: 'hidden' }}>
                    <AlertOctagon size={14} style={{ color: '#f59e0b', flexShrink: 0 }} />
                    <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', color: '#f59e0b', fontWeight: 700 }}>Missed Chats/Calls</span>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                    {totalMissedCount > 0 && (
                      <span style={{
                        width: '18px', height: '18px', borderRadius: '50%',
                        background: '#f59e0b',
                        color: 'white', display: 'flex', alignItems: 'center',
                        justifyContent: 'center', fontSize: '9px', fontWeight: 800,
                        boxShadow: '0 0 8px rgba(245, 158, 11, 0.6)',
                      }}>
                        {totalMissedCount}
                      </span>
                    )}
                    <ChevronRight size={12} style={{ opacity: 0.6 }} />
                  </div>
                </button>
              );
            })()}

            {/* Virtual Voicemails Pool */}
            {(() => {
              const uniqueVoicemails = new Set();
              Object.values(poolsQueues).forEach(sessions => {
                sessions.filter(s => s.status === 'voicemail').forEach(s => uniqueVoicemails.add(s.id));
              });
              const totalVoicemailCount = uniqueVoicemails.size;

              return (
                <button
                  onClick={() => handleSelectPool({ id: 'voicemails', name: 'Voicemails' })}
                  style={s.poolBtn(selectedPool?.id === 'voicemails')}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flex: 1, overflow: 'hidden' }}>
                    <span style={{ fontSize: '14px', flexShrink: 0 }}>📨</span>
                    <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', color: '#8b5cf6', fontWeight: 700 }}>Voicemails</span>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                    {totalVoicemailCount > 0 && (
                      <span style={{
                        width: '18px', height: '18px', borderRadius: '50%',
                        background: '#8b5cf6',
                        color: 'white', display: 'flex', alignItems: 'center',
                        justifyContent: 'center', fontSize: '9px', fontWeight: 800,
                        boxShadow: '0 0 8px rgba(139, 92, 246, 0.6)',
                      }}>
                        {totalVoicemailCount}
                      </span>
                    )}
                    <ChevronRight size={12} style={{ opacity: 0.6 }} />
                  </div>
                </button>
              );
            })()}
          </>
        )}
      </div>

      <div style={s.sidebarFooter}>
        <button
          onClick={handleLogout}
          style={{ display: 'flex', alignItems: 'center', gap: '8px', width: '100%', padding: '8px 10px', background: 'none', border: '1px solid #e2e8f0', borderRadius: '10px', color: '#64748b', fontSize: '12px', fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit', transition: 'all 0.15s' }}
          onMouseEnter={e => { e.currentTarget.style.background = '#fef2f2'; e.currentTarget.style.borderColor = '#fecaca'; e.currentTarget.style.color = '#ef4444'; }}
          onMouseLeave={e => { e.currentTarget.style.background = 'none'; e.currentTarget.style.borderColor = '#e2e8f0'; e.currentTarget.style.color = '#64748b'; }}
        >
          <LogOut size={13} /> Sign Out
        </button>
      </div>
    </aside>
  );
}
