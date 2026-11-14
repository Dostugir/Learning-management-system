/**
 * ============================================================
 * SmartLearn LMS - MyEnrollments Page
 * ============================================================
 * 
 * Student enrolled courses dashboard with progress bars,
 * completion certificates, and quick access to study modules.
 * 
 * @page
 */

import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import API from '../api/axios';
import LoadingSpinner from '../components/LoadingSpinner';
import EmptyState from '../components/EmptyState';
import { HiOutlineAcademicCap, HiOutlineBadgeCheck, HiOutlineSparkles } from 'react-icons/hi';

const MyEnrollments = () => {
  const [enrollments, setEnrollments] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchMyEnrollments = async () => {
      try {
        setLoading(true);
        const { data } = await API.get('/enrollments/my-enrollments');
        setEnrollments(data.enrollments || []);
      } catch (err) {
        console.error('Failed to load enrolled courses:', err);
      } finally {
        setLoading(false);
      }
    };

    fetchMyEnrollments();
  }, []);

  if (loading) {
    return <LoadingSpinner text="Retrieving your enrolled courses..." />;
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      <div className="mb-8">
        <h1 className="text-3xl font-black text-gray-900">My Enrolled Courses</h1>
        <p className="text-gray-500 text-sm mt-1">Track your progress and continue studying where you left off</p>
      </div>

      {enrollments.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
          {enrollments.map((enr) => (
            <div
              key={enr._id}
              className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6 flex flex-col justify-between hover:shadow-md transition"
            >
              <div>
                {/* Course Header */}
                <div className="flex justify-between items-center text-xs text-gray-500 mb-2">
                  <span className="font-semibold text-blue-600 uppercase">
                    {enr.course?.category || 'General'}
                  </span>
                  <span className="font-bold text-gray-700">{enr.progress}% Completed</span>
                </div>

                <h3 className="text-lg font-bold text-gray-900 mb-2 line-clamp-2">
                  {enr.course?.title}
                </h3>
                <p className="text-xs text-gray-500 mb-4 line-clamp-2">
                  {enr.course?.description}
                </p>

                {/* Progress Bar */}
                <div className="w-full bg-gray-100 rounded-full h-2.5 mb-4">
                  <div
                    className="bg-blue-600 h-2.5 rounded-full transition-all duration-500"
                    style={{ width: `${enr.progress}%` }}
                  />
                </div>

                {/* Completion Badge */}
                {enr.status === 'completed' && (
                  <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 text-emerald-700 text-xs font-bold border border-emerald-200 mb-4">
                    <HiOutlineBadgeCheck className="w-4 h-4 text-emerald-600" />
                    <span>Course Completed & Certified!</span>
                  </div>
                )}
              </div>

              <div className="pt-4 border-t border-gray-100 flex gap-2">
                <Link
                  to={`/course/${enr.course?._id}/learn`}
                  className="flex-1 py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs text-center rounded-xl transition"
                >
                  Continue Learning →
                </Link>
                <Link
                  to="/ai-chat"
                  className="p-2.5 bg-amber-50 hover:bg-amber-100 text-amber-700 rounded-xl transition flex items-center justify-center"
                  title="Ask AI Tutor"
                >
                  <HiOutlineSparkles className="w-4 h-4" />
                </Link>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <EmptyState
          icon={HiOutlineAcademicCap}
          title="No enrolled courses"
          description="Browse our public catalog and enroll in your first course to begin learning."
          actionText="Explore Catalog"
          actionLink="/courses"
        />
      )}
    </div>
  );
};

export default MyEnrollments;
