/**
 * ============================================================
 * SmartLearn Academy - Lecturer Students, Announcements & Reviews Hub
 * ============================================================
 * Unified workspace for lecturers (and admins) to:
 *  1. Inspect enrolled student roster, progress, certificates & export CSV
 *  2. Broadcast course announcements (in-app + optional email)
 *  3. Review student ratings/feedback & launch course discussion forums
 */

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import {
  HiOutlineUserGroup,
  HiOutlineSpeakerphone,
  HiOutlineChatAlt2,
  HiOutlineStar,
  HiOutlineDownload,
  HiOutlineSearch,
  HiOutlineMail,
  HiOutlineBadgeCheck,
  HiOutlineCheckCircle,
  HiOutlineClock,
  HiOutlineTrendingUp,
} from 'react-icons/hi';
import API from '../../api/axios';
import AIWriterButton from '../../components/common/AIWriterButton';
import StatCard from '../../components/common/StatCard';
import LoadingSpinner from '../../components/common/LoadingSpinner';

const TABS = [
  { id: 'roster', label: 'Student Roster & Progress', icon: HiOutlineUserGroup },
  { id: 'announcements', label: 'Course Announcements', icon: HiOutlineSpeakerphone },
  { id: 'reviews', label: 'Reviews & Discussions', icon: HiOutlineChatAlt2 },
];

const PRIORITY_STYLE = {
  info: 'bg-primary-50 text-primary-700 border-primary-200',
  success: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  warning: 'bg-amber-50 text-amber-800 border-amber-200',
  error: 'bg-rose-50 text-rose-700 border-rose-200',
};

