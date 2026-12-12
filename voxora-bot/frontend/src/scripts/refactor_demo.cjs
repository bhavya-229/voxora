const fs = require('fs');

const path = '/Users/staff/Downloads/voxora copy/LiveBot/frontend/src/pages/DemoPage.jsx';
let content = fs.readFileSync(path, 'utf8');

if (!content.includes("import { useChatPipeline }")) {
  content = content.replace("import { useVoiceEngine } from '../hooks/useVoiceEngine';", "import { useChatPipeline } from '../hooks/useChatPipeline';\nimport { useVoiceEngine } from '../hooks/useVoiceEngine';");
}

const startRegex = /let globalInitPromise = null;\nlet speechPromise = Promise\.resolve\(\);\n\nexport default function DemoPage\(\) \{/;
const endRegex = /return \(\s*<div className="w-screen h-screen bg-slate-50/;

const startMatch = content.match(startRegex);
const endMatch = content.match(endRegex);

if (startMatch && endMatch) {
  const before = content.substring(0, startMatch.index + startMatch[0].length);
  const after = content.substring(endMatch.index);

  const replacementCode = `
  const { agentId } = useParams();
  const navigate = useNavigate();
  const chatEndRef = useRef(null);

  const pipeline = useChatPipeline({
    customAxios: API,
    apiBaseUrl: '/chat/sessions',
    agentId
  });

  const {
    isOpen, setIsOpen,
    isMinimized, setIsMinimized,
    sessionId, setSessionId,
    messages, setMessages,
    inputText, setInputText,
    isTyping, setIsTyping,
    isEnded, setIsEnded,
    agentName, setAgentName,
    waitingType, setWaitingType,
    userInteracted, setUserInteracted,
    isMuted, setIsMuted,
    isVoiceCall, setIsVoiceCall,
    startEngine,
    sendMessage,
    audio,
    p2pCallStatus,
    sttChars, ttsChars
  } = pipeline;

  const [feedbackRating, setFeedbackRating] = useState(null);
  const [hoverRating, setHoverRating] = useState(0);
  const [hasSubmittedFeedback, setHasSubmittedFeedback] = useState(false);
  const [extractionEmail, setExtractionEmail] = useState('');
  const [extractionLoading, setExtractionLoading] = useState(false);
  const [extractionDone, setExtractionDone] = useState(false);
  
  const widgetInputRef = useRef(null);
  const isVoiceCallRef = useRef(isVoiceCall);
  const isMutedRef = useRef(isMuted);

  useEffect(() => { isVoiceCallRef.current = isVoiceCall; }, [isVoiceCall]);
  useEffect(() => { isMutedRef.current = isMuted; }, [isMuted]);

  useEffect(() => {
    if (widgetInputRef.current) {
      widgetInputRef.current.focus();
      const t = setTimeout(() => {
        if (widgetInputRef.current) widgetInputRef.current.focus();
      }, 300);
      return () => clearTimeout(t);
    }
  }, [sessionId]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isTyping]);

  useEffect(() => {
    if (agentId) {
      localStorage.setItem('recently_used_agent_id', agentId);
    }
    const params = new URLSearchParams(window.location.search);
    const mode = params.get('mode');
    
    startEngine(mode === 'voice');
  }, [agentId]);

  const toggleVoiceMode = () => {
    if (p2pCallStatus === 'connected' || p2pCallStatus === 'connecting') return;
    
    if (isVoiceCall) {
      if (!isMuted) {
        setIsMuted(true);
        audio.stopListening();
      } else {
        setIsMuted(false);
      }
    } else {
      audio.silence();
      audio.setVoiceModeActive(true);
      setIsVoiceCall(true);
      audio.startRecording();
    }
  };

  const handleFeedbackSubmit = async (rating) => {
    try {
      if (sessionId) {
        await API.patch(\`/chat/sessions/\${sessionId}\`, { feedbackScore: rating });
      }
      setFeedbackRating(rating);
      setHasSubmittedFeedback(true);
    } catch (err) {}
  };

  const handleExtractionSubmit = async (e) => {
    if (e) e.preventDefault();
    if (!extractionEmail.trim() || !sessionId) return;
    setExtractionLoading(true);
    try {
      await API.post(\`/chat/sessions/\${sessionId}/extract\`, { email: extractionEmail.trim() });
      setExtractionDone(true);
    } catch (err) {} finally {
      setExtractionLoading(false);
    }
  };

  const formatTextWithMarkdown = (text) => {
    if (!text) return null;
    const parts = String(text).split(/(\\**[^*]+\\**)/g);
    return (
      <span style={{ whiteSpace: 'pre-wrap' }}>
        {parts.map((part, index) => {
          if (part.startsWith('**') && part.endsWith('**')) {
            return <strong key={index} className="font-bold">{part.slice(2, -2)}</strong>;
          }
          return <React.Fragment key={index}>{part}</React.Fragment>;
        })}
      </span>
    );
  };

  const handleDirectVoiceSend = (val) => sendMessage(val, true);
  const handleSendMessage = (e) => {
    e.preventDefault();
    sendMessage(inputText, false);
  };

  const lastBotMsg = [...messages].reverse().find(m => m.role === 'bot' || m.role === 'assistant' || m.from === 'bot');
  let isDateInput = false;
  let isTimeInput = false;
  
  if (lastBotMsg) {
    const contentStr = lastBotMsg.content || lastBotMsg.text || '';
    let parsed = null;
    if (typeof contentStr === 'string' && contentStr.startsWith('{')) {
      try { parsed = JSON.parse(contentStr); } catch(e) {}
    }
    if (parsed && parsed.type === 'user_input') {
      if (parsed.validation === 'date') isDateInput = true;
      else if (parsed.validation === 'time') isTimeInput = true;
    }
  }

  const isP2PCallActive = p2pCallStatus === 'connected' || p2pCallStatus === 'connecting' || p2pCallStatus.startsWith('reconnecting');
  // For voicemail Email fallback:
  const voicemailEmail = inputText; 
  // Map inputRef back since it's used in HTML
  const inputRef = widgetInputRef;
  const speakerOn = isVoiceCall;

  `;

  fs.writeFileSync(path, before + replacementCode + after);
  console.log("Replaced DemoPage block successfully!");
} else {
  console.log("Could not find start/end regex for replacement");
}
