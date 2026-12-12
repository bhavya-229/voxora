import { showAlert, showSuccess, showError, showWarning, showConfirm } from '../utils/alertHelper';
/**
 * @file Dashboard.jsx
 * @description Central control panel dashboard. Lists all created agents, provides chatbot creation 
 * wizardry (AI and scratch options), displays trial status, and links to simulator channels.
 */
import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { 
  Plus, Search, Bot, LayoutGrid, Workflow, 
  LogOut, Play, Activity, X, Rocket, BarChart2, 
  PieChart, Headphones, Code, Database, Key, Eye,
  User, Settings, Clock, MessageSquare, Phone, BookOpen,
  ShieldAlert, BadgeInfo, List, Trash2, Sparkles
} from "lucide-react";
import API from "../utils/apiClient"; 
import { useFlowStore } from "../store/useFlowStore"; 
import Sidebar from "../components/Sidebar";
import ThemeToggleButton from "../components/ThemeToggleButton";
import ReactMarkdown from "react-markdown";

// Single consistent brand gradient applied to every agent card, regardless
// of agent or framework (FixedFlow vs AgenticFlow look identical).
const AGENT_CARD_GRADIENT = { band: "from-[#714B67] to-[#aa85a1]", avatarRing: "ring-[#714B67]/40", iconBg: "from-[#714B67] to-[#aa85a1]" };

/**
 * Dashboard - Core workspace landing page.
 * Manages fetching of AI agents, subscription trials, modal dialog controls,
 * AI Architect brainstorm chats, profile/billing controls, and dashboard-wide search features.
 */
