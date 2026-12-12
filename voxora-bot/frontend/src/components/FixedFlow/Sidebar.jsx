import React from 'react';
import { Search, ChevronDown, ChevronRight, Trash2, Layers, Plus, Home } from 'lucide-react';

export default function Sidebar({
  search,
  setSearch,
  filteredGroups,
  expandedGroups,
  setExpandedGroups,
  editingGroupId,
  setEditingGroupId,
  renameGroup,
  deleteGroup,
  editingFlowId,
  setEditingFlowId,
  renameFlow,
  activeFlowId,
  setActiveFlowId,
  deleteFlowFile,
  addFlow,
  addGroup,
  setEntryPointFlow,
}) {
  return (
    <aside className="w-60 border-r border-slate-200 dark:border-slate-800 flex flex-col bg-white dark:bg-[#0f172a] shrink-0 z-10 transition-colors duration-200">
      <div className="p-3 border-b border-slate-100 dark:border-slate-800/80">
        <div className="flex items-center gap-2 bg-slate-50 dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-xl px-3 py-2">
          <Search size={13} className="text-slate-400" />
          <input
            className="flex-1 text-xs bg-transparent focus:outline-none text-slate-600 dark:text-slate-200 placeholder-slate-400 dark:placeholder-slate-555"
            placeholder="Search workflow matrix..."
            value={search}
            onChange={e => setSearch(e.target.value)}
          />
        </div>
      </div>
      <div className="flex-1 overflow-y-auto py-2">
        <div className="px-4 py-2">
          <span className="text-[10px] font-black text-slate-400 dark:text-slate-555 uppercase tracking-widest">
            DIRECTORY TREE
          </span>
        </div>
        {filteredGroups.map(group => (
          <div key={group.id}>
            <div className="flex items-center gap-2 px-4 py-2 text-left group/g hover:bg-slate-50 dark:hover:bg-slate-800/50 cursor-pointer transition-colors text-slate-700 dark:text-slate-300">
              <div className="flex items-center flex-1 gap-2 min-w-0">
                <div onClick={() => setExpandedGroups(e => ({ ...e, [group.id]: !e[group.id] }))} className="cursor-pointer shrink-0">
                  {expandedGroups[group.id] ? (
                    <ChevronDown size={14} className="text-slate-400" />
                  ) : (
                    <ChevronRight size={14} className="text-slate-400" />
                  )}
                </div>
                {editingGroupId === group.id ? (
                  <input
                    autoFocus
                    onBlur={() => setEditingGroupId(null)}
                    onKeyDown={e => {
                      if (e.key === 'Enter') setEditingGroupId(null);
                    }}
                    value={group.name}
                    onChange={e => renameGroup(group.id, e.target.value)}
                    className="flex-1 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 px-2 py-1 text-xs text-slate-800 dark:text-slate-200 outline-none w-full font-medium rounded"
                  />
                ) : (
                  <span
                    onDoubleClick={() => setEditingGroupId(group.id)}
                    className="text-sm font-medium truncate flex-1 cursor-text"
                    title="Double click to rename folder"
                  >
                    {group.name}
                  </span>
                )}
              </div>
              <button
                onClick={() => deleteGroup(group.id)}
                className="opacity-0 group-hover/g:opacity-100 p-1 text-slate-400 hover:text-[#714B67] dark:hover:text-rose-400 cursor-pointer animate-fade-in"
              >
                <Trash2 size={11} />
              </button>
            </div>
            {expandedGroups[group.id] && (
              <div className="space-y-0 mt-0.5">
                {group.flows.map(flow => (
                  <div
                    key={flow.id}
                    className={`w-full flex items-center justify-between px-4 py-2.5 relative transition-colors group/f ${
                      activeFlowId === flow.id
                        ? 'bg-rose-50 dark:bg-[#714B67]/20 text-[#714B67] dark:text-rose-300'
                        : 'text-slate-500 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800/50 hover:text-slate-700 dark:hover:text-slate-300'
                    }`}
                  >
                    {activeFlowId === flow.id && (
                      <span className="absolute left-0 top-0 bottom-0 w-0.5 bg-[#714B67] rounded-r" />
                    )}
                    {editingFlowId === flow.id ? (
                      <input
                        autoFocus
                        onBlur={() => setEditingFlowId(null)}
                        onKeyDown={e => {
                          if (e.key === 'Enter') setEditingFlowId(null);
                        }}
                        value={flow.name}
                        onChange={e => renameFlow(flow.id, e.target.value)}
                        className="flex-1 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 px-2 py-1 ml-4 text-xs text-slate-800 dark:text-slate-200 outline-none w-full font-medium rounded"
                      />
                    ) : (
                      <button
                        onDoubleClick={() => setEditingFlowId(flow.id)}
                        onClick={() => setActiveFlowId(flow.id)}
                        className={`flex-1 text-left flex items-center gap-3 text-sm font-medium truncate min-w-0 cursor-pointer ${
                          activeFlowId === flow.id ? 'pl-2' : 'pl-4'
                        }`}
                      >
                        {flow.isEntryPoint ? (
                          <Home size={17} className="shrink-0 text-emerald-600 dark:text-emerald-450" title="Starting Entry Point Flow" />
                        ) : (
                          <Layers size={17} className="shrink-0" />
                        )}
                        <span className="truncate flex-1">{flow.name}</span>
                        {flow._dirty && <div className="w-1.5 h-1.5 bg-yellow-300 rounded-full animate-pulse flex-shrink-0" />}
                      </button>
                    )}
                    
                    <div className="flex items-center gap-1.5 shrink-0">
                      {!flow.isEntryPoint && (
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            setEntryPointFlow(group.id, flow.id);
                          }}
                          title="Set as starting entry point"
                          className="opacity-0 group-hover/f:opacity-100 p-1 text-slate-400 hover:text-emerald-600 cursor-pointer transition-all duration-150"
                        >
                          <Home size={11} />
                        </button>
                      )}
                      
                      {activeFlowId !== flow.id && (
                        <button
                          onClick={() => deleteFlowFile(group.id, flow.id)}
                          className="opacity-0 group-hover/f:opacity-100 p-1 text-slate-400 hover:text-[#714B67] dark:hover:text-rose-400 cursor-pointer"
                        >
                          <Trash2 size={11} />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
                <button
                  onClick={() => addFlow(group.id)}
                  className="w-full text-left flex items-center gap-2 px-3 py-2 text-[10px] text-slate-400 dark:text-slate-555 hover:text-[#714B67] dark:hover:text-rose-400 font-black tracking-widest mt-1 cursor-pointer"
                >
                  <Plus size={12} /> NEW ROUTE
                </button>
              </div>
            )}
          </div>
        ))}
      </div>
      <div className="p-4 border-t border-slate-100 dark:border-slate-850">
        <button
          onClick={addGroup}
          className="w-full flex items-center justify-center gap-2 py-3 text-[11px] font-black tracking-widest text-slate-600 dark:text-slate-350 hover:text-[#714B67] bg-slate-50 dark:bg-[#1e293b] hover:bg-rose-50 dark:hover:bg-rose-950/20 border border-slate-200 dark:border-slate-800 hover:border-rose-200 dark:hover:border-rose-900/55 rounded-xl cursor-pointer transition-all"
        >
          <Plus size={14} /> GENERATE FOLDER
        </button>
      </div>
    </aside>
  );
}
