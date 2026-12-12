import React from 'react';

export default function VariableSelect({ value, onChange, variablesList, onAddVariable, placeholder }) {
  return (
    <select
      className="w-full text-xs font-bold text-green-600 border border-gray-200 rounded-lg px-3 py-2 outline-none focus:border-[#714B67] bg-white"
      value={value || ''}
      onChange={e => {
        if (e.target.value === '__add_custom__') {
          const newVar = window.prompt("Enter custom variable name (no spaces):");
          if (newVar && newVar.trim()) {
            const cleanVar = newVar.trim().replace(/\s+/g, '_');
            onAddVariable(cleanVar);
            onChange(cleanVar);
          }
        } else {
          onChange(e.target.value);
        }
      }}
    >
      <option value="" className="text-gray-500 font-normal">{placeholder || 'Select Variable...'}</option>
      {variablesList.map(v => <option key={v} value={v}>{`{{ ${v} }}`}</option>)}
      <option value="__add_custom__" className="font-bold text-[#714B67]">+ Create Custom Variable</option>
    </select>
  );
}
