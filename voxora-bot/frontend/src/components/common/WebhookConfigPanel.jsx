import { showAlert, showSuccess, showError, showWarning, showConfirm } from '../../utils/alertHelper';
import React, { useState } from 'react';
import InfoTooltip from '../AgenticFlow/common/InfoTooltip';
import { Plus, Trash2, Play, Loader2 } from 'lucide-react';
import { selectCls, inputCls } from '../AgenticFlow/common/constants';
import API from '../../utils/apiClient';

const getFlatKeys = (obj, prefix = '') => {
  if (obj === null || typeof obj !== 'object') return [];
  return Object.keys(obj).reduce((res, el) => {
    const nextKey = prefix ? `${prefix}.${el}` : el;
    if (obj[el] !== null && typeof obj[el] === 'object' && !Array.isArray(obj[el])) {
      res.push(...getFlatKeys(obj[el], nextKey));
    } else {
      res.push(nextKey);
    }
    return res;
  }, []);
};

export default function WebhookConfigPanel({
  webhookUrl, setWebhookUrl,
  webhookMethod, setWebhookMethod,
  webhookQuery = [], setWebhookQuery,
  webhookHeaders = [], setWebhookHeaders,
  webhookAuthType = '', setWebhookAuthType,
  webhookAuthBasicUsername = '', setWebhookAuthBasicUsername,
  webhookAuthBasicPassword = '', setWebhookAuthBasicPassword,
  webhookAuthBearerToken = '', setWebhookAuthBearerToken,
  webhookBodyType = 'default', setWebhookBodyType,
  webhookBodyJson = '', setWebhookBodyJson,
  saveResponseVariable, setSaveResponseVariable,
  allVariables = [],
  isLocked = false,
  onResponseKeysDiscovered
}) {
  const [activeSection, setActiveSection] = useState('');
  const [isTesting, setIsTesting] = useState(false);
  const [testResult, setTestResult] = useState(null);

  const handleTestApi = async () => {
    if (!webhookUrl) {
      showAlert("Please configure a Webhook URL first.");
      return;
    }
    setIsTesting(true);
    setTestResult(null);
    try {
      const response = await API.post('/agents/test-webhook', {
        url: webhookUrl,
        method: webhookMethod,
        queryParams: webhookQuery,
        headers: webhookHeaders,
        authType: webhookAuthType,
        authBasicUsername: webhookAuthBasicUsername,
        authBasicPassword: webhookAuthBasicPassword,
        authBearerToken: webhookAuthBearerToken,
        bodyType: webhookBodyType,
        bodyJson: webhookBodyJson
      });
      setTestResult(response.data);
      if (response.data?.success && response.data?.response) {
        try {
          const parsed = JSON.parse(response.data.response);
          if (parsed && typeof parsed === 'object') {
            const keys = getFlatKeys(parsed);
            if (onResponseKeysDiscovered) {
              onResponseKeysDiscovered(keys);
            }
          }
        } catch (e) {
          // not JSON, ignore
        }
      }
    } catch (err) {
      console.error("Test Webhook Error:", err);
      setTestResult({
        success: false,
        error: err.response?.data?.error || err.message || "Unknown error occurred"
      });
    } finally {
      setIsTesting(false);
    }
  };

  React.useEffect(() => {
    if (webhookMethod === 'GET' && activeSection === 'body') {
      setActiveSection('');
    }
  }, [webhookMethod, activeSection]);

  return (
    <div className="space-y-3">
      <div className="space-y-1.5">
        <label className="text-[11px] font-bold text-slate-600 uppercase tracking-wide flex items-center">
          Webhook URL
          <InfoTooltip content="The destination URL to send the HTTP webhook request to." />
        </label>
        <input
          type="text"
          value={webhookUrl || ''}
          onChange={(e) => setWebhookUrl(e.target.value)}
          placeholder="https://api.example.com/endpoint"
          className={inputCls}
          disabled={isLocked}
        />
      </div>
      <div className="space-y-1.5">
        <label className="text-[11px] font-bold text-slate-600 uppercase tracking-wide flex items-center">
          HTTP Method
          <InfoTooltip content="The HTTP request method (GET, POST, PUT) for the webhook trigger." />
        </label>
        <select
          value={webhookMethod || 'POST'}
          onChange={(e) => setWebhookMethod(e.target.value)}
          className={selectCls}
          disabled={isLocked}
        >
          <option value="GET">GET</option>
          <option value="POST">POST</option>
          <option value="PUT">PUT</option>
        </select>
      </div>

      {/* Advanced Parameter Selectors */}
      <div className="space-y-2">
        <label className="text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500 block">
          Webhook Configurations
        </label>
        <div className="flex flex-wrap gap-1.5">
          {[
            { id: 'query', label: 'Query' },
            { id: 'headers', label: 'Headers' },
            { id: 'auth', label: 'Auth' },
            { id: 'body', label: 'Body', disabled: webhookMethod === 'GET' }
          ].map((chip) => {
            const isActive = activeSection === chip.id;
            const isQueryActive = chip.id === 'query' && webhookQuery.length > 0;
            const isHeadersActive = chip.id === 'headers' && webhookHeaders.length > 0;
            const isAuthActive = chip.id === 'auth' && webhookAuthType !== '';
            const isBodyActive = chip.id === 'body' && webhookBodyType === 'json';
            const hasValues = isQueryActive || isHeadersActive || isAuthActive || isBodyActive;

            return (
              <button
                key={chip.id}
                type="button"
                disabled={chip.disabled}
                onClick={() => setActiveSection(isActive ? '' : chip.id)}
                className={`px-3 py-1 rounded-full text-[10px] font-bold tracking-wide border transition-all cursor-pointer flex items-center gap-1 ${
                  chip.disabled
                    ? 'opacity-40 cursor-not-allowed border-slate-200 dark:border-slate-800 text-slate-350 dark:text-slate-600'
                    : isActive
                    ? 'bg-[#714B67] border-[#714B67] text-white shadow-sm shadow-[#714B67]/20'
                    : hasValues
                    ? 'bg-rose-50 dark:bg-rose-950/20 border-rose-250 dark:border-rose-900/50 text-[#714B67]'
                    : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-650 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700'
                }`}
              >
                {chip.label}
                {hasValues && <span className="w-1 h-1 rounded-full bg-[#714B67]" />}
              </button>
            );
          })}
        </div>
      </div>

      {/* Query Params Section */}
      {activeSection === 'query' && (
        <div className="p-3 bg-slate-50/50 dark:bg-slate-800/40 border border-slate-200/60 dark:border-slate-800 rounded-xl space-y-3 animate-in slide-in-from-top-2 duration-150">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider">Query Parameters</span>
            <button
              type="button"
              disabled={isLocked}
              onClick={() => setWebhookQuery([...webhookQuery, { key: '', value: '' }])}
              className="text-[10px] font-bold text-[#714B67] hover:underline flex items-center gap-1 cursor-pointer disabled:opacity-40"
            >
              <Plus size={10} /> Add Param
            </button>
          </div>
          {webhookQuery.length === 0 ? (
            <p className="text-[10px] text-slate-400 font-semibold italic text-center py-2">No query parameters configured.</p>
          ) : (
            <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
              {webhookQuery.map((param, index) => (
                <div key={index} className="flex items-center gap-1.5">
                  <input
                    type="text"
                    placeholder="key"
                    value={param.key}
                    onChange={(e) => {
                      const updated = [...webhookQuery];
                      updated[index].key = e.target.value;
                      setWebhookQuery(updated);
                    }}
                    className={`${inputCls} !py-1 !px-2 text-xs !h-8`}
                    disabled={isLocked}
                  />
                  <input
                    type="text"
                    placeholder="value"
                    value={param.value}
                    onChange={(e) => {
                      const updated = [...webhookQuery];
                      updated[index].value = e.target.value;
                      setWebhookQuery(updated);
                    }}
                    className={`${inputCls} !py-1 !px-2 text-xs !h-8`}
                    disabled={isLocked}
                  />
                  <button
                    type="button"
                    disabled={isLocked}
                    onClick={() => setWebhookQuery(webhookQuery.filter((_, i) => i !== index))}
                    className="p-1.5 text-slate-350 hover:text-rose-500 rounded-lg disabled:opacity-40 cursor-pointer"
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Headers Section */}
      {activeSection === 'headers' && (
        <div className="p-3 bg-slate-50/50 dark:bg-slate-800/40 border border-slate-200/60 dark:border-slate-800 rounded-xl space-y-3 animate-in slide-in-from-top-2 duration-150">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider">Custom Headers</span>
            <button
              type="button"
              disabled={isLocked}
              onClick={() => setWebhookHeaders([...webhookHeaders, { key: '', value: '' }])}
              className="text-[10px] font-bold text-[#714B67] hover:underline flex items-center gap-1 cursor-pointer disabled:opacity-40"
            >
              <Plus size={10} /> Add Header
            </button>
          </div>
          {webhookHeaders.length === 0 ? (
            <p className="text-[10px] text-slate-400 font-semibold italic text-center py-2">No custom headers configured.</p>
          ) : (
            <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
              {webhookHeaders.map((header, index) => (
                <div key={index} className="flex items-center gap-1.5">
                  <input
                    type="text"
                    placeholder="Header-Name"
                    value={header.key}
                    onChange={(e) => {
                      const updated = [...webhookHeaders];
                      updated[index].key = e.target.value;
                      setWebhookHeaders(updated);
                    }}
                    className={`${inputCls} !py-1 !px-2 text-xs !h-8`}
                    disabled={isLocked}
                  />
                  <input
                    type="text"
                    placeholder="value"
                    value={header.value}
                    onChange={(e) => {
                      const updated = [...webhookHeaders];
                      updated[index].value = e.target.value;
                      setWebhookHeaders(updated);
                    }}
                    className={`${inputCls} !py-1 !px-2 text-xs !h-8`}
                    disabled={isLocked}
                  />
                  <button
                    type="button"
                    disabled={isLocked}
                    onClick={() => setWebhookHeaders(webhookHeaders.filter((_, i) => i !== index))}
                    className="p-1.5 text-slate-355 hover:text-rose-500 rounded-lg disabled:opacity-40 cursor-pointer"
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Authentication Section */}
      {activeSection === 'auth' && (
        <div className="p-3 bg-slate-50/50 dark:bg-slate-800/40 border border-slate-200/60 dark:border-slate-800 rounded-xl space-y-3 animate-in slide-in-from-top-2 duration-150">
          <span className="text-[10px] font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider block">HTTP Authentication</span>
          
          <div className="flex gap-1.5">
            {[
              { id: 'basic', label: 'Basic Auth' },
              { id: 'bearer', label: 'Bearer Token' }
            ].map((authOpt) => {
              const isAuthActive = webhookAuthType === authOpt.id;
              return (
                <button
                  key={authOpt.id}
                  type="button"
                  disabled={isLocked}
                  onClick={() => setWebhookAuthType(isAuthActive ? '' : authOpt.id)}
                  className={`px-3 py-1 rounded-lg text-[9px] font-bold border transition-all cursor-pointer ${
                    isAuthActive
                      ? 'bg-slate-900 border-slate-900 text-white dark:bg-slate-100 dark:border-slate-100 dark:text-slate-900'
                      : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-650 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-750'
                  }`}
                >
                  {authOpt.label}
                </button>
              );
            })}
          </div>

          {webhookAuthType === 'basic' && (
            <div className="space-y-2.5 pt-1">
              <div className="space-y-1">
                <label className="text-[9px] font-bold text-slate-500 uppercase tracking-wider block">Username</label>
                <input
                  type="text"
                  value={webhookAuthBasicUsername || ''}
                  onChange={(e) => setWebhookAuthBasicUsername(e.target.value)}
                  placeholder="api-user"
                  className={`${inputCls} text-xs !py-1.5`}
                  disabled={isLocked}
                />
              </div>
              <div className="space-y-1">
                <label className="text-[9px] font-bold text-slate-500 uppercase tracking-wider block">Password</label>
                <input
                  type="password"
                  value={webhookAuthBasicPassword || ''}
                  onChange={(e) => setWebhookAuthBasicPassword(e.target.value)}
                  placeholder="••••••••"
                  className={`${inputCls} text-xs !py-1.5`}
                  disabled={isLocked}
                />
              </div>
            </div>
          )}

          {webhookAuthType === 'bearer' && (
            <div className="space-y-1 pt-1">
              <label className="text-[9px] font-bold text-slate-500 uppercase tracking-wider block">Bearer Token</label>
              <input
                type="text"
                value={webhookAuthBearerToken || ''}
                onChange={(e) => setWebhookAuthBearerToken(e.target.value)}
                placeholder="eyJhbGciOi..."
                className={`${inputCls} text-xs !py-1.5`}
                disabled={isLocked}
              />
            </div>
          )}

          {webhookAuthType === '' && (
            <p className="text-[10px] text-slate-400 font-semibold italic text-center py-1">No authorization header configured.</p>
          )}
        </div>
      )}

      {/* Body Payload Section */}
      {activeSection === 'body' && webhookMethod !== 'GET' && (
        <div className="p-3 bg-slate-50/50 dark:bg-slate-800/40 border border-slate-200/60 dark:border-slate-800 rounded-xl space-y-3 animate-in slide-in-from-top-2 duration-150">
          <span className="text-[10px] font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider block">Request Body</span>
          
          <div className="flex gap-1.5">
            <button
              type="button"
              disabled={isLocked}
              onClick={() => setWebhookBodyType(webhookBodyType === 'json' ? 'default' : 'json')}
              className={`px-3 py-1 rounded-lg text-[9px] font-bold border transition-all cursor-pointer ${
                webhookBodyType === 'json'
                  ? 'bg-slate-900 border-slate-900 text-white dark:bg-slate-100 dark:border-slate-100 dark:text-slate-900'
                  : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-650 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-750'
              }`}
            >
              JSON
            </button>
          </div>

          {webhookBodyType === 'json' ? (
            <div className="space-y-1">
              <label className="text-[9px] font-bold text-slate-500 uppercase tracking-wider block font-sans">Raw JSON Payload</label>
              <textarea
                value={webhookBodyJson || ''}
                onChange={(e) => setWebhookBodyJson(e.target.value)}
                placeholder='{&#10;  "user": "{{sys_first_name}}",&#10;  "status": "active"&#10;}'
                rows={5}
                className={`${inputCls} text-xs font-mono !py-2 !h-auto leading-normal`}
                disabled={isLocked}
              />
              <p className="text-[9px] font-medium text-slate-400 dark:text-slate-500 mt-1 block">
                💡 Supports dynamic replacements using <code>{"{{variable_name}}"}</code> syntax.
              </p>
            </div>
          ) : (
            <div className="p-2.5 bg-amber-50/45 dark:bg-amber-950/10 border border-amber-250/20 dark:border-amber-900/20 rounded-xl text-amber-800 dark:text-amber-300 text-[10px] font-semibold leading-normal">
              ⚠️ By default, all active variables snapshot attributes will be serialized and transmitted as the request JSON payload.
            </div>
          )}
        </div>
      )}

      {setSaveResponseVariable && (
        <div className="space-y-1.5">
          <label className="text-[11px] font-bold text-slate-600 uppercase tracking-wide flex items-center">
            Save Response Variable
            <InfoTooltip content="Select the variable where the raw response text from the webhook will be saved." />
          </label>
          <select
            value={saveResponseVariable || ''}
            onChange={(e) => setSaveResponseVariable(e.target.value)}
            className={selectCls}
            disabled={isLocked}
          >
            <option value="">Select a variable</option>
            {allVariables.map(v => <option key={v} value={v}>{v}</option>)}
          </select>
        </div>
      )}

      {/* Test API Webhook Button & Output Panel */}
      <div className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-3">
        <button
          type="button"
          onClick={handleTestApi}
          disabled={isTesting || !webhookUrl}
          className={`w-full py-2 px-3 rounded-lg text-xs font-bold tracking-wide transition-all border flex items-center justify-center gap-1.5 cursor-pointer shadow-sm ${
            isTesting
              ? 'bg-slate-100 dark:bg-slate-800 text-slate-400 dark:text-slate-500 border-slate-200 dark:border-slate-700 cursor-not-allowed'
              : !webhookUrl
              ? 'bg-slate-55/40 dark:bg-slate-900/30 text-slate-350 dark:text-slate-600 border-slate-200 dark:border-slate-800 cursor-not-allowed'
              : 'bg-[#714B67] hover:bg-[#e04f53] text-white border-[#714B67] hover:border-[#e04f53] active:scale-[0.98]'
          }`}
        >
          {isTesting ? (
            <>
              <Loader2 size={13} className="animate-spin" />
              Testing API...
            </>
          ) : (
            <>
              <Play size={11} fill="currentColor" />
              Test API Webhook
            </>
          )}
        </button>

        {testResult && (
          <div className="p-3 bg-slate-50 dark:bg-slate-900/50 border border-slate-200 dark:border-slate-800 rounded-xl space-y-2.5 text-xs animate-in fade-in duration-200">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider block">
                Test Response
              </span>
              <button
                type="button"
                onClick={() => setTestResult(null)}
                className="text-[9px] font-bold text-[#714B67] hover:underline uppercase tracking-wide cursor-pointer"
              >
                Clear
              </button>
            </div>

            <div className="flex items-center gap-2">
              {testResult.success ? (
                <>
                  <div
                    className={`px-2 py-0.5 rounded text-[10px] font-bold border ${
                      testResult.status >= 200 && testResult.status < 300
                        ? 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/20 dark:text-emerald-400 dark:border-emerald-900/50'
                        : 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/20 dark:text-rose-400 dark:border-rose-900/50'
                    }`}
                  >
                    Status: {testResult.status} {testResult.statusText || ''}
                  </div>
                  <div className="px-2 py-0.5 rounded text-[10px] font-bold bg-slate-100 text-slate-600 border border-slate-200 dark:bg-slate-800 dark:text-slate-350 dark:border-slate-700">
                    {testResult.latency}
                  </div>
                </>
              ) : (
                <div className="px-2 py-0.5 rounded text-[10px] font-bold bg-rose-50 text-rose-700 border border-rose-200 dark:bg-rose-950/20 dark:text-rose-400 dark:border-rose-900/50 animate-pulse">
                  Connection Failed
                </div>
              )}
            </div>

            <div className="space-y-1">
              <div className="text-[10px] font-bold text-slate-500 dark:text-slate-400">Response Body:</div>
              <pre className="p-2.5 rounded-lg bg-slate-950 text-slate-250 text-[10px] font-mono leading-normal max-h-36 overflow-y-auto border border-slate-900 break-all whitespace-pre-wrap">
                {(() => {
                  if (!testResult.success) {
                    return `Error: ${testResult.error || 'Network error occurred during test'}`;
                  }
                  if (!testResult.response) {
                    return 'Empty response body';
                  }
                  try {
                    const parsed = JSON.parse(testResult.response);
                    return JSON.stringify(parsed, null, 2);
                  } catch (err) {
                    return testResult.response;
                  }
                })()}
              </pre>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
