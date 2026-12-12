/**
 * AuthContext.jsx — Authentication Context & Provider
 * 
 * Purpose:
 *   Centralises all authentication state and logic for the SmartLearn
 *   LMS.  Any component in the tree can call `useAuth()` to access
 *   the current user, token, loading flag, and auth actions (login,
 *   register, logout, updateProfile).
 * 
 * State stored:
 *   • user     – The full user profile object (null when logged out)
 *   • token    – JWT string (null when logged out)
 *   • loading  – true while we're checking / fetching credentials
 * 
 * Persistence:
 *   The JWT token and a lightweight user snapshot are saved in
 *   localStorage so the session survives page reloads.
 */

import React, { createContext, useState, useEffect, useContext, useCallback } from 'react';
import API from '../api/axios';
import toast from 'react-hot-toast';
import { disconnectSocket } from '../utils/socket';

/* ── Create the context ────────────────────────────────────── */
const AuthContext = createContext(null);

/* ── Custom hook for consuming components ──────────────────── */
export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>');
  return ctx;
};

/* ── Provider component ────────────────────────────────────── */
export const AuthProvider = ({ children }) => {
  /* ── Local state ───────────────────────────────────────── */
  const [user, setUser]       = useState(null);
  const [token, setToken]     = useState(localStorage.getItem('smartlearn_token'));
  const [loading, setLoading] = useState(true); // true until initial check finishes

  /* ────────────────────────────────────────────────────────
   * On mount (or when token changes): if a token exists in
   * localStorage, try to fetch the user's profile from the
   * backend to restore the session.
   * ──────────────────────────────────────────────────────── */
  const refreshUser = useCallback(async () => {
    if (!token) {
      setLoading(false);
      return null;
    }

    try {
      const { data } = await API.get('/auth/profile');
      const nextUser = data.user || data;
      setUser(nextUser);
      localStorage.setItem('smartlearn_user', JSON.stringify(nextUser));
      return nextUser;
    } catch (err) {
      // Token is invalid / expired — clear everything
      console.error('Failed to load user profile:', err);
      localStorage.removeItem('smartlearn_token');
      localStorage.removeItem('smartlearn_user');
      setToken(null);
      setUser(null);
      return null;
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    refreshUser();
  }, [refreshUser]);

  /* ────────────────────────────────────────────────────────
   * login — POST credentials, persist token + user.
   * ──────────────────────────────────────────────────────── */
  const login = useCallback(async (email, password) => {
    try {
      const { data } = await API.post('/auth/login', { email, password });

      // Persist to localStorage
      localStorage.setItem('smartlearn_token', data.token);
      localStorage.setItem('smartlearn_user', JSON.stringify(data.user));

      // Update React state
      setToken(data.token);
      setUser(data.user);

      toast.success(`Welcome back, ${data.user.firstName}!`);
      return { success: true };
    } catch (err) {
      const msg = err.response?.data?.message || 'Login failed. Please try again.';
      toast.error(msg);
      return { success: false, message: msg };
    }
  }, []);

  /* ────────────────────────────────────────────────────────
   * register — POST new account, persist token + user.
   * ──────────────────────────────────────────────────────── */
  const persistSession = (data) => {
    localStorage.setItem('smartlearn_token', data.token);
    localStorage.setItem('smartlearn_user', JSON.stringify(data.user));
    setToken(data.token);
    setUser(data.user);
  };

  const register = useCallback(async (userData) => {
    try {
      const { data } = await API.post('/auth/register', userData);

      // Email verification required: no account yet, a 6-digit code was emailed
      if (data.verificationRequired) {
        return { success: true, verificationRequired: true, ...data };
      }

      persistSession(data);
      toast.success('Account created successfully!');
      return { success: true };
    } catch (err) {
      const body = err.response?.data || {};
      const msg = body.message || 'Registration failed. Please try again.';
      // A code was sent moments ago — go straight to the code step
      if (body.verificationRequired && body.retryAfter) {
        return { success: true, verificationRequired: true, ...body };
      }
      toast.error(msg);
      return { success: false, message: msg };
    }
  }, []);

  /* ────────────────────────────────────────────────────────
   * verifySignup — confirm the emailed code, create account, sign in.
   * ──────────────────────────────────────────────────────── */
  const verifySignup = useCallback(async (email, otp) => {
    try {
      const { data } = await API.post('/auth/register/verify', { email, otp });
      persistSession(data);
      toast.success(data.message || 'Email verified — welcome!');
      return { success: true };
    } catch (err) {
      const body = err.response?.data || {};
      return { success: false, message: body.message || 'That code did not work.', expired: Boolean(body.expired) };
    }
  }, []);

  /* ────────────────────────────────────────────────────────
   * logout — Clear everything and redirect to home.
   * ──────────────────────────────────────────────────────── */
  const logout = useCallback(() => {
    localStorage.removeItem('smartlearn_token');
    localStorage.removeItem('smartlearn_user');
    disconnectSocket();
    setToken(null);
    setUser(null);
    toast.success('Logged out successfully');
  }, []);

  /* ────────────────────────────────────────────────────────
   * updateProfile — PATCH user fields and refresh local state.
   * ──────────────────────────────────────────────────────── */
  const updateProfile = useCallback(async (updates) => {
    try {
      const { data } = await API.put('/auth/profile', updates);
      const updatedUser = data.user || data;

      localStorage.setItem('smartlearn_user', JSON.stringify(updatedUser));
      setUser(updatedUser);

      toast.success('Profile updated!');
      return { success: true };
    } catch (err) {
      const msg = err.response?.data?.message || 'Failed to update profile.';
      toast.error(msg);
      return { success: false, message: msg };
    }
  }, []);

  /* ── Convenience booleans ──────────────────────────────── */
  const isAuthenticated = !!user && !!token;
  const isAdmin         = user?.role === 'admin';
  const isInstructor    = user?.role === 'instructor';
  const isStudent       = user?.role === 'student';

  /* ── Context value ─────────────────────────────────────── */
  const value = {
    user,
    token,
    loading,
    login,
    register,
    verifySignup,
    logout,
    updateProfile,
    refreshUser,
    isAuthenticated,
    isAdmin,
    isInstructor,
    isStudent,
  };

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
};

export default AuthContext;
