/**
 * @file App.jsx
 * @description Main application entrypoint. Configures React Router, sets up protected and public routes, 
 * handles global theme toggling (dark/light), and mounts major features/pages like Dashboard, Studio, and LiveChat.
 */
import React, { useEffect } from "react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import Auth from "./pages/Auth";
import LandingPage from "./pages/LandingPage";
import Dashboard from "./pages/Dashboard";
import DemoPage from "./pages/DemoPage";
import FixedFlow from "./FixedFlow";
import AgenticFlow from "./AgenticFlow";
import Launch from "./pages/Launch";
import LiveTerminalWorkspace from "./pages/LiveTerminalWorkspace";
import LiveTerminalWorkspacePools from "./pages/LiveTerminalWorkspacePools";
import CampaignCenter from "./pages/CampaignCenter";
import SessionHistory from "./pages/SessionHistory";
import Profile from "./pages/Profile";
import ModelManagement from "./pages/ModelManagement";
import VaultGate from "./pages/VaultGate";
import DocsPage from "./pages/Docs/DocsPage";
import CurrentPlan from "./pages/CurrentPlan";
import Persona from "./pages/Persona";
import API from "./utils/apiClient";
import CookieBanner from "./components/CookieBanner";
import WhatsappSettings from "./pages/WhatsappSettings";
import WalletSettings from "./pages/WalletSettings";

const ProtectedRoute = ({ children, isPlanPage = false }) => {
  const token = localStorage.getItem("livepos_token");
  if (!token) return <Navigate to="/auth" replace />;

  const isPendingPayment = localStorage.getItem("pending_payment") === "true";
  if (isPendingPayment && !isPlanPage) {
    return <Navigate to="/plan" replace />;
  }

  return children;
};

export default function App() {
  useEffect(() => {
    const isDark = localStorage.getItem('theme') === 'dark';
    if (isDark) {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  }, []);

  // Concurrent session active checker on window focus and interval
  useEffect(() => {
    const token = localStorage.getItem("livepos_token");
    if (!token) return;

    const checkSession = async () => {
      if (window.location.pathname === "/auth" || window.location.pathname === "/login" || window.location.pathname === "/") {
        return;
      }
      try {
        await API.get('/auth/me');
      } catch (err) {
        // Interceptor automatically handles redirect if it is a dual login 401 error
      }
    };

    const interval = setInterval(checkSession, 10000);
    window.addEventListener('focus', checkSession);

    return () => {
      clearInterval(interval);
      window.removeEventListener('focus', checkSession);
    };
  }, []);

  // 30-minute Idle Session Expiry Hook
  useEffect(() => {
    const token = localStorage.getItem("livepos_token");
    if (!token) return;

    let timeoutId;
    const idleTime = 30 * 60 * 1000; // 30 minutes in milliseconds

    const handleLogout = () => {
      if (window.location.pathname === "/auth" || window.location.pathname === "/login" || window.location.pathname === "/") {
        return;
      }
      localStorage.removeItem("livepos_token");
      localStorage.removeItem("pending_payment");
      localStorage.setItem("session_expired_idle", "true");
      window.location.href = "/auth";
    };

    const resetTimer = () => {
      if (window.location.pathname === "/auth" || window.location.pathname === "/login" || window.location.pathname === "/") {
        if (timeoutId) clearTimeout(timeoutId);
        return;
      }
      if (timeoutId) clearTimeout(timeoutId);
      timeoutId = setTimeout(handleLogout, idleTime);
    };

    const events = ["mousemove", "keydown", "click", "scroll", "touchstart"];
    events.forEach((event) => window.addEventListener(event, resetTimer));

    resetTimer();

    return () => {
      if (timeoutId) clearTimeout(timeoutId);
      events.forEach((event) => window.removeEventListener(event, resetTimer));
    };
  }, []);

  return (
    <BrowserRouter>
      <Routes>
        {/* Public Landing Page */}
        <Route path="/" element={<LandingPage />} />

        {/* Public Authentication Channel */}
        <Route path="/auth" element={<Auth />} />
        <Route path="/login" element={<Auth />} />
        
        {/* Protected Profile Page */}
        <Route
          path="/profile"
          element={
            <ProtectedRoute>
              <Profile />
            </ProtectedRoute>
          }
        />

        <Route
          path="/history"
          element={
            <ProtectedRoute>
              <SessionHistory />
            </ProtectedRoute>
          }
        />

        {/* Protected Dashboard Command Center */}
        <Route
          path="/dashboard"
          element={
            <ProtectedRoute>
              <Dashboard />
            </ProtectedRoute>
          }
        />

        {/* Protected Launch Route */}
        <Route
          path="/launch"
          element={
            <ProtectedRoute>
              <Launch />
            </ProtectedRoute>
          }
        />

        {/* Protected Live Agent Transfer Hub */}
        <Route
          path="/livechat/terminal"
          element={
            <ProtectedRoute>
              <LiveTerminalWorkspace />
            </ProtectedRoute>
          }
        />

        {/* Protected Live Agent Pools Hub */}
        <Route
          path="/livechat"
          element={
            <ProtectedRoute>
              <LiveTerminalWorkspacePools />
            </ProtectedRoute>
          }
        />

        {/* WhatsApp Settings Page */}
        <Route
          path="/whatsapp"
          element={
            <ProtectedRoute>
              <WhatsappSettings />
            </ProtectedRoute>
          }
        />

        {/* 🚀 NEW: Protected Campaign Center Node Matrix */}
        <Route
          path="/campaign"
          element={
            <ProtectedRoute>
              <CampaignCenter />
            </ProtectedRoute>
          }
        />

        <Route
          path="/wallet"
          element={
            <ProtectedRoute>
              <WalletSettings />
            </ProtectedRoute>
          }
        />

        <Route
          path="/agentstore"
          element={
            <ProtectedRoute>
              <ModelManagement />
            </ProtectedRoute>
          }
        />

        <Route
          path="/vaultgate"
          element={
            <ProtectedRoute>
              <VaultGate />
            </ProtectedRoute>
          }
        />

        <Route
          path="/plan"
          element={
            <ProtectedRoute isPlanPage={true}>
              <CurrentPlan />
            </ProtectedRoute>
          }
        />

        <Route
          path="/persona"
          element={
            <ProtectedRoute>
              <Persona />
            </ProtectedRoute>
          }
        />

        <Route
          path="/docs"
          element={
            <ProtectedRoute>
              <DocsPage />
            </ProtectedRoute>
          }
        />

        {/* Explicitly mount clean URL paths guarded by token validation */}
        <Route
          path="/fixedflow/:id"
          element={
            <ProtectedRoute>
              <FixedFlow />
            </ProtectedRoute>
          }
        />

          <Route
            path="/agenticflow/:id"
            element={
              <ProtectedRoute>
                <AgenticFlow />
              </ProtectedRoute>
            }
          />

        {/* Protected Interactive Sandbox Simulator */}
        <Route
          path="/demo/:agentId"
          element={
            <ProtectedRoute>
              <DemoPage />
            </ProtectedRoute>
          }
        />

        {/* Protected Interactive Sandbox Simulator for Agentic Flow */}
        <Route
          path="/agentic-demo/:agentId"
          element={
            <ProtectedRoute>
              <DemoPage />
            </ProtectedRoute>
          }
        />

        {/* Fallback Catch — unknown routes go to dashboard if logged in */}
        <Route path="*" element={<Navigate to="/dashboard" replace />} />
      </Routes>
      <CookieBanner />
    </BrowserRouter>
  );
}
