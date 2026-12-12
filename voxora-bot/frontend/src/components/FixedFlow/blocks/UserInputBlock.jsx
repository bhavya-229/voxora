import React from 'react';
import VariableSelect from '../VariableSelect';
import { VALIDATION_OPTS } from '../constants';

export default function UserInputBlock({ data, onChange, variablesList, onAddVariable, customRegexList, setCustomRegexList, intentGroupsList }) {
  return (
    <div className="p-4 space-y-3">
      <label className="text-[10px] font-bold text-gray-500 uppercase tracking-wide mb-1 block">Question</label>
      <input
        className="w-full text-sm border border-gray-200 rounded-lg px-3 py-2 outline-none focus:border-[#714B67]"
        value={data.question || ''}
        onChange={e => onChange({ ...data, question: e.target.value })}
        placeholder="Ask something..."
      />
      <div className="grid grid-cols-2 gap-2">
        <select
          className="w-full text-sm border border-gray-200 rounded-lg px-3 py-2 outline-none bg-white"
          value={data.validation || ''}
          onChange={e => onChange({ ...data, validation: e.target.value })}
        >
          <option value="" disabled>Select Regex Validator...</option>
          {VALIDATION_OPTS.map(o => (
            <option key={o} value={o}>
              {o}
            </option>
          ))}
          {customRegexList.map(c => (
            <option key={c.name} value={`custom_${c.name}`}>
              Custom: {c.name}
            </option>
          ))}
        </select>
        <VariableSelect
          value={data.saveToAttribute}
          onChange={val => onChange({ ...data, saveToAttribute: val })}
          variablesList={variablesList}
          onAddVariable={onAddVariable}
          placeholder="Save to..."
        />
      </div>

      <div className="flex items-center gap-2 mt-2">
        <input type="checkbox" id="useAIPipeline" className="w-3.5 h-3.5 text-[#E8446A] rounded border-slate-300 focus:ring-[#E8446A]" checked={data.useAIPipeline || false} onChange={e => onChange({ ...data, useAIPipeline: e.target.checked })} />
        <label htmlFor="useAIPipeline" className="text-xs font-bold text-slate-600 cursor-pointer">Use AI Execution Pipeline</label>
      </div>

      {data.useAIPipeline && (
        <div className="mt-2">
          <label className="text-[10px] font-bold text-gray-500 uppercase tracking-wide mb-1 block">Intent Group (Optional)</label>
          <select className="w-full text-xs border border-gray-200 rounded px-2 py-1.5 outline-none bg-white focus:border-[#714B67]" value={data.intentGroupId || ''} onChange={e => onChange({ ...data, intentGroupId: e.target.value })}>
            <option value="">All Intents</option>
            {(intentGroupsList || []).map(g => <option key={g.id} value={g.id}>{g.name}</option>)}
          </select>
        </div>
      )}

      {data.validation === 'custom' && (
        <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg space-y-2 mt-2">
          <input
            className="w-full text-xs font-bold border border-gray-200 rounded px-2 py-1.5 outline-none focus:border-[#714B67]"
            placeholder="Name your regex (e.g. BookingID)"
            value={data.customRegexName || ''}
            onChange={e => onChange({ ...data, customRegexName: e.target.value })}
          />
          <input
            className="w-full text-xs font-mono border border-gray-200 rounded px-2 py-1.5 outline-none focus:border-[#714B67]"
            placeholder="Regex: ^[A-Z]{3}-\d{4}$"
            value={data.customRegex || ''}
            onChange={e => onChange({ ...data, customRegex: e.target.value })}
          />
          <button
            onClick={() => {
              if (data.customRegexName && data.customRegex) {
                setCustomRegexList([
                  ...customRegexList.filter(c => c.name !== data.customRegexName),
                  { name: data.customRegexName, regex: data.customRegex },
                ]);
                onChange({ ...data, validation: `custom_${data.customRegexName}` });
              }
            }}
            className="w-full py-1.5 bg-[#714B67] text-white text-[10px] font-bold rounded hover:bg-[#56354e] transition-colors"
          >
            Save Custom Validator to Memory
          </button>
        </div>
      )}
      <label className="text-[10px] font-bold text-gray-500 uppercase tracking-wide mt-2 block">Validation Error Message</label>
      <input
        className="w-full text-sm border border-gray-200 rounded-lg px-3 py-2 outline-none"
        value={data.errorMessages?.[0] || ''}
        onChange={e => onChange({ ...data, errorMessages: [e.target.value, '', ''] })}
        placeholder="Error if input is invalid..."
      />
    </div>
  );
}
