/**
 * ============================================================
 * SmartLearn Academy - Persistent Navigation History, Exact
 * Scroll/Container Restoration & Route State Cache
 * ============================================================
 *
 * Features:
 * - Tracks explicit in-app history entries with unique entry IDs
 * - Captures & restores BOTH window.scrollY and inner scrollable
 *   panels ([data-scroll-restore]) without resetting during loading spinners
 * - Synchronizes smoothly with browser Back/Forward + Navbar Back/Forward
 * - Provides per-route snapshot cache (saveRouteState / getRouteState) so
 *   pages return at the exact moment, lesson, tab, and filter left off
 * - Enforces Strict Exam Mode navigation locks while an exam is active
 */

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { useLocation, useNavigate, useNavigationType } from 'react-router-dom';
import { useAuth } from './AuthContext';

const NavigationContext = createContext(null);

const NAV_STORAGE_KEY = 'smartlearn_nav_stack_v2';
const SCROLL_STORAGE_KEY = 'smartlearn_nav_scroll_v2';
const ROUTE_STATE_STORAGE_KEY = 'smartlearn_route_state_v1';
const MAX_HISTORY_ENTRIES = 60;
const MAX_ROUTE_STATES = 35;

const isAuthRoute = (fullPath = '') => {
  const p = String(fullPath).split('?')[0];
  return (
    p === '/login' ||
    p === '/register' ||
    p === '/forgot-password' ||
    p.startsWith('/reset-password')
  );
};

const deriveRouteLabel = (fullPath = '/') => {
  const [pathOnly, query = ''] = String(fullPath).split('?');
  if (pathOnly === '/') return 'Home';
  if (pathOnly === '/login') return 'Sign In';
  if (pathOnly === '/register') return 'Create Account';
  if (pathOnly === '/forgot-password') return 'Reset Password';
  if (pathOnly === '/courses') {
    const q = new URLSearchParams(query);
    if (q.get('category')) return `Courses (${q.get('category')})`;
    if (q.get('search')) return `Search: "${q.get('search')}"`;
    return 'Course Catalog';
  }
  if (pathOnly.startsWith('/courses/')) return 'Course Details';
  if (pathOnly.includes('/learn')) return 'Classroom';
  if (pathOnly.includes('/quiz/')) return 'Assessment';
  if (pathOnly.includes('/discussions')) return 'Course Q&A';
  if (pathOnly === '/dashboard') return 'Dashboard';
  if (pathOnly === '/my-courses') return 'My Learning';
  if (pathOnly === '/grades') return 'Grades';
  if (pathOnly === '/rewards') return 'Rewards';
  if (pathOnly === '/programs') return 'Programs';
  if (pathOnly.startsWith('/programs/')) return 'Program Details';
  if (pathOnly === '/admin') return 'Admin Panel';
  if (pathOnly === '/admin/users') return 'Manage Users';
  if (pathOnly === '/manage-courses') return 'Course Studio';
  if (pathOnly.startsWith('/edit-course/')) return 'Edit Course';
  if (pathOnly === '/create-course') return 'Create Course';
  if (pathOnly === '/ai-chat') return 'AI Tutor';
  if (pathOnly === '/ai-grader') return 'AI Essay Grader';
  if (pathOnly === '/instructor/grading') return 'Grading Queue';
  if (pathOnly === '/instructor/students') return 'Students';
  if (pathOnly === '/instructor/analytics') return 'Analytics';
  if (pathOnly === '/instructor/earnings') return 'Instructor Earnings';
  if (pathOnly === '/schedule') return 'Schedule';
  if (pathOnly === '/profile') return 'Profile';
  if (pathOnly === '/leaderboard') return 'Honor Roll';
  if (pathOnly === '/enterprise') return 'For Teams';
  return 'Page';
};

