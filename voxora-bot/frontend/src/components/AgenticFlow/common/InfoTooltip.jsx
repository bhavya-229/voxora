import React from 'react';
import { HelpCircle } from 'lucide-react';

export default function InfoTooltip({ content, align = 'left' }) {
  if (!content) return null;

  let tooltipClass = "absolute bottom-full mb-1.5 hidden group-hover:block z-50 pointer-events-none w-56";
  let arrowClass = "w-1.5 h-1.5 bg-slate-900 border-b border-r border-slate-700/50 rotate-45 absolute top-full -translate-y-0.75";

  if (align === 'left') {
    tooltipClass += " left-0";
    arrowClass += " left-2";
  } else if (align === 'right') {
    tooltipClass += " right-0";
    arrowClass += " right-2";
  } else {
    tooltipClass += " left-1/2 -translate-x-1/2";
    arrowClass += " left-1/2 -translate-x-1/2";
  }

  return (
    <div className="relative group inline-block ml-1.5 align-middle select-none">
      <HelpCircle className="w-3.5 h-3.5 text-slate-400 hover:text-[#714B67] cursor-help transition-colors" />
      <div className={tooltipClass}>
        <div className="bg-slate-900/95 text-white text-[10px] font-medium leading-relaxed p-2.5 rounded-lg shadow-xl text-left border border-slate-700/50 backdrop-blur-sm relative normal-case tracking-normal">
          {content}
          <div className={arrowClass}></div>
        </div>
      </div>
    </div>
  );
}
