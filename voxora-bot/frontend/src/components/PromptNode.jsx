import React from 'react';
import { useFlowStore } from '../store/useFlowStore';

export default function PromptNodeProperties() {
  const { selectedNodeId, groups, activeGroupId, updateNodeData } = useFlowStore();

  const activeGroup = groups.find(g => g.id === activeGroupId);
  const selectedNode = activeGroup?.canvasData?.nodes?.find(n => n.id === selectedNodeId);

  // Informative placeholder state if a canvas item hasn't been clicked yet
  if (!selectedNode) {
    return (
      <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center bg-gray-50/50">
        <div className="w-12 h-12 rounded-full bg-gray-100 flex items-center justify-center mb-3">
          <svg className="w-6 h-6 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 15l-2 5L9 9l11 4-5 2zm0 0l5 5M7.188 2.239l.777 2.897M5.136 7.965l-2.898-.777M13.95 4.05l-2.122 2.122m-5.657 5.656l-2.12 2.122" />
          </svg>
        </div>
        <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider">No Node Selected</p>
        <p className="text-xs text-gray-400 mt-1 max-w-[180px]">Click any canvas node element to configure system instructions parameters.</p>
      </div>
    );
  }

  const { data } = selectedNode;

  const handleInputChange = (key, value) => {
    updateNodeData(selectedNodeId, { [key]: value });
  };

  return (
    <div className="w-full h-full flex flex-col bg-white">
      {/* Panel Sticky Header */}
      <div className="p-4 border-b bg-gray-50/60 flex items-center space-x-2">
        <div className="w-2.5 h-2.5 rounded-sm bg-[#714B67]"></div>
        <h3 className="font-bold text-sm text-gray-800 tracking-wide uppercase">Node Parameters</h3>
      </div>

      {/* Forms Scroll Workspace Frame */}
      <div className="p-4 flex-1 overflow-y-auto space-y-5 custom-scrollbar">
        {/* Node Label Title */}
        <div>
          <label className="block text-[10px] font-bold uppercase tracking-wider text-gray-400 mb-1.5">Component Label</label>
          <input
            type="text"
            value={data.label || ''}
            onChange={(e) => handleInputChange('label', e.target.value)}
            className="w-full text-xs p-2.5 border rounded border-gray-200 bg-white shadow-inner focus:border-[#714B67] outline-none font-medium transition-all"
          />
        </div>

        {!data.isStatic && (
          <>
            {/* Model Selector Menu Options Dropdown */}
            <div>
              <label className="block text-[10px] font-bold uppercase tracking-wider text-gray-400 mb-1.5">Core LLM Engine Engine</label>
              <select 
                value={data.model || 'gemini-3.1-flash-lite'} 
                onChange={(e) => handleInputChange('model', e.target.value)}
                className="w-full text-xs p-2.5 border rounded border-gray-200 bg-white font-medium focus:border-[#714B67] outline-none cursor-pointer transition-all"
              >
                <option value="gemini-3.1-flash-lite">Gemini 3.1 Flash Lite</option>
                <option value="FloatGPT small 24b">FloatGPT small 24b</option>
                <option value="FloatGPT max 70b">FloatGPT max 70b</option>
                <option value="GPT-4o Mini">GPT-4o Mini</option>
                <option value="Claude 3.5 Sonnet">Claude 3.5 Sonnet</option>
              </select>
            </div>

            {/* Temperature Linear Slider Control Range */}
            <div>
              <div className="flex justify-between text-[10px] font-bold text-gray-400 mb-1.5 uppercase tracking-wider">
                <span>Sampling Temperature</span>
                <span className="text-[#714B67] font-mono">{data.temperature ?? 0.15}</span>
              </div>
              <input 
                type="range" 
                min="0" 
                max="2" 
                step="0.05" 
                value={data.temperature ?? 0.15} 
                onChange={(e) => handleInputChange('temperature', parseFloat(e.target.value))}
                className="w-full accent-[#714B67] cursor-pointer h-1.5 bg-gray-100 rounded-lg appearance-none"
              />
            </div>

            {/* Max Tokens Range Threshold Metric Slider */}
            <div>
              <div className="flex justify-between text-[10px] font-bold text-gray-400 mb-1.5 uppercase tracking-wider">
                <span>Response Length Limit</span>
                <span className="text-[#714B67] font-mono">{data.maxTokens ?? 200} tkn</span>
              </div>
              <input 
                type="range" 
                min="16" 
                max="4096" 
                step="16" 
                value={data.maxTokens ?? 200} 
                onChange={(e) => handleInputChange('maxTokens', parseInt(e.target.value))}
                className="w-full accent-[#714B67] cursor-pointer h-1.5 bg-gray-100 rounded-lg appearance-none"
              />
            </div>
          </>
        )}

        {/* Text Area System Context Prompt Box Input */}
        <div>
          <label className="block text-[10px] font-bold uppercase tracking-wider text-gray-400 mb-1.5">System Prompt Context</label>
          <textarea
            rows={5}
            value={data.promptText || ''}
            onChange={(e) => handleInputChange('promptText', e.target.value)}
            placeholder="Instruct your automated agent lane payload behavior guidelines (e.g., You are a restaurant POS agent...)"
            className="w-full p-2.5 text-xs border rounded border-gray-200 bg-white font-mono focus:border-[#714B67] outline-none resize-none leading-relaxed transition-all shadow-inner"
          />
        </div>

        <div className="space-y-4 pt-1">
          {/* Message Type */}
          <div>
            <label className="block text-[10px] font-bold uppercase tracking-wider text-gray-400 mb-1.5">Message Type</label>
            <select 
              value={data.isStatic ? 'static' : 'prompt'} 
              onChange={(e) => {
                const isStatic = e.target.value === 'static';
                if (isStatic) {
                  const state = useFlowStore.getState();
                  const activeGroup = state.groups.find(g => g.id === state.activeGroupId);
                  const edges = activeGroup?.canvasData?.edges || [];
                  const incomingEdges = edges.filter(edge => edge.target === selectedNodeId);
                  if (incomingEdges.length > 1) {
                    state.showToast("Cannot switch to static message because this node has multiple incoming connections. To turn off global access, first delete the connections.", "error");
                    state.highlightIncomingEdges(selectedNodeId);
                    return;
                  }
                  handleInputChange('isStatic', true);
                  handleInputChange('globalNode', false);
                } else {
                  handleInputChange('isStatic', false);
                }
              }}
              className="w-full text-xs p-2.5 border rounded border-gray-200 bg-white font-medium focus:border-[#714B67] outline-none cursor-pointer transition-all"
            >
              <option value="prompt">LLM Prompt</option>
              <option value="static">Static Message</option>
            </select>
          </div>

          {/* Validation Type */}
          <div>
            <label className="block text-[10px] font-bold uppercase tracking-wider text-gray-400 mb-1.5">Input Validation</label>
            <select 
              value={data.validationType || 'none'} 
              onChange={(e) => handleInputChange('validationType', e.target.value)}
              className="w-full text-xs p-2.5 border rounded border-gray-200 bg-white font-medium focus:border-[#714B67] outline-none cursor-pointer transition-all"
            >
              <option value="none">None (Accept Any)</option>
              <option value="text">Text Only</option>
              <option value="number">Number Only</option>
              <option value="phone">10-Digit Phone Number</option>
              <option value="email">Email Address</option>
            </select>
          </div>

          {/* Validation Error Message */}
          {data.validationType && data.validationType !== 'none' && (
            <div>
              <label className="block text-[10px] font-bold uppercase tracking-wider text-gray-400 mb-1.5">Validation Error Message</label>
              <input 
                type="text"
                placeholder="Invalid input. Please try again."
                value={data.validationErrorMessage || ''}
                onChange={(e) => handleInputChange('validationErrorMessage', e.target.value)}
                className="w-full p-2.5 text-xs border rounded border-gray-200 bg-white font-medium focus:border-[#714B67] outline-none transition-all shadow-inner"
              />
            </div>
          )}
        </div>

        <div className="h-px bg-gray-100 my-2"></div>

        {/* Functional Binary Flags Checklist Options Toggles */}
        <div className="space-y-4 pt-1">
          <label className="flex items-center space-x-3 cursor-pointer group select-none">
            <input 
              type="checkbox" 
              checked={!data.skipInput} 
              onChange={(e) => handleInputChange('skipInput', !e.target.checked)}
              className="rounded border-gray-300 text-[#714B67] focus:ring-[#714B67] w-4 h-4 transition-all"
            />
            <span className="text-xs font-semibold text-gray-600 group-hover:text-gray-900 transition-colors">Wait for User Reply</span>
          </label>

          <div>
            <label className="flex items-center space-x-3 cursor-pointer group select-none">
              <input 
                type="checkbox" 
                checked={!!data.saveUserResponse} 
                onChange={(e) => handleInputChange('saveUserResponse', e.target.checked)}
                className="rounded border-gray-300 text-[#714B67] focus:ring-[#714B67] w-4 h-4 transition-all"
              />
              <span className="text-xs font-semibold text-gray-600 group-hover:text-gray-900 transition-colors">Capture Response in State</span>
            </label>

            {data.saveUserResponse && (
              <div className="pl-7 mt-2 animate-fadeIn">
                <label className="block text-[9px] font-bold text-gray-400 uppercase tracking-wider mb-1">Variable Name Key</label>
                <input 
                  type="text"
                  placeholder="e.g., customer_cart_data"
                  value={data.assignedVariable || ''}
                  onChange={(e) => handleInputChange('assignedVariable', e.target.value)}
                  className="w-full p-2 text-xs border rounded border-gray-200 bg-gray-50 font-mono outline-none focus:border-[#714B67] transition-all"
                />
              </div>
            )}
          </div>

          {!data.isStatic && (
            <label className="flex items-center space-x-3 cursor-pointer group select-none">
              <input 
                type="checkbox" 
                checked={!!data.globalNode} 
                onChange={(e) => {
                  const checked = e.target.checked;
                  if (!checked) {
                    const edges = activeGroup?.canvasData?.edges || [];
                    const incomingEdges = edges.filter(edge => edge.target === selectedNodeId);
                    if (incomingEdges.length > 1) {
                      useFlowStore.getState().showToast("This is a global node with multiple incoming connections. To turn off Global Node Scope, you must first delete those connections.", "error");
                      useFlowStore.getState().highlightIncomingEdges(selectedNodeId);
                      return;
                    }
                  }
                  handleInputChange('globalNode', checked);
                }}
                className="rounded border-gray-300 text-[#714B67] focus:ring-[#714B67] w-4 h-4 transition-all"
              />
              <span className="text-xs font-semibold text-gray-600 group-hover:text-gray-900 transition-colors">Global Canvas Access Intent Route</span>
            </label>
          )}
        </div>
      </div>
    </div>
  );
}
