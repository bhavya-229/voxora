import { showAlert, showSuccess, showError, showWarning, showConfirm } from '../../../utils/alertHelper';
import React, { useState } from 'react';
import { SidebarCard, SidebarCardHeader } from '../common/SidebarCard';
import Toggle from '../common/Toggle';
import { selectCls, inputCls } from '../common/constants';
import InfoTooltip from '../common/InfoTooltip';
import { Plus, Trash2, Play, Loader2 } from 'lucide-react';
import API from '../../../utils/apiClient';
import WebhookConfigPanel from '../../common/WebhookConfigPanel';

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

export default function ApiNodeConfig({
  drawerActionType,
  setDrawerActionType,
  drawerEndMessage,
  setDrawerEndMessage,
  drawerTargetPoolId,
  setDrawerTargetPoolId,
  agentPools,
  drawerWebhookUrl,
  setDrawerWebhookUrl,
  drawerWebhookMethod,
  setDrawerWebhookMethod,
  drawerSaveResponseVariable,
  setDrawerSaveResponseVariable,
  drawerEmailRecipient,
  setDrawerEmailRecipient,
  drawerEmailSubject,
  setDrawerEmailSubject,
  drawerEmailBody,
  setDrawerEmailBody,
  allVariables,
  drawerGlobalNode,
  setDrawerGlobalNode,
  isLocked,
  drawerTransferReason,
  setDrawerTransferReason,
  drawerWebhookQuery = [],
  setDrawerWebhookQuery,
  drawerWebhookHeaders = [],
  setDrawerWebhookHeaders,
  drawerWebhookAuthType = '',
  setDrawerWebhookAuthType,
  drawerWebhookAuthBasicUsername = '',
  setDrawerWebhookAuthBasicUsername,
  drawerWebhookAuthBasicPassword = '',
  setDrawerWebhookAuthBasicPassword,
  drawerWebhookAuthBearerToken = '',
  setDrawerWebhookAuthBearerToken,
  drawerWebhookBodyType = 'default',
  setDrawerWebhookBodyType,
  drawerWebhookBodyJson = '',
  setDrawerWebhookBodyJson,
  drawerResponseKeys = [],
  setDrawerResponseKeys
}) {
  const [activeSection, setActiveSection] = useState(''); // 'query' | 'headers' | 'auth' | 'body'
  const [isTesting, setIsTesting] = useState(false);
  const [testResult, setTestResult] = useState(null);

  const handleTestApi = async () => {
    if (!drawerWebhookUrl) {
      showAlert("Please configure a Webhook URL first.");
      return;
    }
    setIsTesting(true);
    setTestResult(null);
    try {
      const response = await API.post('/agents/test-webhook', {
        url: drawerWebhookUrl,
        method: drawerWebhookMethod,
        queryParams: drawerWebhookQuery,
        headers: drawerWebhookHeaders,
        authType: drawerWebhookAuthType,
        authBasicUsername: drawerWebhookAuthBasicUsername,
        authBasicPassword: drawerWebhookAuthBasicPassword,
        authBearerToken: drawerWebhookAuthBearerToken,
        bodyType: drawerWebhookBodyType,
        bodyJson: drawerWebhookBodyJson
      });
      setTestResult(response.data);
      if (response.data?.success && response.data?.response) {
        try {
          const parsed = JSON.parse(response.data.response);
          if (parsed && typeof parsed === 'object') {
            const keys = getFlatKeys(parsed);
            if (setDrawerResponseKeys) {
              setDrawerResponseKeys(keys);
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


  // If method changes to GET, reset active section if it was 'body'
  React.useEffect(() => {
    if (drawerWebhookMethod === 'GET' && activeSection === 'body') {
      setActiveSection('');
    }
  }, [drawerWebhookMethod, activeSection]);

  const [isOpen, setIsOpen] = React.useState(true);

  return (
    <SidebarCard>
      <SidebarCardHeader title="Node Settings" isOpen={isOpen} onClick={() => setIsOpen(!isOpen)} />
      {isOpen && (
      <div className="p-3.5 space-y-4">
        <div className="space-y-1.5">
          <label className="text-[11px] font-bold text-slate-600 uppercase tracking-wide flex items-center">
            Action Type <span className="text-[#714B67] mr-1">*</span>
            <InfoTooltip content="Select the action to perform (e.g., Transfer to pool, Webhook/API trigger)." />
          </label>
          <select value={drawerActionType} onChange={(e) => setDrawerActionType(e.target.value)} className={selectCls} disabled={isLocked}>
            <option value="Transfer">Transfer</option>
            <option value="Webhook">API / Webhook</option>
            <option value="Hangup">Hangup</option>
          </select>
        </div>

        {/* Hangup Settings */}
        {drawerActionType === 'Hangup' && (
          <div className="space-y-3">
            <div className="space-y-1.5">
              <label className="text-[11px] font-bold text-slate-600 uppercase tracking-wide flex items-center">
                End Message
                <InfoTooltip content="Specify a message to play/send to the user before ending the call." />
              </label>
              <textarea
                value={drawerEndMessage || ''}
                onChange={(e) => setDrawerEndMessage(e.target.value)}
                placeholder="e.g., Thank you for calling. Goodbye!"
                className={inputCls}
                rows={3}
                disabled={isLocked}
              />
            </div>
          </div>
        )}



        {/* Transfer / Agent Settings */}
        {(drawerActionType === 'Transfer' || drawerActionType === 'Agent') && (
          <div className="space-y-3">
            <div className="space-y-1.5">
              <label className="text-[11px] font-bold text-slate-600 uppercase tracking-wide flex items-center">
                Target Pool
                <InfoTooltip content="Select the agent pool/group to transfer this conversation to." />
              </label>
              <select
                value={drawerTargetPoolId}
                onChange={(e) => setDrawerTargetPoolId(e.target.value)}
                className={selectCls}
                disabled={isLocked}
              >
                <option value="">Select a pool</option>
                {agentPools.map(pool => (
                  <option key={pool.id} value={pool.id}>{pool.name}</option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <label className="text-[11px] font-bold text-slate-600 uppercase tracking-wide flex items-center">
                Transfer Context Notes / Reason (Optional)
              </label>
              <input
                type="text"
                value={drawerTransferReason || ''}
                onChange={(e) => setDrawerTransferReason(e.target.value)}
                placeholder="e.g., Escalation to tier-2 support pool"
                className={inputCls}
                disabled={isLocked}
              />
            </div>
          </div>
        )}

        {/* Webhook / API Trigger Settings */}
        {(drawerActionType === 'Webhook' || drawerActionType === 'API Trigger' || drawerActionType === 'Webhook / API Trigger') && (
          <WebhookConfigPanel
            webhookUrl={drawerWebhookUrl}
            setWebhookUrl={setDrawerWebhookUrl}
            webhookMethod={drawerWebhookMethod}
            setWebhookMethod={setDrawerWebhookMethod}
            webhookQuery={drawerWebhookQuery}
            setWebhookQuery={setDrawerWebhookQuery}
            webhookHeaders={drawerWebhookHeaders}
            setWebhookHeaders={setDrawerWebhookHeaders}
            webhookAuthType={drawerWebhookAuthType}
            setWebhookAuthType={setDrawerWebhookAuthType}
            webhookAuthBasicUsername={drawerWebhookAuthBasicUsername}
            setWebhookAuthBasicUsername={setDrawerWebhookAuthBasicUsername}
            webhookAuthBasicPassword={drawerWebhookAuthBasicPassword}
            setWebhookAuthBasicPassword={setDrawerWebhookAuthBasicPassword}
            webhookAuthBearerToken={drawerWebhookAuthBearerToken}
            setWebhookAuthBearerToken={setDrawerWebhookAuthBearerToken}
            webhookBodyType={drawerWebhookBodyType}
            setWebhookBodyType={setDrawerWebhookBodyType}
            webhookBodyJson={drawerWebhookBodyJson}
            setWebhookBodyJson={setDrawerWebhookBodyJson}
            saveResponseVariable={drawerSaveResponseVariable}
            setSaveResponseVariable={setDrawerSaveResponseVariable}
            allVariables={allVariables}
            isLocked={isLocked}
            onResponseKeysDiscovered={setDrawerResponseKeys}
          />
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
