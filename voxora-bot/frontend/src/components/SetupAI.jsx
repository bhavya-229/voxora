import { showAlert, showSuccess, showError, showWarning, showConfirm } from '../utils/alertHelper';
import React, { useState, useEffect } from 'react';
import {
  ChevronDown, ChevronUp,
  Search, Plus, Settings, ArrowLeft, Eye, Pencil, Settings2, Info, Trash2, GripVertical, Database, GitBranch, X, Layers, Edit2, Brain
} from 'lucide-react';
import API from '../utils/apiClient';
import SetupAISidebar from './SetupAISidebar';
import InfoTooltip from './AgenticFlow/common/InfoTooltip';
import TestAIContent from './TestAIContent';
import SnippetSection from './SnippetSection';

// ========== TOGGLE SWITCH ==========
function Toggle({ enabled, onChange }) {
  return (
    <button
      onClick={() => onChange(!enabled)}
      className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors focus:outline-none ${
        enabled ? 'bg-green-500' : 'bg-slate-200'
      }`}
    >
      <span
        className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${
          enabled ? 'translate-x-6' : 'translate-x-1'
        }`}
      />
    </button>
  );
}

// ========== ADD / EDIT AGENT FORM (full-page inline) ==========
const DEFAULT_TOOLS = [
  { id: 'transition', label: 'Transition (Flow Redirect)', icon: GitBranch },
  { id: 'knowledge_base', label: 'Knowledge Base (Qdrant)', icon: Database },
];

