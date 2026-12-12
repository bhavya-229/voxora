import { useState, useRef, useEffect, useCallback } from 'react';
import API from '../utils/apiClient';

/**
 * useVoiceEngine — LiveChat Agent / Staff Voice Assist
 *
 * Purpose inside LiveChat:
 *  - Speak incoming text aloud (read-aloud assist mode, NOT for live calls).
 *    Uses browser SpeechSynthesis only — no chunked TTS HTTP calls needed here.
 *  - Listen for agent dictation via native SpeechRecognition.
 *  - Manage call recording (mixed mic + audio node) and upload to server on hang-up.
 *
 * NOTE: During a live WebRTC P2P or SIP call, ChatWorkspace.jsx disables this
 *       entire engine (silence + stopListening + setVoiceModeActive(false)).
 *       STT and TTS for the AI bot flow are handled by the frontend widget's own
 *       useVoiceEngine.js via the /voice-stream WebSocket and voiceSocketController.
 */

export function useVoiceEngine(options = {}) {
  const { lang = 'en-US', rate = 1.0, pitch = 1.0, onSilenceCutCall, agentId, staffId, speakerOn = true } = options;

  // ─── Refs ───────────────────────────────────────────────────────────────────
  const audioRef          = useRef(null);       // Current playing Audio element
  const recognitionRef    = useRef(null);       // Native SpeechRecognition instance
  const callbackRef       = useRef(null);       // onTranscriptReceived callback
  const silenceTimerRef   = useRef(null);       // Silence detection timer
  const silenceCountRef   = useRef(0);          // Consecutive silence count
  const onSilenceCutCallRef = useRef(onSilenceCutCall);
  const speakResolveRef   = useRef(null);       // Promise resolver for speak()

  // ─── State ──────────────────────────────────────────────────────────────────
  const [voiceSettings, setVoiceSettings]     = useState({ lang, rate, pitch, voiceModel: '' });
  const [isListening, setIsListening]         = useState(false);
  const [isSpeaking, setIsSpeaking]           = useState(false);
  const [voiceModeActive, setVoiceModeActive] = useState(false);
  const [isRecording, setIsRecording]         = useState(false);

  // Ref mirrors for voiceSettings (avoids stale closure captures)
  const voiceSettingsRef   = useRef(voiceSettings);
  const isListeningRef     = useRef(false);
  const isSpeakingRef      = useRef(false);
  const voiceModeActiveRef = useRef(false);
  const waitingForAIResponseRef = useRef(false);

  useEffect(() => { voiceSettingsRef.current   = voiceSettings; },   [voiceSettings]);
  useEffect(() => { isSpeakingRef.current      = isSpeaking; },      [isSpeaking]);
  useEffect(() => { voiceModeActiveRef.current = voiceModeActive; }, [voiceModeActive]);
  useEffect(() => { onSilenceCutCallRef.current = onSilenceCutCall; }, [onSilenceCutCall]);

  // ─── Call recording refs (dual-track: mic + agent TTS mixed) ────────────────
  const audioContextRef       = useRef(null);
  const mixedDestinationRef   = useRef(null);
  const mediaRecorderRef      = useRef(null);
  const audioChunksRef        = useRef([]);
  const recordingStartTimeRef = useRef(0);
  const micStreamRef          = useRef(null);

  // ─── Forward declarations for mutual recursion ──────────────────────────────
  let speak;
  let startListening;
  let stopListening;
  let silence;

  // ════════════════════════════════════════════════════════════════════════════
  // VOICE SETTINGS — fetch from staff profile and/or public agent endpoint
  // ════════════════════════════════════════════════════════════════════════════

  // Load staff-specific voice model from profile
  useEffect(() => {
    if (!staffId) return;
    // Use cached user first to reduce flicker
    try {
      const cached = localStorage.getItem('livechat_staff_user');
      if (cached) {
        const user = JSON.parse(cached);
        if (user?.voiceModel) {
          setVoiceSettings(prev => ({ ...prev, voiceModel: user.voiceModel }));
        }
      }
    } catch (e) {
      console.warn('[useVoiceEngine] Error reading cached staff user:', e);
    }

    API.get('/livechat-staff/me')
      .then(res => {
        if (res.data?.voiceModel) {
          setVoiceSettings(prev => ({ ...prev, voiceModel: res.data.voiceModel }));
        }
      })
      .catch(err => console.error('[useVoiceEngine] Failed to fetch staff settings:', err));
  }, [staffId]);

  // Load agent-specific voice settings (language, rate, pitch)
  useEffect(() => {
    if (!agentId || agentId === 'default-local-agent-id') return;
    const currentHost = window.location.hostname;
    const isDev       = currentHost === 'localhost' || currentHost === '127.0.0.1';
    const apiBase     = import.meta.env?.VITE_API_BASE_URL || (isDev ? `${currentHost}:3001` : window.location.host);
    const protocol    = window.location.protocol.startsWith('https') ? 'https' : 'http';

    fetch(`${protocol}://${apiBase}/api/public/agents/${agentId}/voice-settings`)
      .then(res => {
        if (!res.ok) throw new Error('Public voice settings endpoint failed');
        return res.json();
      })
      .then(data => {
        if (data) {
          const settings = {
            lang:       data.voiceLang  || lang,
            rate:       data.voiceRate  ?? rate,
            pitch:      data.voicePitch ?? pitch,
            voiceModel: data.voiceModel || ''
          };
          setVoiceSettings(settings);
          voiceSettingsRef.current = settings;
        }
      })
      .catch(() => {
        // Fallback: try authenticated agent endpoint
        API.get(`/agents/${agentId}`)
          .then(res => {
            if (res.data) {
              const settings = {
                lang:       res.data.voiceLang  || lang,
                rate:       res.data.voiceRate  ?? rate,
                pitch:      res.data.voicePitch ?? pitch,
                voiceModel: res.data.voiceModel || ''
              };
              setVoiceSettings(settings);
              voiceSettingsRef.current = settings;
            }
          })
          .catch(err => console.error('[useVoiceEngine] All voice settings endpoints failed:', err));
      });
  }, [agentId, lang, rate, pitch]);

  // Mute: immediately stop any active playback when speakerOn toggles off
  useEffect(() => {
    if (!speakerOn) {
      if (audioRef.current) {
        audioRef.current.onerror = null;
        audioRef.current.onended = null;
        audioRef.current.pause();
        audioRef.current.src  = '';
        audioRef.current      = null;
      }
      if (window.speechSynthesis) window.speechSynthesis.cancel();
      setIsSpeaking(false);
      if (speakResolveRef.current) {
        const r = speakResolveRef.current;
        speakResolveRef.current = null;
        r();
      }
    }
  }, [speakerOn]);

  // ════════════════════════════════════════════════════════════════════════════
  // CALL RECORDING — start / stop and upload to server
  // ════════════════════════════════════════════════════════════════════════════

  const startRecording = useCallback(async () => {
    try {
      // Tear down any existing recorder cleanly
      if (mediaRecorderRef.current) {
        if (mediaRecorderRef.current.state !== 'inactive') {
          try {
            mediaRecorderRef.current.ondataavailable = null;
            mediaRecorderRef.current.onstop          = null;
            mediaRecorderRef.current.stop();
          } catch (e) {
            console.warn('[useVoiceEngine] Error stopping stale MediaRecorder:', e);
          }
        }
        mediaRecorderRef.current = null;
      }
      if (micStreamRef.current) {
        micStreamRef.current.getTracks().forEach(t => t.stop());
        micStreamRef.current = null;
      }

      const AudioContextClass = window.AudioContext || window.webkitAudioContext;
      if (!AudioContextClass) {
        console.warn('[useVoiceEngine] AudioContext not supported — recording unavailable.');
        return;
      }

      const ctx  = new AudioContextClass();
      audioContextRef.current     = ctx;
      const dest = ctx.createMediaStreamDestination();
      mixedDestinationRef.current = dest;

      const micStream = await navigator.mediaDevices.getUserMedia({ audio: true });
      micStreamRef.current = micStream;
      ctx.createMediaStreamSource(micStream).connect(dest);

      audioChunksRef.current       = [];
      recordingStartTimeRef.current = Date.now();

      const recorder = new MediaRecorder(dest.stream, { mimeType: 'audio/webm' });
      mediaRecorderRef.current = recorder;
      recorder.ondataavailable = (e) => {
        if (e.data?.size > 0) audioChunksRef.current.push(e.data);
      };
      recorder.start(500);
      setIsRecording(true);
      console.log('⏺️ Call recording started.');
    } catch (err) {
      console.error('[useVoiceEngine] Failed to start call recording:', err);
    }
  }, []);

  const stopRecording = useCallback(async (sessionId) => {
    if (!mediaRecorderRef.current || mediaRecorderRef.current.state === 'inactive') return;

    return new Promise((resolve) => {
      const recorder = mediaRecorderRef.current;
      recorder.onstop = async () => {
        setIsRecording(false);
        const durationSec = Math.round((Date.now() - recordingStartTimeRef.current) / 1000);
        const audioBlob   = new Blob(audioChunksRef.current, { type: 'audio/webm' });

        if (micStreamRef.current) {
          micStreamRef.current.getTracks().forEach(t => t.stop());
          micStreamRef.current = null;
        }
        if (audioContextRef.current?.state !== 'closed') {
          await audioContextRef.current.close();
        }

        if (sessionId && sessionId !== 'default-local-agent-id' && audioBlob.size > 0) {
          console.log(`📤 Uploading call recording (${durationSec}s) for session: ${sessionId}`);
          const formData = new FormData();
          formData.append('recording', audioBlob, `recording-${sessionId}.webm`);
          formData.append('duration', durationSec);

          try {
            const currentHost = window.location.hostname;
            const isDev       = currentHost === 'localhost' || currentHost === '127.0.0.1';
            const apiBase     = import.meta.env?.VITE_API_BASE_URL || (isDev ? `${currentHost}:3001` : window.location.host);
            const protocol    = window.location.protocol.startsWith('https') ? 'https' : 'http';

            const response = await fetch(
              `${protocol}://${apiBase}/api/public/chat/sessions/${sessionId}/recording`,
              { method: 'POST', body: formData }
            );
            if (!response.ok) throw new Error(`Upload failed with status ${response.status}`);
            console.log('💾 Recording saved:', await response.json());
          } catch (err) {
            console.error('[useVoiceEngine] Failed to upload call recording:', err);
          }
        }
        resolve();
      };
      recorder.stop();
    });
  }, []);

  // ════════════════════════════════════════════════════════════════════════════
  // TTS — browser SpeechSynthesis (read-aloud assist for text messages only)
  // This is intentionally kept simple. For live voice calls, the WebRTC audio
  // stream is used directly. No HTTP TTS chunks needed in LiveChat.
  // ════════════════════════════════════════════════════════════════════════════

  speak = useCallback((text, speakOptions = {}) => {
    const { isSupportive = false, force = false } = speakOptions;

    // Reset silence count on substantive (non-nudge) speech
    if (!isSupportive) {
      silenceCountRef.current       = 0;
      waitingForAIResponseRef.current = false;
    }
    if (silenceTimerRef.current) {
      clearTimeout(silenceTimerRef.current);
      silenceTimerRef.current = null;
    }

    return new Promise((resolve) => {
      speakResolveRef.current = resolve;
      const handleResolve = () => {
        setIsSpeaking(false);
        if (speakResolveRef.current) {
          speakResolveRef.current = null;
          resolve();
        }
      };

      if (!text?.trim()) { handleResolve(); return; }
      if (!voiceModeActiveRef.current && !force) { handleResolve(); return; }
      if (!window.speechSynthesis) {
        console.error('[useVoiceEngine] SpeechSynthesis not supported.');
        handleResolve();
        return;
      }

      setIsSpeaking(true);
      stopListening(); // Prevent mic from picking up the agent speaker output

      const utterance = new SpeechSynthesisUtterance(text.trim());

      // Honour staff-selected browser voice stored in localStorage
      const savedVoiceName = localStorage.getItem('livechat_staff_selected_voice');
      if (savedVoiceName && window.speechSynthesis.getVoices) {
        const matched = window.speechSynthesis.getVoices().find(v => v.name === savedVoiceName);
        utterance.voice = matched || null;
      }

      utterance.lang  = voiceSettingsRef.current.lang;
      utterance.rate  = voiceSettingsRef.current.rate;
      utterance.pitch = voiceSettingsRef.current.pitch;

      // Safety timeout: prevents permanent lock if Chrome synthesis gets stuck
      const safetyMs = Math.max(5000, text.length * 80);
      const safety   = setTimeout(handleResolve, safetyMs);

      utterance.onend   = () => { clearTimeout(safety); handleResolve(); };
      utterance.onerror = () => { clearTimeout(safety); handleResolve(); };

      window.speechSynthesis.cancel();
      setTimeout(() => {
        if (voiceModeActiveRef.current || force) window.speechSynthesis.speak(utterance);
      }, 50);
    });
  }, []);

  // ════════════════════════════════════════════════════════════════════════════
  // STT — native browser SpeechRecognition (agent dictation assist only)
  // No HTTP multipart fallback needed; if recognition unavailable, the agent
  // types manually. Silence auto-hangup: 3 consecutive 8.5s timeouts.
  // ════════════════════════════════════════════════════════════════════════════

  startListening = useCallback((onTranscriptReceived) => {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      console.warn('[useVoiceEngine] SpeechRecognition not supported in this browser — agent must type.');
      return;
    }
    if (!voiceModeActiveRef.current) return;
    if (isSpeakingRef.current)       return;

    callbackRef.current = onTranscriptReceived;
    if (isListeningRef.current)      return;

    const rec = new SpeechRecognition();
    recognitionRef.current = rec;
    rec.continuous     = false;
    rec.interimResults = false;
    rec.lang           = voiceSettingsRef.current.lang;

    rec.onstart = () => {
      isListeningRef.current = true;
      setIsListening(true);

      if (silenceTimerRef.current) clearTimeout(silenceTimerRef.current);

      const handleSilenceCheck = async () => {
        if (!voiceModeActiveRef.current)                      return;
        if (isSpeakingRef.current || waitingForAIResponseRef.current) {
          // Still busy — reschedule
          silenceTimerRef.current = setTimeout(handleSilenceCheck, 8500);
          return;
        }

        rec.stop();
        isListeningRef.current = false;
        setIsListening(false);
        silenceCountRef.current += 1;

        if (silenceCountRef.current >= 3) {
          // Three consecutive timeouts → hang up the call
          console.log('🛑 Max silence exceeded. Ending call.');
          silenceCountRef.current = 0;
          setVoiceModeActive(false);
          voiceModeActiveRef.current = false;
          silence();
          onSilenceCutCallRef.current?.();
        } else {
          // Single nudge then resume listening
          await speak('Are you still there?', { isSupportive: true });
          if (voiceModeActiveRef.current) startListening(onTranscriptReceived);
        }
      };

      silenceTimerRef.current = setTimeout(handleSilenceCheck, 8500);
    };

    rec.onresult = (event) => {
      if (silenceTimerRef.current) {
        clearTimeout(silenceTimerRef.current);
        silenceTimerRef.current = null;
      }
      silenceCountRef.current = 0;
      const transcript = event.results[0][0].transcript?.trim();
      if (transcript && callbackRef.current) {
        waitingForAIResponseRef.current = true;
        callbackRef.current(transcript);
      }
    };

    rec.onerror = (e) => {
      console.error('[useVoiceEngine] SpeechRecognition error:', e.error || e);
      isListeningRef.current = false;
      setIsListening(false);
    };

    rec.onend = () => {
      isListeningRef.current = false;
      setIsListening(false);
    };

    rec.start();
  }, []);

  stopListening = useCallback(() => {
    if (silenceTimerRef.current) {
      clearTimeout(silenceTimerRef.current);
      silenceTimerRef.current = null;
    }
    if (recognitionRef.current) {
      recognitionRef.current.stop();
      isListeningRef.current = false;
      setIsListening(false);
    }
  }, []);

  // ════════════════════════════════════════════════════════════════════════════
  // SILENCE — immediate stop of all audio output
  // ════════════════════════════════════════════════════════════════════════════

  silence = useCallback((keepSilenceCount = false) => {
    if (silenceTimerRef.current) {
      clearTimeout(silenceTimerRef.current);
      silenceTimerRef.current = null;
    }
    if (!keepSilenceCount) silenceCountRef.current = 0;

    if (audioRef.current) {
      audioRef.current.onerror = null;
      audioRef.current.onended = null;
      audioRef.current.pause();
      audioRef.current.src  = '';
      audioRef.current      = null;
    }
    if (window.speechSynthesis) window.speechSynthesis.cancel();
  }, []);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      silence();
      stopListening();
      recognitionRef.current?.stop();
    };
  }, [silence, stopListening]);

  // ─── Public API ──────────────────────────────────────────────────────────────
  return {
    isListening,
    isSpeaking,
    voiceModeActive,
    setVoiceModeActive,
    speak,
    startListening,
    stopListening,
    silence,
    isRecording,
    startRecording,
    stopRecording
  };
}
