/**
 * ============================================================
 * SmartLearn Academy - MyEnrollments, Wallet & Withdrawal Portal
 * ============================================================
 */

import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import API from '../../api/axios';
import AIWriterButton from '../../components/common/AIWriterButton';
import { useAuth } from '../../context/AuthContext';
import LoadingSpinner from '../../components/common/LoadingSpinner';
import EmptyState from '../../components/common/EmptyState';
import CourseCard from '../../components/course/CourseCard';
import Modal from '../../components/common/Modal';
import toast from 'react-hot-toast';
import {
  HiOutlineAcademicCap,
  HiOutlineBadgeCheck,
  HiOutlineSparkles,
  HiOutlineCurrencyDollar,
  HiOutlineReply,
  HiOutlineClock,
} from 'react-icons/hi';

const PRESET_REFUND_REASONS = [
  'Enrolled by mistake / wrong course',
  'Course difficulty level does not match my level',
  'Schedule conflict / not enough time to complete',
  'Course content differs from syllabus expectations',
  'Technical or video playback issues',
  'Duplicate purchase or switching track',
];

const MyEnrollments = () => {
  const { user, refreshUser } = useAuth();
  const [enrollments, setEnrollments] = useState([]);
  const [bookmarks, setBookmarks] = useState([]);
  const [withdrawals, setWithdrawals] = useState([]);
  const [orders, setOrders] = useState([]);
  const [settings, setSettings] = useState(null);
  const [loading, setLoading] = useState(true);

  const [withdrawModalOpen, setWithdrawModalOpen] = useState(false);
  const [selectedEnrollment, setSelectedEnrollment] = useState(null);
  const [selectedPresetReason, setSelectedPresetReason] = useState('');
  const [withdrawReason, setWithdrawReason] = useState('');
  const [submittingWithdraw, setSubmittingWithdraw] = useState(false);

  const fetchData = async () => {
    try {
      setLoading(true);
      const [enrRes, bmRes, wdRes, ordRes, setRes] = await Promise.all([
        API.get('/enrollments/my-enrollments'),
        API.get('/bookmarks'),
        API.get('/withdrawals/my-requests').catch(() => ({ data: { withdrawals: [] } })),
        API.get('/orders/my-orders').catch(() => ({ data: { orders: [] } })),
        API.get('/settings').catch(() => ({ data: { settings: null } })),
      ]);
      setEnrollments(enrRes.data.enrollments || []);
      setBookmarks(bmRes.data.bookmarks || []);
      setWithdrawals(wdRes.data.withdrawals || []);
      setOrders(ordRes.data.orders || []);
      setSettings(setRes.data.settings || null);
      refreshUser?.();
    } catch (err) {
      console.error('Failed to load enrollments:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const openWithdrawModal = (enrollment) => {
    setSelectedEnrollment(enrollment);
    setSelectedPresetReason('');
    setWithdrawReason('');
    setWithdrawModalOpen(true);
  };

  const handleSelectPresetReason = (preset) => {
    if (preset === 'other') {
      setSelectedPresetReason('other');
      if (PRESET_REFUND_REASONS.includes(withdrawReason)) {
        setWithdrawReason('');
      }
      return;
    }
    setSelectedPresetReason(preset);
    setWithdrawReason(preset);
  };

  const handleSubmitWithdrawal = async (e) => {
    e.preventDefault();
    if (!selectedEnrollment || !withdrawReason.trim()) {
      toast.error('Please enter a reason for withdrawal.');
      return;
    }

    const courseId = selectedEnrollment.course?._id || selectedEnrollment.course;
    try {
      setSubmittingWithdraw(true);
      const { data } = await API.post('/withdrawals', {
        courseId,
        reason: withdrawReason.trim(),
      });
      toast.success(data.message);
      setWithdrawModalOpen(false);
      await fetchData();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to submit withdrawal request.');
    } finally {
      setSubmittingWithdraw(false);
    }
  };

  if (loading) return <LoadingSpinner text="Loading your learning library..." />;

  const activeEnrollments = enrollments.filter((e) => e.status !== 'dropped');
  const pendingOrders = orders.filter(
    (o) =>
      o.status === 'pending' &&
      !(o.paymentMethod === 'shurjopay' && o.gatewayStatus === 'initiated')
  );

  const getOpenWithdrawalForCourse = (courseId) =>
    withdrawals.find(
      (w) =>
        (w.course?._id || w.course) === courseId &&
        ['pending_instructor', 'pending_admin'].includes(w.status)
    );

  const getRefundEstimate = (courseId) => {
    const completed = orders.find(
      (o) => (o.course?._id || o.course) === courseId && o.status === 'completed'
    );
    return completed ? Number(completed.amount || 0) : 0;
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-12">
      {/* Header + Wallet Balance Strip */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-end gap-4 pb-6 border-b border-surface-border">
        <div>
          <span className="text-xs font-bold uppercase tracking-wider text-primary-600">
            Active &amp; Completed
          </span>
          <h1 className="font-display text-3xl sm:text-4xl font-semibold text-dark-900 mt-1">
            My Learning Library
          </h1>
          <p className="text-dark-500 text-sm mt-1">
            Resume your courses, track pending payments, and manage course withdrawal &amp; refund requests.
          </p>
        </div>

        <div className="flex items-center gap-3 px-4 py-3 rounded-xl bg-emerald-50 border border-emerald-200">
          <HiOutlineCurrencyDollar className="w-6 h-6 text-emerald-700" />
          <div>
            <span className="block text-[10px] font-bold uppercase text-emerald-700">
              SmartLearn Wallet (Refunds)
            </span>
            <span className="text-lg font-mono font-extrabold text-emerald-900">
              ${Number(user?.walletBalance || 0).toFixed(2)}
            </span>
          </div>
        </div>
      </div>

      {/* Pending Payment Acceptance Notice */}
      {pendingOrders.length > 0 && (
        <div className="bg-amber-50 border border-amber-200 rounded-2xl p-5 space-y-2">
          <div className="flex items-center gap-2 text-amber-900 font-bold text-sm">
            <HiOutlineClock className="w-5 h-5" />
            <span>Payments Pending Admin Acceptance ({pendingOrders.length})</span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1">
            {pendingOrders.map((ord) => (
              <div
                key={ord._id}
                className="bg-white rounded-xl p-3.5 border border-amber-200 text-xs flex justify-between items-center"
              >
                <div>
                  <p className="font-bold text-dark-900">{ord.course?.title || 'Course'}</p>
                  <p className="font-mono text-dark-500">
                    {ord.transactionId} • {ord.paymentMethod.toUpperCase()}
                  </p>
                </div>
                <span className="px-2.5 py-1 rounded-full bg-amber-100 text-amber-800 font-bold">
                  ${Number(ord.amount || 0).toFixed(2)} • Pending Admin
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Enrolled Courses */}
      <div>
        {activeEnrollments.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {activeEnrollments.map((enr) => {
              const cid = enr.course?._id || enr.course;
              const openWd = getOpenWithdrawalForCourse(cid);

              return (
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
                      <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-secondary-50 text-secondary-700 text-xs font-bold border border-secondary-200 mb-3">
                        <HiOutlineBadgeCheck className="w-4 h-4" />
                        <span>Completed</span>
                      </div>
                    )}

                    {openWd && (
                      <div className="mb-3 px-3 py-2 rounded-lg bg-amber-50 border border-amber-200 text-amber-800 text-[11px] font-semibold">
                        Your withdrawal is pending.
                      </div>
                    )}
                  </div>

                  <div className="pt-4 border-t border-surface-border space-y-2">
                    <div className="flex gap-2">
                      <Link
                        to={`/course/${cid}/learn`}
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

                    {!openWd && settings?.allowStudentWithdrawals !== false && (
                      <button
                        type="button"
                        onClick={() => openWithdrawModal(enr)}
                        className="w-full py-2 rounded-lg border border-rose-200 text-rose-700 hover:bg-rose-50 text-xs font-semibold flex items-center justify-center gap-1.5 transition"
                      >
                        <HiOutlineReply className="w-4 h-4" />
                        <span>Withdraw Course &amp; Request Refund</span>
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <EmptyState
            icon={HiOutlineAcademicCap}
            title="No active enrolled courses"
            description="Browse our catalog and enroll in your first free audit or verified course."
            actionText="Explore Catalog"
            actionLink="/courses"
          />
        )}
      </div>

      {/* Withdrawal & Refund History */}
      {withdrawals.length > 0 && (
        <div className="bg-white rounded-2xl border border-surface-border shadow-card overflow-hidden">
          <div className="px-6 py-4 border-b border-surface-border">
            <h2 className="text-base font-bold text-dark-900">
              My Withdrawal &amp; Refund Requests ({withdrawals.length})
            </h2>
          </div>
          <div className="divide-y divide-surface-border">
            {withdrawals.map((w) => (
              <div
                key={w._id}
                className="p-4 sm:px-6 flex flex-col sm:flex-row justify-between gap-2 items-start sm:items-center text-xs"
              >
                <div>
                  <p className="font-bold text-sm text-dark-900">{w.course?.title}</p>
                  <p className="text-dark-500">
                    Reason: "{w.reason}" • Refund Amount:{' '}
                    <span className="font-mono font-bold text-dark-800">
                      ${Number(w.refundAmount || 0).toFixed(2)}
                    </span>
                  </p>
                  {(w.instructorNote || w.adminNote) && (
                    <p className="text-dark-500 italic mt-0.5">
                      {w.instructorNote && `Instructor note: ${w.instructorNote} `}
                      {w.adminNote && `Admin note: ${w.adminNote}`}
                    </p>
                  )}
                </div>
                <span
                  className={`px-2.5 py-1 rounded-full font-bold uppercase text-[10px] shrink-0 ${
                    w.status === 'pending_instructor' || w.status === 'pending_admin'
                      ? 'bg-amber-100 text-amber-800'
                      : w.status === 'approved'
                      ? 'bg-emerald-100 text-emerald-800'
                      : 'bg-rose-100 text-rose-800'
                  }`}
                >
                  {w.status === 'pending_instructor' || w.status === 'pending_admin'
                    ? 'Pending'
                    : w.status === 'approved'
                    ? `Refunded • $${Number(w.refundAmount || 0).toFixed(2)} Returned`
                    : 'Declined'}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Bookmarks */}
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

      {/* Withdrawal Request Modal */}
      <Modal
        isOpen={withdrawModalOpen}
        onClose={() => setWithdrawModalOpen(false)}
        title="Withdraw Course & Request Refund"
      >
        <form onSubmit={handleSubmitWithdrawal} className="space-y-4">
          <div className="p-3.5 rounded-xl bg-surface-canvas border border-surface-border text-xs space-y-1">
            <p className="font-bold text-sm text-dark-900">
              {selectedEnrollment?.course?.title}
            </p>
            <p className="text-dark-600">
              Estimated Refund to SmartLearn Wallet:{' '}
              <strong className="font-mono text-emerald-700">
                ${getRefundEstimate(selectedEnrollment?.course?._id || selectedEnrollment?.course).toFixed(2)}
              </strong>
            </p>
            <p className="text-dark-500">
              Your withdrawal request will be submitted for review. Once approved, the refund amount will be returned to your SmartLearn Wallet.
            </p>
          </div>

          <div>
            <label className="block text-xs font-bold text-dark-700 uppercase mb-2">
              Select a Quick Refund Reason
            </label>
            <div className="flex flex-wrap gap-1.5 mb-3">
              {PRESET_REFUND_REASONS.map((preset) => {
                const active = selectedPresetReason === preset;
                return (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => handleSelectPresetReason(preset)}
                    className={`px-2.5 py-1.5 rounded-lg border text-xs font-semibold text-left transition ${
                      active
                        ? 'border-primary-600 bg-primary-50 text-primary-800 shadow-xs'
                        : 'border-surface-border bg-white text-dark-700 hover:bg-surface-canvas'
                    }`}
                  >
                    {preset}
                  </button>
                );
              })}
              <button
                type="button"
                onClick={() => handleSelectPresetReason('other')}
                className={`px-2.5 py-1.5 rounded-lg border text-xs font-semibold transition ${
                  selectedPresetReason === 'other'
                    ? 'border-primary-600 bg-primary-50 text-primary-800 shadow-xs'
                    : 'border-surface-border bg-white text-dark-700 hover:bg-surface-canvas'
                }`}
              >
                Other reason...
              </button>
            </div>

            <p className="text-[11px] text-dark-500 mb-3">
              The instructor reviews your request first, then an admin makes the final decision. Approved refunds go to
              your SmartLearn wallet and course access ends.{' '}
              <Link to="/refund-policy" target="_blank" rel="noopener" className="text-primary-700 font-semibold underline hover:text-primary-900">Read the Refund Policy</Link>
            </p>
            <div className="flex items-center justify-between gap-2 mb-1.5">
              <label className="block text-xs font-bold text-dark-700 uppercase">
                Reason Details
              </label>
              <AIWriterButton
                size="xs"
                value={withdrawReason}
                onChange={(text) => {
                  setWithdrawReason(text);
                  if (!PRESET_REFUND_REASONS.includes(text)) {
                    setSelectedPresetReason('other');
                  }
                }}
                fieldType="withdrawal_reason"
                fieldLabel="Withdrawal Reason"
                context={{
                  courseTitle: selectedEnrollment?.course?.title,
                  refundAmount: getRefundEstimate(selectedEnrollment?.course?._id || selectedEnrollment?.course).toFixed(2),
                }}
                placeholder="e.g. schedule conflict or wrong level..."
              />
            </div>
            <textarea
              required
              rows={3}
              value={withdrawReason}
              onChange={(e) => {
                setWithdrawReason(e.target.value);
                if (!PRESET_REFUND_REASONS.includes(e.target.value)) {
                  setSelectedPresetReason('other');
                }
              }}
              placeholder="Select a preset above or write your refund reason (min 3 characters)..."
              className="w-full px-3 py-2 border border-surface-border rounded-xl text-sm outline-none focus:border-primary-600"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setWithdrawModalOpen(false)}
              className="btn-outline text-xs"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submittingWithdraw}
              className="px-4 py-2 rounded-lg bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs disabled:opacity-50"
            >
              {submittingWithdraw ? 'Sending Request...' : 'Submit Withdrawal Request'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};

export default MyEnrollments;
