import React, { useState, useEffect } from "react";
import Sidebar from "../components/Sidebar";
import API from "../utils/apiClient";
import { showAlert, showSuccess, showError } from "../utils/alertHelper";
import { 
  Wallet, PlusCircle, ArrowUpRight, ArrowDownLeft, Clock, 
  CreditCard, ShieldCheck, RefreshCw, AlertCircle, Sparkles, PhoneCall, MessageSquare, Download, Mic
} from "lucide-react";

export default function WalletSettings() {
  const [loading, setLoading] = useState(true);
  const [walletBalance, setWalletBalance] = useState(0);
  const [transactions, setTransactions] = useState([]);
  const [rates, setRates] = useState({
    chatSessionDurationMinutes: 15,
    chatSessionRate: 2.0,
    voiceCallRatePerMinute: 5.0,
    lowBalanceThreshold: 10.0
  });

  const [topupAmount, setTopupAmount] = useState("500");
  const [isProcessing, setIsProcessing] = useState(false);
  const [showTopupModal, setShowTopupModal] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const [filterType, setFilterType] = useState("ALL");
  const [searchQuery, setSearchQuery] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");

  useEffect(() => {
    fetchWalletInfo();
  }, []);

  const handleDownloadReport = async () => {
    try {
      const res = await API.get("/wallet/usage-report", { responseType: "blob" });
      const url = window.URL.createObjectURL(new Blob([res.data]));
      const link = document.createElement("a");
      link.href = url;
      link.setAttribute("download", `wallet_usage_report_${Date.now()}.csv`);
      document.body.appendChild(link);
      link.click();
      link.remove();
    } catch (err) {
      console.error("Failed to download usage report:", err);
      showError("Failed to download usage report.");
    }
  };

  const fetchWalletInfo = async () => {
    setLoading(true);
    try {
      const res = await API.get("/wallet/balance");
      if (res.data?.success) {
        setWalletBalance(res.data.walletBalance || 0);
        setTransactions(res.data.transactions || []);
        if (res.data.rates) setRates(res.data.rates);
      }
    } catch (err) {
      console.error("Failed to load wallet data:", err);
      showError("Could not load wallet information.");
    } finally {
      setLoading(false);
    }
  };

  const loadRazorpayScript = () => {
    return new Promise((resolve) => {
      if (window.Razorpay) return resolve(true);
      const script = document.createElement("script");
      script.src = "https://checkout.razorpay.com/v1/checkout.js";
      script.onload = () => resolve(true);
      script.onerror = () => resolve(false);
      document.body.appendChild(script);
    });
  };

  const handleTopup = async () => {
    const amt = parseFloat(topupAmount);
    if (!amt || amt < 10) {
      return showAlert("Please enter a valid top-up amount of at least ₹10.");
    }

    setIsProcessing(true);
    try {
      const scriptLoaded = await loadRazorpayScript();
      if (!scriptLoaded) {
        throw new Error("Failed to load Razorpay Payment Gateway SDK.");
      }

      // Create Order
      const orderRes = await API.post("/wallet/create-order", { amount: amt });
      if (!orderRes.data?.success) {
        throw new Error(orderRes.data?.error || "Order creation failed.");
      }

      const { order_id, key_id, amount: paiseAmount } = orderRes.data;

      const options = {
        key: key_id,
        amount: paiseAmount,
        currency: "INR",
        name: "Voxora",
        description: `Wallet Balance Top-up (₹${amt})`,
        order_id: order_id,
        handler: async (response) => {
          try {
            const verifyRes = await API.post("/wallet/verify-topup", {
              razorpay_order_id: response.razorpay_order_id,
              razorpay_payment_id: response.razorpay_payment_id,
              razorpay_signature: response.razorpay_signature,
              amount: amt
            });

            if (verifyRes.data?.success) {
              showSuccess(`₹${amt} added to your wallet successfully!`);
              setShowTopupModal(false);
              fetchWalletInfo();
            } else {
              showError(verifyRes.data?.error || "Payment verification failed.");
            }
          } catch (vErr) {
            console.error("Verification error:", vErr);
            showError("Server error verifying wallet top-up.");
          } finally {
            setIsProcessing(false);
          }
        },
        modal: {
          ondismiss: () => {
            setIsProcessing(false);
          }
        },
        theme: {
          color: "#714B67"
        }
      };

      const rzp = new window.Razorpay(options);
      rzp.open();
    } catch (err) {
      console.error("Wallet Topup error:", err);
      const errMsg = err.response?.data?.error || err.message || "Failed to initiate wallet top-up.";
      showError(errMsg);
      setIsProcessing(false);
    }
  };

  // Filter transactions
  const filteredTransactions = transactions.filter(tx => {
    // 1. Filter by type
    if (filterType !== 'ALL' && tx.type !== filterType) {
      return false;
    }
    // 2. Filter by date-time range
    const txTime = new Date(tx.createdAt).getTime();
    if (startDate) {
      const start = new Date(startDate);
      start.setHours(0, 0, 0, 0);
      if (txTime < start.getTime()) {
        return false;
      }
    }
    if (endDate) {
      const end = new Date(endDate);
      end.setHours(23, 59, 59, 999);
      if (txTime > end.getTime()) {
        return false;
      }
    }
    // 3. Filter by search query (checks description, type, date or amount)
    if (searchQuery.trim() !== "") {
      const q = searchQuery.toLowerCase();
      const matchesDesc = (tx.description || '').toLowerCase().includes(q);
      const matchesType = (tx.type || '').toLowerCase().includes(q);
      const matchesDate = new Date(tx.createdAt).toLocaleString().toLowerCase().includes(q);
      const matchesAmount = tx.amount.toFixed(2).includes(q);
      return matchesDesc || matchesType || matchesDate || matchesAmount;
    }
    return true;
  });

  // Paginate transactions (5 items per page)
  const itemsPerPage = 5;
  const totalPages = Math.ceil(filteredTransactions.length / itemsPerPage) || 1;
  
  // Safe bounds check for currentPage when filters change
  const activePage = currentPage > totalPages ? totalPages : currentPage;
  
  const startIndex = (activePage - 1) * itemsPerPage;
  const paginatedTransactions = filteredTransactions.slice(startIndex, startIndex + itemsPerPage);

  const isLowBalance = walletBalance <= (rates.lowBalanceThreshold || 10);

  return (
    <div className="flex h-screen bg-[#f8fafc] dark:bg-[#090d16] text-slate-800 dark:text-slate-100 font-sans">
      <Sidebar activeMenu="wallet" />

      <main className="flex-1 overflow-y-auto p-6 md:p-8">
        <div className="max-w-6xl mx-auto space-y-8">
          
          {/* HEADER */}
          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
            <div>
              <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white flex items-center gap-3">
                <Wallet className="text-[#714B67] dark:text-[#a86898]" size={28} />
                Wallet & Billing Settings
              </h1>
              <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
                Manage your workspace balance, view platform rates, and inspect usage transactions.
              </p>
            </div>

            <button
              onClick={() => setShowTopupModal(true)}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[#714B67] hover:bg-[#5a3b52] text-white font-semibold text-sm shadow-md shadow-[#714B67]/20 transition-all cursor-pointer"
            >
              <PlusCircle size={18} />
              Add Balance
            </button>
          </div>

          {/* TOP CARDS GRID */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            
            {/* BALANCE CARD */}
            <div className="md:col-span-2 bg-gradient-to-br from-[#714B67] to-[#4a2e43] text-white rounded-2xl p-6 shadow-xl relative overflow-hidden flex flex-col justify-between">
              <div className="absolute right-0 top-0 translate-x-8 -translate-y-8 w-48 h-48 bg-white/10 rounded-full blur-2xl pointer-events-none" />
              
              <div className="flex items-center justify-between z-10">
                <div className="flex items-center gap-2 text-white/80 text-xs font-semibold uppercase tracking-wider">
                  <ShieldCheck size={16} />
                  Available Wallet Balance
                </div>
                {walletBalance < 0 ? (
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-red-500/20 text-red-200 border border-red-400/30 text-xs font-bold animate-pulse">
                    <AlertCircle size={14} /> Negative Balance
                  </span>
                ) : isLowBalance ? (
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-500/20 text-amber-200 border border-amber-400/30 text-xs font-bold animate-pulse">
                    <AlertCircle size={14} /> Low Balance
                  </span>
                ) : null}
              </div>

              <div className="my-6 z-10">
                <div className={`text-4xl md:text-5xl font-black tracking-tight ${walletBalance < 0 ? 'text-red-400' : ''}`}>
                  {walletBalance < 0 ? '-' : ''}₹{Math.abs(walletBalance).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </div>
                <p className="text-xs text-white/70 mt-2">
                  Deductions occur per 15-minute chat session block or per-second voice duration.
                </p>
              </div>

              <div className="flex items-center gap-3 z-10 pt-2 border-t border-white/15">
                <button
                  onClick={() => setShowTopupModal(true)}
                  className="px-4 py-2 rounded-lg bg-white text-[#714B67] hover:bg-slate-100 font-bold text-xs shadow-sm transition-all cursor-pointer"
                >
                  Quick Recharge
                </button>
                <button
                  onClick={fetchWalletInfo}
                  className="p-2 rounded-lg bg-white/10 hover:bg-white/20 text-white transition-all cursor-pointer"
                  title="Refresh Balance"
                >
                  <RefreshCw size={16} className={loading ? "animate-spin" : ""} />
                </button>
              </div>
            </div>

            {/* RATE SUMMARY CARD */}
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 shadow-sm flex flex-col justify-between">
              <div>
                <h3 className="text-sm font-bold text-slate-800 dark:text-slate-200 flex items-center gap-2 mb-4">
                  <Sparkles size={16} className="text-[#714B67]" />
                  Active Rate Settings
                </h3>

                <div className="space-y-4">
                  <div className="flex items-start justify-between p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-100 dark:border-slate-800">
                    <div className="flex items-center gap-2.5">
                      <MessageSquare size={18} className="text-sky-500 shrink-0" />
                      <div>
                        <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">Chat Session</p>
                        <p className="text-[11px] text-slate-400">1 Block = {rates.chatSessionDurationMinutes} Mins</p>
                      </div>
                    </div>
                    <div className="text-right">
                      <p className="text-sm font-bold text-slate-900 dark:text-white">₹{rates.chatSessionRate?.toFixed(2)}</p>
                      <p className="text-[10px] text-slate-400">per {rates.chatSessionDurationMinutes}m block</p>
                    </div>
                  </div>

                  <div className="flex items-start justify-between p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-100 dark:border-slate-800">
                    <div className="flex items-center gap-2.5">
                      <PhoneCall size={18} className="text-emerald-500 shrink-0" />
                      <div>
                        <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">Voice Call</p>
                        <p className="text-[11px] text-slate-400">Calculated per sec</p>
                      </div>
                    </div>
                    <div className="text-right">
                      <p className="text-sm font-bold text-slate-900 dark:text-white">₹{rates.voiceCallRatePerMinute?.toFixed(2)}</p>
                      <p className="text-[10px] text-slate-400">per 1 Min</p>
                    </div>
                  </div>
                </div>
              </div>

              <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800 text-[11px] text-slate-400">
                💡 <i>15m 1s counts as 2 chat blocks. Voice call is billed exact pro-rata to the second (e.g. 30s = half rate).</i>
              </div>
            </div>
          </div>

          {/* TRANSACTION HISTORY */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-sm overflow-hidden">
            <div className="px-6 py-5 border-b border-slate-200 dark:border-slate-800 flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <Clock size={18} className="text-[#714B67]" />
                  Wallet Activity History
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  Recent top-ups and session deductions for your workspace.
                </p>
              </div>

              <div className="flex items-center gap-3">
                <button
                  onClick={handleDownloadReport}
                  className="flex items-center gap-1.5 px-3 py-1.5 bg-white hover:bg-slate-50 dark:bg-slate-950 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-800 rounded-lg text-slate-700 dark:text-slate-350 text-xs font-bold transition-all shadow-sm cursor-pointer"
                >
                  <Download size={14} className="text-[#714B67]" /> Download CSV Report
                </button>
                <span className="text-xs font-medium text-slate-400">
                  Showing last {transactions.length} records
                </span>
              </div>
            </div>

            {/* Filters bar */}
            <div className="px-6 py-4 bg-slate-50/50 dark:bg-slate-800/20 border-b border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row gap-3 items-center justify-between text-xs">
              <div className="flex items-center gap-2.5 w-full sm:w-auto">
                <span className="text-slate-400 font-bold uppercase tracking-wider text-[10px]">Filter Type:</span>
                <select
                  value={filterType}
                  onChange={(e) => {
                    setFilterType(e.target.value);
                    setCurrentPage(1);
                  }}
                  className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-3 py-1.5 font-bold text-slate-700 dark:text-slate-350 outline-none focus:border-[#714B67] cursor-pointer"
                >
                  <option value="ALL">All Transactions</option>
                  <option value="CREDIT">Credits only (+)</option>
                  <option value="DEBIT">Debits only (-)</option>
                </select>
              </div>

              <div className="flex flex-wrap items-center gap-3 w-full sm:w-auto">
                <div className="flex items-center gap-1.5">
                  <span className="text-slate-400 font-bold uppercase tracking-wider text-[9px]">From:</span>
                  <input
                    type="date"
                    value={startDate}
                    onChange={(e) => {
                      setStartDate(e.target.value);
                      setCurrentPage(1);
                    }}
                    className="rounded-lg border border-slate-200 dark:border-slate-850 bg-white dark:bg-slate-950 px-2 py-1 font-bold text-slate-700 dark:text-slate-300 text-xs outline-none focus:border-[#714B67] cursor-pointer"
                  />
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="text-slate-400 font-bold uppercase tracking-wider text-[9px]">To:</span>
                  <input
                    type="date"
                    value={endDate}
                    onChange={(e) => {
                      setEndDate(e.target.value);
                      setCurrentPage(1);
                    }}
                    className="rounded-lg border border-slate-200 dark:border-slate-850 bg-white dark:bg-slate-950 px-2 py-1 font-bold text-slate-700 dark:text-slate-300 text-xs outline-none focus:border-[#714B67] cursor-pointer"
                  />
                </div>
              </div>

              <div className="relative w-full sm:w-48">
                <input
                  type="text"
                  placeholder="Search description, date..."
                  value={searchQuery}
                  onChange={(e) => {
                    setSearchQuery(e.target.value);
                    setCurrentPage(1);
                  }}
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-3 py-1.5 pl-8 text-slate-700 dark:text-slate-350 font-semibold outline-none focus:border-[#714B67] text-xs"
                />
                <svg className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400 w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                </svg>
              </div>
            </div>

            {loading ? (
              <div className="py-16 text-center text-slate-400 text-sm">
                Loading wallet transactions...
              </div>
            ) : transactions.length === 0 ? (
              <div className="py-16 text-center text-slate-400 text-sm">
                No transactions recorded yet. Click <b>Add Balance</b> to top up your wallet.
              </div>
            ) : filteredTransactions.length === 0 ? (
              <div className="py-16 text-center text-slate-400 text-sm">
                No transactions matching your search filters.
              </div>
            ) : (
              <>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="bg-slate-50 dark:bg-slate-800/60 text-slate-500 dark:text-slate-400 text-xs font-bold uppercase tracking-wider">
                      <tr>
                        <th className="px-6 py-3.5">Date & Time</th>
                        <th className="px-6 py-3.5">Type</th>
                        <th className="px-6 py-3.5">Description</th>
                        <th className="px-6 py-3.5 text-right">Amount</th>
                        <th className="px-6 py-3.5 text-right">Balance After</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {paginatedTransactions.map((tx) => {
                        const isCredit = tx.type === 'CREDIT';
                        return (
                          <tr key={tx.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors">
                            <td className="px-6 py-4 whitespace-nowrap text-xs text-slate-500 dark:text-slate-400">
                              {new Date(tx.createdAt).toLocaleString()}
                            </td>
                            <td className="px-6 py-4 whitespace-nowrap">
                              <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold ${
                                isCredit 
                                  ? 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-300/40'
                                  : 'bg-rose-100 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 border border-rose-300/40'
                              }`}>
                                {isCredit ? <ArrowDownLeft size={12} /> : <ArrowUpRight size={12} />}
                                {tx.type}
                              </span>
                            </td>
                            <td className="px-6 py-4 text-xs font-medium text-slate-800 dark:text-slate-200">
                              {tx.description}
                            </td>
                            <td className={`px-6 py-4 whitespace-nowrap text-right font-bold text-xs ${
                              isCredit ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'
                            }`}>
                              {isCredit ? '+' : '-'}₹{tx.amount.toFixed(2)}
                            </td>
                            <td className="px-6 py-4 whitespace-nowrap text-right text-xs font-semibold text-slate-700 dark:text-slate-350">
                              {tx.balanceAfter < 0 ? '-' : ''}₹{Math.abs(tx.balanceAfter).toFixed(2)}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                {/* Pagination Controls */}
                {filteredTransactions.length > 5 && (
                  <div className="px-6 py-4 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between text-xs bg-slate-50/50 dark:bg-slate-800/10">
                    <span className="font-semibold text-slate-500 dark:text-slate-400">
                      Page {activePage} of {totalPages} ({filteredTransactions.length} items filtered)
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
                        disabled={activePage === 1}
                        className="px-3 py-1.5 border border-slate-200 dark:border-slate-800 rounded-lg text-slate-600 dark:text-slate-350 font-bold transition-all disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed hover:bg-slate-50 dark:hover:bg-slate-800"
                      >
                        Previous
                      </button>
                      <button
                        onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
                        disabled={activePage === totalPages}
                        className="px-3 py-1.5 border border-slate-200 dark:border-slate-800 rounded-lg text-slate-600 dark:text-slate-350 font-bold transition-all disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed hover:bg-slate-50 dark:hover:bg-slate-800"
                      >
                        Next
                      </button>
                    </div>
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      </main>

      {/* TOPUP MODAL */}
      {showTopupModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-fadeIn">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl max-w-md w-full p-6 shadow-2xl space-y-6">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <CreditCard className="text-[#714B67]" size={22} />
                Add Balance to Wallet
              </h3>
              <button
                onClick={() => setShowTopupModal(false)}
                className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
              >
                ✕
              </button>
            </div>

            <div className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-600 dark:text-slate-400 uppercase mb-2">
                  Select Quick Amount (INR)
                </label>
                <div className="grid grid-cols-3 gap-3">
                  {["200", "500", "1000", "2000", "5000"].map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setTopupAmount(preset)}
                      className={`py-2.5 rounded-xl font-bold text-sm border transition-all cursor-pointer ${
                        topupAmount === preset
                          ? "bg-[#714B67] text-white border-[#714B67]"
                          : "bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-100"
                      }`}
                    >
                      ₹{preset}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-600 dark:text-slate-400 uppercase mb-1">
                  Custom Top-up Amount
                </label>
                <div className="relative">
                  <span className="absolute left-3.5 top-2.5 text-slate-400 font-bold text-sm">₹</span>
                  <input
                    type="number"
                    min="10"
                    value={topupAmount}
                    onChange={(e) => setTopupAmount(e.target.value)}
                    placeholder="Enter amount"
                    className="w-full pl-8 pr-4 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm font-bold focus:outline-none focus:ring-2 focus:ring-[#714B67]"
                  />
                </div>
                <p className="text-[11px] text-slate-400 mt-1">Minimum top-up amount: ₹10</p>
              </div>
            </div>

            <div className="flex items-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => setShowTopupModal(false)}
                className="flex-1 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 font-semibold text-sm hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isProcessing}
                onClick={handleTopup}
                className="flex-1 py-2.5 rounded-xl bg-[#714B67] hover:bg-[#5a3b52] text-white font-bold text-sm shadow-md transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
              >
                {isProcessing ? "Processing..." : `Pay ₹${topupAmount || 0}`}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
