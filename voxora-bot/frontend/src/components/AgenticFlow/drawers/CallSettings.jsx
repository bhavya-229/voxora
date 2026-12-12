import React, { useState } from 'react';
import { SidebarCard, SidebarCardHeader } from '../common/SidebarCard';
import Toggle from '../common/Toggle';
import InfoTooltip from '../common/InfoTooltip';

export default function CallSettings({
  drawerAsrSettings,
  setDrawerAsrSettings,
  drawerVadSettings,
  setDrawerVadSettings,
  isLocked
}) {
  const [isOpen, setIsOpen] = useState(true);
  return (
    <SidebarCard>
      <SidebarCardHeader title="Call Settings" isOpen={isOpen} onClick={() => setIsOpen(!isOpen)} />
      {isOpen && (
      <div className="p-3.5 space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-xs font-semibold text-slate-700 flex items-center">
              Change ASR Settings
              <InfoTooltip content="Configure Automatic Speech Recognition settings for voice calls." />
            </p>
          </div>
          <Toggle checked={drawerAsrSettings} onChange={setDrawerAsrSettings} disabled={isLocked} />
        </div>
        <div className="flex items-center justify-between">
          <div>
            <p className="text-xs font-semibold text-slate-700 flex items-center">
              Voice Activity Detection Settings
              <InfoTooltip content="Configure Voice Activity Detection behavior (e.g. silence thresholds) for voice sessions." />
            </p>
          </div>
          <Toggle checked={drawerVadSettings} onChange={setDrawerVadSettings} disabled={isLocked} />
        </div>
      </div>
      )}
    </SidebarCard>
  );
}
