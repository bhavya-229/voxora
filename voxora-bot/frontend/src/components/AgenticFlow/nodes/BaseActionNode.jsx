import React from 'react';
import { Handle, Position } from '@xyflow/react';
import { useFlowStore } from '../../../store/useFlowStore';
import { ChevronDown } from 'lucide-react';

export default function BaseActionNode({ id, data, icon: Icon, title, colorClass, borderClass, bgClass, textClass, showSkipLogic = false, hideSourceHandle = false, children }) {
  const setSelectedNodeId = useFlowStore((s) => s.setSelectedNodeId);
  const selectedNodeId = useFlowStore((s) => s.selectedNodeId);
  const isSelected = id === selectedNodeId;

  const isActionNode = colorClass === 'border-blue-400';
  const targetHandleClass = isActionNode 
    ? "!w-2.5 !h-2.5 !bg-blue-600 !border-2 !border-white !shadow-[0_0_2px_rgba(37,99,235,0.6)]" 
    : "!w-2.5 !h-2.5 !bg-white !border-2 !border-slate-300";
    
  const sourceHandleClass = (edgeColor) => isActionNode
    ? "!w-2.5 !h-2.5 !bg-blue-600 !border-2 !border-white !rounded-full !shadow-[0_0_2px_rgba(37,99,235,0.6)]"
    : `!w-2.5 !h-2.5 !bg-white !border-2 ${edgeColor} !rounded-full`;

  return (
    <div
      onClick={(e) => { e.stopPropagation(); setSelectedNodeId(id); }}
      className={`w-[260px] ${bgClass} dark:bg-slate-900 rounded-xl cursor-pointer transition-all duration-200 relative ${
        isSelected ? `border-2 ${colorClass} shadow-lg scale-[1.02]` : `border ${borderClass} dark:border-slate-800 shadow-sm dark:shadow-none hover:shadow-md dark:hover:border-slate-700`
      }`}
    >
      <Handle type="target" position={Position.Left} className={targetHandleClass} style={{ left: -6 }} />
      
      <div className="px-3.5 py-3 flex items-center gap-2">
        <Icon className={`w-4 h-4 ${textClass} dark:text-slate-300`} />
        <span className={`text-xs font-bold ${textClass} dark:text-slate-200 tracking-tight`}>{data?.label || title}</span>
      </div>

      {children}

      {showSkipLogic && (
        <div className="px-3.5 pb-3 space-y-2">
          <div>
            <p className="text-[10px] text-slate-500 dark:text-slate-450 font-semibold mb-1 flex items-center gap-1"><ChevronDown className="w-3 h-3" /> Skip Logic</p>
            <div className="bg-white/60 dark:bg-slate-950/60 border border-white/40 dark:border-slate-850/40 rounded-lg px-2.5 py-1.5 text-[10px] text-slate-400 dark:text-slate-500 italic">※ Describe skip logic condition...</div>
          </div>
        </div>
      )}

      {!hideSourceHandle && (
        data?.edgesList && data.edgesList.length > 0 ? (
          <div className="border-t border-slate-100 dark:border-slate-800 px-3.5 py-2 space-y-1 bg-slate-50/50 dark:bg-slate-950/30 rounded-b-xl">
            {data.edgesList.map((edge, index) => (
              <div key={edge.id || index} className="relative flex items-center justify-between text-[10px] text-slate-500 dark:text-slate-400 font-semibold h-6">
                <span className="truncate max-w-[180px] dark:text-slate-300" title={edge.condition}>{edge.condition || `Edge ${index + 1}`}</span>
                <Handle
                  type="source"
                  position={Position.Right}
                  id={edge.id}
                  style={{ right: -6, top: '50%', transform: 'translateY(-50%)' }}
                  className={sourceHandleClass(colorClass)}
                />
              </div>
            ))}
          </div>
        ) : (
          <Handle type="source" position={Position.Right} className={sourceHandleClass(colorClass)} style={{ right: -6 }} />
        )
      )}
    </div>
  );
}
