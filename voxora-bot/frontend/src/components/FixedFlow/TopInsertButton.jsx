import React, { useState } from 'react';
import { Plus } from 'lucide-react';
import InsertPopup from './InsertPopup';

export default function TopInsertButton({ onInsert }) {
  const [show, setShow] = useState(false);
  return (
    <div className="relative flex flex-col items-center mb-1 w-full" onMouseLeave={() => setShow(false)}>
      <button
        onClick={() => setShow(!show)}
        className="w-8 h-8 rounded-full border border-slate-300 bg-white flex items-center justify-center text-slate-400 hover:border-[#714B67] shadow-sm"
      >
        <Plus size={16} />
      </button>
      <div className="w-px h-4 bg-slate-300" />
      {show && <InsertPopup onSelect={type => { onInsert(type); setShow(false); }} onClose={() => setShow(false)} />}
    </div>
  );
}
