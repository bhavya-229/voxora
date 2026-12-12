import React from 'react';
import { STEP_TYPES } from './constants';
import { useFlowStore } from '../../store/useFlowStore';

export default function Palette({ addStepAtEnd }) {
  const darkMode = useFlowStore(s => s.darkMode);
  return (
    <aside className="w-56 border-l border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-[#0f172a] shrink-0 flex flex-col z-10 transition-colors duration-200">
      <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 bg-white dark:bg-slate-900">
        <h3 className="text-[10px] font-black text-slate-400 dark:text-slate-555 uppercase tracking-widest">
          ARCHITECTURE PALETTE
        </h3>
      </div>
      <div className="flex-1 overflow-y-auto p-3 bg-slate-50/50 dark:bg-slate-900/40">
        <div className="grid grid-cols-2 gap-2">
          {Object.entries(STEP_TYPES).map(([type, cfg]) => {
            const Icon = cfg.icon;
            const currentBg = darkMode ? cfg.darkBg : cfg.bg;
            const currentColor = darkMode ? cfg.darkColor : cfg.color;
            return (
              <button
                key={type}
                onClick={() => addStepAtEnd(type)}
                className="flex flex-col items-center gap-2 p-3 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm hover:border-[#714B67] dark:hover:border-rose-400 hover:-translate-y-0.5 transition-all group text-center cursor-pointer"
              >
                <div className="p-2 rounded-xl group-hover:scale-110 transition-transform" style={{ background: currentBg }}>
                  <Icon size={16} style={{ color: currentColor }} />
                </div>
                <span className="text-[9px] font-black text-slate-500 dark:text-slate-400 group-hover:text-slate-800 dark:group-hover:text-slate-200 uppercase tracking-widest truncate w-full">
                  {cfg.label}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </aside>
  );
}
