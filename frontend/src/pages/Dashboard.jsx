/**
 * ============================================================
 * SmartLearn LMS - Dashboard Page
 * ============================================================
 * 
 * Central hub for logged-in users. Adapts dynamically for
 * Student, Instructor, and Admin personas with KPIs, shortcuts,
 * course activity, and AI Personalized Study Recommendations.
 * 
 * @page
 */

import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import API from '../api/axios';
import StatCard from '../components/StatCard';
import LoadingSpinner from '../components/LoadingSpinner';
import CourseCard from '../components/CourseCard';
import toast from 'react-hot-toast';
import {
  HiOutlineAcademicCap,
  HiOutlineBookOpen,
  HiOutlineSparkles,
  HiOutlineBadgeCheck,
  HiOutlineUserGroup,
  HiOutlinePlus,
  HiOutlineChat,
  HiOutlineArrowRight,
  HiOutlineFire,
  HiOutlineCurrencyDollar,
  HiOutlineLightBulb,
} from 'react-icons/hi';

const Dashboard = () => {
  const { user, isStudent, isInstructor, isAdmin } = useAuth();

  const [loading, setLoading] = useState(true);
  const [enrollments, setEnrollments] = useState([]);
  const [instructorCourses, setInstructorCourses] = useState([]);
  const [adminStats, setAdminStats] = useState(null);

  // AI Personalized Study Recommendations State
  const [aiRecs, setAiRecs] = useState(null);
  const [loadingRecs, setLoadingRecs] = useState(false);

  useEffect(() => {
    const fetchDashboardData = async () => {
      try {
        setLoading(true);
        if (isStudent) {
          const { data } = await API.get('/enrollments/my-enrollments');
          setEnrollments(data.enrollments || []);
        } else if (isInstructor) {
          const { data } = await API.get('/courses/instructor/my-courses');
          setInstructorCourses(data.courses || []);
        } else if (isAdmin) {
          const { data } = await API.get('/admin/dashboard');
          setAdminStats(data.stats || null);
        }
      } catch (err) {
        console.error('Error fetching dashboard data:', err);
      } finally {
        setLoading(false);
      }
    };

    fetchDashboardData();
  }, [isStudent, isInstructor, isAdmin]);

  const handleFetchAIRecommendations = async (courseId) => {
    try {
      setLoadingRecs(true);
      const { data } = await API.post('/ai/recommendations', { courseId });
      setAiRecs(data.recommendations);
      toast.success('Personalized study path generated!');
    } catch (err) {
      toast.error('Failed to generate AI recommendations.');
    } finally {
      setLoadingRecs(false);
    }
  };

  if (loading) {
    return <LoadingSpinner text="Loading your dashboard..." />;
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      {/* Welcome Header */}
      <div className="bg-gradient-to-r from-blue-700 via-indigo-700 to-blue-800 rounded-3xl p-8 text-white shadow-xl mb-8 flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
        <div>
          <span className="inline-block px-3 py-1 rounded-full bg-white/20 text-xs font-semibold uppercase tracking-wider mb-2">
            {user?.role?.toUpperCase()} PORTAL
          </span>
          <h1 className="text-3xl font-black">
            Welcome, {user?.firstName} {user?.lastName}! 👋
          </h1>
          <p className="text-blue-100 text-sm mt-1 max-w-xl">
            {isStudent && "Continue your learning journey, inspect your adaptive AI study recommendations, and compete on the academic leaderboard."}
            {isInstructor && "Track course sales, manage modules, use AI to grade essays, or auto-generate quiz questions."}
            {isAdmin && "Oversee system operations, user management, and institution-wide learning metrics."}
          </p>
        </div>

        {/* Quick Action Buttons */}
        <div className="flex flex-wrap gap-3">
          {isStudent && (
            <>
              <Link
                to="/ai-chat"
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-white text-blue-700 font-bold hover:bg-blue-50 shadow-md transition"
              >
                <HiOutlineSparkles className="w-5 h-5 text-amber-500" />
                <span>AI Course Tutor</span>
              </Link>
              <Link
                to="/leaderboard"
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-blue-900/60 text-white font-bold hover:bg-blue-900 border border-white/20 shadow-md transition"
              >
                <HiOutlineFire className="w-5 h-5 text-amber-400" />
                <span>Leaderboard</span>
              </Link>
            </>
          )}

          {isInstructor && (
            <>
              <Link
                to="/create-course"
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-white text-blue-700 font-bold hover:bg-blue-50 shadow-md transition"
              >
                <HiOutlinePlus className="w-5 h-5" />
                <span>Create Course</span>
              </Link>
              <Link
                to="/instructor/earnings"
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-600 text-white font-bold hover:bg-emerald-700 shadow-md transition"
              >
                <HiOutlineCurrencyDollar className="w-5 h-5" />
                <span>Sales Revenue</span>
              </Link>
            </>
          )}

          {isAdmin && (
            <Link
              to="/admin/users"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-white text-blue-700 font-bold hover:bg-blue-50 shadow-md transition"
            >
              <HiOutlineUserGroup className="w-5 h-5" />
              <span>Manage Users</span>
            </Link>
          )}
        </div>
      </div>

      {/* ── Student Dashboard View ────────────────────────────── */}
      {isStudent && (
        <>
          {/* Metrics */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
            <StatCard
              title="Enrolled Courses"
              value={enrollments.length}
              icon={HiOutlineBookOpen}
              color="blue"
            />
            <StatCard
              title="Completed Courses"
              value={enrollments.filter((e) => e.status === 'completed').length}
              icon={HiOutlineBadgeCheck}
              color="emerald"
            />
            <StatCard
              title="In Progress"
              value={enrollments.filter((e) => e.status === 'active').length}
              icon={HiOutlineAcademicCap}
              color="amber"
            />
            <StatCard
              title="AI Assistant"
              value="24/7 Ready"
              icon={HiOutlineSparkles}
              color="indigo"
            />
          </div>

          {/* AI Adaptive Learning Path Generator */}
          {enrollments.length > 0 && (
            <div className="bg-gradient-to-r from-purple-900 to-indigo-900 text-white rounded-3xl p-6 sm:p-8 mb-10 shadow-xl">
              <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-4">
                <div>
                  <span className="text-xs font-bold uppercase tracking-wider text-amber-300 flex items-center gap-1.5">
                    <HiOutlineSparkles className="w-4 h-4" />
                    Adaptive Learning Intelligence
                  </span>
                  <h3 className="text-xl font-black mt-1">Personalized AI Study Path & Focus Areas</h3>
                </div>
                <button
                  onClick={() => handleFetchAIRecommendations(enrollments[0]?.course?._id)}
                  disabled={loadingRecs}
                  className="px-5 py-2.5 rounded-xl bg-white text-purple-900 font-bold text-xs hover:bg-purple-50 transition shadow-md disabled:opacity-50"
                >
                  {loadingRecs ? 'Analyzing Performance...' : 'Generate AI Study Path →'}
                </button>
              </div>

              {aiRecs ? (
                <div className="mt-4 pt-4 border-t border-white/10 space-y-3">
                  <p className="text-sm text-purple-100 leading-relaxed font-medium">
                    {aiRecs.recommendation}
                  </p>
                  {aiRecs.focusAreas && (
                    <div className="flex flex-wrap gap-2 pt-2">
                      {aiRecs.focusAreas.map((fa, idx) => (
                        <span key={idx} className="px-3 py-1 bg-white/10 rounded-lg text-xs font-semibold text-amber-200">
                          🎯 {fa}
                        </span>
                      ))}
                    </div>
                  )}
                  {aiRecs.encouragement && (
                    <p className="text-xs text-purple-300 italic pt-2">"{aiRecs.encouragement}"</p>
                  )}
                </div>
              ) : (
                <p className="text-xs text-purple-200">
                  Click the button to have Google Gemini analyze your quiz scores, completion speed, and lesson engagement to recommend your next learning milestones.
                </p>
              )}
            </div>
          )}

          {/* Enrolled Courses Grid */}
          <div className="mb-10">
            <div className="flex justify-between items-center mb-6">
              <h2 className="text-xl font-bold text-gray-900">My Active Courses</h2>
              <Link to="/courses" className="text-sm font-semibold text-blue-600 hover:text-blue-700 flex items-center gap-1">
                Browse catalog <HiOutlineArrowRight className="w-4 h-4" />
              </Link>
            </div>

            {enrollments.length > 0 ? (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                {enrollments.map((enr) => (
                  <div key={enr._id} className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5 flex flex-col justify-between">
                    <div>
                      <div className="flex items-center justify-between text-xs text-gray-500 mb-2">
                        <span className="font-semibold text-blue-600 uppercase">{enr.course?.category || 'General'}</span>
                        <span className="font-bold text-gray-700">{enr.progress}% Done</span>
                      </div>
                      <h3 className="text-base font-bold text-gray-800 line-clamp-2 mb-3">
                        {enr.course?.title}
                      </h3>
                      {/* Progress Bar */}
                      <div className="w-full bg-gray-100 rounded-full h-2 mb-4">
                        <div
                          className="bg-blue-600 h-2 rounded-full transition-all duration-500"
                          style={{ width: `${enr.progress}%` }}
                        />
                      </div>
                    </div>
                    <div className="flex gap-2">
                      <Link
                        to={`/course/${enr.course?._id}/learn`}
                        className="flex-1 py-2.5 rounded-xl bg-blue-50 hover:bg-blue-100 text-blue-700 font-bold text-xs text-center transition block"
                      >
                        Continue Classroom →
                      </Link>
                      {enr.status === 'completed' && (
                        <Link
                          to="/certificate/CERT-2026-IUBAT-1001"
                          className="p-2.5 rounded-xl bg-amber-50 text-amber-700 hover:bg-amber-100 transition"
                          title="View Certificate"
                        >
                          <HiOutlineBadgeCheck className="w-5 h-5" />
                        </Link>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="bg-white rounded-2xl p-10 text-center border border-gray-100">
                <p className="text-gray-500 text-sm mb-4">You have not enrolled in any courses yet.</p>
                <Link
                  to="/courses"
                  className="px-6 py-2.5 bg-blue-600 text-white font-bold rounded-xl text-sm hover:bg-blue-700 transition"
                >
                  Explore Course Catalog
                </Link>
              </div>
            )}
          </div>
        </>
      )}

      {/* ── Instructor Dashboard View ─────────────────────────── */}
      {isInstructor && (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 mb-10">
            <StatCard
              title="Total Courses Created"
              value={instructorCourses.length}
              icon={HiOutlineBookOpen}
              color="blue"
            />
            <StatCard
              title="Active Students"
              value={instructorCourses.reduce((sum, c) => sum + (c.enrollmentCount || 0), 0)}
              icon={HiOutlineUserGroup}
              color="emerald"
            />
            <StatCard
              title="Published Courses"
              value={instructorCourses.filter((c) => c.status === 'published').length}
              icon={HiOutlineBadgeCheck}
              color="indigo"
            />
          </div>

          <div className="mb-10">
            <div className="flex justify-between items-center mb-6">
              <h2 className="text-xl font-bold text-gray-900">Your Managed Courses</h2>
              <div className="flex gap-3">
                <Link to="/ai-grader" className="text-xs font-bold text-purple-600 hover:text-purple-700 bg-purple-50 px-3 py-1.5 rounded-lg border border-purple-200">
                  AI Essay Grader 🤖
                </Link>
                <Link to="/create-course" className="text-xs font-bold text-blue-600 hover:text-blue-700 bg-blue-50 px-3 py-1.5 rounded-lg border border-blue-200">
                  + Create New Course
                </Link>
              </div>
            </div>

            {instructorCourses.length > 0 ? (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                {instructorCourses.map((c) => (
                  <div key={c._id} className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5 flex flex-col justify-between">
                    <div>
                      <span className={`px-2 py-0.5 text-xs font-bold rounded-md uppercase ${c.status === 'published' ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'}`}>
                        {c.status}
                      </span>
                      <h3 className="text-base font-bold text-gray-800 line-clamp-2 mt-2 mb-2">
                        {c.title}
                      </h3>
                      <p className="text-xs text-gray-500 mb-4">{c.enrollmentCount || 0} Students Enrolled | ${c.price || 0}</p>
                    </div>
                    <Link
                      to={`/edit-course/${c._id}`}
                      className="w-full py-2 bg-gray-50 hover:bg-gray-100 text-gray-700 font-semibold rounded-xl text-xs text-center border transition"
                    >
                      Manage Modules & AI Quizzes
                    </Link>
                  </div>
                ))}
              </div>
            ) : (
              <div className="bg-white rounded-2xl p-10 text-center border border-gray-100">
                <p className="text-gray-500 text-sm mb-4">You have not created any courses yet.</p>
                <Link
                  to="/create-course"
                  className="px-6 py-2.5 bg-blue-600 text-white font-bold rounded-xl text-sm hover:bg-blue-700 transition"
                >
                  Create Your First Course
                </Link>
              </div>
            )}
          </div>
        </>
      )}

      {/* ── Admin Dashboard View ─────────────────────────────── */}
      {isAdmin && adminStats && (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 mb-10">
            <StatCard
              title="Total Users"
              value={adminStats.totalUsers}
              icon={HiOutlineUserGroup}
              color="blue"
            />
            <StatCard
              title="Total Courses"
              value={adminStats.totalCourses}
              icon={HiOutlineBookOpen}
              color="indigo"
            />
            <StatCard
              title="Total Enrollments"
              value={adminStats.totalEnrollments}
              icon={HiOutlineAcademicCap}
              color="emerald"
            />
            <StatCard
              title="Total Quizzes & Exams"
              value={adminStats.totalAssessments}
              icon={HiOutlineBadgeCheck}
              color="amber"
            />
          </div>

          <div className="bg-white rounded-2xl p-6 border border-gray-100 shadow-sm">
            <h3 className="text-lg font-bold text-gray-800 mb-4">Quick Admin Controls</h3>
            <div className="flex gap-4 flex-wrap">
              <Link
                to="/admin/users"
                className="px-5 py-2.5 rounded-xl bg-blue-600 text-white font-semibold text-sm hover:bg-blue-700 transition"
              >
                Manage All Users
              </Link>
              <Link
                to="/courses"
                className="px-5 py-2.5 rounded-xl border border-gray-200 text-gray-700 font-semibold text-sm hover:bg-gray-50 transition"
              >
                Inspect All Courses
              </Link>
            </div>
          </div>
        </>
      )}
    </div>
  );
};

export default Dashboard;
