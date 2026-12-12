/**
 * @file DocsPage.jsx
 * @description System documentation viewer. Features rich search features, quick start guides, 
 * integration manuals, and references for developers.
 */
import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { 
  ArrowLeft, Search, BookOpen, Code, Copy, Check, Info, 
  HelpCircle, Layers, Workflow, Bot, Terminal, ChevronRight, ChevronDown, Image, Play, Key, Database, Sparkles, Sliders, History 
} from 'lucide-react';
import { DOCS_SECTIONS } from './docsData';
import Sidebar from '../../components/Sidebar';

export default function DocsPage() {
  const navigate = useNavigate();
  const [searchQuery, setSearchQuery] = useState('');
  const [activeTab, setActiveTab] = useState('all');
  const [selectedNodeId, setSelectedNodeId] = useState(null);
  const [expandedMenus, setExpandedMenus] = useState({
    setupai: true,
    'setupai-multiagent': true,
    'setupai-intentslot': true,
    fixedflow: true,
    agenticflow: true,
    configure: true,
    agentmatrix: true,
    livechat: true,
    script: true
  });
  const [activeExIndices, setActiveExIndices] = useState({});
  const [copiedId, setCopiedId] = useState(null);
  const [zoomedImage, setZoomedImage] = useState(null);

  const handleCopy = (id, text) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const toggleSubmenu = (menuId, e) => {
    e.stopPropagation();
    setExpandedMenus(prev => ({ ...prev, [menuId]: !prev[menuId] }));
  };

  const selectCategory = (tabId) => {
    setActiveTab(tabId);
    setSelectedNodeId(null);
  };

  const selectNode = (tabId, nodeId) => {
    setActiveTab(tabId);
    
    // Redirect parent submenu clicks to their first child sub-item
    const section = DOCS_SECTIONS.find(s => s.id === tabId);
    if (section) {
      const item = section.items.find(i => i.id === nodeId);
      if (item && item.isSubMenu && item.subItems && item.subItems.length > 0) {
        nodeId = item.subItems[0].id;
      }
    }
    
    setSelectedNodeId(nodeId);
    
    setTimeout(() => {
      const element = document.getElementById(nodeId);
      if (element) {
        element.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    }, 100);
  };

  const filteredSections = DOCS_SECTIONS.map(section => {
    if (activeTab !== 'all' && section.id !== activeTab) {
      return null;
    }

    const flatItems = section.items.flatMap(item => {
      if (item.subItems) {
        return item.subItems.map(sub => ({ ...sub, isSubItem: true, parentId: item.id }));
      }
      return [item];
    });

    const matchedItems = flatItems.filter(item => {
      if (selectedNodeId && item.id !== selectedNodeId) {
        return false;
      }
      const searchTarget = `${item.title} ${item.description || ''} ${item.content || ''} ${item.useCase || ''}`.toLowerCase();
      return searchTarget.includes(searchQuery.toLowerCase());
    });

    if (matchedItems.length === 0) return null;

    return {
      ...section,
      items: matchedItems
    };
  }).filter(Boolean);

  return (
    <div className="flex h-screen bg-[#ffffff] dark:bg-[#090d16] font-sans overflow-hidden select-none text-slate-700 dark:text-slate-200 transition-colors duration-200">
      
      <Sidebar activeMenu="docs" />

      {/* ── MAIN CONTENT AREA ── */}
      <main className="flex-1 overflow-y-auto p-6 md:p-8 bg-[#f8fafc] dark:bg-[#090d16] text-slate-800 dark:text-slate-100 font-sans">
        <div className="max-w-7xl mx-auto space-y-8">
          
          {/* HEADER */}
          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
            <div>
              <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white flex items-center gap-3">
                <BookOpen className="text-[#714B67] dark:text-[#a86898]" size={28} />
                Documentation Hub
              </h1>
              <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
                Learn how to configure workflows, set up SIP telephony, and integrate APIs.
              </p>
            </div>

            <div className="relative w-72 md:w-80">
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 dark:text-slate-500" />
              <input
                type="text"
                placeholder="Search documentation..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-10 pr-4 py-2.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-sm font-medium text-slate-700 dark:text-slate-200 focus:outline-none focus:border-[#714B67] transition-all shadow-2xs placeholder:text-slate-400"
              />
            </div>
          </div>

      <div className="flex-1 flex flex-col md:flex-row w-full overflow-hidden">
        <aside className="w-full md:w-72 bg-[#ffffff] dark:bg-[#0f172a] border-r border-[#e2e8f0] dark:border-slate-800 flex flex-col overflow-y-auto shrink-0 select-none">
          <div className="p-4 space-y-1">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500 mb-3 px-2">
              Categories & Nodes
            </h3>
            
            <button
              onClick={() => selectCategory('all')}
              className={`w-full flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-semibold transition-all ${
                activeTab === 'all' && !selectedNodeId
                  ? 'bg-[#714B67]/10 text-[#714B67]'
                  : 'hover:bg-slate-50 dark:hover:bg-slate-850/50 text-slate-650 dark:text-slate-400'
              }`}
            >
              <Layers className="w-4 h-4" />
              <span>All References</span>
            </button>

            <button
              onClick={() => selectCategory('intro')}
              className={`w-full flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-semibold transition-all ${
                activeTab === 'intro' && !selectedNodeId
                  ? 'bg-[#714B67]/10 text-[#714B67]'
                  : 'hover:bg-slate-50 dark:hover:bg-slate-850/50 text-slate-650 dark:text-slate-400'
              }`}
            >
              <BookOpen className="w-4 h-4" />
              <span>Getting Started</span>
            </button>

            {/* AI Agent Matrix */}
            <div className="space-y-0.5 mt-1">
              <button
                onClick={() => selectCategory('agentmatrix')}
                className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-sm font-semibold transition-all ${
                  activeTab === 'agentmatrix' && !selectedNodeId
                    ? 'bg-[#714B67]/10 text-[#714B67]'
                    : 'hover:bg-slate-50 dark:hover:bg-slate-850/50 text-slate-650 dark:text-slate-400'
                }`}
              >
                <div className="flex items-center gap-3">
                  <Sparkles className="w-4 h-4 text-pink-500" />
                  <span>AI Agent Matrix</span>
                </div>
                <div 
                  onClick={(e) => toggleSubmenu('agentmatrix', e)}
                  className="p-1 hover:bg-slate-200/50 dark:hover:bg-slate-800 rounded-md transition-all"
                >
                  {expandedMenus.agentmatrix ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
                </div>
              </button>

              {expandedMenus.agentmatrix && (
                <div className="ml-7 pl-2 border-l border-slate-200 dark:border-slate-850 space-y-0.5 flex flex-col">
                  {DOCS_SECTIONS.find(s => s.id === 'agentmatrix')?.items.map(item => (
                    <button
                      key={item.id}
                      onClick={() => selectNode('agentmatrix', item.id)}
                      className={`text-left px-3 py-1 rounded text-xs font-semibold transition-all ${
                        selectedNodeId === item.id
                          ? 'text-[#714B67] bg-[#714B67]/5 font-bold'
                          : 'text-slate-500 dark:text-slate-400 hover:text-[#714B67]'
                      }`}
                    >
                      {item.title}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="space-y-0.5 mt-1">
              <button
                onClick={() => selectCategory('fixedflow')}
                className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-sm font-semibold transition-all ${
                  activeTab === 'fixedflow' && !selectedNodeId
                    ? 'bg-[#714B67]/10 text-[#714B67]'
                    : 'hover:bg-slate-50 dark:hover:bg-slate-850/50 text-slate-650 dark:text-slate-400'
                }`}
              >
                <div className="flex items-center gap-3">
                  <Workflow className="w-4 h-4" />
                  <span>Fixed Flows</span>
                </div>
                <div 
                  onClick={(e) => toggleSubmenu('fixedflow', e)}
                  className="p-1 hover:bg-slate-200/50 dark:hover:bg-slate-800 rounded-md transition-all"
                >
                  {expandedMenus.fixedflow ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
                </div>
              </button>

              {expandedMenus.fixedflow && (
                <div className="ml-7 pl-2 border-l border-slate-200 dark:border-slate-850 space-y-0.5 flex flex-col">
                  {DOCS_SECTIONS.find(s => s.id === 'fixedflow')?.items.map(item => (
                    <button
                      key={item.id}
                      onClick={() => selectNode('fixedflow', item.id)}
                      className={`text-left px-3 py-1 rounded text-xs font-semibold transition-all ${
                        selectedNodeId === item.id
                          ? 'text-[#714B67] bg-[#714B67]/5 font-bold'
                          : 'text-slate-500 dark:text-slate-400 hover:text-[#714B67]'
                      }`}
                    >
                      {item.title}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* ── SETUP AI ── */}
            <div className="space-y-0.5 mt-1">
              <button
                onClick={() => selectCategory('setupai')}
                className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-sm font-semibold transition-all ${
                  activeTab === 'setupai' && !selectedNodeId
                    ? 'bg-[#714B67]/10 text-[#714B67]'
                    : 'hover:bg-slate-50 dark:hover:bg-slate-850/50 text-slate-650 dark:text-slate-400'
                }`}
              >
                <div className="flex items-center gap-3">
                  <Sparkles className="w-4 h-4 text-amber-500" />
                  <span>Setup AI</span>
                </div>
                <div 
                  onClick={(e) => toggleSubmenu('setupai', e)}
                  className="p-1 hover:bg-slate-200/50 dark:hover:bg-slate-800 rounded-md transition-all"
                >
                  {expandedMenus.setupai ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
                </div>
              </button>

              {expandedMenus.setupai && (
                <div className="ml-7 pl-2 border-l border-slate-200 dark:border-slate-850 space-y-1 flex flex-col pt-1">
                  {DOCS_SECTIONS.find(s => s.id === 'setupai')?.items.map(item => {
                    if (item.isSubMenu) {
                      return (
                        <div key={item.id} className="space-y-0.5">
                          <button
                            onClick={() => selectNode('setupai', item.id)}
                            className={`w-full flex items-center justify-between px-2 py-0.5 rounded text-xs font-semibold transition-all ${
                              selectedNodeId === item.id || (item.subItems && item.subItems.some(sub => sub.id === selectedNodeId))
                                ? 'text-[#714B67] bg-[#714B67]/5 font-bold'
                                : 'text-slate-500 dark:text-slate-400 hover:text-[#714B67]'
                            }`}
                          >
                            <span>{item.title}</span>
                            <div 
                              onClick={(e) => toggleSubmenu(item.id, e)}
                              className="p-0.5 hover:bg-slate-200/30 rounded transition-all"
                            >
                              {expandedMenus[item.id] ? <ChevronDown className="w-3 h-3" /> : <ChevronRight className="w-3 h-3" />}
                            </div>
                          </button>
                          {expandedMenus[item.id] && (
                            <div className="ml-3 pl-1.5 border-l border-slate-200/60 dark:border-slate-800/60 space-y-0.5 flex flex-col">
                              {item.subItems.map(sub => (
                                <button
                                  key={sub.id}
                                  onClick={() => selectNode('setupai', sub.id)}
                                  className={`text-left px-2 py-0.5 rounded text-[11px] font-medium transition-all flex items-center gap-1.5 ${
                                    selectedNodeId === sub.id
                                      ? 'text-[#714B67] bg-[#714B67]/5 font-bold'
                                      : 'text-slate-400 dark:text-slate-500 hover:text-[#714B67]'
                                  }`}
                                >
                                  <span className="text-slate-300 dark:text-slate-700 font-light">└─</span>
                                  <span>{sub.title}</span>
                                </button>
                              ))}
                            </div>
                          )}
                        </div>
                      );
                    }
                    return (
                      <button
                        key={item.id}
                        onClick={() => selectNode('setupai', item.id)}
                        className={`text-left px-2 py-0.5 rounded text-xs font-semibold transition-all ${
                          selectedNodeId === item.id
                            ? 'text-[#714B67] bg-[#714B67]/5 font-bold'
                            : 'text-slate-500 dark:text-slate-400 hover:text-[#714B67]'
                        }`}
                      >
                        {item.title}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Variables */}
            <div className="space-y-0.5 mt-1">
              <button
                onClick={() => selectCategory('variables')}
                className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-sm font-semibold transition-all ${
                  activeTab === 'variables' && !selectedNodeId
                    ? 'bg-[#714B67]/10 text-[#714B67]'
                    : 'hover:bg-slate-50 dark:hover:bg-slate-850/50 text-slate-650 dark:text-slate-400'
                }`}
              >
                <div className="flex items-center gap-3">
                  <Sliders className="w-4 h-4 text-sky-500" />
                  <span>Variables</span>
                </div>
              </button>
            </div>

            {/* Knowledge Base */}
            <div className="space-y-0.5 mt-1">
              <button
                onClick={() => selectCategory('knowledgebase')}
                className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-sm font-semibold transition-all ${
                  activeTab === 'knowledgebase' && !selectedNodeId
                    ? 'bg-[#714B67]/10 text-[#714B67]'
                    : 'hover:bg-slate-50 dark:hover:bg-slate-850/50 text-slate-650 dark:text-slate-400'
                }`}
              >
                <div className="flex items-center gap-3">
                  <BookOpen className="w-4 h-4 text-emerald-500" />
                  <span>Knowledge Base</span>
                </div>
              </button>
            </div>

            {/* Activity */}
            <div className="space-y-0.5 mt-1">
              <button
                onClick={() => selectCategory('activity')}
                className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-sm font-semibold transition-all ${
                  activeTab === 'activity' && !selectedNodeId
                    ? 'bg-[#714B67]/10 text-[#714B67]'
                    : 'hover:bg-slate-50 dark:hover:bg-slate-850/50 text-slate-650 dark:text-slate-400'
                }`}
              >
                <div className="flex items-center gap-3">
                  <History className="w-4 h-4 text-violet-500" />
                  <span>Activity</span>
                </div>
              </button>
            </div>

            {/* Configure Settings */}
            <div className="space-y-0.5 mt-1">
              <button
                onClick={() => selectCategory('configure')}
                className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-sm font-semibold transition-all ${
                  activeTab === 'configure' && !selectedNodeId
                    ? 'bg-[#714B67]/10 text-[#714B67]'
                    : 'hover:bg-slate-50 dark:hover:bg-slate-850/50 text-slate-650 dark:text-slate-400'
                }`}
              >
                <div className="flex items-center gap-3">
                  <Sliders className="w-4 h-4 text-blue-500" />
                  <span>Configure Settings</span>
                </div>
                <div 
                  onClick={(e) => toggleSubmenu('configure', e)}
                  className="p-1 hover:bg-slate-200/50 dark:hover:bg-slate-800 rounded-md transition-all"
                >
                  {expandedMenus.configure ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
                </div>
              </button>

              {expandedMenus.configure && (
                <div className="ml-7 pl-2 border-l border-slate-200 dark:border-slate-850 space-y-0.5 flex flex-col">
                  {DOCS_SECTIONS.find(s => s.id === 'configure')?.items.map(item => (
                    <button
                      key={item.id}
                      onClick={() => selectNode('configure', item.id)}
                      className={`text-left px-3 py-1 rounded text-xs font-semibold transition-all ${
                        selectedNodeId === item.id
                          ? 'text-[#714B67] bg-[#714B67]/5 font-bold'
                          : 'text-slate-500 dark:text-slate-400 hover:text-[#714B67]'
                      }`}
                    >
                      {item.title}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="space-y-0.5 mt-1">
              <button
                onClick={() => selectCategory('agenticflow')}
                className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-sm font-semibold transition-all ${
                  activeTab === 'agenticflow' && !selectedNodeId
                    ? 'bg-[#714B67]/10 text-[#714B67]'
                    : 'hover:bg-slate-50 dark:hover:bg-slate-850/50 text-slate-650 dark:text-slate-400'
                }`}
              >
                <div className="flex items-center gap-3">
                  <Bot className="w-4 h-4" />
                  <span>Agentic Flows</span>
                </div>
                <div 
                  onClick={(e) => toggleSubmenu('agenticflow', e)}
                  className="p-1 hover:bg-slate-200/50 dark:hover:bg-slate-800 rounded-md transition-all"
                >
                  {expandedMenus.agenticflow ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
                </div>
              </button>

              {expandedMenus.agenticflow && (
                <div className="ml-7 pl-2 border-l border-slate-200 dark:border-slate-850 space-y-0.5 flex flex-col">
                  {DOCS_SECTIONS.find(s => s.id === 'agenticflow')?.items.map(item => (
                    <button
                      key={item.id}
                      onClick={() => selectNode('agenticflow', item.id)}
                      className={`text-left px-3 py-1 rounded text-xs font-semibold transition-all ${
                        selectedNodeId === item.id
                          ? 'text-[#714B67] bg-[#714B67]/5 font-bold'
                          : 'text-slate-500 dark:text-slate-400 hover:text-[#714B67]'
                      }`}
                    >
                      {item.title}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="space-y-0.5 mt-1">
              <button
                onClick={() => selectCategory('vaultgate')}
                className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-sm font-semibold transition-all ${
                  activeTab === 'vaultgate' && !selectedNodeId
                    ? 'bg-[#714B67]/10 text-[#714B67]'
                    : 'hover:bg-slate-50 dark:hover:bg-slate-850/50 text-slate-650 dark:text-slate-400'
                }`}
              >
                <div className="flex items-center gap-3">
                  <Key className="w-4 h-4" />
                  <span>Secret Manager</span>
                </div>
              </button>
            </div>

            <div className="space-y-0.5 mt-1">
              <button
                onClick={() => selectCategory('agentstore')}
                className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-sm font-semibold transition-all ${
                  activeTab === 'agentstore' && !selectedNodeId
                    ? 'bg-[#714B67]/10 text-[#714B67]'
                    : 'hover:bg-slate-50 dark:hover:bg-slate-850/50 text-slate-650 dark:text-slate-400'
                }`}
              >
                <div className="flex items-center gap-3">
                  <Database className="w-4 h-4" />
                  <span>Agent Store</span>
                </div>
              </button>
            </div>

            {/* Live Chat Workspace */}
            <div className="space-y-0.5 mt-1">
              <button
                onClick={() => selectCategory('livechat')}
                className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-sm font-semibold transition-all ${
                  activeTab === 'livechat' && !selectedNodeId
                    ? 'bg-[#714B67]/10 text-[#714B67]'
                    : 'hover:bg-slate-50 dark:hover:bg-slate-850/50 text-slate-650 dark:text-slate-400'
                }`}
              >
                <div className="flex items-center gap-3">
                  <Layers className="w-4 h-4 text-orange-500" />
                  <span>Live Chat Workspace</span>
                </div>
                <div 
                  onClick={(e) => toggleSubmenu('livechat', e)}
                  className="p-1 hover:bg-slate-200/50 dark:hover:bg-slate-800 rounded-md transition-all"
                >
                  {expandedMenus.livechat ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
                </div>
              </button>

              {expandedMenus.livechat && (
                <div className="ml-7 pl-2 border-l border-slate-200 dark:border-slate-850 space-y-0.5 flex flex-col">
                  {DOCS_SECTIONS.find(s => s.id === 'livechat')?.items.map(item => (
                    <button
                      key={item.id}
                      onClick={() => selectNode('livechat', item.id)}
                      className={`text-left px-3 py-1 rounded text-xs font-semibold transition-all ${
                        selectedNodeId === item.id
                          ? 'text-[#714B67] bg-[#714B67]/5 font-bold'
                          : 'text-slate-500 dark:text-slate-400 hover:text-[#714B67]'
                      }`}
                    >
                      {item.title}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Distribution Hub (Script) */}
            <div className="space-y-0.5 mt-1">
              <button
                onClick={() => selectCategory('script')}
                className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-sm font-semibold transition-all ${
                  activeTab === 'script' && !selectedNodeId
                    ? 'bg-[#714B67]/10 text-[#714B67]'
                    : 'hover:bg-slate-50 dark:hover:bg-slate-850/50 text-slate-650 dark:text-slate-400'
                }`}
              >
                <div className="flex items-center gap-3">
                  <Code className="w-4 h-4 text-emerald-500" />
                  <span>Distribution Hub</span>
                </div>
                <div 
                  onClick={(e) => toggleSubmenu('script', e)}
                  className="p-1 hover:bg-slate-200/50 dark:hover:bg-slate-800 rounded-md transition-all"
                >
                  {expandedMenus.script ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
                </div>
              </button>

              {expandedMenus.script && (
                <div className="ml-7 pl-2 border-l border-slate-200 dark:border-slate-850 space-y-0.5 flex flex-col">
                  {DOCS_SECTIONS.find(s => s.id === 'script')?.items.map(item => (
                    <button
                      key={item.id}
                      onClick={() => selectNode('script', item.id)}
                      className={`text-left px-3 py-1 rounded text-xs font-semibold transition-all ${
                        selectedNodeId === item.id
                          ? 'text-[#714B67] bg-[#714B67]/5 font-bold'
                          : 'text-slate-500 dark:text-slate-400 hover:text-[#714B67]'
                      }`}
                    >
                      {item.title}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <button
              onClick={() => selectCategory('aiarchitect')}
              className={`w-full flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-semibold transition-all ${
                activeTab === 'aiarchitect' && !selectedNodeId
                  ? 'bg-[#714B67]/10 text-[#714B67]'
                  : 'hover:bg-slate-50 dark:hover:bg-slate-850/50 text-slate-650 dark:text-slate-400'
              }`}
            >
              <Sparkles className="w-4 h-4" />
              <span>AI Architect</span>
            </button>
          </div>
        </aside>

        <section className="flex-1 overflow-y-auto p-8 space-y-12">
          <div className="relative w-full sm:hidden mb-4">
            <Search className="absolute left-3 top-2.5 w-4 h-4 text-slate-400" />
            <input
              type="text"
              placeholder="Search documentation..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-4 py-2 bg-white dark:bg-[#0f172a] border border-slate-200 dark:border-slate-800 rounded-xl text-sm focus:outline-none focus:border-[#714B67] transition-all"
            />
          </div>

          {filteredSections.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-12 text-slate-400 dark:text-slate-500 bg-white dark:bg-[#0f172a] rounded-2xl border border-slate-200 dark:border-slate-800 p-8 shadow-sm">
              <HelpCircle className="w-12 h-12 mb-3 text-slate-300" />
              <p className="text-sm font-semibold">No matches found for your search query.</p>
              <button 
                onClick={() => { setSearchQuery(''); setActiveTab('all'); setSelectedNodeId(null); }}
                className="mt-4 text-xs font-bold text-[#714B67] hover:underline"
              >
                Clear Filters
              </button>
            </div>
          ) : (
            filteredSections.map((section) => (
              <div key={section.id} className="space-y-6">
                <div className="border-b border-slate-200 dark:border-slate-800 pb-3">
                  <h2 className="text-2xl font-black tracking-tight text-slate-800 dark:text-white">
                    {section.title}
                  </h2>
                </div>

                <div className="grid grid-cols-1 gap-6">
                  {section.items.map((item) => {
                    // Split the example into multiple blocks based on [Chip: ...]
                    const blocks = item.example ? item.example.split(/(?=\/\/\s*\[Chip:)/) : [];
                    
                    // Parse each block to extract its chip label and code content
                    const parsedBlocks = blocks.map(block => {
                      const chipMatch = /\/\/\s*\[Chip:\s*([^\]]+)\]/.exec(block);
                      const chipLabel = chipMatch ? chipMatch[1] : 'Default';
                      const cleanCode = block.replace(/\/\/\s*\[Chip:[^\]]+\]\s*/g, '').trim();
                      return { label: chipLabel, code: cleanCode };
                    }).filter(b => b.code.length > 0);

                    const activeExIdx = activeExIndices[item.id] || 0;
                    const currentBlock = parsedBlocks[activeExIdx] || parsedBlocks[0];

                    return (
                      <div 
                        key={item.id} 
                        id={item.id}
                        className={`bg-white dark:bg-[#0f172a] border rounded-2xl p-6 shadow-sm hover:shadow-md transition-all duration-200 scroll-mt-6 ${
                          selectedNodeId === item.id 
                            ? 'border-[#714B67] ring-1 ring-[#714B67]/20 shadow-[#714B67]/5' 
                            : 'border-slate-200/80 dark:border-slate-800/80'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-4">
                          <div>
                            <span className="inline-block px-2.5 py-1 text-[10px] font-bold tracking-wider uppercase bg-slate-100 dark:bg-slate-800 rounded-md text-slate-500 dark:text-slate-400 mb-2">
                              {section.title.split(' ')[0]} / {item.id.replace('fixed-', '').replace('agentic-', '')}
                            </span>
                            <h3 className="text-lg font-bold text-slate-800 dark:text-white">
                              {item.title}
                            </h3>
                          </div>
                        </div>

                        {item.description && (
                          <p className="text-sm text-slate-600 dark:text-slate-300 mt-2.5 leading-relaxed">
                            {item.description}
                          </p>
                        )}

                        {item.content && (
                          <div className="text-sm text-slate-600 dark:text-slate-300 mt-3 whitespace-pre-wrap leading-relaxed bg-slate-50 dark:bg-slate-900/50 p-4 rounded-xl border border-slate-200/40 dark:border-slate-800/40 font-medium">
                            {item.content}
                          </div>
                        )}

                        <div className="mt-4">
                          {item.images && item.images.length > 0 ? (
                            <div className="border border-slate-200 dark:border-slate-800 rounded-xl p-4 bg-slate-50 dark:bg-slate-900/50 flex flex-col gap-3 min-h-36 justify-center">
                              <span className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider block">Visual Configuration Setup</span>
                              <div className={`grid grid-cols-1 ${
                                item.images.length === 2 ? 'sm:grid-cols-2' : 
                                item.images.length >= 3 ? 'sm:grid-cols-2 md:grid-cols-3' : ''
                              } gap-4`}>
                                {item.images.map((imgUrl, imgIdx) => {
                                  const isNodeImg = imgUrl.endsWith('node.png') || imgUrl.endsWith('pause.png') || imgUrl.includes('_node');
                                  return (
                                    <div key={imgIdx} className="border border-slate-200 dark:border-slate-800 rounded-lg bg-white dark:bg-slate-900 overflow-hidden flex items-center justify-center cursor-pointer p-2 shadow-sm" onClick={() => setZoomedImage(imgUrl)}>
                                      <img 
                                        src={imgUrl} 
                                        alt={`${item.title} Screenshot ${imgIdx + 1}`} 
                                        className={`${isNodeImg ? 'max-h-28 md:max-h-32' : 'max-h-64 md:max-h-72'} w-auto max-w-full mx-auto object-contain hover:scale-105 transition-transform duration-200 rounded`} 
                                      />
                                    </div>
                                  );
                                })}
                              </div>
                            </div>
                          ) : (item.images === undefined && (!item.sections || !item.sections.some(s => s.image))) ? (
                            <div className="border-2 border-dashed border-slate-200 dark:border-slate-800 rounded-xl p-4 flex flex-col items-center justify-center gap-1.5 bg-slate-50/50 dark:bg-slate-900/10 min-h-36">
                              <Image className="w-6 h-6 text-slate-350 dark:text-slate-600" />
                              <span className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider">Visual Setup Screenshot Slot</span>
                            </div>
                          ) : null}
                        </div>

                        {item.sections && item.sections.length > 0 && (
                          <div className="mt-6 space-y-5">
                            {item.sections.map((sec, sIdx) => (
                              <div key={sIdx} className="space-y-2">
                                <h4 className="text-sm font-extrabold text-slate-800 dark:text-slate-200 border-l-2 border-[#714B67] pl-2.5">
                                  {sec.title}
                                </h4>
                                {sec.content && (
                                  <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed pl-3 font-medium">
                                    {sec.content}
                                  </p>
                                )}
                                {sec.bullets && sec.bullets.length > 0 && (
                                  <ul className="list-disc pl-8 space-y-1.5 text-sm text-slate-600 dark:text-slate-300 font-medium">
                                    {sec.bullets.map((bullet, bIdx) => {
                                      const parts = bullet.split(/(\*\*[^*]+\*\*)/g);
                                      return (
                                        <li key={bIdx} className="leading-relaxed">
                                          {parts.map((part, pIdx) => {
                                            if (part.startsWith('**') && part.endsWith('**')) {
                                              return <strong key={pIdx} className="text-slate-800 dark:text-white font-black">{part.slice(2, -2)}</strong>;
                                            }
                                            return part;
                                          })}
                                        </li>
                                      );
                                    })}
                                  </ul>
                                )}
                                {sec.image && (
                                  <div className="mt-3 ml-3 border border-slate-200 dark:border-slate-800 rounded-lg bg-white dark:bg-slate-900 overflow-hidden flex items-center justify-start cursor-pointer p-2 shadow-sm max-w-2xl" onClick={() => setZoomedImage(sec.image)}>
                                    <img src={sec.image} alt={sec.title} className="max-h-72 object-contain rounded hover:scale-[1.02] transition-transform duration-200" />
                                  </div>
                                )}
                              </div>
                            ))}
                          </div>
                        )}

                        {item.useCase && (
                          <div className="mt-4 p-3 bg-indigo-50/50 dark:bg-indigo-950/20 border border-indigo-100/50 dark:border-indigo-900/30 rounded-xl flex gap-2.5">
                            <Info className="w-4 h-4 text-indigo-500 dark:text-indigo-400 shrink-0 mt-0.5" />
                            <div className="text-xs">
                              <span className="font-bold text-indigo-800 dark:text-indigo-300">Typical Use Case: </span>
                              <span className="text-indigo-650 dark:text-indigo-400 font-medium">{item.useCase}</span>
                            </div>
                          </div>
                        )}
                       </div>
                    );
                  })}
                </div>
              </div>
            ))
          )}
        </section>
      </div>
      {/* ── IMAGE ZOOM MODAL ── */}
      {zoomedImage && (
        <div 
          className="fixed inset-0 z-[9999] bg-black/90 backdrop-blur-sm flex items-center justify-center cursor-zoom-out p-4"
          onClick={() => setZoomedImage(null)}
        >
          <div className="relative max-w-5xl max-h-[90vh]">
            <img 
              src={zoomedImage} 
              alt="Zoomed Reference" 
              className="max-w-full max-h-[85vh] object-contain rounded-lg shadow-2xl border border-white/10" 
            />
            <button 
              onClick={(e) => { e.stopPropagation(); setZoomedImage(null); }}
              className="absolute -top-10 right-0 text-white hover:text-rose-455 font-extrabold text-sm uppercase tracking-widest bg-white/10 hover:bg-white/20 px-3 py-1 rounded-full border border-white/20 transition-all"
            >
              Close
            </button>
          </div>
        </div>
      )}
        </div>
      </main>
    </div>
  );
}
