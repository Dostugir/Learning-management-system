/**
 * main.jsx — Application Entry Point
 * 
 * Mounts the root <App /> component inside a BrowserRouter so that
 * React Router can manage client-side navigation. Also imports the
 * global Tailwind stylesheet.
 */

import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import App from './App';
import './index.css';

/* ── Bootstrap the React application ────────────────────────── */
ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </React.StrictMode>
);
