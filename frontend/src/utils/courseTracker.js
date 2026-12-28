/**
 * ============================================================
 * SmartLearn Academy - Lightweight Course Impression & Event Tracker
 * ============================================================
 * Batches viewport-visible course card impressions per source so
 * browsing never spams the backend, and records detail views,
 * free preview plays, and checkout opens.
 */

import API from '../api/axios';

const VISITOR_STORAGE_KEY = 'smartlearn_visitor_id';
const FLUSH_DELAY_MS = 650;

const sentImpressions = new Set();
const queuedBySource = new Map();
let flushTimer = null;

const getVisitorId = () => {
  try {
    let existing = localStorage.getItem(VISITOR_STORAGE_KEY);
    if (!existing || existing.length < 8) {
      existing = `v_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 12)}`;
      localStorage.setItem(VISITOR_STORAGE_KEY, existing);
    }
    return existing;
  } catch {
    return '';
  }
};

const flushImpressions = async () => {
  flushTimer = null;
  const entries = Array.from(queuedBySource.entries());
  queuedBySource.clear();
  const visitorId = getVisitorId();

  await Promise.all(
    entries.map(async ([source, idSet]) => {
      const courseIds = Array.from(idSet);
      if (courseIds.length === 0) return;
      try {
        await API.post('/courses/analytics/impressions', {
          courseIds,
          visitorId,
          source,
        });
      } catch {
        // Telemetry should never disrupt browsing
      }
    })
  );
};

export const queueCourseImpression = (courseId, source = 'catalog') => {
  const cleanId = String(courseId || '').trim();
  if (!cleanId) return;
  const cleanSource = String(source || 'catalog').trim().toLowerCase();
  const sessionKey = `${cleanId}:${cleanSource}`;
  if (sentImpressions.has(sessionKey)) return;
  sentImpressions.add(sessionKey);

  if (!queuedBySource.has(cleanSource)) {
    queuedBySource.set(cleanSource, new Set());
  }
  queuedBySource.get(cleanSource).add(cleanId);

  if (!flushTimer) {
    flushTimer = setTimeout(flushImpressions, FLUSH_DELAY_MS);
  }
};

export const trackCourseEvent = async (courseId, eventType = 'view', source = 'detail') => {
  const cleanId = String(courseId || '').trim();
  if (!cleanId) return;
  try {
    await API.post(`/courses/${cleanId}/analytics/event`, {
      eventType,
      source,
      visitorId: getVisitorId(),
    });
  } catch {
    // Non-blocking analytics call
  }
};
