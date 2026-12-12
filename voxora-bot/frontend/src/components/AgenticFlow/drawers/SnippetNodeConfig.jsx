import React, { useState } from 'react';
import { SidebarCard, SidebarCardHeader } from '../common/SidebarCard';
import Toggle from '../common/Toggle';
import { selectCls, inputCls } from '../common/constants';
import InfoTooltip from '../common/InfoTooltip';

export default function SnippetNodeConfig({
  drawerSnippetName,
  setDrawerSnippetName,
  drawerSnippetUsage,
  setDrawerSnippetUsage,
  drawerWaitForResult,
  setDrawerWaitForResult,
  drawerSpeakDuringExecution,
  setDrawerSpeakDuringExecution,
  drawerSystemParams,
  setDrawerSystemParams,
  systemVariables,
  drawerGlobalNode,
  setDrawerGlobalNode,
  isLocked
}) {
  const [isOpen, setIsOpen] = useState(true);
  return (
    <SidebarCard>
      <SidebarCardHeader title="Node Settings" isOpen={isOpen} onClick={() => setIsOpen(!isOpen)} />
      {isOpen && (
      <div className="p-3.5 space-y-4">
        <div className="space-y-1.5">
          <label className="text-[11px] font-bold text-slate-600 uppercase tracking-wide flex items-center">
            Snippet <span className="text-[#714B67] mr-1">*</span>
            <InfoTooltip content="Name of the custom JavaScript snippet/tool to execute." />
          </label>
          <input 
            type="text"
            value={drawerSnippetName} 
            onChange={(e) => setDrawerSnippetName(e.target.value)} 
            className={inputCls}
            placeholder="Type or enter snippet name"
            disabled={isLocked}
          />
        </div>
        <div className="space-y-1.5">
          <label className="text-[11px] font-bold text-slate-600 uppercase tracking-wide flex items-center">
            Snippet Usage
            <InfoTooltip content="Select where this snippet is executed: within workflow, within LLM prompt, or within AgentM." />
          </label>
          <select value={drawerSnippetUsage} onChange={(e) => setDrawerSnippetUsage(e.target.value)} className={selectCls} disabled={isLocked}>
            <option value="Within workflow">Within workflow</option>
            <option value="Within LLM Prompt">Within LLM Prompt</option>
            <option value="Within AgentM">Within AgentM</option>
          </select>
        </div>
        <div className="flex items-center justify-between">
          <div>
            <p className="text-xs font-semibold text-slate-700 flex items-center">
              Wait For Result
              <InfoTooltip content="Pause flow execution until the snippet returns a result." />
            </p>
          </div>
          <Toggle checked={drawerWaitForResult} onChange={setDrawerWaitForResult} disabled={isLocked} />
        </div>
        <div className="flex items-center justify-between">
          <div>
            <p className="text-xs font-semibold text-slate-700 flex items-center">
              Speak During Execution
              <InfoTooltip content="Text to speech actions that run in parallel while the snippet executes." />
            </p>
          </div>
          <Toggle checked={drawerSpeakDuringExecution} onChange={setDrawerSpeakDuringExecution} disabled={isLocked} />
        </div>
        <div className="space-y-1.5">
          <label className="text-xs font-semibold text-slate-700 flex items-center">
            System Params
            <InfoTooltip content="Select a system parameter variable to bind to the tool invocation." />
          </label>
          <select value={drawerSystemParams} onChange={(e) => setDrawerSystemParams(e.target.value)} className={selectCls} disabled={isLocked}>
            <option value="">Select a variable</option>
            {systemVariables.map(v => <option key={v} value={v}>{v}</option>)}
          </select>
        </div>
        <div className="pt-1">
          <p className="text-xs font-semibold text-slate-700 flex items-center">
            Parameters
            <InfoTooltip content="Add custom parameters that the LLM provides when invoking this tool." />
          </p>
          <button className="text-[11px] font-bold text-blue-600 hover:underline flex items-center gap-0.5 font-sans mt-1.5" disabled={isLocked}>Add Parameter</button>
        </div>
        <div className="h-px bg-slate-100 my-2" />
        <div className="flex items-center justify-between">
          <div>
            <p className="text-xs font-semibold text-slate-700 flex items-center">
              Global Node
              <InfoTooltip content="Allow other nodes to jump to this node." />
            </p>
          </div>
          <Toggle checked={drawerGlobalNode} onChange={setDrawerGlobalNode} disabled={isLocked} />
        </div>
        <div className="pt-1">
          <p className="text-xs font-semibold text-slate-700 flex items-center">
            Variables
            <InfoTooltip content="Manage your workflow variables (set or delete variable values)." />
          </p>
          <button className="text-[11px] font-bold text-blue-600 hover:underline flex items-center gap-0.5 font-sans mt-1.5" disabled={isLocked}>Add Variable</button>
        </div>
      </div>
      )}
    </SidebarCard>
  );
}
