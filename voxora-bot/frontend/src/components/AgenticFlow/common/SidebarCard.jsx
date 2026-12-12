import React from 'react';
import { ChevronDown } from 'lucide-react';

export function SidebarCard({ children, className = '' }) {
  return (
    <div className={`rounded-xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-visible shadow-sm mb-4 ${className}`}>
      {children}
    </div>
  );
}

export function SidebarCardHeader({ title, subtitle, isOpen = true, onClick }) {
  return (
    <div onClick={onClick} className="px-4 py-3 border-b border-slate-100 dark:border-slate-800 bg-white dark:bg-slate-900 flex justify-between items-center cursor-pointer">
      <div>
        <p className="text-xs font-bold text-slate-800 dark:text-slate-200 tracking-wide">{title}</p>
        {subtitle && <p className="text-[10px] text-slate-400 dark:text-slate-500 mt-0.5">{subtitle}</p>}
      </div>
      <ChevronDown className={`w-3.5 h-3.5 text-slate-400 transition-transform ${isOpen ? 'rotate-180' : ''}`} />
    </div>
  );
}

export function SidebarCardBody({ children, className = '' }) {
  return (
    <div className={`p-4 bg-white dark:bg-slate-900 ${className}`}>
      {children}
    </div>
  );
}
