import { showAlert, showSuccess, showError, showWarning, showConfirm } from '../utils/alertHelper';
/**
 * @file Persona.jsx
 * @description Voice profile and agent personality designer. Manages system prompts, behavioral guidelines, 
 * text-to-speech engine options, and voice tone parameters.
 */
import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { 
  User, ArrowLeft, Plus, Trash2, Pencil, Shield, 
  AlertTriangle, Volume2, Settings, Sliders, Sparkles, Check, Play, Pause, Copy
} from "lucide-react";
import API from "../utils/apiClient";
import Sidebar from "../components/Sidebar";
import usePersonaApi from "../hooks/usePersonaApi";

export default function Persona() {
  const navigate = useNavigate();
  const { personas, isLoading, error, fetchPersonas, createPersona, updatePersona, deletePersona } = usePersonaApi();

  // State values
  const [apiKeys, setApiKeys] = useState([]);
  const [elevenLabsVoices, setElevenLabsVoices] = useState([]);
  const [selectedApiKeyId, setSelectedApiKeyId] = useState("");
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingPersona, setEditingPersona] = useState(null);

  // Form controls
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [voiceId, setVoiceId] = useState("");
  const [voiceProvider, setVoiceProvider] = useState("elevenlabs");
  
  // Sliders
  const [stability, setStability] = useState(0.5);
  const [similarityBoost, setSimilarityBoost] = useState(0.75);
  const [style, setStyle] = useState(0.0);
  const [useSpeakerBoost, setUseSpeakerBoost] = useState(true);

  const [isFetchingVoices, setIsFetchingVoices] = useState(false);
  const [isSyncingElevenLabs, setIsSyncingElevenLabs] = useState(false);

  // Voice Testing States
  const [testText, setTestText] = useState("Hello! This is a test of my customized voice settings on ElevenLabs.");
  const [isTestingVoice, setIsTestingVoice] = useState(false);
  const [audio, setAudio] = useState(null);
  const [isPlaying, setIsPlaying] = useState(false);

  // Voice Design States
  const [voiceSourceType, setVoiceSourceType] = useState("existing"); // "existing" or "design"
  const [designPrompt, setDesignPrompt] = useState("");
  const [designPreviewText, setDesignPreviewText] = useState("This is a preview of your custom designed voice, generated programmatically to fulfill the one hundred character minimum length requirement of the API.");
  const [isDesigningVoice, setIsDesigningVoice] = useState(false);
  const [designPreviews, setDesignPreviews] = useState([]);
  const [selectedPreviewId, setSelectedPreviewId] = useState("");
  const [playingPreviewId, setPlayingPreviewId] = useState("");
  const [previewAudio, setPreviewAudio] = useState(null);

  // Copy Feedback States
  const [copiedVoiceId, setCopiedVoiceId] = useState("");
  const [copiedModelId, setCopiedModelId] = useState("");

  const handleCopyText = (text, type, id) => {
    navigator.clipboard.writeText(text);
    if (type === 'voice') {
      setCopiedVoiceId(id);
      setTimeout(() => setCopiedVoiceId(""), 2000);
    } else {
      setCopiedModelId(id);
      setTimeout(() => setCopiedModelId(""), 2000);
    }
  };

  useEffect(() => {
    return () => {
      if (audio) {
        audio.pause();
      }
      if (previewAudio) {
        previewAudio.pause();
      }
    };
  }, [audio, previewAudio]);

  const handleGenerateVoicePreviews = async () => {
    if (!selectedApiKeyId || !designPrompt.trim()) {
      showAlert("Please select an API Key and enter a voice description prompt.");
      return;
    }
    if (designPreviewText.length < 100) {
      showAlert("Preview Text must be at least 100 characters long.");
      return;
    }
    setIsDesigningVoice(true);
    setDesignPreviews([]);
    setSelectedPreviewId("");
    try {
      const res = await API.post("/managed-models/elevenlabs/voices/design", {
        apiKeyId: selectedApiKeyId,
        voice_description: designPrompt,
        text: designPreviewText
      });
      if (res.data && res.data.previews) {
        setDesignPreviews(res.data.previews);
      } else {
        showAlert("No voice previews generated. Check ElevenLabs API Key limits.");
      }
    } catch (err) {
      console.error("Failed to generate voice previews:", err);
      showError("Failed to generate voice previews: " + (err.response?.data?.error || err.message));
    } finally {
      setIsDesigningVoice(false);
    }
  };

  const handlePlayPreview = (preview) => {
    if (playingPreviewId === preview.generated_voice_id && previewAudio) {
      previewAudio.pause();
      setPlayingPreviewId("");
      return;
    }

    if (previewAudio) {
      previewAudio.pause();
    }

    const audioUrl = `data:audio/mpeg;base64,${preview.audio_base_64}`;
    const newAudio = new Audio(audioUrl);
    setPreviewAudio(newAudio);
    setPlayingPreviewId(preview.generated_voice_id);
    newAudio.play();
    newAudio.onended = () => {
      setPlayingPreviewId("");
    };
  };

  useEffect(() => {
    return () => {
      if (audio) {
        audio.pause();
      }
    };
  }, [audio]);

  const handleTestVoice = async () => {
    if (isPlaying && audio) {
      audio.pause();
      setIsPlaying(false);
      return;
    }

    if (!voiceId || !testText.trim()) return;

    setIsTestingVoice(true);
    try {
      const voiceSettings = {
        stability,
        similarity_boost: similarityBoost,
        style,
        use_speaker_boost: useSpeakerBoost
      };

      const res = await API.post("/personas/test", {
        voiceId,
        apiKeyId: selectedApiKeyId,
        text: testText,
        voiceSettings
      }, {
        responseType: 'blob'
      });

      const blob = new Blob([res.data], { type: 'audio/mpeg' });
      const url = URL.createObjectURL(blob);
      
      if (audio) {
        audio.pause();
      }

      const newAudio = new Audio(url);
      setAudio(newAudio);
      setIsPlaying(true);
      newAudio.play();
      newAudio.onended = () => {
        setIsPlaying(false);
      };
    } catch (err) {
      console.error("Test voice failed:", err);
      showError("Failed to test voice. Please ensure your ElevenLabs API Key is valid.");
    } finally {
      setIsTestingVoice(false);
    }
  };

  useEffect(() => {
    fetchPersonas();
    fetchApiKeys();
  }, [fetchPersonas]);

  const fetchApiKeys = async () => {
    try {
      const res = await API.get("/api-keys");
      const data = Array.isArray(res.data) ? res.data : [];
      // Filter only ElevenLabs keys
      const elKeys = data.filter(k => k && k.provider && k.provider.toLowerCase() === "elevenlabs");
      setApiKeys(elKeys);
      if (elKeys.length > 0) {
        setSelectedApiKeyId(elKeys[0].id);
      }
    } catch (err) {
      console.error("Failed to load ElevenLabs API keys:", err);
      setApiKeys([]);
    }
  };

  const fetchElevenLabsVoices = async (keyId) => {
    if (!keyId) {
      setElevenLabsVoices([]);
      return;
    }
    setIsFetchingVoices(true);
    try {
      const res = await API.get(`/managed-models/elevenlabs/voices?apiKeyId=${keyId}`);
      const data = Array.isArray(res.data) ? res.data : (Array.isArray(res.data?.voices) ? res.data.voices : []);
      setElevenLabsVoices(data);
    } catch (err) {
      console.error("Failed to fetch ElevenLabs voices:", err);
      setElevenLabsVoices([]);
    } finally {
      setIsFetchingVoices(false);
    }
  };

  useEffect(() => {
    if (selectedApiKeyId) {
      fetchElevenLabsVoices(selectedApiKeyId);
    }
  }, [selectedApiKeyId]);

  const handleOpenCreate = () => {
    setEditingPersona(null);
    setName("");
    setDescription("");
    setVoiceId("");
    setVoiceProvider("elevenlabs");
    setStability(0.5);
    setSimilarityBoost(0.75);
    setStyle(0.0);
    setUseSpeakerBoost(true);
    setIsModalOpen(true);
  };

  const handleOpenEdit = (persona) => {
    setEditingPersona(persona);
    setName(persona.name);
    setDescription(persona.description || "");
    setVoiceId(persona.voiceId);
    setVoiceProvider(persona.voiceProvider || "elevenlabs");
    
    const settings = persona.voiceSettings || {};
    setStability(settings.stability !== undefined ? settings.stability : 0.5);
    setSimilarityBoost(settings.similarity_boost !== undefined ? settings.similarity_boost : 0.75);
    setStyle(settings.style !== undefined ? settings.style : 0.0);
    setUseSpeakerBoost(settings.use_speaker_boost !== undefined ? settings.use_speaker_boost : true);
    
    setIsModalOpen(true);
  };

  const closeModal = () => {
    if (audio) {
      audio.pause();
    }
    if (previewAudio) {
      previewAudio.pause();
    }
    setIsPlaying(false);
    setPlayingPreviewId("");
    setDesignPreviews([]);
    setDesignPrompt("");
    setDesignPreviewText("This is a preview of your custom designed voice, generated programmatically to fulfill the one hundred character minimum length requirement of the API.");
    setVoiceSourceType("existing");
    setIsModalOpen(false);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    
    let finalVoiceId = voiceId;

    if (!editingPersona && voiceSourceType === "design") {
      if (!selectedPreviewId) {
        showAlert("Please generate voice previews and select one before creating the persona.");
        return;
      }
      try {
        const createRes = await API.post("/managed-models/elevenlabs/voices/design/create", {
          apiKeyId: selectedApiKeyId,
          voice_name: name,
          voice_description: description || designPrompt,
          generated_voice_id: selectedPreviewId
        });
        if (createRes.data && createRes.data.voice_id) {
          finalVoiceId = createRes.data.voice_id;
        } else {
          throw new Error("Did not receive a voice_id back from ElevenLabs.");
        }
      } catch (err) {
        console.error("Failed to save designed voice to ElevenLabs:", err);
        showError("Failed to save designed voice: " + (err.response?.data?.error || err.message));
        return;
      }
    }

    if (!name.trim() || !finalVoiceId) return;

    const voiceSettings = {
      stability,
      similarity_boost: similarityBoost,
      style,
      use_speaker_boost: useSpeakerBoost
    };

    const payload = {
      name,
      description,
      voiceId: finalVoiceId,
      voiceSettings,
      voiceProvider
    };

    try {
      if (editingPersona) {
        // Option to sync name/description back to ElevenLabs
        if (isSyncingElevenLabs && selectedApiKeyId) {
          try {
            await API.post(`/managed-models/elevenlabs/voices/${voiceId}/edit`, {
              apiKeyId: selectedApiKeyId,
              name,
              description
            });
          } catch (err) {
            console.error("Failed to sync changes to ElevenLabs API:", err);
          }
        }
        await updatePersona(editingPersona.id, payload);
      } else {
        await createPersona(payload);
      }
      closeModal();
    } catch (err) {
      showError("Failed to save Persona configuration.");
    }
  };

  const handleDelete = async (id) => {
    if (!(await showConfirm("Are you sure you want to delete this persona?")).isConfirmed) return;
    try {
      await deletePersona(id);
    } catch (err) {
      showError("Failed to delete Persona.");
    }
  };

  return (
    <div className="flex h-screen bg-[#ffffff] dark:bg-[#090d16] font-sans overflow-hidden select-none text-slate-700 dark:text-slate-200 transition-colors duration-200">
      
      <Sidebar activeMenu="persona" />

      {/* ── MAIN CONTENT AREA ── */}
      <main className="flex-1 overflow-y-auto p-6 md:p-8 bg-[#f8fafc] dark:bg-[#090d16] text-slate-800 dark:text-slate-100 font-sans">
        <div className="max-w-7xl mx-auto space-y-8">
          
          {/* HEADER */}
          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
            <div>
              <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white flex items-center gap-3">
                <Sliders className="text-[#714B67] dark:text-[#a86898]" size={28} />
                Voice Personas
              </h1>
              <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
                Customize system prompts, speech stability, and ElevenLabs / Sarvam voice profiles.
              </p>
            </div>

            <button 
              type="button"
              onClick={handleOpenCreate}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[#714B67] hover:bg-[#5a3b52] text-white font-semibold text-sm shadow-md shadow-[#714B67]/20 transition-all cursor-pointer"
            >
              <Plus size={18} /> Add Persona
            </button>
          </div>
          
          {error && (
            <div className="bg-[#714B67]/10 border border-[#714B67]/20 text-[#714B67] p-4 rounded-xl flex items-center gap-3 text-sm">
              <AlertTriangle size={18} />
              <span>{error}</span>
            </div>
          )}

          {/* PERSONA MATRIX */}
          {isLoading ? (
            <div className="p-12 text-center">
              <p className="text-sm font-bold animate-pulse text-slate-400">Loading custom personas database...</p>
            </div>
          ) : personas.length === 0 ? (
            <div className="p-16 text-center bg-white dark:bg-[#0f172a] rounded-3xl border border-slate-200 dark:border-slate-800 shadow-sm">
              <Volume2 className="mx-auto text-slate-400 mb-3" size={36} />
              <h5 className="text-base font-black text-slate-700 dark:text-slate-300">No Custom Personas Created</h5>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-sm mx-auto">Create a persona, choose an ElevenLabs base voice, and adjust custom stability and clarity configurations.</p>
              <button 
                onClick={handleOpenCreate}
                className="mt-4 text-xs font-bold text-white bg-[#714B67] hover:bg-red-600 px-4 py-2 rounded-xl transition-all"
              >
                + Create First Persona
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {personas.map((persona) => {
                const settings = persona.voiceSettings || {};
                return (
                  <div key={persona.id} className="bg-white dark:bg-[#0f172a] border border-slate-200/80 dark:border-slate-800/80 rounded-3xl shadow-sm overflow-hidden flex flex-col justify-between hover:shadow-md transition-all">
                    <div className="p-6">
                      <div className="flex items-start justify-between">
                        <div>
                          <h4 className="text-base font-black text-slate-800 dark:text-white">{persona.name}</h4>
                          <span className="text-[10px] bg-[#714B67]/10 text-[#714B67] border border-[#714B67]/20 px-2 py-0.5 rounded-full font-bold uppercase tracking-wider mt-1.5 inline-block">
                            ElevenLabs Voice
                          </span>
                        </div>
                        <div className="flex gap-2">
                          <button 
                            onClick={() => handleOpenEdit(persona)}
                            className="p-1.5 text-slate-400 hover:text-slate-600 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-all"
                          >
                            <Pencil size={14} />
                          </button>
                          <button 
                            onClick={() => handleDelete(persona.id)}
                            className="p-1.5 text-slate-400 hover:text-[#714B67] hover:bg-[#714B67]/10 rounded-lg transition-all"
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </div>

                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-3 line-clamp-2">
                        {persona.description || "No description provided."}
                      </p>

                      <div className="mt-5 pt-4 border-t border-slate-100 dark:border-slate-800/60 space-y-3">
                        <div className="flex justify-between items-center text-xs">
                          <span className="text-slate-400 font-semibold">Stability:</span>
                          <span className="font-mono font-bold">{(settings.stability * 100).toFixed(0)}%</span>
                        </div>
                        <div className="w-full bg-slate-100 dark:bg-slate-800 h-1.5 rounded-full overflow-hidden">
                          <div className="bg-[#714B67] h-full" style={{ width: `${settings.stability * 100}%` }}></div>
                        </div>

                        <div className="flex justify-between items-center text-xs">
                          <span className="text-slate-400 font-semibold">Clarity / Similarity:</span>
                          <span className="font-mono font-bold">{(settings.similarity_boost * 100).toFixed(0)}%</span>
                        </div>
                        <div className="w-full bg-slate-100 dark:bg-slate-800 h-1.5 rounded-full overflow-hidden">
                          <div className="bg-indigo-500 h-full" style={{ width: `${settings.similarity_boost * 100}%` }}></div>
                        </div>

                        <div className="flex justify-between items-center text-xs">
                          <span className="text-slate-400 font-semibold">Style Exaggeration:</span>
                          <span className="font-mono font-bold">{(settings.style * 100).toFixed(0)}%</span>
                        </div>
                        <div className="w-full bg-slate-100 dark:bg-slate-800 h-1.5 rounded-full overflow-hidden">
                          <div className="bg-amber-500 h-full" style={{ width: `${settings.style * 100}%` }}></div>
                        </div>

                        <div className="flex justify-between items-center text-xs pt-1">
                          <span className="text-slate-400 font-semibold">Speaker Boost:</span>
                          <span className={`px-2 py-0.5 rounded text-[10px] font-black uppercase tracking-wide border ${
                            settings.use_speaker_boost 
                              ? "bg-emerald-500/10 text-emerald-500 border-emerald-500/20" 
                              : "bg-slate-500/10 text-slate-500 border-slate-500/20"
                          }`}>
                            {settings.use_speaker_boost ? "On" : "Off"}
                          </span>
                        </div>

                        <div className="flex justify-between items-center text-xs pt-2 border-t border-slate-100 dark:border-slate-800/40">
                          <span className="text-slate-400 font-semibold">Voice ID:</span>
                          <span 
                            onClick={() => handleCopyText(persona.voiceId, 'voice', persona.id)}
                            className="font-mono text-[10px] hover:text-[#714B67] hover:border-[#714B67]/30 cursor-pointer flex items-center gap-1 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 px-2 py-0.5 rounded-lg transition-all"
                            title="Click to copy Voice ID"
                          >
                            {persona.voiceId.substring(0, 8)}...
                            {copiedVoiceId === persona.id ? <Check size={10} className="text-emerald-500 animate-in zoom-in" /> : <Copy size={10} />}
                          </span>
                        </div>

                        <div className="flex justify-between items-center text-xs pt-1">
                          <span className="text-slate-400 font-semibold">Model ID:</span>
                          <span 
                            onClick={() => handleCopyText('eleven_multilingual_v2', 'model', persona.id)}
                            className="font-mono text-[10px] hover:text-[#714B67] hover:border-[#714B67]/30 cursor-pointer flex items-center gap-1 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 px-2 py-0.5 rounded-lg transition-all"
                            title="Click to copy Model ID"
                          >
                            eleven_multilingual_v2
                            {copiedModelId === persona.id ? <Check size={10} className="text-emerald-500 animate-in zoom-in" /> : <Copy size={10} />}
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </main>

      {/* CREATE & EDIT PERSONA MODAL */}
      {isModalOpen && (
        <div className="fixed inset-0 bg-slate-900/60 dark:bg-black/70 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-[#0f172a] border border-slate-200 dark:border-slate-800 rounded-3xl w-full max-w-lg shadow-2xl overflow-hidden p-6 animate-in fade-in zoom-in duration-200 max-h-[90vh] overflow-y-auto">
            <h3 className="text-lg font-black text-slate-800 dark:text-white mb-4 flex items-center gap-2">
              <Sliders className="text-[#714B67]" /> {editingPersona ? "Customize Persona Settings" : "Create Voice Persona"}
            </h3>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wide mb-1.5">Persona Name</label>
                <input 
                  type="text" 
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Friendly Support Agent"
                  required
                  className="w-full text-sm bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl px-4 py-3 focus:outline-none focus:border-[#714B67] text-slate-800 dark:text-white transition-all font-sans"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wide mb-1.5">Description</label>
                <textarea 
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="e.g. Warm, customer-facing persona with calm and reassuring tone."
                  rows={2}
                  className="w-full text-sm bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl px-4 py-3 focus:outline-none focus:border-[#714B67] text-slate-800 dark:text-white transition-all font-sans resize-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wide mb-1.5">TTS & STT Engine Provider</label>
                <select 
                  value={voiceProvider}
                  onChange={(e) => setVoiceProvider(e.target.value)}
                  className="w-full text-sm bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl px-4 py-3 focus:outline-none focus:border-[#714B67] text-slate-800 dark:text-white transition-all font-sans cursor-pointer"
                >
                  <option value="elevenlabs">ElevenLabs (High-fidelity, English & Global)</option>
                  <option value="sarvam">Sarvam AI (Vernacular, Ultra-low Latency, Hindi/Indic)</option>
                  <option value="both">Both (Combined STT & TTS)</option>
                </select>
              </div>

              <div className="p-3.5 rounded-xl border border-slate-100 dark:border-slate-800/80 bg-slate-50 dark:bg-slate-900 flex items-center justify-between">
                <div>
                  <span className="text-[10px] uppercase font-bold text-slate-400 block font-sans">Est. Voice Billing Rate</span>
                  <span className="text-xs font-bold text-slate-800 dark:text-white">
                    {voiceProvider === 'elevenlabs' && "₹5.00 / minute"}
                    {voiceProvider === 'sarvam' && "₹2.00 / minute"}
                    {voiceProvider === 'both' && "₹7.00 / minute"}
                  </span>
                </div>
                <div className="text-right">
                  <span className="text-[10px] uppercase font-bold text-slate-400 block font-sans">Billing Mode</span>
                  <span className="text-xs font-bold text-emerald-600">Per-Second Pro-rata</span>
                </div>
              </div>

              {!editingPersona && (
                <div className="flex bg-slate-100 dark:bg-slate-900 p-1 rounded-xl gap-1">
                  <button
                    type="button"
                    onClick={() => setVoiceSourceType("existing")}
                    className={`flex-1 text-xs font-bold py-2 rounded-lg transition-all ${
                      voiceSourceType === "existing"
                        ? "bg-[#714B67] text-white shadow-sm"
                        : "text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-300"
                    }`}
                  >
                    Choose Base Voice
                  </button>
                  <button
                    type="button"
                    onClick={() => setVoiceSourceType("design")}
                    className={`flex-1 text-xs font-bold py-2 rounded-lg transition-all ${
                      voiceSourceType === "design"
                        ? "bg-[#714B67] text-white shadow-sm"
                        : "text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-300"
                    }`}
                  >
                    Design Voice with Prompt
                  </button>
                </div>
              )}

              {voiceSourceType === "existing" || editingPersona ? (
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wide mb-1.5">Link ElevenLabs Vault Key</label>
                    <select 
                      value={selectedApiKeyId}
                      onChange={(e) => setSelectedApiKeyId(e.target.value)}
                      className="w-full text-sm bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl px-4 py-3 focus:outline-none focus:border-[#714B67] text-slate-800 dark:text-white transition-all font-sans"
                    >
                      <option value="">Choose key...</option>
                      {apiKeys.map(k => (
                        <option key={k.id} value={k.id}>{k.name}</option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wide mb-1.5">Voice Model</label>
                    {isFetchingVoices ? (
                      <div className="text-xs py-3.5 text-slate-400 font-bold animate-pulse">Loading voices...</div>
                    ) : (
                      <select 
                        value={voiceId}
                        onChange={(e) => setVoiceId(e.target.value)}
                        required
                        className="w-full text-sm bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl px-4 py-3 focus:outline-none focus:border-[#714B67] text-slate-800 dark:text-white transition-all font-sans"
                      >
                        <option value="">Choose Base Voice</option>
                        {elevenLabsVoices.map(v => (
                          <option key={v.voice_id} value={v.voice_id}>{v.name}</option>
                        ))}
                      </select>
                    )}
                  </div>
                </div>
              ) : (
                <div className="space-y-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wide mb-1.5">Link ElevenLabs Vault Key</label>
                    <select 
                      value={selectedApiKeyId}
                      onChange={(e) => setSelectedApiKeyId(e.target.value)}
                      className="w-full text-sm bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl px-4 py-3 focus:outline-none focus:border-[#714B67] text-slate-800 dark:text-white transition-all font-sans"
                    >
                      <option value="">Choose key...</option>
                      {apiKeys.map(k => (
                        <option key={k.id} value={k.id}>{k.name}</option>
                      ))}
                    </select>
                  </div>

                  <div className="bg-slate-50/50 dark:bg-slate-900/40 border border-slate-200/40 dark:border-slate-800/80 rounded-2xl p-4 space-y-4">
                    <div>
                      <label className="block text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wide mb-1.5">Describe Voice Style</label>
                      <input 
                        type="text" 
                        value={designPrompt}
                        onChange={(e) => setDesignPrompt(e.target.value)}
                        placeholder="e.g. an old angry woman, raspy voice, american accent"
                        className="w-full text-xs bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-850 rounded-xl px-3 py-2.5 text-slate-800 dark:text-white transition-all font-sans"
                      />
                    </div>
                    
                    <div>
                      <label className="block text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wide mb-1.5">Preview Text to Try</label>
                      <textarea 
                        value={designPreviewText}
                        onChange={(e) => setDesignPreviewText(e.target.value)}
                        placeholder="Type a sentence to hear as a preview..."
                        rows={3}
                        className="w-full text-xs bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-850 rounded-xl px-3 py-2 text-slate-800 dark:text-white transition-all font-sans resize-none"
                      />
                      <div className="flex justify-between items-center mt-1.5 px-1">
                        <span className={`text-[10px] font-bold uppercase tracking-wider ${
                          designPreviewText.length >= 100 ? "text-emerald-500" : "text-amber-500"
                        }`}>
                          {designPreviewText.length} characters
                        </span>
                        <span className="text-[10px] text-slate-400 font-semibold">Min 100 characters required</span>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={handleGenerateVoicePreviews}
                      disabled={isDesigningVoice || !designPrompt.trim() || !selectedApiKeyId || designPreviewText.length < 100}
                      className="w-full flex items-center justify-center gap-1.5 bg-[#714B67] hover:bg-red-600 disabled:opacity-50 text-white text-xs font-black uppercase tracking-wider py-3 rounded-xl transition-all shadow-md active:scale-95 animate-in fade-in"
                    >
                      {isDesigningVoice ? "Designing Previews..." : "Generate Voice Previews"}
                    </button>
                  </div>

                  {designPreviews.length > 0 && (
                    <div className="space-y-2.5 animate-in fade-in zoom-in duration-200">
                      <label className="block text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wide">Select Voice Preview Option</label>
                      <div className="grid grid-cols-2 gap-3">
                        {designPreviews.map((preview, idx) => {
                          const isSelected = selectedPreviewId === preview.generated_voice_id;
                          const isCurrentPlaying = playingPreviewId === preview.generated_voice_id;
                          return (
                            <div 
                              key={preview.generated_voice_id} 
                              onClick={() => setSelectedPreviewId(preview.generated_voice_id)}
                              className={`p-3 rounded-2xl border transition-all flex items-center justify-between cursor-pointer ${
                                isSelected 
                                  ? "border-[#714B67] bg-[#714B67]/5 dark:bg-[#714B67]/10" 
                                  : "border-slate-200 dark:border-slate-800 hover:bg-slate-50/50 dark:hover:bg-slate-900/30"
                              }`}
                            >
                              <div className="flex items-center gap-2">
                                <div className={`w-4 h-4 rounded-full border flex items-center justify-center transition-all ${
                                  isSelected ? "border-[#714B67]" : "border-slate-300 dark:border-slate-700"
                                }`}>
                                  {isSelected && <div className="w-2.5 h-2.5 rounded-full bg-[#714B67]" />}
                                </div>
                                <span className="text-xs font-bold">Option {String.fromCharCode(65 + idx)}</span>
                              </div>

                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handlePlayPreview(preview);
                                }}
                                className="p-2 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-750 text-slate-600 dark:text-slate-300 rounded-xl transition-all"
                              >
                                {isCurrentPlaying ? <Pause size={12} /> : <Play size={12} />}
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Voice Sliders (ElevenLabs layout) */}
              {(voiceSourceType === "existing" || editingPersona) && (
                <div className="bg-slate-50/50 dark:bg-slate-900/40 border border-slate-200/40 dark:border-slate-800/80 rounded-2xl p-4 space-y-4">
                  <div className="flex justify-between items-center">
                    <h4 className="text-xs font-black text-slate-500 dark:text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
                      <Sliders size={12} /> Customize Voice Settings
                    </h4>
                  </div>

                  {/* Stability */}
                  <div className="space-y-1.5">
                    <div className="flex justify-between text-xs font-semibold text-slate-500 dark:text-slate-400">
                      <span>Stability</span>
                      <span className="font-mono text-[#714B67] font-bold">{(stability * 100).toFixed(0)}%</span>
                    </div>
                    <input 
                      type="range" 
                      min="0" 
                      max="1" 
                      step="0.01" 
                      value={stability} 
                      onChange={(e) => setStability(parseFloat(e.target.value))}
                      className="w-full h-1.5 bg-slate-200 dark:bg-slate-800 rounded-lg appearance-none cursor-pointer accent-[#714B67]"
                    />
                    <div className="flex justify-between text-[10px] text-slate-400">
                      <span>More variable</span>
                      <span>More stable</span>
                    </div>
                  </div>

                  {/* Clarity */}
                  <div className="space-y-1.5">
                    <div className="flex justify-between text-xs font-semibold text-slate-500 dark:text-slate-400">
                      <span>Clarity + Similarity Enhancement</span>
                      <span className="font-mono text-indigo-500 font-bold">{(similarityBoost * 100).toFixed(0)}%</span>
                    </div>
                    <input 
                      type="range" 
                      min="0" 
                      max="1" 
                      step="0.01" 
                      value={similarityBoost} 
                      onChange={(e) => setSimilarityBoost(parseFloat(e.target.value))}
                      className="w-full h-1.5 bg-slate-200 dark:bg-slate-800 rounded-lg appearance-none cursor-pointer accent-indigo-500"
                    />
                    <div className="flex justify-between text-[10px] text-slate-400">
                      <span>Low</span>
                      <span>High</span>
                    </div>
                  </div>

                  {/* Style */}
                  <div className="space-y-1.5">
                    <div className="flex justify-between text-xs font-semibold text-slate-500 dark:text-slate-400">
                      <span>Style Exaggeration</span>
                      <span className="font-mono text-amber-500 font-bold">{(style * 100).toFixed(0)}%</span>
                    </div>
                    <input 
                      type="range" 
                      min="0" 
                      max="1" 
                      step="0.01" 
                      value={style} 
                      onChange={(e) => setStyle(parseFloat(e.target.value))}
                      className="w-full h-1.5 bg-slate-200 dark:bg-slate-800 rounded-lg appearance-none cursor-pointer accent-amber-500"
                    />
                    <div className="flex justify-between text-[10px] text-slate-400">
                      <span>Default</span>
                      <span>Exaggerated</span>
                    </div>
                  </div>

                  {/* Speaker Boost Toggle */}
                  <div className="flex items-center justify-between pt-2 border-t border-slate-200/30 dark:border-slate-850">
                    <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                      <span>Use Speaker Boost</span>
                      <p className="text-[10px] text-slate-400 font-normal">Recommended to keep enabled for enhanced clarity.</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setUseSpeakerBoost(!useSpeakerBoost)}
                      className={`w-12 h-6 rounded-full p-1 transition-colors duration-200 focus:outline-none ${
                        useSpeakerBoost ? "bg-emerald-500" : "bg-slate-300 dark:bg-slate-800"
                      }`}
                    >
                      <div
                        className={`bg-white w-4 h-4 rounded-full shadow-md transform transition-transform duration-200 ${
                          useSpeakerBoost ? "translate-x-6" : "translate-x-0"
                        }`}
                      />
                    </button>
                  </div>
                </div>
              )}

              {/* Test Voice Section */}
              {voiceId && (
                <div className="bg-slate-50/50 dark:bg-slate-900/40 border border-slate-200/40 dark:border-slate-800/80 rounded-2xl p-4 space-y-3">
                  <label className="block text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wide">Test Voice Configuration</label>
                  <div className="flex gap-2">
                    <input 
                      type="text" 
                      value={testText}
                      onChange={(e) => setTestText(e.target.value)}
                      placeholder="Type something to test this voice..."
                      className="flex-1 text-xs bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-850 rounded-xl px-3 py-2.5 text-slate-800 dark:text-white transition-all font-sans"
                    />
                    <button
                      type="button"
                      onClick={handleTestVoice}
                      disabled={isTestingVoice || !testText.trim()}
                      className="flex items-center gap-1.5 bg-indigo-500 hover:bg-indigo-600 disabled:opacity-50 text-white text-xs font-bold px-4 py-2.5 rounded-xl transition-all shadow-sm active:scale-95 shrink-0"
                    >
                      {isPlaying ? (
                        <>
                          <Pause size={14} /> Stop
                        </>
                      ) : isTestingVoice ? (
                        "Testing..."
                      ) : (
                        <>
                          <Play size={14} /> Test
                        </>
                      )}
                    </button>
                  </div>
                </div>
              )}

              {editingPersona && selectedApiKeyId && (
                <div className="flex items-center gap-2.5 pt-1">
                  <input 
                    type="checkbox" 
                    id="sync-eleven"
                    checked={isSyncingElevenLabs}
                    onChange={(e) => setIsSyncingElevenLabs(e.target.checked)}
                    className="rounded text-[#714B67] focus:ring-[#714B67] h-4 w-4 border-slate-300"
                  />
                  <label htmlFor="sync-eleven" className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                    Sync Name & Description back to ElevenLabs Voice ID
                  </label>
                </div>
              )}

              <div className="flex gap-3 pt-2">
                <button 
                  type="button" 
                  onClick={closeModal}
                  className="flex-1 bg-slate-50 dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 font-bold text-xs uppercase tracking-wider py-3.5 rounded-xl border border-slate-200 dark:border-slate-800 transition-all active:scale-98"
                >
                  Cancel
                </button>
                <button 
                  type="submit"
                  className="flex-1 bg-[#714B67] hover:bg-red-600 text-white font-bold text-xs uppercase tracking-wider py-3.5 rounded-xl shadow-md transition-all active:scale-98"
                >
                  {editingPersona ? "Save Changes" : "Create Persona"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
