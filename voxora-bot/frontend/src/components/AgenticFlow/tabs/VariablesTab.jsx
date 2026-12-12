import React from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { showAlert, showConfirm } from '../../../utils/alertHelper';
import { inputCls } from '../common/constants';

export default function VariablesTab({
  startNode,
  customVariables,
  allVariables,
  newCustomVarName,
  setNewCustomVarName,
  updateNodeData,
  systemVariables
}) {
  return (
    <div className="w-full h-full p-8 overflow-y-auto bg-slate-50 dark:bg-[#0b0f19]">
      <div className="max-w-3xl mx-auto space-y-6">
        <div>
          <h2 className="text-xl font-black text-slate-800 dark:text-white tracking-tight text-left font-display">Variables Manager</h2>
          <p className="text-xs text-slate-500 dark:text-slate-450 mt-1 text-left">Configure and manage custom variables to capture user inputs and state transitions across the variant.</p>
        </div>

        {/* Create Custom Variable */}
        <div className="bg-white dark:bg-[#0f172a] rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm p-5 space-y-4">
          <h3 className="text-xs font-bold text-slate-800 dark:text-slate-200 uppercase tracking-wider flex items-center gap-1.5"><Plus size={14} className="text-[#714B67]" /> Create Custom Variable</h3>
          <div className="flex gap-3 items-end">
            <div className="flex-1 space-y-1.5 text-left">
              <label className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider">Variable Name</label>
              <input 
                type="text" 
                placeholder="e.g. user_selected_item" 
                value={newCustomVarName}
                onChange={(e) => setNewCustomVarName(e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, ''))}
                className={inputCls} 
              />
            </div>
            <button 
              onClick={() => {
                if (newCustomVarName.trim() && startNode) {
                  const varName = newCustomVarName.trim();
                  if (!allVariables.includes(varName)) {
                    const newCustomVars = [...customVariables, varName];
                    updateNodeData(startNode.id, { customVariables: newCustomVars });
                    setNewCustomVarName('');
                  } else {
                    showAlert("Variable already exists!", "Duplicate Variable", "warning");
                  }
                }
              }}
              className="px-4 py-2.5 bg-[#714B67] hover:bg-[#56354e] text-white text-xs font-bold rounded-xl shadow-md shadow-[#714B67]/10 transition-all duration-150 active:scale-95 flex items-center gap-1.5 font-sans cursor-pointer"
            >
              <Plus size={14} /> Create Variable
            </button>
          </div>
        </div>

        {/* Custom Variables Table */}
        <div className="bg-white dark:bg-[#0f172a] rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/50">
            <h3 className="text-xs font-bold text-slate-800 dark:text-slate-200 uppercase tracking-wider text-left font-sans">Custom Variables ({customVariables.length})</h3>
          </div>
          {customVariables.length === 0 ? (
            <div className="p-8 text-center text-slate-400 dark:text-slate-500 text-xs italic">No custom variables created yet. Use the panel above to add one.</div>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800/50">
              {customVariables.map((v) => (
                <div key={v} className="px-5 py-3 flex items-center justify-between">
                  <span className="font-mono text-xs font-bold text-[#714B67] bg-red-50 dark:bg-[#56354e]/20 px-2.5 py-1 rounded-lg border border-red-100 dark:border-[#56354e]/40">{v}</span>
                  <button 
                    onClick={async () => {
                      if ((await showConfirm(`Are you sure you want to delete the variable "${v}"?`)).isConfirmed) {
                        const newCustomVars = customVariables.filter(item => item !== v);
                        updateNodeData(startNode.id, { customVariables: newCustomVars });
                      }
                    }}
                    className="p-1.5 text-slate-400 dark:text-slate-500 hover:text-[#714B67] dark:hover:text-[#aa85a1] rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* System Variables List (Read-only) */}
        <div className="bg-white dark:bg-[#0f172a] rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/50">
            <h3 className="text-xs font-bold text-slate-800 dark:text-slate-200 uppercase tracking-wider text-left font-sans">System Variables (Read-Only)</h3>
          </div>
          <div className="p-4 grid grid-cols-2 gap-3 bg-slate-50/10 dark:bg-slate-900/20">
            {systemVariables.map((v) => (
              <div key={v} className="p-2.5 border border-slate-100 dark:border-slate-800 rounded-xl bg-white dark:bg-slate-900 flex items-center justify-between">
                <span className="font-mono text-[10px] font-bold text-slate-600 dark:text-slate-400 bg-slate-100 dark:bg-slate-800 px-2 py-0.5 rounded border border-slate-200/40 dark:border-slate-700/40">{v}</span>
                <span className="text-[9px] text-slate-400 dark:text-slate-500 font-bold uppercase tracking-wider font-sans">System</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
