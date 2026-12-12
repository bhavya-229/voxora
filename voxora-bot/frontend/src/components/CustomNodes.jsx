import React from 'react';
import { Handle, Position } from '@xyflow/react';

// 1. Visual representation for your Start Node
export function StartNodeComponent({ data }) {
  return (
    <div className="px-4 py-3 shadow-md rounded-md bg-slate-900 border border-slate-800 text-white min-w-[150px]">
      <div className="flex items-center space-x-2">
        <div className="w-2 h-2 rounded-full bg-green-400 animate-pulse" />
        <div className="text-xs font-bold uppercase tracking-wider text-slate-400">Trigger</div>
      </div>
      <div className="text-sm font-semibold mt-1">{data.label || 'Start'}</div>
      {/* Target handle pointing output rightward */}
      <Handle type="source" position={Position.Right} className="w-2 h-2 !bg-[#714B67]" />
    </div>
  );
}

// 2. Visual representation for your Prompt Node inside the canvas grid
export function PromptNodeComponent({ data, selected }) {
  return (
    <div className={`px-4 py-3 shadow-lg rounded-md bg-white border-2 min-w-[180px] transition-all ${selected ? 'border-[#714B67]' : 'border-gray-200'}`}>
      <div className="flex items-center justify-between border-b pb-1 mb-2">
        <span className="text-[10px] font-bold uppercase tracking-wider text-gray-400">LLM Prompt</span>
        <span className="text-[9px] bg-pink-50 text-[#714B67] px-1.5 py-0.5 rounded font-mono font-medium">{data.model?.split(' ')[0] || 'GPT'}</span>
      </div>
      <div className="text-xs font-bold text-gray-800">{data.label || 'Prompt Node'}</div>
      <p className="text-[10px] text-gray-400 truncate mt-0.5 max-w-[150px]">{data.promptText || 'No instructions configured yet...'}</p>
      
      {/* Connection entry and exit pathways */}
      <Handle type="target" position={Position.Left} className="w-2 h-2 !bg-gray-400" />
      <Handle type="source" position={Position.Right} className="w-2 h-2 !bg-[#714B67]" />
    </div>
  );
}
