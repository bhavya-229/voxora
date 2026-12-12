import React from 'react';
import BaseActionNode from './BaseActionNode';
import { useFlowStore } from '../../../store/useFlowStore';
import { GitBranch } from 'lucide-react';

export default function RedirectNodeComponent({ id, data }) {
  const groups = useFlowStore((s) => s.groups);
  const agentPools = useFlowStore((s) => s.agentPools || []);
  
  const redirectType = data?.redirectType || 'flow';
  const targetFlowId = data?.targetFlowId;
  
  let destinationName = '';
  if (redirectType === 'flow') {
    const targetGroup = groups.find(g => g.id === targetFlowId);
    destinationName = targetGroup ? targetGroup.name : (targetFlowId ? `Variant (${targetFlowId.slice(0, 8)})` : 'Not configured');
  } else if (redirectType === 'agent') {
    const targetPool = agentPools.find(p => p.id === targetFlowId || String(p.id) === String(targetFlowId));
    destinationName = targetPool ? targetPool.name : (targetFlowId ? `Pool (${targetFlowId.slice(0, 8)})` : 'Not configured');
  }

  return (
    <BaseActionNode id={id} data={data} icon={GitBranch} title="New Redirect Node" colorClass="border-orange-400" borderClass="border-orange-200" bgClass="bg-orange-50/50" textClass="text-orange-700" hideSourceHandle={true}>
      <div className="px-3.5 pb-3 pt-1 text-left">
        <div className="bg-white/75 dark:bg-[#1e293b]/50 border border-orange-100 dark:border-slate-800 rounded-lg p-2 space-y-1 text-[10px] text-slate-650 dark:text-slate-400 shadow-sm">
          <div className="flex items-center justify-between font-bold text-[9px] uppercase tracking-wider text-orange-700 dark:text-orange-400">
            <span>Redirect Type:</span>
            <span className="bg-orange-100/50 dark:bg-orange-950/20 px-1.5 py-0.2 rounded font-black text-orange-700 dark:text-orange-400">{redirectType === 'flow' ? 'Variant' : 'Agent / Pool'}</span>
          </div>
          <div className="text-xs font-black text-slate-800 dark:text-slate-200 truncate mt-1">
            {destinationName}
          </div>
        </div>
      </div>
    </BaseActionNode>
  );
}
