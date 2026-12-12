import React, { useState, useRef, useEffect, useCallback } from 'react';
import axios from 'axios';
import { Send, Bot, User, ThumbsUp, ThumbsDown, Menu, Mic, MicOff, Star, Mail, Check, X, MessageCircle, Minus } from 'lucide-react';
import { useChatPipeline } from '../hooks/useChatPipeline';
import { useVoiceEngine } from '../hooks/useVoiceEngine';
import { io } from "socket.io-client";


const HeroTypewriter = ({ phrases, primaryColor }) => {
  const [index, setIndex] = React.useState(0);
  const [subIndex, setSubIndex] = React.useState(0);
  const [reverse, setReverse] = React.useState(false);

  React.useEffect(() => {
    if (phrases.length === 0) return;
    if (index >= phrases.length) {
      setIndex(0);
      return;
    }

    if (subIndex === phrases[index].length + 1 && !reverse) {
      const timeout = setTimeout(() => {
        setReverse(true);
      }, 2000);
      return () => clearTimeout(timeout);
    }

    if (subIndex === 0 && reverse) {
      setReverse(false);
      setIndex((prev) => (prev + 1) % phrases.length);
      return;
    }

    const timeout = setTimeout(() => {
      setSubIndex((prev) => prev + (reverse ? -1 : 1));
    }, reverse ? 30 : 70);

    return () => clearTimeout(timeout);
  }, [subIndex, index, reverse, phrases]);

  return (
    <span style={{ color: primaryColor }} className="border-r-[3px] pr-1 font-black tracking-tight border-current">
      {phrases.length > 0 ? phrases[index % phrases.length].substring(0, subIndex) : ''}
      <style>{`
        span.border-current {
          animation: hero-blink 1s step-end infinite;
        }
        @keyframes hero-blink {
          50% { border-color: transparent; }
        }
      `}</style>
    </span>
  );
};

const extractJSON = (str) => {
  if (typeof str !== 'string') return null;
  let cleanStr = str.trim();
  if (cleanStr.startsWith('```')) {
    cleanStr = cleanStr.replace(/^```(?:json)?\n?/i, '');
    cleanStr = cleanStr.replace(/\n?```$/, '');
    cleanStr = cleanStr.trim();
  }
  if (cleanStr.startsWith('{') && cleanStr.endsWith('}')) {
    try {
      return JSON.parse(cleanStr);
    } catch (e) {
      return null;
    }
  }
  return null;
};

