import { showAlert, showSuccess, showError, showWarning, showConfirm } from '../utils/alertHelper';
/**
 * @file VaultGate.jsx
 * @description Security vault keys registry. Keeps track of secret credentials, system database tokens, 
 * and third-party integrations secure states.
 */
import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { 
  Key, ArrowLeft, Plus, Trash2, Eye, EyeOff, Shield, 
  ShieldAlert, Lock, CheckCircle2, RefreshCw, Pencil
} from "lucide-react";
import API from "../utils/apiClient";
import Sidebar from "../components/Sidebar";

const providersByCategory = {
  chat: ["OpenAI", "Groq", "Anthropic", "Gemini", "Mistral", "Ollama"],
  tts: ["ElevenLabs", "OpenAI", "Mistral", "SarvamAI", "LocalVoice", "HuggingFace"],
  stt: ["ElevenLabs", "SarvamAI", "Groq"],
  email: ["Gmail", "SendGrid", "AmazonSES", "SMTP"],
  whatsapp: ["Meta Cloud API", "Twilio", "Custom"]
};

export default function VaultGate() {
  const navigate = useNavigate();

  const providersByCategory = {
    chat: ["OpenAI", "Groq", "Anthropic", "Gemini", "Mistral", "Ollama"],
    tts: ["ElevenLabs", "OpenAI", "Mistral", "SarvamAI", "LocalVoice", "HuggingFace"],
    stt: ["ElevenLabs", "SarvamAI", "Groq"],
    email: ["SMTP"],
    whatsapp: ["Meta"]
  };

  const [apiKeys, setApiKeys] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingKey, setEditingKey] = useState(null);

  // Form states
  const [name, setName] = useState("");
  const [provider, setProvider] = useState("OpenAI");
  const [category, setCategory] = useState("chat");
  const [value, setValue] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  useEffect(() => {
    fetchKeys();
  }, []);

  const fetchKeys = async () => {
    setIsLoading(true);
    try {
      const res = await API.get("/api-keys");
      setApiKeys(res.data);
    } catch (err) {
      console.error("Failed to load secure API keys:", err);
    } finally {
      setIsLoading(false);
    }
  };

  const handleOpenEdit = async (key) => {
    setEditingKey(key);
    setName(key.name);
    setProvider(key.provider);
    setCategory(key.category);
    // Since the list returns masked value, let's fetch the actual details to let user edit
    try {
      const details = await API.get(`/api-keys/${key.id}`);
      setValue(details.data.value);
    } catch (err) {
      console.error("Failed to fetch raw API key for editing:", err);
      setValue("");
    }
    setIsModalOpen(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!name.trim() || !value.trim()) return;

    try {
      if (editingKey) {
        // Edit flow
        const res = await API.put(`/api-keys/${editingKey.id}`, {
          name,
          provider,
          category,
          value
        });
        // Mask value locally to match index.js GET behavior
        const maskedVal = value.length > 8 ? `${value.substring(0, 4)}...${value.substring(value.length - 4)}` : '***';
        setApiKeys(apiKeys.map(k => k.id === editingKey.id ? { ...res.data, value: maskedVal } : k));
      } else {
        // Create flow
        const res = await API.post("/api-keys", {
          name,
          provider,
          category,
          value
        });
        setApiKeys([res.data, ...apiKeys]);
      }
      setIsModalOpen(false);
      resetForm();
    } catch (err) {
      console.error("Failed to store API Key:", err);
      showError("Failed to save credentials.");
    }
  };

  const resetForm = () => {
    setName("");
    setProvider("OpenAI");
    setCategory("chat");
    setValue("");
    setShowPassword(false);
    setEditingKey(null);
    setIsModalOpen(false);
  };

  const handleDelete = async (id) => {
    if (!(await showConfirm("Are you sure you want to delete this credential? Any linked model configs will fall back to default settings.")).isConfirmed) return;
    try {
      await API.delete(`/api-keys/${id}`);
      setApiKeys(apiKeys.filter(k => k.id !== id));
    } catch (err) {
      console.error("Failed to delete credential:", err);
    }
  };

  return (
    <div className="flex h-screen bg-[#ffffff] dark:bg-[#090d16] font-sans overflow-hidden select-none text-slate-700 dark:text-slate-200 transition-colors duration-200">
      
      <Sidebar activeMenu="vaultgate" />

      {/* ── MAIN CONTENT AREA ── */}
      <main className="flex-1 overflow-y-auto p-6 md:p-8 bg-[#f8fafc] dark:bg-[#090d16] text-slate-800 dark:text-slate-100 font-sans">
        <div className="max-w-7xl mx-auto space-y-8">
          
          {/* HEADER */}
          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
            <div>
              <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white flex items-center gap-3">
                <Key className="text-[#714B67] dark:text-[#a86898]" size={28} />
                Secret Manager
              </h1>
              <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
                Securely store API keys, OAuth tokens, and third-party integration secrets.
              </p>
            </div>

            <button 
              type="button"
              onClick={() => { resetForm(); setIsModalOpen(true); }}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[#714B67] hover:bg-[#5a3b52] text-white font-semibold text-sm shadow-md shadow-[#714B67]/20 transition-all cursor-pointer"
            >
              <Plus size={18} /> Add Credential
            </button>
          </div>
        
        {/* VAULT STATUS BLOCK */}
        <div className="bg-gradient-to-r from-slate-900 to-[#1e293b] p-6 rounded-3xl text-white shadow-xl relative overflow-hidden flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
          <div className="space-y-1">
            <h3 className="text-lg font-black tracking-tight flex items-center gap-2">
              <Lock size={18} className="text-red-400" /> Secret Manager Protection Active
            </h3>
            <p className="text-xs text-slate-400 max-w-xl">
              All LLM keys, Voice agents and client APIs are fully isolated. Keys are masked during display and resolved dynamically at the inference layer.
            </p>
          </div>
          <div className="flex gap-2">
            <div className="bg-slate-800/80 px-3 py-1.5 rounded-xl border border-slate-700/60 text-xs font-bold flex items-center gap-1.5">
              <Shield size={12} className="text-emerald-400" /> AES-256 Mock
            </div>
            <button 
              onClick={fetchKeys}
              className="bg-slate-800/80 p-2 rounded-xl border border-slate-700/60 hover:bg-slate-700 text-slate-300 transition-all active:scale-95"
            >
              <RefreshCw size={14} />
            </button>
          </div>
        </div>

        {/* CREDENTIALS GRID */}
        <div className="bg-white dark:bg-[#0f172a] rounded-2xl border border-slate-200/80 dark:border-slate-800/80 overflow-hidden shadow-sm">
          <div className="p-5 border-b border-slate-200/60 dark:border-slate-800/80 flex items-center justify-between bg-slate-50/50 dark:bg-slate-900/10">
            <h4 className="text-sm font-black text-slate-800 dark:text-white uppercase tracking-wider">Credentials Matrix</h4>
          </div>

          {isLoading ? (
            <div className="p-12 text-center">
              <p className="text-sm font-bold animate-pulse text-slate-400">Opening secure key logs...</p>
            </div>
          ) : apiKeys.length === 0 ? (
            <div className="p-16 text-center">
              <ShieldAlert className="mx-auto text-amber-500 mb-3" size={36} />
              <h5 className="text-base font-black text-slate-700 dark:text-slate-300">No Credentials Registered</h5>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-sm mx-auto">Add your API keys to support dynamic agent integrations across multiple LLM providers.</p>
              <button 
                onClick={() => { resetForm(); setIsModalOpen(true); }}
                className="mt-4 text-xs font-bold text-white bg-slate-800 dark:bg-slate-700 px-4 py-2 rounded-xl"
              >
                + Register First Key
              </button>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 text-[10px] font-black uppercase tracking-widest text-slate-400 dark:text-slate-500 bg-slate-50/30 dark:bg-slate-900/20">
                    <th className="py-3 px-6">Credential Alias</th>
                    <th className="py-3 px-6">Provider</th>
                    <th className="py-3 px-6">Category</th>
                    <th className="py-3 px-6">Key Value</th>
                    <th className="py-3 px-6">Created On</th>
                    <th className="py-3 px-6 text-right">Operators</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
                  {apiKeys.map((key) => (
                    <tr key={key.id} className="hover:bg-slate-50/40 dark:hover:bg-slate-900/20 transition-colors">
                      <td className="py-4 px-6 font-black text-slate-800 dark:text-white text-sm flex items-center gap-2">
                        <Lock size={12} className="text-slate-400" /> {key.name}
                      </td>
                      <td className="py-4 px-6 font-bold text-xs text-slate-700 dark:text-slate-300">{key.provider}</td>
                      <td className="py-4 px-6">
                        <span className={`px-2 py-0.5 rounded text-[10px] font-black uppercase tracking-wide border ${
                          ['voice', 'tts', 'stt'].includes(key.category) 
                            ? "bg-purple-500/10 text-purple-400 border-purple-500/20" 
                            : key.category === "email"
                            ? "bg-amber-500/10 text-amber-400 border-amber-500/20"
                            : key.category === "whatsapp"
                            ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/20"
                            : "bg-blue-500/10 text-blue-400 border-blue-500/20"
                        }`}>
                          {key.category === "tts" ? "Voice TTS" : key.category === "stt" ? "Voice STT" : key.category === "voice" ? "Voice Agent" : key.category === "email" ? "Email SMTP" : key.category === "whatsapp" ? "WhatsApp Gateway" : "Chat / LLM"}
                        </span>
                      </td>
                      <td className="py-4 px-6 font-mono text-xs text-slate-400 dark:text-slate-500">{key.value}</td>
                      <td className="py-4 px-6 text-xs text-slate-500 dark:text-slate-400">
                        {new Date(key.createdAt).toLocaleDateString()}
                      </td>
                      <td className="py-4 px-6 text-right flex items-center justify-end gap-2">
                        <button 
                          onClick={() => handleOpenEdit(key)}
                          className="p-1.5 text-slate-400 hover:text-slate-600 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-all"
                        >
                          <Pencil size={14} />
                        </button>
                        <button 
                          onClick={() => handleDelete(key.id)}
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

      {/* CREATE CREDENTIAL MODAL */}
      {isModalOpen && (
        <div className="fixed inset-0 bg-slate-900/60 dark:bg-black/70 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-[#0f172a] border border-slate-200 dark:border-slate-800 rounded-3xl w-full max-w-md shadow-2xl overflow-hidden p-6 animate-in fade-in zoom-in duration-200">
            <h3 className="text-lg font-black text-slate-800 dark:text-white mb-4 flex items-center gap-2">
              <Key className="text-[#714B67]" /> {editingKey ? "Edit API Credentials" : "Register API Credentials"}
            </h3>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wide mb-1.5">Credential Name / Alias</label>
                <input 
                  type="text" 
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. ElevenLabs API Key"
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
                    <option value="email">Email SMTP Gateway</option>
                    <option value="whatsapp">WhatsApp Business Gateway</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wide mb-1.5">Provider</label>
                  <select 
                    value={provider}
                    onChange={(e) => setProvider(e.target.value)}
                    className="w-full text-sm bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl px-4 py-3 focus:outline-none focus:border-[#714B67] text-slate-800 dark:text-white transition-all font-sans"
                  >
                    {(providersByCategory[category] || []).map((prov) => (
                      <option key={prov} value={prov}>
                        {prov === "SarvamAI" ? "Sarvam AI" : prov === "LocalVoice" ? "Local Voice (HuggingFace/Voxtral)" : prov}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wide mb-1.5">API Key Value</label>
                <div className="relative">
                  <input 
                    type={showPassword ? "text" : "password"}
                    value={value}
                    onChange={(e) => setValue(e.target.value)}
                    placeholder="Enter raw API key value"
                    required
                    className="w-full text-sm bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl pl-4 pr-10 py-3 focus:outline-none focus:border-[#714B67] text-slate-800 dark:text-white transition-all font-mono"
                  />
                  <button 
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                  >
                    {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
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
                  {editingKey ? "Update Credential" : "Save Credential"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
