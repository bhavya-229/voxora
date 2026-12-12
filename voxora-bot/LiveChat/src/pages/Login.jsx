import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Activity, Lock, User, ArrowRight, AlertCircle, Headphones, Shield, ExternalLink } from 'lucide-react';
import API from '../utils/apiClient';

const protocol = window.location.protocol.startsWith('https') ? 'https' : 'http';
const ADMIN_PORTAL_URL = import.meta.env.VITE_ADMIN_URL
  ? import.meta.env.VITE_ADMIN_URL.replace(/^https?:/, protocol + ':')
  : `${protocol}://${window.location.hostname}:5173/auth`;

export default function Login() {
  const navigate = useNavigate();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (localStorage.getItem('livechat_staff_token')) {
      navigate('/workspace', { replace: true });
    }
  }, [navigate]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!username.trim() || !password.trim()) {
      setError('Username and password are required.');
      return;
    }

    setIsLoading(true);
    setError('');

    try {
      const res = await API.post('/livechat-staff/login', {
        username: username.trim(),
        password: password.trim()
      });

      const { token, staff } = res.data;
      localStorage.setItem('livechat_staff_token', token);
      localStorage.setItem('livechat_staff_user', JSON.stringify(staff));
      navigate('/workspace', { replace: true });
    } catch (err) {
      console.error('Staff Login Error:', err);
      setError(err?.response?.data?.error || (err?.message ? `Network/Server Error: ${err.message}` : 'Login failed. Please check your credentials.'));
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div
      style={{
        minHeight: '100vh',
        display: 'flex',
        background: 'linear-gradient(135deg, #0f172a 0%, #1e1b4b 50%, #0f172a 100%)',
        position: 'relative',
        overflow: 'hidden',
        fontFamily: "'Plus Jakarta Sans', 'Inter', sans-serif"
      }}
    >
      {/* Decorative Orbs */}
      <div style={{
        position: 'absolute', top: '-100px', left: '-100px',
        width: '500px', height: '500px',
        background: 'radial-gradient(circle, rgba(255,90,95,0.15) 0%, transparent 70%)',
        borderRadius: '50%', pointerEvents: 'none'
      }} />
      <div style={{
        position: 'absolute', bottom: '-100px', right: '-100px',
        width: '400px', height: '400px',
        background: 'radial-gradient(circle, rgba(99,102,241,0.12) 0%, transparent 70%)',
        borderRadius: '50%', pointerEvents: 'none'
      }} />
      <div style={{
        position: 'absolute', top: '40%', right: '20%',
        width: '200px', height: '200px',
        background: 'radial-gradient(circle, rgba(6,182,212,0.08) 0%, transparent 70%)',
        borderRadius: '50%', pointerEvents: 'none'
      }} />

      {/* ── LEFT BRANDING PANEL ── */}
      <div style={{
        flex: 1, display: 'none', flexDirection: 'column', justifyContent: 'space-between',
        padding: '3rem', position: 'relative', zIndex: 10,
        borderRight: '1px solid rgba(255,255,255,0.06)'
      }}
        className="lg-flex"
      >
        <style>{`
          @media (min-width: 1024px) { .lg-flex { display: flex !important; } }
          @keyframes float { 0%,100% { transform: translateY(0); } 50% { transform: translateY(-8px); } }
          @keyframes spin-slow { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }
          .brand-icon-box { animation: float 4s ease-in-out infinite; }
          .orbit { animation: spin-slow 12s linear infinite; transform-origin: center; }
          .beat { animation: heartbeat 1.8s infinite ease-in-out; }
          @keyframes heartbeat {
            0%,100% { transform: scale(1); }
            25% { transform: scale(1.12); }
            55% { transform: scale(1.12); }
          }
          .grid-bg {
            background-image: linear-gradient(rgba(255,255,255,0.03) 1px, transparent 1px),
              linear-gradient(90deg, rgba(255,255,255,0.03) 1px, transparent 1px);
            background-size: 40px 40px;
          }
        `}</style>

        <div className="grid-bg" style={{ position: 'absolute', inset: 0, zIndex: 0 }} />

        <div style={{ position: 'relative', zIndex: 1 }}>
          {/* Logo */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '60px' }}>
            <div style={{
              width: '48px', height: '48px', borderRadius: '16px',
              background: 'linear-gradient(135deg, #714B67, #e0484d)',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              boxShadow: '0 0 30px rgba(255,90,95,0.4)'
            }} className="brand-icon-box">
              <Headphones size={24} color="white" />
            </div>
            <div>
              <div style={{ fontSize: '22px', fontWeight: 900, color: 'white', lineHeight: 1 }}>
                Live<span style={{ color: '#714B67' }}>Chat</span>
              </div>
              <div style={{ fontSize: '11px', color: 'rgba(255,255,255,0.4)', fontWeight: 600, letterSpacing: '0.08em', marginTop: '2px' }}>
                STAFF PORTAL
              </div>
            </div>
          </div>

          {/* Headline */}
          <h1 style={{ fontSize: '42px', fontWeight: 900, color: 'white', lineHeight: 1.1, letterSpacing: '-0.02em', marginBottom: '20px' }}>
            Your customers<br />
            are waiting.<br />
            <span style={{
              background: 'linear-gradient(90deg, #714B67, #f093fb)',
              WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent'
            }}>Be there.</span>
          </h1>
          <p style={{ fontSize: '15px', color: 'rgba(255,255,255,0.5)', fontWeight: 500, maxWidth: '360px', lineHeight: 1.7 }}>
            Connect to your assigned support queues, intercept conversations, and resolve customer issues — in real time.
          </p>
        </div>

        {/* Feature Pills */}
        <div style={{ position: 'relative', zIndex: 1 }}>
          {[
            { icon: '🎯', text: 'Pool-based queue management' },
            { icon: '⚡', text: 'Real-time socket messaging' },
            { icon: '🎙️', text: 'Voice & text channel support' },
          ].map((f, i) => (
            <div key={i} style={{
              display: 'flex', alignItems: 'center', gap: '12px',
              marginBottom: '10px', padding: '10px 16px',
              background: 'rgba(255,255,255,0.04)',
              border: '1px solid rgba(255,255,255,0.06)',
              borderRadius: '12px'
            }}>
              <span style={{ fontSize: '18px' }}>{f.icon}</span>
              <span style={{ fontSize: '13px', color: 'rgba(255,255,255,0.6)', fontWeight: 600 }}>{f.text}</span>
            </div>
          ))}
          <div style={{ marginTop: '20px', fontSize: '11px', color: 'rgba(255,255,255,0.25)', fontWeight: 600, letterSpacing: '0.08em' }}>
            Voxora Enterprise Suite — LiveChat Module v1.0
          </div>
        </div>
      </div>

      {/* ── RIGHT FORM PANEL ── */}
      <div style={{
        flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center',
        padding: '2rem', position: 'relative', zIndex: 10
      }}>
        <div style={{
          width: '100%', maxWidth: '420px',
          background: 'rgba(255,255,255,0.05)',
          border: '1px solid rgba(255,255,255,0.1)',
          borderRadius: '28px',
          padding: '2.5rem',
          backdropFilter: 'blur(24px)',
          WebkitBackdropFilter: 'blur(24px)',
          boxShadow: '0 24px 80px rgba(0,0,0,0.4)'
        }} className="animate-fadeInUp">

          {/* Card Header */}
          <div style={{ marginBottom: '32px' }}>
            <div style={{
              display: 'inline-flex', alignItems: 'center', gap: '8px',
              padding: '6px 12px', borderRadius: '8px',
              background: 'rgba(255,90,95,0.12)',
              border: '1px solid rgba(255,90,95,0.25)',
              marginBottom: '16px'
            }}>
              <Shield size={12} color="#714B67" />
              <span style={{ fontSize: '10px', color: '#714B67', fontWeight: 800, letterSpacing: '0.1em', textTransform: 'uppercase' }}>Staff Access</span>
            </div>
            <h2 style={{ fontSize: '26px', fontWeight: 900, color: 'white', marginBottom: '6px', letterSpacing: '-0.02em' }}>
              Welcome back
            </h2>
            <p style={{ fontSize: '13px', color: 'rgba(255,255,255,0.45)', fontWeight: 500 }}>
              Sign in to your support desk account
            </p>
          </div>

          {/* Error */}
          {error && (
            <div style={{
              display: 'flex', alignItems: 'flex-start', gap: '10px',
              padding: '12px 14px', marginBottom: '20px',
              background: 'rgba(239,68,68,0.12)',
              border: '1px solid rgba(239,68,68,0.3)',
              borderRadius: '12px'
            }}>
              <AlertCircle size={16} color="#f87171" style={{ flexShrink: 0, marginTop: '1px' }} />
              <p style={{ fontSize: '13px', fontWeight: 600, color: '#f87171' }}>{error}</p>
            </div>
          )}

          {/* Form */}
          <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            {/* Username */}
            <div>
              <label style={{ fontSize: '10px', fontWeight: 800, color: 'rgba(255,255,255,0.4)', letterSpacing: '0.1em', textTransform: 'uppercase', display: 'block', marginBottom: '8px' }}>
                Username or Email
              </label>
              <div style={{ position: 'relative' }}>
                <User size={15} color="rgba(255,255,255,0.3)" style={{ position: 'absolute', left: '14px', top: '50%', transform: 'translateY(-50%)' }} />
                <input
                  type="text"
                  id="username"
                  autoFocus
                  required
                  value={username}
                  onChange={e => { setUsername(e.target.value); setError(''); }}
                  placeholder="your.username"
                  style={{
                    width: '100%', boxSizing: 'border-box',
                    paddingLeft: '42px', paddingRight: '16px',
                    paddingTop: '13px', paddingBottom: '13px',
                    background: 'rgba(255,255,255,0.07)',
                    border: '1px solid rgba(255,255,255,0.12)',
                    borderRadius: '12px',
                    color: 'white',
                    fontSize: '16px', fontWeight: 600,
                    outline: 'none',
                    transition: 'all 0.2s',
                    fontFamily: 'inherit'
                  }}
                  onFocus={e => { e.target.style.borderColor = 'rgba(255,90,95,0.6)'; e.target.style.background = 'rgba(255,90,95,0.06)'; }}
                  onBlur={e => { e.target.style.borderColor = 'rgba(255,255,255,0.12)'; e.target.style.background = 'rgba(255,255,255,0.07)'; }}
                />
              </div>
            </div>

            {/* Password */}
            <div>
              <label style={{ fontSize: '10px', fontWeight: 800, color: 'rgba(255,255,255,0.4)', letterSpacing: '0.1em', textTransform: 'uppercase', display: 'block', marginBottom: '8px' }}>
                Password
              </label>
              <div style={{ position: 'relative' }}>
                <Lock size={15} color="rgba(255,255,255,0.3)" style={{ position: 'absolute', left: '14px', top: '50%', transform: 'translateY(-50%)' }} />
                <input
                  type="password"
                  id="password"
                  required
                  value={password}
                  onChange={e => { setPassword(e.target.value); setError(''); }}
                  placeholder="••••••••"
                  style={{
                    width: '100%', boxSizing: 'border-box',
                    paddingLeft: '42px', paddingRight: '16px',
                    paddingTop: '13px', paddingBottom: '13px',
                    background: 'rgba(255,255,255,0.07)',
                    border: '1px solid rgba(255,255,255,0.12)',
                    borderRadius: '12px',
                    color: 'white',
                    fontSize: '16px', fontWeight: 600,
                    outline: 'none',
                    transition: 'all 0.2s',
                    fontFamily: 'inherit'
                  }}
                  onFocus={e => { e.target.style.borderColor = 'rgba(255,90,95,0.6)'; e.target.style.background = 'rgba(255,90,95,0.06)'; }}
                  onBlur={e => { e.target.style.borderColor = 'rgba(255,255,255,0.12)'; e.target.style.background = 'rgba(255,255,255,0.07)'; }}
                />
              </div>
            </div>

            {/* Submit */}
            <button
              type="submit"
              id="login-submit-btn"
              disabled={isLoading}
              style={{
                marginTop: '8px',
                width: '100%', padding: '14px',
                background: isLoading ? 'rgba(255,90,95,0.5)' : 'linear-gradient(135deg, #714B67, #e0484d)',
                border: 'none', borderRadius: '14px',
                color: 'white', fontSize: '12px', fontWeight: 800,
                letterSpacing: '0.1em', textTransform: 'uppercase',
                cursor: isLoading ? 'not-allowed' : 'pointer',
                display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px',
                boxShadow: '0 8px 24px rgba(255,90,95,0.35)',
                transition: 'all 0.2s',
                fontFamily: 'inherit'
              }}
              onMouseEnter={e => { if (!isLoading) { e.target.style.transform = 'translateY(-1px)'; e.target.style.boxShadow = '0 12px 32px rgba(255,90,95,0.45)'; } }}
              onMouseLeave={e => { e.target.style.transform = 'translateY(0)'; e.target.style.boxShadow = '0 8px 24px rgba(255,90,95,0.35)'; }}
            >
              {isLoading ? (
                <>
                  <Activity size={15} style={{ animation: 'pulse-soft 1s infinite' }} />
                  Signing in...
                </>
              ) : (
                <>
                  Access Support Desk
                  <ArrowRight size={15} />
                </>
              )}
            </button>
          </form>

          {/* Reset Password Note */}
          <div style={{
            marginTop: '28px', paddingTop: '20px',
            borderTop: '1px solid rgba(255,255,255,0.08)',
            textAlign: 'center'
          }}>
            <p style={{ fontSize: '12px', color: 'rgba(255,255,255,0.35)', fontWeight: 500 }}>
              Need to reset your password?
            </p>
            <a
              href={ADMIN_PORTAL_URL}
              target="_blank"
              rel="noopener noreferrer"
              style={{
                display: 'inline-flex', alignItems: 'center', gap: '6px',
                marginTop: '6px',
                fontSize: '12px', fontWeight: 700,
                color: '#714B67',
                textDecoration: 'none',
                transition: 'opacity 0.2s'
              }}
              onMouseEnter={e => e.target.style.opacity = '0.75'}
              onMouseLeave={e => e.target.style.opacity = '1'}
            >
              Contact your admin at the Admin Portal
              <ExternalLink size={11} />
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}
