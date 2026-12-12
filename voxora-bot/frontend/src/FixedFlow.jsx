import { showAlert, showSuccess, showError, showWarning, showConfirm } from './utils/alertHelper';
/**
 * @file FixedFlow.jsx
 * @description Core canvas editor page for the Fixed Flow framework. Provides an interactive canvas for 
 * designing sequential, rule-based chatbot blocks (Forms, pause states, pause conditions, PauseBlock, etc.).
 */
import {
  Activity,
  Bell,
  Moon,
  Save,
  Settings,
  Sun,
  Target,
  ArrowRightLeft,
  Undo2,
  Redo2,
  ZoomIn,
  ZoomOut,
  Maximize
} from 'lucide-react';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
} from '@dnd-kit/core';
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import ThemeToggleButton from './components/ThemeToggleButton';


// Import decoupled subcomponents
import ActivityTab from './components/FixedFlow/ActivityTab';
import Sidebar from './components/FixedFlow/Sidebar';
import Palette from './components/FixedFlow/Palette';
import StepCard from './components/FixedFlow/StepCard';
import TopInsertButton from './components/FixedFlow/TopInsertButton';
import KnowledgeBaseTab from './components/FixedFlow/KnowledgeBaseTab';
import SetupAI from './components/SetupAI';
import VariablesManager from './components/VariablesManager';
import SimulatorWidget from './components/SimulatorWidget';

// Constants and utils
import { STEP_TYPES } from './components/FixedFlow/constants';
import { getTemplateForUseCase } from './components/FixedFlow/templates';

// Stores and clients
import { useFlowStore } from './store/useFlowStore';
import API from './utils/apiClient';

