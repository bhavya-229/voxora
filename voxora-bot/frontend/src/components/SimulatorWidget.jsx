import axios from 'axios';
import {
  Activity,
  ChevronLeft,
  Clock,
  Globe,
  MessageCircle,
  RefreshCcw,
  Send,
  X,
  Mic,
  MicOff,
  Volume2,
  VolumeX,
  Star,
  Check,
  Mail
} from 'lucide-react';
import { useEffect, useRef, useState, useCallback } from 'react';
import API from '../utils/apiClient';
import { useChatPipeline } from '../hooks/useChatPipeline';
import { useVoiceEngine } from '../hooks/useVoiceEngine';
import { io } from "socket.io-client";

// import InlineFeedback from '../../LiveChat/src/components/InlineFeedback';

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

const MessageBubbleContent = ({ 
  text, 
  viewMode, 
  waitingType, 
  audio, 
  pushMessage, 
  userMsg, 
  setInput, 
  handleSend, 
  formatTextWithMarkdown,
  setLightboxImg
}) => {
  if (!text) return null;
  const parsed = extractJSON(text);

  if (parsed) {
    if (parsed.type === 'text' || parsed.type === 'user_input' || parsed.type === 'quick_reply') {
      const mainText = parsed.text || '';
      const buttons = parsed.buttons || [];
      const replies = parsed.replies || [];
      return (
        <div className="flex flex-col gap-2">
          {formatTextWithMarkdown(mainText)}
          {buttons.length > 0 && (
            <div className="flex flex-col gap-1.5 mt-2">
              {buttons.map((b, idx) => (
                <button
                  key={idx}
                  disabled={viewMode === 'readonly'}
                  onClick={() => {
                    audio.silence();
                    pushMessage(userMsg(b.label));
                    setTimeout(() => {
                      setInput(b.label);
                      handleSend();
                    }, 50);
                  }}
                  className="w-full text-center px-4 py-2 bg-white border border-rose-200 text-[#714B67] disabled:opacity-50 text-xs font-bold rounded-xl shadow-sm cursor-pointer hover:bg-rose-50 transition-all"
                >
                  {b.label}
                </button>
              ))}
            </div>
          )}
          {replies.length > 0 && (
            <div className="flex flex-wrap gap-1.5 mt-2">
              {replies.map((r, idx) => (
                <button
                  key={idx}
                  disabled={viewMode === 'readonly'}
                  onClick={() => {
                    audio.silence();
                    pushMessage(userMsg(r.label));
                    setTimeout(() => {
                      setInput(r.label);
                      handleSend();
                    }, 50);
                  }}
                  className="px-3 py-1.5 bg-white border-2 border-[#714B67] text-[#714B67] text-[11px] font-bold rounded-full disabled:opacity-50 shadow-sm cursor-pointer hover:bg-rose-50 transition-all"
                >
                  {r.label}
                </button>
              ))}
            </div>
          )}
        </div>
      );
    } else if (parsed.type === 'image') {
      return <img src={parsed.url} className="w-48 rounded-xl shadow-sm border cursor-pointer hover:opacity-90 transition-opacity" onClick={() => setLightboxImg(parsed.url)} alt="Bot Output" />;
    } else if (parsed.type === 'gallery') {
      return (
        <div className="flex gap-3 overflow-x-auto w-[300px] py-2 snap-x scrollbar-thin">
          {parsed.cards && parsed.cards.map((card, idx) => (
            <div key={idx} className="min-w-[200px] bg-white border border-slate-200 rounded-xl overflow-hidden shadow-sm shrink-0 snap-center flex flex-col justify-between">
              <div>
                {card.imageBase64 && <img src={card.imageBase64} onClick={() => setLightboxImg(card.imageBase64)} className="w-full h-28 object-cover cursor-pointer hover:opacity-90 transition-opacity border-b" alt="Gallery Card Media Asset"/>}
                <div className="p-3">
                  <h4 className="text-sm font-black text-slate-800 truncate">{card.heading}</h4>
                  <p className="text-xs text-slate-500 mt-1 mb-3 line-clamp-2 leading-normal">{card.subtitle}</p>
                </div>
              </div>
              {card.buttonLabel && (
                <div className="p-3 pt-0">
                  <button
                    disabled={viewMode === 'readonly'}
                    onClick={() => {
                      audio.silence();
                      pushMessage(userMsg(card.buttonLabel));
                      setTimeout(() => {
                        setInput(card.buttonLabel);
                        handleSend();
                      }, 50);
                    }}
                    className="w-full text-center px-4 py-2 bg-white border border-rose-200 text-[#714B67] disabled:opacity-50 text-xs font-bold rounded-xl shadow-sm cursor-pointer hover:bg-rose-50 transition-all"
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

  return formatTextWithMarkdown(text);
};

const extractSpeakableText = (msg) => {
  if (!msg) return '';
  const rawContent = msg.content || msg.text || '';
  if (typeof rawContent === 'object' && rawContent !== null) {
    return rawContent.text || '';
  }
  const parsed = extractJSON(rawContent);
  if (parsed) {
    return parsed.text || '';
  }
  return rawContent;
};

const getMessageSignature = (msg) => {
  if (!msg) return '';
  const speakable = extractSpeakableText(msg);
  if (speakable) return speakable;
  const idVal = msg.id !== undefined && msg.id !== null ? String(msg.id) : '';
  const contentVal = msg.content ? (typeof msg.content === 'object' ? JSON.stringify(msg.content) : String(msg.content)) : '';
  return idVal || contentVal || '';
};

const AGENT_ID = 'default-local-agent-id';

export default function SimulatorWidget({ agentId, groups, activeFlowId, customRegexList = [], promptsList = [] }) {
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
  const [speakerOn, setSpeakerOn] = useState(true);

  const [feedbackRating, setFeedbackRating] = useState(null);
  const [hoverRating, setHoverRating] = useState(0);
  const [hasSubmittedFeedback, setHasSubmittedFeedback] = useState(false);
  const [extractionEmail, setExtractionEmail] = useState('');
  const [extractionLoading, setExtractionLoading] = useState(false);
  const [extractionDone, setExtractionDone] = useState(false);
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
      const res = await API.get(`/chat/sessions/${sid}/messages`);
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
        await API.patch(`/chat/sessions/${sessionId}`, { 
          status: 'completed',
          variables: { sys_stt_chars: sttChars, sys_tts_chars: ttsChars }
        });
      } catch (err) {}
    }
    setIsOpen(false);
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

  const handleStopVoicemail = () => {
    if (sessionId) audio.stopRecording(sessionId);
    setWaitingType(null);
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

  const isP2PCallActive = p2pCallStatus === 'connected' || p2pCallStatus === 'connecting' || p2pCallStatus.startsWith('reconnecting');
  const userMsg = (t) => ({ id: Date.now(), role: 'user', content: t });
  
  const handleSend = (e) => {
    if(e) e.preventDefault();
    sendMessage(input, false);
  };
  
  const handleDirectVoiceSend = (val) => sendMessage(val, false);
  const pushMessage = () => {};

  const handleToggleManualMicButton = () => {
    if (isP2PCallActive) {
      if (typeof localStreamRef !== 'undefined' && localStreamRef.current) {
        const audioTrack = localStreamRef.current.getAudioTracks()[0];
        if (audioTrack) {
          audioTrack.enabled = !audioTrack.enabled;
          setIsMuted(!audioTrack.enabled);
        }
      }
      return;
    }
    if (audio.isListening || !isMuted) {
      setIsMuted(true);
      audio.stopListening();
    } else {
      setIsMuted(false);
      if (!isVoiceCall) {
        audio.startListening(null, sessionId);
      }
    }
  };

  return (
    <>
      {lightboxImg && (
        <div className="fixed inset-0 z-[100] bg-black/90 flex flex-col items-center justify-center p-4 backdrop-blur-md">
          <button onClick={() => setLightboxImg(null)} className="absolute top-6 right-6 text-white"><X size={32}/></button>
          <img src={lightboxImg} className="max-w-[90vw] max-h-[90vh] object-contain rounded-xl" alt="Expanded Layout Content" />
        </div>
      )}

      {/* ── DUAL FLOATING ACTION CONTROLLERS (FAB) ── */}
      {!isOpen && (
        <div className="fixed bottom-6 right-[250px] flex flex-col items-end gap-3 z-50">
          {/* Expanded Options */}
          {isFabOpen && (
            <div className="flex flex-col gap-2 mb-2 animate-fade-in-up">
              {isVoiceCall ? (
                <button
                  onClick={() => { stopP2PCall(); setIsFabOpen(false); }}
                  className="flex items-center justify-center gap-2 px-5 py-3 rounded-full text-sm font-bold bg-rose-600 text-white shadow-xl hover:bg-rose-700 transition-all cursor-pointer animate-pulse-soft shadow-rose-600/30"
                >
                  <Globe size={18} />
                  End Call
                </button>
              ) : (
                <>
                  <button 
                    onClick={() => { startEngine(false); setIsFabOpen(false); }} 
                    className="flex items-center gap-3 px-5 py-3 rounded-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xl hover:-translate-y-1 hover:shadow-2xl transition-all text-slate-800 dark:text-slate-100 text-xs font-bold"
                  >
                    <div className="w-8 h-8 rounded-full bg-[#714B67]/10 flex items-center justify-center text-[#714B67]">
                      <MessageCircle size={16} />
                    </div>
                    <span>Chat Mode</span>
                  </button>

                  <button 
                    onClick={() => { startEngine(true); setIsFabOpen(false); }} 
                    className="flex items-center gap-3 px-5 py-3 rounded-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xl hover:-translate-y-1 hover:shadow-2xl transition-all text-slate-800 dark:text-slate-100 text-xs font-bold"
                  >
                    <div className="w-8 h-8 rounded-full bg-[#714B67]/10 flex items-center justify-center text-[#714B67]">
                      <Mic size={16} />
                    </div>
                    <span>Voice Call</span>
                  </button>
                </>
              )}
            </div>
          )}

          {/* Main FAB */}
          <button
            onClick={() => setIsFabOpen(!isFabOpen)}
            className={`w-14 h-14 rounded-full shadow-2xl flex items-center justify-center transition-all duration-300 hover:scale-110 ${
              isFabOpen ? 'bg-slate-800 rotate-90' : 'bg-white'
            }`}
          >
            {isFabOpen ? (
              <X size={24} className="text-white" />
            ) : (
              <img src="/voxora_favicon.png" alt="Voxora" className="w-8 h-8 object-contain" />
            )}
          </button>
        </div>
      )}

      {isOpen && (
        <div className="fixed bottom-24 right-[250px] w-[360px] bg-white rounded-2xl shadow-2xl border border-slate-200 z-50 flex flex-col overflow-hidden animate-fade-in" style={{ height: 600 }}>

          <div className="bg-slate-900 px-4 py-3 flex items-center justify-between shadow-md z-10 border-b border-slate-800 shrink-0">
            <div className="flex items-center gap-2.5">
              {(viewMode === 'chat' || viewMode === 'readonly') && (
                <button onClick={showHistoryList} className="text-slate-400 hover:text-white mr-1" title="View Global History">
                  <Globe size={16}/>
                </button>
              )}
              {viewMode === 'list' && (
                <button onClick={() => setViewMode('chat')} className="text-slate-400 hover:text-white mr-1">
                  <ChevronLeft size={18}/>
                </button>
              )}
              
              <div className="w-7 h-7 rounded-lg bg-[#714B67] flex items-center justify-center"><Activity size={13} className="text-white"/></div>
              <div className="leading-none">
                <p className="text-white text-xs font-black tracking-tight">
                  {viewMode === 'list' ? 'Global Archive' : viewMode === 'readonly' ? 'Archived Session' : isVoiceCall ? 'Voice Connection' : 'Live Simulator'}
                </p>
                <p className="text-[9px] text-slate-400 font-mono tracking-widest mt-0.5">
                  {isP2PCallActive ? (isMuted ? '🎙️ P2P CALL MUTED' : p2pCallStatus.startsWith('reconnecting') ? `🎙️ ${p2pCallStatus.toUpperCase()}` : '🎙️ P2P CALL ACTIVE') : isVoiceCall ? (isMuted ? 'VOICE CALL MUTED' : 'VOICE CALL ACTIVE') : 'TEXT CHANNEL ACTIVE'}
                </p>
              </div>
            </div>
            
            <div className="flex items-center gap-2">
              <button onClick={() => startEngine(isVoiceCall)} className="text-slate-400 hover:text-white bg-slate-800 p-1.5 rounded-lg" title="Restart Context">
                <RefreshCcw size={14}/>
              </button>
              <button onClick={handleCloseChatPane} className="text-slate-400 hover:text-white bg-slate-800 p-1.5 rounded-lg" title="Close Panel">
                <X size={14}/>
              </button>
            </div>
          </div>

          {(viewMode === 'chat' || viewMode === 'readonly') && (
            <div className="bg-slate-800 px-4 py-1.5 flex justify-between items-center text-[9px] font-bold text-slate-400 uppercase tracking-widest border-b border-slate-700 shrink-0">
              <span className="truncate max-w-[150px]">F: {currentFlow?.name || '...'}</span>
              <div className="flex items-center gap-3">
                {isVoiceCall && (
                  <span className="text-emerald-450 font-mono tracking-normal lowercase flex items-center gap-1.5 bg-slate-900/50 px-2 py-0.5 rounded border border-slate-700/60 normal-case">
                    <span>STT: <strong className="text-emerald-400 font-black">{sttChars}</strong> chars</span>
                    <span className="text-slate-600">|</span>
                    <span>TTS: <strong className="text-emerald-400 font-black">{ttsChars}</strong> chars</span>
                  </span>
                )}
                {isVoiceCall && <span className="text-rose-400 animate-pulse font-mono font-black">{isMuted ? "🎙️ CALL MUTED" : "🎙️ AUDIO MONITOR LIVE"}</span>}
                {viewMode === 'readonly' ? <span className="text-amber-400">READ ONLY</span> : <span className="text-[#714B67]">VARS: {Object.keys(variables).length}</span>}
              </div>
            </div>
          )}

          {viewMode === 'list' ? (
            <div className="flex-1 overflow-y-auto bg-slate-50 p-3">
              {isLoadingList ? (
                 <div className="text-center text-xs font-bold text-slate-400 mt-10 animate-pulse">Fetching Global Database...</div>
              ) : sessionList.length === 0 ? (
                 <div className="text-center text-xs font-bold text-slate-400 mt-10">No past conversations found across any flow.</div>
              ) : (
                sessionList.map(s => (
                  <button key={s.id} onClick={() => loadSessionHistory(s.id)} className="w-full text-left p-3 mb-2 bg-white border border-slate-200 rounded-xl hover:border-[#714B67] transition-all shadow-sm">
                    <div className="flex justify-between items-center mb-1">
                      <span className="text-xs font-bold text-slate-800">Archived Test</span>
                      <span className="text-[9px] text-slate-400 font-mono">{new Date(s.started_at).toLocaleString()}</span>
                    </div>
                    <span className="text-[10px] text-slate-500 font-mono block truncate">Session ID: {s.id}</span>
                  </button>
                ))
              )}
            </div>
          ) : (
            <div className="flex-1 overflow-y-auto px-4 py-5 space-y-4 bg-[#f7f8fa]">
              {messages.map((m, i) => {
                if (m.metadata?.from === 'quickreply') {
                  return (
                    <div key={i} className="flex flex-wrap gap-2 justify-end">
                      {m.metadata.replies.map((r, j) => (
                        <button key={j} disabled={viewMode === 'readonly'} onClick={() => { 
                          setMessages(prev => prev.filter(msg => msg.metadata?.from !== 'quickreply'));
                          audio.silence();
                          pushMessage(userMsg(r.label||'Option')); 
                          if (m.metadata.saveTo) saveVar(m.metadata.saveTo, r.label); 
                          setWaitingType(null); 
                          if (r.target) {
                            const tFlow = groups.flatMap(g => g.flows).find(f => f.name === r.target);
                            if (tFlow) {
                              setCurrentFlow(tFlow);
                              setTimeout(() => executeStep(tFlow, 0), 500);
                            } else {
                              setTimeout(() => executeStep(currentFlow, stepIndex + 1), 500);
                            }
                          } else {
                            setTimeout(() => executeStep(currentFlow, stepIndex + 1), 500); 
                          }
                        }} className="px-4 py-1.5 bg-white border-2 border-[#714B67] text-[#714B67] text-[11px] font-bold rounded-full disabled:opacity-50 shadow-sm">{r.label || 'Option'}</button>
                      ))}
                    </div>
                  );
                }
                
                if (m.from === 'system') return <div key={i} className="flex justify-center my-1"><span className="px-3 py-1 bg-slate-200/60 text-slate-500 text-[9px] font-black font-mono rounded-md uppercase tracking-wider">{m.text}</span></div>;
                
                return (
                  <div key={i} className={`flex flex-col ${m.from === 'user' ? 'items-end' : 'items-start'}`}>
                    {m.metadata?.image && <img src={m.metadata.image} onClick={() => setLightboxImg(m.metadata.image)} className="w-48 rounded-xl shadow-sm mb-2 cursor-pointer hover:opacity-90 transition-opacity border" alt="Bot Output"/>}
                    {m.text && <div className={`max-w-[85%] px-3.5 py-2.5 rounded-2xl text-[13px] font-medium leading-relaxed shadow-sm break-words ${m.from === 'user' ? 'bg-[#714B67] text-white rounded-br-sm' : 'bg-white border border-slate-200/60 text-slate-700 rounded-bl-sm'}`}>{renderBubbleText(m.text)}</div>}
                    
                    {m.metadata?.buttons && m.metadata.buttons.length > 0 && (
                      <div className="flex flex-col gap-1.5 w-full max-w-[85%] mt-1.5">
                        {m.metadata.buttons.map((b, idx) => (
                          <button key={idx} disabled={viewMode === 'readonly'} onClick={() => handleButtonAction(b)} className="w-full text-center px-4 py-2 bg-white border border-rose-200 text-[#714B67] disabled:opacity-50 text-xs font-bold rounded-xl shadow-sm">{b.label||'Link'}</button>
                        ))}
                      </div>
                    )}

                    {m.metadata?.gallery && (
                      <div className="flex gap-3 overflow-x-auto w-[300px] py-2 snap-x scrollbar-thin">
                        {m.metadata.gallery.map((card, idx) => (
                          <div key={idx} className="min-w-[200px] bg-white border border-slate-200 rounded-xl overflow-hidden shadow-sm shrink-0 snap-center flex flex-col justify-between">
                            <div>
                              {card.imageBase64 && <img src={card.imageBase64} onClick={() => setLightboxImg(card.imageBase64)} className="w-full h-28 object-cover cursor-pointer hover:opacity-90 transition-opacity border-b" alt="Gallery Card Media Asset"/>}
                              <div className="p-3">
                                <h4 className="text-sm font-black text-slate-800 truncate">{card.heading}</h4>
                                <p className="text-xs text-slate-500 mt-1 mb-3 line-clamp-2 leading-normal">{card.subtitle}</p>
                              </div>
                            </div>
                            {card.buttonLabel && (
                              <div className="p-3 pt-0">
                                <button disabled={viewMode === 'readonly'} onClick={() => handleButtonAction(card)} className="w-full py-1.5 bg-slate-50 border hover:bg-slate-100 text-slate-700 text-[11px] font-black rounded-lg transition-colors disabled:opacity-50">{card.buttonLabel}</button>
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
              
              {isTyping && (
                <div className="flex justify-start my-1">
                  <div className="bg-white border border-slate-200/60 px-3.5 py-3 rounded-2xl rounded-bl-sm flex items-center gap-1 shadow-sm">
                    <div className="w-1.5 h-1.5 bg-slate-400 rounded-full animate-bounce" />
                    <div className="w-1.5 h-1.5 bg-slate-400 rounded-full animate-bounce" style={{ animationDelay: '150ms' }} />
                    <div className="w-1.5 h-1.5 bg-slate-400 rounded-full animate-bounce" style={{ animationDelay: '300ms' }} />
                  </div>
                </div>
              )}

              {waitingType === 'agent' && viewMode !== 'readonly' && (
                <div className="flex flex-col items-center gap-2 mt-4">
                  <div className="flex items-center gap-2 text-[#714B67] bg-rose-50 px-4 py-2.5 rounded-xl border border-rose-200"><Clock size={14} className="animate-spin-slow"/><span className="text-xs font-bold font-mono">{agentTimer}s LIVE</span></div>
                  <button onClick={endAgentCall} className="text-[10px] font-bold text-slate-400 border px-3 py-1.5 rounded-lg">Disconnect</button>
                </div>
              )}

              {isEnded && (
                <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm space-y-4 text-center my-4">
                  {!hasSubmittedFeedback ? (
                    <div className="w-full text-center space-y-3 animate-fade-in">
                      <h3 className="text-sm font-black text-slate-800">Rate this conversation</h3>
                      <p className="text-xs text-slate-500 font-medium px-2">
                        How would you rate your experience with this simulator session?
                      </p>
                      <div className="flex justify-center items-center gap-2 py-2">
                        {[1, 2, 3, 4, 5].map((star) => (
                          <button
                            key={star}
                            onClick={() => handleFeedbackSubmit(star)}
                            onMouseEnter={() => setHoverRating(star)}
                            onMouseLeave={() => setHoverRating(0)}
                            className="text-amber-405 hover:text-amber-500 hover:scale-110 transition-all cursor-pointer"
                            title={`Rate ${star} star${star > 1 ? 's' : ''}`}
                          >
                            <Star
                              size={28}
                              fill={(hoverRating || feedbackRating) >= star ? "currentColor" : "none"}
                              strokeWidth={2}
                              className="stroke-current"
                            />
                          </button>
                        ))}
                      </div>
                      <button
                        onClick={() => setHasSubmittedFeedback(true)}
                        className="text-xs text-slate-400 hover:text-slate-600 underline font-semibold mt-1 cursor-pointer"
                      >
                        Skip Feedback
                      </button>
                    </div>
                  ) : (
                    <div className="space-y-4 animate-fade-in">
                      {feedbackRating && (
                        <div className="flex flex-col items-center justify-center gap-1.5 py-1 text-emerald-600">
                          <div className="w-7 h-7 bg-emerald-50 border border-emerald-200 rounded-full flex items-center justify-center">
                            <Check size={16} strokeWidth={2.5} />
                          </div>
                          <span className="text-xs font-black tracking-wide">Thank you for your feedback!</span>
                        </div>
                      )}
                      
                      {!extractionDone ? (
                        <div className="w-full space-y-4 text-center pt-2 border-t border-slate-100">
                          <div className="mx-auto w-12 h-12 bg-rose-50 border border-rose-100 rounded-xl flex items-center justify-center text-[#714B67] mb-2">
                            <Mail size={24} />
                          </div>
                          <h3 className="text-sm font-black text-slate-800">Email Chat Transcript</h3>
                          <p className="text-xs text-slate-500 font-medium px-2">
                            Enter your email to receive a complete transcript of this session.
                          </p>
                          {!extractionLoading ? (
                            <form onSubmit={handleExtractionSubmit} className="space-y-4">
                              <div className="flex items-center gap-2 border border-slate-200 rounded-xl px-3 py-2 bg-slate-50">
                                <input
                                  type="email"
                                  required
                                  placeholder="Enter your email address..."
                                  value={extractionEmail}
                                  onChange={(e) => setExtractionEmail(e.target.value)}
                                  className="flex-1 bg-transparent text-xs outline-none text-slate-700 font-medium"
                                />
                                <button
                                  type="submit"
                                  disabled={!extractionEmail.trim()}
                                  className="text-[#714B67] hover:text-rose-600 font-bold text-xs px-2 py-1 transition-colors disabled:opacity-50 cursor-pointer"
                                >
                                  Send
                                </button>
                              </div>
                              <button
                                type="button"
                                onClick={() => {
                                  startEngine(isVoiceCall);
                                }}
                                className="text-xs text-slate-400 hover:text-slate-600 underline font-semibold block mx-auto cursor-pointer"
                              >
                                Start New Chat
                              </button>
                            </form>
                          ) : (
                            <div className="flex flex-col items-center justify-center gap-3 py-6">
                              <div className="w-10 h-10 border-4 border-[#714B67] border-t-transparent rounded-full animate-spin"></div>
                              <span className="text-xs text-slate-500 font-bold">Sending chat log...</span>
                            </div>
                          )}
                        </div>
                      ) : (
                        <div className="flex flex-col items-center justify-center gap-3 py-4 text-emerald-600">
                          <div className="w-16 h-16 rounded-full bg-emerald-50 border border-emerald-200 flex items-center justify-center mx-auto text-emerald-600">
                            <Check size={36} strokeWidth={2.5} />
                          </div>
                          <h3 className="text-base font-black text-emerald-700">All Done!</h3>
                          <span className="text-xs text-slate-500 font-medium">
                            The chat log has been sent to <strong>{extractionEmail}</strong>.
                          </span>
                          <button
                            onClick={() => {
                              startEngine(isVoiceCall);
                            }}
                            className="mt-4 px-6 py-2 bg-[#714B67] text-white text-xs font-bold rounded-xl shadow-md hover:bg-rose-600 transition-colors cursor-pointer"
                          >
                            Start New Chat
                          </button>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}

              <div ref={chatEndRef}/>
            </div>
          )}

          {viewMode === 'chat' && !isEnded && (
            <div className="px-3 py-3 border-t border-slate-200 bg-white shrink-0">
              {waitingType === 'voicemail_recording' ? (
                <div className="flex flex-col items-center gap-3 py-2">
                  <div className="flex items-center gap-2">
                    <span className="w-3 h-3 bg-red-500 rounded-full animate-pulse"></span>
                    <span className="text-xs font-bold text-red-600 uppercase tracking-wider">Recording Voicemail...</span>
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
                <div className="flex items-center gap-2">
                  {isVoiceCall && (
                    <>
                      <button
                        onClick={handleToggleManualMicButton}
                        disabled={!waitingType || waitingType === 'agent' || audio.isSpeaking}
                        className={`w-11 h-11 rounded-xl flex items-center justify-center border transition-all ${
                          audio.isListening && !isMuted
                            ? 'bg-rose-500 text-white animate-pulse border-rose-500 shadow-lg shadow-rose-200'
                            : 'bg-slate-50 text-slate-500 border-slate-200 hover:bg-slate-100'
                        } disabled:opacity-40`}
                        title={waitingType === 'handoff_lock' ? "Connecting..." : isVoiceCall ? (isMuted ? "Unmute Mic" : "Mute Mic") : "Speak response"}
                      >
                        {audio.isListening && !isMuted ? <Mic size={16} /> : <MicOff size={16} className="opacity-60" />}
                      </button>

                      <button
                        onClick={() => setSpeakerOn(prev => !prev)}
                        disabled={!waitingType || waitingType === 'agent' || audio.isSpeaking}
                        className={`w-11 h-11 rounded-xl flex items-center justify-center border transition-all ${
                          speakerOn
                            ? 'bg-indigo-500 text-white border-indigo-500 shadow-lg shadow-indigo-200'
                            : 'bg-slate-50 text-slate-500 border-slate-200 hover:bg-slate-100'
                        } disabled:opacity-40`}
                        title={speakerOn ? "Mute Speaker" : "Unmute Speaker"}
                      >
                        {speakerOn ? <Volume2 size={16} /> : <VolumeX size={16} className="opacity-60" />}
                      </button>
                    </>
                  )}

                  <input 
                    type={waitingType === 'voicemail_email_input' ? 'email' : isDateTimeInput || (waitingType === 'user_input' && validationData?.type === 'datetime') ? 'datetime-local' : (isDateInput || (waitingType === 'user_input' && validationData?.type === 'date') ? 'date' : (isTimeInput || (waitingType === 'user_input' && validationData?.type === 'time') ? 'time' : 'text'))}
                    min={isDateTimeInput || (waitingType === 'user_input' && validationData?.type === 'datetime') ? (() => {
                      const d = new Date();
                      return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}T${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
                    })() : ((isDateInput || (waitingType === 'user_input' && validationData?.type === 'date')) && dateLockPast) ? (() => {
                      const d = new Date();
                      return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
                    })() : (isTimeInput || (waitingType === 'user_input' && validationData?.type === 'time')) ? timeMin : undefined}
                    max={(isTimeInput || (waitingType === 'user_input' && validationData?.type === 'time')) ? timeMax : undefined}
                    className="flex-1 text-[13px] bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 focus:outline-none focus:border-[#714B67] disabled:opacity-50 text-slate-700 font-bold" 
                    placeholder={
                      waitingType === 'handoff_lock'
                        ? "Connecting to live support agent..."
                        : waitingType === 'voicemail_decision'
                          ? "Type 'Leave Voicemail' or 'Continue waiting'..."
                          : waitingType === 'voicemail_email_input'
                            ? "Enter your email address..."
                            : waitingType === 'live_chat_passthrough'
                              ? "Connected to live support..."
                              : audio.isListening 
                                ? "Listening closely..." 
                                : "Type response..."
                    } 
                    value={input} 
                    onChange={e => setInput(e.target.value)} 
                    onKeyDown={e => e.key === 'Enter' && handleSend()} 
                    disabled={!waitingType || waitingType === 'agent' || audio.isSpeaking}
                  />
                  <button onClick={handleSend} disabled={!waitingType || waitingType === 'agent' || !input.trim() || audio.isSpeaking} className="w-11 h-11 rounded-xl bg-[#714B67] flex items-center justify-center text-white disabled:opacity-40"><Send size={15}/></button>
                </div>
              )}
            </div>
          )}
          
          {viewMode === 'readonly' && (
             <div className="px-3 py-3 border-t border-slate-200 bg-slate-100 shrink-0 text-center">
                <p className="text-[10px] font-black tracking-widest text-slate-400 uppercase">Archive Mode Active</p>
             </div>
          )}
        </div>
      )}
    </>
  );
}
