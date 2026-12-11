/**
 * main.jsx — Application Entry Point
 * 
 * Mounts the root <App /> component inside BrowserRouter and AuthProvider so that
 * React Router can manage client-side navigation and all components have access
 * to authentication state. Also imports the global Tailwind stylesheet.
 */

import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { NavigationProvider } from './context/NavigationContext';
import App from './App';
import './index.css';

/* ── Bootstrap the React application ────────────────────────── */
ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <BrowserRouter>
      <AuthProvider>
        <NavigationProvider>
          <App />
        </NavigationProvider>
      </AuthProvider>
    </BrowserRouter>
  </React.StrictMode>
);
