/**
 * ============================================================
 * SmartLearn Academy - Shared Frontend Helpers
 * ============================================================
 *
 * Cross-cutting formatting, badge styling, and authenticated file
 * download utilities shared by pages and components.
 */

import API from '../api/axios';
import toast from 'react-hot-toast';

/** Truncate long descriptions for course cards cleanly on word/char boundary. */
export const truncateText = (text, maxLength = 100) => {
  if (!text) return '';
  if (text.length <= maxLength) return text;
  return text.slice(0, maxLength).trimEnd() + '…';
};

/** Build 1–2 uppercase initials for user avatars (used in Navbar). */
export const getInitials = (firstName = '', lastName = '') => {
  const first = (firstName || '').charAt(0).toUpperCase();
  const last = (lastName || '').charAt(0).toUpperCase();
  return `${first}${last}` || '?';
};

/** Return Tailwind badge classes matching a course category. */
export const getCategoryColor = (category) => {
  const map = {
    'Web Development':       'bg-primary-50 text-primary-700 border border-primary-200',
    'Artificial Intelligence': 'bg-ai-50 text-ai-700 border border-ai-200',
    'Data Science':          'bg-secondary-50 text-secondary-700 border border-secondary-200',
    'Computer Science':      'bg-surface-sand text-primary-900 border border-surface-border',
    'Cyber Security':        'bg-accent-50 text-accent-700 border border-accent-200',
    'Business & Leadership': 'bg-gold-50 text-gold-700 border border-gold-200',
    'Mobile Development':    'bg-primary-50 text-primary-700 border border-primary-200',
    'Machine Learning':      'bg-ai-50 text-ai-700 border border-ai-200',
    'Design':                'bg-accent-50 text-accent-700 border border-accent-200',
    'Business':              'bg-gold-50 text-gold-700 border border-gold-200',
    'Other':                 'bg-surface-sand text-dark-700 border border-surface-border',
  };
  return map[category] || 'bg-surface-sand text-dark-700 border border-surface-border';
};

/** Return Tailwind badge classes matching a course difficulty level. */
export const getLevelBadgeStyle = (level) => {
  const map = {
    Introductory: 'bg-secondary-50 text-secondary-700',
    Intermediate: 'bg-primary-50 text-primary-700',
    Advanced:     'bg-gold-50 text-gold-700',
  };
  return map[level] || 'bg-surface-sand text-dark-700';
};

/** Download an authenticated blob endpoint (CSV reports, .ics calendars) as a file. */
export const downloadFile = async (path, filename) => {
  try {
    const res = await API.get(path, { responseType: 'blob' });
    const url = URL.createObjectURL(res.data);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  } catch {
    toast.error('Download failed.');
  }
};
