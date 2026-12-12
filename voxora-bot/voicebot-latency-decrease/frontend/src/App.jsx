import { useEffect, useRef, useState } from 'react';
import './App.css';

function App() {
  const [status, setStatusState] = useState('idle'); // 'idle' | 'listening' | 'processing' | 'speaking'
  const statusRef = useRef('idle');
  const setStatus = (newStatus) => {
    setStatusState(newStatus);
    statusRef.current = newStatus;
  };
  const [hasStarted, setHasStarted] = useState(false);
  const [provider, setProvider] = useState('sarvam'); // 'mock' | 'sarvam' | 'elevenlabs'
  const [model, setModel] = useState('eleven_multilingual_v2');
  const [voiceId, setVoiceId] = useState('21m00Tcm4TlvDq8ikWAM');
  const [history, setHistory] = useState([]);
  const [inputText, setInputText] = useState('');
  const [warning, setWarning] = useState('');
  const [liveTranscript, setLiveTranscript] = useState('');
  const [elevenLabsVoices, setElevenLabsVoices] = useState([]);
  const [voicesError, setVoicesError] = useState('');
  
  // Latency metrics state
  const [metrics, setMetrics] = useState({
    stt: 0,
    processing: 0,
    tts: 0,
    network: 0,
    perceived: 0
  });

  const wsRef = useRef(null);
  const audioContextRef = useRef(null);
  const audioSourceRef = useRef(null);
  const messagesEndRef = useRef(null);

  // Mic capture refs
  const micStreamRef = useRef(null);
  const processorRef = useRef(null);
  const sourceNodeRef = useRef(null);

  // Time triggers to calculate real-time latencies
  const speechEndTimestamp = useRef(0);
  const requestStartTimestamp = useRef(0);

  // Audio energy analysis for browser-based VAD (Barge-in detection)
  const lastActiveSpeechTime = useRef(0);
  const isSpeakingCurrently = useRef(false);
  const vadFrameCountRef = useRef(0);
  const flushSentRef = useRef(false);

  // Auto-scroll chat to bottom
  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => {
    scrollToBottom();
  }, [history]);

  useEffect(() => {
    if (provider === 'elevenlabs' && elevenLabsVoices.length === 0) {
      setVoicesError('');
      fetch('http://localhost:5000/api/elevenlabs/voices')
        .then(res => res.json())
        .then(data => {
          if (data.voices) {
            setElevenLabsVoices(data.voices);
            if (data.voices.length > 0) {
              setVoiceId(data.voices[0].voice_id);
            }
          } else if (data.error) {
            setVoicesError(data.error);
          } else {
            setVoicesError('Failed to load voices from backend.');
          }
        })
        .catch(err => {
          console.error("Failed to fetch ElevenLabs voices", err);
          setVoicesError(err.message || 'Network error');
        });
    }
  }, [provider, elevenLabsVoices.length]);

  const handleStartApp = () => {
    setHasStarted(true);
    connectWebSocket();
  };

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (wsRef.current) {
        wsRef.current.close();
      }
      stopMicCapture();
    };
  }, []);

  const connectWebSocket = () => {
    if (wsRef.current) wsRef.current.close();

    const ws = new WebSocket('ws://localhost:5000');
    wsRef.current = ws;

    ws.onopen = () => {
      console.log('Connected to backend WebSocket');
      startMicCapture();
      setTimeout(triggerWelcomeMessage, 500);
    };

    ws.onmessage = async (event) => {
      const msg = JSON.parse(event.data);

      if (msg.type === 'stt-error') {
        console.error("STT Error from backend:", msg.message);
        setLiveTranscript(`[Error: ${msg.message}]`);
        stopMicCapture(true);
      } else if (msg.type === 'stt-response') {
        // Live transcript update
        setLiveTranscript(msg.transcript);
        
        // Log real-time transcript streaming to the console
        if (msg.transcript && msg.transcript.trim()) {
          console.log("Speech transcript:", msg.transcript);
        }

        if (msg.is_final && msg.transcript.trim()) {
          speechEndTimestamp.current = Date.now();
          setStatus('processing');
        }
      } else if (msg.type === 'bot-response') {
        // Backend text response classification finished
        const currentTime = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
        
        // Add user statement and bot response to history
        setHistory(prev => [
          ...prev, 
          { sender: 'user', text: msg.userText || liveTranscript || msg.category, time: currentTime },
          { sender: 'bot', text: msg.text, time: currentTime }
        ]);
        setLiveTranscript('');

        // Measure network / categorization latency
        const roundTripTime = Date.now() - speechEndTimestamp.current;

        // Fetch streaming audio automatically from backend streaming route
        playResponseAudio({
          text: msg.text,
          provider: provider,
          latency: msg.latency,
          language: msg.language,
          model: model,
          voiceId: voiceId
        }, 80, roundTripTime); // browser STT approx 80ms
      }
    };

    ws.onclose = () => {
      console.warn('Backend WebSocket disconnected. Reconnecting in 3s...');
      setTimeout(connectWebSocket, 3000);
    };

    ws.onerror = (err) => {
      console.error('WebSocket error:', err);
    };
  };

  // Convert float 32-bit audio data to 16-bit PCM Little Endian
  const floatTo16BitPCM = (output, offset, input) => {
    for (let i = 0; i < input.length; i++, offset += 2) {
      let s = Math.max(-1, Math.min(1, input[i]));
      output.setInt16(offset, s < 0 ? s * 0x8000 : s * 0x7FFF, true);
    }
  };
  // Downsample float buffer from recording rate (e.g. 48kHz) to 16kHz
  const downsampleBuffer = (buffer, sampleRate, outSampleRate) => {
    if (outSampleRate >= sampleRate) return buffer;
    const sampleRateRatio = sampleRate / outSampleRate;
    const newLength = Math.round(buffer.length / sampleRateRatio);
    const result = new Float32Array(newLength);
    let offsetResult = 0;
    let offsetBuffer = 0;
    while (offsetResult < result.length) {
      const nextOffsetBuffer = Math.round((offsetResult + 1) * sampleRateRatio);
      let accum = 0;
      let count = 0;
      for (let i = offsetBuffer; i < nextOffsetBuffer && i < buffer.length; i++) {
        accum += buffer[i];
        count++;
      }
      result[offsetResult] = accum / count;
      offsetResult++;
      offsetBuffer = nextOffsetBuffer;
    }
    return result;
  };
  const startMicCapture = async () => {
    try {
      setStatus('listening');
      setLiveTranscript('Listening...');
      
      // Request mic access with system echo cancellation and noise suppression properties enabled
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true
        },
        video: false
      });
      micStreamRef.current = stream;

      // Reuse the AudioContext instance to prevent context suspensions
      if (!audioContextRef.current) {
        const AudioContextClass = window.AudioContext || window.webkitAudioContext;
        audioContextRef.current = new AudioContextClass();
      }
      const actx = audioContextRef.current;
      
      // Ensure context is resumed (browsers auto-suspend context without user interaction or after inactivity)
      if (actx.state === 'suspended') {
        await actx.resume();
      }

      const sourceNode = actx.createMediaStreamSource(stream);
      sourceNodeRef.current = sourceNode;

      // 4096 buffer size
      const processor = actx.createScriptProcessor(4096, 1, 1);
      processorRef.current = processor;

      // Keep last ~850ms of audio frames to prevent onset clipping during barge-in
      const lookbackBuffer = [];
      const MAX_LOOKBACK_FRAMES = 10;

      processor.onaudioprocess = (e) => {
        const inputData = e.inputBuffer.getChannelData(0);

        // Always downsample and prepare the binary buffer first
        const downsampled = downsampleBuffer(inputData, actx.sampleRate, 16000);
        const buffer = new ArrayBuffer(downsampled.length * 2);
        const view = new DataView(buffer);
        floatTo16BitPCM(view, 0, downsampled);

        // Manage lookback buffer (only store history when NOT actively streaming)
        if (statusRef.current !== 'listening') {
          lookbackBuffer.push(buffer);
          if (lookbackBuffer.length > MAX_LOOKBACK_FRAMES) {
            lookbackBuffer.shift();
          }
        }
        
        // --- CLIENT VAD / RMS calculation ---
        let sum = 0;
        for (let i = 0; i < inputData.length; i++) {
          sum += inputData[i] * inputData[i];
        }
        const rms = Math.sqrt(sum / inputData.length);
        
        // VAD threshold checking with consecutive frame verification (consecutive frames > 0.04)
        let isUserSpeaking = false;
        if (rms > 0.09) { // Increased from 0.015 to 0.04 for noisy environments
          lastActiveSpeechTime.current = Date.now();
          vadFrameCountRef.current++;
          flushSentRef.current = false;
          console.log(`VAD speaking energy: ${rms.toFixed(4)} (consecutive frames: ${vadFrameCountRef.current})`);
          
          if (vadFrameCountRef.current >= 2) {
            isUserSpeaking = true;
            
            // Barge-in trigger: if bot is speaking and user starts talking, interrupt playback
            if (isSpeakingCurrently.current) {
              console.log("Barge-in detected: User speaking consecutively. Interrupting bot.");
              stopAudioPlayback();
              setStatus('listening');
              
              // Notify backend about the interruption
              if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
                wsRef.current.send(JSON.stringify({ type: 'interrupt' }));
                
                // Dump lookback history to backend to preserve onset of speech
                console.log(`Dumping ${lookbackBuffer.length} historical frames for barge-in onset.`);
                while (lookbackBuffer.length > 0) {
                  wsRef.current.send(lookbackBuffer.shift());
                }
              }
            }
          }
        } else {
          vadFrameCountRef.current = 0;
          
          if (statusRef.current === 'listening' && lastActiveSpeechTime.current > 0 && !flushSentRef.current) {
            if (Date.now() - lastActiveSpeechTime.current > 1500) {
              flushSentRef.current = true;
              console.log("VAD: Silence detected, sending flush signal to backend.");
              if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
                wsRef.current.send(JSON.stringify({ type: 'flush' }));
              }
            }
          }
        }

        // --- Gated Audio Streaming ---
        // Only stream chunks to server if listening, OR if user is actively speaking (barge-in)
        const shouldStream = (statusRef.current === 'listening') || (isSpeakingCurrently.current && isUserSpeaking);

        if (shouldStream) {
          // Send binary frame over WebSocket to backend
          if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
            wsRef.current.send(buffer);
          }
        }
      };

      sourceNode.connect(processor);
      processor.connect(actx.destination);

    } catch (err) {
      console.error("Error accessing microphone:", err);
      setStatus('idle');
    }
  };
  const stopMicCapture = (shouldSetIdle = true) => {
    if (processorRef.current) {
      processorRef.current.disconnect();
      processorRef.current = null;
    }
    if (sourceNodeRef.current) {
      sourceNodeRef.current.disconnect();
      sourceNodeRef.current = null;
    }
    if (micStreamRef.current) {
      micStreamRef.current.getTracks().forEach(track => track.stop());
      micStreamRef.current = null;
    }
    if (shouldSetIdle) {
      setStatus('idle');
      setLiveTranscript('');
    }
  };
  const startListening = () => {
    // Reset timers
    speechEndTimestamp.current = 0;
    lastActiveSpeechTime.current = 0;
    flushSentRef.current = false;
    
    // Stop bot voice playback if active
    if (isSpeakingCurrently.current) {
      stopAudioPlayback();
    }

    startMicCapture();
  };

  const stopAudioPlayback = () => {
    if (audioSourceRef.current) {
      try {
        if (typeof audioSourceRef.current.pause === 'function') {
          audioSourceRef.current.pause();
        }
      } catch (e) {}
      audioSourceRef.current = null;
    }
    isSpeakingCurrently.current = false;
    setStatus('idle');
  };

  const triggerWelcomeMessage = () => {
    const welcomeText = "Hello! How may I help you today?";
    const currentTime = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    
    // Add welcome message to chat history
    setHistory([
      { sender: 'bot', text: welcomeText, time: currentTime }
    ]);

    // Force play the welcome audio through standard TTS streaming pipeline
    playResponseAudio({
      text: welcomeText,
      provider: provider,
      latency: { categorization_ms: 0, server_total_ms: 0 }
    }, 0, 0);
  };

  const handleSendMessage = (e) => {
    e.preventDefault();
    if (!inputText.trim()) return;

    const textToSend = inputText;
    setInputText('');

    if (isSpeakingCurrently.current) {
      stopAudioPlayback();
    }

    const currentTime = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    setHistory(prev => [...prev, { sender: 'user', text: textToSend, time: currentTime }]);

    // For manual text input, STT is 0ms
    speechEndTimestamp.current = Date.now();
    setStatus('processing');
    sendTextToBackend(textToSend);
  };

  const sendTextToBackend = async (text) => {
    requestStartTimestamp.current = Date.now();
    try {
      const response = await fetch('http://localhost:5000/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text, provider })
      });

      if (!response.ok) {
        throw new Error("Backend request failed");
      }

      const data = await response.json();
      const roundTripTime = Date.now() - requestStartTimestamp.current;
      
      const currentTime = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      setHistory(prev => [...prev, { sender: 'bot', text: data.text, time: currentTime }]);

      if (data.fallback) {
        setWarning(data.fallbackReason);
      } else {
        setWarning('');
      }

      playResponseAudio(data, 0, roundTripTime);
    } catch (err) {
      console.error(err);
      setStatus('idle');
    }
  };

  const playResponseAudio = async (data, sttTime, roundTripTime) => {
    setStatus('speaking');
    isSpeakingCurrently.current = true;

    // If mock, we fallback to client-side speech synthesis
    if (data.provider === 'mock') {
      const synth = window.speechSynthesis;
      if (synth) {
        synth.cancel();
        
        const utterance = new SpeechSynthesisUtterance(data.text);
        utterance.lang = 'en-US';
        utterance.onstart = () => {
          const perceivedTime = Date.now() - speechEndTimestamp.current;
          setMetrics({
            stt: Math.round(sttTime) || 0,
            processing: Math.round(data.latency.categorization_ms) || 0,
            tts: 0,
            network: Math.round(roundTripTime - data.latency.server_total_ms) || 0,
            perceived: Math.round(perceivedTime) || 0
          });
        };
        utterance.onend = () => {
          stopAudioPlayback();
          setStatus('listening');
        };
        utterance.onerror = (err) => {
          console.error("SpeechUtterance error:", err);
          stopAudioPlayback();
          setStatus('listening');
        };
        synth.speak(utterance);
      } else {
        stopAudioPlayback();
      }
      return;
    }

    // Play streaming audio directly from backend stream endpoint
    try {
      const langParam = data.language ? `&language=${data.language}` : '';
      const modelParam = model ? `&model=${model}` : '';
      const voiceParam = voiceId ? `&voiceId=${voiceId}` : '';
      const audioUrl = `http://localhost:5000/api/tts-stream?text=${encodeURIComponent(data.text)}&provider=${data.provider}${langParam}${modelParam}${voiceParam}`;

      const ttsStart = Date.now();
      
      const audio = new Audio(audioUrl);
      audioSourceRef.current = audio;

      audio.onplay = () => {
        const perceivedTime = speechEndTimestamp.current > 0 ? (Date.now() - speechEndTimestamp.current) : 0;
        const ttsTime = Date.now() - ttsStart;

        setMetrics({
          stt: Math.round(sttTime) || 0,
          processing: Math.round(data.latency?.categorization_ms) || 0,
          tts: Math.round(ttsTime) || 0,
          network: Math.round(roundTripTime - (data.latency?.server_total_ms || 0)) || 0,
          perceived: Math.round(perceivedTime) || 0
        });
      };

      audio.onended = () => {
        stopAudioPlayback();
        setStatus('listening');
      };

      audio.onerror = (e) => {
        console.error("Audio streaming playback error:", e);
        stopAudioPlayback();
        setStatus('listening');
      };

      audio.play().catch(e => {
        console.error("Play promise rejected:", e);
      });

    } catch (err) {
      console.error("Playback error:", err);
      stopAudioPlayback();
      setStatus('listening');
    }
  };

  const getSlaClass = (val) => {
    if (val === 0) return '';
    if (val <= 600) return 'good';
    if (val <= 900) return 'warning';
    return 'danger';
  };

  const totalBar = metrics.stt + metrics.processing + metrics.tts + metrics.network;
  const pct = (val) => totalBar > 0 ? `${(val / totalBar) * 100}%` : '0%';

  return (
    <div className="glass-panel app-container">
      <div className="header">
        <h1>Voicebot Latency Lab</h1>
        <p>A step-by-step performance analysis sandbox for low-latency AI conversations</p>
      </div>

      {/* LEFT COLUMN: Chat Interface + Latency Insights */}
      <div className="left-column">
        <div className="chat-window">
          {!hasStarted ? (
            <div className="start-overlay" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: '100%', padding: '2rem', textAlign: 'center' }}>
              <div style={{ fontSize: '4rem', marginBottom: '1rem' }}>🎙️</div>
              <h2 style={{ fontSize: '1.8rem', marginBottom: '1rem' }}>Ready to converse?</h2>
              <p style={{ color: 'rgba(255,255,255,0.7)', marginBottom: '2rem', fontSize: '1.1rem' }}>Click below to start the voice engine and connect to Sarvam AI.</p>
              <button 
                onClick={handleStartApp} 
                style={{ padding: '16px 32px', fontSize: '1.2rem', borderRadius: '12px', background: 'linear-gradient(135deg, #3b82f6, #8b5cf6)', color: 'white', border: 'none', cursor: 'pointer', fontWeight: 'bold', boxShadow: '0 4px 15px rgba(59, 130, 246, 0.4)' }}
              >
                Start Conversing
              </button>
            </div>
          ) : (
            <>
              <div className="chat-header">
                <div className="chat-header-left">
              <div className="avatar-main">🤖</div>
              <div className="bot-info">
                <span className="bot-name"> AI</span>
                <span className="bot-status">
                  <span className="bot-status-dot" style={{
                    width: '6px', height: '6px', borderRadius: '50%', 
                    backgroundColor: status === 'idle' ? '#10b981' : status === 'listening' ? '#3b82f6' : '#f59e0b',
                    display: 'inline-block', marginRight: '4px'
                  }} />
                  {status === 'idle' ? 'ONLINE' : status.toUpperCase()}
                </span>
              </div>
            </div>
            <div className="chat-header-actions">
              <div className="header-btn">A</div>
              <div className="header-btn" onClick={stopAudioPlayback}>🔊</div>
              <div className="header-btn">🔲</div>
            </div>
          </div>

          <div className="chat-messages">
            {history.map((msg, index) => (
              <div key={index} className={`chat-row ${msg.sender}`}>
                <div className="bubble-avatar">
                  {msg.sender === 'user' ? 'P' : 'AI'}
                </div>
                <div className="chat-bubble-container">
                  <div className="chat-bubble">
                    {msg.text}
                  </div>
                  <span className="message-meta">{msg.time}</span>
                </div>
              </div>
            ))}
            {liveTranscript && (
              <div className="chat-row user">
                <div className="bubble-avatar">P</div>
                <div className="chat-bubble-container">
                  <div className="chat-bubble" style={{ opacity: 0.65 }}>
                    {liveTranscript}
                  </div>
                </div>
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>

          <form onSubmit={handleSendMessage} className="chat-footer">
            <div className="input-container">
              <input 
                type="text" 
                className="message-input"
                placeholder="Type your message..."
                value={inputText}
                onChange={(e) => setInputText(e.target.value)}
              />
              <button type="submit" className="send-btn">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                  <line x1="22" y1="2" x2="11" y2="13"></line>
                  <polygon points="22 2 15 22 11 13 2 9 22 2"></polygon>
                </svg>
              </button>
            </div>

            <div className={`status-indicator-ring ${status}`}>
              <div className="status-indicator-core" />
            </div>
          </form>
          </>
          )}
        </div>

        {/* Latency Dashboard Moved Here */}
        <div className="metrics-panel">
          <h2>Latency Dashboard</h2>
          <div className="metrics-grid">
            <div className={`metric-card ${getSlaClass(metrics.perceived)}`}>
              <span className="title">Perceived Latency</span>
              <span className="value highlight">{metrics.perceived ? `${metrics.perceived} ms` : '- ms'}</span>
            </div>
            <div className="metric-card">
              <span className="title">STT Processing</span>
              <span className="value">{metrics.stt ? `${metrics.stt} ms` : '- ms'}</span>
            </div>
            <div className="metric-card">
              <span className="title">Response Categorization</span>
              <span className="value">{metrics.processing ? `${metrics.processing} ms` : '- ms'}</span>
            </div>
            <div className="metric-card">
              <span className="title">TTS Generation</span>
              <span className="value">{metrics.tts ? `${metrics.tts} ms` : '- ms'}</span>
            </div>
          </div>

          <div className="timeline-container">
            <h3>Turnaround Timeline</h3>
            <div className="timeline-bar">
              {metrics.stt > 0 && (
                <div className="timeline-segment segment-stt" style={{ width: pct(metrics.stt) }}>
                  {metrics.stt}ms
                </div>
              )}
              {metrics.processing > 0 && (
                <div className="timeline-segment segment-proc" style={{ width: pct(metrics.processing) }}>
                  {metrics.processing}ms
                </div>
              )}
              {metrics.tts > 0 && (
                <div className="timeline-segment segment-tts" style={{ width: pct(metrics.tts) }}>
                  {metrics.tts}ms
                </div>
              )}
              {metrics.network > 0 && (
                <div className="timeline-segment segment-net" style={{ width: pct(metrics.network) }}>
                  {metrics.network}ms
                </div>
              )}
            </div>

            <div className="timeline-legend">
              <div className="legend-item">
                <div className="legend-color segment-stt" />
                <span>STT ({metrics.stt}ms)</span>
              </div>
              <div className="legend-item">
                <div className="legend-color segment-proc" />
                <span>Matching ({metrics.processing}ms)</span>
              </div>
              <div className="legend-item">
                <div className="legend-color segment-tts" />
                <span>TTS ({metrics.tts}ms)</span>
              </div>
              <div className="legend-item">
                <div className="legend-color segment-net" />
                <span>Network ({metrics.network}ms)</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* RIGHT COLUMN: Configuration Panel */}
      <div className="metrics-panel config-panel">
        <h2>Configuration</h2>
        
        <div className="config-group">
          <label htmlFor="provider">TTS Service Provider</label>
          <select 
            id="provider" 
            className="provider-select" 
            value={provider} 
            onChange={(e) => setProvider(e.target.value)}
          >
            <option value="mock">Mock Offline Synth (Client Fallback)</option>
            <option value="sarvam">Sarvam AI (English/Hindi Fast TTS)</option>
            <option value="elevenlabs">ElevenLabs TTS (Premium Voices)</option>
          </select>
          {warning && (
            <div style={{ color: '#fbbf24', fontSize: '0.8rem', marginTop: '0.5rem', background: 'rgba(251, 191, 36, 0.1)', padding: '0.5rem 0.75rem', borderRadius: '8px', border: '1px solid rgba(251, 191, 36, 0.3)' }}>
              ⚠️ {warning}
            </div>
          )}
        </div>

        {provider === 'elevenlabs' && (
          <>
            <div className="config-group">
              <label htmlFor="voiceId">ElevenLabs Voice</label>
              <select id="voiceId" className="provider-select" value={voiceId} onChange={(e) => setVoiceId(e.target.value)}>
                {voicesError ? (
                  <option value="">Error: {voicesError}</option>
                ) : elevenLabsVoices.length > 0 ? (
                  elevenLabsVoices.map(v => (
                    <option key={v.voice_id} value={v.voice_id}>{v.name} ({v.category})</option>
                  ))
                ) : (
                  <option value="">Loading voices...</option>
                )}
              </select>
            </div>
            
            <div className="config-group">
              <label htmlFor="model">ElevenLabs Model</label>
              <select id="model" className="provider-select" value={model} onChange={(e) => setModel(e.target.value)}>
                <option value="eleven_multilingual_v2">eleven_multilingual_v2</option>
                <option value="eleven_v3">eleven_v3</option>
                <option value="eleven_flash_v2_5">eleven_flash_v2_5</option>
                <option value="eleven_turbo_v2_5">eleven_turbo_v2_5</option>
              </select>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

export default App;
