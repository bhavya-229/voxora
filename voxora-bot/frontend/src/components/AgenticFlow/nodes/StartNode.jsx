import React from 'react';
import { Handle, Position } from '@xyflow/react';

export default function StartNodeComponent() {
  return (
    <div className="relative flex items-center gap-2.5 pl-3 pr-5 py-2.5 rounded-full shadow-lg border border-indigo-400/30 select-none"
      style={{ background: 'linear-gradient(135deg, #6366f1 0%, #4f46e5 50%, #4338ca 100%)' }}>
      <span className="relative flex h-2.5 w-2.5">
        <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-60" />
        <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-emerald-400" />
      </span>
      <span className="text-white text-xs font-bold tracking-wide">Start</span>
      <Handle type="source" position={Position.Right} className="!w-3 !h-3 !bg-indigo-200 !border-2 !border-indigo-400 !rounded-full !shadow-sm" />
    </div>
  );
}
