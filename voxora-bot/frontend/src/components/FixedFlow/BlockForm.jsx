import React from 'react';
import TextBlock from './blocks/TextBlock';
import QuickReplyBlock from './blocks/QuickReplyBlock';
import PauseBlock from './blocks/PauseBlock';
import UserInputBlock from './blocks/UserInputBlock';
import ImageBlock from './blocks/ImageBlock';
import GalleryBlock from './blocks/GalleryBlock';
import JsonApiBlock from './blocks/JsonApiBlock';
import GenericForm from './blocks/GenericForm';
import IfElseBlock from './blocks/IfElseBlock';
import VariableSelect from './VariableSelect';

export default function BlockForm({
  type,
  data,
  onChange,
  allFlowNames,
  variablesList,
  onAddVariable,
  customRegexList,
  setCustomRegexList,
  multiAgents = [],
  agentPools = [],
  agentMAgents = [],
  snippets = [],
  snippetsList = [],
  promptsList = [],
  intentGroupsList = [],
  groups = [],
}) {
  const p = { data: data || {}, onChange, variablesList, onAddVariable, allFlowNames, snippets, snippetsList, promptsList, groups };

  try {
    switch (type) {
      case 'text':
        return <TextBlock {...p} />;
      case 'quick_reply':
        return <QuickReplyBlock {...p} />;
      case 'pause':
        return <PauseBlock {...p} />;
      case 'user_input':
        return <UserInputBlock {...p} customRegexList={customRegexList} setCustomRegexList={setCustomRegexList} intentGroupsList={intentGroupsList} />;
      case 'image':
        return <ImageBlock {...p} />;
      case 'gallery':
        return <GalleryBlock {...p} />;
      case 'json_api':
        return <JsonApiBlock {...p} />;
      case 'variable':
        return (
          <GenericForm
            {...p}
            fields={[
              { label: 'Var Name', key: 'varName', type: 'variable_select' },
              { label: 'Value (Math Supported)', key: 'val', type: 'text', placeholder: '{{days}} * {{price}}' },
            ]}
          />
        );
      case 'if_else':
        return <IfElseBlock {...p} />;
      case 'call_action':
        return (
          <div className="p-4 flex flex-col gap-2 text-left">
            <span className="text-xs font-bold text-slate-700">Telephony Coming Soon</span>
            <span className="text-[10px] text-slate-500 leading-relaxed">This node will allow you to transfer or hang up SIP calls. It will be enabled in a future update.</span>
          </div>
        );
      case 'flow_point': {
        const selectedFlowName = data.targetFlowName || '';
        const targetFlow = groups?.flatMap(g => g.flows).find(f => f.name === selectedFlowName);
        let stepOptions = [];
        if (targetFlow) {
          let targetSteps = [];
          try {
            targetSteps = typeof targetFlow.steps === 'string' ? JSON.parse(targetFlow.steps) : (targetFlow.steps || []);
          } catch(e) {
            targetSteps = [];
          }
          stepOptions = targetSteps.map((s, idx) => {
            let label = `Step ${idx + 1} (${s.type || 'text'})`;
            const sd = s.data || {};
            if (s.type === 'text' && sd.text) {
              const preview = sd.text.length > 25 ? sd.text.slice(0, 25) + '...' : sd.text;
              label += `: "${preview}"`;
            } else if ((s.type === 'quick_reply' || s.type === 'user_input') && sd.question) {
              const preview = sd.question.length > 25 ? sd.question.slice(0, 25) + '...' : sd.question;
              label += `: "${preview}"`;
            }
            return { value: idx, label };
          });
        }

        return (
          <div className="p-4 space-y-3">
            <div>
              <label className="text-[10px] font-bold text-gray-500 uppercase tracking-wide mb-1 block">Target Flow</label>
              <select
                className="w-full text-sm border border-gray-200 rounded-lg px-3 py-2 outline-none bg-white"
                value={data.targetFlowName || ''}
                onChange={e => {
                  onChange({ ...data, targetFlowName: e.target.value, targetStepIndex: 0 });
                }}
              >
                <option value="">-- Select a Flow --</option>
                {allFlowNames.map(name => (
                  <option key={name} value={name}>{name}</option>
                ))}
              </select>
            </div>
            {selectedFlowName && (
              <div>
                <label className="text-[10px] font-bold text-gray-500 uppercase tracking-wide mb-1 block">Target Step (Optional)</label>
                <select
                  className="w-full text-sm border border-gray-200 rounded-lg px-3 py-2 outline-none bg-white"
                  value={typeof data.targetStepIndex !== 'undefined' ? data.targetStepIndex : ''}
                  onChange={e => {
                    const val = e.target.value;
                    onChange({ ...data, targetStepIndex: val === '' ? 0 : parseInt(val) });
                  }}
                >
                  <option value="">-- Start from Beginning (Step 1) --</option>
                  {stepOptions.map(opt => (
                    <option key={opt.value} value={opt.value}>{opt.label}</option>
                  ))}
                </select>
              </div>
            )}
          </div>
        );
      }
      case 'agent':
        return (
          <GenericForm
            {...p}
            fields={[
              {
                label: 'Target Agent',
                key: 'agentName',
                type: 'select',
                options: agentMAgents.map(a => a.name),
              },
            ]}
          />
        );
      case 'transfer_to_agent':
        return (
          <div className="p-4 space-y-3">
            <label className="text-[10px] font-bold text-gray-500 uppercase tracking-wide mb-1 block">Select Target Agent/Pool Node</label>
            <select
              className="w-full text-sm border border-gray-200 rounded-lg px-3 py-2 outline-none bg-white"
              value={data.agentPoolId || ''}
              onChange={e => onChange({ ...data, agentPoolId: e.target.value })}
            >
              <option value="">-- Select an Agent Pool Node --</option>
              {agentPools.map(pool => (
                <option key={pool.id} value={pool.id}>
                  {pool.name}
                </option>
              ))}
            </select>
            <div>
              <label className="text-[10px] font-bold text-gray-500 uppercase tracking-wide mb-1 block">
                Transfer Context Notes / Reason (Optional)
              </label>
              <input
                type="text"
                value={data.reason || ''}
                onChange={e => onChange({ ...data, reason: e.target.value })}
                placeholder="e.g., Escalation to tier-2 support pool"
                className="w-full text-sm border border-gray-200 rounded-lg px-3 py-2 outline-none"
              />
            </div>
          </div>
        );
      case 'llm_prompt': {
        const safe = data || {};
        const pList = promptsList || [];
        return (
          <div className="p-4 space-y-4">
            <div>
              <label className="text-[10px] font-bold text-gray-500 uppercase tracking-wide mb-1 block">Select Prompt Template</label>
              <select
                className="w-full text-sm border border-gray-200 rounded-lg px-3 py-2 outline-none bg-white focus:border-[#714B67]"
                value={safe.promptTemplateId || ''}
                onChange={e => onChange({ ...data, promptTemplateId: e.target.value })}
              >
                <option value="">-- Choose a Prompt Template --</option>
                {pList.map(pt => (
                  <option key={pt.id} value={pt.id}>
                    {pt.name}
                  </option>
                ))}
              </select>
            </div>
            {safe.promptTemplateId && (
              <div className="text-xs text-slate-400 bg-slate-50 p-2 rounded">
                Settings (model, temp, etc.) will be fetched from the selected template.
              </div>
            )}
            <div className="flex items-center mt-3">
              <input
                type="checkbox"
                className="mr-2 h-4 w-4 text-[#714B67] rounded border-gray-300 focus:ring-[#714B67]"
                checked={safe.enableKnowledgeBase || false}
                onChange={e => onChange({ ...data, enableKnowledgeBase: e.target.checked })}
                id="kb-toggle"
              />
              <label htmlFor="kb-toggle" className="text-sm text-gray-700 font-medium">
                Query Knowledge Base (Qdrant)
              </label>
            </div>
            <div className="flex items-center mt-3">
              <input
                type="checkbox"
                className="mr-2 h-4 w-4 text-[#714B67] rounded border-gray-300 focus:ring-[#714B67]"
                checked={safe.showUser !== false}
                onChange={e => onChange({ ...data, showUser: e.target.checked })}
                id="show-user-toggle"
              />
              <label htmlFor="show-user-toggle" className="text-sm text-gray-700 font-medium">
                Show Response to User
              </label>
            </div>
            <div className="pt-2">
              <label className="text-[10px] font-bold text-gray-500 uppercase tracking-wide mb-1 block">Save Response To Variable (Optional)</label>
              <VariableSelect
                value={safe.saveVariable || ''}
                onChange={val => onChange({ ...data, saveVariable: val })}
                variablesList={variablesList}
                onAddVariable={onAddVariable}
                placeholder="Select or create a variable"
              />
            </div>
          </div>
        );
      }
      case 'snippet': {
        const snippetList = snippetsList || [];
        return (
          <div className="p-4 space-y-4">
            <div>
              <label className="text-[10px] font-bold text-gray-500 uppercase tracking-wide mb-1 block">Select Snippet to Execute</label>
              <select
                className="w-full text-sm border border-gray-200 rounded-lg px-3 py-2 outline-none bg-white"
                value={data.snippetId || ''}
                onChange={e => onChange({ ...data, snippetId: e.target.value })}
              >
                <option value="">-- Choose a Snippet --</option>
                {snippetList.map(s => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>
          </div>
        );
      }
      case 'end_conversation':
        return (
          <GenericForm
            {...p}
            fields={[
              { label: 'Final Farewell Message', key: 'farewellMessage', type: 'text', placeholder: 'e.g. Thanks for chatting with us! Goodbye.' },
            ]}
          />
        );
      default:
        return <div className="p-4 text-xs text-gray-400">Settings available.</div>;
    }
  } catch (err) {
    console.error('BlockForm error for type:', type, err);
    return <div className="p-4 text-[#714B67]">Error rendering step configuration.</div>;
  }
}
