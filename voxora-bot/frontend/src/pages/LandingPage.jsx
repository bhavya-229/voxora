import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';

/**
 * LandingPage — serves the static landing.html via an iframe.
 * The iframe intercepts anchor clicks for /auth so they stay inside
 * the React SPA instead of doing a full navigation.
 */
export default function LandingPage() {
  const navigate = useNavigate();
  const [isLoading, setIsLoading] = useState(true);

  // Listen for messages from the iframe (for internal link interception)
  useEffect(() => {
    const handleMessage = (e) => {
      if (e.origin !== window.location.origin) return;
      if (e.data?.type === 'navigate' && e.data?.to) {
        const token = localStorage.getItem('livepos_token');
        if (token && (e.data.to.startsWith('/auth') || e.data.to.startsWith('/login'))) {
          navigate('/dashboard');
        } else {
          navigate(e.data.to);
        }
      }
    };
    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, [navigate]);

  return (
    <div style={{ position: 'relative', width: '100%', height: '100dvh', overflow: 'hidden', background: '#FDF8F6' }}>
      {isLoading && (
        <div style={{
          position: 'absolute',
          top: 0,
          left: 0,
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          background: '#FDF8F6',
          zIndex: 1000,
          transition: 'opacity 0.3s ease',
        }}>
          {/* Pulsating branded spinner */}
          <div style={{
            width: '64px',
            height: '64px',
            borderRadius: '16px',
            background: '#714B67',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            boxShadow: '0 8px 32px rgba(113, 75, 103, 0.25)',
            marginBottom: '16px',
            animation: 'pulse 1.5s infinite ease-in-out',
          }}>
            {/* SVG Logo Mark representing Voxora (voice waveform + chat bubble) */}
            <svg width="32" height="32" viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg">
              <path d="M8 12C8 9.79086 9.79086 8 12 8H20C22.2109 8 24 9.79086 24 12V18C24 20.2091 22.2109 22 20 22H13.6L9.3 25.3C8.6 25.8 7.6 25.3 7.6 24.4V22.2C7.8 22.2 8 12 8 12Z" fill="white" />
              <rect x="11" y="12" width="2" height="6" rx="1" fill="#714B67" />
              <rect x="15" y="10" width="2" height="10" rx="1" fill="#714B67" />
              <rect x="19" y="12" width="2" height="6" rx="1" fill="#714B67" />
            </svg>
          </div>
          <style>{`
            @keyframes pulse {
              0% { transform: scale(0.95); opacity: 0.8; }
              50% { transform: scale(1.05); opacity: 1; box-shadow: 0 12px 40px rgba(113, 75, 103, 0.4); }
              100% { transform: scale(0.95); opacity: 0.8; }
            }
          `}</style>
          <div style={{
            fontFamily: "'Outfit', sans-serif",
            fontWeight: 600,
            fontSize: '18px',
            color: '#3D2B38',
            letterSpacing: '0.02em',
          }}>
            Loading Voxora...
          </div>
        </div>
      )}
      <iframe
        src="/landing.html?v=2.1"
        title="Voxora — AI Chatbot Flow Builder"
        style={{
          width: '100%',
          height: '100dvh',
          border: 'none',
          display: 'block',
          overflow: 'hidden',
          opacity: isLoading ? 0 : 1,
          transition: 'opacity 0.5s ease',
        }}
        onLoad={(e) => {
          setIsLoading(false);
          // Intercept internal /auth links inside the iframe so they use React Router
          try {
            const iDoc = e.target.contentDocument;
            if (!iDoc) return;
            iDoc.addEventListener('click', (evt) => {
              const anchor = evt.target.closest('a[href]');
              if (!anchor) return;
              const href = anchor.getAttribute('href');
              if (href && (href.startsWith('/auth') || href.startsWith('/login') || href.startsWith('/dashboard'))) {
                evt.preventDefault();
                window.parent.postMessage({ type: 'navigate', to: href }, window.location.origin);
              }
            });
          } catch (_) {
            // Cross-origin guard — safe to ignore in same-origin dev
          }
        }}
      />
    </div>
  );
}
