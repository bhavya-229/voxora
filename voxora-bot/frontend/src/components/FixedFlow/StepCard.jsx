import React, { useState } from 'react';
import { CheckCircle2, AlertCircle, GripVertical, Trash2, Copy, ChevronDown, ChevronUp } from 'lucide-react';
import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { STEP_TYPES, isStepValid } from './constants';
import BlockForm from './BlockForm';
import Connector from './Connector';

export default function StepCard({
  step,
  index,
  onUpdate,
  onDelete,
  onInsertAfter,
  allFlowNames,
  variablesList,
  onAddVariable,
  customRegexList,
  setCustomRegexList,
  multiAgents = [],
  agentPools = [],
  agentMAgents = [],
  snippetsList = [],
  promptsList = [],
  intentGroupsList = [],
  groups = [],
  isSelected,
  onSelect,
  onDuplicate,
  collapseAll,
}) {
  const cfg = STEP_TYPES[step.type] || STEP_TYPES.text;
  const valid = isStepValid(step);
  const [isCollapsed, setIsCollapsed] = useState(false);
  React.useEffect(() => {
    setIsCollapsed(collapseAll);
  }, [collapseAll]);
  const [hover, setHover] = useState(false);
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: step.id });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    zIndex: isDragging ? 50 : 1,
    opacity: isDragging ? 0.8 : 1,
  };


  return (
    <div
      ref={setNodeRef}
      style={style}
      className={`w-full flex flex-col items-center relative ${isDragging ? "z-50" : ""}`}
      onClick={(e) => {
        const isInteractive = e.target.closest("input, textarea, select, button");
        if (!isInteractive && onSelect) {
           onSelect(step.id, e.shiftKey || e.metaKey || e.ctrlKey);
        }
      }}
    >
      <div
        className="w-full flex items-start gap-2 relative transition-all"
        onMouseEnter={() => setHover(true)}
        onMouseLeave={() => setHover(false)}
      >
        <div className="pt-4 w-8 shrink-0 flex justify-center">
          {valid ? <CheckCircle2 size={16} className="text-green-500" /> : <AlertCircle size={16} className="text-[#aa85a1]" />}
        </div>
        <div className={`flex-1 bg-white rounded-xl border shadow-md overflow-hidden mb-1 transition-all ${isSelected ? "border-[#714B67] ring-2 ring-[#714B67]/20" : "border-slate-200 hover:border-slate-300"}`}>
          <div className={`flex items-center justify-between px-3 py-2 border-b border-slate-100 transition-colors ${isSelected ? "bg-rose-50" : "bg-slate-50/80"}`}>
            <div className="flex items-center gap-2">
              <div className="p-1 rounded shadow-sm" style={{ background: cfg.bg }}>
                <cfg.icon size={13} style={{ color: cfg.color }} />
              </div>
              <span className="text-xs font-bold text-slate-800">{cfg.label}</span>
            </div>
            <div className="flex items-center gap-3">
              <button onClick={(e) => { e.stopPropagation(); setIsCollapsed(!isCollapsed); }} className="text-slate-400 hover:text-slate-600" title="Toggle Collapse">
                {isCollapsed ? <ChevronDown size={14} /> : <ChevronUp size={14} />}
              </button>
              <button onClick={(e) => { e.stopPropagation(); onDuplicate && onDuplicate(step.id); }} className="text-slate-400 hover:text-[#714B67]" title="Duplicate Node">
                <Copy size={13} />
              </button>
              <div className="cursor-grab active:cursor-grabbing p-1 -mr-1 text-slate-300 hover:text-slate-500" {...attributes} {...listeners}>
                <GripVertical size={14} />
              </div>
            </div>
          </div>
          {!isCollapsed && (
            <BlockForm
            type={step.type}
            data={step.data}
            onChange={d => onUpdate(step.id, d)}
            allFlowNames={allFlowNames}
            variablesList={variablesList}
            onAddVariable={onAddVariable}
            customRegexList={customRegexList}
            setCustomRegexList={setCustomRegexList}
            multiAgents={multiAgents}
            agentPools={agentPools}
            agentMAgents={agentMAgents}
            snippets={step.snippets}
            snippetsList={snippetsList}
            promptsList={promptsList}
            intentGroupsList={intentGroupsList}
            groups={groups}
          />
          )}
        </div>
        <div
          className={`pt-4 w-8 shrink-0 flex justify-center transition-opacity duration-200 ${
            hover ? 'opacity-100' : 'opacity-0 pointer-events-none'
          }`}
        >
          <button
            onClick={() => onDelete(step.id)}
            className="w-7 h-7 rounded-full bg-rose-50 text-rose-500 flex items-center justify-center hover:bg-red-500 hover:text-white shadow-sm"
          >
            <Trash2 size={12} />
          </button>
        </div>
      </div>
      <Connector onInsert={type => onInsertAfter(index, type)} />
    </div>
  );
}
