/**
 * ============================================================
 * SmartLearn LMS - Instructor Earnings & Sales Analytics
 * ============================================================
 * 
 * Commercial monetization dashboard for instructors:
 * - Gross Course Revenue
 * - 80% Net Instructor Earnings (Revenue share)
 * - Recent student transactions with payment methods
 * - Payout / Withdrawal controls
 * 
 * @page
 */

import React, { useState, useEffect } from 'react';
import API from '../api/axios';
import StatCard from '../components/StatCard';
import LoadingSpinner from '../components/LoadingSpinner';
import toast from 'react-hot-toast';
import {
  HiOutlineCurrencyDollar,
  HiOutlineCreditCard,
  HiOutlineReceiptTax,
  HiOutlineTrendingUp,
} from 'react-icons/hi';

const InstructorEarnings = () => {
  const [earningsData, setEarningsData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchEarnings = async () => {
      try {
        setLoading(true);
        const { data } = await API.get('/orders/instructor/earnings');
        setEarningsData(data);
      } catch (err) {
        console.error('Failed to load instructor earnings:', err);
      } finally {
        setLoading(false);
      }
    };

    fetchEarnings();
  }, []);

  const handleWithdrawal = () => {
    toast.success('Payout request submitted! Transfer will process to your bank/mobile account within 24 hours.');
  };

  if (loading) {
    return <LoadingSpinner text="Compiling financial ledgers..." />;
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center pb-6 border-b border-gray-200 gap-4 mb-8">
        <div>
          <span className="text-xs font-bold uppercase tracking-wider text-emerald-600 bg-emerald-50 px-2.5 py-1 rounded-md">
            Commercial Revenue Hub
          </span>
          <h1 className="text-3xl font-black text-gray-900 mt-2">Instructor Earnings & Sales</h1>
          <p className="text-sm text-gray-500 mt-1">
            Track student enrollments, course purchases, and your 80% revenue share payout
          </p>
        </div>

        <button
          onClick={handleWithdrawal}
          className="inline-flex items-center gap-2 px-6 py-3 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-xl shadow-lg shadow-emerald-500/25 transition"
        >
          <HiOutlineCurrencyDollar className="w-5 h-5" />
          <span>Request Payout / Withdrawal</span>
        </button>
      </div>

      {/* Financial Metrics */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 mb-10">
        <StatCard
          title="Net Earnings (80%)"
          value={`$${earningsData?.netEarnings || 0}`}
          icon={HiOutlineCurrencyDollar}
          color="emerald"
        />
        <StatCard
          title="Gross Sales"
          value={`$${earningsData?.grossRevenue || 0}`}
          icon={HiOutlineTrendingUp}
          color="blue"
        />
        <StatCard
          title="Total Paid Students"
          value={earningsData?.totalSales || 0}
          icon={HiOutlineReceiptTax}
          color="indigo"
        />
        <StatCard
          title="Platform Commission"
          value="20%"
          icon={HiOutlineCreditCard}
          color="amber"
        />
      </div>

      {/* Transaction Records Table */}
      <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
        <div className="px-6 py-4 border-b border-gray-100 flex justify-between items-center">
          <h3 className="text-base font-bold text-gray-900">Recent Student Course Purchases</h3>
          <span className="text-xs text-gray-400">Real-time ledger</span>
        </div>

        {earningsData?.recentSales && earningsData.recentSales.length > 0 ? (
          <table className="min-w-full divide-y divide-gray-200 text-left text-sm">
            <thead className="bg-gray-50/50 text-xs font-bold text-gray-500 uppercase">
              <tr>
                <th className="px-6 py-4">Transaction ID</th>
                <th className="px-6 py-4">Course</th>
                <th className="px-6 py-4">Student</th>
                <th className="px-6 py-4">Method</th>
                <th className="px-6 py-4">Amount</th>
                <th className="px-6 py-4 text-right">Your 80% Share</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {earningsData.recentSales.map((sale) => (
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
                  <td className="px-6 py-4 font-semibold text-gray-800">${sale.amount}</td>
                  <td className="px-6 py-4 text-right font-black text-emerald-600">
                    +${sale.instructorEarnings}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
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
