/**
 * ============================================================
 * SmartLearn Academy - Admin Reward Points & Daily Study Milestones Console
 * ============================================================
 */

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import API from '../../api/axios';
import AIWriterButton from '../common/AIWriterButton';
import Modal from '../common/Modal';
import LoadingSpinner from '../common/LoadingSpinner';
import toast from 'react-hot-toast';
import {
  HiOutlineGift,
  HiOutlineSparkles,
  HiOutlineCurrencyDollar,
  HiOutlineClock,
  HiOutlineRefresh,
  HiOutlinePlus,
  HiOutlineTrash,
  HiOutlineSearch,
  HiOutlineAdjustments,
  HiOutlineCheckCircle,
  HiOutlineTrendingUp,
  HiOutlineShoppingBag,
  HiOutlineCreditCard,
  HiOutlineUsers,
  HiOutlineClipboardList,
  HiOutlineSave,
  HiOutlineExclamationCircle,
} from 'react-icons/hi';

const DEFAULT_SETTINGS = {
  enabled: true,
  allowRedemption: true,
  allowMergeWithRealMoney: true,
  pointsPerDollarSpent: 10,
  purchaseBonusPoints: 0,
  dailyCheckInPoints: 1,
  pointsPerDollar: 100,
  minRedeemPoints: 100,
  maxRewardCreditPercentPerOrder: 100,
  dailyMilestones: [],
};

const DEFAULT_SUMMARY = {
  totalPointsIssued: 0,
  totalPointsRedeemed: 0,
  totalCreditsIssued: 0,
  totalCreditsSpent: 0,
  milestonesClaimedCount: 0,
  outstandingPoints: 0,
  outstandingCredits: 0,
};

const TRANSACTION_TYPE_OPTIONS = [
  { value: 'all', label: 'All Transaction Types' },
  { value: 'purchase_earn', label: 'Purchase Earn' },
  { value: 'study_milestone', label: 'Study Milestone' },
  { value: 'daily_checkin', label: 'Daily Check-In' },
  { value: 'redeem', label: 'Points Redeemed' },
  { value: 'credit_spend', label: 'Credit Spent' },
  { value: 'credit_refund', label: 'Credit Refund' },
  { value: 'points_clawback', label: 'Points Clawback' },
  { value: 'admin_adjust', label: 'Admin Adjust' },
];

const TX_TYPE_META = {
  purchase_earn: {
    label: 'Purchase Earn',
    className: 'bg-secondary-50 text-secondary-700 border-secondary-200',
  },
  study_milestone: {
    label: 'Study Milestone',
    className: 'bg-gold-50 text-gold-700 border-gold-200',
  },
  daily_checkin: {
    label: 'Daily Check-In',
    className: 'bg-amber-50 text-amber-800 border-amber-200',
  },
  redeem: {
    label: 'Points Redeemed',
    className: 'bg-primary-50 text-primary-700 border-primary-200',
  },
  credit_spend: {
    label: 'Credit Spent',
    className: 'bg-accent-50 text-accent-700 border-accent-200',
  },
  credit_refund: {
    label: 'Credit Refund',
    className: 'bg-secondary-50 text-secondary-700 border-secondary-200',
  },
  points_clawback: {
    label: 'Points Clawback',
    className: 'bg-rose-50 text-rose-700 border-rose-200',
  },
  admin_adjust: {
    label: 'Admin Adjust',
    className: 'bg-dark-100 text-dark-700 border-dark-200',
  },
};

const RULE_SWITCHES = [
  {
    key: 'enabled',
    title: 'Reward Program Enabled',
    desc: 'Master ON/OFF switch for earning reward points on purchases and daily study milestones.',
  },
  {
    key: 'allowRedemption',
    title: 'Allow Points → Dollars Redemption',
    desc: 'Let students convert available reward points into non-withdrawable course-only credit.',
  },
  {
    key: 'allowMergeWithRealMoney',
    title: 'Allow Merging Reward Dollars with Real Money',
    desc: 'Allow partial checkout where reward dollars combine with online gateway payment.',
  },
];

const formatNumber = (val) => Number(val || 0).toLocaleString();

const formatMoney = (val) =>
  `$${Number(val || 0).toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

const formatSignedPoints = (val) => {
  const num = Number(val || 0);
  if (num > 0) return `+${num.toLocaleString()} pts`;
  if (num < 0) return `${num.toLocaleString()} pts`;
  return '0 pts';
};

const formatSignedMoney = (val) => {
  const num = Number(val || 0);
  if (num > 0) return `+${formatMoney(num)}`;
  if (num < 0) return `-${formatMoney(Math.abs(num))}`;
  return '$0.00';
};

const formatDateTime = (iso) => {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
};

const makeMilestoneId = () =>
  `ms_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;

const normalizeSettings = (raw) => {
  const src = raw || {};
  const milestones = Array.isArray(src.dailyMilestones)
    ? src.dailyMilestones.map((m, idx) => ({
        id: m?.id || `ms_${idx + 1}_${makeMilestoneId()}`,
        hours: m?.hours ?? 1,
        points: m?.points ?? 20,
        label: m?.label ?? '',
      }))
    : [];

  return {
    enabled: Boolean(src.enabled ?? DEFAULT_SETTINGS.enabled),
    allowRedemption: Boolean(src.allowRedemption ?? DEFAULT_SETTINGS.allowRedemption),
    allowMergeWithRealMoney: Boolean(
      src.allowMergeWithRealMoney ?? DEFAULT_SETTINGS.allowMergeWithRealMoney
    ),
    pointsPerDollarSpent: src.pointsPerDollarSpent ?? DEFAULT_SETTINGS.pointsPerDollarSpent,
    purchaseBonusPoints: src.purchaseBonusPoints ?? DEFAULT_SETTINGS.purchaseBonusPoints,
    dailyCheckInPoints: src.dailyCheckInPoints ?? DEFAULT_SETTINGS.dailyCheckInPoints,
    pointsPerDollar: src.pointsPerDollar ?? DEFAULT_SETTINGS.pointsPerDollar,
    minRedeemPoints: src.minRedeemPoints ?? DEFAULT_SETTINGS.minRedeemPoints,
    maxRewardCreditPercentPerOrder:
      src.maxRewardCreditPercentPerOrder ?? DEFAULT_SETTINGS.maxRewardCreditPercentPerOrder,
    dailyMilestones: milestones,
  };
};