export default function Dashboard() {
  const navigate = useNavigate();
  const darkMode = useFlowStore((s) => s.darkMode);
  const toggleDarkMode = useFlowStore((s) => s.toggleDarkMode);
  const [agents, setAgents] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [viewMode, setViewMode] = useState(() => localStorage.getItem("agent_view_mode") || "list");

  // Create Agent Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [newAgentName, setNewAgentName] = useState("");
  const [newAgentUseCase, setNewAgentUseCase] = useState("Custom / Create Your Own");
  const [customUseCaseText, setCustomUseCaseText] = useState("");
  const [channelChat, setChannelChat] = useState(true);
  const [channelVoice, setChannelVoice] = useState(false);
  const [newAgentDescription, setNewAgentDescription] = useState("");
  const [wizardStep, setWizardStep] = useState(1);
  const [newAgentFramework, setNewAgentFramework] = useState("fixedflow");
  const [isCreating, setIsCreating] = useState(false);

  // AI Architect Brainstorming States
  const [activeCreationTab, setActiveCreationTab] = useState("scratch");
  const [aiMessages, setAiMessages] = useState([]);
  const [aiInputText, setAiInputText] = useState("");
  const [isGeneratingFlow, setIsGeneratingFlow] = useState(false);

  // Profile Modal Settings States
  const [isProfileModalOpen, setIsProfileModalOpen] = useState(false);
  const [userProfile, setUserProfile] = useState({
    firstName: "",
    lastName: "",
    businessName: "",
    mobileNumber: "",
    category: "",
    country: "",
    createdAt: ""
  });
  const [profileSaving, setProfileSaving] = useState(false);
  const [demoAgent, setDemoAgent] = useState(null);

  /**
   * openCreateModal - Opens the Wizard modal for creating a new agent.
   * Resets wizard stages, text inputs, framework modes, and AI Architect brainstorm states.
   */
  const openCreateModal = () => {
    console.log("Opened Mode Creation");
    setNewAgentName("");
    setNewAgentFramework("fixedflow");
    setNewAgentUseCase("Custom / Create Your Own");
    setCustomUseCaseText("");
    setChannelChat(true);
    setChannelVoice(false);
    setNewAgentDescription("");
    setWizardStep(1);
    setActiveCreationTab("scratch");
    setAiMessages([]);
    setAiInputText("");
    setIsGeneratingFlow(false);
    setIsModalOpen(true);
  };

  useEffect(() => {
    fetchAgents();
    loadProfileContext();
  }, []);

  /**
   * handleLogout - Discards the live authentication session token from local storage
   * and routes the client back to the authentication screen.
   */
  const handleLogout = () => {
    localStorage.removeItem("livepos_token");
    navigate("/auth");
  };

  /**
   * loadProfileContext - Pulls information about the currently logged-in user.
   * Loads user profile attributes and checks for pending invoice actions to redirect to billing page if required.
   */
  const loadProfileContext = async () => {
    try {
      const res = await API.get("/auth/me");
      if (res.data?.success && res.data.user) {
        const u = res.data.user;
        setUserProfile({
          firstName: u.first_name || "",
          lastName: u.last_name || "",
          businessName: u.business_name || "",
          mobileNumber: u.mobile_number || "",
          category: u.category || "",
          country: u.country || "",
          createdAt: u.created_at || "",
          planType: u.plan_type || "free",
          isSubscribed: u.is_subscribed || false
        });

        if (u.plan_type === "paid_pending") {
          localStorage.setItem("pending_payment", "true");
          navigate("/plan", { replace: true });
        } else {
          localStorage.setItem("pending_payment", "false");
        }
      }
    } catch (err) {
      console.error("Profile payload mapping drift exception:", err);
    }
  };

  /**
   * fetchAgents - Performs an API request to load the list of available chatbots.
   * Translates active framework states and formats logs, automatically logging out on authorization expiry.
   */
  const fetchAgents = async () => {
    setIsLoading(true);
    try {
      const res = await API.get("/agents");
      if (Array.isArray(res.data)) {
        setAgents(res.data);
      } else {
        setAgents([]);
      }
    } catch (err) {
      console.error("Failed to fetch agents context pipeline layer:", err);
      if (err.response?.status === 401 || err.response?.status === 403) {
        handleLogout();
      }
      setAgents([]); 
    } finally {
      setIsLoading(false);
    }
  };

  /**
   * handleCreateAgent - Sends a POST request to instantiate a new agent with a defined layout configuration.
   * Supports both Agentic Flow and Fixed Flow builder options, and appends the newly created agent to local list.
   */
  const handleCreateAgent = async () => {
  if (!newAgentName.trim()) return;
  setIsCreating(true);

  const finalUseCase = newAgentUseCase === "Custom / Create Your Own" ? (customUseCaseText || "Custom") : newAgentUseCase;
  const channels = [];
  if (channelChat) channels.push("chat");
  if (channelVoice) channels.push("voice");

  const token = localStorage.getItem("livepos_token");
  try {
    // Axios takes URL as 1st parameter, data payload as 2nd, config (headers) as 3rd
    const res = await API.post("/agents", { 
      name: newAgentName, 
      framework: newAgentFramework,
      useCase: finalUseCase,
      description: newAgentDescription,
      allowedDomains: channels
    }, {
      headers: { 
        Authorization: `Bearer ${token}` 
      }
    });

    if (res.data) {
      setAgents([res.data, ...agents]);
      localStorage.setItem('recently_used_agent_id', res.data.id);
      setIsModalOpen(false);
      setNewAgentName("");
      setNewAgentFramework("agenticflow");
      setNewAgentUseCase("Custom / Create Your Own");
      setCustomUseCaseText("");
      setChannelChat(true);
      setChannelVoice(false);
      setNewAgentDescription("");
      setWizardStep(1);
    }
  } catch (err) {
    console.error("Failed to compile agent node creation parameters:", err);
  } finally {
    setIsCreating(false);
  }
};

/**
 * handleCompileAgent - Finalizes chatbot configuration derived from the AI Architect brainstorm steps.
 * Performs compilation and opens the studio builder canvas for the newly initialized agent structure.
 */
const handleCompileAgent = async () => {
  setIsGeneratingFlow(true);
  const token = localStorage.getItem("livepos_token");
  try {
    const res = await API.post("/ai-architect/compile", { messages: aiMessages }, {
      headers: { Authorization: `Bearer ${token}` }
    });
    if (res.data && res.data.success) {
      setIsModalOpen(false);
      localStorage.setItem('recently_used_agent_id', res.data.agentId);
      fetchAgents();
      if (res.data.framework === 'agenticflow') {
        navigate(`/agenticflow/${res.data.agentId}`);
      } else {
        navigate(`/fixedflow/${res.data.agentId}`);
      }
      if (res.data.hasKnowledgeBase) {
        setTimeout(() => {
          showAlert("🪄 Your AI Agent uses a Knowledge Base! Don't forget to upload reference documents (like company FAQs, policy PDFs, or product manuals) in the 'Knowledge Base' tab of the flow builder. This gives your agent the specific information it needs to answer user questions accurately.");
        }, 500);
      }
    }
  } catch (err) {
    console.error("Compilation error:", err);
    showError("Failed to compile chatbot configuration. Please review requirements and try again.");
  } finally {
    setIsGeneratingFlow(false);
  }
};

/**
 * handleSendAiMessage - Appends user messages in the AI Architect brainstorming modal.
 * Connects directly to the AI Architect assistant service to draft custom flow topologies before compilation.
 */
const handleSendAiMessage = async (e) => {
  e.preventDefault();
  if (!aiInputText.trim() || isGeneratingFlow) return;
  const text = aiInputText.trim();
  setAiInputText("");
  
  const newMessages = [...aiMessages, { role: "user", content: text }];
  setAiMessages(newMessages);
  setIsGeneratingFlow(true);

  const lastMsg = aiMessages[aiMessages.length - 1];
  const isCreationReady = lastMsg && lastMsg.role === 'assistant' && lastMsg.content.includes("I am fine with creation");
  const isUserConfirming = /yes|good|okay|ok|create|go ahead|proceed|fine/i.test(text);

  const token = localStorage.getItem("livepos_token");
  
  if (isCreationReady && isUserConfirming) {
    try {
      const res = await API.post("/ai-architect/compile", { messages: newMessages }, {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (res.data && res.data.success) {
        setIsModalOpen(false);
        fetchAgents();
        if (res.data.framework === 'agenticflow') {
          navigate(`/agenticflow/${res.data.agentId}`);
        } else {
          navigate(`/fixedflow/${res.data.agentId}`);
        }
        if (res.data.hasKnowledgeBase) {
          setTimeout(() => {
            showAlert("🪄 Your AI Agent uses a Knowledge Base! Don't forget to upload reference documents (like company FAQs, policy PDFs, or product manuals) in the 'Knowledge Base' tab of the flow builder. This gives your agent the specific information it needs to answer user questions accurately.");
          }, 500);
        }
        return;
      }
    } catch (err) {
      console.error("Compilation error during text confirm:", err);
    }
  }

  try {
    const res = await API.post("/ai-architect/brainstorm", { messages: newMessages }, {
      headers: { Authorization: `Bearer ${token}` }
    });
    if (res.data) {
      setAiMessages(prev => [...prev, { role: "assistant", content: res.data.response }]);
    }
  } catch (err) {
    console.error("Failed brainstorming message transmission:", err);
    setAiMessages(prev => [...prev, { role: "assistant", content: "Sorry, I had an error communicating with the brainstorm service. Please try again." }]);
  } finally {
    setIsGeneratingFlow(false);
  }
};
  
  /**
   * handleDeleteAgent - Issues a DELETE query targeting the unique ID of the selected agent.
   * Pulls the deleted agent from local state arrays immediately after validation checks pass.
   */
  const handleDeleteAgent = async (agentId) => {
  if (!(await showConfirm("Are you sure you want to delete this agent? This cannot be undone.")).isConfirmed) return;
  
  const token = localStorage.getItem("livepos_token");
  try {
    const res = await API.delete(`/agents/${agentId}`, {
      headers: { Authorization: `Bearer ${token}` }
    });

    // 💡 FIX: Axios uses res.status. 200–299 indicates a successful deletion.
    if (res.status >= 200 && res.status < 300) {
      setAgents(agents.filter(a => a.id !== agentId));
    } else {
      console.error("Failed to delete agent. Server responded with:", res);
    }
  } catch (err) {
    console.error("Delete agent error", err);
  }
};

  /**
   * handleSaveProfileSettings - Saves updated contact details and business categories.
   * Transmits contact data fields to the profile service backend endpoint.
   */
  const handleSaveProfileSettings = async (e) => {
    e.preventDefault();
    setProfileSaving(true);
    try {
      await API.put("/auth/profile", {
        first_name: userProfile.firstName,
        last_name: userProfile.lastName,
        business_name: userProfile.businessName,
        mobile_number: userProfile.mobileNumber,
        category: userProfile.category,
        country: userProfile.country
      });
      showAlert("Profile records deployed smoothly to live table registers!");
      setIsProfileModalOpen(false);
    } catch (err) {
      showError(err.response?.data?.error || "Failed to commit modifications.");
    } finally {
      setProfileSaving(false);
    }
  };

  const filteredAgents = agents.filter(a => 
    a.name?.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const sortedAgents = [...filteredAgents].sort((a, b) => {
    const timeA = new Date(a.updated_at || a.created_at).getTime();
    const timeB = new Date(b.updated_at || b.created_at).getTime();
    return timeB - timeA;
  });

  const recentlyUsedAgent = (() => {
    const localId = localStorage.getItem('recently_used_agent_id');
    if (localId) {
      const match = sortedAgents.find(a => String(a.id) === String(localId));
      if (match) return match;
    }
    return sortedAgents[0];
  })();

  const trialTotalDays = 14;
  let trialRemainingDays = 14;
  if (userProfile.createdAt) {
    const createdDate = new Date(userProfile.createdAt);
    const expiryDate = new Date(createdDate.getTime() + trialTotalDays * 24 * 60 * 60 * 1000);
    const now = new Date();
    const diffTime = expiryDate.getTime() - now.getTime();
    const diffDays = Math.ceil(diffTime / (24 * 60 * 60 * 1000));
    trialRemainingDays = Math.max(0, diffDays);
  }
  const isTrialExpired = trialRemainingDays <= 0 && (!userProfile.planType || userProfile.planType === "free" || userProfile.planType === "sandbox trial") && !userProfile.isSubscribed;
  const showTrialBanner = !isTrialExpired && (!userProfile.planType || userProfile.planType === "free" || userProfile.planType === "sandbox trial") && !userProfile.isSubscribed;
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
      <Sidebar activeMenu="dashboard" />

      {/* ── MAIN CONTENT AREA ── */}
      <main className="flex-1 overflow-y-auto p-6 md:p-8 bg-[#f8fafc] dark:bg-[#090d16] text-slate-800 dark:text-slate-100">
        <div className="max-w-7xl mx-auto space-y-8">
          
          {/* HEADER */}
          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
            <div>
              <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white flex items-center gap-3">
                <Bot className="text-[#714B67] dark:text-[#a86898]" size={28} />
                AI Agent Matrix Panel
              </h1>
              <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
                Build, orchestrate, and manage your AI voice and chat agents.
              </p>
            </div>

            <div className="flex items-center flex-wrap gap-3">
              {showTrialBanner && (
                <div 
                  onClick={() => navigate("/plan")}
                  className="flex items-center gap-2 px-4 py-2 bg-[#714B67]/10 border border-[#714B67]/20 text-[#714B67] dark:text-[#a86898] rounded-xl text-xs font-black uppercase tracking-wider select-none cursor-pointer transition-all hover:bg-[#714B67]/20 shadow-2xs"
                  title="Click to view subscription plans & billing"
                >
                  <Clock size={14} className="text-[#714B67] dark:text-[#a86898] shrink-0 animate-pulse" />
                  <span>{trialRemainingDays} {trialRemainingDays === 1 ? "day" : "days"} left in trial</span>
                </div>
              )}

              <div className="relative">
                <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 dark:text-slate-500" />
                <input 
                  type="text" 
                  placeholder="Search AI Agent" 
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-9 pr-4 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-sm font-medium text-slate-700 dark:text-slate-200 focus:outline-none focus:border-[#714B67] transition-all w-52 md:w-60 shadow-2xs"
                />
              </div>

              <div className="flex bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-0.5 rounded-xl">
                <button 
                  type="button"
                  onClick={() => { setViewMode('list'); localStorage.setItem('agent_view_mode', 'list'); }} 
                  className={`p-2 rounded-lg transition-all ${viewMode === 'list' ? 'bg-[#714B67] text-white shadow-xs' : 'text-slate-400 hover:text-slate-600 dark:hover:text-slate-200'} cursor-pointer`}
                  title="List View"
                >
                  <List size={15} />
                </button>
                <button 
                  type="button"
                  onClick={() => { setViewMode('grid'); localStorage.setItem('agent_view_mode', 'grid'); }} 
                  className={`p-2 rounded-lg transition-all ${viewMode === 'grid' ? 'bg-[#714B67] text-white shadow-xs' : 'text-slate-400 hover:text-slate-600 dark:hover:text-slate-200'} cursor-pointer`}
                  title="Grid View"
                >
                  <LayoutGrid size={15} />
                </button>
              </div>

              <button 
                type="button"
                onClick={() => openCreateModal()} 
                className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[#714B67] hover:bg-[#5a3b52] text-white font-semibold text-sm shadow-md shadow-[#714B67]/20 transition-all cursor-pointer shrink-0"
              >
                <Plus size={18} />
                AI Agent
              </button>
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
                <h2 className="text-xl font-black text-slate-855 dark:text-white tracking-tight">Your 14-day free trial has expired!</h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 font-medium max-w-md mx-auto leading-relaxed">
                  Your workspace is currently locked because your trial period has ended. To resume creating and editing chatbots, accessing LLM providers, and running chat simulator panels, please upgrade your subscription plan.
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
          ) : (
            <>
              {trialRemainingDays <= 3 && showTrialBanner && (
                <div className="mb-6 bg-gradient-to-r from-amber-500/10 via-orange-500/5 to-transparent rounded-2xl border border-amber-500/30 p-4 shadow-sm flex items-center justify-between gap-4 animate-pulse relative overflow-hidden">
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-lg bg-amber-500 text-white flex items-center justify-center shadow-lg shadow-amber-500/20 shrink-0">
                      <ShieldAlert size={16} />
                    </div>
                    <div>
                      <h4 className="text-xs font-black text-slate-855 dark:text-white tracking-tight">
                        Subscription Free Trial Expiring Soon!
                      </h4>
                      <p className="text-[10px] text-slate-400 dark:text-slate-500 font-bold uppercase tracking-wider">
                        Only {trialRemainingDays} days remain in your trial period. Upgrade your plan to prevent system lockout.
                      </p>
                    </div>
                  </div>
                  <button 
                    onClick={() => navigate("/plan")}
                    className="px-4 py-2 bg-amber-500 hover:bg-amber-600 text-white rounded-lg font-black text-[10px] uppercase tracking-wider shadow-sm transition-all cursor-pointer shrink-0"
                  >
                    Upgrade Plan
                  </button>
                </div>
              )}
          {isLoading ? (
            <div className="flex flex-col items-center justify-center py-20 text-slate-400 dark:text-slate-500">
              <Activity size={32} className="animate-pulse text-[#714B67] mb-4" />
              <p className="text-xs font-bold uppercase tracking-widest">Loading Agents...</p>
            </div>
          ) : sortedAgents.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-32 bg-white dark:bg-[#0f172a] border border-dashed border-slate-300 dark:border-slate-850 rounded-2xl shadow-sm">
              <Bot size={48} className="text-slate-300 dark:text-slate-600 mb-4" />
              <h3 className="text-lg font-bold text-slate-700 dark:text-slate-300 mb-2">No Agents Found</h3>
              <p className="text-sm text-slate-500 dark:text-slate-400 mb-6">Create your first AI Agent to get started.</p>
              <button onClick={() => openCreateModal()} className="bg-[#714B67] text-white px-6 py-2.5 rounded-lg font-bold shadow-sm hover:bg-[#56354e] transition-colors cursor-pointer">
                + AI Agent
              </button>
            </div>
          ) : (
               <>
              {viewMode === "grid" ? (
                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-5 animate-in fade-in duration-200">
                  {sortedAgents.map(agent => (
                    <div key={agent.id} className="bg-white dark:bg-[#0f172a] text-slate-800 dark:text-slate-200 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-sm transition-all duration-300 ease-out flex flex-col relative overflow-hidden group hover:scale-[1.02] hover:-translate-y-1 hover:border-slate-800 dark:hover:border-slate-300 hover:shadow-xl dark:hover:shadow-[0_20px_40px_rgba(0,0,0,0.65)]">
                      <div className="absolute top-0 left-0 right-0 h-24 opacity-5 bg-white"></div>
                      
                      {/* Top Left: Framework Badge */}
                      <span className={`absolute top-3 left-3 z-20 text-[9px] font-black uppercase border px-2 py-0.5 rounded-md tracking-wider ${agent.framework === 'fixedflow' ? 'bg-purple-50 dark:bg-purple-950/30 text-purple-600 dark:text-purple-400 border-purple-250 dark:border-purple-800/80' : 'bg-emerald-50 dark:bg-emerald-950/30 text-emerald-600 dark:text-emerald-400 border-emerald-250 dark:border-emerald-800/80'}`}>
                        {agent.framework === 'fixedflow' ? 'Fixed Flow' : 'Agentic Flow'}
                      </span>

                      {/* Top Right: Badges & Actions */}
                      <div className="absolute top-3 right-3 z-20 flex items-center gap-1.5">
                        {agent.is_empty && (
                          <span className="px-2 py-0.5 bg-[#714B67] text-white text-[9px] font-black uppercase tracking-wider rounded-md shadow-sm">
                            Empty Canvas
                          </span>
                        )}
                        <button onClick={() => handleDeleteAgent(agent.id)} className="text-slate-400 hover:text-rose-600 dark:text-slate-500 dark:hover:text-rose-400 opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer" title="Delete Agent">
                          <X size={18} />
                        </button>
                      </div>
                      
                      <div className="relative z-10 flex flex-col items-center mb-4 pt-2 mt-4">
                        <div className={`w-14 h-14 rounded-full border flex items-center justify-center mb-3 transition-colors ${agent.framework === 'fixedflow' ? 'bg-purple-50 dark:bg-purple-950/20 border-purple-100 dark:border-purple-900/50 text-purple-600 dark:text-purple-400' : 'bg-emerald-50 dark:bg-emerald-950/20 border-emerald-100 dark:border-emerald-900/50 text-emerald-600 dark:text-emerald-400'}`}>
                          <img src="/voxora_favicon.png" alt="Voxora" className="w-7 h-7 object-contain" />
                        </div>
                        <h3 className="text-[15px] font-bold text-slate-800 dark:text-white text-center w-full truncate px-2">{agent.name}</h3>
                      </div>

                      <div className="relative z-10 grid grid-cols-3 gap-2 mb-4">
                        <button 
                          onClick={() => {
                            localStorage.setItem('recently_used_agent_id', agent.id);
                            navigate(agent.framework === 'fixedflow' ? `/fixedflow/${agent.id}` : `/agenticflow/${agent.id}`);
                          }}
                          className="flex flex-col items-center justify-center gap-1.5 py-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-850 hover:bg-slate-100 dark:hover:bg-slate-800 hover:border-slate-300 dark:hover:border-slate-700 text-slate-700 dark:text-slate-300 rounded-xl shadow-sm transition-all cursor-pointer"
                          title="Canvas Builder"
                        >
                          <Settings size={14} className="text-slate-500 dark:text-slate-400"/>
                          <span className="text-[10px] font-black uppercase tracking-wider">Canvas</span>
                        </button>
                        
                        <button 
                          onClick={() => {
                            if (agent.is_empty) return;
                            localStorage.setItem('recently_used_agent_id', agent.id);
                            navigate(`/demo/${agent.id}?mode=chat`);
                          }}
                          disabled={agent.is_empty}
                          className={`flex flex-col items-center justify-center gap-1.5 py-2 border rounded-xl shadow-sm transition-all ${
                            agent.is_empty 
                              ? 'bg-slate-50 dark:bg-slate-900/40 border-slate-100 dark:border-slate-850/50 text-slate-350 dark:text-slate-600 cursor-not-allowed'
                              : 'bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-855 hover:bg-slate-100 dark:hover:bg-slate-800 hover:border-slate-300 dark:hover:border-slate-700 text-slate-700 dark:text-slate-300 cursor-pointer'
                          }`}
                          title={agent.is_empty ? "Add nodes in Canvas to launch chat" : "Launch Chat"}
                        >
                          <MessageSquare size={14} className={agent.is_empty ? 'text-slate-300 dark:text-slate-600' : 'text-slate-500 dark:text-slate-400'}/>
                          <span className="text-[10px] font-black uppercase tracking-wider">Chat</span>
                        </button>

                        <button 
                          onClick={() => {
                            if (agent.is_empty) return;
                            localStorage.setItem('recently_used_agent_id', agent.id);
                            navigate(`/demo/${agent.id}?mode=voice`);
                          }}
                          disabled={agent.is_empty}
                          className={`flex flex-col items-center justify-center gap-1.5 py-2 border rounded-xl shadow-sm transition-all ${
                            agent.is_empty 
                              ? 'bg-slate-50 dark:bg-slate-900/40 border-slate-100 dark:border-slate-850/50 text-slate-350 dark:text-slate-600 cursor-not-allowed'
                              : 'bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-855 hover:bg-slate-100 dark:hover:bg-slate-800 hover:border-slate-300 dark:hover:border-slate-700 text-slate-700 dark:text-slate-300 cursor-pointer'
                          }`}
                          title={agent.is_empty ? "Add nodes in Canvas to launch call" : "Launch Voice Call"}
                        >
                          <Phone size={14} className={agent.is_empty ? 'text-slate-300 dark:text-slate-600' : 'text-slate-500 dark:text-slate-400'}/>
                          <span className="text-[10px] font-black uppercase tracking-wider">Call</span>
                        </button>
                      </div>

                      <div className="relative z-10 flex items-center justify-between mt-auto pt-4 border-t border-slate-100 dark:border-slate-850">
                        <span className="text-[11px] font-medium text-slate-400 dark:text-slate-500">
                          Created on {new Date(agent.created_at || Date.now()).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
                        </span>
                        {recentlyUsedAgent && String(recentlyUsedAgent.id) === String(agent.id) && (
                          <span className="px-2 py-0.5 bg-[#714B67]/10 text-[#714B67] dark:bg-[#714B67]/20 dark:text-[#f3ebf0] text-[9px] font-black uppercase tracking-wider rounded-md">
                            Recently Used
                          </span>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="space-y-3.5 animate-in fade-in duration-200">
                  {sortedAgents.map(agent => (
                    <div key={agent.id} className="bg-white dark:bg-[#0f172a] text-slate-800 dark:text-slate-200 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 shadow-sm transition-all duration-300 ease-out flex flex-col md:flex-row md:items-center justify-between gap-4 group relative overflow-hidden hover:scale-[1.01] hover:-translate-y-0.5 hover:border-slate-800 dark:hover:border-slate-300 hover:shadow-xl dark:hover:shadow-[0_20px_40px_rgba(0,0,0,0.65)]">
                      <div className={`absolute left-0 top-0 bottom-0 w-1.5 ${agent.framework === 'fixedflow' ? 'bg-purple-400' : 'bg-emerald-400'}`}></div>
                      
                      <div className="flex items-center gap-4 pl-2 flex-1 min-w-0">
                        <div className={`w-12 h-12 rounded-full border flex items-center justify-center shrink-0 transition-colors ${agent.framework === 'fixedflow' ? 'bg-purple-50 dark:bg-purple-950/20 border-purple-100 dark:border-purple-900/50 text-purple-600 dark:text-purple-400' : 'bg-emerald-50 dark:bg-emerald-950/20 border-emerald-100 dark:border-emerald-900/50 text-emerald-600 dark:text-emerald-400'}`}>
                          <img src="/voxora_favicon.png" alt="Voxora" className="w-6 h-6 object-contain" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2 flex-wrap">
                            <h3 className="text-sm font-bold text-slate-800 dark:text-white truncate">{agent.name}</h3>
                            <span className={`text-[9px] font-black uppercase border px-2 py-0.5 rounded-md tracking-wider ${agent.framework === 'fixedflow' ? 'bg-purple-50 dark:bg-purple-950/30 text-purple-600 dark:text-purple-400 border-purple-205 dark:border-purple-800/80' : 'bg-emerald-50 dark:bg-emerald-950/30 text-emerald-600 dark:text-emerald-400 border-emerald-205 dark:border-emerald-800/80'}`}>
                              {agent.framework === 'fixedflow' ? 'Fixed Flow' : 'Agentic Flow'}
                            </span>
                            {recentlyUsedAgent && String(recentlyUsedAgent.id) === String(agent.id) && (
                              <span className="px-2 py-0.5 bg-[#714B67]/10 text-[#714B67] dark:bg-[#714B67]/20 dark:text-[#f3ebf0] text-[9px] font-black uppercase tracking-wider rounded-md">
                                Recently Used
                              </span>
                            )}
                            {agent.is_empty && (
                              <span className="px-2 py-0.5 bg-[#714B67] text-white text-[9px] font-black uppercase tracking-wider rounded-md shadow-sm">
                                Empty Canvas
                              </span>
                            )}
                          </div>
                          {agent.description && (
                            <p className="text-xs text-slate-500 dark:text-slate-400 truncate mt-1 max-w-xl font-medium">
                              {agent.description}
                            </p>
                          )}
                        </div>
                      </div>
 
                      <div className="flex items-center gap-6 shrink-0 text-slate-500 dark:text-slate-400 text-xs font-semibold">
                        <div className="flex flex-col">
                          <span className="text-[10px] uppercase text-slate-400 dark:text-slate-500 font-bold tracking-wider">Created</span>
                          <span className="text-slate-655 dark:text-slate-300">{new Date(agent.created_at || Date.now()).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}</span>
                        </div>
                      </div>
 
                      <div className="flex items-center gap-2 shrink-0">
                        <button 
                          onClick={() => {
                            localStorage.setItem('recently_used_agent_id', agent.id);
                            navigate(agent.framework === 'fixedflow' ? `/fixedflow/${agent.id}` : `/agenticflow/${agent.id}`);
                          }}
                          className="flex items-center gap-1.5 px-3.5 py-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-850 hover:bg-slate-100 dark:hover:bg-slate-800 hover:border-slate-300 dark:hover:border-slate-700 text-slate-700 dark:text-slate-300 rounded-xl shadow-sm transition-all text-xs font-black uppercase tracking-wider cursor-pointer"
                          title="Canvas Builder"
                        >
                          <Settings size={13} className="text-slate-550 dark:text-slate-400"/>
                          <span>Canvas</span>
                        </button>
                        
                        <button 
                          onClick={() => {
                            if (agent.is_empty) return;
                            localStorage.setItem('recently_used_agent_id', agent.id);
                            navigate(`/demo/${agent.id}?mode=chat`);
                          }}
                          disabled={agent.is_empty}
                          className={`flex items-center gap-1.5 px-3.5 py-2 border rounded-xl shadow-sm transition-all text-xs font-black uppercase tracking-wider ${
                            agent.is_empty 
                              ? 'bg-slate-50 dark:bg-slate-900/40 border-slate-100 dark:border-slate-850/50 text-slate-350 dark:text-slate-600 cursor-not-allowed'
                              : 'bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-850 hover:bg-slate-100 dark:hover:bg-slate-800 hover:border-slate-300 dark:hover:border-slate-700 text-slate-700 dark:text-slate-300 cursor-pointer'
                          }`}
                          title={agent.is_empty ? "Add nodes in Canvas to launch chat" : "Launch Chat"}
                        >
                          <MessageSquare size={13} className={agent.is_empty ? 'text-slate-300 dark:text-slate-600' : 'text-slate-500 dark:text-slate-400'}/>
                          <span>Chat</span>
                        </button>
 
                        <button 
                          onClick={() => {
                            if (agent.is_empty) return;
                            localStorage.setItem('recently_used_agent_id', agent.id);
                            navigate(`/demo/${agent.id}?mode=voice`);
                          }}
                          disabled={agent.is_empty}
                          className={`flex items-center gap-1.5 px-3.5 py-2 border rounded-xl shadow-sm transition-all text-xs font-black uppercase tracking-wider ${
                            agent.is_empty 
                              ? 'bg-slate-50 dark:bg-slate-900/40 border-slate-100 dark:border-slate-855/50 text-slate-350 dark:text-slate-600 cursor-not-allowed'
                              : 'bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-850 hover:bg-slate-100 dark:hover:bg-slate-800 hover:border-slate-300 dark:hover:border-slate-700 text-slate-700 dark:text-slate-300 cursor-pointer'
                          }`}
                          title={agent.is_empty ? "Add nodes in Canvas to launch call" : "Launch Voice Call"}
                        >
                          <Phone size={13} className={agent.is_empty ? 'text-slate-300 dark:text-slate-600' : 'text-slate-500 dark:text-slate-400'}/>
                          <span>Call</span>
                        </button>
 
                        <button 
                          onClick={() => handleDeleteAgent(agent.id)} 
                          className="p-2 text-slate-400 dark:text-slate-500 hover:text-rose-600 dark:hover:text-rose-450 transition-colors cursor-pointer" 
                          title="Delete Agent"
                        >
                          <Trash2 size={16} />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
              
              <div className="mt-6 flex items-center justify-between text-xs font-semibold text-slate-500 dark:text-slate-400">
                <span>Enterprise Framework Tracker</span>
                <span>Total Structure Capacity: {agents.length} Active Node Modules</span>
              </div>
            </>
          )}
          </>)}
        </div>
      </main>

      {/* CREATE AGENT MODAL */}
      {isModalOpen && (
        <div className="fixed inset-0 bg-slate-900/40 dark:bg-slate-950/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-[#ffffff] dark:bg-[#0f172a] rounded-2xl border dark:border-slate-850 shadow-2xl w-full max-w-3xl overflow-hidden transition-all duration-300">
            {/* Header & Step Tracker */}
            <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between bg-slate-50/50 dark:bg-slate-900/20">
              <div>
                <h2 className="text-base font-bold text-slate-800 dark:text-white">Create AI Agent</h2>
                {activeCreationTab === "scratch" ? (
                  <p className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-widest mt-0.5">Step {wizardStep} of 2</p>
                ) : (
                  <p className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-widest mt-0.5">AI Architect Brainstorming</p>
                )}
              </div>
              <button onClick={() => setIsModalOpen(false)} className="text-slate-400 hover:text-slate-600 dark:text-slate-500 dark:hover:text-slate-300 transition-colors cursor-pointer">
                <X size={20} />
              </button>
            </div>

            {/* Tabs Navigation Header */}
            <div className="flex border-b border-slate-100 dark:border-slate-800">
              <button
                onClick={() => setActiveCreationTab("scratch")}
                className={`flex-1 py-3 text-xs font-bold uppercase tracking-wider text-center transition-all border-b-2 ${
                  activeCreationTab === "scratch"
                    ? "border-[#714B67] text-[#714B67]"
                    : "border-transparent text-slate-400 dark:text-slate-500 hover:text-slate-600 dark:hover:text-slate-400"
                }`}
              >
                Start from Scratch
              </button>
              <button
                onClick={() => {
                  setActiveCreationTab("ai");
                  if (aiMessages.length === 0) {
                    setAiMessages([
                      { 
                        role: "assistant", 
                        content: "Hello! I am your AI Architect. Let's design a production-grade chatbot structure for you today! 🤖\n\nI will help you choose and configure the best architecture:\n• **Fixed Flow** (strict, step-by-step form collection, keyword-driven rule paths)\n• **Agentic Flow** (LLM-powered conversational flow, open-ended dialog with knowledge bases, dynamic routing)\n\nTell me: What kind of agent would you like to create? (e.g., 'A strict lead-gen bot collecting contact info' or 'An open-ended support assistant for hotel questions')"
                      }
                    ]);
                  }
                }}
                className={`flex-1 py-3 text-xs font-bold uppercase tracking-wider text-center transition-all border-b-2 flex items-center justify-center gap-1.5 ${
                  activeCreationTab === "ai"
                    ? "border-[#714B67] text-[#714B67]"
                    : "border-transparent text-slate-400 dark:text-slate-500 hover:text-slate-600 dark:hover:text-slate-400"
                }`}
              >
                <span>Generate with AI</span>
                <span>🪄</span>
              </button>
            </div>

            {activeCreationTab === "scratch" ? (
              <>
                {/* Step Progress Bar */}
                <div className="w-full bg-slate-100 dark:bg-slate-800 h-1">
                  <div 
                    className="bg-[#714B67] h-1 transition-all duration-300"
                    style={{ width: wizardStep === 1 ? '50%' : '100%' }}
                  ></div>
                </div>
                
                <div className="p-6 space-y-6">
                  {wizardStep === 1 ? (
                    /* ── STEP 1: BASIC INFORMATION ── */
                    <div className="space-y-4">
                      <div>
                        <label className="text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5 block uppercase tracking-wide">Agent Name <span className="text-[#714B67]">*</span></label>
                        <input 
                          type="text" 
                          autoFocus
                          placeholder="e.g. Restaurant Reservation Assistant" 
                          value={newAgentName}
                          onChange={(e) => setNewAgentName(e.target.value)}
                          className="w-full bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-800 rounded-xl px-4 py-2.5 text-sm font-medium text-slate-700 dark:text-slate-200 focus:border-[#714B67] focus:ring-1 focus:ring-[#714B67] outline-none transition-all"
                        />
                      </div>
                      <div>
                        <label className="text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5 block uppercase tracking-wide">Use Case <span className="text-[#714B67]">*</span></label>
                        <select 
                          value={newAgentUseCase}
                          onChange={(e) => setNewAgentUseCase(e.target.value)}
                          className="w-full bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-800 rounded-xl px-4 py-2.5 text-sm font-semibold text-slate-700 dark:text-slate-200 focus:border-[#714B67] focus:ring-1 focus:ring-[#714B67] outline-none transition-all appearance-none cursor-pointer"
                        >
                          <option value="Custom / Create Your Own" className="dark:bg-slate-900">Custom / Create Your Own</option>
                          <option value="Insurance" className="dark:bg-slate-900">Insurance</option>
                          <option value="Banking" className="dark:bg-slate-900">Banking</option>
                          <option value="Healthcare" className="dark:bg-slate-900">Healthcare</option>
                          <option value="E-Commerce" className="dark:bg-slate-900">E-Commerce</option>
                          <option value="Customer Support" className="dark:bg-slate-900">Customer Support</option>
                        </select>
                        {newAgentUseCase === "Custom / Create Your Own" && (
                          <div className="mt-2 animate-in fade-in duration-200">
                            <label className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider block mb-1">Custom Use Case Title</label>
                            <input 
                              type="text" 
                              placeholder="e.g. Lead Qualification" 
                              value={customUseCaseText}
                              onChange={(e) => setCustomUseCaseText(e.target.value)}
                              className="w-full bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-800 rounded-xl px-4 py-2.5 text-sm font-semibold text-slate-700 dark:text-slate-200 focus:border-[#714B67] focus:ring-1 focus:ring-[#714B67] outline-none transition-all"
                            />
                          </div>
                        )}
                      </div>

                      <div>
                        <label className="text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5 block uppercase tracking-wide">Description</label>
                        <textarea 
                          rows={3}
                          placeholder="Describe what this AI agent will do..." 
                          value={newAgentDescription}
                          onChange={(e) => setNewAgentDescription(e.target.value)}
                          className="w-full bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-800 rounded-xl px-4 py-2.5 text-sm font-medium text-slate-700 dark:text-slate-200 focus:border-[#714B67] focus:ring-1 focus:ring-[#714B67] outline-none transition-all resize-none"
                        />
                      </div>
                      
                      <div className="pt-2 flex justify-end">
                        <button 
                          onClick={() => setWizardStep(2)}
                          disabled={!newAgentName.trim()}
                          className="px-6 py-2.5 bg-[#714B67] text-white rounded-xl font-bold text-sm shadow-sm hover:bg-[#56354e] disabled:opacity-50 transition-all cursor-pointer"
                        >
                          Next
                        </button>
                      </div>
                    </div>
                  ) : (
                    /* ── STEP 2: PLAN USAGE & ARCHITECTURE ── */
                    <div className="space-y-5">
                      <div>
                        <label className="text-xs font-bold text-slate-400 dark:text-slate-500 mb-2 block uppercase tracking-wider">Conversational AI Channels</label>
                        
                        {/* Channel Selection Layout */}
                        <div className="space-y-3">
                          {/* Chat AI Agent Card */}
                          <div 
                            onClick={() => {
                              if (channelChat && !channelVoice) return;
                              setChannelChat(!channelChat);
                            }}
                            className={`cursor-pointer border rounded-xl p-4 transition-all flex items-center gap-3 ${channelChat ? 'border-[#714B67] bg-[#f3ebf0]/20 dark:bg-[#56354e]/10' : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-slate-300 dark:hover:border-slate-700'}`}
                          >
                            <div className={`w-8 h-8 rounded-lg flex items-center justify-center ${channelChat ? 'bg-[#f3ebf0] dark:bg-[#56354e]/30 text-[#714B67]' : 'bg-slate-100 dark:bg-slate-800 text-slate-400 dark:text-slate-500'}`}>
                              <Bot size={18} />
                            </div>
                            <div className="text-left">
                              <p className="text-xs font-bold text-slate-800 dark:text-slate-200">Chat AI Agent</p>
                              <p className="text-[10px] text-slate-400 dark:text-slate-500 font-medium">Deploy web chatbot integrations & AI conversations</p>
                            </div>
                            <div className={`ml-auto w-4 h-4 rounded-full border flex items-center justify-center ${channelChat ? 'border-[#714B67] bg-[#714B67]' : 'border-slate-300 dark:border-slate-750 bg-white dark:bg-slate-900'}`}>
                              {channelChat && <div className="w-1.5 h-1.5 rounded-full bg-white" />}
                            </div>
                          </div>

                          {/* Voice AI Agent Card */}
                          <div 
                            onClick={() => {
                              if (channelVoice && !channelChat) return;
                              setChannelVoice(!channelVoice);
                            }}
                            className={`cursor-pointer border rounded-xl p-4 transition-all flex items-center gap-3 ${channelVoice ? 'border-[#714B67] bg-[#f3ebf0]/20 dark:bg-[#56354e]/10' : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-slate-300 dark:hover:border-slate-700'}`}
                          >
                            <div className={`w-8 h-8 rounded-lg flex items-center justify-center ${channelVoice ? 'bg-[#f3ebf0] dark:bg-[#56354e]/30 text-[#714B67]' : 'bg-slate-100 dark:bg-slate-800 text-slate-400 dark:text-slate-500'}`}>
                              <Headphones size={18} />
                            </div>
                            <div className="text-left">
                              <p className="text-xs font-bold text-slate-800 dark:text-slate-200">Voice AI Agent</p>
                              <p className="text-[10px] text-slate-400 dark:text-slate-500 font-medium">Configure telephone networks, SIP trunks, & voice integrations</p>
                            </div>
                            <div className={`ml-auto w-4 h-4 rounded-full border flex items-center justify-center ${channelVoice ? 'border-[#714B67] bg-[#714B67]' : 'border-slate-300 dark:border-slate-750 bg-white dark:bg-slate-900'}`}>
                              {channelVoice && <div className="w-1.5 h-1.5 rounded-full bg-white" />}
                            </div>
                          </div>
                        </div>
                      </div>

                      <div>
                        <label className="text-xs font-bold text-slate-700 dark:text-slate-300 mb-2 block uppercase tracking-wide">Underlying Flow Architecture</label>
                        <div className="grid grid-cols-2 gap-3">
                          <div 
                            onClick={() => setNewAgentFramework('agenticflow')}
                            className={`cursor-pointer border-2 rounded-xl p-4 flex flex-col items-center text-center transition-all ${newAgentFramework === 'agenticflow' ? 'border-[#714B67] bg-[#f3ebf0]/50 dark:bg-[#56354e]/10' : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-slate-300 dark:hover:border-slate-700'}`}
                          >
                            <Workflow size={24} className={newAgentFramework === 'agenticflow' ? 'text-[#714B67] mb-2' : 'text-slate-400 dark:text-slate-500 mb-2'} />
                            <span className={`text-xs font-bold uppercase tracking-wider ${newAgentFramework === 'agenticflow' ? 'text-[#714B67]' : 'text-slate-600 dark:text-slate-400'}`}>Agentic Flow</span>
                            <p className="text-[9px] text-slate-400 dark:text-slate-500 mt-1 font-medium leading-relaxed">Flexible node-based state machine with Groq LLM</p>
                          </div>

                          <div 
                            onClick={() => setNewAgentFramework('fixedflow')}
                            className={`cursor-pointer border-2 rounded-xl p-4 flex flex-col items-center text-center transition-all ${newAgentFramework === 'fixedflow' ? 'border-[#714B67] bg-[#f3ebf0]/50 dark:bg-[#56354e]/10' : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-slate-300 dark:hover:border-slate-700'}`}
                          >
                            <LayoutGrid size={24} className={newAgentFramework === 'fixedflow' ? 'text-[#714B67] mb-2' : 'text-slate-400 dark:text-slate-500 mb-2'} />
                            <span className={`text-xs font-bold uppercase tracking-wider ${newAgentFramework === 'fixedflow' ? 'text-[#714B67]' : 'text-slate-600 dark:text-slate-400'}`}>Fixed Flow</span>
                            <p className="text-[9px] text-slate-400 dark:text-slate-500 mt-1 font-medium leading-relaxed">Structured rule-based sequences and branching forms</p>
                          </div>
                        </div>
                      </div>

                      <div className="pt-2 flex justify-between gap-3">
                        <button 
                          onClick={() => setWizardStep(1)}
                          className="px-5 py-2.5 bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-xl font-bold text-sm transition-all cursor-pointer"
                        >
                          Back
                        </button>
                        
                        <button 
                          onClick={handleCreateAgent}
                          disabled={isCreating || !newAgentName.trim()}
                          className="px-6 py-2.5 bg-[#714B67] text-white rounded-xl font-bold text-sm shadow-sm hover:bg-[#56354e] disabled:opacity-50 transition-all flex items-center gap-1.5 cursor-pointer"
                        >
                          {isCreating ? "Creating..." : "Create Agent"}
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </>
            ) : (
              <div className="p-6 space-y-4">
                {(() => {
                  const lastMsg = aiMessages[aiMessages.length - 1];
                  const isCreationReady = lastMsg && lastMsg.role === 'assistant' && lastMsg.content.includes("I am fine with creation");
                  return (
                    <div className="flex flex-col h-[500px]">
                      {/* Message Log */}
                      <div className="flex-1 overflow-y-auto space-y-3 p-3 bg-slate-50 dark:bg-slate-900/40 rounded-xl border border-slate-100 dark:border-slate-800 mb-3 flex flex-col">
                        {aiMessages.map((msg, idx) => {
                          const hasJson = msg.content.includes("```json");
                          const cleanContent = msg.content
                            .replace(/```json[\s\S]*?```/gi, "")
                            .replace(/```json[\s\S]*/gi, "")
                            .trim();
                          return (
                            <div
                              key={idx}
                              className={`select-text cursor-text max-w-[85%] rounded-2xl px-4 py-2.5 text-xs font-medium leading-relaxed ${
                                msg.role === 'user'
                                  ? 'bg-[#714B67] text-white self-end rounded-tr-none'
                                  : 'bg-white dark:bg-[#1e293b] text-slate-700 dark:text-slate-200 border border-slate-100 dark:border-slate-800/80 self-start rounded-tl-none shadow-sm'
                              }`}
                            >
                              {hasJson && (
                                <p className="mb-2 font-bold text-emerald-500 flex items-center gap-1">
                                  <span>🪄</span> Compiling custom chatbot architecture...
                                </p>
                              )}
                              <div className="space-y-2 [&>ul]:list-disc [&>ul]:pl-4 [&>ol]:list-decimal [&>ol]:pl-4 [&>p]:whitespace-pre-wrap [&>strong]:font-bold [&>em]:italic">
                                <ReactMarkdown>
                                  {cleanContent}
                                </ReactMarkdown>
                              </div>
                            </div>
                          );
                        })}
                        {isGeneratingFlow && (
                          <div className="bg-white dark:bg-[#1e293b] text-slate-400 rounded-2xl px-4 py-2 text-xs font-bold border border-slate-100 dark:border-slate-800 self-start rounded-tl-none shadow-sm flex items-center gap-2">
                            <span className="w-1.5 h-1.5 rounded-full bg-[#714B67] animate-ping" />
                            <span>AI Architect is brainstorming...</span>
                          </div>
                        )}
                      </div>

                      {/* Glowing Deploy Button */}
                      {isCreationReady && (
                        <div className="mb-3 animate-in fade-in zoom-in duration-300">
                          <button
                            type="button"
                            onClick={handleCompileAgent}
                            disabled={isGeneratingFlow}
                            className="w-full py-3 bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-600 hover:to-teal-700 text-white rounded-xl font-extrabold text-xs uppercase tracking-wider shadow-lg shadow-emerald-500/15 transition-all flex items-center justify-center gap-2 cursor-pointer border border-emerald-400/20 active:scale-[0.98]"
                          >
                            <span>🪄 Deploy & Create Chatbot Now</span>
                          </button>
                        </div>
                      )}

                      {/* Message Form input */}
                      <form onSubmit={handleSendAiMessage} className="flex gap-2 shrink-0">
                        <input
                          type="text"
                          placeholder={isCreationReady ? "Type 'yes' or click the Deploy button above..." : "Describe your chatbot idea or answer the AI..."}
                          value={aiInputText}
                          onChange={(e) => setAiInputText(e.target.value)}
                          disabled={isGeneratingFlow}
                          className="flex-1 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-800 rounded-xl px-4 py-2.5 text-xs font-medium text-slate-700 dark:text-slate-200 focus:border-[#714B67] focus:ring-1 focus:ring-[#714B67] outline-none transition-all disabled:opacity-50"
                        />
                        <button
                          type="submit"
                          disabled={!aiInputText.trim() || isGeneratingFlow}
                          className="px-5 py-2.5 bg-[#714B67] text-white rounded-xl font-bold text-xs shadow-sm hover:bg-[#56354e] disabled:opacity-50 transition-all flex items-center justify-center cursor-pointer shrink-0"
                        >
                          Send
                        </button>
                      </form>
                    </div>
                  );
                })()}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
