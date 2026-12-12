import React from 'react';
import { X } from 'lucide-react';
import VariableSelect from '../VariableSelect';

export default function QuickReplyBlock({ data, onChange, variablesList, onAddVariable, allFlowNames }) {
  return (
    <div className="p-4 space-y-4">
      <input
        className="w-full text-sm border border-gray-200 rounded-lg px-3 py-2 outline-none focus:border-[#714B67]"
        placeholder="Please select your preference..."
        value={data.question || ''}
        onChange={e => onChange({ ...data, question: e.target.value })}
      />
      <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg">
        <label className="text-[10px] font-bold text-slate-500 mb-1 block">Variable Name</label>
        <VariableSelect
          value={data.saveToVariable}
          onChange={val => onChange({ ...data, saveToVariable: val })}
          variablesList={variablesList}
          onAddVariable={onAddVariable}
        />
      </div>
      <div className="grid grid-cols-2 gap-2">
        {(data.replies || []).map((r, i) => (
          <div key={i} className="flex flex-col gap-1.5 relative border border-gray-200 bg-white p-2 rounded-lg">
            <input
              className="w-full text-sm font-bold border border-gray-200 rounded-md py-1.5 px-2 outline-none focus:border-[#714B67]"
              placeholder="Option Label..."
              value={r.label || ''}
              onChange={e => {
                const arr = [...data.replies];
                arr[i].label = e.target.value;
                onChange({ ...data, replies: arr });
              }}
            />

            <select
              className="w-full text-xs border border-gray-200 rounded-md py-1.5 px-2 outline-none focus:border-[#714B67] bg-slate-50"
              value={r.target || ''}
              onChange={e => {
                const arr = [...data.replies];
                arr[i].target = e.target.value;
                onChange({ ...data, replies: arr });
              }}
            >
              <option value="">(No redirect)</option>
              {(allFlowNames || []).map(f => (
                <option key={f} value={f}>
                  Jump to: {f}
                </option>
              ))}
            </select>

            <button
              onClick={() => onChange({ ...data, replies: data.replies.filter((_, j) => j !== i) })}
              className="absolute -right-2 -top-2 bg-white border border-gray-200 rounded-full p-0.5 text-gray-400 hover:text-[#714B67] shadow-sm"
            >
              <X size={12} />
            </button>
          </div>
        ))}
        <button
          onClick={() => onChange({ ...data, replies: [...(data.replies || []), { label: '' }] })}
          className="py-2 bg-[#714B67] text-white text-xs font-bold rounded-lg hover:bg-[#56354e] transition-colors shadow-sm"
        >
          Add Quick Reply +
        </button>
      </div>
    </div>
  );
}
