import { showAlert, showSuccess, showError, showWarning, showConfirm } from '../utils/alertHelper';
/**
 * @file LiveTerminalWorkspacePools.jsx
 * @description Agent routing pools supervisor page. Manages departments, assigns live agents 
 * to queues, and controls fallbacks when no human operators are online.
 */
import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import {
  Headphones, ArrowLeft, RefreshCcw, Plus, Trash2, X,
  Users, Layers, MessageSquare, Edit3, Check, Eye, EyeOff,
  Save, UserPlus, AlertCircle, ChevronLeft
} from "lucide-react";
import API from "../utils/apiClient";
import Sidebar from "../components/Sidebar";

export default function LiveTerminalWorkspace() {
  const navigate = useNavigate();

  // ── POOLS ──
  const [pools, setPools] = useState([]);
  const [poolsLoading, setPoolsLoading] = useState(true);

  // ── POOL CREATION MODAL ──
  const [isPoolModalOpen, setIsPoolModalOpen] = useState(false);
  const [newPoolName, setNewPoolName] = useState("");
  const [isCreatingPool, setIsCreatingPool] = useState(false);

  // ── STAFF MANAGEMENT MODAL ──
  const [staffModalPool, setStaffModalPool] = useState(null);
  const [staffList, setStaffList] = useState([]);
  const [staffLoading, setStaffLoading] = useState(false);
  const [staffForm, setStaffForm] = useState(null);
  const [showPassword, setShowPassword] = useState(false);
  const [staffSaving, setStaffSaving] = useState(false);
  const [staffError, setStaffError] = useState("");
  const [managedModels, setManagedModels] = useState([]);

  useEffect(() => {
    fetchAgentPools();
    fetchManagedModels();
  }, []);

  const fetchManagedModels = async () => {
    try {
      const res = await API.get("/managed-models");
      setManagedModels(Array.isArray(res.data) ? res.data : []);
    } catch (err) {
      console.error("Error fetching managed models:", err);
    }
  };

  // ── DATA ──
  const fetchAgentPools = async () => {
    setPoolsLoading(true);
    try {
      const [poolRes, staffRes] = await Promise.all([
        API.get("/livechat/pools"),
        API.get("/livechat-staff")
      ]);
      const poolData = Array.isArray(poolRes.data) ? poolRes.data : [];
      const allStaff = Array.isArray(staffRes.data) ? staffRes.data : [];
      const enriched = poolData.map(pool => ({
        ...pool,
        staffCount: allStaff.filter(s => s.pools?.some(p => p.id === pool.id)).length
      }));
      setPools(enriched);
    } catch (err) {
      console.error("Pool fetch error:", err);
    } finally {
      setPoolsLoading(false);
    }
  };

  // ── POOL CRUD ──
  const handleCreatePool = async (e) => {
    e.preventDefault();
    if (!newPoolName.trim()) return;
    setIsCreatingPool(true);
    try {
      const res = await API.post("/livechat/pools", { name: newPoolName.trim() });
      const newPool = res.data.pool || res.data;
      setPools(prev => [...prev, { ...newPool, staffCount: 0 }]);
      setNewPoolName("");
      setIsPoolModalOpen(false);
    } catch (err) {
      showError("Failed to create pool.");
    } finally {
      setIsCreatingPool(false);
    }
  };

  const handleDeletePool = async (poolId) => {
    if (!(await showConfirm("Delete this pool? This cannot be undone.")).isConfirmed) return;
    try {
      await API.delete(`/livechat/pools/${poolId}`);
      setPools(prev => prev.filter(p => p.id !== poolId));
    } catch (err) {
      showError("Failed to delete pool.");
    }
  };

  // ── STAFF MODAL ──
  const openStaffModal = async (pool) => {
    setStaffModalPool(pool);
    setStaffLoading(true);
    setStaffForm(null);
    setStaffError("");
    try {
      const res = await API.get("/livechat-staff");
      setStaffList(Array.isArray(res.data) ? res.data : []);
    } catch (err) {
      console.error("Staff fetch error:", err);
    } finally {
      setStaffLoading(false);
    }
  };

  const closeStaffModal = () => {
    setStaffModalPool(null);
    setStaffForm(null);
    setStaffError("");
  };

  const openNewStaffForm = () => {
    setStaffForm({ id: null, username: "", email: "", password: "", displayName: "", voiceModel: "", sttModel: "", poolIds: [staffModalPool.id] });
    setStaffError("");
    setShowPassword(false);
  };

  const openEditStaffForm = (staff) => {
    setStaffForm({ id: staff.id, username: staff.username, email: staff.email, password: "", displayName: staff.displayName || "", voiceModel: staff.voiceModel || "", sttModel: staff.sttModel || "", poolIds: staff.pools.map(p => p.id) });
    setStaffError("");
    setShowPassword(false);
  };

  const handleStaffSave = async () => {
    setStaffSaving(true);
    setStaffError("");
    try {
      if (staffForm.id) {
        await API.put(`/livechat-staff/${staffForm.id}`, {
          username: staffForm.username,
          email: staffForm.email,
          displayName: staffForm.displayName,
          ...(staffForm.password ? { password: staffForm.password } : {}),
          poolIds: staffForm.poolIds,
          voiceModel: staffForm.voiceModel || null,
          sttModel: staffForm.sttModel || null
        });
      } else {
        await API.post("/livechat-staff", {
          username: staffForm.username,
          email: staffForm.email,
          password: staffForm.password,
          displayName: staffForm.displayName,
          poolIds: staffForm.poolIds,
          voiceModel: staffForm.voiceModel || null,
          sttModel: staffForm.sttModel || null
        });
      }
      const res = await API.get("/livechat-staff");
      setStaffList(res.data || []);
      setStaffForm(null);
      fetchAgentPools();
    } catch (err) {
      setStaffError(err?.response?.data?.error || "Failed to save staff member.");
    } finally {
      setStaffSaving(false);
    }
  };

  const handleDeleteStaff = async (staffId) => {
    if (!(await showConfirm("Remove this staff member?")).isConfirmed) return;
    try {
      await API.delete(`/livechat-staff/${staffId}`);
      setStaffList(prev => prev.filter(s => s.id !== staffId));
      fetchAgentPools();
    } catch (err) {
      showError("Failed to remove staff member.");
    }
  };

  const handleTogglePool = async (staff) => {
    const assignedHere = staff.pools?.some(p => p.id === staffModalPool.id);
    const updatedPoolIds = assignedHere
      ? staff.pools.filter(p => p.id !== staffModalPool.id).map(p => p.id)
      : [...staff.pools.map(p => p.id), staffModalPool.id];

    try {
      await API.put(`/livechat-staff/${staff.id}`, {
        poolIds: updatedPoolIds
      });
      const res = await API.get("/livechat-staff");
      setStaffList(res.data || []);
      fetchAgentPools();
    } catch (err) {
      showError("Failed to update pool assignment.");
    }
  };

  // ─────────────────────────────────────────────────────────────
  // RENDER
  // ─────────────────────────────────────────────────────────────
  const poolColors = [
    { from: "#714B67", to: "#56354e", shadow: "rgba(113,75,103,0.3)" },
    { from: "#6366f1", to: "#4f46e5", shadow: "rgba(99,102,241,0.3)" },
    { from: "#06b6d4", to: "#0891b2", shadow: "rgba(6,182,212,0.3)" },
    { from: "#10b981", to: "#059669", shadow: "rgba(16,185,129,0.3)" },
    { from: "#f59e0b", to: "#d97706", shadow: "rgba(245,158,11,0.3)" },
    { from: "#8b5cf6", to: "#7c3aed", shadow: "rgba(139,92,246,0.3)" },
  ];

  return (
    <div className="flex h-screen bg-[#ffffff] dark:bg-[#090d16] font-sans overflow-hidden select-none text-slate-700 dark:text-slate-200 transition-colors duration-200">
      <style>{`
        .pool-card { transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1); }
        .pool-card:hover { transform: translateY(-4px); box-shadow: 0 20px 60px -15px rgba(0,0,0,0.12); }
      `}</style>

      <Sidebar activeMenu="livechat" />

      {/* ── MAIN CONTENT AREA ── */}
      <main className="flex-1 overflow-y-auto p-6 md:p-8 bg-[#f8fafc] dark:bg-[#090d16] text-slate-800 dark:text-slate-100 font-sans">
        <div className="max-w-7xl mx-auto space-y-8">
          
          {/* HEADER */}
          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
            <div>
              <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white flex items-center gap-3">
                <Headphones className="text-[#714B67] dark:text-[#a86898]" size={28} />
                Live Chat Workspace
              </h1>
              <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
                Monitor active conversations, inspect session logs, and interact in real-time.
              </p>
            </div>

            <div className="flex items-center flex-wrap gap-2.5">
              <button
                type="button"
                onClick={fetchAgentPools}
                className="p-2.5 text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-white bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-2xs transition-all cursor-pointer"
                title="Refresh Pools"
              >
                <RefreshCcw size={16} />
              </button>
              <button
                type="button"
                onClick={() => navigate("/livechat/terminal")}
                className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 dark:bg-slate-800 dark:hover:bg-slate-700 text-white font-semibold text-sm shadow-md transition-all cursor-pointer"
              >
                <Headphones size={16} /> Live Workspace
              </button>
              <button
                type="button"
                onClick={() => setIsPoolModalOpen(true)}
                className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[#714B67] hover:bg-[#5a3b52] text-white font-semibold text-sm shadow-md shadow-[#714B67]/20 transition-all cursor-pointer"
              >
                <Plus size={18} /> New Pool
              </button>
            </div>
          </div>
        {/* ── STATS BAR ── */}
        <div className="grid grid-cols-2 gap-4 mb-8">
          {[
            { label: "Total Pools", value: pools.length, icon: Layers, color: "from-blue-500 to-indigo-600" },
            { label: "Total Staff", value: pools.reduce((a, p) => a + (p.staffCount || 0), 0), icon: Users, color: "from-violet-500 to-purple-600" },
          ].map((stat, i) => (
            <div key={i} className="bg-white rounded-2xl p-5 border border-slate-200 shadow-sm flex items-center gap-4">
              <div className={`w-12 h-12 rounded-2xl bg-gradient-to-br ${stat.color} flex items-center justify-center shadow-lg`}>
                <stat.icon size={20} className="text-white" />
              </div>
              <div>
                <p className="text-2xl font-black text-slate-800">{stat.value}</p>
                <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">{stat.label}</p>
              </div>
            </div>
          ))}
        </div>

        {/* ── POOL CARDS ── */}
        {poolsLoading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {[1, 2, 3].map(i => (
              <div key={i} className="bg-white rounded-3xl border border-slate-100 p-6 animate-pulse h-56">
                <div className="h-4 bg-slate-100 rounded w-1/2 mb-3"></div>
                <div className="h-3 bg-slate-50 rounded w-3/4 mb-6"></div>
                <div className="h-16 bg-slate-50 rounded-2xl"></div>
              </div>
            ))}
          </div>
        ) : pools.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-24 text-slate-400">
            <div className="w-20 h-20 bg-slate-100 rounded-3xl flex items-center justify-center mb-4">
              <Layers size={32} className="text-slate-300" />
            </div>
            <p className="text-lg font-black text-slate-500 mb-2">No pools yet</p>
            <p className="text-sm text-slate-400 mb-6">Create your first support pool to get started</p>
            <button
              onClick={() => setIsPoolModalOpen(true)}
              className="flex items-center gap-2 px-6 py-3 bg-[#714B67] text-white font-black text-xs rounded-xl shadow-md shadow-[#714B67]/30 hover:-translate-y-0.5 transition-all"
            >
              <Plus size={14} /> Create First Pool
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {pools.map((pool, idx) => {
              const c = poolColors[idx % poolColors.length];
              return (
                <div key={pool.id} className="pool-card bg-white dark:bg-[#0f172a] rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-sm hover:shadow-md transition-all p-6 flex flex-col justify-between">
                  <div>
                    {/* Pool header */}
                    <div className="flex items-start justify-between mb-5">
                      <div className="flex items-center gap-3">
                        <div
                          className="w-12 h-12 rounded-2xl flex items-center justify-center text-white font-black text-lg shadow-md"
                          style={{ background: `linear-gradient(135deg, ${c.from}, ${c.to})` }}
                        >
                          {pool.name.charAt(0).toUpperCase()}
                        </div>
                        <div>
                          <h3 className="font-black text-slate-800 dark:text-white text-base leading-tight">{pool.name}</h3>
                          <p className="text-[10px] text-slate-400 dark:text-slate-500 font-mono mt-0.5">{pool.id.slice(0, 8)}...</p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleDeletePool(pool.id)}
                        className="p-2 text-slate-400 hover:text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/30 rounded-xl transition-all cursor-pointer"
                        title="Delete Pool"
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>

                    {/* Staff count stat */}
                    <div className="bg-slate-50 dark:bg-slate-900/60 rounded-xl p-4 border border-slate-100 dark:border-slate-800 mb-5 flex items-center gap-3">
                      <div className="w-10 h-10 rounded-xl bg-[#714B67]/10 dark:bg-[#714B67]/20 text-[#714B67] dark:text-[#a86898] flex items-center justify-center">
                        <Users size={18} />
                      </div>
                      <div>
                        <p className="text-xl font-black text-slate-800 dark:text-white leading-none">{pool.staffCount || 0}</p>
                        <p className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider mt-1">Staff Assigned</p>
                      </div>
                    </div>
                  </div>

                  {/* Manage Staff button — full width */}
                  <button
                    type="button"
                    onClick={() => openStaffModal(pool)}
                    className="w-full flex items-center justify-center gap-2 py-3 bg-[#714B67] hover:bg-[#5a3b52] text-white text-xs font-extrabold rounded-xl transition-all shadow-md shadow-[#714B67]/20 cursor-pointer"
                  >
                    <Users size={14} /> Manage Staff
                  </button>
                </div>
              );
            })}

            {/* Add Pool Card */}
            <button
              type="button"
              onClick={() => setIsPoolModalOpen(true)}
              className="pool-card bg-white dark:bg-[#0f172a] rounded-2xl border-2 border-dashed border-slate-200 dark:border-slate-800 p-6 flex flex-col items-center justify-center gap-3 text-slate-500 dark:text-slate-400 hover:border-[#714B67] dark:hover:border-[#a86898] hover:text-[#714B67] dark:hover:text-[#a86898] hover:bg-[#714B67]/5 transition-all min-h-[220px] cursor-pointer"
            >
              <div className="w-14 h-14 rounded-2xl bg-[#714B67]/10 text-[#714B67] dark:text-[#a86898] flex items-center justify-center border border-[#714B67]/20">
                <Plus size={24} />
              </div>
              <div className="text-center">
                <p className="font-extrabold text-slate-800 dark:text-white text-sm">Create New Pool</p>
                <p className="text-xs text-slate-400 dark:text-slate-500 font-medium mt-0.5">Add a new support queue</p>
              </div>
            </button>
          </div>
        )}
          </div>
        </main>

      {/* ── CREATE POOL MODAL ── */}
      {isPoolModalOpen && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <form onSubmit={handleCreatePool} className="bg-white rounded-3xl shadow-2xl w-full max-w-md overflow-hidden">
            <div className="px-6 py-5 border-b border-slate-100 flex items-center justify-between">
              <h2 className="text-base font-black text-slate-800">Create Support Pool</h2>
              <button type="button" onClick={() => setIsPoolModalOpen(false)} className="text-slate-400 hover:text-slate-600 p-1">
                <X size={18} />
              </button>
            </div>
            <div className="p-6 space-y-4">
              <div>
                <label className="text-[10px] font-black uppercase tracking-wider text-slate-400 block mb-1.5">Pool Name *</label>
                <input
                  type="text" autoFocus required
                  placeholder="e.g. Technical Support, Billing, Sales..."
                  value={newPoolName}
                  onChange={e => setNewPoolName(e.target.value)}
                  className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl text-sm font-bold text-slate-700 focus:border-[#714B67] focus:bg-white outline-none transition-all"
                />
              </div>
              <button
                type="submit"
                disabled={isCreatingPool || !newPoolName.trim()}
                className="w-full py-3 bg-[#714B67] hover:bg-[#56354e] text-white font-black text-xs uppercase tracking-widest rounded-xl shadow-md disabled:opacity-50 transition-all"
              >
                {isCreatingPool ? "Creating..." : "Create Pool"}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* ── STAFF MANAGEMENT MODAL ── */}
      {staffModalPool && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl shadow-2xl w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden">
            {/* Header */}
            <div className="px-6 py-5 border-b border-slate-100 flex items-center justify-between shrink-0">
              <div className="flex items-center gap-3">
                {staffForm && (
                  <button
                    onClick={() => setStaffForm(null)}
                    className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-lg transition-all"
                  >
                    <ChevronLeft size={16} />
                  </button>
                )}
                <div>
                  <h2 className="text-base font-black text-slate-800">
                    {staffForm ? (staffForm.id ? "Edit Staff Member" : "Add Staff Member") : `Staff — ${staffModalPool.name}`}
                  </h2>
                  <p className="text-[10px] text-slate-400 font-semibold mt-0.5">
                    {staffForm
                      ? "Set credentials & pool access"
                      : `${staffList.filter(s => s.pools?.some(p => p.id === staffModalPool.id)).length} assigned to this pool`
                    }
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                {!staffForm && (
                  <button
                    onClick={openNewStaffForm}
                    className="flex items-center gap-1.5 px-3 py-2 bg-slate-900 hover:bg-slate-800 text-white text-xs font-black rounded-xl transition-all"
                  >
                    <UserPlus size={12} /> Add Staff
                  </button>
                )}
                <button onClick={closeStaffModal} className="text-slate-400 hover:text-slate-600 p-1">
                  <X size={18} />
                </button>
              </div>
            </div>

            {/* Body */}
            <div className="flex-1 overflow-y-auto">
              {staffForm ? (
                // ── FORM ──
                <div className="p-6 space-y-5">
                  {staffError && (
                    <div className="flex items-start gap-3 p-4 bg-red-50 border border-[#714B67]/30 rounded-xl">
                      <AlertCircle size={16} className="text-[#714B67] shrink-0 mt-0.5" />
                      <p className="text-sm font-bold text-red-600">{staffError}</p>
                    </div>
                  )}

                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="text-[10px] font-black uppercase tracking-wider text-slate-400 block mb-1.5">Display Name</label>
                      <input
                        type="text" placeholder="John Doe"
                        value={staffForm.displayName}
                        onChange={e => setStaffForm(f => ({ ...f, displayName: e.target.value }))}
                        className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl text-sm font-bold text-slate-700 focus:border-[#714B67] focus:bg-white outline-none transition-all"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] font-black uppercase tracking-wider text-slate-400 block mb-1.5">Username *</label>
                      <input
                        type="text" required placeholder="john.doe"
                        value={staffForm.username}
                        onChange={e => setStaffForm(f => ({ ...f, username: e.target.value }))}
                        className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl text-sm font-bold text-slate-700 focus:border-[#714B67] focus:bg-white outline-none transition-all"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] font-black uppercase tracking-wider text-slate-400 block mb-1.5">Email *</label>
                      <input
                        type="email" required placeholder="john@company.com"
                        value={staffForm.email}
                        onChange={e => setStaffForm(f => ({ ...f, email: e.target.value }))}
                        className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl text-sm font-bold text-slate-700 focus:border-[#714B67] focus:bg-white outline-none transition-all"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] font-black uppercase tracking-wider text-slate-400 block mb-1.5">
                        Password {staffForm.id ? "(leave blank to keep)" : "*"}
                      </label>
                      <div className="relative">
                        <input
                          type={showPassword ? "text" : "password"}
                          placeholder={staffForm.id ? "••••••••" : "Set password"}
                          value={staffForm.password}
                          onChange={e => setStaffForm(f => ({ ...f, password: e.target.value }))}
                          className="w-full px-4 py-3 pr-11 bg-slate-50 border border-slate-200 rounded-xl text-sm font-bold text-slate-700 focus:border-[#714B67] focus:bg-white outline-none transition-all"
                        />
                        <button
                          type="button"
                          onClick={() => setShowPassword(v => !v)}
                          className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                        >
                          {showPassword ? <EyeOff size={14} /> : <Eye size={14} />}
                        </button>
                      </div>
                    </div>
                    <div>
                      <label className="text-[10px] font-black uppercase tracking-wider text-slate-400 block mb-1.5">TTS Voice / Model</label>
                      <select
                        value={staffForm.voiceModel || ""}
                        onChange={e => setStaffForm(f => ({ ...f, voiceModel: e.target.value }))}
                        className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl text-sm font-bold text-slate-700 focus:border-[#714B67] focus:bg-white outline-none transition-all"
                      >
                        <option value="">None (Browser Default)</option>
                        {managedModels
                          .filter(m => m.category === 'tts' || m.category === 'voice')
                          .map(m => (
                            <option key={m.id} value={m.modelId || m.id}>
                              {m.name} ({m.provider})
                            </option>
                          ))}
                      </select>
                    </div>
                    <div>
                      <label className="text-[10px] font-black uppercase tracking-wider text-slate-400 block mb-1.5">STT Model</label>
                      <select
                        value={staffForm.sttModel || ""}
                        onChange={e => setStaffForm(f => ({ ...f, sttModel: e.target.value }))}
                        className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl text-sm font-bold text-slate-700 focus:border-[#714B67] focus:bg-white outline-none transition-all"
                      >
                        <option value="">None (Browser Default)</option>
                        {managedModels
                          .filter(m => m.category === 'stt')
                          .map(m => (
                            <option key={m.id} value={m.modelId || m.id}>
                              {m.name} ({m.provider})
                            </option>
                          ))}
                      </select>
                    </div>
                  </div>

                  {/* Pool Access Checkboxes */}
                  <div>
                    <label className="text-[10px] font-black uppercase tracking-wider text-slate-400 block mb-3">Pool Access</label>
                    <div className="grid grid-cols-2 gap-2">
                      {pools.map(pool => (
                        <label
                          key={pool.id}
                          className={`flex items-center gap-3 p-3 rounded-xl border cursor-pointer transition-all ${
                            staffForm.poolIds.includes(pool.id)
                              ? "bg-[#714B67]/5 border-[#714B67]/40 text-[#714B67]"
                              : "bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100"
                          }`}
                        >
                          <div className={`w-4 h-4 rounded border-2 flex items-center justify-center flex-shrink-0 transition-all ${
                            staffForm.poolIds.includes(pool.id) ? "bg-[#714B67] border-[#714B67]" : "border-slate-300"
                          }`}>
                            {staffForm.poolIds.includes(pool.id) && <Check size={10} className="text-white" strokeWidth={3} />}
                          </div>
                          <input
                            type="checkbox" className="hidden"
                            checked={staffForm.poolIds.includes(pool.id)}
                            onChange={e => {
                              if (e.target.checked) setStaffForm(f => ({ ...f, poolIds: [...f.poolIds, pool.id] }));
                              else setStaffForm(f => ({ ...f, poolIds: f.poolIds.filter(id => id !== pool.id) }));
                            }}
                          />
                          <span className="text-xs font-bold truncate">{pool.name}</span>
                        </label>
                      ))}
                    </div>
                  </div>

                  <div className="flex gap-3 pt-2">
                    <button
                      onClick={() => setStaffForm(null)}
                      className="flex-1 py-3 border border-slate-200 text-slate-600 font-black text-xs rounded-xl hover:bg-slate-50 transition-all"
                    >
                      Cancel
                    </button>
                    <button
                      onClick={handleStaffSave}
                      disabled={staffSaving || !staffForm.username || !staffForm.email || (!staffForm.id && !staffForm.password)}
                      className="flex-1 py-3 bg-[#714B67] hover:bg-[#56354e] text-white font-black text-xs rounded-xl shadow-md disabled:opacity-50 transition-all flex items-center justify-center gap-2"
                    >
                      {staffSaving ? "Saving..." : <><Save size={12} /> {staffForm.id ? "Save Changes" : "Create Staff"}</>}
                    </button>
                  </div>
                </div>
              ) : (
                // ── STAFF LIST ──
                <div className="p-6">
                  {staffLoading ? (
                    <div className="space-y-3">
                      {[1, 2, 3].map(i => <div key={i} className="h-16 bg-slate-50 rounded-2xl animate-pulse" />)}
                    </div>
                  ) : staffList.length === 0 ? (
                    <div className="text-center py-12 text-slate-400">
                      <Users size={32} className="mx-auto mb-3 text-slate-200" />
                      <p className="font-black text-slate-500 mb-1">No staff yet</p>
                      <p className="text-sm">Add your first staff member to this pool</p>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {staffList.map(staff => {
                        const assignedHere = staff.pools?.some(p => p.id === staffModalPool.id);
                        return (
                          <div
                            key={staff.id}
                            className={`flex items-center gap-4 p-4 rounded-2xl border transition-all ${
                              assignedHere ? "bg-white border-slate-200" : "bg-slate-50/50 border-slate-100 opacity-55"
                            }`}
                          >
                            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-slate-700 to-slate-900 flex items-center justify-center text-white font-black text-sm shrink-0">
                              {(staff.displayName || staff.username).charAt(0).toUpperCase()}
                            </div>
                            <div className="flex-1 min-w-0">
                              <p className="font-black text-slate-800 text-sm truncate">{staff.displayName || staff.username}</p>
                              <p className="text-[11px] text-slate-400 font-semibold truncate">{staff.email}</p>
                              <div className="flex flex-wrap gap-1 mt-1">
                                {staff.pools?.map(p => (
                                  <span
                                    key={p.id}
                                    className={`text-[9px] px-1.5 py-0.5 rounded font-black uppercase tracking-wider ${
                                      p.id === staffModalPool.id
                                        ? "bg-[#714B67]/10 text-[#714B67] border border-[#714B67]/20"
                                        : "bg-slate-100 text-slate-500 border border-slate-200"
                                    }`}
                                  >
                                    {p.name}
                                  </span>
                                ))}
                              </div>
                            </div>
                            <div className="flex items-center gap-1.5 shrink-0">
                              <span className={`text-[9px] px-2 py-1 rounded-lg font-black uppercase tracking-wider ${
                                staff.isActive ? "bg-green-50 text-green-600 border border-green-100" : "bg-slate-100 text-slate-400 border border-slate-200"
                              }`}>
                                {staff.isActive ? "Active" : "Inactive"}
                              </span>
                              {assignedHere ? (
                                <button
                                  onClick={() => handleTogglePool(staff)}
                                  className="flex items-center gap-1 px-2.5 py-1 bg-green-50 hover:bg-rose-50 text-green-600 hover:text-rose-600 border border-green-200 hover:border-rose-200 text-[10px] font-black rounded-lg transition-all uppercase tracking-wider cursor-pointer"
                                  title="Click to remove from pool"
                                >
                                  <Check size={10} /> Assigned
                                </button>
                              ) : (
                                <button
                                  onClick={() => handleTogglePool(staff)}
                                  className="flex items-center gap-1 px-2.5 py-1 bg-slate-100 hover:bg-[#714B67]/10 text-slate-600 hover:text-[#714B67] border border-slate-200 hover:border-[#714B67]/25 text-[10px] font-black rounded-lg transition-all uppercase tracking-wider cursor-pointer"
                                  title="Click to assign to pool"
                                >
                                  <Plus size={10} /> Assign
                                </button>
                              )}
                              <button
                                onClick={() => openEditStaffForm(staff)}
                                className="p-2 text-slate-400 hover:text-indigo-500 hover:bg-indigo-50 rounded-lg transition-all"
                              >
                                <Edit3 size={13} />
                              </button>
                              <button
                                onClick={() => handleDeleteStaff(staff.id)}
                                className="p-2 text-slate-400 hover:text-rose-500 hover:bg-rose-50 rounded-lg transition-all"
                              >
                                <Trash2 size={13} />
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
