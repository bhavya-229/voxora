import React from 'react';
import { X } from 'lucide-react';

export default function TextBlock({ data, onChange, allFlowNames }) {
  return (
    <div className="p-4 space-y-3">
      <label className="text-[10px] font-bold text-gray-500 uppercase tracking-wide mb-1 block">Message</label>
      <textarea
        rows={2}
        className="w-full text-sm border border-gray-200 rounded-lg px-3 py-2 resize-none outline-none focus:border-[#714B67]"
        placeholder="Type your message..."
        value={data.text || ''}
        onChange={e => onChange({ ...data, text: e.target.value })}
      />

      {(data.buttons || []).map((btn, i) => (
        <div key={i} className="flex flex-col gap-2 p-3 bg-slate-50 border border-slate-200 rounded-lg relative">
          <button
            onClick={() => onChange({ ...data, buttons: data.buttons.filter((_, j) => j !== i) })}
            className="absolute top-2 right-2 text-gray-300 hover:text-[#714B67]"
          >
            <X size={14} />
          </button>
          <input
            className="w-[85%] text-sm font-bold border border-gray-200 rounded px-2 py-1.5 outline-none focus:border-[#714B67]"
            placeholder="Button Label (e.g. Book a Room)"
            value={btn.label || ''}
            onChange={e => {
              const b = [...data.buttons];
              b[i] = { ...b[i], label: e.target.value };
              onChange({ ...data, buttons: b });
            }}
          />
          <div className="flex items-center gap-4 text-xs font-bold text-slate-600 mt-1">
            <label className="flex items-center gap-1.5">
              <input
                type="radio"
                checked={btn.type === 'flow'}
                onChange={() => {
                  const b = [...data.buttons];
                  b[i] = { ...b[i], type: 'flow', target: '' };
                  onChange({ ...data, buttons: b });
                }}
              />{' '}
              Flow
            </label>
            <label className="flex items-center gap-1.5">
              <input
                type="radio"
                checked={btn.type === 'url'}
                onChange={() => {
                  const b = [...data.buttons];
                  b[i] = { ...b[i], type: 'url', target: '' };
                  onChange({ ...data, buttons: b });
                }}
              />{' '}
              URL
            </label>
          </div>
          {btn.type === 'flow' ? (
            <select
              className="w-full text-xs border border-gray-200 rounded px-2 py-1.5 bg-white outline-none focus:border-[#714B67]"
              value={btn.target || ''}
              onChange={e => {
                const b = [...data.buttons];
                b[i] = { ...b[i], target: e.target.value };
                onChange({ ...data, buttons: b });
              }}
            >
              <option value="">Select Flow...</option>
              {allFlowNames.map(f => (
                <option key={f}>{f}</option>
              ))}
            </select>
          ) : (
            <input
              className="w-full text-xs border border-gray-200 rounded px-2 py-1.5 outline-none focus:border-[#714B67]"
              placeholder="https://..."
              value={btn.target || ''}
              onChange={e => {
                const b = [...data.buttons];
                b[i] = { ...b[i], target: e.target.value };
                onChange({ ...data, buttons: b });
              }}
            />
          )}
        </div>
      ))}
      <button
        onClick={() =>
          onChange({
            ...data,
            buttons: [...(data.buttons || []), { label: '', type: 'flow', target: '' }],
          })
        }
        className="w-full py-2 bg-slate-800 text-white text-xs font-bold rounded-lg hover:bg-slate-700 transition-colors"
      >
        + Add Flow or URL Button
      </button>
    </div>
  );
}
