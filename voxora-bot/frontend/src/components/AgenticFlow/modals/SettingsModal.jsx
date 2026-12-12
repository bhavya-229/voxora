import React, { useState, useEffect } from 'react';
import { X, Settings } from 'lucide-react';
import { useFlowStore } from '../../../store/useFlowStore';
import API from '../../../utils/apiClient';

const PROVIDER_MODELS = {
  gemini: [
    { value: 'gemini-2.5-flash-lite', label: 'gemini-2.5-flash-lite' },
    { value: 'gemini-3.1-flash-lite', label: 'gemini-3.1-flash-lite' }
  ],
  groq: [
    { value: 'llama-3.3-70b-versatile', label: 'llama-3.3-70b-versatile' },
    { value: 'llama-3.1-8b-instant', label: 'llama-3.1-8b-instant' },
    { value: 'mixtral-8x7b-32768', label: 'mixtral-8x7b-32768' }
  ],
  openai: [
    { value: 'gpt-4o-mini', label: 'gpt-4o-mini' },
    { value: 'gpt-4o', label: 'gpt-4o' }
  ]
};

export default function SettingsModal({
  settingsPrompt,
  setSettingsPrompt,
  settingsProvider,
  setSettingsProvider,
  settingsModel,
  setSettingsModel,
  settingsTemperature,
  setSettingsTemperature,
  settingsMaxTokens,
  setSettingsMaxTokens,
  settingsTopP,
  setSettingsTopP,
  settingsFreqPenalty,
  setSettingsFreqPenalty,
  settingsPresPenalty,
  setSettingsPresPenalty,
  settingsStopSequences,
  setSettingsStopSequences,
  setIsSettingsOpen,
  currentGroup,
  updateNodeData,
  saveFlow,
  targetAgentId,
  loadAuditLogs
}) {
  const [customModels, setCustomModels] = useState([]);
  useEffect(() => {
    API.get('/managed-models')
      .then(res => setCustomModels(res.data.filter(m => m.status === 'active')))
      .catch(console.error);
  }, []);

  const handleProviderChange = (e) => {
    const newProvider = e.target.value;
    setSettingsProvider(newProvider);
    
    // Set default model for the new provider
    const defaultModels = {
      gemini: 'gemini-2.5-flash-lite',
      groq: 'llama-3.3-70b-versatile',
      openai: 'gpt-4o-mini',
      anthropic: 'claude-3-5-sonnet-latest',
      mistral: 'mistral-large-latest',
      ollama: 'llama3.2:3b'
    };
    setSettingsModel(defaultModels[newProvider] || '');
  };

  return (
    <div className="fixed inset-0 bg-slate-900/40 dark:bg-slate-950/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
      <div className="bg-white dark:bg-[#0f172a] rounded-2xl border dark:border-slate-800 shadow-2xl w-full max-w-lg overflow-hidden flex flex-col max-h-[90vh]">
        <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between bg-slate-50/50 dark:bg-slate-900/50 flex-shrink-0">
          <div className="flex items-center gap-2">
            <Settings className="w-5 h-5 text-[#714B67]" />
            <h2 className="text-sm font-bold text-slate-800 dark:text-white">AgenticFlow Settings</h2>
          </div>
          <button onClick={() => setIsSettingsOpen(false)} className="text-slate-400 hover:text-slate-600 dark:text-slate-500 dark:hover:text-slate-350 transition-colors cursor-pointer">
            <X size={20} />
          </button>
        </div>
        
        <div className="p-6 overflow-y-auto space-y-5 flex-1 bg-slate-50/20 dark:bg-slate-900/10">
          {/* Global System Prompt */}
          <div className="space-y-1.5">
            <label className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider block text-left">Global System Prompt</label>
            <p className="text-[9px] text-slate-400 dark:text-slate-500 leading-normal text-left">This system prompt will prefix all LLM prompt nodes inside this variant flow.</p>
            <textarea 
              rows={4}
              value={settingsPrompt} 
              onChange={(e) => setSettingsPrompt(e.target.value)} 
              placeholder="e.g. You are a helpful booking assistant for our restaurant..." 
              className="w-full px-3 py-2.5 border border-slate-200 dark:border-slate-800 rounded-lg bg-slate-50/50 dark:bg-slate-900 text-xs font-semibold text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-[#714B67]/15 focus:border-[#714B67]/40 transition-all placeholder:font-normal placeholder:text-slate-400 resize-none mt-1 leading-relaxed text-left" 
            />
          </div>

          {/* Provider & Model */}
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider block text-left">LLM Provider</label>
              <select value={settingsProvider} onChange={handleProviderChange} className="w-full px-3 py-2 border border-slate-200 dark:border-slate-800 rounded-lg bg-slate-50/50 dark:bg-[#0f172a] text-xs font-semibold text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-[#714B67]/15 focus:border-[#714B67]/40 transition-all appearance-none cursor-pointer">
                <option value="gemini" className="dark:bg-[#0f172a]">Google Gemini</option>
                <option value="groq" className="dark:bg-[#0f172a]">Groq Cloud Engine</option>
                <option value="openai" className="dark:bg-[#0f172a]">OpenAI (ChatGPT)</option>
              </select>
            </div>
            <div className="space-y-1.5">
              <label className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider block text-left">Model Selection</label>
              <select value={settingsModel} onChange={(e) => setSettingsModel(e.target.value)} className="w-full px-3 py-2 border border-slate-200 dark:border-slate-800 rounded-lg bg-slate-50/50 dark:bg-[#0f172a] text-xs font-semibold text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-[#714B67]/15 focus:border-[#714B67]/40 transition-all appearance-none cursor-pointer font-mono">
                <optgroup label="Default Models" className="dark:bg-[#0f172a]">
                  {(PROVIDER_MODELS[settingsProvider] || []).map(m => (
                    <option key={m.value} value={m.value} className="dark:bg-[#0f172a]">{m.label}</option>
                  ))}
                </optgroup>
                {customModels.filter(m => m.provider.toLowerCase() === settingsProvider.toLowerCase() && m.category !== 'voice').length > 0 && (
                  <optgroup label="Custom Models" className="dark:bg-[#0f172a]">
                    {customModels.filter(m => m.provider.toLowerCase() === settingsProvider.toLowerCase() && m.category !== 'voice').map(m => (
                      <option key={m.id} value={m.modelId} className="dark:bg-[#0f172a]">{m.name} ({m.modelId})</option>
                    ))}
                  </optgroup>
                )}
              </select>
            </div>
          </div>

          {/* Sliders */}
          {[
            { title: 'Temperature', val: settingsTemperature, set: setSettingsTemperature, min: 0, max: 2, step: 0.05, desc: "Controls randomness in the model's output." },
            { title: 'Max Tokens', val: settingsMaxTokens, set: setSettingsMaxTokens, min: 1, max: 4096, step: 1, desc: "Maximum number of tokens to generate." },
            { title: 'Top P', val: settingsTopP, set: setSettingsTopP, min: 0, max: 1, step: 0.05, desc: "Controls diversity via nucleus sampling." },
            { title: 'Frequency Penalty', val: settingsFreqPenalty, set: setSettingsFreqPenalty, min: 0, max: 2, step: 0.1, desc: "Decreases repeating info." },
            { title: 'Presence Penalty', val: settingsPresPenalty, set: setSettingsPresPenalty, min: 0, max: 2, step: 0.1, desc: "Encourages talking about new topics." }
          ].map((slider) => (
            <div key={slider.title} className="space-y-1 pt-1">
              <div className="flex justify-between items-center">
                <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">{slider.title}</label>
                <span className="font-mono text-xs font-bold text-[#714B67] bg-rose-50 dark:bg-rose-950/20 px-1.5 py-0.5 rounded border border-rose-100 dark:border-rose-900/30">{slider.val}</span>
              </div>
              <p className="text-[10px] text-slate-400 dark:text-slate-500 leading-tight text-left">{slider.desc}</p>
              <input 
                type="range" 
                min={slider.min} 
                max={slider.max} 
                step={slider.step} 
                value={slider.val} 
                onChange={(e) => slider.set(parseFloat(e.target.value))} 
                className="w-full h-1 bg-slate-200 dark:bg-slate-800 rounded-lg appearance-none cursor-pointer accent-[#714B67] mt-1" 
              />
            </div>
          ))}

          {/* Stop Sequences */}
          <div className="space-y-1.5 pt-1">
            <label className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider block text-left">Stop Sequences</label>
            <p className="text-[9px] text-slate-400 dark:text-slate-500 leading-normal text-left">Stop generation when these tokens are reached.</p>
            <textarea 
              rows={2} 
              value={settingsStopSequences} 
              onChange={(e) => setSettingsStopSequences(e.target.value)} 
              placeholder="Stop sequence..." 
              className="w-full px-3 py-2.5 border border-slate-200 dark:border-slate-800 rounded-lg bg-slate-50/50 dark:bg-slate-900 text-xs font-semibold text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-[#714B67]/15 focus:border-[#714B67]/40 transition-all placeholder:font-normal placeholder:text-slate-400 resize-none mt-1 font-mono text-[11px] text-left" 
            />
          </div>
        </div>

        <div className="p-4 border-t border-slate-100 dark:border-slate-800 bg-white dark:bg-[#0f172a] flex justify-end gap-3 flex-shrink-0">
          <button onClick={() => setIsSettingsOpen(false)} className="px-4 py-2 text-xs font-bold text-slate-500 dark:text-slate-450 border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 rounded-xl transition-all">Cancel</button>
          <button 
            onClick={async () => {
              const startNode = currentGroup?.canvasData?.nodes?.find(n => n.type === 'startNode');
              if (startNode) {
                updateNodeData(startNode.id, {
                  globalSystemPrompt: settingsPrompt,
                  provider: settingsProvider,
                  model: settingsModel,
                  temperature: settingsTemperature,
                  maxTokens: settingsMaxTokens,
                  topP: settingsTopP,
                  freqPenalty: settingsFreqPenalty,
                  presPenalty: settingsPresPenalty,
                  stopSequences: settingsStopSequences
                });
              }
              setIsSettingsOpen(false);
              await saveFlow(targetAgentId);
              loadAuditLogs();
            }} 
            className="px-4 py-2 text-xs font-bold text-white bg-[#714B67] hover:bg-[#56354e] rounded-xl shadow-md transition-all active:scale-[0.98]"
          >
            Save Settings
          </button>
        </div>
      </div>
    </div>
  );
}
