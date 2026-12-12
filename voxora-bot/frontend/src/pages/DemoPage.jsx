/**
 * @file DemoPage.jsx
 * @description Interactive sandbox simulation environment. Allows real-time validation of chatbot flows 
 * over simulated channels, support for web sockets, chat transcripts, and voice calls.
 */
import React, { useState, useRef, useEffect, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { Send, MoreHorizontal, Bot, User, ThumbsUp, ThumbsDown, Menu, ArrowLeft, Mic, MicOff, Star, Mail, Check, Clock, X } from 'lucide-react';
import API from '../utils/apiClient';
import { useChatPipeline } from '../hooks/useChatPipeline';
import { useVoiceEngine } from '../hooks/useVoiceEngine';
import { io } from "socket.io-client";

import InlineFeedback from '../components/InlineFeedback';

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

const MessageBubbleContent = ({ msg, waitingType, handleDirectVoiceSend, formatTextWithMarkdown }) => {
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
                  className="px-3 py-1.5 border border-blue-200 dark:border-blue-800 text-blue-600 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-950/30 text-xs font-bold rounded-lg transition-colors text-left w-full disabled:opacity-55"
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
                  className="px-3 py-1.5 bg-blue-50 dark:bg-blue-950/20 text-blue-600 dark:text-blue-400 hover:bg-blue-100 dark:hover:bg-blue-900/30 text-xs font-bold rounded-full transition-colors border border-blue-200 dark:border-blue-900/50 disabled:opacity-55"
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
        <div className="flex gap-3 overflow-x-auto w-[250px] py-2 snap-x scrollbar-thin">
          {parsed.cards && parsed.cards.map((card, idx) => (
            <div key={idx} className="min-w-[180px] bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden shadow-sm shrink-0 snap-center flex flex-col justify-between">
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
                    className="w-full py-1 bg-slate-50 dark:bg-slate-850 border dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 text-[10px] font-bold rounded-lg transition-colors disabled:opacity-50"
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

let globalInitPromise = null;
let speechPromise = Promise.resolve();

export default function DemoPage() {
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
    sttChars, ttsChars,
    isSpeakingSpeechQueue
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
    if (isEnded) {
      if (audio.isSpeaking && typeof audio.stopSpeaking === 'function') audio.stopSpeaking();
      if (audio.voiceModeActive && typeof audio.setVoiceModeActive === 'function') audio.setVoiceModeActive(false);
      setIsVoiceCall(false);
      setIsMuted(false);
    }
  }, [isEnded, audio]);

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
      audio.silence();
      audio.stopListening();
      if (sessionId) audio.stopRecording(sessionId);
      audio.setVoiceModeActive(false);
      setIsVoiceCall(false);
      setIsMuted(false);
    } else {
      audio.silence();
      audio.setVoiceModeActive(true);
      setIsVoiceCall(true);
      audio.startListening(null, sessionId);
    }
  };

  const handleEndSession = async () => {
    audio.silence();
    audio.stopListening();
    if (sessionId) audio.stopRecording(sessionId);
    audio.setVoiceModeActive(false);
    setIsVoiceCall(false);
    setIsMuted(false);
    
    if (sessionId && !isEnded) {
      try {
        await API.patch(`/chat/sessions/${sessionId}`, { 
          status: 'completed',
          variables: { sys_stt_chars: sttChars, sys_tts_chars: ttsChars }
        });
      } catch (err) {}
    }
    setIsEnded(true);
  };

  const handleFeedbackSubmit = async (rating) => {
    try {
      if (sessionId) {
        await API.patch(`/chat/sessions/${sessionId}`, { feedbackScore: rating });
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
      await API.post(`/chat/sessions/${sessionId}/extract`, { email: extractionEmail.trim() });
      setExtractionDone(true);
    } catch (err) {} finally {
      setExtractionLoading(false);
    }
  };

  const formatTextWithMarkdown = (text) => {
    if (!text) return null;
    const parts = String(text).split(/(\**[^*]+\**)/g);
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

  const handleDirectVoiceSend = (val) => sendMessage(val, false);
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

  return (
    <div className="w-screen h-screen bg-slate-50 dark:bg-[#090d16] flex items-center justify-center font-sans">
      <div className="w-full max-w-sm h-[600px] bg-white dark:bg-slate-950 rounded-xl shadow-2xl overflow-hidden flex flex-col border border-slate-200 dark:border-slate-800">
        
        {/* Header */}
        <div style={{ backgroundColor: '#5d3a52' }} className="h-14 text-white flex items-center px-4 justify-between shrink-0">
          <div className="flex items-center gap-3">
            <button 
              onClick={() => navigate('/dashboard')} 
              className="text-white/80 hover:text-white transition-colors"
              title="Back to Dashboard"
            >
              <ArrowLeft size={20} />
            </button>
            <div className="w-8 h-8 bg-white rounded-full flex items-center justify-center overflow-hidden">
              <img src="/voxora_favicon.png" alt="Voxora" className="w-5 h-5 object-contain" />
            </div>
            <span className="font-semibold text-sm">Need Help? Ask {agentName}</span>
          </div>
          
          <div className="flex items-center gap-1.5">
          {new URLSearchParams(window.location.search).get('mode') === 'voice' && (
            <div className="flex items-center gap-1.5">
              <button 
                onClick={toggleVoiceMode}
                disabled={waitingType === 'handoff_lock'}
                className={`p-1.5 rounded-full transition-all ${isP2PCallActive ? (isMuted ? 'bg-orange-500 text-white' : 'bg-green-500 text-white animate-pulse') : audio.voiceModeActive ? 'bg-red-500 text-white animate-pulse' : 'text-white/80 hover:text-white'} disabled:opacity-40`}
                title={isP2PCallActive ? (isMuted ? "Unmute Mic" : "Mute Mic") : audio.voiceModeActive ? "Turn off Voice Mode" : "Turn on Voice Mode"}
              >
                {isP2PCallActive ? (isMuted ? <MicOff size={20} /> : <Mic size={20} />) : audio.voiceModeActive ? <Mic size={20} /> : <MicOff size={20} />}
              </button>
              <button 
                onClick={() => setSpeakerOn(prev => !prev)}
                disabled={waitingType === 'handoff_lock'}
                className={`p-1.5 rounded-full transition-all ${speakerOn ? 'bg-indigo-500 text-white' : 'text-white/80 hover:text-white'} disabled:opacity-40`}
                title={speakerOn ? "Mute Speaker" : "Unmute Speaker"}
              >
                {speakerOn ? (
                  <svg size={20} width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                    <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"></polygon>
                    <path d="M19.07 4.93a10 10 0 0 1 0 14.14M15.54 8.46a5 5 0 0 1 0 7.07"></path>
                  </svg>
                ) : (
                  <svg size={20} width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" style={{ opacity: 0.6 }}>
                    <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"></polygon>
                    <line x1="23" y1="9" x2="17" y2="15"></line>
                    <line x1="17" y1="9" x2="23" y2="15"></line>
                  </svg>
                )}
              </button>
            </div>
          )}
            <button 
              onClick={handleEndSession}
              disabled={isEnded || waitingType === 'handoff_lock'}
              className="px-3 py-1.5 ml-2 text-xs font-semibold rounded-md text-white bg-red-500 hover:bg-red-600 transition-all disabled:opacity-40"
              title="End Session"
            >
              {(isVoiceCall || isP2PCallActive) ? 'End Call' : 'End Chat'}
            </button>
          </div>
        </div>

        {/* Token Usage Metric Strip */}
        <div className="bg-slate-800 px-4 py-1.5 flex justify-between items-center text-[9px] font-bold text-slate-400 uppercase tracking-widest border-b border-slate-700 shrink-0 select-none">
          <span className="truncate max-w-[150px]">
            {isP2PCallActive ? (p2pCallStatus.startsWith('reconnecting') ? p2pCallStatus.toUpperCase() : 'P2P CALL ACTIVE') : 'Demo Mode'}
          </span>
          <div className="flex items-center gap-3">
            <span className="text-emerald-450 font-mono tracking-normal lowercase flex items-center gap-1.5 bg-slate-900/50 px-2 py-0.5 rounded border border-slate-700/60 normal-case">
              <span>STT: <strong className="text-emerald-400 font-black">{sttChars}</strong> chars</span>
              <span className="text-slate-600">|</span>
              <span>TTS: <strong className="text-emerald-400 font-black">{ttsChars}</strong> chars</span>
            </span>
            {audio.voiceModeActive && <span className="text-rose-450 animate-pulse font-mono font-black">🎙️ LIVE</span>}
          </div>
        </div>

        {/* Chat Area */}
        <div className="flex-1 overflow-y-auto p-4 space-y-4 bg-white dark:bg-[#0b1329]">
          {messages.map((msg, index) => {
            const isUser = msg.role === 'user' || msg.from === 'user';
            const isSystem = msg.role === 'system' || msg.from === 'system';

            if (isSystem) {
              return (
                <div key={msg.id || index} className="flex justify-center w-full my-2">
                  <div className="max-w-[90%] text-center text-xs text-slate-500 dark:text-slate-400 bg-slate-100/50 dark:bg-slate-900/30 px-3.5 py-1.5 rounded-full border border-slate-200/30 dark:border-slate-800/20 italic font-medium">
                    <MessageBubbleContent msg={msg} waitingType={waitingType} handleDirectVoiceSend={handleDirectVoiceSend} formatTextWithMarkdown={formatTextWithMarkdown} />
                  </div>
                </div>
              );
            }

            return (
              <div key={msg.id || index} className={`flex ${isUser ? 'justify-end' : 'justify-start'}`}>
                <div className={`max-w-[85%] rounded-lg p-3 text-sm break-words ${isUser ? 'bg-blue-50 dark:bg-blue-900/40 text-slate-800 dark:text-slate-250 border border-blue-100/50 dark:border-blue-900/30 rounded-br-none' : 'bg-slate-100 dark:bg-slate-900 text-slate-800 dark:text-slate-200 border border-slate-200/50 dark:border-slate-800/80 rounded-bl-none'}`}>
                  <MessageBubbleContent msg={msg} waitingType={waitingType} handleDirectVoiceSend={handleDirectVoiceSend} formatTextWithMarkdown={formatTextWithMarkdown} />
                </div>
              </div>
            );
          })}
          
          {isTyping && (
            <div className="flex justify-start">
              <div className="bg-slate-100 dark:bg-slate-900 p-3 rounded-lg rounded-bl-none flex items-center gap-1 border border-slate-200/50 dark:border-slate-800/80">
                <span className="w-2 h-2 bg-slate-400 rounded-full animate-bounce"></span>
                <span className="w-2 h-2 bg-slate-400 rounded-full animate-bounce" style={{ animationDelay: '0.15s' }}></span>
                <span className="w-2 h-2 bg-slate-400 rounded-full animate-bounce" style={{ animationDelay: '0.3s' }}></span>
                {waitingType === 'handoff_lock' && (
                  <span className="text-[10px] text-slate-500 font-bold ml-1 uppercase tracking-wider animate-pulse">Connecting...</span>
                )}
              </div>
            </div>
          )}
          <div ref={chatEndRef} />
        </div>

        {/* Input Area */}
        <div className="p-3 bg-white dark:bg-[#0b1329] border-t border-slate-100 dark:border-slate-800 shrink-0">
          {isEnded ? (
            <InlineFeedback 
              sessionId={sessionId} 
              showClose={false}
              onRatingSubmit={handleFeedbackSubmit} 
              hasSubmittedFeedback={hasSubmittedFeedback} 
              setHasSubmittedFeedback={setHasSubmittedFeedback}
              extractionEmail={extractionEmail}
              setExtractionEmail={setExtractionEmail}
              extractionLoading={extractionLoading}
              setExtractionLoading={setExtractionLoading}
              extractionDone={extractionDone}
              setExtractionDone={setExtractionDone}
            />
          ) : waitingType === 'voicemail_recording' ? (
            <div className="flex flex-col items-center gap-3 py-2">
              <div className="flex items-center gap-2">
                <span className="w-3 h-3 bg-red-500 rounded-full animate-pulse"></span>
                <span className="text-xs font-bold text-red-600 dark:text-red-400 uppercase tracking-wider">Recording Voicemail...</span>
              </div>
              <button
                onClick={handleStopVoicemail}
                className="px-6 py-2.5 bg-red-500 hover:bg-red-600 text-white text-xs font-black rounded-xl shadow-md transition-colors cursor-pointer flex items-center gap-2"
              >
                <span className="w-3 h-3 bg-white rounded-sm"></span>
                Stop Voicemail
              </button>
            </div>
          ) : (
            <form onSubmit={handleSendMessage} className="flex items-center gap-3">
              <input 
                ref={inputRef}
                autoFocus
                type={waitingType === 'voicemail_email_input' ? 'email' : isDateInput ? "date" : isTimeInput ? "time" : "text"} 
                min={isDateInput ? (() => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; })() : isTimeInput ? "09:00" : undefined}
                max={isTimeInput ? "23:59" : undefined}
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
                disabled={isTyping || waitingType === 'handoff_lock' || audio.isSpeaking || isSpeakingSpeechQueue}
                className="flex-1 bg-transparent text-sm outline-none text-slate-700 dark:text-slate-200 disabled:text-slate-400 dark:disabled:text-slate-500"
              />
              <button 
                type="submit"
                disabled={(waitingType === 'voicemail_email_input' ? !voicemailEmail.trim() : !inputText.trim()) || isTyping || waitingType === 'handoff_lock' || audio.isSpeaking || isSpeakingSpeechQueue}
                className="text-[#5d3a52] hover:text-[#452b3d] disabled:opacity-50 transition-colors"
              >
                <Send size={20} />
              </button>
            </form>
          )}
          <div className="text-center mt-2">
            <span className="text-[10px] text-slate-400 font-semibold flex items-center justify-center gap-1">
              ⚡ by Voxora {audio.voiceModeActive && "• 🎙️ Hands-free Active"}
            </span>
          </div>
        </div>

      </div>
    </div>
  );
}
