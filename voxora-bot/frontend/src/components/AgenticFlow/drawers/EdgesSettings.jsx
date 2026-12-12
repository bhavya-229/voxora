import React, { useState } from 'react';
import { SidebarCard, SidebarCardHeader } from '../common/SidebarCard';
import { selectCls, inputCls } from '../common/constants';
import { Plus, X } from 'lucide-react';
import InfoTooltip from '../common/InfoTooltip';

export default function EdgesSettings({
  drawerEdges,
  setDrawerEdges,
  isLocked,
  isConditionNode,
  isActionNode,
  drawerUseAI,
  allVariables,
  drawerResponseKeys = [],
  drawerSaveResponseVariable,
  drawerWebhookUrl
}) {
  const [isOpen, setIsOpen] = useState(true);
  
  return (
    <SidebarCard>
      <SidebarCardHeader title="Edges" isOpen={isOpen} onClick={() => setIsOpen(!isOpen)} />
      {isOpen && (
      <div className="p-3.5 space-y-3">
        {drawerEdges.map((edge, index) => (
          <div key={edge.id || index} className="p-3 border border-slate-200/60 dark:border-slate-800 rounded-xl bg-slate-50/50 dark:bg-slate-900/30 space-y-2.5">
            <div className="flex items-center justify-between">
              <p className="text-xs font-bold text-slate-800 dark:text-slate-200 font-sans">Edge {index + 1}</p>
              <button 
                onClick={() => {
                  if(!isLocked) setDrawerEdges(drawerEdges.filter((_, i) => i !== index));
                }} 
                className="text-[#714B67] hover:text-red-700 disabled:opacity-50"
                disabled={isLocked}
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
            
            {(isConditionNode || isActionNode) && !drawerUseAI ? (
              <div className="space-y-2">
                <div className="space-y-1">
                  <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider flex items-center">
                    Variable
                    <InfoTooltip content="Select a variable to evaluate for this transition branch." />
                  </label>
                  <select
                    value={edge.variable || ''}
                    onChange={(e) => {
                      const newEdges = [...drawerEdges];
                      const variable = e.target.value;
                      newEdges[index].variable = variable;
                      const propPath = newEdges[index].propertyPath || '';
                      const fullPath = propPath ? `${variable}.${propPath}` : variable;
                      newEdges[index].condition = `${fullPath} ${newEdges[index].operator || '=='} ${newEdges[index].value || ''}`;
                      setDrawerEdges(newEdges);
                    }}
                    className={selectCls}
                    disabled={isLocked}
                  >
                    <option value="">Select variable</option>
                    {allVariables.map(v => <option key={v} value={v}>{v}</option>)}
                  </select>
                </div>
                {edge.variable && (
                  <div className="space-y-1 animate-in slide-in-from-top-1 duration-100">
                    <label className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider flex items-center">
                      JSON Property Path {isActionNode && drawerWebhookUrl && drawerResponseKeys.length > 0 && edge.variable === drawerSaveResponseVariable ? '(Detected)' : '(Optional)'}
                      <InfoTooltip content="If the variable is a JSON object, specify the path to evaluate (e.g. status, or data.user.id)" />
                    </label>
                    {isActionNode && drawerWebhookUrl && drawerResponseKeys.length > 0 && edge.variable === drawerSaveResponseVariable ? (
                      <div className="space-y-1">
                        <select
                          value={edge.propertyPath || ''}
                          onChange={(e) => {
                            const newEdges = [...drawerEdges];
                            const propPath = e.target.value;
                            newEdges[index].propertyPath = propPath;
                            const variable = newEdges[index].variable || '';
                            const fullPath = propPath ? `${variable}.${propPath}` : variable;
                            newEdges[index].condition = `${fullPath} ${newEdges[index].operator || '=='} ${newEdges[index].value || ''}`;
                            setDrawerEdges(newEdges);
                          }}
                          className={selectCls}
                          disabled={isLocked}
                        >
                          <option value="">Select parameter...</option>
                          {drawerResponseKeys.map(k => (
                            <option key={k} value={k}>{k}</option>
                          ))}
                        </select>
                      </div>
                    ) : (
                      <input 
                        type="text" 
                        placeholder="e.g. status, or data.id" 
                        value={edge.propertyPath || ''}
                        onChange={(e) => {
                          const newEdges = [...drawerEdges];
                          const propPath = e.target.value;
                          newEdges[index].propertyPath = propPath;
                          const variable = newEdges[index].variable || '';
                          const fullPath = propPath ? `${variable}.${propPath}` : variable;
                          newEdges[index].condition = `${fullPath} ${newEdges[index].operator || '=='} ${newEdges[index].value || ''}`;
                          setDrawerEdges(newEdges);
                        }}
                        className={`${inputCls} bg-white dark:bg-slate-900`} 
                        disabled={isLocked}
                      />
                    )}
                  </div>
                )}

                <div className="space-y-1">
                  <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider flex items-center">
                    Operator
                    <InfoTooltip content="Comparison operator to compare the variable value." />
                  </label>
                  <select
                    value={edge.operator || '=='}
                    onChange={(e) => {
                      const newEdges = [...drawerEdges];
                      const operator = e.target.value;
                      newEdges[index].operator = operator;
                      const variable = newEdges[index].variable || '';
                      const propPath = newEdges[index].propertyPath || '';
                      const fullPath = propPath ? `${variable}.${propPath}` : variable;
                      newEdges[index].condition = `${fullPath} ${operator} ${newEdges[index].value || ''}`;
                      setDrawerEdges(newEdges);
                    }}
                    className={selectCls}
                    disabled={isLocked}
                  >
                    <option value="==">== (equals)</option>
                    <option value="!=">!= (not equals)</option>
                    <option value="contains">contains</option>
                    <option value=">">&gt; (greater) </option>
                    <option value="&lt;">&lt; (less) </option>
                    <option value="else">else (fallback) </option>
                  </select>
                </div>
                {edge.operator !== 'else' && (
                  <div className="space-y-1">
                    <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider flex items-center">
                      Value
                      <InfoTooltip content="The value to compare the variable against." />
                    </label>
                    <input 
                      type="text" 
                      placeholder="Comparison value" 
                      value={edge.value || ''}
                      onChange={(e) => {
                        const newEdges = [...drawerEdges];
                        const val = e.target.value;
                        newEdges[index].value = val;
                        const variable = newEdges[index].variable || '';
                        const propPath = newEdges[index].propertyPath || '';
                        const fullPath = propPath ? `${variable}.${propPath}` : variable;
                        newEdges[index].condition = `${fullPath} ${newEdges[index].operator || '=='} ${val}`;
                        setDrawerEdges(newEdges);
                      }}
                      className={`${inputCls} bg-white dark:bg-slate-900`} 
                      disabled={isLocked}
                    />
                  </div>
                )}
              </div>

            ) : (
              <div className="space-y-1">
                <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider flex items-center">
                  Condition
                  <InfoTooltip content="AI transition rules. E.g. 'user is happy' or 'always proceed'." />
                </label>
                <input 
                  type="text" 
                  placeholder="Describe transition conditions" 
                  value={edge.condition || ''}
                  onChange={(e) => {
                    const newEdges = [...drawerEdges];
                    newEdges[index].condition = e.target.value;
                    setDrawerEdges(newEdges);
                  }}
                  className={`${inputCls} bg-white dark:bg-slate-900`} 
                  disabled={isLocked}
                />
              </div>
            )}

            <div className="space-y-1">
              <label className="text-[10px] font-bold text-slate-405 uppercase tracking-wider flex items-center text-slate-400">
                Target Node
                <InfoTooltip content="The ID of the target node this transition connects to." />
              </label>
              <input 
                type="text" 
                placeholder="Target Node ID" 
                value={edge.target || ''}
                onChange={(e) => {
                  const newEdges = [...drawerEdges];
                  newEdges[index].target = e.target.value;
                  setDrawerEdges(newEdges);
                }}
                className={`${inputCls} bg-white dark:bg-slate-900`} 
                disabled={isLocked}
              />
            </div>
          </div>
        ))}
        <button 
          onClick={() => setDrawerEdges([...drawerEdges, { id: `edge_${Date.now()}`, condition: '', target: '' }])}
          disabled={isLocked}
          className="w-full py-2 bg-slate-100 hover:bg-slate-200 text-slate-600 dark:bg-slate-900 dark:hover:bg-slate-800 dark:text-slate-300 dark:border dark:border-slate-850 text-xs font-bold rounded-lg transition-colors flex items-center justify-center gap-1.5 disabled:opacity-50 disabled:cursor-not-allowed font-sans"
        >
          <Plus className="w-3.5 h-3.5" />
          Add Edge
        </button>
      </div>
      )}
    </SidebarCard>
  );
}
