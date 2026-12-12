/**
 * @file Builder.jsx
 * @description Dynamic routing hub page. Captures URL query parameters (framework, id) to load and render 
 * the appropriate builder studio (FixedFlow vs AgenticFlow) for a given agent.
 */
import React from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { ArrowLeft, Bot, Save, Play } from 'lucide-react';

export default function Builder() {
  // This grabs the dynamic parts of your URL!
  const { framework, id } = useParams(); 
  const navigate = useNavigate();

  return (
    <div className="flex h-screen bg-[#f4f7fc] font-sans overflow-hidden">
      
      {/* ── TOP NAVBAR ── */}
      <header className="h-16 bg-white border-b border-slate-200 px-6 flex items-center justify-between w-full absolute top-0 z-20 shadow-sm">
        <div className="flex items-center gap-4">
          <button 
            onClick={() => navigate('/dashboard')}
            className="w-8 h-8 rounded-full hover:bg-slate-100 flex items-center justify-center text-slate-500 transition-colors"
          >
            <ArrowLeft size={18} />
          </button>
          <div className="flex items-center gap-2 text-sm font-semibold text-slate-700">
            <Bot size={18} className="text-[#ff5a5f]"/> 
            <span>AI Canvas</span>
            <span className="text-slate-300">/</span>
            <span className="text-slate-500 uppercase text-[11px] font-black tracking-wider px-2 py-1 bg-slate-100 rounded-md">
              {framework === 'fixedflow' ? 'Fixed Flow' : 'Agentic Flow'}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <button className="flex items-center gap-2 px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-600 text-sm font-bold rounded-lg transition-all">
            <Save size={16} /> Save Draft
          </button>
          <button className="flex items-center gap-2 px-4 py-2 bg-[#714B67] hover:bg-[#56354e] text-white text-sm font-bold rounded-lg shadow-sm transition-all">
            <Play size={16} /> Test Agent
          </button>
        </div>
      </header>

      {/* ── WORKSPACE AREA ── */}
      <main className="flex-1 mt-16 p-8 flex items-center justify-center">
        <div className="text-center">
          <div className="w-24 h-24 bg-white rounded-3xl shadow-sm border border-slate-200 flex items-center justify-center mx-auto mb-6">
            <Bot size={48} className="text-slate-300" />
          </div>
          <h1 className="text-2xl font-black text-slate-800 mb-2">Welcome to the Matrix</h1>
          <p className="text-slate-500 font-medium max-w-md mx-auto mb-4">
            You are editing Agent ID: <br/>
            <span className="font-mono text-xs bg-slate-200 px-2 py-1 rounded text-slate-700 mt-2 inline-block">{id}</span>
          </p>
          <p className="text-sm text-slate-400">
            Your draggable node canvas will go here!
          </p>
        </div>
      </main>

    </div>
  );
}
