import { showAlert, showSuccess, showError, showWarning, showConfirm } from '../utils/alertHelper';
/**
 * @file CampaignCenter.jsx
 * @description Marketing and campaigns control center. Manages subscriber lists, bulk messages, 
 * custom campaign configurations, and logs delivery matrices.
 */
import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { 
  BarChart2, ArrowLeft, Plus, Play, Megaphone, 
  Users, Layout, Send, Mail, MessageSquare, X, CheckCircle2, FileText,
  Shield, Hash, Globe, Smartphone, ChevronRight, Edit3, Trash2, Eye, Settings,
  Download, PhoneCall, PhoneOutgoing, Radio, RefreshCw, Sliders, Server, Database, Check
} from "lucide-react";
import Sidebar from "../components/Sidebar";
import API from "../utils/apiClient";

export default function CampaignCenter() {
  const navigate = useNavigate();

  // ── DATA PERSISTENCE LAYER ──
  const [templates, setTemplates] = useState([]);
  const [campaigns, setCampaigns] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [agents, setAgents] = useState([]);

  const [apiKeys, setApiKeys] = useState([]);
  const [selectedTemplateId, setSelectedTemplateId] = useState(null);
  const [isTemplateModalOpen, setIsTemplateModalOpen] = useState(false);
  const [isCampaignModalOpen, setIsCampaignModalOpen] = useState(false);
  const [isAddContactModalOpen, setIsAddContactModalOpen] = useState(false);
  const [editingCampaignId, setEditingCampaignId] = useState(null);
  const [isSettingsModalOpen, setIsSettingsModalOpen] = useState(false);
  const [isPreviewModalOpen, setIsPreviewModalOpen] = useState(false);

  // ── DYNAMIC API PREVIEW MODAL STATE ──
  const [isApiPreviewModalOpen, setIsApiPreviewModalOpen] = useState(false);
  const [apiPreviewResult, setApiPreviewResult] = useState(null);
  const [isTestingApi, setIsTestingApi] = useState(false);

  // ── FORM CONTROL HOOK STRINGS ──
  const [newTemplate, setNewTemplate] = useState({ name: "", channel: "WhatsApp", target: "", content: "" });
  const [newCampaign, setNewCampaign] = useState({
    name: "",
    type: "WhatsApp",
    sourceType: "database", // "database" | "api"
    apiUrl: "http://localhost:3001/api/campaign/mock-flight-passengers",
    concurrencyLimit: 3,
    template: "",
    targetGroup: "All",
    agentId: ""
  });
  const [newContact, setNewContact] = useState({ name: "", phone: "", email: "", group: "" });
  const [isEditContactModalOpen, setIsEditContactModalOpen] = useState(false);
  const [editingContact, setEditingContact] = useState(null);

  // ── CREDENTIALS CONFIGURATION STATE ──
  const [config, setConfig] = useState({
    gmailUser: localStorage.getItem("campaign_gmail_user") || "",
    gmailPass: localStorage.getItem("campaign_gmail_pass") || "",
    gmailVaultKeyId: localStorage.getItem("campaign_gmail_vault_key_id") || "",
    whatsappApiKey: localStorage.getItem("campaign_wa_apikey") || "",
    whatsappPhoneId: localStorage.getItem("campaign_wa_phoneid") || "",
    whatsappVaultKeyId: localStorage.getItem("campaign_whatsapp_vault_key_id") || "",
    voiceGatewayUrl: localStorage.getItem("campaign_voice_gateway") || "http://localhost:5000",
    voiceCallerId: localStorage.getItem("campaign_voice_caller_id") || "100"
  });

  const [isRunning, setIsRunning] = useState(false);
  const [logMessages, setLogMessages] = useState([]);
  const [toast, setToast] = useState({ show: false, message: "", type: "success" });

  const [isLogModalOpen, setIsLogModalOpen] = useState(false);
  const [campaignLogs, setCampaignLogs] = useState([]);
  const [selectedCampaignForLogs, setSelectedCampaignForLogs] = useState(null);

  const fetchCampaignLogs = async (campaignId) => {
    try {
      const res = await API.get(`/campaign/list/${campaignId}/logs`);
      setCampaignLogs(res.data);
    } catch (err) {
      console.error("Failed to load campaign logs:", err);
    }
  };

  const fetchContacts = () => {
    API.get("/campaign/contacts")
      .then(res => {
        if (Array.isArray(res.data)) {
          setCustomers(res.data);
        }
      })
      .catch(err => console.error("Failed to load contacts:", err));
  };

  useEffect(() => {
    // Fetch secure API keys
    API.get("/api-keys")
      .then(res => {
        if (Array.isArray(res.data)) setApiKeys(res.data);
      })
      .catch(err => console.error("Failed to load secure keys in CampaignCenter:", err));

    // Fetch database templates
    API.get("/campaign/templates")
      .then(res => {
        if (Array.isArray(res.data)) {
          setTemplates(res.data);
          if (res.data.length > 0) {
            setSelectedTemplateId(res.data[0].id);
          }
        }
      })
      .catch(err => console.error("Failed to load templates:", err));

    // Fetch database campaigns
    API.get("/campaign/list")
      .then(res => {
        if (Array.isArray(res.data)) setCampaigns(res.data);
      })
      .catch(err => console.error("Failed to load campaigns:", err));

    // Fetch database contacts
    fetchContacts();
  }, []);


  const configKeys = {
    gmailUser: "campaign_gmail_user",
    gmailPass: "campaign_gmail_pass",
    gmailVaultKeyId: "campaign_gmail_vault_key_id",
    whatsappApiKey: "campaign_wa_apikey",
    whatsappPhoneId: "campaign_wa_phoneid",
    whatsappVaultKeyId: "campaign_whatsapp_vault_key_id",
    voiceGatewayUrl: "campaign_voice_gateway",
    voiceCallerId: "campaign_voice_caller_id"
  };

  const handleConfigChange = (key, val) => {
    const storageKey = configKeys[key] || `campaign_${key}`;
    localStorage.setItem(storageKey, val);
    setConfig(prev => ({ ...prev, [key]: val }));
  };

  const showToast = (message, type = "success") => {
    setToast({ show: true, message, type });
    setTimeout(() => setToast(prev => ({ ...prev, show: false })), 4000);
  };

  const handleTestApiPreview = async (targetUrl) => {
    const url = targetUrl || newCampaign.apiUrl;
    if (!url) {
      showToast("Please provide an API Endpoint URL to test", "warning");
      return;
    }
    setIsTestingApi(true);
    try {
      const res = await API.post("/campaign/test-api-fetch", { apiUrl: url });
      setApiPreviewResult(res.data);
      setIsApiPreviewModalOpen(true);
      if (res.data.success) {
        showToast(`Parsed ${res.data.validContacts} valid contacts from API!`, "success");
      } else {
        showToast(res.data.error || "Failed to parse API data", "error");
      }
    } catch (err) {
      console.error("Failed to test API preview:", err);
      showToast(err.response?.data?.error || err.message || "Failed to reach endpoint", "error");
    } finally {
      setIsTestingApi(false);
    }
  };

  // ── ACTIONS ──
  const handleCreateTemplate = async (e) => {
    e.preventDefault();
    if (!newTemplate.name.trim()) return;
    try {
      const res = await API.post("/campaign/templates", newTemplate);
      setTemplates([...templates, res.data]);
      setSelectedTemplateId(res.data.id);
      setNewTemplate({ name: "", channel: "WhatsApp", target: "", content: "" });
      setIsTemplateModalOpen(false);
      showToast("Template successfully created!", "success");
    } catch (err) {
      console.error(err);
      showToast("Failed to create template.", "error");
    }
  };

  const handleUpdateTemplateContent = async (id, newContent) => {
    const targetTmpl = templates.find(t => t.id === id);
    if (!targetTmpl) return;
    try {
      const res = await API.put(`/campaign/templates/${id}`, {
        ...targetTmpl,
        content: newContent
      });
      setTemplates(prev => prev.map(t => t.id === id ? res.data : t));
      showToast("Template changes saved in database!", "success");
    } catch (err) {
      console.error(err);
      showToast("Failed to save template changes.", "error");
    }
  };

  const handleDeleteTemplate = async (id) => {
    if (templates.length <= 1) {
      showAlert("At least one template must remain in the system.");
      return;
    }
    if ((await showConfirm("Are you sure you want to delete this template?")).isConfirmed) {
      try {
        await API.delete(`/campaign/templates/${id}`);
        const filtered = templates.filter(t => t.id !== id);
        setTemplates(filtered);
        if (selectedTemplateId === id) {
          setSelectedTemplateId(filtered[0].id);
        }
        showToast("Template deleted from database.", "success");
      } catch (err) {
        console.error(err);
        showToast("Failed to delete template.", "error");
      }
    }
  };

  const handleAddContact = async (e) => {
    e.preventDefault();
    if (!newContact.name.trim()) return;
    try {
      const res = await API.post("/campaign/contacts", newContact);
      setCustomers([res.data, ...customers]);
      setNewContact({ name: "", phone: "", email: "", group: "" });
      setIsAddContactModalOpen(false);
      showToast("Contact added successfully!", "success");
    } catch (err) {
      console.error(err);
      showToast("Failed to add contact.", "error");
    }
  };

  const handleEditContactSubmit = async (e) => {
    e.preventDefault();
    if (!editingContact || !editingContact.name.trim()) return;
    try {
      const res = await API.put(`/campaign/contacts/${editingContact.id}`, editingContact);
      setCustomers(prev => prev.map(c => c.id === editingContact.id ? res.data : c));
      setIsEditContactModalOpen(false);
      setEditingContact(null);
      showToast("Contact updated successfully!", "success");
    } catch (err) {
      console.error(err);
      showToast("Failed to update contact.", "error");
    }
  };

  const handleImportFile = async (e) => {
    const file = e.target.files[0];
    if (!file) return;

    const formData = new FormData();
    formData.append("file", file);

    try {
      const response = await API.post("/campaign/contacts/import", formData, {
        headers: {
          "Content-Type": "multipart/form-data"
        }
      });
      showToast(`Successfully imported ${response.data.count} contacts!`, "success");
      fetchContacts();
    } catch (err) {
      console.error(err);
      showToast(err.response?.data?.error || "Failed to import contacts from file.", "error");
    }
  };

  const handleDeleteContact = async (id) => {
    if ((await showConfirm("Are you sure you want to delete this contact?")).isConfirmed) {
      try {
        await API.delete(`/campaign/contacts/${id}`);
        setCustomers(prev => prev.filter(c => c.id !== id));
        showToast("Contact removed successfully.", "success");
      } catch (err) {
        console.error(err);
        showToast("Failed to delete contact.", "error");
      }
    }
  };

  const handleExportExcel = async () => {
    try {
      const response = await API.get("/campaign/contacts/export", {
        responseType: "blob"
      });
      const url = window.URL.createObjectURL(new Blob([response.data]));
      const link = document.createElement("a");
      link.href = url;
      link.setAttribute("download", "contacts.xlsx");
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
      showToast("Contacts exported successfully!", "success");
    } catch (err) {
      console.error(err);
      showToast("Failed to export contacts.", "error");
    }
  };


  const handleCreateCampaign = async (e) => {
    e.preventDefault();
    if (!newCampaign.name.trim() || !newCampaign.template) return;
    try {
      if (editingCampaignId) {
        const res = await API.patch(`/campaign/list/${editingCampaignId}`, newCampaign);
        setCampaigns(prev => prev.map(c => c.id === editingCampaignId ? res.data : c));
        setEditingCampaignId(null);
        showToast("Campaign updated successfully!", "success");
      } else {
        const res = await API.post("/campaign/list", newCampaign);
        setCampaigns([...campaigns, res.data]);
        showToast("Campaign deployed successfully!", "success");
      }
      setNewCampaign({ name: "", type: "WhatsApp", template: "", targetGroup: "All",
    agentId: ""
  });
      setIsCampaignModalOpen(false);
    } catch (err) {
      console.error(err);
      showToast("Failed to save campaign.", "error");
    }
  };

  const handleDeleteCampaign = async (id) => {
    if ((await showConfirm("Are you sure you want to delete this campaign?")).isConfirmed) {
      try {
        await API.delete(`/campaign/list/${id}`);
        setCampaigns(prev => prev.filter(c => c.id !== id));
        showToast("Campaign deleted successfully.", "success");
      } catch (err) {
        console.error(err);
        showToast("Failed to delete campaign.", "error");
      }
    }
  };


  // ── DYNAMIC ANALYTICS CALCULATIONS ──
  const getTemplateAnalytics = (templateName) => {
    const linkedCampaigns = campaigns.filter(c => c.template === templateName);
    const usedCount = linkedCampaigns.length;
    const totalSent = linkedCampaigns.reduce((sum, c) => sum + c.sent, 0);
    return { usedCount, totalSent };
  };

  const totalBroadcastsSent = campaigns.reduce((sum, c) => sum + c.sent, 0);

  const runCampaign = async (campaign) => {
    if (isRunning) return;
    setIsRunning(true);
    setLogMessages([]);
    
    const addLog = (msg) => {
      setLogMessages(prev => [...prev, `[${new Date().toLocaleTimeString()}] ${msg}`]);
    };

    const isVoice = campaign.type === 'Voice' || campaign.type === 'AI Voice Call';
    addLog(`Initializing campaign: ${campaign.name} [Type: ${campaign.type}]...`);

    const templateObj = templates.find(t => t.name === campaign.template || t.id === campaign.template);
    const templateContent = templateObj ? templateObj.content : (campaign.templateContent || "");

    const defaultVoiceTemplate = "Hello {{name}}! Wishing you a very pleasant journey on flight {{flight}} departing at {{departure}}. Gate is {{gate}}, seat {{seat}}. Feel free to ask any questions!";
    const finalTemplateContent = templateContent || (isVoice ? defaultVoiceTemplate : "");

    if (!finalTemplateContent && !isVoice) {
      showToast("Bound template content not found or empty.", "error");
      addLog(`Error: Bound template content not found or empty.`);
      setIsRunning(false);
      return;
    }

    const protocol = window.location.protocol.startsWith('https') ? 'https' : 'http';
    const backendBase = import.meta.env.VITE_API_BASE_URL || 'localhost:3001';
    const token = localStorage.getItem("livepos_token");

    try {
      if (isVoice) {
        addLog(`Connecting to Asterisk SIP Telephony Gateway (${config.voiceGatewayUrl || 'http://localhost:5000'})...`);
        const endpointUrl = campaign.apiUrl || `${protocol}://${backendBase}/api/campaign/mock-flight-passengers`;
        addLog(`Querying dynamic passenger contacts from API: ${endpointUrl}`);

        const response = await fetch(`${protocol}://${backendBase}/api/campaign/voice-api-send`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${token}`
          },
          body: JSON.stringify({
            campaignName: campaign.name,
            apiUrl: endpointUrl,
            templateContent: finalTemplateContent,
            concurrencyLimit: campaign.concurrencyLimit || 3,
            gatewayUrl: config.voiceGatewayUrl || 'http://localhost:5000',
            callerId: config.voiceCallerId || '100',
              agentId: campaign.agentId
          })
        });

        const data = await response.json();

        if (response.ok && data.success) {
          addLog(`API Response: Fetched ${data.totalFetched} customer records.`);
          addLog(`Outbound Batch Summary: ${data.dispatched} Dispatched, ${data.failed} Failed.`);
          
          if (data.results && Array.isArray(data.results)) {
            data.results.forEach(item => {
              if (item.status === 'DISPATCHED') {
                addLog(`-> 📞 DIALED ${item.name} (${item.phone}): CALL INITIATED ✔ [Channel: ${item.channelId || 'ARI-Originated'}]`);
                if (item.greeting) {
                  addLog(`   🗣 First-Speaker Audio: "${item.greeting}"`);
                }
              } else {
                addLog(`-> ❌ DIAL FAILED for ${item.name} (${item.phone}): ${item.error || 'Gateway Unreachable'}`);
              }
            });
          }

          const targetCampaign = campaigns.find(c => c.id === campaign.id);
          const newSentCount = (targetCampaign ? targetCampaign.sent : 0) + data.dispatched;
          
          if (campaign.id) {
            try {
              const patchRes = await API.patch(`/campaign/list/${campaign.id}`, {
                status: "Active",
                sent: newSentCount
              });
              setCampaigns(prev => prev.map(c => c.id === campaign.id ? patchRes.data : c));
            } catch (dbErr) {
              setCampaigns(prev => prev.map(c => c.id === campaign.id ? { ...c, status: "Active", sent: newSentCount } : c));
            }
          }

          showToast(`Voice Campaign: Dispatched ${data.dispatched} outbound calls!`, data.failed > 0 ? "warning" : "success");
        } else {
          const errMsg = data.error || "Voice campaign execution failed.";
          showToast(errMsg, "error");
          addLog(`Error Executing Voice Campaign: ${errMsg}`);
        }
      } else {
        addLog(`Preparing SMTP/WhatsApp queue for target group "${campaign.targetGroup || 'All'}"...`);
        const response = await fetch(`${protocol}://${backendBase}/api/campaign/send`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${token}`
          },
          body: JSON.stringify({
            campaignId: campaign.id,
            campaignName: campaign.name,
            type: campaign.type,
            templateContent: finalTemplateContent,
            config: {
              gmailUser: config.gmailUser,
              gmailPass: config.gmailPass,
              gmailVaultKeyId: config.gmailVaultKeyId,
              whatsappApiKey: config.whatsappApiKey,
              whatsappPhoneId: config.whatsappPhoneId,
              whatsappVaultKeyId: config.whatsappVaultKeyId
            }
          })
        });

        const data = await response.json();

        if (response.ok && data.success) {
          addLog(`Campaign execution successfully resolved.`);
          addLog(`Total Deliveries Succeeded: ${data.successCount}`);
          addLog(`Total Deliveries Failed: ${data.failureCount}`);
          
          if (data.results && Array.isArray(data.results)) {
            data.results.forEach(item => {
              const statusIndicator = item.status === 'success' ? 'SUCCESS ✔' : `FAILED ✘ (${item.error || 'Unknown Error'})`;
              addLog(`-> Dispatch to ${item.recipient} : ${statusIndicator}`);
            });
          }

          const targetCampaign = campaigns.find(c => c.id === campaign.id);
          const newSentCount = (targetCampaign ? targetCampaign.sent : 0) + data.successCount;
          
          try {
            const patchRes = await API.patch(`/campaign/list/${campaign.id}`, {
              status: "Active",
              sent: newSentCount
            });
            setCampaigns(prev => prev.map(c => c.id === campaign.id ? patchRes.data : c));
          } catch (dbErr) {
            console.error("Failed to save campaign run status to DB:", dbErr);
            setCampaigns(prev => prev.map(c => {
              if (c.id === campaign.id) {
                return { ...c, status: "Active", sent: newSentCount };
              }
              return c;
            }));
          }
          
          let details = `Success: sent ${data.successCount} messages.`;
          if (data.failureCount > 0) {
            details += ` Failed: ${data.failureCount}.`;
          }
          showToast(details, data.failureCount > 0 ? "warning" : "success");
        } else {
          const errMsg = data.error || "Campaign run failed.";
          showToast(errMsg, "error");
          addLog(`Error Executing Campaign: ${errMsg}`);
        }
      }
    } catch (err) {
      showToast(err.message || "Failed connecting to backend.", "error");
      addLog(`Network Failure: ${err.message}`);
    } finally {
      setIsRunning(false);
    }
  };

  const activeTemplate = templates.find(t => t.id === selectedTemplateId) || templates[0];

  return (
    <div className="flex h-screen bg-[#ffffff] dark:bg-[#090d16] font-sans overflow-hidden select-none text-slate-700 dark:text-slate-200 transition-colors duration-200">
      
      <Sidebar activeMenu="campaign" />

      {/* ── MAIN CONTENT AREA ── */}
      <main className="flex-1 overflow-y-auto p-6 md:p-8 bg-[#f8fafc] dark:bg-[#090d16] text-slate-800 dark:text-slate-100 font-sans">
        <div className="max-w-7xl mx-auto space-y-8">
          
          {/* HEADER */}
          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
            <div>
              <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white flex items-center gap-3">
                <BarChart2 className="text-[#714B67] dark:text-[#a86898]" size={28} />
                Campaign Center
              </h1>
              <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
                Launch bulk outbound calls and automated customer outreach campaigns.
              </p>
            </div>

            <div className="flex items-center flex-wrap gap-2.5">
              <button 
                type="button"
                onClick={() => setIsSettingsModalOpen(true)}
                className="p-2.5 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-500 dark:text-slate-400 rounded-xl border border-slate-200 dark:border-slate-800 shadow-2xs transition-all cursor-pointer"
                title="Gateway API Configurations"
              >
                <Settings size={16} />
              </button>
              <button 
                type="button"
                onClick={() => setIsTemplateModalOpen(true)}
                className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 font-semibold text-sm shadow-2xs hover:bg-slate-50 dark:hover:bg-slate-800 transition-all cursor-pointer"
              >
                <Plus size={16} /> Add Template
              </button>
              <button 
                type="button"
                onClick={() => {
                  setEditingCampaignId(null);
                  setNewCampaign({
                    name: "",
                    type: "WhatsApp",
                    sourceType: "database",
                    apiUrl: "http://localhost:3001/api/campaign/mock-flight-passengers",
                    concurrencyLimit: 3,
                    template: "",
                    targetGroup: "All",
    agentId: ""
  });
                  setIsCampaignModalOpen(true);
                }}
                className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[#714B67] hover:bg-[#5a3b52] text-white font-semibold text-sm shadow-md shadow-[#714B67]/20 transition-all cursor-pointer"
              >
                <Plus size={18} /> New Campaign
              </button>
            </div>
          </div>

        {/* TOAST SYSTEM */}
        {toast.show && (
          <div className={`fixed top-5 right-5 z-50 px-4 py-3 rounded-2xl shadow-xl border text-xs font-black transition-all duration-300 flex items-center gap-2 ${
            toast.type === 'success' 
              ? 'bg-emerald-50 dark:bg-emerald-950/90 text-emerald-600 dark:text-emerald-400 border-emerald-250 dark:border-emerald-900/60' 
              : toast.type === 'warning'
              ? 'bg-amber-50 dark:bg-amber-950/90 text-amber-600 dark:text-amber-400 border-amber-250 dark:border-amber-900/60'
              : 'bg-rose-50 dark:bg-rose-950/90 text-rose-600 dark:text-rose-400 border-rose-250 dark:border-rose-900/60'
          }`}>
            <CheckCircle2 size={15} />
            <span>{toast.message}</span>
          </div>
        )}

        {/* ── WORKSPACE ── */}
        
        {isRunning && (
          <div className="bg-slate-950 border border-slate-800 rounded-2xl p-5 shadow-xl font-mono text-xs text-slate-300 space-y-3">
            <div className="flex justify-between items-center border-b border-slate-800 pb-2">
              <span className="text-emerald-400 font-bold uppercase tracking-wider flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-emerald-500 animate-ping" />
                [SYSTEM DISPATCH RUNNING]
              </span>
              <span className="text-slate-500 uppercase tracking-widest text-[9px]">Recipient Dispatch Output Stream</span>
            </div>
            <div className="max-h-40 overflow-y-auto space-y-1.5 scrollbar-thin scrollbar-thumb-slate-850">
              {logMessages.map((msg, idx) => (
                <div key={idx} className={msg.includes('SUCCESS') || msg.includes('Succeeded') ? 'text-emerald-400 font-semibold' : msg.includes('FAILED') || msg.includes('Error') || msg.includes('Failure') ? 'text-rose-450' : 'text-slate-350'}>
                  {msg}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* PREMIUM COUNTERS (REAL ANALYTICS) */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          <div className="bg-white dark:bg-[#0f172a] border border-slate-200/80 dark:border-slate-800 p-5 rounded-2xl shadow-2xs flex items-center gap-4">
            <div className="w-12 h-12 rounded-xl bg-[#714B67]/10 dark:bg-[#714B67]/20 text-[#714B67] dark:text-[#a86898] flex items-center justify-center border border-[#714B67]/20"><Megaphone size={20}/></div>
            <div>
              <p className="text-[10px] font-extrabold uppercase text-slate-400 dark:text-slate-500 tracking-wider font-mono">Campaign Pipelines</p>
              <h4 className="text-lg font-extrabold text-slate-900 dark:text-white tracking-tight mt-0.5">{campaigns.length} Active Nodes</h4>
            </div>
          </div>

          <div className="bg-white dark:bg-[#0f172a] border border-slate-200/80 dark:border-slate-800 p-5 rounded-2xl shadow-2xs flex items-center gap-4">
            <div className="w-12 h-12 rounded-xl bg-purple-50 dark:bg-purple-950/30 text-purple-600 dark:text-purple-400 flex items-center justify-center border border-purple-100 dark:border-purple-900/50"><Layout size={20}/></div>
            <div>
              <p className="text-[10px] font-extrabold uppercase text-slate-400 dark:text-slate-500 tracking-wider font-mono">Live Templates</p>
              <h4 className="text-lg font-extrabold text-slate-900 dark:text-white tracking-tight mt-0.5">{templates.length} Blueprints</h4>
            </div>
          </div>

          <div className="bg-white dark:bg-[#0f172a] border border-slate-200/80 dark:border-slate-800 p-5 rounded-2xl shadow-2xs flex items-center gap-4">
            <div className="w-12 h-12 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 text-emerald-600 dark:text-emerald-400 flex items-center justify-center border border-emerald-100 dark:border-emerald-900/50"><Send size={20}/></div>
            <div>
              <p className="text-[10px] font-extrabold uppercase text-slate-400 dark:text-slate-500 tracking-wider font-mono">Total Deliveries</p>
              <h4 className="text-lg font-extrabold text-slate-900 dark:text-white tracking-tight mt-0.5">{totalBroadcastsSent.toLocaleString()} Dispatches</h4>
            </div>
          </div>
        </div>

        {/* SECTION B: CAMPAIGN LOGS */}
        <div className="bg-white dark:bg-[#0f172a] border border-slate-200/80 dark:border-slate-800 rounded-2xl shadow-sm overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/30 flex justify-between items-center">
            <h3 className="text-xs font-black uppercase text-slate-800 dark:text-slate-200 tracking-wider flex items-center gap-2">
              <Megaphone size={14} className="text-[#714B67]"/> Active Broadcast Campaigns
            </h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs font-medium">
              <thead>
                <tr className="border-b border-slate-200/60 dark:border-slate-800 text-[10px] font-black uppercase tracking-wider text-slate-400 bg-slate-50/30 dark:bg-slate-900/10">
                  <th className="p-4 pl-6 font-mono">Campaign ID</th>
                  <th className="p-4">Name / Title</th>
                  <th className="p-4">Channel Route</th>
                  <th className="p-4">Target Group</th>
                  <th className="p-4">Linked Template</th>
                  <th className="p-4">Status</th>
                  <th className="p-4 pr-4 text-right">Messages Delivered</th>
                  <th className="p-4 pr-6 text-right">Operators</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-slate-655 dark:text-slate-300">
                {campaigns.map((cmp) => (
                  <tr key={cmp.id} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/40 transition-colors duration-150">
                    <td className="p-4 pl-6 font-mono font-bold text-slate-400">{cmp.id}</td>
                    <td className="p-4 font-black text-slate-800 dark:text-slate-200 tracking-tight">{cmp.name}</td>
                    <td className="p-4">
                      <span className={`px-2 py-0.5 font-bold border rounded-md font-mono text-[9px] uppercase tracking-wider inline-flex items-center gap-1 ${
                        cmp.type === 'Voice' || cmp.type === 'AI Voice Call'
                          ? 'bg-purple-50 dark:bg-purple-950/20 text-purple-600 dark:text-purple-450 border-purple-100 dark:border-purple-900/30'
                          : cmp.type === 'WhatsApp'
                          ? 'bg-emerald-50 dark:bg-emerald-950/20 text-emerald-600 dark:text-emerald-450 border-emerald-100 dark:border-emerald-900/30' 
                          : 'bg-blue-50 dark:bg-blue-950/20 text-blue-600 dark:text-blue-450 border-blue-100 dark:border-blue-900/30'
                      }`}>
                        {cmp.type === 'Voice' || cmp.type === 'AI Voice Call' ? <PhoneCall size={9}/> : null}
                        {cmp.type}
                      </span>
                    </td>
                    <td className="p-4 font-mono font-bold">
                      {cmp.targetGroup === 'Dynamic API' ? (
                        <div className="flex items-center gap-1.5">
                          <span className="bg-amber-500/10 text-amber-500 border border-amber-500/20 px-2 py-0.5 rounded text-[9px] flex items-center gap-1">
                            <Radio size={9} className="animate-pulse" /> Dynamic API
                          </span>
                          <button 
                            type="button"
                            onClick={() => handleTestApiPreview(cmp.apiUrl || "http://localhost:3001/api/campaign/mock-flight-passengers")}
                            className="p-1 text-slate-400 hover:text-amber-500 hover:bg-amber-500/10 rounded transition-all"
                            title="Preview Dynamic API Data"
                          >
                            <Eye size={12} />
                          </button>
                        </div>
                      ) : (
                        <span className="text-indigo-500 dark:text-indigo-400">{cmp.targetGroup || 'All'}</span>
                      )}
                    </td>
                    <td className="p-4 font-mono text-slate-500 dark:text-slate-400 font-semibold">{cmp.template}</td>
                    <td className="p-4">
                      <span className={`px-2.5 py-0.5 rounded-full font-bold text-[10px] tracking-wide border ${cmp.status === 'Active' ? 'bg-green-50 dark:bg-green-950/20 text-green-600 dark:text-green-400 border-green-200/60 dark:border-green-900/40 animate-pulse' : 'bg-slate-100 dark:bg-slate-900 text-slate-400 dark:text-slate-500 border-slate-200 dark:border-slate-800'}`}>
                        • {cmp.status}
                      </span>
                    </td>
                    <td className="p-4 pr-4 font-mono font-black text-slate-700 dark:text-slate-300 text-right">{cmp.sent.toLocaleString()} sent</td>
                    <td className="p-4 pr-6 text-right">
                      <div className="flex items-center justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedCampaignForLogs(cmp);
                            fetchCampaignLogs(cmp.id);
                            setIsLogModalOpen(true);
                          }}
                          className="p-2 text-slate-400 hover:text-slate-750 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl transition-all"
                          title="View Dispatch History Logs"
                        >
                          <Eye size={13} />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingCampaignId(cmp.id);
                            setNewCampaign({
                              name: cmp.name,
                              type: cmp.type,
                              template: cmp.template || cmp.templateName,
                              targetGroup: cmp.targetGroup || "All"
                            });
                            setIsCampaignModalOpen(true);
                          }}
                          className="p-2 text-slate-400 hover:text-indigo-500 hover:bg-indigo-50 dark:hover:bg-indigo-950/20 rounded-xl transition-all"
                          title="Edit Campaign"
                        >
                          <Edit3 size={13} />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteCampaign(cmp.id)}
                          className="p-2 text-slate-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-955/20 rounded-xl transition-all"
                          title="Delete Campaign"
                        >
                          <Trash2 size={13} />
                        </button>
                        <button
                          type="button"
                          onClick={() => runCampaign(cmp)}
                          disabled={isRunning}
                          className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-[10px] font-black uppercase tracking-wider shadow-sm transition-all duration-150 active:scale-95 border ${
                            isRunning
                              ? 'bg-slate-100 dark:bg-slate-900 text-slate-400 border-slate-200 dark:border-slate-800 cursor-not-allowed'
                              : 'bg-slate-900 hover:bg-slate-800 dark:bg-slate-800 dark:hover:bg-slate-700 text-white border-slate-800 shadow-md transition-all active:scale-95'
                          }`}
                        >
                          <Play size={10} fill="currentColor" /> Dispatch
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>


        {/* ── MODIFIED SECTION: TEMPLATES SPLIT LIST & HTML WORKSPACE ── */}
        <div className="bg-white dark:bg-[#0f172a] border border-slate-200/80 dark:border-slate-800 rounded-2xl shadow-2xs overflow-hidden flex flex-col md:flex-row" style={{ minHeight: 480 }}>
          
          {/* LEFT PANEL: TEMPLATES LIST */}
          <div className="w-full md:w-80 border-r border-slate-200/80 dark:border-slate-800 flex flex-col h-full shrink-0">
            <div className="p-4 bg-slate-50/50 dark:bg-slate-900/40 border-b border-slate-200/80 dark:border-slate-800 flex items-center justify-between">
              <span className="text-xs font-black uppercase text-slate-800 dark:text-slate-200 font-mono">Active Templates</span>
              <span className="text-xs bg-slate-100 dark:bg-slate-800 px-2 py-0.5 rounded-md font-mono text-slate-500 font-bold">{templates.length}</span>
            </div>
            
            <div className="flex-1 overflow-y-auto p-3 space-y-2">
              {templates.map(tmpl => {
                const isActive = tmpl.id === selectedTemplateId;
                const { usedCount, totalSent } = getTemplateAnalytics(tmpl.name);
                const isWhatsApp = tmpl.channel === 'WhatsApp';
                return (
                  <div 
                    key={tmpl.id}
                    onClick={() => setSelectedTemplateId(tmpl.id)}
                    className={`p-3.5 rounded-xl cursor-pointer text-left transition-all ${
                      isActive 
                        ? 'bg-[#714B67]/10 dark:bg-[#714B67]/20 border border-[#714B67]/30 shadow-2xs' 
                        : 'hover:bg-slate-50 dark:hover:bg-slate-900/50 border border-transparent'
                    }`}
                  >
                    <div className="flex justify-between items-start gap-2">
                      <span className="text-[10px] font-mono font-bold text-slate-400 dark:text-slate-500 truncate max-w-[140px]">{tmpl.id}</span>
                      <span className={`text-[8px] font-black uppercase px-2 py-0.5 rounded flex items-center gap-1 ${
                        tmpl.channel === 'Voice' || tmpl.channel === 'AI Voice Call'
                          ? 'bg-purple-500/10 text-purple-600 dark:text-purple-400 border border-purple-500/20'
                          : isWhatsApp 
                          ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20' 
                          : 'bg-blue-500/10 text-blue-600 dark:text-blue-400 border border-blue-500/20'
                      }`}>
                        {tmpl.channel === 'Voice' || tmpl.channel === 'AI Voice Call' ? <PhoneCall size={9}/> : null}
                        {tmpl.channel}
                      </span>
                    </div>
                    <h5 className="text-xs font-extrabold text-slate-900 dark:text-white tracking-tight truncate mt-1.5">{tmpl.name}</h5>
                    <div className="flex items-center gap-3 mt-2 text-[10px] font-mono font-medium text-slate-400 dark:text-slate-500">
                      <span>Used: <strong className="text-slate-700 dark:text-slate-300">{usedCount}</strong></span>
                      <span>•</span>
                      <span>Sent: <strong className="text-slate-700 dark:text-slate-300">{totalSent}</strong></span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* RIGHT PANEL: LARGE SCREEN TEMPLATE / HTML WORKSPACE */}
          <div className="flex-1 flex flex-col h-full bg-slate-50/50 dark:bg-[#090d16]">
            {activeTemplate ? (
              <div className="p-6 flex-1 flex flex-col justify-between space-y-6">
                <div className="space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200/80 dark:border-slate-800 pb-4">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-mono font-semibold bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700">{activeTemplate.id}</span>
                        <span className="text-xs text-slate-500 dark:text-slate-400">Context: <strong className="text-slate-700 dark:text-slate-300 font-semibold">{activeTemplate.target}</strong></span>
                      </div>
                      <h4 className="text-lg font-extrabold text-slate-900 dark:text-white mt-2">{activeTemplate.name}</h4>
                    </div>
                    
                    <button 
                      type="button"
                      onClick={() => handleDeleteTemplate(activeTemplate.id)}
                      className="p-2 text-slate-400 hover:text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/30 rounded-xl transition-all self-start sm:self-center cursor-pointer"
                      title="Delete Template Blueprint"
                    >
                      <Trash2 size={18} />
                    </button>
                  </div>

                  {/* HTML / Text editor pane */}
                  <div className="space-y-2 text-left">
                    <div className="flex justify-between items-center">
                      <span className="text-xs font-bold uppercase text-slate-400 dark:text-slate-500 tracking-wider font-mono">Workspace Editor Layout</span>
                      <span className="text-[10px] bg-slate-200/60 dark:bg-slate-800 text-slate-600 dark:text-slate-400 border border-slate-300/50 dark:border-slate-700 font-mono font-bold px-2.5 py-0.5 rounded-lg">SUPPORT FORMATS: TEXT, HTML</span>
                    </div>
                    
                    <textarea 
                      rows={14}
                      value={activeTemplate.content}
                      onChange={(e) => {
                        const val = e.target.value;
                        setTemplates(prev => prev.map(t => t.id === activeTemplate.id ? { ...t, content: val } : t));
                      }}
                      className="w-full text-xs font-mono bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 border border-slate-200 dark:border-slate-800 rounded-xl p-4 focus:outline-none focus:border-[#714B67] leading-relaxed shadow-2xs"
                      placeholder="Write template message content or paste raw HTML here..."
                    />
                  </div>
                </div>

                <div className="flex justify-end gap-3 pt-4 border-t border-slate-200/80 dark:border-slate-800">
                  <button 
                    type="button"
                    onClick={() => setIsPreviewModalOpen(true)}
                    className="px-5 py-2.5 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 font-semibold text-sm rounded-xl border border-slate-200 dark:border-slate-800 shadow-2xs transition-all cursor-pointer flex items-center gap-2"
                  >
                    <Eye size={16} className="text-slate-500"/>
                    Preview Layout
                  </button>
                  <button 
                    type="button"
                    onClick={() => handleUpdateTemplateContent(activeTemplate.id, activeTemplate.content)}
                    className="px-5 py-2.5 bg-[#714B67] hover:bg-[#5a3b52] text-white font-semibold text-sm rounded-xl shadow-md shadow-[#714B67]/20 transition-all cursor-pointer flex items-center gap-2"
                  >
                    <CheckCircle2 size={13}/>
                    Save Workspace Config
                  </button>
                </div>
              </div>
            ) : (
              <div className="m-auto text-center p-8">
                <FileText className="text-slate-400 mx-auto mb-2" size={32}/>
                <p className="text-xs text-slate-500">Select a template blueprint from the left panel list to inspect or modify content.</p>
              </div>
            )}
          </div>
        </div>

        {/* SECTION C: CONTACT DIRECTORY */}
        <div className="bg-white dark:bg-[#0f172a] border border-slate-200/80 dark:border-slate-800 rounded-2xl shadow-sm overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/30 flex justify-between items-center">
            <h3 className="text-xs font-black uppercase text-slate-800 dark:text-slate-200 tracking-wider flex items-center gap-2">
              <Users size={14} className="text-slate-400"/> Contacts & Recipients Registry
            </h3>
            <div className="flex items-center gap-2">
              <button 
                onClick={handleExportExcel}
                className="flex items-center gap-2 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-200 text-xs font-black uppercase tracking-wider px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-800 shadow-sm transition-all active:scale-95"
              >
                <Download size={12} className="text-slate-500"/> Export Excel
              </button>
              <label className="flex items-center gap-2 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-200 text-xs font-black uppercase tracking-wider px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-800 shadow-sm transition-all active:scale-95 cursor-pointer">
                <Plus size={12} className="text-slate-500"/> Import CSV/Excel
                <input type="file" accept=".csv,.xlsx,.xls" className="hidden" onChange={handleImportFile} />
              </label>
              <button 
                onClick={() => setIsAddContactModalOpen(true)}
                className="flex items-center gap-2 bg-[#ff5a5f] hover:bg-red-600 text-white text-xs font-black uppercase tracking-wider px-3.5 py-2 rounded-xl shadow-md transition-all active:scale-95"
              >
                <Plus size={12} className="text-white"/> Add Contact
              </button>
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs font-medium">
              <thead>
                <tr className="border-b border-slate-200/60 dark:border-slate-800 text-[10px] font-black uppercase tracking-wider text-slate-400 bg-slate-50/30 dark:bg-slate-900/10">
                  <th className="p-4 pl-6 font-mono">Registry ID</th>
                  <th className="p-4">Name / Title</th>
                  <th className="p-4">WhatsApp Endpoint</th>
                  <th className="p-4">Email Address</th>
                  <th className="p-4">Group</th>
                  <th className="p-4">Sync Status</th>
                  <th className="p-4 pr-6 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-slate-600 dark:text-slate-350">
                {customers.length === 0 ? (
                  <tr>
                    <td colSpan="7" className="p-8 text-center text-slate-400">
                      No contacts configured. Try uploading a CSV or adding manually.
                    </td>
                  </tr>
                ) : (
                  customers.map((c) => (
                    <tr key={c.id} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/40 transition-colors duration-150">
                      <td className="p-4 pl-6 font-mono font-bold text-slate-400 truncate max-w-[120px]">{c.id}</td>
                      <td className="p-4 font-black text-slate-800 dark:text-slate-200 tracking-tight">{c.name}</td>
                      <td className="p-4 font-mono font-bold text-slate-500 dark:text-slate-400 select-all tracking-tight flex items-center gap-1.5 border-none">
                        {c.phone ? (
                          <>
                            <Smartphone size={12} className="text-slate-400"/> {c.phone}
                          </>
                        ) : (
                          <span className="text-slate-350 dark:text-slate-600 font-normal italic">No Phone</span>
                        )}
                      </td>
                      <td className="p-4 font-mono text-slate-400 dark:text-slate-500 select-all">
                        {c.email ? c.email : <span className="text-slate-350 dark:text-slate-600 font-normal italic">No Email</span>}
                      </td>
                      <td className="p-4">
                        {c.group ? (
                          <span className="bg-indigo-50 dark:bg-indigo-950/20 text-indigo-650 dark:text-indigo-400 px-2 py-0.5 rounded border border-indigo-150/40 dark:border-indigo-900/40 font-mono text-[10px] font-bold">
                            {c.group}
                          </span>
                        ) : (
                          <span className="text-slate-350 dark:text-slate-600 font-normal italic">None</span>
                        )}
                      </td>
                      <td className="p-4">
                        <span className="px-2 py-0.5 rounded bg-emerald-50 dark:bg-emerald-950/20 text-emerald-600 dark:text-emerald-400 font-bold border border-emerald-200/60 dark:border-emerald-900/30 shadow-inner text-[10px] uppercase font-mono tracking-wider">
                          ✓ {c.status}
                        </span>
                      </td>
                      <td className="p-4 pr-6 text-right">
                        <div className="flex items-center justify-end gap-1">
                          <button
                            onClick={() => {
                              setEditingContact({ ...c });
                              setIsEditContactModalOpen(true);
                            }}
                            className="p-1 text-slate-400 hover:text-indigo-500 hover:bg-indigo-500/10 rounded transition-all"
                            title="Edit Contact"
                          >
                            <Edit3 size={14} />
                          </button>
                          <button
                            onClick={() => handleDeleteContact(c.id)}
                            className="p-1 text-slate-400 hover:text-red-500 hover:bg-red-500/10 rounded transition-all"
                            title="Delete Contact"
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </main>

      {/* ── MODAL A: ADD NEW TEMPLATE ── */}
      {isTemplateModalOpen && (
        <div className="fixed inset-0 bg-slate-900/40 dark:bg-slate-950/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <form onSubmit={handleCreateTemplate} className="bg-white dark:bg-[#0f172a] rounded-2xl shadow-2xl w-full max-w-md overflow-hidden text-slate-700 dark:text-slate-200 border dark:border-slate-800">
            <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between bg-slate-50 dark:bg-slate-900/40">
              <h2 className="text-sm font-black uppercase tracking-wider text-slate-800 dark:text-slate-100">Create Template Blueprint</h2>
              <button type="button" onClick={() => setIsTemplateModalOpen(false)} className="text-slate-400 hover:text-slate-600 transition-colors"><X size={18} /></button>
            </div>
            <div className="p-6 space-y-4 font-sans">
              <div>
                <label className="text-[10px] font-black uppercase tracking-wider text-slate-500 dark:text-slate-400 block mb-1">Template Name</label>
                <input 
                  type="text" required placeholder="e.g. Transaction Authentication OTP..." 
                  value={newTemplate.name} onChange={e => setNewTemplate({...newTemplate, name: e.target.value})}
                  className="w-full text-xs font-bold bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl px-4 py-2.5 outline-none focus:border-[#714B67] focus:bg-white dark:focus:bg-slate-950 text-slate-700 dark:text-slate-200 transition-all shadow-sm" 
                />
              </div>

              <div>
                <label className="text-[10px] font-black uppercase tracking-wider text-slate-500 dark:text-slate-400 block mb-1.5">Communication Route</label>
                <div className="grid grid-cols-3 gap-2">
                  <button 
                    type="button" onClick={() => setNewTemplate({...newTemplate, channel: "WhatsApp"})}
                    className={`p-2.5 rounded-xl border text-[11px] font-black flex items-center justify-center gap-1.5 tracking-wide transition-all ${newTemplate.channel === 'WhatsApp' ? 'bg-emerald-500 border-emerald-600 text-white shadow-md' : 'bg-white dark:bg-slate-900 text-slate-650 dark:text-slate-300 border-slate-200 dark:border-slate-800 hover:bg-slate-50'}`}
                  >
                    <MessageSquare size={13}/> WhatsApp
                  </button>
                  <button 
                    type="button" onClick={() => setNewTemplate({...newTemplate, channel: "Gmail"})}
                    className={`p-2.5 rounded-xl border text-[11px] font-black flex items-center justify-center gap-1.5 tracking-wide transition-all ${newTemplate.channel === 'Gmail' ? 'bg-blue-600 border-blue-700 text-white shadow-md' : 'bg-white dark:bg-slate-900 text-slate-655 dark:text-slate-300 border-slate-200 dark:border-slate-800 hover:bg-slate-50'}`}
                  >
                    <Mail size={13}/> Email
                  </button>
                  <button 
                    type="button" onClick={() => setNewTemplate({...newTemplate, channel: "AI Voice Call"})}
                    className={`p-2.5 rounded-xl border text-[11px] font-black flex items-center justify-center gap-1.5 tracking-wide transition-all ${newTemplate.channel === 'AI Voice Call' || newTemplate.channel === 'Voice' ? 'bg-purple-600 border-purple-700 text-white shadow-md' : 'bg-white dark:bg-slate-900 text-slate-655 dark:text-slate-300 border-slate-200 dark:border-slate-800 hover:bg-slate-50'}`}
                  >
                    <PhoneCall size={13}/> AI Voice
                  </button>
                </div>
              </div>

              <div>
                <label className="text-[10px] font-black uppercase tracking-wider text-slate-500 dark:text-slate-400 block mb-1">Target Context</label>
                <input 
                  type="text" required placeholder="e.g. Flight Departure Alert..." 
                  value={newTemplate.target} onChange={e => setNewTemplate({...newTemplate, target: e.target.value})}
                  className="w-full text-xs font-bold bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl px-4 py-2.5 outline-none focus:border-[#714B67] focus:bg-white dark:focus:bg-slate-950 text-slate-700 dark:text-slate-200 transition-all shadow-sm" 
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-[10px] font-black uppercase tracking-wider text-slate-500 dark:text-slate-400 block">
                    {newTemplate.channel === 'AI Voice Call' ? "Spoken Voice Script / First-Speaker Greeting" : "Payload Content (HTML/Plain Text)"}
                  </label>
                </div>
                {newTemplate.channel === 'AI Voice Call' && (
                  <div className="flex flex-wrap gap-1.5 mb-2">
                    {["{{name}}", "{{flight}}", "{{departure}}", "{{gate}}", "{{seat}}"].map(tag => (
                      <button
                        key={tag}
                        type="button"
                        onClick={() => setNewTemplate(prev => ({ ...prev, content: (prev.content || '') + ' ' + tag }))}
                        className="text-[10px] font-mono px-2 py-0.5 rounded bg-purple-500/10 text-purple-400 border border-purple-500/20 hover:bg-purple-500/20 transition-all"
                      >
                        + {tag}
                      </button>
                    ))}
                  </div>
                )}
                <textarea 
                  required rows={4} 
                  placeholder={newTemplate.channel === 'AI Voice Call' ? "Hello {{name}}! Wishing you a very pleasant journey on flight {{flight}} departing at {{departure}} from gate {{gate}}..." : "Hello, write template content here..."} 
                  value={newTemplate.content} onChange={e => setNewTemplate({...newTemplate, content: e.target.value})}
                  className="w-full text-xs font-medium font-mono bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl px-4 py-2.5 outline-none focus:border-[#714B67] focus:bg-white dark:focus:bg-slate-950 text-slate-700 dark:text-slate-200 leading-relaxed shadow-sm"
                />
              </div>

              <button type="submit" className="w-full py-3 bg-[#714B67] hover:bg-[#86597b] text-white rounded-xl font-black text-xs uppercase tracking-widest shadow-md transition-all active:scale-98">
                Create Template
              </button>
            </div>
          </form>
        </div>
      )}

      {/* ── MODAL B: ADD NEW CAMPAIGN ── */}
      {isCampaignModalOpen && (
        <div className="fixed inset-0 bg-slate-900/40 dark:bg-slate-950/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <form onSubmit={handleCreateCampaign} className="bg-white dark:bg-[#0f172a] rounded-2xl shadow-2xl w-full max-w-lg overflow-hidden text-slate-700 dark:text-slate-250 border dark:border-slate-800 max-h-[90vh] flex flex-col">
            <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between bg-slate-50 dark:bg-slate-900/40">
              <h2 className="text-sm font-black uppercase tracking-wider text-slate-800 dark:text-slate-100 flex items-center gap-2">
                <Megaphone size={16} className="text-[#714B67]" />
                {editingCampaignId ? "Edit Campaign Details" : "Deploy Outbound Broadcast Campaign"}
              </h2>
              <button type="button" onClick={() => setIsCampaignModalOpen(false)} className="text-slate-400 hover:text-slate-600 transition-colors"><X size={18} /></button>
            </div>
            <div className="p-6 space-y-4 font-sans overflow-y-auto flex-1">
              <div>
                <label className="text-[10px] font-black uppercase tracking-wider text-slate-500 dark:text-slate-400 block mb-1">Campaign Title</label>
                <input 
                  type="text" required placeholder="e.g. Flight Departure Alert Campaign..." 
                  value={newCampaign.name} onChange={e => setNewCampaign({...newCampaign, name: e.target.value})}
                  className="w-full text-xs font-bold bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl px-4 py-2.5 outline-none focus:border-[#714B67] focus:bg-white dark:focus:bg-slate-950 text-slate-700 dark:text-slate-200 transition-all shadow-sm" 
                />
              </div>

              <div>
                <label className="text-[10px] font-black uppercase tracking-wider text-slate-500 dark:text-slate-400 block mb-1.5">Broadcast Route Channel</label>
                <div className="grid grid-cols-3 gap-2">
                  <button 
                    type="button" onClick={() => { setNewCampaign({...newCampaign, type: "WhatsApp", template: ""}); }}
                    className={`p-2.5 rounded-xl border text-[11px] font-black flex items-center justify-center gap-1.5 tracking-wide transition-all ${newCampaign.type === 'WhatsApp' ? 'bg-emerald-500 border-emerald-600 text-white shadow-md' : 'bg-white dark:bg-slate-900 text-slate-650 dark:text-slate-300 border-slate-200 dark:border-slate-800 hover:bg-slate-50'}`}
                  >
                    <MessageSquare size={13}/> WhatsApp
                  </button>
                  <button 
                    type="button" onClick={() => { setNewCampaign({...newCampaign, type: "Gmail", template: ""}); }}
                    className={`p-2.5 rounded-xl border text-[11px] font-black flex items-center justify-center gap-1.5 tracking-wide transition-all ${newCampaign.type === 'Gmail' ? 'bg-blue-600 border-blue-700 text-white shadow-md' : 'bg-white dark:bg-slate-900 text-slate-650 dark:text-slate-300 border-slate-200 dark:border-slate-800 hover:bg-slate-50'}`}
                  >
                    <Mail size={13}/> Email
                  </button>
                  <button 
                    type="button" onClick={() => { setNewCampaign({...newCampaign, type: "AI Voice Call", template: ""}); }}
                    className={`p-2.5 rounded-xl border text-[11px] font-black flex items-center justify-center gap-1.5 tracking-wide transition-all ${newCampaign.type === 'AI Voice Call' || newCampaign.type === 'Voice' ? 'bg-purple-600 border-purple-700 text-white shadow-md' : 'bg-white dark:bg-slate-900 text-slate-650 dark:text-slate-300 border-slate-200 dark:border-slate-800 hover:bg-slate-50'}`}
                  >
                    <PhoneCall size={13}/> AI Voice Call
                  </button>
                </div>
              </div>

              {/* DYNAMIC API AUDIENCE FETCHER FOR VOICE */}
              {(newCampaign.type === 'AI Voice Call' || newCampaign.type === 'Voice') && (
                <div className="p-4 rounded-xl bg-purple-50/40 dark:bg-purple-950/20 border border-purple-100 dark:border-purple-900/40 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-black uppercase text-purple-600 dark:text-purple-400 font-mono flex items-center gap-1.5">
                      <Radio size={12} className="animate-pulse" /> Customer Audience Source
                    </span>
                    <div className="flex items-center gap-2 bg-slate-200/50 dark:bg-slate-800 p-0.5 rounded-lg">
                      <button
                        type="button"
                        onClick={() => setNewCampaign(prev => ({ ...prev, sourceType: "database", targetGroup: "All",
    agentId: ""
  }))}
                        className={`px-2.5 py-1 rounded-md text-[10px] font-bold transition-all ${newCampaign.sourceType !== 'api' ? 'bg-white dark:bg-slate-900 text-slate-800 dark:text-white shadow-sm' : 'text-slate-400'}`}
                      >
                        Database Contacts
                      </button>
                      <button
                        type="button"
                        onClick={() => setNewCampaign(prev => ({ ...prev, sourceType: "api", targetGroup: "Dynamic API" }))}
                        className={`px-2.5 py-1 rounded-md text-[10px] font-bold transition-all ${newCampaign.sourceType === 'api' ? 'bg-purple-600 text-white shadow-sm' : 'text-slate-400'}`}
                      >
                        Dynamic API Endpoint
                      </button>
                    </div>
                  </div>

                  {newCampaign.sourceType === 'api' ? (
                    <div className="space-y-2 pt-1">
                      <div>
                        <div className="flex items-center justify-between mb-1">
                          <label className="text-[10px] font-bold uppercase text-slate-500 dark:text-slate-400">Target REST API URL</label>
                          <button
                            type="button"
                            onClick={() => setNewCampaign(prev => ({ ...prev, apiUrl: "http://localhost:3001/api/campaign/mock-flight-passengers" }))}
                            className="text-[9px] font-mono text-purple-600 dark:text-purple-400 underline hover:opacity-80"
                          >
                            Fill Mock Flight API
                          </button>
                        </div>
                        <input
                          type="url"
                          required
                          value={newCampaign.apiUrl || ""}
                          onChange={e => setNewCampaign({ ...newCampaign, apiUrl: e.target.value })}
                          placeholder="https://api.yourdomain.com/v1/passengers"
                          className="w-full text-xs font-mono bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl px-3 py-2 outline-none focus:border-purple-500 text-slate-700 dark:text-slate-200 shadow-sm"
                        />
                      </div>

                      <div className="flex items-center justify-between gap-3 pt-1">
                        <button
                          type="button"
                          disabled={isTestingApi}
                          onClick={() => handleTestApiPreview(newCampaign.apiUrl)}
                          className="flex-1 py-2 px-3 bg-purple-600 hover:bg-purple-700 disabled:opacity-50 text-white rounded-xl font-bold text-[11px] flex items-center justify-center gap-2 shadow-sm transition-all"
                        >
                          {isTestingApi ? <RefreshCw size={13} className="animate-spin" /> : <Eye size={13} />}
                          Inspect / Preview API Contacts
                        </button>
                      </div>

                      <div className="pt-2 border-t border-purple-100/60 dark:border-purple-900/30 flex items-center justify-between">
                        <span className="text-[10px] font-black uppercase text-slate-500 font-mono flex items-center gap-1">
                          <Sliders size={11} /> Dialing Concurrency Pool Limit
                        </span>
                        <div className="flex items-center gap-2">
                          <input
                            type="range"
                            min="1"
                            max="10"
                            value={newCampaign.concurrencyLimit || 3}
                            onChange={e => setNewCampaign({ ...newCampaign, concurrencyLimit: parseInt(e.target.value) })}
                            className="w-24 accent-purple-600"
                          />
                          <span className="font-mono text-xs font-black text-purple-600 dark:text-purple-400 bg-purple-500/10 px-2 py-0.5 rounded">
                            {newCampaign.concurrencyLimit || 3} calls
                          </span>
                        </div>
                      </div>
                    </div>
                  ) : null}
                </div>
              )}

              <div>
                <label className="text-[10px] font-black uppercase tracking-wider text-slate-500 dark:text-slate-400 block mb-1">Bind Template Blueprint</label>
                <div className="relative">
                  <select 
                    value={newCampaign.template} onChange={e => setNewCampaign({...newCampaign, template: e.target.value})}
                    className="w-full text-xs font-bold bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl px-4 py-3 outline-none focus:border-[#714B67] focus:bg-white dark:focus:bg-slate-950 appearance-none cursor-pointer shadow-sm text-slate-700 dark:text-slate-200"
                    required
                  >
                    <option value="" disabled className="dark:bg-slate-900 bg-white">-- Select template link mapping --</option>
                    {templates.filter(t => {
                      if (newCampaign.type === 'AI Voice Call' || newCampaign.type === 'Voice') {
                        return t.channel === 'AI Voice Call' || t.channel === 'Voice';
                      }
                      return t.channel === newCampaign.type;
                    }).map(t => (
                      <option key={t.id} value={t.name} className="dark:bg-slate-900 bg-white">{t.name} ({t.id})</option>
                    ))}
                  </select>
                  <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center px-4 text-slate-450 border-l border-slate-200 dark:border-slate-800 text-[10px] font-bold font-mono">SELECT</div>
                </div>
              </div>

              {newCampaign.sourceType !== 'api' && (
                <div>
                  <label className="text-[10px] font-black uppercase tracking-wider text-slate-500 dark:text-slate-400 block mb-1">Target Group Filter</label>
                  <div className="relative">
                    <select 
                      value={newCampaign.targetGroup} onChange={e => setNewCampaign({...newCampaign, targetGroup: e.target.value})}
                      className="w-full text-xs font-bold bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl px-4 py-3 outline-none focus:border-[#714B67] focus:bg-white dark:focus:bg-slate-950 appearance-none cursor-pointer shadow-sm text-slate-700 dark:text-slate-200"
                      required
                    >
                      <option value="All">All Contacts (Unfiltered)</option>
                      {Array.from(new Set(customers.map(c => c.group).filter(Boolean))).map(grp => (
                        <option key={grp} value={grp}>{grp}</option>
                      ))}
                    </select>
                    <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center px-4 text-slate-450 border-l border-slate-200 dark:border-slate-800 text-[10px] font-bold font-mono">SELECT</div>
                  </div>
                </div>
              )}

              <button type="submit" className="w-full py-3 bg-[#714B67] hover:bg-[#86597b] text-white rounded-xl font-black text-xs uppercase tracking-widest shadow-md transition-all active:scale-98">
                {editingCampaignId ? "Save Changes" : "Deploy Campaign"}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* ── MODAL C: ADD NEW CONTACT ── */}
      {isAddContactModalOpen && (
        <div className="fixed inset-0 bg-slate-900/40 dark:bg-slate-950/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <form onSubmit={handleAddContact} className="bg-white dark:bg-[#0f172a] rounded-2xl shadow-2xl w-full max-w-md overflow-hidden text-slate-700 dark:text-slate-200 border dark:border-slate-800">
            <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between bg-slate-50 dark:bg-slate-900/40">
              <h2 className="text-sm font-black uppercase tracking-wider text-slate-800 dark:text-slate-100">Add New Contact</h2>
              <button type="button" onClick={() => setIsAddContactModalOpen(false)} className="text-slate-400 hover:text-slate-600 transition-colors"><X size={18} /></button>
            </div>
            <div className="p-6 space-y-4 font-sans">
              <div>
                <label className="text-[10px] font-black uppercase tracking-wider text-slate-500 dark:text-slate-400 block mb-1">Full Name</label>
                <input 
                  type="text" required placeholder="e.g. Bhavya Shah..." 
                  value={newContact.name} onChange={e => setNewContact({...newContact, name: e.target.value})}
                  className="w-full text-xs font-bold bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl px-4 py-2.5 outline-none focus:border-[#ff5a5f] focus:bg-white dark:focus:bg-slate-950 text-slate-700 dark:text-slate-200 transition-all shadow-sm" 
                />
              </div>

              <div>
                <label className="text-[10px] font-black uppercase tracking-wider text-slate-500 dark:text-slate-400 block mb-1">WhatsApp Phone Number</label>
                <input 
                  type="text" placeholder="e.g. +919876543210" 
                  value={newContact.phone} onChange={e => setNewContact({...newContact, phone: e.target.value})}
                  className="w-full text-xs font-bold bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl px-4 py-2.5 outline-none focus:border-[#ff5a5f] focus:bg-white dark:focus:bg-slate-950 text-slate-700 dark:text-slate-200 transition-all shadow-sm" 
                />
              </div>

              <div>
                <label className="text-[10px] font-black uppercase tracking-wider text-slate-500 dark:text-slate-400 block mb-1">Email Address</label>
                <input 
                  type="email" placeholder="e.g. bhavya@livepos.io" 
                  value={newContact.email} onChange={e => setNewContact({...newContact, email: e.target.value})}
                  className="w-full text-xs font-bold bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl px-4 py-2.5 outline-none focus:border-[#ff5a5f] focus:bg-white dark:focus:bg-slate-950 text-slate-700 dark:text-slate-200 transition-all shadow-sm" 
                />
              </div>

              <div>
                <label className="text-[10px] font-black uppercase tracking-wider text-slate-500 dark:text-slate-400 block mb-1">Group / Tag</label>
                <input 
                  type="text" placeholder="e.g. VIP, Newsletter, Leads..." 
                  value={newContact.group} onChange={e => setNewContact({...newContact, group: e.target.value})}
                  className="w-full text-xs font-bold bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl px-4 py-2.5 outline-none focus:border-[#ff5a5f] focus:bg-white dark:focus:bg-slate-950 text-slate-700 dark:text-slate-200 transition-all shadow-sm" 
                />
              </div>

              <button type="submit" className="w-full py-3 bg-[#ff5a5f] hover:bg-red-600 text-white rounded-xl font-black text-xs uppercase tracking-widest shadow-md transition-all active:scale-98">
                Add Contact
              </button>
            </div>
          </form>
        </div>
      )}

      {/* ── MODAL G: EDIT CONTACT ── */}
      {isEditContactModalOpen && editingContact && (
        <div className="fixed inset-0 bg-slate-900/40 dark:bg-slate-950/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <form onSubmit={handleEditContactSubmit} className="bg-white dark:bg-[#0f172a] rounded-2xl shadow-2xl w-full max-w-md overflow-hidden text-slate-700 dark:text-slate-200 border dark:border-slate-800">
            <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between bg-slate-50 dark:bg-slate-900/40">
              <h2 className="text-sm font-black uppercase tracking-wider text-slate-800 dark:text-slate-100">Edit Contact</h2>
              <button type="button" onClick={() => { setIsEditContactModalOpen(false); setEditingContact(null); }} className="text-slate-400 hover:text-slate-600 transition-colors"><X size={18} /></button>
            </div>
            <div className="p-6 space-y-4 font-sans">
              <div>
                <label className="text-[10px] font-black uppercase tracking-wider text-slate-500 dark:text-slate-400 block mb-1">Full Name</label>
                <input 
                  type="text" required placeholder="e.g. Bhavya Shah..." 
                  value={editingContact.name} onChange={e => setEditingContact({...editingContact, name: e.target.value})}
                  className="w-full text-xs font-bold bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl px-4 py-2.5 outline-none focus:border-[#ff5a5f] focus:bg-white dark:focus:bg-slate-950 text-slate-700 dark:text-slate-200 transition-all shadow-sm" 
                />
              </div>

              <div>
                <label className="text-[10px] font-black uppercase tracking-wider text-slate-500 dark:text-slate-400 block mb-1">WhatsApp Phone Number</label>
                <input 
                  type="text" placeholder="e.g. +919876543210" 
                  value={editingContact.phone || ""} onChange={e => setEditingContact({...editingContact, phone: e.target.value})}
                  className="w-full text-xs font-bold bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl px-4 py-2.5 outline-none focus:border-[#ff5a5f] focus:bg-white dark:focus:bg-slate-950 text-slate-700 dark:text-slate-200 transition-all shadow-sm" 
                />
              </div>

              <div>
                <label className="text-[10px] font-black uppercase tracking-wider text-slate-500 dark:text-slate-400 block mb-1">Email Address</label>
                <input 
                  type="email" placeholder="e.g. bhavya@livepos.io" 
                  value={editingContact.email || ""} onChange={e => setEditingContact({...editingContact, email: e.target.value})}
                  className="w-full text-xs font-bold bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl px-4 py-2.5 outline-none focus:border-[#ff5a5f] focus:bg-white dark:focus:bg-slate-950 text-slate-700 dark:text-slate-200 transition-all shadow-sm" 
                />
              </div>

              <div>
                <label className="text-[10px] font-black uppercase tracking-wider text-slate-500 dark:text-slate-400 block mb-1">Group / Tag</label>
                <input 
                  type="text" placeholder="e.g. VIP, Newsletter, Leads..." 
                  value={editingContact.group || ""} onChange={e => setEditingContact({...editingContact, group: e.target.value})}
                  className="w-full text-xs font-bold bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl px-4 py-2.5 outline-none focus:border-[#ff5a5f] focus:bg-white dark:focus:bg-slate-950 text-slate-700 dark:text-slate-200 transition-all shadow-sm" 
                />
              </div>

              <button type="submit" className="w-full py-3 bg-[#ff5a5f] hover:bg-red-600 text-white rounded-xl font-black text-xs uppercase tracking-widest shadow-md transition-all active:scale-98">
                Save Changes
              </button>
            </div>
          </form>
        </div>
      )}

      {/* ── MODAL D: VIEW HISTORIC CAMPAIGN RUN LOGS ── */}
      {isLogModalOpen && selectedCampaignForLogs && (
        <div className="fixed inset-0 bg-slate-900/40 dark:bg-slate-950/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-[#0f172a] rounded-2xl shadow-2xl w-full max-w-4xl overflow-hidden text-slate-700 dark:text-slate-200 border dark:border-slate-800 animate-in fade-in zoom-in-95 duration-150">
            <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between bg-slate-50 dark:bg-slate-900/40">
              <div>
                <h2 className="text-sm font-black uppercase tracking-wider text-slate-800 dark:text-slate-100">Campaign Dispatch History Logs</h2>
                <p className="text-[10px] text-slate-500 dark:text-slate-400 font-mono mt-0.5">Campaign: <strong className="text-slate-750 dark:text-white">{selectedCampaignForLogs.name}</strong></p>
              </div>
              <button type="button" onClick={() => setIsLogModalOpen(false)} className="text-slate-400 hover:text-slate-655 transition-colors"><X size={18} /></button>
            </div>
            <div className="p-6 font-sans">
              <div className="max-h-[480px] overflow-y-auto border border-slate-100 dark:border-slate-800/80 rounded-xl">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-slate-150 dark:border-slate-800 text-[10px] font-black uppercase tracking-wider text-slate-400 bg-slate-55 dark:bg-slate-900/10 font-mono">
                      <th className="p-3 pl-4">Timestamp</th>
                      <th className="p-3">Recipient</th>
                      <th className="p-3">Status</th>
                      <th className="p-3 pr-4">Details/Error</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800 font-medium text-slate-600 dark:text-slate-350">
                    {campaignLogs.length === 0 ? (
                      <tr>
                        <td colSpan="4" className="p-8 text-center text-slate-400 italic">No execution logs found for this campaign.</td>
                      </tr>
                    ) : (
                      campaignLogs.map(log => (
                        <tr key={log.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-900/20">
                          <td className="p-3 pl-4 font-mono text-[10px] text-slate-400">{new Date(log.createdAt).toLocaleString()}</td>
                          <td className="p-3 font-mono text-[10px] text-slate-750 dark:text-white select-all">{log.recipient}</td>
                          <td className="p-3">
                            <span className={`px-2 py-0.5 rounded text-[10px] font-bold border font-mono ${
                              log.status === 'SUCCESS' 
                                ? 'bg-emerald-50 dark:bg-emerald-950/20 text-emerald-600 dark:text-emerald-400 border-emerald-150' 
                                : 'bg-rose-50 dark:bg-rose-950/20 text-rose-600 dark:text-rose-455 border-rose-150'
                            }`}>
                              {log.status}
                            </span>
                          </td>
                          <td className="p-3 pr-4 text-slate-450 dark:text-slate-500 font-mono text-[10px] break-words max-w-md" title={log.error}>
                            {log.error || <span className="text-emerald-500 font-bold">Delivered</span>}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
              <div className="flex justify-end mt-4">
                <button 
                  type="button" 
                  onClick={() => setIsLogModalOpen(false)}
                  className="px-4 py-2 bg-slate-900 dark:bg-slate-800 hover:bg-slate-800 text-white font-bold text-xs uppercase tracking-wider rounded-xl transition-all"
                >
                  Close logs
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ── MODAL E: GATEWAY API CONFIGURATIONS ── */}
      {isSettingsModalOpen && (
        <div className="fixed inset-0 bg-slate-900/40 dark:bg-slate-950/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-[#0f172a] rounded-2xl shadow-2xl w-full max-w-4xl overflow-hidden text-slate-700 dark:text-slate-200 border dark:border-slate-800">
            <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between bg-slate-50 dark:bg-slate-900/40">
              <div className="flex items-center gap-2">
                <Shield size={16} className="text-slate-400" />
                <h2 className="text-sm font-black uppercase tracking-wider text-slate-800 dark:text-slate-100">Gateway API Configurations</h2>
              </div>
              <div className="flex items-center gap-4">
                <span className="text-[10px] text-emerald-500 font-mono font-bold uppercase tracking-wider flex items-center gap-1">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" /> Settings Auto-Saved
                </span>
                <button type="button" onClick={() => setIsSettingsModalOpen(false)} className="text-slate-400 hover:text-slate-600 transition-colors"><X size={18} /></button>
              </div>
            </div>
            <div className="p-6 grid grid-cols-1 md:grid-cols-3 gap-5 font-sans">
              
              <div className="space-y-3 p-4 rounded-xl bg-slate-50/50 dark:bg-slate-900/20 border border-slate-200/50 dark:border-slate-850">
                <span className="text-[10px] font-black uppercase tracking-wider text-slate-500 font-mono flex items-center gap-1.5"><Mail size={12}/> Gmail SMTP Gateway</span>
                <div className="grid grid-cols-1 gap-2">
                  <input 
                    type="text" 
                    placeholder="Gmail Username (e.g. support@livepos.com)"
                    value={config.gmailUser}
                    onChange={e => handleConfigChange("gmailUser", e.target.value)}
                    className="w-full text-xs font-semibold bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg px-3 py-2 outline-none focus:border-slate-500 dark:focus:border-slate-650 text-slate-700 dark:text-slate-200 shadow-sm"
                  />
                  <select
                    value={config.gmailVaultKeyId}
                    onChange={e => handleConfigChange("gmailVaultKeyId", e.target.value)}
                    className="w-full text-xs font-semibold bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg px-3 py-2 outline-none focus:border-slate-500 dark:focus:border-slate-650 text-slate-700 dark:text-slate-200 shadow-sm"
                  >
                    <option value="">Or Link Vault Password Key...</option>
                    {apiKeys.map(k => (
                      <option key={k.id} value={k.id}>{k.name} ({k.provider})</option>
                    ))}
                  </select>
                  <input 
                    type="password" 
                    placeholder={config.gmailVaultKeyId ? "Using linked Vault key..." : "Gmail App Password"}
                    value={config.gmailPass}
                    onChange={e => handleConfigChange("gmailPass", e.target.value)}
                    disabled={!!config.gmailVaultKeyId}
                    className="w-full text-xs font-mono bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg px-3 py-2 outline-none focus:border-slate-500 dark:focus:border-slate-650 text-slate-700 dark:text-slate-200 shadow-sm disabled:opacity-50"
                  />
                </div>
              </div>

              <div className="space-y-3 p-4 rounded-xl bg-slate-50/50 dark:bg-slate-900/20 border border-slate-200/50 dark:border-slate-850">
                <span className="text-[10px] font-black uppercase tracking-wider text-slate-500 font-mono flex items-center gap-1.5"><MessageSquare size={12}/> WhatsApp API Gateway</span>
                <div className="grid grid-cols-1 gap-2">
                  <select
                    value={config.whatsappVaultKeyId}
                    onChange={e => handleConfigChange("whatsappVaultKeyId", e.target.value)}
                    className="w-full text-xs font-semibold bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg px-3 py-2 outline-none focus:border-slate-500 dark:focus:border-slate-650 text-slate-700 dark:text-slate-200 shadow-sm"
                  >
                    <option value="">Or Link Vault API Key...</option>
                    {apiKeys.map(k => (
                      <option key={k.id} value={k.id}>{k.name} ({k.provider})</option>
                    ))}
                  </select>
                  <input 
                    type="password" 
                    placeholder={config.whatsappVaultKeyId ? "Using linked Vault key..." : "Meta Authorization API Token"}
                    value={config.whatsappApiKey}
                    onChange={e => handleConfigChange("whatsappApiKey", e.target.value)}
                    disabled={!!config.whatsappVaultKeyId}
                    className="w-full text-xs font-mono bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg px-3 py-2 outline-none focus:border-slate-500 dark:focus:border-slate-650 text-slate-700 dark:text-slate-200 shadow-sm disabled:opacity-50"
                  />
                  <input 
                    type="text" 
                    placeholder="WhatsApp Registered Phone ID"
                    value={config.whatsappPhoneId}
                    onChange={e => handleConfigChange("whatsappPhoneId", e.target.value)}
                    className="w-full text-xs font-semibold bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg px-3 py-2 outline-none focus:border-slate-500 dark:focus:border-slate-650 text-slate-700 dark:text-slate-200 shadow-sm"
                  />
                </div>
              </div>

              <div className="space-y-3 p-4 rounded-xl bg-purple-50/50 dark:bg-purple-950/20 border border-purple-200/50 dark:border-purple-900/40">
                <span className="text-[10px] font-black uppercase tracking-wider text-purple-600 dark:text-purple-400 font-mono flex items-center gap-1.5">
                  <Server size={12}/> Asterisk / ai-sip Gateway
                </span>
                <div className="grid grid-cols-1 gap-2">
                  <input 
                    type="text" 
                    placeholder="Gateway REST URL (http://localhost:5000)"
                    value={config.voiceGatewayUrl}
                    onChange={e => handleConfigChange("voiceGatewayUrl", e.target.value)}
                    className="w-full text-xs font-mono bg-white dark:bg-slate-950 border border-purple-200 dark:border-purple-900/50 rounded-lg px-3 py-2 outline-none focus:border-purple-500 text-slate-700 dark:text-slate-200 shadow-sm"
                  />
                  <input 
                    type="text" 
                    placeholder="Caller ID / Trunk Line (e.g. 100)"
                    value={config.voiceCallerId}
                    onChange={e => handleConfigChange("voiceCallerId", e.target.value)}
                    className="w-full text-xs font-semibold bg-white dark:bg-slate-950 border border-purple-200 dark:border-purple-900/50 rounded-lg px-3 py-2 outline-none focus:border-purple-500 text-slate-700 dark:text-slate-200 shadow-sm"
                  />
                  <p className="text-[9px] text-slate-400 font-mono">
                    Routes outbound ARI calls via ai-sip gateway.
                  </p>
                </div>
              </div>

            </div>
          </div>
        </div>
      )}

      {/* ── MODAL F: TEMPLATE PREVIEW LAYOUT ── */}
      {isPreviewModalOpen && activeTemplate && (
        <div className="fixed inset-0 bg-slate-900/40 dark:bg-slate-950/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-[#0f172a] rounded-2xl shadow-2xl w-full max-w-3xl overflow-hidden text-slate-700 dark:text-slate-200 border dark:border-slate-800">
            <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between bg-slate-50 dark:bg-slate-900/40">
              <div>
                <h2 className="text-sm font-black uppercase tracking-wider text-slate-800 dark:text-slate-100 font-sans">Template Preview Layout</h2>
                <p className="text-[10px] text-slate-500 font-mono mt-0.5">Blueprint: <strong>{activeTemplate.name}</strong> ({activeTemplate.channel})</p>
              </div>
              <button type="button" onClick={() => setIsPreviewModalOpen(false)} className="text-slate-400 hover:text-slate-650 transition-colors"><X size={18} /></button>
            </div>
            <div className="p-6 font-sans">
              <div className="border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden bg-white dark:bg-slate-950 shadow-inner h-96 flex">
                {activeTemplate.channel === 'Gmail' ? (
                  <iframe 
                    srcDoc={activeTemplate.content} 
                    title="HTML Blueprint Preview" 
                    className="w-full h-full border-none bg-white"
                    sandbox="allow-same-origin"
                  />
                ) : (
                  <div className="p-6 overflow-y-auto w-full font-mono text-xs whitespace-pre-wrap leading-relaxed text-slate-800 dark:text-slate-200 bg-slate-50 dark:bg-slate-950">
                    {activeTemplate.content}
                  </div>
                )}
              </div>
              <div className="flex justify-end mt-4">
                <button 
                  type="button" 
                  onClick={() => setIsPreviewModalOpen(false)}
                  className="px-5 py-2.5 bg-slate-900 dark:bg-slate-800 hover:bg-slate-850 text-white font-bold text-xs uppercase tracking-wider rounded-xl transition-all"
                >
                  Close Preview
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ── MODAL G: DYNAMIC API CONTACTS PREVIEWER ── */}
      {isApiPreviewModalOpen && (
        <div className="fixed inset-0 bg-slate-900/40 dark:bg-slate-950/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-[#0f172a] rounded-2xl shadow-2xl w-full max-w-4xl overflow-hidden text-slate-700 dark:text-slate-200 border dark:border-slate-800 animate-in fade-in zoom-in-95 duration-150 flex flex-col max-h-[85vh]">
            <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between bg-slate-50 dark:bg-slate-900/40">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-lg bg-purple-500/10 text-purple-600 dark:text-purple-400 flex items-center justify-center border border-purple-500/20">
                  <Database size={16} />
                </div>
                <div>
                  <h2 className="text-sm font-black uppercase tracking-wider text-slate-800 dark:text-slate-100 font-sans">
                    Dynamic API Customer Audience Inspector
                  </h2>
                  <p className="text-[10px] text-slate-500 dark:text-slate-400 font-mono mt-0.5">
                    Live payload parsed from: <strong className="text-purple-600 dark:text-purple-400">{apiPreviewResult?.endpoint}</strong>
                  </p>
                </div>
              </div>
              <button type="button" onClick={() => setIsApiPreviewModalOpen(false)} className="text-slate-400 hover:text-slate-650 transition-colors"><X size={18} /></button>
            </div>

            <div className="p-6 font-sans overflow-y-auto flex-1 space-y-4">
              {apiPreviewResult?.success ? (
                <>
                  <div className="grid grid-cols-3 gap-4">
                    <div className="p-3 bg-purple-50/50 dark:bg-purple-950/20 border border-purple-100 dark:border-purple-900/30 rounded-xl">
                      <span className="text-[10px] font-black uppercase font-mono text-purple-600 dark:text-purple-400 block">Total Records Fetched</span>
                      <span className="text-lg font-black text-slate-800 dark:text-white mt-1 block">{apiPreviewResult.totalRecords}</span>
                    </div>
                    <div className="p-3 bg-emerald-50/50 dark:bg-emerald-950/20 border border-emerald-100 dark:border-emerald-900/30 rounded-xl">
                      <span className="text-[10px] font-black uppercase font-mono text-emerald-600 dark:text-emerald-400 block">Valid Phone Contacts</span>
                      <span className="text-lg font-black text-slate-800 dark:text-white mt-1 block">{apiPreviewResult.validContacts}</span>
                    </div>
                    <div className="p-3 bg-indigo-50/50 dark:bg-indigo-950/20 border border-indigo-100 dark:border-indigo-900/30 rounded-xl">
                      <span className="text-[10px] font-black uppercase font-mono text-indigo-600 dark:text-indigo-400 block">Detected Meta Variables</span>
                      <div className="flex flex-wrap gap-1 mt-1">
                        {apiPreviewResult.detectedVariables?.map(v => (
                          <span key={v} className="text-[9px] font-mono font-bold bg-white dark:bg-slate-850 px-1.5 py-0.5 rounded border border-indigo-200 dark:border-indigo-800 text-indigo-600 dark:text-indigo-400">
                            {`{{${v}}}`}
                          </span>
                        ))}
                      </div>
                    </div>
                  </div>

                  <div className="border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden shadow-sm">
                    <div className="bg-slate-50/70 dark:bg-slate-900/40 px-4 py-2 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
                      <span className="text-[10px] font-black uppercase text-slate-500 font-mono">Parsed Contact Records (Sample Preview)</span>
                      <span className="text-[10px] font-mono text-slate-400">Showing first {Math.min(10, apiPreviewResult.sample?.length || 0)} rows</span>
                    </div>
                    <div className="overflow-x-auto max-h-64">
                      <table className="w-full text-left border-collapse text-xs">
                        <thead>
                          <tr className="border-b border-slate-200/60 dark:border-slate-800 text-[10px] font-black uppercase tracking-wider text-slate-400 bg-slate-50/30 dark:bg-slate-900/10 font-mono">
                            <th className="p-3 pl-4">Name</th>
                            <th className="p-3">Phone Number</th>
                            <th className="p-3">Dynamic Payload Meta</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 dark:divide-slate-800 font-medium text-slate-600 dark:text-slate-350">
                          {apiPreviewResult.sample?.map((item, idx) => (
                            <tr key={idx} className="hover:bg-slate-50/50 dark:hover:bg-slate-900/20">
                              <td className="p-3 pl-4 font-black text-slate-800 dark:text-slate-200">{item.name}</td>
                              <td className="p-3 font-mono text-[11px] font-bold text-purple-600 dark:text-purple-400 flex items-center gap-1">
                                <Smartphone size={12} className="text-slate-400" /> {item.phone}
                              </td>
                              <td className="p-3 font-mono text-[10px] text-slate-500">
                                <div className="flex flex-wrap gap-1.5">
                                  {Object.entries(item)
                                    .filter(([k]) => !['name', 'phone'].includes(k))
                                    .map(([k, v]) => (
                                      <span key={k} className="bg-slate-100 dark:bg-slate-800 px-2 py-0.5 rounded text-slate-600 dark:text-slate-300">
                                        <strong className="text-slate-400">{k}:</strong> {String(v)}
                                      </span>
                                    ))}
                                </div>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </>
              ) : (
                <div className="p-8 text-center bg-rose-50/50 dark:bg-rose-950/20 border border-rose-200 dark:border-rose-900/30 rounded-xl space-y-2">
                  <p className="text-xs font-black text-rose-600 dark:text-rose-400">Failed to fetch data from API endpoint</p>
                  <p className="text-[11px] font-mono text-slate-500">{apiPreviewResult?.error || "Unknown response format"}</p>
                </div>
              )}

              <div className="flex justify-end pt-2">
                <button
                  type="button"
                  onClick={() => setIsApiPreviewModalOpen(false)}
                  className="px-5 py-2.5 bg-slate-900 dark:bg-slate-800 hover:bg-slate-700 text-white font-bold text-xs uppercase tracking-wider rounded-xl transition-all"
                >
                  Done
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}


