/**
 * ============================================================
 * SmartLearn Academy - Admin Analytics & Trend Graphs Suite
 * ============================================================
 * Interactive Recharts visualizations powered by GET /api/admin/analytics:
 *  - Period growth delta cards (7D / 14D / 30D / 90D)
 *  - Revenue & 90/10 Earnings Split trend (AreaChart)
 *  - User Growth & Enrollment Velocity (ComposedChart)
 *  - Platform Course Impressions, Reach & Views trend (AreaChart)
 *  - Category Performance (BarChart)
 *  - User Roles & Payment Methods donuts (PieChart)
 *  - AI Skills Usage (BarChart) + Reward Economy Pulse
 *  - Top Performing Courses table
 */

import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  ComposedChart,
  Line,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts';
import {
  HiOutlineTrendingUp,
  HiOutlineTrendingDown,
  HiOutlineRefresh,
  HiOutlineEye,
  HiOutlineUsers,
  HiOutlineCurrencyDollar,
  HiOutlineSparkles,
  HiOutlineGift,
  HiOutlineAcademicCap,
  HiOutlineChartBar,
} from 'react-icons/hi';
import API from '../../api/axios';
import LoadingSpinner from '../common/LoadingSpinner';

const RANGES = [
  { days: 7, label: '7D' },
  { days: 14, label: '14D' },
  { days: 30, label: '30D' },
  { days: 90, label: '90D' },
];

const PIE_COLORS = ['#0F5257', '#C98A16', '#C84B31', '#4338CA', '#059669', '#64748B'];

const DeltaBadge = ({ pct = 0 }) => {
  const num = Number(pct || 0);
  const positive = num >= 0;
  return (
    <span
      className={`inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full text-[10px] font-bold font-mono ${
        num === 0
          ? 'bg-surface-sand text-dark-600'
          : positive
          ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
          : 'bg-rose-50 text-rose-700 border border-rose-200'
      }`}
    >
      {num !== 0 &&
        (positive ? (
          <HiOutlineTrendingUp className="w-3 h-3" />
        ) : (
          <HiOutlineTrendingDown className="w-3 h-3" />
        ))}
      {positive ? `+${num}%` : `${num}%`}
    </span>
  );
};

const ChartCard = ({ title, subtitle, badge, children, className = '' }) => (
  <div className={`bg-white rounded-2xl border border-surface-border shadow-card p-5 space-y-3 ${className}`}>
    <div className="flex flex-wrap items-start justify-between gap-2">
      <div>
        <h3 className="text-sm font-bold text-dark-900">{title}</h3>
        {subtitle && <p className="text-[11px] text-dark-500 mt-0.5">{subtitle}</p>}
      </div>
      {badge}
    </div>
    {children}
  </div>
);

