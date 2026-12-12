/**
 * ============================================================
 * SmartLearn LMS - Instructor Earnings & Withdrawal Acceptance
 * ============================================================
 */

import React, { useState, useEffect } from 'react';
import API from '../../api/axios';
import { useAuth } from '../../context/AuthContext';
import StatCard from '../../components/common/StatCard';
import LoadingSpinner from '../../components/common/LoadingSpinner';
import PayoutPanel from '../../components/instructor/PayoutPanel';
import toast from 'react-hot-toast';
import {
  HiOutlineCurrencyDollar,
  HiOutlineCreditCard,
  HiOutlineTrendingUp,
  HiOutlineCheckCircle,
  HiOutlineXCircle,
  HiOutlineClock,
} from 'react-icons/hi';

const InstructorEarnings = () => {
  const { refreshUser } = useAuth();
  const [earningsData, setEarningsData] = useState(null);
  const [withdrawals, setWithdrawals] = useState([]);
  const [loading, setLoading] = useState(true);
  const [decidingId, setDecidingId] = useState(null);

  const fetchEarningsAndWithdrawals = async () => {
    try {
      setLoading(true);
      const [earnRes, wdRes] = await Promise.all([
        API.get('/orders/instructor/earnings'),
        API.get('/withdrawals/instructor'),
      ]);
      setEarningsData(earnRes.data);
      setWithdrawals(wdRes.data.withdrawals || []);
    } catch (err) {
      console.error('Failed to load instructor earnings:', err);
      toast.error('Failed to load financial ledgers.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchEarningsAndWithdrawals();
  }, []);

  const handlePayout = () => {
    document.getElementById('payouts')?.scrollIntoView({ behavior: 'smooth' });
  };

  const handleWithdrawalDecision = async (withdrawalId, decision) => {
    const note =
      decision === 'reject'
        ? window.prompt('Optional reason for declining this withdrawal request:', '') || ''
        : '';
    try {
      setDecidingId(withdrawalId);
      const { data } = await API.put(`/withdrawals/${withdrawalId}/instructor-decision`, {
        decision,
        note,
      });
      toast.success(data.message);
      await Promise.all([fetchEarningsAndWithdrawals(), refreshUser?.()]);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to update withdrawal decision.');
    } finally {
      setDecidingId(null);
    }
  };

  if (loading) {
    return <LoadingSpinner text="Compiling financial ledgers..." />;
  }

  const pendingWithdrawals = withdrawals.filter((w) => w.status === 'pending_instructor');
  const displayOrders = earningsData?.allOrders || earningsData?.recentSales || [];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center pb-6 border-b border-gray-200 gap-4">
        <div>
          <span className="text-xs font-bold uppercase tracking-wider text-emerald-600 bg-emerald-50 px-2.5 py-1 rounded-md">
            Commercial Revenue Hub
          </span>
          <h1 className="text-3xl font-black text-gray-900 mt-2">Instructor Earnings &amp; Withdrawals</h1>
          <p className="text-sm text-gray-500 mt-1">
            Track completed sales, pending Admin payment acceptances, refunds, and student withdrawal requests.
          </p>
        </div>

        <button
          onClick={handlePayout}
          className="inline-flex items-center gap-2 px-6 py-3 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-xl shadow-lg shadow-emerald-500/25 transition"
        >
          <HiOutlineCurrencyDollar className="w-5 h-5" />
          <span>Request Payout</span>
        </button>
      </div>

      {/* Financial Metrics */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
        <StatCard
          title="Net Earnings (90%)"
          value={`$${Number(earningsData?.netEarnings || 0).toFixed(2)}`}
          icon={HiOutlineCurrencyDollar}
          color="emerald"
        />
        <StatCard
          title="Instructor Account Balance"
          value={`$${Number(earningsData?.instructorWalletBalance || 0).toFixed(2)}`}
          icon={HiOutlineCreditCard}
          color="teal"
        />
        <StatCard
          title="Gross Completed Sales (100%)"
          value={`$${Number(earningsData?.grossRevenue || 0).toFixed(2)}`}
          icon={HiOutlineTrendingUp}
          color="blue"
        />
        <StatCard
          title="Pending Admin Approval"
          value={`${earningsData?.pendingCount || 0} ($${Number(earningsData?.pendingAmount || 0).toFixed(2)})`}
          icon={HiOutlineClock}
          color="amber"
        />
      </div>

      <PayoutPanel />

      {/* Student Withdrawal Requests Section */}
      <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
        <div className="px-6 py-4 border-b border-gray-100 flex flex-wrap justify-between items-center gap-2">
          <div>
            <h3 className="text-base font-bold text-gray-900">
              Student Withdrawal &amp; Refund Requests ({withdrawals.length})
            </h3>
            <p className="text-xs text-gray-500">
              Step 1: Accepting returns your 90% share to Admin Account → Step 2: Admin refunds 100% back to the student.
            </p>
          </div>
          {pendingWithdrawals.length > 0 && (
            <span className="px-3 py-1 rounded-full bg-amber-100 text-amber-800 text-xs font-bold">
              {pendingWithdrawals.length} Awaiting Your Acceptance
            </span>
          )}
        </div>

        {withdrawals.length > 0 ? (
          <div className="divide-y divide-gray-100">
            {withdrawals.map((w) => (
              <div key={w._id} className="p-5 flex flex-col md:flex-row justify-between gap-4 items-start md:items-center">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-bold text-sm text-gray-900">
                      {w.student?.firstName} {w.student?.lastName}
                    </span>
                    <span className="text-xs text-gray-400">({w.student?.email})</span>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[11px] font-bold uppercase ${
                        w.status === 'pending_instructor'
                          ? 'bg-amber-100 text-amber-800'
                          : w.status === 'pending_admin'
                          ? 'bg-blue-100 text-blue-800'
                          : w.status === 'approved'
                          ? 'bg-emerald-100 text-emerald-800'
                          : 'bg-rose-100 text-rose-800'
                      }`}
                    >
                      {w.status === 'pending_instructor'
                        ? 'Needs Your 90% Return to Admin'
                        : w.status === 'pending_admin'
                        ? w.instructorReturnedToAdmin
                          ? `Returned $${Number(w.instructorReturnedAmount || 0).toFixed(2)} to Admin • Waiting Student Refund`
                          : 'Accepted — Waiting Admin Refund'
                        : w.status.replace(/_/g, ' ')}
                    </span>
                  </div>
                  <p className="text-xs font-semibold text-gray-700">
                    Course: {w.course?.title} • Student Refund:{' '}
                    <span className="font-mono font-bold text-emerald-700">
                      ${Number(w.refundAmount || 0).toFixed(2)}
                    </span>
                    {w.orderId?.instructorEarnings ? (
                      <span className="ml-2 font-mono text-primary-700">
                        (Your 90% to Admin: ${Number(w.orderId.instructorEarnings).toFixed(2)})
                      </span>
                    ) : null}
                  </p>
                  <p className="text-xs text-gray-500">Reason: "{w.reason}"</p>
                </div>

                {w.status === 'pending_instructor' && (
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      disabled={decidingId === w._id}
                      onClick={() => handleWithdrawalDecision(w._id, 'approve')}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition disabled:opacity-50"
                    >
                      <HiOutlineCheckCircle className="w-4 h-4" />
                      <span>
                        {w.orderId?.instructorEarnings
                          ? `Return 90% ($${Number(w.orderId.instructorEarnings).toFixed(2)}) to Admin`
                          : 'Accept & Return Share to Admin'}
                      </span>
                    </button>
                    <button
                      type="button"
                      disabled={decidingId === w._id}
                      onClick={() => handleWithdrawalDecision(w._id, 'reject')}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-bold transition disabled:opacity-50"
                    >
                      <HiOutlineXCircle className="w-4 h-4" />
                      <span>Decline</span>
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        ) : (
          <div className="p-8 text-center text-xs text-gray-400">
            No student withdrawal requests for your courses.
          </div>
        )}
      </div>

      {/* Transaction Records Table */}
      <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
        <div className="px-6 py-4 border-b border-gray-100 flex justify-between items-center">
          <h3 className="text-base font-bold text-gray-900">Student Course Payment Ledger</h3>
          <span className="text-xs text-gray-400">Completed, pending &amp; refunded orders</span>
        </div>

        {displayOrders.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-200 text-left text-sm">
              <thead className="bg-gray-50/50 text-xs font-bold text-gray-500 uppercase">
                <tr>
                  <th className="px-6 py-4">Transaction ID</th>
                  <th className="px-6 py-4">Course</th>
                  <th className="px-6 py-4">Student</th>
                  <th className="px-6 py-4">Method</th>
                  <th className="px-6 py-4">Status</th>
                  <th className="px-6 py-4">Gross Paid</th>
                  <th className="px-6 py-4">10% Admin Fee</th>
                  <th className="px-6 py-4 text-right">Your 90% Account Share</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {displayOrders.map((sale) => (
                  <tr key={sale._id} className="hover:bg-gray-50/50 transition">
                    <td className="px-6 py-4 font-mono text-xs text-gray-500">{sale.transactionId}</td>
                    <td className="px-6 py-4 font-bold text-gray-900">{sale.course?.title}</td>
                    <td className="px-6 py-4 text-gray-600">
                      {sale.user?.firstName} {sale.user?.lastName}
                    </td>
                    <td className="px-6 py-4">
                      <span className="px-2 py-0.5 rounded bg-blue-50 text-blue-700 text-xs uppercase font-bold">
                        {sale.paymentMethod}
                      </span>
                    </td>
                    <td className="px-6 py-4">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[11px] font-bold uppercase ${
                          sale.status === 'completed'
                            ? 'bg-emerald-100 text-emerald-800'
                            : sale.status === 'pending'
                            ? 'bg-amber-100 text-amber-800'
                            : 'bg-rose-100 text-rose-800'
                        }`}
                      >
                        {sale.status}
                      </span>
                    </td>
                    <td className="px-6 py-4 font-semibold text-gray-800 font-mono">
                      ${Number(sale.amount || 0).toFixed(2)}
                    </td>
                    <td className="px-6 py-4 text-xs font-mono text-gray-500">
                      ${Number(sale.platformFee || 0).toFixed(2)}
                    </td>
                    <td className="px-6 py-4 text-right font-black text-emerald-600 font-mono">
                      {sale.status === 'completed'
                        ? `+$${Number(sale.instructorEarnings || 0).toFixed(2)}`
                        : sale.status === 'pending'
                        ? 'In Admin Escrow'
                        : '$0.00'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="p-12 text-center text-gray-400 text-sm">
            No sales recorded yet. Publish your courses to start earning!
          </div>
        )}
      </div>
    </div>
  );
};

export default InstructorEarnings;
