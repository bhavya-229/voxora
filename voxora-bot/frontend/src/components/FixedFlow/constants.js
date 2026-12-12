import { showAlert, showSuccess, showError, showWarning, showConfirm } from '../../utils/alertHelper';
import {
  MessageSquare,
  MousePointerClick,
  Image,
  LayoutGrid,
  UserCheck,
  Code2,
  Variable,
  GitBranch,
  Pause,
  ArrowRightLeft,
  Phone,
  FileCode,
  Bot,
  Cpu,
  XCircle
} from 'lucide-react';

export const STEP_TYPES = {
  text: { label: 'Text', icon: MessageSquare, color: '#714B67', darkColor: '#f472b6', bg: '#fff0f3', darkBg: 'rgba(113, 75, 103, 0.2)', defaultData: { text: '', buttons: [] } },
  quick_reply: { label: 'Quick Reply', icon: MousePointerClick, color: '#714B67', darkColor: '#f472b6', bg: '#fff0f3', darkBg: 'rgba(113, 75, 103, 0.2)', defaultData: { question: '', replies: [], saveToVariable: '' } },
  image: { label: 'Image', icon: Image, color: '#6366f1', darkColor: '#818cf8', bg: '#eef2ff', darkBg: 'rgba(99, 102, 241, 0.15)', defaultData: { sourceType: 'url', url: '', base64: '' } },
  gallery: { label: 'Gallery', icon: LayoutGrid, color: '#6366f1', darkColor: '#818cf8', bg: '#eef2ff', darkBg: 'rgba(99, 102, 241, 0.15)', defaultData: { cards: [{ imageBase64: '', heading: '', subtitle: '', buttonType: 'flow', buttonTarget: '', buttonLabel: '' }] } },
  user_input: { label: 'User Input', icon: UserCheck, color: '#714B67', darkColor: '#f472b6', bg: '#fff0f3', darkBg: 'rgba(113, 75, 103, 0.2)', defaultData: { question: '', validation: '', customRegexName: '', saveToAttribute: '', errorMessages: ['Invalid input, please try again.', '', ''] } },
  json_api: { label: 'JSON API', icon: Code2, color: '#714B67', darkColor: '#f472b6', bg: '#fff0f3', darkBg: 'rgba(113, 75, 103, 0.2)', defaultData: { mode: 'mock', url: '', method: 'GET', mockResponse: '{"status": "success"}', param: '' } },
  variable: { label: 'Variable', icon: Variable, color: '#6366f1', darkColor: '#818cf8', bg: '#eef2ff', darkBg: 'rgba(99, 102, 241, 0.15)', defaultData: { pairs: [{ name: '', value: '' }] } },
  if_else: { label: 'If Else', icon: GitBranch, color: '#6366f1', darkColor: '#818cf8', bg: '#eef2ff', darkBg: 'rgba(99, 102, 241, 0.15)', defaultData: { variableName: '', operator: '==', value: '', targetFlowName: '' } },
  pause: { label: 'Pause', icon: Pause, color: '#64748b', darkColor: '#94a3b8', bg: '#f1f5f9', darkBg: 'rgba(100, 116, 139, 0.2)', defaultData: { duration: 2000 } },
  flow_point: { label: 'Flow Point', icon: ArrowRightLeft, color: '#64748b', darkColor: '#94a3b8', bg: '#f1f5f9', darkBg: 'rgba(100, 116, 139, 0.2)', defaultData: { targetFlowName: '' } },
  call_action: { label: 'Call Action', icon: Phone, color: '#714B67', darkColor: '#f472b6', bg: '#fff0f3', darkBg: 'rgba(113, 75, 103, 0.2)', defaultData: { action: 'hangup', sipTarget: '', sipHeaders: [] } },
  snippet: { label: 'Snippet', icon: FileCode, color: '#714B67', darkColor: '#f472b6', bg: '#fff0f3', darkBg: 'rgba(113, 75, 103, 0.2)', defaultData: { code: 'variables.test = "Hello World";' } },
  agent: { label: 'Agent', icon: Bot, color: '#714B67', darkColor: '#f472b6', bg: '#fff0f3', darkBg: 'rgba(113, 75, 103, 0.2)', defaultData: { agentId: '', saveVariable: '' } },
  transfer_to_agent: { label: 'Transfer to Agent', icon: ArrowRightLeft, color: '#0ea5e9', darkColor: '#38bdf8', bg: '#e0f2fe', darkBg: 'rgba(14, 165, 233, 0.15)', defaultData: { agentPoolId: '', reason: '' } },
  llm_prompt: {
    label: 'LLM Prompt',
    icon: Cpu,
    color: '#714B67',
    darkColor: '#f472b6',
    bg: '#fff0f3',
    darkBg: 'rgba(113, 75, 103, 0.2)',
    defaultData: {
      prompt: '',
      model: 'gemini-3.1-flash-lite',
      temperature: 0.7,
      maxTokens: 200,
      saveVariable: ''
    }
  },
  end_conversation: { label: 'End Conversation', icon: XCircle, color: '#714B67', darkColor: '#f472b6', bg: '#fff0f3', darkBg: 'rgba(113, 75, 103, 0.2)', defaultData: {} },
};

export const NEW_PROMPT_NODE = {
  id: '',
  type: 'promptNode',
  position: { x: 0, y: 0 },
  data: {
    label: 'AI Response Node',
    promptText: 'You are an AI assistant. Answer briefly.',
    model: 'gemini-3.1-flash-lite',
    temperature: 0.15,
    maxTokens: 200,
    saveVariable: ''
  }
};

export const VALIDATION_OPTS = ['text', 'email', 'phone', 'number', 'date', 'datetime', 'credit_card', 'url', 'custom'];
export const OPERATORS = ['==', '!=', '<', '>', '<=', '>=', 'Like', 'Is Set', 'Is Not Set'];

export const inputCls = "w-full px-3 py-2 border border-slate-200 rounded-lg bg-slate-50/50 text-xs font-semibold text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#714B67]/15 focus:border-[#714B67]/40 transition-all placeholder:font-normal placeholder:text-slate-400";

export const handleImageUpload = (e, callback) => {
  const file = e.target.files[0];
  if (file) {
    if (file.size > 1048576) { showAlert("Max file size is 1MB"); return; }
    const reader = new FileReader();
    reader.onloadend = () => callback(reader.result);
    reader.readAsDataURL(file);
  }
};

export function isStepValid(step) {
  const d = step.data || {};
  switch (step.type) {
    case 'text': return !!(d.text && d.text.trim());
    case 'quick_reply': return !!(d.question && d.question.trim());
    case 'user_input':  return !!(d.question && d.question.trim() && d.saveToAttribute);
    case 'if_else':     
      const conds = d.conditions || [{ variableName: d.variableName, operator: d.operator, value: d.value }];
      return conds.some(c => c.variableName && c.operator) && !!d.targetFlowName;
    case 'call_action': return d.action === 'transfer' ? !!d.sipTarget : true;
    case 'transfer_to_agent': return !!d.agentPoolId;
    default: return true;
  }
}
