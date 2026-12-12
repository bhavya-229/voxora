import React, { useState } from 'react';
import { SidebarCard, SidebarCardHeader, SidebarCardBody } from '../common/SidebarCard';
import { inputCls } from '../common/constants';
import InfoTooltip from '../common/InfoTooltip';

export default function CommentNodeConfig({ drawerCommentText, setDrawerCommentText, isLocked }) {
  const [isOpen, setIsOpen] = useState(true);
  return (
    <SidebarCard>
      <SidebarCardHeader title="Comment Content" isOpen={isOpen} onClick={() => setIsOpen(!isOpen)} />
      {isOpen && (
      <SidebarCardBody>
        <div className="flex items-center mb-2">
          <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider flex items-center">
            Note Content
            <InfoTooltip content="Add a note or comment to document your canvas workflow. This node has no runtime execution." />
          </label>
        </div>
        <textarea 
          rows={6} 
          value={drawerCommentText} 
          onChange={(e) => setDrawerCommentText(e.target.value)} 
          placeholder="Type your comment or note here..." 
          className={`${inputCls} resize-none bg-yellow-50 focus:ring-yellow-400 focus:border-yellow-400`} 
          disabled={isLocked}
        />
      </SidebarCardBody>
      )}
    </SidebarCard>
  );
}
