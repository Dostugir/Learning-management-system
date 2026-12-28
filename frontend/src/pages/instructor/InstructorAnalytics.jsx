/**
 * ============================================================
 * SmartLearn Academy - Instructor Impressions, Reach & Analytics Studio
 * ============================================================
 * Displays real-time course impressions, unique audience reach,
 * detail page views, CTR%, conversion funnel, traffic sources,
 * daily enrollment/revenue trends, and a per-course performance table.
 */

import React, { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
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
  HiOutlineEye,
  HiOutlineUsers,
  HiOutlineCursorClick,
  HiOutlineCurrencyDollar,
  HiOutlineAcademicCap,
  HiOutlineStar,
  HiOutlineTrendingUp,
  HiOutlineTrendingDown,
  HiOutlineRefresh,
  HiOutlineChartBar,
} from 'react-icons/hi';
import API from '../../api/axios';
import LoadingSpinner from '../../components/common/LoadingSpinner';

const RANGES = [
  { days: 7, label: '7D' },
  { days: 14, label: '14D' },
  { days: 30, label: '30D' },
  { days: 90, label: '90D' },
];

const PIE_COLORS = ['#0F5257', '#4338CA', '#C98A16', '#059669', '#C84B31', '#64748B'];

const DeltaBadge = ({ pct = 0 }) => {
  const num = Number(pct || 0);
  const pos = num >= 0;
  return (
    <span
      className={`inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full text-[10px] font-bold font-mono ${
        num === 0
          ? 'bg-surface-sand text-dark-600'
          : pos
          ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
          : 'bg-rose-50 text-rose-700 border border-rose-200'
      }`}
    >
      {num !== 0 &&
        (pos ? (
          <HiOutlineTrendingUp className="w-3 h-3" />
        ) : (
          <HiOutlineTrendingDown className="w-3 h-3" />
        ))}
      {pos ? `+${num}%` : `${num}%`}
    </span>
  );
};

