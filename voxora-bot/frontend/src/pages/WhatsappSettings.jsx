import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { 
  ArrowLeft, MessageSquare, Eye, EyeOff, Check, Copy, Settings, ShieldAlert, Cpu, Info, X
} from "lucide-react";
import Sidebar from "../components/Sidebar";
import API from "../utils/apiClient";
import { showSuccess, showError } from "../utils/alertHelper";

export default function WhatsappSettings() {
  const navigate = useNavigate();

  const [agents, setAgents] = useState([]);
  const [waApiKey, setWaApiKey] = useState("");
  const [waPhoneId, setWaPhoneId] = useState("");
  const [waVerifyToken, setWaVerifyToken] = useState("");
  const [waActiveAgentId, setWaActiveAgentId] = useState("");
  const [waPreferredModel, setWaPreferredModel] = useState("llama-3.3-70b-versatile");
  const [isLoading, setIsLoading] = useState(true);
  const [waSaving, setWaSaving] = useState(false);
  const [showWaApiKey, setShowWaApiKey] = useState(false);
  const [copiedUrl, setCopiedUrl] = useState(false);
  const [copiedToken, setCopiedToken] = useState(false);
  const [showGuideModal, setShowGuideModal] = useState(false);

  useEffect(() => {
    fetchAgents();
    fetchWhatsappConfig();
  }, []);

  const fetchAgents = async () => {
    try {
      const res = await API.get("/agents");
      if (Array.isArray(res.data)) {
        setAgents(res.data);
      }
    } catch (err) {
      console.error("Failed to load agents:", err);
    }
  };

  const fetchWhatsappConfig = async () => {
    setIsLoading(true);
    try {
      const res = await API.get("/whatsapp/config");
      if (res.data) {
        setWaApiKey(res.data.whatsappApiKey || "");
        setWaPhoneId(res.data.whatsappPhoneId || "");
        setWaVerifyToken(res.data.verifyToken || "");
        setWaActiveAgentId(res.data.activeAgentId || "");
        setWaPreferredModel(res.data.preferredModel || "llama-3.3-70b-versatile");
      }
    } catch (err) {
      console.error("Failed to load WhatsApp config:", err);
    } finally {
      setIsLoading(false);
    }
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setWaSaving(true);
    try {
      await API.post("/whatsapp/config", {
        whatsappApiKey: waApiKey,
        whatsappPhoneId: waPhoneId,
        verifyToken: waVerifyToken,
        activeAgentId: waActiveAgentId,
        preferredModel: waPreferredModel
      });
      showSuccess("WhatsApp integration config updated successfully!");
    } catch (err) {
      console.error("Failed to save WhatsApp config:", err);
      showError("Failed to update WhatsApp configuration settings.");
    } finally {
      setWaSaving(false);
    }
  };

  const getCallbackUrl = () => {
    const protocol = window.location.protocol;
    const host = window.location.host;
    return `${protocol}//${host}/api/whatsapp/webhook`;
  };

  return (
    <div className="flex h-screen bg-[#ffffff] dark:bg-[#090d16] font-sans overflow-hidden select-none text-slate-700 dark:text-slate-200 transition-colors duration-200">
      
      <Sidebar activeMenu="whatsapp" />

      {/* ── MAIN CONTENT AREA ── */}
      <main className="flex-1 overflow-y-auto p-6 md:p-8 bg-[#f8fafc] dark:bg-[#090d16] text-slate-800 dark:text-slate-100 font-sans">
        <div className="max-w-4xl mx-auto space-y-8">
          
          {/* HEADER */}
          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
            <div>
              <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white flex items-center gap-3">
                <MessageSquare className="text-emerald-500" size={28} />
                WhatsApp Business API
              </h1>
              <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
                Configure Meta Cloud API credentials, access tokens, and webhook endpoints.
              </p>
            </div>

            <button
              type="button"
              onClick={() => setShowGuideModal(true)}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-sm shadow-md shadow-emerald-600/20 transition-all cursor-pointer"
            >
              <Info size={18} />
              Setup Guide Walkthrough
            </button>
          </div>
            
            {/* Setup Form */}
            <div className="bg-white dark:bg-[#0f172a] p-8 rounded-3xl border border-slate-200/80 dark:border-slate-800/80 shadow-md space-y-6">
              <div className="border-b border-slate-100 dark:border-slate-800 pb-4 flex items-center justify-between">
                <div>
                  <h4 className="text-sm font-black text-slate-800 dark:text-white uppercase tracking-wider">
                    WhatsApp API Credentials Settings
                  </h4>
                  <p className="text-xs text-slate-400 dark:text-slate-500 font-medium mt-1 font-sans">
                    Configure your Meta Developer Business App connection parameters.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowGuideModal(true)}
                  className="p-2 text-slate-400 hover:text-emerald-500 dark:text-slate-500 dark:hover:text-emerald-400 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800 transition-all cursor-pointer"
                  title="Open Setup Guide Walkthrough"
                >
                  <Info size={18} />
                </button>
              </div>

              {isLoading ? (
                <div className="py-12 text-center">
                  <p className="text-xs font-bold animate-pulse text-slate-400">Loading integration credentials...</p>
                </div>
              ) : (
                <form onSubmit={handleSave} className="space-y-5">
                  {/* WhatsApp API Key */}
                  <div className="space-y-1.5">
                    <label className="text-[10px] font-black uppercase tracking-wider text-slate-500 dark:text-slate-400 block">
                      Meta System User Access Token (API Key)
                    </label>
                    <div className="relative">
                      <input
                        type={showWaApiKey ? "text" : "password"}
                        placeholder="Paste your EAAbx... Meta System Token"
                        value={waApiKey}
                        onChange={(e) => setWaApiKey(e.target.value)}
                        className="w-full bg-slate-50 dark:bg-slate-900/50 border border-slate-200 dark:border-slate-800 rounded-xl py-3 px-4 pr-10 text-xs font-semibold focus:border-emerald-500 outline-none text-slate-700 dark:text-slate-200 transition-all font-sans"
                      />
                      <button
                        type="button"
                        onClick={() => setShowWaApiKey(!showWaApiKey)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-450 hover:text-slate-700 dark:text-slate-500 dark:hover:text-slate-300 cursor-pointer"
                      >
                        {showWaApiKey ? <EyeOff size={16} /> : <Eye size={16} />}
                      </button>
                    </div>
                  </div>

                  {/* WhatsApp Phone Number ID */}
                  <div className="space-y-1.5">
                    <label className="text-[10px] font-black uppercase tracking-wider text-slate-500 dark:text-slate-400 block">
                      WhatsApp Phone Number ID
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. 1229891700204797"
                      value={waPhoneId}
                      onChange={(e) => setWaPhoneId(e.target.value)}
                      className="w-full bg-slate-50 dark:bg-slate-900/50 border border-slate-200 dark:border-slate-800 rounded-xl py-3 px-4 text-xs font-semibold focus:border-emerald-500 outline-none text-slate-700 dark:text-slate-200 transition-all font-sans"
                    />
                  </div>

                  {/* Verify Token */}
                  <div className="space-y-1.5">
                    <label className="text-[10px] font-black uppercase tracking-wider text-slate-500 dark:text-slate-400 block">
                      Webhook Verify Token
                    </label>
                    <input
                      type="text"
                      placeholder="Enter custom token (e.g. liverestro_token)"
                      value={waVerifyToken}
                      onChange={(e) => setWaVerifyToken(e.target.value)}
                      className="w-full bg-slate-50 dark:bg-slate-900/50 border border-slate-200 dark:border-slate-800 rounded-xl py-3 px-4 text-xs font-semibold focus:border-emerald-500 outline-none text-slate-700 dark:text-slate-200 transition-all font-sans"
                    />
                  </div>

                  {/* Active Agent Dropdown */}
                  <div className="space-y-1.5">
                    <label className="text-[10px] font-black uppercase tracking-wider text-slate-500 dark:text-slate-400 block">
                      Active Bot Agent for WhatsApp Routing
                    </label>
                    <select
                      value={waActiveAgentId}
                      onChange={(e) => setWaActiveAgentId(e.target.value)}
                      className="w-full bg-slate-50 dark:bg-slate-900/50 border border-slate-200 dark:border-slate-800 rounded-xl py-3 px-4 text-xs font-semibold focus:border-emerald-500 outline-none text-slate-700 dark:text-slate-200 transition-all font-sans cursor-pointer"
                    >
                      <option value="">-- Choose Bot Agent --</option>
                      {agents.map((agent) => (
                        <option key={agent.id} value={agent.id}>
                          {agent.name} ({agent.framework === 'fixedflow' ? 'Fixed Flow' : 'Agentic Flow'})
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Preferred LLM Model Dropdown */}
                  <div className="space-y-1.5">
                    <label className="text-[10px] font-black uppercase tracking-wider text-slate-500 dark:text-slate-400 block">
                      Preferred LLM Model (Latency Optimizer)
                    </label>
                    <select
                      value={waPreferredModel}
                      onChange={(e) => setWaPreferredModel(e.target.value)}
                      className="w-full bg-slate-50 dark:bg-slate-900/50 border border-slate-200 dark:border-slate-800 rounded-xl py-3 px-4 text-xs font-semibold focus:border-emerald-500 outline-none text-slate-700 dark:text-slate-200 transition-all font-sans cursor-pointer"
                    >
                      <option value="llama-3.3-70b-versatile">llama-3.3-70b-versatile (Recommended - High reasoning, default)</option>
                      <option value="llama-3.1-8b-instant">llama-3.1-8b-instant (Fastest - Shaves off ~2 seconds latency)</option>
                    </select>
                  </div>

                  <div className="pt-4 flex justify-end">
                    <button
                      type="submit"
                      disabled={waSaving}
                      className="px-6 py-3 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer shadow-md shadow-emerald-600/10 disabled:opacity-50 font-sans"
                    >
                      {waSaving ? "Saving Config..." : "Save Webhook Config"}
                    </button>
                  </div>
                </form>
              )}
            </div>

          </div>
        </main>

        {showGuideModal && <MetaGuideModal onClose={() => setShowGuideModal(false)} />}
    </div>
  );
}

function MetaGuideModal({ onClose }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-fadeIn">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl max-w-lg w-full p-6 shadow-2xl space-y-6 max-h-[85vh] overflow-y-auto">
        <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-4">
          <h3 className="text-base font-black text-slate-800 dark:text-white uppercase tracking-wider flex items-center gap-2 font-sans">
            🚀 Meta Webhook & API Setup Guide
          </h3>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer">
            <X size={20} />
          </button>
        </div>

        <div className="space-y-4 text-xs leading-relaxed text-slate-600 dark:text-slate-350">
          <div className="space-y-2">
            <h4 className="font-bold text-slate-800 dark:text-white flex items-center gap-1.5 font-sans">
              1. Obtain Meta Access Token (API Key)
            </h4>
            <p className="pl-4 font-sans">
              Go to your <a href="https://business.facebook.com/settings/system-users" target="_blank" rel="noopener noreferrer" className="text-emerald-500 font-bold underline hover:text-emerald-600">Meta Business Manager System Users Settings</a>. Select or create a System User, assign your Whatsapp Business App, and click <strong>Generate Token</strong>. Make sure to check the <strong>whatsapp_business_messaging</strong> permission.
            </p>
          </div>

          <div className="space-y-2">
            <h4 className="font-bold text-slate-800 dark:text-white flex items-center gap-1.5 font-sans">
              2. Get your WhatsApp Phone Number ID
            </h4>
            <p className="pl-4 font-sans">
              Navigate to the <a href="https://developers.facebook.com/apps/" target="_blank" rel="noopener noreferrer" className="text-emerald-500 font-bold underline hover:text-emerald-600">Meta Developer Portal Apps List</a>. Select your App, then navigate to <strong>WhatsApp &rarr; API Setup</strong> (or Getting Started) on the left sidebar to copy your 15-digit <strong>Phone Number ID</strong>.
            </p>
          </div>

          <div className="space-y-2">
            <h4 className="font-bold text-slate-800 dark:text-white flex items-center gap-1.5 font-sans">
              3. Configure Webhooks Configuration
            </h4>
            <p className="pl-4 font-sans">
              On the Meta App portal, go to <strong>WhatsApp &rarr; Configuration</strong>. Click Edit on Webhooks:
            </p>
            <ul className="list-disc list-inside pl-6 space-y-1.5 font-sans">
              <li><strong>Callback URL:</strong> Use your tunnel or domain URL (e.g. <code>https://your-ngrok-subdomain.ngrok-free.app/api/whatsapp/webhook</code>).</li>
              <li><strong>Verify Token:</strong> Set the exact same value as your <strong>Webhook Verify Token</strong> configured in this dashboard.</li>
              <li><strong>Webhook Fields:</strong> Subscribe to <strong>messages</strong> to receive customer chats.</li>
            </ul>
          </div>
        </div>

        <div className="flex justify-end pt-3 border-t border-slate-100 dark:border-slate-800">
          <button
            onClick={onClose}
            className="px-5 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 font-bold text-xs transition-all cursor-pointer font-sans"
          >
            Close Guide
          </button>
        </div>
      </div>
    </div>
  );
}
