import React from 'react';
import VariableSelect from '../VariableSelect';

export default function GenericForm({ data, onChange, fields, variablesList, onAddVariable, allFlowNames }) {
  return (
    <div className="p-4 space-y-3">
      {fields.map(f => (
        <div key={f.key}>
          <label className="text-[10px] font-bold text-gray-500 uppercase tracking-wide mb-1 block">{f.label}</label>
          {f.type === 'select' ? (
            <select
              className="w-full text-xs border border-gray-200 rounded-lg px-3 py-2 bg-white outline-none"
              value={data[f.key] || ''}
              onChange={e => onChange({ ...data, [f.key]: e.target.value })}
            >
              <option value="">Choose...</option>
              {f.options.map(o => (
                <option key={o} value={o}>
                  {o}
                </option>
              ))}
            </select>
          ) : f.type === 'variable_select' ? (
            <VariableSelect
              value={data[f.key]}
              onChange={val => onChange({ ...data, [f.key]: val })}
              variablesList={variablesList}
              onAddVariable={onAddVariable}
            />
          ) : (
            <input
              type="text"
              className="w-full text-xs border border-gray-200 rounded-lg px-3 py-2 outline-none"
              placeholder={f.placeholder || ''}
              value={data[f.key] || ''}
              onChange={e => onChange({ ...data, [f.key]: e.target.value })}
            />
          )}
        </div>
      ))}
    </div>
  );
}
