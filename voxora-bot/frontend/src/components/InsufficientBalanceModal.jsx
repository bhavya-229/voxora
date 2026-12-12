import React from 'react';
import { useNavigate } from 'react-router-dom';
import { AlertTriangle, Wallet, ArrowRight, X } from 'lucide-react';

export default function InsufficientBalanceModal({ isOpen, onClose, message }) {
  const navigate = useNavigate();

  if (!isOpen) return null;

  const handleGoToWallet = () => {
    if (onClose) onClose();
    navigate('/wallet');
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/70 backdrop-blur-md animate-fadeIn">
      <div className="bg-white dark:bg-slate-900 border border-amber-200 dark:border-amber-900/50 rounded-2xl max-w-md w-full p-6 shadow-2xl space-y-5 relative">
        <button
          onClick={onClose}
          className="absolute right-4 top-4 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-1"
        >
          <X size={18} />
        </button>

        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-xl bg-amber-500/10 text-amber-500 flex items-center justify-center shrink-0">
            <AlertTriangle size={24} />
          </div>
          <div>
            <h3 className="text-lg font-extrabold text-slate-900 dark:text-white">
              Insufficient Wallet Balance
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">
              Wallet Recharge Required
            </p>
          </div>
        </div>

        <div className="p-4 rounded-xl bg-amber-500/10 border border-amber-500/20 text-xs text-amber-900 dark:text-amber-200 leading-relaxed">
          {message || "Your wallet balance is empty or too low to start a new chat/voice session. Please top up your wallet to continue using AI services uninterrupted."}
        </div>

        <div className="flex items-center gap-3 pt-2">
          <button
            onClick={onClose}
            className="flex-1 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 font-semibold text-xs hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
          >
            Dismiss
          </button>
          <button
            onClick={handleGoToWallet}
            className="flex-1 py-2.5 rounded-xl bg-[#714B67] hover:bg-[#5a3b52] text-white font-bold text-xs shadow-md transition-all flex items-center justify-center gap-2 cursor-pointer"
          >
            <Wallet size={16} />
            Go to Wallet
            <ArrowRight size={14} />
          </button>
        </div>
      </div>
    </div>
  );
}
