/**
 * ============================================================
 * SmartLearn Academy - Personalized Learning Dashboard
 * ============================================================
 */

import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import API from '../../api/axios';
import StatCard from '../../components/common/StatCard';
import LoadingSpinner from '../../components/common/LoadingSpinner';
import CourseCard from '../../components/course/CourseCard';
import AdminAnalyticsCharts from '../../components/admin/AdminAnalyticsCharts';
import toast from 'react-hot-toast';
import {
  HiOutlineBookOpen,
  HiOutlineSparkles,
  HiOutlineBadgeCheck,
  HiOutlineUserGroup,
  HiOutlinePlus,
  HiOutlineArrowRight,
  HiOutlineFire,
  HiOutlineCurrencyDollar,
  HiOutlineCheckCircle,
  HiOutlineGift,
  HiOutlineCalendar,
  HiOutlineClipboardCheck,
  HiOutlineSpeakerphone,
  HiOutlineChatAlt2,
  HiOutlineChartBar,
  HiOutlineEye,
} from 'react-icons/hi';

const Dashboard = () => {
  const { user, isStudent, isInstructor, isAdmin, refreshUser } = useAuth();

  const [loading, setLoading] = useState(true);
  const [enrollments, setEnrollments] = useState([]);
  const [bookmarks, setBookmarks] = useState([]);
  const [certificates, setCertificates] = useState([]);
  const [instructorCourses, setInstructorCourses] = useState([]);
  const [instructorWithdrawals, setInstructorWithdrawals] = useState([]);
  const [upcomingSessions, setUpcomingSessions] = useState([]);
  const [pendingGradingCount, setPendingGradingCount] = useState(0);
  const [instructorAnalytics, setInstructorAnalytics] = useState(null);
  const [decidingWdId, setDecidingWdId] = useState(null);
  const [adminStats, setAdminStats] = useState(null);
  const [inquiries, setInquiries] = useState([]);

  // Student dashboard tabs & weekly goal
  const [studentTab, setStudentTab] = useState('active');
  const [weeklyGoal, setWeeklyGoal] = useState(3);
  const [savingGoal, setSavingGoal] = useState(false);

  // AI Study Recommendations
  const [aiRecs, setAiRecs] = useState(null);
  const [aiRecsMeta, setAiRecsMeta] = useState(null);
  const [selectedRecCourseId, setSelectedRecCourseId] = useState('');
  const [loadingRecs, setLoadingRecs] = useState(false);

  const loadInstructorData = async () => {
    const nowIso = new Date().toISOString();
    const twoWeeksIso = new Date(Date.now() + 14 * 86400000).toISOString();
    const [crsRes, wdRes, schedRes, queueRes, analyticsRes] = await Promise.all([
      API.get('/courses/instructor/my-courses'),
      API.get('/withdrawals/instructor').catch(() => ({ data: { withdrawals: [] } })),
      API.get(`/schedule/my?from=${encodeURIComponent(nowIso)}&to=${encodeURIComponent(twoWeeksIso)}`).catch(() => ({
        data: { events: [] },
      })),
      API.get('/submissions/instructor/queue?status=submitted').catch(() => ({
        data: { submissions: [] },
      })),
      API.get('/courses/instructor/analytics?days=30').catch(() => ({ data: null })),
    ]);
    setInstructorCourses(crsRes.data.courses || []);
    setInstructorWithdrawals(wdRes.data.withdrawals || []);
    setInstructorAnalytics(analyticsRes?.data?.summary || null);
    const liveList = (schedRes.data.events || [])
      .filter((e) => e.kind === 'session' && e.status !== 'cancelled')
      .slice(0, 4);
    setUpcomingSessions(liveList);
    setPendingGradingCount(Array.isArray(queueRes.data.submissions) ? queueRes.data.submissions.length : 0);
  };

  useEffect(() => {
    const fetchDashboardData = async () => {
      try {
        setLoading(true);
        if (isStudent) {
          const [enrRes, bmRes, certRes] = await Promise.all([
            API.get('/enrollments/my-enrollments'),
            API.get('/bookmarks'),
            API.get('/enrollments/my-certificates'),
          ]);
          const enrList = enrRes.data.enrollments || [];
          setEnrollments(enrList);
          setBookmarks(bmRes.data.bookmarks || []);
          setCertificates(certRes.data.certificates || []);
          if (enrList[0]?.weeklyGoalLessons) {
            setWeeklyGoal(enrList[0].weeklyGoalLessons);
          }
          refreshUser?.();
        } else if (isInstructor) {
          await loadInstructorData();
        } else if (isAdmin) {
          const [admRes, inqRes] = await Promise.all([
            API.get('/admin/dashboard'),
            API.get('/enterprise/inquiries'),
          ]);
          setAdminStats(admRes.data.stats || null);
          setInquiries(inqRes.data.inquiries || []);
        }
      } catch (err) {
        console.error('Error fetching dashboard data:', err);
      } finally {
        setLoading(false);
      }
    };

    fetchDashboardData();
  }, [isStudent, isInstructor, isAdmin]);

  const handleInstructorWithdrawalDecision = async (withdrawalId, decision) => {
    const note =
      decision === 'reject'
        ? window.prompt('Optional reason for declining withdrawal:', '') || ''
        : '';
    try {
      setDecidingWdId(withdrawalId);
      const { data } = await API.put(`/withdrawals/${withdrawalId}/instructor-decision`, {
        decision,
        note,
      });
      toast.success(data.message);
      await Promise.all([loadInstructorData(), refreshUser?.()]);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to submit decision.');
    } finally {
      setDecidingWdId(null);
    }
  };

  const handleSaveWeeklyGoal = async (newGoal) => {
    try {
      setWeeklyGoal(newGoal);
      setSavingGoal(true);
      const { data } = await API.put('/enrollments/goal', { weeklyGoalLessons: newGoal });
      toast.success(data.message);
    } catch {
      toast.error('Could not save weekly study goal.');
    } finally {
      setSavingGoal(false);
    }
  };

  const handleFetchAIRecommendations = async (targetCourseId) => {
    try {
      setLoadingRecs(true);
      const { data } = await API.post('/ai/recommendations', {
        courseId: targetCourseId || undefined,
      });
      setAiRecs(data.recommendations);
      setAiRecsMeta(data.meta || null);
      toast.success('Personalized study path generated!');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to generate AI recommendations.');
    } finally {
      setLoadingRecs(false);
    }
  };

  if (loading) return <LoadingSpinner text="Loading your workspace..." />;

  const activeEnrollments = enrollments.filter((e) => e.status !== 'dropped');
  const totalCompletedUnits = activeEnrollments.reduce(
    (sum, e) => sum + (Array.isArray(e.completedLessons) ? e.completedLessons.length : 0),
    0
  );
  const spotlightEnrollment =
    activeEnrollments.find((e) => e.status === 'active') || activeEnrollments[0];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      {/* Institutional Welcome Header */}
      <div className="bg-primary-900 rounded-2xl p-7 sm:p-9 text-white shadow-card border border-primary-800 flex flex-col lg:flex-row justify-between items-start lg:items-center gap-6">
        <div>
          <span className="inline-block px-3 py-1 rounded bg-white/10 text-gold-300 text-[11px] font-bold uppercase tracking-wider mb-2.5">
            {user?.role?.toUpperCase()} PORTAL
          </span>
          <h1 className="font-display text-3xl sm:text-4xl font-semibold">
            Welcome back, {user?.firstName} {user?.lastName}
          </h1>
          <p className="text-slate-300 text-sm mt-1.5 max-w-xl">
            {isStudent &&
              'Track your study goals, resume active courses, manage saved bookmarks, and verify credentials.'}
            {isInstructor &&
              'Author structured courses, generate AI assessments, evaluate student essays, and monitor your 90% account revenue share.'}
            {isAdmin &&
              'Oversee platform growth, manage user roles, and review incoming enterprise cohort inquiries.'}
          </p>
        </div>

        <div className="flex flex-wrap gap-3">
          {isStudent && (
            <>
              <Link
                to="/ai-chat"
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-ai-600 hover:bg-ai-700 text-white font-bold text-xs shadow-sm transition"
              >
                <HiOutlineSparkles className="w-4 h-4" />
                <span>AI Course Tutor</span>
              </Link>
              <Link
                to="/programs"
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-white/10 hover:bg-white/15 border border-white/20 text-white font-bold text-xs transition"
              >
                <HiOutlineBadgeCheck className="w-4 h-4 text-gold-300" />
                <span>Certificate Programs</span>
              </Link>
            </>
          )}

          {isInstructor && (
            <>
              <Link
                to="/create-course"
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-accent-600 hover:bg-accent-700 text-white font-bold text-xs shadow-sm transition"
              >
                <HiOutlinePlus className="w-4 h-4" />
                <span>Create Course</span>
              </Link>
              <Link
                to="/schedule"
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-primary-600 hover:bg-primary-500 border border-white/15 text-white font-bold text-xs transition"
              >
                <HiOutlineCalendar className="w-4 h-4 text-gold-300" />
                <span>Lecture Schedule</span>
              </Link>
              <Link
                to="/instructor/students"
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-white/10 hover:bg-white/15 border border-white/20 text-white font-bold text-xs transition"
              >
                <HiOutlineUserGroup className="w-4 h-4 text-secondary-300" />
                <span>Students &amp; Announcements</span>
              </Link>
              <Link
                to="/instructor/analytics"
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-white/10 hover:bg-white/15 border border-white/20 text-white font-bold text-xs transition"
              >
                <HiOutlineChartBar className="w-4 h-4 text-gold-300" />
                <span>Course Analytics</span>
              </Link>
              <Link
                to="/instructor/grading"
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-white/10 hover:bg-white/15 border border-white/20 text-white font-bold text-xs transition"
              >
                <HiOutlineClipboardCheck className="w-4 h-4 text-gold-300" />
                <span>Grading Queue</span>
                {pendingGradingCount > 0 && (
                  <span className="px-1.5 py-0.5 rounded-full bg-accent-600 text-white font-mono text-[10px] font-bold">
                    {pendingGradingCount}
                  </span>
                )}
              </Link>
              <Link
                to="/instructor/earnings"
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-white/10 hover:bg-white/15 border border-white/20 text-white font-bold text-xs transition"
              >
                <HiOutlineCurrencyDollar className="w-4 h-4 text-secondary-300" />
                <span>Earnings Ledger</span>
              </Link>
            </>
          )}

          {isAdmin && (
            <>
              <Link
                to="/admin?tab=analytics"
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-primary-600 hover:bg-primary-500 border border-white/15 text-white font-bold text-xs shadow-sm transition"
              >
                <HiOutlineChartBar className="w-4 h-4 text-gold-300" />
                <span>Platform Analytics</span>
              </Link>
              <Link
                to="/admin"
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-white/10 hover:bg-white/15 border border-white/20 text-white font-bold text-xs transition"
              >
                <HiOutlineBadgeCheck className="w-4 h-4 text-secondary-300" />
                <span>Admin Control Center</span>
              </Link>
              <Link
                to="/admin/users"
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-accent-600 hover:bg-accent-700 text-white font-bold text-xs shadow-sm transition"
              >
                <HiOutlineUserGroup className="w-4 h-4" />
                <span>Manage Users</span>
              </Link>
            </>
          )}
        </div>
      </div>

      {/* ── STUDENT WORKSPACE ── */}
      {isStudent && (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            <StatCard
              title="Active Enrollments"
              value={activeEnrollments.length}
              icon={HiOutlineBookOpen}
              color="teal"
            />
            <StatCard
              title="Units Completed"
              value={totalCompletedUnits}
              icon={HiOutlineCheckCircle}
              color="emerald"
            />
            <StatCard
              title="Earned Credentials"
              value={certificates.length}
              icon={HiOutlineBadgeCheck}
              color="gold"
            />
            <StatCard
              title="Wallet Refunds Balance"
              value={`$${Number(user?.walletBalance || 0).toFixed(2)}`}
              icon={HiOutlineCurrencyDollar}
              color="accent"
            />
          </div>

          {/* Reward Points & Course Credit Banner */}
          <div className="bg-gradient-to-r from-gold-50 via-white to-secondary-50 rounded-2xl border border-gold-200 p-5 shadow-card flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
            <div className="flex items-start gap-3.5">
              <div className="w-11 h-11 rounded-xl bg-gold-100 border border-gold-300 text-gold-700 flex items-center justify-center flex-shrink-0">
                <HiOutlineGift className="w-6 h-6" />
              </div>
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-gold-700">
                  Reward Points &amp; Course Credit
                </p>
                <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1 mt-0.5">
                  <span className="font-mono text-xl font-extrabold text-dark-900">
                    {Number(user?.rewardPoints || 0).toLocaleString()} pts
                  </span>
                  <span className="text-xs font-semibold text-dark-400">•</span>
                  <span className="font-mono text-lg font-extrabold text-secondary-700">
                    ${Number(user?.rewardCreditBalance || 0).toFixed(2)}{' '}
                    <span className="font-sans text-xs font-semibold text-dark-600">
                      course-only dollars
                    </span>
                  </span>
                </div>
                <p className="text-xs text-dark-600 mt-1">
                  Earn points from daily study milestones and purchases, then convert them into
                  dollars redeemable strictly for courses at checkout.
                </p>
              </div>
            </div>
            <Link
              to="/rewards"
              className="btn-primary text-xs py-2.5 px-4 whitespace-nowrap flex-shrink-0"
            >
              <span>View Rewards &amp; Redeem →</span>
            </Link>
          </div>

          {/* Spotlight Resume + Weekly Goal Row */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Resume Spotlight */}
            <div className="lg:col-span-8 bg-white rounded-2xl border border-surface-border p-6 shadow-card flex flex-col justify-between">
              {spotlightEnrollment ? (
                <>
                  <div>
                    <div className="flex items-center justify-between gap-3 mb-2">
                      <span className="text-[11px] font-bold uppercase tracking-wider text-primary-600">
                        Continue Where You Left Off
                      </span>
                      <span className="px-2.5 py-0.5 rounded bg-surface-sand text-dark-800 text-[10px] font-bold uppercase">
                        {spotlightEnrollment.trackType === 'audit' ? 'Audit Track' : 'Verified Track'}
                      </span>
                    </div>
                    <h2 className="font-display text-2xl font-semibold text-dark-900">
                      {spotlightEnrollment.course?.title}
                    </h2>
                    <p className="text-xs text-dark-500 mt-1">
                      {spotlightEnrollment.course?.institutionName || 'SmartLearn Faculty'} •{' '}
                      {spotlightEnrollment.course?.category}
                    </p>
                  </div>

                  <div className="mt-5">
                    <div className="flex justify-between text-xs font-semibold mb-1.5">
                      <span className="text-dark-600">Course Completion</span>
                      <span className="font-mono text-primary-700">
                        {spotlightEnrollment.progress}%
                      </span>
                    </div>
                    <div className="w-full h-2.5 rounded-full bg-surface-sand overflow-hidden mb-4">
                      <div
                        className="h-full bg-primary-600 rounded-full transition-all"
                        style={{ width: `${spotlightEnrollment.progress}%` }}
                      />
                    </div>
                    <Link
                      to={`/course/${spotlightEnrollment.course?._id}/learn`}
                      className="btn-accent text-xs"
                    >
                      <span>Resume Classroom</span>
                      <HiOutlineArrowRight className="w-4 h-4" />
                    </Link>
                  </div>
                </>
              ) : (
                <div className="text-center py-8">
                  <h3 className="font-display text-xl font-semibold text-dark-900 mb-2">
                    Start Your First Course Today
                  </h3>
                  <p className="text-sm text-dark-500 mb-4">
                    Audit open lectures or enroll in a stackable Professional Certificate program.
                  </p>
                  <Link to="/courses" className="btn-primary text-xs">
                    Browse Catalog →
                  </Link>
                </div>
              )}
            </div>

            {/* Weekly Study Goal Widget */}
            <div className="lg:col-span-4 bg-white rounded-2xl border border-surface-border p-6 shadow-card flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between mb-2">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-gold-700 flex items-center gap-1">
                    <HiOutlineFire className="w-4 h-4 text-gold-500" />
                    Weekly Study Goal
                  </span>
                  <span className="font-mono text-xs font-bold text-dark-900">
                    {Math.min(totalCompletedUnits, weeklyGoal)}/{weeklyGoal} units
                  </span>
                </div>
                <h3 className="text-base font-bold text-dark-900">
                  Stay on Pace This Week
                </h3>
                <p className="text-xs text-dark-500 mt-1">
                  Learners who set a weekly target complete credentials 2.4x faster.
                </p>

                <div className="w-full h-2.5 rounded-full bg-gold-50 overflow-hidden my-4 border border-gold-200">
                  <div
                    className="h-full bg-gold-500 rounded-full transition-all"
                    style={{
                      width: `${Math.min(100, Math.round((totalCompletedUnits / Math.max(1, weeklyGoal)) * 100))}%`,
                    }}
                  />
                </div>
              </div>

              <div>
                <p className="text-[11px] font-bold text-dark-500 uppercase mb-2">
                  Target Units / Week
                </p>
                <div className="grid grid-cols-4 gap-2">
                  {[2, 3, 5, 7].map((goalOpt) => (
                    <button
                      key={goalOpt}
                      type="button"
                      disabled={savingGoal}
                      onClick={() => handleSaveWeeklyGoal(goalOpt)}
                      className={`py-1.5 rounded-lg font-mono text-xs font-bold border transition ${
                        weeklyGoal === goalOpt
                          ? 'bg-primary-900 text-white border-primary-900'
                          : 'bg-surface-canvas text-dark-700 border-surface-border hover:bg-surface-sand'
                      }`}
                    >
                      {goalOpt}/wk
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* Student Tab Navigation */}
          <div className="flex border-b border-surface-border gap-6 overflow-x-auto">
            {[
              { id: 'active', label: `My Courses (${activeEnrollments.length})` },
              { id: 'saved', label: `Saved Library (${bookmarks.length})` },
              { id: 'certificates', label: `Certificates (${certificates.length})` },
              { id: 'ai', label: 'Adaptive AI Study Path' },
            ].map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setStudentTab(t.id)}
                className={`pb-3 text-sm font-bold border-b-2 whitespace-nowrap transition ${
                  studentTab === t.id
                    ? 'border-primary-600 text-primary-700'
                    : 'border-transparent text-dark-500 hover:text-dark-900'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          {/* Tab: My Active Courses */}
          {studentTab === 'active' && (
            activeEnrollments.length > 0 ? (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {activeEnrollments.map((enr) => (
                  <div
                    key={enr._id}
                    className="bg-white rounded-xl border border-surface-border shadow-card p-5 flex flex-col justify-between"
                  >
                    <div>
                      <div className="flex items-center justify-between text-xs mb-2">
                        <span className="font-bold text-primary-600 uppercase">
                          {enr.course?.category || 'General'}
                        </span>
                        <span className="font-mono font-bold text-dark-800">{enr.progress}%</span>
                      </div>
                      <h3 className="text-base font-bold text-dark-900 line-clamp-2 mb-3">
                        {enr.course?.title}
                      </h3>
                      <div className="w-full bg-surface-sand rounded-full h-2 mb-4">
                        <div
                          className="bg-primary-600 h-2 rounded-full transition-all"
                          style={{ width: `${enr.progress}%` }}
                        />
                      </div>
                    </div>

                    <div className="flex gap-2">
                      <Link
                        to={`/course/${enr.course?._id}/learn`}
                        className="flex-1 py-2.5 rounded-lg bg-primary-50 hover:bg-primary-100 text-primary-700 font-bold text-xs text-center transition"
                      >
                        Continue Learning →
                      </Link>
                      {enr.certificateNumber && (
                        <Link
                          to={`/certificate/${enr.certificateNumber}`}
                          className="p-2.5 rounded-lg bg-gold-50 text-gold-700 hover:bg-gold-100 border border-gold-200 transition"
                          title="View Verified Certificate"
                        >
                          <HiOutlineBadgeCheck className="w-5 h-5" />
                        </Link>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="bg-white rounded-xl p-10 text-center border border-surface-border">
                <p className="text-sm text-dark-500 mb-4">You have not enrolled in any courses yet.</p>
                <Link to="/courses" className="btn-primary text-xs">
                  Explore Course Catalog
                </Link>
              </div>
            )
          )}

          {/* Tab: Saved Bookmarks */}
          {studentTab === 'saved' && (
            bookmarks.length > 0 ? (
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
                          setBookmarks((prev) => prev.filter((item) => (item.course?._id || item.course) !== cid));
                        }
                      }}
                    />
                  ))}
              </div>
            ) : (
              <div className="bg-white rounded-xl p-10 text-center border border-surface-border">
                <p className="text-sm text-dark-500 mb-4">
                  Click the bookmark icon on any course card to save courses here for later.
                </p>
                <Link to="/courses" className="btn-primary text-xs">
                  Discover Courses
                </Link>
              </div>
            )
          )}

          {/* Tab: Certificates */}
          {studentTab === 'certificates' && (
            certificates.length > 0 ? (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {certificates.map((cert) => (
                  <div
                    key={cert._id}
                    className="bg-white rounded-xl border border-surface-border p-6 shadow-card flex items-center justify-between gap-4"
                  >
                    <div>
                      <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded bg-gold-50 text-gold-700 border border-gold-200">
                        Verified Credential
                      </span>
                      <h4 className="font-display text-xl font-semibold text-dark-900 mt-2">
                        {cert.course?.title}
                      </h4>
                      <p className="text-xs font-mono text-dark-500 mt-1">
                        ID: {cert.certificateNumber}
                      </p>
                    </div>
                    <Link
                      to={`/certificate/${cert.certificateNumber}`}
                      className="btn-primary text-xs flex-shrink-0"
                    >
                      View Diploma →
                    </Link>
                  </div>
                ))}
              </div>
            ) : (
              <div className="bg-white rounded-xl p-10 text-center border border-surface-border">
                <p className="text-sm text-dark-500">
                  Complete 100% of a Verified Track course to earn your official verifiable certificate.
                </p>
              </div>
            )
          )}

          {/* Tab: AI Adaptive Study Path */}
          {studentTab === 'ai' && (
            <div className="bg-ai-900 text-white rounded-2xl p-7 shadow-card">
              <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-4">
                <div>
                  <span className="text-xs font-bold uppercase tracking-wider text-gold-300 flex items-center gap-1.5">
                    <HiOutlineSparkles className="w-4 h-4" />
                    Adaptive Learning Intelligence
                  </span>
                  <h3 className="font-display text-2xl font-semibold mt-1">
                    Personalized AI Study Path &amp; Focus Areas
                  </h3>
                </div>
                {activeEnrollments.length > 0 && (
                  <div className="flex flex-wrap items-center gap-2">
                    <select
                      value={selectedRecCourseId}
                      onChange={(e) => setSelectedRecCourseId(e.target.value)}
                      className="px-3 py-2 rounded-lg bg-white/15 border border-white/25 text-white text-xs font-semibold outline-none [&>option]:text-dark-900"
                    >
                      <option value="">All Enrolled Courses</option>
                      {activeEnrollments.map((enr) => (
                        <option key={enr._id} value={enr.course?._id || ''}>
                          {enr.course?.title || 'Course'}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={() => handleFetchAIRecommendations(selectedRecCourseId)}
                      disabled={loadingRecs}
                      className="px-5 py-2.5 rounded-lg bg-white text-ai-900 font-bold text-xs hover:bg-ai-50 transition disabled:opacity-50"
                    >
                      {loadingRecs ? 'Analyzing Progress...' : 'Generate AI Study Path →'}
                    </button>
                  </div>
                )}
              </div>

              {aiRecs ? (
                <div className="mt-4 pt-4 border-t border-white/15 space-y-3">
                  {aiRecsMeta && (
                    <span className="inline-block px-2 py-0.5 rounded bg-white/10 text-[10px] font-mono text-indigo-100">
                      {aiRecsMeta.usedFallback ? 'Offline telemetry coach' : `Analyzed by ${aiRecsMeta.modelUsed}`}
                    </span>
                  )}
                  <p className="text-sm text-indigo-100 leading-relaxed">{aiRecs.recommendation}</p>
                  {aiRecs.focusAreas && (
                    <div className="flex flex-wrap gap-2">
                      {aiRecs.focusAreas.map((fa, idx) => (
                        <span
                          key={idx}
                          className="px-3 py-1 bg-white/10 rounded-lg text-xs font-semibold text-gold-200"
                        >
                          {fa}
                        </span>
                      ))}
                    </div>
                  )}
                  {Array.isArray(aiRecs.nextSteps) && aiRecs.nextSteps.length > 0 && (
                    <ul className="list-disc list-inside text-xs text-indigo-100 space-y-1">
                      {aiRecs.nextSteps.map((step, idx) => (
                        <li key={idx}>{step}</li>
                      ))}
                    </ul>
                  )}
                  {aiRecs.encouragement && (
                    <p className="text-xs text-indigo-200 italic">&ldquo;{aiRecs.encouragement}&rdquo;</p>
                  )}
                </div>
              ) : (
                <p className="text-xs text-indigo-200">
                  Have AI analyze your assessment performance and unit progress to recommend focused revision modules.
                </p>
              )}
            </div>
          )}
        </>
      )}

      {/* ── INSTRUCTOR WORKSPACE ── */}
      {isInstructor && (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            <StatCard
              title="Courses Authored"
              value={instructorCourses.length}
              icon={HiOutlineBookOpen}
              color="teal"
            />
            <StatCard
              title="Enrolled Learners"
              value={instructorCourses.reduce((sum, c) => sum + (c.enrollmentCount || 0), 0)}
              icon={HiOutlineUserGroup}
              color="emerald"
            />
            <StatCard
              title="Published Catalog"
              value={instructorCourses.filter((c) => c.status === 'published').length}
              icon={HiOutlineBadgeCheck}
              color="gold"
            />
            <StatCard
              title="Instructor Account (90%)"
              value={`$${Number(user?.walletBalance || 0).toFixed(2)}`}
              icon={HiOutlineCurrencyDollar}
              color="accent"
            />
          </div>

          {/* Course Impressions & Reach Summary Strip */}
          {instructorAnalytics && (
            <div className="bg-gradient-to-r from-indigo-50 via-white to-primary-50 rounded-2xl border border-indigo-200/80 p-5 shadow-card flex flex-col lg:flex-row lg:items-center justify-between gap-4">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-5 flex-1">
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-wider text-indigo-700 flex items-center gap-1">
                    <HiOutlineEye className="w-3.5 h-3.5" /> Impressions
                  </p>
                  <p className="font-mono text-xl font-extrabold text-dark-900 mt-0.5">
                    {Number(instructorAnalytics.totalImpressions || 0).toLocaleString()}
                  </p>
                </div>
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-wider text-primary-700 flex items-center gap-1">
                    <HiOutlineUserGroup className="w-3.5 h-3.5" /> Unique Reach
                  </p>
                  <p className="font-mono text-xl font-extrabold text-primary-800 mt-0.5">
                    {Number(instructorAnalytics.totalReach || 0).toLocaleString()}
                  </p>
                </div>
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-wider text-gold-700">
                    Page Views / CTR
                  </p>
                  <p className="font-mono text-xl font-extrabold text-dark-900 mt-0.5">
                    {Number(instructorAnalytics.totalViews || 0).toLocaleString()}{' '}
                    <span className="text-xs font-bold text-gold-700">({instructorAnalytics.ctrPercent || 0}%)</span>
                  </p>
                </div>
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-wider text-emerald-700">
                    Conversion Rate
                  </p>
                  <p className="font-mono text-xl font-extrabold text-emerald-700 mt-0.5">
                    {instructorAnalytics.conversionPercent || 0}%
                  </p>
                </div>
              </div>
              <Link
                to="/instructor/analytics"
                className="btn-primary text-xs py-2.5 px-4 whitespace-nowrap shrink-0"
              >
                <HiOutlineChartBar className="w-4 h-4" />
                <span>View Full Insights →</span>
              </Link>
            </div>
          )}

          {/* Student Withdrawal Requests Awaiting Instructor Acceptance */}
          {instructorWithdrawals.filter((w) => w.status === 'pending_instructor').length > 0 && (
            <div className="bg-amber-50 border border-amber-200 rounded-2xl p-6 space-y-4">
              <div className="flex flex-wrap justify-between items-center gap-2">
                <div>
                  <h2 className="text-lg font-bold text-amber-900">
                    Course Withdrawal Requests Awaiting Your Acceptance (
                    {instructorWithdrawals.filter((w) => w.status === 'pending_instructor').length})
                  </h2>
                  <p className="text-xs text-amber-800">
                    Step 1 of 2: Accepting returns your 90% share to Admin Account; Step 2: Admin refunds 100% to the student.
                  </p>
                </div>
                <Link to="/instructor/earnings" className="text-xs font-bold text-amber-900 underline">
                  View Full Withdrawal &amp; Earnings History →
                </Link>
              </div>

              <div className="space-y-3">
                {instructorWithdrawals
                  .filter((w) => w.status === 'pending_instructor')
                  .map((w) => (
                    <div
                      key={w._id}
                      className="bg-white rounded-xl p-4 border border-amber-200 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3"
                    >
                      <div className="space-y-0.5 text-xs">
                        <p className="font-bold text-sm text-dark-900">
                          {w.student?.firstName} {w.student?.lastName} — {w.course?.title}
                        </p>
                        <p className="text-dark-600">
                          Reason: &quot;{w.reason}&quot; • Refund Amount:{' '}
                          <span className="font-mono font-bold text-emerald-700">
                            ${Number(w.refundAmount || 0).toFixed(2)}
                          </span>
                        </p>
                      </div>
                      <div className="flex gap-2 shrink-0">
                        <button
                          type="button"
                          disabled={decidingWdId === w._id}
                          onClick={() => handleInstructorWithdrawalDecision(w._id, 'approve')}
                          className="px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition disabled:opacity-50"
                        >
                          Accept &amp; Return Share to Admin
                        </button>
                        <button
                          type="button"
                          disabled={decidingWdId === w._id}
                          onClick={() => handleInstructorWithdrawalDecision(w._id, 'reject')}
                          className="px-3.5 py-2 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-bold transition disabled:opacity-50"
                        >
                          Decline
                        </button>
                      </div>
                    </div>
                  ))}
              </div>
            </div>
          )}

          {/* Instructor Operations Strip: Upcoming Lectures + Teaching Actions */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-7 bg-white rounded-2xl border border-surface-border p-6 shadow-card space-y-4">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h2 className="text-base font-bold text-dark-900 flex items-center gap-2">
                    <HiOutlineCalendar className="w-5 h-5 text-primary-600" />
                    <span>Upcoming Lecture Schedule (Next 14 Days)</span>
                  </h2>
                  <p className="text-xs text-dark-500 mt-0.5">
                    Live classes, premieres, and office hours you have scheduled.
                  </p>
                </div>
                <Link to="/schedule" className="text-xs font-bold text-primary-700 hover:underline whitespace-nowrap">
                  Open Scheduler →
                </Link>
              </div>

              {upcomingSessions.length > 0 ? (
                <div className="space-y-2.5">
                  {upcomingSessions.map((ev) => (
                    <div
                      key={ev._id}
                      className="p-3 rounded-xl border border-surface-border bg-surface-canvas/70 flex flex-wrap items-center justify-between gap-2 text-xs"
                    >
                      <div className="min-w-0">
                        <p className="font-bold text-dark-900 truncate">{ev.title}</p>
                        <p className="text-dark-500 truncate">
                          {ev.courseTitle} ·{' '}
                          {new Date(ev.startAt).toLocaleString([], {
                            weekday: 'short',
                            day: 'numeric',
                            month: 'short',
                            hour: '2-digit',
                            minute: '2-digit',
                          })}{' '}
                          ({ev.durationMinutes} min)
                        </p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        {ev.meetingUrl && (
                          <a
                            href={ev.meetingUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="px-2.5 py-1 rounded-lg bg-primary-600 text-white font-bold"
                          >
                            Launch
                          </a>
                        )}
                        <Link
                          to={`/schedule?course=${ev.courseId}`}
                          className="px-2.5 py-1 rounded-lg border border-surface-border bg-white text-dark-700 font-semibold"
                        >
                          Manage
                        </Link>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="rounded-xl border border-dashed border-surface-border bg-surface-canvas/50 p-6 text-center text-xs text-dark-500 space-y-2">
                  <p>No live lectures scheduled in the next 14 days.</p>
                  <Link to="/schedule" className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-primary-600 text-white font-bold">
                    <HiOutlinePlus className="w-3.5 h-3.5" />
                    Schedule a Lecture
                  </Link>
                </div>
              )}
            </div>

            <div className="lg:col-span-5 bg-white rounded-2xl border border-surface-border p-6 shadow-card space-y-3">
              <h2 className="text-base font-bold text-dark-900">Teaching Action Center</h2>
              <p className="text-xs text-dark-500">Jump straight to everyday lecturer workflows.</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-2.5 pt-1">
                <Link
                  to="/instructor/grading"
                  className="p-3 rounded-xl border border-surface-border hover:border-primary-300 hover:bg-primary-50/40 flex items-center justify-between gap-2 text-xs font-semibold text-dark-800 transition"
                >
                  <span className="inline-flex items-center gap-2">
                    <HiOutlineClipboardCheck className="w-4 h-4 text-primary-600" />
                    Review Grading Queue
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded-full font-mono text-[10px] font-bold ${
                      pendingGradingCount > 0
                        ? 'bg-accent-100 text-accent-800'
                        : 'bg-surface-canvas text-dark-500'
                    }`}
                  >
                    {pendingGradingCount} pending
                  </span>
                </Link>
                <Link
                  to="/instructor/students?tab=announcements"
                  className="p-3 rounded-xl border border-surface-border hover:border-primary-300 hover:bg-primary-50/40 flex items-center justify-between gap-2 text-xs font-semibold text-dark-800 transition"
                >
                  <span className="inline-flex items-center gap-2">
                    <HiOutlineSpeakerphone className="w-4 h-4 text-gold-600" />
                    Broadcast Course Announcement
                  </span>
                  <HiOutlineArrowRight className="w-3.5 h-3.5 text-dark-400" />
                </Link>
                <Link
                  to="/instructor/students?tab=roster"
                  className="p-3 rounded-xl border border-surface-border hover:border-primary-300 hover:bg-primary-50/40 flex items-center justify-between gap-2 text-xs font-semibold text-dark-800 transition"
                >
                  <span className="inline-flex items-center gap-2">
                    <HiOutlineUserGroup className="w-4 h-4 text-emerald-600" />
                    Student Roster &amp; Progress
                  </span>
                  <HiOutlineArrowRight className="w-3.5 h-3.5 text-dark-400" />
                </Link>
                <Link
                  to="/instructor/students?tab=reviews"
                  className="p-3 rounded-xl border border-surface-border hover:border-primary-300 hover:bg-primary-50/40 flex items-center justify-between gap-2 text-xs font-semibold text-dark-800 transition"
                >
                  <span className="inline-flex items-center gap-2">
                    <HiOutlineChatAlt2 className="w-4 h-4 text-ai-600" />
                    Reviews &amp; Discussion Forums
                  </span>
                  <HiOutlineArrowRight className="w-3.5 h-3.5 text-dark-400" />
                </Link>
              </div>
            </div>
          </div>

          <div>
            <div className="flex flex-wrap justify-between items-center gap-3 mb-5">
              <h2 className="font-display text-2xl font-semibold text-dark-900">
                Faculty Course Studio
              </h2>
              <div className="flex gap-2.5">
                <Link
                  to="/ai-grader"
                  className="px-3.5 py-2 rounded-lg bg-ai-50 text-ai-600 border border-ai-200 text-xs font-bold hover:bg-ai-100"
                >
                  AI Essay Grader
                </Link>
                <Link to="/create-course" className="btn-accent text-xs py-2">
                  + New Course
                </Link>
              </div>
            </div>

            {instructorCourses.length > 0 ? (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                {instructorCourses.map((c) => (
                  <div
                    key={c._id}
                    className="bg-white rounded-xl border border-surface-border shadow-card p-5 flex flex-col justify-between"
                  >
                    <div>
                      <div className="flex flex-wrap gap-1.5 items-center">
                        <span
                          className={`px-2 py-0.5 text-[10px] font-bold rounded uppercase ${
                            c.status === 'published'
                              ? 'bg-secondary-50 text-secondary-700'
                              : 'bg-gold-50 text-gold-700'
                          }`}
                        >
                          {c.status}
                        </span>
                        <span
                          className={`px-2 py-0.5 text-[10px] font-bold rounded uppercase ${
                            c.approvalStatus === 'rejected'
                              ? 'bg-rose-100 text-rose-800'
                              : c.approvalStatus === 'pending'
                              ? 'bg-amber-100 text-amber-800'
                              : 'bg-emerald-50 text-emerald-700'
                          }`}
                        >
                          {c.approvalStatus === 'pending'
                            ? 'Pending Admin'
                            : c.approvalStatus === 'rejected'
                            ? 'Rejected'
                            : 'Approved'}
                        </span>
                      </div>
                      <h3 className="text-base font-bold text-dark-900 line-clamp-2 mt-2 mb-1.5">
                        {c.title}
                      </h3>
                      <p className="text-xs font-mono text-dark-500 mb-2">
                        {c.enrollmentCount || 0} learners • ${c.price || 0}
                      </p>
                      <div className="flex flex-wrap gap-2 mb-4 text-[10px] font-mono font-bold">
                        <span className="px-2 py-0.5 rounded bg-indigo-50 text-indigo-700 border border-indigo-200">
                          {Number(c.impressionsCount || 0).toLocaleString()} impr
                        </span>
                        <span className="px-2 py-0.5 rounded bg-primary-50 text-primary-700 border border-primary-200">
                          {Number(c.reachCount || 0).toLocaleString()} reach
                        </span>
                        <span className="px-2 py-0.5 rounded bg-gold-50 text-gold-700 border border-gold-200">
                          {Number(c.viewsCount || 0).toLocaleString()} views
                        </span>
                      </div>
                    </div>
                    <div className="space-y-2">
                      <div className="flex gap-2">
                        <Link
                          to={`/course/${c._id}/learn`}
                          className="flex-1 py-2 bg-primary-600 hover:bg-primary-700 text-white font-semibold rounded-lg text-xs text-center transition"
                        >
                          Watch Videos
                        </Link>
                        <Link
                          to={`/edit-course/${c._id}`}
                          className="flex-1 py-2 bg-surface-canvas hover:bg-surface-sand text-dark-800 font-semibold rounded-lg text-xs text-center border border-surface-border transition"
                        >
                          Edit All
                        </Link>
                      </div>
                      <div className="grid grid-cols-4 gap-1.5">
                        <Link
                          to={`/instructor/analytics?course=${c._id}`}
                          className="py-1.5 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 font-semibold rounded-lg text-[10px] text-center transition"
                        >
                          Insights
                        </Link>
                        <Link
                          to={`/schedule?course=${c._id}`}
                          className="py-1.5 bg-primary-50 hover:bg-primary-100 text-primary-700 font-semibold rounded-lg text-[10px] text-center transition"
                        >
                          Schedule
                        </Link>
                        <Link
                          to={`/instructor/students?course=${c._id}`}
                          className="py-1.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 font-semibold rounded-lg text-[10px] text-center transition"
                        >
                          Students
                        </Link>
                        <Link
                          to={`/course/${c._id}/discussions`}
                          className="py-1.5 bg-surface-canvas hover:bg-surface-sand text-dark-700 font-semibold rounded-lg text-[10px] text-center border border-surface-border transition"
                        >
                          Forum
                        </Link>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="bg-white rounded-xl p-10 text-center border border-surface-border">
                <p className="text-dark-500 text-sm mb-4">You have not created any courses yet.</p>
                <Link to="/create-course" className="btn-primary text-xs">
                  Create Your First Course
                </Link>
              </div>
            )}
          </div>
        </>
      )}

      {/* ── ADMIN WORKSPACE ── */}
      {isAdmin && (
        <>
          {adminStats && (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
                <StatCard
                  title="Total Revenue (100%)"
                  value={`$${Number(adminStats.totalRevenue || 0).toFixed(2)}`}
                  icon={HiOutlineCurrencyDollar}
                  color="teal"
                />
                <StatCard
                  title="Admin Earning (10%)"
                  value={`$${Number(adminStats.adminEarnings || 0).toFixed(2)}`}
                  icon={HiOutlineBadgeCheck}
                  color="emerald"
                />
                <StatCard
                  title="Admin Account Balance"
                  value={`$${Number(adminStats.adminWalletBalance || 0).toFixed(2)}`}
                  icon={HiOutlineCurrencyDollar}
                  color="gold"
                />
                <StatCard
                  title="Pending Payments"
                  value={adminStats.pendingPaymentApprovals || 0}
                  icon={HiOutlineBookOpen}
                  color="ai"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
                <StatCard title="Total Users" value={adminStats.totalUsers} icon={HiOutlineUserGroup} color="teal" />
                <StatCard title="Pending Course Approvals" value={adminStats.pendingCourseApprovals || 0} icon={HiOutlineBookOpen} color="gold" />
                <StatCard
                  title="Transferred to Instructors (90%)"
                  value={`$${Number(adminStats.instructorTransferredTotal || 0).toFixed(2)}`}
                  icon={HiOutlineCurrencyDollar}
                  color="emerald"
                />
                <StatCard title="Open Withdrawals" value={adminStats.pendingWithdrawals || 0} icon={HiOutlineBadgeCheck} color="ai" />
              </div>
            </>
          )}

          {/* Comprehensive Admin Graphs & Trend Analytics (shown immediately on Dashboard) */}
          <AdminAnalyticsCharts />

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-white rounded-xl p-6 border border-surface-border shadow-card">
              <h3 className="text-base font-bold text-dark-900 mb-4">Quick Admin Controls</h3>
              <div className="flex gap-3 flex-wrap">
                <Link to="/admin" className="btn-primary text-xs">
                  Dynamic Switches &amp; Approvals
                </Link>
                <Link to="/admin?tab=analytics" className="btn-outline text-xs">
                  Full Analytics Tab
                </Link>
                <Link to="/admin/users" className="btn-outline text-xs">
                  Manage Users &amp; Permissions
                </Link>
                <Link to="/courses" className="btn-outline text-xs">
                  Inspect Public Catalog
                </Link>
              </div>
            </div>

            <div className="bg-white rounded-xl p-6 border border-surface-border shadow-card">
              <h3 className="text-base font-bold text-dark-900 mb-3">
                Recent Enterprise Cohort Inquiries
              </h3>
              {inquiries.length > 0 ? (
                <div className="divide-y divide-surface-border">
                  {inquiries.slice(0, 3).map((inq) => (
                    <div key={inq._id} className="py-2.5 flex justify-between items-center text-xs">
                      <div>
                        <p className="font-bold text-dark-900">{inq.organization}</p>
                        <p className="text-dark-500">
                          {inq.fullName} ({inq.workEmail}) • {inq.teamSize}
                        </p>
                      </div>
                      <span className="px-2 py-0.5 rounded bg-primary-50 text-primary-700 font-bold uppercase text-[10px]">
                        {inq.status}
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-dark-500">No enterprise inquiries submitted yet.</p>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
};

export default Dashboard;
