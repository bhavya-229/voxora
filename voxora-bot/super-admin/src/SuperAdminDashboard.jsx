import React, { useState, useEffect, useMemo } from "react";
import { showAlert, showSuccess, showError, showConfirm } from "./utils/alertHelper";
import axios from "axios";
import {
  BarChart,
  Bar,
  LineChart,
  Line,
  AreaChart,
  Area,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from "recharts";
import { TrendingUp, Globe2, Layers, PieChart as PieIcon, Activity } from "lucide-react";
import {
  Bot,
  LayoutGrid,
  Users,
  Cpu,
  Database,
  LayoutTemplate,
  Search,
  Bell,
  ChevronDown,
  UserCog,
  CreditCard,
  Clock,
  Ban,
  Coins,
  DollarSign,
  Server,
  AlertTriangle,
  KeyRound,
  Eye,
  EyeOff,
  HardDrive,
  FileSearch2,
  XCircle,
  FileText,
  Globe,
  FileSpreadsheet,
  CheckCircle2,
  Link2,
  Home,
  ShoppingCart,
  Stethoscope,
  GraduationCap,
  Pencil,
  MoreVertical,
  Trash2,
  Check,
  X,
  Menu,
  ChevronUp,
  ArrowUpRight,
  ArrowDownRight,
  ArrowRight,
  Mic2,
  Sparkles,
  AudioWaveform,
  Headphones,
  LogOut,
  ChevronLeft,
  ChevronRight,
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
  Download,
} from "lucide-react";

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

/* ----------------------------- Pagination and Sorting Helpers ----------------------------- */
function usePaginationAndSort(items, { defaultSortField = null, defaultSortDirection = 'asc', initialPageSize = 10 } = {}) {
  const [currentPage, setCurrentPage] = useState(1);
  const [sortField, setSortField] = useState(defaultSortField);
  const [sortDirection, setSortDirection] = useState(defaultSortDirection);
  const [pageSize, setPageSize] = useState(initialPageSize);

  // Reset page when items length changes (e.g. searching/filtering)
  useEffect(() => {
    setCurrentPage(1);
  }, [items.length]);

  const requestSort = (field) => {
    let direction = 'asc';
    if (sortField === field && sortDirection === 'asc') {
      direction = 'desc';
    }
    setSortField(field);
    setSortDirection(direction);
    setCurrentPage(1);
  };

  const getFieldValue = (item, field) => {
    if (!field) return '';
    return item[field];
  };

  const sortedItems = useMemo(() => {
    if (!sortField) return items;
    
    return [...items].sort((a, b) => {
      let aVal = getFieldValue(a, sortField);
      let bVal = getFieldValue(b, sortField);

      if (typeof aVal === 'string' && typeof bVal === 'string') {
        return sortDirection === 'asc' 
          ? aVal.localeCompare(bVal, undefined, { sensitivity: 'base' }) 
          : bVal.localeCompare(aVal, undefined, { sensitivity: 'base' });
      }

      if (aVal < bVal) return sortDirection === 'asc' ? -1 : 1;
      if (aVal > bVal) return sortDirection === 'asc' ? 1 : -1;
      return 0;
    });
  }, [items, sortField, sortDirection]);

  const totalPages = Math.max(1, Math.ceil(sortedItems.length / pageSize));

  const paginatedItems = useMemo(() => {
    const startIndex = (currentPage - 1) * pageSize;
    return sortedItems.slice(startIndex, startIndex + pageSize);
  }, [sortedItems, currentPage, pageSize]);

  return {
    currentPage,
    pageSize,
    totalPages,
    paginatedItems,
    sortField,
    sortDirection,
    requestSort,
    setCurrentPage,
    setPageSize
  };
}

function PaginationControls({ currentPage, totalPages, pageSize, setPageSize, totalItems, onPageChange }) {
  if (totalItems === 0) return null;
  
  const startItem = (currentPage - 1) * pageSize + 1;
  const endItem = Math.min(currentPage * pageSize, totalItems);

  return (
    <div className="flex flex-col items-center justify-between gap-4 border-t border-slate-100/80 bg-white/50 px-6 py-4 sm:flex-row">
      <div className="text-xs text-slate-500">
        Showing <span className="font-bold text-slate-900">{startItem}</span> to{" "}
        <span className="font-bold text-slate-900">{endItem}</span> of{" "}
        <span className="font-bold text-slate-900">{totalItems}</span> entries
      </div>

      <div className="flex items-center gap-2">
        <span className="text-xs font-semibold text-slate-400">Per page:</span>
        <select
          value={pageSize}
          onChange={(e) => setPageSize(Number(e.target.value))}
          className="rounded-xl border border-slate-200 bg-slate-50/60 px-2.5 py-1 text-xs font-semibold text-slate-700 outline-none focus:border-[#714B67] focus:ring-2 focus:ring-[#714B67]/20 transition-all cursor-pointer"
        >
          {[5, 10, 20, 50].map((size) => (
            <option key={size} value={size}>
              {size}
            </option>
          ))}
        </select>
      </div>

      <div className="flex items-center gap-1.5">
        <button
          onClick={() => onPageChange(currentPage - 1)}
          disabled={currentPage === 1}
          className="flex h-8 w-8 items-center justify-center rounded-xl border border-slate-200 text-slate-500 hover:border-slate-300 hover:bg-slate-50 hover:text-slate-900 disabled:opacity-40 disabled:cursor-not-allowed transition-all cursor-pointer shadow-2xs"
        >
          <ChevronLeft size={16} />
        </button>

        {Array.from({ length: totalPages }).map((_, i) => {
          const pageNum = i + 1;
          const isCurrent = pageNum === currentPage;
          return (
            <button
              key={pageNum}
              onClick={() => onPageChange(pageNum)}
              className={`flex h-8 min-w-8 items-center justify-center rounded-xl text-xs font-bold transition-all cursor-pointer ${
                isCurrent
                  ? "bg-[#714B67] text-white shadow-xs"
                  : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
              }`}
            >
              {pageNum}
            </button>
          );
        })}

        <button
          onClick={() => onPageChange(currentPage + 1)}
          disabled={currentPage === totalPages}
          className="flex h-8 w-8 items-center justify-center rounded-xl border border-slate-200 text-slate-500 hover:border-slate-300 hover:bg-slate-50 hover:text-slate-900 disabled:opacity-40 disabled:cursor-not-allowed transition-all cursor-pointer shadow-2xs"
        >
          <ChevronRight size={16} />
        </button>
      </div>
    </div>
  );
}

function SortableHeader({ field, currentSortField, sortDirection, label, requestSort, className = "" }) {
  const isSorted = field === currentSortField;
  return (
    <th 
      className={`px-5 py-3 cursor-pointer select-none hover:text-[#714B67] transition-colors ${className}`}
      onClick={() => requestSort(field)}
    >
      <div className="flex items-center gap-1 font-semibold">
        {label}
        {isSorted ? (
          sortDirection === 'asc' ? <ArrowUpDown size={14} className="text-[#714B67]" /> : <ArrowUpDown size={14} className="text-[#714B67] rotate-180" />
        ) : (
          <ArrowUpDown size={14} className="opacity-30" />
        )}
      </div>
    </th>
  );
}

/* ----------------------------- Mock Data ----------------------------- */



const tokenLeaderboard = [
  { tenant: "Mehta Realty Group", tokens: "4.2M", cost: 182.4, tier: 150, over: true },
  { tenant: "EduSpark Academy", tokens: "3.8M", cost: 140.1, tier: 200, over: false },
  { tenant: "QuickCart Logistics", tokens: "2.6M", cost: 96.3, tier: 80, over: true },
  { tenant: "GlowSkin Cosmetics", tokens: "1.9M", cost: 61.0, tier: 80, over: false },
  { tenant: "Patil Dental Care", tokens: "0.7M", cost: 22.5, tier: 30, over: false },
];

const scrapeLogs = [
  { url: "https://mehtarealty.in/listings", tenant: "Mehta Realty Group", status: "Success", time: "2 min ago" },
  { url: "https://glowskin.com/faq", tenant: "GlowSkin Cosmetics", status: "Success", time: "14 min ago" },
  { url: "https://quickcart.io/shipping-policy", tenant: "QuickCart Logistics", status: "Failed", time: "22 min ago" },
  { url: "https://patildental.com/services", tenant: "Patil Dental Care", status: "Success", time: "41 min ago" },
  { url: "https://eduspark.in/courses", tenant: "EduSpark Academy", status: "Failed", time: "1 hr ago" },
];

const templates = [
  {
    id: 1,
    title: "Real Estate Lead Gen",
    description: "Qualifies buyers, schedules site visits, and syncs leads to CRM automatically.",
    icon: Home,
  },
  {
    id: 2,
    title: "E-Commerce Support",
    description: "Handles order tracking, returns, and product Q&A across WhatsApp and web chat.",
    icon: ShoppingCart,
  },
  {
    id: 3,
    title: "Clinic Appointment Bot",
    description: "Books, reschedules, and reminds patients about upcoming appointments.",
    icon: Stethoscope,
  },
  {
    id: 4,
    title: "EdTech Admissions Assistant",
    description: "Answers course queries and guides prospective students through enrollment.",
    icon: GraduationCap,
  },
];

/* ----------------------------- Helpers ----------------------------- */

const statusStyles = {
  Active: "bg-emerald-500/10 text-emerald-700 border-emerald-500/20",
  Trial: "bg-amber-500/10 text-amber-700 border-amber-500/20",
  Suspended: "bg-rose-500/10 text-rose-700 border-rose-500/20",
};

function StatusBadge({ status }) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold tracking-wide transition-all ${
        statusStyles[status] || "bg-slate-100 text-slate-600 border-slate-200"
      }`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${
        status === 'Active' ? 'bg-emerald-500' : status === 'Trial' ? 'bg-amber-500' : 'bg-rose-500'
      }`} />
      {status}
    </span>
  );
}

function MetricCard({ label, value, sub, icon: Icon, accent }) {
  return (
    <div className="group relative overflow-hidden rounded-2xl border border-slate-200/80 bg-white/90 p-5 shadow-[0_4px_20px_-4px_rgba(0,0,0,0.03)] backdrop-blur-xs transition-all duration-300 hover:-translate-y-1 hover:border-slate-300 hover:shadow-[0_12px_30px_-6px_rgba(0,0,0,0.08)]">
      <div className="flex items-center justify-between">
        <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">{label}</p>
        <div
          className="flex h-10 w-10 items-center justify-center rounded-xl transition-transform duration-300 group-hover:scale-110"
          style={{ backgroundColor: `${accent}12`, border: `1px solid ${accent}25` }}
        >
          <Icon className="h-5 w-5" size={20} style={{ color: accent }} />
        </div>
      </div>
      <p className="mt-3 text-3xl font-extrabold tracking-tight text-slate-900">{value}</p>
      {sub && <p className="mt-1 text-xs font-medium text-slate-500">{sub}</p>}
    </div>
  );
}

function SectionHeader({ title, subtitle }) {
  return (
    <div className="mb-6">
      <h2 className="text-xl font-bold tracking-tight text-slate-900">{title}</h2>
      {subtitle && <p className="mt-1 text-sm font-medium text-slate-500">{subtitle}</p>}
    </div>
  );
}

/* ----------------------------- Top Header ----------------------------- */

function TopHeader({ title, description }) {
  return (
    <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 md:text-3xl">{title}</h1>
        <p className="mt-1 text-sm font-medium text-slate-500">{description}</p>
      </div>
      <div className="flex items-center gap-3">
        <span className="inline-flex items-center gap-2 rounded-full border border-emerald-500/20 bg-emerald-500/10 px-3.5 py-1.5 text-xs font-semibold text-emerald-700 shadow-2xs">
          <span className="relative flex h-2 w-2">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
            <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500" />
          </span>
          System Operational
        </span>
        <button className="relative flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200/80 bg-white text-slate-600 transition-all hover:border-slate-300 hover:bg-slate-50 hover:text-slate-900 shadow-2xs">
          <Bell size={18} />
          <span className="absolute -top-1 -right-1 h-2.5 w-2.5 rounded-full bg-[#FF5A5F] ring-2 ring-white" />
        </button>
      </div>
    </div>
  );
}

function DashboardCard({ label, value, sub, icon: Icon, accent, onMoreInfo }) {
  return (
    <div className="group relative flex flex-col justify-between overflow-hidden rounded-2xl border border-slate-200/80 bg-white/90 p-5 shadow-[0_4px_20px_-4px_rgba(0,0,0,0.03)] backdrop-blur-xs transition-all duration-300 hover:-translate-y-1 hover:border-slate-300 hover:shadow-[0_12px_30px_-6px_rgba(0,0,0,0.08)]">
      <div>
        <div className="flex items-center justify-between">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">{label}</p>
          <div
            className="flex h-10 w-10 items-center justify-center rounded-xl transition-transform duration-300 group-hover:scale-110"
            style={{ backgroundColor: `${accent}12`, border: `1px solid ${accent}25` }}
          >
            <Icon size={20} style={{ color: accent }} />
          </div>
        </div>
        <p className="mt-3 text-3xl font-extrabold tracking-tight text-slate-900">{value}</p>
        {sub && <p className="mt-1 text-xs font-medium text-slate-500">{sub}</p>}
      </div>

      {onMoreInfo && (
        <button
          onClick={onMoreInfo}
          className="mt-5 inline-flex w-fit items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50/50 px-3.5 py-1.5 text-xs font-semibold text-slate-700 transition-all hover:border-[#714B67]/30 hover:bg-[#714B67]/10 hover:text-[#714B67]"
        >
          View Details
          <ArrowRight size={13} className="transition-transform group-hover:translate-x-0.5" />
        </button>
      )}
    </div>
  );
}

function TopHeaderSimple({ title, description }) {
  return (
    <div className="mb-8">
      <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 md:text-3xl">{title}</h1>
      <p className="mt-1 text-sm font-medium text-slate-500">{description}</p>
    </div>
  );
}

/* ============================== Chart Styling & Helpers ============================== */

const PALETTE = ["#714B67", "#0f766e", "#ff5a5f", "#64748b", "#c084fc"];
const STATUS_COLORS = { Active: "#10b981", Trial: "#f59e0b", Suspended: "#f43f5e" };