export default function FixedFlow() {
  const { id: agentId } = useParams();
  const navigate = useNavigate();
  const darkMode = useFlowStore(s => s.darkMode);
  const toggleDarkMode = useFlowStore(s => s.toggleDarkMode);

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
    if (agentId) {
      localStorage.setItem('recently_used_agent_id', agentId);
    }
  }, [agentId]);

  // Core Flow Matrix states
  const [groups, setGroups] = useState([]);
  const [activeFlowId, setActiveFlowId] = useState(null);
  const [expandedGroups, setExpandedGroups] = useState({});
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [draggedIdx, setDraggedIdx] = useState(null);
  const [editingFlowId, setEditingFlowId] = useState(null);
  const [zoomLevel, setZoomLevel] = useState(1);

  const [selectedStepIds, setSelectedStepIds] = useState([]);
  const [copiedSteps, setCopiedSteps] = useState([]);
  const [collapseAll, setCollapseAll] = useState(false);

  const [agentDetails, setAgentDetails] = useState(null);
  const [showTemplateModal, setShowTemplateModal] = useState(false);
  const [isGeneratingTemplate, setIsGeneratingTemplate] = useState(false);

  // Undo/Redo History States
  const [history, setHistory] = useState([]);
  const [historyPointer, setHistoryPointer] = useState(-1);
  const isHistoryAction = useRef(false);
  const shouldResetHistoryRef = useRef(false);
  const historyRef = useRef([]);
  const historyPointerRef = useRef(-1);

  // Sync refs with history state to avoid dependency loops in effect
  useEffect(() => {
    historyRef.current = history;
    historyPointerRef.current = historyPointer;
  }, [history, historyPointer]);

  // Clean state snapshot for comparison (ignoring transient _dirty flag)
  const cleanForCompare = useCallback((gs) => {
    if (!Array.isArray(gs)) return gs;
    return gs.map(g => ({
      ...g,
      flows: Array.isArray(g.flows) ? g.flows.map(f => {
        const { _dirty, ...rest } = f;
        return rest;
      }) : []
    }));
  }, []);

  // History tracking effect
  useEffect(() => {
    if (loading) return;

    if (shouldResetHistoryRef.current) {
      shouldResetHistoryRef.current = false;
      const initialSnapshot = JSON.parse(JSON.stringify(groups));
      setHistory([initialSnapshot]);
      setHistoryPointer(0);
      return;
    }

    if (isHistoryAction.current) {
      isHistoryAction.current = false;
      return;
    }

    // Initialize history if empty
    if (historyPointerRef.current === -1) {
      const initialSnapshot = JSON.parse(JSON.stringify(groups));
      setHistory([initialSnapshot]);
      setHistoryPointer(0);
      return;
    }

    const currentSnapshot = historyRef.current[historyPointerRef.current];
    const cleanCurrent = cleanForCompare(currentSnapshot);
    const cleanNew = cleanForCompare(groups);

    if (JSON.stringify(cleanCurrent) !== JSON.stringify(cleanNew)) {
      // Content difference: push to stack
      const newHistory = historyRef.current.slice(0, historyPointerRef.current + 1);
      const newSnapshot = JSON.parse(JSON.stringify(groups));
      setHistory([...newHistory, newSnapshot]);
      setHistoryPointer(newHistory.length);
    } else {
      // Only _dirty flag updated: sync the snapshot in-place to avoid duplicate undo steps
      historyRef.current[historyPointerRef.current] = JSON.parse(JSON.stringify(groups));
    }
  }, [groups, loading, cleanForCompare]);

  // Undo / Redo callbacks
  const undo = useCallback(() => {
    if (historyPointerRef.current > 0) {
      const prevPointer = historyPointerRef.current - 1;
      isHistoryAction.current = true;
      setHistoryPointer(prevPointer);
      setGroups(JSON.parse(JSON.stringify(historyRef.current[prevPointer])));
    }
  }, []);

  const redo = useCallback(() => {
    if (historyPointerRef.current < historyRef.current.length - 1) {
      const nextPointer = historyPointerRef.current + 1;
      isHistoryAction.current = true;
      setHistoryPointer(nextPointer);
      setGroups(JSON.parse(JSON.stringify(historyRef.current[nextPointer])));
    }
  }, []);

  // Store stable refs for window keydown listener
  const undoRef = useRef(undo);
  const redoRef = useRef(redo);
  useEffect(() => {
    undoRef.current = undo;
    redoRef.current = redo;
  }, [undo, redo]);



  // Data dependency states
  const [multiAgents, setMultiAgents] = useState([]);
  const [agentPools, setAgentPools] = useState([]);
  const [agentMAgents, setAgentMAgents] = useState([]);
  const [snippetsList, setSnippetsList] = useState([]);
  const [promptsList, setPromptsList] = useState([]);
  const [variablesList, setVariablesList] = useState([]);
  const [customRegexList, setCustomRegexList] = useState(() => JSON.parse(localStorage.getItem('livepos_custom_regex')) || []);
  const [intentGroupsList, setIntentGroupsList] = useState([]);

  // UI Tabs and telemetry states
  const [activeMainTab, setActiveMainTab] = useState('fixedflow');
  const [editingGroupId, setEditingGroupId] = useState(null);
  const [sessionsList, setSessionsList] = useState([]);
  const [selectedSessionId, setSelectedSessionId] = useState(null);
  const [sessionMessages, setSessionMessages] = useState([]);
  const [chatInputText, setChatInputText] = useState('');
  const [loadingSessions, setLoadingSessions] = useState(false);
  const [copiedText, setCopiedText] = useState('');
  const [kbSearchQuery, setKbSearchQuery] = useState('');
  const [newKbUrl, setNewKbUrl] = useState('');
  const [newKbFile, setNewKbFile] = useState(null);
  const [kbResources, setKbResources] = useState([]);
  const threadEndRef = useRef(null);

  // Activity Tab expanded states
  const [activeActivitySubTab, setActiveActivitySubTab] = useState('User Sessions');
  const [apiLogSearchQuery, setApiLogSearchQuery] = useState('');
  const [auditLogs, setAuditLogs] = useState([]);

  const copyToClipboard = (text, id) => {
    navigator.clipboard.writeText(text);
    setCopiedText(id);
    setTimeout(() => setCopiedText(''), 2000);
  };

  // Fetch initial knowledge base resources
  useEffect(() => {
    if (!agentId) return;
    API.get(`/knowledge/${agentId}`)
      .then(res => setKbResources(res.data || []))
      .catch(err => console.error('Failed to load knowledge resources:', err));
  }, [agentId]);

  // Special pipeline-injected variables always available in the variable picker
  const PIPELINE_VARS = ['KNOWLEDGE_BASE_CONTEXT', 'last_ai_response'];

  // Fetch dynamic variables list
  useEffect(() => {
    if (!agentId) return;
    API.get(`/agents/${agentId}/variables`)
      .then(res => {
        const customVars = res.data.map(v => v.name);
        // Prepend pipeline vars so they always appear first (skip duplicates)
        const merged = [...PIPELINE_VARS, ...customVars.filter(v => !PIPELINE_VARS.includes(v))];
        setVariablesList(merged);
      })
      .catch(err => console.error(err));
      
    API.get(`/agents/${agentId}/intent-groups`)
      .then(res => setIntentGroupsList(res.data || []))
      .catch(err => console.error(err));
  }, [agentId]);

  // Fetch agent support channels / pools
  useEffect(() => {
    API.get('/livechat/pools')
      .then(res => setAgentPools(res.data || []))
      .catch(err => console.error('Could not load dynamic support channels:', err));
  }, []);

  // Fetch agent sub-agents
  useEffect(() => {
    if (!agentId) return;
    API.get(`/agents/${agentId}/agentm`)
      .then(res => setAgentMAgents(res.data))
      .catch(err => console.error('Failed to fetch Agent M agents', err));
  }, [agentId]);

  // Telemetry session synchronization
  useEffect(() => {
    if (activeMainTab !== 'activity' && activeMainTab !== 'configure') return;

    const loadSessions = async (silent = false) => {
      if (!silent) setLoadingSessions(true);
      try {
        const res = await API.get('/chat/sessions');
        if (Array.isArray(res.data)) {
          const filtered = res.data.filter(s => s.agent_id === agentId);
          setSessionsList(filtered);
          // Only auto-select if no session is currently selected
          setSessionsList(prevList => {
             // We use a functional state update to safely check the latest selectedSessionId
             return filtered;
          });
          if (filtered.length > 0 && !selectedSessionId) {
            setSelectedSessionId(filtered[0].id);
          }
        }
      } catch (err) {
        console.error('Failed to unwrap telemetry logs:', err);
      } finally {
        if (!silent) setLoadingSessions(false);
      }
    };

    loadSessions();

    const interval = setInterval(() => {
      loadSessions(true);
    }, 4000);

    const handleFocus = () => {
      loadSessions(true);
    };
    window.addEventListener('focus', handleFocus);

    return () => {
      clearInterval(interval);
      window.removeEventListener('focus', handleFocus);
    };
  }, [activeMainTab, agentId, selectedSessionId]);

  // Telemetry message tracking
  useEffect(() => {
    if (selectedSessionId && activeMainTab === 'activity') {
      API.get(`/chat/sessions/${selectedSessionId}/messages`)
        .then(res => {
          if (Array.isArray(res.data)) setSessionMessages(res.data);
        })
        .catch(err => console.error('Failed to track messages:', err));
    }
  }, [selectedSessionId, activeMainTab]);

  const loadAuditLogs = useCallback(async () => {
    try {
      const res = await API.get(`/agents/${agentId}/flow/audit-logs`);
      if (res.data?.success && Array.isArray(res.data.data)) {
        setAuditLogs(res.data.data);
      }
    } catch (err) {
      console.error("Failed to load audit logs:", err);
    }
  }, [agentId]);

  useEffect(() => {
    if (activeMainTab === 'activity' && activeActivitySubTab === 'Audit Trail') {
      loadAuditLogs();
    }
  }, [activeMainTab, activeActivitySubTab, loadAuditLogs]);

  useEffect(() => {
    localStorage.setItem('livepos_variables', JSON.stringify(variablesList));
  }, [variablesList]);
  const [autoSaveEnabled, setAutoSaveEnabled] = useState(false);
  useEffect(() => {
    localStorage.setItem('livepos_custom_regex', JSON.stringify(customRegexList));
  }, [customRegexList]);

  const handleAddVariable = async newVar => {
    if (!variablesList.includes(newVar)) {
      setVariablesList([...variablesList, newVar]);
      // Don't persist pipeline-injected vars to the DB — they are system variables
      if (PIPELINE_VARS.includes(newVar)) return;
      try {
        await API.post(`/agents/${agentId}/variables`, {
          name: newVar,
          type: 'string',
          value: '',
          description: 'Auto-created from Quick Reply block'
        });
      } catch (err) {
        console.error('Failed to save custom variable to DB', err);
      }
    }
  };
  const allFlowNames = groups.flatMap(g => g.flows.map(f => f.name));

  const handleGenerateFlow = async (useTemplate) => {
    setIsGeneratingTemplate(true);
    try {
      if (useTemplate && agentDetails?.useCase) {
        const tpl = getTemplateForUseCase(agentDetails.useCase);
        if (tpl && Array.isArray(tpl)) {
          for (const group of tpl) {
             const grpRes = await API.post(`/agents/${agentId}/fixedflow/groups`, { name: group.name });
             const groupId = grpRes.data.group.id;
             for (const flow of group.flows) {
               const flowRes = await API.post(`/agents/${agentId}/fixedflow/groups/${groupId}/flows`, { name: flow.name });
               const flowId = flowRes.data.flow.id;
               await API.put(`/agents/${agentId}/fixedflow/groups/${groupId}/flows/${flowId}`, { steps: flow.steps });
             }
          }
          const r4 = await API.get(`/agents/${agentId}/fixedflow`);
          const data = r4.data.groups || [];
          setGroups(data);
          if (data.length > 0 && data[0].flows?.length > 0) {
             setActiveFlowId(data[0].flows[0].id);
          }
          const exp = {};
          data.forEach(g => (exp[g.id] = true));
          setExpandedGroups(exp);
        }
      }
      setShowTemplateModal(false);
    } catch (err) {
      console.error("Failed to generate flow", err);
    } finally {
      setIsGeneratingTemplate(false);
      setLoading(false);
    }
  };

  // Initialize group layout pipeline
  useEffect(() => {
    if (!agentId) return;
    Promise.all([
      API.get(`/agents/${agentId}`),
      API.get(`/agents/${agentId}/fixedflow`)
    ])
      .then(([agentRes, r]) => {
        setAgentDetails(agentRes.data);
        let data = r.data.groups || [];
        if (data.length === 0) {
          const uc = agentRes.data?.use_case || agentRes.data?.useCase || "Custom / Create Your Own";
          if (uc === "Custom / Create Your Own" || uc === "Custom") {
             setLoading(false);
             return [];
          } else {
             setShowTemplateModal(true);
             setLoading(false);
             return [];
          }
        }
        return data;
      })
      .then(data => {
        if (data && data.length > 0) {
          setGroups(data);
          setActiveFlowId(prevId => {
            const allFlows = data.flatMap(g => g.flows || []);
            const stillExists = allFlows.some(f => f.id === prevId);
            if (stillExists) return prevId;
            return allFlows[0]?.id || null;
          });
          const exp = {};
          data.forEach(g => (exp[g.id] = true));
          setExpandedGroups(exp);
          setLoading(false);
        }
      })
      .catch(err => {
        console.error(err);
        setLoading(false);
      });

    // Fetch dependencies
    API.get(`/agents/${agentId}/snippets`)
      .then(res => setSnippetsList(res.data))
      .catch(console.error);
    API.get(`/agents/${agentId}/prompts`)
      .then(res => setPromptsList(res.data))
      .catch(console.error);
  }, [agentId]);

  useEffect(() => {
    threadEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [sessionMessages]);

  const activeFlow = groups.flatMap(g => g.flows).find(f => f.id === activeFlowId);
  const steps = activeFlow?.steps || [];
  const hasUnsavedChanges = groups.some(group => group.flows.some(flow => flow._dirty));

  const setSteps = useCallback(
    newSteps => {
      setGroups(gs =>
        gs.map(g => ({
          ...g,
          flows: g.flows.map(f => (f.id === activeFlowId ? { ...f, steps: newSteps, _dirty: true } : f)),
        }))
      );
    },
    [activeFlowId]
  );

  // Global keydown listeners for keyboard shortcuts
  useEffect(() => {
    const handleKeyDown = (e) => {
      const activeEl = document.activeElement;
      const isInput = activeEl && (
        activeEl.tagName === 'INPUT' ||
        activeEl.tagName === 'TEXTAREA' ||
        activeEl.isContentEditable
      );
      if (isInput) return;

      const isMac = navigator.platform.toUpperCase().indexOf('MAC') >= 0;
      const cmdOrCtrl = isMac ? e.metaKey : e.ctrlKey;

      if (cmdOrCtrl && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) {
          redoRef.current();
        } else {
          undoRef.current();
        }
      } else if (cmdOrCtrl && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        redoRef.current();
      } else if (cmdOrCtrl && e.key.toLowerCase() === 'c') {
        const toCopy = steps.filter(s => selectedStepIds.includes(s.id));
        if (toCopy.length > 0) {
           setCopiedSteps(toCopy);
           showSuccess(`Copied ${toCopy.length} blocks`);
        }
      } else if (cmdOrCtrl && e.key.toLowerCase() === 'v') {
        if (copiedSteps.length > 0) {
           const pasted = copiedSteps.map(s => ({ ...s, id: `step_${Date.now()}_${Math.random().toString(36).substring(7)}` }));
           setSteps([...steps, ...pasted]);
           showSuccess(`Pasted ${pasted.length} blocks`);
        }
      } else if (cmdOrCtrl && e.key.toLowerCase() === 'd') {
        e.preventDefault();
        const toDup = steps.filter(s => selectedStepIds.includes(s.id));
        if (toDup.length > 0) {
           const duplicated = toDup.map(s => ({ ...s, id: `step_${Date.now()}_${Math.random().toString(36).substring(7)}` }));
           setSteps([...steps, ...duplicated]);
           showSuccess(`Duplicated ${duplicated.length} blocks`);
        }
      } else if (e.key === 'Backspace' || e.key === 'Delete') {
        if (selectedStepIds.length > 0) {
           setSteps(steps.filter(s => !selectedStepIds.includes(s.id)));
           setSelectedStepIds([]);
           showSuccess(`Deleted ${selectedStepIds.length} blocks`);
        }
      } else if (cmdOrCtrl && e.key.toLowerCase() === 'a') {
        e.preventDefault();
        setSelectedStepIds(steps.map(s => s.id));
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [steps, selectedStepIds, copiedSteps, setSteps]);


  const handleSelectStep = (stepId, isMultiSelect) => {
    if (isMultiSelect) {
      setSelectedStepIds(prev => prev.includes(stepId) ? prev.filter(id => id !== stepId) : [...prev, stepId]);
    } else {
      setSelectedStepIds([stepId]);
    }
  };

  const handleDuplicateStep = (stepId) => {
    const stepToDup = steps.find(s => s.id === stepId);
    if (stepToDup) {
       const duplicated = { ...stepToDup, id: `step_${Date.now()}_${Math.random().toString(36).substring(7)}` };
       const stepIdx = steps.findIndex(s => s.id === stepId);
       const newSteps = [...steps];
       newSteps.splice(stepIdx + 1, 0, duplicated);
       setSteps(newSteps);
    }
  };

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  const handleDragEnd = (event) => {
    const { active, over } = event;
    if (over && active.id !== over.id) {
      const oldIndex = steps.findIndex(s => s.id === active.id);
      const newIndex = steps.findIndex(s => s.id === over.id);
      setSteps(arrayMove(steps, oldIndex, newIndex));
    }
  };

  const handleDragStart = (e, idx) => {
    setDraggedIdx(idx);
    e.dataTransfer.effectAllowed = 'move';
  };
  const handleDragOver = e => {
    e.preventDefault();
  };
  const handleDrop = (e, idx) => {
    e.preventDefault();
    if (draggedIdx === null || draggedIdx === idx) return;
    const newSteps = [...steps];
    const [moved] = newSteps.splice(draggedIdx, 1);
    newSteps.splice(idx, 0, moved);
    setSteps(newSteps);
    setDraggedIdx(null);
  };

  const renameFlow = (flowId, newName) => {
    setGroups(gs =>
      gs.map(g => ({
        ...g,
        flows: g.flows.map(f => (f.id === flowId ? { ...f, name: newName, _dirty: true } : f)),
      }))
    );
  };

  const renameGroup = async (groupId, newName) => {
    shouldResetHistoryRef.current = true;
    setGroups(gs => gs.map(g => (g.id === groupId ? { ...g, name: newName } : g)));
    try {
      await API.put(`/agents/${agentId}/fixedflow/groups/${groupId}`, { name: newName });
    } catch (e) {
      showError('Failed to save folder name to database.');
    }
  };

  const addStepAtEnd = useCallback(
    type => {
      const freshData = JSON.parse(JSON.stringify(STEP_TYPES[type]?.defaultData || {}));
      setSteps([...steps, { id: `step_${Date.now()}`, type, data: freshData }]);
    },
    [steps, setSteps]
  );

  const insertStepAfter = useCallback(
    (idx, type) => {
      const s = [...steps];
      const freshData = JSON.parse(JSON.stringify(STEP_TYPES[type]?.defaultData || {}));
      s.splice(idx + 1, 0, { id: `step_${Date.now()}`, type, data: freshData });
      setSteps(s);
    },
    [steps, setSteps]
  );

  const updateStep = useCallback((id, data) => setSteps(steps.map(s => (s.id === id ? { ...s, data } : s))), [steps, setSteps]);
  const deleteStep = useCallback((id) => setSteps(steps.filter(s => s.id !== id)), [steps, setSteps]);

  const saveFlow = async (isAutosave = false) => {
    const dirtyFlows = groups.flatMap(group =>
      group.flows.filter(flow => flow._dirty).map(flow => ({ groupId: group.id, flow }))
    );

    if (!dirtyFlows.length) return;

    setSaving(true);
    try {
      const results = await Promise.allSettled(
        dirtyFlows.map(({ groupId, flow }) =>
          API.put(`/agents/${agentId}/fixedflow/groups/${groupId}/flows/${flow.id}`, {
            name: flow.name,
            steps: Array.isArray(flow.steps) ? flow.steps : [],
          })
        )
      );

      const successfulIds = dirtyFlows.filter((_, idx) => results[idx].status === 'fulfilled').map(({ flow }) => flow.id);

      setGroups(gs =>
        gs.map(group => ({
          ...group,
          flows: group.flows.map(flow => (successfulIds.includes(flow.id) ? { ...flow, _dirty: false } : flow)),
        }))
      );

      const failedCount = results.filter(r => r.status === 'rejected').length;
      if (!isAutosave) {
        if (failedCount > 0) {
          showError(`${failedCount} flow sequence path updates rejected.`);
        } else {
          showSuccess('All workflow routes deployed successfully.');
        }
      }
    } catch (err) {
      console.error('Pipeline Save Error:', err);
      if (!isAutosave) {
        showError('Deployment failed.');
      }
    } finally {
      setSaving(false);
    }
  };

  useEffect(() => {
    if (autoSaveEnabled && hasUnsavedChanges && !saving) {
      const timer = setTimeout(async () => {
        try {
          await saveFlow(true);
        } catch (err) {
          console.error("Autosave failed:", err);
        }
      }, 1500);
      return () => clearTimeout(timer);
    }
  }, [hasUnsavedChanges, autoSaveEnabled, saving, agentId, groups]);

  const addGroup = async () => {
    const r = await API.post(`/agents/${agentId}/fixedflow/groups`, { name: 'New Folder' });
    shouldResetHistoryRef.current = true;
    setGroups(gs => [...gs, r.data.group]);
    setExpandedGroups(e => ({ ...e, [r.data.group.id]: true }));
  };

  const addFlow = async groupId => {
    const r = await API.post(`/agents/${agentId}/fixedflow/groups/${groupId}/flows`, { name: 'New Flow Route' });
    shouldResetHistoryRef.current = true;
    setGroups(gs => gs.map(g => (g.id === groupId ? { ...g, flows: [...g.flows, r.data.flow] } : g)));
    setActiveFlowId(r.data.flow.id);
  };

  const setEntryPointFlow = async (groupId, flowId) => {
    try {
      await API.put(`/agents/${agentId}/fixedflow/groups/${groupId}/flows/${flowId}`, {
        isEntryPoint: true
      });
      setGroups(gs =>
        gs.map(g => ({
          ...g,
          flows: g.flows.map(f => ({
            ...f,
            isEntryPoint: f.id === flowId
          }))
        }))
      );
    } catch (e) {
      showError('Failed to set entry point flow. Please try again.');
    }
  };

  const deleteGroup = async groupId => {
    if ((await showConfirm('Purge root folder?')).isConfirmed) {
      await API.delete(`/agents/${agentId}/fixedflow/groups/${groupId}`);
      shouldResetHistoryRef.current = true;
      setGroups(gs => gs.filter(g => g.id !== groupId));
    }
  };

  const deleteFlowFile = async (groupId, flowId) => {
    if ((await showConfirm('Purge workflow sequence?')).isConfirmed) {
      await API.delete(`/agents/${agentId}/fixedflow/groups/${groupId}/flows/${flowId}`);
      shouldResetHistoryRef.current = true;
      setGroups(gs =>
        gs.map(g => (g.id === groupId ? { ...g, flows: g.flows.filter(f => f.id !== flowId) } : g))
      );
      if (activeFlowId === flowId) setActiveFlowId(null);
    }
  };

  const filteredGroups = groups.map(g => ({
    ...g,
    flows: g.flows.filter(f => !search || f.name.toLowerCase().includes(search.toLowerCase())),
  }));

  const handleSendChatMessage = async e => {
    e.preventDefault();
    if (!chatInputText.trim() || !selectedSessionId) return;
    const userMsgText = chatInputText.trim();
    setChatInputText('');

    setSessionMessages(prev => [
      ...prev,
      { id: `temp-${Date.now()}`, role: 'user', content: userMsgText, sent_at: new Date().toISOString() },
    ]);
    try {
      await API.post(`/chat/sessions/${selectedSessionId}/messages`, { role: 'user', content: userMsgText });
      const msgRes = await API.get(`/chat/sessions/${selectedSessionId}/messages`);
      if (Array.isArray(msgRes.data)) setSessionMessages(msgRes.data);
    } catch (err) {
      console.error('Failed to sync conversation text input frame:', err);
    }
  };

  const handleCreateDemoSession = async () => {
    try {
      const res = await API.post('/chat/sessions', {
        agent_id: agentId,
        channel: 'chat',
        user_identifier: `Sim_User_${Math.floor(1000 + Math.random() * 9000)}`,
      });
      if (res.data?.id) {
        const sessionsRes = await API.get('/chat/sessions');
        if (Array.isArray(sessionsRes.data)) {
          const filtered = sessionsRes.data.filter(s => s.agent_id === agentId);
          setSessionsList(filtered);
          setSelectedSessionId(res.data.id);
        }
      }
    } catch (err) {
      console.error('Failed to drop demo ticket instance:', err);
    }
  };

  if (loading) {
    return (
      <div className="w-screen h-screen flex items-center justify-center bg-slate-50 dark:bg-[#090d16] transition-colors duration-200">
        <div className="flex flex-col items-center">
          <Activity size={32} className="text-[#714B67] animate-pulse mb-4" />
          <div className="text-xs font-bold text-slate-400 dark:text-slate-555 tracking-widest uppercase">
            Initializing Enterprise Matrix...
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="w-screen h-screen flex flex-col bg-[#f8fafc] dark:bg-[#090d16] text-slate-700 dark:text-slate-200 overflow-hidden fixed inset-0 transition-colors duration-200">
      {showTemplateModal && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 backdrop-blur-sm">
          <div className="bg-white dark:bg-[#0f172a] rounded-2xl shadow-2xl p-6 w-[400px] border border-slate-200 dark:border-slate-800 animate-in fade-in zoom-in duration-300">
            <h2 className="text-xl font-bold text-slate-800 dark:text-white mb-2">Initialize Canvas</h2>
            <p className="text-sm text-slate-500 dark:text-slate-400 mb-6">
              Would you like to start with a predefined workflow template for <strong className="text-[#714B67] dark:text-[#a07494]">{agentDetails?.use_case || agentDetails?.useCase || "your use case"}</strong>?
            </p>
            <div className="flex gap-3 justify-end">
              <button 
                onClick={() => handleGenerateFlow(false)}
                disabled={isGeneratingTemplate}
                className="px-4 py-2 text-sm font-semibold rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 dark:text-slate-200 transition-colors"
              >
                Start from Scratch
              </button>
              <button 
                onClick={() => handleGenerateFlow(true)}
                disabled={isGeneratingTemplate}
                className="px-4 py-2 text-sm font-semibold rounded-xl bg-[#714B67] hover:bg-[#56354e] text-white transition-colors flex items-center gap-2"
              >
                {isGeneratingTemplate ? "Generating..." : "Load Template"}
              </button>
            </div>
          </div>
        </div>
      )}
      <header className="h-14 border-b border-[#e2e8f0] dark:border-slate-800 px-5 flex items-center justify-between bg-[#ffffff] dark:bg-[#0f172a] z-20 shrink-0 transition-colors duration-200 relative">
        <div className="flex items-center gap-4 shrink-0">
          <button onClick={() => navigate('/dashboard')} className="flex items-center justify-center hover:opacity-80 transition-opacity cursor-pointer">
            <img src="/voxora_darkLogo.png" alt="Voxora" className="h-8 object-contain" />
          </button>
        </div>

        <nav className="flex items-center gap-1 flex-1 justify-center mx-4 overflow-x-auto">
          {['FixedFlow', 'Knowledge Base', 'Variables', 'Activity', 'Setup AI'].map(tab => {
            const tabKey =
              tab === 'FixedFlow'
                ? 'fixedflow'
                : tab === 'Setup AI'
                ? 'setupai'
                : tab === 'Knowledge Base'
                ? 'knowledgebase'
                : tab.toLowerCase().replace(' ', '');
            return (
              <button
                key={tab}
                onClick={() => setActiveMainTab(tabKey)}
                className={`flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold rounded-lg transition-all whitespace-nowrap ${
                  activeMainTab === tabKey
                    ? 'bg-[#f8fafc] dark:bg-slate-800 text-[#714B67] dark:text-white shadow-sm border border-[#e2e8f0] dark:border-slate-700'
                    : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
                }`}
              >
                {tab === 'FixedFlow' && <Settings size={12} />}
                {tab}
              </button>
            );
          })}
        </nav>

        <div className="flex items-center gap-3 shrink-0">
          {/* Theme Toggle — animated */}
          <ThemeToggleButton variant="circle" start="top-right" size={32} />

          <button className="w-8 h-8 flex items-center justify-center rounded-xl text-slate-400 dark:text-slate-555 hover:bg-slate-100 dark:hover:bg-slate-800">
            <Bell size={15} />
          </button>
          {activeMainTab === 'fixedflow' && (
            <>
              <div className="flex items-center gap-1 border-r border-[#EDE0C8] dark:border-slate-800 pr-3 mr-1">
                <button
                  onClick={undo}
                  disabled={historyPointer <= 0}
                  className="w-8 h-8 flex items-center justify-center rounded-xl text-slate-500 dark:text-slate-450 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-30 disabled:hover:bg-transparent transition-all active:scale-95"
                  title="Undo (Ctrl+Z)"
                >
                  <Undo2 size={15} />
                </button>
                <button
                  onClick={redo}
                  disabled={historyPointer >= history.length - 1}
                  className="w-8 h-8 flex items-center justify-center rounded-xl text-slate-500 dark:text-slate-450 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-30 disabled:hover:bg-transparent transition-all active:scale-95"
                  title="Redo (Ctrl+Y)"
                >
                  <Redo2 size={15} />
                </button>
              </div>

              {/* Autosave disabled temporarily */}
            </>
          )}

          <button
            onClick={() => saveFlow(false)}
            disabled={saving || !hasUnsavedChanges}
            className="flex items-center gap-2 px-4 py-2 text-xs font-bold text-white bg-[#714B67] hover:bg-[#56354e] rounded-xl disabled:opacity-50 cursor-pointer transition-all shadow-md shadow-[#714B67]/10 active:scale-95"
          >
            <Save size={13} />
            {saving ? 'Committing...' : 'Deploy Pipeline'}
          </button>
        </div>
      </header>

      <div className="flex flex-1 overflow-hidden">
        {/* LEFT DIRECTORY TREE */}
        {activeMainTab === 'fixedflow' && (
          <Sidebar
            search={search}
            setSearch={setSearch}
            filteredGroups={filteredGroups}
            expandedGroups={expandedGroups}
            setExpandedGroups={setExpandedGroups}
            editingGroupId={editingGroupId}
            setEditingGroupId={setEditingGroupId}
            renameGroup={renameGroup}
            deleteGroup={deleteGroup}
            editingFlowId={editingFlowId}
            setEditingFlowId={setEditingFlowId}
            renameFlow={renameFlow}
            activeFlowId={activeFlowId}
            setActiveFlowId={setActiveFlowId}
            deleteFlowFile={deleteFlowFile}
            addFlow={addFlow}
            addGroup={addGroup}
            setEntryPointFlow={setEntryPointFlow}
          />
        )}

        {/* MAIN CANVAS GRAPH AREA */}
        {activeMainTab === 'fixedflow' ? (
          <div className="flex-1 relative overflow-hidden flex flex-col">
            {/* Canvas Toolkit */}
            {activeFlow && (
              <div className="absolute bottom-6 left-6 z-40 flex flex-col items-center gap-1 bg-white/90 dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800 shadow-lg rounded-xl p-1.5 backdrop-blur-sm">
                <button
                  onClick={() => setZoomLevel(prev => Math.min(prev + 0.1, 2.5))}
                  className="p-1.5 rounded-lg text-slate-500 hover:text-slate-800 hover:bg-slate-100 dark:text-slate-400 dark:hover:text-slate-200 dark:hover:bg-slate-800 transition-colors"
                  title="Zoom In"
                >
                  <ZoomIn size={14} />
                </button>
                <div className="flex items-center justify-center h-5 text-[10px] font-bold text-slate-600 dark:text-slate-300 select-none font-mono">
                  {Math.round(zoomLevel * 100)}%
                </div>
                <button
                  onClick={() => setZoomLevel(prev => Math.max(prev - 0.1, 0.4))}
                  className="p-1.5 rounded-lg text-slate-500 hover:text-slate-800 hover:bg-slate-100 dark:text-slate-400 dark:hover:text-slate-200 dark:hover:bg-slate-800 transition-colors"
                  title="Zoom Out"
                >
                  <ZoomOut size={14} />
                </button>
                <button
                  onClick={() => setZoomLevel(1)}
                  className="p-1.5 rounded-lg text-slate-500 hover:text-slate-800 hover:bg-slate-100 dark:text-slate-400 dark:hover:text-slate-200 dark:hover:bg-slate-800 transition-colors"
                  title="Reset Zoom"
                >
                  <Maximize size={14} />
                </button>
                <div className="w-4 h-[1px] bg-slate-200 dark:bg-slate-700 my-0.5"></div>
                <button
                  onClick={() => setCollapseAll(prev => !prev)}
                  className={`p-1.5 rounded-lg transition-colors ${collapseAll ? 'text-[#714B67] bg-rose-50 dark:bg-rose-950/20' : 'text-slate-500 hover:text-slate-800 hover:bg-slate-100 dark:text-slate-400 dark:hover:text-slate-200 dark:hover:bg-slate-800'}`}
                  title={collapseAll ? "Expand All" : "Collapse All"}
                >
                  <ArrowRightLeft size={14} className="rotate-90" />
                </button>
              </div>
            )}
            
            <main
              className="flex-1 overflow-auto bg-[#ffffff] dark:bg-[#090d16] relative shadow-inner"
              style={{
                backgroundImage: 'radial-gradient(circle, rgba(100, 116, 139, 0.55) 1.2px, transparent 1.2px)',
                backgroundSize: '20px 20px',
              }}
            >
              {activeFlow ? (
              <div 
                className="w-full min-h-full flex flex-col items-center origin-top transition-transform duration-200"
                style={{ transform: `scale(${zoomLevel})`, minWidth: 'max-content' }}
              >
                <div className="max-w-2xl mx-auto py-10 px-8 w-[42rem]">
                <div className="bg-white/90 dark:bg-slate-900/90 backdrop-blur-sm rounded-2xl border border-slate-200/80 dark:border-slate-800 px-6 py-4 mb-8 shadow-sm flex justify-between items-center">
                  <div>
                    <span className="text-[9px] font-black text-slate-400 dark:text-slate-550 uppercase tracking-widest block mb-1 flex items-center gap-1.5">
                      <Target size={10} /> RUNTIME TARGET VECTOR
                    </span>
                    <input
                      className="text-[15px] font-black text-slate-800 dark:text-white tracking-tight bg-transparent border-b-2 border-transparent hover:border-slate-200 dark:hover:border-slate-755 focus:border-[#714B67] outline-none transition-colors w-72 pb-0.5"
                      value={activeFlow.name}
                      onChange={e => renameFlow(activeFlow.id, e.target.value)}
                    />
                  </div>
                  <div className="flex flex-col items-end">
                    <span className="text-[10px] font-black text-slate-400 dark:text-slate-550 tracking-widest uppercase mb-1">
                      NODE PAYLOAD
                    </span>
                    <span className="text-xs font-black text-[#714B67] bg-rose-50 dark:bg-rose-955/20 border border-rose-200 dark:border-rose-900/50 px-3 py-1 rounded-lg uppercase">
                      {steps.length} BLOCKS ACTIVE
                    </span>
                  </div>
                </div>
                <div className="flex flex-col items-center">
                  <TopInsertButton onInsert={type => insertStepAfter(-1, type)} />
                  <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
                    <SortableContext items={steps.map(s => s.id)} strategy={verticalListSortingStrategy}>
                      {steps.map((step, i) => (
                        <StepCard
                          key={step.id || i}
                          step={{ ...step, snippets: snippetsList }}
                          index={i}
                          onUpdate={updateStep}
                          onDelete={deleteStep}
                          onInsertAfter={insertStepAfter}
                          allFlowNames={allFlowNames}
                          variablesList={variablesList}
                          onAddVariable={handleAddVariable}
                          isSelected={selectedStepIds.includes(step.id)}
                          onSelect={handleSelectStep}
                          onDuplicate={handleDuplicateStep}
                          collapseAll={collapseAll}
                          handleDragStart={handleDragStart}
                          handleDragOver={handleDragOver}
                          handleDrop={handleDrop}
                          customRegexList={customRegexList}
                          setCustomRegexList={setCustomRegexList}
                      multiAgents={multiAgents}
                      agentPools={agentPools}
                      agentMAgents={agentMAgents}
                      snippetsList={snippetsList}
                      promptsList={promptsList}
                      intentGroupsList={intentGroupsList}
                      groups={groups}
                    />
                  ))}
                  </SortableContext>
                </DndContext>
                </div>
                </div>
              </div>
            ) : (
              <div className="flex items-center justify-center h-full">
                <div className="bg-white/80 dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800 px-6 py-4 rounded-2xl">
                  <p className="text-xs font-black text-slate-500 dark:text-slate-450 uppercase flex items-center gap-2">
                    <ArrowRightLeft size={14} /> SYSTEM AWAITING VECTOR INPUT
                  </p>
                </div>
              </div>
            )}
          </main>
        </div>
        ) : (
          <div className="flex-1 flex flex-col overflow-hidden bg-[#ffffff] dark:bg-[#0b0f19]">
            {activeMainTab === 'variables' && <VariablesManager agentId={agentId} />}
            {activeMainTab === 'setupai' && <SetupAI agentId={agentId} />}
            {activeMainTab === 'knowledgebase' && (
              <KnowledgeBaseTab
                kbResources={kbResources}
                setKbResources={setKbResources}
                newKbUrl={newKbUrl}
                setNewKbUrl={setNewKbUrl}
                newKbFile={newKbFile}
                setNewKbFile={setNewKbFile}
                kbSearchQuery={kbSearchQuery}
                setKbSearchQuery={setKbSearchQuery}
                agentId={agentId}
              />
            )}
            {activeMainTab === 'activity' && (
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
                agentId={agentId}
                threadEndRef={threadEndRef}
              />
            )}
          </div>
        )}

        {/* RIGHT ARCHITECTURE PALETTE */}
        {activeMainTab === 'fixedflow' && <Palette addStepAtEnd={addStepAtEnd} />}
      </div>

      {/* FLOATING SIMULATOR CONTROL */}
      {activeMainTab === 'fixedflow' && (
        <SimulatorWidget
          agentId={agentId}
          groups={groups}
          activeFlowId={activeFlowId}
          customRegexList={customRegexList}
          promptsList={promptsList}
        />
      )}
    </div>
  );
}
