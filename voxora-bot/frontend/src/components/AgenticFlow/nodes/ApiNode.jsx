import React from 'react';
import BaseActionNode from './BaseActionNode';
import { useFlowStore } from '../../../store/useFlowStore';
import { Code } from 'lucide-react';

export default function ApiNodeComponent({ id, data }) {
  const agentPools = useFlowStore((s) => s.agentPools || []);
  const actionType = data?.actionType || 'Transfer';
  
  let detailsText = null;
  if (actionType === 'Transfer' || actionType === 'Agent') {
    const targetPool = agentPools.find(p => p.id === data?.targetPoolId || String(p.id) === String(data?.targetPoolId));
    const poolName = targetPool ? targetPool.name : (data?.targetPoolId ? `Pool (${data.targetPoolId.slice(0, 8)})` : 'Not configured');
    detailsText = (
      <div className="space-y-1.5 text-left">
        <div className="flex justify-between items-center text-left">
          <span className="text-[9px] uppercase tracking-wider text-blue-700 dark:text-blue-450 font-bold">Target Pool:</span>
          <span className="font-bold text-slate-800 dark:text-slate-200 text-[10px] truncate max-w-[120px]">{poolName}</span>
        </div>
        {data?.transferReason && (
          <div className="space-y-0.5">
            <span className="text-[9px] uppercase tracking-wider text-blue-700 dark:text-blue-450 font-bold block">Reason / Context:</span>
            <div className="text-[9px] italic text-slate-500 dark:text-slate-400 bg-slate-100 dark:bg-slate-900 px-1.5 py-0.5 rounded truncate" title={data.transferReason}>
              {data.transferReason}
            </div>
          </div>
        )}
      </div>
    );
  } else if (actionType === 'Webhook' || actionType === 'API Trigger' || actionType === 'Webhook / API Trigger') {
    detailsText = (
      <div className="space-y-1 text-left">
        <div className="flex justify-between items-center text-[9px] uppercase tracking-wider text-blue-700 dark:text-blue-450 font-bold">
          <span>Method: <span className="text-slate-800 dark:text-slate-200 bg-slate-100 dark:bg-slate-850 px-1 rounded font-mono font-black text-[9px]">{data?.webhookMethod || 'POST'}</span></span>
        </div>
        <div className="text-[10px] bg-white dark:bg-slate-950 border border-slate-100 dark:border-slate-850 p-1.5 rounded text-slate-600 dark:text-slate-400 font-mono truncate" title={data?.webhookUrl}>
          {data?.webhookUrl || 'No URL configured'}
        </div>
        {data?.saveResponseVariable && (
          <div className="flex justify-between items-center text-[9px] text-slate-500 dark:text-slate-450 mt-1">
            <span>Save to:</span>
            <span className="font-mono bg-blue-50 dark:bg-blue-950/30 text-blue-600 dark:text-blue-400 px-1 rounded font-bold">{data.saveResponseVariable}</span>
          </div>
        )}
      </div>
    );
  } else if (actionType === 'Hangup') {
    detailsText = (
      <div className="space-y-1">
        <div className="flex justify-between items-center text-[9px] uppercase tracking-wider text-blue-700 dark:text-blue-450 font-bold text-left">
          <span>End Message:</span>
        </div>
        <div className="text-[10px] bg-white dark:bg-slate-950 border border-slate-100 dark:border-slate-850 p-1.5 rounded text-slate-500 dark:text-slate-400 italic max-h-[44px] overflow-hidden truncate text-left font-sans">
          {data?.endMessage || 'No message configured'}
        </div>
      </div>
    );
  } else {
    detailsText = (
      <div className="text-[10px] text-slate-400 dark:text-slate-500 italic text-left">No custom settings required</div>
    );
  }

  const isHangupOrTransfer = actionType === 'Hangup' || actionType === 'Transfer' || actionType === 'Agent';

  return (
    <BaseActionNode id={id} data={data} icon={Code} title="New Action Node" colorClass="border-blue-400" borderClass="border-blue-200" bgClass="bg-blue-50/50" textClass="text-blue-700" hideSourceHandle={isHangupOrTransfer}>
      <div className="px-3.5 pb-3 pt-1 text-left">
        <div className="bg-white/75 dark:bg-slate-950/75 border border-blue-100 dark:border-blue-900/40 rounded-lg p-2.5 space-y-2 text-[10px] text-slate-600 dark:text-slate-350 shadow-sm">
          <div className="flex items-center justify-between border-b border-blue-50 dark:border-blue-950 pb-1">
            <span className="text-[9px] uppercase tracking-wider text-blue-700 dark:text-blue-450 font-bold">Action Type:</span>
            <span className="font-black text-slate-800 dark:text-slate-200">{actionType}</span>
          </div>
          {detailsText}
        </div>
      </div>
    </BaseActionNode>
  );
}
