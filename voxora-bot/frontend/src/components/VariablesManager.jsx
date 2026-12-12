import { showAlert, showSuccess, showError, showWarning, showConfirm } from '../utils/alertHelper';
import React, { useState, useEffect } from 'react';
import API from '../utils/apiClient';
import { Plus, Trash2, Edit2, Save, X, AlertCircle, Search } from 'lucide-react';

const systemVariables = [
  'sys_date', 'sys_agent_id', 'sys_country', 'sys_device_type',
  'sys_email', 'sys_external_userid', 'sys_first_name',
  'sys_last_name', 'sys_phone', 'sys_timezone', 'sys_user_language', 'sys_userid'
];

export default function VariablesManager({ agentId }) {
  const [variables, setVariables] = useState([]);
  const [filtered, setFiltered] = useState([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [editingId, setEditingId] = useState(null);
  const [editForm, setEditForm] = useState({ name: '', type: 'string', value: '' });
  const [error, setError] = useState('');

  useEffect(() => {
    fetchVariables();
  }, [agentId]);

  useEffect(() => {
    setFiltered(variables.filter(v => v.name.toLowerCase().includes(search.toLowerCase())));
  }, [variables, search]);

  const fetchVariables = async () => {
    setLoading(true);
    try {
      const res = await API.get(`/agents/${agentId}/variables`);
      setVariables(res.data || []);
    } catch (err) {
      console.error(err);
      setError('Failed to load variables');
    } finally {
      setLoading(false);
    }
  };

  const handleAdd = async (e) => {
    e.preventDefault();
    setError('');

    const cleanName = editForm.name.trim().toLowerCase().replace(/[^a-z0-9_]/g, '');
    if (!cleanName) {
      setError('Variable name is required');
      return;
    }

    if (variables.some(v => v.name.toLowerCase() === cleanName) || systemVariables.includes(cleanName)) {
      setError('Variable already exists!');
      return;
    }

    try {
      const res = await API.post(`/agents/${agentId}/variables`, {
        ...editForm,
        name: cleanName
      });
      setVariables([...variables, res.data]);
      setEditForm({ name: '', type: 'string', value: '' });
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to add variable');
    }
  };

  const handleUpdate = async (id) => {
    setError('');
    const cleanName = editForm.name.trim().toLowerCase().replace(/[^a-z0-9_]/g, '');
    if (!cleanName) {
      setError('Variable name is required');
      return;
    }

    if (variables.some(v => v.id !== id && v.name.toLowerCase() === cleanName) || systemVariables.includes(cleanName)) {
      setError('Variable name already exists!');
      return;
    }

    try {
      const res = await API.put(`/agents/${agentId}/variables/${id}`, {
        ...editForm,
        name: cleanName
      });
      setVariables(variables.map(v => v.id === id ? res.data : v));
      setEditingId(null);
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to update variable');
    }
  };

  const handleDelete = async (id, name) => {
    if ((await showConfirm(`Are you sure you want to delete the variable "${name}"? It may break existing flows that use it.`)).isConfirmed) {
      try {
        await API.delete(`/agents/${agentId}/variables/${id}`);
        setVariables(variables.filter(v => v.id !== id));
      } catch (err) {
        setError('Failed to delete variable');
      }
    }
  };

  const startEdit = (v) => {
    setEditingId(v.id);
    setEditForm({ name: v.name, type: v.type, value: v.value || '' });
    setError('');
  };

  if (loading) {
    return (
      <div className="w-full h-full p-8 flex items-center justify-center bg-slate-50 dark:bg-[#0b0f19]">
        <div className="text-slate-400 dark:text-slate-500 text-sm font-semibold tracking-wider uppercase animate-pulse">
          Loading Variables...
        </div>
      </div>
    );
  }

  return (
    <div className="w-full h-full p-8 overflow-y-auto bg-slate-50 dark:bg-[#0b0f19] font-sans">
      <div className="max-w-3xl mx-auto space-y-6">
        {/* Header */}
        <div className="text-left">
          <h2 className="text-xl font-black text-slate-800 dark:text-white tracking-tight font-display">Variables Manager</h2>
          <p className="text-xs text-slate-500 dark:text-slate-450 mt-1">
            Configure and manage custom variables to capture user inputs and state transitions across the flow.
          </p>
        </div>

        {/* Error message banner */}
        {error && (
          <div className="p-3 bg-red-50 dark:bg-red-955/20 text-red-600 dark:text-[#aa85a1] text-xs border border-red-100 dark:border-red-950 rounded-xl flex items-center gap-2">
            <AlertCircle size={15} /> {error}
          </div>
        )}

        {/* Create Custom Variable Card */}
        <div className="bg-white dark:bg-[#0f172a] rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm p-5 space-y-4">
          <h3 className="text-xs font-bold text-slate-800 dark:text-slate-200 uppercase tracking-wider flex items-center gap-1.5 text-left font-sans">
            <Plus size={14} className="text-[#714B67]" /> Create Custom Variable
          </h3>
          <form onSubmit={handleAdd} className="flex flex-col md:flex-row gap-4 items-end">
            <div className="flex-1 space-y-1.5 text-left w-full">
              <label className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider">
                Variable Name
              </label>
              <input 
                type="text" 
                placeholder="e.g. user_selected_item" 
                value={editForm.name}
                onChange={(e) => setEditForm({ ...editForm, name: e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, '') })}
                className="w-full px-3 py-2 border border-slate-200 dark:border-slate-750 rounded-lg bg-slate-50/50 dark:bg-slate-900/50 text-xs font-semibold text-slate-700 dark:text-slate-250 focus:outline-none focus:ring-2 focus:ring-[#714B67]/15 focus:border-[#714B67]/40 dark:focus:ring-[#714B67]/20 dark:focus:border-[#714B67]/50 transition-all placeholder:font-normal placeholder:text-slate-400 dark:placeholder:text-slate-550"
              />
            </div>
            
            <div className="w-full md:w-36 space-y-1.5 text-left">
              <label className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider">
                Type
              </label>
              <select 
                value={editForm.type}
                onChange={(e) => setEditForm({ ...editForm, type: e.target.value })}
                className="w-full px-3 py-2 border border-slate-200 dark:border-slate-750 rounded-lg bg-slate-50/50 dark:bg-slate-900/50 text-xs font-semibold text-slate-700 dark:text-slate-250 focus:outline-none focus:ring-2 focus:ring-[#714B67]/15 focus:border-[#714B67]/40 dark:focus:ring-[#714B67]/20 dark:focus:border-[#714B67]/50 transition-all cursor-pointer"
              >
                <option value="string">String</option>
                <option value="number">Number</option>
                <option value="boolean">Boolean</option>
                <option value="date">Date</option>
                <option value="json">JSON</option>
              </select>
            </div>

            <div className="flex-1 space-y-1.5 text-left w-full">
              <label className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider">
                Default Value (Optional)
              </label>
              <input 
                type="text" 
                placeholder="Optional default value" 
                value={editForm.value}
                onChange={(e) => setEditForm({ ...editForm, value: e.target.value })}
                className="w-full px-3 py-2 border border-slate-200 dark:border-slate-750 rounded-lg bg-slate-50/50 dark:bg-slate-900/50 text-xs font-semibold text-slate-700 dark:text-slate-250 focus:outline-none focus:ring-2 focus:ring-[#714B67]/15 focus:border-[#714B67]/40 dark:focus:ring-[#714B67]/20 dark:focus:border-[#714B67]/50 transition-all placeholder:font-normal placeholder:text-slate-400 dark:placeholder:text-slate-555"
              />
            </div>
            
            <button 
              type="submit"
              className="w-full md:w-auto px-4 py-2.5 bg-[#714B67] hover:bg-[#56354e] text-white text-xs font-bold rounded-xl shadow-md shadow-[#714B67]/10 transition-all duration-150 active:scale-95 flex items-center justify-center gap-1.5 cursor-pointer h-9 shrink-0"
            >
              <Plus size={14} /> Create Variable
            </button>
          </form>
        </div>

        {/* Custom Variables Table Card */}
        <div className="bg-white dark:bg-[#0f172a] rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/50 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
            <h3 className="text-xs font-bold text-slate-800 dark:text-slate-200 uppercase tracking-wider text-left font-sans">
              Custom Variables ({variables.length})
            </h3>
            
            {/* Search filter inside card header */}
            <div className="relative w-full sm:w-48">
              <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400" />
              <input
                type="text"
                placeholder="Search variables..."
                value={search}
                onChange={e => setSearch(e.target.value)}
                className="w-full pl-8 pr-3 py-1.5 border border-slate-250 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-900 text-xs text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-1 focus:ring-[#714B67]"
              />
            </div>
          </div>

          {filtered.length === 0 ? (
            <div className="p-8 text-center text-slate-400 dark:text-slate-500 text-xs italic">
              No custom variables created yet. Use the panel above to add one.
            </div>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800/50">
              {filtered.map((v) => (
                <div key={v.id} className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50/50 dark:hover:bg-slate-900/30 transition-colors">
                  {editingId === v.id ? (
                    <div className="flex-1 flex flex-col sm:flex-row gap-3 items-end w-full">
                      <div className="flex-1 text-left w-full">
                        <input 
                          className="w-full px-2.5 py-1 border border-slate-200 dark:border-slate-700 rounded bg-white dark:bg-slate-900 text-xs font-semibold text-slate-700 dark:text-slate-250 focus:outline-none focus:ring-1 focus:ring-[#714B67]" 
                          value={editForm.name} 
                          onChange={e => setEditForm({ ...editForm, name: e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, '') })} 
                        />
                      </div>
                      <div className="w-28 text-left">
                        <select 
                          className="w-full px-2.5 py-1 border border-slate-200 dark:border-slate-700 rounded bg-white dark:bg-slate-900 text-xs font-semibold text-slate-700 dark:text-slate-250 focus:outline-none"
                          value={editForm.type} 
                          onChange={e => setEditForm({ ...editForm, type: e.target.value })}
                        >
                          <option value="string">String</option>
                          <option value="number">Number</option>
                          <option value="boolean">Boolean</option>
                          <option value="date">Date</option>
                          <option value="json">JSON</option>
                        </select>
                      </div>
                      <div className="flex-1 text-left w-full">
                        <input 
                          className="w-full px-2.5 py-1 border border-slate-200 dark:border-slate-700 rounded bg-white dark:bg-slate-900 text-xs font-semibold text-slate-700 dark:text-slate-250 focus:outline-none focus:ring-1 focus:ring-[#714B67]" 
                          value={editForm.value} 
                          onChange={e => setEditForm({ ...editForm, value: e.target.value })} 
                        />
                      </div>
                      <div className="flex justify-end gap-2 shrink-0">
                        <button onClick={() => handleUpdate(v.id)} className="p-1 text-green-600 hover:bg-green-50 dark:hover:bg-green-950/20 rounded"><Save size={15} /></button>
                        <button onClick={() => setEditingId(null)} className="p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 rounded"><X size={15} /></button>
                      </div>
                    </div>
                  ) : (
                    <>
                      <div className="flex flex-wrap items-center gap-2.5">
                        <span className="font-mono text-xs font-bold text-[#714B67] bg-red-50 dark:bg-[#56354e]/20 px-2.5 py-1 rounded-lg border border-red-100 dark:border-[#56354e]/40">
                          {v.name}
                        </span>
                        <span className="text-[9px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-widest bg-slate-100 dark:bg-slate-800 px-2 py-0.5 rounded border border-slate-200/50 dark:border-slate-700/50">
                          {v.type}
                        </span>
                        {v.value && (
                          <span className="text-xs text-slate-500 dark:text-slate-400 truncate max-w-xs bg-slate-50 dark:bg-slate-900/30 px-2 py-0.5 rounded border border-slate-200/30 dark:border-slate-800/30">
                            Default: {v.value}
                          </span>
                        )}
                      </div>
                      <div className="flex items-center justify-end gap-2 shrink-0">
                        <button 
                          onClick={() => startEdit(v)} 
                          className="p-1.5 text-slate-400 dark:text-slate-500 hover:text-slate-600 dark:hover:text-slate-300 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                        >
                          <Edit2 size={13} />
                        </button>
                        <button 
                          onClick={() => handleDelete(v.id, v.name)} 
                          className="p-1.5 text-slate-400 dark:text-slate-500 hover:text-[#714B67] dark:hover:text-[#aa85a1] rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                    </>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
