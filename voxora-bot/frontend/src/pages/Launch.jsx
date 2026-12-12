/**
 * @file Launch.jsx
 * @description Agent deployment center. Generates embedding scripts, widget integration tags, 
 * and configuration snippets to publish chatbots to external domains.
 */
import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { 
  Plus, Search, Bot, LayoutGrid, Workflow, 
  LogOut, Play, Activity, X, Rocket, BarChart2, 
  PieChart, Headphones, Code, Database, Key, Eye,
  Copy, Check, FileCode, Terminal, Globe, Layers, Cpu,
  Sun, Moon, Settings, User
} from "lucide-react";
import API from "../utils/apiClient";
import { useFlowStore } from "../store/useFlowStore";
import Sidebar from "../components/Sidebar";
import { ShieldAlert, Sparkles } from "lucide-react";

export default function Launch() {
  const navigate = useNavigate();
  const darkMode = useFlowStore((s) => s.darkMode);
  const toggleDarkMode = useFlowStore((s) => s.toggleDarkMode);
  const [agents, setAgents] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  
  // Launch Platform State Rules
  const [selectedAgentId, setSelectedAgentId] = useState("");
  const [copiedScript, setCopiedScript] = useState(false);
  const [copiedStyles, setCopiedStyles] = useState(false);
  const [showDeploymentSnippet, setShowDeploymentSnippet] = useState(false);
  
  // ── 💡 PLATFORM TOGGLE SELECTION ──
  const [deploymentLanguage, setDeploymentLanguage] = useState("JavaScript"); // 'JavaScript' | 'PHP' | 'React'
  const [embedMode, setEmbedMode] = useState("all"); // 'all' | 'chat' | 'voice'
  const [autoOpen, setAutoOpen] = useState(false);
  const [userProfile, setUserProfile] = useState(null);

  // Theme Customization States
  const [primaryColor, setPrimaryColor] = useState("#3b82f6");
  const [botName, setBotName] = useState("");
  const [botAvatar, setBotAvatar] = useState("");
  const [welcomeMessage, setWelcomeMessage] = useState("");
  const [position, setPosition] = useState("bottom-right");

  useEffect(() => {
    fetchAgents();
    loadProfileContext();
  }, []);

  const loadProfileContext = async () => {
    try {
      const res = await API.get("/auth/me");
      if (res.data?.success && res.data.user) {
        setUserProfile(res.data.user);
      }
    } catch (err) {
      console.error("Failed to load profile context in launch:", err);
    }
  };

  const handleLogout = () => {
    localStorage.removeItem("livepos_token");
    navigate("/auth");
  };

  const fetchAgents = async () => {
    setIsLoading(true);
    const token = localStorage.getItem("livepos_token");
    
    const protocol = (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1') ? 'http' : 'https';
    try {
      const res = await fetch(`${protocol}://${import.meta.env.VITE_API_BASE_URL}/api/agents`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      
      if (res.status === 401 || res.status === 403) {
        handleLogout();
        return;
      }

      const data = await res.json();
      if (res.ok && Array.isArray(data)) {
        setAgents(data);
        if (data.length > 0) {
          setSelectedAgentId(data[0].id); 
        }
      } else {
        setAgents([]);
      }
    } catch (err) {
      console.error("Failed to fetch agents context blueprint maps:", err);
      setAgents([]); 
    } finally {
      setIsLoading(false);
    }
  };

  const selectedAgentObj = agents.find(a => a.id === selectedAgentId);
  const apiBaseUrl = import.meta.env.VITE_API_BASE_URL || "voxora.com";
  const proto = (apiBaseUrl.includes("localhost") || apiBaseUrl.includes("127.0.0.1")) ? "http" : "https";

  // ── 📝 DYNAMIC SCRIPT RENDER SWITCHBOARD BASED ON PLATFORM TYPE ──
  const getDeploymentSnippet = () => {
    const agentUuid = selectedAgentId || "SELECT_AN_AGENT_UUID";
    
    let preferenceAttrs = "";
    if (embedMode !== "all") {
      preferenceAttrs += ` data-default-mode="${embedMode}"`;
    }
    if (autoOpen) {
      preferenceAttrs += ` data-auto-open="true"`;
    }
    if (primaryColor && primaryColor !== "#3b82f6") {
      preferenceAttrs += ` data-primary-color="${primaryColor}"`;
    }
    if (botName) {
      preferenceAttrs += ` data-bot-name="${botName}"`;
    }
    if (botAvatar) {
      preferenceAttrs += ` data-bot-avatar="${botAvatar}"`;
    }
    if (welcomeMessage) {
      preferenceAttrs += ` data-welcome-message="${welcomeMessage}"`;
    }
    if (position && position !== "bottom-right") {
      preferenceAttrs += ` data-position="${position}"`;
    }

    if (deploymentLanguage === "PHP") {
      return `<?php
// Voxora Automated Injection Hook Module
$agentId = "${agentUuid}";
$apiHost = "${proto}://${apiBaseUrl}";
?>
<script src="<?php echo $apiHost; ?>/public/widget-loader.js" data-agent-id="<?php echo $agentId; ?>" data-host-url="<?php echo $apiHost; ?>"${preferenceAttrs}></script>`;
    }

    if (deploymentLanguage === "React") {
      const modeAttr = embedMode !== "all" ? `\n    script.setAttribute('data-default-mode', '${embedMode}');` : "";
      const openAttr = autoOpen ? `\n    script.setAttribute('data-auto-open', 'true');` : "";
      const colorAttr = primaryColor && primaryColor !== "#3b82f6" ? `\n    script.setAttribute('data-primary-color', '${primaryColor}');` : "";
      const nameAttr = botName ? `\n    script.setAttribute('data-bot-name', '${botName}');` : "";
      const avatarAttr = botAvatar ? `\n    script.setAttribute('data-bot-avatar', '${botAvatar}');` : "";
      const welcomeAttr = welcomeMessage ? `\n    script.setAttribute('data-welcome-message', '${welcomeMessage}');` : "";
      const positionAttr = position && position !== "bottom-right" ? `\n    script.setAttribute('data-position', '${position}');` : "";

      return `import React, { useEffect } from 'react';
 
export default function LivePosWidget() {
  useEffect(() => {
    // Inject core JavaScript constructor line
    const script = document.createElement('script');
    script.src = "${proto}://${apiBaseUrl}/public/widget-loader.js";
    script.async = true;
    script.setAttribute('data-agent-id', '${agentUuid}');
    script.setAttribute('data-host-url', '${proto}://${apiBaseUrl}');${modeAttr}${openAttr}${colorAttr}${nameAttr}${avatarAttr}${welcomeAttr}${positionAttr}
    document.body.appendChild(script);

    return () => { document.body.removeChild(script); };
  }, []);

  return <div id="livepos-simulator-root" />;
}`;
    }

    return `<script src="${proto}://${apiBaseUrl}/public/widget-loader.js" data-agent-id="${agentUuid}" data-host-url="${proto}://${apiBaseUrl}"${preferenceAttrs}></script>`;
  };

  const stylesheetLinkCode = `<link rel="stylesheet" href="${proto}://${apiBaseUrl}/public/build.style.css">`;

  const copyToClipboard = (text, setCopiedState) => {
    navigator.clipboard.writeText(text);
    setCopiedState(true);
    setTimeout(() => setCopiedState(false), 2000);
  };

  const trialTotalDays = 14;
  let trialRemainingDays = 14;
  const userCreatedAt = userProfile ? (userProfile.createdAt || userProfile.created_at) : null;
  if (userCreatedAt) {
    const createdDate = new Date(userCreatedAt);
    const expiryDate = new Date(createdDate.getTime() + trialTotalDays * 24 * 60 * 60 * 1000);
    const now = new Date();
    const diffTime = expiryDate.getTime() - now.getTime();
    const diffDays = Math.ceil(diffTime / (24 * 60 * 60 * 1000));
    trialRemainingDays = Math.max(0, diffDays);
  }

  const planType = userProfile ? (userProfile.planType || userProfile.plan_type) : null;
  const isSubscribed = userProfile ? (userProfile.isSubscribed || userProfile.is_subscribed) : false;

  const isTrialExpired = userProfile ? (trialRemainingDays <= 0 && (!planType || planType === "free" || planType === "sandbox trial") && !isSubscribed) : false;

  return (
    <div className="flex h-screen bg-[#ffffff] dark:bg-[#090d16] font-sans overflow-hidden select-none text-slate-700 dark:text-slate-200 transition-colors duration-200">
      <style>{`
        @keyframes heartbeat {
          0%, 100% { transform: scale(1); }
          25% { transform: scale(1.15); }
          40% { transform: scale(1); }
          55% { transform: scale(1.15); }
        }
        .animate-heartbeat {
          animation: heartbeat 1.8s infinite ease-in-out;
        }
        .animate-heartbeat-box {
          transition: all 0.3s ease;
        }
        .animate-heartbeat-box:hover {
          transform: translateY(-1px);
          box-shadow: 0 10px 20px -10px #714B67;
        }
      `}</style>
      
      <Sidebar activeMenu="launch" />

      {/* ── MAIN CONTENT LAYER ── */}
      <main className="flex-1 overflow-y-auto p-6 md:p-8 bg-[#f8fafc] dark:bg-[#090d16] text-slate-800 dark:text-slate-100 font-sans">
        <div className="max-w-7xl mx-auto space-y-8">
          
          {/* HEADER */}
          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
            <div>
              <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white flex items-center gap-3">
                <Rocket className="text-[#714B67] dark:text-[#a86898]" size={28} />
                Deploy & Integration Script
              </h1>
              <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
                Get code snippets and webhooks to embed Voxora on your website or application.
              </p>
            </div>
          </div>
          {isTrialExpired ? (
            <div className="flex-1 flex flex-col items-center justify-center p-8 bg-white dark:bg-[#0f172a] rounded-3xl border border-slate-200 dark:border-slate-800 shadow-sm max-w-2xl mx-auto my-12 text-center space-y-6 animate-in zoom-in-95 duration-200">
              <div className="w-16 h-16 rounded-2xl bg-[#714B67]/10 text-[#714B67] flex items-center justify-center border border-[#714B67]/20 shadow-lg shadow-[#714B67]/10">
                <ShieldAlert size={36} className="animate-bounce" />
              </div>
              <div className="space-y-2">
                <span className="px-3 py-1 bg-[#714B67]/10 text-[#714B67] text-[10px] font-black uppercase tracking-wider rounded-lg border border-[#714B67]/20">
                  Access Suspended
                </span>
                <h2 className="text-xl font-black text-slate-850 dark:text-white tracking-tight">Your 14-day free trial has expired!</h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 font-medium max-w-md mx-auto leading-relaxed">
                  Your workspace is currently locked because your trial period has ended. To resume deploying chatbots, configuring SIP voice networks, and accessing LLM providers, please upgrade your subscription plan.
                </p>
              </div>
              <div className="pt-2 flex flex-col sm:flex-row gap-3 w-full max-w-sm justify-center">
                <button 
                  onClick={() => navigate("/plan")}
                  className="px-6 py-3 bg-[#714B67] hover:bg-[#56354e] text-white rounded-xl font-black text-xs uppercase tracking-widest shadow-md shadow-[#714B67]/20 transition-all cursor-pointer flex items-center justify-center gap-2"
                >
                  <Sparkles size={12} /> View Billing Plans
                </button>
              </div>
            </div>
          ) : (<>
          
          <div className="bg-white dark:bg-[#0f172a] border border-slate-200/80 dark:border-slate-800 rounded-2xl p-6 md:p-8 shadow-sm">

            <div className="max-w-3xl">
              <h2 className="text-xl font-extrabold text-slate-900 dark:text-white mb-1 tracking-tight">Distribution Hub</h2>
              <p className="text-sm font-medium text-slate-500 dark:text-slate-400 mb-6">Select your trained conversation node framework model and choose your target runtime deployment medium parameters.</p>
              
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-6">
                {/* Agent Selection Dropdown */}
                <div className="flex flex-col">
                  <label className="text-xs font-bold uppercase text-slate-400 dark:text-slate-500 tracking-wider mb-2 flex items-center gap-1.5 font-mono">
                    <Bot size={14} className="text-[#714B67] dark:text-[#a86898]"/> SELECT AGENT BLUEPRINT
                  </label>
                  <select 
                    disabled={isLoading || agents.length === 0}
                    value={selectedAgentId}
                    onChange={(e) => {
                      setSelectedAgentId(e.target.value);
                      setShowDeploymentSnippet(false);
                    }}
                    className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl px-4 py-3 text-sm font-semibold text-slate-700 dark:text-slate-200 outline-none focus:bg-white dark:focus:bg-[#0f172a] focus:border-[#714B67] shadow-2xs transition-all cursor-pointer"
                  >
                    {isLoading ? (
                      <option className="dark:bg-slate-900">Loading core database...</option>
                    ) : agents.length === 0 ? (
                      <option className="dark:bg-slate-900">No operational profiles active</option>
                    ) : (
                      agents.map(a => (
                        <option key={a.id} value={a.id} className="dark:bg-slate-900">{a.name} ({a.framework === 'fixedflow' ? 'Fixed Flow' : 'Agentic Flow'})</option>
                      ))
                    )}
                  </select>
                </div>

                {/* 💡 HIGH-FIDELITY CHIP ENVIRONMENT CONTROLLER SWITCHBOARD */}
                <div className="flex flex-col">
                  <label className="text-xs font-bold uppercase text-slate-400 dark:text-slate-500 tracking-wider mb-2 flex items-center gap-1.5 font-mono">
                    <Terminal size={14} className="text-[#714B67] dark:text-[#a86898]"/> DEPLOYMENT TARGET PLATFORM
                  </label>
                  <div className="grid grid-cols-3 gap-2 bg-slate-50 dark:bg-slate-900/60 border border-slate-200/80 dark:border-slate-800 p-1.5 rounded-xl shadow-2xs">
                    
                    {/* Vanilla HTML/JS Chip */}
                    <button 
                      type="button" 
                      onClick={() => { setDeploymentLanguage("JavaScript"); setShowDeploymentSnippet(false); }}
                      className={`py-2 px-2 rounded-lg text-xs font-bold tracking-tight flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                        deploymentLanguage === 'JavaScript' 
                          ? 'bg-[#714B67] text-white shadow-sm' 
                          : 'bg-transparent text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
                      }`}
                    >
                      <Code size={13}/> Vanilla JS
                    </button>

                    {/* Backend PHP Template Chip */}
                    <button 
                      type="button" 
                      onClick={() => { setDeploymentLanguage("PHP"); setShowDeploymentSnippet(false); }}
                      className={`py-2 px-2 rounded-lg text-xs font-bold tracking-tight flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                        deploymentLanguage === 'PHP' 
                          ? 'bg-[#714B67] text-white shadow-sm' 
                          : 'bg-transparent text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
                      }`}
                    >
                      <Globe size={13}/> PHP Block
                    </button>

                    {/* React Framework Chip */}
                    <button 
                      type="button" 
                      onClick={() => { setDeploymentLanguage("React"); setShowDeploymentSnippet(false); }}
                      className={`py-2 px-2 rounded-lg text-xs font-bold tracking-tight flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                        deploymentLanguage === 'React' 
                          ? 'bg-[#714B67] text-white shadow-sm' 
                          : 'bg-transparent text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
                      }`}
                    >
                      <Cpu size={12}/> React JSX
                    </button>

                  </div>
                </div>
              </div>

              {/* Widget Embed Preference Controls */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-6">
                {/* Embed Launcher Mode Preference */}
                <div className="flex flex-col">
                  <label className="text-xs font-bold uppercase text-slate-400 dark:text-slate-500 tracking-wider mb-2 flex items-center gap-1.5 font-mono">
                    <Globe size={14} className="text-slate-400 dark:text-slate-500"/> LAUNCHER MODE PREFERENCE
                  </label>
                  <select 
                    value={embedMode}
                    onChange={(e) => {
                      setEmbedMode(e.target.value);
                      setShowDeploymentSnippet(false);
                    }}
                    className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl px-4 py-3 text-sm font-semibold text-slate-700 dark:text-slate-200 outline-none focus:bg-white dark:focus:bg-[#0f172a] focus:border-[#714B67] shadow-sm transition-all cursor-pointer"
                  >
                    <option value="all">Dual Launcher (Chat & Call)</option>
                    <option value="chat">Chat Mode Only (Hides Call Button)</option>
                    <option value="voice">Voice Call Only (Hides Chat Button)</option>
                  </select>
                </div>

                {/* Auto Open Widget Preference */}
                <div className="flex flex-col">
                  <label className="text-xs font-bold uppercase text-slate-400 dark:text-slate-500 tracking-wider mb-2 flex items-center gap-1.5 font-mono">
                    <Layers size={14} className="text-slate-400 dark:text-slate-500"/> AUTO-OPEN ON MOUNT
                  </label>
                  <select 
                    value={autoOpen ? "true" : "false"}
                    onChange={(e) => {
                      setAutoOpen(e.target.value === "true");
                      setShowDeploymentSnippet(false);
                    }}
                    className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl px-4 py-3 text-sm font-semibold text-slate-700 dark:text-slate-200 outline-none focus:bg-white dark:focus:bg-[#0f172a] focus:border-[#714B67] shadow-sm transition-all cursor-pointer"
                  >
                    <option value="false">No (Requires user to click button)</option>
                    <option value="true">Yes (Auto-opens session immediately)</option>
                  </select>
                </div>
              </div>

              {/* Theme & Customization Controls */}
              <div className="bg-slate-50 dark:bg-slate-900/40 p-5 rounded-xl border border-slate-200 dark:border-slate-800/80 mb-6 transition-all">
                <h3 className="text-xs font-bold uppercase text-slate-400 dark:text-slate-500 tracking-wider mb-4 flex items-center gap-1.5 font-mono">
                  <Settings size={14} className="text-slate-400 dark:text-slate-500" /> WIDGET CUSTOMIZATION (OPTIONAL)
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {/* Theme Primary Color */}
                  <div className="flex flex-col">
                    <label className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase mb-2 tracking-wide font-mono">
                      Theme Primary Color
                    </label>
                    <div className="flex gap-2">
                      <input 
                        type="color" 
                        value={primaryColor}
                        onChange={(e) => { setPrimaryColor(e.target.value); setShowDeploymentSnippet(false); }}
                        className="w-10 h-10 border border-slate-200 dark:border-slate-800 rounded-lg cursor-pointer bg-transparent"
                      />
                      <input 
                        type="text" 
                        value={primaryColor}
                        onChange={(e) => { setPrimaryColor(e.target.value); setShowDeploymentSnippet(false); }}
                        className="flex-1 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg px-3 text-sm font-semibold outline-none focus:border-[#714B67]"
                      />
                    </div>
                  </div>

                  {/* Custom Bot Name */}
                  <div className="flex flex-col">
                    <label className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase mb-2 tracking-wide font-mono">
                      Custom Bot Name
                    </label>
                    <input 
                      type="text" 
                      placeholder="e.g. Voxora Assistant"
                      value={botName}
                      onChange={(e) => { setBotName(e.target.value); setShowDeploymentSnippet(false); }}
                      className="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg px-3 py-2 text-sm font-semibold outline-none focus:border-[#714B67]"
                    />
                  </div>

                  {/* Custom Bot Avatar URL */}
                  <div className="flex flex-col">
                    <label className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase mb-2 tracking-wide font-mono">
                      Bot Avatar Image URL
                    </label>
                    <input 
                      type="text" 
                      placeholder="e.g. https://domain.com/avatar.png"
                      value={botAvatar}
                      onChange={(e) => { setBotAvatar(e.target.value); setShowDeploymentSnippet(false); }}
                      className="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg px-3 py-2 text-sm font-semibold outline-none focus:border-[#714B67]"
                    />
                  </div>

                  {/* Custom Welcome Message */}
                  <div className="flex flex-col">
                    <label className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase mb-2 tracking-wide font-mono">
                      Custom Welcome Message
                    </label>
                    <input 
                      type="text" 
                      placeholder="e.g. Hi! How can I help you today?"
                      value={welcomeMessage}
                      onChange={(e) => { setWelcomeMessage(e.target.value); setShowDeploymentSnippet(false); }}
                      className="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg px-3 py-2 text-sm font-semibold outline-none focus:border-[#714B67]"
                    />
                  </div>

                  {/* Widget Placement Position */}
                  <div className="flex flex-col">
                    <label className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase mb-2 tracking-wide font-mono">
                      Widget Position
                    </label>
                    <select
                      value={position}
                      onChange={(e) => { setPosition(e.target.value); setShowDeploymentSnippet(false); }}
                      className="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg px-3 py-2 text-sm font-semibold outline-none focus:border-[#714B67] cursor-pointer"
                    >
                      <option value="bottom-right">Bottom Right (Default)</option>
                      <option value="bottom-left">Bottom Left</option>
                    </select>
                  </div>
                </div>
              </div>

              {/* Action Trigger Handshake button */}
              <button 
                onClick={() => setShowDeploymentSnippet(true)}
                disabled={agents.length === 0}
                className="flex items-center gap-2 bg-[#714B67] hover:bg-[#56354e] disabled:opacity-50 text-white px-6 py-3 rounded-xl text-sm font-black tracking-wide shadow-md shadow-[#714B67]/20 transition-all transform hover:-translate-y-0.5 active:translate-y-0 cursor-pointer"
              >
                <Rocket size={16} /> Compile {deploymentLanguage} Injection Code
              </button>
            </div>
          </div>

          {/* ── CODE CONSOLE CONTAINER SYSTEM ── */}
          {showDeploymentSnippet && selectedAgentObj && (
            <div className="grid grid-cols-1 gap-6 animate-fade-in pb-12">
              
              {/* CORE JAVASCRIPT CONSTRUCTOR CONTAINER */}
              <div className="bg-white dark:bg-[#0f172a] border border-slate-200 dark:border-slate-800 rounded-2xl shadow-sm overflow-hidden flex flex-col">
                <div className="px-6 py-3.5 bg-slate-50 dark:bg-slate-900/30 border-b border-slate-200/60 dark:border-slate-800 flex justify-between items-center">
                  <div className="flex items-center gap-2">
                    
                    {/* DYNAMIC CHIP ICON TAGS ACCENT SYSTEM */}
                    {deploymentLanguage === 'JavaScript' && <div className="w-6 h-6 rounded-md bg-amber-50 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-900/40 flex items-center justify-center text-amber-600 dark:text-amber-400"><Code size={12}/></div>}
                    {deploymentLanguage === 'PHP' && <div className="w-6 h-6 rounded-md bg-purple-50 dark:bg-purple-950/20 border border-purple-200 dark:border-purple-900/40 flex items-center justify-center text-purple-600 dark:text-purple-400"><Globe size={12}/></div>}
                    {deploymentLanguage === 'React' && <div className="w-6 h-6 rounded-md bg-cyan-50 dark:bg-cyan-950/20 border border-cyan-200 dark:border-cyan-900/40 flex items-center justify-center text-cyan-600 dark:text-cyan-400"><Cpu size={12}/></div>}
                    
                    <span className="text-xs font-black uppercase tracking-wide text-slate-500 dark:text-slate-400 font-mono">Copy and Paste integration code</span>
                  </div>
                  <button 
                    onClick={() => copyToClipboard(getDeploymentSnippet(), setCopiedScript)}
                    className="flex items-center gap-1.5 text-xs font-bold text-slate-600 dark:text-slate-300 hover:text-[#714B67] transition-all bg-white dark:bg-slate-900 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-800 shadow-sm active:scale-95 cursor-pointer"
                  >
                    {copiedScript ? (
                      <><Check size={12} className="text-green-500" /> Copied</>
                    ) : (
                      <><Copy size={12} /> Copy Code</>
                    )}
                  </button>
                </div>
                
                <div className="p-4 bg-slate-900 dark:bg-slate-950 font-mono text-xs text-slate-355 dark:text-slate-300 overflow-x-auto whitespace-pre leading-relaxed select-all select-text shadow-inner">
                  {getDeploymentSnippet()}
                </div>
                <div className="p-3.5 bg-slate-50 dark:bg-slate-900/20 border-t border-slate-200/60 dark:border-slate-805 px-6 flex justify-between items-center">
                  
                  {/* ENVIRONMENT CHIP INDICATORS CONTROL INTERFACE */}
                  {deploymentLanguage === 'JavaScript' && (
                    <span className="px-2.5 py-0.5 rounded-md bg-amber-100 dark:bg-amber-950/20 text-amber-800 dark:text-amber-400 border border-amber-200 dark:border-amber-900/40 font-mono text-[9px] uppercase tracking-wider font-bold">
                      🟨 HTML5/Vanilla Engine Mounted
                    </span>
                  )}
                  {deploymentLanguage === 'PHP' && (
                    <span className="px-2.5 py-0.5 rounded-md bg-purple-100 dark:bg-purple-950/20 text-purple-800 dark:text-purple-400 border border-purple-200 dark:border-purple-900/40 font-mono text-[9px] uppercase tracking-wider font-bold">
                      🟪 PHP Blade/Server Webroot Mounted
                    </span>
                  )}
                  {deploymentLanguage === 'React' && (
                    <span className="px-2.5 py-0.5 rounded-md bg-cyan-100 dark:bg-cyan-950/20 text-cyan-800 dark:text-cyan-400 border border-cyan-200 dark:border-cyan-900/40 font-mono text-[9px] uppercase tracking-wider font-bold">
                      🟦 Virtual DOM Virtualization Hook Active
                    </span>
                  )}

                  <div className="flex items-center gap-1.5 font-sans">
                    <span className="text-[10px] font-black uppercase text-slate-400 dark:text-slate-500 tracking-widest font-mono">RUNTIME UUID:</span>
                    <span className="px-2 py-0.5 bg-slate-200/60 dark:bg-slate-900 rounded text-[10px] font-mono font-bold text-slate-600 dark:text-slate-350 select-all border dark:border-slate-800 shadow-sm">{selectedAgentId}</span>
                  </div>
                </div>
              </div>

            </div>
          )}
        </>)}
        </div>
      </main>
    </div>
  );
}
