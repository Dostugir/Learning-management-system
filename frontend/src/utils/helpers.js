/**
 * helpers.js — Shared Utility Functions
 * 
 * Pure helper functions used across the SmartLearn LMS frontend.
 * None of these depend on React; they can be imported from any file.
 */

import { format, formatDistanceToNow } from 'date-fns';

/* ──────────────────────────────────────────────────────────────
 * formatDate — Convert an ISO date string into a human-readable
 * format. Returns "Jan 15, 2024" by default.
 * ────────────────────────────────────────────────────────────── */
export const formatDate = (date) => {
  if (!date) return 'N/A';
  try {
    return format(new Date(date), 'MMM dd, yyyy');
  } catch {
    return 'Invalid date';
  }
};

/* ──────────────────────────────────────────────────────────────
 * formatDateRelative — Returns a relative string like "3 days ago".
 * ────────────────────────────────────────────────────────────── */
export const formatDateRelative = (date) => {
  if (!date) return 'N/A';
  try {
    return formatDistanceToNow(new Date(date), { addSuffix: true });
  } catch {
    return 'Invalid date';
  }
};

/* ──────────────────────────────────────────────────────────────
 * truncateText — Shorten a string to `maxLength` characters and
 * append an ellipsis if it was truncated.
 * ────────────────────────────────────────────────────────────── */
export const truncateText = (text, maxLength = 100) => {
  if (!text) return '';
  if (text.length <= maxLength) return text;
  return text.slice(0, maxLength).trimEnd() + '…';
};

/* ──────────────────────────────────────────────────────────────
 * getInitials — Extract the first letter of the first and last
 * name (e.g. "John Doe" → "JD"). Used for avatar placeholders.
 * ────────────────────────────────────────────────────────────── */
export const getInitials = (firstName = '', lastName = '') => {
  const first = firstName.charAt(0).toUpperCase();
  const last  = lastName.charAt(0).toUpperCase();
  return `${first}${last}` || '?';
};

/* ──────────────────────────────────────────────────────────────
 * getRoleColor — Map a user role to a Tailwind colour class pair
 * (background + text) for badge rendering.
 * ────────────────────────────────────────────────────────────── */
export const getRoleColor = (role) => {
  const map = {
    admin:      'bg-red-100 text-red-700',
    instructor: 'bg-purple-100 text-purple-700',
    student:    'bg-blue-100 text-blue-700',
  };
  return map[role] || 'bg-gray-100 text-gray-700';
};

/* ──────────────────────────────────────────────────────────────
 * formatDuration — Convert a number of minutes into a friendly
 * string. E.g. 90 → "1h 30m", 5 → "5m".
 * ────────────────────────────────────────────────────────────── */
export const formatDuration = (minutes) => {
  if (!minutes && minutes !== 0) return 'N/A';
  if (minutes < 60) return `${minutes}m`;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return m > 0 ? `${h}h ${m}m` : `${h}h`;
};

/* ──────────────────────────────────────────────────────────────
 * getCategoryColor — Return a Tailwind bg colour for category badges.
 * ────────────────────────────────────────────────────────────── */
export const getCategoryColor = (category) => {
  const map = {
    'Web Development':  'bg-blue-100 text-blue-700',
    'Data Science':     'bg-green-100 text-green-700',
    'Mobile Development': 'bg-purple-100 text-purple-700',
    'Machine Learning': 'bg-yellow-100 text-yellow-700',
    'DevOps':           'bg-orange-100 text-orange-700',
    'Design':           'bg-pink-100 text-pink-700',
    'Business':         'bg-indigo-100 text-indigo-700',
    'Other':            'bg-gray-100 text-gray-700',
  };
  return map[category] || 'bg-gray-100 text-gray-700';
};

/* ──────────────────────────────────────────────────────────────
 * calculatePercentage — Safe percentage calculation.
 * ────────────────────────────────────────────────────────────── */
export const calculatePercentage = (part, total) => {
  if (!total || total === 0) return 0;
  return Math.round((part / total) * 100);
};
