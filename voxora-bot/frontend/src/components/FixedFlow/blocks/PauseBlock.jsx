import React from 'react';

export default function PauseBlock({ data, onChange }) {
  const durationSec = ((data.duration || 2000) / 1000).toFixed(1);
  return (
    <div className="p-4 space-y-4">
      <div className="flex items-center justify-between text-[10px] font-bold text-gray-500 dark:text-slate-400 uppercase tracking-wide">
        <span>Show "typing..." for at least</span>
        <span className="text-[#714B67] dark:text-rose-400 bg-rose-50 dark:bg-rose-950/20 border border-rose-200 dark:border-rose-900/40 px-2 py-0.5 rounded-md font-mono">{durationSec} Sec</span>
      </div>
      <input
        type="range"
        min="500"
        max="5000"
        step="100"
        className="w-full h-2 bg-slate-200 dark:bg-slate-800 rounded-lg appearance-none cursor-pointer accent-[#714B67]"
        value={data.duration || 2000}
        onChange={e => onChange({ ...data, duration: parseInt(e.target.value) })}
      />
      <div className="flex justify-between text-[9px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-widest mt-1">
        <span>0.5 Sec</span>
        <span>5.0 Sec</span>
      </div>
    </div>
  );
}