const MessageBubbleContent = ({ msg, waitingType, handleDirectVoiceSend, formatTextWithMarkdown, primaryColor }) => {
  const contentText = msg.content || msg.text;
  const isUserMessage = msg.role === 'user' || msg.from === 'user';
  const isSystemMessage = msg.role === 'system' || msg.from === 'system';
  
  if (isUserMessage || isSystemMessage) return formatTextWithMarkdown(contentText);

  const parsed = extractJSON(contentText);

  if (parsed) {
    if (parsed.type === 'text') {
      return (
        <div className="flex flex-col gap-2">
          {formatTextWithMarkdown(parsed.text)}
          {parsed.buttons && parsed.buttons.length > 0 && (
            <div className="flex flex-col gap-1 mt-2">
              {parsed.buttons.map((b, idx) => (
                <button 
                  key={idx} 
                  disabled={waitingType === 'handoff_lock'} 
                  onClick={() => handleDirectVoiceSend(b.label)} 
                  style={{ color: primaryColor, borderColor: `${primaryColor}40` }}
                  className="px-3 py-1.5 border text-xs font-bold rounded-lg transition-colors text-left w-full disabled:opacity-55 cursor-pointer hover:bg-slate-50 dark:hover:bg-blue-950/10"
                >
                  {b.label}
                </button>
              ))}
            </div>
          )}
        </div>
      );
    } else if (parsed.type === 'user_input') {
      return formatTextWithMarkdown(parsed.text);
    } else if (parsed.type === 'quick_reply') {
      return (
        <div className="flex flex-col gap-2">
          {formatTextWithMarkdown(parsed.text)}
          {parsed.replies && parsed.replies.length > 0 && (
            <div className="flex flex-wrap gap-2 mt-2">
              {parsed.replies.map((r, idx) => (
                <button 
                  key={idx} 
                  disabled={waitingType === 'handoff_lock'} 
                  onClick={() => handleDirectVoiceSend(r.label)} 
                  style={{ color: primaryColor, backgroundColor: `${primaryColor}12`, borderColor: `${primaryColor}30` }}
                  className="px-3 py-1.5 text-xs font-bold rounded-full transition-colors border disabled:opacity-55 cursor-pointer hover:brightness-95"
                >
                  {r.label}
                </button>
              ))}
            </div>
          )}
        </div>
      );
    } else if (parsed.type === 'image') {
      return <img src={parsed.url} className="w-48 rounded-lg shadow-sm" alt="Bot Output" />;
    } else if (parsed.type === 'gallery') {
      return (
        <div className="flex gap-3 overflow-x-auto w-[240px] py-2 snap-x scrollbar-thin">
          {parsed.cards && parsed.cards.map((card, idx) => (
            <div key={idx} className="min-w-[170px] bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden shadow-sm shrink-0 snap-center flex flex-col justify-between">
              <div>
                {(card.imageBase64 || card.image) && (
                  <img src={card.imageBase64 || card.image} className="w-full h-24 object-cover border-b dark:border-slate-800" alt="Gallery Card"/>
                )}
                <div className="p-3">
                  <h4 className="text-xs font-bold text-slate-800 dark:text-slate-200 truncate">{card.heading}</h4>
                  <p className="text-[10px] text-slate-500 mt-1 line-clamp-2 leading-normal">{card.subtitle}</p>
                </div>
              </div>
              {card.buttonLabel && (
                <div className="p-3 pt-0">
                  <button 
                    disabled={waitingType === 'handoff_lock'} 
                    onClick={() => handleDirectVoiceSend(card.buttonLabel)} 
                    className="w-full py-1 bg-slate-50 dark:bg-slate-850 border dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 text-[10px] font-bold rounded-lg transition-colors disabled:opacity-50 cursor-pointer"
                  >
                    {card.buttonLabel}
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      );
    }
  }

  return formatTextWithMarkdown(contentText);
};

export default function EmbeddableWidget({ 
  hostUrl, 
  agentId, 
  defaultMode = '', 
  autoOpen = false,
  primaryColor = '#714b67',
  botName = '',
  botAvatar = '',
  welcomeMessage = '',
  position = 'bottom-right'
}) {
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
  const [voicemailEmail, setVoicemailEmail] = useState('');

  const chatEndRef = useRef(null);
  const widgetInputRef = useRef(null);
  const isVoiceCallRef = useRef(isVoiceCall);
  const isMutedRef = useRef(isMuted);

  useEffect(() => { isVoiceCallRef.current = isVoiceCall; }, [isVoiceCall]);
  useEffect(() => { isMutedRef.current = isMuted; }, [isMuted]);

  useEffect(() => {
    if (isEnded) {
      if (audio.isSpeaking && typeof audio.stopSpeaking === 'function') audio.stopSpeaking();
      if (audio.voiceModeActive && typeof audio.setVoiceModeActive === 'function') audio.setVoiceModeActive(false);
      setIsVoiceCall(false);
      setIsMuted(false);
    }
  }, [isEnded, audio]);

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
              { id: `demo-user-1`, role: 'user', content: "Hi, I'm interested in the 2 BHK apartment listing." },
              { id: `demo-bot-1`, role: 'bot', content: "Great! 🏢 Let's get you in touch with our broker. May I know your preferred budget range and when you're looking to move?" }
            ]);
          } else if (ind === 'restaurants') {
            setMessages([
              { id: `demo-user-1`, role: 'user', content: "I'd like to book a table for 4 people tonight at 7 PM." },
              { id: `demo-bot-1`, role: 'bot', content: "Perfect! 📅 I have table slots available at 7:00 PM and 7:30 PM. Would you like me to lock in the 7:00 PM slot under your name?" }
            ]);
          } else if (ind === 'itsupport') {
            setMessages([
              { id: `demo-user-1`, role: 'user', content: "I've been locked out of my corporate email account." },
              { id: `demo-bot-1`, role: 'bot', content: "No worries! 🔐 Let's resolve this. I've sent a secure password reset link to your registered recovery phone number ending in *3849." }
            ]);
          } else if (ind === 'healthcare') {
            setMessages([
              { id: `demo-user-1`, role: 'user', content: "Can I book a consultation with Dr. Smith tomorrow?" },
              { id: `demo-bot-1`, role: 'bot', content: "Let me check Dr. Smith's calendar... 🩺 He is free at 10:00 AM and 2:30 PM tomorrow. Please select a time slot to proceed." }
            ]);
          } else if (ind === 'ecommerce') {
            setMessages([
              { id: `demo-user-1`, role: 'user', content: "Where is my package? Order ID: #82941." },
              { id: `demo-bot-1`, role: 'bot', content: "Let me fetch that for you... 📦 Your package is currently out for delivery by DHL and is expected to arrive today before 5:00 PM!" }
            ]);
          } else if (ind === 'banking') {
            setMessages([
              { id: `demo-user-1`, role: 'user', content: "What are your current home loan interest rates?" },
              { id: `demo-bot-1`, role: 'bot', content: "Our current home loan rates start at 📈 6.8% APR for premium members. Would you like to run a quick monthly payment calculation?" }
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
        await axios.patch(`${hostUrl}/api/public/chat/sessions/${sessionId}`, { 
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
      audio.silence();
      audio.stopListening();
      if (sessionId) audio.stopRecording(sessionId);
      audio.setVoiceModeActive(false);
      setIsVoiceCall(false);
      isVoiceCallRef.current = false;
      setIsMuted(false);
      isMutedRef.current = false;
    } else {
      audio.silence();
      audio.setVoiceModeActive(true);
      setIsVoiceCall(true);
      isVoiceCallRef.current = true;
      setMicError(null);
      audio.startListening(null, sessionId);
    }
  };

  const renderTextWithLinks = (text) => {
    if (!text) return null;
    const urlRegex = /(https?:\/\/[^\s]+|www\.[^\s]+|[a-zA-Z0-9.-]+\.(?:com|org|net|edu|gov|co|in|io|app|dev|xyz|me|online|info|us|uk|ca)(?:\/[^\s]*)?)/gi;
    const parts = String(text).split(urlRegex);
    return parts.map((part, index) => {
      if (urlRegex.test(part)) {
        const href = /https?:\/\//i.test(part) ? part : `https://${part}`;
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
    const parts = String(text).split(/(\**[^*]+\**)/g);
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

  const handleDirectVoiceSend = (val) => sendMessage(val, false);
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
        await axios.patch(`${hostUrl}/api/public/chat/sessions/${sessionId}`, { feedbackScore: rating }, { withCredentials: true });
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
      await axios.post(`${hostUrl}/api/public/chat/sessions/${sessionId}/extract`, { email: extractionEmail.trim() }, { withCredentials: true });
      setExtractionDone(true);
    } catch (err) {} finally {
      setExtractionLoading(false);
    }
  };

  const handleStopVoicemail = () => {
    if (sessionId) audio.stopRecording(sessionId);
    setWaitingType(null);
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

  return (
    <div className="font-sans fixed inset-0 pointer-events-none z-[999999] w-full h-full">
      {!isOpen && (
        <div className={`fixed bottom-6 ${position === 'bottom-left' ? 'left-6' : 'right-6'} flex flex-col items-end gap-3 z-[99999] animate-fade-in pointer-events-auto`}>
          {showLaunchers && (
            <div className="flex flex-col items-end gap-2 animate-slide-up mb-1">
              {(!defaultMode || defaultMode === 'chat') && (
                <button 
                  onClick={() => { startEngine(false); setShowLaunchers(false); }} 
                  style={{ backgroundColor: "#714b67" }}
                  className="h-12 px-5 rounded-full text-white font-bold flex items-center gap-2 shadow-lg hover:shadow-xl hover:brightness-95 hover:scale-105 transition-all duration-300 cursor-pointer"
                >
                  <MessageCircle size={18} />
                  <span className="text-sm font-semibold">Chat</span>
                </button>
              )}
              {(!defaultMode || defaultMode === 'voice') && (
                <button 
                  onClick={() => { startEngine(true); setShowLaunchers(false); }} 
                  style={{ backgroundColor: "#714b67" }}
                  className="h-12 px-5 rounded-full text-white font-bold flex items-center gap-2 shadow-lg hover:shadow-xl hover:brightness-95 hover:scale-105 transition-all duration-300 cursor-pointer"
                >
                  <Mic size={18} className="text-white animate-pulse" />
                  <span className="text-sm font-semibold">Call</span>
                </button>
              )}
            </div>
          )}
          
          <button 
            onClick={() => setShowLaunchers(!showLaunchers)} 
            style={{ backgroundColor: "#714b67" }}
            className="w-14 h-14 rounded-full flex items-center justify-center shadow-lg hover:shadow-xl hover:scale-105 transition-all duration-300 cursor-pointer border border-white/20"
          >
            <img 
              src={favSrc} 
              alt="Voxora Logo" 
              onError={(e) => {
                const base = hostUrl ? (hostUrl.endsWith('/') ? hostUrl.slice(0, -1) : hostUrl) : '';
                const fallback = base + '/voxora_favicon_light.png?v=4';
                if (favSrc !== fallback) {
                  setFavSrc(fallback);
                }
              }}
              className="w-8 h-8 object-contain" 
            />
          </button>
        </div>
      )}

      {isOpen && (
        <div className={`fixed bottom-6 ${position === 'bottom-left' ? 'left-6' : 'right-6'} flex flex-col items-end gap-3 z-[99999] pointer-events-auto w-[570px] max-w-[calc(100vw-48px)] h-[650px] max-h-[calc(100dvh-48px)]`}>
          {/* Minimized call status bar */}
          {isMinimized ? (
            <div 
              onClick={() => setIsMinimized(false)}
              style={{ backgroundColor: "#5d3a52" }}
              className="w-full h-full rounded-xl shadow-2xl flex items-center justify-between px-3 text-white z-[99999] cursor-pointer hover:brightness-110 transition-all duration-300"
            >
              <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 bg-emerald-500 rounded-full animate-pulse"></span>
                <span className="text-[11px] font-bold tracking-wide uppercase">
                  {isVoiceCall ? "📞 Call is Active" : "💬 Chat is Minimized"}
                </span>
              </div>
              <span className="text-[10px] font-semibold underline opacity-90">Restore</span>
            </div>
          ) : (
            <div className="w-full h-full bg-white dark:bg-slate-950 rounded-2xl shadow-2xl overflow-hidden flex flex-col border border-slate-200 dark:border-slate-800/80 z-[99999]">
              {/* Header */}
              <div style={{ backgroundColor: "#5d3a52" }} className="h-14 text-white flex items-center px-4 justify-between shrink-0">
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 bg-white rounded-full flex items-center justify-center overflow-hidden">
                    <img src={`${hostUrl}/voxora_favicon.png`} alt="Voxora" className="w-5 h-5 object-contain" style={{ filter: 'none' }} />
                  </div>
                  <div className="flex flex-col">
                    <span className="font-semibold text-xs text-white">Welcome to Voxora</span>
                    <span className="text-[9px] opacity-75">
                      {isVoiceCall 
                        ? (isP2PCallActive 
                            ? (p2pCallStatus.startsWith('reconnecting') ? `⚠️ ${p2pCallStatus.toUpperCase()}` : "🎙️ P2P CALL ACTIVE")
                            : (micError 
                                ? `⚠️ Mic Blocked: ${micError === 'not-allowed' ? 'Check Permission' : micError}`
                                : (isMuted ? "🎙️ Call Muted (Types output)" : "🎙️ Hands-free Stream active"))) 
                        : "⚡ Real-time chat online"}
                    </span>
                  </div>
                </div>
                <div className="flex items-center gap-2" onMouseDown={(e) => e.stopPropagation()}>
                  {isVoiceCall && (
                    <button 
                      onClick={toggleVoiceMode}
                      className={`p-1.5 rounded-full transition-all ${isVoiceCall && !isMuted ? 'bg-red-500 text-white animate-pulse' : 'text-white/80 hover:text-white'} disabled:opacity-40 cursor-pointer`}
                      title={isVoiceCall ? (isMuted ? "Unmute Mic" : "Mute Mic") : "Turn on Voice Mode"}
                    >
                      {isVoiceCall && !isMuted ? <Mic size={16} /> : <MicOff size={16} />}
                    </button>
                  )}
                  {/* Minimize button */}
                  <button 
                    onClick={() => setIsMinimized(true)}
                    className="p-1 rounded text-white/80 hover:text-white hover:bg-white/10 transition-all cursor-pointer"
                    title="Minimize window"
                  >
                    <Minus size={18} />
                  </button>
                  <button 
                    onClick={() => {
                      if (audio.onSilenceCutCall) audio.onSilenceCutCall();
                    }} 
                    disabled={isEnded}
                    className="px-2 py-1 ml-1 text-xs font-semibold rounded text-white bg-red-500 hover:bg-red-600 transition-all disabled:opacity-40 cursor-pointer whitespace-nowrap"
                    title="End Session"
                  >
                    {isVoiceCall ? 'End Call' : 'End Chat'}
                  </button>
                </div>
              </div>

              {/* Chat Body */}
              <div className="flex-1 overflow-y-auto p-4 space-y-4 bg-white dark:bg-[#0b1329]">
                <div 
                  className={`flex flex-col justify-end transition-all duration-700 ease-in-out overflow-hidden ${
                    userInteracted ? 'max-h-0 opacity-0 mb-0' : 'max-h-96 opacity-100 mb-6 mt-4'
                  }`}
                >
                  <h2 className="text-[28px] text-slate-800 dark:text-slate-100 mb-1 font-medium tracking-tight">Hello!</h2>
                  <h1 className="text-[32px] leading-tight font-bold text-slate-900 dark:text-white mb-1 tracking-tight">I can help you with</h1>
                  <div className="text-[32px] font-bold h-12 flex items-center">
                    <HeroTypewriter 
                      phrases={['account management', 'booking appointments', 'answering FAQs', 'customer support']} 
                      primaryColor={primaryColor} 
                    />
                  </div>
                </div>
                {messages.map((msg, index) => {
                  const isUser = msg.role === 'user' || msg.from === 'user';
                  const isSystem = msg.role === 'system' || msg.from === 'system';

                  if (isSystem) {
                    return (
                      <div key={msg.id || index} className="flex justify-center w-full my-2">
                        <div className="max-w-[90%] text-center text-[10px] text-slate-500 dark:text-slate-400 bg-slate-100/50 dark:bg-slate-900/30 px-3 py-1.5 rounded-full border border-slate-200/30 dark:border-slate-800/20 italic font-medium">
                          {renderMessageContent(msg)}
                        </div>
                      </div>
                    );
                  }

                  return (
                    <div key={msg.id || index} className={`flex ${isUser ? 'justify-end' : 'justify-start'}`}>
                      <div 
                        style={isUser ? { backgroundColor: `${primaryColor}15`, borderColor: `${primaryColor}30`, color: primaryColor } : {}}
                        className={`max-w-[85%] rounded-xl p-3 text-xs leading-relaxed break-words ${isUser ? 'rounded-br-none border' : 'bg-slate-100 dark:bg-slate-900 text-slate-800 dark:text-slate-200 border border-slate-200/50 dark:border-slate-800/80 rounded-bl-none'}`}
                      >
                        {renderMessageContent(msg)}
                      </div>
                    </div>
                  );
                })}

                {isTyping && (
                  <div className="flex justify-start">
                    <div className="bg-slate-100 dark:bg-slate-900 p-2.5 rounded-lg rounded-bl-none flex items-center gap-1 border border-slate-200/50 dark:border-slate-800/80">
                      <span className="w-1.5 h-1.5 bg-slate-400 rounded-full animate-bounce"></span>
                      <span className="w-1.5 h-1.5 bg-slate-400 rounded-full animate-bounce" style={{ animationDelay: '0.15s' }}></span>
                      <span className="w-1.5 h-1.5 bg-slate-400 rounded-full animate-bounce" style={{ animationDelay: '0.3s' }}></span>
                      {waitingType === 'handoff_lock' && (
                        <span className="text-[9px] text-slate-500 font-bold ml-1 uppercase tracking-wider animate-pulse">Connecting...</span>
                      )}
                    </div>
                  </div>
                )}
                <div ref={chatEndRef} />
              </div>
              
              {/* Footer controls */}
              <div className="p-3 bg-white dark:bg-[#0b1329] border-t border-slate-100 dark:border-slate-800 shrink-0">
                {isEnded ? (
                  <div className="flex flex-col items-center justify-center py-2 px-1 animate-fade-in">
                    {!hasSubmittedFeedback ? (
                      <div className="w-full text-center space-y-2">
                        <p className="text-[11px] font-bold text-slate-605 dark:text-slate-350 flex items-center justify-center gap-1.5">
                          <span>How would you rate this conversation?</span>
                          <span className="text-slate-300 dark:text-slate-700">•</span>
                          <button
                            onClick={() => startEngine(isVoiceCall)}
                            className="text-blue-500 hover:text-blue-600 hover:underline font-bold transition-all cursor-pointer"
                          >
                            Restart
                          </button>
                        </p>
                        <div className="flex justify-center items-center gap-1.5">
                          {[1, 2, 3, 4, 5].map((star) => (
                            <button
                              key={star}
                              onClick={() => handleFeedbackSubmit(star)}
                              onMouseEnter={() => setHoverRating(star)}
                              onMouseLeave={() => setHoverRating(0)}
                              className="text-amber-400 hover:text-amber-500 hover:scale-110 transition-all cursor-pointer"
                            >
                              <Star
                                size={20}
                                fill={(hoverRating || feedbackRating) >= star ? "currentColor" : "none"}
                                strokeWidth={2}
                                className="stroke-current"
                              />
                            </button>
                          ))}
                        </div>
                        <button
                          onClick={() => setHasSubmittedFeedback(true)}
                          className="text-[9px] text-slate-400 hover:text-slate-500 underline font-semibold mt-1 cursor-pointer"
                        >
                          Skip Feedback
                        </button>
                      </div>
                    ) : (
                      <div className="w-full text-center space-y-2 animate-fade-in">
                        {!extractionDone && !extractionLoading ? (
                          <form onSubmit={handleExtractionSubmit} className="w-full">
                             <p className="text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1.5 flex items-center justify-center gap-1">
                               <Mail size={12} className="text-blue-500" /> Save chat transcript to email?
                             </p>
                             <div className="flex items-center gap-2 border border-slate-200 dark:border-slate-800 rounded-xl px-2.5 py-1.5 bg-slate-50 dark:bg-slate-900/50">
                               <input
                                 type="email"
                                 required
                                 placeholder="Enter your email address..."
                                 value={extractionEmail}
                                 onChange={(e) => setExtractionEmail(e.target.value)}
                                 className="flex-1 bg-transparent text-[11px] outline-none text-slate-700 dark:text-slate-200"
                               />
                               <button
                                 type="submit"
                                 disabled={!extractionEmail.trim()}
                                 className="text-blue-500 hover:text-blue-600 font-bold text-[11px] px-1.5 py-0.5 transition-colors disabled:opacity-50 cursor-pointer"
                               >
                                 Send
                               </button>
                             </div>
                          </form>
                        ) : extractionLoading ? (
                          <div className="flex items-center justify-center gap-2 text-[11px] text-slate-500 dark:text-slate-400 py-1">
                            <span className="w-3.5 h-3.5 border-2 border-blue-500 border-t-transparent rounded-full animate-spin"></span>
                            <span>Sending transcript...</span>
                          </div>
                        ) : (
                          <div className="flex flex-col items-center justify-center gap-0.5 text-slate-800 dark:text-slate-200 py-0.5">
                            <div className="w-6 h-6 rounded-full bg-emerald-100 dark:bg-emerald-950/30 flex items-center justify-center text-emerald-600 dark:text-emerald-400">
                              <Check size={12} strokeWidth={3} />
                            </div>
                            <span className="text-[11px] font-bold text-slate-600 dark:text-slate-300">
                              Transcript sent successfully!
                            </span>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                ) : waitingType === 'voicemail_recording' ? (
                  <div className="flex flex-col items-center gap-3 py-2 animate-fade-in">
                    <div className="flex items-center gap-2">
                      <span className="w-2.5 h-2.5 bg-red-500 rounded-full animate-pulse"></span>
                      <span className="text-[11px] font-bold text-red-600 dark:text-red-400 uppercase tracking-wider">Recording Voicemail...</span>
                    </div>
                    <button
                      onClick={handleStopVoicemail}
                      className="px-5 py-2 bg-red-500 hover:bg-red-600 text-white text-[10px] font-bold rounded-lg shadow-sm transition-colors cursor-pointer flex items-center gap-1.5"
                    >
                      <span className="w-2.5 h-2.5 bg-white rounded-sm"></span>
                      Stop Voicemail
                    </button>
                  </div>
                ) : (
                  <form onSubmit={handleSendMessage} className="flex items-center gap-2">
                    {isVoiceCall && (
                      <button 
                        type="button"
                        onClick={toggleVoiceMode}
                        className={`p-1.5 rounded-full transition-all ${isVoiceCall && !isMuted ? 'bg-red-500 text-white animate-pulse' : 'text-slate-400 hover:text-blue-500'} disabled:opacity-40 cursor-pointer`}
                        title={isMuted ? "Unmute Mic" : "Mute Mic"}
                      >
                        {isVoiceCall && !isMuted ? <Mic size={18} /> : <MicOff size={18} />}
                      </button>
                    )}
                    <input 
                      ref={widgetInputRef}
                      autoFocus
                      type={waitingType === 'voicemail_email_input' ? 'email' : isDateTimeInput ? "datetime-local" : isDateInput ? "date" : isTimeInput ? "time" : "text"} 
                      min={isDateTimeInput ? (() => { 
                        const d = new Date(); 
                        return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}T${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; 
                      })() : isDateInput && dateLockPast ? (() => { 
                        const d = new Date(); 
                        return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; 
                      })() : isTimeInput ? timeMin : undefined}
                      max={isTimeInput ? timeMax : undefined}
                      value={waitingType === 'voicemail_email_input' ? voicemailEmail : inputText}
                      onChange={(e) => waitingType === 'voicemail_email_input' ? setVoicemailEmail(e.target.value) : setInputText(e.target.value)}
                      placeholder={
                        waitingType === 'handoff_lock' 
                          ? "Connecting to representative..." 
                          : waitingType === 'voicemail_decision'
                            ? "Type 'Leave Voicemail' or 'Continue waiting'..."
                            : waitingType === 'voicemail_email_input'
                              ? "Enter your email address..."
                              : (!window.SpeechRecognition && !window.webkitSpeechRecognition)
                                ? "Voice input unsupported in browser..."
                                : audio.isListening 
                                  ? "Listening closely..." 
                                  : "Type your message ..."
                      }
                      disabled={isEnded}
                      className="flex-1 bg-transparent text-xs outline-none text-slate-700 dark:text-slate-200 disabled:text-slate-400 dark:disabled:text-slate-500"
                    />
                    <button 
                      type="submit"
                      disabled={waitingType === 'voicemail_email_input' ? !voicemailEmail.trim() : !inputText.trim()}
                      style={{ color: primaryColor }}
                      className="disabled:opacity-50 transition-colors cursor-pointer"
                    >
                      <Send size={18} />
                    </button>
                  </form>
                )}
                <div className="text-center mt-1.5">
                  <span className="text-[8px] text-slate-400 font-semibold flex items-center justify-center gap-0.5">
                    ⚡ by Voxora {isVoiceCall && "• 🎙️ Hands-free Active"}
                  </span>
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

