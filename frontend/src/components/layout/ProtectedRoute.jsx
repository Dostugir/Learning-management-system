/**
 * ProtectedRoute.jsx — Route Guard Component
 * 
 * Purpose:
 *   Wraps a route's content so that only authenticated users can access
 *   it.  Optionally restricts access to specific roles (e.g. only
 *   instructors or admins).
 * 
 * Props:
 *   • children      – The component / JSX to render when access is granted
 *   • allowedRoles  – (optional) Array of role strings, e.g. ['instructor', 'admin'].
 *                     If omitted, any authenticated user may access the route.
 * 
 * Behaviour:
 *   1. While auth state is loading → show a spinner
 *   2. If not authenticated → redirect to /login
 *   3. If authenticated but role not in allowedRoles → show "Access Denied"
 *   4. Otherwise → render children
 */

import React from 'react';
import { Navigate, Link, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import LoadingSpinner from '../common/LoadingSpinner';
import { HiOutlineShieldExclamation } from 'react-icons/hi';

const ProtectedRoute = ({ children, allowedRoles }) => {
  const { isAuthenticated, user, loading } = useAuth();
  const location = useLocation();

  /* ── 1. Loading state — auth hasn't finished checking yet ── */
  if (loading) {
    return <LoadingSpinner text="Checking authentication..." />;
  }

  /* ── 2. Not logged in — redirect to login ──────────────── */
  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  /* ── 3. Role check (if allowedRoles was provided) ──────── */
  if (allowedRoles && allowedRoles.length > 0 && !allowedRoles.includes(user?.role)) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50 px-4">
        <div className="text-center max-w-md">
          {/* Shield icon */}
          <div className="w-20 h-20 mx-auto mb-6 bg-red-100 rounded-full flex items-center justify-center">
            <HiOutlineShieldExclamation className="w-10 h-10 text-red-500" />
          </div>

          <h1 className="text-2xl font-heading font-bold text-dark-800 mb-2">
            Access Denied
          </h1>
          <p className="text-dark-400 mb-6">
            You do not have permission to view this page. This area is restricted
            to <span className="font-semibold">{allowedRoles.join(', ')}</span> users.
          </p>

          <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
            <Link
              to="/dashboard"
              className="px-6 py-2.5 bg-primary-600 hover:bg-primary-700 text-white rounded-lg text-sm font-medium transition-colors"
            >
              Go to Dashboard
            </Link>
            <Link
              to="/"
              className="px-6 py-2.5 border border-gray-300 hover:bg-gray-50 text-dark-600 rounded-lg text-sm font-medium transition-colors"
            >
              Go Home
            </Link>
          </div>
        </div>
      </div>
    );
  }

  /* ── 4. Access granted ─────────────────────────────────── */
  return children;
};

export default ProtectedRoute;
