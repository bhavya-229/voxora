import React from 'react';
import { Trash2, RotateCcw, Plus } from 'lucide-react';
import { handleImageUpload } from '../constants';

export default function GalleryBlock({ data, onChange, allFlowNames }) {
  const cards = data.cards || [{ imageBase64: '', heading: '', subtitle: '', buttonType: 'flow', buttonTarget: '', buttonLabel: '' }];
  return (
    <div className="p-4 space-y-4">
      <div className="flex gap-4 overflow-x-auto pb-4 snap-x">
        {cards.map((c, i) => (
          <div key={i} className="min-w-[250px] border border-slate-200 rounded-xl bg-white shadow-sm overflow-hidden relative shrink-0 snap-center">
            <button
              onClick={() => onChange({ ...data, cards: cards.filter((_, j) => j !== i) })}
              className="absolute top-2 right-2 z-10 w-6 h-6 bg-black/50 text-white rounded-full flex items-center justify-center hover:bg-red-500 transition-colors"
            >
              <Trash2 size={12} />
            </button>

            <div className="h-32 bg-slate-100 relative group flex items-center justify-center border-b border-slate-200">
              {c.imageBase64 ? (
                <img src={c.imageBase64} className="w-full h-full object-cover" alt="Card" />
              ) : (
                <div className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">No Image</div>
              )}
              <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex flex-col items-center justify-center">
                <RotateCcw className="text-white mb-1" size={18} />
                <span className="text-white text-xs font-bold">Replace</span>
                <input
                  type="file"
                  accept="image/*"
                  className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                  onChange={e =>
                    handleImageUpload(e, base64 => {
                      const arr = [...cards];
                      arr[i].imageBase64 = base64;
                      onChange({ ...data, cards: arr });
                    })
                  }
                />
              </div>
            </div>

            <div className="p-3 space-y-2">
              <input
                className="w-full text-sm font-black border-b border-gray-200 px-1 py-1 outline-none focus:border-[#714B67]"
                placeholder="Heading"
                value={c.heading}
                onChange={e => {
                  const arr = [...cards];
                  arr[i].heading = e.target.value;
                  onChange({ ...data, cards: arr });
                }}
              />
              <textarea
                className="w-full text-xs text-slate-500 border border-gray-200 rounded px-2 py-1.5 outline-none resize-none focus:border-[#714B67]"
                rows={2}
                placeholder="Subtitle or Description"
                value={c.subtitle}
                onChange={e => {
                  const arr = [...cards];
                  arr[i].subtitle = e.target.value;
                  onChange({ ...data, cards: arr });
                }}
              />

              <div className="pt-2 border-t border-slate-100">
                <input
                  className="w-full text-xs font-bold border border-gray-200 rounded px-2 py-1.5 outline-none focus:border-[#714B67] mb-2"
                  placeholder="Button Label"
                  value={c.buttonLabel}
                  onChange={e => {
                    const arr = [...cards];
                    arr[i].buttonLabel = e.target.value;
                    onChange({ ...data, cards: arr });
                  }}
                />
                <div className="flex items-center gap-4 text-[10px] font-bold text-slate-600 mb-1">
                  <label className="flex items-center gap-1">
                    <input
                      type="radio"
                      checked={c.buttonType === 'flow'}
                      onChange={() => {
                        const arr = [...cards];
                        arr[i].buttonType = 'flow';
                        arr[i].buttonTarget = '';
                        onChange({ ...data, cards: arr });
                      }}
                    />{' '}
                    Flow
                  </label>
                  <label className="flex items-center gap-1">
                    <input
                      type="radio"
                      checked={c.buttonType === 'url'}
                      onChange={() => {
                        const arr = [...cards];
                        arr[i].buttonType = 'url';
                        arr[i].buttonTarget = '';
                        onChange({ ...data, cards: arr });
                      }}
                    />{' '}
                    URL
                  </label>
                </div>
                {c.buttonType === 'flow' ? (
                  <select
                    className="w-full text-xs border border-gray-200 rounded px-2 py-1.5 bg-white outline-none focus:border-[#714B67]"
                    value={c.buttonTarget || ''}
                    onChange={e => {
                      const arr = [...cards];
                      arr[i].buttonTarget = e.target.value;
                      onChange({ ...data, cards: arr });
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
                    value={c.buttonTarget || ''}
                    onChange={e => {
                      const arr = [...cards];
                      arr[i].buttonTarget = e.target.value;
                      onChange({ ...data, cards: arr });
                    }}
                  />
                )}
              </div>
            </div>
          </div>
        ))}
        <button
          onClick={() =>
            onChange({
              ...data,
              cards: [...cards, { imageBase64: '', heading: '', subtitle: '', buttonType: 'flow', buttonTarget: '', buttonLabel: '' }],
            })
          }
          className="min-w-[60px] flex items-center justify-center bg-slate-50 border-2 border-dashed border-slate-300 rounded-xl hover:border-[#714B67] hover:bg-rose-50 text-slate-400 hover:text-[#714B67] transition-all"
        >
          <Plus size={24} />
        </button>
      </div>
    </div>
  );
}