function AgentForm({ agentId, editingAgent, onBack, onSaved }) {
  const [formData, setFormData] = useState({
    name: editingAgent?.name || '',
    prompt: editingAgent?.prompt || '### default Instructions that are common across the agents here..',
    model: editingAgent?.model || 'gemini-3.1-flash-lite',
    temperature: editingAgent?.temperature ?? 0.7,
    maxTokens: editingAgent?.maxTokens ?? 200,
    topP: editingAgent?.topP ?? 0.9,
    frequencyPenalty: editingAgent?.frequencyPenalty ?? 0,
    presencePenalty: editingAgent?.presencePenalty ?? 0,
    stopSequence: editingAgent?.stopSequence || '',
    tools: editingAgent?.tools || ['transition'],
    voiceModel: editingAgent?.voiceModel || '',
    sttModel: editingAgent?.sttModel || '',
    voiceRate: editingAgent?.voiceRate ?? 1.0,
    voicePitch: editingAgent?.voicePitch ?? 1.0,
    voiceLang: editingAgent?.voiceLang || 'en-US'
  });
  const [toolSearch, setToolSearch] = useState('');
  const [showSettings, setShowSettings] = useState(false);
  const [customModels, setCustomModels] = useState([]);

  useEffect(() => {
    API.get('/managed-models')
      .then(res => setCustomModels(res.data.filter(m => m.status === 'active')))
      .catch(console.error);
  }, []);

  const toggleTool = (toolId) => {
    setFormData(prev => ({
      ...prev,
      tools: prev.tools.includes(toolId)
        ? prev.tools.filter(t => t !== toolId)
        : [...prev.tools, toolId],
    }));
  };

  const handleSave = async () => {
    try {
      if (editingAgent) {
        await API.put(`/agents/${agentId}/agentm/${editingAgent.id}`, formData);
      } else {
        await API.post(`/agents/${agentId}/agentm`, formData);
      }
      onSaved();
    } catch (err) {
      console.error(err);
      showError('Failed to save agent');
    }
  };

  const filteredTools = DEFAULT_TOOLS.filter(t =>
    t.label.toLowerCase().includes(toolSearch.toLowerCase())
  );

  return (
    <div className="flex flex-col h-full">
      {/* Header bar */}
      <div className="px-7 py-4 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0f172a] flex items-center justify-between shrink-0">
        <div className="flex items-center gap-3">
          <button
            onClick={onBack}
            className="text-slate-500 dark:text-slate-400 dark:text-slate-500 hover:text-slate-800 dark:text-slate-200 transition-colors"
          >
            <ArrowLeft size={18} />
          </button>
          <h1 className="text-base font-semibold text-slate-800 dark:text-slate-200">
            {editingAgent ? editingAgent.name : 'Add Agent'}
          </h1>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={handleSave}
            className="px-4 py-2 bg-[#714B67] text-white rounded-lg text-sm font-semibold hover:bg-[#d63d60] transition-colors"
          >
            Save changes
          </button>
          <button
            onClick={() => setShowSettings(s => !s)}
            className={`p-2 rounded-lg transition-colors ${showSettings ? 'bg-slate-200 text-slate-800 dark:text-slate-200' : 'text-slate-500 dark:text-slate-400 dark:text-slate-500 hover:text-slate-800 dark:text-slate-200 hover:bg-slate-100'}`}
          >
            <Settings2 size={18} />
          </button>
        </div>
      </div>

      {/* Body — two columns */}
      <div className="flex flex-1 overflow-hidden">
        {/* Left: form */}
        <div className="flex-1 overflow-y-auto p-7 space-y-5">
          {/* Agent name */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl p-5">
            <label className="block text-sm font-medium text-slate-600 dark:text-slate-300 mb-2">Agent name</label>
            <input
              type="text"
              value={formData.name}
              onChange={e => setFormData({ ...formData, name: e.target.value })}
              placeholder="Enter Agent name"
              disabled={editingAgent?.name === 'Master_agent'}
              className={`w-full border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#714B67]/20 focus:border-[#714B67] ${editingAgent?.name === 'Master_agent' ? 'bg-slate-100 text-slate-500 dark:text-slate-400 dark:text-slate-500 cursor-not-allowed' : ''}`}
            />
          </div>

          {/* Prompt */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl p-5 flex flex-col flex-1">
            <label className="block text-sm font-medium text-slate-600 dark:text-slate-300 mb-2">Enter your prompt</label>
            <textarea
              rows={16}
              value={formData.prompt}
              onChange={e => setFormData({ ...formData, prompt: e.target.value })}
              className="w-full font-mono text-sm border border-slate-200 dark:border-slate-700 rounded-lg p-3 resize-none focus:outline-none focus:ring-2 focus:ring-[#714B67]/20 focus:border-[#714B67] text-slate-500 dark:text-slate-400 dark:text-slate-500 placeholder:text-slate-300"
            />
          </div>
        </div>

        {/* Right: Tools / Settings panel */}
        <div className="w-72 shrink-0 border-l border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0f172a] flex flex-col overflow-hidden">
          <div className="px-5 pt-5 pb-3 border-b border-slate-100 dark:border-slate-800 flex justify-between items-center">
            <h2 className="text-sm font-semibold text-slate-800 dark:text-slate-200">
              {showSettings ? 'LLM Settings' : 'Tools'}
            </h2>
          </div>

          {showSettings ? (
            /* --- SETTINGS VIEW --- */
            <div className="flex-1 overflow-y-auto p-5 space-y-5">
              <div>
                <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300 mb-1">Select LLM Model</label>
                <select
                  value={formData.model}
                  onChange={e => setFormData({ ...formData, model: e.target.value })}
                  className="w-full border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-2 text-sm"
                >
                  <option value="">Select a Model</option>
                <optgroup label="Default Models">
                    <option value="gemini-3.1-flash-lite">Gemini 3.1 Flash Lite</option>
                    <option value="llama-3.1-8b-instant">llama-3.1-8b-instant</option>
                    <option value="llama-3.3-70b-versatile">llama-3.3-70b-versatile</option>
                    <option value="mixtral-8x7b-32768">mixtral-8x7b-32768</option>
                  </optgroup>
                  {customModels.filter(m => m.category !== 'voice').length > 0 && (
                    <optgroup label="Custom Models">
                      {customModels.filter(m => m.category !== 'voice').map(m => (
                        <option key={m.id} value={m.modelId}>{m.name} ({m.provider})</option>
                      ))}
                    </optgroup>
                  )}
                </select>
              </div>
              {[
                { key: 'temperature', label: 'Temperature', min: 0, max: 2, step: 0.05 },
                { key: 'maxTokens', label: 'Maximum Length', min: 1, max: 4096, step: 1 },
                { key: 'topP', label: 'Top P', min: 0, max: 1, step: 0.05 },
                { key: 'frequencyPenalty', label: 'Frequency Penalty', min: 0, max: 2, step: 0.05 },
                { key: 'presencePenalty', label: 'Presence Penalty', min: 0, max: 2, step: 0.05 },
              ].map(({ key, label, min, max, step }) => (
                <div key={key}>
                  <div className="flex justify-between items-center mb-1">
                    <label className="text-sm font-semibold text-slate-700 dark:text-slate-300">{label}</label>
                    <span className="text-xs font-mono text-[#714B67] dark:text-rose-300">{formData[key]}</span>
                  </div>
                  <input
                    type="range" min={min} max={max} step={step}
                    value={formData[key]}
                    onChange={e => setFormData({
                      ...formData,
                      [key]: step < 1 ? parseFloat(e.target.value) : parseInt(e.target.value)
                    })}
                    className="w-full accent-[#714B67]"
                  />
                </div>
              ))}
              <div>
                <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300 mb-1">Stop Sequence</label>
                <input
                  type="text"
                  value={formData.stopSequence}
                  onChange={e => setFormData({ ...formData, stopSequence: e.target.value })}
                  placeholder="Enter Stop Sequence"
                  className="w-full border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-2 text-sm"
                />
              </div>

              <div className="pt-4 border-t border-slate-100 dark:border-slate-800 space-y-4">
                <h4 className="text-[11px] font-black text-slate-800 dark:text-slate-200 uppercase tracking-widest">Voice Call Settings</h4>
                
                <div>
                  <label className="block text-[11px] font-bold text-slate-500 dark:text-slate-400 dark:text-slate-500 mb-1">Voice Agent / Model (TTS)</label>
                  <select
                    value={formData.voiceModel}
                    onChange={e => setFormData({ ...formData, voiceModel: e.target.value })}
                    className="w-full border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-2 text-xs"
                  >
                    <option value="">Browser settings</option>
                    {customModels.filter(m => ['voice', 'tts'].includes(m.category)).map(m => (
                      <option key={m.id} value={m.modelId}>{m.name} ({m.provider})</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-500 dark:text-slate-400 dark:text-slate-500 mb-1">Speech to Text (STT) Model</label>
                  <select
                    value={formData.sttModel}
                    onChange={e => setFormData({ ...formData, sttModel: e.target.value })}
                    className="w-full border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-2 text-xs"
                  >
                    <option value="">Browser settings</option>
                    {customModels.filter(m => m.category === 'stt').map(m => (
                      <option key={m.id} value={m.modelId}>{m.name} ({m.provider})</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-500 dark:text-slate-400 dark:text-slate-500 mb-1">Voice Language</label>
                  <select
                    value={formData.voiceLang}
                    onChange={e => setFormData({ ...formData, voiceLang: e.target.value })}
                    className="w-full border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-2 text-xs"
                  >
                    <option value="en-US">English (US)</option>
                    <option value="en-GB">English (UK)</option>
                    <option value="es-ES">Spanish (Spain)</option>
                    <option value="fr-FR">French (France)</option>
                    <option value="de-DE">German (Germany)</option>
                    <option value="hi-IN">Hindi (India)</option>
                  </select>
                </div>

                <div>
                  <div className="flex justify-between items-center mb-1">
                    <label className="text-xs font-semibold text-slate-750">Voice Rate</label>
                    <span className="text-xs font-mono text-[#714B67] dark:text-rose-300">{formData.voiceRate}</span>
                  </div>
                  <input
                    type="range" min="0.5" max="2.0" step="0.1"
                    value={formData.voiceRate}
                    onChange={e => setFormData({ ...formData, voiceRate: parseFloat(e.target.value) })}
                    className="w-full h-1 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-[#714B67]"
                  />
                </div>

                <div>
                  <div className="flex justify-between items-center mb-1">
                    <label className="text-xs font-semibold text-slate-750">Voice Pitch</label>
                    <span className="text-xs font-mono text-[#714B67] dark:text-rose-300">{formData.voicePitch}</span>
                  </div>
                  <input
                    type="range" min="0.5" max="2.0" step="0.1"
                    value={formData.voicePitch}
                    onChange={e => setFormData({ ...formData, voicePitch: parseFloat(e.target.value) })}
                    className="w-full h-1 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-[#714B67]"
                  />
                </div>
              </div>
            </div>
          ) : (
            /* --- TOOLS VIEW --- */
            <>
              <div className="px-4 py-3 flex items-center gap-2 border-b border-slate-100 dark:border-slate-800">
                <div className="relative flex-1">
                  <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400 dark:text-slate-500" />
                  <input
                    type="text"
                    placeholder="Search"
                    value={toolSearch}
                    onChange={e => setToolSearch(e.target.value)}
                    className="w-full pl-8 pr-3 py-1.5 border border-slate-200 dark:border-slate-700 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#714B67]/20 focus:border-[#714B67]"
                  />
                </div>
                <button className="w-8 h-8 flex items-center justify-center bg-[#714B67] hover:bg-[#d63d60] text-white rounded-lg transition-colors shrink-0">
                  <Plus size={15} />
                </button>
              </div>
              <div className="flex-1 overflow-y-auto py-2">
                {filteredTools.map(tool => (
                  <div
                    key={tool.id}
                    className="flex items-center justify-between px-5 py-3 hover:bg-slate-50 dark:bg-slate-800/50 transition-colors"
                  >
                    <div className="flex items-center gap-2.5 text-sm text-slate-700 dark:text-slate-300">
                      <tool.icon size={15} className="text-slate-400 dark:text-slate-500 shrink-0" />
                      <span>{tool.label}</span>
                    </div>
                    <Toggle
                      enabled={formData.tools.includes(tool.id)}
                      onChange={() => toggleTool(tool.id)}
                    />
                  </div>
                ))}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

// ========== AGENT M LIST VIEW ==========

function AgentMContent({ agentId, onAddAgent, onEditAgent }) {
  const [agents, setAgents] = useState([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => { fetchAgents(); }, [agentId]);

  const fetchAgents = async () => {
    setLoading(true);
    try {
      const res = await API.get(`/agents/${agentId}/agentm`);
      setAgents(res.data);
    } catch (err) {
      console.error(err);
      // Fallback data for testing the UI
      setAgents([
        { id: 1, name: 'Master Agent', model: 'llama-3.3-70b-versatile' },
        { id: 2, name: 'payment_agent1', model: 'gemini-1.5-pro-latest' }
      ]);
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (e, id, name) => {
    e.stopPropagation(); // prevent triggering edit on card click
    if (name === 'Master_agent' || name === 'Master Agent') {
      showAlert('Cannot delete Master Agent.');
      return;
    }
    if (!(await showConfirm(`Are you sure you want to delete agent "${name}"?`)).isConfirmed) {
      return;
    }
    try {
      await API.delete(`/agents/${agentId}/agentm/${id}`);
      fetchAgents();
    } catch (err) {
      console.error(err);
      showError('Failed to delete agent');
    }
  };

  const filteredAgents = agents.filter(a =>
    a.name.toLowerCase().includes(searchTerm.toLowerCase())
  );

  if (loading) return <div className="text-center py-8 text-slate-400 dark:text-slate-500 text-sm">Loading agents...</div>;

  return (
    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl p-6">
      {/* Search & Add Bar */}
      <div className="flex items-center gap-3 mb-6">
        <div className="relative flex-1">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 dark:text-slate-500" />
          <input
            type="text"
            placeholder="Search Agent"
            value={searchTerm}
            onChange={e => setSearchTerm(e.target.value)}
            className="w-full pl-10 pr-4 py-2.5 border border-slate-200 dark:border-slate-700 bg-[#F9FAFB] rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#714B67]/20 focus:border-[#714B67] transition-colors"
          />
        </div>
        <button
          onClick={onAddAgent}
          className="flex items-center gap-2 px-5 py-2.5 bg-[#714B67] text-white rounded-lg text-sm font-semibold hover:bg-[#d63d60] transition-colors shrink-0"
        >
          <Plus size={16} strokeWidth={2.5} />
          Add Agent
        </button>
      </div>

      {/* Grid of Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
        {filteredAgents.map((agent, index) => {
          // Highlight the first agent (Master) to match your screenshot
          const isMaster = index === 0 || agent.name === 'Master_agent' || agent.name === 'Master Agent';

          return (
            <div
              key={agent.id}
              onClick={() => onEditAgent(agent)}
              className={`group cursor-pointer bg-[#F8F9FA] dark:bg-slate-800/50 rounded-xl p-5 hover:shadow-md transition-all relative ${
                isMaster 
                  ? 'border border-slate-200 dark:border-slate-700  border-l-[4px] border-l-[#714B67]' 
                  : 'border border-slate-200 dark:border-slate-700'
              }`}
            >
              <div className="flex justify-between items-start mb-3 gap-2">
                <div className="font-semibold text-slate-800 dark:text-slate-200 text-[15px] truncate pr-4">
                  {agent.name}
                </div>
                {!isMaster && (
                  <button
                    onClick={(e) => handleDelete(e, agent.id, agent.name)}
                    className="text-slate-400 dark:text-slate-500 hover:text-[#714B67] dark:text-rose-300 hover:bg-slate-100 rounded p-1 transition-all shrink-0 cursor-pointer"
                    title="Delete Agent"
                  >
                    <Trash2 size={14} />
                  </button>
                )}
              </div>
              <div className="flex items-center">
                <span
                  className={`text-[11px] px-2.5 py-1 rounded-md font-mono ${
                    isMaster
                      ? 'bg-[#FDF2F5] dark:bg-rose-950/30 text-[#714B67] dark:text-rose-300'
                      : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400 dark:text-slate-500'
                  }`}
                >
                  {agent.model}
                </span>
              </div>
            </div>
          );
        })}
      </div>

      {/* Empty State */}
      {filteredAgents.length === 0 && (
        <div className="text-center text-slate-400 dark:text-slate-500 py-10 text-sm">
          No agents found. Click "Add Agent" to create one.
        </div>
      )}
    </div>
  );
}

// ========== PLACEHOLDER SECTIONS ==========
const ALL_MODULES = [
  { id: 'prompt', label: 'Prompt', isAgent: false },
  { id: 'classification', label: 'Classification Model(s)', isAgent: false },
  { id: 'cognitive_search', label: 'Cognitive Search', isAgent: false }
];
function AIPipelineContent({ agentId }) {
  // State to track where items are located
  const [sidebarItems, setSidebarItems] = useState(ALL_MODULES);
  const [pipelineItems, setPipelineItems] = useState([]);
  const [promptsList, setPromptsList] = useState([]);
  const [isLoading, setIsLoading] = useState(true);

  const adjustPipelineOrder = (items) => {
    const hasClassification = items.some(i => i.id === 'classification');
    const hasCS = items.some(i => i.id === 'cognitive_search');
    const hasPrompt = items.some(i => i.id === 'prompt');

    const result = [];
    if (hasClassification) {
      const item = items.find(i => i.id === 'classification');
      if (item) result.push(item);
    }
    if (hasCS) {
      const item = items.find(i => i.id === 'cognitive_search');
      if (item) result.push(item);
    }
    if (hasPrompt) {
      const item = items.find(i => i.id === 'prompt');
      if (item) result.push(item);
    }
    return result;
  };

  useEffect(() => {
    if (agentId) {
      fetchPipeline();
      API.get(`/agents/${agentId}/prompts`)
        .then(res => setPromptsList(res.data))
        .catch(err => console.error(err));
    }
  }, [agentId]);

  const fetchPipeline = async () => {
    try {
      setIsLoading(true);
      const res = await API.get(`/agents/${agentId}`);
      if (res.data && res.data.aiPipeline) {
        let savedIds = res.data.aiPipeline;
        if (typeof savedIds === 'string') savedIds = JSON.parse(savedIds);

        // Map IDs back to objects from ALL_MODULES
        const loadedPipeline = savedIds.map(savedItem => {
          const id = typeof savedItem === 'string' ? savedItem : savedItem.id;
          const baseModule = ALL_MODULES.find(m => m.id === id);
          if (baseModule) {
            const loaded = typeof savedItem === 'object' ? { ...baseModule, ...savedItem } : baseModule;
            if (id === 'cognitive_search' && !loaded.cognitiveSearchType) {
              loaded.cognitiveSearchType = 'last_flow_point';
            }
            return loaded;
          }
          return null;
        }).filter(Boolean);
        
        const orderedPipeline = adjustPipelineOrder(loadedPipeline);
        setPipelineItems(orderedPipeline);

        // Remove them from sidebar
        const savedIdsList = savedIds.map(i => typeof i === 'string' ? i : i.id);
        const remainingSidebar = ALL_MODULES.filter(m => !savedIdsList.includes(m.id));
        setSidebarItems(remainingSidebar);
      }
    } catch (e) {
      console.error('Failed to fetch AI pipeline', e);
    } finally {
      setIsLoading(false);
    }
  };

  const handleUpdate = async () => {
    const hasCS = pipelineItems.some(p => p.id === 'cognitive_search');
    const hasPrompt = pipelineItems.some(p => p.id === 'prompt');
    if (hasCS && !hasPrompt) {
      showWarning("Cognitive Search requires a Prompt module to generate and output responses to the user. Please drag and drop a Prompt module.");
      return;
    }

    try {
      // payload is now the full objects array (so we retain promptId etc)
      const payload = pipelineItems.map(p => ({
        id: p.id,
        llmType: p.llmType,
        promptId: p.promptId,
        cognitiveSearchType: p.id === 'cognitive_search' ? (p.cognitiveSearchType || 'last_flow_point') : p.cognitiveSearchType
      }));
      await API.put(`/agents/${agentId}/pipeline`, { pipeline: payload });
      showSuccess("AI Pipeline successfully updated!");
    } catch (e) {
      console.error('Update Pipeline Error:', e);
      showError("Failed to save AI Pipeline.");
    }
  };

  const updatePipelineItem = (itemId, key, value) => {
    setPipelineItems(prev => prev.map(item => item.id === itemId ? { ...item, [key]: value } : item));
  };

  // --- DRAG AND DROP LOGIC ---
  const handleDragStart = (e, item) => {
    e.dataTransfer.setData('itemId', item.id);
  };

  const handleDragOver = (e) => {
    e.preventDefault(); // Necessary to allow dropping
  };

  const handleDrop = (e) => {
    e.preventDefault();
    const itemId = e.dataTransfer.getData('itemId');
    const draggedItem = sidebarItems.find(item => item.id === itemId);

    if (!draggedItem) return; // Item not found in sidebar

    let newSidebar = sidebarItems.filter(item => item.id !== itemId);
    let newPipeline = [...pipelineItems];

    const itemToAdd = itemId === 'cognitive_search' 
      ? { ...draggedItem, cognitiveSearchType: 'last_flow_point' } 
      : draggedItem;

    newPipeline.push(itemToAdd);

    // If we added cognitive_search and prompt is still in the sidebar, automatically add it too
    if (itemId === 'cognitive_search') {
      const promptInSidebar = newSidebar.find(item => item.id === 'prompt');
      if (promptInSidebar) {
        newPipeline.push(promptInSidebar);
        newSidebar = newSidebar.filter(item => item.id !== 'prompt');
      }
    }

    // Adjust order so prompt is always below cognitive_search
    newPipeline = adjustPipelineOrder(newPipeline);

    setSidebarItems(newSidebar);
    setPipelineItems(newPipeline);
  };

  const handleRemoveItem = (itemToRemove) => {
    let newPipeline = pipelineItems.filter(item => item.id !== itemToRemove.id);
    let itemsToRemove = [itemToRemove];

    // If removing prompt and cognitive_search is in the pipeline, remove cognitive_search too
    if (itemToRemove.id === 'prompt') {
      const csInPipeline = pipelineItems.find(item => item.id === 'cognitive_search');
      if (csInPipeline) {
        newPipeline = newPipeline.filter(item => item.id !== 'cognitive_search');
        itemsToRemove.push(csInPipeline);
      }
    }

    setPipelineItems(newPipeline);
    
    // Optional: Sort sidebar items to keep them in original order
    setSidebarItems(prev => {
      const newSidebar = [...prev, ...itemsToRemove];
      return newSidebar.sort((a, b) => {
        const indexA = ALL_MODULES.findIndex(m => m.id === a.id);
        const indexB = ALL_MODULES.findIndex(m => m.id === b.id);
        return indexA - indexB;
      });
    });
  };

  // Helper to determine if an item in the sidebar should be visually disabled
  const isItemDisabled = (item) => {
    return false;
  };

  return (
    <div className="flex flex-col lg:flex-row gap-6 max-w-6xl">
      
      {/* LEFT COLUMN: Main Execution Flow (Drop Zone) */}
      <div className="flex-1">
        <div 
          className={`bg-white dark:bg-slate-900 border-2 border-dashed border-slate-200 dark:border-slate-700 rounded-xl p-5 min-h-[250px] flex flex-col justify-between transition-colors
            ${pipelineItems.length === 0 ? 'border-slate-300 bg-slate-50 dark:bg-slate-800/50' : 'border-slate-200 dark:border-slate-700'}
          `}
          onDragOver={handleDragOver}
          onDrop={handleDrop}
        >
          
          <div className="space-y-3">
            {pipelineItems.length === 0 && (
              <div className="h-full flex items-center justify-center text-slate-400 dark:text-slate-500 text-sm py-10">
                Drag and drop modules here
              </div>
            )}

            {/* Render Dropped Items */}
            {pipelineItems.map((item, index) => (
              <div
                key={item.id}
                className="flex flex-col"
              >
                {index > 0 && (
                  <div className="flex justify-center z-10">
                    <div className="w-6 h-6 flex items-center justify-center bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-full shadow-sm -my-3">
                      <ChevronDown className="w-3.5 h-3.5 text-slate-400 dark:text-slate-500" />
                    </div>
                  </div>
                )}

                <div className="flex flex-col border border-slate-200 dark:border-slate-700 bg-[#F8F9FA] dark:bg-slate-800/50 rounded-lg shadow-sm transition-all hover:bg-slate-50/50">
                  <div className="flex items-center justify-between px-4 py-3">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-medium text-slate-700 dark:text-slate-300">{item.label}</span>
                      <InfoTooltip content={
                        item.id === 'classification' ? 'Semantically route users to the correct flow based on their intent.' :
                        item.id === 'cognitive_search' ? 'Dynamically fetch relevant knowledge base data from Qdrant into the context.' :
                        item.id === 'prompt' ? 'Execute a specific prompt template using an LLM to generate the final response.' : ''
                      } />
                    </div>
                    <button 
                      onClick={() => handleRemoveItem(item)}
                      className="text-slate-400 dark:text-slate-500 hover:text-[#ff5a5f] transition-colors"
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                  
                  {/* Conditional Dropdowns based on Module Type */}
                  {item.id === 'prompt' && (
                    <div className="px-4 pb-3 flex gap-3">
                      <select
                        className="w-full text-xs border border-slate-200 dark:border-slate-700 rounded-lg px-2 py-1.5 outline-none bg-white dark:bg-slate-900 focus:border-[#ff5a5f]"
                        value={item.promptId || ''}
                        onChange={e => updatePipelineItem(item.id, 'promptId', e.target.value)}
                      >
                        <option value="" disabled>Select Prompt...</option>
                        {promptsList.map(p => (
                          <option key={p.id} value={p.id}>{p.name}</option>
                        ))}
                      </select>
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>

          {/* Update Button */}
          <div className="flex justify-end mt-6 pt-4 border-t border-transparent">
            <button 
              onClick={handleUpdate}
              disabled={isLoading}
              className="px-6 py-2 bg-[#714B67] text-white rounded-lg text-sm font-semibold hover:bg-[#d63d60] transition-colors shadow-sm disabled:opacity-50"
            >
              Update
            </button>
          </div>

        </div>
      </div>

      {/* RIGHT COLUMN: Draggable Modules Sidebar */}
      <div className="w-full lg:w-80 shrink-0">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl p-4 flex flex-col gap-3">
          
          {sidebarItems.map(item => {
            const disabled = isItemDisabled(item);

            return (
              <div 
                key={item.id}
                draggable={!disabled}
                onDragStart={(e) => handleDragStart(e, item)}
                className={`flex items-center gap-3 px-4 py-3 border border-slate-200 dark:border-slate-700 rounded-lg shadow-sm transition-all
                  ${disabled 
                    ? 'opacity-40 cursor-not-allowed bg-slate-50 dark:bg-slate-800/50' 
                    : 'bg-white dark:bg-slate-900 cursor-grab active:cursor-grabbing hover:border-slate-300 dark:hover:border-slate-600 hover:bg-slate-50 dark:hover:bg-slate-800'}
                `}
              >
                {/* Drag Handle */}
                <div className={`flex flex-col gap-0.5 ${disabled ? 'text-slate-200' : 'text-slate-300'}`}>
                  <GripVertical size={16} />
                </div>
                
                {/* Module Name */}
                <span className={`text-sm font-medium ${disabled ? 'text-slate-400 dark:text-slate-500' : 'text-slate-700 dark:text-slate-300'}`}>
                  {item.label}
                </span>
              </div>
            );
          })}

          {sidebarItems.length === 0 && (
            <div className="text-center text-sm text-slate-400 dark:text-slate-500 py-4">
              All modules added
            </div>
          )}

        </div>
      </div>

    </div>
  );
}
// export default AIPipelineContent;
function CognitiveSearchContent() { return <div className="text-slate-500 dark:text-slate-400 dark:text-slate-500 text-sm">Cognitive Search settings coming soon.</div>; }
function PromptContent({ agentId }) {
  const [prompts, setPrompts] = useState([]);
  const [snippets, setSnippets] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showDrawer, setShowDrawer] = useState(false);
  const [editingPrompt, setEditingPrompt] = useState(null);
  const [search, setSearch] = useState('');
  const [showSettings, setShowSettings] = useState(false);
  const [error, setError] = useState('');

  const [formData, setFormData] = useState({
    name: '', category: 'Custom', postProcessingSnippetId: '', prompt: '',
    model: '', temperature: 0.7, maxTokens: 200,
    topP: 0.9, frequencyPenalty: 0, presencePenalty: 0, stopSequence: ''
  });
  const [customModels, setCustomModels] = useState([]);

  useEffect(() => {
    API.get('/managed-models')
      .then(res => setCustomModels(res.data.filter(m => m.status === 'active')))
      .catch(console.error);
  }, []);

  useEffect(() => {
    if (!agentId) return;
    Promise.all([
      API.get(`/agents/${agentId}/prompts`),
      API.get(`/agents/${agentId}/snippets`)
    ]).then(([promptsRes, snippetsRes]) => {
      setPrompts(promptsRes.data);
      setSnippets(snippetsRes.data);
    }).catch(console.error).finally(() => setLoading(false));
  }, [agentId]);

  const openDrawer = (prompt = null) => {
    setError('');
    setShowSettings(false);
    if (prompt) {
      setEditingPrompt(prompt);
      setFormData({
        name: prompt.name, category: prompt.category || 'Custom',
        postProcessingSnippetId: prompt.postProcessingSnippetId || '', prompt: prompt.prompt || '',
        model: prompt.model || '', temperature: prompt.temperature ?? 0.7,
        maxTokens: prompt.maxTokens ?? 200, topP: prompt.topP ?? 0.9,
        frequencyPenalty: prompt.frequencyPenalty ?? 0, presencePenalty: prompt.presencePenalty ?? 0,
        stopSequence: prompt.stopSequence || ''
      });
    } else {
      setEditingPrompt(null);
      setFormData({
        name: '', category: 'Custom', postProcessingSnippetId: '', prompt: '',
        model: '', temperature: 0.7, maxTokens: 200,
        topP: 0.9, frequencyPenalty: 0, presencePenalty: 0, stopSequence: ''
      });
    }
    setShowDrawer(true);
  };

  const handleSave = async () => {
    if (!formData.name.trim() || !formData.prompt.trim()) {
      setError('Name and prompt text are required');
      return;
    }
    try {
      if (editingPrompt) {
        const res = await API.put(`/agents/${agentId}/prompts/${editingPrompt.id}`, formData);
        setPrompts(prompts.map(p => p.id === editingPrompt.id ? res.data : p));
      } else {
        const res = await API.post(`/agents/${agentId}/prompts`, formData);
        setPrompts([res.data, ...prompts]);
      }
      setShowDrawer(false);
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to save prompt');
    }
  };

  const handleDelete = async (id) => {
    if ((await showConfirm('Delete this prompt template?')).isConfirmed) {
      await API.delete(`/agents/${agentId}/prompts/${id}`);
      setPrompts(prompts.filter(p => p.id !== id));
    }
  };

  if (showDrawer) {
    return (
      <div className="flex flex-col h-full bg-[#f8f8f9] dark:bg-[#0b0f19] relative -mt-6 -mx-7">
        {/* Header bar */}
        <div className="px-7 py-4 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0f172a] flex items-center justify-between shrink-0 transition-colors duration-200">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setShowDrawer(false)}
              className="text-slate-500 dark:text-slate-400 dark:text-slate-500 hover:text-slate-800 dark:text-slate-200 dark:hover:text-slate-200 transition-colors cursor-pointer"
            >
              <ArrowLeft size={18} />
            </button>
            <h1 className="text-base font-semibold text-slate-800 dark:text-slate-200 dark:text-white">
              {editingPrompt ? 'Edit Prompt' : 'Create Prompt'}
            </h1>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={handleSave}
              className="px-4 py-2 bg-[#714B67] hover:bg-[#56354e] text-white rounded-lg text-sm font-semibold transition-colors cursor-pointer"
            >
              Save changes
            </button>
            <button
              onClick={() => setShowSettings(!showSettings)}
              className={`p-2 rounded border dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-900 transition-all ${
                showSettings ? 'text-[#714B67] dark:text-rose-300 border-[#714B67]/20 bg-[#714B67]/5' : 'text-slate-400 dark:text-slate-500'
              }`}
            >
              <Settings2 size={16} />
            </button>
          </div>
        </div>

        {/* Content body split layout */}
        <div className="flex-1 flex overflow-hidden">
          {/* Main card panel */}
          <div className="flex-1 overflow-y-auto p-7 space-y-6 text-left">
            {error && (
              <div className="p-3.5 bg-red-50 dark:bg-red-950/20 text-[#714B67] dark:text-rose-300 text-xs font-semibold rounded-xl border border-red-100 dark:border-red-900/30">
                {error}
              </div>
            )}

            {/* Prompt name input card */}
            <div className="bg-white dark:bg-[#0f172a] border border-slate-200 dark:border-slate-800 rounded-xl p-5 shadow-sm space-y-2">
              <label className="block text-xs font-bold text-slate-500 dark:text-slate-400 dark:text-slate-500 uppercase tracking-wide">Prompt Name</label>
              <input
                type="text"
                className="w-full border border-slate-200 dark:border-slate-800 rounded-lg px-3.5 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-[#714B67]/20 focus:border-[#714B67] bg-slate-50/50 dark:bg-slate-900 font-sans text-slate-700 dark:text-slate-300 dark:text-slate-250 font-semibold"
                placeholder="flb_Enter Prompt Name"
                value={formData.name}
                onChange={e => setFormData({ ...formData, name: e.target.value })}
              />
            </div>

            {/* Prompt textarea card */}
            <div className="bg-white dark:bg-[#0f172a] border border-slate-200 dark:border-slate-800 rounded-xl p-5 shadow-sm space-y-2 flex-1 flex flex-col min-h-[350px]">
              <label className="block text-xs font-bold text-slate-500 dark:text-slate-400 dark:text-slate-500 uppercase tracking-wide">Enter your prompt</label>
              <textarea
                className="w-full flex-1 min-h-[300px] border border-slate-200 dark:border-slate-800 rounded-lg px-4 py-3.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#714B67]/20 focus:border-[#714B67] bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 dark:text-slate-250 font-mono"
                placeholder="Enter your prompt here..."
                value={formData.prompt}
                onChange={e => setFormData({ ...formData, prompt: e.target.value })}
              />
            </div>
          </div>

          {/* Right sidebar settings panel */}
          <div className="w-80 border-l border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0f172a] overflow-y-auto flex flex-col p-6 space-y-5 text-left shrink-0">
            <h3 className="text-xs font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider">Settings</h3>
            
            <div className="space-y-4">
              <div>
                <label className="block text-[11px] font-bold text-slate-500 dark:text-slate-400 dark:text-slate-500 uppercase tracking-wider mb-2">Select Category</label>
                <select
                  className="w-full text-sm border border-slate-200 dark:border-slate-800 rounded-lg px-3.5 py-3 bg-white dark:bg-slate-900 outline-none focus:ring-2 focus:ring-[#714B67]/20 text-slate-700 dark:text-slate-300 dark:text-slate-200 font-semibold"
                  value={formData.category}
                  onChange={e => setFormData({ ...formData, category: e.target.value })}
                >
                  <option value="Custom">Custom</option>
                  <option value="System">System</option>
                  <option value="Classification">Classification</option>
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-500 dark:text-slate-400 dark:text-slate-500 uppercase tracking-wider mb-2">Post processing</label>
                <select
                  className="w-full text-sm border border-slate-200 dark:border-slate-800 rounded-lg px-3.5 py-3 bg-white dark:bg-slate-900 outline-none focus:ring-2 focus:ring-[#714B67]/20 text-slate-700 dark:text-slate-300 dark:text-slate-200 font-semibold"
                  value={formData.postProcessingSnippetId}
                  onChange={e => setFormData({ ...formData, postProcessingSnippetId: e.target.value })}
                >
                  <option value="">Select snippet</option>
                  {snippets.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
                </select>
              </div>

              {showSettings && (
                <div className="p-4 bg-slate-50/50 dark:bg-slate-900/50 border border-slate-200 dark:border-slate-800 rounded-xl space-y-4 mt-6">
                  <h4 className="text-[10px] font-bold text-slate-800 dark:text-slate-200 dark:text-slate-200 uppercase tracking-wider">Advanced Model Tuning</h4>
                  <div>
                    <label className="block text-[10px] text-slate-500 dark:text-slate-400 dark:text-slate-400 dark:text-slate-500 uppercase tracking-wider mb-1">Model Engine</label>
                    <select
                      className="w-full text-xs border border-slate-200 dark:border-slate-800 rounded bg-white dark:bg-slate-900 px-2.5 py-2 text-slate-700 dark:text-slate-300 dark:text-slate-200"
                      value={formData.model}
                      onChange={e => setFormData({ ...formData, model: e.target.value })}
                    >
                      <option value="">Select a Model</option>
                      <optgroup label="Default Models">
                        <option value="llama-3.1-8b-instant">llama-3.1-8b-instant</option>
                        <option value="llama-3.3-70b-versatile">llama-3.3-70b-versatile</option>
                        <option value="mixtral-8x7b-32768">mixtral-8x7b-32768</option>
                      </optgroup>
                      {customModels.filter(m => m.category !== 'voice').length > 0 && (
                        <optgroup label="Custom Models">
                          {customModels.filter(m => m.category !== 'voice').map(m => (
                            <option key={m.id} value={m.modelId}>{m.name} ({m.provider})</option>
                          ))}
                        </optgroup>
                      )}
                    </select>
                  </div>
                  <div className="grid grid-cols-2 gap-3.5">
                    <div>
                      <label className="block text-[10px] text-slate-500 dark:text-slate-400 dark:text-slate-450 uppercase tracking-wider mb-1">Temp</label>
                      <input
                        type="number"
                        step="0.1"
                        className="w-full text-xs border border-slate-200 dark:border-slate-800 rounded bg-white dark:bg-slate-900 px-2 py-1.5 text-slate-700 dark:text-slate-300 dark:text-slate-200"
                        value={formData.temperature}
                        onChange={e => setFormData({ ...formData, temperature: parseFloat(e.target.value) })}
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] text-slate-500 dark:text-slate-400 dark:text-slate-450 uppercase tracking-wider mb-1">Max Tokens</label>
                      <input
                        type="number"
                        className="w-full text-xs border border-slate-200 dark:border-slate-800 rounded bg-white dark:bg-slate-900 px-2 py-1.5 text-slate-700 dark:text-slate-300 dark:text-slate-200"
                        value={formData.maxTokens}
                        onChange={e => setFormData({ ...formData, maxTokens: parseInt(e.target.value) })}
                      />
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-full relative -mt-6 -mx-7 bg-[#f8f8f9] dark:bg-[#0b0f19]">
      <div className="flex-1 flex flex-col transition-all duration-300">
        
        <div className="px-7 pt-6 pb-6 flex-1 flex flex-col font-sans">
          <div className="bg-white dark:bg-[#0f172a] border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden shadow-sm flex-1 flex flex-col transition-colors duration-200">
            {/* Table Header Controls */}
            <div className="p-4 bg-slate-50/50 dark:bg-slate-900/50 border-b border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
              <span className="text-xs font-bold text-slate-400 dark:text-slate-500 dark:text-slate-400 dark:text-slate-500 uppercase tracking-wider">All Prompt Templates</span>
              <div className="flex items-center gap-3 w-full sm:w-auto">
                <button
                  onClick={() => openDrawer()}
                  className="bg-[#714B67] hover:bg-rose-600 text-white px-3 py-1.5 rounded-lg text-xs font-semibold shadow-sm transition-colors shrink-0 flex items-center gap-1 cursor-pointer"
                >
                  <Plus size={14} /> Create Prompt
                </button>
                <div className="relative w-full sm:w-64">
                  <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400 dark:text-slate-500" />
                  <input
                    type="text"
                    placeholder="Search prompts..."
                    value={search}
                    onChange={e => setSearch(e.target.value)}
                    className="w-full pl-8 pr-3 py-1.5 border border-slate-200 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-900 text-xs text-slate-700 dark:text-slate-300 dark:text-slate-250 focus:outline-none focus:ring-1 focus:ring-[#714B67]"
                  />
                </div>
              </div>
            </div>

            {/* Table Headers */}
            <div className="grid grid-cols-12 gap-2 p-3 bg-slate-50 dark:bg-slate-900/50 border-b border-slate-200 dark:border-slate-800 text-xs font-bold text-slate-500 dark:text-slate-400 dark:text-slate-400 dark:text-slate-500 uppercase tracking-wider text-left">
              <div className="col-span-1">#</div>
              <div className="col-span-3">Name</div>
              <div className="col-span-2">Category</div>
              <div className="col-span-2">Tokens Used</div>
              <div className="col-span-3">Last Updated Date</div>
              <div className="col-span-1 text-right">Action</div>
            </div>
            
            <div className="flex-1 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800/50">
              {loading ? (
                <div className="p-8 text-center text-slate-400 dark:text-slate-500 dark:text-slate-400 dark:text-slate-500 text-sm animate-pulse">Loading templates...</div>
              ) : prompts.length === 0 ? (
                <div className="p-16 text-center flex flex-col items-center justify-center">
                  <div className="w-16 h-16 bg-slate-100 dark:bg-slate-800 rounded-2xl flex items-center justify-center mb-4 text-slate-300 dark:text-slate-600 dark:text-slate-300">
                    <Search size={32} />
                  </div>
                  <h3 className="text-sm font-bold text-slate-700 dark:text-slate-300 dark:text-slate-300">No templates found</h3>
                  <p className="text-xs text-slate-400 dark:text-slate-500 dark:text-slate-400 dark:text-slate-500 mt-1">Click "Create Prompt" to get started.</p>
                </div>
              ) : (
                prompts
                  .filter(p => p.name.toLowerCase().includes(search.toLowerCase()) || (p.category || '').toLowerCase().includes(search.toLowerCase()))
                  .map((p, idx) => (
                    <div key={p.id} className="grid grid-cols-12 gap-2 p-3 items-center hover:bg-slate-50/50 dark:hover:bg-slate-900/30 transition-colors text-left text-sm text-slate-600 dark:text-slate-300">
                      <div className="col-span-1 font-mono text-xs text-slate-400 dark:text-slate-500">{idx + 1}</div>
                      <div className="col-span-3 font-mono font-bold text-[#714B67] dark:text-rose-300 bg-[#f3ebf0]/50 dark:bg-red-955/20 px-2.5 py-1 rounded-lg border border-red-100/40 dark:border-[#56354e]/20 w-fit">
                        {p.name}
                      </div>
                      <div className="col-span-2 text-slate-500 dark:text-slate-400 dark:text-slate-450">{p.category}</div>
                      <div className="col-span-2 font-mono text-xs text-slate-500 dark:text-slate-400 dark:text-slate-450">{p.prompt ? p.prompt.length : 0}</div>
                      <div className="col-span-3 text-slate-400 dark:text-slate-500 dark:text-slate-400 dark:text-slate-500 text-xs">{new Date(p.updatedAt).toLocaleString()}</div>
                      <div className="col-span-1 flex justify-end gap-3 shrink-0">
                        <button onClick={() => openDrawer(p)} className="text-slate-400 dark:text-slate-500 dark:text-slate-400 dark:text-slate-500 hover:text-slate-600 dark:hover:text-slate-300 transition-colors" title="Edit Prompt"><Edit2 size={13} /></button>
                        <button onClick={() => handleDelete(p.id)} className="text-slate-400 dark:text-slate-500 dark:text-slate-400 dark:text-slate-500 hover:text-[#714B67] dark:hover:text-[#aa85a1] transition-colors" title="Delete Prompt"><Trash2 size={13} /></button>
                      </div>
                    </div>
                  ))
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
function IntentsContent({ agentId }) {
  const [view, setView] = useState('list');
  const [confidence, setConfidence] = useState(60);
  const [search, setSearch] = useState('');
  
  const [intents, setIntents] = useState([]);
  const [allFlowNames, setAllFlowNames] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [editingId, setEditingId] = useState(null);

  const [intentName, setIntentName] = useState('');
  const [query, setQuery] = useState('');
  const [variationInput, setVariationInput] = useState('');
  const [variations, setVariations] = useState([]);
  const [useUserInput, setUseUserInput] = useState(true);
  const [replyType, setReplyType] = useState('TEXT');
  const [replyText, setReplyText] = useState('');
  const [replyFlowName, setReplyFlowName] = useState('');
  const [replyDialog, setReplyDialog] = useState({ text: '', buttons: [] });
  const [slots, setSlots] = useState([]);
  const [availableEntities, setAvailableEntities] = useState([]);

  useEffect(() => {
    fetchIntents();
    fetchFlows();
    fetchEntities();
  }, [agentId]);

  const fetchEntities = async () => {
    try {
      const res = await API.get(`/agents/${agentId}/entities`);
      setAvailableEntities(res.data);
    } catch (err) {
      console.error(err);
    }
  };

  const fetchFlows = async () => {
    try {
      const res = await API.get(`/agents/${agentId}`);
      if (res.data && res.data.groups) {
        const flows = res.data.groups.flatMap(g => g.flows || []).map(f => f.name);
        setAllFlowNames(flows);
      }
    } catch (err) {
      console.error('Failed to fetch flows', err);
    }
  };

  const fetchIntents = async () => {
    setIsLoading(true);
    try {
      const res = await API.get(`/agents/${agentId}/intents`);
      setIntents(res.data);
    } catch (err) {
      console.error(err);
    } finally {
      setIsLoading(false);
    }
  };

  const handleSave = async () => {
    if (!intentName.trim()) return;
    try {
      const payload = {
        name: intentName,
        query,
        variations,
        useUserInput,
        replyType,
        replyText,
        replyFlowName: replyType === 'FLOW' ? replyFlowName : null,
        replyDialog: replyType === 'DIALOG' ? replyDialog : null,
        slots: slots || []
      };
      if (editingId) {
        await API.put(`/agents/${agentId}/intents/${editingId}`, payload);
      } else {
        await API.post(`/agents/${agentId}/intents`, payload);
      }
      setView('list');
      fetchIntents();
    } catch (err) {
      console.error(err);
    }
  };

  const handleDelete = async (e, id) => {
    e.stopPropagation();
    if (!(await showConfirm('Delete this intent?')).isConfirmed) return;
    try {
      await API.delete(`/agents/${agentId}/intents/${id}`);
      fetchIntents();
    } catch (err) {
      console.error(err);
    }
  };

  const handleEdit = (intent) => {
    setEditingId(intent.id);
    setIntentName(intent.name);
    setQuery(intent.query || '');
    setVariationInput('');
    setVariations(intent.variations ? (typeof intent.variations === 'string' ? JSON.parse(intent.variations) : intent.variations) : []);
    
    let parsedSlots = [];
    if (intent.slots) {
      try { parsedSlots = typeof intent.slots === 'string' ? JSON.parse(intent.slots) : intent.slots; } catch(e){}
    }
    setSlots(parsedSlots);
    
    setUseUserInput(intent.useUserInput);
    setReplyType(intent.replyType || 'TEXT');
    setReplyText(intent.replyText || '');
    setReplyFlowName(intent.replyFlowName || '');
    let dialog = { text: '', buttons: [] };
    if (intent.replyDialog) {
      try {
        dialog = typeof intent.replyDialog === 'string' ? JSON.parse(intent.replyDialog) : intent.replyDialog;
      } catch(e){}
    }
    setReplyDialog(dialog);
    setView('add');
  };

  const handleAddNew = () => {
    setEditingId(null);
    setIntentName('');
    setQuery('');
    setVariationInput('');
    setVariations([]);
    setSlots([]);
    setUseUserInput(false);
    setReplyType('TEXT');
    setReplyText('');
    setReplyFlowName('');
    setReplyDialog({ text: '', buttons: [] });
    setView('add');
  };

  const filteredIntents = intents.filter(i => i.name.toLowerCase().includes(search.toLowerCase()) || i.query.toLowerCase().includes(search.toLowerCase()));

  const handleVariationKeyDown = (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      const val = variationInput.trim();
      if (val && !variations.includes(val)) {
        setVariations([...variations, val]);
        setVariationInput('');
      }
    }
  };

  const removeVariation = (v) => {
    setVariations(variations.filter(x => x !== v));
  };

  const [isBuilding, setIsBuilding] = useState(false);
  const handleBuild = () => {
    setIsBuilding(true);
    setTimeout(() => {
      setIsBuilding(false);
      showSuccess('Training Complete!');
    }, 3000);
  };

  const handleConfidenceChange = async (val) => {
    setConfidence(val);
    try {
      await API.put(`/agents/${agentId}/confidence`, { confidence: val });
    } catch(e) {
      console.error(e);
    }
  };

  if (view === 'add') {
    return (
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl shadow-sm overflow-hidden flex flex-col h-full">
        <div className="flex justify-between items-center p-4 border-b border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50">
          <button onClick={() => setView('list')} className="flex items-center text-sm font-bold text-slate-700 dark:text-slate-300 hover:text-slate-900 transition-colors">
            <ArrowLeft size={16} className="mr-2" />
            {editingId ? 'Edit Intent' : 'Add Intent'}
          </button>
          <button onClick={handleSave} className="bg-[#E8446A] hover:bg-rose-600 text-white px-5 py-2 rounded-lg text-sm font-bold shadow-sm transition-colors">
            Save Intent
          </button>
        </div>
        
        <div className="p-6 space-y-6 flex-1 overflow-y-auto">
          <div>
            <label className="block text-xs font-bold text-slate-500 dark:text-slate-400 dark:text-slate-500 mb-2">Intent Name</label>
            <input className="w-full text-sm border border-slate-200 dark:border-slate-700 rounded-lg px-4 py-3 outline-none focus:border-[#E8446A]" placeholder="Enter Intent Name" value={intentName} onChange={e => setIntentName(e.target.value)} />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-500 dark:text-slate-400 dark:text-slate-500 mb-2">Primary Trigger (Query)</label>
            <input className="w-full text-sm border border-slate-200 dark:border-slate-700 rounded-lg px-4 py-3 outline-none focus:border-[#E8446A]" placeholder="e.g. where is my order" value={query} onChange={e => setQuery(e.target.value)} />
          </div>
          
          <hr className="border-slate-100 dark:border-slate-800" />
          
          <div>
            <label className="block text-xs font-bold text-slate-500 dark:text-slate-400 dark:text-slate-500 mb-2">Intent Variations</label>
            <div className="flex flex-wrap gap-2 mb-2">
              {variations.map((v, idx) => (
                <div key={idx} className="bg-[#714B67]/10 text-[#714B67] dark:text-rose-300 px-3 py-1.5 rounded-full text-xs font-semibold flex items-center gap-2">
                  {v}
                  <button onClick={() => removeVariation(v)} className="hover:text-red-700 transition-colors"><X size={12} /></button>
                </div>
              ))}
            </div>
            <input 
              type="text" 
              className="w-full text-sm border border-slate-200 dark:border-slate-700 rounded-lg px-4 py-3 outline-none focus:border-[#E8446A]" 
              placeholder="Start typing the variation and press enter..." 
              value={variationInput} 
              onChange={e => setVariationInput(e.target.value)} 
              onKeyDown={handleVariationKeyDown}
            />
            <p className="text-[10px] text-slate-400 dark:text-slate-500 mt-1 italic">NOTE: Minimum 3 variations are required to train an intent. Ideal is 10 to 17.</p>
          </div>
          

          <hr className="border-slate-100 dark:border-slate-800" />
          
          <div>
            <div className="flex items-center justify-between mb-4">
              <label className="text-xs font-bold text-slate-500 dark:text-slate-400 dark:text-slate-500">Slots (Data Extraction)</label>
              <button 
                onClick={() => setSlots([...slots, { entityName: '', variableName: '', promptQuestion: '', isRequired: false }])} 
                className="text-xs font-bold text-[#714B67] dark:text-rose-300 hover:text-rose-700 transition-colors"
              >
                + Add Slot
              </button>
            </div>

            <div className="space-y-3">
              {slots.map((slot, idx) => (
                <div key={idx} className="border border-slate-200 dark:border-slate-700 rounded-lg p-4 bg-slate-50 dark:bg-slate-800/50 relative">
                  <button onClick={() => setSlots(slots.filter((_, i) => i !== idx))} className="absolute top-3 right-3 text-slate-300 hover:text-[#714B67] dark:text-rose-300"><X size={14} /></button>
                  <div className="grid grid-cols-2 gap-3 mb-3">
                    <div>
                      <label className="block text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wide mb-1">Entity</label>
                      <select className="w-full text-xs border border-slate-200 dark:border-slate-700 rounded px-2 py-1.5 outline-none bg-white dark:bg-slate-900 focus:border-[#E8446A]" value={slot.entityName} onChange={e => { const s = [...slots]; s[idx].entityName = e.target.value; setSlots(s); }}>
                        <option value="">Select Entity...</option>
                        {availableEntities.map(en => <option key={en.id} value={en.name}>{en.name}</option>)}
                      </select>
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wide mb-1">Save to Variable</label>
                      <input className="w-full text-xs border border-slate-200 dark:border-slate-700 rounded px-2 py-1.5 outline-none focus:border-[#E8446A]" placeholder="e.g. requested_property" value={slot.variableName} onChange={e => { const s = [...slots]; s[idx].variableName = e.target.value; setSlots(s); }} />
                    </div>
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wide mb-1">Prompt Question (If Missing)</label>
                    <input className="w-full text-xs border border-slate-200 dark:border-slate-700 rounded px-2 py-1.5 outline-none focus:border-[#E8446A]" placeholder="What type of property are you looking for?" value={slot.promptQuestion} onChange={e => { const s = [...slots]; s[idx].promptQuestion = e.target.value; setSlots(s); }} />
                  </div>
                  <div className="mt-3">
                    <label className="flex items-center text-xs font-bold text-slate-600 dark:text-slate-300 cursor-pointer">
                      <input type="checkbox" className="mr-2 w-3.5 h-3.5 text-[#E8446A] rounded border-slate-300 focus:ring-[#E8446A]" checked={slot.isRequired} onChange={e => { const s = [...slots]; s[idx].isRequired = e.target.checked; setSlots(s); }} />
                      Is Required
                    </label>
                  </div>
                </div>
              ))}
              {slots.length === 0 && <div className="text-xs text-slate-400 dark:text-slate-500 italic">No slots defined for this intent.</div>}
            </div>
          </div>

          <hr className="border-slate-100 dark:border-slate-800" />
          
          <div>
             <div className="flex items-center gap-4 mb-4">
               <label className="text-xs font-bold text-slate-500 dark:text-slate-400 dark:text-slate-500">Bot replies with</label>
               <select className="border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-1.5 text-sm font-bold text-slate-700 dark:text-slate-300 outline-none focus:border-[#E8446A]" value={replyType} onChange={e => setReplyType(e.target.value)}>
                 <option value="TEXT">TEXT</option>
                 <option value="FLOW">FLOW</option>
                 <option value="DIALOG">DIALOG</option>
               </select>
             </div>
             
             {replyType === 'TEXT' && (
               <div className="flex gap-2">
                 <textarea rows={3} className="flex-1 text-sm border border-slate-200 dark:border-slate-700 rounded-lg px-4 py-3 outline-none focus:border-[#E8446A] resize-none" placeholder="Chatbot reply text" value={replyText} onChange={e => setReplyText(e.target.value)} />
               </div>
             )}

             {replyType === 'FLOW' && (
               <div className="flex gap-2">
                 <select className="flex-1 text-sm border border-slate-200 dark:border-slate-700 rounded-lg px-4 py-3 outline-none bg-white dark:bg-slate-900 focus:border-[#E8446A]" value={replyFlowName} onChange={e => setReplyFlowName(e.target.value)}>
                   <option value="">Select Flow...</option>
                   {allFlowNames.map(f => <option key={f} value={f}>{f}</option>)}
                 </select>
               </div>
             )}

             {replyType === 'DIALOG' && (
               <div className="border border-slate-200 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-900 overflow-hidden shadow-sm mt-2">
                 <div className="bg-slate-50 dark:bg-slate-800/50 border-b border-slate-200 dark:border-slate-700 px-4 py-2 flex items-center gap-2">
                    <div className="w-6 h-6 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 flex items-center justify-center text-slate-400 dark:text-slate-500">
                      <span className="text-xs font-bold font-serif text-[#714B67] dark:text-rose-300">T</span>
                    </div>
                    <span className="text-sm font-bold text-slate-700 dark:text-slate-300">Text</span>
                 </div>
                 <div className="p-4 space-y-3">
                   <textarea rows={2} className="w-full text-sm border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-2 resize-none outline-none focus:border-[#E8446A]" placeholder="Enter your text here" value={replyDialog.text || ''} onChange={e => setReplyDialog({ ...replyDialog, text: e.target.value })} />

                   {(replyDialog.buttons || []).map((btn, i) => (
                     <div key={i} className="flex flex-col gap-2 p-3 bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 rounded-lg relative mt-2">
                       <button onClick={() => setReplyDialog({ ...replyDialog, buttons: replyDialog.buttons.filter((_, j) => j !== i) })} className="absolute top-2 right-2 text-slate-300 hover:text-[#714B67] dark:text-rose-300 transition-colors"><X size={14} /></button>
                       <input className="w-[85%] text-sm font-bold border border-slate-200 dark:border-slate-700 rounded px-2 py-1.5 outline-none focus:border-[#E8446A]" placeholder="Button Label (e.g. Book a Room)" value={btn.label || ''} onChange={e => { const b = [...replyDialog.buttons]; b[i] = { ...b[i], label: e.target.value }; setReplyDialog({ ...replyDialog, buttons: b }); }} />
                       <div className="flex items-center gap-4 text-xs font-bold text-slate-600 dark:text-slate-300 mt-1">
                         <label className="flex items-center gap-1.5 cursor-pointer"><input type="radio" checked={btn.type === 'flow'} onChange={() => { const b = [...replyDialog.buttons]; b[i] = { ...b[i], type: 'flow', target: '' }; setReplyDialog({ ...replyDialog, buttons: b }); }} className="accent-[#E8446A]" /> Flow</label>
                         <label className="flex items-center gap-1.5 cursor-pointer"><input type="radio" checked={btn.type === 'url'} onChange={() => { const b = [...replyDialog.buttons]; b[i] = { ...b[i], type: 'url', target: '' }; setReplyDialog({ ...replyDialog, buttons: b }); }} className="accent-[#E8446A]" /> URL</label>
                       </div>
                       {btn.type === 'flow' ? (
                         <select className="w-full text-xs border border-slate-200 dark:border-slate-700 rounded px-2 py-1.5 bg-white dark:bg-slate-900 outline-none focus:border-[#E8446A]" value={btn.target || ''} onChange={e => { const b = [...replyDialog.buttons]; b[i] = { ...b[i], target: e.target.value }; setReplyDialog({ ...replyDialog, buttons: b }); }}>
                           <option value="">Select Flow...</option>
                           {allFlowNames.map(f => <option key={f} value={f}>{f}</option>)}
                         </select>
                       ) : (
                         <input className="w-full text-xs border border-slate-200 dark:border-slate-700 rounded px-2 py-1.5 outline-none focus:border-[#E8446A]" placeholder="https://..." value={btn.target || ''} onChange={e => { const b = [...replyDialog.buttons]; b[i] = { ...b[i], target: e.target.value }; setReplyDialog({ ...replyDialog, buttons: b }); }} />
                       )}
                     </div>
                   ))}
                   <button onClick={() => setReplyDialog({ ...replyDialog, buttons: [...(replyDialog.buttons || []), { label: '', type: 'flow', target: '' }] })} className="w-full py-2 bg-slate-900 text-white text-xs font-bold rounded-lg hover:bg-slate-800 transition-colors mt-2">+ Add Button</button>
                 </div>
               </div>
             )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full relative -mt-6 -mx-7 bg-[#f8f8f9] dark:bg-[#0b0f19]">
      <div className="px-7 pt-6 pb-6 flex-1 flex flex-col font-sans">
        <div className="bg-white dark:bg-[#0f172a] border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden shadow-sm flex-1 flex flex-col transition-colors duration-200">
          {/* Table Header Controls */}
          <div className="p-4 bg-slate-50/50 dark:bg-slate-900/50 border-b border-slate-200 dark:border-slate-800 flex flex-col lg:flex-row justify-between items-start lg:items-center gap-3">
            <span className="text-xs font-bold text-slate-400 dark:text-slate-500 dark:text-slate-400 dark:text-slate-500 uppercase tracking-wider">All Chatbot Intents</span>
            <div className="flex flex-wrap items-center gap-3 w-full lg:w-auto">
              {/* Compact AI Confidence Slider */}
              <div className="flex items-center gap-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-1.5 text-xs shrink-0 transition-colors duration-200">
                <span className="font-semibold text-slate-600 dark:text-slate-400 dark:text-slate-500">Confidence: {confidence}%</span>
                <input
                  type="range"
                  min="1"
                  max="100"
                  value={confidence}
                  onChange={e => setConfidence(Number(e.target.value))}
                  onMouseUp={e => handleConfidenceChange(Number(e.target.value))}
                  className="w-20 h-1 accent-[#714B67] cursor-pointer"
                />
              </div>
              {/* Add Intent Button */}
              <button
                onClick={handleAddNew}
                className="bg-[#714B67] hover:bg-rose-600 text-white px-3 py-1.5 rounded-lg text-xs font-semibold shadow-sm transition-colors shrink-0 flex items-center gap-1 cursor-pointer"
              >
                <Plus size={14} /> Add Intent
              </button>
              {/* Build Button */}
              <button
                onClick={handleBuild}
                disabled={isBuilding}
                className="bg-green-500 hover:bg-green-600 text-white px-3 py-1.5 rounded-lg text-xs font-semibold shadow-sm transition-colors disabled:opacity-50 disabled:cursor-not-allowed shrink-0 flex items-center gap-1 cursor-pointer"
              >
                {isBuilding ? 'Training...' : 'Build'}
              </button>
              {/* Search input */}
              <div className="relative w-full sm:w-64">
                <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400 dark:text-slate-500" />
                <input
                  type="text"
                  placeholder="Search intents..."
                  value={search}
                  onChange={e => setSearch(e.target.value)}
                  className="w-full pl-8 pr-3 py-1.5 border border-slate-200 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-900 text-xs text-slate-700 dark:text-slate-300 dark:text-slate-200 focus:outline-none focus:ring-1 focus:ring-[#714B67]"
                />
              </div>
            </div>
          </div>

          {/* Table Headers */}
          <div className="grid grid-cols-12 gap-2 p-3 bg-slate-50 dark:bg-slate-900/50 border-b border-slate-200 dark:border-slate-800 text-xs font-bold text-slate-500 dark:text-slate-400 dark:text-slate-400 dark:text-slate-500 uppercase tracking-wider text-left">
            <div className="col-span-1">#</div>
            <div className="col-span-4">Name</div>
            <div className="col-span-3">Variations</div>
            <div className="col-span-3">Slots</div>
            <div className="col-span-1 text-right">Action</div>
          </div>

          {/* Table Content */}
          <div className="flex-1 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800/50">
            {isLoading ? (
              <div className="p-8 text-center text-slate-400 dark:text-slate-500 dark:text-slate-400 dark:text-slate-500 text-sm animate-pulse">Loading intents...</div>
            ) : filteredIntents.length === 0 ? (
              <div className="p-16 text-center flex flex-col items-center justify-center">
                <div className="w-16 h-16 bg-slate-100 dark:bg-slate-800 rounded-2xl flex items-center justify-center mb-4 text-slate-300 dark:text-slate-600 dark:text-slate-300">
                  <Brain size={32} />
                </div>
                <h3 className="text-sm font-bold text-slate-700 dark:text-slate-300 dark:text-slate-300">No intents found</h3>
                <p className="text-xs text-slate-400 dark:text-slate-500 dark:text-slate-400 dark:text-slate-500 mt-1">Click "Add Intent" to get started.</p>
              </div>
            ) : (
              filteredIntents.map((intent, idx) => {
                let varCount = 0;
                try {
                  const parsed = typeof intent.variations === 'string' ? JSON.parse(intent.variations) : intent.variations;
                  varCount = Array.isArray(parsed) ? parsed.length : 0;
                } catch(e){}

                let slotCount = 0;
                try {
                  const parsed = typeof intent.slots === 'string' ? JSON.parse(intent.slots) : intent.slots;
                  slotCount = Array.isArray(parsed) ? parsed.length : 0;
                } catch(e){}

                return (
                  <div key={intent.id} onClick={() => handleEdit(intent)} className="grid grid-cols-12 gap-2 p-3 items-center hover:bg-slate-50/50 dark:hover:bg-slate-900/30 cursor-pointer transition-colors text-left text-sm text-slate-600 dark:text-slate-300">
                    <div className="col-span-1 font-mono text-xs text-slate-400 dark:text-slate-500">{idx + 1}</div>
                    <div className="col-span-4 font-mono font-bold text-[#714B67] dark:text-rose-300 bg-[#f3ebf0]/50 dark:bg-red-955/20 px-2.5 py-1 rounded-lg border border-red-100/40 dark:border-[#56354e]/20 w-fit">
                      {intent.name}
                    </div>
                    <div className="col-span-3 text-slate-500 dark:text-slate-400 dark:text-slate-400 dark:text-slate-500 font-semibold">{varCount} variations</div>
                    <div className="col-span-3 text-slate-500 dark:text-slate-400 dark:text-slate-400 dark:text-slate-500 font-semibold">{slotCount} slots</div>
                    <div className="col-span-1 flex justify-end gap-3 shrink-0">
                      <button onClick={(e) => { e.stopPropagation(); handleEdit(intent); }} className="text-slate-400 dark:text-slate-500 dark:text-slate-400 dark:text-slate-500 hover:text-slate-600 dark:hover:text-slate-300 transition-colors" title="Edit Intent">
                        <Edit2 size={13} />
                      </button>
                      <button onClick={(e) => handleDelete(e, intent.id)} className="text-slate-400 dark:text-slate-500 dark:text-slate-400 dark:text-slate-500 hover:text-[#714B67] dark:hover:text-[#aa85a1] transition-colors" title="Delete Intent">
                        <Trash2 size={13} />
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function EntitiesContent({ agentId }) {
  const [view, setView] = useState('list');
  const [entities, setEntities] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [editingId, setEditingId] = useState(null);
  const [search, setSearch] = useState('');

  const [entityName, setEntityName] = useState('');
  const [rows, setRows] = useState([{ reference: '', synonym: '' }]);

  useEffect(() => {
    fetchEntities();
  }, [agentId]);

  const fetchEntities = async () => {
    setIsLoading(true);
    try {
      const res = await API.get(`/agents/${agentId}/entities`);
      setEntities(res.data);
    } catch (err) {
      console.error(err);
    } finally {
      setIsLoading(false);
    }
  };

  const handleSave = async () => {
    if (!entityName.trim()) return;
    try {
      const payload = {
        name: entityName,
        rows
      };
      if (editingId) {
        await API.put(`/agents/${agentId}/entities/${editingId}`, payload);
      } else {
        await API.post(`/agents/${agentId}/entities`, payload);
      }
      setView('list');
      fetchEntities();
    } catch (err) {
      console.error(err);
    }
  };

  const handleDelete = async (e, id) => {
    e.stopPropagation();
    if (!(await showConfirm('Delete this entity?')).isConfirmed) return;
    try {
      await API.delete(`/agents/${agentId}/entities/${id}`);
      fetchEntities();
    } catch (err) {
      console.error(err);
    }
  };

  const handleEdit = (entity) => {
    setEditingId(entity.id);
    setEntityName(entity.name);
    let parsedRows = [{ reference: '', synonym: '' }];
    if (entity.rows) {
      try {
        parsedRows = typeof entity.rows === 'string' ? JSON.parse(entity.rows) : entity.rows;
      } catch(e){}
    }
    setRows(parsedRows);
    setView('add');
  };

  const handleAddNew = () => {
    setEditingId(null);
    setEntityName('');
    setRows([{ reference: '', synonym: '' }]);
    setView('add');
  };

  if (view === 'add') {
    return (
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl shadow-sm overflow-hidden flex flex-col h-full">
        <div className="flex justify-between items-center p-4 border-b border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50">
          <button onClick={() => setView('list')} className="flex items-center text-sm font-bold text-slate-700 dark:text-slate-300 hover:text-slate-900 transition-colors">
            <ArrowLeft size={16} className="mr-2" />
            {editingId ? 'Edit Entity' : 'Add Entity'}
          </button>
          <button onClick={handleSave} className="bg-[#E8446A] hover:bg-rose-600 text-white px-5 py-2 rounded-lg text-sm font-bold shadow-sm transition-colors">
            Save Entity
          </button>
        </div>
        
        <div className="p-6 space-y-6 flex-1 overflow-y-auto">
          <div>
            <label className="block text-xs font-bold text-slate-500 dark:text-slate-400 dark:text-slate-500 mb-2">Entity Name</label>
            <input className="w-full text-sm border border-slate-200 dark:border-slate-700 rounded-lg px-4 py-3 outline-none focus:border-[#E8446A]" placeholder="Enter Entity Name" value={entityName} onChange={e => setEntityName(e.target.value)} />
          </div>
          
          <hr className="border-slate-100 dark:border-slate-800" />
          
          <div className="space-y-3">
             <div className="flex gap-4">
               <label className="w-1/3 text-xs font-bold text-slate-500 dark:text-slate-400 dark:text-slate-500">Reference Value</label>
               <label className="flex-1 text-xs font-bold text-slate-500 dark:text-slate-400 dark:text-slate-500">Synonym (optional)</label>
             </div>
             
             {rows.map((row, i) => (
               <div key={i} className="flex gap-4 items-center">
                 <input className="w-1/3 text-sm border border-slate-200 dark:border-slate-700 rounded-lg px-4 py-2.5 outline-none focus:border-[#E8446A]" placeholder="Enter Reference Value" value={row.reference} onChange={e => { const r=[...rows]; r[i].reference=e.target.value; setRows(r); }} />
                 <div className="flex-1 relative flex items-center gap-2">
                   <input className="w-full text-sm border border-slate-200 dark:border-slate-700 rounded-lg px-4 py-2.5 outline-none focus:border-[#E8446A]" placeholder="Enter Synonym" value={row.synonym} onChange={e => { const r=[...rows]; r[i].synonym=e.target.value; setRows(r); }} />
                   
                   <div className="absolute right-12 top-1/2 -translate-y-1/2 border-l border-slate-200 dark:border-slate-700 h-6 pl-2 flex items-center justify-center pointer-events-none">
                      <ChevronDown size={14} className="text-slate-400 dark:text-slate-500" />
                   </div>
                   
                   <button onClick={() => setRows(rows.filter((_, idx) => idx !== i))} className="shrink-0 p-2 text-slate-400 dark:text-slate-500 hover:text-[#714B67] dark:text-rose-300 transition-colors">
                     <Trash2 size={18} />
                   </button>
                 </div>
               </div>
             ))}
             
             <button onClick={() => setRows([...rows, { reference: '', synonym: '' }])} className="w-full py-3 mt-4 border border-dashed border-slate-300 bg-slate-50 dark:bg-slate-800/50 text-slate-600 dark:text-slate-300 text-sm font-bold rounded-xl hover:bg-slate-100 transition-colors flex items-center justify-center">
               <Plus size={16} className="mr-2" /> Add a row
             </button>
          </div>
        </div>
      </div>
    );
  }

  const filteredEntities = entities.filter(e => e.name.toLowerCase().includes(search.toLowerCase()));

  return (
    <div className="flex flex-col h-full relative -mt-6 -mx-7 bg-[#f8f8f9] dark:bg-[#0b0f19]">
      <div className="px-7 pt-6 pb-6 flex-1 flex flex-col font-sans">
        <div className="bg-white dark:bg-[#0f172a] border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden shadow-sm flex-1 flex flex-col transition-colors duration-200">
          {/* Table Header Controls */}
          <div className="p-4 bg-slate-50/50 dark:bg-slate-900/50 border-b border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
            <span className="text-xs font-bold text-slate-400 dark:text-slate-500 dark:text-slate-400 dark:text-slate-500 uppercase tracking-wider">All Entities</span>
            <div className="flex items-center gap-3 w-full sm:w-auto">
              <button
                onClick={handleAddNew}
                className="bg-[#714B67] hover:bg-rose-600 text-white px-3 py-1.5 rounded-lg text-xs font-semibold shadow-sm transition-colors shrink-0 flex items-center gap-1 cursor-pointer"
              >
                <Plus size={14} /> Add Entity
              </button>
              <div className="relative w-full sm:w-64">
                <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400 dark:text-slate-500" />
                <input
                  type="text"
                  placeholder="Search entities..."
                  value={search}
                  onChange={e => setSearch(e.target.value)}
                  className="w-full pl-8 pr-3 py-1.5 border border-slate-200 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-900 text-xs text-slate-700 dark:text-slate-300 dark:text-slate-200 focus:outline-none focus:ring-1 focus:ring-[#714B67]"
                />
              </div>
            </div>
          </div>

          {/* Table Headers */}
          <div className="grid grid-cols-12 gap-2 p-3 bg-slate-50 dark:bg-slate-900/50 border-b border-slate-200 dark:border-slate-800 text-xs font-bold text-slate-500 dark:text-slate-400 dark:text-slate-400 dark:text-slate-500 uppercase tracking-wider text-left">
            <div className="col-span-1">#</div>
            <div className="col-span-10">Name</div>
            <div className="col-span-1 text-right">Action</div>
          </div>

          {/* Table Content */}
          <div className="flex-1 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800/50">
            {isLoading ? (
              <div className="p-8 text-center text-slate-400 dark:text-slate-500 dark:text-slate-400 dark:text-slate-500 text-sm animate-pulse">Loading entities...</div>
            ) : filteredEntities.length === 0 ? (
              <div className="p-16 text-center flex flex-col items-center justify-center">
                <div className="w-16 h-16 bg-slate-100 dark:bg-slate-800 rounded-2xl flex items-center justify-center mb-4 text-slate-300 dark:text-slate-600 dark:text-slate-300">
                  <Database size={32} />
                </div>
                <h3 className="text-sm font-bold text-slate-700 dark:text-slate-300 dark:text-slate-300">No entities found</h3>
                <p className="text-xs text-slate-400 dark:text-slate-500 dark:text-slate-400 dark:text-slate-500 mt-1">Click "Add Entity" to get started.</p>
              </div>
            ) : (
              filteredEntities.map((entity, idx) => (
                <div key={entity.id} onClick={() => handleEdit(entity)} className="grid grid-cols-12 gap-2 p-3 items-center hover:bg-slate-50/50 dark:hover:bg-slate-900/30 cursor-pointer transition-colors text-left text-sm text-slate-600 dark:text-slate-300">
                  <div className="col-span-1 font-mono text-xs text-slate-400 dark:text-slate-500">{idx + 1}</div>
                  <div className="col-span-10 font-mono font-bold text-[#714B67] dark:text-rose-300 bg-[#f3ebf0]/50 dark:bg-red-955/20 px-2.5 py-1 rounded-lg border border-red-100/40 dark:border-[#56354e]/20 w-fit">
                    {entity.name}
                  </div>
                  <div className="col-span-1 flex justify-end gap-3 shrink-0">
                    <button onClick={(e) => { e.stopPropagation(); handleEdit(entity); }} className="text-slate-400 dark:text-slate-500 dark:text-slate-400 dark:text-slate-500 hover:text-slate-600 dark:hover:text-slate-300 transition-colors" title="Edit Entity">
                      <Edit2 size={13} />
                    </button>
                    <button onClick={(e) => handleDelete(e, entity.id)} className="text-slate-400 dark:text-slate-500 dark:text-slate-400 dark:text-slate-500 hover:text-[#714B67] dark:hover:text-[#aa85a1] transition-colors" title="Delete Entity">
                      <Trash2 size={13} />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
function IntentGroupsContent({ agentId }) {
  const [view, setView] = useState('list');
  const [groups, setGroups] = useState([]);
  const [intents, setIntents] = useState([]);
  const [editingId, setEditingId] = useState(null);
  const [search, setSearch] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  
  const [groupName, setGroupName] = useState('');
  const [selectedIntents, setSelectedIntents] = useState([]);

  const safeParseIntents = (intentIds) => {
    try {
      if (!intentIds) return [];
      if (Array.isArray(intentIds)) return intentIds;
      if (typeof intentIds === 'string') {
        const parsed = JSON.parse(intentIds);
        return Array.isArray(parsed) ? parsed : [];
      }
      return [];
    } catch (e) {
      return [];
    }
  };

  useEffect(() => {
    fetchData();
  }, [agentId]);

  const fetchData = async () => {
    setIsLoading(true);
    try {
      const [gRes, iRes] = await Promise.all([
        API.get(`/agents/${agentId}/intent-groups`),
        API.get(`/agents/${agentId}/intents`)
      ]);
      setGroups(gRes.data);
      setIntents(iRes.data);
    } catch(err) {
      console.error(err);
    } finally {
      setIsLoading(false);
    }
  };

  const handleSave = async () => {
    if (!groupName.trim()) return;
    try {
      const payload = { name: groupName, intentIds: selectedIntents };
      if (editingId) {
        await API.put(`/agents/${agentId}/intent-groups/${editingId}`, payload);
      } else {
        await API.post(`/agents/${agentId}/intent-groups`, payload);
      }
      setView('list');
      fetchData();
    } catch (err) {
      console.error(err);
    }
  };

  const handleDelete = async (e, id) => {
    e.stopPropagation();
    if (!(await showConfirm('Delete this intent group?')).isConfirmed) return;
    try {
      await API.delete(`/agents/${agentId}/intent-groups/${id}`);
      fetchData();
    } catch (err) {
      console.error(err);
    }
  };

  const handleEdit = (g) => {
    setEditingId(g.id);
    setGroupName(g.name);
    setSelectedIntents(safeParseIntents(g.intentIds));
    setView('add');
  };

  const handleAddNew = () => {
    setEditingId(null);
    setGroupName('');
    setSelectedIntents([]);
    setView('add');
  };

  const toggleIntent = (id) => {
    setSelectedIntents(prev => prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]);
  };

  if (view === 'add') {
    return (
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl shadow-sm overflow-hidden flex flex-col h-full">
        <div className="flex justify-between items-center p-4 border-b border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50">
          <button onClick={() => setView('list')} className="flex items-center text-sm font-bold text-slate-700 dark:text-slate-300 hover:text-slate-900 transition-colors">
            <ArrowLeft size={16} className="mr-2" />
            {editingId ? 'Edit Intent Group' : 'Add Intent Group'}
          </button>
          <button onClick={handleSave} className="bg-[#E8446A] hover:bg-rose-600 text-white px-5 py-2 rounded-lg text-sm font-bold shadow-sm transition-colors">
            Save Group
          </button>
        </div>
        
        <div className="p-6 space-y-6 flex-1 overflow-y-auto">
          <div>
            <label className="block text-xs font-bold text-slate-500 dark:text-slate-400 dark:text-slate-500 mb-2">Group Name</label>
            <input className="w-full text-sm border border-slate-200 dark:border-slate-700 rounded-lg px-4 py-3 outline-none focus:border-[#E8446A]" placeholder="Enter Group Name" value={groupName} onChange={e => setGroupName(e.target.value)} />
          </div>
          <hr className="border-slate-100 dark:border-slate-800" />
          <div>
            <label className="block text-xs font-bold text-slate-500 dark:text-slate-400 dark:text-slate-500 mb-2">Select Intents for this Group</label>
            <div className="space-y-2">
              {(intents || []).map(intent => (
                <label key={intent.id} className="flex items-center text-sm font-semibold text-slate-700 dark:text-slate-300 cursor-pointer p-3 border border-slate-100 dark:border-slate-800 rounded-lg hover:bg-slate-50 dark:bg-slate-800/50 transition-colors">
                  <input type="checkbox" className="mr-3 w-4 h-4 text-[#E8446A] rounded border-slate-300 focus:ring-[#E8446A]" checked={selectedIntents.includes(intent.id)} onChange={() => toggleIntent(intent.id)} />
                  {intent.name}
                </label>
              ))}
              {(intents || []).length === 0 && <div className="text-sm text-slate-400 dark:text-slate-500">No intents created yet. Create some intents first!</div>}
            </div>
          </div>
        </div>
      </div>
    );
  }

  const filteredGroups = (groups || []).filter(g => g.name.toLowerCase().includes(search.toLowerCase()));

  return (
    <div className="flex flex-col h-full relative -mt-6 -mx-7 bg-[#f8f8f9] dark:bg-[#0b0f19]">
      <div className="px-7 pt-6 pb-6 flex-1 flex flex-col font-sans">
        <div className="bg-white dark:bg-[#0f172a] border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden shadow-sm flex-1 flex flex-col transition-colors duration-200">
          {/* Table Header Controls */}
          <div className="p-4 bg-slate-50/50 dark:bg-slate-900/50 border-b border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
            <span className="text-xs font-bold text-slate-400 dark:text-slate-500 dark:text-slate-400 dark:text-slate-500 uppercase tracking-wider">All Intent Groups</span>
            <div className="flex items-center gap-3 w-full sm:w-auto">
              <button
                onClick={handleAddNew}
                className="bg-[#714B67] hover:bg-rose-600 text-white px-3 py-1.5 rounded-lg text-xs font-semibold shadow-sm transition-colors shrink-0 flex items-center gap-1 cursor-pointer"
              >
                <Plus size={14} /> Add Intent Group
              </button>
              <div className="relative w-full sm:w-64">
                <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400 dark:text-slate-500" />
                <input
                  type="text"
                  placeholder="Search intent groups..."
                  value={search}
                  onChange={e => setSearch(e.target.value)}
                  className="w-full pl-8 pr-3 py-1.5 border border-slate-200 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-900 text-xs text-slate-700 dark:text-slate-300 dark:text-slate-200 focus:outline-none focus:ring-1 focus:ring-[#714B67]"
                />
              </div>
            </div>
          </div>

          {/* Table Headers */}
          <div className="grid grid-cols-12 gap-2 p-3 bg-slate-50 dark:bg-slate-900/50 border-b border-slate-200 dark:border-slate-800 text-xs font-bold text-slate-500 dark:text-slate-400 dark:text-slate-400 dark:text-slate-500 uppercase tracking-wider text-left">
            <div className="col-span-1">#</div>
            <div className="col-span-6">Name</div>
            <div className="col-span-4">Intents</div>
            <div className="col-span-1 text-right">Action</div>
          </div>

          {/* Table Content */}
          <div className="flex-1 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800/50">
            {isLoading ? (
              <div className="p-8 text-center text-slate-400 dark:text-slate-500 dark:text-slate-400 dark:text-slate-500 text-sm animate-pulse">Loading groups...</div>
            ) : filteredGroups.length === 0 ? (
              <div className="p-16 text-center flex flex-col items-center justify-center">
                <div className="w-16 h-16 bg-slate-100 dark:bg-slate-800 rounded-2xl flex items-center justify-center mb-4 text-slate-300 dark:text-slate-600 dark:text-slate-300">
                  <Layers size={32} />
                </div>
                <h3 className="text-sm font-bold text-slate-700 dark:text-slate-300 dark:text-slate-350">No intent groups found</h3>
                <p className="text-xs text-slate-400 dark:text-slate-500 dark:text-slate-400 dark:text-slate-500 mt-1">Click "Add Intent Group" to get started.</p>
              </div>
            ) : (
              filteredGroups.map((g, idx) => (
                <div key={g.id} onClick={() => handleEdit(g)} className="grid grid-cols-12 gap-2 p-3 items-center hover:bg-slate-50/50 dark:hover:bg-slate-900/30 cursor-pointer transition-colors text-left text-sm text-slate-600 dark:text-slate-300">
                  <div className="col-span-1 font-mono text-xs text-slate-400 dark:text-slate-500">{idx + 1}</div>
                  <div className="col-span-6 font-mono font-bold text-[#714B67] dark:text-rose-300 bg-[#f3ebf0]/50 dark:bg-red-955/20 px-2.5 py-1 rounded-lg border border-red-100/40 dark:border-[#56354e]/20 w-fit">
                    {g.name}
                  </div>
                  <div className="col-span-4 text-slate-500 dark:text-slate-400 dark:text-slate-400 dark:text-slate-500 font-semibold">{safeParseIntents(g.intentIds).length} intents</div>
                  <div className="col-span-1 flex justify-end gap-3 shrink-0">
                    <button onClick={(e) => { e.stopPropagation(); handleEdit(g); }} className="text-slate-400 dark:text-slate-500 dark:text-slate-400 dark:text-slate-500 hover:text-slate-600 dark:hover:text-slate-300 transition-colors" title="Edit Intent Group">
                      <Edit2 size={13} />
                    </button>
                    <button onClick={(e) => handleDelete(e, g.id)} className="text-slate-400 dark:text-slate-500 dark:text-slate-400 dark:text-slate-500 hover:text-[#714B67] dark:hover:text-[#aa85a1] transition-colors" title="Delete Intent Group">
                      <Trash2 size={13} />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
function AgentFlowTriggerContent() { return <div className="text-slate-500 dark:text-slate-400 dark:text-slate-500 text-sm">Agent flow triggers coming soon.</div>; }
export function VoiceAIContent({ agentId }) {
  const [loading, setLoading] = useState(true);
  const [customModels, setCustomModels] = useState([]);
  const [sessions, setSessions] = useState([]);
  const [formData, setFormData] = useState({
    voiceModel: '',
    sttModel: '',
    voiceRate: 1.0,
    voicePitch: 1.0,
    voiceLang: 'en-US',
    missedCallTimeout: 20,
    voicemailTimeout: 15
  });

  const selectedVoiceModelId = React.useMemo(() => {
    if (!formData.voiceModel) return '';
    const found = customModels.find(m => m.id === formData.voiceModel || m.modelId === formData.voiceModel);
    return found ? found.id : '';
  }, [formData.voiceModel, customModels]);

  const selectedSttModelId = React.useMemo(() => {
    if (!formData.sttModel) return '';
    const found = customModels.find(m => m.id === formData.sttModel || m.modelId === formData.sttModel);
    return found ? found.id : '';
  }, [formData.sttModel, customModels]);

  useEffect(() => {
    API.get('/managed-models')
      .then(res => setCustomModels(res.data.filter(m => m.status === 'active')))
      .catch(console.error);
  }, []);

  useEffect(() => {
    if (!agentId) return;
    setLoading(true);
    API.get(`/agents/${agentId}`)
      .then(res => {
        if (res.data) {
          setFormData({
            voiceModel: res.data.voiceModel || '',
            sttModel: res.data.sttModel || '',
            voiceRate: res.data.voiceRate ?? 1.0,
            voicePitch: res.data.voicePitch ?? 1.0,
            voiceLang: res.data.voiceLang || 'en-US',
            missedCallTimeout: res.data.missedCallTimeout ?? 20,
            voicemailTimeout: res.data.voicemailTimeout ?? 15
          });
        }
      })
      .catch(console.error)
      .finally(() => setLoading(false));
  }, [agentId]);

  useEffect(() => {
    if (!agentId) return;
    API.get('/chat/sessions')
      .then(res => {
        const rawData = Array.isArray(res.data) 
          ? res.data 
          : (res.data.sessions || res.data.data || []);
        const voiceSessions = rawData.filter(s => 
          (s.agent_id === agentId || s.agentId === agentId) && 
          s.channel === 'voice' && 
          s.recordingUrl
        );
        setSessions(voiceSessions);
      })
      .catch(err => console.error("Failed to fetch sessions for recordings:", err));
  }, [agentId]);

  const handleSave = async () => {
    try {
      await API.put(`/agents/${agentId}/voice-settings`, formData);
      showSuccess('Global voice call settings updated successfully!');
    } catch (err) {
      console.error(err);
      showError('Failed to update voice settings');
    }
  };

  if (loading) {
    return <div className="text-slate-500 dark:text-slate-400 dark:text-slate-500 text-sm p-5">Loading voice configurations...</div>;
  }

  return (
    <div className="max-w-5xl flex flex-col lg:flex-row gap-6 items-start transition-colors duration-200">
      {/* Voice Call Settings Card */}
      <div className="flex-1 w-full bg-white dark:bg-[#0f172a] border border-slate-200 dark:border-slate-800 rounded-xl p-6 shadow-sm space-y-6">
        <div>
          <h2 className="text-sm font-semibold text-slate-800 dark:text-slate-200 dark:text-slate-200 mb-2 font-sans">Voice Call Settings</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 dark:text-slate-400 dark:text-slate-500 font-sans">
            Configure the global Text-to-Speech properties for the main workflow (agentless or fixed flow). These settings also serve as fallback configurations.
          </p>
        </div>

        <div className="space-y-4">
          <div>
            <label className="block text-xs font-bold text-slate-650 dark:text-slate-350 mb-1.5 font-sans">Voice Agent / Model (TTS)</label>
            <select
              value={selectedVoiceModelId}
              onChange={e => setFormData({ ...formData, voiceModel: e.target.value })}
              className="w-full border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#714B67]/20 focus:border-[#714B67] bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 dark:text-slate-200 font-sans"
            >
              <option value="">Browser settings</option>
              {customModels.filter(m => ['voice', 'tts'].includes(m.category)).map(m => (
                <option key={m.id} value={m.id}>{m.name} ({m.provider})</option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-650 dark:text-slate-350 mb-1.5 font-sans">Speech to Text (STT) Model</label>
            <select
              value={selectedSttModelId}
              onChange={e => setFormData({ ...formData, sttModel: e.target.value })}
              className="w-full border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#714B67]/20 focus:border-[#714B67] bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 dark:text-slate-200 font-sans"
            >
              <option value="">Browser settings</option>
              {customModels.filter(m => m.category === 'stt').map(m => (
                <option key={m.id} value={m.id}>{m.name} ({m.provider})</option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-650 dark:text-slate-350 mb-1.5 font-sans">Voice Language</label>
            <select
              value={formData.voiceLang}
              onChange={e => setFormData({ ...formData, voiceLang: e.target.value })}
              className="w-full border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#714B67]/20 focus:border-[#714B67] bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 dark:text-slate-200 font-sans"
            >
              <option value="en-US">English (US)</option>
              <option value="en-GB">English (UK)</option>
              <option value="es-ES">Spanish (Spain)</option>
              <option value="fr-FR">French (France)</option>
              <option value="de-DE">German (Germany)</option>
              <option value="hi-IN">Hindi (India)</option>
            </select>
          </div>

          <div>
            <div className="flex justify-between items-center mb-1 font-sans">
              <label className="text-xs font-semibold text-slate-700 dark:text-slate-300 dark:text-slate-300">Voice Rate</label>
              <span className="text-xs font-mono text-[#714B67] dark:text-rose-300">{formData.voiceRate}</span>
            </div>
            <input
              type="range" min="0.5" max="2.0" step="0.1"
              value={formData.voiceRate}
              onChange={e => setFormData({ ...formData, voiceRate: parseFloat(e.target.value) })}
              className="w-full accent-[#714B67] bg-slate-100 dark:bg-slate-800 rounded-lg h-1.5 appearance-none cursor-pointer"
            />
          </div>

          <div>
            <div className="flex justify-between items-center mb-1 font-sans">
              <label className="text-xs font-semibold text-slate-700 dark:text-slate-300 dark:text-slate-300">Voice Pitch</label>
              <span className="text-xs font-mono text-[#714B67] dark:text-rose-300">{formData.voicePitch}</span>
            </div>
            <input
              type="range" min="0.5" max="2.0" step="0.1"
              value={formData.voicePitch}
              onChange={e => setFormData({ ...formData, voicePitch: parseFloat(e.target.value) })}
              className="w-full accent-[#714B67] bg-slate-100 dark:bg-slate-800 rounded-lg h-1.5 appearance-none cursor-pointer"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-650 dark:text-slate-350 mb-1.5 font-sans">
              Missed Call Timeout (minutes)
            </label>
            <input
              type="number"
              min="1"
              max="1440"
              value={formData.missedCallTimeout}
              onChange={e => setFormData({ ...formData, missedCallTimeout: parseInt(e.target.value, 10) || '' })}
              className="w-full border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#714B67]/20 focus:border-[#714B67] bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 dark:text-slate-200 font-sans"
              placeholder="e.g. 20"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-650 dark:text-slate-350 mb-1.5 font-sans">
              Voicemail Timeout (minutes)
            </label>
            <input
              type="number"
              min="1"
              max="1440"
              value={formData.voicemailTimeout}
              onChange={e => setFormData({ ...formData, voicemailTimeout: parseInt(e.target.value, 10) || '' })}
              className="w-full border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#714B67]/20 focus:border-[#714B67] bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 dark:text-slate-200 font-sans"
              placeholder="e.g. 15"
            />
          </div>
        </div>

        <div className="pt-4 border-t border-slate-100 dark:border-slate-800 flex justify-end">
          <button
            onClick={handleSave}
            className="px-5 py-2 bg-[#714B67] text-white rounded-lg text-sm font-semibold hover:bg-[#d63d60] transition-colors font-sans shadow-sm cursor-pointer"
          >
            Save Voice Config
          </button>
        </div>
      </div>

      {/* Call Recordings Log Card */}
      <div className="flex-1 w-full bg-white dark:bg-[#0f172a] border border-slate-200 dark:border-slate-800 rounded-xl p-6 shadow-sm space-y-4">
        <div>
          <h3 className="text-sm font-semibold text-slate-800 dark:text-slate-200 dark:text-slate-200 mb-2 font-sans flex items-center gap-2">
            <span>🎧</span> Call Recordings Log
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 dark:text-slate-400 dark:text-slate-500 font-sans">
            Listen to recent voice call conversations processed by this agent.
          </p>
        </div>

        {sessions.length === 0 ? (
          <div className="text-center py-6 border border-dashed border-slate-200 dark:border-slate-800 rounded-lg bg-slate-50/50 dark:bg-slate-900/30">
            <p className="text-xs text-slate-400 dark:text-slate-505 font-sans">No call recordings found for this agent.</p>
          </div>
        ) : (
          <div className="border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden bg-white dark:bg-[#0f172a] shadow-sm">
            <div className="max-h-60 overflow-y-auto">
              <table className="min-w-full divide-y divide-slate-200 dark:divide-slate-800/50 text-left">
                <thead className="bg-slate-50 dark:bg-slate-900/50 border-b border-slate-200 dark:border-slate-800">
                  <tr>
                    <th className="px-4 py-2 text-[10px] font-bold text-slate-500 dark:text-slate-400 dark:text-slate-400 dark:text-slate-500 uppercase tracking-wider font-sans">Session ID</th>
                    <th className="px-4 py-2 text-[10px] font-bold text-slate-500 dark:text-slate-400 dark:text-slate-400 dark:text-slate-500 uppercase tracking-wider font-sans">User</th>
                    <th className="px-4 py-2 text-[10px] font-bold text-slate-500 dark:text-slate-400 dark:text-slate-400 dark:text-slate-500 uppercase tracking-wider font-sans">Duration</th>
                    <th className="px-4 py-2 text-[10px] font-bold text-slate-500 dark:text-slate-400 dark:text-slate-400 dark:text-slate-500 uppercase tracking-wider font-sans">Playback</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-800 bg-white dark:bg-[#0f172a]">
                  {sessions.map(session => (
                    <tr key={session.id} className="hover:bg-slate-50 dark:hover:bg-slate-900/30 border-b border-slate-100 dark:border-slate-800/50">
                      <td className="px-4 py-2 text-xs font-mono text-slate-500 dark:text-slate-400 dark:text-slate-400 dark:text-slate-500 max-w-[120px] truncate select-all">{session.id}</td>
                      <td className="px-4 py-2 text-xs font-medium text-slate-700 dark:text-slate-300 dark:text-slate-300 truncate max-w-[100px]">{session.user_identifier || session.userIdentifier || 'Guest'}</td>
                      <td className="px-4 py-2 text-xs font-mono text-slate-650 dark:text-slate-450">{session.recordingDuration ? `${session.recordingDuration}s` : 'Unknown'}</td>
                      <td className="px-4 py-2 text-xs">
                        <audio 
                          src={(() => {
                            const protocol = window.location.protocol.startsWith('https') ? 'https' : 'http';
                            const currentHost = window.location.hostname;
                            const isDev = currentHost === 'localhost' || currentHost === '127.0.0.1';
                            const apiBase = import.meta.env?.VITE_API_BASE_URL || (isDev ? `${currentHost}:3001` : window.location.host);
                            const path = session.recordingUrl.startsWith('/api') 
                              ? session.recordingUrl 
                              : `/api${session.recordingUrl}`;
                            const token = localStorage.getItem('livepos_token') || '';
                            return `${protocol}://${apiBase}${path}${token ? `?token=${token}` : ''}`;
                          })()} 
                          controls 
                          className="h-6 w-48"
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function AssistContent() { return <div className="text-slate-500 dark:text-slate-400 dark:text-slate-500 text-sm">Live agent assist settings coming soon.</div>; }
function HelpContent() { return <div className="text-slate-500 dark:text-slate-400 dark:text-slate-500 text-sm">Help documentation coming soon.</div>; }

// ========== MAIN COMPONENT ==========
export default function SetupAI({ agentId }) {
  const [activeId, setActiveId] = useState('ai_pipeline');
  const [expandedSections, setExpandedSections] = useState({
    multi_agent: true,
    knowledge_base: false,
    intent_slot: false,
  });
  // agentForm: null = list view, { editing: null|agent } = form view
  const [agentForm, setAgentForm] = useState(null);

  const toggleExpand = (id) => {
    setExpandedSections(prev => ({ ...prev, [id]: !prev[id] }));
  };

  const sectionTitles = {
    ai_pipeline: 'AI Execution Pipeline',
    agent_m: 'Agent M – LLM Based Master Agent Developer Framework',
    cognitive_search: 'Cognitive Search',
    prompt: 'Prompt',
    voice_ai: 'Voice AI / Call Settings',
    snippets: 'JavaScript Snippets',
    intents: 'Intents',
    entities: 'Entities',
    intent_groups: 'Intent Groups',
    agent_flow_trigger: 'Agent Flow Trigger',
    test_ai: 'Test AI',
    assist: 'Assist',
    help: 'Help',
  };

  // When Agent M form is open, it takes over the whole content area (no title bar)
  const showAgentForm = activeId === 'agent_m' && agentForm !== null;

  const renderContent = () => {
    if (activeId === 'agent_m') {
      return (
        <AgentMContent
          agentId={agentId}
          onAddAgent={() => setAgentForm({ editing: null })}
          onEditAgent={(agent) => setAgentForm({ editing: agent })}
        />
      );
    }
    switch (activeId) {
      case 'ai_pipeline':         return <AIPipelineContent agentId={agentId} />;
      case 'cognitive_search':    return <CognitiveSearchContent />;
      case 'prompt':              return <PromptContent agentId={agentId} />;
      case 'voice_ai':            return <VoiceAIContent agentId={agentId} />;
      case 'snippets':            return <SnippetSection agentId={agentId} />;
      case 'intents':             return <IntentsContent agentId={agentId} />;
      case 'entities':            return <EntitiesContent agentId={agentId} />;
      case 'intent_groups':       return <IntentGroupsContent agentId={agentId} />;
      case 'agent_flow_trigger':  return <AgentFlowTriggerContent />;
      case 'test_ai':             return <TestAIContent agentId={agentId} />;
      case 'assist':              return <AssistContent />;
      case 'help':                return <HelpContent />;
      default:                    return <div className="text-slate-400 dark:text-slate-500 text-sm">Select an item from the sidebar.</div>;
    }
  };

  return (
    <div className="flex h-full w-full overflow-hidden bg-[#f8f8f9] dark:bg-[#0f172a]">
      <SetupAISidebar
        activeSection={activeId}
        onSelectSection={(id) => { setActiveId(id); setAgentForm(null); }}
        expandedSections={expandedSections}
        onToggleExpand={toggleExpand}
      />

      {/* Main content */}
      <div className="flex-1 overflow-hidden flex flex-col">
        {showAgentForm ? (
          // Full-page inline Add/Edit form — owns its own header
          <AgentForm
            agentId={agentId}
            editingAgent={agentForm.editing}
            onBack={() => setAgentForm(null)}
            onSaved={() => setAgentForm(null)}
          />
        ) : (
          <>
            {!['prompt', 'snippets', 'intents', 'entities', 'intent_groups', 'test_ai', 'voice_ai'].includes(activeId) && (
              <div className="px-7 py-5 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0f172a] flex items-center justify-between shrink-0">
                <h1 className="text-lg font-semibold text-slate-800 dark:text-slate-200">{sectionTitles[activeId] || ''}</h1>
              </div>
            )}
            <div className="flex-1 overflow-y-auto px-7 py-6">
              {renderContent()}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