function ChartCard({ title, sub, icon: Icon, children, className = "" }) {
  return (
    <div className={`rounded-2xl border border-slate-200/80 bg-white/90 p-5 shadow-[0_4px_20px_-4px_rgba(0,0,0,0.03)] backdrop-blur-xs ${className}`}>
      <div className="mb-5 flex items-center gap-2.5">
        <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#714B67]/10 text-[#714B67]">
          <Icon size={16} />
        </div>
        <div>
          <h3 className="text-sm font-bold text-slate-900">{title}</h3>
          {sub && <p className="text-xs font-medium text-slate-400">{sub}</p>}
        </div>
      </div>
      {children}
    </div>
  );
}

const tooltipStyle = {
  backgroundColor: "rgba(255, 255, 255, 0.95)",
  backdropFilter: "blur(8px)",
  WebkitBackdropFilter: "blur(8px)",
  border: "1px solid rgba(113, 75, 103, 0.15)",
  borderRadius: "14px",
  boxShadow: "0 12px 28px -4px rgba(113, 75, 103, 0.15)",
  fontSize: "12px",
  fontWeight: "600",
  color: "#1e293b",
};

function MonthlySignupsChart({ monthlySignups }) {
  return (
    <ChartCard
      title="Monthly Signups"
      sub="New tenants onboarded per month"
      icon={TrendingUp}
      className="lg:col-span-2"
    >
      <ResponsiveContainer width="100%" height={220}>
        <AreaChart data={monthlySignups} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
          <defs>
            <linearGradient id="colorUsers" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor="#714B67" stopOpacity={0.35} />
              <stop offset="95%" stopColor="#714B67" stopOpacity={0.0} />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
          <XAxis dataKey="month" tick={{ fontSize: 12, fill: "#94a3b8" }} axisLine={false} tickLine={false} />
          <YAxis tick={{ fontSize: 12, fill: "#94a3b8" }} axisLine={false} tickLine={false} />
          <Tooltip contentStyle={tooltipStyle} />
          <Area
            type="monotone"
            dataKey="users"
            stroke="#714B67"
            strokeWidth={2.5}
            fillOpacity={1}
            fill="url(#colorUsers)"
            dot={{ r: 4, fill: "#714B67", strokeWidth: 2, stroke: "#ffffff" }}
            activeDot={{ r: 6, fill: "#714B67", strokeWidth: 3, stroke: "#ffffff" }}
          />
        </AreaChart>
      </ResponsiveContainer>
    </ChartCard>
  );
}

function RegionChart({ usersByRegion }) {
  return (
    <ChartCard title="Users by Region" sub="Tenant distribution by country/region" icon={Globe2}>
      <ResponsiveContainer width="100%" height={220}>
        <PieChart>
          <Pie
            data={usersByRegion}
            dataKey="value"
            nameKey="region"
            innerRadius={50}
            outerRadius={80}
            paddingAngle={2}
          >
            {usersByRegion.map((_, i) => (
              <Cell key={i} fill={PALETTE[i % PALETTE.length]} />
            ))}
          </Pie>
          <Tooltip contentStyle={tooltipStyle} />
          <Legend
            verticalAlign="bottom"
            height={36}
            iconType="circle"
            iconSize={8}
            wrapperStyle={{ fontSize: 11, color: "#64748b" }}
          />
        </PieChart>
      </ResponsiveContainer>
    </ChartCard>
  );
}

function CategoryChart({ usersByCategory }) {
  return (
    <ChartCard title="Users by Category" sub="Business verticals on the platform" icon={Layers}>
      <ResponsiveContainer width="100%" height={220}>
        <BarChart
          data={usersByCategory}
          layout="vertical"
          margin={{ top: 5, right: 20, left: 10, bottom: 0 }}
        >
          <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" horizontal={false} />
          <XAxis type="number" tick={{ fontSize: 12, fill: "#94a3b8" }} axisLine={false} tickLine={false} />
          <YAxis
            type="category"
            dataKey="category"
            tick={{ fontSize: 12, fill: "#475569" }}
            axisLine={false}
            tickLine={false}
            width={90}
          />
          <Tooltip contentStyle={tooltipStyle} />
          <Bar dataKey="value" fill="#714B67" radius={[0, 6, 6, 0]} barSize={16} />
        </BarChart>
      </ResponsiveContainer>
    </ChartCard>
  );
}

function PlanDistributionChart({ planDistribution }) {
  return (
    <ChartCard title="Plan Distribution" sub="Tenants per subscription tier" icon={PieIcon}>
      <ResponsiveContainer width="100%" height={220}>
        <PieChart>
          <Pie data={planDistribution} dataKey="value" nameKey="plan" innerRadius={50} outerRadius={80} paddingAngle={2}>
            {planDistribution.map((_, i) => (
              <Cell key={i} fill={PALETTE[i % PALETTE.length]} />
            ))}
          </Pie>
          <Tooltip contentStyle={tooltipStyle} />
          <Legend
            verticalAlign="bottom"
            height={36}
            iconType="circle"
            iconSize={8}
            wrapperStyle={{ fontSize: 11, color: "#64748b" }}
          />
        </PieChart>
      </ResponsiveContainer>
    </ChartCard>
  );
}