const AdminAnalyticsCharts = () => {
  const [days, setDays] = useState(30);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');

  const loadAnalytics = useCallback(
    async ({ silent = false } = {}) => {
      try {
        if (silent) setRefreshing(true);
        else setLoading(true);
        setError('');
        const res = await API.get(`/admin/analytics?days=${days}`);
        setData(res.data);
      } catch (err) {
        setError(err.response?.data?.message || 'Unable to load analytics trends.');
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [days]
  );

  useEffect(() => {
    loadAnalytics();
  }, [loadAnalytics]);

  if (loading && !data) {
    return <LoadingSpinner text="Compiling platform analytics & trend graphs..." />;
  }

  if (error && !data) {
    return (
      <div className="bg-rose-50 border border-rose-200 rounded-2xl p-6 text-sm text-rose-800 flex items-center justify-between gap-3">
        <span>{error}</span>
        <button type="button" onClick={() => loadAnalytics()} className="btn-outline text-xs py-1.5">
          Retry
        </button>
      </div>
    );
  }

  const d = data || {};
  const deltas = d.deltas || {};
  const reachSum = d.platformReachSummary || {};
  const rewards = d.rewardEconomy || {};
  const xTickInterval = days >= 90 ? 13 : days >= 30 ? 4 : days >= 14 ? 2 : 0;

  return (
    <div className="space-y-6">
      {/* Header & Range Controls */}
      <div className="bg-white rounded-2xl border border-surface-border shadow-card p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-dark-900 flex items-center gap-2">
            <HiOutlineChartBar className="w-5 h-5 text-primary-600" />
            Platform Trend Graphs &amp; Deep Analytics
          </h2>
          <p className="text-xs text-dark-500 mt-0.5">
            Live revenue splits, learner growth, course impressions/reach, categories, AI usage, and rewards.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-lg border border-surface-border bg-surface-canvas p-0.5">
            {RANGES.map((r) => (
              <button
                key={r.days}
                type="button"
                onClick={() => setDays(r.days)}
                className={`px-3 py-1 rounded-md text-xs font-bold transition ${
                  days === r.days ? 'bg-primary-900 text-white shadow-sm' : 'text-dark-600 hover:text-dark-900'
                }`}
              >
                {r.label}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={() => loadAnalytics({ silent: true })}
            disabled={refreshing}
            className="btn-outline text-xs py-1.5 px-3"
          >
            <HiOutlineRefresh className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        </div>
      </div>

      {/* 5 Period Delta Highlight Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        <div className="bg-white rounded-xl border border-surface-border p-4 shadow-card space-y-1.5">
          <div className="flex items-center justify-between text-[11px] font-bold uppercase text-dark-500">
            <span>Revenue ({days}d)</span>
            <HiOutlineCurrencyDollar className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="flex items-baseline justify-between gap-2">
            <span className="font-mono text-xl font-extrabold text-dark-900">
              ${Number(deltas.revenue?.current || 0).toFixed(2)}
            </span>
            <DeltaBadge pct={deltas.revenue?.deltaPct} />
          </div>
          <p className="text-[10px] text-dark-400">vs previous {days}d</p>
        </div>

        <div className="bg-white rounded-xl border border-surface-border p-4 shadow-card space-y-1.5">
          <div className="flex items-center justify-between text-[11px] font-bold uppercase text-dark-500">
            <span>New Users ({days}d)</span>
            <HiOutlineUsers className="w-4 h-4 text-primary-600" />
          </div>
          <div className="flex items-baseline justify-between gap-2">
            <span className="font-mono text-xl font-extrabold text-dark-900">
              {Number(deltas.users?.current || 0).toLocaleString()}
            </span>
            <DeltaBadge pct={deltas.users?.deltaPct} />
          </div>
          <p className="text-[10px] text-dark-400">vs previous {days}d</p>
        </div>

        <div className="bg-white rounded-xl border border-surface-border p-4 shadow-card space-y-1.5">
          <div className="flex items-center justify-between text-[11px] font-bold uppercase text-dark-500">
            <span>Enrollments ({days}d)</span>
            <HiOutlineAcademicCap className="w-4 h-4 text-gold-600" />
          </div>
          <div className="flex items-baseline justify-between gap-2">
            <span className="font-mono text-xl font-extrabold text-dark-900">
              {Number(deltas.enrollments?.current || 0).toLocaleString()}
            </span>
            <DeltaBadge pct={deltas.enrollments?.deltaPct} />
          </div>
          <p className="text-[10px] text-dark-400">vs previous {days}d</p>
        </div>

        <div className="bg-white rounded-xl border border-surface-border p-4 shadow-card space-y-1.5">
          <div className="flex items-center justify-between text-[11px] font-bold uppercase text-dark-500">
            <span>Impressions ({days}d)</span>
            <HiOutlineEye className="w-4 h-4 text-indigo-600" />
          </div>
          <div className="flex items-baseline justify-between gap-2">
            <span className="font-mono text-xl font-extrabold text-dark-900">
              {Number(deltas.impressions?.current || 0).toLocaleString()}
            </span>
            <DeltaBadge pct={deltas.impressions?.deltaPct} />
          </div>
          <p className="text-[10px] text-dark-400">
            Reach: {Number(reachSum.totalReach || 0).toLocaleString()} unique
          </p>
        </div>

        <div className="bg-white rounded-xl border border-surface-border p-4 shadow-card space-y-1.5">
          <div className="flex items-center justify-between text-[11px] font-bold uppercase text-dark-500">
            <span>AI Calls ({days}d)</span>
            <HiOutlineSparkles className="w-4 h-4 text-ai-600" />
          </div>
          <div className="flex items-baseline justify-between gap-2">
            <span className="font-mono text-xl font-extrabold text-dark-900">
              {Number(deltas.aiCalls?.current || 0).toLocaleString()}
            </span>
            <DeltaBadge pct={deltas.aiCalls?.deltaPct} />
          </div>
          <p className="text-[10px] text-dark-400">vs previous {days}d</p>
        </div>
      </div>

      {/* Row 1: Revenue Split Trend + User Growth & Enrollment Velocity */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <ChartCard
          title="Revenue & 90/10 Earnings Split Trend"
          subtitle="Daily gross sales, Instructor 90% share, and Admin 10% commission"
        >
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={d.revenueTrend || []}>
                <defs>
                  <linearGradient id="revGross" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#0F5257" stopOpacity={0.28} />
                    <stop offset="95%" stopColor="#0F5257" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="revInst" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#059669" stopOpacity={0.22} />
                    <stop offset="95%" stopColor="#059669" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#EFECE6" />
                <XAxis dataKey="label" tick={{ fontSize: 10 }} interval={xTickInterval} />
                <YAxis tick={{ fontSize: 10 }} tickFormatter={(v) => `$${v}`} />
                <Tooltip formatter={(value) => `$${Number(value || 0).toFixed(2)}`} />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Area type="monotone" dataKey="grossRevenue" name="Gross Sales" stroke="#0F5257" fill="url(#revGross)" strokeWidth={2} />
                <Area type="monotone" dataKey="instructorShare" name="Instructor (90%)" stroke="#059669" fill="url(#revInst)" strokeWidth={2} />
                <Area type="monotone" dataKey="adminEarnings" name="Admin (10%)" stroke="#C98A16" fillOpacity={0.12} fill="#C98A16" strokeWidth={2} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </ChartCard>

        <ChartCard
          title="User Signups & Enrollment Velocity"
          subtitle="Daily new accounts vs course enrollments and completions"
        >
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={d.growthTrend || []}>
                <CartesianGrid strokeDasharray="3 3" stroke="#EFECE6" />
                <XAxis dataKey="label" tick={{ fontSize: 10 }} interval={xTickInterval} />
                <YAxis tick={{ fontSize: 10 }} allowDecimals={false} />
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Bar dataKey="newUsers" name="New Users" fill="#0F5257" radius={[4, 4, 0, 0]} maxBarSize={24} />
                <Line type="monotone" dataKey="enrollments" name="Enrollments" stroke="#C84B31" strokeWidth={2} dot={false} />
                <Line type="monotone" dataKey="completions" name="Completions" stroke="#059669" strokeWidth={2} dot={false} />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </ChartCard>
      </div>

      {/* Row 2: Platform Course Reach Trend + Category Performance */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <ChartCard
          title="Platform Course Impressions, Reach & Views"
          subtitle="Organic discovery funnel across homepage, search & catalog"
          badge={
            <div className="flex items-center gap-1.5 text-[10px] font-mono font-bold">
              <span className="px-2 py-0.5 rounded bg-primary-50 text-primary-700 border border-primary-200">
                CTR: {reachSum.overallCtr || 0}%
              </span>
              <span className="px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200">
                Conv: {reachSum.overallConversion || 0}%
              </span>
            </div>
          }
        >
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={d.engagementTrend || []}>
                <CartesianGrid strokeDasharray="3 3" stroke="#EFECE6" />
                <XAxis dataKey="label" tick={{ fontSize: 10 }} interval={xTickInterval} />
                <YAxis tick={{ fontSize: 10 }} allowDecimals={false} />
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Area type="monotone" dataKey="impressions" name="Impressions" stroke="#4338CA" fill="#4338CA" fillOpacity={0.14} strokeWidth={2} />
                <Area type="monotone" dataKey="reach" name="Unique Reach" stroke="#0F5257" fill="#0F5257" fillOpacity={0.12} strokeWidth={2} />
                <Area type="monotone" dataKey="views" name="Detail Views" stroke="#C98A16" fill="#C98A16" fillOpacity={0.12} strokeWidth={2} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </ChartCard>

        <ChartCard
          title="Category Performance Comparison"
          subtitle="Enrollments and revenue grouped by subject category"
        >
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={d.categoryPerformance || []} layout="vertical" margin={{ left: 12 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#EFECE6" />
                <XAxis type="number" tick={{ fontSize: 10 }} />
                <YAxis type="category" dataKey="category" width={115} tick={{ fontSize: 10 }} />
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Bar dataKey="enrollments" name="Enrollments" fill="#0F5257" radius={[0, 4, 4, 0]} />
                <Bar dataKey="revenue" name="Revenue ($)" fill="#C98A16" radius={[0, 4, 4, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </ChartCard>
      </div>

      {/* Row 3: Donut Charts + AI Usage + Reward Economy */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <ChartCard title="User Role Split" subtitle="Students vs Faculty vs Admins">
          <div className="h-48">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={d.userRoleDistribution || []} dataKey="value" nameKey="name" innerRadius={42} outerRadius={68} paddingAngle={3}>
                  {(d.userRoleDistribution || []).map((_, idx) => (
                    <Cell key={idx} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: 11 }} />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </ChartCard>

        <ChartCard title="Payment Methods" subtitle="Revenue share by checkout method">
          {(d.paymentMethodSplit || []).length > 0 ? (
            <div className="h-48">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={d.paymentMethodSplit} dataKey="revenue" nameKey="label" innerRadius={42} outerRadius={68} paddingAngle={3}>
                    {d.paymentMethodSplit.map((_, idx) => (
                      <Cell key={idx} fill={PIE_COLORS[(idx + 2) % PIE_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip formatter={(val) => `$${Number(val || 0).toFixed(2)}`} />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                </PieChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <p className="text-xs text-dark-500 py-14 text-center">No completed payments yet.</p>
          )}
        </ChartCard>

        <ChartCard title="Enrollment Status" subtitle="Active vs Completed vs Dropped">
          <div className="h-48">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={d.enrollmentStatusSplit || []} dataKey="value" nameKey="name" innerRadius={42} outerRadius={68} paddingAngle={3}>
                  <Cell fill="#0F5257" />
                  <Cell fill="#059669" />
                  <Cell fill="#C84B31" />
                </Pie>
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: 11 }} />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </ChartCard>

        <ChartCard
          title="Reward Economy Pulse"
          subtitle="Lifetime points, credits & check-ins"
          badge={<HiOutlineGift className="w-4 h-4 text-gold-600" />}
        >
          <div className="grid grid-cols-2 gap-2.5 pt-1 text-xs">
            <div className="p-2.5 rounded-lg bg-gold-50 border border-gold-200">
              <p className="text-[10px] font-bold uppercase text-gold-700">Pts Issued</p>
              <p className="font-mono font-extrabold text-dark-900 mt-0.5">
                {Number(rewards.pointsIssued || 0).toLocaleString()}
              </p>
            </div>
            <div className="p-2.5 rounded-lg bg-surface-canvas border border-surface-border">
              <p className="text-[10px] font-bold uppercase text-dark-500">Pts Redeemed</p>
              <p className="font-mono font-extrabold text-dark-900 mt-0.5">
                {Number(rewards.pointsRedeemed || 0).toLocaleString()}
              </p>
            </div>
            <div className="p-2.5 rounded-lg bg-emerald-50 border border-emerald-200">
              <p className="text-[10px] font-bold uppercase text-emerald-700">Credits Issued</p>
              <p className="font-mono font-extrabold text-emerald-800 mt-0.5">
                ${Number(rewards.creditsIssued || 0).toFixed(2)}
              </p>
            </div>
            <div className="p-2.5 rounded-lg bg-primary-50 border border-primary-200">
              <p className="text-[10px] font-bold uppercase text-primary-700">Credits Spent</p>
              <p className="font-mono font-extrabold text-primary-800 mt-0.5">
                ${Number(rewards.creditsSpent || 0).toFixed(2)}
              </p>
            </div>
            <div className="p-2.5 rounded-lg bg-amber-50 border border-amber-200">
              <p className="text-[10px] font-bold uppercase text-amber-800">Check-Ins</p>
              <p className="font-mono font-extrabold text-dark-900 mt-0.5">
                {Number(rewards.dailyCheckIns || 0).toLocaleString()}
              </p>
            </div>
            <div className="p-2.5 rounded-lg bg-indigo-50 border border-indigo-200">
              <p className="text-[10px] font-bold uppercase text-indigo-700">Milestones</p>
              <p className="font-mono font-extrabold text-dark-900 mt-0.5">
                {Number(rewards.studyMilestones || 0).toLocaleString()}
              </p>
            </div>
          </div>
        </ChartCard>
      </div>

      {/* Row 4: AI Usage Breakdown + Top Courses Table */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <ChartCard
          title="AI Skills & Agents Usage"
          subtitle="Total invocations per AI capability"
          className="lg:col-span-5"
        >
          {(d.aiCapabilitySplit || []).length > 0 ? (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={d.aiCapabilitySplit} layout="vertical" margin={{ left: 8 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#EFECE6" />
                  <XAxis type="number" tick={{ fontSize: 10 }} allowDecimals={false} />
                  <YAxis type="category" dataKey="name" width={105} tick={{ fontSize: 10 }} />
                  <Tooltip />
                  <Bar dataKey="calls" name="Invocations" fill="#4338CA" radius={[0, 4, 4, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <p className="text-xs text-dark-500 py-16 text-center">No AI usage recorded yet.</p>
          )}
        </ChartCard>

        <ChartCard
          title="Top Performing Courses (Reach, Revenue & Rating)"
          subtitle="Live impressions, unique reach, click-through rate, enrollments, and gross sales"
          badge={
            <Link to="/instructor/analytics" className="text-[11px] font-bold text-primary-700 hover:underline">
              Full Analytics Studio →
            </Link>
          }
          className="lg:col-span-7 overflow-hidden"
        >
          <div className="overflow-x-auto -mx-2 px-2">
            <table className="min-w-full text-left text-xs divide-y divide-surface-border">
              <thead className="text-[10px] font-bold uppercase tracking-wider text-dark-500">
                <tr>
                  <th className="py-2 pr-3">Course</th>
                  <th className="py-2 px-2 text-right">Impr.</th>
                  <th className="py-2 px-2 text-right">Reach</th>
                  <th className="py-2 px-2 text-right">CTR</th>
                  <th className="py-2 px-2 text-right">Enrolled</th>
                  <th className="py-2 pl-2 text-right">Revenue</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-surface-border">
                {(d.topCourses || []).map((c) => (
                  <tr key={c._id} className="hover:bg-surface-canvas/60">
                    <td className="py-2.5 pr-3">
                      <Link
                        to={`/instructor/analytics?course=${c._id}`}
                        className="font-bold text-dark-900 hover:text-primary-700 line-clamp-1"
                      >
                        {c.title}
                      </Link>
                      <span className="text-[10px] text-dark-400">{c.category}</span>
                    </td>
                    <td className="py-2.5 px-2 text-right font-mono font-semibold text-indigo-700">
                      {Number(c.impressions || 0).toLocaleString()}
                    </td>
                    <td className="py-2.5 px-2 text-right font-mono font-semibold text-primary-700">
                      {Number(c.reach || 0).toLocaleString()}
                    </td>
                    <td className="py-2.5 px-2 text-right font-mono text-dark-600">{c.ctrPercent || 0}%</td>
                    <td className="py-2.5 px-2 text-right font-mono font-semibold">{c.enrollments || 0}</td>
                    <td className="py-2.5 pl-2 text-right font-mono font-bold text-emerald-700">
                      ${Number(c.revenue || 0).toFixed(2)}
                    </td>
                  </tr>
                ))}
                {(d.topCourses || []).length === 0 && (
                  <tr>
                    <td colSpan={6} className="py-8 text-center text-dark-500">
                      No courses found yet.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </ChartCard>
      </div>
    </div>
  );
};

export default AdminAnalyticsCharts;
