/**
 * @file SessionHistory.jsx
 * @description Global conversational transcripts tracker. Filters, logs, and downloads past voice/chat sessions 
 * and shows execution paths for debugging.
 */
import React, { useState, useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { 
  Clock, ArrowLeft, Search, RefreshCcw, MessageSquare, 
  User, Calendar, ShieldCheck, Terminal, Layers, Filter, X,
  SlidersHorizontal, CheckSquare, Square, Bot, Smartphone, Cpu,
  Mic, Volume2, Activity
} from "lucide-react";
import API from "../utils/apiClient";
import Sidebar from "../components/Sidebar";

export default function SessionHistory() {
  const navigate = useNavigate();
  const [allSessions, setAllSessions] = useState([]);
  const [completedSessions, setCompletedSessions] = useState([]);
  const [selectedSession, setSelectedSession] = useState(null);
  const [threadMessages, setThreadMessages] = useState([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [isMessagesLoading, setIsMessagesLoading] = useState(false);
  const threadEndRef = useRef(null);

  // ── 🎛️ ADVANCED FILTER CONTROLLER STATES ──
  const [isFilterModalOpen, setIsFilterModalOpen] = useState(false);
  const [activeFilterTab, setActiveFilterTab] = useState("agent"); // 'agent' | 'channel' | 'date'
  
  // Dynamic filter state values
  const [selectedAgentFilter, setSelectedAgentFilter] = useState("ALL");
  const [selectedChannelFilter, setSelectedChannelFilter] = useState("ALL");
  const [selectedStatusFilter, setSelectedStatusFilter] = useState("ALL"); // 'ALL' | 'missed_call' | 'completed' | 'active'
  const [dateFilterRange, setDateFilterRange] = useState("ALL"); // 'ALL' | 'today' | 'week'

  // Dynamic dropdown option lists (Extracted out of database logs)
  const [uniqueAgents, setUniqueAgents] = useState([]);
  const [uniqueChannels, setUniqueChannels] = useState([]);

  useEffect(() => {
    fetchHistoricalSessions();
  }, []);

  useEffect(() => {
    if (selectedSession) {
      fetchSessionThread(selectedSession.id);
    }
  }, [selectedSession?.id]);

  useEffect(() => {
    threadEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [threadMessages]);

  // 📝 Fetch session logs from the correct main router path
  const fetchHistoricalSessions = async () => {
    setIsLoading(true);
    try {
      const res = await API.get("/chat/sessions"); 
      const rawData = Array.isArray(res.data) 
        ? res.data 
        : (res.data.sessions || res.data.data || []);
  
      setAllSessions(rawData);
      setCompletedSessions(rawData);
      
      // 💡 ARCHITECTURAL HACK: Automatically extract unique items from database arrays
      const agentsList = ["ALL", ...new Set(rawData.map(s => s.agent_name || s.agentName).filter(Boolean))];
      const channelsList = ["ALL", ...new Set(rawData.map(s => s.channel).filter(Boolean))];
      setUniqueAgents(agentsList);
      setUniqueChannels(channelsList);
      
      if (rawData.length > 0 && !selectedSession) {
        setSelectedSession(rawData[0]); 
      }
    } catch (err) {
      console.error("Failed to sync historical thread aggregates:", err);
    } finally {
      setIsLoading(false);
    }
  };

  // 📝 Pull thread transcripts
  const fetchSessionThread = async (sessionId) => {
    setIsMessagesLoading(true);
    try {
      const res = await API.get(`/chat/sessions/${sessionId}/messages`);
      setThreadMessages(res.data || []);
    } catch (err) {
      console.error("Transcripts pipeline retrieval dropped:", err);
    } finally {
      setIsMessagesLoading(false);
    }
  };

  // ── 🎛️ CORE MATRIX MULTI-LAYER FILTER LOGIC ──
  const filteredSessions = completedSessions.filter(s => {
    // 1. Base Text Query Search
    const resolvedName = s.user_identifier || s.userIdentifier || (s.channel === 'web_demo' ? "Web Demo Sandbox" : "Guest Thread");
    const agentName = s.agent_name || s.agentName || "";
    const nameString = String(resolvedName).toLowerCase();
    const agentString = String(agentName).toLowerCase();
    const idString = String(s.id || '').toLowerCase();
    const query = searchQuery.toLowerCase();
    
    const matchesSearch = nameString.includes(query) || idString.includes(query) || agentString.includes(query);

    // 2. Dropdown Agent Filter Match
    const currentAgent = s.agent_name || s.agentName || "";
    const matchesAgent = selectedAgentFilter === "ALL" || currentAgent === selectedAgentFilter;

    // 3. Dropdown Channel Filter Match
    const currentChannel = s.channel || "";
    const matchesChannel = selectedChannelFilter === "ALL" || currentChannel === selectedChannelFilter;

    // 4. Status Filter Match
    let matchesStatus = true;
    if (selectedStatusFilter !== "ALL") {
      if (selectedStatusFilter === "missed_call") {
        matchesStatus = s.status === "missed_call";
      } else if (selectedStatusFilter === "completed") {
        matchesStatus = s.status === "completed" || s.status === "closed";
      } else if (selectedStatusFilter === "active") {
        matchesStatus = !["completed", "closed", "missed_call"].includes(s.status);
      }
    }

    // 5. Date Filter Boundary Ranges
    let matchesDate = true;
    if (s.created_at || s.createdAt) {
      const sessionDate = new Date(s.created_at || s.createdAt);
      const today = new Date();
      
      if (dateFilterRange === "today") {
        matchesDate = sessionDate.toDateString() === today.toDateString();
      } else if (dateFilterRange === "week") {
        const oneWeekAgo = new Date(today.setDate(today.getDate() - 7));
        matchesDate = sessionDate >= oneWeekAgo;
      }
    }

    return matchesSearch && matchesAgent && matchesChannel && matchesStatus && matchesDate;
  });

  const clearAllActiveFilters = () => {
    setSelectedAgentFilter("ALL");
    setSelectedChannelFilter("ALL");
    setSelectedStatusFilter("ALL");
    setDateFilterRange("ALL");
  };

  const hasActiveFilters = selectedAgentFilter !== "ALL" || selectedChannelFilter !== "ALL" || selectedStatusFilter !== "ALL" || dateFilterRange !== "ALL";

  return (
    <div className="flex h-screen bg-[#ffffff] dark:bg-[#090d16] font-sans overflow-hidden select-none text-slate-700 dark:text-slate-200 transition-colors duration-200">
      
      <Sidebar activeMenu="history" />

      {/* ── LEFT TIMELINE TICKETS LOG VIEW ── */}
      <aside className="w-80 bg-[#ffffff] dark:bg-[#0f172a] border-r border-[#e2e8f0] dark:border-slate-800 flex flex-col h-full shrink-0 z-10 shadow-sm">
        <div className="h-16 flex items-center px-4 border-b border-[#e2e8f0] dark:border-slate-800 gap-3 justify-between">
          <div className="flex items-center gap-2">
            <button onClick={() => navigate("/dashboard")} className="p-1.5 hover:bg-[#f8fafc] dark:hover:bg-slate-800 text-slate-500 rounded-xl border border-[#e2e8f0] dark:border-slate-800 shadow-sm transition-all active:scale-95 bg-white dark:bg-slate-900">
              <ArrowLeft size={14} />
            </button>
            <span className="text-xs font-black uppercase tracking-widest text-slate-800 dark:text-white font-sans">History Archives</span>
          </div>
          
          {/* CONTROL MATRIX INJECTORS */}
          <div className="flex items-center gap-1.5">
            <button 
              onClick={() => setIsFilterModalOpen(true)}
              className={`p-2 border rounded-lg transition-all relative ${hasActiveFilters ? 'bg-indigo-50 border-indigo-200 text-indigo-600' : 'text-slate-400 hover:text-slate-600 bg-white dark:bg-slate-900 border-[#e2e8f0] dark:border-slate-800'}`}
              title="Advanced Filter Configuration"
            >
              <SlidersHorizontal size={12} />
              {hasActiveFilters && <span className="absolute -top-1 -right-1 w-2 h-2 rounded-full bg-indigo-500" />}
            </button>
            <button onClick={fetchHistoricalSessions} className="p-2 text-slate-400 hover:text-slate-600 bg-white dark:bg-slate-900 border border-[#e2e8f0] dark:border-slate-800 rounded-lg transition-all">
              <RefreshCcw size={12} className={isLoading ? "animate-spin" : ""} />
            </button>
          </div>
        </div>

        {/* SEARCH BAR ELEMENT CARD */}
        <div className="p-3 border-b border-[#e2e8f0] dark:border-slate-800 bg-[#ffffff]/40 dark:bg-slate-900/40 space-y-2">
          <div className="relative flex items-center">
            <Search size={13} className="absolute left-3 text-slate-400" />
            <input 
              type="text"
              placeholder="Filter by UUID, Agent, or Client..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full bg-white dark:bg-slate-900 border border-[#e2e8f0] dark:border-slate-800 rounded-xl pl-8 pr-3 py-2 text-[11px] font-bold focus:outline-none focus:border-[#714B67] focus:ring-1 focus:ring-[#714B67] shadow-sm text-slate-700 dark:text-slate-200"
            />
          </div>
          
          {/* Quick filter informational status badge strip */}
          {hasActiveFilters && (
            <div className="flex items-center justify-between bg-indigo-50/50 border border-indigo-100 px-2.5 py-1.5 rounded-lg text-[10px] font-bold text-indigo-700">
              <span className="font-sans">Active filters running...</span>
              <button onClick={clearAllActiveFilters} className="underline hover:text-indigo-900 font-black tracking-tight">Clear</button>
            </div>
          )}
        </div>

        {/* TICKET TRACK LIST POOL */}
        <div className="flex-1 overflow-y-auto p-2.5 space-y-1.5 bg-[#ffffff] dark:bg-[#090d16] transition-colors duration-200">
          {isLoading ? (
            <div className="p-8 text-center text-xs font-semibold text-slate-400 animate-pulse font-sans uppercase tracking-wider">Syncing Archive Matrices...</div>
          ) : filteredSessions.length === 0 ? (
            <div className="p-6 text-center text-[11px] text-slate-400 font-bold border border-dashed rounded-xl bg-white dark:bg-slate-900 shadow-sm font-sans uppercase mt-2 border-[#e2e8f0] dark:border-slate-800">
              No matching vectors detected.
            </div>
          ) : (
            filteredSessions.map(session => {
              const isSelected = selectedSession?.id === session.id;
              
              const resolvedName = session.user_identifier || session.userIdentifier || (session.channel === 'web_demo' ? "Web Demo Sandbox" : "Guest Thread");
              const resolvedAgent = session.agent_name || session.agentName || "LP Agent";
              const channelType = session.channel || "chat";
              
              return (
                <div
                  key={session.id}
                  onClick={() => setSelectedSession(session)}
                  className={`p-3.5 rounded-xl border transition-all cursor-pointer shadow-sm flex flex-col justify-between ${
                    isSelected 
                      ? 'bg-[#f8fafc] dark:bg-[#1e293b] border-[#714B67] dark:border-[#714B67] ring-1 ring-[#714B67]/10' 
                      : 'bg-white dark:bg-[#0f172a] border-[#e2e8f0] dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                  }`}
                >
                  <div className="flex justify-between items-start gap-2 mb-1.5">
                    <span className="text-xs font-black text-slate-800 dark:text-white truncate max-w-37.5 flex items-center gap-1 font-sans">
                      <User size={12} className="text-slate-400 shrink-0"/> {resolvedName}
                    </span>
                    
                    <span className={`text-[8px] font-black font-mono tracking-widest px-2 py-0.5 rounded-md border shadow-sm uppercase shrink-0 ${
                      channelType === 'voice'
                        ? 'bg-rose-50 text-rose-600 border-rose-100 dark:bg-rose-950/20 dark:text-rose-400 dark:border-rose-900/30'
                        : channelType === 'chat'
                          ? 'bg-purple-50 text-purple-600 border-purple-100 dark:bg-purple-950/20 dark:text-purple-400 dark:border-purple-900/30'
                          : channelType === 'web_demo' 
                            ? 'bg-blue-50 text-blue-600 border-blue-100 dark:bg-blue-950/20 dark:text-blue-400 dark:border-blue-900/30' 
                            : 'bg-emerald-50 text-emerald-600 border-emerald-100 dark:bg-emerald-950/20 dark:text-emerald-400 dark:border-emerald-900/30'
                    }`}>
                      {channelType === 'voice' ? 'Call' : channelType === 'chat' ? 'Text' : channelType === 'web_demo' ? 'Demo' : 'Widget'}
                    </span>
                  </div>
                  
                  <div className="flex justify-between items-center text-[10px] text-slate-400 dark:text-slate-500 font-medium mb-2 font-sans">
                    <div>Agent: <span className="text-slate-600 dark:text-slate-350 font-bold">{resolvedAgent}</span></div>
                    {session.status === 'missed_call' ? (
                      <span className="text-[8px] font-black bg-rose-100 text-rose-800 border border-rose-200 px-1 py-0.5 rounded uppercase tracking-wider">Missed</span>
                    ) : (
                      <span className="text-[8px] font-bold bg-slate-100 text-slate-600 border border-slate-200 px-1 py-0.5 rounded uppercase tracking-wider">{session.status || 'Done'}</span>
                    )}
                  </div>

                  <div className="flex justify-between items-center text-[9px] font-mono font-bold text-slate-400 dark:text-slate-500 border-t pt-2 border-[#e2e8f0] dark:border-slate-800 tracking-tight">
                    <span className="truncate max-w-32.5">ID: {session.id}</span>
                    <span className="flex items-center gap-0.5"><Calendar size={9}/> Archived</span>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </aside>

      {/* ── RIGHT DYNAMIC ARCHIVE CONSOLE TRANSCRIPT STREAM ── */}
      <div className="flex-1 flex flex-col h-full bg-[#ffffff] dark:bg-[#090d16] relative">
        {selectedSession ? (
          <>
            {/* TERMINAL HEADER OVERVIEW SLUG */}
            <header className="h-16 bg-[#ffffff] dark:bg-[#0f172a] border-b border-[#e2e8f0] dark:border-slate-800 px-6 py-4 flex items-center justify-between shadow-sm shrink-0 z-10">
              <div>
                <h3 className="text-xs font-black uppercase text-slate-800 dark:text-white tracking-wider flex items-center gap-1.5 font-mono">
                  <Terminal size={14} className="text-indigo-500" /> 
                  {selectedSession.user_identifier || selectedSession.userIdentifier || (selectedSession.channel === 'web_demo' ? "Web Demo Sandbox Instance" : "Audited Operational Instance")}
                </h3>
                <p className="text-[9px] text-slate-400 font-mono tracking-tight mt-1">Immutable Log Record Hash: <span className="select-all font-bold text-slate-500">{selectedSession.id}</span></p>
              </div>
              <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-slate-50 border border-slate-200 text-[10px] font-black font-mono uppercase tracking-widest text-slate-400 select-none shadow-inner">
                <ShieldCheck size={12} className="text-emerald-500"/> Verified Session Read-Only Data Close
              </div>
            </header>

            {/* ── 🎯 TOKEN USAGE METRICS STRIP ── */}
            {(() => {
              let vars = selectedSession.variables_snapshot || selectedSession.variablesSnapshot || {};
              if (typeof vars === 'string') { try { vars = JSON.parse(vars); } catch(e) { vars = {}; } }
              const sttChars = vars.sys_stt_chars || 0;
              const ttsChars = vars.sys_tts_chars || 0;
              if (sttChars === 0 && ttsChars === 0) return null;
              return (
                <div className="mx-6 mt-4 flex items-center gap-3">
                  <div className="flex items-center gap-3 px-4 py-2.5 rounded-xl bg-gradient-to-r from-slate-50 to-slate-100/50 border border-slate-200/80 shadow-sm">
                    <Activity size={13} className="text-indigo-500" />
                    <span className="text-[10px] font-black text-slate-500 uppercase tracking-widest font-mono">Token Usage</span>
                  </div>
                  {sttChars > 0 && (
                    <div className="flex items-center gap-2 px-3.5 py-2.5 rounded-xl bg-blue-50/80 border border-blue-200/60 shadow-sm">
                      <Mic size={12} className="text-blue-500" />
                      <span className="text-[10px] font-black text-blue-700 font-mono tracking-tight">STT: {sttChars.toLocaleString()} chars</span>
                    </div>
                  )}
                  {ttsChars > 0 && (
                    <div className="flex items-center gap-2 px-3.5 py-2.5 rounded-xl bg-purple-50/80 border border-purple-200/60 shadow-sm">
                      <Volume2 size={12} className="text-purple-500" />
                      <span className="text-[10px] font-black text-purple-700 font-mono tracking-tight">TTS: {ttsChars.toLocaleString()} chars</span>
                    </div>
                  )}
                </div>
              );
            })()}

            {/* LIVE TRANSCRIPT MESSAGES DISPATCH FEEDS */}
            <div className="flex-1 overflow-y-auto px-6 py-6 space-y-4 bg-slate-50/20">
              {selectedSession.channel === 'voice' && (
                <div className="border border-slate-200/80 rounded-2xl p-4 space-y-3 shadow-sm bg-white mb-4">
                  <h4 className="text-[10px] font-black text-slate-800 uppercase tracking-wider font-sans flex items-center gap-1.5">
                    <span>🎧</span> Call Recording
                  </h4>
                  {selectedSession.recordingUrl ? (
                    <div className="space-y-2">
                      <audio 
                        src={(() => {
                          const protocol = (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1') ? 'http' : 'https';
                          const apiBase = import.meta.env?.VITE_API_BASE_URL || `${window.location.hostname}:3001`;
                          const path = selectedSession.recordingUrl.startsWith('/api') 
                            ? selectedSession.recordingUrl 
                            : `/api${selectedSession.recordingUrl}`;
                          const token = localStorage.getItem('livepos_token') || '';
                          return `${protocol}://${apiBase}${path}${token ? `?token=${token}` : ''}`;
                        })()} 
                        controls 
                        className="w-full h-8"
                      />
                      <div className="flex justify-between text-[9px] font-mono text-slate-400 uppercase">
                        <span>Duration</span>
                        <span>{selectedSession.recordingDuration ? `${selectedSession.recordingDuration}s` : 'Unknown'}</span>
                      </div>
                    </div>
                  ) : (
                    <p className="text-[10px] text-slate-400 italic">No audio recording file is linked to this session.</p>
                  )}
                </div>
              )}

              {isMessagesLoading ? (
                <div className="h-full flex items-center justify-center text-xs font-black uppercase tracking-widest font-mono text-slate-400 animate-pulse">Compiling Document Arrays...</div>
              ) : threadMessages.length === 0 ? (
                <div className="h-full flex flex-col items-center justify-center text-slate-400">
                  <MessageSquare size={32} className="text-slate-200 mb-2"/>
                  <p className="text-[11px] font-mono uppercase tracking-widest font-bold">Log Record Stream Blank</p>
                </div>
              ) : (
                threadMessages.map((msg, index) => {
                  
                  // Helper to parse stringified JSON if needed
                  let displayContent = msg.content;
                  if (typeof displayContent === 'string' && displayContent.trim().startsWith('{')) {
                    try {
                      const parsed = JSON.parse(displayContent);
                      if (parsed.text) displayContent = parsed.text;
                    } catch (e) {
                      // leave as is
                    }
                  }

                  if (msg.role === 'system') {
                    return (
                      <div key={index} className="flex justify-center my-1">
                        <span className="px-3 py-1 bg-slate-200/50 text-slate-500 text-[9px] font-black font-mono rounded-md uppercase tracking-wider border border-dashed border-slate-300">
                          {displayContent}
                        </span>
                      </div>
                    );
                  }

                  const isUser = msg.role === 'user' || msg.role === 'client' || msg.role === 'customer';
                  return (
                    <div key={index} className={`flex flex-col ${isUser ? 'items-start' : 'items-end'}`}>
                      <div className={`max-w-[65%] px-4 py-2.5 rounded-2xl text-xs font-medium leading-relaxed shadow-sm break-all whitespace-pre-wrap ${
                        isUser 
                          ? 'bg-white border border-slate-200 text-slate-800 rounded-bl-none' 
                          : 'bg-slate-900 text-white rounded-br-none'
                      }`}>
                        {displayContent}
                      </div>
                      <span className="text-[9px] text-slate-400 font-mono mt-1 px-1">
                        {new Date(msg.sent_at || Date.now()).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})} - {isUser ? 'CLIENT' : 'OPERATOR'}
                      </span>
                    </div>
                  );
                })
              )}
              <div ref={threadEndRef} />
            </div>
          </>
        ) : (
          <div className="flex-1 flex flex-col items-center justify-center text-slate-400 bg-slate-50/20">
            <Clock size={44} className="text-slate-200 mb-3 animate-pulse" style={{ animationDuration: '3s' }} />
            <p className="text-xs font-black uppercase tracking-widest font-mono">No historical trace loaded</p>
            <p className="text-[10px] text-slate-400 font-medium font-mono mt-1 text-center max-w-xs uppercase">Select an active execution ticket from the ledger to load immutable text transcript arrays.</p>
          </div>
        )}
      </div>

      {/* ── 🎛️ HIGH-FIDELITY MASTER-DETAIL FILTER MODAL ELEMENT ── */}
      {isFilterModalOpen && (
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm z-50 flex items-center justify-center p-4 animate-fade-in">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-xl h-95 overflow-hidden flex flex-col border border-slate-200">
            
            {/* Modal Title Block */}
            <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between bg-slate-50">
              <h2 className="text-xs font-black uppercase tracking-widest text-slate-800 font-mono flex items-center gap-2">
                <SlidersHorizontal size={14} className="text-indigo-600"/> Pipeline Advanced Configuration Filter
              </h2>
              <button type="button" onClick={() => setIsFilterModalOpen(false)} className="text-slate-400 hover:text-slate-600 transition-colors">
                <X size={16} />
              </button>
            </div>
            
            {/* 🎛️ Dynamic Split-Pane Config Layout */}
            <div className="flex flex-1 overflow-hidden">
              
              {/* LEFT PANE Categories Navigation Bar */}
              <div className="w-44 bg-slate-50 border-r border-slate-100 p-2 flex flex-col gap-1 shrink-0">
                <button 
                  type="button" onClick={() => setActiveFilterTab("agent")}
                  className={`w-full text-left px-4 py-2.5 rounded-xl text-[11px] font-black uppercase tracking-wider flex items-center gap-2 transition-all ${activeFilterTab === 'agent' ? 'bg-white text-slate-900 shadow-sm border border-slate-200/60' : 'text-slate-400 hover:text-slate-700'}`}
                >
                  <Bot size={14} className={activeFilterTab === 'agent' ? 'text-indigo-600' : ''}/> Filter By Agent
                </button>
                <button 
                  type="button" onClick={() => setActiveFilterTab("channel")}
                  className={`w-full text-left px-4 py-2.5 rounded-xl text-[11px] font-black uppercase tracking-wider flex items-center gap-2 transition-all ${activeFilterTab === 'channel' ? 'bg-white text-slate-900 shadow-sm border border-slate-200/60' : 'text-slate-400 hover:text-slate-700'}`}
                >
                  <Smartphone size={14} className={activeFilterTab === 'channel' ? 'text-indigo-600' : ''}/> Routing Media
                </button>
                <button 
                  type="button" onClick={() => setActiveFilterTab("status")}
                  className={`w-full text-left px-4 py-2.5 rounded-xl text-[11px] font-black uppercase tracking-wider flex items-center gap-2 transition-all ${activeFilterTab === 'status' ? 'bg-white text-slate-900 shadow-sm border border-slate-200/60' : 'text-slate-400 hover:text-slate-700'}`}
                >
                  <Activity size={14} className={activeFilterTab === 'status' ? 'text-indigo-600' : ''}/> Call Status
                </button>
                <button 
                  type="button" onClick={() => setActiveFilterTab("date")}
                  className={`w-full text-left px-4 py-2.5 rounded-xl text-[11px] font-black uppercase tracking-wider flex items-center gap-2 transition-all ${activeFilterTab === 'date' ? 'bg-white text-slate-900 shadow-sm border border-slate-200/60' : 'text-slate-400 hover:text-slate-700'}`}
                >
                  <Calendar size={14} className={activeFilterTab === 'date' ? 'text-indigo-600' : ''}/> Boundary Ranges
                </button>
              </div>

              {/* MAIN RIGHT CONFIGURATION DISPLAY SECTION */}
              <div className="flex-1 p-6 overflow-y-auto bg-white">
                
                {/* A. Agent Filter Options Pane */}
                {activeFilterTab === "agent" && (
                  <div className="space-y-3">
                    <h4 className="text-[10px] font-black text-slate-400 uppercase tracking-widest font-mono mb-2">Select Active Operator Profile Block</h4>
                    <div className="flex flex-col gap-1.5">
                      {uniqueAgents.map((agent, i) => (
                        <div 
                          key={i} onClick={() => setSelectedAgentFilter(agent)}
                          className={`flex items-center justify-between p-3 border rounded-xl cursor-pointer text-xs font-bold transition-all ${selectedAgentFilter === agent ? 'bg-indigo-50/50 border-indigo-500 text-indigo-900' : 'bg-white border-slate-200 hover:bg-slate-50'}`}
                        >
                          <span>{agent === "ALL" ? "Show All Log Frameworks" : agent}</span>
                          {selectedAgentFilter === agent ? <CheckSquare size={14} className="text-indigo-600"/> : <Square size={14} className="text-slate-300"/>}
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {activeFilterTab === "channel" && (
                  <div className="space-y-3">
                    <h4 className="text-[10px] font-black text-slate-400 uppercase tracking-widest font-mono mb-2">Filter By Distribution Channel</h4>
                    <div className="flex flex-col gap-1.5">
                      {uniqueChannels.map((channel, i) => (
                        <div 
                          key={i} onClick={() => setSelectedChannelFilter(channel)}
                          className={`flex items-center justify-between p-3 border rounded-xl cursor-pointer text-xs font-bold transition-all ${selectedChannelFilter === channel ? 'bg-indigo-50/50 border-indigo-500 text-indigo-900' : 'bg-white border-slate-200 hover:bg-slate-50'}`}
                        >
                          <span className="font-mono uppercase tracking-wide text-[11px]">{channel === "ALL" ? "Show All Connection Mediums" : channel}</span>
                          {selectedChannelFilter === channel ? <CheckSquare size={14} className="text-indigo-600"/> : <Square size={14} className="text-slate-300"/>}
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {activeFilterTab === "status" && (
                  <div className="space-y-3">
                    <h4 className="text-[10px] font-black text-slate-400 uppercase tracking-widest font-mono mb-2">Filter By Session Status</h4>
                    <div className="flex flex-col gap-1.5">
                      {[
                        { label: "Show All Status Types", value: "ALL" },
                        { label: "Missed Calls", value: "missed_call" },
                        { label: "Completed / Finished", value: "completed" },
                        { label: "Active Connections", value: "active" }
                      ].map((item, i) => (
                        <div 
                          key={i} onClick={() => setSelectedStatusFilter(item.value)}
                          className={`flex items-center justify-between p-3 border rounded-xl cursor-pointer text-xs font-bold transition-all ${selectedStatusFilter === item.value ? 'bg-indigo-50/50 border-indigo-500 text-indigo-900' : 'bg-white border-slate-200 hover:bg-slate-50'}`}
                        >
                          <span>{item.label}</span>
                          {selectedStatusFilter === item.value ? <CheckSquare size={14} className="text-indigo-600"/> : <Square size={14} className="text-slate-300"/>}
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {activeFilterTab === "date" && (
                  <div className="space-y-3">
                    <h4 className="text-[10px] font-black text-slate-400 uppercase tracking-widest font-mono mb-2">Operational Boundary Limits</h4>
                    <div className="flex flex-col gap-1.5">
                      {[
                        { label: "All Historical Log Records", value: "ALL" },
                        { label: "Created Within Last 24 Hours", value: "today" },
                        { label: "Created Within Last 7 Days", value: "week" }
                      ].map((item, i) => (
                        <div 
                          key={i} onClick={() => setDateFilterRange(item.value)}
                          className={`flex items-center justify-between p-3 border rounded-xl cursor-pointer text-xs font-bold transition-all ${dateFilterRange === item.value ? 'bg-indigo-50/50 border-indigo-500 text-indigo-900' : 'bg-white border-slate-200 hover:bg-slate-50'}`}
                        >
                          <span>{item.label}</span>
                          {dateFilterRange === item.value ? <CheckSquare size={14} className="text-indigo-600"/> : <Square size={14} className="text-slate-300"/>}
                        </div>
                      ))}
                    </div>
                  </div>
                )}

              </div>
            </div>

            {/* Modal Bottom Footer Actions Strip */}
            <div className="px-6 py-3 bg-slate-50 border-t border-slate-100 flex items-center justify-between shrink-0">
              <button 
                type="button" onClick={clearAllActiveFilters}
                className="text-[10px] font-black uppercase tracking-widest text-slate-400 hover:text-slate-600 font-mono underline"
              >
                Reset Configuration
              </button>
              <button 
                type="button" onClick={() => setIsFilterModalOpen(false)}
                className="bg-slate-900 hover:bg-slate-800 text-white text-[10px] font-black uppercase tracking-widest font-mono px-4 py-2 rounded-xl shadow-md transition-all active:scale-95"
              >
                Apply Parameters
              </button>
            </div>

          </div>
        </div>
      )}

    </div>
  );
}
