import React, { useState } from 'react';
import { SidebarCard, SidebarCardHeader } from '../common/SidebarCard';
import Toggle from '../common/Toggle';
import { selectCls, inputCls } from '../common/constants';
import InfoTooltip from '../common/InfoTooltip';

export default function MilestoneNodeConfig({
  drawerMilestoneType,
  setDrawerMilestoneType,
  drawerGoalName,
  setDrawerGoalName,
  drawerMilestoneVariable,
  setDrawerMilestoneVariable,
  allVariables,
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
            Milestone Type <span className="text-[#714B67] mr-1">*</span>
            <InfoTooltip content="Categorize this milestone as a Goal achieved or a Stage in the conversation." />
          </label>
          <select value={drawerMilestoneType} onChange={(e) => setDrawerMilestoneType(e.target.value)} className={selectCls} disabled={isLocked}>
            <option value="Goal">Goal</option>
            <option value="Stage">Stage</option>
          </select>
        </div>
        <div className="space-y-1.5">
          <label className="text-[11px] font-bold text-slate-600 uppercase tracking-wide flex items-center">
            Choose goal name
            <InfoTooltip content="The unique identifier for the goal or stage being achieved." />
          </label>
          <input type="text" value={drawerGoalName} onChange={(e) => setDrawerGoalName(e.target.value)} placeholder="Choose goal name" className={inputCls} disabled={isLocked} />
        </div>
        <div className="space-y-1.5">
          <label className="text-[11px] font-bold text-slate-600 uppercase tracking-wide flex items-center">
            Variable
            <InfoTooltip content="Select a variable to increment the goal value. If none is selected, the default increment is 1." />
          </label>
          <select value={drawerMilestoneVariable} onChange={(e) => setDrawerMilestoneVariable(e.target.value)} className={selectCls} disabled={isLocked}>
            <option value="">Choose variable name</option>
            {allVariables.map(v => <option key={v} value={v}>{v}</option>)}
          </select>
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
      </div>
      )}
    </SidebarCard>
  );
}
