/**
 * ============================================================
 * SmartLearn LMS - Reusable Viewport-Centered Modal Component
 * ============================================================
 *
 * Renders via a React Portal directly into `document.body` so
 * `position: fixed` is never trapped by ancestor `transform`
 * or `overflow` rules and always floats above the sticky Navbar.
 *
 * Automatically sizes to fit compact content and caps height to
 * the live dynamic viewport (`100dvh`) with internal scrolling
 * when content is taller than the screen.
 *
 * @component
 */

import React, { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { HiOutlineX } from 'react-icons/hi';

let openModalCount = 0;
let prevBodyOverflow = '';

const Modal = ({ isOpen, onClose, title, children, maxWidth = 'max-w-xl' }) => {
  // Close on Escape key
  useEffect(() => {
    if (!isOpen) return undefined;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        onClose?.();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  // Lock background page scroll cleanly (safe for nested modals)
  useEffect(() => {
    if (!isOpen) return undefined;
    if (openModalCount === 0) {
      prevBodyOverflow = document.body.style.overflow;
      document.body.style.overflow = 'hidden';
    }
    openModalCount += 1;

    return () => {
      openModalCount = Math.max(0, openModalCount - 1);
      if (openModalCount === 0) {
        document.body.style.overflow = prevBodyOverflow;
      }
    };
  }, [isOpen]);

  if (!isOpen || typeof document === 'undefined') return null;

  return createPortal(
    <div
      className="fixed inset-0 z-[9999] flex items-center justify-center p-3 sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-label={typeof title === 'string' ? title : 'Dialog'}
    >
      {/* Full-viewport backdrop */}
      <div
        className="fixed inset-0 bg-black/60 backdrop-blur-sm transition-opacity"
        onClick={onClose}
      />

      {/* Auto-fitting dialog panel */}
      <div
        className={`relative z-10 w-full ${maxWidth} max-h-[calc(100dvh-1.5rem)] sm:max-h-[calc(100dvh-2.5rem)] flex flex-col bg-white rounded-2xl shadow-2xl border border-gray-100 overflow-hidden animate-modal-pop`}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Pinned Header */}
        <div className="shrink-0 flex items-center justify-between gap-3 px-5 py-3.5 border-b border-gray-100 bg-gray-50/70">
          <h3 className="text-base sm:text-lg font-bold text-gray-800 truncate">{title}</h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="shrink-0 p-1.5 rounded-lg text-gray-400 hover:text-gray-700 hover:bg-gray-200/70 transition"
          >
            <HiOutlineX className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Body (auto-fits small content, scrolls only when taller than screen) */}
        <div className="p-5 overflow-y-auto overscroll-contain flex-1 min-h-0">
          {children}
        </div>
      </div>
    </div>,
    document.body
  );
};

export default Modal;
