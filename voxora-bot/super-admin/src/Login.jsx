import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import { Lock, User, KeyRound, ArrowLeft, ArrowRight, ShieldCheck, Mail, Activity } from 'lucide-react';

const getApiBase = () => {
  if (import.meta.env.VITE_API_BASE_URL) {
    const url = import.meta.env.VITE_API_BASE_URL;
    return url.startsWith('http') ? url : `${window.location.protocol}//${url}`;
  }
  if (window.location.hostname === 'admin.voxora.com') {
    return 'https://voxora.com';
  }
  return "http://localhost:3001";
};
const API_BASE = getApiBase();

export default function Login({ setAuth }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [otp, setOtp] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [isDarkMode, setIsDarkMode] = useState(false);
  
  // 2FA state variables
  const [show2FA, setShow2FA] = useState(false);
  const [setupRequired, setSetupRequired] = useState(false);
  const [qrCodeUrl, setQrCodeUrl] = useState('');
  const [totpSecret, setTotpSecret] = useState('');

  const navigate = useNavigate();

  // Detect and synchronize theme on mount
  useEffect(() => {
    const storedTheme = localStorage.getItem('theme');
    const systemPrefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
    const dark = storedTheme === 'dark' || (!storedTheme && systemPrefersDark);
    
    setIsDarkMode(dark);
    if (dark) {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  }, []);

  const handleCredentialsSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      const res = await axios.post(`${API_BASE}/api/admin/login`, { email, password });
      
      if (res.data && res.data.require2FA) {
        setShow2FA(true);
        setSetupRequired(res.data.setupRequired);
        if (res.data.setupRequired) {
          setQrCodeUrl(res.data.qrCodeUrl);
          setTotpSecret(res.data.secret);
        }
      } else if (res.data && res.data.token) {
        localStorage.setItem('adminToken', res.data.token);
        setAuth(true);
        navigate('/');
      }
    } catch (err) {
      console.error(err);
      setError(err.response?.data?.error || 'Invalid credentials or server error.');
    } finally {
      setLoading(false);
    }
  };

  const handle2FASubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      const res = await axios.post(`${API_BASE}/api/admin/verify-otp`, {
        email,
        password,
        otp,
        secret: setupRequired ? totpSecret : undefined
      });

      if (res.data && res.data.token) {
        localStorage.setItem('adminToken', res.data.token);
        setAuth(true);
        navigate('/');
      }
    } catch (err) {
      console.error(err);
      setError(err.response?.data?.error || 'Invalid 2FA code. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleBack = () => {
    setShow2FA(false);
    setOtp('');
    setError('');
  };

  return (
    <div className="min-h-screen bg-[#FFF5F8] dark:bg-[#090d16] flex transition-colors duration-300">
      <style>{`
        /* Reduce weight and increase font sizes */
        label {
          font-weight: 500 !important;
          font-size: 14px !important;
          letter-spacing: 0.04em !important;
        }
        input:not(.otp-input) {
          font-weight: 400 !important;
          font-size: 17px !important;
          letter-spacing: 0.025em !important;
        }
        span, p {
          font-weight: 400 !important;
          letter-spacing: 0.015em !important;
        }
        h2 {
          font-weight: 700 !important;
          letter-spacing: -0.01em !important;
        }
        .otp-input {
          letter-spacing: 1em !important;
          font-weight: 900 !important;
          font-size: 24px !important;
        }
      `}</style>

      {/* ── LEFT SIDE (Branding) ── */}
      <div className="hidden lg:flex flex-1 flex-col justify-between bg-white dark:bg-[#090d16] border-r border-slate-200 dark:border-slate-800 p-12 relative overflow-hidden transition-colors duration-300">
        <div className="absolute -top-24 -left-24 w-96 h-96 bg-[#714B67]/5 rounded-full blur-3xl"></div>
        <div className="absolute bottom-10 -right-10 w-72 h-72 bg-[#DA70D6]/10 rounded-full blur-2xl"></div>
 
        <div className="relative z-10">
          <div className="flex items-center gap-3 mb-16 cursor-pointer" onClick={() => window.location.href = 'https://voxora.com'}>
            <img 
              src={isDarkMode ? "/voxora_lightLogo.png" : "/voxora_darkLogo.png"} 
              alt="Voxora" 
              className="h-8 object-contain transition-all" 
            />
          </div>
          
          <h1 className="text-5xl font-black text-slate-800 dark:text-slate-100 leading-[1.1] tracking-tight mb-6">
            The enterprise <br/>
            <span className="text-[#714B67] dark:text-[#c084fc]">agentic matrix</span> <br/>
            for modern teams.
          </h1>
          <p className="text-lg text-slate-500 dark:text-slate-400 font-medium max-w-md">
            Deploy visually constructed conversational architectures. Built for scale, secured for enterprise.
          </p>
        </div>

        <div className="relative z-10 flex items-center gap-4 text-sm font-bold text-slate-400 dark:text-slate-500">
        </div>
      </div>

      {/* ── RIGHT SIDE (Form) ── */}
      <div className="flex-1 flex items-center justify-center p-8 relative overflow-y-auto">
        <div className={`w-full ${show2FA && setupRequired ? 'max-w-xl' : 'max-w-md'} bg-white dark:bg-[#0f172a] rounded-3xl shadow-xl p-10 border border-slate-100 dark:border-slate-800 relative z-10 transition-all duration-300 my-auto`}>
          
          <div className="mb-8">
            <div className="flex lg:hidden items-center gap-3 mb-6 cursor-pointer justify-center" onClick={() => window.location.href = 'https://voxora.com'}>
              <img 
                src={isDarkMode ? "/voxora_lightLogo.png" : "/voxora_darkLogo.png"} 
                alt="Voxora" 
                className="h-7 object-contain" 
              />
            </div>
            <h2 className="text-2xl font-black text-slate-900 dark:text-white mb-2">
              {show2FA ? 'Security Verification' : 'Access Portal'}
            </h2>
            <p className="text-sm font-semibold text-slate-500 dark:text-slate-400">
              {show2FA ? 'Two-Factor Authentication required.' : 'Enter your credentials to access the dashboard.'}
            </p>
          </div>

          {error && (
            <div className="mb-6 bg-red-50 text-red-600 p-3 rounded-xl text-sm border border-red-150 font-semibold dark:bg-red-950/25 dark:text-red-400 dark:border-red-900/30 animate-fade-in">
              {error}
            </div>
          )}

          {!show2FA ? (
            <form className="space-y-6" onSubmit={handleCredentialsSubmit}>
              <div>
                <label className="text-[11px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-widest mb-1.5 block">Email Address</label>
                <div className="relative">
                  <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-4">
                    <Mail size={16} className="text-slate-400 dark:text-slate-500" />
                  </div>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="superadmin@enterprise.com"
                    autoFocus
                    className="block w-full rounded-xl border border-slate-200 bg-slate-50 py-3 pl-11 pr-4 text-sm font-bold text-slate-700 placeholder-slate-400 transition-all focus:border-[#714B67] focus:bg-white focus:outline-none dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200 dark:focus:bg-slate-950"
                  />
                </div>
              </div>

              <div>
                <label className="text-[11px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-widest mb-1.5 block">Password</label>
                <div className="relative">
                  <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-4">
                    <Lock size={16} className="text-slate-400 dark:text-slate-500" />
                  </div>
                  <input
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="block w-full rounded-xl border border-slate-200 bg-slate-50 py-3 pl-11 pr-4 text-sm font-bold text-slate-700 placeholder-slate-400 transition-all focus:border-[#714B67] focus:bg-white focus:outline-none dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200 dark:focus:bg-slate-950"
                  />
                </div>
              </div>

              <div className="pt-2">
                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-4 bg-[#714B67] hover:bg-[#56354e] text-white rounded-xl font-black text-xs uppercase tracking-widest shadow-lg shadow-[#714B67]/20 transition-all flex items-center justify-center gap-2 cursor-pointer"
                >
                  {loading ? (
                    <><Activity size={16} className="animate-pulse" /> Verifying...</>
                  ) : (
                    <>
                      Request Access Code
                      <ArrowRight size={14} className="ml-1" />
                    </>
                  )}
                </button>
              </div>

              <div className="flex items-center justify-between border-t border-slate-100 dark:border-slate-800 pt-4 mt-6">
                <a
                  href="https://voxora.com"
                  className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-400 hover:text-slate-600 dark:text-slate-500 dark:hover:text-slate-300 transition-colors"
                >
                  <ArrowLeft size={14} /> Back to Home
                </a>
              </div>
            </form>
          ) : (
            <form className="space-y-6" onSubmit={handle2FASubmit}>
              {setupRequired && (
                <div className="bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 text-center space-y-4 mb-4">
                  <span className="text-[11px] font-black text-[#714B67] dark:text-[#c084fc] uppercase tracking-widest block">Scan with Authenticator</span>
                  <div className="bg-white p-3 rounded-xl inline-block shadow-sm mx-auto border border-slate-100">
                    <img src={qrCodeUrl} alt="2FA QR Code" className="w-40 h-40 mx-auto" />
                  </div>
                  <p className="text-[10px] text-slate-500 dark:text-slate-400 font-medium leading-relaxed">
                    Scan this QR code using Google Authenticator or Microsoft Authenticator. If scanning fails, enter this secret key manually:
                  </p>
                  <div className="bg-white dark:bg-slate-950 px-3 py-2 rounded-lg font-mono text-xs border border-slate-150 dark:border-slate-800 break-all select-all font-bold text-slate-700 dark:text-slate-200">
                    {totpSecret}
                  </div>
                </div>
              )}

              <div className="text-center mb-6">
                <div className="w-16 h-16 bg-[#DA70D6]/10 text-[#DA70D6] dark:bg-[#DA70D6]/20 rounded-full flex items-center justify-center mx-auto mb-4 shadow-sm border border-[#DA70D6]/30">
                  <ShieldCheck size={32} />
                </div>
                <p className="text-sm font-semibold text-slate-600 dark:text-slate-300 mt-2">
                  {setupRequired 
                    ? "Two-Factor Authentication is required. Scan the QR code above and enter the 6-digit code:" 
                    : <>Enter the 6-digit verification code from your <br/><span className="text-slate-900 dark:text-white font-bold">Authenticator App</span></>}
                </p>
              </div>

              <div>
                <input
                  type="text"
                  maxLength="6"
                  value={otp}
                  onChange={(e) => {
                    const val = e.target.value.replace(/[^0-9]/g, '');
                    setOtp(val);
                    setError('');
                  }}
                  autoFocus
                  inputMode="numeric"
                  pattern="[0-9]*"
                  placeholder="••••••"
                  className="otp-input w-full text-center tracking-[1em] py-4 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-2xl font-black text-slate-755 dark:text-slate-200 focus:bg-white dark:focus:bg-slate-950 focus:border-[#714B67] outline-none transition-all"
                />
              </div>

              <div className="pt-2">
                <button
                  type="submit"
                  disabled={loading || otp.length !== 6}
                  className="w-full py-4 bg-[#714B67] hover:bg-[#56354e] text-white rounded-xl font-black text-xs uppercase tracking-widest shadow-lg shadow-[#714B67]/20 transition-all flex items-center justify-center gap-2 cursor-pointer"
                >
                  {loading ? (
                    <><Activity size={16} className="animate-pulse" /> Verifying...</>
                  ) : (
                    "Authenticate Session"
                  )}
                </button>
              </div>

              <button 
                type="button" 
                onClick={handleBack}
                className="w-full text-center text-sm font-bold text-slate-400 hover:text-slate-600 dark:text-slate-500 dark:hover:text-slate-350 transition-colors"
              >
                Cancel & Go Back
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
