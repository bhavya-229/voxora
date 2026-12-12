import React, { useState } from 'react';
import { SidebarCard, SidebarCardHeader } from '../common/SidebarCard';
import { inputCls } from '../common/constants';
import InfoTooltip from '../common/InfoTooltip';

export default function NodeIdentityCard({ drawerLabel, setDrawerLabel, isLocked }) {
  const [isOpen, setIsOpen] = useState(true);
  return (
    <SidebarCard>
      <SidebarCardHeader title="Node Identity" isOpen={isOpen} onClick={() => setIsOpen(!isOpen)} />
      {isOpen && (
        <div className="p-3.5">
          <div className="space-y-1.5">
            <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider flex items-center">
              Node Name / Title
              <InfoTooltip content="The display name or title of this node on the canvas." />
            </label>
            <input 
              type="text" 
              value={drawerLabel} 
              onChange={(e) => setDrawerLabel(e.target.value)} 
              placeholder="e.g. Welcome Node" 
              className={inputCls}
              disabled={isLocked}
            />
          </div>
        </div>
      )}
    </SidebarCard>
  );
}
