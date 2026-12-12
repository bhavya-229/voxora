import React from 'react';
import { ArrowUpRight } from 'lucide-react';

export default function PaletteItem({ icon: Icon, label, draggable: isDraggable, onDragStart, locked }) {
  return (
    <div className="relative group">
      <div
        draggable={isDraggable && !locked}
        onDragStart={isDraggable ? onDragStart : undefined}
        className={`w-10 h-10 flex items-center justify-center rounded-xl border transition-all duration-150 ${
          locked
            ? 'bg-slate-50/50 border-slate-100 text-slate-300 cursor-not-allowed'
            : 'bg-white border-slate-200 text-slate-500 hover:bg-rose-50 hover:text-[#714B67] hover:border-rose-200 hover:shadow-md cursor-grab active:scale-95 shadow-sm'
        }`}
      >
        <Icon className="w-4 h-4" />
      </div>
      {!locked && (
        <div className="absolute left-[52px] top-1/2 -translate-y-1/2 bg-slate-900 text-white text-[10px] font-semibold px-2.5 py-1.5 rounded-lg shadow-xl opacity-0 group-hover:opacity-100 pointer-events-none transition-all duration-150 whitespace-nowrap z-50 flex items-center gap-1.5">
          <span>{label}</span>
          <ArrowUpRight className="w-2.5 h-2.5 opacity-60" />
          <div className="absolute -left-1 top-1/2 -translate-y-1/2 w-2 h-2 bg-slate-900 rotate-45" />
        </div>
      )}
    </div>
  );
}
