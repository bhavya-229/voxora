import React, { useState } from 'react';
import { Plus } from 'lucide-react';
import InsertPopup from './InsertPopup';

export default function Connector({ onInsert }) {
  const [hovered, setHovered] = useState(false);
  const [showPopup, setShowPopup] = useState(false);
  return (
    <div
      className="flex flex-col items-center relative w-full"
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => {
        if (!showPopup) setHovered(false);
      }}
    >
      <div className="w-px h-5 bg-slate-300" />
      {hovered || showPopup ? (
        <div className="relative">
          <button
            onClick={() => setShowPopup(!showPopup)}
            className="w-7 h-7 rounded-full border-2 border-slate-800 bg-white flex items-center justify-center text-slate-800 hover:bg-slate-50 z-10 shadow-sm"
          >
            <Plus size={13} />
          </button>
          {showPopup && (
            <InsertPopup
              onSelect={onInsert}
              onClose={() => {
                setShowPopup(false);
                setHovered(false);
              }}
            />
          )}
        </div>
      ) : (
        <div className="w-2 h-2 rounded-full border border-slate-300 bg-white shadow-sm" />
      )}
      <div className="w-px h-5 bg-slate-300" />
    </div>
  );
}
