import React from 'react';
import { Award, GitBranch, HelpCircle, ArrowDown, CheckCircle, Play, TrendingUp, Clock, Headphones } from 'lucide-react';
import { VoiceAIContent } from '../../SetupAI';

const getSnapshotObj = (session) => {
  if (!session?.variables_snapshot) return {};
  if (typeof session.variables_snapshot === 'string') {
    try {
      return JSON.parse(session.variables_snapshot);
    } catch (e) {
      return {};
    }
  }
  return session.variables_snapshot;
};

const getDuration = (start, end) => {
  if (!start || !end) return '-';
  const diff = new Date(end) - new Date(start);
  const secs = Math.floor(diff / 1000);
  if (secs < 60) return `${secs}s`;
  const mins = Math.floor(secs / 60);
  const remainingSecs = secs % 60;
  return `${mins}m ${remainingSecs}s`;
};

export default function ConfigureTab({
  currentGroup,
  activeConfigureSubTab,
  setActiveConfigureSubTab,
  sessionsList,
  targetAgentId
}) {
  const milestoneNodes = (currentGroup?.canvasData?.nodes || []).filter(n => n.type === 'milestoneNode');
  const goalsList = milestoneNodes.filter(n => (n.data?.milestoneType || 'Goal') === 'Goal');
  const stagesList = milestoneNodes.filter(n => n.data?.milestoneType === 'Stage');

  return (
    <div className="flex h-full w-full bg-slate-50 dark:bg-[#0b0f19] overflow-hidden font-sans">
      {/* Left Sidebar */}
      <div className="w-60 bg-white dark:bg-[#0f172a] border-r border-slate-200 dark:border-slate-800 flex flex-col h-full select-none">
        <div className="p-4 border-b border-slate-100 dark:border-slate-800/60">
          <h3 className="text-[10px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-widest text-left">Configuration</h3>
        </div>
        <div className="flex-1 py-4 space-y-1 px-3">
          {[
            { id: 'Goals', label: 'Goals', icon: Award },
            { id: 'Stages', label: 'Stages', icon: GitBranch },
            { id: 'Completions', label: 'Completions', icon: CheckCircle },
            { id: 'VoiceAI', label: 'Voice AI / Call', icon: Headphones }
          ].map(item => {
            const Icon = item.icon;
            const active = activeConfigureSubTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setActiveConfigureSubTab(item.id)}
                className={`w-full flex items-center gap-3 px-4 py-2.5 text-left transition-colors relative ${
                  active
                    ? 'bg-rose-50 text-[#714B67]'
                    : 'text-slate-700 hover:bg-slate-50'
                }`}
              >
                {active && (
                  <span className="absolute left-0 top-0 bottom-0 w-0.5 bg-[#714B67] rounded-r" />
                )}
                <Icon size={17} className="shrink-0" />
                <span className="text-sm font-medium flex-1">{item.label}</span>
              </button>
            );
          })}
        </div>
        <div className="p-4 border-t border-slate-100 dark:border-slate-800/60">
          <button className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs font-bold text-slate-500 dark:text-slate-455 hover:bg-slate-50 dark:hover:bg-slate-800 hover:text-slate-800 dark:hover:text-slate-200 transition-all">
            <HelpCircle size={16} className="text-slate-400" />
            <span>Configure Help</span>
          </button>
        </div>
      </div>

      {/* Right Content */}
      <div className="flex-1 p-8 overflow-y-auto bg-slate-50 dark:bg-[#0b0f19]">
        <div className="max-w-4xl mx-auto space-y-6">
          <div className="text-left">
            <h2 className="text-xl font-black text-slate-800 dark:text-white tracking-tight flex items-center gap-2 font-display">
              {activeConfigureSubTab === 'Goals' && <Award className="text-[#714B67]" />}
              {activeConfigureSubTab === 'Stages' && <GitBranch className="text-[#714B67]" />}
              {activeConfigureSubTab === 'Completions' && <CheckCircle className="text-[#714B67]" />}
              {activeConfigureSubTab === 'VoiceAI' && <Headphones className="text-[#714B67]" />}
              <span>Configure {activeConfigureSubTab}</span>
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-450 mt-1 font-medium">
              {activeConfigureSubTab === 'Goals' && 'Track goal completions and conversion metrics across conversation sessions using Milestone nodes.'}
              {activeConfigureSubTab === 'Stages' && 'Manage conversational funnel steps and customer journey milestones defined in your canvas.'}
              {activeConfigureSubTab === 'Completions' && 'Track how many times user conversation sessions successfully reached a final/ended state.'}
              {activeConfigureSubTab === 'VoiceAI' && 'Configure the global Text-to-Speech properties for the main workflow.'}
            </p>
          </div>

          {activeConfigureSubTab === 'Goals' ? (
            <div className="space-y-4">
              {goalsList.length === 0 ? (
                <div className="bg-white dark:bg-[#0f172a] rounded-2xl border border-slate-200 dark:border-slate-800 p-8 text-center text-slate-500 dark:text-slate-400 shadow-sm">
                  <Award className="w-12 h-12 text-slate-300 dark:text-slate-600 mx-auto mb-3" />
                  <p className="text-sm font-bold text-slate-700 dark:text-slate-300">No Goals Configured</p>
                  <p className="text-xs text-slate-400 dark:text-slate-500 mt-1 max-w-sm mx-auto">
                    Add a <strong>Milestone Node</strong> to the flow, set type to <strong>Goal</strong>, and input a Goal Name in properties to see statistics here.
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {goalsList.map(node => {
                    const goalName = node.data?.goalName || 'Unnamed Goal';
                    const goalKey = 'milestone_' + goalName.trim().toLowerCase().replace(/[^a-z0-9_]/g, '_');
                    const achievedCount = sessionsList.filter(s => {
                      const snapshot = getSnapshotObj(s);
                      return snapshot[goalKey] === true || snapshot[goalKey] === 'true';
                    }).length;
                    const totalSessions = sessionsList.length;
                    const percentage = totalSessions ? Math.round((achievedCount / totalSessions) * 100) : 0;

                    return (
                      <div key={node.id} className="bg-white dark:bg-[#0f172a] rounded-2xl border border-slate-200/80 dark:border-slate-800 p-5 shadow-sm hover:shadow-md hover:border-slate-300 dark:hover:border-slate-700 transition-all flex flex-col justify-between">
                        <div className="flex items-start justify-between">
                          <div className="space-y-1">
                            <span className="text-[9px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-widest bg-slate-100 dark:bg-slate-800 px-2 py-0.5 rounded border border-slate-200/40 dark:border-slate-700">Milestone</span>
                            <h4 className="text-sm font-bold text-slate-800 dark:text-slate-200 tracking-tight mt-1 text-left">{goalName}</h4>
                            {node.data?.milestoneVariable && (
                              <p className="text-[10px] font-mono text-slate-400 dark:text-slate-500 text-left">Trigger Var: <span className="text-[#714B67] bg-red-550/10 dark:bg-[#56354e]/20 px-1 py-0.2 rounded font-bold">{node.data.milestoneVariable}</span></p>
                            )}
                          </div>
                          <div className="w-9 h-9 rounded-xl bg-red-50 dark:bg-[#56354e]/30 border border-red-100 dark:border-[#56354e]/40 flex items-center justify-center">
                            <Award className="w-5 h-5 text-[#714B67]" />
                          </div>
                        </div>

                        <div className="mt-6 space-y-2 text-left">
                          <div className="flex items-center justify-between text-xs font-bold">
                            <span className="text-slate-500 dark:text-slate-400">Total Achievements</span>
                            <span className="text-slate-800 dark:text-slate-250 font-mono">{achievedCount} / {totalSessions} ({percentage}%)</span>
                          </div>
                          <div className="w-full h-2 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden border border-slate-200/20 dark:border-slate-800">
                            <div className="h-full bg-[#714B67] rounded-full transition-all duration-500" style={{ width: `${percentage}%` }} />
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          ) : activeConfigureSubTab === 'Stages' ? (
            <div className="space-y-6">
              {stagesList.length === 0 ? (
                <div className="bg-white dark:bg-[#0f172a] rounded-2xl border border-slate-200 dark:border-slate-800 p-8 text-center text-slate-500 dark:text-slate-400 shadow-sm">
                  <GitBranch className="w-12 h-12 text-slate-300 dark:text-slate-600 mx-auto mb-3" />
                  <p className="text-sm font-bold text-slate-700 dark:text-slate-300">No Funnel Stages Configured</p>
                  <p className="text-xs text-slate-400 dark:text-slate-500 mt-1 max-w-sm mx-auto">
                    Add a <strong>Milestone Node</strong> to the flow, set type to <strong>Stage</strong>, and specify a Stage Name in properties to build a conversation funnel.
                  </p>
                </div>
              ) : (
                <div className="bg-white dark:bg-[#0f172a] rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-sm overflow-hidden p-6">
                  <h3 className="text-xs font-bold text-slate-800 dark:text-slate-200 uppercase tracking-wider mb-6 text-left font-display">User Progression Funnel</h3>
                  <div className="space-y-4 max-w-xl mx-auto">
                    {stagesList.map((node, index) => {
                      const stageName = node.data?.goalName || 'Unnamed Stage';
                      const stageKey = 'milestone_' + stageName.trim().toLowerCase().replace(/[^a-z0-9_]/g, '_');
                      const achievedCount = sessionsList.filter(s => {
                        const snapshot = getSnapshotObj(s);
                        return snapshot[stageKey] === true || snapshot[stageKey] === 'true';
                      }).length;
                      const totalSessions = sessionsList.length;
                      const percentage = totalSessions ? Math.round((achievedCount / totalSessions) * 100) : 0;
                      
                      let conversionRate = 100;
                      if (index > 0) {
                        const prevStageName = stagesList[index - 1].data?.goalName || 'Unnamed Stage';
                        const prevStageKey = 'milestone_' + prevStageName.trim().toLowerCase().replace(/[^a-z0-9_]/g, '_');
                        const prevCount = sessionsList.filter(s => {
                          const snapshot = getSnapshotObj(s);
                          return snapshot[prevStageKey] === true || snapshot[prevStageKey] === 'true';
                        }).length;
                        conversionRate = prevCount ? Math.round((achievedCount / prevCount) * 100) : 0;
                      }

                      return (
                        <div key={node.id} className="relative">
                          <div className="flex items-center gap-4 bg-slate-50 dark:bg-slate-900/40 border border-slate-200/60 dark:border-slate-800 rounded-xl p-4 hover:border-[#714B67]/20 hover:bg-[#f3ebf0]/5 dark:hover:bg-[#56354e]/5 transition-all text-left">
                            <div className="w-8 h-8 rounded-lg bg-red-50 dark:bg-[#56354e]/30 flex items-center justify-center border border-red-100 dark:border-[#56354e]/40 font-black text-[#714B67] text-xs">
                              {index + 1}
                            </div>
                            <div className="flex-1 min-w-0">
                              <h4 className="text-xs font-bold text-slate-800 dark:text-slate-200 truncate">{stageName}</h4>
                              <p className="text-[10px] text-slate-400 dark:text-slate-500 font-semibold">{achievedCount} users reached this stage</p>
                            </div>
                            <div className="text-right">
                              <div className="text-xs font-black text-[#714B67]">{percentage}%</div>
                              {index > 0 && (
                                <div className="text-[9px] text-slate-400 dark:text-slate-500 font-bold uppercase">({conversionRate}% step conv.)</div>
                              )}
                            </div>
                          </div>
                          {index < stagesList.length - 1 && (
                            <div className="flex justify-center my-1">
                              <ArrowDown className="w-3.5 h-3.5 text-slate-300 dark:text-slate-650 animate-bounce" />
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          ) : activeConfigureSubTab === 'Completions' ? (
            <div className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                <div className="bg-white dark:bg-[#0f172a] rounded-2xl border border-slate-200/80 dark:border-slate-800 p-5 shadow-sm flex items-center gap-4">
                  <div className="w-10 h-10 rounded-xl bg-red-50 dark:bg-[#56354e]/30 flex items-center justify-center border border-red-100 dark:border-[#56354e]/40">
                    <Play className="w-5 h-5 text-[#714B67] fill-[#714B67]/20" />
                  </div>
                  <div className="text-left">
                    <p className="text-[10px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-wider">Total Starts</p>
                    <h4 className="text-2xl font-black text-slate-800 dark:text-slate-100 tracking-tight mt-0.5">{sessionsList.length}</h4>
                  </div>
                </div>

                <div className="bg-white dark:bg-[#0f172a] rounded-2xl border border-slate-200/80 dark:border-slate-800 p-5 shadow-sm flex items-center gap-4">
                  <div className="w-10 h-10 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 flex items-center justify-center border border-emerald-100 dark:border-emerald-900/40">
                    <CheckCircle className="w-5 h-5 text-emerald-500 fill-emerald-500/20" />
                  </div>
                  <div className="text-left">
                    <p className="text-[10px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-wider">Completions</p>
                    <h4 className="text-2xl font-black text-slate-800 dark:text-slate-100 tracking-tight mt-0.5">{sessionsList.filter(s => s.ended_at).length}</h4>
                  </div>
                </div>

                <div className="bg-white dark:bg-[#0f172a] rounded-2xl border border-slate-200/80 dark:border-slate-800 p-5 shadow-sm flex items-center gap-4">
                  <div className="w-10 h-10 rounded-xl bg-blue-50 dark:bg-blue-950/30 flex items-center justify-center border border-blue-100 dark:border-blue-900/40">
                    <TrendingUp className="w-5 h-5 text-blue-500" />
                  </div>
                  <div className="text-left">
                    <p className="text-[10px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-wider">Completion Rate</p>
                    <h4 className="text-2xl font-black text-slate-800 dark:text-slate-100 tracking-tight mt-0.5">
                      {sessionsList.length ? Math.round((sessionsList.filter(s => s.ended_at).length / sessionsList.length) * 100) : 0}%
                    </h4>
                  </div>
                </div>
              </div>

              <div className="bg-white dark:bg-[#0f172a] rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-sm p-6 overflow-hidden">
                <h3 className="text-xs font-bold text-slate-800 dark:text-slate-200 uppercase tracking-wider mb-4 text-left font-display">Completed Sessions Log</h3>
                {sessionsList.filter(s => s.ended_at).length === 0 ? (
                  <div className="py-8 text-center text-slate-450 dark:text-slate-500 text-xs">
                    No completed sessions yet. Run a session to completion to see it here!
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs text-slate-600 dark:text-slate-300">
                      <thead>
                        <tr className="border-b border-slate-100 dark:border-slate-800/80 text-[10px] font-black uppercase text-slate-400 dark:text-slate-500 tracking-wider">
                          <th className="pb-3 pt-2">User / Identifier</th>
                          <th className="pb-3 pt-2">Started At</th>
                          <th className="pb-3 pt-2">Ended At</th>
                          <th className="pb-3 pt-2 text-right">Duration</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100/60 dark:divide-slate-800/40">
                        {sessionsList.filter(s => s.ended_at).map(session => (
                          <tr key={session.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-900/30 transition-all">
                            <td className="py-3 font-semibold truncate max-w-[200px] text-slate-800 dark:text-slate-200">{session.user_identifier || 'Anonymous User'}</td>
                            <td className="py-3 text-slate-500 dark:text-slate-400">{new Date(session.started_at).toLocaleString()}</td>
                            <td className="py-3 text-slate-500 dark:text-slate-400">{new Date(session.ended_at).toLocaleString()}</td>
                            <td className="py-3 text-right font-bold text-slate-800 dark:text-slate-200 font-mono">
                              <span className="inline-flex items-center gap-1"><Clock size={11} className="text-slate-400" /> {getDuration(session.started_at, session.ended_at)}</span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          ) : activeConfigureSubTab === 'VoiceAI' ? (
            <div className="space-y-4">
              <VoiceAIContent agentId={targetAgentId} />
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}
