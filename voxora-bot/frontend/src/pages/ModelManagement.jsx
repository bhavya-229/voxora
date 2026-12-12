import { showAlert, showSuccess, showError, showWarning, showConfirm } from '../utils/alertHelper';
/**
 * @file ModelManagement.jsx
 * @description LLM provider credential manager. Stores and tests user-provided API keys (Groq, OpenAI, etc.) 
 * to authorize nodes in the agentic flow.
 */
import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { 
  Database, ArrowLeft, Plus, Trash2, Shield, 
  Cpu, CheckCircle2, AlertTriangle, ToggleLeft, ToggleRight, Sparkles, Key, Pencil, X
} from "lucide-react";
import API from "../utils/apiClient";
import Sidebar from "../components/Sidebar";

export default function ModelManagement() {
  const navigate = useNavigate();

  // State values
  const [managedModels, setManagedModels] = useState([]);
  const [apiKeys, setApiKeys] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingModel, setEditingModel] = useState(null);

  // Form controls
  const [name, setName] = useState("");
  const [provider, setProvider] = useState("OpenAI");
  const [modelId, setModelId] = useState("");
  const [category, setCategory] = useState("chat");
  const [apiKeyId, setApiKeyId] = useState("");
  const [status, setStatus] = useState("active");

  const [elevenLabsVoiceId, setElevenLabsVoiceId] = useState("");
  const [elevenLabsModelId, setElevenLabsModelId] = useState("eleven_multilingual_v2");
  const [elevenLabsOutputFormat, setElevenLabsOutputFormat] = useState("mp3_44100_128");

  const [sarvamSpeaker, setSarvamSpeaker] = useState("shubh");
  const [sarvamModel, setSarvamModel] = useState("bulbul:v3");
  const [sarvamLanguage, setSarvamLanguage] = useState("hi-IN");

  const providersByCategory = {
    chat: ["OpenAI", "Groq", "Anthropic", "Gemini", "Mistral", "Ollama"],
    tts: ["ElevenLabs", "OpenAI", "Mistral", "SarvamAI", "LocalVoice", "HuggingFace"],
    stt: ["ElevenLabs", "SarvamAI", "Groq"]
  };

  // ElevenLabs Voice Integration
  const [elevenLabsVoices, setElevenLabsVoices] = useState([]);
  const [isFetchingVoices, setIsFetchingVoices] = useState(false);
  const [isEditVoiceModalOpen, setIsEditVoiceModalOpen] = useState(false);
  const [editVoiceName, setEditVoiceName] = useState("");
  const [editVoiceDescription, setEditVoiceDescription] = useState("");
  const [isSavingVoice, setIsSavingVoice] = useState(false);

  useEffect(() => {
    fetchData();
  }, []);

  const fetchElevenLabsVoices = async (keyId) => {
    if (!keyId) {
      setElevenLabsVoices([]);
      return;
    }
    setIsFetchingVoices(true);
    try {
      const res = await API.get(`/managed-models/elevenlabs/voices?apiKeyId=${keyId}`);
      setElevenLabsVoices(res.data);
    } catch (err) {
      console.error("Failed to fetch ElevenLabs voices:", err);
      setElevenLabsVoices([]);
    } finally {
      setIsFetchingVoices(false);
    }
  };

  useEffect(() => {
    if (provider.toLowerCase() === 'elevenlabs' && category === 'tts' && apiKeyId) {
      fetchElevenLabsVoices(apiKeyId);
    } else {
      setElevenLabsVoices([]);
    }
  }, [apiKeyId, provider, category]);

  const fetchData = async () => {
    setIsLoading(true);
    try {
      const modelsRes = await API.get("/managed-models");
      const keysRes = await API.get("/api-keys");
      setManagedModels(modelsRes.data);
      setApiKeys(keysRes.data);
    } catch (err) {
      console.error("Failed to load model management context:", err);
    } finally {
      setIsLoading(false);
    }
  };

  const handleOpenEdit = (model) => {
    setEditingModel(model);
    setName(model.name);
    setProvider(model.provider);
    setModelId(model.modelId);
    setCategory(model.category);
    setApiKeyId(model.apiKeyId || "");
    setStatus(model.status);
    
    if (model.provider.toLowerCase() === 'elevenlabs' && model.category === 'tts') {
      const parts = model.modelId.split(':');
      setElevenLabsVoiceId(parts[0] || "");
      setElevenLabsModelId(parts[1] || "eleven_multilingual_v2");
      setElevenLabsOutputFormat(parts[2] || "mp3_44100_128");
    } else if (model.provider.toLowerCase() === 'sarvamai' && model.category === 'tts') {
      if (model.modelId.includes(';')) {
        const parts = model.modelId.split(';');
        setSarvamSpeaker(parts[0] || "shubh");
        setSarvamModel(parts[1] || "bulbul:v3");
        setSarvamLanguage(parts[2] || "hi-IN");
      } else if (model.modelId.includes(':')) {
        const parts = model.modelId.split(':');
        if (parts.length === 4) {
          setSarvamSpeaker(parts[0] || "shubh");
          setSarvamModel(`${parts[1]}:${parts[2]}`);
          setSarvamLanguage(parts[3] || "hi-IN");
        } else {
          setSarvamSpeaker(parts[0] || "shubh");
          setSarvamModel(parts[1] || "bulbul:v3");
          setSarvamLanguage(parts[2] || "hi-IN");
        }
      } else {
        setSarvamSpeaker(model.modelId || "shubh");
        setSarvamModel("bulbul:v3");
        setSarvamLanguage("hi-IN");
      }
    } else {
      setElevenLabsVoiceId("");
      setElevenLabsModelId("eleven_multilingual_v2");
      setElevenLabsOutputFormat("mp3_44100_128");
      setSarvamSpeaker("shubh");
      setSarvamModel("bulbul:v3");
      setSarvamLanguage("hi-IN");
    }

    setIsModalOpen(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const isElevenLabsTts = provider.toLowerCase() === 'elevenlabs' && category === 'tts';
    const isSarvamTts = provider.toLowerCase() === 'sarvamai' && category === 'tts';
    const finalModelId = isElevenLabsTts
      ? `${elevenLabsVoiceId.trim()}:${elevenLabsModelId.trim()}:${elevenLabsOutputFormat.trim()}`
      : isSarvamTts
      ? `${sarvamSpeaker.trim()};${sarvamModel.trim()};${sarvamLanguage.trim()}`
      : modelId;

    if (!name.trim() || (!isElevenLabsTts && !isSarvamTts && !modelId.trim()) || (isElevenLabsTts && !elevenLabsVoiceId.trim()) || (isSarvamTts && !sarvamSpeaker.trim())) return;

    try {
      const payload = {
        name,
        provider,
        modelId: finalModelId,
        category,
        apiKeyId: apiKeyId || null,
        status
      };

      if (editingModel) {
        const res = await API.put(`/managed-models/${editingModel.id}`, payload);
        setManagedModels(managedModels.map(m => m.id === editingModel.id ? res.data : m));
      } else {
        const res = await API.post("/managed-models", payload);
        setManagedModels([res.data, ...managedModels]);
      }
      setIsModalOpen(false);
      resetForm();
    } catch (err) {
      console.error("Save model config failed:", err);
      showError("Failed to save model config. Check your backend server log.");
    }
  };

  const resetForm = () => {
    setName("");
    setProvider("OpenAI");
    setModelId("");
    setCategory("chat");
    setApiKeyId("");
    setStatus("active");
    setElevenLabsVoiceId("");
    setElevenLabsModelId("eleven_multilingual_v2");
    setElevenLabsOutputFormat("mp3_44100_128");
    setSarvamSpeaker("shubh");
    setSarvamModel("bulbul:v3");
    setSarvamLanguage("hi-IN");
    setEditingModel(null);
    setIsModalOpen(false);
  };

  const handleDelete = async (id) => {
    if (!(await showConfirm("Delete this model configuration?")).isConfirmed) return;
    try {
      await API.delete(`/managed-models/${id}`);
      setManagedModels(managedModels.filter(m => m.id !== id));
    } catch (err) {
      console.error("Delete model configuration failed:", err);
    }
  };

  const handleToggleStatus = async (model) => {
    const nextStatus = model.status === "active" ? "inactive" : "active";
    try {
      const res = await API.put(`/managed-models/${model.id}`, { status: nextStatus });
      setManagedModels(managedModels.map(m => m.id === model.id ? res.data : m));
    } catch (err) {
      console.error("Toggle model status failed:", err);
    }
  };

  const handleEditVoiceOnElevenLabs = async (e) => {
    e.preventDefault();
    if (!editVoiceName.trim()) return;
    setIsSavingVoice(true);
    try {
      await API.post(`/managed-models/elevenlabs/voices/${elevenLabsVoiceId}/edit`, {
        apiKeyId,
        name: editVoiceName,
        description: editVoiceDescription
      });
      // Refresh the voices list to display the updated name
      await fetchElevenLabsVoices(apiKeyId);
      setIsEditVoiceModalOpen(false);
    } catch (err) {
      console.error("Failed to update ElevenLabs voice details:", err);
      showError("Failed to update ElevenLabs voice details: " + (err.response?.data?.error || err.message));
    } finally {
      setIsSavingVoice(false);
    }
  };

  // Filter keys matching selected provider and category
  const filteredKeys = apiKeys.filter(k => 
    k.provider.toLowerCase() === provider.toLowerCase() &&
    k.category.toLowerCase() === category.toLowerCase()
  );

  return (
    <div className="flex h-screen bg-[#ffffff] dark:bg-[#090d16] font-sans overflow-hidden select-none text-slate-700 dark:text-slate-200 transition-colors duration-200">
      
      <Sidebar activeMenu="agentstore" />

      {/* ── MAIN CONTENT AREA ── */}
      <main className="flex-1 overflow-y-auto p-6 md:p-8 bg-[#f8fafc] dark:bg-[#090d16] text-slate-800 dark:text-slate-100 font-sans">
        <div className="max-w-7xl mx-auto space-y-8">
          
          {/* HEADER */}
          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
            <div>
              <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white flex items-center gap-3">
                <Database className="text-[#714B67] dark:text-[#a86898]" size={28} />
                Agent Store & Models
              </h1>
              <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
                Discover pre-built industry templates, voice personas, and AI agent blueprints.
              </p>
            </div>

            <button 
              type="button"
              onClick={() => { resetForm(); setIsModalOpen(true); }}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[#714B67] hover:bg-[#5a3b52] text-white font-semibold text-sm shadow-md shadow-[#714B67]/20 transition-all cursor-pointer"
            >
              <Plus size={18} /> Register Model
            </button>
          </div>

          {/* TOP META ROW */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          <div className="bg-white dark:bg-[#0f172a] p-5 rounded-2xl border border-slate-200/60 dark:border-slate-800/80 shadow-sm flex items-center gap-4">
            <div className="p-3 bg-[#714B67]/10 text-[#714B67] rounded-xl">
              <Cpu size={24} />
            </div>
            <div>
              <p className="text-xs text-slate-500 dark:text-slate-400 font-bold uppercase tracking-wider">Total Models</p>
              <h3 className="text-2xl font-black text-slate-800 dark:text-white mt-0.5">{managedModels.length}</h3>
            </div>
          </div>

          <div className="bg-white dark:bg-[#0f172a] p-5 rounded-2xl border border-slate-200/60 dark:border-slate-800/80 shadow-sm flex items-center gap-4">
            <div className="p-3 bg-emerald-500/10 text-emerald-500 rounded-xl">
              <CheckCircle2 size={24} />
            </div>
            <div>
              <p className="text-xs text-slate-500 dark:text-slate-400 font-bold uppercase tracking-wider">Active Deployments</p>
              <h3 className="text-2xl font-black text-slate-800 dark:text-white mt-0.5">{managedModels.filter(m => m.status === 'active').length}</h3>
            </div>
          </div>

          <div className="bg-white dark:bg-[#0f172a] p-5 rounded-2xl border border-slate-200/60 dark:border-slate-800/80 shadow-sm flex items-center gap-4">
            <div className="p-3 bg-amber-500/10 text-amber-500 rounded-xl">
              <Sparkles size={24} />
            </div>
            <div>
              <p className="text-xs text-slate-500 dark:text-slate-400 font-bold uppercase tracking-wider">Voice Agents</p>
              <h3 className="text-2xl font-black text-slate-800 dark:text-white mt-0.5">{managedModels.filter(m => ['voice', 'tts', 'stt'].includes(m.category)).length}</h3>
            </div>
          </div>
        </div>

        {/* LIST TABLE OR EMPTY CONTAINER */}
        <div className="bg-white dark:bg-[#0f172a] rounded-2xl border border-slate-200/80 dark:border-slate-800/80 overflow-hidden shadow-sm">
          <div className="p-5 border-b border-slate-200/60 dark:border-slate-800/80 flex items-center justify-between bg-slate-50/50 dark:bg-slate-900/10">
            <h4 className="text-sm font-black text-slate-800 dark:text-white uppercase tracking-wider">Registered Model Matrix</h4>
          </div>

          {isLoading ? (
            <div className="p-12 text-center">
              <p className="text-sm font-bold animate-pulse text-slate-400">Loading dynamic model database...</p>
            </div>
          ) : managedModels.length === 0 ? (
            <div className="p-16 text-center">
              <AlertTriangle className="mx-auto text-amber-500 mb-3" size={36} />
              <h5 className="text-base font-black text-slate-700 dark:text-slate-300">No Custom Models Configured</h5>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-sm mx-auto">Register new models and link them to your secure credentials in the Secret Manager to get started.</p>
              <button 
                onClick={() => { resetForm(); setIsModalOpen(true); }}
                className="mt-4 text-xs font-bold text-white bg-slate-800 dark:bg-slate-700 px-4 py-2 rounded-xl"
              >
                + Register First Model
              </button>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 text-[10px] font-black uppercase tracking-widest text-slate-400 dark:text-slate-500 bg-slate-50/30 dark:bg-slate-900/20">
                    <th className="py-3 px-6">Model Alias</th>
                    <th className="py-3 px-6">Model ID</th>
                    <th className="py-3 px-6">Category</th>
                    <th className="py-3 px-6">Provider</th>
                    <th className="py-3 px-6">Secure Key Link</th>
                    <th className="py-3 px-6">Status</th>
                    <th className="py-3 px-6 text-right">Operators</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
                  {managedModels.map((model) => (
                    <tr key={model.id} className="hover:bg-slate-50/40 dark:hover:bg-slate-900/20 transition-colors">
                      <td className="py-4 px-6 font-black text-slate-800 dark:text-white text-sm">{model.name}</td>
                      <td className="py-4 px-6 font-mono text-xs text-slate-500 dark:text-slate-400">
                        {model.provider.toLowerCase() === 'elevenlabs' ? (() => {
                          const parts = model.modelId.split(':');
                          return `${parts[0] || ""} (Model: ${parts[1] || "eleven_multilingual_v2"})`;
                        })() : model.provider.toLowerCase() === 'sarvamai' ? (() => {
                          const parts = model.modelId.split(';');
                          return `${parts[0] || "shubh"} (Model: ${parts[1] || "bulbul:v3"}, Lang: ${parts[2] || "hi-IN"})`;
                        })() : model.modelId}
                      </td>
                      <td className="py-4 px-6">
                        <span className={`px-2 py-0.5 rounded text-[10px] font-black uppercase tracking-wide border ${
                          ['voice', 'tts', 'stt'].includes(model.category) 
                            ? "bg-purple-500/10 text-purple-400 border-purple-500/20" 
                            : "bg-blue-500/10 text-blue-400 border-blue-500/20"
                        }`}>
                          {model.category === "tts" ? "Voice TTS" : model.category === "stt" ? "Voice STT" : model.category === "voice" ? "Voice Agent" : "Chat / LLM"}
                        </span>
                      </td>
                      <td className="py-4 px-6 font-semibold text-xs">{model.provider}</td>
                      <td className="py-4 px-6">
                        {model.apiKey ? (
                          <span className="flex items-center gap-1.5 text-xs text-emerald-500 font-semibold">
                            <Shield size={12} /> {model.apiKey.name}
                          </span>
                        ) : (
                          <span className="text-xs text-slate-400 dark:text-slate-600 flex items-center gap-1">
                            <AlertTriangle size={12} /> Environment Key Fallback
                          </span>
                        )}
                      </td>
                      <td className="py-4 px-6">
                        <button 
                          onClick={() => handleToggleStatus(model)}
                          className="flex items-center text-slate-500 dark:text-slate-400 hover:text-slate-800 transition-all"
                        >
                          {model.status === "active" ? (
                            <span className="text-emerald-500 flex items-center gap-1 text-xs font-bold">
                              <ToggleRight size={22} className="text-emerald-500 cursor-pointer"/> Active
                            </span>
                          ) : (
                            <span className="text-slate-400 dark:text-slate-600 flex items-center gap-1 text-xs font-bold">
                              <ToggleLeft size={22} className="text-slate-300 dark:text-slate-700 cursor-pointer"/> Inactive
                            </span>
                          )}
                        </button>
                      </td>
                      <td className="py-4 px-6 text-right flex items-center justify-end gap-2">
                        <button 
                          onClick={() => handleOpenEdit(model)}
                          className="p-1.5 text-slate-400 hover:text-slate-600 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-all"
                        >
                          <Pencil size={14} />
                        </button>
                        <button 
                          onClick={() => handleDelete(model.id)}
                          className="p-1.5 text-slate-400 hover:text-[#714B67] hover:bg-[#714B67]/10 rounded-lg transition-all"
                        >
                          <Trash2 size={14} />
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
    </main>

      {/* REGISTRATION MODAL */}
      {isModalOpen && (
        <div className="fixed inset-0 bg-slate-900/60 dark:bg-black/70 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-[#0f172a] border border-slate-200 dark:border-slate-800 rounded-3xl w-full max-w-md shadow-2xl overflow-hidden p-6 animate-in fade-in zoom-in duration-200">
            <h3 className="text-lg font-black text-slate-800 dark:text-white mb-4 flex items-center gap-2">
              <Cpu className="text-[#714B67]" /> {editingModel ? "Edit Model Config" : "Register New Model Config"}
            </h3>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wide mb-1.5">Model Alias / Friendly Name</label>
                <input 
                  type="text" 
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Primary OpenAI Chat"
                  required
                  className="w-full text-sm bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl px-4 py-3 focus:outline-none focus:border-[#714B67] text-slate-800 dark:text-white transition-all font-sans"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wide mb-1.5">Category</label>
                  <select 
                    value={category}
                    onChange={(e) => {
                      const newCat = e.target.value;
                      setCategory(newCat);
                      setApiKeyId("");
                      const allowed = providersByCategory[newCat] || [];
                      if (allowed.length > 0) {
                        setProvider(allowed[0]);
                      }
                    }}
                    className="w-full text-sm bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl px-4 py-3 focus:outline-none focus:border-[#714B67] text-slate-800 dark:text-white transition-all font-sans"
                  >
                    <option value="chat">Chat / LLM</option>
                    <option value="tts">Voice TTS (Text-to-Speech)</option>
                    <option value="stt">Voice STT (Speech-to-Text)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wide mb-1.5">Provider</label>
                  <select 
                    value={provider}
                    onChange={(e) => {
                      setProvider(e.target.value);
                      setApiKeyId(""); // clear linking key
                    }}
                    className="w-full text-sm bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl px-4 py-3 focus:outline-none focus:border-[#714B67] text-slate-800 dark:text-white transition-all font-sans"
                  >
                    {(providersByCategory[category] || []).map((prov) => (
                      <option key={prov} value={prov}>
                        {prov === "SarvamAI" ? "Sarvam AI" : prov === "LocalVoice" ? "Local Voice (HuggingFace/Voxtral)" : prov === "Ollama" ? "Ollama (Local)" : prov}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {provider.toLowerCase() === 'sarvamai' && category === 'tts' ? (
                <div className="space-y-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wide mb-1.5 font-sans">Speaker Name / Voice ID</label>
                    <select 
                      value={sarvamSpeaker}
                      onChange={(e) => setSarvamSpeaker(e.target.value)}
                      required
                      className="w-full text-sm bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl px-4 py-3 focus:outline-none focus:border-[#714B67] text-slate-800 dark:text-white transition-all font-sans"
                    >
                      <option value="shubh">shubh (Hindi Male)</option>
                      <option value="neha">neha (Hindi Female)</option>
                      <option value="ishita">ishita (Hindi Female)</option>
                      <option value="aditya">aditya (Hindi Male)</option>
                      <option value="amit">amit (Hindi Male)</option>
                      <option value="dev">dev (Hindi Male)</option>
                      <option value="priya">priya (Hindi Female)</option>
                      <option value="pooja">pooja (Hindi Female)</option>
                      <option value="shreya">shreya (Hindi Female)</option>
                      <option value="roopa">roopa (Hindi Female)</option>
                      <option value="soham">soham (Hindi Male)</option>
                      <option value="anand">anand (Hindi Male)</option>
                    </select>
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wide mb-1.5">Model ID</label>
                      <input 
                        type="text" 
                        value={sarvamModel}
                        onChange={(e) => setSarvamModel(e.target.value)}
                        placeholder="e.g. bulbul:v3"
                        required
                        className="w-full text-sm bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl px-4 py-3 focus:outline-none focus:border-[#714B67] text-slate-800 dark:text-white transition-all font-mono"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wide mb-1.5">Language Code</label>
                      <input 
                        type="text" 
                        value={sarvamLanguage}
                        onChange={(e) => setSarvamLanguage(e.target.value)}
                        placeholder="e.g. hi-IN"
                        required
                        className="w-full text-sm bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl px-4 py-3 focus:outline-none focus:border-[#714B67] text-slate-800 dark:text-white transition-all font-mono"
                      />
                    </div>
                  </div>
                </div>
              ) : provider.toLowerCase() === 'elevenlabs' && category === 'tts' ? (
                <div className="space-y-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wide mb-1.5 font-sans">Voice ID (from ElevenLabs)</label>
                    {elevenLabsVoices.length > 0 ? (
                      <div className="flex gap-2">
                        <select 
                          value={elevenLabsVoiceId}
                          onChange={(e) => setElevenLabsVoiceId(e.target.value)}
                          required
                          className="flex-1 text-sm bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl px-4 py-3 focus:outline-none focus:border-[#714B67] text-slate-800 dark:text-white transition-all font-sans"
                        >
                          <option value="">Select voice</option>
                          {elevenLabsVoices.map(v => (
                            <option key={v.voice_id} value={v.voice_id}>{v.name} ({v.category})</option>
                          ))}
                        </select>
                        {elevenLabsVoiceId && (
                          <button
                            type="button"
                            onClick={() => {
                              const selected = elevenLabsVoices.find(v => v.voice_id === elevenLabsVoiceId);
                              setEditVoiceName(selected ? selected.name : "");
                              setEditVoiceDescription(selected ? (selected.description || "") : "");
                              setIsEditVoiceModalOpen(true);
                            }}
                            className="p-3 bg-slate-50 hover:bg-slate-100 dark:bg-slate-900 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-800 text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-white rounded-xl transition-all"
                            title="Edit voice details on ElevenLabs"
                          >
                            <Pencil size={16} />
                          </button>
                        )}
                      </div>
                    ) : (
                      <input 
                        type="text" 
                        value={elevenLabsVoiceId}
                        onChange={(e) => setElevenLabsVoiceId(e.target.value)}
                        placeholder="e.g. 21m00Tcm4TlvDq8ikWAM (Rachel)"
                        required
                        className="w-full text-sm bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl px-4 py-3 focus:outline-none focus:border-[#714B67] text-slate-800 dark:text-white transition-all font-mono"
                      />
                    )}
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wide mb-1.5">Model ID</label>
                      <input 
                        type="text" 
                        value={elevenLabsModelId}
                        onChange={(e) => setElevenLabsModelId(e.target.value)}
                        placeholder="e.g. eleven_multilingual_v2"
                        required
                        className="w-full text-sm bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl px-4 py-3 focus:outline-none focus:border-[#714B67] text-slate-800 dark:text-white transition-all font-mono"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wide mb-1.5">Output Format</label>
                      <input 
                        type="text" 
                        value={elevenLabsOutputFormat}
                        onChange={(e) => setElevenLabsOutputFormat(e.target.value)}
                        placeholder="e.g. mp3_44100_128"
                        required
                        className="w-full text-sm bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl px-4 py-3 focus:outline-none focus:border-[#714B67] text-slate-800 dark:text-white transition-all font-mono"
                      />
                    </div>
                  </div>
                </div>
              ) : (
                <div>
                  <label className="block text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wide mb-1.5">
                    {category === 'tts' ? 'Voice ID (from ElevenLabs)' : category === 'stt' ? 'STT Model ID / System String' : 'Model ID / System String'}
                  </label>
                  <input 
                    type="text" 
                    value={modelId}
                    onChange={(e) => setModelId(e.target.value)}
                    placeholder={category === 'tts' ? 'e.g. 21m00Tcm4TlvDq8ikWAM (Rachel)' : 'e.g. gpt-4o'}
                    required
                    className="w-full text-sm bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl px-4 py-3 focus:outline-none focus:border-[#714B67] text-slate-800 dark:text-white transition-all font-mono"
                  />
                </div>
              )}

              <div>
                <label className="block text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wide mb-1.5">Link API Credentials (Optional)</label>
                <select 
                  value={apiKeyId}
                  onChange={(e) => setApiKeyId(e.target.value)}
                  className="w-full text-sm bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl px-4 py-3 focus:outline-none focus:border-[#714B67] text-slate-800 dark:text-white transition-all font-sans"
                >
                  <option value="">System Default Environment Key</option>
                  {filteredKeys.map(k => (
                    <option key={k.id} value={k.id}>{k.name}</option>
                  ))}
                </select>
                {filteredKeys.length === 0 && provider !== "Ollama" && (
                  <p className="text-[10px] text-amber-500 mt-1.5 flex items-center gap-1 font-semibold">
                    <Key size={10} /> No api key found in vault for provider "{provider}". Register it in Secret Manager first!
                  </p>
                )}
              </div>

              <div className="flex gap-3 pt-2">
                <button 
                  type="button" 
                  onClick={resetForm}
                  className="flex-1 bg-slate-50 dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 font-bold text-xs uppercase tracking-wider py-3.5 rounded-xl border border-slate-200 dark:border-slate-800 transition-all active:scale-98"
                >
                  Cancel
                </button>
                <button 
                  type="submit"
                  className="flex-1 bg-[#714B67] hover:bg-red-600 text-white font-bold text-xs uppercase tracking-wider py-3.5 rounded-xl shadow-md transition-all active:scale-98"
                >
                  {editingModel ? "Update Model" : "Register"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ELEVENLABS VOICE EDIT MODAL */}
      {isEditVoiceModalOpen && (
        <div className="fixed inset-0 bg-slate-900/60 dark:bg-black/70 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-[#0f172a] border border-slate-200 dark:border-slate-800 rounded-3xl w-full max-w-md shadow-2xl overflow-hidden p-6 animate-in fade-in zoom-in duration-200">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-black text-slate-800 dark:text-white flex items-center gap-2">
                <Pencil className="text-[#714B67]" size={18} /> Edit voice
              </h3>
              <button 
                onClick={() => setIsEditVoiceModalOpen(false)}
                className="p-1 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-full transition-all text-slate-400 hover:text-slate-650"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleEditVoiceOnElevenLabs} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wide mb-1.5 font-sans">Name</label>
                <input 
                  type="text" 
                  value={editVoiceName}
                  onChange={(e) => setEditVoiceName(e.target.value)}
                  placeholder="Voice Name"
                  required
                  className="w-full text-sm bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl px-4 py-3 focus:outline-none focus:border-[#714B67] text-slate-800 dark:text-white transition-all font-sans"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wide mb-1.5 font-sans">Description</label>
                <textarea 
                  value={editVoiceDescription}
                  onChange={(e) => setEditVoiceDescription(e.target.value)}
                  placeholder="Describe your voice (e.g. accent, tone, style...)"
                  rows={4}
                  className="w-full text-sm bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl px-4 py-3 focus:outline-none focus:border-[#714B67] text-slate-800 dark:text-white transition-all font-sans resize-none"
                />
              </div>

              <div className="flex gap-3 pt-2">
                <button 
                  type="button" 
                  onClick={() => setIsEditVoiceModalOpen(false)}
                  className="flex-1 bg-slate-50 dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 font-bold text-xs uppercase tracking-wider py-3.5 rounded-xl border border-slate-200 dark:border-slate-800 transition-all active:scale-98"
                >
                  Cancel
                </button>
                <button 
                  type="submit"
                  disabled={isSavingVoice}
                  className="flex-1 bg-[#714B67] hover:bg-red-600 text-white font-bold text-xs uppercase tracking-wider py-3.5 rounded-xl shadow-md transition-all active:scale-98 disabled:opacity-50 flex items-center justify-center gap-1.5"
                >
                  {isSavingVoice ? "Saving..." : "Edit voice"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
