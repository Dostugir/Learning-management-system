/**
 * Vite Configuration for SmartLearn LMS Frontend
 * 
 * - Configures the React plugin for JSX transformation
 * - Sets up a development server proxy so that all /api requests
 *   are forwarded to the backend server running on port 5000.
 *   This avoids CORS issues during local development.
 */

import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  /* ── Plugins ─────────────────────────────────────────────── */
  plugins: [react()],

  /* ── Dev-server settings ─────────────────────────────────── */
  server: {
    port: 5173, // Default Vite port
    proxy: {
      // Forward every request that starts with /api to the Express backend
      '/api': {
        target: 'http://localhost:5000',
        changeOrigin: true, // Set the Host header to the target
        secure: false,      // Allow self-signed certs in dev
      },
      '/media': {
        target: 'http://localhost:5000',
        changeOrigin: true,
        secure: false,
      },
      '/uploads': {
        target: 'http://localhost:5000',
        changeOrigin: true,
        secure: false,
      },
    },
  },
});
