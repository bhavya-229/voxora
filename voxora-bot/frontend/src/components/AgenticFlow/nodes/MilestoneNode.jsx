import React from 'react';
import BaseActionNode from './BaseActionNode';
import { Milestone } from 'lucide-react';

export default function MilestoneNodeComponent({ id, data }) {
  const milestoneType = data?.milestoneType || 'Goal';
  const goalName = data?.goalName || 'Unnamed Milestone';
  const milestoneVariable = data?.milestoneVariable;

  return (
    <BaseActionNode id={id} data={data} icon={Milestone} title="New Milestone Node" colorClass="border-lime-500" borderClass="border-lime-200" bgClass="bg-lime-50/50" textClass="text-lime-700">
      <div className="px-3.5 pb-3 pt-1 text-left">
        <div className="bg-white/75 dark:bg-[#1e293b]/50 border border-lime-100 dark:border-slate-800 rounded-lg p-2.5 space-y-2 text-[10px] text-slate-650 dark:text-slate-400 shadow-sm">
          <div className="flex items-center justify-between border-b border-lime-50 dark:border-slate-800/50 pb-1">
            <span className="text-[9px] uppercase tracking-wider text-lime-700 dark:text-lime-400 font-bold">Type:</span>
            <span className="bg-lime-100/50 dark:bg-lime-950/20 px-1.5 py-0.2 rounded font-black text-lime-800 dark:text-lime-400 text-[9px] uppercase tracking-wide">{milestoneType}</span>
          </div>
          <div className="space-y-1">
            <span className="text-[9px] uppercase tracking-wider text-lime-700 dark:text-lime-400 font-bold">Name:</span>
            <div className="text-xs font-black text-slate-800 dark:text-slate-200 truncate">
              {goalName}
            </div>
          </div>
          {milestoneVariable && (
            <div className="flex justify-between items-center text-[9px] text-slate-500 dark:text-slate-400 pt-0.5">
              <span>Increment Var:</span>
              <span className="font-mono bg-lime-50 dark:bg-lime-950/30 text-lime-700 dark:text-lime-400 px-1.5 py-0.2 rounded font-bold">{milestoneVariable}</span>
            </div>
          )}
        </div>
      </div>
    </BaseActionNode>
  );
}
