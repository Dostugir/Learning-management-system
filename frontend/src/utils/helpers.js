/**
 * helpers.js — Shared Utility Functions for SmartLearn Academy
 */

import { format, formatDistanceToNow } from 'date-fns';

export const formatDate = (date) => {
  if (!date) return 'N/A';
  try {
    return format(new Date(date), 'MMM dd, yyyy');
  } catch {
    return 'Invalid date';
  }
};

export const formatDateRelative = (date) => {
  if (!date) return 'N/A';
  try {
    return formatDistanceToNow(new Date(date), { addSuffix: true });
  } catch {
    return 'Invalid date';
  }
};

export const truncateText = (text, maxLength = 100) => {
  if (!text) return '';
  if (text.length <= maxLength) return text;
  return text.slice(0, maxLength).trimEnd() + '…';
};

export const getInitials = (firstName = '', lastName = '') => {
  const first = (firstName || '').charAt(0).toUpperCase();
  const last = (lastName || '').charAt(0).toUpperCase();
  return `${first}${last}` || '?';
};

export const getRoleColor = (role) => {
  const map = {
    admin:      'bg-accent-50 text-accent-700 border border-accent-200',
    instructor: 'bg-gold-50 text-gold-700 border border-gold-200',
    student:    'bg-primary-50 text-primary-700 border border-primary-200',
  };
  return map[role] || 'bg-surface-sand text-dark-700';
};

export const formatDuration = (minutes) => {
  if (!minutes && minutes !== 0) return 'N/A';
  if (minutes < 60) return `${minutes}m`;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return m > 0 ? `${h}h ${m}m` : `${h}h`;
};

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

export const getLevelBadgeStyle = (level) => {
  const map = {
    Introductory: 'bg-secondary-50 text-secondary-700',
    Intermediate: 'bg-primary-50 text-primary-700',
    Advanced:     'bg-gold-50 text-gold-700',
  };
  return map[level] || 'bg-surface-sand text-dark-700';
};

export const calculatePercentage = (part, total) => {
  if (!total || total === 0) return 0;
  return Math.round((part / total) * 100);
};
