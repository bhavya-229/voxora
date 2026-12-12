import React, { useState, useEffect } from 'react';
import { SidebarCard, SidebarCardHeader } from '../common/SidebarCard';
import { selectCls, inputCls } from '../common/constants';
import InfoTooltip from '../common/InfoTooltip';
import API from '../../../utils/apiClient';

const PROVIDER_MODELS = {
  gemini: [
    { value: 'gemini-3.5-flash', label: 'gemini-3.5-flash' },
    { value: 'gemini-3.6-flash', label: 'gemini-3.6-flash' },
    { value: 'gemini-3.7-flash', label: 'gemini-3.7-flash' },
    { value: 'gemini-3.5-flash-lite', label: 'gemini-3.5-flash-lite' },
    { value: 'gemini-flash-lite-latest', label: 'gemini-flash-lite-latest' }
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

export default function LLMSettings({
  drawerProvider,
  setDrawerProvider,
  drawerModel,
  setDrawerModel,
  drawerTemperature,
  setDrawerTemperature,
  drawerMaxTokens,
  setDrawerMaxTokens,
  drawerTopP,
  setDrawerTopP,
  drawerFreqPenalty,
  setDrawerFreqPenalty,
  drawerPresPenalty,
  setDrawerPresPenalty,
  drawerStopSequences,
  setDrawerStopSequences,
  isLocked
}) {
  const [customModels, setCustomModels] = useState([]);
  useEffect(() => {
    API.get('/managed-models')
      .then(res => setCustomModels(res.data.filter(m => m.status === 'active')))
      .catch(console.error);
  }, []);

  const handleProviderChange = (e) => {
    const newProvider = e.target.value;
    setDrawerProvider(newProvider);
    
    // Set default model for the new provider
    const defaultModels = {
      gemini: 'gemini-3.5-flash',
      groq: 'llama-3.3-70b-versatile',
      openai: 'gpt-4o-mini',
      anthropic: 'claude-3-5-sonnet-latest',
      mistral: 'mistral-large-latest',
      ollama: 'llama3.2:3b'
    };
    setDrawerModel(defaultModels[newProvider] || '');
  };

  const [isOpen, setIsOpen] = useState(true);

  return (
    <SidebarCard>
      <SidebarCardHeader title="LLM Settings" isOpen={isOpen} onClick={() => setIsOpen(!isOpen)} />
      {isOpen && (
      <div className="p-3.5 space-y-4">
        <div className="space-y-1.5">
          <label className="text-[11px] font-bold text-slate-600 dark:text-slate-400 uppercase tracking-wide flex items-center">
            Provider <span className="text-[#714B67] mr-1">*</span>
            <InfoTooltip content="The AI service provider (e.g. Groq Cloud) used to run this node's LLM." />
          </label>
          <select value={drawerProvider} onChange={handleProviderChange} className={selectCls} disabled={isLocked}>
            <option value="gemini">Google Gemini</option>
            <option value="groq">Groq Cloud Engine</option>
            <option value="openai">OpenAI (ChatGPT)</option>
          </select>
        </div>
        <div className="space-y-1">
          <label className="text-[11px] font-bold text-slate-600 dark:text-slate-400 uppercase tracking-wide flex items-center">
            Model
            <InfoTooltip content="Select the LLM model if you want to use different LLM model for this node." />
          </label>
          <select value={drawerModel} onChange={(e) => setDrawerModel(e.target.value)} className={`${selectCls} mt-1`} disabled={isLocked}>
            <optgroup label="Default Models">
              {(PROVIDER_MODELS[drawerProvider] || []).map(m => (
                <option key={m.value} value={m.value}>{m.label}</option>
              ))}
            </optgroup>
            {customModels.filter(m => m.provider.toLowerCase() === drawerProvider.toLowerCase() && m.category !== 'voice').length > 0 && (
              <optgroup label="Custom Models">
                {customModels.filter(m => m.provider.toLowerCase() === drawerProvider.toLowerCase() && m.category !== 'voice').map(m => (
                  <option key={m.id} value={m.modelId}>{m.name} ({m.modelId})</option>
                ))}
              </optgroup>
            )}
          </select>
        </div>

        {[
          { title: 'Temperature', val: drawerTemperature, set: setDrawerTemperature, min: 0, max: 2, step: 0.05, desc: "Controls randomness in the model's output: lower values are more focused, higher values are more creative." },
          { title: 'Max Tokens', val: drawerMaxTokens, set: setDrawerMaxTokens, min: 1, max: 4096, step: 1, desc: "Maximum number of tokens (words/characters) the model can generate in a single response." },
          { title: 'Top P', val: drawerTopP, set: setDrawerTopP, min: 0, max: 1, step: 0.05, desc: "Controls diversity of the output via nucleus sampling: 0.9 means considering top 90% probability tokens." },
          { title: 'Frequency Penalty', val: drawerFreqPenalty, set: setDrawerFreqPenalty, min: 0, max: 2, step: 0.1, desc: "Decreases the model's likelihood to repeat the same lines or information." },
          { title: 'Presence Penalty', val: drawerPresPenalty, set: setDrawerPresPenalty, min: 0, max: 2, step: 0.1, desc: "Increases the model's likelihood to discuss new topics and details." }
        ].map((slider) => (
          <div key={slider.title} className="space-y-1 pt-1">
            <div className="flex justify-between items-center">
              <label className="text-xs font-semibold text-slate-700 dark:text-slate-350 flex items-center">
                {slider.title}
                <InfoTooltip content={slider.desc} />
              </label>
              <span className="font-mono text-xs font-bold text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 rounded">{slider.val}</span>
            </div>
            <input type="range" min={slider.min} max={slider.max} step={slider.step} value={slider.val} onChange={(e) => slider.set(parseFloat(e.target.value))} className="w-full h-1 bg-slate-200 dark:bg-slate-750 rounded-lg appearance-none cursor-pointer accent-[#714B67] mt-1.5" disabled={isLocked} />
          </div>
        ))}
        
        <div className="space-y-1.5 pt-1">
          <label className="text-[11px] font-bold text-slate-600 dark:text-slate-400 uppercase tracking-wide flex items-center">
            Stop Sequences
            <InfoTooltip content="Add sequences where the model should stop generating further tokens." />
          </label>
          <textarea rows={2} value={drawerStopSequences} onChange={(e) => setDrawerStopSequences(e.target.value)} placeholder="Type and press Enter to add stop sequence..." className={`${inputCls} resize-none mt-1 font-mono text-[11px]`} disabled={isLocked} />
        </div>
      </div>
      )}
    </SidebarCard>
  );
}
