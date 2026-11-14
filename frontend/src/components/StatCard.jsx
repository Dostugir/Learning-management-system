/**
 * StatCard.jsx — Dashboard Statistic Card
 * 
 * Purpose:
 *   Displays a single metric (e.g. "Enrolled Courses: 12") with an
 *   icon and colour accent. Used on every dashboard variant.
 * 
 * Props:
 *   • title (string)  – Label under the number (e.g. "Enrolled Courses")
 *   • value (string|number) – The main metric to display
 *   • icon  (ReactNode)     – An icon component from react-icons
 *   • color (string)        – Tailwind colour name: "blue" | "emerald" | "purple" | "orange" | "red" | "yellow"
 *   • trend (string, optional) – e.g. "+12%" — shown beneath the value
 */

import React from 'react';

const StatCard = ({ title, value, icon, color = 'blue', trend }) => {
  /* Map the colour prop to bg / text Tailwind classes */
  const colorMap = {
    blue:    { bg: 'bg-blue-50',   text: 'text-blue-600',   ring: 'ring-blue-200' },
    emerald: { bg: 'bg-emerald-50', text: 'text-emerald-600', ring: 'ring-emerald-200' },
    purple:  { bg: 'bg-purple-50',  text: 'text-purple-600',  ring: 'ring-purple-200' },
    orange:  { bg: 'bg-orange-50',  text: 'text-orange-600',  ring: 'ring-orange-200' },
    red:     { bg: 'bg-red-50',     text: 'text-red-600',     ring: 'ring-red-200' },
    yellow:  { bg: 'bg-yellow-50',  text: 'text-yellow-600',  ring: 'ring-yellow-200' },
  };

  const c = colorMap[color] || colorMap.blue;

  return (
    <div className="bg-white rounded-xl shadow-card hover:shadow-card-hover transition-all duration-300 p-6 border border-gray-100">
      <div className="flex items-start justify-between">
        {/* Left side: value + title */}
        <div>
          <p className="text-sm font-medium text-dark-400">{title}</p>
          <p className="mt-1 text-3xl font-heading font-bold text-dark-800">
            {value ?? '—'}
          </p>
          {trend && (
            <p className={`mt-1 text-xs font-medium ${trend.startsWith('+') ? 'text-emerald-600' : 'text-red-500'}`}>
              {trend}
            </p>
          )}
        </div>

        {/* Right side: icon circle */}
        <div className={`p-3 rounded-xl ${c.bg} ${c.text} ring-1 ${c.ring}`}>
          {icon}
        </div>
      </div>
    </div>
  );
};

export default StatCard;
