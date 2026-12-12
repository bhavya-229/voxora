import { useState, useRef, useEffect, useCallback } from 'react';
import { EchoCancellationEngine } from '../utils/echoCancellationEngine';

if (typeof window !== 'undefined') {
  window.__activeAudioElements = window.__activeAudioElements || new Set();
}

export function useVoiceEngine(options = {}) {
  const { 
    lang = 'en-US', 
    rate = 1.0, 
    pitch = 1.0, 
    onSilenceCutCall, 
    agentId, 
    speakerOn = true, 
    hostUrl, 
    disableSilenceTimeout = false, 
    onTranscriptReceived, 
    onTtsTimeout,
    sessionId, // Important: we need sessionId to initialize the WS
    isP2PCallActive = false
  } = options;

  const echoEngineRef = useRef(new EchoCancellationEngine());

  const getBackendUrl = (path, ws = false) => {
    let base = hostUrl || '';
    if (!base) {
      const currentHost = window.location.hostname;
      const isDev = currentHost === 'localhost' || currentHost === '127.0.0.1';
      base = import.meta.env?.VITE_API_BASE_URL || (isDev ? `http://127.0.0.1:3001` : `${window.location.protocol}//${window.location.host}`);
    }
    
    // Ensure base has a protocol
    if (base && !base.startsWith('http://') && !base.startsWith('https://')) {
      const isProdDomain = base.includes('voxora.com');
      base = (isProdDomain ? 'https://' : 'http://') + base;
    }
    
    // Clean URL
    base = base.replace(/\/$/, '');
    const cleanPath = path.startsWith('/') ? path : '/' + path;
    
    if (ws) {
      return base.replace('http://', 'ws://').replace('https://', 'wss://') + cleanPath;
    }
    return base + cleanPath;
  };

  // State
  const [isListening, setIsListening] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const isListeningRef = useRef(false);
  const isSpeakingRef = useRef(false);
  const [voiceModeActive, setVoiceModeActive] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [voiceSettings, setVoiceSettings] = useState({ lang, rate, pitch, voiceModel: '', missedCallTimeout: 20, voicemailTimeout: 15 });
  const sessionIdRef = useRef(sessionId);

  useEffect(() => {
    sessionIdRef.current = sessionId;
  }, [sessionId]);

  // Refs
  const callbackRef = useRef(onTranscriptReceived);
  const wsRef = useRef(null);
  const audioContextRef = useRef(null);
  const processorRef = useRef(null);
  const micStreamRef = useRef(null);
  const audioPlayerRef = useRef(null);
  const silenceTimerRef = useRef(null);
  const silenceCountRef = useRef(0);
  const vadFrameCountRef = useRef(0);

  // Recording Refs
  const recAudioContextRef = useRef(null);
  const mixedDestinationRef = useRef(null);
  const mediaRecorderRef = useRef(null);
  const audioChunksRef = useRef([]);
  const recordingStartTimeRef = useRef(0);
  const remoteAudioSourceRef = useRef(null);

  useEffect(() => {
    callbackRef.current = onTranscriptReceived;
  }, [onTranscriptReceived]);

  // ==========================================
  // WS CONNECTION & AUDIO STREAMING
  // ==========================================
  const connectWebSocket = useCallback((overrideSessionId) => {
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) return wsRef.current;
    
    const wsUrl = getBackendUrl('/voice-stream', true);
    console.log("[useVoiceEngine] Connecting to Voice WS:", wsUrl);
    
    const ws = new WebSocket(wsUrl);
    ws.binaryType = 'arraybuffer';
    
    ws.onopen = () => {
      console.log("[useVoiceEngine] Voice WS Connected.");
      const activeSession = overrideSessionId || sessionIdRef.current;
      if (activeSession) {
        console.log("[useVoiceEngine] Sending init packet with sessionId:", activeSession);
        ws.send(JSON.stringify({ type: 'init', sessionId: activeSession }));
      } else {
        console.warn("[useVoiceEngine] WS Opened but activeSession is empty!");
      }
    };
    
    ws.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data);
        if (data.type === 'stt-response') {
          // Fire the transcript received callback
          if (callbackRef.current) {
            callbackRef.current(data.transcript);
          }
          window.dispatchEvent(new CustomEvent('livepos-stt-characters', {
            detail: { characters: data.transcript.length }
          }));

          if (data.is_final && isSpeakingRef.current) {
            console.log("[useVoiceEngine] Server STT finalized transcript during playback. Triggering barge-in.");
            silence(true);
            window.dispatchEvent(new CustomEvent('barge-in-detected'));
          }
        } 
        else if (data.type === 'bot-response') {
          // The backend gives us the text, but we let incoming_chat_message over socket.io handle TTS
          // to prevent double-speaking.
          window.dispatchEvent(new CustomEvent('bot-response-received', { detail: data }));
        }
        else if (data.type === 'stt-error') {
          console.error("[useVoiceEngine] Server STT Error:", data.message);
          silence();
        }
      } catch (err) {
        console.warn("[useVoiceEngine] Non-JSON message received via WS", err);
      }
    };
    
    ws.onerror = (err) => {
      console.error("[useVoiceEngine] Voice WS Error:", err);
    };
    
    ws.onclose = () => {
      console.log("[useVoiceEngine] Voice WS Closed.");
      wsRef.current = null;
    };
    
    wsRef.current = ws;
    return ws;
  }, [sessionId]);

  const isP2PCallActiveRef = useRef(isP2PCallActive);
  
  useEffect(() => {
    isP2PCallActiveRef.current = isP2PCallActive;
  }, [isP2PCallActive]);

  useEffect(() => {
    if (sessionId && wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({ type: 'init', sessionId }));
    }
  }, [sessionId]);

  const startListening = useCallback(async (onTranscriptRcvd, overrideSessionId) => {
    if (onTranscriptRcvd) callbackRef.current = onTranscriptRcvd;
    
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true
        }
      });
      
      micStreamRef.current = stream;
      
      const AudioContextClass = window.AudioContext || window.webkitAudioContext;
      const ctx = new AudioContextClass({ sampleRate: 16000 }); // Sarvam requires 16000Hz
      audioContextRef.current = ctx;
      
      const source = ctx.createMediaStreamSource(stream);
      const processor = ctx.createScriptProcessor(4096, 1, 1);
      processorRef.current = processor;
      
      const ws = connectWebSocket(overrideSessionId);
      
      const lookbackBuffer = [];
      const MAX_LOOKBACK_FRAMES = 10;
      
      processor.onaudioprocess = (e) => {
        if (!isListeningRef.current || isP2PCallActiveRef.current) return; // Don't send if we're paused/muted or in a live WebRTC call
        
        const inputData = e.inputBuffer.getChannelData(0);
        
        // --- CLIENT VAD / RMS calculation ---
        let sum = 0;
        for (let i = 0; i < inputData.length; i++) {
          sum += inputData[i] * inputData[i];
        }
        const rms = Math.sqrt(sum / inputData.length);
        
        // Downsample/Convert to Int16
        const pcm16 = new Int16Array(inputData.length);
        for (let i = 0; i < inputData.length; i++) {
          let s = Math.max(-1, Math.min(1, inputData[i]));
          pcm16[i] = s < 0 ? s * 0x8000 : s * 0x7FFF;
        }
        
        // Buffer management for onset lookback
        if (!isSpeakingRef.current) {
          lookbackBuffer.push(new Int16Array(pcm16).buffer); // create a copy
          if (lookbackBuffer.length > MAX_LOOKBACK_FRAMES) lookbackBuffer.shift();
        }

        if (rms > 0.18) {
          vadFrameCountRef.current++;
        } else {
          vadFrameCountRef.current = 0;
        }
        
        if (ws && ws.readyState === WebSocket.OPEN) {
          ws.send(pcm16.buffer);
          
          if (vadFrameCountRef.current >= 2) {
            if (isSpeakingRef.current) {
              console.log(`[useVoiceEngine] 🛑 VAD Barge-in detected (RMS: ${rms.toFixed(4)})! Triggering silence...`);
              
              // Instantly kill local TTS
              setIsSpeaking(false);
              isSpeakingRef.current = false;
              if (audioPlayerRef.current) {
                try {
                  audioPlayerRef.current.pause();
                  audioPlayerRef.current.src = "";
                } catch(e) {}
              }
              if (window.__activeAudioElements) {
                window.__activeAudioElements.forEach(el => {
                  try {
                    el.pause();
                    el.src = "";
                  } catch(e){}
                });
                window.__activeAudioElements.clear();
              }
              
              window.dispatchEvent(new CustomEvent('barge-in-detected'));
              
              // Tell server to interrupt STT/Flow
              ws.send(JSON.stringify({ type: 'interrupt' }));
              
              // Dump lookback history to backend to preserve onset of speech
              while (lookbackBuffer.length > 0) {
                ws.send(lookbackBuffer.shift());
              }
            }
          }
        }
      };
      
      source.connect(processor);
      processor.connect(ctx.destination);
      
      setIsListening(true);
      isListeningRef.current = true;
      
    } catch (err) {
      console.error("[useVoiceEngine] Error accessing microphone:", err);
    }
  }, [connectWebSocket, isListening, isSpeaking]);

  const stopListening = useCallback(() => {
    setIsListening(false);
    isListeningRef.current = false;
    if (processorRef.current) {
      processorRef.current.disconnect();
      processorRef.current = null;
    }
    if (micStreamRef.current) {
      micStreamRef.current.getTracks().forEach(track => track.stop());
      micStreamRef.current = null;
    }
    if (audioContextRef.current && audioContextRef.current.state !== 'closed') {
      audioContextRef.current.close();
      audioContextRef.current = null;
    }
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({ type: 'flush' })); // Tell server we stopped
    }
  }, []);

  const unlockAudio = useCallback(() => {
    if (!audioPlayerRef.current) {
      audioPlayerRef.current = new Audio();
      audioPlayerRef.current.crossOrigin = "anonymous";
    }
    audioPlayerRef.current.src = 'data:audio/wav;base64,UklGRigAAABXQVZFZm10IBIAAAABAAEARKwAAIhYAQACABAAAABkYXRhAgAAAAEA';
    audioPlayerRef.current.play().catch(e => {
      if (e.name !== 'AbortError') {
        console.log('Audio unlock silent error:', e);
      }
    });
  }, []);

  const playBackendTTS = useCallback((text) => {
    return new Promise((resolve) => {
      setIsSpeaking(true);
      isSpeakingRef.current = true;
      
      const targetTtsUrl = getBackendUrl('/api/tts-stream');
      const audioUrl = `${targetTtsUrl}?text=${encodeURIComponent(text)}&agentId=${encodeURIComponent(agentId || '')}&provider=sarvam&voiceId=shubh&model=bulbul:v3`;
      
      let player = audioPlayerRef.current;
      if (!player) {
        player = new Audio();
        player.crossOrigin = "anonymous";
        audioPlayerRef.current = player;
      }
      player.src = audioUrl;
      
      if (window.__activeAudioElements) window.__activeAudioElements.add(player);
      
      // Keep track of event listeners so we can clean them up if needed, though they overwrite each other anyway.
      player.onplay = () => {
        setIsSpeaking(true);
        isSpeakingRef.current = true;
        window.dispatchEvent(new CustomEvent('livepos-tts-characters', {
          detail: { characters: text.length }
        }));
      };
      
      player.onended = () => {
        setIsSpeaking(false);
        isSpeakingRef.current = false;
        if (window.__activeAudioElements) window.__activeAudioElements.delete(player);
        if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
          wsRef.current.send(JSON.stringify({ type: 'flush' }));
        }
        resolve();
      };
      
      player.onpause = () => resolve();
      player.onabort = () => resolve();
      
      player.onerror = (e) => {
        console.error("[useVoiceEngine] TTS Playback Error:", e);
        setIsSpeaking(false);
        isSpeakingRef.current = false;
        resolve();
      };
      
      player.play().catch(e => {
        console.warn("[useVoiceEngine] Play error (autoplay blocked?):", e);
        setIsSpeaking(false);
        isSpeakingRef.current = false;
        resolve();
      });
    });
  }, [agentId]);

  const speak = useCallback(async (text, speakOptions = {}) => {
    return playBackendTTS(text);
  }, [playBackendTTS]);

  const silence = useCallback((skipServerInterrupt = false) => {
    setIsSpeaking(false);
    isSpeakingRef.current = false;
    if (audioPlayerRef.current) {
      const currentSrc = audioPlayerRef.current.src || "";
      if (!currentSrc.startsWith('data:audio')) {
        try {
          audioPlayerRef.current.pause();
          audioPlayerRef.current.src = "";
        } catch (e) {}
      }
    }
    if (window.__activeAudioElements) {
      window.__activeAudioElements.forEach(el => {
        const elSrc = el.src || "";
        if (!elSrc.startsWith('data:audio')) {
          try {
            el.pause();
            el.src = "";
          } catch(e){}
        }
      });
      window.__activeAudioElements.clear();
    }
    
    // Barge-in: alert server to stop generating response
    if (!skipServerInterrupt && wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({ type: 'interrupt' }));
    }
  }, []);

  // ==========================================
  // CALL RECORDING & WEBRTC MIXING (UNCHANGED)
  // ==========================================
  const startRecording = useCallback(async (useRawMic = true) => {
    try {
      if (mediaRecorderRef.current) {
        if (mediaRecorderRef.current.state !== 'inactive') mediaRecorderRef.current.stop();
        mediaRecorderRef.current = null;
      }

      const stream = await navigator.mediaDevices.getUserMedia({ 
        audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } 
      });
      
      let recordStream = stream;

      if (!useRawMic) {
        const AudioContextClass = window.AudioContext || window.webkitAudioContext;
        if (AudioContextClass) {
          const ctx = new AudioContextClass();
          recAudioContextRef.current = ctx;
          if (ctx.state === 'suspended') await ctx.resume();

          const dest = ctx.createMediaStreamDestination();
          mixedDestinationRef.current = dest;

          const micSource = ctx.createMediaStreamSource(stream);
          micSource.connect(dest);
          recordStream = dest.stream;
        }
      }

      audioChunksRef.current = [];
      recordingStartTimeRef.current = Date.now();

      let options = { mimeType: 'audio/webm' };
      if (!MediaRecorder.isTypeSupported('audio/webm')) options = {};

      const recorder = new MediaRecorder(recordStream, options);
      mediaRecorderRef.current = recorder;

      recorder.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) audioChunksRef.current.push(e.data);
      };

      recorder.start(500);
      setIsRecording(true);
      console.log("⏺️ Call recording started.");
    } catch (err) {
      console.error("Failed to start call recording:", err);
    }
  }, []);

  const mixRemoteAudioStream = useCallback((stream) => {
    if (!recAudioContextRef.current || !mixedDestinationRef.current) return;
    try {
      if (recAudioContextRef.current.state === 'suspended') recAudioContextRef.current.resume();
      if (remoteAudioSourceRef.current) {
        try { remoteAudioSourceRef.current.disconnect(); } catch(e){}
      }
      const remoteSource = recAudioContextRef.current.createMediaStreamSource(stream);
      remoteSource.connect(mixedDestinationRef.current);
      remoteAudioSourceRef.current = remoteSource;
    } catch (err) {
      console.error("[useVoiceEngine] Failed to mix remote audio stream:", err);
    }
  }, []);

  const stopRecording = useCallback(async (uploadSessionId) => {
    if (!mediaRecorderRef.current || mediaRecorderRef.current.state === 'inactive') return;

    return new Promise((resolve) => {
      const recorder = mediaRecorderRef.current;
      recorder.onstop = async () => {
        setIsRecording(false);
        const durationSec = Math.round((Date.now() - recordingStartTimeRef.current) / 1000);
        const mimeType = recorder?.mimeType || 'audio/webm';
        const audioBlob = new Blob(audioChunksRef.current, { type: mimeType });

        if (uploadSessionId && uploadSessionId !== 'default-local-agent-id' && audioBlob.size > 0) {
          const ext = mimeType.includes('mp4') ? '.mp4' : (mimeType.includes('ogg') ? '.ogg' : '.webm');
          const formData = new FormData();
          formData.append('recording', audioBlob, `recording-${uploadSessionId}${ext}`);
          formData.append('duration', durationSec);

          try {
            const targetUrl = getBackendUrl(`/api/public/chat/sessions/${uploadSessionId}/recording`);
            await fetch(targetUrl, { method: 'POST', body: formData });
            console.log("💾 Recording successfully saved");
          } catch (err) {
            console.error("Failed to upload call recording:", err);
          }
        }
        resolve();
      };
      recorder.stop();
    });
  }, []);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      silence();
      stopListening();
      if (wsRef.current) {
        wsRef.current.close();
      }
    };
  }, [silence, stopListening]);

  return {
    isListening,
    isSpeaking,
    voiceModeActive,
    setVoiceModeActive,
    unlockAudio,
    speak,
    startListening,
    stopListening,
    silence,
    isRecording,
    startRecording,
    stopRecording,
    mixRemoteAudioStream,
    voiceSettings
  };
}