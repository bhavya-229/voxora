const fs = require('fs');

const path = '/Users/staff/Downloads/voxora copy/LiveBot/frontend/src/components/EmbeddableWidget.jsx';
let content = fs.readFileSync(path, 'utf8');

// 1. Add import for useChatPipeline
if (!content.includes("import { useChatPipeline }")) {
  content = content.replace("import { useVoiceEngine } from '../hooks/useVoiceEngine';", "import { useChatPipeline } from '../hooks/useChatPipeline';\nimport { useVoiceEngine } from '../hooks/useVoiceEngine';");
}

// 2. Identify the block to replace.
const startRegex = /export default function EmbeddableWidget\(\{[^}]+\}\) \{/;
const endRegex = /return \(\s*<div className="font-sans fixed inset-0 pointer-events-none/;

const startMatch = content.match(startRegex);
const endMatch = content.match(endRegex);

if (startMatch && endMatch) {
  const before = content.substring(0, startMatch.index + startMatch[0].length);
  const after = content.substring(endMatch.index);

  const replacementCode = `
  const pipeline = useChatPipeline({
    hostUrl,
    apiBaseUrl: '/api/public/chat/sessions',
    agentId,
    botName,
    welcomeMessage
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

  const [favSrc, setFavSrc] = useState(() => {
    const base = hostUrl ? (hostUrl.endsWith('/') ? hostUrl.slice(0, -1) : hostUrl) : '';
    return base + '/voxora_favicon_light.png?v=4';
  });

  const [feedbackRating, setFeedbackRating] = useState(null);
  const [hoverRating, setHoverRating] = useState(0);
  const [hasSubmittedFeedback, setHasSubmittedFeedback] = useState(false);
  const [extractionEmail, setExtractionEmail] = useState('');
  const [extractionLoading, setExtractionLoading] = useState(false);
  const [extractionDone, setExtractionDone] = useState(false);
  const [micError, setMicError] = useState(null);

  const chatEndRef = useRef(null);
  const widgetInputRef = useRef(null);
  const isVoiceCallRef = useRef(isVoiceCall);
  const isMutedRef = useRef(isMuted);

  useEffect(() => { isVoiceCallRef.current = isVoiceCall; }, [isVoiceCall]);
  useEffect(() => { isMutedRef.current = isMuted; }, [isMuted]);

  useEffect(() => {
    if (isOpen && !isMinimized && widgetInputRef.current) {
      widgetInputRef.current.focus();
      const t = setTimeout(() => {
        if (widgetInputRef.current) widgetInputRef.current.focus();
      }, 150);
      return () => clearTimeout(t);
    }
  }, [isOpen, isMinimized, sessionId]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, isTyping, isOpen]);

  useEffect(() => {
    if (!(autoOpen || defaultMode)) return;
    const isVoice = defaultMode === 'voice';

    if (!isVoice) {
      startEngine(false);
      return;
    }

    let started = false;
    const beginOnGesture = () => {
      if (started) return;
      started = true;
      document.removeEventListener('click', beginOnGesture, true);
      document.removeEventListener('keydown', beginOnGesture, true);
      document.removeEventListener('touchstart', beginOnGesture, true);
      startEngine(true);
    };
    document.addEventListener('click', beginOnGesture, true);
    document.addEventListener('keydown', beginOnGesture, true);
    document.addEventListener('touchstart', beginOnGesture, true);

    return () => {
      document.removeEventListener('click', beginOnGesture, true);
      document.removeEventListener('keydown', beginOnGesture, true);
      document.removeEventListener('touchstart', beginOnGesture, true);
    };
  }, [defaultMode, autoOpen]);

  useEffect(() => {
    try {
      if (window.parent && window.parent !== window) {
        window.parent.postMessage({
          type: 'voxora-widget-toggle',
          isOpen: isOpen
        }, '*');
      }
    } catch (e) {}
  }, [isOpen]);

  const [showLaunchers, setShowLaunchers] = useState(false);
  useEffect(() => {
    if (window.parent && window.parent !== window) {
      window.parent.postMessage({
        type: 'voxora-widget-launchers-toggle',
        showLaunchers: showLaunchers
      }, '*');
    }
  }, [showLaunchers]);

  useEffect(() => {
    if (window.parent && window.parent !== window) {
      window.parent.postMessage({
        type: 'voxora-widget-minimize',
        isMinimized: isMinimized
      }, '*');
    }
  }, [isMinimized]);

  useEffect(() => {
    const handleOpenChat = (e) => {
      setIsOpen(true);
      setIsMinimized(false);
      setIsVoiceCall(false);
      isVoiceCallRef.current = false;
      audio.setVoiceModeActive(false);
      startEngine(false);
      if (e && e.detail && e.detail.industry) {
        const ind = e.detail.industry;
        setTimeout(() => {
          if (ind === 'realestate') {
            setMessages([
              { id: \`demo-user-1\`, role: 'user', content: "Hi, I'm interested in the 2 BHK apartment listing." },
              { id: \`demo-bot-1\`, role: 'bot', content: "Great! 🏢 Let's get you in touch with our broker. May I know your preferred budget range and when you're looking to move?" }
            ]);
          } else if (ind === 'restaurants') {
            setMessages([
              { id: \`demo-user-1\`, role: 'user', content: "I'd like to book a table for 4 people tonight at 7 PM." },
              { id: \`demo-bot-1\`, role: 'bot', content: "Perfect! 📅 I have table slots available at 7:00 PM and 7:30 PM. Would you like me to lock in the 7:00 PM slot under your name?" }
            ]);
          } else if (ind === 'itsupport') {
            setMessages([
              { id: \`demo-user-1\`, role: 'user', content: "I've been locked out of my corporate email account." },
              { id: \`demo-bot-1\`, role: 'bot', content: "No worries! 🔐 Let's resolve this. I've sent a secure password reset link to your registered recovery phone number ending in *3849." }
            ]);
          } else if (ind === 'healthcare') {
            setMessages([
              { id: \`demo-user-1\`, role: 'user', content: "Can I book a consultation with Dr. Smith tomorrow?" },
              { id: \`demo-bot-1\`, role: 'bot', content: "Let me check Dr. Smith's calendar... 🩺 He is free at 10:00 AM and 2:30 PM tomorrow. Please select a time slot to proceed." }
            ]);
          } else if (ind === 'ecommerce') {
            setMessages([
              { id: \`demo-user-1\`, role: 'user', content: "Where is my package? Order ID: #82941." },
              { id: \`demo-bot-1\`, role: 'bot', content: "Let me fetch that for you... 📦 Your package is currently out for delivery by DHL and is expected to arrive today before 5:00 PM!" }
            ]);
          } else if (ind === 'banking') {
            setMessages([
              { id: \`demo-user-1\`, role: 'user', content: "What are your current home loan interest rates?" },
              { id: \`demo-bot-1\`, role: 'bot', content: "Our current home loan rates start at 📈 6.8% APR for premium members. Would you like to run a quick monthly payment calculation?" }
            ]);
          }
        }, 800);
      }
    };
    const handleStartVoice = () => {
      setIsOpen(true);
      setIsMinimized(false);
      setIsVoiceCall(true);
      isVoiceCallRef.current = true;
      audio.setVoiceModeActive(true);
      startEngine(true);
    };
    const handleMessage = (event) => {
      if (event.data) {
        if (event.data.type === 'livepos-open-chat') handleOpenChat(event);
        else if (event.data.type === 'livepos-start-voice') handleStartVoice();
      }
    };
    window.addEventListener('livepos-open-chat', handleOpenChat);
    window.addEventListener('livepos-start-voice', handleStartVoice);
    window.addEventListener('message', handleMessage);
    return () => {
      window.removeEventListener('livepos-open-chat', handleOpenChat);
      window.removeEventListener('livepos-start-voice', handleStartVoice);
      window.removeEventListener('message', handleMessage);
    };
  }, [audio, startEngine]);

  const handleCloseChatPane = async () => {
    audio.silence();
    audio.stopListening();
    if (sessionId) audio.stopRecording(sessionId);
    audio.setVoiceModeActive(false);
    setIsVoiceCall(false);
    isVoiceCallRef.current = false;
    setIsMuted(false);
    isMutedRef.current = false;
    
    if (sessionId) {
      try {
        await axios.patch(\`\${hostUrl}/api/public/chat/sessions/\${sessionId}\`, { 
          status: 'completed',
          variables: { sys_stt_chars: sttChars, sys_tts_chars: ttsChars }
        }, { withCredentials: true });
      } catch (err) {}
    }
    setIsOpen(false);
  };

  const toggleVoiceMode = () => {
    if (p2pCallStatus === 'connected' || p2pCallStatus === 'connecting') return; 
    
    if (isVoiceCall) {
      if (!isMuted) {
        setIsMuted(true);
        isMutedRef.current = true;
        audio.stopListening();
      } else {
        setIsMuted(false);
        isMutedRef.current = false;
      }
    } else {
      audio.silence();
      audio.setVoiceModeActive(true);
      setIsVoiceCall(true);
      isVoiceCallRef.current = true;
      setMicError(null);
      audio.startRecording();
    }
  };

  const renderTextWithLinks = (text) => {
    if (!text) return null;
    const urlRegex = /(https?:\\/\\/[^\\s]+|www\\.[^\\s]+|[a-zA-Z0-9.-]+\\.(?:com|org|net|edu|gov|co|in|io|app|dev|xyz|me|online|info|us|uk|ca)(?:\\/[^\\s]*)?)/gi;
    const parts = String(text).split(urlRegex);
    return parts.map((part, index) => {
      if (urlRegex.test(part)) {
        const href = /https?:\\/\\//i.test(part) ? part : \`https://\${part}\`;
        return (
          <a
            key={index} href={href} target="_blank" rel="noopener noreferrer"
            className="text-blue-500 hover:text-blue-700 underline break-all inline font-semibold cursor-pointer relative z-50 pointer-events-auto"
            onClick={(e) => e.stopPropagation()}
          >
            {part}
          </a>
        );
      }
      return part;
    });
  };

  const formatTextWithMarkdown = (text) => {
    if (!text) return null;
    const parts = String(text).split(/(\\**[^*]+\\**)/g);
    return (
      <span style={{ whiteSpace: 'pre-wrap' }}>
        {parts.map((part, index) => {
          if (part.startsWith('**') && part.endsWith('**')) {
            return <strong key={index} className="font-bold">{renderTextWithLinks(part.slice(2, -2))}</strong>;
          }
          return <React.Fragment key={index}>{renderTextWithLinks(part)}</React.Fragment>;
        })}
      </span>
    );
  };

  const handleDirectVoiceSend = (val) => sendMessage(val, true);
  const handleSendMessage = (e) => {
    e.preventDefault();
    sendMessage(inputText, false);
  };

  const renderMessageContent = (msg) => {
    return (
      <MessageBubbleContent 
        msg={msg} 
        waitingType={waitingType} 
        handleDirectVoiceSend={handleDirectVoiceSend} 
        formatTextWithMarkdown={formatTextWithMarkdown} 
        primaryColor={primaryColor} 
      />
    );
  };

  const handleFeedbackSubmit = async (rating) => {
    try {
      if (sessionId) {
        await axios.patch(\`\${hostUrl}/api/public/chat/sessions/\${sessionId}\`, { feedbackScore: rating }, { withCredentials: true });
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
      await axios.post(\`\${hostUrl}/api/public/chat/sessions/\${sessionId}/extract\`, { email: extractionEmail.trim() }, { withCredentials: true });
      setExtractionDone(true);
    } catch (err) {} finally {
      setExtractionLoading(false);
    }
  };

  const lastBotMsg = [...messages].reverse().find(m => m.role === 'bot' || m.role === 'assistant' || m.from === 'bot');
  let isDateInput = false;
  let isDateTimeInput = false;
  let isTimeInput = false;
  let dateLockPast = true;
  let timeMin = "09:00";
  let timeMax = "23:59";
  
  if (lastBotMsg) {
    const contentStr = lastBotMsg.content || lastBotMsg.text || '';
    let parsed = null;
    if (typeof contentStr === 'string' && contentStr.startsWith('{')) {
      try { parsed = JSON.parse(contentStr); } catch(e) {}
    }
    if (parsed && parsed.type === 'user_input') {
      if (parsed.validation === 'date') { isDateInput = true; dateLockPast = parsed.lockPast !== false; }
      else if (parsed.validation === 'datetime') { isDateTimeInput = true; }
      else if (parsed.validation === 'time') { isTimeInput = true; timeMin = parsed.min || "09:00"; timeMax = parsed.max || "23:59"; }
    }
  }

  const isP2PCallActive = p2pCallStatus === 'connected' || p2pCallStatus === 'connecting' || p2pCallStatus.startsWith('reconnecting');
  const voicemailEmail = inputText; 

  `;

  fs.writeFileSync(path, before + replacementCode + after);
  console.log("Replaced block successfully!");
} else {
  console.log("Could not find start/end regex for replacement");
}
