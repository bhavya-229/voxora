const fs = require('fs');

const path = '/Users/staff/Downloads/voxora copy/LiveBot/frontend/src/components/SimulatorWidget.jsx';
let content = fs.readFileSync(path, 'utf8');

if (!content.includes("import { useChatPipeline }")) {
  content = content.replace("import { useVoiceEngine } from '../hooks/useVoiceEngine';", "import { useChatPipeline } from '../hooks/useChatPipeline';\nimport { useVoiceEngine } from '../hooks/useVoiceEngine';");
}

const startRegex = /export default function SimulatorWidget\(\{[^}]+\}\) \{/;
const endRegex = /return \(\s*<>/;

const startMatch = content.match(startRegex);
const endMatch = content.match(endRegex);

if (startMatch && endMatch) {
  const before = content.substring(0, startMatch.index + startMatch[0].length);
  const after = content.substring(endMatch.index);

  const replacementCode = `
  const simulatorContext = {
    groups,
    activeFlowId,
    promptsList
  };

  const pipeline = useChatPipeline({
    customAxios: API,
    apiBaseUrl: '/chat/sessions',
    agentId,
    simulatorContext
  });

  const {
    isOpen, setIsOpen,
    isMinimized, setIsMinimized,
    sessionId, setSessionId,
    messages, setMessages,
    inputText: input, setInputText: setInput,
    isTyping, setIsTyping,
    isEnded, setIsEnded,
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

  const [isFabOpen, setIsFabOpen] = useState(false);
  const [viewMode, setViewMode] = useState('chat'); // 'chat' | 'list' | 'readonly'
  const [sessionList, setSessionList] = useState([]);
  const [isLoadingList, setIsLoadingList] = useState(false);
  const [lightboxImg, setLightboxImg] = useState(null);

  const [feedbackRating, setFeedbackRating] = useState(null);
  const [hoverRating, setHoverRating] = useState(0);
  const [hasSubmittedFeedback, setHasSubmittedFeedback] = useState(false);
  const [extractionEmail, setExtractionEmail] = useState('');
  const [extractionLoading, setExtractionLoading] = useState(false);
  const [extractionDone, setExtractionDone] = useState(false);

  const chatEndRef = useRef(null);
  
  useEffect(() => { chatEndRef.current?.scrollIntoView({ behavior: 'smooth' }); }, [messages, isTyping, isOpen]);

  // Load old sessions when opening list view
  useEffect(() => {
    if (viewMode === 'list') {
      setIsLoadingList(true);
      API.get('/chat/sessions')
        .then(res => {
          setSessionList(res.data);
          setIsLoadingList(false);
        })
        .catch(err => {
          console.error("Failed to fetch sessions", err);
          setIsLoadingList(false);
        });
    }
  }, [viewMode]);

  const loadSession = async (sid) => {
    try {
      const res = await API.get(\`/chat/sessions/\${sid}/messages\`);
      setMessages(res.data);
      setViewMode('readonly');
      setSessionId(sid);
      setIsOpen(true);
    } catch (err) {
      console.error("Failed to load session messages", err);
    }
  };

  const handleStartNewSession = () => {
    setViewMode('chat');
    startEngine(false);
  };

  const handleClose = async () => {
    audio.silence();
    audio.stopListening();
    if (sessionId) audio.stopRecording(sessionId);
    audio.setVoiceModeActive(false);
    setIsVoiceCall(false);
    setIsMuted(false);
    
    if (sessionId && !isEnded) {
      try {
        await API.patch(\`/chat/sessions/\${sessionId}\`, { 
          status: 'completed',
          variables: { sys_stt_chars: sttChars, sys_tts_chars: ttsChars }
        });
      } catch (err) {}
    }
    setIsOpen(false);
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

  const toggleMute = () => {
    if (isVoiceCall) {
      if (!isMuted) {
        setIsMuted(true);
        audio.stopListening();
      } else {
        setIsMuted(false);
      }
    }
  };

  const stopP2PCall = () => {
    handleClose(); // Simplification for Simulator for now to stop the call
  };

  const speakerOn = isVoiceCall;
  const isP2PCallActive = p2pCallStatus === 'connected' || p2pCallStatus === 'connecting' || p2pCallStatus.startsWith('reconnecting');
  const userMsg = (t) => ({ id: Date.now(), role: 'user', content: t });
  
  const handleSend = (e) => {
    if(e) e.preventDefault();
    sendMessage(input, false);
  };
  
  const handleDirectVoiceSend = (val) => sendMessage(val, true);
  const pushMessage = () => {};

  `;

  fs.writeFileSync(path, before + replacementCode + after);
  console.log("Replaced SimulatorWidget block successfully!");
} else {
  console.log("Could not find start/end regex for replacement");
}
