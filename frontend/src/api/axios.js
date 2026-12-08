/**
 * axios.js — Centralised Axios Instance
 * 
 * Creates a pre-configured Axios instance that:
 * 1. Points every request at the backend API (http://localhost:5000/api)
 * 2. Automatically attaches the JWT token from localStorage as a
 *    Bearer token on every outgoing request.
 * 3. Intercepts 401 responses (expired / invalid token) and redirects
 *    the user to the login page after clearing stale credentials.
 */

import axios from 'axios';

/* ── Create the shared instance ────────────────────────────── */
const API = axios.create({
  // Override per environment with VITE_API_URL (e.g. https://api.example.com/api)
  baseURL: import.meta.env.VITE_API_URL || 'http://localhost:5000/api',
  headers: {
    'Content-Type': 'application/json',
  },
});

/* ── Request interceptor: attach JWT ───────────────────────── */
API.interceptors.request.use(
  (config) => {
    // Read the token saved by AuthContext on login / register
    const token = localStorage.getItem('smartlearn_token');

    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }

    return config;
  },
  (error) => Promise.reject(error)
);

/* ── Response interceptor: handle 401 (Unauthorized) ───────── */
API.interceptors.response.use(
  (response) => response, // Pass successful responses through
  (error) => {
    if (error.response && error.response.status === 401) {
      // Clear stored credentials
      localStorage.removeItem('smartlearn_token');
      localStorage.removeItem('smartlearn_user');

      // Redirect to login — only if we are NOT already on /login
      if (window.location.pathname !== '/login') {
        window.location.href = '/login';
      }
    }

    return Promise.reject(error);
  }
);

export default API;
