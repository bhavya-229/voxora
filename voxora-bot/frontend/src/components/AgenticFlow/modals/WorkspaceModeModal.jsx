import React from 'react';
import { Bot, Activity, Lock } from 'lucide-react';

export default function WorkspaceModeModal({
  setIsLocked,
  setShowEntryPopup
}) {
  return (
    <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-md z-[100] flex items-center justify-center p-4 animate-in fade-in duration-200">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-sm overflow-hidden p-6 text-center space-y-5 animate-in zoom-in duration-200">
        <div className="w-12 h-12 rounded-full bg-rose-50 flex items-center justify-center mx-auto text-[#714B67] border border-rose-100">
          <Bot size={24} />
        </div>
        <div>
          <h3 className="text-base font-bold text-slate-800">Select Studio Mode</h3>
          <p className="text-[11px] text-slate-400 mt-1 leading-relaxed">
            Choose how you want to interact with the workspace canvas today. You can always change this toggle directly from the studio.
          </p>
        </div>
        
        <div className="grid grid-cols-2 gap-3.5">
          <div 
            onClick={() => { setIsLocked(false); setShowEntryPopup(false); }}
            className="cursor-pointer border border-slate-200 hover:border-[#714B67] hover:bg-rose-50/10 rounded-xl p-3.5 flex flex-col items-center justify-center text-center transition-all group bg-white shadow-sm"
          >
            <div className="w-9 h-9 rounded-lg bg-slate-100 group-hover:bg-[#714B67]/10 text-slate-500 group-hover:text-[#714B67] flex items-center justify-center mb-2 transition-colors">
              <Activity size={18} />
            </div>
            <span className="text-[11px] font-bold text-slate-800">Edit Mode</span>
            <span className="text-[9px] text-slate-400 mt-0.5">Modify nodes & links</span>
          </div>
          
          <div 
            onClick={() => { setIsLocked(true); setShowEntryPopup(false); }}
            className="cursor-pointer border border-slate-200 hover:border-[#714B67] hover:bg-rose-50/10 rounded-xl p-3.5 flex flex-col items-center justify-center text-center transition-all group bg-white shadow-sm"
          >
            <div className="w-9 h-9 rounded-lg bg-slate-100 group-hover:bg-[#714B67]/10 text-slate-500 group-hover:text-[#714B67] flex items-center justify-center mb-2 transition-colors">
              <Lock size={18} />
            </div>
            <span className="text-[11px] font-bold text-slate-800">Lock Mode</span>
            <span className="text-[9px] text-slate-400 mt-0.5">Read-only browsing</span>
          </div>
        </div>
      </div>
    </div>
  );
}