const getStudentName = (u) => {
  if (!u) return 'Unknown User';
  const full = `${u.firstName || ''} ${u.lastName || ''}`.trim();
  return full || u.email || 'Unknown User';
};

const getInitials = (u) => {
  if (!u) return '??';
  const first = (u.firstName || '').charAt(0);
  const last = (u.lastName || '').charAt(0);
  const joined = `${first}${last}`.toUpperCase();
  if (joined) return joined;
  return (u.email || '??').slice(0, 2).toUpperCase();
};

const KpiCard = ({ title, value, subtitle, icon: Icon, tone = 'primary' }) => {
  const tones = {
    primary: {
      iconBg: 'bg-primary-50 text-primary-700 ring-primary-200',
      valueText: 'text-dark-900',
    },
    secondary: {
      iconBg: 'bg-secondary-50 text-secondary-700 ring-secondary-200',
      valueText: 'text-secondary-700',
    },
    gold: {
      iconBg: 'bg-gold-50 text-gold-700 ring-gold-200',
      valueText: 'text-gold-700',
    },
    accent: {
      iconBg: 'bg-accent-50 text-accent-700 ring-accent-200',
      valueText: 'text-accent-700',
    },
  };
  const palette = tones[tone] || tones.primary;

  return (
    <div className="bg-white rounded-xl border border-surface-border shadow-card hover:shadow-card-hover transition-all duration-200 p-4 flex flex-col justify-between">
      <div className="flex items-start justify-between gap-2">
        <p className="text-[11px] font-bold uppercase tracking-wider text-dark-500 leading-snug">
          {title}
        </p>
        <div className={`p-2 rounded-lg ring-1 shrink-0 ${palette.iconBg}`}>
          <Icon className="w-4 h-4" />
        </div>
      </div>
      <div className="mt-3">
        <p className={`text-2xl font-mono font-extrabold tracking-tight ${palette.valueText}`}>
          {value}
        </p>
        {subtitle && (
          <p className="text-[11px] text-dark-500 mt-1 truncate">{subtitle}</p>
        )}
      </div>
    </div>
  );
};

