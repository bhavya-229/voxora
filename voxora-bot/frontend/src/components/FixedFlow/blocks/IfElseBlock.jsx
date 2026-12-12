import React from 'react';
import { X } from 'lucide-react';
import VariableSelect from '../VariableSelect';
import { OPERATORS } from '../constants';

export default function IfElseBlock({ data, onChange, variablesList, onAddVariable, allFlowNames }) {
  const conditions = data.conditions || [{ 
    variableName: data.variableName || '', 
    operator: data.operator || '==', 
    value: data.value || '' 
  }];
  const matchType = data.matchType || 'AND';

  const updateCondition = (index, key, val) => {
    const newConds = [...conditions];
    newConds[index] = { ...newConds[index], [key]: val };
    onChange({ ...data, conditions: newConds });
  };

  const addCondition = () => {
    onChange({ ...data, conditions: [...conditions, { variableName: '', operator: '==', value: '' }] });
  };

  const removeCondition = (index) => {
    onChange({ ...data, conditions: conditions.filter((_, i) => i !== index) });
  };

  return (
    <div className="p-4 space-y-4">
      {conditions.map((cond, i) => (
        <div key={i} className="relative border border-slate-200 p-3 rounded-lg bg-slate-50 space-y-2">
          {i > 0 && (
            <div className="absolute -top-3 left-1/2 -translate-x-1/2 bg-white px-2 rounded-full border border-slate-200 shadow-sm">
              <select
                className="text-[10px] font-bold text-[#E8446A] uppercase outline-none bg-transparent cursor-pointer"
                value={matchType}
                onChange={e => onChange({ ...data, matchType: e.target.value })}
              >
                <option value="AND">AND</option>
                <option value="OR">OR</option>
              </select>
            </div>
          )}
          
          <div className="grid grid-cols-[1fr_auto] gap-2">
            <div>
              <label className="text-[10px] font-bold text-gray-500 uppercase mb-1 block">Variable</label>
              <VariableSelect
                value={cond.variableName}
                onChange={val => updateCondition(i, 'variableName', val)}
                variablesList={variablesList}
                onAddVariable={onAddVariable}
              />
            </div>
            <div>
               <label className="text-[10px] font-bold text-gray-500 uppercase mb-1 block">Operator</label>
               <select
                 className="w-24 text-xs font-mono font-bold text-center border border-gray-200 rounded-lg px-2 py-2 outline-none bg-white focus:border-[#E8446A]"
                 value={cond.operator || '=='}
                 onChange={e => updateCondition(i, 'operator', e.target.value)}
               >
                 {OPERATORS.map(o => <option key={o} value={o}>{o}</option>)}
               </select>
            </div>
          </div>
          
          <div>
            <label className="text-[10px] font-bold text-gray-500 uppercase mb-1 block">Value to match</label>
            <div className="flex gap-2">
                <input
                  className="w-full text-sm border border-gray-200 rounded-lg px-3 py-2 outline-none focus:border-[#E8446A]"
                  placeholder="Value..."
                  value={cond.value || ''}
                  onChange={e => updateCondition(i, 'value', e.target.value)}
                />
                {conditions.length > 1 && (
                  <button
                    onClick={() => removeCondition(i)}
                    className="px-3 border border-gray-200 bg-white rounded-lg text-gray-400 hover:text-[#714B67] hover:border-[#714B67]/30 transition-colors shadow-sm"
                  >
                    <X size={16}/>
                  </button>
                )}
            </div>
          </div>
        </div>
      ))}
      
      <button
        onClick={addCondition}
        className="w-full py-2 bg-slate-800 text-white text-[11px] font-bold rounded-lg hover:bg-slate-700 transition-colors shadow-sm"
      >
        + Add Condition
      </button>
      
      <div className="pt-3 border-t border-slate-200">
        <label className="text-[10px] font-bold text-gray-500 uppercase mb-1 block">Jump To Target Flow (If Condition Met)</label>
        <select
          className="w-full text-sm font-semibold border border-gray-200 rounded-lg px-3 py-2 outline-none bg-white focus:border-[#E8446A]"
          value={data.targetFlowName || ''}
          onChange={e => onChange({ ...data, targetFlowName: e.target.value })}
        >
          <option value="">Select target flow...</option>
          {(allFlowNames || []).map(f => <option key={f} value={f}>{f}</option>)}
        </select>
      </div>
    </div>
  );
}
