/**
 * LoadingSpinner.jsx — Centred Loading Animation
 * 
 * Purpose:
 *   A full-section or inline spinner used while data is being fetched
 *   or an async operation is in progress.
 * 
 * Props:
 *   • text (string, optional) – Message displayed below the spinner
 *   • size (string, optional) – "sm" | "md" | "lg" — defaults to "md"
 *   • fullScreen (bool, optional) – If true, centres vertically on the viewport
 */

import React from 'react';

const LoadingSpinner = ({ text = 'Loading...', size = 'md', fullScreen = false }) => {
  /* Map size prop to Tailwind dimension classes */
  const sizeMap = {
    sm: 'w-6 h-6 border-2',
    md: 'w-10 h-10 border-3',
    lg: 'w-16 h-16 border-4',
  };

  const spinnerClass = sizeMap[size] || sizeMap.md;

  return (
    <div
      className={`flex flex-col items-center justify-center ${
        fullScreen ? 'min-h-screen' : 'py-20'
      }`}
    >
      {/* Spinning circle */}
      <div
        className={`${spinnerClass} border-primary-200 border-t-primary-600 rounded-full animate-spin`}
      />

      {/* Optional text beneath the spinner */}
      {text && (
        <p className="mt-4 text-sm text-dark-400 animate-pulse">{text}</p>
      )}
    </div>
  );
};

export default LoadingSpinner;
