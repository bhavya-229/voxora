import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import Login from './pages/Login.jsx';
import ChatWorkspace from './pages/ChatWorkspace.jsx';

const ProtectedRoute = ({ children }) => {
  const token = localStorage.getItem('livechat_staff_token');
  return token ? children : <Navigate to="/login" replace />;
};

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route
          path="/workspace"
          element={
            <ProtectedRoute>
              <ChatWorkspace />
            </ProtectedRoute>
          }
        />
        <Route path="/" element={<Navigate to="/workspace" replace />} />
        <Route path="*" element={<Navigate to="/workspace" replace />} />
      </Routes>
    </BrowserRouter>
  );
}
