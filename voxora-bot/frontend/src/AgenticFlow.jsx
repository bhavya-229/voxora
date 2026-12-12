import { showAlert, showSuccess, showError, showWarning, showConfirm } from './utils/alertHelper';
/**
 * @file AgenticFlow.jsx
 * @description Core canvas editor page for the Agentic Flow framework. Enables users to drag, drop, 
 * connect, and configure individual AI nodes (Prompt, API, Logic, Redirect, etc.) utilizing ReactFlow.
 */
import React, { useState, useEffect, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  ReactFlow,
  Background,
  Controls,
  ReactFlowProvider,
  useReactFlow,
  MiniMap
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import { useFlowStore } from './store/useFlowStore';
import {
  MessageSquare, Code, Zap, ChevronDown, Bot,
  Plus, Settings, X, Sliders, Check, Save,
  Activity, Lock, Undo2, Redo2, GitBranch, Milestone, MessageCircle, Trash2, List,
  Sun, Moon, FileCode2
} from 'lucide-react';
import API from './utils/apiClient';
import ThemeToggleButton from './components/ThemeToggleButton';

// Import decoupled constants
import { systemVariables, inputCls, selectCls } from './components/AgenticFlow/common/constants';

// Import decoupled common UI components
import PaletteItem from './components/AgenticFlow/common/PaletteItem';

// Import decoupled custom nodes & edges
import { nodeTypes } from './components/AgenticFlow/nodes';
import CustomDeletableEdge from './components/AgenticFlow/edges/CustomDeletableEdge';

// Import decoupled property drawers
import NodeIdentityCard from './components/AgenticFlow/drawers/NodeIdentityCard';
import PromptNodeConfig from './components/AgenticFlow/drawers/PromptNodeConfig';
import ApiNodeConfig from './components/AgenticFlow/drawers/ApiNodeConfig';
import SnippetNodeConfig from './components/AgenticFlow/drawers/SnippetNodeConfig';
import MilestoneNodeConfig from './components/AgenticFlow/drawers/MilestoneNodeConfig';
import RedirectNodeConfig from './components/AgenticFlow/drawers/RedirectNodeConfig';
import CommentNodeConfig from './components/AgenticFlow/drawers/CommentNodeConfig';
import LLMSettings from './components/AgenticFlow/drawers/LLMSettings';
import CallSettings from './components/AgenticFlow/drawers/CallSettings';
import EdgesSettings from './components/AgenticFlow/drawers/EdgesSettings';

// Import decoupled modals
import SettingsModal from './components/AgenticFlow/modals/SettingsModal';
import WorkspaceModeModal from './components/AgenticFlow/modals/WorkspaceModeModal';

// Import decoupled tabs
import ConfigureTab from './components/AgenticFlow/tabs/ConfigureTab';
import KnowledgeBaseTab from './components/AgenticFlow/tabs/KnowledgeBaseTab';
import ActivityTab from './components/AgenticFlow/tabs/ActivityTab';
import VariablesTab from './components/AgenticFlow/tabs/VariablesTab';
import SetupAI from './components/SetupAI';

const edgeTypes = {
  default: CustomDeletableEdge,
};

// ==========================================
// MAIN INNER CANVAS COMPONENT
// ==========================================

/**
 * AgenticCanvasInner - Component that manages the flow editor canvas interface.
 * Handles state sync, connection validations, sidebar configuration drawers, 
 * simulated chat history polling, auto-saving logic, and canvas render/interactions.
 */
function AgenticCanvasInner() {
  const { screenToFlowPosition } = useReactFlow();
  const navigate = useNavigate();
  const { 
    groups, activeGroupId, setActiveGroup, createGroup, 
    onNodesChange, onEdgesChange, onConnect, dropNode, 
    selectedNodeId, setSelectedNodeId, updateNodeData, 
    fetchFlow, saveFlow, isLoading,
    deleteNode, deleteVariant, // ⚡ Deletion Actions from Store
    undo, redo, past, future, takeSnapshot, // ⚡ Undo/Redo functionality
    isDirty,
    agentPools, setAgentPools,
    darkMode, toggleDarkMode,
    toast
  } = useFlowStore();

  const { id: routeAgentId } = useParams();
  const targetAgentId = routeAgentId || "default-local-agent-id";

  const currentGroup = groups.find(g => g.id === activeGroupId) || groups[0];
  const selectedNode = currentGroup?.canvasData?.nodes?.find(n => n.id === selectedNodeId);

  // Verify trial / subscription status
  useEffect(() => {
    API.get("/auth/me")
      .then(res => {
        if (res.data?.success && res.data.user) {
          const u = res.data.user;

          // If user has an active paid subscription that hasn't expired yet, always allow access
          const hasActiveSub = u.is_subscribed &&
            u.subscription_ends_at &&
            new Date(u.subscription_ends_at) > new Date();

          if (hasActiveSub) return; // Paid plan — no trial check needed

          // Fall back to 14-day trial check for free/expired users
          const trialTotalDays = 14;
          const createdDate = new Date(u.created_at);
          const expiryDate = new Date(createdDate.getTime() + trialTotalDays * 24 * 60 * 60 * 1000);
          const now = new Date();
          const diffDays = Math.ceil((expiryDate.getTime() - now.getTime()) / (24 * 60 * 60 * 1000));
          if (diffDays <= 0) {
            showAlert("Your free trial has expired. Access to the flow builder is locked.");
            navigate("/dashboard");
          }
        }
      })
      .catch(err => {
        console.error("Failed to verify trial status in flow editor:", err);
      });
  }, [navigate]);

  useEffect(() => {
    if (routeAgentId) {
      localStorage.setItem('recently_used_agent_id', routeAgentId);
    }
  }, [routeAgentId]);

  useEffect(() => {
    fetchFlow(targetAgentId);
  }, [fetchFlow, targetAgentId]);

  useEffect(() => {
    const handleBeforeUnload = (e) => {
      if (isDirty) {
        e.preventDefault();
        e.returnValue = '';
      }
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [isDirty]);

  /**
   * handleBack - Triggers navigation back to the main Dashboard panel.
   * Warns the user of unsaved changes and offers to save the state before navigating.
   */
  const handleBack = async () => {
    if (isDirty) {
      const save = (await showConfirm("You have unsaved changes. Would you like to save them before leaving?")).isConfirmed;
      if (save) {
        await saveFlow(targetAgentId);
      }
    }
    navigate('/dashboard');
  };

  /**
   * isValidConnection - Validation callback for canvas edge connections.
   * Restricts connections such that non-global target nodes cannot have multiple incoming edges.
   */
  const isValidConnection = useCallback((connection) => {
    const nodes = currentGroup?.canvasData?.nodes || [];
    const edges = currentGroup?.canvasData?.edges || [];
    
    const targetNode = nodes.find(n => n.id === connection.target);
    if (!targetNode) return true;
    
    const isGlobal = targetNode.data?.globalNode === true;
    if (isGlobal) return true;
    
    const hasIncoming = edges.some(e => e.target === connection.target);
    return !hasIncoming;
  }, [currentGroup]);

  useEffect(() => {
    const handleKeyDown = (e) => {
      const isInput = ['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName);
      if (isInput) return;

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        undo();
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        redo();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [undo, redo]);

  const [activeTab, setActiveTab] = useState('AgenticFlow');
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [showNewGroupInput, setShowNewGroupInput] = useState(false);
  const [newGroupName, setNewGroupName] = useState('');
  
  // ==================== STUDIO LOCK & SETTINGS STATE ====================
  const [isLocked, setIsLocked] = useState(true);
  const [showEntryPopup, setShowEntryPopup] = useState(true);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [selectedEdgeId, setSelectedEdgeId] = useState(null);

  // ==================== STATE HOOKS ====================
  const [drawerLabel, setDrawerLabel] = useState('');
  const [drawerPrompt, setDrawerPrompt] = useState('');
  const [drawerIsStatic, setDrawerIsStatic] = useState(false);
  const [drawerGlobalNode, setDrawerGlobalNode] = useState(false);
  const handleGlobalNodeToggleChange = (checked) => {
    if (!checked && selectedNodeId) {
      const edges = currentGroup?.canvasData?.edges || [];
      const incomingEdges = edges.filter(e => e.target === selectedNodeId);
      if (incomingEdges.length > 1) {
        useFlowStore.getState().showToast("This is a global node with multiple incoming connections. To turn off Global Node Scope, you must first delete those connections.", "error");
        useFlowStore.getState().highlightIncomingEdges(selectedNodeId);
        return;
      }
    }
    setDrawerGlobalNode(checked);
  };
  const [drawerUseAI, setDrawerUseAI] = useState(false);
  const [drawerSaveResponse, setDrawerSaveResponse] = useState(false);
  const [drawerVariable, setDrawerVariable] = useState('');
  const [drawerSkipInput, setDrawerSkipInput] = useState(false);
  const [drawerValidationType, setDrawerValidationType] = useState('none');
  const [drawerValidationErrorMessage, setDrawerValidationErrorMessage] = useState('');
  const [drawerStrictGuardrails, setDrawerStrictGuardrails] = useState(false);
  const [drawerEnableKnowledgeBase, setDrawerEnableKnowledgeBase] = useState(true);
  const [drawerShowUser, setDrawerShowUser] = useState(true);
  const [drawerFormattingStyle, setDrawerFormattingStyle] = useState('standard');
  const [drawerResponseType, setDrawerResponseType] = useState('text');
  const [drawerQuickReplies, setDrawerQuickReplies] = useState([]);
  const [drawerDateLockPast, setDrawerDateLockPast] = useState(true);
  const [drawerTimeMin, setDrawerTimeMin] = useState('09:00');
  const [drawerTimeMax, setDrawerTimeMax] = useState('23:59');
  const [drawerVariableMappings, setDrawerVariableMappings] = useState([]);
  const [drawerExtractionType, setDrawerExtractionType] = useState('raw');
  const [newCustomVarName, setNewCustomVarName] = useState('');

  // Common LLM & Call Settings
  const [drawerProvider, setDrawerProvider] = useState('gemini');
  const [drawerModel, setDrawerModel] = useState('gemini-2.5-flash-lite');
  const [drawerTemperature, setDrawerTemperature] = useState(0.15);
  const [drawerMaxTokens, setDrawerMaxTokens] = useState(200);
  const [drawerTopP, setDrawerTopP] = useState(0.9);
  const [drawerFreqPenalty, setDrawerFreqPenalty] = useState(1.0);
  const [drawerPresPenalty, setDrawerPresPenalty] = useState(1.0);
  const [drawerStopSequences, setDrawerStopSequences] = useState('');
  const [drawerAsrSettings, setDrawerAsrSettings] = useState(false);
  const [drawerVadSettings, setDrawerVadSettings] = useState(false);

  // Snippet Node Specific State
  const [drawerSnippetName, setDrawerSnippetName] = useState('');
  const [drawerSnippetUsage, setDrawerSnippetUsage] = useState('Within workflow');
  const [drawerWaitForResult, setDrawerWaitForResult] = useState(true);
  const [drawerSpeakDuringExecution, setDrawerSpeakDuringExecution] = useState(false);
  const [drawerSystemParams, setDrawerSystemParams] = useState('');

  // Action Node Specific State
  const [drawerActionType, setDrawerActionType] = useState('Transfer');
  const [drawerEndMessage, setDrawerEndMessage] = useState('');
  const [drawerTargetPoolId, setDrawerTargetPoolId] = useState('');
  const [drawerTransferReason, setDrawerTransferReason] = useState('');
  const [drawerWebhookUrl, setDrawerWebhookUrl] = useState('');
  const [drawerWebhookMethod, setDrawerWebhookMethod] = useState('POST');
  const [drawerSaveResponseVariable, setDrawerSaveResponseVariable] = useState('');
  const [drawerWebhookQuery, setDrawerWebhookQuery] = useState([]);
  const [drawerWebhookHeaders, setDrawerWebhookHeaders] = useState([]);
  const [drawerEmailRecipient, setDrawerEmailRecipient] = useState('');
  const [drawerEmailSubject, setDrawerEmailSubject] = useState('');
  const [drawerEmailBody, setDrawerEmailBody] = useState('');
  const [drawerWebhookAuthType, setDrawerWebhookAuthType] = useState('');
  const [drawerWebhookAuthBasicUsername, setDrawerWebhookAuthBasicUsername] = useState('');
  const [drawerWebhookAuthBasicPassword, setDrawerWebhookAuthBasicPassword] = useState('');
  const [drawerWebhookAuthBearerToken, setDrawerWebhookAuthBearerToken] = useState('');
  const [drawerWebhookBodyType, setDrawerWebhookBodyType] = useState('default');
  const [drawerWebhookBodyJson, setDrawerWebhookBodyJson] = useState('');

  // Redirect Node Specific State
  const [drawerRedirectType, setDrawerRedirectType] = useState('flow');
  const [drawerTargetFlowId, setDrawerTargetFlowId] = useState('');
  
  // Custom Tab Sub-States
  const [activeConfigureSubTab, setActiveConfigureSubTab] = useState('Goals');
  const [activeActivitySubTab, setActiveActivitySubTab] = useState('User Sessions');
  const [selectedSessionId, setSelectedSessionId] = useState(null);
  const [sessionMessages, setSessionMessages] = useState([]);
  const [sessionsList, setSessionsList] = useState([]);
  const [loadingSessions, setLoadingSessions] = useState(false);
  const [kbSearchQuery, setKbSearchQuery] = useState("");
  const [kbResources, setKbResources] = useState([
    { id: '1', name: 'insurance_claim_manual.pdf', type: 'PDF File', size: '345 KB', date: '2026-06-08', status: 'Active' },
    { id: '2', name: 'https://insurance-help.com/policy-rules', type: 'Website Scraper', size: '15 Pages', date: '2026-06-09', status: 'Active' }
  ]);
  const [newKbUrl, setNewKbUrl] = useState("");
  const [newKbText, setNewKbText] = useState("");
  const [newKbTextTitle, setNewKbTextTitle] = useState("");
  const [chatInputText, setChatInputText] = useState("");
  const [copiedText, setCopiedText] = useState("");
  const [apiLogSearchQuery, setApiLogSearchQuery] = useState("");
  const [auditLogs, setAuditLogs] = useState([]);
  const [loadingAudit, setLoadingAudit] = useState(false);
  const [drawerCustomGuardrails, setDrawerCustomGuardrails] = useState('');
  const [autoSaveEnabled, setAutoSaveEnabled] = useState(() => {
    return localStorage.getItem('agentic_autosave') !== 'false';
  });

  /**
   * handleSendChatMessage - Dispatches a user test chat message to the simulation session backend.
   * Appends a temporary UI message and polls/reloads the session history from apiClient.
   */
  const handleSendChatMessage = async (e) => {
    e.preventDefault();
    if (!chatInputText.trim() || !selectedSessionId) return;
    const userMsgText = chatInputText.trim();
    setChatInputText("");
    
    const tempUserMsg = {
      id: `temp-user-${Date.now()}`,
      role: 'user',
      content: userMsgText,
      sent_at: new Date().toISOString()
    };
    setSessionMessages(prev => [...prev, tempUserMsg]);

    try {
      const res = await API.post(`/chat/sessions/${selectedSessionId}/messages`, {
        role: 'user',
        content: userMsgText
      });
      if (res.data) {
        const msgRes = await API.get(`/chat/sessions/${selectedSessionId}/messages`);
        if (Array.isArray(msgRes.data)) {
          setSessionMessages(msgRes.data);
        }
        const sessionsRes = await API.get('/chat/sessions');
        if (Array.isArray(sessionsRes.data)) {
          const filtered = sessionsRes.data.filter(s => s.agent_id === targetAgentId);
          setSessionsList(filtered);
        }
      }
    } catch (err) {
      console.error("Failed to send chat message:", err);
    }
  };

  /**
   * handleCreateDemoSession - Registers a new simulation session to test the chatbot's flow.
   * Refreshes active sessions lists and focuses the chat simulator on the newly created session.
   */
  const handleCreateDemoSession = async () => {
    try {
      const res = await API.post('/chat/sessions', {
        agent_id: targetAgentId,
        channel: 'chat',
        user_identifier: `User Demo ${Math.floor(1000 + Math.random() * 9000)}`,
        active_flow_id: activeGroupId
      });
      if (res.data?.id) {
        const sessionsRes = await API.get('/chat/sessions');
        if (Array.isArray(sessionsRes.data)) {
          const filtered = sessionsRes.data.filter(s => s.agent_id === targetAgentId);
          setSessionsList(filtered);
          setSelectedSessionId(res.data.id);
        }
      }
    } catch (err) {
      console.error("Failed to create demo session:", err);
    }
  };

  /**
   * copyToClipboard - Writes a given text string to the system clipboard.
   * Displays temporary feedback matching the specified key.
   */
  const copyToClipboard = (text, key) => {
    navigator.clipboard.writeText(text);
    setCopiedText(key);
    setTimeout(() => setCopiedText(""), 2000);
  };

  // Fetch sessions list when Activity or Configure tab is active
  useEffect(() => {
    if (activeTab !== 'Activity' && activeTab !== 'Configure') return;

    const loadSessions = async (silent = false) => {
      if (!silent) setLoadingSessions(true);
      try {
        const res = await API.get('/chat/sessions');
        if (Array.isArray(res.data)) {
          const filtered = res.data.filter(s => s.agent_id === targetAgentId);
          setSessionsList(filtered);
          if (filtered.length > 0 && !selectedSessionId) {
            setSelectedSessionId(filtered[0].id);
          }
        }
      } catch (err) {
        console.error("Failed to load sessions:", err);
      } finally {
        if (!silent) setLoadingSessions(false);
      }
    };

    loadSessions();

    // Set up polling interval every 4 seconds
    const interval = setInterval(() => {
      loadSessions(true);
    }, 4000);

    // Also reload when window gains focus
    const handleFocus = () => {
      loadSessions(true);
    };
    window.addEventListener('focus', handleFocus);

    return () => {
      clearInterval(interval);
      window.removeEventListener('focus', handleFocus);
    };
  }, [activeTab, targetAgentId, selectedSessionId]);

  // Fetch chat messages when selectedSessionId changes
  useEffect(() => {
    if (selectedSessionId && activeTab === 'Activity') {
      const loadMessages = async () => {
        try {
          const res = await API.get(`/chat/sessions/${selectedSessionId}/messages`);
          if (Array.isArray(res.data)) {
            setSessionMessages(res.data);
          }
        } catch (err) {
          console.error("Failed to load messages:", err);
        }
      };
      loadMessages();
    }
  }, [selectedSessionId, activeTab]);
  
  useEffect(() => {
    const fetchPools = async () => {
      try {
        const res = await API.get('/livechat/pools');
        if (Array.isArray(res.data)) {
          setAgentPools(res.data);
        }
      } catch (err) {
        console.error("Failed to fetch pools:", err);
      }
    };
    fetchPools();
  }, [setAgentPools]);

  /**
   * loadAuditLogs - Fetches the structural mutation logs for this agent.
   * Stores the returned audit events array inside the local store/view layer.
   */
  const loadAuditLogs = useCallback(async () => {
    setLoadingAudit(true);
    try {
      const res = await API.get(`/agents/${targetAgentId}/flow/audit-logs`);
      if (res.data?.success && Array.isArray(res.data.data)) {
        setAuditLogs(res.data.data);
      }
    } catch (err) {
      console.error("Failed to load audit logs:", err);
    } finally {
      setLoadingAudit(false);
    }
  }, [targetAgentId]);

  useEffect(() => {
    if (autoSaveEnabled && isDirty && !isLoading) {
      const timer = setTimeout(async () => {
        try {
          await saveFlow(targetAgentId);
          loadAuditLogs();
        } catch (err) {
          console.error("Autosave failed:", err);
        }
      }, 1500);
      return () => clearTimeout(timer);
    }
  }, [isDirty, autoSaveEnabled, targetAgentId, saveFlow, isLoading, loadAuditLogs]);

  useEffect(() => {
    if (activeTab === 'Activity' && activeActivitySubTab === 'Audit Trail') {
      loadAuditLogs();
    }
  }, [activeTab, activeActivitySubTab, loadAuditLogs]);

  // Milestone Node Specific State
  const [drawerMilestoneType, setDrawerMilestoneType] = useState('Goal');
  const [drawerGoalName, setDrawerGoalName] = useState('');
  const [drawerMilestoneVariable, setDrawerMilestoneVariable] = useState('');

  // Comment Node Specific State
  const [drawerCommentText, setDrawerCommentText] = useState('');

  // Response Keys for JSON destructuring
  const [drawerResponseKeys, setDrawerResponseKeys] = useState([]);

  // Edges List (Common for Prompt, Action, Logic)
  const [drawerEdges, setDrawerEdges] = useState([]);


  // Settings Modal form state
  const [settingsPrompt, setSettingsPrompt] = useState('');
  const [settingsProvider, setSettingsProvider] = useState('gemini');
  const [settingsModel, setSettingsModel] = useState('gemini-2.5-flash-lite');
  const [settingsTemperature, setSettingsTemperature] = useState(0.15);
  const [settingsMaxTokens, setSettingsMaxTokens] = useState(200);
  const [settingsTopP, setSettingsTopP] = useState(0.9);
  const [settingsFreqPenalty, setSettingsFreqPenalty] = useState(1.0);
  const [settingsPresPenalty, setSettingsPresPenalty] = useState(1.0);
  const [settingsStopSequences, setSettingsStopSequences] = useState('');

  useEffect(() => {
    if (isSettingsOpen) {
      const startNode = currentGroup?.canvasData?.nodes?.find(n => n.type === 'startNode');
      if (startNode) {
        setSettingsPrompt(startNode.data?.globalSystemPrompt || '');
        setSettingsProvider(startNode.data?.provider || 'gemini');
        setSettingsModel(startNode.data?.model || 'gemini-2.5-flash-lite');
        setSettingsTemperature(startNode.data?.temperature ?? 0.15);
        setSettingsMaxTokens(startNode.data?.maxTokens ?? 200);
        setSettingsTopP(startNode.data?.topP ?? 0.9);
        setSettingsFreqPenalty(startNode.data?.freqPenalty ?? 1.0);
        setSettingsPresPenalty(startNode.data?.presPenalty ?? 1.0);
        setSettingsStopSequences(startNode.data?.stopSequences || '');
      }
    }
  }, [isSettingsOpen, currentGroup]);

  const startNode = currentGroup?.canvasData?.nodes?.find(n => n.type === 'startNode');
  const customVariables = startNode?.data?.customVariables || [];
  const allVariables = [...systemVariables, ...customVariables];

  // Sync state values with active node selection context safely
  useEffect(() => {
    if (selectedNode) {
      setDrawerLabel(selectedNode.data?.label || '');
      setDrawerPrompt(selectedNode.data?.promptText || '');
      setDrawerIsStatic(selectedNode.data?.isStatic || false);
      setDrawerGlobalNode(selectedNode.data?.globalNode || false);
      setDrawerUseAI(selectedNode.data?.useAI || false);
      setDrawerSaveResponse(selectedNode.data?.saveUserResponse || false);
      setDrawerVariable(selectedNode.data?.assignedVariable || '');
      setDrawerSkipInput(selectedNode.data?.skipInput || false);
      setDrawerValidationType(selectedNode.data?.validationType || 'none');
      setDrawerValidationErrorMessage(selectedNode.data?.validationErrorMessage || '');
      setDrawerStrictGuardrails(selectedNode.data?.strictGuardrails ?? false);
      setDrawerEnableKnowledgeBase(selectedNode.data?.enableKnowledgeBase ?? true);
      setDrawerShowUser(selectedNode.data?.showUser ?? true);
      setDrawerFormattingStyle(selectedNode.data?.formattingStyle || 'standard');
      setDrawerResponseType(selectedNode.data?.responseType || 'text');
      setDrawerQuickReplies(selectedNode.data?.quickReplies || []);
      setDrawerDateLockPast(selectedNode.data?.dateLockPast ?? true);
      setDrawerTimeMin(selectedNode.data?.timeMin || '09:00');
      setDrawerTimeMax(selectedNode.data?.timeMax || '23:59');
      setDrawerVariableMappings(selectedNode.data?.variableMappings || []);
      setDrawerExtractionType(selectedNode.data?.extractionType || 'raw');
      setDrawerCustomGuardrails(selectedNode.data?.customGuardrails || '');
      
      // LLM & Call Settings
      setDrawerProvider(selectedNode.data?.provider || 'gemini');
      setDrawerModel(selectedNode.data?.model || 'gemini-2.5-flash-lite');
      setDrawerTemperature(selectedNode.data?.temperature ?? 0.15);
      setDrawerMaxTokens(selectedNode.data?.maxTokens ?? 200);
      setDrawerTopP(selectedNode.data?.topP ?? 0.9);
      setDrawerFreqPenalty(selectedNode.data?.freqPenalty ?? 1.0);
      setDrawerPresPenalty(selectedNode.data?.presPenalty ?? 1.0);
      setDrawerStopSequences(selectedNode.data?.stopSequences || '');
      setDrawerAsrSettings(selectedNode.data?.asrSettings || false);
      setDrawerVadSettings(selectedNode.data?.vadSettings || false);

      // Snippet Data
      setDrawerSnippetName(selectedNode.data?.snippetName || '');
      setDrawerSnippetUsage(selectedNode.data?.snippetUsage || 'Within workflow');
      setDrawerWaitForResult(selectedNode.data?.waitForResult ?? true);
      setDrawerSpeakDuringExecution(selectedNode.data?.speakDuringExecution || false);
      setDrawerSystemParams(selectedNode.data?.systemParams || '');

      // Action Data
      setDrawerActionType(selectedNode.data?.actionType || 'Transfer');
      setDrawerEndMessage(selectedNode.data?.endMessage || '');
      setDrawerTargetPoolId(selectedNode.data?.targetPoolId || '');
      setDrawerTransferReason(selectedNode.data?.transferReason || '');
      setDrawerWebhookUrl(selectedNode.data?.webhookUrl || '');
      setDrawerWebhookMethod(selectedNode.data?.webhookMethod || 'POST');
      setDrawerSaveResponseVariable(selectedNode.data?.saveResponseVariable || '');
      setDrawerWebhookQuery(selectedNode.data?.webhookQuery || []);
      setDrawerWebhookHeaders(selectedNode.data?.webhookHeaders || []);
      setDrawerEmailRecipient(selectedNode.data?.emailRecipient || '');
      setDrawerEmailSubject(selectedNode.data?.emailSubject || '');
      setDrawerEmailBody(selectedNode.data?.emailBody || '');
      setDrawerWebhookAuthType(selectedNode.data?.webhookAuthType || '');
      setDrawerWebhookAuthBasicUsername(selectedNode.data?.webhookAuthBasicUsername || '');
      setDrawerWebhookAuthBasicPassword(selectedNode.data?.webhookAuthBasicPassword || '');
      setDrawerWebhookAuthBearerToken(selectedNode.data?.webhookAuthBearerToken || '');
      setDrawerWebhookBodyType(selectedNode.data?.webhookBodyType || 'default');
      setDrawerWebhookBodyJson(selectedNode.data?.webhookBodyJson || '');

      // Redirect Data
      setDrawerRedirectType(selectedNode.data?.redirectType || 'flow');
      setDrawerTargetFlowId(selectedNode.data?.targetFlowId || '');

      // Milestone Data
      setDrawerMilestoneType(selectedNode.data?.milestoneType || 'Goal');
      setDrawerGoalName(selectedNode.data?.goalName || '');
      setDrawerMilestoneVariable(selectedNode.data?.milestoneVariable || '');

      // Comment Data
      setDrawerCommentText(selectedNode.data?.commentText || '');

      // Response Keys Data
      setDrawerResponseKeys(selectedNode.data?.responseKeys || []);
    }
  }, [selectedNodeId, selectedNode]);


  // Dynamically sync edges in sidebar when edges/connections are updated on the canvas
  const serializedEdgesList = JSON.stringify(selectedNode?.data?.edgesList || []);
  useEffect(() => {
    if (selectedNode) {
      setDrawerEdges(selectedNode.data?.edgesList || []);
    }
  }, [selectedNodeId, serializedEdgesList, selectedNode]);

  /**
   * handleCommitUpdate - Commits settings from properties configuration drawer back to the React Flow node state.
   * Updates prompt fields, model parameters, API triggers, custom variables, logic branches, and edge data.
   */
  const handleCommitUpdate = () => {
    if (!selectedNodeId) return;
    updateNodeData(selectedNodeId, {
      label: drawerLabel,
      promptText: drawerPrompt,
      isStatic: drawerIsStatic,
      globalNode: drawerGlobalNode,
      useAI: drawerUseAI,
      saveUserResponse: drawerSaveResponse,
      assignedVariable: drawerVariable,
      skipInput: drawerSkipInput,
      validationType: drawerValidationType,
      validationErrorMessage: drawerValidationErrorMessage,
      strictGuardrails: drawerStrictGuardrails,
      enableKnowledgeBase: drawerEnableKnowledgeBase,
      showUser: drawerShowUser,
      formattingStyle: drawerFormattingStyle,
      responseType: drawerResponseType,
      quickReplies: drawerQuickReplies,
      dateLockPast: drawerDateLockPast,
      timeMin: drawerTimeMin,
      timeMax: drawerTimeMax,
      variableMappings: drawerVariableMappings,
      extractionType: drawerExtractionType,
      customGuardrails: drawerCustomGuardrails,

      provider: drawerProvider,
      model: drawerModel,
      temperature: drawerTemperature,
      maxTokens: drawerMaxTokens,
      topP: drawerTopP,
      freqPenalty: drawerFreqPenalty,
      presPenalty: drawerPresPenalty,
      stopSequences: drawerStopSequences,
      asrSettings: drawerAsrSettings,
      vadSettings: drawerVadSettings,
      
      snippetName: drawerSnippetName,
      snippetUsage: drawerSnippetUsage,
      waitForResult: drawerWaitForResult,
      speakDuringExecution: drawerSpeakDuringExecution,
      systemParams: drawerSystemParams,
      
      actionType: drawerActionType,
      endMessage: drawerEndMessage,
      targetPoolId: drawerTargetPoolId,
      transferReason: drawerTransferReason,
      webhookUrl: drawerWebhookUrl,
      webhookMethod: drawerWebhookMethod,
      saveResponseVariable: drawerSaveResponseVariable,
      webhookQuery: drawerWebhookQuery,
      webhookHeaders: drawerWebhookHeaders,
      emailRecipient: drawerEmailRecipient,
      emailSubject: drawerEmailSubject,
      emailBody: drawerEmailBody,
      webhookAuthType: drawerWebhookAuthType,
      webhookAuthBasicUsername: drawerWebhookAuthBasicUsername,
      webhookAuthBasicPassword: drawerWebhookAuthBasicPassword,
      webhookAuthBearerToken: drawerWebhookAuthBearerToken,
      webhookBodyType: drawerWebhookBodyType,
      webhookBodyJson: drawerWebhookBodyJson,
      
      redirectType: drawerRedirectType,
      targetFlowId: drawerTargetFlowId,
      
      milestoneType: drawerMilestoneType,
      goalName: drawerGoalName,
      milestoneVariable: drawerMilestoneVariable,

      commentText: drawerCommentText,
      responseKeys: drawerResponseKeys,
      
      edgesList: (selectedNode?.type === 'commentNode' || selectedNode?.type === 'redirectNode' || (selectedNode?.type === 'apiNode' && (drawerActionType === 'Hangup' || drawerActionType === 'Transfer' || drawerActionType === 'Agent'))) ? [] : drawerEdges

    });
    setSelectedNodeId(null);
  };

  /**
   * onDragOver - Prevents default browser handler to allow droppable operations on canvas pane.
   */
  const onDragOver = (e) => { e.preventDefault(); e.dataTransfer.dropEffect = 'move'; };

  /**
   * onDrop - Resolves dragging and dropping a palette item onto the active React Flow builder canvas.
   * Instantiates the node category (Prompt, Logic, Action, etc.) at the drop position coordinates.
   */
  const onDrop = (e) => {
    e.preventDefault();
    if (isLocked) return;
    const draggedType = e.dataTransfer.getData('application/reactflow');
    if (!draggedType) return;
    const position = screenToFlowPosition({ x: e.clientX, y: e.clientY });
    dropNode(draggedType, position);
  };

  const nodeCount = currentGroup?.canvasData?.nodes?.length || 0;
  
  // Node Type Checkers
  const isConditionNode = selectedNode?.type === 'logicNode';
  const isSnippetNode = selectedNode?.type === 'snippetNode';
  const isActionNode = selectedNode?.type === 'apiNode';
  const isMilestoneNode = selectedNode?.type === 'milestoneNode';
  const isCommentNode = selectedNode?.type === 'commentNode';
  const isRedirectNode = selectedNode?.type === 'redirectNode';

  // Dynamic Header Styling based on Node Type
  let headerTitle = 'Node Properties';
  let HeaderIcon = Sliders;
  let iconColor = 'text-[#714B67]';
  let iconBg = 'bg-rose-50 border-rose-100';

  if (isConditionNode) {
    headerTitle = 'New Condition Node'; HeaderIcon = Zap; iconColor = 'text-fuchsia-600'; iconBg = 'bg-fuchsia-50 border-fuchsia-100';
  } else if (isSnippetNode) {
    headerTitle = 'New Snippet Node'; HeaderIcon = List; iconColor = 'text-emerald-600'; iconBg = 'bg-emerald-50 border-emerald-100';
  } else if (isActionNode) {
    headerTitle = 'New Action Node'; HeaderIcon = Code; iconColor = 'text-blue-600'; iconBg = 'bg-blue-50 border-blue-100';
  } else if (isMilestoneNode) {
    headerTitle = 'New Milestone Node'; HeaderIcon = Milestone; iconColor = 'text-lime-600'; iconBg = 'bg-lime-50 border-lime-100';
  } else if (isCommentNode) {
    headerTitle = 'New Comment Node'; HeaderIcon = MessageCircle; iconColor = 'text-yellow-600'; iconBg = 'bg-yellow-50 border-yellow-100';
  } else if (isRedirectNode) {
    headerTitle = 'New Redirect Node'; HeaderIcon = GitBranch; iconColor = 'text-orange-600'; iconBg = 'bg-orange-50 border-orange-100';
  }

  return (
    <div className="flex h-screen w-screen overflow-hidden bg-[#f8fafc] dark:bg-[#090d16] font-sans antialiased text-slate-800 dark:text-slate-200 relative transition-colors duration-200" onDragOver={onDragOver} onDrop={onDrop}>
      <style>{`
        .react-flow__edge.selected .react-flow__edge-path {
          stroke: #714B67 !important;
          stroke-width: 3px !important;
          stroke-dasharray: 5 !important;
          animation: react-flow-dash 1.5s linear infinite !important;
        }
        @keyframes react-flow-dash {
          from {
            stroke-dashoffset: 14;
          }
          to {
            stroke-dashoffset: 0;
          }
        }
      `}</style>

      <div className="absolute top-0 left-0 right-0 h-14 bg-[#ffffff] dark:bg-slate-900 border-b border-[#e2e8f0] dark:border-slate-800 flex items-center justify-between px-5 z-40 shadow-[0_1px_0_0_rgba(15,23,42,0.04)] dark:shadow-[0_1px_0_0_rgba(0,0,0,0.4)] transition-colors duration-200">
        <div className="flex items-center gap-6">
          <button onClick={handleBack} className="flex items-center justify-center select-none shrink-0 text-left hover:opacity-80 transition-opacity cursor-pointer">
            <img src="/voxora_darkLogo.png" alt="Voxora" className="h-8 object-contain" />
          </button>
          <div className="h-5 w-px bg-slate-200 dark:bg-slate-800" />
          <nav className="flex items-center gap-0.5">
            {['AgenticFlow', 'Knowledge Base', 'Variables', 'Activity', 'Configure'].map((tab) => (
              <button key={tab} onClick={() => setActiveTab(tab)} className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-all duration-150 ${activeTab === tab ? 'bg-[#f8fafc] dark:bg-slate-800 text-brand-red dark:text-white' : 'text-slate-500 hover:text-slate-800 hover:bg-[#f8fafc]/60 dark:hover:bg-slate-800/50 dark:text-slate-400 dark:hover:text-slate-200'}`}>
                {tab}
                {activeTab === tab && <span className="ml-1.5 inline-block w-1 h-1 rounded-full bg-brand-red align-middle" />}
              </button>
            ))}
          </nav>
        </div>

        <div className="flex items-center gap-3">
          {/* Theme Toggle — animated circle wipe */}
          <ThemeToggleButton variant="circle" start="top-right" size={32} />

          <button 
            onClick={async () => {
              const newName = window.prompt("Enter new name for this variant:", currentGroup?.name);
              if (newName && newName.trim()) {
                useFlowStore.getState().renameVariant(activeGroupId, newName.trim());
                await useFlowStore.getState().saveFlow(targetAgentId);
              }
            }}
            className="flex items-center gap-1.5 bg-white dark:bg-[#1e293b] border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700 px-3.5 py-2 rounded-xl text-xs font-bold transition-all active:scale-95 shadow-sm"
          >
            <Settings className="w-3.5 h-3.5" />
            <span>Rename Variant</span>
          </button>

          <button 
            onClick={async () => {
              if ((await showConfirm(`Are you sure you want to delete the "${currentGroup?.name}" canvas? This action cannot be undone.`)).isConfirmed) {
                await deleteVariant(targetAgentId, activeGroupId);
              }
            }}
            disabled={isLoading || groups.length <= 1}
            className="flex items-center gap-1.5 bg-white dark:bg-[#1e293b] border border-rose-200 dark:border-rose-900/50 text-brand-red hover:bg-rose-50 dark:hover:bg-rose-950/20 px-3.5 py-2 rounded-xl text-xs font-bold transition-all active:scale-95 disabled:opacity-40 disabled:cursor-not-allowed shadow-sm"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>Delete Variant</span>
          </button>
          
          {activeTab === 'AgenticFlow' && (
            <>
              <button
                onClick={() => {
                  const newVal = !autoSaveEnabled;
                  setAutoSaveEnabled(newVal);
                  localStorage.setItem('agentic_autosave', String(newVal));
                }}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-all shadow-sm border ${
                  autoSaveEnabled
                    ? 'bg-emerald-50 dark:bg-emerald-950/20 text-emerald-600 dark:text-emerald-450 border-emerald-250 dark:border-emerald-900/50 hover:bg-emerald-100/70'
                    : 'bg-slate-50 dark:bg-slate-800 text-slate-500 dark:text-slate-400 border-slate-200 dark:border-slate-700 hover:bg-slate-100'
                }`}
                title="Toggle Autosave"
              >
                <span className={`w-1.5 h-1.5 rounded-full ${autoSaveEnabled ? 'bg-emerald-500 animate-pulse' : 'bg-slate-400'}`} />
                <span>Autosave: {autoSaveEnabled ? 'ON' : 'OFF'}</span>
              </button>
              
              <div className="flex items-center gap-1 bg-slate-50 dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700 p-1 rounded-xl shadow-sm mr-1">
                <button
                  onClick={undo}
                  disabled={past.length === 0}
                  className="p-1.5 text-slate-500 dark:text-slate-400 hover:text-brand-red hover:bg-white dark:hover:bg-[#1e293b] rounded-lg disabled:opacity-40 disabled:hover:bg-transparent disabled:hover:text-slate-500 transition-all cursor-pointer flex items-center justify-center"
                  title="Undo (Ctrl+Z)"
                >
                  <Undo2 className="w-3.5 h-3.5" />
                </button>
                <button
                  onClick={redo}
                  disabled={future.length === 0}
                  className="p-1.5 text-slate-500 dark:text-slate-400 hover:text-brand-red hover:bg-white dark:hover:bg-[#1e293b] rounded-lg disabled:opacity-40 disabled:hover:bg-transparent disabled:hover:text-slate-500 transition-all cursor-pointer flex items-center justify-center"
                  title="Redo (Ctrl+Y)"
                >
                  <Redo2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </>
          )}

          <button onClick={async () => {
            try {
              const res = await saveFlow(targetAgentId);
              if (res?.success) {
                useFlowStore.getState().showToast("Flow canvas configuration saved successfully!", "success");
                loadAuditLogs();
              } else {
                useFlowStore.getState().showToast(res?.error || "Failed to save flow configurations.", "error");
              }
            } catch (err) {
              useFlowStore.getState().showToast("An unexpected error occurred while saving flow.", "error");
            }
          }} disabled={isLoading} className="flex items-center gap-1.5 bg-brand-red hover:bg-brand-red-deep text-white px-3.5 py-2 rounded-xl text-xs font-bold shadow-md shadow-brand-red/25 transition-all active:scale-95 disabled:opacity-50">
            <Save className="w-3.5 h-3.5" />
            <span>{isLoading ? 'Saving...' : 'Save Changes'}</span>
          </button>
        </div>
      </div>

      {/* CANVAS AREA */}
      <div className={`absolute top-14 bottom-0 left-0 ${activeTab === 'AgenticFlow' && selectedNode ? 'right-95' : 'right-0'} flex flex-col`}>
        {activeTab === 'AgenticFlow' && (
          <>
            {/* Floating Node Palette */}
            <div className="absolute left-5 top-1/2 -translate-y-1/2 z-30 bg-[#ffffff] dark:bg-slate-900 border border-[#e2e8f0] dark:border-slate-800 rounded-2xl shadow-xl p-2.5 flex flex-col gap-2">
              <p className="text-[8px] font-black text-slate-300 dark:text-slate-650 uppercase tracking-[0.2em] text-center pb-1 border-b border-slate-100 dark:border-slate-800 font-sans">Nodes</p>
              <PaletteItem icon={MessageSquare} label="Prompt Node" draggable={true} onDragStart={(e) => e.dataTransfer.setData('application/reactflow', 'promptNode')} locked={isLocked} />
              <PaletteItem icon={Code} label="API / Action Node" draggable={true} onDragStart={(e) => e.dataTransfer.setData('application/reactflow', 'apiNode')} locked={isLocked} />
              <PaletteItem icon={FileCode2} label="JS Snippet Node" draggable={true} onDragStart={(e) => e.dataTransfer.setData('application/reactflow', 'snippetNode')} locked={isLocked} />
              <PaletteItem icon={Zap} label="Logic / Condition Node" draggable={true} onDragStart={(e) => e.dataTransfer.setData('application/reactflow', 'logicNode')} locked={isLocked} />
              <PaletteItem icon={GitBranch} label="Redirect Node" draggable={true} onDragStart={(e) => e.dataTransfer.setData('application/reactflow', 'redirectNode')} locked={isLocked} />
              <PaletteItem icon={Milestone} label="Milestone Node" draggable={true} onDragStart={(e) => e.dataTransfer.setData('application/reactflow', 'milestoneNode')} locked={isLocked} />
              <PaletteItem icon={MessageCircle} label="Comment Note" draggable={true} onDragStart={(e) => e.dataTransfer.setData('application/reactflow', 'commentNode')} locked={isLocked} />
            </div>

            {/* Floating Lock/Unlock/Gear Controls */}
            <div className="absolute right-5 top-4 z-30 flex items-center gap-1.5 bg-[#ffffff] dark:bg-slate-900 border border-[#e2e8f0] dark:border-slate-800 p-1.5 rounded-xl shadow-md animate-in fade-in duration-200">
              <button 
                onClick={() => setIsLocked(true)} 
                className={`px-3 py-1.5 rounded-lg flex items-center gap-1 text-[11px] font-bold transition-all ${isLocked ? 'bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200'}`}
                title="Lock Canvas"
              >
                <Lock size={12} />
                <span>Lock</span>
              </button>
              <button 
                onClick={() => setIsLocked(false)} 
                className={`px-3 py-1.5 rounded-lg flex items-center gap-1 text-[11px] font-bold transition-all ${!isLocked ? 'bg-emerald-600 text-white shadow-sm' : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200'}`}
                title="Unlock Canvas"
              >
                <Activity size={12} />
                <span>Edit</span>
              </button>
              <div className="w-px h-4 bg-slate-200 dark:bg-slate-800 mx-1" />
              <button 
                onClick={() => setIsSettingsOpen(true)} 
                className="w-7 h-7 flex items-center justify-center bg-slate-50 dark:bg-[#1e293b] hover:bg-slate-100 dark:hover:bg-slate-700 rounded-lg text-slate-500 dark:text-slate-400 hover:text-brand-red dark:hover:text-brand-red transition-all border border-slate-200/40 dark:border-slate-700"
                title="Global Settings"
              >
                <Settings size={14} />
              </button>
            </div>

            {/* Variant Switcher */}
            <div className="absolute top-4 left-1/2 -translate-x-1/2 z-30">
              <div className="relative">
                <button onClick={() => setDropdownOpen(!dropdownOpen)} className="flex items-center gap-2.5 bg-[#ffffff] dark:bg-slate-900 border border-[#e2e8f0] dark:border-slate-800 px-3.5 py-2 rounded-xl text-xs font-bold text-slate-700 dark:text-slate-300 hover:bg-[#f8fafc] dark:hover:bg-slate-800 transition-all shadow-sm">
                  <div className="w-2 h-2 rounded-full bg-brand-red" />
                  <span className="text-slate-600 dark:text-slate-400 font-semibold">Variant:</span>
                  <span className="text-slate-900 dark:text-white">{currentGroup?.name}</span>
                  <span className="bg-brand-red text-white text-[10px] font-mono font-bold px-1.5 py-0.5 rounded-md min-w-5 text-center">{nodeCount}</span>
                  <ChevronDown className="w-3.5 h-3.5 text-slate-400 transition-transform duration-200" style={{ transform: dropdownOpen ? 'rotate(180deg)' : 'none' }} />
                </button>
                {dropdownOpen && (
                  <div className="absolute top-11 left-1/2 -translate-x-1/2 w-56 bg-white dark:bg-slate-900 border border-slate-250 dark:border-slate-800 rounded-xl shadow-xl py-1.5 z-50">
                    {groups.map((g) => (
                      <button key={g.id} onClick={() => { setActiveGroup(g.id); setDropdownOpen(false); }} className={`w-full flex items-center justify-between px-3.5 py-2 text-xs text-left hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors ${g.id === activeGroupId ? 'text-brand-red dark:text-brand-red font-bold bg-rose-50/40 dark:bg-rose-950/20' : 'text-slate-600 dark:text-slate-400 font-medium'}`}>
                        <span>{g.name}</span>
                        {g.id === activeGroupId && <div className="w-1.5 h-1.5 rounded-full bg-brand-red" />}
                      </button>
                    ))}
                    <div className="border-t border-slate-100 dark:border-slate-800 mt-1 pt-1">
                      {showNewGroupInput ? (
                        <div className="px-2 py-1">
                          <input type="text" placeholder="Variant name..." value={newGroupName} onChange={(e) => setNewGroupName(e.target.value)} className="w-full text-xs border border-slate-200 dark:border-slate-800 rounded-lg bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 px-2.5 py-1.5 outline-none focus:border-brand-red font-medium" onKeyDown={(e) => { if (e.key === 'Enter' && newGroupName.trim()) { createGroup(newGroupName); setNewGroupName(''); setShowNewGroupInput(false); setDropdownOpen(false); } }} autoFocus />
                        </div>
                      ) : (
                        <button onClick={() => setShowNewGroupInput(true)} className="w-full flex items-center gap-2 px-3.5 py-2 text-xs text-brand-red font-bold hover:bg-rose-50/50 dark:hover:bg-rose-950/20 transition-colors">
                          <Plus className="w-3.5 h-3.5" /> Add New Variant
                        </button>
                      )}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </>
        )}

        <div className="flex-1 w-full h-full relative" onClick={() => setSelectedNodeId(null)}>
          {activeTab === 'Variables' ? (
            <VariablesTab 
              startNode={startNode}
              customVariables={customVariables}
              allVariables={allVariables}
              newCustomVarName={newCustomVarName}
              setNewCustomVarName={setNewCustomVarName}
              updateNodeData={updateNodeData}
              systemVariables={systemVariables}
            />
          ) : activeTab === 'Configure' ? (
            <ConfigureTab 
              currentGroup={currentGroup}
              activeConfigureSubTab={activeConfigureSubTab}
              setActiveConfigureSubTab={setActiveConfigureSubTab}
              sessionsList={sessionsList}
              targetAgentId={targetAgentId}
            />
          ) : activeTab === 'Activity' ? (
            <ActivityTab 
              selectedSessionId={selectedSessionId}
              setSelectedSessionId={setSelectedSessionId}
              sessionsList={sessionsList}
              setSessionsList={setSessionsList}
              sessionMessages={sessionMessages}
              setSessionMessages={setSessionMessages}
              loadingSessions={loadingSessions}
              activeActivitySubTab={activeActivitySubTab}
              setActiveActivitySubTab={setActiveActivitySubTab}
              chatInputText={chatInputText}
              setChatInputText={setChatInputText}
              handleSendChatMessage={handleSendChatMessage}
              handleCreateDemoSession={handleCreateDemoSession}
              copyToClipboard={copyToClipboard}
              copiedText={copiedText}
              apiLogSearchQuery={apiLogSearchQuery}
              setApiLogSearchQuery={setApiLogSearchQuery}
              auditLogs={auditLogs}
              currentGroup={currentGroup}
              targetAgentId={targetAgentId}
              activeGroupId={activeGroupId}
            />
          ) : activeTab === 'Knowledge Base' ? (
            <KnowledgeBaseTab 
              kbResources={kbResources}
              setKbResources={setKbResources}
              kbSearchQuery={kbSearchQuery}
              setKbSearchQuery={setKbSearchQuery}
              newKbUrl={newKbUrl}
              setNewKbUrl={setNewKbUrl}
              newKbTextTitle={newKbTextTitle}
              setNewKbTextTitle={setNewKbTextTitle}
              newKbText={newKbText}
              setNewKbText={setNewKbText}
              agentId={targetAgentId}
            />
          ) : (
            <ReactFlow 
              nodes={currentGroup?.canvasData?.nodes || []} 
              edges={currentGroup?.canvasData?.edges || []} 
              onNodesChange={onNodesChange} 
              onEdgesChange={onEdgesChange} 
              onConnect={onConnect} 
              onNodeDragStart={takeSnapshot}
              isValidConnection={isValidConnection}
              nodeTypes={nodeTypes} 
              edgeTypes={edgeTypes}
              onPaneClick={() => { setSelectedNodeId(null); setSelectedEdgeId(null); }}
              onNodeClick={() => setSelectedEdgeId(null)}
              onEdgeClick={(evt, edge) => { setSelectedNodeId(null); setSelectedEdgeId(edge.id); }}
              deleteKeyCode={['Backspace', 'Delete']}
              fitView 
              nodesDraggable={!isLocked}
              nodesConnectable={!isLocked}
              edgesFocusable={!isLocked}
              elementsSelectable={true}
              style={{ background: 'transparent', width: '100%', height: '100%' }}
            >
              <Background color="#64748b" gap={20} size={1.2} style={{ opacity: 0.55 }} />
              <Controls className="bg-white! dark:bg-slate-900! border-slate-200! dark:border-slate-800! shadow-lg! rounded-xl! overflow-hidden" />
              <MiniMap className="bg-white! dark:bg-slate-900! border-slate-200! dark:border-slate-800! rounded-xl! shadow-lg! overflow-hidden!" />
            </ReactFlow>
          )}
        </div>
      </div>

      {activeTab === 'AgenticFlow' && selectedNode && (
        <div className="absolute top-14 right-0 bottom-0 w-95 bg-white dark:bg-slate-900 border-l border-slate-200 dark:border-slate-800 flex flex-col z-30 shadow-[-8px_0_32px_rgba(15,23,42,0.06)] dark:shadow-[-8px_0_32px_rgba(0,0,0,0.5)] animate-in slide-in-from-right duration-200">
          <div className="h-full flex flex-col">
            {/* Sidebar Title Header */}
            <div className="px-4 py-3.5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between bg-slate-50/60 dark:bg-slate-900/60 shrink-0">
              <div className="flex items-center gap-2.5">
                <div className={`w-7 h-7 rounded-lg border flex items-center justify-center ${iconBg}`}>
                  <HeaderIcon className={`w-3.5 h-3.5 ${iconColor}`} />
                </div>
                <div className="text-left">
                  <h3 className="text-xs font-bold text-slate-900 dark:text-slate-100">{headerTitle}</h3>
                  <p className="text-[10px] text-slate-400 dark:text-slate-500 font-mono">{selectedNodeId}</p>
                </div>
              </div>
              <button onClick={() => setSelectedNodeId(null)} className="w-7 h-7 flex items-center justify-center text-slate-400 hover:text-slate-600 dark:hover:text-slate-350 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-all"><X className="w-4 h-4" /></button>
            </div>

            {/* Scrollable Context Panel Configurator */}
            <div className="flex-1 overflow-y-auto p-4 bg-slate-50/40 dark:bg-slate-900/20 space-y-4">
              {isLocked && (
                <div className="p-3 border border-amber-200 dark:border-amber-900/50 bg-amber-50 dark:bg-amber-950/20 rounded-xl flex items-center gap-2.5 text-amber-800 dark:text-amber-300 text-[11px] font-bold leading-relaxed shadow-sm animate-in fade-in duration-200 text-left">
                  <Lock className="w-3.5 h-3.5 shrink-0 text-amber-600 dark:text-amber-500 animate-pulse" />
                  <span>Read-Only Mode active. Toggle Edit to modify.</span>
                </div>
              )}
              
              <NodeIdentityCard 
                drawerLabel={drawerLabel}
                setDrawerLabel={setDrawerLabel}
                isLocked={isLocked}
              />

              {isSnippetNode && (
                <SnippetNodeConfig 
                  drawerSnippetName={drawerSnippetName}
                  setDrawerSnippetName={setDrawerSnippetName}
                  drawerSnippetUsage={drawerSnippetUsage}
                  setDrawerSnippetUsage={setDrawerSnippetUsage}
                  drawerWaitForResult={drawerWaitForResult}
                  setDrawerWaitForResult={setDrawerWaitForResult}
                  drawerSpeakDuringExecution={drawerSpeakDuringExecution}
                  setDrawerSpeakDuringExecution={setDrawerSpeakDuringExecution}
                  drawerSystemParams={drawerSystemParams}
                  setDrawerSystemParams={setDrawerSystemParams}
                  systemVariables={systemVariables}
                  drawerGlobalNode={drawerGlobalNode}
                  setDrawerGlobalNode={handleGlobalNodeToggleChange}
                  isLocked={isLocked}
                />
              )}

              {isActionNode && (
                <ApiNodeConfig 
                  drawerActionType={drawerActionType}
                  setDrawerActionType={setDrawerActionType}
                  drawerEndMessage={drawerEndMessage}
                  setDrawerEndMessage={setDrawerEndMessage}
                  drawerTargetPoolId={drawerTargetPoolId}
                  setDrawerTargetPoolId={setDrawerTargetPoolId}
                  agentPools={agentPools}
                  drawerWebhookUrl={drawerWebhookUrl}
                  setDrawerWebhookUrl={setDrawerWebhookUrl}
                  drawerWebhookMethod={drawerWebhookMethod}
                  setDrawerWebhookMethod={setDrawerWebhookMethod}
                  drawerSaveResponseVariable={drawerSaveResponseVariable}
                  setDrawerSaveResponseVariable={setDrawerSaveResponseVariable}
                  drawerEmailRecipient={drawerEmailRecipient}
                  setDrawerEmailRecipient={setDrawerEmailRecipient}
                  drawerEmailSubject={drawerEmailSubject}
                  setDrawerEmailSubject={setDrawerEmailSubject}
                  drawerEmailBody={drawerEmailBody}
                  setDrawerEmailBody={setDrawerEmailBody}
                  allVariables={allVariables}
                  drawerGlobalNode={drawerGlobalNode}
                  setDrawerGlobalNode={handleGlobalNodeToggleChange}
                  isLocked={isLocked}
                  drawerTransferReason={drawerTransferReason}
                  setDrawerTransferReason={setDrawerTransferReason}
                  drawerWebhookQuery={drawerWebhookQuery}
                  setDrawerWebhookQuery={setDrawerWebhookQuery}
                  drawerWebhookHeaders={drawerWebhookHeaders}
                  setDrawerWebhookHeaders={setDrawerWebhookHeaders}
                  drawerWebhookAuthType={drawerWebhookAuthType}
                  setDrawerWebhookAuthType={setDrawerWebhookAuthType}
                  drawerWebhookAuthBasicUsername={drawerWebhookAuthBasicUsername}
                  setDrawerWebhookAuthBasicUsername={setDrawerWebhookAuthBasicUsername}
                  drawerWebhookAuthBasicPassword={drawerWebhookAuthBasicPassword}
                  setDrawerWebhookAuthBasicPassword={setDrawerWebhookAuthBasicPassword}
                  drawerWebhookAuthBearerToken={drawerWebhookAuthBearerToken}
                  setDrawerWebhookAuthBearerToken={setDrawerWebhookAuthBearerToken}
                  drawerWebhookBodyType={drawerWebhookBodyType}
                  setDrawerWebhookBodyType={setDrawerWebhookBodyType}
                  drawerWebhookBodyJson={drawerWebhookBodyJson}
                  setDrawerWebhookBodyJson={setDrawerWebhookBodyJson}
                  drawerResponseKeys={drawerResponseKeys}
                  setDrawerResponseKeys={setDrawerResponseKeys}
                />

              )}

              {isMilestoneNode && (
                <MilestoneNodeConfig 
                  drawerMilestoneType={drawerMilestoneType}
                  setDrawerMilestoneType={setDrawerMilestoneType}
                  drawerGoalName={drawerGoalName}
                  setDrawerGoalName={setDrawerGoalName}
                  drawerMilestoneVariable={drawerMilestoneVariable}
                  setDrawerMilestoneVariable={setDrawerMilestoneVariable}
                  allVariables={allVariables}
                  drawerGlobalNode={drawerGlobalNode}
                  setDrawerGlobalNode={handleGlobalNodeToggleChange}
                  isLocked={isLocked}
                />
              )}

              {isCommentNode && (
                <CommentNodeConfig 
                  drawerCommentText={drawerCommentText}
                  setDrawerCommentText={setDrawerCommentText}
                  isLocked={isLocked}
                />
              )}

              {isRedirectNode && (
                <RedirectNodeConfig 
                  drawerRedirectType={drawerRedirectType}
                  setDrawerRedirectType={setDrawerRedirectType}
                  drawerTargetFlowId={drawerTargetFlowId}
                  setDrawerTargetFlowId={setDrawerTargetFlowId}
                  groups={groups}
                  agentPools={agentPools}
                  drawerGlobalNode={drawerGlobalNode}
                  setDrawerGlobalNode={handleGlobalNodeToggleChange}
                  isLocked={isLocked}
                />
              )}

              {!isSnippetNode && !isActionNode && !isMilestoneNode && !isCommentNode && !isRedirectNode && !isConditionNode && (
                <PromptNodeConfig 
                  selectedNode={selectedNode}
                  isLocked={isLocked}
                  drawerGlobalNode={drawerGlobalNode}
                  setDrawerGlobalNode={handleGlobalNodeToggleChange}
                  drawerStrictGuardrails={drawerStrictGuardrails}
                  setDrawerStrictGuardrails={setDrawerStrictGuardrails}
                  drawerEnableKnowledgeBase={drawerEnableKnowledgeBase}
                  setDrawerEnableKnowledgeBase={setDrawerEnableKnowledgeBase}
                  drawerCustomGuardrails={drawerCustomGuardrails}
                  setDrawerCustomGuardrails={setDrawerCustomGuardrails}
                  drawerProvider={drawerProvider}
                  setDrawerProvider={setDrawerProvider}
                  drawerModel={drawerModel}
                  setDrawerModel={setDrawerModel}
                  drawerTemperature={drawerTemperature}
                  setDrawerTemperature={setDrawerTemperature}
                  drawerMaxTokens={drawerMaxTokens}
                  setDrawerMaxTokens={setDrawerMaxTokens}
                  drawerTopP={drawerTopP}
                  setDrawerTopP={setDrawerTopP}
                  drawerFreqPenalty={drawerFreqPenalty}
                  setDrawerFreqPenalty={setDrawerFreqPenalty}
                  drawerPresPenalty={drawerPresPenalty}
                  setDrawerPresPenalty={setDrawerPresPenalty}
                  drawerStopSequences={drawerStopSequences}
                  setDrawerStopSequences={setDrawerStopSequences}
                  drawerIsStatic={drawerIsStatic}
                  setDrawerIsStatic={setDrawerIsStatic}
                  drawerPrompt={drawerPrompt}
                  setDrawerPrompt={setDrawerPrompt}
                  drawerSaveResponse={drawerSaveResponse}
                  setDrawerSaveResponse={setDrawerSaveResponse}
                  drawerVariable={drawerVariable}
                  setDrawerVariable={setDrawerVariable}
                  drawerShowUser={drawerShowUser}
                  setDrawerShowUser={setDrawerShowUser}
                  allVariables={allVariables}
                  startNode={startNode}
                  customVariables={customVariables}
                  updateNodeData={updateNodeData}
                  newCustomVarName={newCustomVarName}
                  setNewCustomVarName={setNewCustomVarName}
                  drawerSkipInput={drawerSkipInput}
                  setDrawerSkipInput={setDrawerSkipInput}
                  drawerValidationType={drawerValidationType}
                  setDrawerValidationType={setDrawerValidationType}
                  drawerValidationErrorMessage={drawerValidationErrorMessage}
                  setDrawerValidationErrorMessage={setDrawerValidationErrorMessage}
                  drawerFormattingStyle={drawerFormattingStyle}
                  setDrawerFormattingStyle={setDrawerFormattingStyle}
                  drawerResponseType={drawerResponseType}
                  setDrawerResponseType={setDrawerResponseType}
                  drawerQuickReplies={drawerQuickReplies}
                  setDrawerQuickReplies={setDrawerQuickReplies}
                  drawerDateLockPast={drawerDateLockPast}
                  setDrawerDateLockPast={setDrawerDateLockPast}
                  drawerTimeMin={drawerTimeMin}
                  setDrawerTimeMin={setDrawerTimeMin}
                  drawerTimeMax={drawerTimeMax}
                  setDrawerTimeMax={setDrawerTimeMax}
                  drawerVariableMappings={drawerVariableMappings}
                  setDrawerVariableMappings={setDrawerVariableMappings}
                  drawerExtractionType={drawerExtractionType}
                  setDrawerExtractionType={setDrawerExtractionType}
                />
              )}

              {isSnippetNode && (
                <>
                  <CallSettings 
                    drawerAsrSettings={drawerAsrSettings}
                    setDrawerAsrSettings={setDrawerAsrSettings}
                    drawerVadSettings={drawerVadSettings}
                    setDrawerVadSettings={setDrawerVadSettings}
                    isLocked={isLocked}
                  />
                  <LLMSettings 
                    drawerProvider={drawerProvider}
                    setDrawerProvider={setDrawerProvider}
                    drawerModel={drawerModel}
                    setDrawerModel={setDrawerModel}
                    drawerTemperature={drawerTemperature}
                    setDrawerTemperature={setDrawerTemperature}
                    drawerMaxTokens={drawerMaxTokens}
                    setDrawerMaxTokens={setDrawerMaxTokens}
                    drawerTopP={drawerTopP}
                    setDrawerTopP={setDrawerTopP}
                    drawerFreqPenalty={drawerFreqPenalty}
                    setDrawerFreqPenalty={setDrawerFreqPenalty}
                    drawerPresPenalty={drawerPresPenalty}
                    setDrawerPresPenalty={setDrawerPresPenalty}
                    drawerStopSequences={drawerStopSequences}
                    setDrawerStopSequences={setDrawerStopSequences}
                    isLocked={isLocked}
                  />
                </>
              )}

              {isConditionNode && (
                <div className="mb-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 rounded-xl shadow-sm">
                  <div className="flex items-center justify-between">
                    <div>
                      <h4 className="text-sm font-bold text-slate-800 dark:text-slate-200">Evaluate Using AI</h4>
                      <p className="text-[10px] text-slate-500 mt-0.5 leading-relaxed pr-4">Enable to evaluate logic via LLM Intent Recognition instead of standard variable comparison.</p>
                    </div>
                    <label className="relative inline-flex items-center cursor-pointer shrink-0">
                      <input 
                        type="checkbox" 
                        className="sr-only peer"
                        checked={drawerUseAI}
                        onChange={(e) => setDrawerUseAI(e.target.checked)}
                        disabled={isLocked}
                      />
                      <div className="w-9 h-5 bg-slate-200 peer-focus:outline-none rounded-full peer dark:bg-slate-700 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-0.5 after:left-0.5 after:bg-white after:border-slate-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all dark:border-slate-600 peer-checked:bg-brand-red"></div>
                    </label>
                  </div>
                </div>
              )}

              {!(isCommentNode || isRedirectNode || (isActionNode && (drawerActionType === 'Hangup' || drawerActionType === 'Transfer' || drawerActionType === 'Agent'))) && (
                <EdgesSettings 
                  drawerEdges={drawerEdges}
                  setDrawerEdges={setDrawerEdges}
                  isLocked={isLocked}
                  isConditionNode={isConditionNode}
                  isActionNode={isActionNode}
                  drawerUseAI={drawerUseAI}
                  allVariables={allVariables}
                  drawerResponseKeys={drawerResponseKeys}
                  drawerSaveResponseVariable={drawerSaveResponseVariable}
                  drawerWebhookUrl={drawerWebhookUrl}
                />

              )}
            </div>

            {/* ⚡ Footer Action Row CTAs (Locked / Unlocked) */}
            <div className="p-4 border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex justify-between gap-3 items-center shrink-0 shadow-[0_-4px_12px_rgba(15,23,42,0.03)] dark:shadow-none transition-colors duration-200">
              {isLocked ? (
                <button 
                  onClick={() => setSelectedNodeId(null)} 
                  className="w-full py-2 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 text-xs font-bold rounded-xl transition-all text-center font-sans"
                >
                  Close Inspector
                </button>
              ) : (
                <>
                  {/* Node Deletion Button */}
                  <button 
                    onClick={() => deleteNode(selectedNodeId)} 
                    className="p-2 text-rose-500 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/20 hover:text-rose-600 rounded-lg transition-all"
                    title="Delete Node"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>

                  <div className="flex items-center gap-2">
                    <button onClick={() => setSelectedNodeId(null)} className="px-4 py-2 text-xs font-bold text-slate-500 dark:text-slate-400 border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 rounded-xl transition-all font-sans">Cancel</button>
                    <button onClick={handleCommitUpdate} className="flex items-center gap-1 px-4 py-2 text-xs font-bold text-white bg-brand-red hover:bg-brand-red-deep rounded-xl transition-all shadow-md shadow-brand-red/10 active:scale-[0.98] font-sans">
                      <Check className="w-3.5 h-3.5" />
                      <span>Update Node Properties</span>
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ── ENTRY WORKSPACE MODE POPUP ── */}
      {showEntryPopup && (
        <WorkspaceModeModal 
          setIsLocked={setIsLocked}
          setShowEntryPopup={setShowEntryPopup}
        />
      )}

      {/* ── GLOBAL FLOW SETTINGS MODAL ── */}
      {isSettingsOpen && (
        <SettingsModal 
          settingsPrompt={settingsPrompt}
          setSettingsPrompt={setSettingsPrompt}
          settingsProvider={settingsProvider}
          setSettingsProvider={setSettingsProvider}
          settingsModel={settingsModel}
          setSettingsModel={setSettingsModel}
          settingsTemperature={settingsTemperature}
          setSettingsTemperature={setSettingsTemperature}
          settingsMaxTokens={settingsMaxTokens}
          setSettingsMaxTokens={setSettingsMaxTokens}
          settingsTopP={settingsTopP}
          setSettingsTopP={setSettingsTopP}
          settingsFreqPenalty={settingsFreqPenalty}
          setSettingsFreqPenalty={setSettingsFreqPenalty}
          settingsPresPenalty={settingsPresPenalty}
          setSettingsPresPenalty={setSettingsPresPenalty}
          settingsStopSequences={settingsStopSequences}
          setSettingsStopSequences={setSettingsStopSequences}
          setIsSettingsOpen={setIsSettingsOpen}
          currentGroup={currentGroup}
          updateNodeData={updateNodeData}
          saveFlow={saveFlow}
          targetAgentId={targetAgentId}
          loadAuditLogs={loadAuditLogs}
        />
      )}

      {/* ── Floating Toast Alert Component (Upper Right) ── */}
      {toast?.show && (
        <div className={`fixed top-6 right-6 z-9999 flex items-center gap-3 px-5 py-4 rounded-2xl shadow-xl border transition-all duration-300 transform translate-y-0 bg-white dark:bg-slate-900 ${
          toast.type === 'success' 
            ? 'border-emerald-500/30 bg-emerald-50/50 text-emerald-800 dark:text-emerald-300' 
            : 'border-red-500/30 bg-red-50/50 text-red-800 dark:text-red-300'
        }`}>
          <div className={`w-2.5 h-2.5 rounded-full ${
            toast.type === 'success' ? 'bg-emerald-500' : 'bg-red-500'
          }`} />
          <span className="text-xs font-bold tracking-tight">{toast.message}</span>
        </div>
      )}

    </div>
  );
}

/**
 * AgenticFlow - Entrypoint wrapper for the Agentic Flow Editor workspace.
 * Mounts the main inner builder canvas wrapped inside a ReactFlowProvider block context.
 */
export default function AgenticFlow() {
  return (
    <ReactFlowProvider>
      <AgenticCanvasInner />
    </ReactFlowProvider>
  );
}
