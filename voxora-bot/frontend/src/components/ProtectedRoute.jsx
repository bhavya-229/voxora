import React from 'react';
import { Navigate, Outlet } from 'react-router-dom';

export default function ProtectedRoute() {
  // Check if our secure session token exists in local storage
  const token = localStorage.getItem("livepos_token");

  // If no token is detected, bounce them out to the login interface instantly
  if (!token) {
    return <Navigate to="/auth" replace />;
  }

  // If validated, render the child route layout components smoothly
  return <Outlet />;
}