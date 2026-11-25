/**
 * StatCard.jsx — Institutional Metric Card
 *
 * Supports passing either an icon component reference (e.g. HiOutlineBookOpen)
 * or a rendered React element (<HiOutlineBookOpen />).
 */

import React from 'react';

const StatCard = ({ title, value, icon: IconOrElement, color = 'teal', trend, subtitle }) => {
  const colorMap = {
    teal:    { bg: 'bg-primary-50',   text: 'text-primary-600',   ring: 'ring-primary-200' },
    blue:    { bg: 'bg-primary-50',   text: 'text-primary-600',   ring: 'ring-primary-200' },
    emerald: { bg: 'bg-secondary-50', text: 'text-secondary-600', ring: 'ring-secondary-200' },
    amber:   { bg: 'bg-gold-50',      text: 'text-gold-600',      ring: 'ring-gold-200' },
    gold:    { bg: 'bg-gold-50',      text: 'text-gold-600',      ring: 'ring-gold-200' },
    indigo:  { bg: 'bg-ai-50',        text: 'text-ai-600',        ring: 'ring-ai-200' },
    ai:      { bg: 'bg-ai-50',        text: 'text-ai-600',        ring: 'ring-ai-200' },
    purple:  { bg: 'bg-ai-50',        text: 'text-ai-600',        ring: 'ring-ai-200' },
    accent:  { bg: 'bg-accent-50',    text: 'text-accent-600',    ring: 'ring-accent-200' },
    orange:  { bg: 'bg-accent-50',    text: 'text-accent-600',    ring: 'ring-accent-200' },
    red:     { bg: 'bg-rose-50',      text: 'text-rose-700',      ring: 'ring-rose-200' },
    yellow:  { bg: 'bg-gold-50',      text: 'text-gold-600',      ring: 'ring-gold-200' },
  };

  const c = colorMap[color] || colorMap.teal;

  const renderIcon = () => {
    if (!IconOrElement) return null;
    if (React.isValidElement(IconOrElement)) return IconOrElement;
    const IconComp = IconOrElement;
    return <IconComp className="w-6 h-6" />;
  };

  return (
    <div className="bg-white rounded-xl border border-surface-border shadow-card hover:shadow-card-hover transition-all duration-200 p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-dark-500">{title}</p>
          <p className="mt-1.5 text-3xl font-extrabold font-mono text-dark-900 tracking-tight">
            {value ?? '—'}
          </p>
          {subtitle && (
            <p className="mt-1 text-xs text-dark-500">{subtitle}</p>
          )}
          {trend && (
            <p className={`mt-1 text-xs font-semibold ${trend.startsWith('+') ? 'text-secondary-600' : 'text-rose-600'}`}>
              {trend}
            </p>
          )}
        </div>

        <div className={`p-3 rounded-xl ${c.bg} ${c.text} ring-1 ${c.ring} flex-shrink-0`}>
          {renderIcon()}
        </div>
      </div>
    </div>
  );
};

export default StatCard;
