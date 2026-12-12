import { useState, useRef, useCallback, useEffect } from 'react';
import { UserAgent, Registerer, SessionState } from 'sip.js';

export function useSIPClient({ sipServerUrl, sipUser, sipPassword, onIncomingCall, onCallHangup }) {
  const [isRegistered, setIsRegistered] = useState(false);
  const [isConnecting, setIsConnecting] = useState(false);
  
  const userAgentRef = useRef(null);
  const registererRef = useRef(null);
  const sessionRef = useRef(null);

  const connectAndRegister = useCallback(() => {
    if (userAgentRef.current) {
      console.warn('[useSIPClient] UserAgent already exists.');
      return;
    }

    if (!sipServerUrl || !sipUser || !sipPassword) {
      console.error('[useSIPClient] Missing required SIP credentials.');
      return;
    }

    setIsConnecting(true);
    console.log(`[useSIPClient] Booting SIP.js UserAgent for ${sipUser}...`);

    // Parse domain from URI strictly for the UserAgent
    const domain = sipServerUrl.replace('wss://', '').replace('ws://', '').split(':')[0] || 'localhost';
    const uri = UserAgent.makeURI(`sip:${sipUser}@${domain}`);

    if (!uri) {
      console.error('[useSIPClient] Failed to construct SIP URI.');
      setIsConnecting(false);
      return;
    }

    const userAgent = new UserAgent({
      uri: uri,
      transportOptions: {
        server: sipServerUrl,
      },
      authorizationUsername: sipUser,
      authorizationPassword: sipPassword,
      delegate: {
        onInvite: (session) => {
          console.log('[useSIPClient] Receiving incoming INVITE...');
          sessionRef.current = session;
          
          session.stateChange.addListener((state) => {
            if (state === SessionState.Terminated || state === SessionState.Terminating) {
              sessionRef.current = null;
              if (onCallHangup) onCallHangup();
            }
          });

          if (onIncomingCall) {
            // Extract remote identity (caller ID)
            const caller = session.remoteIdentity?.uri?.user || 'Unknown Caller';
            onIncomingCall({ session, caller });
          }
        }
      }
    });

    userAgentRef.current = userAgent;

    userAgent.start()
      .then(() => {
        console.log('[useSIPClient] WebSockets connected. Generating Registerer...');
        const registerer = new Registerer(userAgent);
        registererRef.current = registerer;
        
        registerer.stateChange.addListener((state) => {
          if (state === 'Registered') {
            console.log('[useSIPClient] Successfully Registered to Asterisk PBX.');
            setIsRegistered(true);
            setIsConnecting(false);
          } else if (state === 'Unregistered') {
            setIsRegistered(false);
          }
        });
        
        return registerer.register();
      })
      .catch((error) => {
        console.error('[useSIPClient] WebSockets connection failed:', error);
        setIsConnecting(false);
        setIsRegistered(false);
      });
      
  }, [sipServerUrl, sipUser, sipPassword, onIncomingCall, onCallHangup]);

  const answerCall = useCallback(async (remoteAudioEl) => {
    if (!sessionRef.current) {
      console.error('[useSIPClient] No active session to answer.');
      return;
    }

    console.log('[useSIPClient] Answering call and injecting remote stream to Media Element.');

    sessionRef.current.stateChange.addListener((state) => {
      if (state === SessionState.Established) {
        const sessionDescriptionHandler = sessionRef.current.sessionDescriptionHandler;
        if (!sessionDescriptionHandler || !sessionDescriptionHandler.peerConnection) return;
        
        const remoteStream = new MediaStream();
        sessionDescriptionHandler.peerConnection.getReceivers().forEach((receiver) => {
          if (receiver.track) {
            remoteStream.addTrack(receiver.track);
          }
        });

        if (remoteAudioEl) {
          remoteAudioEl.srcObject = remoteStream;
          remoteAudioEl.play().catch(e => console.warn('[useSIPClient] Audio autoplay blocked:', e));
        }
      }
    });

    try {
      await sessionRef.current.accept({
        sessionDescriptionHandlerOptions: {
          constraints: { audio: true, video: false }
        }
      });
    } catch (e) {
      console.error('[useSIPClient] Error accepting call:', e);
    }
  }, []);

  const hangupCall = useCallback(() => {
    if (!sessionRef.current) return;
    
    console.log('[useSIPClient] Terminating active call...');
    switch (sessionRef.current.state) {
      case SessionState.Initial:
      case SessionState.Establishing:
        sessionRef.current.reject();
        break;
      case SessionState.Established:
        sessionRef.current.bye();
        break;
      default:
        break;
    }
    sessionRef.current = null;
  }, []);

  const disconnect = useCallback(() => {
    console.log('[useSIPClient] Tearing down SIP bindings.');
    if (registererRef.current) {
      registererRef.current.unregister();
      registererRef.current = null;
    }
    if (userAgentRef.current) {
      userAgentRef.current.stop();
      userAgentRef.current = null;
    }
    setIsRegistered(false);
    setIsConnecting(false);
    sessionRef.current = null;
  }, []);

  useEffect(() => {
    return () => {
      disconnect();
    };
  }, [disconnect]);

  return {
    isRegistered,
    isConnecting,
    connectAndRegister,
    answerCall,
    hangupCall,
    disconnect
  };
}
