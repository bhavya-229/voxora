import { showAlert, showSuccess, showError, showWarning, showConfirm } from '../../../utils/alertHelper';
import React, { useState, useEffect } from 'react';
import { SidebarCard, SidebarCardHeader, SidebarCardBody } from '../common/SidebarCard';
import Toggle from '../common/Toggle';
import { selectCls, inputCls } from '../common/constants';
import { ChevronDown } from 'lucide-react';
import InfoTooltip from '../common/InfoTooltip';
import API from '../../../utils/apiClient';
import { useFlowStore } from '../../../store/useFlowStore';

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

export default function PromptNodeConfig({
  selectedNode,
  isLocked,
  drawerGlobalNode,
  setDrawerGlobalNode,
  drawerStrictGuardrails,
  setDrawerStrictGuardrails,
  drawerEnableKnowledgeBase,
  setDrawerEnableKnowledgeBase,
  drawerCustomGuardrails,
  setDrawerCustomGuardrails,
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
  drawerIsStatic,
  setDrawerIsStatic,
  drawerPrompt,
  setDrawerPrompt,
  drawerSaveResponse,
  setDrawerSaveResponse,
  drawerVariable,
  setDrawerVariable,
  drawerShowUser,
  setDrawerShowUser,
  allVariables,
  startNode,
  customVariables,
  updateNodeData,
  newCustomVarName,
  setNewCustomVarName,
  drawerSkipInput,
  setDrawerSkipInput,
  drawerValidationType,
  setDrawerValidationType,
  drawerValidationErrorMessage,
  setDrawerValidationErrorMessage,
  drawerFormattingStyle,
  setDrawerFormattingStyle,
  drawerResponseType,
  setDrawerResponseType,
  drawerQuickReplies,
  setDrawerQuickReplies,
  drawerDateLockPast,
  setDrawerDateLockPast,
  drawerTimeMin,
  setDrawerTimeMin,
  drawerTimeMax,
  setDrawerTimeMax,
  drawerVariableMappings,
  setDrawerVariableMappings,
  drawerExtractionType,
  setDrawerExtractionType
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

  const [openSections, setOpenSections] = useState({
    nodeSettings: true,
    aiCore: false,
    inferenceParams: false,
    promptDirectives: true,
    responseCapture: false
  });

  const toggleSection = (key) => setOpenSections(prev => ({ ...prev, [key]: !prev[key] }));

  // Strict guardrails defaults to OFF, initialized by agentic flow
  // drawerStrictGuardrails boolean

  return (
    <>
      <SidebarCard>
        <SidebarCardHeader title="Node Settings" isOpen={openSections.nodeSettings} onClick={() => toggleSection('nodeSettings')} />
        {openSections.nodeSettings && (
          <div className="p-3.5 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs font-semibold text-slate-700 dark:text-slate-300 flex items-center">
                  Global Node Scope
                  <InfoTooltip content="Allow other nodes to jump to this node." />
                </p>
              </div>
              <Toggle checked={drawerGlobalNode} onChange={setDrawerGlobalNode} disabled={isLocked} />
            </div>
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs font-semibold text-slate-700 dark:text-slate-300 flex items-center">
                  Strict Guardrails
                  <InfoTooltip content="Prevent out-of-context answers & hallucinations" />
                </p>
              </div>
              <Toggle checked={drawerStrictGuardrails} onChange={setDrawerStrictGuardrails} disabled={isLocked} />
            </div>
            
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs font-semibold text-slate-700 dark:text-slate-300 flex items-center">
                  Wait for User Reply
                  <InfoTooltip content="When ON, the bot waits for the user's message. When OFF, it auto-proceeds to the next node." />
                </p>
              </div>
              <Toggle checked={!drawerSkipInput} onChange={(val) => setDrawerSkipInput(!val)} disabled={isLocked} />
            </div>
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs font-semibold text-slate-700 dark:text-slate-300 flex items-center">
                  Show Response to User
                  <InfoTooltip content="When ON, the prompt response is shown to the user. When OFF, the model output is hidden and the flow moves on." />
                </p>
              </div>
              <Toggle checked={drawerShowUser} onChange={setDrawerShowUser} disabled={isLocked} />
            </div>

            {drawerStrictGuardrails && (
              <div className="space-y-1.5 pt-2 border-t border-slate-100 dark:border-slate-800 animate-in fade-in slide-in-from-top-1 duration-150">
                <label className="text-[10px] font-bold text-slate-400 dark:text-slate-500 tracking-wider block text-left flex items-center">
                  Custom Guardrail Instructions
                  <InfoTooltip content="Specify additional rules for what is considered on-topic or off-topic for this specific node." />
                </label>
                <textarea
                  rows={3}
                  value={drawerCustomGuardrails}
                  onChange={(e) => setDrawerCustomGuardrails(e.target.value)}
                  placeholder="e.g. Accept any combination of names, alphanumeric codes, and testing inputs."
                  className={inputCls}
                  disabled={isLocked}
                />
              </div>
            )}
          </div>
        )}
      </SidebarCard>

      <SidebarCard>
        <SidebarCardHeader title="AI Core Framework" subtitle="Provider & model configuration" isOpen={openSections.aiCore} onClick={() => toggleSection('aiCore')} />
        {openSections.aiCore && (
          <SidebarCardBody>
            <div className="space-y-2.5">
              <div className="space-y-1.5">
                <label className="text-[10px] font-bold text-slate-400 dark:text-slate-555 uppercase tracking-wider flex items-center">
                  Provider
                  <InfoTooltip content="The AI service provider (e.g. Groq Cloud) used to run this node's LLM." />
                </label>
                <div className="relative">
                  <select value={drawerProvider} onChange={handleProviderChange} className={selectCls} disabled={isLocked}>
                    <option value="gemini">Google Gemini</option>
                    <option value="groq">Groq Cloud Engine</option>
                    <option value="openai">OpenAI (ChatGPT)</option>
                  </select>
                  <ChevronDown className="absolute right-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400 pointer-events-none" />
                </div>
              </div>
              <div className="space-y-1.5">
                <label className="text-[10px] font-bold text-slate-400 dark:text-slate-555 uppercase tracking-wider flex items-center">
                  Model
                  <InfoTooltip content="The specific AI model version used for generating responses." />
                </label>
                <div className="relative">
                  <select value={drawerModel} onChange={(e) => setDrawerModel(e.target.value)} className={`${selectCls} font-mono`} disabled={isLocked}>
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
                  <ChevronDown className="absolute right-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400 pointer-events-none" />
                </div>
              </div>
            </div>
          </SidebarCardBody>
        )}
      </SidebarCard>

      {!drawerIsStatic && (
        <SidebarCard>
          <SidebarCardHeader title="Inference Parameters" subtitle="Context window & generation controls" isOpen={openSections.inferenceParams} onClick={() => toggleSection('inferenceParams')} />
          {openSections.inferenceParams && (
            <SidebarCardBody>
              <div className="space-y-4">
                {[
                  { title: 'Temperature', val: drawerTemperature, set: setDrawerTemperature, min: 0, max: 2, step: 0.05, desc: "Controls randomness in the model's output: lower values are more focused, higher values are more creative." },
                  { title: 'Max Tokens', val: drawerMaxTokens, set: setDrawerMaxTokens, min: 1, max: 4096, step: 1, desc: "Maximum number of tokens (words/characters) the model can generate in a single response." }
                ].map((slider) => (
                  <div key={slider.title} className="space-y-1 pt-1">
                    <div className="flex justify-between items-center">
                      <label className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider flex items-center">
                        {slider.title}
                        <InfoTooltip content={slider.desc} />
                      </label>
                      <span className="font-mono text-xs font-bold text-[#714B67] bg-red-50 dark:bg-[#56354e]/20 px-2 py-0.5 rounded-md border border-red-100 dark:border-[#56354e]/50">{slider.val}</span>
                    </div>
                    <input type="range" min={slider.min} max={slider.max} step={slider.step} value={slider.val} onChange={(e) => slider.set(parseFloat(e.target.value))} className="w-full h-1.5 bg-slate-200 dark:bg-slate-700 rounded-full appearance-none cursor-pointer accent-[#714B67] mt-1.5" disabled={isLocked} />
                  </div>
                ))}
              </div>
            </SidebarCardBody>
          )}
        </SidebarCard>
      )}

      <SidebarCard>
        <div onClick={() => toggleSection('promptDirectives')} className="px-3.5 py-2.5 border-b border-slate-100 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-900/60 flex items-center justify-between cursor-pointer">
          <p className="text-[10px] font-bold text-slate-500 dark:text-slate-450 uppercase tracking-wider flex items-center">
            Prompt Directives
            <InfoTooltip content="Write instructions/rules for the AI to follow in dynamic mode, or the exact text to reply in static mode." />
          </p>
          <div className="flex items-center gap-2">
            <div className="flex bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-0.5 rounded-lg" onClick={(e) => e.stopPropagation()}>
              <button onClick={() => !isLocked && setDrawerIsStatic(false)} className={`px-2.5 py-1 text-[10px] font-bold rounded-md transition-all ${!drawerIsStatic ? 'bg-[#714B67] text-white shadow-sm' : 'text-slate-400'} ${isLocked ? 'cursor-not-allowed opacity-60' : ''}`}>Prompt</button>
              <button onClick={() => {
                if (isLocked) return;
                const state = useFlowStore.getState();
                const activeGroup = state.groups.find(g => g.id === state.activeGroupId);
                const edges = activeGroup?.canvasData?.edges || [];
                const incomingEdges = edges.filter(edge => edge.target === selectedNode?.id);
                if (incomingEdges.length > 1) {
                  state.showToast("Cannot switch to static message because this node has multiple incoming connections. To turn off global access, first delete the connections.", "error");
                  state.highlightIncomingEdges(selectedNode?.id);
                  return;
                }
                setDrawerIsStatic(true);
              }} className={`px-2.5 py-1 text-[10px] font-bold rounded-md transition-all ${drawerIsStatic ? 'bg-[#714B67] text-white shadow-sm' : 'text-slate-400'} ${isLocked ? 'cursor-not-allowed opacity-60' : ''}`}>Static</button>
            </div>
            <ChevronDown className={`w-3.5 h-3.5 text-slate-400 transition-transform ${openSections.promptDirectives ? 'rotate-180' : ''}`} />
          </div>
        </div>
        
        {openSections.promptDirectives && (
          <SidebarCardBody>
            <textarea rows={5} value={drawerPrompt} onChange={(e) => setDrawerPrompt(e.target.value)} placeholder={drawerIsStatic ? 'Enter plain text response...' : 'Enter prompt rules and logic...'} className="w-full px-3 py-2.5 border border-slate-200 dark:border-slate-800 rounded-lg bg-slate-50/50 dark:bg-slate-900/50 text-[11px] font-mono text-slate-650 dark:text-slate-300 focus:outline-none leading-relaxed resize-none transition-all placeholder:font-sans placeholder:text-slate-400 dark:placeholder:text-slate-550" disabled={isLocked} />

            <div className="space-y-4 pt-4 mt-2 border-t border-slate-100 dark:border-slate-800">
              {!drawerIsStatic && (
                <>
                  <div className="space-y-1.5 pt-1">
                    <label className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider flex items-center">
                      Response Formatting Style
                      <InfoTooltip content="Set strict output structuring rules." />
                    </label>
                    <div className="relative">
                      <select value={drawerFormattingStyle} onChange={(e) => setDrawerFormattingStyle(e.target.value)} className={selectCls} disabled={isLocked}>
                        <option value="standard">Standard (Default)</option>
                        <option value="concise">Concise & Direct</option>
                        <option value="bulleted">Bulleted List</option>
                        <option value="step_by_step">Step-by-step (Newlines)</option>
                      </select>
                      <ChevronDown className="absolute right-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400 pointer-events-none" />
                    </div>
                  </div>

                  <div className="space-y-1.5 pt-1">
                    <label className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider flex items-center">
                      Stop Sequences
                      <InfoTooltip content="Add sequences where the model should stop generating further tokens." />
                    </label>
                    <textarea rows={2} value={drawerStopSequences} onChange={(e) => setDrawerStopSequences(e.target.value)} placeholder="Type and press Enter to add stop sequence..." className={`${inputCls} resize-none mt-1 font-mono text-[11px]`} disabled={isLocked} />
                  </div>
                </>
              )}

              <div className="space-y-1.5 pt-1">
                <label className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider flex items-center">
                  Response Widget Type
                  <InfoTooltip content="Choose the UI component presented to the user." />
                </label>
                <div className="relative">
                  <select value={drawerResponseType} onChange={(e) => setDrawerResponseType(e.target.value)} className={selectCls} disabled={isLocked}>
                    <option value="text">Free Text</option>
                    <option value="quick_reply">Quick Replies / Buttons</option>
                    <option value="date">Date Picker</option>
                    <option value="time">Time Picker</option>
                  </select>
                  <ChevronDown className="absolute right-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400 pointer-events-none" />
                </div>
              </div>

              {drawerResponseType === 'quick_reply' && (
                <div className="space-y-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                  <label className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Quick Reply Options</label>
                  {(drawerQuickReplies || []).map((qr, idx) => (
                    <div key={idx} className="flex items-center gap-2">
                      <input type="text" value={qr.label || ''} onChange={(e) => {
                        const newQr = [...drawerQuickReplies];
                        newQr[idx] = { ...newQr[idx], label: e.target.value };
                        setDrawerQuickReplies(newQr);
                      }} className={inputCls} placeholder="Button label" disabled={isLocked} />
                      {!isLocked && (
                        <button onClick={() => setDrawerQuickReplies(drawerQuickReplies.filter((_, i) => i !== idx))} className="p-1 text-red-500 hover:bg-red-50 rounded">X</button>
                      )}
                    </div>
                  ))}
                  {!isLocked && (
                    <button onClick={() => setDrawerQuickReplies([...(drawerQuickReplies || []), { label: '' }])} className="text-xs text-[#714B67] font-bold hover:underline">+ Add Option</button>
                  )}
                </div>
              )}

              {drawerResponseType === 'date' && (
                <div className="flex items-center justify-between pt-2 border-t border-slate-100 dark:border-slate-800">
                  <div>
                    <p className="text-xs font-semibold text-slate-700 dark:text-slate-300 flex items-center">
                      Lock Previous Dates
                    </p>
                  </div>
                  <Toggle checked={drawerDateLockPast} onChange={setDrawerDateLockPast} disabled={isLocked} />
                </div>
              )}

              {drawerResponseType === 'time' && (
                <div className="space-y-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                  <div className="flex gap-2">
                    <div className="flex-1 space-y-1">
                      <label className="text-[10px] font-bold text-slate-500 uppercase">Min Time</label>
                      <input type="time" value={drawerTimeMin} onChange={(e) => setDrawerTimeMin(e.target.value)} className={inputCls} disabled={isLocked} />
                    </div>
                    <div className="flex-1 space-y-1">
                      <label className="text-[10px] font-bold text-slate-500 uppercase">Max Time</label>
                      <input type="time" value={drawerTimeMax} onChange={(e) => setDrawerTimeMax(e.target.value)} className={inputCls} disabled={isLocked} />
                    </div>
                  </div>
                </div>
              )}

              <div className="space-y-1.5 pt-2 border-t border-slate-100 dark:border-slate-800">
                <label className="text-[10px] font-bold text-slate-405 uppercase tracking-wider flex items-center text-slate-400">
                  Input Validation
                  <InfoTooltip content="Select the type of user response validation required before proceeding." />
                </label>
                <div className="relative">
                  <select
                    value={drawerValidationType || 'none'}
                    onChange={(e) => setDrawerValidationType(e.target.value)}
                    className={selectCls}
                    disabled={isLocked}
                  >
                    <option value="none">None (Accept Any)</option>
                    <option value="text">Text Only</option>
                    <option value="number">Number Only</option>
                    <option value="phone">10-Digit Phone Number</option>
                    <option value="email">Email Address</option>
                  </select>
                  <ChevronDown className="absolute right-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400 pointer-events-none" />
                </div>
              </div>

              {drawerValidationType && drawerValidationType !== 'none' && (
                <div className="space-y-1.5 pt-1 animate-in fade-in slide-in-from-top-1 duration-150">
                  <label className="text-[10px] font-bold text-slate-405 uppercase tracking-wider flex items-center text-slate-400">
                    Validation Error Message
                    <InfoTooltip content="The warning message sent to the user when their input fails validation." />
                  </label>
                  <input
                    type="text"
                    value={drawerValidationErrorMessage || ''}
                    onChange={(e) => setDrawerValidationErrorMessage(e.target.value)}
                    placeholder="Invalid input. Please try again."
                    className={inputCls}
                    disabled={isLocked}
                  />
                </div>
              )}
            </div>
          </SidebarCardBody>
        )}
      </SidebarCard>

      <SidebarCard>
        <SidebarCardHeader title="Response Capture" subtitle="Persist context to system variables" isOpen={openSections.responseCapture} onClick={() => toggleSection('responseCapture')} />
        {openSections.responseCapture && (
          <SidebarCardBody>
            <div className="space-y-3.5">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs font-semibold text-slate-700 dark:text-slate-300 flex items-center">
                    Save User Response
                    <InfoTooltip content="Enable this to save the user's message into a custom variable." />
                  </p>
                </div>
                <Toggle checked={drawerSaveResponse} onChange={setDrawerSaveResponse} disabled={isLocked} />
              </div>
               {drawerSaveResponse && (
                <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-1.5 animate-in fade-in slide-in-from-top-1 duration-200">
                  <label className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider flex items-center">
                    Variable Destination
                    <InfoTooltip content="Select the variable parameter where the user's response will be saved." />
                  </label>
                  <div className="relative">
                    <select value={drawerVariable} onChange={(e) => setDrawerVariable(e.target.value)} className={`${selectCls} font-mono`} disabled={isLocked}>
                      <option value="">— select variable —</option>
                      {allVariables && allVariables.length > 0 && allVariables.map(v => (
                        <option key={v} value={v}>{v}</option>
                      ))}
                    </select>
                    <ChevronDown className="absolute right-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400 pointer-events-none" />
                  </div>
                  
                  {!isLocked && (
                    <div className="pt-2 flex items-center gap-2">
                      <input 
                        type="text" 
                        placeholder="Add custom var (e.g. user_age)" 
                        value={newCustomVarName}
                        onChange={(e) => setNewCustomVarName(e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, ''))}
                        className={`${inputCls} flex-1`}
                      />
                      <button
                        type="button"
                        onClick={() => {
                          if (newCustomVarName.trim() && startNode) {
                            const varName = newCustomVarName.trim();
                            if (!allVariables.includes(varName)) {
                              const newCustomVars = [...customVariables, varName];
                              updateNodeData(startNode.id, { customVariables: newCustomVars });
                              setDrawerVariable(varName);
                              setNewCustomVarName('');
                            } else {
                              showAlert("Variable already exists!");
                            }
                          }
                        }}
                        className="px-2.5 py-1.5 bg-[#714B67] hover:bg-[#56354e] text-white text-[11px] font-bold rounded-lg transition-colors shadow-sm"
                      >
                        Add
                      </button>
                    </div>
                  )}
                </div>
              )}

              <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-3.5">
                <div className="space-y-1.5">
                  <label className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider flex items-center">
                    Value Extraction Type
                    <InfoTooltip content="Defines how the LLM extracts info from the user's message." />
                  </label>
                  <div className="relative">
                    <select value={drawerExtractionType} onChange={(e) => setDrawerExtractionType(e.target.value)} className={selectCls} disabled={isLocked}>
                      <option value="raw">Raw Message (Default)</option>
                      <option value="extract_number">Extract Digits/Numbers Only</option>
                      <option value="extract_date">Extract Date Only</option>
                      <option value="multi_variable">Multi-Variable JSON Map</option>
                    </select>
                    <ChevronDown className="absolute right-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400 pointer-events-none" />
                  </div>
                </div>

                {drawerExtractionType === 'multi_variable' && (
                  <div className="space-y-2 pt-2">
                    <label className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Multi-Variable Mappings</label>
                    <p className="text-[10px] text-slate-500 leading-tight mb-2">Map specific intents or entities from the user's response to custom variables.</p>
                    {(drawerVariableMappings || []).map((mapping, idx) => (
                      <div key={idx} className="flex items-center gap-2">
                        <input type="text" value={mapping.description || ''} onChange={(e) => {
                          const newMap = [...drawerVariableMappings];
                          newMap[idx] = { ...newMap[idx], description: e.target.value };
                          setDrawerVariableMappings(newMap);
                        }} className={`${inputCls} w-1/2`} placeholder="e.g., Guest Count" disabled={isLocked} />
                        
                        <select value={mapping.variable || ''} onChange={(e) => {
                          const newMap = [...drawerVariableMappings];
                          newMap[idx] = { ...newMap[idx], variable: e.target.value };
                          setDrawerVariableMappings(newMap);
                        }} className={`${selectCls} w-1/2`} disabled={isLocked}>
                          <option value="">— select var —</option>
                          {allVariables && allVariables.map(v => (
                            <option key={v} value={v}>{v}</option>
                          ))}
                        </select>

                        {!isLocked && (
                          <button onClick={() => setDrawerVariableMappings(drawerVariableMappings.filter((_, i) => i !== idx))} className="p-1 text-red-500 hover:bg-red-50 rounded">X</button>
                        )}
                      </div>
                    ))}
                    {!isLocked && (
                      <button onClick={() => setDrawerVariableMappings([...(drawerVariableMappings || []), { description: '', variable: '' }])} className="text-xs text-[#714B67] font-bold hover:underline">+ Add Mapping</button>
                    )}
                  </div>
                )}
              </div>
            </div>
          </SidebarCardBody>
        )}
      </SidebarCard>
    </>
  );
}