function StatusChart({ statusBreakdown }) {
  return (
    <ChartCard title="Tenant Status" sub="Active vs Trial vs Suspended" icon={Activity}>
      <ResponsiveContainer width="100%" height={220}>
        <BarChart data={statusBreakdown} margin={{ top: 5, right: 10, left: -20, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
          <XAxis dataKey="status" tick={{ fontSize: 12, fill: "#94a3b8" }} axisLine={false} tickLine={false} />
          <YAxis tick={{ fontSize: 12, fill: "#94a3b8" }} axisLine={false} tickLine={false} />
          <Tooltip contentStyle={tooltipStyle} />
          <Bar dataKey="value" radius={[6, 6, 0, 0]} barSize={36}>
            {statusBreakdown.map((entry, i) => (
              <Cell key={i} fill={STATUS_COLORS[entry.status] || "#94a3b8"} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </ChartCard>
  );
}

function DashboardAnalytics({ processedData }) {
  return (
    <div className="mt-8">
      <div className="mb-4">
        <h2 className="text-lg font-semibold text-slate-800">Analytics</h2>
        <p className="text-sm text-slate-500">Growth and composition trends across all tenants.</p>
      </div>
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        <MonthlySignupsChart monthlySignups={processedData.monthlySignups} />
        <RegionChart usersByRegion={processedData.usersByRegion} />
        <CategoryChart usersByCategory={processedData.usersByCategory} />
        <PlanDistributionChart planDistribution={processedData.planDistribution} />
        <StatusChart statusBreakdown={processedData.statusBreakdown} />
      </div>
    </div>
  );
}

function Dashboard({ setActiveTab, data, loading }) {
  if (loading) {
    return (
      <div className="flex min-h-[400px] items-center justify-center text-slate-500 font-semibold">
        Loading dashboard metrics...
      </div>
    );
  }

  const processedData = useMemo(() => {
    if (!data || !data.tenants) {
      return {
        monthlySignups: [],
        usersByRegion: [],
        usersByCategory: [],
        planDistribution: [],
        statusBreakdown: []
      };
    }

    const tenants = data.tenants;

    // 1. Monthly Signups (Last 6 Months)
    const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
    const last6Months = [];
    const now = new Date();
    for (let i = 5; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      last6Months.push({
        key: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`,
        month: months[d.getMonth()],
        users: 0
      });
    }

    tenants.forEach(t => {
      if (!t.createdAt) return;
      const date = new Date(t.createdAt);
      if (isNaN(date.getTime())) return;
      const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
      const found = last6Months.find(m => m.key === key);
      if (found) {
        found.users++;
      }
    });

    const monthlySignups = last6Months.map(m => ({ month: m.month, users: m.users }));

    // 2. Users by Region (t.country)
    const regionCounts = {};
    tenants.forEach(t => {
      const region = t.country || "Other";
      regionCounts[region] = (regionCounts[region] || 0) + 1;
    });
    const usersByRegion = Object.entries(regionCounts)
      .map(([region, value]) => ({ region, value }))
      .sort((a, b) => b.value - a.value);

    // 3. Users by Category (t.category)
    const categoryCounts = {};
    tenants.forEach(t => {
      const category = t.category || "Other";
      categoryCounts[category] = (categoryCounts[category] || 0) + 1;
    });
    const usersByCategory = Object.entries(categoryCounts)
      .map(([category, value]) => ({ category, value }))
      .sort((a, b) => b.value - a.value);

    // 4. Plan Distribution (t.plan)
    const planCounts = {};
    tenants.forEach(t => {
      const plan = t.plan || "Free";
      planCounts[plan] = (planCounts[plan] || 0) + 1;
    });
    const planDistribution = Object.entries(planCounts)
      .map(([plan, value]) => ({ plan, value }))
      .sort((a, b) => b.value - a.value);

    // 5. Tenant Status (t.status)
    const statusCounts = { Active: 0, Trial: 0, Suspended: 0 };
    tenants.forEach(t => {
      const status = t.status || "Trial";
      if (statusCounts[status] !== undefined) {
        statusCounts[status]++;
      } else {
        statusCounts[status] = (statusCounts[status] || 0) + 1;
      }
    });
    const statusBreakdown = Object.entries(statusCounts).map(([status, value]) => ({ status, value }));

    return {
      monthlySignups,
      usersByRegion,
      usersByCategory,
      planDistribution,
      statusBreakdown
    };
  }, [data]);

  return (
    <div>
      <TopHeaderSimple
        title="Dashboard"
        description="A quick overview of platform activity. Click into any card for details."
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <DashboardCard
          label="Total Users"
          value={(data?.totalUsers ?? 0).toLocaleString()}
          sub="Registered accounts"
          icon={Users}
          accent="#714B67"
          onMoreInfo={() => setActiveTab("tenants")}
        />
        <DashboardCard
          label="Active Subscriptions"
          value={(data?.activeSubscriptions ?? 0).toLocaleString()}
          sub="Premium users"
          icon={CreditCard}
          accent="#ff5a5f"
          onMoreInfo={() => setActiveTab("tenants")}
        />
        <DashboardCard
          label="Total Agents Built"
          value={(data?.totalAgentsBuilt ?? 0).toLocaleString()}
          sub="Across all tenants"
          icon={Bot}
          accent="#0f766e"
        />
      </div>

      <DashboardAnalytics processedData={processedData} />
    </div>
  );
}
/* ----------------------------- View 1: Tenant Management ----------------------------- */

function TenantManagement({ setAuth, data, setData, loading, fetchData }) {
  const [searchQuery, setSearchQuery] = useState("");
  const [expandedTenants, setExpandedTenants] = useState(new Set());
  const [expandedKb, setExpandedKb] = useState(new Set());
  
  // Modals state
  const [editingTenant, setEditingTenant] = useState(null);
  const [deletingTenant, setDeletingTenant] = useState(null);
  const [selectedTenantForDetail, setSelectedTenantForDetail] = useState(null);
  const [actionLoading, setActionLoading] = useState(false);

  const getHeaders = () => {
    const token = localStorage.getItem("adminToken");
    return { headers: { Authorization: `Bearer ${token}` } };
  };

  const handleToggleApprove = async (id) => {
    try {
      const res = await axios.put(`${API_BASE}/api/admin/tenants/${id}/toggle-approve`, {}, getHeaders());
      if (res.data.success) {
        setData(prev => ({
          ...prev,
          tenants: prev.tenants.map(t => t.id === id ? { ...t, approved: res.data.approved } : t)
        }));
      }
    } catch (err) {
      console.error("Error toggling tenant approval", err);
      showError(err.response?.data?.error || "Error toggling approval", "Toggling Failed");
    }
  };

  const handleToggleAgentStatus = async (tenantId, agentId, currentStatus) => {
    try {
      const newStatus = currentStatus === "active" ? "inactive" : "active";
      const res = await axios.put(`${API_BASE}/api/admin/agents/${agentId}/status`, { status: newStatus }, getHeaders());
      if (res.data.success) {
        setData(prev => ({
          ...prev,
          tenants: prev.tenants.map(t => {
            if (t.id === tenantId) {
              return {
                ...t,
                agentsList: t.agentsList.map(a => a.id === agentId ? { ...a, status: res.data.agent.status } : a)
              };
            }
            return t;
          })
        }));
      }
    } catch (err) {
      console.error("Error toggling agent status", err);
      showError(err.response?.data?.error || "Error toggling agent status", "Toggling Failed");
    }
  };

  const handleEditSubmit = async (e) => {
    e.preventDefault();
    setActionLoading(true);
    try {
      const res = await axios.put(`${API_BASE}/api/admin/tenants/${editingTenant.id}`, {
        firstName: editingTenant.firstName,
        lastName: editingTenant.lastName,
        businessName: editingTenant.business,
        email: editingTenant.email,
        planType: editingTenant.plan,
        approved: editingTenant.approved,
        is2faEnabled: editingTenant.is2faEnabled
      }, getHeaders());

      if (res.data.success) {
        setEditingTenant(null);
        fetchData();
      }
    } catch (err) {
      console.error("Error updating tenant", err);
      showError(err.response?.data?.error || "Error updating tenant", "Update Failed");
    } finally {
      setActionLoading(false);
    }
  };

  const handleReset2FA = async (id) => {
    const result = await showConfirm(
      "Are you sure you want to reset Google Authenticator 2FA for this user? This will delete their current authenticator link and they will be prompted to scan a new QR code on their next login.",
      "Reset 2FA?"
    );
    if (!result.isConfirmed) {
      return;
    }
    setActionLoading(true);
    try {
      const res = await axios.post(`${API_BASE}/api/admin/tenants/${id}/reset-2fa`, {}, getHeaders());
      if (res.data.success) {
        showSuccess(res.data.message, "Reset Successful");
        setEditingTenant(prev => prev ? { ...prev, is2faSetup: false } : null);
        fetchData();
      }
    } catch (err) {
      console.error("Error resetting 2FA", err);
      showError(err.response?.data?.error || "Error resetting 2FA", "Reset Failed");
    } finally {
      setActionLoading(false);
    }
  };

  const handleDeleteSubmit = async () => {
    setActionLoading(true);
    try {
      const res = await axios.delete(`${API_BASE}/api/admin/tenants/${deletingTenant.id}`, getHeaders());
      if (res.data.success) {
        setDeletingTenant(null);
        fetchData();
      }
    } catch (err) {
      console.error("Error deleting tenant", err);
      showError(err.response?.data?.error || "Error deleting tenant", "Delete Failed");
    } finally {
      setActionLoading(false);
    }
  };

  const toggleExpandTenant = (id) => {
    const newExpanded = new Set(expandedTenants);
    if (newExpanded.has(id)) {
      newExpanded.delete(id);
    } else {
      newExpanded.add(id);
    }
    setExpandedTenants(newExpanded);
  };

  const toggleExpandKb = (id) => {
    const newExpanded = new Set(expandedKb);
    if (newExpanded.has(id)) {
      newExpanded.delete(id);
    } else {
      newExpanded.add(id);
    }
    setExpandedKb(newExpanded);
  };

  const filteredTenants = data.tenants.filter(t => 
    (t.name || "").toLowerCase().includes(searchQuery.toLowerCase()) ||
    (t.business || "").toLowerCase().includes(searchQuery.toLowerCase()) ||
    (t.email || "").toLowerCase().includes(searchQuery.toLowerCase())
  );

  const {
    currentPage,
    pageSize,
    totalPages,
    paginatedItems: paginatedTenants,
    sortField,
    sortDirection,
    requestSort,
    setCurrentPage,
    setPageSize
  } = usePaginationAndSort(filteredTenants, { defaultSortField: 'name' });

  return (
    <div>
      <TopHeader
        title="Tenant Management"
        description="Monitor and manage all businesses running on Voxora."
        setAuth={setAuth}
      />

      <div className="mb-8 grid grid-cols-1 gap-4 sm:grid-cols-3">
        <MetricCard label="Total Users" value={data.totalUsers.toLocaleString()} sub="Registered accounts" icon={Users} accent="#714B67" />
        <MetricCard
          label="Active Subscriptions"
          value={data.activeSubscriptions.toLocaleString()}
          sub="Premium users"
          icon={CreditCard}
          accent="#ff5a5f"
        />
        <MetricCard label="Total Agents Built" value={data.totalAgentsBuilt.toLocaleString()} sub="Across all tenants" icon={Bot} accent="#0f766e" />
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="flex items-center justify-between border-b border-slate-100 p-5">
          <div>
            <h3 className="font-semibold text-slate-800">All Tenants</h3>
            <p className="text-sm text-slate-500">A list of every business account on the platform.</p>
          </div>
          <div className="relative">
            <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              placeholder="Search tenants..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-56 rounded-lg border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-sm text-slate-700 placeholder:text-slate-400 focus:border-[#714B67] focus:outline-none focus:ring-1 focus:ring-[#714B67]"
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left">
             <thead>
              <tr className="border-b border-slate-100 bg-slate-50/60 text-xs font-medium uppercase tracking-wide text-slate-500">
                <SortableHeader field="name" currentSortField={sortField} sortDirection={sortDirection} label="Name" requestSort={requestSort} className="w-[14%] min-w-[130px] whitespace-nowrap" />
                <SortableHeader field="business" currentSortField={sortField} sortDirection={sortDirection} label="Business" requestSort={requestSort} className="w-[11%] min-w-[100px] whitespace-nowrap" />
                <SortableHeader field="email" currentSortField={sortField} sortDirection={sortDirection} label="Email" requestSort={requestSort} className="w-[16%] min-w-[150px]" />
                <SortableHeader field="totalSessionsUsed" currentSortField={sortField} sortDirection={sortDirection} label="Sessions" requestSort={requestSort} className="w-[8%] min-w-[80px] whitespace-nowrap" />
                <SortableHeader field="walletBalance" currentSortField={sortField} sortDirection={sortDirection} label="Wallet" requestSort={requestSort} className="w-[9%] min-w-[85px] whitespace-nowrap" />
                <SortableHeader field="plan" currentSortField={sortField} sortDirection={sortDirection} label="Plan" requestSort={requestSort} className="w-[7%] min-w-[70px] whitespace-nowrap" />
                <SortableHeader field="agents" currentSortField={sortField} sortDirection={sortDirection} label="Agents" requestSort={requestSort} className="w-[6%] min-w-[65px] whitespace-nowrap" />
                <SortableHeader field="kbCount" currentSortField={sortField} sortDirection={sortDirection} label="KB" requestSort={requestSort} className="w-[5%] min-w-[55px] whitespace-nowrap" />
                <SortableHeader field="approved" currentSortField={sortField} sortDirection={sortDirection} label="Approved" requestSort={requestSort} className="w-[7%] min-w-[75px] whitespace-nowrap" />
                <SortableHeader field="status" currentSortField={sortField} sortDirection={sortDirection} label="Status" requestSort={requestSort} className="w-[7%] min-w-[70px] whitespace-nowrap" />
                <th className="px-5 py-3 text-right w-[10%] whitespace-nowrap">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr><td colSpan="11" className="p-5 text-center text-sm text-slate-500">Loading live data...</td></tr>
              ) : filteredTenants.length === 0 ? (
                <tr><td colSpan="11" className="p-5 text-center text-sm text-slate-500">No tenants found.</td></tr>
              ) : paginatedTenants.map((t) => {
                const isExpanded = expandedTenants.has(t.id);
                return (
                  <React.Fragment key={t.id}>
                    <tr className="text-sm transition-colors hover:bg-slate-50/70">
                      <td className="px-5 py-4 font-medium text-slate-800 whitespace-nowrap">
                        <button
                          onClick={() => setSelectedTenantForDetail(t)}
                          className="hover:text-[#714B67] hover:underline font-bold text-left transition-colors cursor-pointer"
                        >
                          {t.name}
                        </button>
                      </td>
                      <td className="px-5 py-4 text-slate-600 whitespace-nowrap">{t.business}</td>
                      <td className="px-5 py-4 text-slate-500 break-all">{t.email}</td>
                      <td className="px-5 py-4 font-bold text-slate-800 whitespace-nowrap">
                        <span className="inline-flex items-center gap-1 rounded-md bg-[#714B67]/10 px-2 py-0.5 text-xs text-[#714B67]">
                          <Clock size={12} /> {t.totalSessionsUsed || 0}
                        </span>
                      </td>
                      <td className="px-5 py-4 font-bold text-emerald-600 dark:text-emerald-400 whitespace-nowrap">
                        ₹{(t.walletBalance || 0).toFixed(2)}
                      </td>
                      <td className="px-5 py-4 whitespace-nowrap">
                        <span className="rounded-full bg-[#714B67]/10 px-2.5 py-1 text-xs font-medium text-[#714B67] capitalize">
                          {t.plan}
                        </span>
                      </td>
                      <td className="px-5 py-4 text-slate-600 whitespace-nowrap">
                        <button
                          onClick={() => toggleExpandTenant(t.id)}
                          className="flex items-center gap-1 text-slate-700 hover:text-[#714B67] focus:outline-none font-semibold transition-colors"
                        >
                          {t.agents} {isExpanded ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                        </button>
                      </td>
                      <td className="px-5 py-4 text-slate-600 whitespace-nowrap">
                        <button
                          onClick={() => toggleExpandKb(t.id)}
                          className="flex items-center gap-1 text-slate-700 hover:text-[#714B67] focus:outline-none font-semibold transition-colors"
                        >
                          {t.kbCount ?? 0} {expandedKb.has(t.id) ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                        </button>
                      </td>
                      <td className="px-5 py-4 whitespace-nowrap">
                        <button
                          onClick={() => handleToggleApprove(t.id)}
                          className={`relative inline-flex h-6 w-11 flex-shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                            t.approved ? "bg-[#714B67]" : "bg-slate-200"
                          }`}
                        >
                          <span
                            className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out ${
                              t.approved ? "translate-x-5" : "translate-x-0"
                            }`}
                          />
                        </button>
                      </td>
                      <td className="px-5 py-4 whitespace-nowrap">
                        <StatusBadge status={t.status} />
                      </td>
                      <td className="px-5 py-4 text-right whitespace-nowrap">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            title="View Full Tenant Details"
                            onClick={() => setSelectedTenantForDetail(t)}
                            className="rounded-lg p-2 text-slate-600 transition-colors hover:bg-purple-50 hover:text-[#714B67] cursor-pointer"
                          >
                            <Eye size={16} />
                          </button>
                          <button
                            title="Edit User"
                            onClick={() => {
                              const [first = "", last = ""] = t.name.split(" ");
                              setEditingTenant({
                                ...t,
                                firstName: first,
                                lastName: last
                              });
                            }}
                            className="rounded-lg p-2 text-slate-500 transition-colors hover:bg-slate-100 hover:text-[#714B67] cursor-pointer"
                          >
                            <Pencil size={16} />
                          </button>
                        </div>
                      </td>
                    </tr>

                    {isExpanded && (
                      <tr className="bg-slate-50/50">
                        <td colSpan="11" className="px-6 py-4 border-t border-slate-100">
                          <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
                            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-3 flex items-center gap-1.5">
                              <Bot size={14} className="text-slate-400" /> Active Agents Built by {t.name}
                            </h4>
                            {t.agentsList && t.agentsList.length > 0 ? (
                              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                                 {t.agentsList.map((agent) => (
                                  <div key={agent.id} className="rounded-lg border border-slate-100 bg-slate-50/40 p-3 hover:border-slate-200 transition-all flex flex-col justify-between">
                                    <div>
                                      <p className="text-sm font-semibold text-slate-700">{agent.name}</p>
                                      <p className="text-[11px] text-slate-400 mt-1">Created: {new Date(agent.createdAt).toLocaleDateString()}</p>
                                    </div>
                                    <div className="flex items-center justify-between mt-3 pt-2 border-t border-slate-100/60">
                                      <span className="text-xs text-slate-500 font-medium">Status: <strong className={`ml-1 ${agent.status === 'active' ? 'text-emerald-600' : 'text-slate-500'} capitalize`}>{agent.status}</strong></span>
                                      <button
                                        onClick={() => handleToggleAgentStatus(t.id, agent.id, agent.status)}
                                        className={`relative inline-flex h-5 w-9 flex-shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                                          agent.status === "active" ? "bg-[#714B67]" : "bg-slate-200"
                                        }`}
                                      >
                                        <span
                                          className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out ${
                                            agent.status === "active" ? "translate-x-4" : "translate-x-0"
                                          }`}
                                        />
                                      </button>
                                    </div>
                                  </div>
                                ))}
                              </div>
                            ) : (
                              <p className="text-sm text-slate-400 italic">No agents created yet by this user.</p>
                            )}
                          </div>
                        </td>
                      </tr>
                    )}

                    {expandedKb.has(t.id) && (
                      <tr className="bg-slate-50/50">
                        <td colSpan="11" className="px-6 py-4 border-t border-slate-100">
                          <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
                            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-3 flex items-center gap-1.5">
                              <Database size={14} className="text-slate-400" /> Knowledge Base Entries for {t.name}
                            </h4>
                            {t.kbList && t.kbList.length > 0 ? (
                              <div className="divide-y divide-slate-100">
                                {t.kbList.map((kb) => (
                                  <div key={kb.id} className="flex items-center justify-between py-2.5 text-sm">
                                    <div className="flex items-center gap-2 min-w-0">
                                      <Link2 size={13} className="text-slate-400 flex-shrink-0" />
                                      <span className="truncate text-slate-700 font-medium">{kb.source}</span>
                                      <span className="flex-shrink-0 rounded-full bg-slate-100 px-2 py-0.5 text-xs text-slate-500">
                                        {kb.type}
                                      </span>
                                    </div>
                                    <div className="flex items-center gap-4 flex-shrink-0 text-xs text-slate-400">
                                      <span>{kb.chunks} chunks</span>
                                      <span>Updated {new Date(kb.updatedAt).toLocaleDateString()}</span>
                                    </div>
                                  </div>
                                ))}
                              </div>
                            ) : (
                              <p className="text-sm text-slate-400 italic">No knowledge base content added yet by this user.</p>
                            )}
                          </div>
                        </td>
                      </tr>
                    )}
                  </React.Fragment>
                );
              })}
            </tbody>
          </table>
        </div>
        <PaginationControls
          currentPage={currentPage}
          totalPages={totalPages}
          pageSize={pageSize}
          setPageSize={setPageSize}
          totalItems={filteredTenants.length}
          onPageChange={setCurrentPage}
        />
      </div>

      {/* Edit Tenant Modal */}
      {editingTenant && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl border border-slate-100">
            <div className="flex items-center justify-between border-b border-slate-100 pb-4 mb-4">
              <h3 className="text-lg font-bold text-slate-800">Edit Tenant Profile</h3>
              <button onClick={() => setEditingTenant(null)} className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600">
                <X size={20} />
              </button>
            </div>
            <form onSubmit={handleEditSubmit} className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 uppercase tracking-wider mb-1">First Name</label>
                  <input
                    type="text"
                    required
                    value={editingTenant.firstName}
                    onChange={(e) => setEditingTenant({ ...editingTenant, firstName: e.target.value })}
                    className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm focus:border-[#714B67] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 uppercase tracking-wider mb-1">Last Name</label>
                  <input
                    type="text"
                    value={editingTenant.lastName}
                    onChange={(e) => setEditingTenant({ ...editingTenant, lastName: e.target.value })}
                    className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm focus:border-[#714B67] focus:outline-none"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 uppercase tracking-wider mb-1">Business Name</label>
                <input
                  type="text"
                  required
                  value={editingTenant.business}
                  onChange={(e) => setEditingTenant({ ...editingTenant, business: e.target.value })}
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm focus:border-[#714B67] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 uppercase tracking-wider mb-1">Email</label>
                <input
                  type="email"
                  required
                  value={editingTenant.email}
                  onChange={(e) => setEditingTenant({ ...editingTenant, email: e.target.value })}
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm focus:border-[#714B67] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 uppercase tracking-wider mb-1">Plan Type</label>
                <select
                  value={editingTenant.plan}
                  onChange={(e) => setEditingTenant({ ...editingTenant, plan: e.target.value })}
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm focus:border-[#714B67] focus:outline-none"
                >
                  <option value="free">Free</option>
                  <option value="grow">Grow</option>
                  <option value="scale">Scale</option>
                  <option value="enterprise">Enterprise</option>
                </select>
              </div>
              <div className="flex items-center justify-between rounded-xl border border-slate-150 bg-slate-50/70 p-3.5 mt-2">
                <div className="max-w-[70%]">
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wide">Google Authenticator 2FA</label>
                  <p className="text-[10px] text-slate-400 mt-0.5 leading-relaxed">
                    {editingTenant.is2faSetup 
                      ? "2FA is active for this account. You can reset it if the user lost their device." 
                      : "Pending first-time setup (user has not scanned the QR code yet)."}
                  </p>
                </div>
                {editingTenant.is2faSetup ? (
                  <button
                    type="button"
                    disabled={actionLoading}
                    onClick={() => handleReset2FA(editingTenant.id)}
                    className="rounded-lg bg-rose-50 px-3 py-1.5 text-xs font-bold text-rose-600 transition-colors hover:bg-rose-100 disabled:opacity-50"
                  >
                    Reset 2FA
                  </button>
                ) : (
                  <span className="inline-flex items-center rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-800 border border-amber-200">
                    Not Configured
                  </span>
                )}
              </div>
              <div className="flex items-center gap-3 border-t border-slate-100 pt-4 mt-6">
                <button
                  type="button"
                  onClick={() => setEditingTenant(null)}
                  className="flex-1 rounded-lg border border-slate-200 py-2.5 text-sm font-semibold text-slate-600 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={actionLoading}
                  className="flex-1 rounded-lg bg-[#714B67] py-2.5 text-sm font-semibold text-white hover:bg-[#5e3d55]"
                >
                  {actionLoading ? "Saving..." : "Save Changes"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deletingTenant && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-sm">
          <div className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-xl border border-slate-100 text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-rose-50 text-rose-600 mb-4">
              <AlertTriangle size={24} />
            </div>
            <h3 className="text-lg font-bold text-slate-800">Delete Tenant?</h3>
            <p className="mt-2 text-sm text-slate-500">
              Are you sure you want to delete <strong>{deletingTenant.name}</strong> ({deletingTenant.business})?
              This action cannot be undone and will delete all their workspaces and agents.
            </p>
            <div className="flex gap-3 mt-6">
              <button
                type="button"
                onClick={() => setDeletingTenant(null)}
                className="flex-1 rounded-lg border border-slate-200 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleDeleteSubmit}
                disabled={actionLoading}
                className="flex-1 rounded-lg bg-rose-600 py-2 text-sm font-semibold text-white hover:bg-rose-750"
              >
                {actionLoading ? "Deleting..." : "Confirm Delete"}
              </button>
            </div>
          </div>
        </div>
      )}

        {/* Tenant Detail Modal (Big Window) */}
        {selectedTenantForDetail && (
          <TenantDetailModal
            tenant={selectedTenantForDetail}
            onClose={() => setSelectedTenantForDetail(null)}
            fetchData={fetchData}
          />
        )}
      </div>
    );
}

/* ----------------------------- View 2: LLM & Infra Monitoring ----------------------------- */

function ApiKeyField({ label, placeholder }) {
  const [visible, setVisible] = useState(false);
  const [value, setValue] = useState(placeholder);

  return (
    <div>
      <label className="mb-1.5 block text-sm font-medium text-slate-600">{label}</label>
      <div className="flex items-center gap-2">
        <div className="relative flex-1">
          <KeyRound size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type={visible ? "text" : "password"}
            value={value}
            onChange={(e) => setValue(e.target.value)}
            className="w-full rounded-lg border border-slate-200 bg-slate-50 py-2.5 pl-9 pr-9 text-sm text-slate-700 focus:border-[#714B67] focus:outline-none focus:ring-1 focus:ring-[#714B67]"
          />
          <button
            type="button"
            onClick={() => setVisible((v) => !v)}
            className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
          >
            {visible ? <EyeOff size={14} /> : <Eye size={14} />}
          </button>
        </div>
        <button className="rounded-lg bg-[#714B67] px-4 py-2.5 text-sm font-medium text-white transition-all hover:bg-[#5e3d55] active:scale-95">
          Update
        </button>
      </div>
    </div>
  );
}

/* =================------------- LLM & Infrastructure Monitoring -------------================= */

function infraFormatNum(n) {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}K`;
  return n.toLocaleString();
}

function infraPctChange(today, prev) {
  if (!prev) return 0;
  return ((today - prev) / prev) * 100;
}

function InfraProgressBar({ value, max, color = "#714B67", track = "bg-slate-100" }) {
  const pct = Math.min(100, (value / max) * 100);
  return (
    <div className={`h-2 w-full overflow-hidden rounded-full ${track}`}>
      <div
        className="h-full rounded-full transition-all duration-500"
        style={{ width: `${pct}%`, backgroundColor: color }}
      />
    </div>
  );
}

function InfraStatDelta({ value }) {
  const up = value >= 0;
  return (
    <span
      className={`inline-flex items-center gap-0.5 text-xs font-medium ${
        up ? "text-emerald-600" : "text-rose-600"
      }`}
    >
      {up ? <ArrowUpRight size={12} /> : <ArrowDownRight size={12} />}
      {Math.abs(value).toFixed(1)}%
    </span>
  );
}

function InfraMetricCard({ label, value, sub, icon: Icon, accent, children }) {
  return (
    <div className="group rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition-all hover:-translate-y-0.5 hover:shadow-md">
      <div className="flex items-center justify-between">
        <p className="text-sm font-medium text-slate-500">{label}</p>
        <div
          className="flex h-9 w-9 items-center justify-center rounded-xl"
          style={{ backgroundColor: `${accent}15` }}
        >
          <Icon size={18} style={{ color: accent }} />
        </div>
      </div>
      <p className="mt-3 font-mono text-2xl font-semibold tracking-tight text-slate-800">
        {value}
      </p>
      {sub && <p className="mt-1 text-xs text-slate-400">{sub}</p>}
      {children}
    </div>
  );
}

function InfraSegmentedToggle({ tab, setTab }) {
  const options = [
    { id: "llm", label: "LLM Token Usage" },
    { id: "voice", label: "Voice (STT / TTS) Usage" },
  ];
  return (
    <div className="inline-flex rounded-xl border border-slate-200 bg-slate-50 p-1">
      {options.map((opt) => {
        const active = tab === opt.id;
        return (
          <button
            key={opt.id}
            onClick={() => setTab(opt.id)}
            className={`rounded-lg px-4 py-2 text-sm font-medium transition-all ${
              active
                ? "bg-white text-[#714B67] shadow-sm"
                : "text-slate-500 hover:text-slate-700"
            }`}
          >
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}

function InfraApiKeyField({ label, placeholder, value, onChange, onUpdate, isUpdating }) {
  const [visible, setVisible] = useState(false);

  return (
    <div>
      <label className="mb-1.5 block text-sm font-medium text-slate-600">{label}</label>
      <div className="flex items-center gap-2">
        <div className="relative flex-1">
          <KeyRound size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type={visible ? "text" : "password"}
            value={value}
            onChange={(e) => onChange(e.target.value)}
            placeholder={placeholder}
            className="w-full rounded-lg border border-slate-200 bg-slate-50 py-2.5 pl-9 pr-9 text-sm text-slate-700 font-mono focus:border-[#714B67] focus:outline-none focus:ring-1 focus:ring-[#714B67]"
          />
          <button
            type="button"
            onClick={() => setVisible((v) => !v)}
            className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
          >
            {visible ? <EyeOff size={14} /> : <Eye size={14} />}
          </button>
        </div>
        <button 
          onClick={onUpdate}
          disabled={isUpdating}
          className="rounded-lg bg-[#714B67] px-4 py-2.5 text-sm font-medium text-white transition-all hover:bg-[#5e3d55] active:scale-95 disabled:opacity-50"
        >
          {isUpdating ? "Saving..." : "Update"}
        </button>
      </div>
    </div>
  );
}

function InfraModelBreakdownCard({ llmUsage }) {
  const total = useMemo(() => llmUsage.reduce((sum, m) => sum + m.totalTokens, 0), [llmUsage]);
  
  const breakdown = useMemo(() => {
    if (llmUsage.length === 0) {
      return [{ provider: "Groq (Llama-3 70B)", tokens: 1, color: "#714B67" }];
    }
    const groups = {};
    llmUsage.forEach(item => {
      const key = `${item.provider.toUpperCase()} (${item.model})`;
      groups[key] = (groups[key] || 0) + item.totalTokens;
    });
    const colors = ["#714B67", "#0f766e", "#94a3b8", "#ff5a5f"];
    return Object.entries(groups).map(([provider, tokens], i) => ({
      provider,
      tokens,
      color: colors[i % colors.length]
    }));
  }, [llmUsage]);

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="mb-4 flex items-center gap-2">
        <Sparkles size={15} className="text-slate-400" />
        <h3 className="text-sm font-semibold text-slate-800">Model Breakdown (Today)</h3>
      </div>
      <div className="space-y-4">
        {breakdown.map((m) => (
          <div key={m.provider}>
            <div className="mb-1.5 flex items-center justify-between text-xs">
              <span className="font-medium text-slate-600">{m.provider}</span>
              <span className="font-mono text-slate-400">
                {infraFormatNum(m.tokens)} · {total > 0 ? ((m.tokens / total) * 100).toFixed(0) : 0}%
              </span>
            </div>
            <InfraProgressBar value={m.tokens} max={total > 0 ? total : 1} color={m.color} />
          </div>
        ))}
      </div>
    </div>
  );
}

function InfraAgentTokenTable({ tenantId, agentsMap }) {
  const agents = tenantId === "all" 
    ? Object.values(agentsMap).flat() 
    : (agentsMap[tenantId] || []);

  const {
    currentPage,
    pageSize,
    totalPages,
    paginatedItems: paginatedAgents,
    sortField,
    sortDirection,
    requestSort,
    setCurrentPage,
    setPageSize
  } = usePaginationAndSort(agents, { defaultSortField: 'name' });

  if (!tenantId) {
    return (
      <div className="flex h-48 flex-col items-center justify-center rounded-2xl border border-dashed border-slate-200 bg-slate-50/50 text-center">
        <Bot size={22} className="mb-2 text-slate-300" />
        <p className="text-sm font-medium text-slate-500">Select a tenant to inspect agent usage</p>
        <p className="text-xs text-slate-400">Per-agent tokens, model, and cost will appear here.</p>
      </div>
    );
  }

  return (
    <div className="rounded-2xl border border-slate-200 bg-white shadow-sm overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full text-left">
          <thead>
            <tr className="border-b border-slate-100 bg-slate-50/60 text-xs font-medium uppercase tracking-wide text-slate-500">
              <SortableHeader field="name" currentSortField={sortField} sortDirection={sortDirection} label="Agent" requestSort={requestSort} />
              <SortableHeader field="model" currentSortField={sortField} sortDirection={sortDirection} label="Model" requestSort={requestSort} />
              <SortableHeader field="inputTotal" currentSortField={sortField} sortDirection={sortDirection} label="Input Tokens (today / total)" requestSort={requestSort} />
              <SortableHeader field="outputTotal" currentSortField={sortField} sortDirection={sortDirection} label="Output Tokens (today / total)" requestSort={requestSort} />
              <SortableHeader field="cost" currentSortField={sortField} sortDirection={sortDirection} label="Cost" requestSort={requestSort} className="text-right" />
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {agents.length === 0 ? (
              <tr>
                <td colSpan="5" className="p-5 text-center text-sm text-slate-500">
                  No agents found for this tenant.
                </td>
              </tr>
            ) : (
              paginatedAgents.map((a, idx) => (
                <tr key={idx} className="text-sm hover:bg-slate-50/70">
                  <td className="px-5 py-4 font-medium text-slate-800">{a.name}</td>
                  <td className="px-5 py-4">
                    <span className="rounded-full bg-[#714B67]/10 px-2.5 py-1 text-xs font-medium text-[#714B67]">
                      {a.model}
                    </span>
                  </td>
                  <td className="px-5 py-4 font-mono text-slate-600">
                    {infraFormatNum(a.inputToday)} <span className="text-slate-300">/</span> {infraFormatNum(a.inputTotal)}
                  </td>
                  <td className="px-5 py-4 font-mono text-slate-600">
                    {infraFormatNum(a.outputToday)} <span className="text-slate-300">/</span> {infraFormatNum(a.outputTotal)}
                  </td>
                  <td className="px-5 py-4 text-right font-mono font-semibold text-slate-800">
                    ${a.cost.toFixed(3)}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
      <PaginationControls
        currentPage={currentPage}
        totalPages={totalPages}
        pageSize={pageSize}
        setPageSize={setPageSize}
        totalItems={agents.length}
        onPageChange={setCurrentPage}
      />
    </div>
  );
}

function InfraTenantSelector({ tenantId, setTenantId, tenantsList }) {
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);

  const filtered = tenantsList.filter((t) =>
    t.name.toLowerCase().includes(query.toLowerCase())
  );
  const selected = tenantsList.find((t) => t.id === tenantId);

  return (
    <div className="relative w-72">
      <div className="relative">
        <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
        {open ? (
          <input
            type="text"
            value={query}
            placeholder="Search tenant..."
            autoFocus
            onChange={(e) => setQuery(e.target.value)}
            className="w-full rounded-lg border border-slate-200 bg-slate-50 py-2.5 pl-9 pr-9 text-sm text-slate-700 placeholder:text-slate-400 focus:border-[#714B67] focus:outline-none focus:ring-1 focus:ring-[#714B67]"
          />
        ) : (
          <div
            onClick={() => {
              setOpen(true);
              setQuery("");
            }}
            className="w-full cursor-pointer rounded-lg border border-slate-200 bg-slate-50 py-2.5 pl-9 pr-9 text-sm text-slate-700 placeholder:text-slate-400 select-none flex items-center min-h-[38px]"
          >
            {selected?.name || "Select tenant..."}
          </div>
        )}
        <ChevronDown
          size={14}
          className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none"
        />
      </div>

      {open && (
        <>
          <div
            className="fixed inset-0 z-10"
            onClick={() => setOpen(false)}
          />
          <div className="absolute z-20 mt-1.5 w-full overflow-hidden rounded-xl border border-slate-100 bg-white shadow-lg">
            {filtered.length === 0 ? (
              <p className="px-4 py-3 text-sm text-slate-400">No tenants match.</p>
            ) : (
              filtered.map((t) => (
                <button
                  key={t.id}
                  onClick={() => {
                    setTenantId(t.id);
                    setOpen(false);
                  }}
                  className={`block w-full px-4 py-2.5 text-left text-sm transition-colors hover:bg-slate-50 ${
                    t.id === tenantId ? "font-medium text-[#714B67]" : "text-slate-600"
                  }`}
                >
                  {t.name}
                </button>
              ))
            )}
          </div>
        </>
      )}
    </div>
  );
}

function LLMUsageTab({ stats }) {
  const [tenantId, setTenantId] = useState("all");

  const tenantsList = useMemo(() => {
    const list = [{ id: "all", name: "All Tenants" }];
    const seen = new Set();
    stats.llmUsage.forEach(item => {
      const name = item.tenantName;
      const id = item.tenantId || name;
      if (!seen.has(id)) {
        seen.add(id);
        list.push({ id, name });
      }
    });
    return list;
  }, [stats.llmUsage]);

  useEffect(() => {
    if (!tenantId) {
      setTenantId("all");
    }
  }, [tenantId]);

  const agentsMap = useMemo(() => {
    const map = {};
    stats.llmUsage.forEach(item => {
      const key = item.tenantId || item.tenantName;
      if (!map[key]) map[key] = [];
      map[key].push({
        id: item.agentId,
        name: item.agentName,
        model: item.model,
        inputToday: item.promptTokensToday || 0,
        outputToday: item.completionTokensToday || 0,
        inputTotal: item.promptTokens,
        outputTotal: item.completionTokens,
        cost: item.costToday !== undefined ? item.costToday : item.cost
      });
    });
    return map;
  }, [stats.llmUsage]);

  const tokensToday = stats.totalTokens;
  const tokensMonthlyLimit = 1_000_000;

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h3 className="text-sm font-semibold text-slate-800">Monthly Token Consumption</h3>
              <p className="text-xs text-slate-400">Across all tenants this billing cycle</p>
            </div>
            <span className="font-mono text-xs text-slate-400">
              {infraFormatNum(tokensToday)} / {infraFormatNum(tokensMonthlyLimit)}
            </span>
          </div>
          <InfraProgressBar
            value={tokensToday}
            max={tokensMonthlyLimit}
            color="#714B67"
          />
          <p className="mt-2 text-xs text-slate-400">
            {((tokensToday / tokensMonthlyLimit) * 100).toFixed(2)}% of monthly allocation used
          </p>
        </div>
        <InfraModelBreakdownCard llmUsage={stats.llmUsage} />
      </div>

      <div>
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-semibold text-slate-800">Agent-Level Usage</h3>
            <p className="text-xs text-slate-400">Select a tenant to drill into agent token consumption</p>
          </div>
          <InfraTenantSelector tenantId={tenantId} setTenantId={setTenantId} tenantsList={tenantsList} />
        </div>
        <InfraAgentTokenTable tenantId={tenantId} agentsMap={agentsMap} />
      </div>
    </div>
  );
}

function VoiceUsageTab({ stats }) {
  const ttsCharsUsed = stats.ttsCharacters;
  const ttsCharsLimit = 500_000;
  const sttMinutesUsed = Math.round(stats.sttSeconds / 60);
  const sttMinutesLimit = 5_000;

  const sortedVoice = useMemo(() => {
    const groups = {};
    stats.voiceUsage.forEach(item => {
      const key = item.tenantName;
      if (!groups[key]) {
        groups[key] = {
          tenant: key,
          ttsChars: 0,
          sttMinutes: 0,
          ttsProvider: "ElevenLabs",
          sttProvider: "Whisper",
          voice: "Rachel"
        };
      }
      if (item.type === 'tts') {
        groups[key].ttsChars += item.characters;
        groups[key].ttsProvider = item.provider;
      } else {
        groups[key].sttMinutes += Math.round(item.seconds / 60);
        groups[key].sttProvider = item.provider;
      }
    });
    return Object.values(groups);
  }, [stats.voiceUsage]);

  const {
    currentPage,
    pageSize,
    totalPages,
    paginatedItems: paginatedVoice,
    sortField,
    sortDirection,
    requestSort,
    setCurrentPage,
    setPageSize
  } = usePaginationAndSort(sortedVoice, { defaultSortField: 'ttsChars', defaultSortDirection: 'desc' });

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="mb-3 flex items-center gap-2">
            <AudioWaveform size={15} className="text-slate-400" />
            <h3 className="text-sm font-semibold text-slate-800">TTS Character Usage</h3>
          </div>
          <p className="font-mono text-2xl font-semibold text-slate-800">
            {infraFormatNum(ttsCharsUsed)}{" "}
            <span className="text-sm font-normal text-slate-400">
              / {infraFormatNum(ttsCharsLimit)} chars
            </span>
          </p>
          <div className="mt-3">
            <InfraProgressBar value={ttsCharsUsed} max={ttsCharsLimit} color="#714B67" />
          </div>
          <p className="mt-2 text-xs text-slate-400">ElevenLabs · Google TTS tiers combined</p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="mb-3 flex items-center gap-2">
            <Headphones size={15} className="text-slate-400" />
            <h3 className="text-sm font-semibold text-slate-800">STT Minutes Transcribed</h3>
          </div>
          <p className="font-mono text-2xl font-semibold text-slate-800">
            {infraFormatNum(sttMinutesUsed)}{" "}
            <span className="text-sm font-normal text-slate-400">
              / {infraFormatNum(sttMinutesLimit)} min
            </span>
          </p>
          <div className="mt-3">
            <InfraProgressBar value={sttMinutesUsed} max={sttMinutesLimit} color="#0f766e" />
          </div>
          <p className="mt-2 text-xs text-slate-400">Whisper · Deepgram combined</p>
        </div>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white shadow-sm overflow-hidden">
        <div className="border-b border-slate-100 p-5">
          <h3 className="text-sm font-semibold text-slate-800">Voice Consumption by Tenant</h3>
          <p className="text-xs text-slate-400">Ranked by TTS characters used today</p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead>
              <tr className="border-b border-slate-100 bg-slate-50/60 text-xs font-medium uppercase tracking-wide text-slate-500">
                <SortableHeader field="tenant" currentSortField={sortField} sortDirection={sortDirection} label="Tenant" requestSort={requestSort} />
                <SortableHeader field="ttsProvider" currentSortField={sortField} sortDirection={sortDirection} label="TTS Provider" requestSort={requestSort} />
                <SortableHeader field="ttsChars" currentSortField={sortField} sortDirection={sortDirection} label="Chars Used" requestSort={requestSort} />
                <SortableHeader field="sttProvider" currentSortField={sortField} sortDirection={sortDirection} label="STT Provider" requestSort={requestSort} />
                <SortableHeader field="sttMinutes" currentSortField={sortField} sortDirection={sortDirection} label="Minutes" requestSort={requestSort} />
                <SortableHeader field="voice" currentSortField={sortField} sortDirection={sortDirection} label="Active Voice" requestSort={requestSort} />
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {paginatedVoice.map((row, i) => (
                <tr key={i} className="text-sm hover:bg-slate-50/70">
                  <td className="px-5 py-4 font-medium text-slate-800">{row.tenant}</td>
                  <td className="px-5 py-4 text-slate-600">{row.ttsProvider}</td>
                  <td className="px-5 py-4 font-mono text-slate-600">{infraFormatNum(row.ttsChars)}</td>
                  <td className="px-5 py-4 text-slate-600">{row.sttProvider}</td>
                  <td className="px-5 py-4 font-mono text-slate-600">{infraFormatNum(row.sttMinutes)}</td>
                  <td className="px-5 py-4">
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-[#714B67]/10 px-2.5 py-1 text-xs font-medium text-[#714B67]">
                      <Mic2 size={11} />
                      {row.voice}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <PaginationControls
          currentPage={currentPage}
          totalPages={totalPages}
          pageSize={pageSize}
          setPageSize={setPageSize}
          totalItems={sortedVoice.length}
          onPageChange={setCurrentPage}
        />
      </div>
    </div>
  );
}

function LLMMonitoring({ setAuth }) {
  const [tab, setTab] = useState("llm");
  const [stats, setStats] = useState({
    totalTokens: 0,
    llmCost: 0.0,
    ttsCharacters: 0,
    sttSeconds: 0.0,
    voiceCost: 0.0,
    llmUsage: [],
    voiceUsage: []
  });
  const [masterKeys, setMasterKeys] = useState({ geminiApiKey: "", sarvamApiKey: "" });
  const [isUpdatingKeys, setIsUpdatingKeys] = useState(false);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    const fetchInfraStats = async () => {
      try {
        setLoading(true);
        const token = localStorage.getItem("adminToken");
        const resStats = await axios.get(`${API_BASE}/api/admin/infrastructure/stats`, {
          headers: { Authorization: `Bearer ${token}` }
        });
        setStats(resStats.data);

        const resKeys = await axios.get(`${API_BASE}/api/admin/master-keys`, {
          headers: { Authorization: `Bearer ${token}` }
        });
        if (resKeys.data && resKeys.data.success) {
          setMasterKeys({
            geminiApiKey: resKeys.data.geminiApiKey || "",
            sarvamApiKey: resKeys.data.sarvamApiKey || ""
          });
        }
      } catch (err) {
        console.error("Error fetching infrastructure stats:", err);
      } finally {
        setLoading(false);
      }
    };
    fetchInfraStats();
  }, []);

  const handleUpdateMasterKeys = async () => {
    try {
      setIsUpdatingKeys(true);
      const token = localStorage.getItem("adminToken");
      await axios.put(
        `${API_BASE}/api/admin/master-keys`,
        {
          geminiApiKey: masterKeys.geminiApiKey,
          sarvamApiKey: masterKeys.sarvamApiKey
        },
        { headers: { Authorization: `Bearer ${token}` } }
      );
      alert("Master API keys updated successfully!");
    } catch (err) {
      console.error("Error updating master keys:", err);
      alert("Failed to update master keys.");
    } finally {
      setIsUpdatingKeys(false);
    }
  };


  if (loading) {
    return (
      <div className="flex h-64 items-center justify-center text-sm font-semibold text-slate-500">
        Loading live infrastructure metrics...
      </div>
    );
  }

  const costDelta = infraPctChange(stats.llmCost, stats.llmCostYesterday);

  return (
    <div>
      <div className="mb-8 flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-800 font-sans">LLM &amp; Infrastructure Monitoring</h1>
          <p className="mt-1 text-sm text-slate-500">
            Track token usage, cost, and voice consumption across every tenant.
          </p>
        </div>
        <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-medium text-emerald-700">
          <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-500" />
          All systems healthy
        </span>
      </div>

      {/* Top metric cards */}
      <div className="mb-8 grid grid-cols-1 gap-4 sm:grid-cols-3">
        <InfraMetricCard
          label="Total Tokens Used (Today)"
          value={infraFormatNum(stats.totalTokens)}
          icon={Coins}
          accent="#714B67"
        />

        <InfraMetricCard
          label="Est. LLM Cost (Today)"
          value={`$${stats.llmCost.toFixed(3)}`}
          sub="Groq + OpenAI combined"
          icon={DollarSign}
          accent="#ff5a5f"
        >
          <div className="mt-2">
            <InfraStatDelta value={costDelta} />
            <span className="ml-1.5 text-xs text-slate-400">vs. yesterday</span>
          </div>
        </InfraMetricCard>

        <InfraMetricCard
          label="Voice API Usage"
          value={`${infraFormatNum(stats.ttsCharacters)} chars`}
          sub={`${infraFormatNum(Math.round(stats.sttSeconds / 60))} min transcribed`}
          icon={Mic2}
          accent="#0f766e"
        />
      </div>

      {/* Toggle */}
      <div className="mb-6">
        <InfraSegmentedToggle tab={tab} setTab={setTab} />
      </div>

      {/* Tab content */}
      {tab === "llm" ? <LLMUsageTab stats={stats} /> : <VoiceUsageTab stats={stats} />}

      {/* Master API Key Management */}
      <div className="mt-8 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="mb-5 flex items-center gap-2">
          <Server size={15} className="text-slate-400" />
          <div>
            <h3 className="text-sm font-semibold text-slate-800 font-sans">Master API Key Management</h3>
            <p className="text-xs text-slate-500">These keys power every tenant's agents. Handle with care.</p>
          </div>
        </div>
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
          <InfraApiKeyField 
            label="Gemini API Key" 
            placeholder="AIzaSy••••••••••••••••••••••••••••••••"
            value={masterKeys.geminiApiKey}
            onChange={(val) => setMasterKeys(prev => ({ ...prev, geminiApiKey: val }))}
            onUpdate={handleUpdateMasterKeys}
            isUpdating={isUpdatingKeys}
          />
          <InfraApiKeyField 
            label="Sarvam AI API Key" 
            placeholder="sk_••••••••••••••••••••••••"
            value={masterKeys.sarvamApiKey}
            onChange={(val) => setMasterKeys(prev => ({ ...prev, sarvamApiKey: val }))}
            onUpdate={handleUpdateMasterKeys}
            isUpdating={isUpdatingKeys}
          />
        </div>
        <div className="mt-5 flex items-center gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-700">
          <AlertTriangle size={13} />
          Rotating these keys will briefly interrupt live agents across all tenants.
        </div>
      </div>
    </div>
  );
}

/* ----------------------------- View 3: Knowledge Base Health ----------------------------- */

function KnowledgeBaseHealth({ setAuth }) {
  const [stats, setStats] = useState({
    textSnippetCount: 0,
    webScraperCount: 0,
    excelUploadCount: 0,
    vectorDbStorageMb: 0.0,
    totalIndexedSnippets: 0,
    scrapingFailureRate: 0.0,
    recentFeed: []
  });
  const [loading, setLoading] = useState(true);

  const {
    currentPage,
    pageSize,
    totalPages,
    paginatedItems: paginatedFeed,
    sortField,
    sortDirection,
    requestSort,
    setCurrentPage,
    setPageSize
  } = usePaginationAndSort(stats.recentFeed, { defaultSortField: 'time', defaultSortDirection: 'desc' });

  useEffect(() => {
    const fetchStats = async () => {
      try {
        setLoading(true);
        const token = localStorage.getItem("adminToken");
        const res = await axios.get(`${API_BASE}/api/admin/knowledge/stats`, {
          headers: { Authorization: `Bearer ${token}` }
        });
        setStats(res.data);
      } catch (err) {
        console.error("Error fetching knowledge stats:", err);
      } finally {
        setLoading(false);
      }
    };
    fetchStats();
  }, []);

  if (loading) {
    return (
      <div className="flex h-64 items-center justify-center text-sm font-semibold text-slate-500">
        Loading knowledge base health metrics...
      </div>
    );
  }

  const formatSize = (mb) => {
    if (mb >= 1024) {
      return `${(mb / 1024).toFixed(2)} GB`;
    }
    return `${mb.toFixed(2)} MB`;
  };

  const formatRelativeTime = (timeInput) => {
    const date = new Date(timeInput);
    if (isNaN(date)) return timeInput;
    const diffMs = Date.now() - date.getTime();
    const diffMins = Math.round(diffMs / (60 * 1000));
    if (diffMins < 1) return "Just now";
    if (diffMins < 60) return `${diffMins} min ago`;
    const diffHours = Math.round(diffMins / 60);
    if (diffHours < 24) return `${diffHours} hr${diffHours > 1 ? "s" : ""} ago`;
    return date.toLocaleDateString();
  };

  return (
    <div>
      <div className="mb-8 flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-800 font-sans">Knowledge Base Health</h1>
          <p className="mt-1 text-sm text-slate-500">
            Monitor vector storage database, indexing capacity, and file/url ingestion pipelines.
          </p>
        </div>
        <div className="flex items-center gap-3 rounded-xl border border-slate-100 bg-white px-4 py-2 text-xs shadow-sm">
          <div className="flex items-center gap-1.5 border-r border-slate-100 pr-3">
            <HardDrive size={13} className="text-[#714B67]" />
            <span className="text-slate-500 font-medium">Vector Storage:</span>
            <strong className="text-slate-800">{formatSize(stats.vectorDbStorageMb)} / 4 GB</strong>
          </div>
          <div className="flex items-center gap-1.5">
            <Database size={13} className="text-[#ff5a5f]" />
            <span className="text-slate-500 font-medium">Vectors/Points:</span>
            <strong className="text-slate-800">{stats.totalIndexedSnippets.toLocaleString()}</strong>
          </div>
        </div>
      </div>

      {/* Upload Channel Cards */}
      <div className="mb-8 grid grid-cols-1 gap-5 sm:grid-cols-3">
        <MetricCard
          label="Text Snippets Ingested"
          value={`${stats.textSnippetCount} Snippets`}
          sub="Uploaded via custom text entry"
          icon={FileText}
          accent="#714B67"
        />
        <MetricCard
          label="Web Scraper Pages"
          value={`${stats.webScraperCount} Pages`}
          sub={`Failure Rate: ${stats.scrapingFailureRate}%`}
          icon={Globe}
          accent="#0f766e"
        />
        <MetricCard
          label="Excel Uploads"
          value={`${stats.excelUploadCount} Files`}
          sub="Imported spreadsheets & CSV rows"
          icon={FileSpreadsheet}
          accent="#ff5a5f"
        />
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white shadow-sm overflow-hidden">
        <div className="border-b border-slate-100 p-5">
          <h3 className="font-semibold text-slate-800">Recent Knowledge Ingestion Feed</h3>
          <p className="text-sm text-slate-500">Latest successful uploads and web scrapes across all tenants.</p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead>
              <tr className="border-b border-slate-100 bg-slate-50/60 text-xs font-medium uppercase tracking-wide text-slate-500">
                <SortableHeader field="name" currentSortField={sortField} sortDirection={sortDirection} label="Source Name / URL" requestSort={requestSort} />
                <SortableHeader field="type" currentSortField={sortField} sortDirection={sortDirection} label="Ingestion Type" requestSort={requestSort} />
                <SortableHeader field="tenant" currentSortField={sortField} sortDirection={sortDirection} label="Tenant" requestSort={requestSort} />
                <SortableHeader field="size" currentSortField={sortField} sortDirection={sortDirection} label="Size" requestSort={requestSort} />
                <SortableHeader field="status" currentSortField={sortField} sortDirection={sortDirection} label="Status" requestSort={requestSort} />
                <SortableHeader field="time" currentSortField={sortField} sortDirection={sortDirection} label="Time" requestSort={requestSort} />
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {paginatedFeed.map((item) => (
                <tr key={item.id} className="text-sm hover:bg-slate-50/70">
                  <td className="px-5 py-4">
                    <div className="flex flex-col gap-0.5 max-w-md">
                      <div className="flex items-center gap-2 text-slate-700">
                        <Link2 size={14} className="text-slate-400" />
                        <span className="truncate font-semibold text-slate-800">{item.name}</span>
                      </div>
                      {item.status === "Failed" && item.errorMessage && (
                        <span className="pl-6 text-[11px] text-rose-500 font-medium">
                          Error: {item.errorMessage}
                        </span>
                      )}
                    </div>
                  </td>
                  <td className="px-5 py-4">
                    {item.type === 'Text Snippet' ? (
                      <span className="inline-flex items-center gap-1 rounded-full border border-sky-200 bg-sky-50 px-2 py-0.5 text-xs font-medium text-sky-700">
                        <FileText size={11} />
                        Text Snippet
                      </span>
                    ) : item.type === 'Excel Upload' ? (
                      <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-xs font-medium text-emerald-700">
                        <FileSpreadsheet size={11} />
                        Excel Upload
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 rounded-full border border-purple-200 bg-purple-50 px-2 py-0.5 text-xs font-medium text-purple-700">
                        <Globe size={11} />
                        Web Scraper
                      </span>
                    )}
                  </td>
                  <td className="px-5 py-4 text-slate-600 font-medium">{item.tenant}</td>
                  <td className="px-5 py-4 text-slate-600">
                    <span className="inline-flex items-center rounded bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700 font-mono">
                      {item.size || 'N/A'}
                    </span>
                  </td>
                  <td className="px-5 py-4">
                    {item.status === "Success" ? (
                      <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-700">
                        <CheckCircle2 size={12} />
                        Success
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 rounded-full border border-rose-200 bg-rose-50 px-2.5 py-1 text-xs font-medium text-rose-600">
                        <XCircle size={12} />
                        Failed
                      </span>
                    )}
                  </td>
                  <td className="px-5 py-4 text-slate-400 font-mono text-xs">{formatRelativeTime(item.time)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <PaginationControls
          currentPage={currentPage}
          totalPages={totalPages}
          pageSize={pageSize}
          setPageSize={setPageSize}
          totalItems={stats.recentFeed.length}
          onPageChange={setCurrentPage}
        />
      </div>
    </div>
  );
}

/* ----------------------------- View 4: Pending Requests ----------------------------- */

function PendingRequests({ setAuth }) {
  const [tenants, setTenants] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [actionLoading, setActionLoading] = useState(false);

  const getHeaders = () => {
    const token = localStorage.getItem("adminToken");
    return { headers: { Authorization: `Bearer ${token}` } };
  };

  const fetchData = async () => {
    try {
      setLoading(true);
      const res = await axios.get(`${API_BASE}/api/admin/dashboard`, getHeaders());
      // Filter only users who are NOT approved
      const pending = res.data.tenants.filter(t => !t.approved && t.role !== 'SUPER_ADMIN');
      setTenants(pending);
    } catch (err) {
      console.error("Error fetching pending requests", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const handleApprove = async (id) => {
    try {
      setActionLoading(true);
      const res = await axios.put(`${API_BASE}/api/admin/tenants/${id}/toggle-approve`, {}, getHeaders());
      if (res.data.success) {
        setTenants(prev => prev.filter(t => t.id !== id));
      }
    } catch (err) {
      console.error("Error approving tenant", err);
      showError(err.response?.data?.error || "Error approving tenant", "Approval Failed");
    } finally {
      setActionLoading(false);
    }
  };

  const handleReject = async (id) => {
    const result = await showConfirm("Are you sure you want to reject and delete this registration query?", "Reject Query?");
    if (!result.isConfirmed) return;
    try {
      setActionLoading(true);
      const res = await axios.delete(`${API_BASE}/api/admin/tenants/${id}`, getHeaders());
      if (res.data.success) {
        setTenants(prev => prev.filter(t => t.id !== id));
      }
    } catch (err) {
      console.error("Error rejecting tenant", err);
      showError(err.response?.data?.error || "Error rejecting tenant", "Rejection Failed");
    } finally {
      setActionLoading(false);
    }
  };

  const filteredTenants = tenants.filter(t => 
    (t.name || "").toLowerCase().includes(searchQuery.toLowerCase()) ||
    (t.email || "").toLowerCase().includes(searchQuery.toLowerCase()) ||
    (t.business || "").toLowerCase().includes(searchQuery.toLowerCase())
  );

  const {
    currentPage,
    pageSize,
    totalPages,
    paginatedItems: paginatedTenants,
    sortField,
    sortDirection,
    requestSort,
    setCurrentPage,
    setPageSize
  } = usePaginationAndSort(filteredTenants, { defaultSortField: 'business' });

  return (
    <div className="space-y-6">
      <TopHeader 
        title="Pending Registrations" 
        description="Approve or reject pending B2B operator registration requests." 
        setAuth={setAuth}
      />

      <div className="flex items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            placeholder="Search pending requests..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pl-10 pr-4 text-sm outline-none transition-all placeholder:text-slate-400 focus:border-[#714B67] focus:bg-white"
          />
        </div>
        <div className="text-sm font-semibold text-slate-500">
          Pending Queries: <span className="text-[#714B67]">{tenants.length}</span>
        </div>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white shadow-sm overflow-hidden">
        {loading ? (
          <div className="py-12 text-center text-sm font-medium text-slate-500">
            Loading requests...
          </div>
        ) : filteredTenants.length === 0 ? (
          <div className="py-12 text-center text-sm font-medium text-slate-500">
            No pending registration requests found.
          </div>
        ) : (
          <div>
            <div className="overflow-x-auto">
              <table className="w-full text-left">
                <thead>
                  <tr className="border-b border-slate-100 bg-slate-50/60 text-xs font-medium uppercase tracking-wide text-slate-500">
                    <SortableHeader field="business" currentSortField={sortField} sortDirection={sortDirection} label="Business & Operator" requestSort={requestSort} className="px-6 py-4" />
                    <SortableHeader field="email" currentSortField={sortField} sortDirection={sortDirection} label="Email Address" requestSort={requestSort} className="px-6 py-4" />
                    <SortableHeader field="mobileNumber" currentSortField={sortField} sortDirection={sortDirection} label="Mobile Number" requestSort={requestSort} className="px-6 py-4" />
                    <SortableHeader field="category" currentSortField={sortField} sortDirection={sortDirection} label="Category" requestSort={requestSort} className="px-6 py-4" />
                    <th className="px-6 py-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {paginatedTenants.map((t) => (
                    <tr key={t.id} className="text-sm hover:bg-slate-50/40">
                      <td className="px-6 py-4">
                        <div className="font-semibold text-slate-800">{t.business}</div>
                        <div className="text-xs text-slate-500 mt-0.5">{t.name}</div>
                      </td>
                      <td className="px-6 py-4 text-slate-600">{t.email}</td>
                      <td className="px-6 py-4 text-slate-500">{t.mobileNumber || "N/A"}</td>
                      <td className="px-6 py-4">
                        <span className="inline-flex items-center rounded-md bg-[#714B67]/10 px-2 py-1 text-xs font-medium text-[#714B67]">
                          {t.category || "N/A"}
                        </span>
                      </td>
                      <td className="px-6 py-4 text-right">
                        <div className="flex items-center justify-end gap-2">
                           <button
                            onClick={() => handleApprove(t.id)}
                            disabled={actionLoading}
                            className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white px-3.5 py-2 text-xs font-bold transition-all disabled:opacity-50 cursor-pointer shadow-sm border border-emerald-600"
                          >
                            <Check size={14} /> Approve
                          </button>
                          <button
                            onClick={() => handleReject(t.id)}
                            disabled={actionLoading}
                            className="inline-flex items-center gap-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-600 px-3.5 py-2 text-xs font-bold transition-all disabled:opacity-50 cursor-pointer border border-rose-200"
                          >
                            <X size={14} /> Reject
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <PaginationControls
              currentPage={currentPage}
              totalPages={totalPages}
              pageSize={pageSize}
              setPageSize={setPageSize}
              totalItems={filteredTenants.length}
              onPageChange={setCurrentPage}
            />
          </div>
        )}
      </div>
    </div>
  );
}

/* ----------------------------- View 2.5: Session Management Settings ----------------------------- */

function SessionManagementSettings({ setAuth }) {
  const [settings, setSettings] = useState({
    chatSessionDurationMinutes: 15,
    chatSessionRate: 2.0,
    voiceCallRatePerMinute: 5.0,
    lowBalanceThreshold: 10.0
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const getHeaders = () => {
    const token = localStorage.getItem("adminToken");
    return { headers: { Authorization: `Bearer ${token}` } };
  };

  const fetchSettings = async () => {
    try {
      setLoading(true);
      const res = await axios.get(`${API_BASE}/api/admin/session-settings`, getHeaders());
      if (res.data?.success && res.data.settings) {
        setSettings(res.data.settings);
      }
    } catch (err) {
      console.error("Error fetching session settings:", err);
      showError("Could not load session rate settings.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchSettings();
  }, []);

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await axios.put(`${API_BASE}/api/admin/session-settings`, settings, getHeaders());
      if (res.data?.success) {
        showSuccess("Session rate settings updated successfully!");
      }
    } catch (err) {
      console.error("Error updating session settings:", err);
      showError("Failed to update session rate settings.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div>
      <TopHeader
        title="Session & Rate Management"
        description="Configure chat session duration, chat rate, voice call rate, and low-balance triggers."
        setAuth={setAuth}
      />

      <div className="max-w-4xl space-y-6">
        {/* Info Banner */}
        <div className="rounded-2xl border border-purple-200 bg-purple-50/70 p-5 text-purple-900 shadow-sm flex items-start gap-4">
          <Sparkles size={24} className="text-[#714B67] shrink-0 mt-0.5" />
          <div className="space-y-1 text-sm">
            <h4 className="font-bold text-slate-900">Billing Calculation Rules:</h4>
            <ul className="list-disc list-inside space-y-1 text-slate-700 text-xs">
              <li><strong>15-Minute Chat Session Block:</strong> 1 session = 15 minutes. If a session reaches 15m 1s, it rolls into the 2nd session block (2 × session rate deducted).</li>
              <li><strong>Voice Call Fractional Billing:</strong> Voice call rate is defined per 1 minute, but billed exact pro-rata per second (e.g. 30 seconds = half the minute rate).</li>
              <li><strong>Low Balance Trigger:</strong> When tenant balance drops below threshold, session initialization is blocked with a wallet top-up popup.</li>
            </ul>
          </div>
        </div>

        {/* Rate Configuration Form */}
        <form onSubmit={handleSave} className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-6">
          <h3 className="font-semibold text-slate-800 text-base border-b border-slate-100 pb-3 flex items-center gap-2">
            <Coins size={18} className="text-[#714B67]" />
            Platform Pricing Rules
          </h3>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-2">
                Chat Session Duration (Minutes)
              </label>
              <input
                type="number"
                min="1"
                value={settings.chatSessionDurationMinutes}
                onChange={(e) => setSettings({ ...settings, chatSessionDurationMinutes: e.target.value })}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm font-semibold text-slate-800 focus:border-[#714B67] focus:outline-none"
                required
              />
              <p className="text-[11px] text-slate-400 mt-1">Default: 15 minutes per session block.</p>
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-2">
                Chat Session Rate (₹ per 15-min block)
              </label>
              <div className="relative">
                <span className="absolute left-3.5 top-2.5 text-slate-400 font-bold text-sm">₹</span>
                <input
                  type="number"
                  step="0.1"
                  min="0"
                  value={settings.chatSessionRate}
                  onChange={(e) => setSettings({ ...settings, chatSessionRate: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 pl-8 pr-4 py-2.5 text-sm font-semibold text-slate-800 focus:border-[#714B67] focus:outline-none"
                  required
                />
              </div>
              <p className="text-[11px] text-slate-400 mt-1">Amount deducted per 15-minute chat session block.</p>
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-2">
                Voice Call Rate (₹ per Minute)
              </label>
              <div className="relative">
                <span className="absolute left-3.5 top-2.5 text-slate-400 font-bold text-sm">₹</span>
                <input
                  type="number"
                  step="0.1"
                  min="0"
                  value={settings.voiceCallRatePerMinute}
                  onChange={(e) => setSettings({ ...settings, voiceCallRatePerMinute: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 pl-8 pr-4 py-2.5 text-sm font-semibold text-slate-800 focus:border-[#714B67] focus:outline-none"
                  required
                />
              </div>
              <p className="text-[11px] text-slate-400 mt-1">Calculated pro-rata to the exact second (e.g. 30s = 0.5x rate).</p>
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-2">
                Low Balance Alert Threshold (₹)
              </label>
              <div className="relative">
                <span className="absolute left-3.5 top-2.5 text-slate-400 font-bold text-sm">₹</span>
                <input
                  type="number"
                  step="1"
                  min="0"
                  value={settings.lowBalanceThreshold}
                  onChange={(e) => setSettings({ ...settings, lowBalanceThreshold: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 pl-8 pr-4 py-2.5 text-sm font-semibold text-slate-800 focus:border-[#714B67] focus:outline-none"
                  required
                />
              </div>
              <p className="text-[11px] text-slate-400 mt-1">Triggers low-balance alert warning on tenant dashboard.</p>
            </div>
          </div>

          <div className="pt-4 border-t border-slate-100 flex items-center justify-end">
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 rounded-xl bg-[#714B67] hover:bg-[#5a3b52] px-6 py-2.5 text-sm font-semibold text-white shadow-md transition-all cursor-pointer disabled:opacity-50"
            >
              {saving ? "Saving..." : "Save Rate Settings"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

/* ----------------------------- View 7: Pricing & Billing Management ----------------------------- */

function PricingManagement({ data, loading, fetchData }) {
  const [sessionSettings, setSessionSettings] = useState({
    chatSessionDurationMinutes: 15,
    chatSessionRate: 2.0,
    voiceCallRatePerMinute: 5.0
  });

  const getHeaders = () => {
    const token = localStorage.getItem("adminToken");
    return { headers: { Authorization: `Bearer ${token}` } };
  };

  useEffect(() => {
    const fetchGlobalSettings = async () => {
      try {
        const res = await axios.get(`${API_BASE}/api/admin/session-settings`, getHeaders());
        if (res.data?.success && res.data.settings) {
          setSessionSettings(res.data.settings);
        }
      } catch (err) {
        console.error("Error fetching settings inside pricing tab:", err);
      }
    };
    fetchGlobalSettings();
  }, []);

  const tenants = data?.tenants || [];

  return (
    <div className="space-y-6 p-6 overflow-y-auto h-full max-w-7xl mx-auto">
      {/* Title Header */}
      <div>
        <h1 className="text-2xl font-black text-slate-900 font-sans">Pricing & Subscription Life-Cycle Hub</h1>
        <p className="text-xs text-slate-500 mt-1 font-sans">
          Overview of tenant subscription states, expirations, and custom rate configuration overrides.
        </p>
      </div>

      {/* Stats Cards / Platform Models Cost Matrix */}
      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-6">
        {/* LLM Costs */}
        <div className="rounded-2xl border border-slate-100 bg-white p-5 shadow-sm space-y-3">
          <div className="flex items-center gap-2 text-slate-400">
            <Cpu size={16} className="text-[#714B67]" />
            <span className="text-[10px] font-bold uppercase tracking-wider font-sans">LLM AI Models</span>
          </div>
          <div className="space-y-1.5 text-xs text-slate-700">
            <div className="flex justify-between font-sans"><span className="font-semibold text-slate-500 font-sans">Llama 3.3 70B:</span> <strong className="text-slate-800 font-sans">₹0.05/1K tkn</strong></div>
            <div className="flex justify-between font-sans"><span className="font-semibold text-slate-500 font-sans">Llama 3.1 8B:</span> <strong className="text-slate-800 font-sans">₹0.01/1K tkn</strong></div>
          </div>
        </div>

        {/* ElevenLabs Rates */}
        <div className="rounded-2xl border border-slate-100 bg-white p-5 shadow-sm space-y-3">
          <div className="flex items-center gap-2 text-slate-400">
            <Coins size={16} className="text-pink-500" />
            <span className="text-[10px] font-bold uppercase tracking-wider font-sans">ElevenLabs Voice</span>
          </div>
          <div className="space-y-1.5 text-xs text-slate-700">
            <div className="flex justify-between font-sans"><span className="font-semibold text-slate-500 font-sans">TTS Char:</span> <strong className="text-slate-800 font-sans">₹3.00/1K</strong></div>
            <div className="flex justify-between font-sans"><span className="font-semibold text-slate-500 font-sans">STT Rate:</span> <strong className="text-slate-800 font-sans">₹2.00/Min</strong></div>
          </div>
        </div>

        {/* Sarvam AI Rates */}
        <div className="rounded-2xl border border-slate-100 bg-white p-5 shadow-sm space-y-3">
          <div className="flex items-center gap-2 text-slate-400">
            <Sparkles size={16} className="text-emerald-500" />
            <span className="text-[10px] font-bold uppercase tracking-wider font-sans">Sarvam AI Regional</span>
          </div>
          <div className="space-y-1.5 text-xs text-slate-700">
            <div className="flex justify-between font-sans"><span className="font-semibold text-slate-500 font-sans">TTS Char:</span> <strong className="text-slate-800 font-sans">₹1.00/1K</strong></div>
            <div className="flex justify-between font-sans"><span className="font-semibold text-slate-500 font-sans">STT Rate:</span> <strong className="text-slate-800 font-sans">₹0.80/Min</strong></div>
          </div>
        </div>

        {/* Servers Infrastructure */}
        <div className="rounded-2xl border border-slate-100 bg-white p-5 shadow-sm space-y-3">
          <div className="flex items-center gap-2 text-slate-400">
            <Server size={16} className="text-sky-500" />
            <span className="text-[10px] font-bold uppercase tracking-wider font-sans">Server & Telephony</span>
          </div>
          <div className="space-y-1.5 text-xs text-slate-700">
            <div className="flex justify-between font-sans"><span className="font-semibold text-slate-500 font-sans">SIP Setup:</span> <strong className="text-slate-800 font-sans">₹1.50/Call</strong></div>
            <div className="flex justify-between font-sans"><span className="font-semibold text-slate-500 font-sans">Live Chat Engine:</span> <strong className="text-slate-800 font-sans">₹0.20/Hr</strong></div>
          </div>
        </div>
      </div>

      {/* Upstream Provider Subscriptions section */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden p-6 space-y-4">
        <div>
          <h3 className="text-sm font-bold text-slate-800 font-sans flex items-center gap-2">
            🔌 Upstream Infrastructure Provider Subscriptions
          </h3>
          <p className="text-[11px] text-slate-400 font-medium mt-1 font-sans">
            Monitor API credit balances, char quotas, and expiration dates of upstream subscriptions keeping Voxora operational.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {/* Groq Card */}
          <div className="p-4 rounded-xl border border-slate-100 bg-slate-50/50 flex flex-col justify-between space-y-4">
            <div>
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-700 font-sans">Groq API (LLMs)</span>
                <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 text-[10px] font-bold">Active</span>
              </div>
              <p className="text-[10px] text-slate-400 mt-1 font-sans">Plan: Pay-as-you-go (Business)</p>
            </div>
            <div>
              <div className="flex justify-between text-[11px] font-sans">
                <span className="text-slate-400 font-medium font-sans">Credits Balance:</span>
                <strong className="text-slate-800 font-sans">₹4,250.00</strong>
              </div>
              <div className="flex justify-between text-[11px] font-sans mt-1">
                <span className="text-slate-400 font-medium font-sans">Monthly Reset:</span>
                <span className="text-slate-500 font-semibold font-sans font-sans">01 Sep 2026</span>
              </div>
            </div>
          </div>

          {/* ElevenLabs Card */}
          <div className="p-4 rounded-xl border border-slate-100 bg-slate-50/50 flex flex-col justify-between space-y-4">
            <div>
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-700 font-sans">ElevenLabs (Voice)</span>
                <span className="px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 text-[10px] font-bold animate-pulse">Low Quota</span>
              </div>
              <p className="text-[10px] text-slate-400 mt-1 font-sans">Plan: Scale (1,000,000 Chars)</p>
            </div>
            <div>
              <div className="space-y-1">
                <div className="flex justify-between text-[11px] font-sans">
                  <span className="text-slate-400 font-medium font-sans">Chars Left:</span>
                  <strong className="text-slate-800 font-sans">320,400 chars</strong>
                </div>
                {/* Progress bar */}
                <div className="w-full bg-slate-200 rounded-full h-1.5 dark:bg-slate-700">
                  <div className="bg-amber-500 h-1.5 rounded-full" style={{ width: '32%' }}></div>
                </div>
              </div>
              <div className="flex justify-between text-[11px] font-sans mt-2">
                <span className="text-slate-400 font-medium font-sans">Next Renewal:</span>
                <span className="text-slate-500 font-semibold font-sans font-sans">24 Aug 2026</span>
              </div>
            </div>
          </div>

          {/* Sarvam AI Card */}
          <div className="p-4 rounded-xl border border-slate-100 bg-slate-50/50 flex flex-col justify-between space-y-4">
            <div>
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-700 font-sans">Sarvam AI (Regional)</span>
                <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 text-[10px] font-bold">Active</span>
              </div>
              <p className="text-[10px] text-slate-400 mt-1 font-sans">Plan: Enterprise API Tier</p>
            </div>
            <div>
              <div className="flex justify-between text-[11px] font-sans">
                <span className="text-slate-400 font-medium font-sans">Credits Balance:</span>
                <strong className="text-slate-800 font-sans">₹12,800.00</strong>
              </div>
              <div className="flex justify-between text-[11px] font-sans mt-1">
                <span className="text-slate-400 font-medium font-sans">Next Renewal:</span>
                <span className="text-slate-500 font-semibold font-sans font-sans">15 Sep 2026</span>
              </div>
            </div>
          </div>

          {/*  AI Telephony Card */}
          <div className="p-4 rounded-xl border border-slate-100 bg-slate-50/50 flex flex-col justify-between space-y-4">
            <div>
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-700 font-sans"> AI (SIP)</span>
                <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 text-[10px] font-bold">Active</span>
              </div>
              <p className="text-[10px] text-slate-400 mt-1 font-sans">Plan: 100 Concurrent Channels</p>
            </div>
            <div>
              <div className="flex justify-between text-[11px] font-sans">
                <span className="text-slate-400 font-medium font-sans">Channel Limit:</span>
                <strong className="text-slate-800 font-sans">100 active calls</strong>
              </div>
              <div className="flex justify-between text-[11px] font-sans mt-1">
                <span className="text-slate-400 font-medium font-sans">Next Renewal:</span>
                <span className="text-slate-500 font-semibold font-sans font-sans">30 Aug 2026</span>
              </div>
            </div>
          </div>
        </div>
      </div>    </div>
  );
}

/* ----------------------------- Tenant Detail Modal (Big Window) ----------------------------- */

function TenantDetailModal({ tenant, onClose, fetchData }) {
  const [customChatRate, setCustomChatRate] = useState(
    tenant.customChatSessionRate !== null && tenant.customChatSessionRate !== undefined 
      ? tenant.customChatSessionRate 
      : ""
  );
  const [customVoiceRate, setCustomVoiceRate] = useState(
    tenant.customVoiceCallRatePerMinute !== null && tenant.customVoiceCallRatePerMinute !== undefined 
      ? tenant.customVoiceCallRatePerMinute 
      : ""
  );
  const [actionLoading, setActionLoading] = useState(false);

  if (!tenant) return null;

  const getHeaders = () => {
    const token = localStorage.getItem("adminToken");
    return { headers: { Authorization: `Bearer ${token}` } };
  };

  const handleSavePricing = async (e) => {
    e.preventDefault();
    setActionLoading(true);
    try {
      const res = await axios.put(
        `${API_BASE}/api/admin/tenants/${tenant.id}/pricing`,
        {
          customChatSessionRate: customChatRate === "" ? null : parseFloat(customChatRate),
          customVoiceCallRatePerMinute: customVoiceRate === "" ? null : parseFloat(customVoiceRate)
        },
        getHeaders()
      );
      if (res.data?.success) {
        showSuccess(res.data.message);
        fetchData();
      }
    } catch (err) {
      console.error("Error updating pricing overrides:", err);
      showError(err.response?.data?.error || "Failed to update pricing overrides.");
    } finally {
      setActionLoading(false);
    }
  };

  const handleDownloadReport = async () => {
    try {
      const res = await axios.get(
        `${API_BASE}/api/admin/tenants/${tenant.id}/usage-report`,
        {
          ...getHeaders(),
          responseType: 'blob'
        }
      );
      const url = window.URL.createObjectURL(new Blob([res.data]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `tenant_${tenant.name.replace(/\s+/g, '_')}_usage_report.csv`);
      document.body.appendChild(link);
      link.click();
      link.remove();
    } catch (err) {
      console.error("Failed to download usage report:", err);
      showError("Failed to download usage report.");
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-fadeIn">
      <div className="bg-white rounded-2xl max-w-3xl w-full p-6 shadow-2xl space-y-6 max-h-[90vh] overflow-y-auto">
        
        {/* Header */}
        <div className="flex items-start justify-between border-b border-slate-100 pb-4">
          <div>
            <div className="flex items-center gap-3">
              <h2 className="text-xl font-extrabold text-slate-900">{tenant.name}</h2>
              <span className="rounded-full bg-[#714B67]/10 px-3 py-0.5 text-xs font-bold text-[#714B67] capitalize">
                {tenant.plan}
              </span>
              <StatusBadge status={tenant.status} />
            </div>
            <p className="text-xs text-slate-500 mt-1">{tenant.business || "Business Account"} • {tenant.email}</p>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={handleDownloadReport}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-bold transition-all shadow-sm cursor-pointer"
            >
              <Download size={14} className="text-[#714B67]" /> Download Usage CSV
            </button>
            <button
              onClick={onClose}
              className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600 transition-colors cursor-pointer"
            >
              <X size={20} />
            </button>
          </div>
        </div>

        {/* METRICS GRID */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-100">
            <p className="text-[11px] font-semibold text-slate-400 uppercase">Wallet Balance</p>
            <p className="text-lg font-bold text-slate-900 mt-1">₹{(tenant.walletBalance || 0).toFixed(2)}</p>
          </div>
          <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-100">
            <p className="text-[11px] font-semibold text-slate-400 uppercase font-sans">Total Sessions</p>
            <p className="text-lg font-bold text-[#714B67] mt-1">{tenant.totalSessionsUsed || 0}</p>
          </div>
          <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-100">
            <p className="text-[11px] font-semibold text-slate-400 uppercase font-sans">Active Agents</p>
            <p className="text-lg font-bold text-emerald-600 mt-1">{tenant.agents || 0}</p>
          </div>
          <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-100">
            <p className="text-[11px] font-semibold text-slate-400 uppercase font-sans">KB Items</p>
            <p className="text-lg font-bold text-sky-600 mt-1">{tenant.kbCount || 0}</p>
          </div>
        </div>

        {/* TENANT DETAILS TABLE */}
        <div className="rounded-xl border border-slate-100 bg-slate-50/50 p-4 space-y-2 text-xs">
          <h4 className="font-bold text-slate-700 uppercase tracking-wider mb-2 font-sans">Account Metadata</h4>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            <div><span className="text-slate-400 font-sans">Mobile:</span> <strong className="text-slate-800">{tenant.mobileNumber || "N/A"}</strong></div>
            <div><span className="text-slate-400 font-sans">Country:</span> <strong className="text-slate-800">{tenant.country || "India"}</strong></div>
            <div><span className="text-slate-400 font-sans">Category:</span> <strong className="text-slate-800">{tenant.category || "N/A"}</strong></div>
            <div><span className="text-slate-400 font-sans">2FA Status:</span> <strong className={tenant.is2faEnabled ? "text-emerald-600 font-sans" : "text-slate-400 font-sans"}>{tenant.is2faEnabled ? "Enabled" : "Disabled"}</strong></div>
            <div><span className="text-slate-400 font-sans">Approved:</span> <strong className={tenant.approved ? "text-emerald-600 font-sans" : "text-amber-600 font-sans"}>{tenant.approved ? "Yes" : "Pending"}</strong></div>
            <div><span className="text-slate-400 font-sans">Joined:</span> <strong className="text-slate-800 font-sans">{new Date(tenant.createdAt).toLocaleDateString()}</strong></div>
          </div>
        </div>

        {/* CUSTOM BILLING RATE OVERRIDES */}
        <form onSubmit={handleSavePricing} className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
          <div>
            <h4 className="text-xs font-black uppercase tracking-wider text-slate-800 flex items-center gap-1.5">
              ⚙️ Custom Tenant Billing Rates
            </h4>
            <p className="text-[11px] text-slate-400 font-medium mt-1 leading-normal font-sans">
              Override global pricing rules specifically for this tenant. Leave fields empty to revert to standard platform rates.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1.5 font-sans">Chat Session Override (₹ per 15-min block)</label>
              <input
                type="number"
                step="0.01"
                placeholder="e.g. 1.50 (Default: Global Rate)"
                value={customChatRate}
                onChange={(e) => setCustomChatRate(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:border-[#714B67] outline-none px-4 py-3 text-xs font-semibold text-slate-800 font-sans transition-all"
              />
            </div>
            <div>
              <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1.5 font-sans">Voice Call Override (₹ per minute)</label>
              <input
                type="number"
                step="0.01"
                placeholder="e.g. 4.00 (Default: Global Rate)"
                value={customVoiceRate}
                onChange={(e) => setCustomVoiceRate(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:border-[#714B67] outline-none px-4 py-3 text-xs font-semibold text-slate-800 font-sans transition-all"
              />
            </div>
          </div>

          <div className="flex justify-end pt-1">
            <button
              type="submit"
              disabled={actionLoading}
              className="px-5 py-2.5 rounded-xl bg-[#714B67] hover:bg-[#5a3b52] text-white font-bold text-xs shadow-sm transition-all cursor-pointer disabled:opacity-50 font-sans"
            >
              {actionLoading ? "Saving Custom Settings..." : "Save Custom Rates Override"}
            </button>
          </div>
        </form>

        {/* Footer actions */}
        <div className="flex justify-end pt-2 border-t border-slate-100">
          <button
            onClick={onClose}
            className="px-5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold transition-all cursor-pointer font-sans"
          >
            Close Window
          </button>
        </div>

      </div>
    </div>
  );
}

/* ----------------------------- Sidebar ----------------------------- */

function Sidebar({ activeTab, setActiveTab, setAuth }) {
  const [isCollapsed, setIsCollapsed] = useState(() => localStorage.getItem("superadmin_sidebar_collapsed") === "true");

  const toggleCollapse = () => {
    const nextVal = !isCollapsed;
    setIsCollapsed(nextVal);
    localStorage.setItem("superadmin_sidebar_collapsed", String(nextVal));
  };

  const navItems = [
    { id: "dashboard", label: "Dashboard", icon: LayoutGrid },
    { id: "tenants", label: "Tenant Management", icon: Users },
    { id: "session_management", label: "Session Management", icon: Clock },
    { id: "pending_requests", label: "Pending Requests", icon: FileSearch2 },
    { id: "llm", label: "LLM & Infrastructure", icon: Cpu },
    { id: "kb", label: "Knowledge Base Health", icon: Database },
    { id: "pricing", label: "Pricing & Subscriptions", icon: CreditCard },
  ];

  const handleLogout = () => {
    localStorage.removeItem('adminToken');
    if (setAuth) setAuth(false);
  };

  return (
    <aside className={`flex h-screen flex-shrink-0 flex-col border-r border-slate-200 bg-white transition-all duration-300 relative ${
      isCollapsed ? 'w-16' : 'w-64'
    }`}>
      {/* Collapse Toggle Button */}
      <button
        onClick={toggleCollapse}
        className="absolute -right-3 top-6 z-20 flex h-6 w-6 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-500 shadow-sm hover:bg-slate-50 hover:text-slate-700 transition-all cursor-pointer"
        title={isCollapsed ? "Expand Sidebar" : "Collapse Sidebar"}
      >
        {isCollapsed ? <ChevronRight size={14} /> : <ChevronLeft size={14} />}
      </button>

      <div className="flex flex-col border-b border-slate-100 px-4 py-5 items-center">
        {isCollapsed ? (
          <Bot size={24} className="text-[#714B67]" />
        ) : (
          <div className="flex flex-col items-start w-full px-2">
            <img src="/voxora_darkLogo.png" alt="Voxora" className="h-8 object-contain" />
            <p className="text-[10px] font-semibold tracking-wider text-slate-400 uppercase mt-1">Super Admin Panel</p>
          </div>
        )}
      </div>

      <nav className="flex-1 space-y-1 px-3 py-5 overflow-y-auto">
        {!isCollapsed && (
          <p className="px-3 pb-2 text-xs font-semibold uppercase tracking-wide text-slate-400">
            Platform
          </p>
        )}
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              onClick={() => setActiveTab(item.id)}
              title={isCollapsed ? item.label : ""}
              className={`flex w-full items-center gap-3 rounded-xl transition-all ${
                isCollapsed ? 'justify-center p-2.5' : 'px-3 py-2.5 text-sm font-medium'
              } ${
                active
                  ? "bg-[#714B67] text-white shadow-sm font-semibold"
                  : "text-slate-600 hover:bg-slate-50 hover:text-slate-800"
              }`}
            >
              <Icon size={18} className={active ? "text-white shrink-0" : "text-slate-400 shrink-0"} />
              {!isCollapsed && <span className="truncate">{item.label}</span>}
            </button>
          );
        })}
      </nav>

      <div className="border-t border-slate-100 p-3">
        <div className={`flex items-center rounded-xl bg-slate-50 p-2.5 ${isCollapsed ? 'justify-center' : 'justify-between'}`}>
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-full bg-[#714B67] text-sm font-semibold text-white shrink-0">
              SA
            </div>
            {!isCollapsed && (
              <div className="leading-tight text-left truncate">
                <p className="text-xs font-semibold text-slate-800 truncate">Admin</p>
                <p className="text-[10px] text-slate-400">Super Admin</p>
              </div>
            )}
          </div>
          {!isCollapsed && (
            <button 
              onClick={handleLogout}
              title="Log Out"
              className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 transition-colors cursor-pointer"
            >
              <LogOut size={16} />
            </button>
          )}
        </div>
      </div>
    </aside>
  );
}

/* ----------------------------- Main App ----------------------------- */

export default function SuperAdminDashboard({ setAuth }) {
  const [activeTab, setActiveTab] = useState("dashboard");
  const [data, setData] = useState({ totalUsers: 0, activeSubscriptions: 0, totalAgentsBuilt: 0, tenants: [] });
  const [loading, setLoading] = useState(true);
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);

  const getHeaders = () => {
    const token = localStorage.getItem("adminToken");
    return { headers: { Authorization: `Bearer ${token}` } };
  };

  const fetchData = async () => {
    try {
      setLoading(true);
      const res = await axios.get(`${API_BASE}/api/admin/dashboard`, getHeaders());
      setData(res.data);
    } catch (err) {
      console.error("Error fetching admin dashboard", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  useEffect(() => {
    const interceptor = axios.interceptors.response.use(
      (response) => response,
      (error) => {
        if (error.response && error.response.status === 401) {
          localStorage.removeItem("adminToken");
          setAuth(false);
        }
        return Promise.reject(error);
      }
    );
    return () => {
      axios.interceptors.response.eject(interceptor);
    };
  }, [setAuth]);

  const renderView = () => {
    switch (activeTab) {
      case "dashboard":
        return <Dashboard setActiveTab={setActiveTab} data={data} loading={loading} />;
      case "tenants":
        return <TenantManagement setAuth={setAuth} data={data} setData={setData} loading={loading} fetchData={fetchData} />;
      case "pricing":
        return <PricingManagement data={data} loading={loading} fetchData={fetchData} />;
      case "session_management":
        return <SessionManagementSettings setAuth={setAuth} />;
      case "pending_requests":
        return <PendingRequests setAuth={setAuth} />;
      case "llm":
        return <LLMMonitoring setAuth={setAuth} />;
      case "kb":
        return <KnowledgeBaseHealth setAuth={setAuth} />;
      default:
        return <TenantManagement setAuth={setAuth} />;
    }
  };

  return (
    <div className="flex h-screen overflow-hidden bg-slate-50 flex-col md:flex-row">
      {/* Mobile Header Bar */}
      <header className="flex h-16 shrink-0 items-center justify-between border-b border-slate-200 bg-white px-4 md:hidden">
        <div className="flex flex-col justify-center">
          <img src="/voxora_darkLogo.png" alt="Voxora" className="h-7 object-contain" />
          <p className="text-[9px] font-semibold tracking-wider text-slate-400 uppercase mt-0.5">Super Admin Panel</p>
        </div>
        <button
          onClick={() => setIsMobileSidebarOpen(true)}
          className="rounded-lg p-2 text-slate-600 hover:bg-slate-50 active:bg-slate-100 focus:outline-none"
        >
          <Menu size={20} />
        </button>
      </header>

      {/* Desktop Sidebar */}
      <div className="hidden md:block">
        <Sidebar activeTab={activeTab} setActiveTab={setActiveTab} setAuth={setAuth} />
      </div>

      {/* Mobile Drawer Overlay */}
      {isMobileSidebarOpen && (
        <div className="fixed inset-0 z-50 flex md:hidden">
          {/* Backdrop */}
          <div 
            className="fixed inset-0 bg-slate-950/40 backdrop-blur-xs transition-opacity duration-300"
            onClick={() => setIsMobileSidebarOpen(false)}
          />
          {/* Sidebar Drawer */}
          <div className="relative flex w-64 max-w-xs flex-1 flex-col bg-white shadow-2xl transition-transform duration-300 ease-in-out animate-slide-in">
            <div className="absolute right-3 top-4 z-10">
              <button
                onClick={() => setIsMobileSidebarOpen(false)}
                className="rounded-lg p-2 text-slate-400 hover:bg-slate-50 hover:text-slate-600 focus:outline-none"
              >
                <X size={18} />
              </button>
            </div>
            <Sidebar 
              activeTab={activeTab} 
              setActiveTab={(tab) => {
                setActiveTab(tab);
                setIsMobileSidebarOpen(false);
              }} 
              setAuth={setAuth} 
            />
          </div>
        </div>
      )}

      {/* Main Panel Content */}
      <main className="flex-1 overflow-y-auto p-4 md:p-8">{renderView()}</main>
    </div>
  );
}