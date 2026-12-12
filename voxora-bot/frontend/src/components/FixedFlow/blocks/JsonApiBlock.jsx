import React from 'react';
import VariableSelect from '../VariableSelect';
import WebhookConfigPanel from '../../common/WebhookConfigPanel';
import { HelpCircle } from 'lucide-react';

export default function JsonApiBlock({ data, onChange, variablesList, onAddVariable }) {
  const updateData = (updates) => onChange({ ...data, ...updates });

  return (
    <div className="p-4 space-y-3">
      <div className="flex items-center gap-4 text-xs font-bold text-slate-600 dark:text-slate-450 mb-2">
        <label className="flex items-center gap-1.5">
          <input
            type="radio"
            checked={data.mode === 'real'}
            onChange={() => updateData({ mode: 'real' })}
            className="accent-[#714B67]"
          />{' '}
          Real API Integration
        </label>
        <label className="flex items-center gap-1.5">
          <input
            type="radio"
            checked={data.mode === 'mock'}
            onChange={() => updateData({ mode: 'mock' })}
            className="accent-[#714B67]"
          />{' '}
          Mock Data (Demo)
        </label>
      </div>

      {data.mode === 'real' ? (
        <div className="border border-slate-200 dark:border-slate-800 p-3 rounded-lg bg-slate-50 dark:bg-slate-900/55">
          <WebhookConfigPanel
            webhookUrl={data.url}
            setWebhookUrl={(val) => updateData({ url: val })}
            webhookMethod={data.method}
            setWebhookMethod={(val) => updateData({ method: val })}
            webhookQuery={data.webhookQuery || []}
            setWebhookQuery={(val) => updateData({ webhookQuery: val })}
            webhookHeaders={data.webhookHeaders || []}
            setWebhookHeaders={(val) => updateData({ webhookHeaders: val })}
            webhookAuthType={data.webhookAuthType || ''}
            setWebhookAuthType={(val) => updateData({ webhookAuthType: val })}
            webhookAuthBasicUsername={data.webhookAuthBasicUsername || ''}
            setWebhookAuthBasicUsername={(val) => updateData({ webhookAuthBasicUsername: val })}
            webhookAuthBasicPassword={data.webhookAuthBasicPassword || ''}
            setWebhookAuthBasicPassword={(val) => updateData({ webhookAuthBasicPassword: val })}
            webhookAuthBearerToken={data.webhookAuthBearerToken || ''}
            setWebhookAuthBearerToken={(val) => updateData({ webhookAuthBearerToken: val })}
            webhookBodyType={data.webhookBodyType || 'default'}
            setWebhookBodyType={(val) => updateData({ webhookBodyType: val })}
            webhookBodyJson={data.webhookBodyJson || ''}
            setWebhookBodyJson={(val) => updateData({ webhookBodyJson: val })}
            saveResponseVariable={data.param}
            setSaveResponseVariable={(val) => updateData({ param: val })}
            allVariables={variablesList}
            isLocked={false}
          />
        </div>
      ) : (
        <div className="space-y-2 border border-blue-200 dark:border-blue-900/30 p-3 rounded-lg bg-blue-50 dark:bg-blue-950/20">
          <label className="text-[10px] font-bold text-blue-600 dark:text-blue-450 uppercase">Mock JSON Response</label>
          <textarea
            rows={3}
            className="w-full text-xs font-mono border border-blue-200 dark:border-blue-900/50 rounded-md px-2 py-1.5 outline-none focus:border-blue-400 bg-white dark:bg-slate-950 text-slate-800 dark:text-slate-200"
            placeholder='{"status": "success"}'
            value={data.mockResponse || ''}
            onChange={e => updateData({ mockResponse: e.target.value })}
          />
          <div className="mt-2 pt-2 border-t border-blue-200/50 dark:border-blue-900/50">
            <label className="text-[10px] font-bold text-gray-500 dark:text-slate-400 uppercase tracking-wide mb-1 block">Save Mock To Variable</label>
            <VariableSelect
              value={data.param}
              onChange={val => updateData({ param: val })}
              variablesList={variablesList}
              onAddVariable={onAddVariable}
              placeholder="Select variable..."
            />
          </div>
        </div>
      )}
    </div>
  );
}
