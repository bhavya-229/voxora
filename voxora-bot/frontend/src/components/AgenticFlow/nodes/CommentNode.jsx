import React from 'react';
import { useFlowStore } from '../../../store/useFlowStore';
import { MessageCircle } from 'lucide-react';

export default function CommentNodeComponent({ id, data }) {
  const setSelectedNodeId = useFlowStore((s) => s.setSelectedNodeId);
  const selectedNodeId = useFlowStore((s) => s.selectedNodeId);
  const isSelected = id === selectedNodeId;

  return (
    <div
      onClick={(e) => { e.stopPropagation(); setSelectedNodeId(id); }}
      className={`w-[260px] bg-yellow-50/70 border rounded-xl cursor-pointer p-4 transition-all duration-200 relative ${
        isSelected ? 'border-2 border-yellow-400 shadow-lg scale-[1.02]' : 'border-yellow-200 hover:shadow-md shadow-sm'
      }`}
    >
      <div className="flex items-start gap-2 text-left">
        <MessageCircle className="w-4 h-4 text-yellow-600 mt-0.5 flex-shrink-0" />
        <div className="space-y-1 flex-1">
          <span className="text-[10px] font-black uppercase text-yellow-700 tracking-wider font-sans">Canvas Note</span>
          <p className="text-xs text-slate-700 leading-relaxed break-words whitespace-pre-wrap font-sans">{data?.commentText || 'Empty note card...'}</p>
        </div>
      </div>
    </div>
  );
}
