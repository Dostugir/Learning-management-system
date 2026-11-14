/**
 * ============================================================
 * SmartLearn LMS - EmptyState Component
 * ============================================================
 * 
 * Reusable placeholder when lists, queries, or catalogs have no items.
 * 
 * @component
 */

import React from 'react';
import { Link } from 'react-router-dom';
import { HiOutlineFolderOpen } from 'react-icons/hi';

const EmptyState = ({
  icon: Icon = HiOutlineFolderOpen,
  title = 'No items found',
  description = 'There is currently no data available to display.',
  actionText,
  actionLink,
  onAction,
}) => {
  return (
    <div className="flex flex-col items-center justify-center p-12 text-center bg-white rounded-2xl border border-gray-100 shadow-sm my-6">
      <div className="w-16 h-16 bg-blue-50 text-blue-600 rounded-full flex items-center justify-center mb-4">
        <Icon className="w-8 h-8" />
      </div>
      <h3 className="text-xl font-bold text-gray-800 mb-2">{title}</h3>
      <p className="text-gray-500 max-w-md mb-6 text-sm">{description}</p>

      {actionText && actionLink && (
        <Link
          to={actionLink}
          className="inline-flex items-center px-5 py-2.5 rounded-xl font-medium text-white bg-blue-600 hover:bg-blue-700 shadow-sm transition-all"
        >
          {actionText}
        </Link>
      )}

      {actionText && onAction && !actionLink && (
        <button
          onClick={onAction}
          className="inline-flex items-center px-5 py-2.5 rounded-xl font-medium text-white bg-blue-600 hover:bg-blue-700 shadow-sm transition-all"
        >
          {actionText}
        </button>
      )}
    </div>
  );
};

export default EmptyState;
