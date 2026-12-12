import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { 
  Bot, Headphones, Rocket, BarChart2, Clock, PieChart, 
  Database, Key, CreditCard, BookOpen, Activity,
  Settings, LogOut, User, Sliders, ChevronLeft, ChevronRight, MessageSquare,
  Wallet
} from "lucide-react";
import { useFlowStore } from "../store/useFlowStore";
import ThemeToggleButton from "./ThemeToggleButton";

export default function Sidebar({ activeMenu }) {
  const navigate = useNavigate();
  const darkMode = useFlowStore((s) => s.darkMode);
  const toggleDarkMode = useFlowStore((s) => s.toggleDarkMode);
  const isPendingPayment = localStorage.getItem("pending_payment") === "true";
  const [isCollapsed, setIsCollapsed] = useState(() => localStorage.getItem("sidebar_collapsed") === "true");

  const toggleCollapse = () => {
    const nextVal = !isCollapsed;
    setIsCollapsed(nextVal);
    localStorage.setItem("sidebar_collapsed", String(nextVal));
  };

  const handleLogout = () => {
    localStorage.removeItem("livepos_token");
    navigate("/auth");
  };

  const sidebarMenus = [
    { icon: Bot, label: "AI Agent Matrix", path: "/dashboard", key: "dashboard" },
    { icon: Headphones, label: "Live Chat Workspace", path: "/livechat", key: "livechat" }, 
    { icon: Rocket, label: "Script", path: "/launch", key: "launch" },
    { icon: Wallet, label: "Wallet Settings", path: "/wallet", key: "wallet" },
    { icon: MessageSquare, label: "WhatsApp Settings", path: "/whatsapp", key: "whatsapp" },
    { icon: BarChart2, label: "Campaign Center", path: "/campaign", key: "campaign" },
    { icon: Clock, label: "Session History", path: "/history", key: "history" },
    { icon: PieChart, label: "Analyze Matrix", disabled: true, key: "analyze" },
    { icon: Sliders, label: "Voice Personas", path: "/persona", key: "persona" },
    { icon: Database, label: "Agent Store", path: "/agentstore", key: "agentstore" },
    { icon: Key, label: "Secret Manager", path: "/vaultgate", key: "vaultgate" },
    { icon: CreditCard, label: "Current Plan", path: "/plan", key: "plan" },
    { icon: BookOpen, label: "Documentation Hub", path: "/docs", key: "docs" },
  ];

  return (
    <aside className={`bg-[#ffffff] dark:bg-[#0f172a] border-r border-[#e2e8f0] dark:border-slate-800 flex flex-col shadow-sm z-20 shrink-0 select-none transition-all duration-300 ${
      isCollapsed ? 'w-16' : 'w-64'
    }`}>
      <div className="h-16 flex items-center justify-center px-4 border-b border-[#e2e8f0] dark:border-slate-800/80">
        <div className="flex items-center justify-center cursor-pointer" onClick={() => navigate("/")}>
          {isCollapsed ? (
            <Bot size={24} className="text-[#714B67] dark:text-white shrink-0" />
          ) : (
            <img src={darkMode ? "/voxora_lightLogo.png" : "/voxora_darkLogo.png"} alt="Voxora" className="h-8 object-contain" />
          )}
        </div>
      </div>
      
      {/* NAVIGATION ITEMS */}
      <nav className="flex-1 overflow-y-auto py-4 px-3 space-y-1">
        {sidebarMenus.map((menu) => {
          const isActive = activeMenu === menu.key;
          const isButtonDisabled = menu.disabled || (isPendingPayment && menu.key !== "plan");
          return (
            <button 
              key={menu.key} 
              type="button"
              disabled={isButtonDisabled}
              onClick={() => menu.path && navigate(menu.path)}
              className={`w-full flex items-center gap-3 rounded-xl text-sm font-semibold transition-all ${
                isCollapsed ? 'justify-center p-2.5' : 'px-4 py-2.5'
              } ${
                isActive 
                  ? 'bg-[#714B67] text-white shadow-md shadow-[#714B67]/20' 
                  : isButtonDisabled 
                    ? 'text-slate-300 dark:text-slate-655 cursor-not-allowed opacity-40' 
                    : 'text-slate-600 dark:text-slate-400 hover:bg-[#f8fafc] dark:hover:bg-slate-850 hover:text-slate-900 dark:hover:text-white'
              }`}
              title={isCollapsed ? menu.label : ""}
            >
              <menu.icon 
                size={18} 
                className={
                  isActive 
                    ? 'text-white shrink-0' 
                    : isButtonDisabled 
                      ? 'text-slate-200 dark:text-slate-700 shrink-0' 
                      : 'text-slate-400 dark:text-slate-500 shrink-0'
                } 
              />
              {!isCollapsed && <span className="truncate">{menu.label}</span>}
            </button>
          );
        })}
      </nav>

      {/* FOOTER ACTIONS */}
      <div className={`p-3 border-t border-[#e2e8f0] dark:border-slate-850 bg-[#f8fafc]/60 dark:bg-slate-900/30 flex flex-col gap-1.5 font-sans items-center ${
        isCollapsed ? 'py-4 gap-3' : ''
      }`}>
        
        {/* Theme Toggle */}
        {isCollapsed ? (
          <ThemeToggleButton variant="circle" start="top-right" size={32} />
        ) : (
          <div className="w-full flex items-center justify-between px-4 py-2.5 rounded-xl border border-[#e2e8f0] dark:border-slate-800 bg-[#ffffff] dark:bg-[#0f172a]">
            <span className="text-xs font-black uppercase tracking-wider text-slate-500 dark:text-slate-400">
              {darkMode ? 'Dark' : 'Light'}
            </span>
            <ThemeToggleButton variant="circle" start="top-right" size={32} />
          </div>
        )}

        {/* Profile Settings */}
        {isCollapsed ? (
          <button 
            onClick={() => navigate('/profile')}
            disabled={isPendingPayment}
            className={`p-2 rounded-xl border border-[#e2e8f0] dark:border-slate-800 bg-[#ffffff] dark:bg-[#0f172a] shadow-sm hover:bg-[#f8fafc] dark:hover:bg-slate-855 transition-all text-slate-605 dark:text-slate-300 ${
              activeMenu === "profile" ? 'border-[#714B67] bg-[#714B67] text-white shadow-md' : ''
            }`}
            title="Edit Profile Settings"
          >
            <Settings size={18} />
          </button>
        ) : activeMenu === "profile" ? (
          <button 
            disabled={true}
            className="w-full flex items-center gap-3 px-4 py-2.5 rounded-xl text-xs font-black uppercase tracking-wider text-white border border-[#714B67] bg-[#714B67] shadow-md shadow-[#714B67]/20"
          >
            <User size={14} />
            <span>Profile Settings</span>
          </button>
        ) : (
          <button 
            onClick={() => navigate('/profile')}
            disabled={isPendingPayment}
            className={`w-full flex items-center gap-3 px-4 py-2.5 rounded-xl text-xs font-black uppercase tracking-wider border border-[#e2e8f0] dark:border-slate-800 bg-[#ffffff] dark:bg-[#0f172a] shadow-sm hover:bg-[#f8fafc] dark:hover:bg-slate-855 transition-all text-slate-600 dark:text-slate-300 cursor-pointer`}
          >
            <Settings size={14} className="text-slate-400 dark:text-slate-500" />
            <span>Edit Profile</span>
          </button>
        )}
        
        {/* Logout and Collapse Toggle Group */}
        {isCollapsed ? (
          <div className="w-full border-t border-[#e2e8f0] dark:border-slate-850 pt-3 flex flex-col items-center gap-3">
            <button 
              onClick={handleLogout} 
              className="p-1 text-slate-400 hover:text-[#714B67] transition-colors cursor-pointer"
              title="Logout System"
            >
              <LogOut size={18} />
            </button>
            <button 
              onClick={toggleCollapse} 
              className="p-1 text-slate-400 hover:text-[#714B67] dark:text-slate-500 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-all cursor-pointer"
              title="Expand Sidebar"
            >
              <ChevronRight size={18} />
            </button>
          </div>
        ) : (
          <div className="w-full border-t border-[#e2e8f0] dark:border-slate-850 pt-2 flex items-center justify-between">
            <button 
              onClick={handleLogout} 
              className="flex items-center gap-2.5 px-2 py-1 text-xs font-bold text-slate-400 hover:text-[#714B67] transition-colors cursor-pointer"
            >
              <LogOut size={16} /> Logout
            </button>
            <button 
              onClick={toggleCollapse} 
              className="p-1.5 text-slate-400 hover:text-[#714B67] dark:text-slate-500 hover:bg-slate-50 dark:hover:bg-slate-800 rounded-lg transition-colors cursor-pointer"
              title="Collapse Sidebar"
            >
              <ChevronLeft size={16} />
            </button>
          </div>
        )}
      </div>
    </aside>
  );
}