const AdminRewardsManager = () => {
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [savingSettings, setSavingSettings] = useState(false);

  const [savedSettings, setSavedSettings] = useState(DEFAULT_SETTINGS);
  const [settingsForm, setSettingsForm] = useState(DEFAULT_SETTINGS);
  const [summary, setSummary] = useState(DEFAULT_SUMMARY);
  const [students, setStudents] = useState([]);
  const [transactions, setTransactions] = useState([]);

  // Filters
  const [studentSearch, setStudentSearch] = useState('');
  const [txTypeFilter, setTxTypeFilter] = useState('all');

  // Adjustment modal
  const [adjustModal, setAdjustModal] = useState({
    open: false,
    student: null,
    pointsDelta: '0',
    creditDelta: '0',
    reason: '',
    submitting: false,
  });

  const fetchOverview = useCallback(async ({ silent = false } = {}) => {
    try {
      if (silent) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }
      const { data } = await API.get('/rewards/admin/overview');
      const normalized = normalizeSettings(data?.settings);
      setSavedSettings(normalized);
      setSettingsForm(normalized);
      setSummary({
        ...DEFAULT_SUMMARY,
        ...(data?.summary || {}),
      });
      setStudents(Array.isArray(data?.students) ? data.students : []);
      setTransactions(Array.isArray(data?.transactions) ? data.transactions : []);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to load rewards overview.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    fetchOverview();
  }, [fetchOverview]);

  const isDirty = useMemo(
    () => JSON.stringify(settingsForm) !== JSON.stringify(savedSettings),
    [settingsForm, savedSettings]
  );

  // Settings handlers
  const handleToggleRule = (key) => {
    setSettingsForm((prev) => ({
      ...prev,
      [key]: !prev[key],
    }));
  };

  const handleNumberChange = (key, value) => {
    setSettingsForm((prev) => ({
      ...prev,
      [key]: value,
    }));
  };

  const handleAddMilestone = () => {
    const existingMaxHours = settingsForm.dailyMilestones.reduce(
      (max, m) => Math.max(max, Number(m.hours || 0)),
      0
    );
    const nextHours = existingMaxHours > 0 ? existingMaxHours + 1 : 1;
    setSettingsForm((prev) => ({
      ...prev,
      dailyMilestones: [
        ...prev.dailyMilestones,
        {
          id: makeMilestoneId(),
          hours: nextHours,
          points: nextHours * 20,
          label: `${nextHours} Hour${nextHours === 1 ? '' : 's'} Study Streak`,
        },
      ],
    }));
  };

  const handleUpdateMilestone = (id, field, value) => {
    setSettingsForm((prev) => ({
      ...prev,
      dailyMilestones: prev.dailyMilestones.map((m) =>
        m.id === id ? { ...m, [field]: value } : m
      ),
    }));
  };

  const handleDeleteMilestone = (id) => {
    setSettingsForm((prev) => ({
      ...prev,
      dailyMilestones: prev.dailyMilestones.filter((m) => m.id !== id),
    }));
  };

  const handleResetSettings = () => {
    setSettingsForm(savedSettings);
    toast.success('Unsaved reward rule changes reverted.');
  };

  const handleSaveSettings = async (e) => {
    e.preventDefault();

    const pointsPerDollarSpent = Number(settingsForm.pointsPerDollarSpent);
    const purchaseBonusPoints = Number(settingsForm.purchaseBonusPoints);
    const dailyCheckInPoints = Number(settingsForm.dailyCheckInPoints);
    const pointsPerDollar = Number(settingsForm.pointsPerDollar);
    const minRedeemPoints = Number(settingsForm.minRedeemPoints);
    const maxPercent = Number(settingsForm.maxRewardCreditPercentPerOrder);

    if (Number.isNaN(pointsPerDollarSpent) || pointsPerDollarSpent < 0) {
      toast.error('Points earned per $1 spent must be 0 or greater.');
      return;
    }
    if (Number.isNaN(purchaseBonusPoints) || purchaseBonusPoints < 0) {
      toast.error('Flat bonus points per purchase must be 0 or greater.');
      return;
    }
    if (Number.isNaN(dailyCheckInPoints) || dailyCheckInPoints < 0) {
      toast.error('Daily check-in points must be 0 or greater.');
      return;
    }
    if (Number.isNaN(pointsPerDollar) || pointsPerDollar < 1) {
      toast.error('Redemption rate (points per $1.00) must be at least 1.');
      return;
    }
    if (Number.isNaN(minRedeemPoints) || minRedeemPoints < 1) {
      toast.error('Minimum points to redeem must be at least 1.');
      return;
    }
    if (Number.isNaN(maxPercent) || maxPercent < 1 || maxPercent > 100) {
      toast.error('Max reward credit % per order must be between 1 and 100.');
      return;
    }

    const sanitizedMilestones = [];
    for (let i = 0; i < settingsForm.dailyMilestones.length; i += 1) {
      const m = settingsForm.dailyMilestones[i];
      const hours = Number(m.hours);
      const points = Number(m.points);
      const label = String(m.label || '').trim();
      if (Number.isNaN(hours) || hours <= 0) {
        toast.error(`Milestone #${i + 1}: Hours must be greater than 0.`);
        return;
      }
      if (Number.isNaN(points) || points <= 0) {
        toast.error(`Milestone #${i + 1}: Reward points must be greater than 0.`);
        return;
      }
      if (!label) {
        toast.error(`Milestone #${i + 1}: Label is required.`);
        return;
      }
      sanitizedMilestones.push({
        id: m.id || makeMilestoneId(),
        hours,
        points: Math.round(points),
        label,
      });
    }

    sanitizedMilestones.sort((a, b) => a.hours - b.hours);

    const payload = {
      enabled: Boolean(settingsForm.enabled),
      allowRedemption: Boolean(settingsForm.allowRedemption),
      allowMergeWithRealMoney: Boolean(settingsForm.allowMergeWithRealMoney),
      pointsPerDollarSpent,
      purchaseBonusPoints: Math.round(purchaseBonusPoints),
      dailyCheckInPoints: Math.round(dailyCheckInPoints),
      pointsPerDollar: Math.round(pointsPerDollar),
      minRedeemPoints: Math.round(minRedeemPoints),
      maxRewardCreditPercentPerOrder: Math.round(maxPercent),
      dailyMilestones: sanitizedMilestones,
    };

    try {
      setSavingSettings(true);
      const { data } = await API.put('/rewards/admin/settings', payload);
      const updated = normalizeSettings(data?.settings || payload);
      setSavedSettings(updated);
      setSettingsForm(updated);
      toast.success(data?.message || 'Reward rules and daily milestones saved!');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to save reward rules.');
    } finally {
      setSavingSettings(false);
    }
  };

  // Milestone preview calculations
  const sortedMilestonePreview = useMemo(() => {
    return [...settingsForm.dailyMilestones]
      .filter((m) => Number(m.hours) > 0 && Number(m.points) > 0)
      .sort((a, b) => Number(a.hours) - Number(b.hours));
  }, [settingsForm.dailyMilestones]);

  const totalDailyMilestonePoints = useMemo(
    () => sortedMilestonePreview.reduce((acc, m) => acc + Math.round(Number(m.points || 0)), 0),
    [sortedMilestonePreview]
  );

  const safePointsPerDollar = Math.max(1, Number(settingsForm.pointsPerDollar) || 1);
  const exampleHundredDollarEarn =
    Math.round(Math.max(0, Number(settingsForm.pointsPerDollarSpent) || 0) * 100) +
    Math.round(Math.max(0, Number(settingsForm.purchaseBonusPoints) || 0));
  const minRedeemDollarValue =
    Math.max(0, Number(settingsForm.minRedeemPoints) || 0) / safePointsPerDollar;

  // Filtered students
  const filteredStudents = useMemo(() => {
    const q = studentSearch.trim().toLowerCase();
    if (!q) return students;
    return students.filter((s) => {
      const name = getStudentName(s).toLowerCase();
      const email = String(s.email || '').toLowerCase();
      return name.includes(q) || email.includes(q);
    });
  }, [students, studentSearch]);

  // Filtered transactions
  const filteredTransactions = useMemo(() => {
    if (txTypeFilter === 'all') return transactions;
    return transactions.filter((tx) => tx.type === txTypeFilter);
  }, [transactions, txTypeFilter]);

  // Adjust modal handlers
  const openAdjustModal = (student) => {
    setAdjustModal({
      open: true,
      student,
      pointsDelta: '0',
      creditDelta: '0',
      reason: '',
      submitting: false,
    });
  };

  const closeAdjustModal = () => {
    if (adjustModal.submitting) return;
    setAdjustModal({
      open: false,
      student: null,
      pointsDelta: '0',
      creditDelta: '0',
      reason: '',
      submitting: false,
    });
  };

  const parsedPointsDelta = Number(adjustModal.pointsDelta || 0);
  const parsedCreditDelta = Number(adjustModal.creditDelta || 0);
  const projectedPoints = adjustModal.student
    ? Number(adjustModal.student.rewardPoints || 0) + (Number.isNaN(parsedPointsDelta) ? 0 : parsedPointsDelta)
    : 0;
  const projectedCredit = adjustModal.student
    ? Number(adjustModal.student.rewardCreditBalance || 0) +
      (Number.isNaN(parsedCreditDelta) ? 0 : parsedCreditDelta)
    : 0;

  const handleSubmitAdjustment = async (e) => {
    e.preventDefault();
    const student = adjustModal.student;
    if (!student) return;

    const pDelta = adjustModal.pointsDelta === '' ? 0 : Number(adjustModal.pointsDelta);
    const cDelta = adjustModal.creditDelta === '' ? 0 : Number(adjustModal.creditDelta);
    const reason = adjustModal.reason.trim();

    if (Number.isNaN(pDelta) || Number.isNaN(cDelta)) {
      toast.error('Please enter valid numeric adjustments.');
      return;
    }
    if (pDelta === 0 && cDelta === 0) {
      toast.error('Enter a non-zero points or course credit adjustment.');
      return;
    }
    if (!reason) {
      toast.error('A reason is required for manual reward adjustments.');
      return;
    }
    if (Number(student.rewardPoints || 0) + pDelta < 0) {
      toast.error('Adjustment would push the student points balance below 0.');
      return;
    }
    if (Number(student.rewardCreditBalance || 0) + cDelta < -0.0001) {
      toast.error('Adjustment would push the student course credit balance below $0.00.');
      return;
    }

    try {
      setAdjustModal((prev) => ({ ...prev, submitting: true }));
      const { data } = await API.post('/rewards/admin/adjust', {
        userId: student._id,
        pointsDelta: Math.round(pDelta),
        creditDelta: Number(cDelta.toFixed(2)),
        reason,
      });
      toast.success(data?.message || `Adjusted reward balances for ${getStudentName(student)}.`);
      setAdjustModal({
        open: false,
        student: null,
        pointsDelta: '0',
        creditDelta: '0',
        reason: '',
        submitting: false,
      });
      await fetchOverview({ silent: true });
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to apply reward adjustment.');
      setAdjustModal((prev) => ({ ...prev, submitting: false }));
    }
  };

  if (loading) {
    return <LoadingSpinner text="Loading reward points & study milestones console..." />;
  }

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Section Header */}
      <div className="bg-white rounded-2xl border border-surface-border shadow-card p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="p-2.5 rounded-xl bg-gold-50 text-gold-600 ring-1 ring-gold-200 shrink-0">
            <HiOutlineGift className="w-6 h-6" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-lg font-bold text-dark-900">
                Reward Points &amp; Daily Study Milestones
              </h2>
              <span
                className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wide border ${
                  savedSettings.enabled
                    ? 'bg-secondary-50 text-secondary-700 border-secondary-200'
                    : 'bg-rose-50 text-rose-700 border-rose-200'
                }`}
              >
                {savedSettings.enabled ? 'Program Active' : 'Program Paused'}
              </span>
            </div>
            <p className="text-xs text-dark-500 mt-1">
              Govern earning rates, points-to-dollars conversion, daily study-hour milestones, manual balance adjustments, and the full immutable reward ledger.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => fetchOverview({ silent: true })}
          disabled={refreshing}
          className="btn-outline text-xs py-2 px-4 shrink-0"
        >
          <HiOutlineRefresh className={`w-4 h-4 ${refreshing ? 'animate-spin' : ''}`} />
          <span>{refreshing ? 'Refreshing...' : 'Refresh Data'}</span>
        </button>
      </div>

      {/* Top 6 KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
        <KpiCard
          title="Total Points Issued"
          value={formatNumber(summary.totalPointsIssued)}
          subtitle="Lifetime earned & adjusted"
          icon={HiOutlineSparkles}
          tone="primary"
        />
        <KpiCard
          title="Points Redeemed"
          value={formatNumber(summary.totalPointsRedeemed)}
          subtitle="Converted to course credit"
          icon={HiOutlineTrendingUp}
          tone="accent"
        />
        <KpiCard
          title="Outstanding Points"
          value={formatNumber(summary.outstandingPoints)}
          subtitle="Held in student wallets"
          icon={HiOutlineGift}
          tone="gold"
        />
        <KpiCard
          title="Outstanding Course Credits"
          value={formatMoney(summary.outstandingCredits)}
          subtitle="Non-withdrawable liability"
          icon={HiOutlineCurrencyDollar}
          tone="secondary"
        />
        <KpiCard
          title="Credits Spent on Courses"
          value={formatMoney(summary.totalCreditsSpent)}
          subtitle={`Issued: ${formatMoney(summary.totalCreditsIssued)}`}
          icon={HiOutlineShoppingBag}
          tone="primary"
        />
        <KpiCard
          title="Study Milestones Claimed"
          value={formatNumber(summary.milestonesClaimedCount)}
          subtitle="Daily study goals hit"
          icon={HiOutlineClock}
          tone="gold"
        />
      </div>

      {/* Reward Rules Configuration Card */}
      <form
        onSubmit={handleSaveSettings}
        className="bg-white rounded-2xl border border-surface-border shadow-card overflow-hidden"
      >
        <div className="px-6 py-4 border-b border-surface-border bg-surface-canvas/50 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-bold text-dark-900 flex items-center gap-2">
              <HiOutlineAdjustments className="w-5 h-5 text-primary-600" />
              <span>Reward Rules Configuration</span>
            </h3>
            <p className="text-xs text-dark-500 mt-0.5">
              Changes apply immediately to future purchases, redemptions, and daily milestone claims once saved.
            </p>
          </div>
          {isDirty && (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-gold-50 text-gold-700 border border-gold-200 text-[11px] font-bold">
              <HiOutlineExclamationCircle className="w-3.5 h-3.5" />
              Unsaved Changes
            </span>
          )}
        </div>

        <div className="p-6 space-y-6">
          {/* 3 Visual ON/OFF Toggle Switches */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {RULE_SWITCHES.map((sw) => {
              const isOn = Boolean(settingsForm[sw.key]);
              return (
                <div
                  key={sw.key}
                  className={`p-4 rounded-xl border flex items-start justify-between gap-3 transition-colors ${
                    isOn
                      ? 'border-secondary-200 bg-secondary-50/40'
                      : 'border-surface-border bg-surface-canvas/60'
                  }`}
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-bold text-dark-900 leading-snug">
                        {sw.title}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                          isOn
                            ? 'bg-secondary-100 text-secondary-800'
                            : 'bg-dark-100 text-dark-600'
                        }`}
                      >
                        {isOn ? 'ON' : 'OFF'}
                      </span>
                    </div>
                    <p className="text-xs text-dark-500 leading-relaxed">{sw.desc}</p>
                  </div>

                  <button
                    type="button"
                    role="switch"
                    aria-checked={isOn}
                    aria-label={sw.title}
                    onClick={() => handleToggleRule(sw.key)}
                    className={`relative inline-flex h-6 w-12 shrink-0 mt-0.5 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 focus:outline-none focus:ring-2 focus:ring-primary-500/40 ${
                      isOn ? 'bg-secondary-600' : 'bg-dark-300'
                    }`}
                  >
                    <span
                      className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow transition duration-200 ${
                        isOn ? 'translate-x-6' : 'translate-x-0'
                      }`}
                    />
                  </button>
                </div>
              );
            })}
          </div>

          {/* Numeric Rule Inputs */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <div>
              <label
                htmlFor="pointsPerDollarSpent"
                className="block text-xs font-bold text-dark-800 mb-1.5"
              >
                Points Earned per $1 Spent
              </label>
              <input
                id="pointsPerDollarSpent"
                type="number"
                min="0"
                step="0.5"
                value={settingsForm.pointsPerDollarSpent}
                onChange={(e) => handleNumberChange('pointsPerDollarSpent', e.target.value)}
                className="input-field font-mono text-sm"
              />
              <p className="text-[11px] text-dark-500 mt-1">
                Base rate on real-money checkout portion.
              </p>
            </div>

            <div>
              <label
                htmlFor="purchaseBonusPoints"
                className="block text-xs font-bold text-dark-800 mb-1.5"
              >
                Flat Bonus Points per Purchase
              </label>
              <input
                id="purchaseBonusPoints"
                type="number"
                min="0"
                step="1"
                value={settingsForm.purchaseBonusPoints}
                onChange={(e) => handleNumberChange('purchaseBonusPoints', e.target.value)}
                className="input-field font-mono text-sm"
              />
              <p className="text-[11px] text-dark-500 mt-1">
                Extra points granted per paid order.
              </p>
            </div>

            <div>
              <label
                htmlFor="dailyCheckInPoints"
                className="block text-xs font-bold text-dark-800 mb-1.5"
              >
                Daily Check-In Points
              </label>
              <input
                id="dailyCheckInPoints"
                type="number"
                min="0"
                step="1"
                value={settingsForm.dailyCheckInPoints}
                onChange={(e) => handleNumberChange('dailyCheckInPoints', e.target.value)}
                className="input-field font-mono text-sm"
              />
              <p className="text-[11px] text-dark-500 mt-1">
                Points awarded once per day (0 disables).
              </p>
            </div>

            <div>
              <label
                htmlFor="pointsPerDollar"
                className="block text-xs font-bold text-dark-800 mb-1.5"
              >
                Redemption Rate (Points = $1.00)
              </label>
              <input
                id="pointsPerDollar"
                type="number"
                min="1"
                step="1"
                value={settingsForm.pointsPerDollar}
                onChange={(e) => handleNumberChange('pointsPerDollar', e.target.value)}
                className="input-field font-mono text-sm"
              />
              <p className="text-[11px] text-dark-500 mt-1">
                Points required to mint $1.00 credit.
              </p>
            </div>

            <div>
              <label
                htmlFor="minRedeemPoints"
                className="block text-xs font-bold text-dark-800 mb-1.5"
              >
                Minimum Points to Redeem
              </label>
              <input
                id="minRedeemPoints"
                type="number"
                min="1"
                step="1"
                value={settingsForm.minRedeemPoints}
                onChange={(e) => handleNumberChange('minRedeemPoints', e.target.value)}
                className="input-field font-mono text-sm"
              />
              <p className="text-[11px] text-dark-500 mt-1">
                Minimum threshold per conversion.
              </p>
            </div>

            <div>
              <label
                htmlFor="maxRewardCreditPercentPerOrder"
                className="block text-xs font-bold text-dark-800 mb-1.5"
              >
                Max Reward Credit % per Order (1–100%)
              </label>
              <input
                id="maxRewardCreditPercentPerOrder"
                type="number"
                min="1"
                max="100"
                step="1"
                value={settingsForm.maxRewardCreditPercentPerOrder}
                onChange={(e) =>
                  handleNumberChange('maxRewardCreditPercentPerOrder', e.target.value)
                }
                className="input-field font-mono text-sm"
              />
              <p className="text-[11px] text-dark-500 mt-1">
                Cap on order total paid with credit.
              </p>
            </div>
          </div>

          {/* Live Economics Hint Bar */}
          <div className="rounded-xl border border-primary-100 bg-primary-50/60 px-4 py-3 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-primary-900">
            <span className="font-bold inline-flex items-center gap-1.5">
              <HiOutlineCreditCard className="w-4 h-4 text-primary-600" />
              Live Economics Preview:
            </span>
            <span>
              $100 purchase earns{' '}
              <strong className="font-mono">{formatNumber(exampleHundredDollarEarn)} pts</strong>
            </span>
            <span>
              <strong className="font-mono">{formatNumber(safePointsPerDollar)} pts</strong> ={' '}
              <strong className="font-mono">$1.00</strong> course credit
            </span>
            <span>
              Min redemption:{' '}
              <strong className="font-mono">{formatMoney(minRedeemDollarValue)}</strong>
            </span>
            <span>
              Daily check-in:{' '}
              <strong className="font-mono">
                +{Math.max(0, Math.round(Number(settingsForm.dailyCheckInPoints) || 0))} pts/day
              </strong>
            </span>
            <span>
              Order credit cap:{' '}
              <strong className="font-mono">
                {Math.min(100, Math.max(1, Number(settingsForm.maxRewardCreditPercentPerOrder) || 0))}%
              </strong>
            </span>
          </div>

          {/* Dynamic Daily Study-Hour Milestones Editor */}
          <div className="border-t border-surface-border pt-6 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h4 className="text-sm font-bold text-dark-900 flex items-center gap-2">
                  <HiOutlineClock className="w-4 h-4 text-gold-600" />
                  <span>Daily Study-Hour Milestones Editor</span>
                </h4>
                <p className="text-xs text-dark-500 mt-0.5">
                  Reward learners for focused study time each day. Each milestone can be claimed once per calendar day.
                </p>
              </div>
              <button
                type="button"
                onClick={handleAddMilestone}
                className="btn-outline text-xs py-2 px-3.5 shrink-0"
              >
                <HiOutlinePlus className="w-4 h-4 text-primary-600" />
                <span>Add Milestone</span>
              </button>
            </div>

            {settingsForm.dailyMilestones.length === 0 ? (
              <div className="rounded-xl border border-dashed border-surface-border bg-surface-canvas/60 p-8 text-center">
                <HiOutlineClock className="w-8 h-8 text-dark-400 mx-auto mb-2" />
                <p className="text-sm font-semibold text-dark-700">No daily study milestones configured</p>
                <p className="text-xs text-dark-500 mt-1">
                  Add a milestone to encourage students to reach daily study-hour targets for bonus points.
                </p>
                <button
                  type="button"
                  onClick={handleAddMilestone}
                  className="btn-outline text-xs py-2 px-4 mt-4"
                >
                  <HiOutlinePlus className="w-4 h-4" />
                  <span>Add First Milestone</span>
                </button>
              </div>
            ) : (
              <div className="space-y-3">
                {settingsForm.dailyMilestones.map((m, idx) => (
                  <div
                    key={m.id}
                    className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end p-4 rounded-xl border border-surface-border bg-surface-canvas/40"
                  >
                    <div className="md:col-span-1 flex md:justify-center items-center h-9">
                      <span className="inline-flex items-center justify-center w-7 h-7 rounded-full bg-gold-100 text-gold-800 font-mono text-xs font-bold">
                        #{idx + 1}
                      </span>
                    </div>

                    <div className="md:col-span-2">
                      <label className="block text-[11px] font-bold uppercase tracking-wide text-dark-600 mb-1">
                        Hours
                      </label>
                      <input
                        type="number"
                        min="0.25"
                        step="0.25"
                        value={m.hours}
                        onChange={(e) => handleUpdateMilestone(m.id, 'hours', e.target.value)}
                        className="input-field font-mono text-sm"
                        placeholder="1"
                      />
                    </div>

                    <div className="md:col-span-3">
                      <label className="block text-[11px] font-bold uppercase tracking-wide text-dark-600 mb-1">
                        Reward Points
                      </label>
                      <input
                        type="number"
                        min="1"
                        step="1"
                        value={m.points}
                        onChange={(e) => handleUpdateMilestone(m.id, 'points', e.target.value)}
                        className="input-field font-mono text-sm"
                        placeholder="20"
                      />
                    </div>

                    <div className="md:col-span-5">
                      <label className="block text-[11px] font-bold uppercase tracking-wide text-dark-600 mb-1">
                        Label
                      </label>
                      <input
                        type="text"
                        value={m.label}
                        onChange={(e) => handleUpdateMilestone(m.id, 'label', e.target.value)}
                        className="input-field text-sm"
                        placeholder="e.g., Focused Scholar"
                      />
                    </div>

                    <div className="md:col-span-1 flex md:justify-end">
                      <button
                        type="button"
                        onClick={() => handleDeleteMilestone(m.id)}
                        title="Remove milestone"
                        aria-label={`Remove milestone ${idx + 1}`}
                        className="p-2.5 rounded-lg border border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100 transition-colors"
                      >
                        <HiOutlineTrash className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Live Preview Summary */}
            <div className="rounded-xl border border-gold-200 bg-gold-50/50 p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-bold uppercase tracking-wider text-gold-800 flex items-center gap-1.5">
                  <HiOutlineSparkles className="w-4 h-4" />
                  Live Daily Milestone Preview
                </span>
                <span className="text-xs font-semibold text-gold-800">
                  Max daily earn:{' '}
                  <strong className="font-mono">{formatNumber(totalDailyMilestonePoints)} pts</strong>{' '}
                  ({formatMoney(totalDailyMilestonePoints / safePointsPerDollar)} credit value)
                </span>
              </div>

              {sortedMilestonePreview.length > 0 ? (
                <div className="flex flex-wrap gap-2">
                  {sortedMilestonePreview.map((m) => (
                    <div
                      key={m.id}
                      className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-white border border-gold-200 text-xs shadow-sm"
                    >
                      <span className="font-mono font-bold text-primary-700">
                        {Number(m.hours)}h
                      </span>
                      <span className="text-dark-300">→</span>
                      <span className="font-mono font-bold text-gold-700">
                        +{formatNumber(m.points)} pts
                      </span>
                      <span className="text-dark-600 truncate max-w-[180px]">
                        ({m.label || 'Untitled'})
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-gold-700/80">
                  Add valid milestones with hours and reward points above to preview the daily progression track.
                </p>
              )}
            </div>
          </div>
        </div>

        {/* Save Action Bar */}
        <div className="px-6 py-4 bg-surface-canvas/70 border-t border-surface-border flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs text-dark-500">
            {isDirty
              ? 'You have unsaved rule changes. Save to publish them across student wallets and checkout.'
              : 'All reward rules and daily milestones are synced with the backend.'}
          </p>
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={handleResetSettings}
              disabled={!isDirty || savingSettings}
              className="btn-outline text-xs py-2.5 px-4"
            >
              Reset
            </button>
            <button
              type="submit"
              disabled={savingSettings}
              className="btn-primary text-xs py-2.5 px-5"
            >
              {savingSettings ? (
                <>
                  <HiOutlineRefresh className="w-4 h-4 animate-spin" />
                  <span>Saving...</span>
                </>
              ) : (
                <>
                  <HiOutlineSave className="w-4 h-4" />
                  <span>Save Reward Rules</span>
                </>
              )}
            </button>
          </div>
        </div>
      </form>

      {/* Student Balances & Manual Adjustment Card */}
      <div className="bg-white rounded-2xl border border-surface-border shadow-card overflow-hidden">
        <div className="px-6 py-4 border-b border-surface-border flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-bold text-dark-900 flex items-center gap-2">
              <HiOutlineUsers className="w-5 h-5 text-primary-600" />
              <span>Student Balances &amp; Manual Adjustment</span>
              <span className="px-2 py-0.5 rounded-full bg-surface-sand text-dark-700 text-[11px] font-mono font-bold">
                {filteredStudents.length}
              </span>
            </h3>
            <p className="text-xs text-dark-500 mt-0.5">
              Search any learner to inspect available points, lifetime earnings, and course-only credit, or apply an audited adjustment.
            </p>
          </div>

          <div className="relative w-full sm:w-72">
            <HiOutlineSearch className="w-4 h-4 text-dark-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={studentSearch}
              onChange={(e) => setStudentSearch(e.target.value)}
              placeholder="Search student name or email..."
              className="input-field pl-9 text-xs py-2"
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-surface-border text-sm">
            <thead className="bg-surface-canvas/70">
              <tr>
                <th className="px-6 py-3 text-left text-[11px] font-bold uppercase tracking-wider text-dark-500">
                  Student Name
                </th>
                <th className="px-6 py-3 text-left text-[11px] font-bold uppercase tracking-wider text-dark-500">
                  Email
                </th>
                <th className="px-6 py-3 text-right text-[11px] font-bold uppercase tracking-wider text-dark-500">
                  Available Points
                </th>
                <th className="px-6 py-3 text-right text-[11px] font-bold uppercase tracking-wider text-dark-500">
                  Lifetime Points
                </th>
                <th className="px-6 py-3 text-right text-[11px] font-bold uppercase tracking-wider text-dark-500">
                  Course-Only Credit ($)
                </th>
                <th className="px-6 py-3 text-right text-[11px] font-bold uppercase tracking-wider text-dark-500">
                  Action
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-surface-border bg-white">
              {filteredStudents.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-6 py-10 text-center text-xs text-dark-500">
                    {studentSearch.trim()
                      ? `No students match "${studentSearch.trim()}".`
                      : 'No student reward accounts found yet.'}
                  </td>
                </tr>
              ) : (
                filteredStudents.map((s) => (
                  <tr
                    key={s._id}
                    className="hover:bg-surface-canvas/50 transition-colors"
                  >
                    <td className="px-6 py-3.5 whitespace-nowrap">
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-full bg-primary-100 text-primary-800 flex items-center justify-center text-xs font-bold shrink-0">
                          {getInitials(s)}
                        </div>
                        <span className="font-semibold text-dark-900">
                          {getStudentName(s)}
                        </span>
                      </div>
                    </td>
                    <td className="px-6 py-3.5 whitespace-nowrap text-xs text-dark-600">
                      {s.email || '—'}
                    </td>
                    <td className="px-6 py-3.5 whitespace-nowrap text-right font-mono font-bold text-primary-700">
                      {formatNumber(s.rewardPoints)}
                    </td>
                    <td className="px-6 py-3.5 whitespace-nowrap text-right font-mono text-dark-600">
                      {formatNumber(s.lifetimeRewardPoints)}
                    </td>
                    <td className="px-6 py-3.5 whitespace-nowrap text-right font-mono font-bold text-secondary-700">
                      {formatMoney(s.rewardCreditBalance)}
                    </td>
                    <td className="px-6 py-3.5 whitespace-nowrap text-right">
                      <button
                        type="button"
                        onClick={() => openAdjustModal(s)}
                        className="btn-outline text-xs py-1.5 px-3"
                      >
                        <HiOutlineAdjustments className="w-3.5 h-3.5 text-primary-600" />
                        <span>Adjust</span>
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Reward Transactions Ledger Card */}
      <div className="bg-white rounded-2xl border border-surface-border shadow-card overflow-hidden">
        <div className="px-6 py-4 border-b border-surface-border flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-bold text-dark-900 flex items-center gap-2">
              <HiOutlineClipboardList className="w-5 h-5 text-primary-600" />
              <span>Reward Transactions Ledger</span>
              <span className="px-2 py-0.5 rounded-full bg-surface-sand text-dark-700 text-[11px] font-mono font-bold">
                {filteredTransactions.length}
              </span>
            </h3>
            <p className="text-xs text-dark-500 mt-0.5">
              Immutable audit trail of every point award, milestone claim, redemption, credit spend, refund, clawback, and admin adjustment.
            </p>
          </div>

          <div className="w-full sm:w-64">
            <label htmlFor="txTypeFilter" className="sr-only">
              Filter by transaction type
            </label>
            <select
              id="txTypeFilter"
              value={txTypeFilter}
              onChange={(e) => setTxTypeFilter(e.target.value)}
              className="input-field text-xs py-2"
            >
              {TRANSACTION_TYPE_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-surface-border text-sm">
            <thead className="bg-surface-canvas/70">
              <tr>
                <th className="px-5 py-3 text-left text-[11px] font-bold uppercase tracking-wider text-dark-500">
                  Date
                </th>
                <th className="px-5 py-3 text-left text-[11px] font-bold uppercase tracking-wider text-dark-500">
                  User
                </th>
                <th className="px-5 py-3 text-left text-[11px] font-bold uppercase tracking-wider text-dark-500">
                  Type
                </th>
                <th className="px-5 py-3 text-right text-[11px] font-bold uppercase tracking-wider text-dark-500">
                  Points Delta
                </th>
                <th className="px-5 py-3 text-right text-[11px] font-bold uppercase tracking-wider text-dark-500">
                  Credit Delta
                </th>
                <th className="px-5 py-3 text-right text-[11px] font-bold uppercase tracking-wider text-dark-500">
                  Balances After
                </th>
                <th className="px-5 py-3 text-left text-[11px] font-bold uppercase tracking-wider text-dark-500">
                  Description
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-surface-border bg-white">
              {filteredTransactions.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-6 py-10 text-center text-xs text-dark-500">
                    {txTypeFilter === 'all'
                      ? 'No reward transactions recorded yet.'
                      : `No transactions found for type "${txTypeFilter}".`}
                  </td>
                </tr>
              ) : (
                filteredTransactions.map((tx) => {
                  const meta = TX_TYPE_META[tx.type] || {
                    label: tx.type || 'Unknown',
                    className: 'bg-dark-100 text-dark-700 border-dark-200',
                  };
                  const pDelta = Number(tx.pointsDelta || 0);
                  const cDelta = Number(tx.creditDelta || 0);

                  return (
                    <tr
                      key={tx._id}
                      className="hover:bg-surface-canvas/50 transition-colors"
                    >
                      <td className="px-5 py-3.5 whitespace-nowrap text-xs text-dark-600 font-mono">
                        {formatDateTime(tx.createdAt)}
                      </td>
                      <td className="px-5 py-3.5 whitespace-nowrap">
                        <div className="text-xs font-semibold text-dark-900">
                          {getStudentName(tx.user)}
                        </div>
                        {tx.user?.email && (
                          <div className="text-[11px] text-dark-500">{tx.user.email}</div>
                        )}
                      </td>
                      <td className="px-5 py-3.5 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-bold border ${meta.className}`}
                        >
                          {meta.label}
                        </span>
                      </td>
                      <td
                        className={`px-5 py-3.5 whitespace-nowrap text-right text-xs font-mono font-bold ${
                          pDelta > 0
                            ? 'text-secondary-700'
                            : pDelta < 0
                            ? 'text-rose-700'
                            : 'text-dark-400'
                        }`}
                      >
                        {formatSignedPoints(pDelta)}
                      </td>
                      <td
                        className={`px-5 py-3.5 whitespace-nowrap text-right text-xs font-mono font-bold ${
                          cDelta > 0
                            ? 'text-secondary-700'
                            : cDelta < 0
                            ? 'text-rose-700'
                            : 'text-dark-400'
                        }`}
                      >
                        {formatSignedMoney(cDelta)}
                      </td>
                      <td className="px-5 py-3.5 whitespace-nowrap text-right">
                        <div className="text-xs font-mono font-semibold text-dark-800">
                          {formatNumber(tx.pointsBalanceAfter)} pts
                        </div>
                        <div className="text-[11px] font-mono text-secondary-700">
                          {formatMoney(tx.creditBalanceAfter)}
                        </div>
                      </td>
                      <td className="px-5 py-3.5 text-xs text-dark-700 max-w-xs">
                        <div>{tx.description || '—'}</div>
                        {tx.course?.title && (
                          <div className="text-[11px] text-primary-700 font-medium mt-0.5 truncate">
                            Course: {tx.course.title}
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Manual Adjustment Modal */}
      <Modal
        isOpen={adjustModal.open}
        onClose={closeAdjustModal}
        title="Manual Reward & Credit Adjustment"
        maxWidth="max-w-lg"
      >
        {adjustModal.student && (
          <form onSubmit={handleSubmitAdjustment} className="space-y-3.5">
            {/* Student Summary */}
            <div className="rounded-xl border border-surface-border bg-surface-canvas p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-primary-100 text-primary-800 flex items-center justify-center text-sm font-bold shrink-0">
                  {getInitials(adjustModal.student)}
                </div>
                <div>
                  <p className="text-sm font-bold text-dark-900">
                    {getStudentName(adjustModal.student)}
                  </p>
                  <p className="text-xs text-dark-500">{adjustModal.student.email}</p>
                </div>
              </div>

              <div className="text-left sm:text-right">
                <p className="text-xs font-mono font-bold text-primary-700">
                  {formatNumber(adjustModal.student.rewardPoints)} pts
                </p>
                <p className="text-xs font-mono font-bold text-secondary-700">
                  {formatMoney(adjustModal.student.rewardCreditBalance)} credit
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="adjustPointsDelta"
                  className="block text-xs font-bold text-dark-800 mb-1.5"
                >
                  Points Delta (+/-)
                </label>
                <input
                  id="adjustPointsDelta"
                  type="number"
                  step="1"
                  value={adjustModal.pointsDelta}
                  onChange={(e) =>
                    setAdjustModal((prev) => ({ ...prev, pointsDelta: e.target.value }))
                  }
                  className="input-field font-mono text-sm"
                  placeholder="e.g., 100 or -50"
                />
                <p className="text-[11px] text-dark-500 mt-1">
                  Positive adds points; negative deducts.
                </p>
              </div>

              <div>
                <label
                  htmlFor="adjustCreditDelta"
                  className="block text-xs font-bold text-dark-800 mb-1.5"
                >
                  Course Credit Delta ($ +/-)
                </label>
                <input
                  id="adjustCreditDelta"
                  type="number"
                  step="0.01"
                  value={adjustModal.creditDelta}
                  onChange={(e) =>
                    setAdjustModal((prev) => ({ ...prev, creditDelta: e.target.value }))
                  }
                  className="input-field font-mono text-sm"
                  placeholder="e.g., 5.00 or -2.50"
                />
                <p className="text-[11px] text-dark-500 mt-1">
                  Non-withdrawable course-only credit.
                </p>
              </div>
            </div>

            {/* Projected Balance Preview */}
            <div
              className={`rounded-xl border p-3.5 text-xs space-y-1.5 ${
                projectedPoints < 0 || projectedCredit < -0.0001
                  ? 'border-rose-200 bg-rose-50 text-rose-800'
                  : 'border-primary-100 bg-primary-50/50 text-primary-900'
              }`}
            >
              <p className="font-bold uppercase tracking-wider text-[10px]">
                Projected Resulting Balances
              </p>
              <div className="flex flex-wrap justify-between gap-2 font-mono">
                <span>
                  Points: {formatNumber(adjustModal.student.rewardPoints)} →{' '}
                  <strong className={projectedPoints < 0 ? 'text-rose-700' : ''}>
                    {formatNumber(projectedPoints)} pts
                  </strong>
                </span>
                <span>
                  Credit: {formatMoney(adjustModal.student.rewardCreditBalance)} →{' '}
                  <strong className={projectedCredit < -0.0001 ? 'text-rose-700' : ''}>
                    {formatMoney(projectedCredit)}
                  </strong>
                </span>
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between gap-2 mb-1.5">
                <label
                  htmlFor="adjustReason"
                  className="block text-xs font-bold text-dark-800"
                >
                  Reason <span className="text-accent-600">*</span>
                </label>
                <AIWriterButton
                  size="xs"
                  value={adjustModal.reason}
                  onChange={(text) => setAdjustModal((prev) => ({ ...prev, reason: text }))}
                  fieldType="reward_adjustment_reason"
                  fieldLabel="Adjustment Reason"
                  context={{
                    studentName: getStudentName(adjustModal.student),
                    pointsDelta: adjustModal.pointsDelta,
                    creditDelta: adjustModal.creditDelta,
                  }}
                  placeholder="e.g. bonus for hackathon winner..."
                />
              </div>
              <textarea
                id="adjustReason"
                rows={2}
                required
                value={adjustModal.reason}
                onChange={(e) =>
                  setAdjustModal((prev) => ({ ...prev, reason: e.target.value }))
                }
                placeholder="Explain the reason for this manual balance adjustment (recorded in the reward ledger)..."
                className="input-field text-sm resize-none"
              />
            </div>

            <div className="flex justify-end gap-2.5 pt-2 border-t border-surface-border">
              <button
                type="button"
                onClick={closeAdjustModal}
                disabled={adjustModal.submitting}
                className="btn-outline text-xs py-2 px-4"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={adjustModal.submitting}
                className="btn-primary text-xs py-2 px-5"
              >
                {adjustModal.submitting ? (
                  <>
                    <HiOutlineRefresh className="w-4 h-4 animate-spin" />
                    <span>Applying...</span>
                  </>
                ) : (
                  <>
                    <HiOutlineCheckCircle className="w-4 h-4" />
                    <span>Apply Adjustment</span>
                  </>
                )}
              </button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
};

export default AdminRewardsManager;
