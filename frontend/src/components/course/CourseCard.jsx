/**
 * ============================================================
 * SmartLearn Academy - Course Discovery Card
 * ============================================================
 *
 * Renders course summary metadata (category, level, institution,
 * pricing/audit badges, rating) and handles authenticated bookmark toggling.
 */

import React, { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import API from '../../api/axios';
import { queueCourseImpression } from '../../utils/courseTracker';
import { useAuth } from '../../context/AuthContext';
import toast from 'react-hot-toast';
import {
  HiStar,
  HiOutlineUsers,
  HiOutlineClock,
  HiOutlineBookmark,
  HiBookmark,
  HiOutlineAcademicCap,
} from 'react-icons/hi';
import { truncateText, getCategoryColor, getLevelBadgeStyle } from '../../utils/helpers';
import { computeCoursePricing, formatMoney } from '../../utils/pricing';

const CourseCard = ({ course, initialBookmarked = false, onBookmarkChange, trackingSource = 'catalog' }) => {
  const { isAuthenticated } = useAuth();
  const navigate = useNavigate();
  const cardRef = useRef(null);

  const {
    _id,
    title = 'Untitled Course',
    description = '',
    instructor = {},
    category = 'Other',
    thumbnail,
    rating = 0,
    averageRating,
    enrollmentCount = 0,
    level = 'Introductory',
    durationWeeks = 4,
    effortHours = 5,
    institutionName = 'SmartLearn Faculty',
    credentialType = 'Course',
    auditAvailable = true,
  } = course || {};

  const pricing = computeCoursePricing(course);

  const [bookmarked, setBookmarked] = useState(initialBookmarked);
  const [savingBookmark, setSavingBookmark] = useState(false);

  // Track real viewport impression once the card enters the screen
  useEffect(() => {
    if (!_id || !cardRef.current) return undefined;
    if (typeof IntersectionObserver === 'undefined') {
      queueCourseImpression(_id, trackingSource);
      return undefined;
    }
    const el = cardRef.current;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          queueCourseImpression(_id, trackingSource);
          observer.disconnect();
        }
      },
      { threshold: 0.35 }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [_id, trackingSource]);

  const displayRating =
    Number(averageRating !== undefined && averageRating !== null ? averageRating : rating) || 4.8;

  const instructorName = instructor?.firstName
    ? `${instructor.firstName} ${instructor.lastName || ''}`
    : 'SmartLearn Faculty';

  const handleToggleBookmark = async (e) => {
    e.preventDefault();
    e.stopPropagation();

    if (!isAuthenticated) {
      toast('Sign in to save courses to your library.');
      navigate('/login');
      return;
    }

    try {
      setSavingBookmark(true);
      const { data } = await API.post('/bookmarks/toggle', { courseId: _id });
      setBookmarked(data.bookmarked);
      toast.success(data.message);
      if (onBookmarkChange) onBookmarkChange(_id, data.bookmarked);
    } catch {
      toast.error('Could not update saved courses.');
    } finally {
      setSavingBookmark(false);
    }
  };

  return (
    <Link
      ref={cardRef}
      to={`/courses/${_id}`}
      className="group flex flex-col bg-white rounded-xl border border-surface-border shadow-card hover:shadow-card-hover hover:border-primary-300 transition-all duration-200 overflow-hidden"
    >
      {/* Thumbnail Header */}
      <div className="relative h-44 overflow-hidden bg-primary-900">
        {thumbnail ? (
          <img
            src={thumbnail}
            alt={title}
            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-primary-900 to-primary-700">
            <HiOutlineAcademicCap className="w-14 h-14 text-white/25" />
          </div>
        )}

        <div className="absolute inset-0 bg-gradient-to-t from-primary-950/60 via-transparent to-transparent" />

        {/* Credential & Sale Badges */}
        <div className="absolute top-3 left-3 right-14 flex flex-wrap items-center gap-1.5">
          <span className="px-2.5 py-1 rounded-md bg-primary-900/90 backdrop-blur-sm text-white text-[10px] font-bold uppercase tracking-wider border border-white/15">
            {credentialType}
          </span>
          {pricing.hasActiveSale && (
            <span className="px-2 py-1 rounded-md bg-accent-600 text-white text-[10px] font-extrabold uppercase tracking-wider shadow-sm">
              {pricing.saleLabel || `${pricing.savingsPercent}% OFF`}
            </span>
          )}
        </div>

        {/* Bookmark Button */}
        <button
          type="button"
          onClick={handleToggleBookmark}
          disabled={savingBookmark}
          aria-label={bookmarked ? 'Remove bookmark' : 'Save course'}
          className="absolute top-3 right-3 p-2 rounded-lg bg-white/90 hover:bg-white text-primary-900 shadow-sm transition"
        >
          {bookmarked ? (
            <HiBookmark className="w-4 h-4 text-accent-600" />
          ) : (
            <HiOutlineBookmark className="w-4 h-4 text-dark-700" />
          )}
        </button>

        {/* Institution Tag at bottom-left of image */}
        <div className="absolute bottom-2.5 left-3 right-3 flex items-center justify-between gap-2">
          <span className="text-[11px] font-semibold text-white/95 truncate">
            {institutionName}
          </span>
        </div>
      </div>

      {/* Card Body */}
      <div className="p-5 flex-1 flex flex-col justify-between">
        <div>
          <div className="flex items-center justify-between gap-2 mb-2.5">
            <span className={`text-[11px] font-semibold px-2.5 py-0.5 rounded-md ${getCategoryColor(category)}`}>
              {category}
            </span>
            <span className={`text-[11px] font-semibold px-2 py-0.5 rounded-md ${getLevelBadgeStyle(level)}`}>
              {level}
            </span>
          </div>

          <h3 className="text-base font-bold text-dark-900 group-hover:text-primary-600 transition-colors line-clamp-2 leading-snug">
            {title}
          </h3>

          <p className="mt-2 text-xs text-dark-500 line-clamp-2 leading-relaxed">
            {truncateText(description, 105)}
          </p>
        </div>

        <div className="mt-4 pt-3.5 border-t border-surface-border space-y-2.5">
          <div className="flex items-center justify-between text-xs text-dark-500">
            <span className="truncate font-medium text-dark-700">By {instructorName}</span>
            <span className="inline-flex items-center gap-1 flex-shrink-0 font-mono text-[11px]">
              <HiOutlineClock className="w-3.5 h-3.5 text-primary-600" />
              {durationWeeks}w • {effortHours}h/wk
            </span>
          </div>

          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="flex items-center gap-0.5 text-gold-500">
                <HiStar className="w-4 h-4" />
                <span className="text-xs font-bold font-mono text-dark-900">
                  {displayRating.toFixed(1)}
                </span>
              </div>
              <span className="text-dark-300">•</span>
              <div className="flex items-center gap-1 text-xs text-dark-500">
                <HiOutlineUsers className="w-3.5 h-3.5" />
                <span className="font-mono">{enrollmentCount}</span>
              </div>
            </div>

            <div className="text-right">
              {pricing.basePrice > 0 && pricing.hasActiveSale ? (
                <span className="inline-flex items-center gap-1.5 text-xs font-bold text-dark-900 font-mono flex-wrap justify-end">
                  {auditAvailable && (
                    <span className="text-[10px] font-sans font-semibold text-secondary-600 bg-secondary-50 px-1.5 py-0.5 rounded">
                      Free Audit
                    </span>
                  )}
                  <span className="line-through text-dark-400 text-[11px]">
                    {formatMoney(pricing.basePrice)}
                  </span>
                  <span className="text-accent-700 font-extrabold">
                    {formatMoney(pricing.effectivePrice)}
                  </span>
                </span>
              ) : pricing.basePrice > 0 ? (
                <span className="inline-flex items-center gap-1.5 text-xs font-bold text-dark-900 font-mono">
                  {auditAvailable && (
                    <span className="text-[10px] font-sans font-semibold text-secondary-600 bg-secondary-50 px-1.5 py-0.5 rounded">
                      Free Audit
                    </span>
                  )}
                  <span>{formatMoney(pricing.basePrice)}</span>
                </span>
              ) : (
                <span className="text-xs font-bold text-secondary-600 bg-secondary-50 px-2 py-0.5 rounded">
                  Free Access
                </span>
              )}
            </div>
          </div>
        </div>
      </div>
    </Link>
  );
};

export default CourseCard;
