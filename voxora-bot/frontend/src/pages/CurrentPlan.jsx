import { showAlert, showSuccess, showError, showWarning, showConfirm } from '../utils/alertHelper';
/**
 * @file CurrentPlan.jsx
 * @description Subscription billing and pricing plans manager. Allows users to view current limits, 
 * select subscriptions, manage trial counts, and link payment channels.
 */
import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { 
  CreditCard, ShieldCheck, Check, Sparkles, AlertCircle, 
  HelpCircle, ShieldAlert, BadgeInfo, Calendar, Landmark
} from "lucide-react";
import API from "../utils/apiClient";
import Sidebar from "../components/Sidebar";
import { useFlowStore } from "../store/useFlowStore";

export default function CurrentPlan() {
  const navigate = useNavigate();

  // User Profile details
  const [user, setUser] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isYearly, setIsYearly] = useState(false);
  const [checkoutStatus, setCheckoutStatus] = useState({ success: false, paymentId: "" });
  const [isModalOpen, setIsModalOpen] = useState(false);
  const darkMode = useFlowStore((s) => s.darkMode);

  // Custom Plan Modal state
  const [isCustomModalOpen, setIsCustomModalOpen] = useState(false);
  const [customPeopleCount, setCustomPeopleCount] = useState(5);
  const [customDurationDays, setCustomDurationDays] = useState(30);
  const [customCompanySize, setCustomCompanySize] = useState("10-50 employees");
  const [customSupportLevel, setCustomSupportLevel] = useState("Standard SLA");
  const [customComments, setCustomComments] = useState("");
  const [isSubmittingCustom, setIsSubmittingCustom] = useState(false);

  // Dynamic Pricing
  const [pricing, setPricing] = useState({ monthly: 599, yearly: 5999 });

  useEffect(() => {
    loadProfileContext();
    fetchPricing();
  }, []);

  const loadProfileContext = async () => {
    setIsLoading(true);
    try {
      const res = await API.get("/auth/me");
      if (res.data?.success && res.data.user) {
        setUser(res.data.user);
        if (res.data.user.plan_type !== "paid_pending") {
          localStorage.setItem("pending_payment", "false");
        }
      }
    } catch (err) {
      console.error("Failed to load profile context for plan page:", err);
    } finally {
      setIsLoading(false);
    }
  };

  const fetchPricing = async () => {
    try {
      const res = await API.get("/auth/pricing");
      if (res.data?.success) {
        setPricing({ monthly: res.data.monthly, yearly: res.data.yearly });
      }
    } catch (err) {
      console.error("Failed to load dynamic pricing from server:", err);
    }
  };


  // 14 days free trial helper calculations
  const trialTotalDays = 14;
  let trialRemainingDays = 14;
  let trialPercent = 100;
  let formattedExpiryDate = "";

  if (user && user.created_at) {
    const createdDate = new Date(user.created_at);
    const expiryDate = new Date(createdDate.getTime() + trialTotalDays * 24 * 60 * 60 * 1000);
    const now = new Date();
    
    // Remaining time calculations
    const diffTime = expiryDate.getTime() - now.getTime();
    const diffDays = Math.ceil(diffTime / (24 * 60 * 60 * 1000));
    
    trialRemainingDays = Math.max(0, diffDays);
    trialPercent = Math.round((trialRemainingDays / trialTotalDays) * 100);
    formattedExpiryDate = expiryDate.toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric"
    });
  }

  // Active Subscription helper calculations
  let subscriptionRemainingDays = 0;
  let subscriptionFormattedExpiryDate = "";
  if (user && user.is_subscribed && user.subscription_ends_at) {
    const ends = new Date(user.subscription_ends_at);
    const now = new Date();
    const diffTime = ends.getTime() - now.getTime();
    const diffDays = Math.ceil(diffTime / (24 * 60 * 60 * 1000));
    subscriptionRemainingDays = Math.max(0, diffDays);
    subscriptionFormattedExpiryDate = ends.toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric"
    });
  }

  // Inject Razorpay checkout SDK
  const loadRazorpayScript = () => {
    return new Promise((resolve) => {
      const script = document.createElement("script");
      script.src = "https://checkout.razorpay.com/v1/checkout.js";
      script.onload = () => resolve(true);
      script.onerror = () => resolve(false);
      document.body.appendChild(script);
    });
  };

  // Launch Checkout Modal
  const handleUpgradePayment = async (planType, amount) => {
    const isScriptLoaded = await loadRazorpayScript();
    if (!isScriptLoaded) {
      showError("Failed to load payment checkout portal. Check network connection.");
      return;
    }

    try {
      // 1. Create order on the backend
      const orderRes = await API.post("/auth/create-order", { amount });
      if (!orderRes.data?.success || !orderRes.data?.order) {
        showError("Failed to initiate order creation with payment server.");
        return;
      }
      const order = orderRes.data.order;

      const options = {
        key: import.meta.env.VITE_RAZORPAY_KEY || "rzp_test_T3562iaVu0HqiR", 
        amount: order.amount,
        currency: order.currency || "INR",
        name: "Voxora Premium subscription",
        description: `${planType} Plan - ${isYearly ? "Annual" : "Monthly"} Billing`,
        order_id: order.id,
        image: "https://cdn-icons-png.flaticon.com/512/873/873092.png", 
        handler: async function (response) {
          try {
            // 2. Send request to backend for signature verification
            const verifyRes = await API.post("/auth/verify-payment", {
              razorpay_order_id: response.razorpay_order_id,
              razorpay_payment_id: response.razorpay_payment_id,
              razorpay_signature: response.razorpay_signature,
              plan_type: planType.toLowerCase(),
              billing_cycle: isYearly ? "yearly" : "monthly"
            });

            if (verifyRes.data?.success) {
              localStorage.setItem("pending_payment", "false");
              setCheckoutStatus({ success: true, paymentId: response.razorpay_payment_id });
              setIsModalOpen(true);
            } else {
              showError("Payment verification failed on the server.");
            }
          } catch(e) {
            console.error("Backend signature verification error:", e);
            showError("Payment verification request failed.");
          }
        },
        prefill: {
          name: user ? `${user.first_name} ${user.last_name || ""}`.trim() : "",
          email: user?.email || "",
          contact: user?.mobile_number || ""
        },
        notes: {
          userId: user?.id,
          planType,
          cycle: isYearly ? "yearly" : "monthly"
        },
        theme: {
          color: "#714B67" // Match core Red Theme color
        }
      };

      const rzp = new window.Razorpay(options);
      rzp.open();
    } catch (err) {
      console.error("Failed to process payment upgrade:", err);
      showError("Error initiating checkout process.");
    }
  };

  const handleCustomPackSubmit = async (e) => {
    e.preventDefault();
    setIsSubmittingCustom(true);
    try {
      const res = await API.post("/auth/custom-pack-request", {
        peopleCount: customPeopleCount,
        durationDays: customDurationDays,
        companySize: customCompanySize,
        supportLevel: customSupportLevel,
        comments: customComments
      });
      if (res.data?.success) {
        showSuccess("Your custom enterprise requirements have been submitted to support successfully!");
        setIsCustomModalOpen(false);
        setCustomComments("");
      }
    } catch (err) {
      console.error("Failed to submit custom pack requirements:", err);
      showError(err.response?.data?.error || "Failed to submit custom requirements. Please try again.");
    } finally {
      setIsSubmittingCustom(false);
    }
  };

  const currentPrice = isYearly ? pricing.yearly : pricing.monthly;
  const priceDisplay = isYearly ? `₹${pricing.yearly.toLocaleString()} / yr` : `₹${pricing.monthly.toLocaleString()} / mo`;
  const isPlanActive = user?.plan_type === "grow" && (
    (isYearly && user?.billing_cycle === "yearly") ||
    (!isYearly && user?.billing_cycle === "monthly")
  );

  return (
    <div className="flex h-screen bg-[#ffffff] dark:bg-[#090d16] font-sans overflow-hidden select-none text-slate-700 dark:text-slate-200 transition-colors duration-200">
      
      {/* SIDEBAR NAVIGATION */}
      <Sidebar activeMenu="plan" />

      {/* MAIN LAYOUT */}
      <main className="flex-1 overflow-y-auto p-6 md:p-8 bg-[#f8fafc] dark:bg-[#090d16] text-slate-800 dark:text-slate-100 font-sans">
        <div className="max-w-6xl mx-auto space-y-8">
          
          {/* HEADER */}
          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
            <div>
              <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white flex items-center gap-3">
                <CreditCard className="text-[#714B67] dark:text-[#a86898]" size={28} />
                Current Plan & Billing
              </h1>
              <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
                View your active subscription plan, feature allocations, and renewal details.
              </p>
            </div>
          </div>

          {isLoading ? (
            <div className="p-16 text-center">
              <p className="text-sm font-bold text-slate-400 animate-pulse">Loading billing context details...</p>
            </div>
          ) : (
            <>              {user?.is_subscribed ? (
                <div className="bg-white dark:bg-[#0f172a] rounded-3xl border border-emerald-500/30 p-6 shadow-sm relative overflow-hidden flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
                  <div className="space-y-3 flex-1">
                    <span className="px-3 py-1 bg-emerald-500/10 text-emerald-500 text-[10px] font-black uppercase tracking-wider rounded-lg border border-emerald-500/20 flex items-center gap-1.5 w-fit">
                      <Sparkles size={10} className="animate-pulse" /> Active Plan: {user.plan_type.toUpperCase()}
                    </span>
                    <div>
                      <h3 className="text-lg font-black text-slate-800 dark:text-white tracking-tight flex items-center gap-2">
                        Your plan expires on {subscriptionFormattedExpiryDate || "N/A"}
                      </h3>
                      <p className="text-xs text-slate-405 dark:text-slate-500 font-medium max-w-md mt-1">
                        Thank you for your subscription! You have full unlimited access to the AI Chatbot features, workspace limits, and priority LLM queues.
                      </p>
                    </div>
                  </div>

                  <div className="w-full md:w-64 space-y-2 shrink-0">
                    <div className="flex justify-between items-baseline text-xs">
                      <span className="font-bold text-slate-655 dark:text-slate-355">Subscription remaining:</span>
                      <span className="font-black text-emerald-500 text-sm">{subscriptionRemainingDays} days left</span>
                    </div>
                    <div className="w-full bg-slate-100 dark:bg-slate-800 rounded-full h-2.5 overflow-hidden">
                      <div 
                        className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-teal-500"
                        style={{ width: '100%' }}
                      />
                    </div>
                  </div>
                </div>
              ) : (
                <div className="bg-white dark:bg-[#0f172a] rounded-3xl border border-slate-200 dark:border-slate-800 p-6 shadow-sm relative overflow-hidden flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
                  <div className="space-y-3 flex-1">
                    <span className="px-3 py-1 bg-amber-500/10 text-amber-500 text-[10px] font-black uppercase tracking-wider rounded-lg border border-amber-500/20">
                      Free Trial Plan Active
                    </span>
                    <div>
                      <h3 className="text-lg font-black text-slate-800 dark:text-white tracking-tight flex items-center gap-2">
                        Your free trial expires on {formattedExpiryDate || "N/A"}
                      </h3>
                      <p className="text-xs text-slate-400 dark:text-slate-500 font-medium max-w-md mt-1">
                        During the trial, you have full access to the Agentic Flows Studio and model endpoints. Buy a premium plan to continue uninterrupted.
                      </p>
                    </div>
                  </div>

                  <div className="w-full md:w-64 space-y-2 shrink-0">
                    <div className="flex justify-between items-baseline text-xs">
                      <span className="font-bold text-slate-655 dark:text-slate-355">Time remaining:</span>
                      <span className="font-black text-[#714B67] text-sm">{trialRemainingDays} days left</span>
                    </div>
                    <div className="w-full bg-slate-100 dark:bg-slate-800 rounded-full h-2.5 overflow-hidden">
                      <div 
                        className={`h-full rounded-full transition-all duration-500 ${
                          trialRemainingDays <= 3 
                            ? 'bg-gradient-to-r from-red-500 to-rose-600 animate-pulse' 
                            : 'bg-gradient-to-r from-[#714B67] to-rose-500'
                        }`}
                        style={{ width: `${trialPercent}%` }}
                      />
                    </div>
                    <div className="flex justify-between text-[9px] font-black uppercase text-slate-400 tracking-wider">
                      <span>Day 0</span>
                      <span>Day 14</span>
                    </div>
                  </div>
                </div>
              )}

              {/* MONTHLY / YEARLY TOGGLE */}
              <div className="flex flex-col items-center gap-3 pt-2">
                <div className="flex items-center gap-3 bg-slate-100 dark:bg-slate-900 p-1.5 rounded-2xl border border-slate-200/60 dark:border-slate-800">
                  <button 
                    onClick={() => setIsYearly(false)}
                    className={`px-4 py-2 rounded-xl text-xs font-black uppercase tracking-wider transition-all ${
                      !isYearly 
                        ? 'bg-[#714B67] text-white shadow-sm' 
                        : 'text-slate-400 dark:text-slate-555'
                    }`}
                  >
                    Monthly Billing
                  </button>
                  <button 
                    onClick={() => setIsYearly(true)}
                    className={`px-4 py-2 rounded-xl text-xs font-black uppercase tracking-wider transition-all flex items-center gap-1.5 ${
                      isYearly 
                        ? 'bg-[#714B67] text-white shadow-sm' 
                        : 'text-slate-400 dark:text-slate-555'
                    }`}
                  >
                    Yearly Billing
                    <span className="px-2 py-0.5 bg-emerald-500 text-white text-[9px] font-black uppercase tracking-widest rounded-lg">
                      Save 16%
                    </span>
                  </button>
                </div>
              </div>

              {/* SUBSCRIPTION PLAN GRID */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                
                {/* PLAN 1: TRIAL */}
                <div className="bg-white dark:bg-[#0f172a] rounded-3xl border border-slate-200 dark:border-slate-800 p-6 flex flex-col justify-between hover:shadow-md transition-all">
                  <div className="space-y-4">
                    <div className="space-y-1">
                      <h4 className="text-sm font-black uppercase tracking-widest text-slate-400">Sandbox Trial</h4>
                      <h3 className="text-2xl font-black text-slate-800 dark:text-white">₹0</h3>
                      <p className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">Free for 14 days</p>
                    </div>

                    <div className="h-px bg-slate-100 dark:bg-slate-800" />

                    <ul className="space-y-3 text-xs font-semibold text-slate-655 dark:text-slate-355">
                      {[
                        "Create up to 3 Chatbot Agents",
                        "Static & Dynamic Prompting support",
                        "Standard Qdrant Vector search lookup",
                        "Local Simulator testing panel",
                        "API integration capability"
                      ].map((feat, i) => (
                        <li key={i} className="flex items-center gap-2">
                          <Check size={14} className="text-emerald-500 shrink-0" />
                          <span>{feat}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="pt-6">
                    <button 
                      disabled={true} 
                      className={`w-full py-3 rounded-2xl font-black text-xs uppercase tracking-widest border border-slate-200/50 dark:border-slate-800/85 text-slate-400 dark:text-slate-555 cursor-not-allowed ${
                        user?.plan_type === "grow" || user?.plan_type === "enterprise"
                          ? "bg-slate-100 dark:bg-slate-900"
                          : "bg-slate-150 dark:bg-slate-850"
                      }`}
                    >
                      {user?.plan_type === "grow" || user?.plan_type === "enterprise" ? "Trial Inactive" : "Currently Active"}
                    </button>
                  </div>
                </div>

                {/* PLAN 2: GROW PLAN (HIGHLIGHTED PREMIUM CARD) */}
                <div className="bg-white dark:bg-[#0f172a] rounded-3xl border-2 border-[#714B67] p-6 flex flex-col justify-between relative shadow-lg shadow-[#714B67]/5 hover:scale-[1.01] transition-all">
                  <div className="absolute top-4 right-4 px-2.5 py-1 bg-[#714B67]/10 border border-[#714B67]/20 text-[#714B67] text-[9px] font-black uppercase tracking-wider rounded-lg flex items-center gap-1">
                    <Sparkles size={10} className="animate-spin-slow" /> Popular Choice
                  </div>

                  <div className="space-y-4">
                    <div className="space-y-1">
                      <h4 className="text-sm font-black uppercase tracking-widest text-[#714B67]">Grow Premium</h4>
                      <h3 className="text-2xl font-black text-slate-800 dark:text-white">{priceDisplay}</h3>
                      <p className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">
                        {isYearly ? `Billed annually (save ₹${(pricing.monthly * 12 - pricing.yearly).toLocaleString()})` : "Billed month-to-month"}
                      </p>
                    </div>

                    <div className="h-px bg-slate-100 dark:bg-slate-800" />

                    <ul className="space-y-3 text-xs font-semibold text-slate-655 dark:text-slate-355">
                      {[
                        "Create unlimited Chatbot Agents",
                        "Dynamic & API node triggers supported",
                        "Unlimited Knowledge Base parameters",
                        "Custom business models registration",
                        "Advanced webhook response destructuring",
                        "Priority API inference queues"
                      ].map((feat, i) => (
                        <li key={i} className="flex items-center gap-2">
                          <Check size={14} className="text-emerald-500 shrink-0" />
                          <span>{feat}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="pt-6">
                    {isPlanActive ? (
                      <button 
                        disabled={true} 
                        className="w-full py-3 bg-emerald-500 text-white rounded-2xl font-black text-xs uppercase tracking-widest cursor-not-allowed flex items-center justify-center gap-2"
                      >
                        <Check size={12} /> Currently Active
                      </button>
                    ) : (
                      <button 
                        onClick={() => handleUpgradePayment("Grow", currentPrice)}
                        className="w-full py-3 bg-[#714B67] hover:bg-[#56354e] text-white rounded-2xl font-black text-xs uppercase tracking-widest shadow-md shadow-[#714B67]/25 transition-all flex items-center justify-center gap-2 cursor-pointer active:scale-[0.98]"
                      >
                        <Sparkles size={12} /> Upgrade Now
                      </button>
                    )}
                  </div>
                </div>

                {/* PLAN 3: ENTERPRISE */}
                <div className="bg-white dark:bg-[#0f172a] rounded-3xl border border-slate-200 dark:border-slate-800 p-6 flex flex-col justify-between hover:shadow-md transition-all">
                  <div className="space-y-4">
                    <div className="space-y-1">
                      <h4 className="text-sm font-black uppercase tracking-widest text-slate-400">Enterprise Scale</h4>
                      <h3 className="text-2xl font-black text-slate-800 dark:text-white">Custom</h3>
                      <p className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">Tailored for large firms</p>
                    </div>

                    <div className="h-px bg-slate-100 dark:bg-slate-800" />

                    <ul className="space-y-3 text-xs font-semibold text-slate-655 dark:text-slate-355">
                      {[
                        "On-premise LLM infrastructure support",
                        "Dedicated Vector database clustering",
                        "Custom LLM fine-tuning weights pipeline",
                        "SLA-guaranteed uptime networks",
                        "Dedicated 24/7 support engineer",
                        "Custom integrations & webhooks"
                      ].map((feat, i) => (
                        <li key={i} className="flex items-center gap-2">
                          <Check size={14} className="text-emerald-500 shrink-0" />
                          <span>{feat}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="pt-6">
                    <button 
                      onClick={() => setIsCustomModalOpen(true)}
                      className="w-full py-3 bg-slate-900 dark:bg-slate-800 hover:bg-slate-800 dark:hover:bg-slate-700 text-white rounded-2xl font-black text-xs uppercase tracking-widest transition-all cursor-pointer flex items-center justify-center gap-2"
                    >
                      Configure Custom Pack
                    </button>
                  </div>
                </div>

              </div>
            </>
          )}

        </div>
      </main>

      {/* CHECKOUT SUCCESS MODAL */}
      {isModalOpen && (
        <div className="fixed inset-0 bg-slate-900/40 dark:bg-slate-950/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-[#0f172a] rounded-3xl border dark:border-slate-800 p-8 shadow-2xl w-full max-w-md overflow-hidden text-center transition-all animate-in zoom-in-95 duration-200">
            <div className="w-16 h-16 bg-emerald-50 dark:bg-emerald-950/20 border border-emerald-100 dark:border-emerald-900 rounded-2xl flex items-center justify-center text-emerald-500 mx-auto mb-5 shadow-sm">
              <ShieldCheck size={36} />
            </div>

            <h2 className="text-xl font-black text-slate-800 dark:text-white tracking-tight">Upgrade Successful!</h2>
            <p className="text-xs text-slate-400 dark:text-slate-500 font-medium mt-1.5">
              Thank you for subscribing to Voxora Premium. Your transaction was processed securely via Razorpay.
            </p>

            <div className="bg-slate-50 dark:bg-slate-900/50 border border-slate-100 dark:border-slate-850 p-4 rounded-2xl my-6 text-left space-y-2">
              <div className="flex justify-between text-xs font-bold">
                <span className="text-slate-400">Order Plan:</span>
                <span className="text-slate-700 dark:text-slate-200 font-black">Grow Premium ({isYearly ? "Annual" : "Monthly"})</span>
              </div>
              <div className="flex justify-between text-xs font-bold">
                <span className="text-slate-400">Transaction ID:</span>
                <span className="font-mono text-slate-700 dark:text-slate-200">{checkoutStatus.paymentId}</span>
              </div>
              <div className="flex justify-between text-xs font-bold">
                <span className="text-slate-400">Billing Currency:</span>
                <span className="text-slate-700 dark:text-slate-200">INR (₹)</span>
              </div>
            </div>

            <button 
              onClick={() => { setIsModalOpen(false); navigate("/dashboard"); }}
              className="w-full py-3 bg-[#714B67] hover:bg-[#56354e] text-white rounded-2xl font-black text-xs uppercase tracking-widest shadow-md shadow-[#714B67]/20 transition-all cursor-pointer"
            >
              Return to Command Center
            </button>
          </div>
        </div>
      )}

      {/* CUSTOM PLAN INQUIRY MODAL */}
      {isCustomModalOpen && (
        <div className="fixed inset-0 bg-slate-900/40 dark:bg-slate-950/60 backdrop-blur-sm z-50 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white dark:bg-[#0f172a] rounded-3xl border border-slate-200 dark:border-slate-800 p-8 shadow-2xl w-full max-w-lg transition-all animate-in zoom-in-95 duration-200 my-auto">
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-4 mb-6">
              <h2 className="text-lg font-black text-slate-800 dark:text-white tracking-tight">Configure Custom Enterprise Pack</h2>
              <button onClick={() => setIsCustomModalOpen(false)} className="text-slate-400 dark:text-slate-500 hover:text-slate-600 dark:hover:text-slate-400 font-bold text-sm">✕</button>
            </div>

            <form onSubmit={handleCustomPackSubmit} className="space-y-4 text-xs font-bold text-slate-600 dark:text-slate-300">
              <div className="space-y-1.5">
                <label className="uppercase tracking-wider">Number of Operator Seats / People</label>
                <input 
                  type="number" 
                  value={customPeopleCount}
                  onChange={(e) => setCustomPeopleCount(Number(e.target.value))}
                  min={1}
                  className="w-full px-4 py-2.5 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl focus:bg-white dark:focus:bg-slate-950 focus:border-[#714B67] outline-none text-slate-800 dark:text-slate-200 text-sm font-medium"
                  required
                />
              </div>

              <div className="space-y-1.5">
                <label className="uppercase tracking-wider">Plan Duration (Days)</label>
                <input 
                  type="number" 
                  value={customDurationDays}
                  onChange={(e) => setCustomDurationDays(Number(e.target.value))}
                  min={1}
                  className="w-full px-4 py-2.5 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl focus:bg-white dark:focus:bg-slate-950 focus:border-[#714B67] outline-none text-slate-800 dark:text-slate-200 text-sm font-medium"
                  required
                />
              </div>

              <div className="space-y-1.5">
                <label className="uppercase tracking-wider">Company Size Scale</label>
                <select 
                  value={customCompanySize} 
                  onChange={(e) => setCustomCompanySize(e.target.value)}
                  className="w-full px-4 py-2.5 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl focus:bg-white dark:focus:bg-slate-950 focus:border-[#714B67] outline-none text-slate-850 dark:text-slate-200 text-sm font-medium"
                >
                  <option value="1-10 employees">Small (1-10 employees)</option>
                  <option value="10-50 employees">Mid-Market (10-50 employees)</option>
                  <option value="50-250 employees">Corporate (50-250 employees)</option>
                  <option value="250+ employees">Enterprise (250+ employees)</option>
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="uppercase tracking-wider">Required Service / Support Tier</label>
                <select 
                  value={customSupportLevel} 
                  onChange={(e) => setCustomSupportLevel(e.target.value)}
                  className="w-full px-4 py-2.5 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl focus:bg-white dark:focus:bg-slate-950 focus:border-[#714B67] outline-none text-slate-850 dark:text-slate-200 text-sm font-medium"
                >
                  <option value="Standard SLA">Standard SLA (Email / Chat support)</option>
                  <option value="Priority Response SLA">Priority Response SLA (4-hour SLA)</option>
                  <option value="Dedicated Account Manager">Dedicated Account Manager (24/7 SLA)</option>
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="uppercase tracking-wider">Additional Requirements / Comments</label>
                <textarea 
                  value={customComments}
                  onChange={(e) => setCustomComments(e.target.value)}
                  placeholder="Tell us more about your target deployment scale, custom integrations, or on-premise needs..."
                  className="w-full px-4 py-2.5 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl focus:bg-white dark:focus:bg-slate-950 focus:border-[#714B67] outline-none text-slate-800 dark:text-slate-200 text-sm font-medium h-24 resize-none"
                />
              </div>

              <div className="flex gap-4 pt-4 border-t border-slate-100 dark:border-slate-800">
                <button 
                  type="button" 
                  onClick={() => setIsCustomModalOpen(false)}
                  className="flex-1 py-3 border border-slate-200 dark:border-slate-800 text-slate-500 hover:text-slate-700 hover:bg-slate-50 rounded-2xl font-black text-xs uppercase tracking-widest transition-all cursor-pointer text-center"
                >
                  Cancel
                </button>
                <button 
                  type="submit" 
                  disabled={isSubmittingCustom}
                  className="flex-1 py-3 bg-[#714B67] hover:bg-[#56354e] text-white rounded-2xl font-black text-xs uppercase tracking-widest shadow-md shadow-[#714B67]/20 transition-all cursor-pointer flex items-center justify-center gap-1.5"
                >
                  {isSubmittingCustom ? "Sending..." : "Submit Inquiry"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

    </div>
  );
}
