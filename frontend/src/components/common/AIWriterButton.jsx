/**
 * ============================================================
 * SmartLearn Academy - Reusable Inline AI Writer Popover
 * ============================================================
 *
 * Drop next to any form field label to give Students, Instructors,
 * and Admins 1-click AI drafting, polishing, shortening, expanding,
 * formal rewriting, custom hints, and instant Undo.
 *
 * Renders its popover via a React Portal anchored to the button so
 * it never clips inside modals, cards, or scrolled containers.
 */

import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import toast from 'react-hot-toast';
import { HiOutlineSparkles, HiOutlineReply, HiOutlineX } from 'react-icons/hi';
import API from '../../api/axios';

const AIWriterButton = ({
  value = '',
  onChange,
  fieldType = 'general',
  fieldLabel = '',
  context = {},
  maxLength = 1200,
  placeholder = 'Optional hint (e.g. bonus for top project)...',
  size = 'sm',
  disabled = false,
}) => {
  const triggerRef = useRef(null);
  const popoverRef = useRef(null);

  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [instruction, setInstruction] = useState('');
  const [previousValue, setPreviousValue] = useState(null);
  const [coords, setCoords] = useState({ top: 0, left: 0, width: 280 });

  const hasText = String(value || '').trim().length > 0;

  const updatePosition = useCallback(() => {
    const el = triggerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const popWidth = Math.min(290, window.innerWidth - 16);
    const estHeight = hasText ? 230 : 175;

    let left = rect.right - popWidth;
    left = Math.max(8, Math.min(left, window.innerWidth - popWidth - 8));

    const spaceBelow = window.innerHeight - rect.bottom;
    let top =
      spaceBelow >= estHeight + 10 || rect.top < estHeight
        ? rect.bottom + 6
        : rect.top - estHeight - 6;
    top = Math.max(8, Math.min(top, window.innerHeight - 120));

    setCoords({ top, left, width: popWidth });
  }, [hasText]);

  useLayoutEffect(() => {
    if (open) updatePosition();
  }, [open, updatePosition]);

  useEffect(() => {
    if (!open) return undefined;
    const onOutside = (e) => {
      if (
        triggerRef.current?.contains(e.target) ||
        popoverRef.current?.contains(e.target)
      ) {
        return;
      }
      setOpen(false);
    };
    const onKey = (e) => {
      if (e.key === 'Escape') setOpen(false);
    };
    const onScrollOrResize = () => updatePosition();

    document.addEventListener('mousedown', onOutside);
    window.addEventListener('keydown', onKey);
    window.addEventListener('scroll', onScrollOrResize, true);
    window.addEventListener('resize', onScrollOrResize);
    return () => {
      document.removeEventListener('mousedown', onOutside);
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('scroll', onScrollOrResize, true);
      window.removeEventListener('resize', onScrollOrResize);
    };
  }, [open, updatePosition]);

  const runAction = async (action, customHint = '') => {
    if (loading || disabled) return;
    try {
      setLoading(true);
      const { data } = await API.post('/ai/write', {
        fieldType,
        fieldLabel,
        action,
        currentText: String(value || ''),
        instruction: String(customHint || instruction || '').trim(),
        context,
        maxLength,
      });
      if (typeof data?.text === 'string' && data.text.trim()) {
        setPreviousValue(String(value || ''));
        onChange?.(data.text);
        setInstruction('');
        setOpen(false);
        toast.success(
          data?.meta?.usedFallback
            ? 'AI Writer drafted text (offline template)'
            : 'AI Writer applied!'
        );
      } else {
        toast.error('AI Writer returned empty text.');
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'AI Writer is temporarily unavailable.');
    } finally {
      setLoading(false);
    }
  };

  const handleUndo = () => {
    if (previousValue === null) return;
    onChange?.(previousValue);
    setPreviousValue(null);
    toast.success('Restored previous text.');
  };

  const handleCustomSubmit = (e) => {
    e.preventDefault();
    e.stopPropagation();
    runAction(hasText ? 'improve' : 'draft', instruction);
  };

  const btnClasses =
    size === 'xs'
      ? 'px-2 py-0.5 text-[10px] gap-1'
      : 'px-2.5 py-1 text-[11px] gap-1';

  return (
    <span className="inline-flex items-center gap-1.5 shrink-0">
      {previousValue !== null && (
        <button
          type="button"
          onClick={handleUndo}
          title="Undo last AI edit"
          className={`inline-flex items-center rounded-full border border-surface-border bg-white hover:bg-surface-sand text-dark-600 font-semibold transition ${btnClasses}`}
        >
          <HiOutlineReply className="w-3 h-3" />
          <span>Undo</span>
        </button>
      )}

      <button
        ref={triggerRef}
        type="button"
        disabled={disabled || loading}
        onClick={() => setOpen((prev) => !prev)}
        className={`inline-flex items-center rounded-full border border-indigo-200 bg-gradient-to-r from-indigo-50 via-violet-50 to-indigo-50 hover:from-indigo-100 hover:to-violet-100 text-indigo-700 font-bold shadow-xs transition disabled:opacity-60 ${btnClasses}`}
        title="Draft or improve this text with AI"
      >
        <HiOutlineSparkles className={`w-3.5 h-3.5 text-indigo-600 ${loading ? 'animate-spin' : ''}`} />
        <span>{loading ? 'Writing...' : 'AI Writer'}</span>
      </button>

      {open &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            ref={popoverRef}
            style={{ top: coords.top, left: coords.left, width: coords.width }}
            onClick={(e) => e.stopPropagation()}
            className="fixed z-[10000] rounded-xl border border-indigo-200 bg-white shadow-2xl p-3 space-y-2.5 animate-modal-pop"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1 text-[11px] font-bold text-indigo-800">
                <HiOutlineSparkles className="w-3.5 h-3.5 text-indigo-600" />
                AI Writer
                {fieldLabel ? <span className="text-dark-400 font-medium truncate max-w-[140px]">· {fieldLabel}</span> : null}
              </span>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="p-0.5 rounded text-dark-400 hover:text-dark-700"
                aria-label="Close AI Writer"
              >
                <HiOutlineX className="w-3.5 h-3.5" />
              </button>
            </div>

            {!hasText ? (
              <button
                type="button"
                disabled={loading}
                onClick={() => runAction('draft')}
                className="w-full py-2 px-3 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold flex items-center justify-center gap-1.5 transition disabled:opacity-60"
              >
                <HiOutlineSparkles className="w-3.5 h-3.5" />
                <span>{loading ? 'Drafting...' : 'Auto-Draft'}</span>
              </button>
            ) : (
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  disabled={loading}
                  onClick={() => runAction('improve')}
                  className="col-span-2 py-1.5 px-2.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-[11px] font-bold flex items-center justify-center gap-1 transition disabled:opacity-60"
                >
                  <HiOutlineSparkles className="w-3.5 h-3.5" />
                  <span>Polish &amp; Improve</span>
                </button>
                <button
                  type="button"
                  disabled={loading}
                  onClick={() => runAction('concise')}
                  className="py-1.5 px-2 rounded-lg border border-surface-border bg-surface-canvas hover:bg-indigo-50 hover:border-indigo-200 text-[11px] font-semibold text-dark-800 transition"
                >
                  Concise
                </button>
                <button
                  type="button"
                  disabled={loading}
                  onClick={() => runAction('expand')}
                  className="py-1.5 px-2 rounded-lg border border-surface-border bg-surface-canvas hover:bg-indigo-50 hover:border-indigo-200 text-[11px] font-semibold text-dark-800 transition"
                >
                  Expand
                </button>
                <button
                  type="button"
                  disabled={loading}
                  onClick={() => runAction('formal')}
                  className="py-1.5 px-2 rounded-lg border border-surface-border bg-surface-canvas hover:bg-indigo-50 hover:border-indigo-200 text-[11px] font-semibold text-dark-800 transition"
                >
                  Formal Tone
                </button>
                <button
                  type="button"
                  disabled={loading}
                  onClick={() => runAction('draft')}
                  className="py-1.5 px-2 rounded-lg border border-surface-border bg-surface-canvas hover:bg-indigo-50 hover:border-indigo-200 text-[11px] font-semibold text-dark-800 transition"
                >
                  Re-draft
                </button>
              </div>
            )}

            <form onSubmit={handleCustomSubmit} className="flex items-center gap-1.5 pt-1 border-t border-surface-border">
              <input
                type="text"
                value={instruction}
                onChange={(e) => setInstruction(e.target.value)}
                placeholder={hasText ? 'Custom instruction...' : placeholder}
                className="flex-1 min-w-0 px-2.5 py-1.5 rounded-lg border border-surface-border text-[11px] outline-none focus:border-indigo-500"
              />
              <button
                type="submit"
                disabled={loading}
                className="px-2.5 py-1.5 rounded-lg bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 text-indigo-700 text-[11px] font-bold shrink-0 disabled:opacity-60"
              >
                {hasText ? 'Apply' : 'Draft'}
              </button>
            </form>
          </div>,
          document.body
        )}
    </span>
  );
};

export default AIWriterButton;
