/**
 * ============================================================
 * SmartLearn Academy - MyEnrollments & Saved Library
 * ============================================================
 */

import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import API from '../api/axios';
import LoadingSpinner from '../components/LoadingSpinner';
import EmptyState from '../components/EmptyState';
import CourseCard from '../components/CourseCard';
import { HiOutlineAcademicCap, HiOutlineBadgeCheck, HiOutlineSparkles } from 'react-icons/hi';

const MyEnrollments = () => {
  const [enrollments, setEnrollments] = useState([]);
  const [bookmarks, setBookmarks] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchData = async () => {
      try {
        setLoading(true);
        const [enrRes, bmRes] = await Promise.all([
          API.get('/enrollments/my-enrollments'),
          API.get('/bookmarks'),
        ]);
        setEnrollments(enrRes.data.enrollments || []);
        setBookmarks(bmRes.data.bookmarks || []);
      } catch (err) {
        console.error('Failed to load enrollments:', err);
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, []);

  if (loading) return <LoadingSpinner text="Loading your learning library..." />;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-12">
      <div>
        <div className="mb-8">
          <span className="text-xs font-bold uppercase tracking-wider text-primary-600">
            Active &amp; Completed
          </span>
          <h1 className="font-display text-3xl sm:text-4xl font-semibold text-dark-900 mt-1">
            My Learning Library
          </h1>
          <p className="text-dark-500 text-sm mt-1">
            Resume your active tracks, review completed credentials, and revisit saved courses.
          </p>
        </div>

        {enrollments.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {enrollments.map((enr) => (
              <div
                key={enr._id}
                className="bg-white rounded-xl border border-surface-border shadow-card p-6 flex flex-col justify-between hover:shadow-card-hover transition"
              >
                <div>
                  <div className="flex justify-between items-center text-xs mb-2">
                    <span className="font-bold text-primary-600 uppercase">
                      {enr.course?.category || 'General'}
                    </span>
                    <span className="px-2 py-0.5 rounded bg-surface-sand text-dark-700 text-[10px] font-bold uppercase">
                      {enr.trackType === 'audit' ? 'Audit' : 'Verified'}
                    </span>
                  </div>

                  <h3 className="text-lg font-bold text-dark-900 mb-2 line-clamp-2">
                    {enr.course?.title}
                  </h3>
                  <p className="text-xs text-dark-500 mb-4 line-clamp-2">
                    {enr.course?.description}
                  </p>

                  <div className="flex justify-between text-xs font-mono font-bold text-dark-700 mb-1">
                    <span>Progress</span>
                    <span>{enr.progress}%</span>
                  </div>
                  <div className="w-full bg-surface-sand rounded-full h-2 mb-4">
                    <div
                      className="bg-primary-600 h-2 rounded-full transition-all duration-500"
                      style={{ width: `${enr.progress}%` }}
                    />
                  </div>

                  {enr.status === 'completed' && (
                    <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-secondary-50 text-secondary-700 text-xs font-bold border border-secondary-200 mb-4">
                      <HiOutlineBadgeCheck className="w-4 h-4" />
                      <span>Completed</span>
                    </div>
                  )}
                </div>

                <div className="pt-4 border-t border-surface-border flex gap-2">
                  <Link
                    to={`/course/${enr.course?._id}/learn`}
                    className="flex-1 py-2.5 bg-primary-600 hover:bg-primary-800 text-white font-bold text-xs text-center rounded-lg transition"
                  >
                    Continue Classroom →
                  </Link>
                  {enr.certificateNumber ? (
                    <Link
                      to={`/certificate/${enr.certificateNumber}`}
                      className="p-2.5 bg-gold-50 hover:bg-gold-100 text-gold-700 border border-gold-200 rounded-lg transition flex items-center justify-center"
                      title="View Certificate"
                    >
                      <HiOutlineBadgeCheck className="w-4 h-4" />
                    </Link>
                  ) : (
                    <Link
                      to="/ai-chat"
                      className="p-2.5 bg-ai-50 hover:bg-ai-100 text-ai-600 border border-ai-200 rounded-lg transition flex items-center justify-center"
                      title="Ask AI Tutor"
                    >
                      <HiOutlineSparkles className="w-4 h-4" />
                    </Link>
                  )}
                </div>
              </div>
            ))}
          </div>
        ) : (
          <EmptyState
            icon={HiOutlineAcademicCap}
            title="No enrolled courses yet"
            description="Browse our catalog and enroll in your first free audit or verified course."
            actionText="Explore Catalog"
            actionLink="/courses"
          />
        )}
      </div>

      {bookmarks.length > 0 && (
        <div className="pt-8 border-t border-surface-border">
          <h2 className="font-display text-2xl font-semibold text-dark-900 mb-6">
            Saved for Later ({bookmarks.length})
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {bookmarks
              .filter((b) => b.course)
              .map((b) => (
                <CourseCard
                  key={b._id}
                  course={b.course}
                  initialBookmarked={true}
                  onBookmarkChange={(cid, kept) => {
                    if (!kept) {
                      setBookmarks((prev) =>
                        prev.filter((item) => (item.course?._id || item.course) !== cid)
                      );
                    }
                  }}
                />
              ))}
          </div>
        </div>
      )}
    </div>
  );
};

export default MyEnrollments;
