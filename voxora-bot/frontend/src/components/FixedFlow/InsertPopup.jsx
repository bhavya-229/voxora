import React from 'react';
import { STEP_TYPES } from './constants';

export default function InsertPopup({ onSelect, onClose }) {
  return (
    <div className="absolute left-1/2 -translate-x-1/2 z-50 bg-white dark:bg-[#0f172a] border border-gray-200 dark:border-slate-800 rounded-2xl shadow-2xl p-4 w-72 mt-2">
      <p className="text-[10px] font-bold text-gray-400 dark:text-slate-500 uppercase mb-3 px-1">Insert Node Matrix</p>
      <div className="grid grid-cols-2 gap-1.5 max-h-72 overflow-y-auto pr-1">
        {Object.entries(STEP_TYPES).map(([t, c]) => (
          <button
            key={t}
            onClick={() => {
              onSelect(t);
              onClose();
            }}
            className="flex items-center gap-2 px-2 py-2 rounded-xl hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors text-left w-full"
          >
            <div className="p-1.5 rounded-lg shadow-sm" style={{ background: c.bg }}>
              <c.icon size={12} style={{ color: c.color }} />
            </div>
            <span className="text-[10px] font-bold text-slate-600 dark:text-slate-200">{c.label}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
