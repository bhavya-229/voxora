/**
 * @file Profile.jsx
 * @description User accounts and settings page. Handles account details updates, category registrations, 
 * password updates, and business categories.
 */
import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { 
  Bot, LayoutGrid, Workflow, LogOut, Play, Activity, 
  X, Rocket, BarChart2, PieChart, Headphones, Code, 
  Database, Key, User, Settings, Clock, Sun, Moon, 
  Lock, KeyRound, ShieldCheck, Mail, Phone, MapPin, Briefcase, Sparkles
} from "lucide-react";
import API from "../utils/apiClient"; 
import { useFlowStore } from "../store/useFlowStore";
import Sidebar from "../components/Sidebar";

export default function Profile() {
  const navigate = useNavigate();
  const darkMode = useFlowStore((s) => s.darkMode);
  const toggleDarkMode = useFlowStore((s) => s.toggleDarkMode);

  // Active Tab state: 'profile' | 'password'
  const [activeTab, setActiveTab] = useState("profile");

  // Profile Form States
  const [userProfile, setUserProfile] = useState({
    firstName: "",
    lastName: "",
    businessName: "",
    mobileNumber: "",
    category: "",
    country: "",
    email: ""
  });
  const [profileSaving, setProfileSaving] = useState(false);
  const [profileMessage, setProfileMessage] = useState({ type: "", text: "" });

  // Password Change Form States
  const [passwordForm, setPasswordForm] = useState({
    oldPassword: "",
    newPassword: "",
    confirmPassword: ""
  });
  const [passwordSaving, setPasswordSaving] = useState(false);
  const [passwordMessage, setPasswordMessage] = useState({ type: "", text: "" });

  useEffect(() => {
    loadProfileContext();
  }, []);

  const handleLogout = () => {
    localStorage.removeItem("livepos_token");
    navigate("/auth");
  };

  const loadProfileContext = async () => {
    try {
      const res = await API.get("/auth/me");
      if (res.data?.success && res.data.user) {
        const u = res.data.user;
        setUserProfile({
          firstName: u.first_name || "",
          lastName: u.last_name || "",
          businessName: u.business_name || "",
          mobileNumber: u.mobile_number || "",
          category: u.category || "",
          country: u.country || "",
          email: u.email || "",
          isSubscribed: u.is_subscribed || false,
          planType: u.plan_type || "free",
          paymentId: u.payment_id || null,
          billingCycle: u.billing_cycle || null,
          subscriptionStartsAt: u.subscription_starts_at || null,
          subscriptionEndsAt: u.subscription_ends_at || null
        });
      }
    } catch (err) {
      console.error("Profile context loading failed:", err);
      if (err.response?.status === 401 || err.response?.status === 403) {
        handleLogout();
      }
    }
  };

  const handleSaveProfileSettings = async (e) => {
    e.preventDefault();
    setProfileSaving(true);
    setProfileMessage({ type: "", text: "" });

    // Validate email
    const emailVal = userProfile.email.trim();
    if (!emailVal) {
      setProfileMessage({ type: "error", text: "Email address is required." });
      setProfileSaving(false);
      return;
    }


    // Validate mobile number
    if (userProfile.mobileNumber && !/^\d{10}$/.test(userProfile.mobileNumber)) {
      setProfileMessage({ type: "error", text: "Mobile number must be exactly 10 digits." });
      setProfileSaving(false);
      return;
    }

    try {
      const res = await API.put("/auth/profile", {
        first_name: userProfile.firstName,
        last_name: userProfile.lastName,
        business_name: userProfile.businessName,
        mobile_number: userProfile.mobileNumber,
        category: userProfile.category,
        country: userProfile.country,
        email: emailVal
      });
      if (res.data?.success) {
        setProfileMessage({ type: "success", text: "Profile details updated successfully!" });
        // Update local state in case email was modified
        if (res.data.user) {
          const u = res.data.user;
          setUserProfile(prev => ({
            ...prev,
            firstName: u.first_name || "",
            lastName: u.last_name || "",
            businessName: u.business_name || "",
            mobileNumber: u.mobile_number || "",
            category: u.category || "",
            country: u.country || "",
            email: u.email || ""
          }));
        }
      }
    } catch (err) {
      setProfileMessage({ 
        type: "error", 
        text: err.response?.data?.error || "Failed to commit profile updates." 
      });
    } finally {
      setProfileSaving(false);
    }
  };

  const handlePasswordChange = async (e) => {
    e.preventDefault();
    setPasswordMessage({ type: "", text: "" });

    const { oldPassword, newPassword, confirmPassword } = passwordForm;

    if (!oldPassword || !newPassword || !confirmPassword) {
      setPasswordMessage({ type: "error", text: "Please fill in all password fields." });
      return;
    }

    if (newPassword !== confirmPassword) {
      setPasswordMessage({ type: "error", text: "New password and confirmation do not match." });
      return;
    }

    const passwordRegex = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]{8,}$/;
    if (!passwordRegex.test(newPassword)) {
      setPasswordMessage({ 
        type: "error", 
        text: "Password must be at least 8 characters long and contain at least one uppercase letter, one lowercase letter, one number, and one special character." 
      });
      return;
    }

    setPasswordSaving(true);
    try {
      const res = await API.put("/auth/change-password", {
        old_password: oldPassword,
        new_password: newPassword
      });
      if (res.data?.success) {
        setPasswordMessage({ type: "success", text: "Password updated successfully!" });
        setPasswordForm({
          oldPassword: "",
          newPassword: "",
          confirmPassword: ""
        });
      }
    } catch (err) {
      setPasswordMessage({ 
        type: "error", 
        text: err.response?.data?.error || "Failed to change password." 
      });
    } finally {
      setPasswordSaving(false);
    }
  };

  return (
    <div className="flex h-screen bg-[#ffffff] dark:bg-[#090d16] font-sans overflow-hidden select-none text-slate-700 dark:text-slate-200 transition-colors duration-200">
      
      {/* reusable Sidebar Navigation */}
      <Sidebar activeMenu="profile" />

      {/* ── MAIN CONTENT AREA ── */}
      <div className="flex-1 flex flex-col h-screen overflow-hidden bg-[#ffffff] dark:bg-[#090d16]">
        
        {/* TOP NAVBAR */}
        <header className="h-16 bg-[#ffffff] dark:bg-[#0f172a] border-b border-[#e2e8f0] dark:border-slate-800 px-6 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2 text-sm font-semibold text-slate-500 dark:text-slate-400">
            <User size={16} className="text-[#714B67]"/> <span>&gt; Profile Management & Security Control</span>
          </div>
        </header>

        {/* ── PROFILE CONTAINER ── */}
        <main className="flex-1 overflow-y-auto p-8 max-w-3xl mx-auto w-full space-y-8 animate-in fade-in duration-200">
          
          {/* TITLE HEADER */}
          <div className="flex items-center gap-4 border-b border-slate-200 dark:border-slate-800 pb-6">
            <div className="w-14 h-14 rounded-2xl bg-red-50 dark:bg-slate-800 flex items-center justify-center border border-red-100 dark:border-slate-700 text-[#714B67] shadow-sm">
              <Settings size={28} />
            </div>
            <div>
              <h1 className="text-2xl font-black text-slate-800 dark:text-white tracking-tight">Account & Security</h1>
              <p className="text-xs text-slate-400 dark:text-slate-500 font-medium">Update your business details and configure login security credentials</p>
            </div>
          </div>

          {/* TAB CONTROLLERS */}
          <div className="flex border border-slate-250 dark:border-slate-800/80 p-1 rounded-2xl w-fit bg-slate-100/50 dark:bg-slate-900/30">
            <button
              onClick={() => { setActiveTab("profile"); setProfileMessage({ type: "", text: "" }); }}
              className={`px-5 py-2.5 rounded-xl text-xs font-black uppercase tracking-wider transition-all cursor-pointer ${
                activeTab === "profile"
                  ? "bg-[#714B67] text-white shadow-md shadow-[#714B67]/20"
                  : "text-slate-500 dark:text-slate-450 hover:text-slate-700 dark:hover:text-white"
              }`}
            >
              Edit Profile Details
            </button>
            <button
              onClick={() => { setActiveTab("password"); setPasswordMessage({ type: "", text: "" }); }}
              className={`px-5 py-2.5 rounded-xl text-xs font-black uppercase tracking-wider transition-all cursor-pointer ${
                activeTab === "password"
                  ? "bg-[#714B67] text-white shadow-md shadow-[#714B67]/20"
                  : "text-slate-500 dark:text-slate-450 hover:text-slate-700 dark:hover:text-white"
              }`}
            >
              Change Password
            </button>
          </div>

          <div className="animate-in fade-in slide-in-from-bottom-2 duration-300 space-y-6">
            {activeTab === "profile" && (
              /* ACTIVE SUBSCRIPTION CARD */
              <div className="bg-white dark:bg-[#0f172a] rounded-3xl border border-slate-200 dark:border-slate-800 shadow-sm p-6 overflow-hidden relative flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
                <div className="space-y-3 flex-1">
                  <span className={`px-3 py-1 text-[10px] font-black uppercase tracking-wider rounded-lg border flex items-center gap-1.5 w-fit ${
                    userProfile.isSubscribed
                      ? "bg-emerald-500/10 text-emerald-500 border-emerald-500/20"
                      : "bg-amber-500/10 text-amber-500 border-amber-500/20"
                  }`}>
                    {userProfile.isSubscribed ? (
                      <>
                        <Sparkles size={10} className="animate-pulse" /> Active Plan: {userProfile.planType?.toUpperCase()}
                      </>
                    ) : (
                      "Free Trial Plan"
                    )}
                  </span>
                  <div>
                    <h3 className="text-lg font-black text-slate-800 dark:text-white tracking-tight flex items-center gap-2">
                      {userProfile.isSubscribed 
                        ? `${userProfile.planType?.toUpperCase()} Subscription`
                        : "Sandbox Trial Plan"
                      }
                    </h3>
                    {userProfile.isSubscribed ? (
                      <div className="text-xs text-slate-400 dark:text-slate-500 space-y-1 mt-1 font-medium">
                        <p>Billing Cycle: <span className="font-bold text-slate-700 dark:text-slate-200 capitalize">{userProfile.billingCycle}</span></p>
                        {userProfile.paymentId && <p>Payment ID: <span className="font-mono text-slate-700 dark:text-slate-200">{userProfile.paymentId}</span></p>}
                      </div>
                    ) : (
                      <p className="text-xs text-slate-400 dark:text-slate-500 font-medium mt-1">
                        You are on the free sandbox tier. Upgrade to access unlimited chatbot agents, webhooks, and priority queues.
                      </p>
                    )}
                  </div>
                </div>

                <div className="w-full md:w-56 shrink-0 space-y-2">
                  {userProfile.isSubscribed ? (
                    (() => {
                      const ends = userProfile.subscriptionEndsAt ? new Date(userProfile.subscriptionEndsAt) : null;
                      const now = new Date();
                      const remaining = ends ? Math.max(0, Math.ceil((ends.getTime() - now.getTime()) / (1000 * 60 * 60 * 24))) : 0;
                      return (
                        <div className="p-4 bg-emerald-50 dark:bg-emerald-950/15 border border-emerald-100 dark:border-emerald-900/40 rounded-2xl text-center space-y-1">
                          <Clock size={16} className="text-emerald-500 mx-auto animate-pulse" />
                          <p className="text-[10px] text-emerald-600 dark:text-emerald-400 font-black uppercase tracking-wider">Remaining Access</p>
                          <p className="text-lg font-black text-slate-800 dark:text-white tracking-tight">{remaining} Days Left</p>
                        </div>
                      );
                    })()
                  ) : (
                    <button 
                      onClick={() => navigate("/plan")}
                      className="w-full py-3 bg-[#714B67] hover:bg-[#56354e] text-white rounded-xl font-black text-xs uppercase tracking-widest shadow-md shadow-[#714B67]/20 transition-all cursor-pointer text-center block"
                    >
                      Upgrade Plan
                    </button>
                  )}
                </div>
              </div>
            )}

            {activeTab === "profile" ? (
              /* EDIT PROFILE FORM CARD */
              <div className="bg-white dark:bg-[#0f172a] rounded-3xl border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden flex flex-col">
                <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/30 flex items-center gap-2.5">
                  <User size={18} className="text-[#714B67]" />
                  <h3 className="text-xs font-black uppercase tracking-wider text-slate-800 dark:text-slate-100">Personal & Business Details</h3>
                </div>
                
                <form onSubmit={handleSaveProfileSettings} className="p-6 space-y-5">
                  {profileMessage.text && (
                    <div className={`text-xs px-4 py-2.5 rounded-lg border font-semibold flex items-center gap-2 ${
                      profileMessage.type === "success" 
                        ? "bg-emerald-50 dark:bg-emerald-950/20 border-emerald-200 dark:border-emerald-900/50 text-emerald-600 dark:text-emerald-400" 
                        : "bg-red-50 dark:bg-[#56354e]/20 border-[#714B67]/30 dark:border-[#56354e]/50 text-[#714B67]"
                    }`}>
                      {profileMessage.type === "success" ? <ShieldCheck size={14} /> : <Activity size={14} />}
                      <span>{profileMessage.text}</span>
                    </div>
                  )}

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                    <div>
                      <label className="text-[10px] font-black uppercase tracking-wider text-slate-400 dark:text-slate-500 block mb-1.5">First Name</label>
                      <div className="relative">
                        <input 
                          type="text" 
                          value={userProfile.firstName} 
                          onChange={e => setUserProfile({...userProfile, firstName: e.target.value})} 
                          className="w-full text-xs font-bold bg-slate-50 dark:bg-slate-900/50 border border-slate-200 dark:border-slate-800 rounded-xl px-4 py-3 outline-none focus:border-[#714B67] focus:bg-white dark:focus:bg-[#0f172a] text-slate-700 dark:text-slate-200 transition-all shadow-sm" 
                          required 
                        />
                      </div>
                    </div>
                    <div>
                      <label className="text-[10px] font-black uppercase tracking-wider text-slate-400 dark:text-slate-500 block mb-1.5">Last Name</label>
                      <div className="relative">
                        <input 
                          type="text" 
                          value={userProfile.lastName} 
                          onChange={e => setUserProfile({...userProfile, lastName: e.target.value})} 
                          className="w-full text-xs font-bold bg-slate-50 dark:bg-slate-900/50 border border-slate-200 dark:border-slate-800 rounded-xl px-4 py-3 outline-none focus:border-[#714B67] focus:bg-white dark:focus:bg-[#0f172a] text-slate-700 dark:text-slate-200 transition-all shadow-sm" 
                        />
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                    <div>
                      <label className="text-[10px] font-black uppercase tracking-wider text-slate-400 dark:text-slate-500 block mb-1.5">Mobile Number *</label>
                      <div className="relative">
                        <Phone size={14} className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" />
                        <input 
                          type="text" 
                          value={userProfile.mobileNumber} 
                          onChange={e => {
                            const val = e.target.value.replace(/[^0-9]/g, "").slice(0, 10);
                            setUserProfile({...userProfile, mobileNumber: val});
                          }} 
                          placeholder="10-digit mobile number"
                          className="w-full text-xs font-bold bg-slate-50 dark:bg-slate-900/50 border border-slate-200 dark:border-slate-800 rounded-xl pl-11 pr-4 py-3 outline-none focus:border-[#714B67] focus:bg-white dark:focus:bg-[#0f172a] text-slate-700 dark:text-slate-200 transition-all shadow-sm" 
                          required
                          maxLength="10"
                        />
                      </div>
                    </div>
                    <div>
                      <label className="text-[10px] font-black uppercase tracking-wider text-slate-400 dark:text-slate-500 block mb-1.5">Business Category *</label>
                      <div className="relative">
                        <Briefcase size={14} className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" />
                        <select 
                          value={userProfile.category} 
                          onChange={e => setUserProfile({...userProfile, category: e.target.value})} 
                          className="w-full text-xs font-bold bg-slate-50 dark:bg-slate-900/50 border border-slate-200 dark:border-slate-800 rounded-xl pl-11 pr-4 py-3 outline-none focus:border-[#714B67] focus:bg-white dark:focus:bg-[#0f172a] text-slate-700 dark:text-slate-200 transition-all shadow-sm appearance-none cursor-pointer"
                          required
                        >
                          <option value="" disabled className="dark:bg-[#0f172a] bg-white">Select Category...</option>
                          <option value="Restaurant" className="dark:bg-[#0f172a] bg-white">Restaurant & Food</option>
                          <option value="Retail" className="dark:bg-[#0f172a] bg-white">Retail / Shop</option>
                          <option value="Agency" className="dark:bg-[#0f172a] bg-white">Agency / Service</option>
                          <option value="Software" className="dark:bg-[#0f172a] bg-white">Software & IT</option>
                          <option value="Other" className="dark:bg-[#0f172a] bg-white">Other</option>
                        </select>
                      </div>
                    </div>
                  </div>

                  <div>
                    <label className="text-[10px] font-black uppercase tracking-wider text-slate-400 dark:text-slate-500 block mb-1.5">Email Address *</label>
                    <div className="relative">
                      <Mail size={14} className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" />
                      <input 
                        type="email" 
                        value={userProfile.email} 
                        onChange={e => setUserProfile({...userProfile, email: e.target.value})} 
                        className="w-full text-xs font-bold bg-slate-50 dark:bg-slate-900/50 border border-slate-200 dark:border-slate-800 rounded-xl pl-11 pr-4 py-3 outline-none focus:border-[#714B67] focus:bg-white dark:focus:bg-[#0f172a] text-slate-700 dark:text-slate-200 transition-all shadow-sm" 
                        required 
                        placeholder="name@company.com"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="text-[10px] font-black uppercase tracking-wider text-slate-400 dark:text-slate-500 block mb-1.5">Business Name *</label>
                    <div className="relative">
                      <input 
                        type="text" 
                        value={userProfile.businessName} 
                        onChange={e => setUserProfile({...userProfile, businessName: e.target.value})} 
                        className="w-full text-xs font-bold bg-slate-50 dark:bg-slate-900/50 border border-slate-200 dark:border-slate-800 rounded-xl px-4 py-3 outline-none focus:border-[#714B67] focus:bg-white dark:focus:bg-[#0f172a] text-slate-700 dark:text-slate-200 transition-all shadow-sm" 
                        required 
                      />
                    </div>
                  </div>

                  <div>
                    <label className="text-[10px] font-black uppercase tracking-wider text-slate-400 dark:text-slate-500 block mb-1.5">Operating Region *</label>
                    <div className="relative">
                      <MapPin size={14} className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" />
                      <select 
                        value={userProfile.country} 
                        onChange={e => setUserProfile({...userProfile, country: e.target.value})} 
                        className="w-full text-xs font-bold bg-slate-50 dark:bg-slate-900/50 border border-slate-200 dark:border-slate-800 rounded-xl pl-11 pr-4 py-3 outline-none focus:border-[#714B67] focus:bg-white dark:focus:bg-[#0f172a] text-slate-700 dark:text-slate-200 transition-all shadow-sm appearance-none cursor-pointer"
                        required
                      >
                        <option value="India" className="dark:bg-[#0f172a] bg-white">India</option>
                        <option value="USA" className="dark:bg-[#0f172a] bg-white">United States</option>
                        <option value="Singapore" className="dark:bg-[#0f172a] bg-white">Singapore</option>
                      </select>
                    </div>
                  </div>

                  <div className="pt-4">
                    <button 
                      type="submit"
                      disabled={profileSaving}
                      className="w-full py-3.5 bg-[#714B67] hover:bg-[#56354e] text-white rounded-xl font-black text-xs uppercase tracking-widest shadow-md shadow-[#714B67]/20 disabled:opacity-50 transition-all flex items-center justify-center gap-2 cursor-pointer active:scale-[0.98]"
                    >
                      {profileSaving ? "Saving Profiles..." : "Commit Profile Updates"}
                    </button>
                  </div>
                </form>
              </div>
            ) : (
              /* CHANGE PASSWORD FORM CARD */
              <div className="bg-white dark:bg-[#0f172a] rounded-3xl border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden flex flex-col">
                <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/30 flex items-center gap-2.5">
                  <Lock size={18} className="text-[#714B67]" />
                  <h3 className="text-xs font-black uppercase tracking-wider text-slate-800 dark:text-slate-100">Security Credentials</h3>
                </div>
                
                <form onSubmit={handlePasswordChange} className="p-6 space-y-4">
                  {passwordMessage.text && (
                    <div className={`text-xs px-4 py-2.5 rounded-lg border font-semibold flex items-center gap-2 ${
                      passwordMessage.type === "success" 
                        ? "bg-emerald-50 dark:bg-emerald-950/20 border-emerald-200 dark:border-emerald-900/50 text-emerald-600 dark:text-emerald-400" 
                        : "bg-red-50 dark:bg-[#56354e]/20 border-[#714B67]/30 dark:border-[#56354e]/50 text-[#714B67]"
                    }`}>
                      {passwordMessage.type === "success" ? <ShieldCheck size={14} /> : <Activity size={14} />}
                      <span className="leading-relaxed">{passwordMessage.text}</span>
                    </div>
                  )}

                  <div>
                    <label className="text-[10px] font-black uppercase tracking-wider text-slate-400 dark:text-slate-500 block mb-1.5">Current Account Password</label>
                    <div className="relative">
                      <input 
                        type="password" 
                        value={passwordForm.oldPassword} 
                        onChange={e => setPasswordForm({...passwordForm, oldPassword: e.target.value})} 
                        className="w-full text-xs font-bold bg-slate-50 dark:bg-slate-900/50 border border-slate-200 dark:border-slate-800 rounded-xl pl-10 pr-3.5 py-3 outline-none focus:border-[#714B67] focus:bg-white dark:focus:bg-[#0f172a] text-slate-700 dark:text-slate-200 transition-all shadow-sm" 
                        placeholder="••••••••"
                        required 
                      />
                      <KeyRound size={14} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                    </div>
                  </div>

                  <div className="h-px bg-slate-100 dark:bg-slate-800 my-2" />

                  <div>
                    <label className="text-[10px] font-black uppercase tracking-wider text-slate-400 dark:text-slate-500 block mb-1.5">New Account Password</label>
                    <div className="relative">
                      <input 
                        type="password" 
                        value={passwordForm.newPassword} 
                        onChange={e => setPasswordForm({...passwordForm, newPassword: e.target.value})} 
                        className="w-full text-xs font-bold bg-slate-50 dark:bg-slate-900/50 border border-slate-200 dark:border-slate-800 rounded-xl pl-10 pr-3.5 py-3 outline-none focus:border-[#714B67] focus:bg-white dark:focus:bg-[#0f172a] text-slate-700 dark:text-slate-200 transition-all shadow-sm" 
                        placeholder="••••••••"
                        required 
                      />
                      <Lock size={14} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                    </div>
                  </div>

                  <div>
                    <label className="text-[10px] font-black uppercase tracking-wider text-slate-400 dark:text-slate-500 block mb-1.5">Confirm New Password</label>
                    <div className="relative">
                      <input 
                        type="password" 
                        value={passwordForm.confirmPassword} 
                        onChange={e => setPasswordForm({...passwordForm, confirmPassword: e.target.value})} 
                        className="w-full text-xs font-bold bg-slate-50 dark:bg-slate-900/50 border border-slate-200 dark:border-slate-800 rounded-xl pl-10 pr-3.5 py-3 outline-none focus:border-[#714B67] focus:bg-white dark:focus:bg-[#0f172a] text-slate-700 dark:text-slate-200 transition-all shadow-sm" 
                        placeholder="••••••••"
                        required 
                      />
                      <Lock size={14} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                    </div>
                  </div>

                  <div className="pt-4">
                    <button 
                      type="submit"
                      disabled={passwordSaving}
                      className="w-full py-3.5 bg-slate-900 dark:bg-slate-800 hover:bg-slate-800 dark:hover:bg-slate-700 text-white rounded-xl font-black text-xs uppercase tracking-widest shadow-md disabled:opacity-50 transition-all flex items-center justify-center gap-2 cursor-pointer active:scale-[0.98]"
                    >
                      {passwordSaving ? "Verifying..." : "Update Account Credentials"}
                    </button>
                  </div>
                </form>
              </div>
            )}
          </div>
        </main>
      </div>
    </div>
  );
}
