/**
 * GuestRoute.jsx — Guest-Only Route Guard Component
 *
 * Purpose:
 *   Wraps authentication routes (/login, /register, /forgot-password) so
 *   already-authenticated users are redirected away instead of seeing
 *   sign-in forms while logged in.
 *
 * Behaviour:
 *   1. While auth state is loading -> show a spinner (prevents form flash)
 *   2. If authenticated -> redirect to safe location.state.from or /dashboard
 *   3. Otherwise -> render children
 */

import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import LoadingSpinner from '../common/LoadingSpinner';

const AUTH_PATH_PREFIXES = ['/login', '/register', '/forgot-password', '/reset-password'];

const isAuthPath = (pathname = '') =>
  AUTH_PATH_PREFIXES.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`));

const GuestRoute = ({ children }) => {
  const { isAuthenticated, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return <LoadingSpinner text="Checking session..." />;
  }

  if (isAuthenticated) {
    const fromPath = location.state?.from?.pathname;
    const fromSearch = location.state?.from?.search || '';
    const isSafeFrom =
      typeof fromPath === 'string' &&
      fromPath.startsWith('/') &&
      !fromPath.startsWith('//') &&
      !isAuthPath(fromPath);
    const target = isSafeFrom ? `${fromPath}${fromSearch}` : '/dashboard';
    return <Navigate to={target} replace />;
  }

  return children;
};

export default GuestRoute;
