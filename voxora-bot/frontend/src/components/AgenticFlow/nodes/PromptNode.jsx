import React from 'react';
import { Handle, Position } from '@xyflow/react';
import { useFlowStore } from '../../../store/useFlowStore';
import { MessageSquare, Zap, Cpu } from 'lucide-react';

export default function PromptNodeComponent({ id, data }) {
  const setSelectedNodeId = useFlowStore((s) => s.setSelectedNodeId);
  const selectedNodeId = useFlowStore((s) => s.selectedNodeId);
  const isSelected = id === selectedNodeId;

  return (
    <div
      onClick={(e) => { e.stopPropagation(); setSelectedNodeId(id); }}
      className={`w-[288px] bg-white dark:bg-slate-900 rounded-2xl cursor-pointer transition-all duration-200 relative ${
        isSelected
          ? 'border-2 border-[#714B67] shadow-[0_0_0_4px_rgba(113,75,103,0.12),0_8px_32px_rgba(113,75,103,0.15)]'
          : 'border border-slate-200 dark:border-slate-800 shadow-[0_2px_16px_rgba(15,23,42,0.08)] dark:shadow-[0_2px_16px_rgba(0,0,0,0.3)] hover:border-slate-300 dark:hover:border-slate-700 hover:shadow-[0_4px_24px_rgba(15,23,42,0.12)]'
      }`}
    >
      <Handle type="target" position={Position.Left} className="!w-3 !h-3 !bg-slate-300 !border-2 !border-slate-400 !rounded-full" style={{ left: -6 }} />

      <div className={`px-3.5 py-2.5 flex items-center justify-between border-b rounded-t-2xl transition-colors ${isSelected ? 'bg-[#714B67]/10 dark:bg-[#714B67]/15 border-[#714B67]/20' : 'bg-slate-50 dark:bg-slate-950 border-slate-100 dark:border-slate-800'}`}>
        <div className="flex items-center gap-2">
          <div className={`p-1 rounded-md ${isSelected ? 'bg-[#714B67]/15' : 'bg-slate-100 dark:bg-slate-800'}`}>
            <MessageSquare className={`w-3.5 h-3.5 ${isSelected ? 'text-[#714B67]' : 'text-slate-500 dark:text-slate-400'}`} />
          </div>
          <span className="text-xs font-bold text-slate-800 dark:text-slate-200 tracking-tight">{data?.label || 'Prompt Node'}</span>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="text-[9px] font-mono font-bold tracking-wider text-amber-700 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/20 border border-amber-200/80 dark:border-amber-900/30 px-1.5 py-0.5 rounded-md uppercase">LLM</span>
          {isSelected && <div className="w-1.5 h-1.5 rounded-full bg-[#714B67] animate-pulse" />}
        </div>
      </div>

      <div className="px-3.5 pt-3 pb-2 flex gap-1.5">
        <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold tracking-wide transition-colors ${!data?.isStatic ? 'bg-[#714B67] text-white shadow-sm' : 'bg-slate-100 dark:bg-slate-800 text-slate-400 dark:text-slate-500'}`}>Prompt</span>
        <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold tracking-wide transition-colors ${data?.isStatic ? 'bg-[#714B67] text-white shadow-sm' : 'bg-slate-100 dark:bg-slate-800 text-slate-400 dark:text-slate-500'}`}>Static</span>
      </div>

      <div className="px-3.5 pb-3">
        <div className="text-[11px] text-slate-500 dark:text-slate-400 bg-slate-50 dark:bg-slate-950 p-2.5 rounded-xl border border-slate-100 dark:border-slate-850/80 italic leading-relaxed min-h-[44px] line-clamp-3">
          {data?.promptText || 'Configure prompt logic in the properties panel →'}
        </div>
      </div>

      {data?.model && (
        <div className="px-3.5 pb-2.5 flex items-center gap-1.5">
          <Cpu className="w-3 h-3 text-slate-300 dark:text-slate-600" />
          <span className="font-mono text-[10px] text-slate-400 dark:text-slate-550">{data.model}</span>
        </div>
      )}

      {data?.saveUserResponse && data?.assignedVariable && (
        <div className="mx-3.5 mb-3 flex items-center gap-1.5 text-[10px] bg-red-50 dark:bg-[#56354e]/10 border border-red-100 dark:border-[#56354e]/30 text-[#714B67] px-2.5 py-1.5 rounded-lg font-semibold">
          <Zap className="w-3 h-3 flex-shrink-0" />
          <span>→ <span className="font-mono bg-white/70 dark:bg-slate-850/70 px-1 py-0.5 rounded">{data.assignedVariable}</span></span>
        </div>
      )}

      {data?.edgesList && data.edgesList.length > 0 ? (
        <div className="border-t border-slate-100 dark:border-slate-800 px-3.5 py-2 space-y-1 bg-slate-50/50 dark:bg-slate-950/50 rounded-b-2xl">
          {data.edgesList.map((edge, index) => (
            <div key={edge.id || index} className="relative flex items-center justify-between text-[10px] text-slate-500 dark:text-slate-400 font-semibold h-6">
              <span className="truncate max-w-[200px]" title={edge.condition}>{edge.condition || `Edge ${index + 1}`}</span>
              <Handle
                type="source"
                position={Position.Right}
                id={edge.id}
                style={{ right: -6, top: '50%', transform: 'translateY(-50%)' }}
                className="!w-2.5 !h-2.5 !bg-white dark:!bg-slate-900 !border-2 !border-[#714B67] !rounded-full"
              />
            </div>
          ))}
        </div>
      ) : (
        <Handle type="source" position={Position.Right} className="!w-3 !h-3 !bg-slate-300 !border-2 !border-slate-400 !rounded-full" style={{ right: -6 }} />
      )}
    </div>
  );
}
