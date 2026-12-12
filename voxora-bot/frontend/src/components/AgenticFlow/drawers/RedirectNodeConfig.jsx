import React, { useState } from 'react';
import { SidebarCard, SidebarCardHeader } from '../common/SidebarCard';
import Toggle from '../common/Toggle';
import { selectCls } from '../common/constants';
import InfoTooltip from '../common/InfoTooltip';

export default function RedirectNodeConfig({
  drawerRedirectType,
  setDrawerRedirectType,
  drawerTargetFlowId,
  setDrawerTargetFlowId,
  groups,
  agentPools,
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
            Redirect Type <span className="text-[#714B67] mr-1">*</span>
            <InfoTooltip content="Select whether to redirect the conversation to another Flow/Variant or to an Agent/Pool." />
          </label>
          <select value={drawerRedirectType} onChange={(e) => setDrawerRedirectType(e.target.value)} className={selectCls} disabled={isLocked}>
            <option value="flow">Other Flow / Variant</option>
            <option value="agent">Other Agent / Pool</option>
          </select>
        </div>
        
        {drawerRedirectType === 'flow' && (
          <div className="space-y-1.5">
            <label className="text-[11px] font-bold text-slate-600 uppercase tracking-wide flex items-center">
              Target Variant / Flow
              <InfoTooltip content="The destination flow or variant to jump to." />
            </label>
            <select value={drawerTargetFlowId} onChange={(e) => setDrawerTargetFlowId(e.target.value)} className={selectCls} disabled={isLocked}>
              <option value="">Select a variant</option>
              {groups.map(g => (
                <option key={g.id} value={g.id}>{g.name}</option>
              ))}
            </select>
          </div>
        )}

        {drawerRedirectType === 'agent' && (
          <div className="space-y-1.5">
            <label className="text-[11px] font-bold text-slate-600 uppercase tracking-wide flex items-center">
              Target Agent / Pool
              <InfoTooltip content="The destination agent or pool to jump to." />
            </label>
            <select value={drawerTargetFlowId} onChange={(e) => setDrawerTargetFlowId(e.target.value)} className={selectCls} disabled={isLocked}>
              <option value="">Select a pool</option>
              {agentPools.map(pool => (
                <option key={pool.id} value={pool.id}>{pool.name}</option>
              ))}
            </select>
          </div>
        )}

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
