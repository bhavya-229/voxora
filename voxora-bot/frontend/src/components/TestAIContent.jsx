import React, { useState, useRef, useEffect } from 'react';
import { Send, Bot, User, Zap, Code, ShieldCheck, Clock, Activity, Target } from 'lucide-react';
import API from '../utils/apiClient';

export default function TestAIContent({ agentId }) {
  const [messages, setMessages] = useState([]);
  const [inputText, setInputText] = useState('');
  const [loading, setLoading] = useState(false);
  const [lastDebugMeta, setLastDebugMeta] = useState(null);
  const endOfMessagesRef = useRef(null);

  useEffect(() => {
    endOfMessagesRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const handleSend = async () => {
    if (!inputText.trim() || !agentId) return;

    const userMsg = { role: 'user', content: inputText.trim() };
    setMessages(prev => [...prev, userMsg]);
    setInputText('');
    setLoading(true);
    setLastDebugMeta(null);

    try {
      const res = await API.post(`/agents/${agentId}/chat/pipeline`, { text: userMsg.content });
      const data = res.data;

      if (data && data._debug) {
        setLastDebugMeta(data._debug);
      }

      let aiResponseText = '';
      if (data.type === 'TEXT') {
        aiResponseText = data.content || "No response content.";
      } else if (data.type === 'FLOW') {
        aiResponseText = `[Triggered Flow: ${data.flowName}]`;
      } else if (data.type === 'DIALOG') {
        aiResponseText = `[Triggered Dialog]`;
      } else {
        aiResponseText = "Unrecognized response type.";
      }

      setMessages(prev => [...prev, { role: 'agent', content: aiResponseText }]);
    } catch (err) {
      console.error('Test AI Chat Error:', err);
      setMessages(prev => [...prev, { role: 'agent', content: "Error communicating with AI pipeline." }]);
    } finally {
      setLoading(false);
    }
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  return (
    <div className="flex h-full gap-6">
      {/* LEFT PANE: Chat Sandbox */}
      <div className="flex-1 flex flex-col bg-white dark:bg-[#0f172a] rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden h-full">
        <div className="p-4 border-b border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/50 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Bot size={18} className="text-[#714B67]" />
            <h3 className="font-bold text-slate-800 dark:text-slate-200 text-sm">Test Sandbox</h3>
          </div>
          <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">Live Simulation</span>
        </div>
        
        <div className="flex-1 overflow-y-auto p-5 space-y-4 font-sans text-sm">
          {messages.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-full text-slate-400 dark:text-slate-500 space-y-3">
              <Zap size={32} className="opacity-20" />
              <p className="font-medium">Send a message to test your AI configuration.</p>
            </div>
          ) : (
            messages.map((m, idx) => (
              <div key={idx} className={`flex gap-3 ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                {m.role === 'agent' && (
                  <div className="w-8 h-8 rounded-full bg-slate-100 dark:bg-slate-800 flex items-center justify-center flex-shrink-0">
                    <Bot size={14} className="text-[#714B67]" />
                  </div>
                )}
                <div className={`p-3.5 rounded-2xl max-w-[75%] whitespace-pre-wrap break-all leading-relaxed ${
                  m.role === 'user' 
                    ? 'bg-[#714B67] text-white rounded-tr-sm' 
                    : 'bg-slate-50 dark:bg-slate-800/50 text-slate-700 dark:text-slate-300 border border-slate-100 dark:border-slate-800 rounded-tl-sm'
                }`}>
                  {m.content}
                </div>
                {m.role === 'user' && (
                  <div className="w-8 h-8 rounded-full bg-slate-100 dark:bg-slate-800 flex items-center justify-center flex-shrink-0">
                    <User size={14} className="text-slate-500" />
                  </div>
                )}
              </div>
            ))
          )}
          {loading && (
            <div className="flex gap-3 justify-start items-center text-slate-400 text-xs italic">
               <Bot size={14} className="animate-pulse" />
               Processing pipeline...
            </div>
          )}
          <div ref={endOfMessagesRef} />
        </div>

        <div className="p-4 border-t border-slate-100 dark:border-slate-800 bg-white dark:bg-[#0f172a]">
          <div className="relative flex items-end gap-3">
            <textarea
              className="flex-1 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-3 text-sm text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-[#714B67]/20 focus:border-[#714B67]/50 resize-none"
              rows={2}
              placeholder="Type your test message..."
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              onKeyDown={handleKeyDown}
            />
            <button
              onClick={handleSend}
              disabled={loading || !inputText.trim()}
              className="bg-[#714B67] hover:bg-[#56354e] disabled:opacity-50 text-white p-3.5 rounded-xl transition-all flex items-center justify-center h-[52px] w-[52px] flex-shrink-0 cursor-pointer"
            >
              <Send size={18} />
            </button>
          </div>
        </div>
      </div>

      {/* RIGHT PANE: Debugger */}
      <div className="w-[320px] flex flex-col bg-slate-50 dark:bg-[#0f172a] rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm h-full overflow-y-auto">
        <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex items-center gap-2 sticky top-0 bg-slate-50 dark:bg-[#0f172a] z-10">
          <Code size={18} className="text-slate-600 dark:text-slate-400" />
          <h3 className="font-bold text-slate-800 dark:text-slate-200 text-sm">Pipeline Debugger</h3>
        </div>

        <div className="p-5 space-y-6">
          {!lastDebugMeta ? (
            <div className="text-center text-slate-400 dark:text-slate-500 text-xs italic mt-10">
              Awaiting message execution...
            </div>
          ) : (
            <>
              <div className="space-y-2">
                <h4 className="text-[10px] font-black uppercase text-slate-400 tracking-wider flex items-center gap-1.5">
                  <Target size={12} /> Execution Result
                </h4>
                <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-3 shadow-sm">
                  <div className="flex justify-between items-center mb-2">
                    <span className="text-xs text-slate-500">Latency</span>
                    <span className="text-xs font-mono font-bold text-emerald-600">{lastDebugMeta.latencyMs}ms</span>
                  </div>
                  <div className="flex justify-between items-center mb-2">
                    <span className="text-xs text-slate-500">Modules Checked</span>
                    <span className="text-xs font-mono font-bold text-slate-700 dark:text-slate-300">
                      {lastDebugMeta.modulesChecked?.length || 0}
                    </span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-xs text-slate-500">Resolved By</span>
                    <span className="text-[10px] font-bold text-indigo-600 bg-indigo-50 px-2 py-0.5 rounded border border-indigo-100 uppercase">
                      {lastDebugMeta.finalModule || 'None'}
                    </span>
                  </div>
                </div>
              </div>

              {lastDebugMeta.matchedIntent && (
                <div className="space-y-2">
                  <h4 className="text-[10px] font-black uppercase text-slate-400 tracking-wider flex items-center gap-1.5">
                    <ShieldCheck size={12} /> Intent Matching
                  </h4>
                  <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-3 shadow-sm">
                    <div className="mb-2">
                      <p className="text-[10px] text-slate-500 uppercase tracking-wider font-bold mb-1">Matched Intent</p>
                      <p className="text-sm font-semibold text-slate-800 dark:text-slate-200">{lastDebugMeta.matchedIntent}</p>
                    </div>
                    <div>
                      <p className="text-[10px] text-slate-500 uppercase tracking-wider font-bold mb-1">Confidence Score</p>
                      <div className="flex items-center gap-2">
                        <div className="flex-1 bg-slate-100 dark:bg-slate-800 h-2 rounded-full overflow-hidden">
                          <div 
                            className="bg-emerald-500 h-full rounded-full" 
                            style={{ width: `${(lastDebugMeta.confidence || 0) * 100}%` }}
                          />
                        </div>
                        <span className="text-xs font-mono font-bold text-emerald-600">
                          {((lastDebugMeta.confidence || 0) * 100).toFixed(0)}%
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              <div className="space-y-2">
                <h4 className="text-[10px] font-black uppercase text-slate-400 tracking-wider flex items-center gap-1.5">
                  <Activity size={12} /> Execution Trace
                </h4>
                <div className="bg-slate-800 dark:bg-black rounded-xl p-3 font-mono text-[10px] text-emerald-400 overflow-x-auto shadow-sm">
                  <pre>
                    {JSON.stringify(lastDebugMeta, null, 2)}
                  </pre>
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