const makeEntryId = () =>
  `nav_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;

const currentHistoryIdx = () =>
  typeof window !== 'undefined' && typeof window.history?.state?.idx === 'number'
    ? window.history.state.idx
    : null;

const createEntry = (fullPath, label, historyIdx = currentHistoryIdx()) => ({
  id: makeEntryId(),
  path: fullPath,
  label: label || deriveRouteLabel(fullPath),
  historyIdx,
});

const loadStoredStack = (fallbackPath) => {
  try {
    if (typeof sessionStorage !== 'undefined') {
      const raw = sessionStorage.getItem(NAV_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (
          parsed &&
          Array.isArray(parsed.entries) &&
          parsed.entries.length > 0 &&
          typeof parsed.index === 'number'
        ) {
          const clamped = Math.min(parsed.entries.length - 1, Math.max(0, parsed.index));
          return { entries: parsed.entries, index: clamped };
        }
      }
    }
  } catch {
    // Ignore storage issues
  }
  return {
    entries: [createEntry(fallbackPath)],
    index: 0,
  };
};

const loadScrollMap = () => {
  try {
    if (typeof sessionStorage !== 'undefined') {
      const raw = sessionStorage.getItem(SCROLL_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object' && parsed.byId && parsed.byPath) {
          return parsed;
        }
      }
    }
  } catch {
    // Ignore storage issues
  }
  return { byId: {}, byPath: {} };
};

const loadStoredRouteStates = () => {
  const map = new Map();
  try {
    if (typeof sessionStorage !== 'undefined') {
      const raw = sessionStorage.getItem(ROUTE_STATE_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          parsed.forEach(([k, v]) => {
            if (typeof k === 'string') map.set(k, v);
          });
        }
      }
    }
  } catch {
    // Ignore storage errors
  }
  return map;
};

const collectContainerScrolls = () => {
  if (typeof document === 'undefined') return {};
  const result = {};
  const els = document.querySelectorAll('[data-scroll-restore]');
  els.forEach((el) => {
    const key = el.getAttribute('data-scroll-restore');
    if (key) {
      result[key] = el.scrollTop || 0;
    }
  });
  return result;
};

const findScrollContainer = (key) => {
  if (typeof document === 'undefined' || !key) return null;
  const els = document.querySelectorAll('[data-scroll-restore]');
  for (const el of els) {
    if (el.getAttribute('data-scroll-restore') === key) return el;
  }
  return null;
};

export const NavigationProvider = ({ children }) => {
  const location = useLocation();
  const navigate = useNavigate();
  const navType = useNavigationType();
  const { isAuthenticated } = useAuth();
  const isAuthenticatedRef = useRef(isAuthenticated);
  isAuthenticatedRef.current = isAuthenticated;

  const currentFullPath = `${location.pathname}${location.search}`;
  const [historyState, setHistoryState] = useState(() => loadStoredStack(currentFullPath));
  const historyStateRef = useRef(historyState);
  historyStateRef.current = historyState;

  const [strictGuard, setStrictGuardState] = useState({
    active: false,
    label: '',
    onAttemptExit: null,
  });

  const scrollMapRef = useRef(loadScrollMap());
  const routeStateCacheRef = useRef(loadStoredRouteStates());
  const activeEntryRef = useRef(
    historyState.entries[historyState.index] || createEntry(currentFullPath)
  );
  const previousPathnameRef = useRef(location.pathname);
  const strictPollutedRef = useRef(false);

  const restoringRef = useRef({
    active: false,
    ignoreWriteUntil: 0,
    cleanup: null,
  });

  const persistScrollMap = useCallback(() => {
    try {
      if (typeof sessionStorage === 'undefined') return;
      const byPathKeys = Object.keys(scrollMapRef.current.byPath);
      if (byPathKeys.length > 80) {
        byPathKeys.slice(0, byPathKeys.length - 80).forEach((k) => {
          delete scrollMapRef.current.byPath[k];
        });
      }
      const byIdKeys = Object.keys(scrollMapRef.current.byId);
      if (byIdKeys.length > 80) {
        byIdKeys.slice(0, byIdKeys.length - 80).forEach((k) => {
          delete scrollMapRef.current.byId[k];
        });
      }
      sessionStorage.setItem(SCROLL_STORAGE_KEY, JSON.stringify(scrollMapRef.current));
    } catch {
      // Ignore quota limits
    }
  }, []);

  const captureScrollForEntry = useCallback(
    (entry) => {
      if (!entry || typeof window === 'undefined') return;
      const snapshot = {
        windowY: window.scrollY || 0,
        containers: collectContainerScrolls(),
      };
      if (entry.id) {
        scrollMapRef.current.byId[entry.id] = snapshot;
      }
      if (entry.path) {
        scrollMapRef.current.byPath[entry.path] = snapshot;
      }
      persistScrollMap();
    },
    [persistScrollMap]
  );

  // Stop any pending async scroll restore immediately when a human scrolls or presses keys
  const stopScrollRestoration = useCallback(() => {
    if (restoringRef.current.cleanup) {
      restoringRef.current.cleanup();
      restoringRef.current.cleanup = null;
    }
    restoringRef.current.active = false;
  }, []);

  // Capture live scroll on both window and overflow-y containers (capture phase catches div scroll)
  useEffect(() => {
    if (typeof window === 'undefined' || typeof document === 'undefined') return undefined;

    const onCaptureScroll = (e) => {
      if (restoringRef.current.active || Date.now() < restoringRef.current.ignoreWriteUntil) {
        return;
      }
      const entry = activeEntryRef.current;
      if (!entry) return;

      const existing =
        scrollMapRef.current.byId[entry.id] ||
        scrollMapRef.current.byPath[entry.path] || { windowY: 0, containers: {} };

      const target = e.target;
      if (
        target === document ||
        target === window ||
        target === document.documentElement ||
        target === document.body
      ) {
        const updated = {
          windowY: window.scrollY || 0,
          containers: existing.containers || {},
        };
        scrollMapRef.current.byId[entry.id] = updated;
        scrollMapRef.current.byPath[entry.path] = updated;
      } else if (target && typeof target.getAttribute === 'function') {
        const key = target.getAttribute('data-scroll-restore');
        if (key) {
          const updated = {
            windowY: existing.windowY ?? (window.scrollY || 0),
            containers: {
              ...(existing.containers || {}),
              [key]: target.scrollTop || 0,
            },
          };
          scrollMapRef.current.byId[entry.id] = updated;
          scrollMapRef.current.byPath[entry.path] = updated;
        }
      }
    };

    // Snapshot immediately on click/pointerdown on any navigation link so last scroll is always stored
    const onPointerDownCapture = (e) => {
      const link = e.target?.closest?.('a[href], button');
      if (link && activeEntryRef.current && !restoringRef.current.active) {
        captureScrollForEntry(activeEntryRef.current);
      }
    };

    const onBeforeUnload = () => {
      if (activeEntryRef.current && !restoringRef.current.active) {
        captureScrollForEntry(activeEntryRef.current);
      }
    };

    document.addEventListener('scroll', onCaptureScroll, { capture: true, passive: true });
    document.addEventListener('pointerdown', onPointerDownCapture, { capture: true, passive: true });
    window.addEventListener('beforeunload', onBeforeUnload);

    return () => {
      document.removeEventListener('scroll', onCaptureScroll, { capture: true });
      document.removeEventListener('pointerdown', onPointerDownCapture, { capture: true });
      window.removeEventListener('beforeunload', onBeforeUnload);
    };
  }, [captureScrollForEntry]);

  // Persist history stack cleanly
  useEffect(() => {
    try {
      if (typeof sessionStorage !== 'undefined') {
        sessionStorage.setItem(NAV_STORAGE_KEY, JSON.stringify(historyState));
      }
    } catch {
      // Ignore quota limits
    }
    const active = historyState.entries[historyState.index];
    if (active) {
      activeEntryRef.current = active;
    }
  }, [historyState]);

  /**
   * Restores both windowY & container scrollTops robustly even while async pages
   * transition through <LoadingSpinner /> and dynamically expand in height.
   */
  const scheduleScrollRestore = useCallback(
    (snapshot) => {
      if (typeof window === 'undefined' || typeof document === 'undefined') return;
      stopScrollRestoration();

      const targetY = Math.max(0, Number(snapshot?.windowY) || 0);
      const targetContainers = snapshot?.containers && typeof snapshot.containers === 'object'
        ? snapshot.containers
        : {};
      const containerEntries = Object.entries(targetContainers).filter(([, v]) => Number(v) > 2);

      if (targetY <= 2 && containerEntries.length === 0) {
        restoringRef.current.ignoreWriteUntil = Date.now() + 140;
        window.requestAnimationFrame(() => {
          window.scrollTo({ top: 0, behavior: 'auto' });
        });
        return;
      }

      const deadline = Date.now() + 3600;
      let stableTicks = 0;
      let stopped = false;

      restoringRef.current.active = true;
      restoringRef.current.ignoreWriteUntil = deadline;

      const cancelOnUserInput = () => {
        if (!stopped) stopScrollRestoration();
      };

      const applyNow = () => {
        if (stopped || !restoringRef.current.active) return;

        restoringRef.current.ignoreWriteUntil = Date.now() + 180;
        const maxWindowY = Math.max(
          0,
          (document.documentElement?.scrollHeight || 0) - (window.innerHeight || 0)
        );
        let windowReady = targetY <= 2;
        if (targetY > 2 && maxWindowY >= 4) {
          const desired = Math.min(targetY, maxWindowY);
          if (Math.abs(window.scrollY - desired) > 2) {
            window.scrollTo({ top: desired, behavior: 'auto' });
          }
          windowReady = maxWindowY >= targetY - 4 && Math.abs(window.scrollY - targetY) <= 4;
        }

        let containersReady = true;
        for (const [key, rawTop] of containerEntries) {
          const topVal = Math.max(0, Number(rawTop) || 0);
          const el = findScrollContainer(key);
          if (!el) {
            containersReady = false;
            continue;
          }
          const maxElTop = Math.max(0, el.scrollHeight - el.clientHeight);
          if (maxElTop >= 4) {
            const desiredElTop = Math.min(topVal, maxElTop);
            if (Math.abs(el.scrollTop - desiredElTop) > 2) {
              el.scrollTop = desiredElTop;
            }
          }
          if (!(maxElTop >= topVal - 4 && Math.abs(el.scrollTop - topVal) <= 4)) {
            containersReady = false;
          }
        }

        if (windowReady && containersReady) {
          stableTicks += 1;
          if (stableTicks >= 2) {
            stopScrollRestoration();
            return;
          }
        } else {
          stableTicks = 0;
        }

        if (Date.now() >= deadline) {
          stopScrollRestoration();
        }
      };

      window.addEventListener('wheel', cancelOnUserInput, { passive: true, once: true });
      window.addEventListener('touchstart', cancelOnUserInput, { passive: true, once: true });
      window.addEventListener('pointerdown', cancelOnUserInput, { passive: true, once: true });
      window.addEventListener('keydown', cancelOnUserInput, { passive: true, once: true });

      const rafId = window.requestAnimationFrame(applyNow);
      const intervalId = window.setInterval(applyNow, 90);

      let resizeObserver = null;
      if (typeof ResizeObserver !== 'undefined' && document.body) {
        resizeObserver = new ResizeObserver(() => applyNow());
        resizeObserver.observe(document.body);
      }

      let mutationObserver = null;
      if (typeof MutationObserver !== 'undefined' && document.body) {
        mutationObserver = new MutationObserver(() => applyNow());
        mutationObserver.observe(document.body, { childList: true, subtree: true });
      }

      const timeoutId = window.setTimeout(() => {
        applyNow();
        stopScrollRestoration();
      }, 3600);

      restoringRef.current.cleanup = () => {
        stopped = true;
        window.removeEventListener('wheel', cancelOnUserInput);
        window.removeEventListener('touchstart', cancelOnUserInput);
        window.removeEventListener('pointerdown', cancelOnUserInput);
        window.removeEventListener('keydown', cancelOnUserInput);
        window.cancelAnimationFrame(rafId);
        window.clearInterval(intervalId);
        window.clearTimeout(timeoutId);
        if (resizeObserver) resizeObserver.disconnect();
        if (mutationObserver) mutationObserver.disconnect();
      };
    },
    [stopScrollRestoration]
  );

  // Synchronize React Router transitions with explicit history stack & exact scroll restore
  useEffect(() => {
    const targetIdxState = location.state?.__historyTargetIndex;
    const explicitEntryId = location.state?.__targetEntryId;
    const explicitSnapshot = location.state?.__scrollSnapshot;
    const prevPathname = previousPathnameRef.current;
    previousPathnameRef.current = location.pathname;

    if (typeof targetIdxState === 'number') {
      const currentEntries = historyStateRef.current.entries;
      const nextIdx = Math.min(currentEntries.length - 1, Math.max(0, targetIdxState));
      const matchedEntry = currentEntries[nextIdx];
      setHistoryState((prev) => {
        if (nextIdx === prev.index) return prev;
        return { ...prev, index: nextIdx };
      });
      if (matchedEntry) activeEntryRef.current = matchedEntry;
      const snap =
        explicitSnapshot ||
        (explicitEntryId ? scrollMapRef.current.byId[explicitEntryId] : null) ||
        (matchedEntry ? scrollMapRef.current.byId[matchedEntry.id] : null) ||
        scrollMapRef.current.byPath[currentFullPath];
      scheduleScrollRestore(snap);
      return;
    }

    if (navType === 'POP') {
      const prev = historyStateRef.current;
      let nextIndex = prev.index;
      const hIdx = currentHistoryIdx();

      if (typeof hIdx === 'number') {
        const byHistIdx = prev.entries.findIndex(
          (e) => e.historyIdx === hIdx && e.path === currentFullPath
        );
        if (byHistIdx !== -1) nextIndex = byHistIdx;
      }

      if (prev.entries[nextIndex]?.path !== currentFullPath) {
        const backMatch =
          prev.index > 0 && prev.entries[prev.index - 1]?.path === currentFullPath
            ? prev.index - 1
            : -1;
        const fwdMatch =
          prev.index < prev.entries.length - 1 &&
          prev.entries[prev.index + 1]?.path === currentFullPath
            ? prev.index + 1
            : -1;

        if (backMatch !== -1) {
          nextIndex = backMatch;
        } else if (fwdMatch !== -1) {
          nextIndex = fwdMatch;
        } else {
          const added = createEntry(currentFullPath);
          const entries = [...prev.entries.slice(0, prev.index + 1), added].slice(
            -MAX_HISTORY_ENTRIES
          );
          nextIndex = entries.length - 1;
          activeEntryRef.current = added;
          setHistoryState({ entries, index: nextIndex });
          scheduleScrollRestore(scrollMapRef.current.byPath[currentFullPath]);
          return;
        }
      }

      const matchedEntry = prev.entries[nextIndex];
      if (nextIndex !== prev.index) {
        setHistoryState((state) => ({ ...state, index: nextIndex }));
      }
      if (matchedEntry) activeEntryRef.current = matchedEntry;
      const snap =
        (matchedEntry ? scrollMapRef.current.byId[matchedEntry.id] : null) ||
        scrollMapRef.current.byPath[currentFullPath];
      scheduleScrollRestore(snap);
      return;
    }

    if (navType === 'REPLACE') {
      const prev = historyStateRef.current;
      const current = prev.entries[prev.index];
      if (current && current.path === currentFullPath) return;
      const updatedEntry = {
        ...(current || createEntry(currentFullPath)),
        path: currentFullPath,
        label: deriveRouteLabel(currentFullPath),
        historyIdx: currentHistoryIdx(),
      };
      activeEntryRef.current = updatedEntry;
      setHistoryState((state) => {
        const entries = [...state.entries];
        entries[state.index] = updatedEntry;
        return { ...state, entries };
      });
      return;
    }

    // Standard PUSH navigation
    stopScrollRestoration();
    if (isAuthenticatedRef.current && isAuthRoute(currentFullPath)) return;
    const prev = historyStateRef.current;
    if (prev.entries[prev.index]?.path === currentFullPath) return;

    const newEntry = createEntry(currentFullPath);
    activeEntryRef.current = newEntry;
    setHistoryState((state) => {
      if (state.entries[state.index]?.path === currentFullPath) return state;
      const truncated = state.entries
        .slice(0, state.index + 1)
        .filter((e) => {
          const p = String(e.path || '');
          if (p.startsWith('/payment/')) return false;
          if (isAuthenticatedRef.current && isAuthRoute(p)) return false;
          return true;
        });
      const nextEntries = [...truncated, newEntry];
      const trimmed =
        nextEntries.length > MAX_HISTORY_ENTRIES
          ? nextEntries.slice(nextEntries.length - MAX_HISTORY_ENTRIES)
          : nextEntries;
      return { entries: trimmed, index: trimmed.length - 1 };
    });

    if (typeof window !== 'undefined' && !location.hash && prevPathname !== location.pathname) {
      restoringRef.current.ignoreWriteUntil = Date.now() + 140;
      window.scrollTo({ top: 0, behavior: 'auto' });
    }
  }, [currentFullPath, navType, location.state, location.pathname, location.hash, scheduleScrollRestore, stopScrollRestoration]);

  // Block browser's native Back/Forward popstate while Strict Exam Mode is active
  useEffect(() => {
    if (typeof window === 'undefined' || !strictGuard.active) return undefined;
    strictPollutedRef.current = true;
    window.history.pushState({ __strictLock: true }, '', window.location.href);
    const onPopState = () => {
      window.history.pushState({ __strictLock: true }, '', window.location.href);
      strictGuard.onAttemptExit?.({ type: 'browser_back' });
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, [strictGuard.active, strictGuard.onAttemptExit]);

  const canGoBack = historyState.index > 0;
  const canGoForward = historyState.index < historyState.entries.length - 1;
  const backTarget = canGoBack ? historyState.entries[historyState.index - 1] : null;
  const forwardTarget = canGoForward ? historyState.entries[historyState.index + 1] : null;

  const traverseToIndex = useCallback(
    (targetIdx, directionType) => {
      const target = historyState.entries[targetIdx];
      if (!target) return false;
      const currentEntry = historyState.entries[historyState.index];
      captureScrollForEntry(currentEntry);

      const snapshot =
        scrollMapRef.current.byId[target.id] || scrollMapRef.current.byPath[target.path] || { windowY: 0, containers: {} };

      const curBrowserIdx = currentHistoryIdx();
      const stepDelta = targetIdx - historyState.index;
      const canUseNativeDelta =
        !strictPollutedRef.current &&
        typeof curBrowserIdx === 'number' &&
        typeof currentEntry?.historyIdx === 'number' &&
        typeof target.historyIdx === 'number' &&
        currentEntry.historyIdx === curBrowserIdx &&
        target.historyIdx - curBrowserIdx === stepDelta &&
        stepDelta !== 0;

      if (canUseNativeDelta) {
        navigate(stepDelta);
      } else {
        navigate(target.path, {
          state: {
            __historyTargetIndex: targetIdx,
            __targetEntryId: target.id,
            __scrollSnapshot: snapshot,
            __navType: directionType,
          },
        });
      }
      return true;
    },
    [historyState, captureScrollForEntry, navigate]
  );

  const goBack = useCallback(() => {
    if (strictGuard.active) {
      strictGuard.onAttemptExit?.({ type: 'back' });
      return false;
    }
    if (!canGoBack) return false;
    return traverseToIndex(historyState.index - 1, 'back');
  }, [strictGuard, canGoBack, historyState.index, traverseToIndex]);

  const goForward = useCallback(() => {
    if (strictGuard.active) {
      strictGuard.onAttemptExit?.({ type: 'forward' });
      return false;
    }
    if (!canGoForward) return false;
    return traverseToIndex(historyState.index + 1, 'forward');
  }, [strictGuard, canGoForward, historyState.index, traverseToIndex]);

  /** Guarded programmatic navigation for global Navbar/UI links during Strict Mode */
  const navigateSafely = useCallback(
    (to, options) => {
      if (strictGuard.active && to !== currentFullPath) {
        strictGuard.onAttemptExit?.({ type: 'navigate', to });
        return false;
      }
      if (activeEntryRef.current) {
        captureScrollForEntry(activeEntryRef.current);
      }
      navigate(to, options);
      return true;
    },
    [strictGuard, currentFullPath, captureScrollForEntry, navigate]
  );

  /** Update human-friendly label on the active history entry (e.g., active unit name) */
  const updateCurrentLabel = useCallback((label) => {
    if (!label) return;
    setHistoryState((prev) => {
      const cur = prev.entries[prev.index];
      if (!cur || cur.label === label) return prev;
      const entries = [...prev.entries];
      entries[prev.index] = { ...cur, label };
      return { ...prev, entries };
    });
  }, []);

  /** Save lightweight page state across unmounts/Back/Forward (LRU capped) */
  const saveRouteState = useCallback((key, patchOrValue, { persistSession = true } = {}) => {
    if (!key) return;
    const cache = routeStateCacheRef.current;
    const prev = cache.get(key);
    const next =
      typeof patchOrValue === 'function' ? patchOrValue(prev) : patchOrValue;
    if (cache.has(key)) cache.delete(key);
    cache.set(key, next);
    while (cache.size > MAX_ROUTE_STATES) {
      const oldest = cache.keys().next().value;
      cache.delete(oldest);
    }
    if (persistSession && typeof sessionStorage !== 'undefined') {
      try {
        const serializable = Array.from(cache.entries()).filter(
          ([, val]) => val && val.__persistSession !== false
        );
        sessionStorage.setItem(ROUTE_STATE_STORAGE_KEY, JSON.stringify(serializable));
      } catch {
        // Ignore storage limits
      }
    }
  }, []);

  const getRouteState = useCallback((key) => {
    if (!key) return null;
    return routeStateCacheRef.current.get(key) || null;
  }, []);

  const registerStrictGuard = useCallback((config) => {
    setStrictGuardState({
      active: Boolean(config?.active),
      label: String(config?.label || ''),
      onAttemptExit: typeof config?.onAttemptExit === 'function' ? config.onAttemptExit : null,
    });
  }, []);

  const clearStrictGuard = useCallback(() => {
    setStrictGuardState({ active: false, label: '', onAttemptExit: null });
  }, []);

  // Remove auth routes (/login, /register, /forgot-password, /reset-password) once signed in
  useEffect(() => {
    if (!isAuthenticated) return;
    setHistoryState((prev) => {
      const cleaned = [];
      let nextIndex = 0;
      prev.entries.forEach((entry, idx) => {
        if (!isAuthRoute(entry.path)) {
          if (idx <= prev.index) nextIndex = cleaned.length;
          cleaned.push(entry);
        }
      });
      if (cleaned.length === prev.entries.length) return prev;
      if (cleaned.length === 0) {
        const dashboard = createEntry('/dashboard');
        return { entries: [dashboard], index: 0 };
      }
      return {
        entries: cleaned,
        index: Math.min(cleaned.length - 1, Math.max(0, nextIndex)),
      };
    });
  }, [isAuthenticated]);

  /** Remove temporary /payment/* views from history stack so Back/Forward never revisits payment */
  const purgePaymentHistory = useCallback(() => {
    setHistoryState((prev) => {
      const cleaned = [];
      let nextIndex = 0;
      prev.entries.forEach((entry, idx) => {
        if (!String(entry.path || '').startsWith('/payment/')) {
          if (idx <= prev.index) nextIndex = cleaned.length;
          cleaned.push(entry);
        }
      });
      if (cleaned.length === prev.entries.length) return prev;
      if (cleaned.length === 0) {
        const home = createEntry('/');
        return { entries: [home], index: 0 };
      }
      return {
        entries: cleaned,
        index: Math.min(cleaned.length - 1, Math.max(0, nextIndex)),
      };
    });
  }, []);

  const value = useMemo(
    () => ({
      canGoBack,
      canGoForward,
      backTarget,
      forwardTarget,
      goBack,
      goForward,
      navigateSafely,
      updateCurrentLabel,
      purgePaymentHistory,
      saveRouteState,
      getRouteState,
      strictGuard,
      registerStrictGuard,
      clearStrictGuard,
    }),
    [
      canGoBack,
      canGoForward,
      backTarget,
      forwardTarget,
      goBack,
      goForward,
      navigateSafely,
      updateCurrentLabel,
      purgePaymentHistory,
      saveRouteState,
      getRouteState,
      strictGuard,
      registerStrictGuard,
      clearStrictGuard,
    ]
  );

  return <NavigationContext.Provider value={value}>{children}</NavigationContext.Provider>;
};

export const useNavigation = () => useContext(NavigationContext);