const InstructorStudentsHub = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialTab = searchParams.get('tab') || 'roster';
  const initialCourse = searchParams.get('course') || '';

  const [tab, setTab] = useState(TABS.some((t) => t.id === initialTab) ? initialTab : 'roster');
  const [courseFilter, setCourseFilter] = useState(initialCourse);
  const [statusFilter, setStatusFilter] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');

  const [courses, setCourses] = useState([]);
  const [summary, setSummary] = useState({
    totalEnrollments: 0,
    uniqueStudents: 0,
    activeCount: 0,
    completedCount: 0,
    droppedCount: 0,
    averageProgress: 0,
    certificatesIssued: 0,
  });
  const [roster, setRoster] = useState([]);
  const [loadingRoster, setLoadingRoster] = useState(true);

  // Announcements state
  const [announcements, setAnnouncements] = useState([]);
  const [loadingAnn, setLoadingAnn] = useState(false);
  const [sendingAnn, setSendingAnn] = useState(false);
  const [annForm, setAnnForm] = useState({
    courseId: initialCourse,
    title: '',
    priority: 'info',
    message: '',
    sendEmail: false,
  });

  // Reviews state
  const [reviewCourseId, setReviewCourseId] = useState(initialCourse);
  const [reviewData, setReviewData] = useState({
    count: 0,
    averageRating: 0,
    breakdown: { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 },
    reviews: [],
  });
  const [loadingReviews, setLoadingReviews] = useState(false);

  const switchTab = (nextTab) => {
    setTab(nextTab);
    const next = new URLSearchParams(searchParams);
    next.set('tab', nextTab);
    setSearchParams(next, { replace: true });
  };

  const loadRoster = useCallback(async () => {
    try {
      setLoadingRoster(true);
      const qs = new URLSearchParams();
      if (courseFilter) qs.set('courseId', courseFilter);
      if (statusFilter !== 'all') qs.set('status', statusFilter);
      if (searchQuery.trim()) qs.set('search', searchQuery.trim());
      const { data } = await API.get(`/enrollments/instructor/roster?${qs.toString()}`);
      setCourses(data.courses || []);
      setSummary(data.summary || {});
      setRoster(data.roster || []);
      if (!annForm.courseId && data.courses?.[0]?._id) {
        setAnnForm((prev) => ({ ...prev, courseId: data.courses[0]._id }));
      }
      if (!reviewCourseId && data.courses?.[0]?._id) {
        setReviewCourseId(data.courses[0]._id);
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to load student roster.');
    } finally {
      setLoadingRoster(false);
    }
  }, [courseFilter, statusFilter, searchQuery]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const timer = setTimeout(loadRoster, searchQuery ? 250 : 0);
    return () => clearTimeout(timer);
  }, [loadRoster, searchQuery]);

  const loadAnnouncements = useCallback(async () => {
    try {
      setLoadingAnn(true);
      const { data } = await API.get('/announcements');
      setAnnouncements(data.announcements || []);
    } catch {
      toast.error('Failed to load announcements.');
    } finally {
      setLoadingAnn(false);
    }
  }, []);

  useEffect(() => {
    if (tab === 'announcements') loadAnnouncements();
  }, [tab, loadAnnouncements]);

  useEffect(() => {
    if (tab !== 'reviews' || !reviewCourseId) return;
    setLoadingReviews(true);
    API.get(`/reviews/course/${reviewCourseId}`)
      .then(({ data }) => {
        setReviewData({
          count: data.count || 0,
          averageRating: data.averageRating || 0,
          breakdown: data.breakdown || { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 },
          reviews: data.reviews || [],
        });
      })
      .catch(() => toast.error('Failed to load course reviews.'))
      .finally(() => setLoadingReviews(false));
  }, [tab, reviewCourseId]);

  const handleExportCsv = () => {
    if (roster.length === 0) {
      toast.error('No roster rows to export.');
      return;
    }
    const esc = (v) => {
      const s = String(v ?? '');
      const safe = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
      return /[",\n\r]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
    };
    const headers = [
      'Student Name',
      'Email',
      'Phone',
      'Course',
      'Track',
      'Status',
      'Progress (%)',
      'Completed Lessons',
      'Total Lessons',
      'Certificate',
      'Enrolled At',
    ];
    const rows = roster.map((r) => [
      `${r.student.firstName} ${r.student.lastName}`.trim(),
      r.student.email,
      r.student.phone || '',
      r.course.title,
      r.trackType,
      r.status,
      r.progress,
      r.completedLessonsCount,
      r.totalLessons,
      r.certificateNumber || '',
      r.enrolledAt ? new Date(r.enrolledAt).toISOString() : '',
    ]);
    const csv = [headers.join(','), ...rows.map((row) => row.map(esc).join(','))].join('\r\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'smartlearn-student-roster.csv';
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    toast.success('Student roster exported as CSV.');
  };

  const handleSendAnnouncement = async (e) => {
    e.preventDefault();
    if (!annForm.courseId) {
      toast.error('Choose a target course.');
      return;
    }
    try {
      setSendingAnn(true);
      const { data } = await API.post('/announcements', {
        audience: 'course',
        courseId: annForm.courseId,
        title: annForm.title.trim(),
        priority: annForm.priority,
        message: annForm.message.trim(),
        sendEmail: Boolean(annForm.sendEmail),
      });
      toast.success(data.message || 'Announcement sent!');
      setAnnForm((prev) => ({ ...prev, title: '', message: '', sendEmail: false }));
      loadAnnouncements();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to send announcement.');
    } finally {
      setSendingAnn(false);
    }
  };

  const selectedReviewCourse = useMemo(
    () => courses.find((c) => c._id === reviewCourseId) || null,
    [courses, reviewCourseId]
  );

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-5 border-b border-surface-border">
        <div>
          <span className="text-xs font-bold uppercase tracking-wider text-primary-700 bg-primary-50 px-2.5 py-1 rounded">
            Lecturer Engagement Hub
          </span>
          <h1 className="font-display text-3xl font-semibold text-dark-900 mt-2 flex items-center gap-2">
            <HiOutlineUserGroup className="w-7 h-7 text-primary-600" />
            Students, Announcements &amp; Reviews
          </h1>
          <p className="text-xs text-dark-500 mt-1">
            Monitor enrolled learner progress, broadcast course-wide announcements, inspect ratings, and jump into discussions.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link to="/schedule" className="btn-outline text-xs py-2">
            Lecture Schedule
          </Link>
          <Link to="/instructor/grading" className="btn-outline text-xs py-2">
            Grading Queue
          </Link>
        </div>
      </div>

      {/* Tab Bar */}
      <div className="flex border-b border-surface-border gap-4 overflow-x-auto">
        {TABS.map((t) => {
          const Icon = t.icon;
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => switchTab(t.id)}
              className={`inline-flex items-center gap-2 px-1 py-3 text-sm font-semibold border-b-2 whitespace-nowrap transition ${
                active
                  ? 'border-primary-600 text-primary-700'
                  : 'border-transparent text-dark-500 hover:text-dark-900'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{t.label}</span>
            </button>
          );
        })}
      </div>

      {/* ── TAB 1: STUDENT ROSTER & PROGRESS ── */}
      {tab === 'roster' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            <StatCard
              title="Total Enrollments"
              value={summary.totalEnrollments || 0}
              icon={HiOutlineUserGroup}
              color="teal"
              subtitle={`${summary.uniqueStudents || 0} unique learners`}
            />
            <StatCard
              title="Active Learners"
              value={summary.activeCount || 0}
              icon={HiOutlineClock}
              color="accent"
            />
            <StatCard
              title="Completed / Certified"
              value={summary.completedCount || 0}
              icon={HiOutlineBadgeCheck}
              color="emerald"
              subtitle={`${summary.certificatesIssued || 0} certificates issued`}
            />
            <StatCard
              title="Average Progress"
              value={`${summary.averageProgress || 0}%`}
              icon={HiOutlineTrendingUp}
              color="gold"
            />
          </div>

          <div className="bg-white rounded-2xl border border-surface-border p-4 shadow-card flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2.5 flex-1">
              <div className="relative min-w-[200px] flex-1 max-w-xs">
                <HiOutlineSearch className="w-4 h-4 text-dark-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search student or email..."
                  className="input-field text-xs py-2 pl-9"
                />
              </div>
              <select
                value={courseFilter}
                onChange={(e) => setCourseFilter(e.target.value)}
                className="input-field text-xs py-2 w-auto min-w-[180px]"
              >
                <option value="">All Courses</option>
                {courses.map((c) => (
                  <option key={c._id} value={c._id}>
                    {c.title}
                  </option>
                ))}
              </select>
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="input-field text-xs py-2 w-auto"
              >
                <option value="all">All Statuses</option>
                <option value="active">Active</option>
                <option value="completed">Completed</option>
                <option value="dropped">Dropped</option>
              </select>
            </div>
            <button type="button" onClick={handleExportCsv} className="btn-outline text-xs py-2">
              <HiOutlineDownload className="w-4 h-4" /> Export CSV
            </button>
          </div>

          {loadingRoster ? (
            <LoadingSpinner text="Loading student roster..." />
          ) : roster.length > 0 ? (
            <div className="bg-white rounded-2xl border border-surface-border shadow-card overflow-x-auto">
              <table className="min-w-full divide-y divide-surface-border text-left text-xs">
                <thead className="bg-surface-canvas text-[11px] font-bold uppercase tracking-wider text-dark-500">
                  <tr>
                    <th className="px-5 py-3">Student</th>
                    <th className="px-4 py-3">Course</th>
                    <th className="px-4 py-3">Track</th>
                    <th className="px-4 py-3">Progress</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3">Enrolled</th>
                    <th className="px-5 py-3 text-right">Contact</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-surface-border">
                  {roster.map((row) => (
                    <tr key={row._id} className="hover:bg-surface-canvas/60 transition">
                      <td className="px-5 py-3.5">
                        <p className="font-bold text-dark-900">
                          {row.student.firstName} {row.student.lastName}
                        </p>
                        <p className="text-[11px] text-dark-500">{row.student.email}</p>
                        {row.student.phone && (
                          <p className="text-[10px] font-mono text-dark-400">{row.student.phone}</p>
                        )}
                      </td>
                      <td className="px-4 py-3.5 font-medium text-dark-800 max-w-[220px] truncate">
                        {row.course.title}
                      </td>
                      <td className="px-4 py-3.5 uppercase text-[10px] font-bold text-dark-600">
                        {row.trackType}
                      </td>
                      <td className="px-4 py-3.5 min-w-[150px]">
                        <div className="flex items-center justify-between text-[11px] font-mono mb-1">
                          <span className="font-bold text-primary-700">{row.progress}%</span>
                          <span className="text-dark-400">
                            {row.completedLessonsCount}/{row.totalLessons}
                          </span>
                        </div>
                        <div className="w-full h-2 rounded-full bg-surface-sand overflow-hidden">
                          <div
                            className={`h-full rounded-full ${
                              row.progress >= 100 ? 'bg-emerald-600' : 'bg-primary-600'
                            }`}
                            style={{ width: `${row.progress}%` }}
                          />
                        </div>
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <span
                          className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                            row.status === 'completed'
                              ? 'bg-emerald-50 text-emerald-700'
                              : row.status === 'dropped'
                              ? 'bg-rose-50 text-rose-700'
                              : 'bg-primary-50 text-primary-700'
                          }`}
                        >
                          {row.status}
                        </span>
                        {row.certificateNumber && (
                          <Link
                            to={`/certificate/${row.certificateNumber}`}
                            className="ml-1.5 inline-flex items-center gap-0.5 text-[10px] font-bold text-gold-700 hover:underline"
                          >
                            <HiOutlineCheckCircle className="w-3.5 h-3.5" /> Cert
                          </Link>
                        )}
                      </td>
                      <td className="px-4 py-3.5 font-mono text-dark-500 whitespace-nowrap">
                        {row.enrolledAt ? new Date(row.enrolledAt).toLocaleDateString() : '—'}
                      </td>
                      <td className="px-5 py-3.5 text-right whitespace-nowrap">
                        {row.student.email && (
                          <a
                            href={`mailto:${row.student.email}?subject=${encodeURIComponent(
                              `Regarding ${row.course.title}`
                            )}`}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-surface-border bg-white hover:bg-primary-50 hover:text-primary-700 font-semibold"
                          >
                            <HiOutlineMail className="w-3.5 h-3.5" />
                            Email
                          </a>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="bg-white rounded-2xl border border-dashed border-surface-border p-10 text-center text-sm text-dark-500">
              No enrolled students match the current filter.
            </div>
          )}
        </div>
      )}

      {/* ── TAB 2: COURSE ANNOUNCEMENTS ── */}
      {tab === 'announcements' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <form
            onSubmit={handleSendAnnouncement}
            className="lg:col-span-5 bg-white rounded-2xl border border-surface-border p-6 shadow-card space-y-4 h-fit"
          >
            <div>
              <h2 className="font-display text-xl font-semibold text-dark-900">
                Broadcast Course Announcement
              </h2>
              <p className="text-xs text-dark-500 mt-0.5">
                Notify every active student enrolled in the selected course via in-app alert and optional email.
              </p>
            </div>

            <label className="block">
              <span className="text-xs font-bold text-dark-700 uppercase">Target Course *</span>
              <select
                required
                className="input-field text-sm mt-1"
                value={annForm.courseId}
                onChange={(e) => setAnnForm({ ...annForm, courseId: e.target.value })}
              >
                <option value="" disabled>Select course...</option>
                {courses.map((c) => (
                  <option key={c._id} value={c._id}>
                    {c.title}
                  </option>
                ))}
              </select>
            </label>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="block sm:col-span-2">
                <span className="text-xs font-bold text-dark-700 uppercase">Title *</span>
                <input
                  required
                  minLength={3}
                  className="input-field text-sm mt-1"
                  value={annForm.title}
                  onChange={(e) => setAnnForm({ ...annForm, title: e.target.value })}
                  placeholder="Exam schedule reminder"
                />
              </label>

              <label className="block sm:col-span-2">
                <span className="text-xs font-bold text-dark-700 uppercase">Priority</span>
                <select
                  className="input-field text-sm mt-1"
                  value={annForm.priority}
                  onChange={(e) => setAnnForm({ ...annForm, priority: e.target.value })}
                >
                  <option value="info">Info (Standard update)</option>
                  <option value="success">Success (New content / milestone)</option>
                  <option value="warning">Warning (Deadline / schedule change)</option>
                  <option value="error">Urgent (Immediate action needed)</option>
                </select>
              </label>
            </div>

            <label className="block">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-dark-700 uppercase">Message *</span>
                <AIWriterButton
                  size="xs"
                  value={annForm.message}
                  onChange={(text) => setAnnForm({ ...annForm, message: text })}
                  fieldType="announcement"
                  fieldLabel="Course Announcement"
                  context={{ title: annForm.title, priority: annForm.priority }}
                />
              </div>
              <textarea
                required
                minLength={3}
                rows={4}
                className="input-field text-sm mt-1"
                value={annForm.message}
                onChange={(e) => setAnnForm({ ...annForm, message: e.target.value })}
                placeholder="Write your announcement clearly for students..."
              />
            </label>

            <label className="flex items-center gap-2 text-xs font-semibold text-dark-700 cursor-pointer">
              <input
                type="checkbox"
                checked={annForm.sendEmail}
                onChange={(e) => setAnnForm({ ...annForm, sendEmail: e.target.checked })}
                className="rounded border-surface-border text-primary-600 focus:ring-primary-500"
              />
              <span>Also send email notification to enrolled students</span>
            </label>

            <button
              type="submit"
              disabled={sendingAnn || courses.length === 0}
              className="btn-primary w-full"
            >
              <HiOutlineSpeakerphone className="w-4 h-4" />
              {sendingAnn ? 'Broadcasting...' : 'Send Announcement'}
            </button>
          </form>

          <div className="lg:col-span-7 bg-white rounded-2xl border border-surface-border p-6 shadow-card space-y-4">
            <h2 className="font-display text-xl font-semibold text-dark-900">
              Sent Announcement History
            </h2>

            {loadingAnn ? (
              <LoadingSpinner text="Loading announcements..." />
            ) : announcements.length > 0 ? (
              <div className="space-y-3">
                {announcements.map((a) => (
                  <div
                    key={a._id}
                    className="p-4 rounded-xl border border-surface-border bg-surface-canvas/50 space-y-1.5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`px-2 py-0.5 rounded border text-[10px] font-bold uppercase ${
                            PRIORITY_STYLE[a.priority] || PRIORITY_STYLE.info
                          }`}
                        >
                          {a.priority}
                        </span>
                        <span className="text-sm font-bold text-dark-900">{a.title}</span>
                      </div>
                      <span className="text-[11px] font-mono text-dark-500">
                        {a.createdAt ? new Date(a.createdAt).toLocaleString() : ''}
                      </span>
                    </div>
                    <p className="text-xs text-dark-700 whitespace-pre-line">{a.message}</p>
                    <p className="text-[11px] text-dark-500">
                      Course: <strong>{a.course?.title || 'Platform-wide'}</strong> · Delivered to{' '}
                      <strong>{a.recipientCount || 0}</strong> recipient(s)
                    </p>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-sm text-dark-500 py-8 text-center">
                No announcements broadcast yet.
              </p>
            )}
          </div>
        </div>
      )}

      {/* ── TAB 3: REVIEWS & DISCUSSIONS ── */}
      {tab === 'reviews' && (
        <div className="space-y-6">
          {/* Discussion Forums Quick-Launch Grid */}
          <div className="bg-white rounded-2xl border border-surface-border p-6 shadow-card space-y-4">
            <h2 className="font-display text-xl font-semibold text-dark-900">
              Course Discussion Forums
            </h2>
            {courses.length > 0 ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {courses.map((c) => (
                  <div
                    key={c._id}
                    className="p-4 rounded-xl border border-surface-border bg-surface-canvas/60 flex flex-col justify-between gap-3"
                  >
                    <div>
                      <p className="font-bold text-sm text-dark-900 line-clamp-1">{c.title}</p>
                      <p className="text-xs text-dark-500 mt-0.5">
                        {c.category} · {c.enrollmentCount || 0} learners
                      </p>
                    </div>
                    <div className="flex gap-2">
                      <Link
                        to={`/course/${c._id}/discussions`}
                        className="flex-1 btn-primary text-xs py-1.5 text-center"
                      >
                        Open Forum
                      </Link>
                      <button
                        type="button"
                        onClick={() => setReviewCourseId(c._id)}
                        className={`flex-1 text-xs py-1.5 rounded-lg border font-semibold transition ${
                          reviewCourseId === c._id
                            ? 'bg-gold-50 border-gold-300 text-gold-800'
                            : 'bg-white border-surface-border text-dark-700 hover:bg-surface-sand'
                        }`}
                      >
                        View Reviews
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-sm text-dark-500">Create a course to open discussion forums.</p>
            )}
          </div>

          {/* Reviews Breakdown & List */}
          {reviewCourseId && (
            <div className="bg-white rounded-2xl border border-surface-border p-6 shadow-card space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="font-display text-xl font-semibold text-dark-900">
                    Student Ratings &amp; Reviews
                  </h2>
                  {selectedReviewCourse && (
                    <p className="text-xs text-dark-500 mt-0.5">{selectedReviewCourse.title}</p>
                  )}
                </div>
                <select
                  value={reviewCourseId}
                  onChange={(e) => setReviewCourseId(e.target.value)}
                  className="input-field text-xs py-1.5 w-auto min-w-[200px]"
                >
                  {courses.map((c) => (
                    <option key={c._id} value={c._id}>
                      {c.title}
                    </option>
                  ))}
                </select>
              </div>

              {loadingReviews ? (
                <LoadingSpinner text="Loading course reviews..." />
              ) : (
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                  <div className="lg:col-span-4 p-5 rounded-xl bg-surface-canvas border border-surface-border space-y-3">
                    <div className="flex items-center gap-3">
                      <span className="font-mono text-4xl font-extrabold text-dark-900">
                        {Number(reviewData.averageRating || 0).toFixed(1)}
                      </span>
                      <div>
                        <div className="flex items-center text-gold-500">
                          {[1, 2, 3, 4, 5].map((star) => (
                            <HiOutlineStar key={star} className="w-4 h-4 fill-current" />
                          ))}
                        </div>
                        <p className="text-xs text-dark-500 mt-0.5">
                          {reviewData.count} {reviewData.count === 1 ? 'review' : 'reviews'}
                        </p>
                      </div>
                    </div>

                    <div className="space-y-1.5 pt-2">
                      {[5, 4, 3, 2, 1].map((star) => {
                        const count = Number(reviewData.breakdown?.[star] || 0);
                        const pct = reviewData.count > 0 ? Math.round((count / reviewData.count) * 100) : 0;
                        return (
                          <div key={star} className="flex items-center gap-2 text-xs">
                            <span className="w-6 font-mono font-bold text-dark-700">{star}★</span>
                            <div className="flex-1 h-2 rounded-full bg-white border border-surface-border overflow-hidden">
                              <div className="h-full bg-gold-500 rounded-full" style={{ width: `${pct}%` }} />
                            </div>
                            <span className="w-8 text-right font-mono text-dark-500">{count}</span>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  <div className="lg:col-span-8 space-y-3">
                    {reviewData.reviews.length > 0 ? (
                      reviewData.reviews.map((r) => (
                        <div key={r._id} className="p-4 rounded-xl border border-surface-border space-y-1.5">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="text-xs font-bold text-dark-900">
                              {r.user?.firstName} {r.user?.lastName}
                            </span>
                            <span className="px-2 py-0.5 rounded bg-gold-50 border border-gold-200 font-mono text-[11px] font-bold text-gold-800">
                              {r.rating}/5 ★
                            </span>
                          </div>
                          {r.title && <p className="text-xs font-bold text-dark-800">{r.title}</p>}
                          <p className="text-xs text-dark-600">{r.comment}</p>
                        </div>
                      ))
                    ) : (
                      <p className="text-sm text-dark-500 py-8 text-center">
                        No reviews submitted for this course yet.
                      </p>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default InstructorStudentsHub;
