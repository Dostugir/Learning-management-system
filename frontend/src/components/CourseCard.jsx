/**
 * CourseCard.jsx — Course Preview Card
 * 
 * Purpose:
 *   Renders a compact card for a single course, used in grids on the
 *   Course List, Dashboard, and Home pages.
 * 
 * Props:
 *   • course (object) – The course document from the API:
 *     { _id, title, description, instructor, category, price,
 *       thumbnail, averageRating, enrollmentCount }
 * 
 * Features:
 *   • Thumbnail image (or a gradient placeholder)
 *   • Category badge
 *   • Star rating display
 *   • Price tag (or "Free")
 *   • Enrollment count
 *   • Hover lift + shadow effect
 *   • Links to /courses/:id
 */

import React from 'react';
import { Link } from 'react-router-dom';
import { HiOutlineStar, HiStar, HiOutlineUsers, HiOutlineClock } from 'react-icons/hi';
import { truncateText, getCategoryColor } from '../utils/helpers';

const CourseCard = ({ course }) => {
  /* Destructure with safe defaults */
  const {
    _id,
    title        = 'Untitled Course',
    description  = '',
    instructor   = {},
    category     = 'Other',
    price        = 0,
    thumbnail,
    rating       = 0,
    averageRating,
    enrollmentCount = 0,
  } = course || {};

  const displayRating = Number(averageRating !== undefined && averageRating !== null ? averageRating : rating) || 0;

  /* Build the instructor's display name */
  const instructorName = instructor?.firstName
    ? `${instructor.firstName} ${instructor.lastName || ''}`
    : 'Unknown Instructor';

  /* Render star icons (filled + empty to make 5 total) */
  const renderStars = (rawRating) => {
    const safeRating = Number(rawRating) || 0;
    const rounded = Math.round(safeRating);
    return (
      <div className="flex items-center space-x-0.5">
        {[1, 2, 3, 4, 5].map((i) =>
          i <= rounded ? (
            <HiStar key={i} className="w-4 h-4 text-yellow-400" />
          ) : (
            <HiOutlineStar key={i} className="w-4 h-4 text-yellow-400" />
          )
        )}
        <span className="ml-1 text-xs text-dark-400">({safeRating.toFixed(1)})</span>
      </div>
    );
  };

  return (
    <Link
      to={`/courses/${_id}`}
      className="group block bg-white rounded-xl shadow-card hover:shadow-card-hover transition-all duration-300 overflow-hidden hover:-translate-y-1"
    >
      {/* ── Thumbnail ────────────────────────────────────── */}
      <div className="relative h-44 overflow-hidden bg-gradient-to-br from-primary-400 to-primary-600">
        {thumbnail ? (
          <img
            src={thumbnail}
            alt={title}
            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
          />
        ) : (
          /* Gradient placeholder with first letter */
          <div className="w-full h-full flex items-center justify-center">
            <span className="text-5xl font-heading font-bold text-white/30">
              {title.charAt(0).toUpperCase()}
            </span>
          </div>
        )}

        {/* Category badge overlaid on the image */}
        <span
          className={`absolute top-3 left-3 text-xs font-semibold px-2.5 py-1 rounded-full ${getCategoryColor(category)}`}
        >
          {category}
        </span>

        {/* Price badge */}
        <span className="absolute top-3 right-3 bg-dark-900/70 text-white text-xs font-bold px-2.5 py-1 rounded-full backdrop-blur-sm">
          {price > 0 ? `$${price}` : 'Free'}
        </span>
      </div>

      {/* ── Card body ────────────────────────────────────── */}
      <div className="p-4">
        {/* Title */}
        <h3 className="text-lg font-semibold text-dark-800 group-hover:text-primary-600 transition-colors line-clamp-2">
          {title}
        </h3>

        {/* Description excerpt */}
        <p className="mt-1 text-sm text-dark-400 line-clamp-2">
          {truncateText(description, 90)}
        </p>

        {/* Instructor name */}
        <p className="mt-2 text-xs text-dark-500 font-medium">
          by {instructorName}
        </p>

        {/* Footer: rating + enrollment count */}
        <div className="mt-3 flex items-center justify-between">
          {renderStars(displayRating)}

          <div className="flex items-center space-x-1 text-xs text-dark-400">
            <HiOutlineUsers className="w-4 h-4" />
            <span>{enrollmentCount} students</span>
          </div>
        </div>
      </div>
    </Link>
  );
};

export default CourseCard;