const InstructorAnalytics = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const [days, setDays] = useState(30);
  const [courseFilter, setCourseFilter] = useState(searchParams.get('course') || '');
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(
    async ({ silent = false } = {}) => {
      try {
        if (silent) setRefreshing(true);
        else setLoading(true);
        const qs = new URLSearchParams({ days: String(days) });
        if (courseFilter) qs.set('courseId', courseFilter);
        const res = await API.get(`/courses/instructor/analytics?${qs.toString()}`);
        setData(res.data);
      } catch (err) {
        console.error('Failed to load instructor analytics:', err);
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [days, courseFilter]
  );

  useEffect(() => {
    load();
  }, [load]);

  const handleCourseChange = (val) => {
    setCourseFilter(val);
    const next = new URLSearchParams(searchParams);
    if (val) next.set('course', val);
    else next.delete('course');
    setSearchParams(next, { replace: true });
  };

  if (loading && !data) {
    return <LoadingSpinner text="Loading course impressions, reach & conversion insights..." />;
  }

  const s = data?.summary || {};
  const deltas = s.deltas || {};
  const courses = data?.courses || [];
  const perCourse = data?.perCourse || [];
  const funnel = data?.funnel || [];
  const sources = data?.sourceBreakdown || [];
  const xTickInterval = days >= 90 ? 13 : days >= 30 ? 4 : days >= 14 ? 2 : 0;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-5 border-b border-surface-border">
        <div>
          <span className="text-xs font-bold uppercase tracking-wider text-primary-700 bg-primary-50 px-2.5 py-1 rounded">
            Course Insights Studio
          </span>
          <h1 className="font-display text-3xl font-semibold text-dark-900 mt-2 flex items-center gap-2">
            <HiOutlineChartBar className="w-7 h-7 text-primary-600" />
            Impressions, Reach &amp; Performance Analytics
          </h1>
          <p className="text-xs text-dark-500 mt-1">
            See how many learners discover your courses, unique audience reach, click-through rate, conversion funnel, and earnings.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={courseFilter}
            onChange={(e) => handleCourseChange(e.target.value)}
            className="input-field text-xs py-1.5 w-auto min-w-[200px]"
          >
            <option value="">All My Courses ({courses.length})</option>
            {courses.map((c) => (
              <option key={c._id} value={c._id}>
                {c.title}
              </option>
            ))}
          </select>

          <div className="inline-flex rounded-lg border border-surface-border bg-white p-0.5">
            {RANGES.map((r) => (
              <button
                key={r.days}
                type="button"
                onClick={() => setDays(r.days)}
                className={`px-3 py-1 rounded-md text-xs font-bold transition ${
                  days === r.days ? 'bg-primary-900 text-white' : 'text-dark-600 hover:text-dark-900'
                }`}
              >
                {r.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => load({ silent: true })}
            disabled={refreshing}
            className="btn-outline text-xs py-1.5 px-3"
          >
            <HiOutlineRefresh className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {/* 6 KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
        <div className="bg-white rounded-xl border border-surface-border p-4 shadow-card space-y-1">
          <div className="flex items-center justify-between text-[11px] font-bold uppercase text-dark-500">
            <span>Impressions</span>
            <HiOutlineEye className="w-4 h-4 text-indigo-600" />
          </div>
          <p className="font-mono text-2xl font-extrabold text-indigo-700">
            {Number(s.totalImpressions || 0).toLocaleString()}
          </p>
          <div className="flex items-center justify-between text-[10px] text-dark-500">
            <span>{days}d: {Number(s.periodImpressions || 0).toLocaleString()}</span>
            <DeltaBadge pct={deltas.impressionsDeltaPct} />
          </div>
        </div>

        <div className="bg-white rounded-xl border border-surface-border p-4 shadow-card space-y-1">
          <div className="flex items-center justify-between text-[11px] font-bold uppercase text-dark-500">
            <span>Unique Reach</span>
            <HiOutlineUsers className="w-4 h-4 text-primary-600" />
          </div>
          <p className="font-mono text-2xl font-extrabold text-primary-700">
            {Number(s.totalReach || 0).toLocaleString()}
          </p>
          <div className="flex items-center justify-between text-[10px] text-dark-500">
            <span>{days}d: {Number(s.periodReach || 0).toLocaleString()}</span>
            <DeltaBadge pct={deltas.reachDeltaPct} />
          </div>
        </div>

        <div className="bg-white rounded-xl border border-surface-border p-4 shadow-card space-y-1">
          <div className="flex items-center justify-between text-[11px] font-bold uppercase text-dark-500">
            <span>Page Views</span>
            <HiOutlineCursorClick className="w-4 h-4 text-gold-600" />
          </div>
          <p className="font-mono text-2xl font-extrabold text-dark-900">
            {Number(s.totalViews || 0).toLocaleString()}
          </p>
          <div className="flex items-center justify-between text-[10px] text-dark-500">
            <span>CTR: {s.ctrPercent || 0}%</span>
            <DeltaBadge pct={deltas.viewsDeltaPct} />
          </div>
        </div>

        <div className="bg-white rounded-xl border border-surface-border p-4 shadow-card space-y-1">
          <div className="flex items-center justify-between text-[11px] font-bold uppercase text-dark-500">
            <span>Enrollments</span>
            <HiOutlineAcademicCap className="w-4 h-4 text-emerald-600" />
          </div>
          <p className="font-mono text-2xl font-extrabold text-emerald-700">
            {Number(s.totalEnrollments || 0).toLocaleString()}
          </p>
          <div className="flex items-center justify-between text-[10px] text-dark-500">
            <span>Conv: {s.conversionPercent || 0}%</span>
            <DeltaBadge pct={deltas.enrollmentsDeltaPct} />
          </div>
        </div>

        <div className="bg-white rounded-xl border border-surface-border p-4 shadow-card space-y-1">
          <div className="flex items-center justify-between text-[11px] font-bold uppercase text-dark-500">
            <span>Net Earnings</span>
            <HiOutlineCurrencyDollar className="w-4 h-4 text-emerald-600" />
          </div>
          <p className="font-mono text-2xl font-extrabold text-dark-900">
            ${Number(s.netEarnings || 0).toFixed(2)}
          </p>
          <div className="flex items-center justify-between text-[10px] text-dark-500">
            <span>90% share</span>
            <DeltaBadge pct={deltas.revenueDeltaPct} />
          </div>
        </div>

        <div className="bg-white rounded-xl border border-surface-border p-4 shadow-card space-y-1">
          <div className="flex items-center justify-between text-[11px] font-bold uppercase text-dark-500">
            <span>Avg. Rating</span>
            <HiOutlineStar className="w-4 h-4 text-gold-500" />
          </div>
          <p className="font-mono text-2xl font-extrabold text-gold-700">
            {Number(s.averageRating || 0).toFixed(1)}★
          </p>
          <div className="text-[10px] text-dark-500">
            {s.totalReviews || 0} reviews · {s.completionRate || 0}% done
          </div>
        </div>
      </div>

      {/* Row 1: Daily Reach & Impressions Trend + Conversion Funnel */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-white rounded-2xl border border-surface-border shadow-card p-5 space-y-3">
          <div>
            <h2 className="text-sm font-bold text-dark-900">
              Impressions, Unique Reach &amp; Course Views Trend
            </h2>
            <p className="text-[11px] text-dark-500">
              Daily audience discovery across Homepage, Catalog, Search, and Direct visits.
            </p>
          </div>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={data?.dailyTrend || []}>
                <CartesianGrid strokeDasharray="3 3" stroke="#EFECE6" />
                <XAxis dataKey="label" tick={{ fontSize: 10 }} interval={xTickInterval} />
                <YAxis tick={{ fontSize: 10 }} allowDecimals={false} />
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Area type="monotone" dataKey="impressions" name="Impressions" stroke="#4338CA" fill="#4338CA" fillOpacity={0.16} strokeWidth={2} />
                <Area type="monotone" dataKey="reach" name="Unique Reach" stroke="#0F5257" fill="#0F5257" fillOpacity={0.14} strokeWidth={2} />
                <Area type="monotone" dataKey="views" name="Page Views" stroke="#C98A16" fill="#C98A16" fillOpacity={0.12} strokeWidth={2} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="lg:col-span-5 bg-white rounded-2xl border border-surface-border shadow-card p-5 space-y-3">
          <div>
            <h2 className="text-sm font-bold text-dark-900">Discovery-to-Completion Funnel</h2>
            <p className="text-[11px] text-dark-500">
              How impressions convert into reach, clicks, saves, enrollments, and completions.
            </p>
          </div>
          <div className="space-y-3 pt-1">
            {funnel.map((stage, idx) => (
              <div key={stage.stage} className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-dark-800">{stage.stage}</span>
                  <span className="font-mono font-bold text-dark-900">
                    {Number(stage.count || 0).toLocaleString()}{' '}
                    <span className="text-dark-400 font-normal">({stage.percent || 0}%)</span>
                  </span>
                </div>
                <div className="w-full h-3 rounded-full bg-surface-sand overflow-hidden">
                  <div
                    className="h-full rounded-full transition-all duration-500"
                    style={{
                      width: `${Math.max(stage.count > 0 ? 4 : 0, Math.min(100, Number(stage.percent || 0)))}%`,
                      backgroundColor: PIE_COLORS[idx % PIE_COLORS.length],
                    }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Row 2: Daily Enrollments/Revenue + Traffic Sources */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-white rounded-2xl border border-surface-border shadow-card p-5 space-y-3">
          <div>
            <h2 className="text-sm font-bold text-dark-900">Daily Enrollments &amp; Net Earnings</h2>
            <p className="text-[11px] text-dark-500">
              Track conversion spikes alongside your 90% instructor earnings.
            </p>
          </div>
          <div className="h-60">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={data?.dailyTrend || []}>
                <CartesianGrid strokeDasharray="3 3" stroke="#EFECE6" />
                <XAxis dataKey="label" tick={{ fontSize: 10 }} interval={xTickInterval} />
                <YAxis yAxisId="left" tick={{ fontSize: 10 }} allowDecimals={false} />
                <YAxis yAxisId="right" orientation="right" tick={{ fontSize: 10 }} tickFormatter={(v) => `$${v}`} />
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Bar yAxisId="left" dataKey="enrollments" name="Enrollments" fill="#0F5257" radius={[4, 4, 0, 0]} maxBarSize={24} />
                <Line yAxisId="right" type="monotone" dataKey="revenue" name="Net Earnings ($)" stroke="#059669" strokeWidth={2} dot={false} />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="lg:col-span-5 bg-white rounded-2xl border border-surface-border shadow-card p-5 space-y-3">
          <div>
            <h2 className="text-sm font-bold text-dark-900">Traffic Source Breakdown</h2>
            <p className="text-[11px] text-dark-500">Where impressions &amp; clicks originate.</p>
          </div>
          {sources.length > 0 ? (
            <div className="h-60">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={sources}
                    dataKey="impressions"
                    nameKey="label"
                    innerRadius={48}
                    outerRadius={78}
                    paddingAngle={3}
                  >
                    {sources.map((_, idx) => (
                      <Cell key={idx} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                </PieChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <p className="text-xs text-dark-500 py-16 text-center">
              Traffic source breakdown populates automatically as learners browse your courses.
            </p>
          )}
        </div>
      </div>

      {/* Per-Course Comparison Bar Chart */}
      {perCourse.length > 1 && (
        <div className="bg-white rounded-2xl border border-surface-border shadow-card p-5 space-y-3">
          <div>
            <h2 className="text-sm font-bold text-dark-900">Per-Course Reach vs Impressions vs Enrollments</h2>
            <p className="text-[11px] text-dark-500">Compare visibility and conversion across your catalog.</p>
          </div>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={perCourse.slice(0, 8)}>
                <CartesianGrid strokeDasharray="3 3" stroke="#EFECE6" />
                <XAxis dataKey="title" tick={{ fontSize: 10 }} tickFormatter={(t) => (String(t).length > 18 ? `${String(t).slice(0, 18)}…` : t)} />
                <YAxis tick={{ fontSize: 10 }} allowDecimals={false} />
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Bar dataKey="impressions" name="Impressions" fill="#4338CA" radius={[4, 4, 0, 0]} />
                <Bar dataKey="reach" name="Unique Reach" fill="#0F5257" radius={[4, 4, 0, 0]} />
                <Bar dataKey="views" name="Page Views" fill="#C98A16" radius={[4, 4, 0, 0]} />
                <Bar dataKey="enrollments" name="Enrollments" fill="#059669" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      {/* Per-Course Detailed Table */}
      <div className="bg-white rounded-2xl border border-surface-border shadow-card overflow-hidden">
        <div className="px-6 py-4 border-b border-surface-border">
          <h2 className="text-base font-bold text-dark-900">Per-Course Impressions &amp; Reach Breakdown</h2>
          <p className="text-xs text-dark-500 mt-0.5">
            Track visibility, clicks, bookmarks, enrollments, learner progress, and earnings for each course.
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-surface-border text-left text-xs">
            <thead className="bg-surface-canvas text-[10px] font-bold uppercase tracking-wider text-dark-500">
              <tr>
                <th className="px-5 py-3">Course</th>
                <th className="px-3 py-3 text-right">Impressions</th>
                <th className="px-3 py-3 text-right">Reach</th>
                <th className="px-3 py-3 text-right">Views</th>
                <th className="px-3 py-3 text-right">CTR</th>
                <th className="px-3 py-3 text-right">Saved</th>
                <th className="px-3 py-3 text-right">Enrolled</th>
                <th className="px-3 py-3 text-right">Conv.</th>
                <th className="px-3 py-3 text-right">Progress</th>
                <th className="px-3 py-3 text-right">Net (90%)</th>
                <th className="px-5 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-surface-border">
              {perCourse.map((c) => (
                <tr key={c._id} className="hover:bg-surface-canvas/60">
                  <td className="px-5 py-3.5 max-w-[240px]">
                    <p className="font-bold text-dark-900 truncate">{c.title}</p>
                    <p className="text-[10px] text-dark-500">
                      {c.category} · {c.rating ? `${c.rating}★` : 'Unrated'} ·{' '}
                      <span className="uppercase font-semibold">{c.status}</span>
                    </p>
                  </td>
                  <td className="px-3 py-3.5 text-right font-mono font-bold text-indigo-700">
                    {Number(c.impressions || 0).toLocaleString()}
                  </td>
                  <td className="px-3 py-3.5 text-right font-mono font-bold text-primary-700">
                    {Number(c.reach || 0).toLocaleString()}
                  </td>
                  <td className="px-3 py-3.5 text-right font-mono">{Number(c.views || 0).toLocaleString()}</td>
                  <td className="px-3 py-3.5 text-right font-mono">{c.ctrPercent || 0}%</td>
                  <td className="px-3 py-3.5 text-right font-mono">{c.bookmarks || 0}</td>
                  <td className="px-3 py-3.5 text-right font-mono font-semibold">{c.enrollments || 0}</td>
                  <td className="px-3 py-3.5 text-right font-mono">{c.conversionPercent || 0}%</td>
                  <td className="px-3 py-3.5 text-right font-mono">{c.avgProgress || 0}%</td>
                  <td className="px-3 py-3.5 text-right font-mono font-bold text-emerald-700">
                    ${Number(c.netEarnings || 0).toFixed(2)}
                  </td>
                  <td className="px-5 py-3.5 text-right whitespace-nowrap">
                    <div className="inline-flex gap-1.5">
                      <Link to={`/edit-course/${c._id}`} className="px-2 py-1 rounded border border-surface-border hover:bg-surface-sand font-semibold">
                        Edit
                      </Link>
                      <Link to={`/schedule?course=${c._id}`} className="px-2 py-1 rounded bg-primary-50 text-primary-700 font-semibold">
                        Schedule
                      </Link>
                      <Link to={`/instructor/students?course=${c._id}`} className="px-2 py-1 rounded bg-emerald-50 text-emerald-700 font-semibold">
                        Students
                      </Link>
                    </div>
                  </td>
                </tr>
              ))}
              {perCourse.length === 0 && (
                <tr>
                  <td colSpan={11} className="px-5 py-10 text-center text-dark-500">
                    No courses yet. Create your first course to start tracking impressions and reach!
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

export default InstructorAnalytics;
