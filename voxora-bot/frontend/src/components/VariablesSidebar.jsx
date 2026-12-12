// frontend/src/components/VariablesSidebar.jsx
import React, { useState, useEffect } from 'react';
import { Search, Plus } from 'lucide-react';
import API from '../utils/apiClient';

export default function VariablesSidebar({ agentId, onVariableSelect }) {
  const [variables, setVariables] = useState([]);
  const [search, setSearch] = useState('');

  useEffect(() => {
    if (agentId) fetchVariables();
  }, [agentId]);

  const fetchVariables = async () => {
    try {
      const res = await API.get(`/agents/${agentId}/variables`);
      setVariables(res.data);
    } catch (err) {
      console.error(err);
    }
  };

  const filtered = variables.filter(v => v.name.toLowerCase().includes(search.toLowerCase()));

  return (
    <div className="w-60 bg-white dark:bg-[#0f172a] border-r border-slate-200 dark:border-slate-800 flex flex-col h-[calc(100vh-64px)] select-none fixed left-0 top-16">
      {/* Header */}
      <div className="px-4 pt-5 pb-3">
        <div className="flex justify-between items-center mb-3">
          <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">User Specific Variables</span>
          <button className="text-slate-400 hover:text-slate-700 hover:bg-slate-100 p-1.5 rounded-md transition-colors">
            <Plus size={14} />
          </button>
        </div>
        <div className="relative">
          <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400" />
          <input
            type="text"
            placeholder="Search variables..."
            value={search}
            onChange={e => setSearch(e.target.value)}
            className="w-full pl-8 pr-3 py-2 text-xs font-medium border border-slate-200 rounded-lg bg-slate-50 focus:outline-none focus:border-[#714B67] focus:bg-white transition-colors"
          />
        </div>
      </div>

      {/* List */}
      <div className="flex-1 overflow-y-auto">
        {filtered.map(v => {
          // Assume we don't have active state visually passed in right now, but we prepare the CSS structure
          // If we want it strictly consistent with SetupAI sidebar:
          return (
            <div key={v.id}>
              <button
                onClick={() => onVariableSelect?.(v)}
                className={`w-full flex items-center gap-3 px-4 py-2.5 text-left transition-colors relative text-slate-700 hover:bg-slate-50`}
              >
                <span className="text-sm font-medium font-mono flex-1">{v.name}</span>
              </button>
            </div>
          );
        })}
        {filtered.length === 0 && (
          <div className="px-4 py-4 text-xs text-slate-400 text-center">No variables found</div>
        )}
      </div>
    </div>
  );
}
