import { showAlert, showSuccess, showError, showWarning, showConfirm } from '../../../utils/alertHelper';
import React from 'react';
import { 
  MessageSquare, Sparkles, Terminal, ClipboardList, HelpCircle, 
  Plus, RefreshCw, Send, Bot, ArrowUpRight, Check, Save, Search, 
  Trash2, Clipboard, Star, Loader2
} from 'lucide-react';
import API from '../../../utils/apiClient';
import { inputCls } from '../common/constants';

export default function ActivityTab({
  selectedSessionId,
  setSelectedSessionId,
  sessionsList,
  setSessionsList,
  sessionMessages,
  setSessionMessages,
  loadingSessions,
  activeActivitySubTab,
  setActiveActivitySubTab,
  chatInputText,
  setChatInputText,
  handleSendChatMessage,
  handleCreateDemoSession,
  copyToClipboard,
  copiedText,
  apiLogSearchQuery,
  setApiLogSearchQuery,
  auditLogs,
  currentGroup,
  targetAgentId,
  activeGroupId
}) {
  
  const [agentAssistData, setAgentAssistData] = React.useState(null);
  const [loadingAssist, setLoadingAssist] = React.useState(false);

  React.useEffect(() => {
    if (activeActivitySubTab === 'Agent Assist' && selectedSessionId) {
      if (sessionMessages.length > 0) {
        setLoadingAssist(true);
        API.post(`/chat/sessions/${selectedSessionId}/agent-assist`)
          .then(res => {
            if (res.data?.success) {
              setAgentAssistData(res.data.assistData);
            }
          })
          .catch(err => console.error("Failed to fetch assist:", err))
          .finally(() => setLoadingAssist(false));
      }
    } else {
      setAgentAssistData(null);
    }
  }, [activeActivitySubTab, selectedSessionId, sessionMessages.length]);
  
  const activeSession = sessionsList.find(s => s.id === selectedSessionId);
  const isSessionEnded = activeSession?.ended_at || sessionMessages[sessionMessages.length - 1]?.content?.includes("ended") || sessionMessages[sessionMessages.length - 1]?.content?.includes("This conversation has ended");

  const [channelFilter, setChannelFilter] = React.useState('all');
  const [statusFilter, setStatusFilter] = React.useState('all'); // 'all' | 'missed' | 'ended' | 'active'
  
  const tempFilteredSessions = sessionsList.filter(s => {
    if (channelFilter === 'all') return true;
    return s.channel === channelFilter;
  });

  const filteredSessionsList = tempFilteredSessions.filter(s => {
    if (statusFilter === 'all') return true;
    if (statusFilter === 'missed') return s.status === 'missed_call';
    if (statusFilter === 'ended') return s.ended_at && s.status !== 'missed_call';
    if (statusFilter === 'active') return !s.ended_at && s.status !== 'missed_call';
    return true;
  });

  const allApiExecutions = [];
  
  sessionsList.forEach(s => {
    if (s.variables_snapshot?._api_logs) {
      try {
        const logs = typeof s.variables_snapshot._api_logs === 'string'
          ? JSON.parse(s.variables_snapshot._api_logs)
          : s.variables_snapshot._api_logs;
          
        if (Array.isArray(logs)) {
          logs.forEach(log => {
            allApiExecutions.push({
              ...log,
              sessionId: s.id,
              sessionUser: s.user_identifier || `User ${s.id.slice(0, 8)}`
            });
          });
        }
      } catch (e) {
        console.error("Failed to parse session api logs:", e);
      }
    }
  });

  allApiExecutions.sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));

  const filteredApiExecutions = allApiExecutions.filter(e => 
    (e.nodeName || '').toLowerCase().includes(apiLogSearchQuery.toLowerCase()) ||
    (e.url || '').toLowerCase().includes(apiLogSearchQuery.toLowerCase())
  );

  const totalCalls = allApiExecutions.length;
  const successCalls = allApiExecutions.filter(e => e.statusCode >= 200 && e.statusCode < 300).length;
  const successRate = totalCalls > 0 ? `${Math.round((successCalls / totalCalls) * 100)}%` : '0%';
  const avgLatency = totalCalls > 0 
    ? `${Math.round(allApiExecutions.reduce((sum, e) => sum + parseInt(e.latency || '0', 10), 0) / totalCalls)} ms`
    : '0 ms';

  const displayAuditLogs = auditLogs.length > 0 ? auditLogs : [
    {
      id: 'audit-fb-1',
      timestamp: new Date().toLocaleString(),
      user: 'makwan@livepos.com',
      action: 'Initialized Flow Workspace',
      details: 'The flow engine studio workspace was initialized with default start configurations.'
    }
  ];

  return (
    <div className="flex h-full w-full bg-slate-50 dark:bg-[#0b0f19] overflow-hidden font-sans">
      {/* Left Sidebar */}
      <div className="w-60 bg-white dark:bg-[#0f172a] border-r border-slate-200 dark:border-slate-800 flex flex-col h-full select-none text-left shrink-0">
        <div className="p-4 border-b border-slate-100 dark:border-slate-800/60">
          <h3 className="text-[10px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-widest">Activity & Logs</h3>
        </div>
        <div className="flex-1 py-4 space-y-1 px-3">
          {[
            { id: 'User Sessions', label: 'User Sessions', icon: MessageSquare },
            { id: 'Agent Assist', label: 'Agent Assist', icon: Sparkles },
            { id: 'API Log', label: 'API Logs', icon: Terminal },
            { id: 'Audit Trail', label: 'Audit Trails', icon: ClipboardList }
          ].map(item => {
            const Icon = item.icon;
            const active = activeActivitySubTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setActiveActivitySubTab(item.id)}
                className={`w-full flex items-center gap-3 px-4 py-2.5 text-left transition-colors relative ${
                  active
                    ? 'bg-rose-50 text-[#714B67]'
                    : 'text-slate-700 hover:bg-slate-50'
                }`}
              >
                {active && (
                  <span className="absolute left-0 top-0 bottom-0 w-0.5 bg-[#714B67] rounded-r" />
                )}
                <Icon size={17} className="shrink-0" />
                <span className="text-sm font-medium flex-1">{item.label}</span>
              </button>
            );
          })}
        </div>
        <div className="p-4 border-t border-slate-100 dark:border-slate-800/60">
          <button className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs font-bold text-slate-500 dark:text-slate-450 hover:bg-slate-50 dark:hover:bg-slate-800 hover:text-slate-800 dark:hover:text-slate-200 transition-all">
            <HelpCircle size={16} className="text-slate-400" />
            <span>Activity Help</span>
          </button>
        </div>
      </div>

      {/* Sub-tab content area */}
      <div className="flex-1 overflow-hidden h-full flex flex-col">
        {activeActivitySubTab === 'User Sessions' && (
          <div className="flex-1 flex overflow-hidden h-full">
            {/* Left Inbox Pane */}
            <div className="w-72 bg-white dark:bg-[#0f172a] border-r border-slate-200 dark:border-slate-800 flex flex-col h-full select-none text-left shrink-0">
              <div className="p-4 border-b border-slate-100 dark:border-slate-800/60 flex items-center justify-between">
                <h4 className="text-xs font-bold text-slate-800 dark:text-slate-200 uppercase tracking-wider font-display">Conversations</h4>
              </div>
              <div className="px-4 py-2 border-b border-slate-100 dark:border-slate-800/60 flex gap-2">
                {['all', 'chat', 'voice'].map((filter) => (
                  <button
                    key={filter}
                    onClick={() => setChannelFilter(filter)}
                    className={`px-3 py-1 text-[10px] font-black rounded-lg uppercase tracking-wider border transition-all cursor-pointer ${
                      channelFilter === filter
                        ? 'bg-[#714B67] border-[#714B67] text-white'
                        : 'bg-slate-50 dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-100'
                    }`}
                  >
                    {filter}
                  </button>
                ))}
              </div>
              <div className="px-4 py-2 border-b border-slate-100 dark:border-slate-800/60 flex flex-wrap gap-1">
                {['all', 'active', 'ended', 'missed'].map((filter) => (
                  <button
                    key={filter}
                    onClick={() => setStatusFilter(filter)}
                    className={`px-2 py-0.5 text-[9px] font-bold rounded uppercase tracking-wider border transition-all cursor-pointer ${
                      statusFilter === filter
                        ? 'bg-[#714B67] border-[#714B67] text-white'
                        : 'bg-slate-50 dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-650 dark:text-slate-450 hover:bg-slate-105'
                    }`}
                  >
                    {filter}
                  </button>
                ))}
              </div>
              <div className="flex-1 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800/50">
                {loadingSessions ? (
                  <div className="p-6 text-center text-slate-400 dark:text-slate-500 text-xs">Loading sessions...</div>
                ) : filteredSessionsList.length === 0 ? (
                  <div className="p-8 text-center text-slate-400 dark:text-slate-550 text-xs italic">No simulation sessions found matching this filter.</div>
                ) : (
                  filteredSessionsList.map(session => {
                    const isActive = session.id === selectedSessionId;
                    return (
                      <div 
                        key={session.id} 
                        onClick={() => setSelectedSessionId(session.id)}
                        className={`p-3.5 cursor-pointer text-left transition-colors ${isActive ? 'bg-red-500/5 dark:bg-[#714B67]/5 border-l-4 border-[#714B67]' : 'hover:bg-slate-50 dark:hover:bg-slate-900/40'}`}
                      >
                        <div className="flex justify-between items-start">
                          <span className="text-xs font-bold text-slate-800 dark:text-slate-200 tracking-tight truncate max-w-[150px]">
                            {session.user_identifier || `User ${session.id.slice(0, 8)}`}
                          </span>
                          <span className="text-[9px] font-mono text-slate-400 dark:text-slate-500 font-semibold">
                            {new Date(session.started_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                          </span>
                        </div>
                        <p className="text-[10px] text-slate-500 dark:text-slate-450 font-semibold truncate mt-1 font-mono">ID: {session.id.slice(0, 12)}...</p>
                        <div className="flex items-center justify-between mt-2.5">
                          <span className="text-[9px] font-bold px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 border border-slate-200/40 dark:border-slate-700/40 text-slate-600 dark:text-slate-400 uppercase tracking-wide">
                            {session.channel}
                          </span>
                          <span className={`text-[9px] font-bold px-2 py-0.5 rounded-full ${
                            session.status === 'missed_call'
                              ? 'bg-rose-100 dark:bg-rose-950/20 border border-rose-200 dark:border-rose-900/50 text-rose-700 dark:text-rose-450'
                              : session.ended_at
                                ? 'bg-slate-100 dark:bg-slate-800 border border-slate-200/50 dark:border-slate-705 text-slate-400 dark:text-slate-500'
                                : 'bg-emerald-50 dark:bg-emerald-950/20 border border-emerald-100 dark:border-emerald-900/50 text-emerald-600 dark:text-emerald-400'
                          }`}>
                            {session.status === 'missed_call' ? 'Missed' : session.ended_at ? 'Ended' : 'Active'}
                          </span>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>

            {/* Middle Chat Panel */}
            <div className="flex-1 flex flex-col bg-slate-50 dark:bg-[#0b0f19] border-r border-slate-200 dark:border-slate-800 h-full">
              {selectedSessionId ? (
                <>
                  <div className="px-5 py-3.5 bg-white dark:bg-[#0f172a] border-b border-slate-200/80 dark:border-slate-800 flex items-center justify-between">
                    <div className="text-left">
                      <h4 className="text-xs font-bold text-slate-800 dark:text-slate-200">Transcript for {activeSession?.user_identifier || `Session ${selectedSessionId.slice(0, 8)}`}</h4>
                      <p className="text-[9px] text-slate-400 dark:text-slate-550 font-mono mt-0.5">{selectedSessionId}</p>
                    </div>
                    <button 
                      onClick={async () => {
                        const res = await API.get(`/chat/sessions/${selectedSessionId}/messages`);
                        if (Array.isArray(res.data)) setSessionMessages(res.data);
                      }}
                      className="p-1.5 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg text-slate-400 dark:text-slate-500 hover:text-slate-600 dark:hover:text-slate-300 transition-colors cursor-pointer"
                    >
                      <RefreshCw size={14} />
                    </button>
                  </div>

                  {/* Messages Feed */}
                  <div className="flex-1 p-5 overflow-y-auto space-y-3.5 flex flex-col bg-slate-50 dark:bg-[#0b0f19]">
                    {sessionMessages.length === 0 ? (
                      <div className="my-auto text-center text-slate-400 dark:text-slate-500 text-xs italic">Send a message below or trigger the simulator to start the conversation transcript feed.</div>
                    ) : (
                      sessionMessages.map((msg, index) => {
                        const isUser = msg.role === 'user';
                        return (
                          <div key={msg.id || index} className={`flex flex-col max-w-[75%] ${isUser ? 'ml-auto items-end' : 'mr-auto items-start'}`}>
                            <div className={`px-4 py-2.5 rounded-2xl text-xs font-semibold leading-relaxed text-left break-all whitespace-pre-wrap ${
                              isUser ? 'bg-[#714B67] text-white shadow-sm font-sans' : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200 shadow-sm font-sans'
                            }`}>
                              {msg.content}
                            </div>
                            <span className="text-[8px] font-mono text-slate-400 dark:text-slate-550 mt-1 px-1">
                              {new Date(msg.sent_at || Date.now()).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
                            </span>
                          </div>
                        );
                      })
                    )}
                  </div>

                  {/* Bottom Chat Input */}
                  <div className="p-3 bg-white dark:bg-[#0f172a] border-t border-slate-200 dark:border-slate-800 flex-shrink-0">
                    {isSessionEnded ? (
                      <div className="p-2.5 border border-slate-200 dark:border-slate-805 bg-slate-50 dark:bg-slate-900 text-center rounded-xl text-slate-400 dark:text-slate-500 text-[10px] font-bold uppercase tracking-wider font-sans">
                        🔒 This conversation session is closed. No further replies can be sent.
                      </div>
                    ) : (
                      <form onSubmit={handleSendChatMessage} className="flex gap-2">
                        <input 
                          type="text" 
                          placeholder="Type client response simulation message..." 
                          value={chatInputText} 
                          onChange={(e) => setChatInputText(e.target.value)} 
                          className="flex-1 px-3 py-2.5 border border-slate-200 dark:border-slate-850 rounded-xl bg-slate-50/50 dark:bg-slate-900/40 text-xs font-semibold text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-[#714B67]/15 focus:border-[#714B67]/40 transition-all font-sans" 
                        />
                        <button 
                          type="submit" 
                          className="px-4 py-2.5 bg-[#714B67] hover:bg-[#56354e] text-white rounded-xl font-bold text-xs flex items-center justify-center shadow-md shadow-[#714B67]/10 transition-all duration-150 cursor-pointer"
                        >
                          <Send size={12} />
                        </button>
                      </form>
                    )}
                  </div>
                </>
              ) : (
                <div className="my-auto text-center text-slate-400 dark:text-slate-550 text-xs italic">Select a session on the left to inspect logs or simulate input.</div>
              )}
            </div>

            {/* Right Export / Variables Inspector */}
            <div className="w-80 bg-white dark:bg-[#0f172a] flex flex-col h-full overflow-y-auto p-4 space-y-4 text-left select-none">
              {/* Export Card */}
              <div className="border border-slate-200 dark:border-slate-800 rounded-2xl p-4 space-y-4 shadow-sm">
                <h4 className="text-xs font-black text-slate-800 dark:text-slate-200 uppercase tracking-wider font-sans">Export Conversation</h4>
                <div className="space-y-3 font-sans">
                  <div className="space-y-1">
                    <label className="text-[9px] font-bold text-slate-400 dark:text-slate-500 uppercase">Selected Date Scope</label>
                    <input type="text" readOnly value="May 05, 2026 - Jun 05, 2026" className={inputCls + " opacity-70 cursor-not-allowed"} />
                  </div>
                  <div className="space-y-2">
                    <label className="flex items-center gap-2 text-xs font-semibold text-slate-600 dark:text-slate-400">
                      <input type="checkbox" defaultChecked className="rounded text-[#714B67] focus:ring-[#714B67]/20 bg-slate-50 dark:bg-slate-900 border-slate-300 dark:border-slate-700" />
                      <span>Export Bot and User Data</span>
                    </label>
                    <label className="flex items-center gap-2 text-xs font-semibold text-slate-600 dark:text-slate-400">
                      <input type="checkbox" defaultChecked className="rounded text-[#714B67] focus:ring-[#714B67]/20 bg-slate-50 dark:bg-slate-900 border-slate-300 dark:border-slate-700" />
                      <span>Export Agent and User Data</span>
                    </label>
                  </div>
                </div>
                <button 
                  onClick={() => {
                    if (sessionMessages.length === 0) return showAlert("No messages to export!");
                    const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(sessionMessages, null, 2));
                    const downloadAnchor = document.createElement('a');
                    downloadAnchor.setAttribute("href", dataStr);
                    downloadAnchor.setAttribute("download", `session_transcript_${selectedSessionId || 'export'}.json`);
                    document.body.appendChild(downloadAnchor);
                    downloadAnchor.click();
                    downloadAnchor.remove();
                  }}
                  className="w-full py-2 bg-slate-900 dark:bg-slate-800 hover:bg-slate-800 dark:hover:bg-slate-700 text-white text-xs font-bold rounded-xl shadow-md transition-all flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Clipboard size={14} />
                  <span>Export JSON</span>
                </button>
              </div>

              {/* Variables Inspector Card */}
              {activeSession && (
                <div className="border border-slate-200 dark:border-slate-800 rounded-2xl p-4 space-y-4 shadow-sm">
                  <div className="flex justify-between items-center">
                    <h4 className="text-xs font-black text-slate-800 dark:text-slate-200 uppercase tracking-wider font-sans">Active Variables</h4>
                    <span className="text-[9px] font-bold text-emerald-600 bg-emerald-50 dark:bg-emerald-950/20 border border-emerald-100 dark:border-emerald-900/50 px-1.5 py-0.5 rounded font-mono">LIVE</span>
                  </div>
                  <div className="space-y-2 max-h-60 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800/60">
                    {Object.entries(activeSession.variables_snapshot || {}).filter(([k]) => k !== '_api_logs').length === 0 ? (
                      <p className="text-[10px] text-slate-400 dark:text-slate-500 italic py-2">No variables captured in this session.</p>
                    ) : (
                      Object.entries(activeSession.variables_snapshot || {})
                        .filter(([k]) => k !== '_api_logs')
                        .map(([key, val]) => (
                          <div key={key} className="py-2 flex justify-between items-start text-[11px] divide-slate-100 dark:divide-slate-800/60">
                            <span className="font-mono font-bold text-slate-500 dark:text-slate-450 truncate max-w-[120px]" title={key}>{key}</span>
                            <span className="font-mono text-slate-800 dark:text-slate-250 font-bold bg-slate-50 dark:bg-slate-900 border border-slate-100 dark:border-slate-800 px-1.5 py-0.5 rounded truncate max-w-[120px]" title={String(val)}>{String(val)}</span>
                          </div>
                        ))
                    )}
                  </div>
                </div>
              )}

              {/* Call Recording Card */}
              {activeSession && (activeSession.channel === 'voice' || activeSession.recordingUrl) && (
                <div className="border border-slate-200 dark:border-slate-800 rounded-2xl p-4 space-y-4 shadow-sm bg-white dark:bg-[#0f172a]">
                  <h4 className="text-xs font-black text-slate-800 dark:text-slate-200 uppercase tracking-wider font-sans">
                    Call Recording
                  </h4>
                  {activeSession.recordingUrl ? (
                    <div className="space-y-2.5">
                      <audio 
                        src={(() => {
                          const protocol = (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1') ? 'http' : 'https';
                          const apiBase = import.meta.env?.VITE_API_BASE_URL || `${window.location.hostname}:3001`;
                          const path = activeSession.recordingUrl.startsWith('/api') 
                            ? activeSession.recordingUrl 
                            : `/api${activeSession.recordingUrl}`;
                          const token = localStorage.getItem('livepos_token') || '';
                          return `${protocol}://${apiBase}${path}${token ? `?token=${token}` : ''}`;
                        })()} 
                        controls 
                        className="w-full h-8"
                      />
                      <div className="flex justify-between text-[9px] font-mono text-slate-400 uppercase">
                        <span>Duration</span>
                        <span>{activeSession.recordingDuration ? `${activeSession.recordingDuration}s` : 'Unknown'}</span>
                      </div>
                    </div>
                  ) : (
                    <p className="text-[10px] text-slate-400 dark:text-slate-550 italic">No audio recording available for this session.</p>
                  )}
                </div>
              )}

              {/* Session Audit Metrics Card */}
              {activeSession && (
                <div className="border border-slate-200 dark:border-slate-800 rounded-2xl p-4 space-y-4 shadow-sm bg-white dark:bg-[#0f172a]">
                  <h4 className="text-xs font-black text-slate-800 dark:text-slate-200 uppercase tracking-wider font-sans">
                    Session Audit Metrics
                  </h4>
                  <div className="space-y-3 text-[11px]">
                    <div className="flex justify-between items-center py-1 border-b border-slate-100 dark:border-slate-800/60">
                      <span className="font-semibold text-slate-500 dark:text-slate-400">Emailed Transcript</span>
                      {activeSession.is_extracted ? (
                        <span className="px-2 py-0.5 bg-emerald-50 dark:bg-emerald-950/30 text-emerald-600 dark:text-emerald-450 border border-emerald-100 dark:border-emerald-900/50 rounded font-bold truncate max-w-[120px]" title={activeSession.extracted_email}>
                          Yes ({activeSession.extracted_email})
                        </span>
                      ) : (
                        <span className="px-2 py-0.5 bg-slate-50 dark:bg-slate-900 text-slate-500 dark:text-slate-400 border border-slate-100 dark:border-slate-800 rounded font-bold">
                          No
                        </span>
                      )}
                    </div>
                    <div className="flex justify-between items-center py-1">
                      <span className="font-semibold text-slate-500 dark:text-slate-400">User Rating</span>
                      {activeSession.feedback_score ? (
                        <div className="flex items-center gap-0.5 text-amber-500" title={`${activeSession.feedback_score} Stars`}>
                          {[1, 2, 3, 4, 5].map((star) => (
                            <Star
                              key={star}
                              size={12}
                              fill={activeSession.feedback_score >= star ? "currentColor" : "none"}
                              className="stroke-current"
                            />
                          ))}
                          <span className="ml-1 text-slate-700 dark:text-slate-300 font-bold">({activeSession.feedback_score})</span>
                        </div>
                      ) : (
                        <span className="text-slate-400 dark:text-slate-500 italic">Not rated</span>
                      )}
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {activeActivitySubTab === 'Agent Assist' && (
          <div className="flex-1 p-8 overflow-y-auto text-left bg-slate-50 dark:bg-[#0b0f19]">
            <div className="max-w-4xl mx-auto space-y-6">
              <div>
                <h2 className="text-xl font-black text-slate-800 dark:text-white tracking-tight flex items-center gap-2 font-display">
                  <Sparkles className="text-[#714B67]" />
                  <span>Agent Assist Co-Pilot</span>
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-450 mt-1">AI-driven real-time agent recommendation, sentiment metrics, and official template responses.</p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                {/* Left Co-Pilot suggestions */}
                <div className="md:col-span-2 space-y-5">
                  {/* Suggested Next Responses */}
                  <div className="bg-white dark:bg-[#0f172a] rounded-2xl border border-slate-200 dark:border-slate-800 p-5 space-y-4 shadow-sm">
                    <h3 className="text-xs font-black text-slate-800 dark:text-slate-200 uppercase tracking-wider flex items-center gap-1.5"><Bot size={14} className="text-[#714B67]" /> Suggested Next Responses</h3>
                    <p className="text-[11px] text-slate-400 dark:text-slate-500 font-sans">Click a response suggestion to instantly copy it to your clipboard.</p>
                    
                    {sessionMessages.length === 0 ? (
                      <div className="p-4 border border-dashed border-slate-200 dark:border-slate-800 rounded-xl text-center text-slate-400 dark:text-slate-500 text-xs italic">
                        Awaiting active transcript messages to run AI model prediction.
                      </div>
                    ) : loadingAssist ? (
                      <div className="p-4 border border-dashed border-slate-200 dark:border-slate-800 rounded-xl text-center text-slate-400 dark:text-slate-500 text-xs italic flex flex-col items-center justify-center gap-2">
                        <Loader2 className="animate-spin text-[#714B67]" size={16} />
                        Generating AI insights...
                      </div>
                    ) : agentAssistData && agentAssistData.suggested_responses ? (
                      <div className="space-y-2.5">
                        {agentAssistData.suggested_responses.map((suggestion, idx) => (
                          <button
                            key={idx}
                            onClick={() => copyToClipboard(suggestion, `sug-${idx}`)}
                            className="w-full text-left p-3.5 border border-slate-100 dark:border-slate-850 hover:border-[#714B67]/30 dark:hover:border-red-950/40 bg-slate-50/20 dark:bg-slate-900/20 hover:bg-[#f3ebf0]/5 dark:hover:bg-[#56354e]/10 rounded-xl text-xs font-semibold text-slate-700 dark:text-slate-300 transition-all flex items-center justify-between gap-3 font-sans cursor-pointer"
                          >
                            <span>"{suggestion}"</span>
                            <span className="text-[10px] font-bold text-[#714B67] whitespace-nowrap bg-red-50 dark:bg-[#56354e]/20 border border-red-100 dark:border-[#56354e]/40 px-2 py-0.5 rounded-lg flex items-center gap-1">
                              {copiedText === `sug-${idx}` ? <Check size={10} /> : <ArrowUpRight size={10} />}
                              {copiedText === `sug-${idx}` ? 'Copied' : 'Use Response'}
                            </span>
                          </button>
                        ))}
                      </div>
                    ) : null}
                  </div>


                </div>

                {/* Right sentiment & intent tracking */}
                <div className="space-y-5">
                  {/* User Sentiment */}
                  <div className="bg-white dark:bg-[#0f172a] rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-sm space-y-4 font-sans text-left">
                    <h3 className="text-xs font-black text-slate-800 dark:text-slate-200 uppercase tracking-wider">Conversation Sentiment</h3>
                    <div className="flex items-center gap-4">
                      <div className="w-12 h-12 rounded-full bg-yellow-50 dark:bg-yellow-950/20 border border-yellow-200 dark:border-yellow-900/40 flex items-center justify-center text-xl">
                        
                          {loadingAssist ? '🤔' : agentAssistData ? (agentAssistData.sentiment_label === 'Positive' ? '😊' : agentAssistData.sentiment_label === 'Negative' ? '😠' : '😐') : '😐'}
                        </div>
                        <div>
                          <p className="text-xs font-bold text-slate-700 dark:text-slate-350">Client Sentiment</p>
                          <p className="text-[10px] font-bold text-emerald-600 dark:text-emerald-400 uppercase tracking-wider mt-0.5 font-mono">
                            {loadingAssist ? 'Analyzing...' : agentAssistData ? `${agentAssistData.sentiment_label} (${agentAssistData.sentiment_score})` : 'Neutral / Awaiting'}
                          </p>
                      </div>
                    </div>
                    <div className="w-full bg-slate-100 dark:bg-slate-800 h-1.5 rounded-full overflow-hidden">
                      <div className="h-full bg-emerald-500" style={{ width: sessionMessages.length === 0 ? '50%' : '85%' }} />
                    </div>
                  </div>

                  {/* AI Conversation Intent Summary */}
                  <div className="bg-white dark:bg-[#0f172a] rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-sm space-y-3 font-sans text-left">
                    <h3 className="text-xs font-black text-slate-800 dark:text-slate-200 uppercase tracking-wider">Intent & Subject Summary</h3>
                    <div className="p-3 border border-slate-100 dark:border-slate-850 bg-slate-50/40 dark:bg-slate-900/30 rounded-xl">
                      <p className="text-xs font-bold text-slate-800 dark:text-slate-250">Identified Intent</p>
                      <p className="text-[10px] font-bold text-slate-700 dark:text-slate-300 uppercase font-mono mt-1">
                        {loadingAssist ? 'Analyzing...' : agentAssistData ? agentAssistData.intent : 'Awaiting interaction...'}
                      </p>
                    </div>
                    <div className="p-3 border border-slate-100 dark:border-slate-850 bg-slate-50/40 dark:bg-slate-900/30 rounded-xl">
                      <p className="text-xs font-bold text-slate-800 dark:text-slate-250">AI Context Brief</p>
                      <p className="text-[10px] text-slate-600 dark:text-slate-400 font-semibold leading-relaxed mt-1 font-sans">
                        {loadingAssist ? 'Generating brief...' : agentAssistData ? agentAssistData.context_brief : 'Start simulation or select an active user session to generate contextual details.'}
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {activeActivitySubTab === 'API Log' && (
          <div className="flex-1 p-8 overflow-y-auto text-left bg-slate-50 dark:bg-[#0b0f19] select-none">
            <div className="max-w-4xl mx-auto space-y-6">
              <div>
                <h2 className="text-xl font-black text-slate-800 dark:text-white tracking-tight flex items-center gap-2 font-display">
                  <Terminal className="text-[#714B67]" />
                  <span>Webhook & API Executions Log</span>
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-450 mt-1">Real-time webhook and API node executions across live conversation flows.</p>
              </div>

              {/* API Logs Top Stats */}
              <div className="grid grid-cols-3 gap-4">
                {[
                  { label: 'Total API Calls', val: totalCalls, desc: 'Across active variants' },
                  { label: 'Success Rate', val: successRate, desc: 'Successful triggers' },
                  { label: 'Avg Latency', val: avgLatency, desc: 'Average execution speed' }
                ].map((stat, idx) => (
                  <div key={idx} className="bg-white dark:bg-[#0f172a] border border-slate-200 dark:border-slate-800 p-4 rounded-2xl shadow-sm text-left">
                    <p className="text-[10px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-wider">{stat.label}</p>
                    <h4 className="text-lg font-black text-slate-800 dark:text-white mt-1 tracking-tight">{stat.val}</h4>
                    <p className="text-[9px] text-slate-400 dark:text-slate-500 font-semibold mt-0.5">{stat.desc}</p>
                  </div>
                ))}
              </div>

              {/* API Execution table log list */}
              <div className="bg-white dark:bg-[#0f172a] rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden">
                <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/50 flex flex-col md:flex-row md:items-center md:justify-between gap-3">
                  <h3 className="text-xs font-bold text-slate-800 dark:text-slate-200 uppercase tracking-wider font-display">Webhooks Execution List</h3>
                  <div className="relative w-full md:w-64">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 dark:text-slate-500 w-3.5 h-3.5" />
                    <input 
                      type="text" 
                      placeholder="Search URL or API Node name..." 
                      value={apiLogSearchQuery} 
                      onChange={(e) => setApiLogSearchQuery(e.target.value)} 
                      className="w-full pl-9 pr-3 py-1.5 border border-slate-200 dark:border-slate-800 rounded-xl bg-white dark:bg-slate-900 text-xs font-semibold text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-[#714B67]/15 focus:border-[#714B67]/40 transition-all font-sans"
                    />
                  </div>
                </div>

                {filteredApiExecutions.length === 0 ? (
                  <div className="p-8 text-center text-slate-400 dark:text-slate-500 text-xs italic">No matching API logs found.</div>
                ) : (
                  <div className="overflow-x-auto font-sans">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="border-b border-slate-100 dark:border-slate-800 bg-slate-50/20 dark:bg-slate-900/20 text-[9px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider">
                          <th className="px-5 py-3">Timestamp</th>
                          <th className="px-5 py-3">API Node Name</th>
                          <th className="px-5 py-3 text-left">Method & URL</th>
                          <th className="px-5 py-3">Status</th>
                          <th className="px-5 py-3">Latency</th>
                          <th className="px-5 py-3 text-right">Details</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60 text-xs text-slate-700 dark:text-slate-300 font-semibold">
                        {filteredApiExecutions.map((exec, idx) => (
                          <tr key={exec.id || idx} className="hover:bg-slate-50/40 dark:hover:bg-slate-800/40 transition-colors">
                            <td className="px-5 py-3.5 font-mono text-[10px] text-slate-500 dark:text-slate-450 whitespace-nowrap">{exec.timestamp}</td>
                            <td className="px-5 py-3.5 font-bold text-slate-800 dark:text-white text-left">{exec.nodeName}</td>
                            <td className="px-5 py-3.5 font-mono text-[10px] text-slate-550 max-w-[200px] truncate text-left">
                              <span className={`px-1.5 py-0.5 rounded text-[8px] font-bold mr-1.5 ${
                                exec.method === 'POST' ? 'bg-blue-50 dark:bg-blue-950/35 text-blue-600 dark:text-blue-400 border border-blue-100/50 dark:border-blue-900/30' : 'bg-green-50 dark:bg-green-950/35 text-green-600 dark:text-green-400 border border-green-100/50 dark:border-green-900/30'
                              }`}>{exec.method}</span>
                              {exec.url}
                            </td>
                            <td className="px-5 py-3.5 text-left">
                              <span className="px-1.5 py-0.5 rounded text-[9px] font-bold bg-emerald-50 dark:bg-emerald-950/20 text-emerald-600 dark:text-emerald-450 border border-emerald-100 dark:border-emerald-900/30">{exec.statusCode} OK</span>
                            </td>
                            <td className="px-5 py-3.5 font-mono text-[10px] text-slate-500 dark:text-slate-450 text-left">{exec.latency}</td>
                            <td className="px-5 py-3.5 text-right">
                              <button 
                                onClick={() => {
                                  showAlert(`API Node: ${exec.nodeName}\n\nRequest JSON:\n${exec.payload}\n\nResponse JSON:\n${exec.response}`);
                                }}
                                className="text-[10px] font-bold text-[#714B67] hover:text-[#56354e] bg-red-50 dark:bg-[#56354e]/20 hover:bg-[#f3ebf0]/50 dark:hover:bg-[#56354e]/30 border border-[#714B67]/20 dark:border-[#56354e]/40 px-2 py-1 rounded-lg transition-colors font-sans cursor-pointer"
                              >
                                View JSON
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {activeActivitySubTab === 'Audit Trail' && (
          <div className="flex-1 p-8 overflow-y-auto text-left bg-slate-50 dark:bg-[#0b0f19] select-none">
            <div className="max-w-4xl mx-auto space-y-6">
              <div>
                <h2 className="text-xl font-black text-slate-800 dark:text-white tracking-tight flex items-center gap-2 font-display">
                  <ClipboardList className="text-[#714B67]" />
                  <span>Studio Canvas Audit Trails</span>
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-450 mt-1">Detailed history logging of updates, saves, node deletions and configuration edits within the studio workspace.</p>
              </div>

              <div className="bg-white dark:bg-[#0f172a] rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden p-6">
                <h3 className="text-xs font-bold text-slate-800 dark:text-slate-200 uppercase tracking-wider mb-6 text-left font-display">Chronological Canvas Events</h3>
                <div className="space-y-6 relative border-l-2 border-slate-100 dark:border-slate-800 pl-5 ml-4 text-left font-sans">
                  {displayAuditLogs.map(event => (
                    <div key={event.id} className="relative">
                      <div className="absolute -left-[27px] top-1.5 w-3 h-3 rounded-full bg-white dark:bg-slate-900 border border-[#714B67] shadow-sm flex items-center justify-center">
                        <div className="w-1.5 h-1.5 rounded-full bg-[#714B67]" />
                      </div>
                      
                      <div className="space-y-1">
                        <div className="flex items-center gap-2.5">
                          <span className="text-[10px] font-mono text-slate-400 dark:text-slate-500 font-semibold">{event.timestamp}</span>
                          <span className="text-[9px] font-bold px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-650 dark:text-slate-400 uppercase tracking-wider font-mono">{event.user}</span>
                        </div>
                        <h4 className="text-xs font-bold text-slate-800 dark:text-slate-200 text-left">{event.action}</h4>
                        <p className="text-[10px] text-slate-500 dark:text-slate-400 font-medium leading-relaxed max-w-2xl text-left font-sans">{event.details}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
