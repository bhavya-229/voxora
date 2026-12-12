// frontend/src/components/SetupAISidebar.jsx
import React from 'react';
import { Zap, Network, Database, FileText, Brain, Headphones, HelpCircle, Search, Users, MessageSquare, Layers, GitBranch, Sparkles, BookOpen, FileCode, Play } from 'lucide-react';

const sections = [
  { id: 'ai_pipeline', label: 'AI Pipeline', icon: Zap, children: null },
  {
    id: 'multi_agent',
    label: 'Multi-Agent',
    icon: Network,
    children: [
      { id: 'agent_m', label: 'Agent M' },
    ]
  },
  { id: 'prompt', label: 'Prompt', icon: FileText, children: null },
  { id: 'snippets', label: 'Snippets', icon: FileCode, children: null },
  {
    id: 'intent_slot',
    label: 'Intent + Slot',
    icon: Brain,
    children: [
      { id: 'intents', label: 'Intents' },
      { id: 'entities', label: 'Entities' },
      { id: 'intent_groups', label: 'Intent Groups' },
    ]
  },
  { id: 'voice_ai', label: 'Voice AI / Call', icon: Headphones, children: null },
  { id: 'test_ai', label: 'Test AI', icon: Play, children: null }
];

export default function SetupAISidebar({ activeSection, onSelectSection, expandedSections, onToggleExpand }) {
  return (
    <div className="w-60 bg-white dark:bg-[#0f172a] border-r border-slate-200 dark:border-slate-800 flex flex-col h-full shrink-0">
      {/* Header label */}
      <div className="px-4 pt-5 pb-3">
        <span className="text-xs font-semibold text-slate-400 dark:text-slate-500 uppercase tracking-widest">Setup AI</span>
      </div>

      {/* Nav */}
      <div className="flex-1 overflow-y-auto">
        {sections.map(section => {
          const isExpanded = expandedSections?.[section.id];
          const isParentActive = activeSection === section.id;

          return (
            <div key={section.id}>
              <button
                onClick={() => {
                  if (section.children) {
                    onToggleExpand(section.id);
                  } else {
                    onSelectSection(section.id);
                  }
                }}
                className={`w-full flex items-center gap-3 px-4 py-2.5 text-left transition-colors relative ${
                  isParentActive && !section.children
                    ? 'bg-rose-50 dark:bg-[#714B67]/20 text-[#714B67] dark:text-rose-300'
                    : 'text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/50'
                }`}
              >
                {/* Left active bar */}
                {isParentActive && !section.children && (
                  <span className="absolute left-0 top-0 bottom-0 w-0.5 bg-[#714B67] rounded-r" />
                )}
                <section.icon size={17} className="shrink-0" />
                <span className="text-sm font-medium flex-1">{section.label}</span>
                {section.children && (
                  <svg
                    className={`w-4 h-4 text-slate-400 dark:text-slate-500 transition-transform ${isExpanded ? 'rotate-180' : ''}`}
                    fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}
                  >
                    <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
                  </svg>
                )}
              </button>

              {/* Children */}
              {section.children && isExpanded && (
                <div>
                  {section.children.map(child => (
                    <button
                      key={child.id}
                      onClick={() => onSelectSection(child.id)}
                      className={`w-full flex items-center pl-11 pr-4 py-2 text-left text-sm transition-colors relative ${
                        activeSection === child.id
                          ? 'bg-rose-50 dark:bg-[#714B67]/20 text-[#714B67] dark:text-rose-300 font-medium'
                          : 'text-slate-500 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800/50 hover:text-slate-700 dark:hover:text-slate-300'
                      }`}
                    >
                      {activeSection === child.id && (
                        <span className="absolute left-0 top-0 bottom-0 w-0.5 bg-[#714B67] rounded-r" />
                      )}
                      {child.label}
                    </button>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Help at bottom */}
      <div className="border-t border-slate-100 dark:border-slate-800 py-3">
        <button
          onClick={() => onSelectSection('help')}
          className={`w-full flex items-center gap-3 px-4 py-2.5 text-left transition-colors relative ${
            activeSection === 'help'
              ? 'bg-rose-50 dark:bg-[#714B67]/20 text-[#714B67] dark:text-rose-300'
              : 'text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/50'
          }`}
        >
          {activeSection === 'help' && (
            <span className="absolute left-0 top-0 bottom-0 w-0.5 bg-[#714B67] rounded-r" />
          )}
          <HelpCircle size={17} className="shrink-0" />
          <span className="text-sm font-medium">Help</span>
        </button>
      </div>
    </div>
  );
}
