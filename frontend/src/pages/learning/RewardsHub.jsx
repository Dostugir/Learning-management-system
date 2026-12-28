/**
 * ============================================================
 * SmartLearn Academy - Student Reward Points & Credits Hub
 * ============================================================
 *
 * Features:
 * - Overview KPIs: Available Points, Course-Only Dollars, Today's Study Time, Lifetime Points
 * - Daily Study-Hour Milestones Tracker with live progress bars
 * - Interactive Points -> Course-Only Dollars redemption converter
 * - Live "How to Earn" breakdown synced with admin policy
 * - Points & Credits Transaction History ledger
 */

import React, { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import API from '../../api/axios';
import { useAuth } from '../../context/AuthContext';
import StatCard from '../../components/common/StatCard';
import LoadingSpinner from '../../components/common/LoadingSpinner';
import toast from 'react-hot-toast';
import {
  HiOutlineGift,
  HiOutlineCurrencyDollar,
  HiOutlineClock,
  HiOutlineTrendingUp,
  HiOutlineCheckCircle,
  HiOutlineSparkles,
  HiOutlineInformationCircle,
  HiOutlineArrowRight,
  HiOutlineShoppingBag,
  HiOutlineLightningBolt,
  HiOutlineExclamationCircle,
} from 'react-icons/hi';

const formatDuration = (totalSeconds = 0) => {
  const safe = Math.max(0, Math.floor(Number(totalSeconds) || 0));
  const hours = Math.floor(safe / 3600);
  const minutes = Math.floor((safe % 3600) / 60);
  if (hours > 0) {
    return `${hours}h ${minutes}m`;
  }
  return `${minutes}m`;
};

const formatRemaining = (remainingSeconds = 0) => {
  const safe = Math.max(0, Math.ceil(Number(remainingSeconds) || 0));
  if (safe === 0) return 'Done';
  const hours = Math.floor(safe / 3600);
  const minutes = Math.ceil((safe % 3600) / 60);
  if (hours > 0) {
    const adjustedMin = minutes === 60 ? 0 : minutes;
    const adjustedHr = minutes === 60 ? hours + 1 : hours;
    return adjustedMin > 0 ? `${adjustedHr}h ${adjustedMin}m left` : `${adjustedHr}h left`;
  }
  return `${Math.max(1, minutes)}m left`;
};

const normalizeMilestone = (m, idx) => {
  const hours = Number(m?.hours ?? m?.targetHours ?? m?.requiredHours ?? idx + 1);
  const points = Number(m?.points ?? m?.rewardPoints ?? m?.bonusPoints ?? 0);
  const id = m?.id ?? m?.key ?? `${hours}h`;
  const label = m?.label || `${hours} ${hours === 1 ? 'Hour' : 'Hours'} Daily Study`;
  return { id, hours, points, label };
};

const isMilestoneClaimed = (milestone, claimedList = []) => {
  if (!Array.isArray(claimedList)) return false;
  return claimedList.some((c) => {
    if (c === null || c === undefined) return false;
    if (typeof c === 'object') {
      return (
        c.id === milestone.id ||
        c.key === milestone.id ||
        Number(c.hours) === milestone.hours
      );
    }
    return (
      String(c) === String(milestone.id) ||
      String(c) === String(milestone.hours) ||
      Number(c) === milestone.hours
    );
  });
};

const getTxBadge = (type = '') => {
  const normalized = String(type).toLowerCase();
  if (normalized.includes('redeem')) {
    return { label: 'Redemption', className: 'bg-gold-50 text-gold-700 border-gold-200' };
  }
  if (normalized.includes('checkin') || normalized.includes('check_in') || normalized.includes('check-in')) {
    return { label: 'Daily Check-In', className: 'bg-amber-50 text-amber-800 border-amber-200' };
  }
  if (normalized.includes('study') || normalized.includes('milestone')) {
    return { label: 'Study Milestone', className: 'bg-primary-50 text-primary-700 border-primary-200' };
  }
  if (normalized.includes('purchase') || normalized.includes('bonus') || normalized.includes('order')) {
    return { label: 'Purchase Bonus', className: 'bg-secondary-50 text-secondary-700 border-secondary-200' };
  }
  if (normalized.includes('spend') || normalized.includes('credit_used') || normalized.includes('checkout')) {
    return { label: 'Course Checkout', className: 'bg-accent-50 text-accent-700 border-accent-200' };
  }
  if (normalized.includes('refund') || normalized.includes('restore')) {
    return { label: 'Credit Restored', className: 'bg-secondary-50 text-secondary-700 border-secondary-200' };
  }
  if (normalized.includes('admin') || normalized.includes('adjust')) {
    return { label: 'Adjustment', className: 'bg-surface-sand text-dark-700 border-surface-border' };
  }
  return {
    label: type ? String(type).replace(/_/g, ' ') : 'Activity',
    className: 'bg-surface-sand text-dark-700 border-surface-border',
  };
};

const RewardsHub = () => {
  const { refreshUser } = useAuth();

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [data, setData] = useState(null);
  const [pointsInput, setPointsInput] = useState('');
  const [redeeming, setRedeeming] = useState(false);
  const [claimingCheckIn, setClaimingCheckIn] = useState(false);

  const fetchRewards = useCallback(async ({ silent = false } = {}) => {
    try {
      if (!silent) setLoading(true);
      setError('');
      const res = await API.get('/rewards/me');
      setData(res.data);
    } catch (err) {
      const msg = err.response?.data?.message || 'Unable to load your rewards wallet right now.';
      setError(msg);
      if (!silent) toast.error(msg);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchRewards();
  }, [fetchRewards]);

  useEffect(() => {
    const onRewardsUpdated = () => fetchRewards({ silent: true });
    window.addEventListener('smartlearn:rewards-updated', onRewardsUpdated);
    return () => window.removeEventListener('smartlearn:rewards-updated', onRewardsUpdated);
  }, [fetchRewards]);

  if (loading) return <LoadingSpinner text="Loading your rewards hub..." />;

  const rewardPoints = Math.max(0, Number(data?.rewardPoints || 0));
  const lifetimeRewardPoints = Math.max(0, Number(data?.lifetimeRewardPoints || 0));
  const rewardCreditBalance = Math.max(0, Number(data?.rewardCreditBalance || 0));
  const studyLog = data?.studyLog || {
    studyDate: '',
    secondsStudied: 0,
    hoursStudied: 0,
    milestonesClaimed: [],
  };
  const secondsStudied = Math.max(
    0,
    Number(studyLog.secondsStudied ?? (studyLog.hoursStudied ? studyLog.hoursStudied * 3600 : 0))
  );
  const settings = data?.settings || {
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
  const checkIn = data?.checkIn || {
    checkedInToday: false,
    streak: 0,
    points: Math.max(0, Number(settings.dailyCheckInPoints ?? 1)),
    enabled: Boolean(settings.enabled !== false && Number(settings.dailyCheckInPoints ?? 1) > 0),
  };
  const transactions = Array.isArray(data?.transactions) ? data.transactions : [];

  const pointsPerDollar = Math.max(1, Number(settings.pointsPerDollar || 100));
  const minRedeemPoints = Math.max(1, Number(settings.minRedeemPoints || 100));
  const milestones = Array.isArray(settings.dailyMilestones)
    ? settings.dailyMilestones.map(normalizeMilestone).sort((a, b) => a.hours - b.hours)
    : [];

  const programEnabled = settings.enabled !== false;
  const redemptionAllowed = programEnabled && settings.allowRedemption !== false;
  const canRedeemAtAll = redemptionAllowed && rewardPoints >= minRedeemPoints;

  const parsedInput = Math.floor(Number(pointsInput) || 0);
  const isValidRedeemAmount =
    canRedeemAtAll && parsedInput >= minRedeemPoints && parsedInput <= rewardPoints;
  const dollarOutput = parsedInput > 0 ? parsedInput / pointsPerDollar : 0;

  const handlePreset = (amount) => {
    const clamped = Math.max(0, Math.min(rewardPoints, Math.floor(amount)));
    setPointsInput(clamped > 0 ? String(clamped) : '');
  };

  const handleRedeem = async (e) => {
    e.preventDefault();
    if (!isValidRedeemAmount || redeeming) return;
    try {
      setRedeeming(true);
      const res = await API.post('/rewards/redeem', { points: parsedInput });
      toast.success(
        res.data?.message ||
          `Redeemed ${parsedInput.toLocaleString()} pts for $${Number(
            res.data?.dollarsCredited ?? dollarOutput
          ).toFixed(2)} course credit!`
      );
      setPointsInput('');
      await Promise.all([fetchRewards({ silent: true }), refreshUser?.()]);
      window.dispatchEvent(new CustomEvent('smartlearn:rewards-updated'));
    } catch (err) {
      toast.error(err.response?.data?.message || 'Could not redeem reward points.');
    } finally {
      setRedeeming(false);
    }
  };

  const handleDailyCheckIn = async () => {
    if (claimingCheckIn || checkIn.checkedInToday || !checkIn.enabled) return;
    try {
      setClaimingCheckIn(true);
      const res = await API.post('/rewards/check-in');
      toast.success(
        res.data?.message ||
          `Daily check-in claimed! +${checkIn.points} ${checkIn.points === 1 ? 'pt' : 'pts'}`
      );
      await Promise.all([fetchRewards({ silent: true }), refreshUser?.()]);
      window.dispatchEvent(new CustomEvent('smartlearn:rewards-updated', { detail: res.data }));
    } catch (err) {
      toast.error(err.response?.data?.message || 'Could not claim daily check-in.');
    } finally {
      setClaimingCheckIn(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      {/* Institutional Hero Header */}
      <div className="bg-primary-900 rounded-2xl p-7 sm:p-9 text-white shadow-card border border-primary-800 flex flex-col lg:flex-row justify-between items-start lg:items-center gap-6">
        <div className="space-y-2.5 max-w-2xl">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded bg-white/10 text-gold-300 text-[11px] font-bold uppercase tracking-wider">
            <HiOutlineGift className="w-3.5 h-3.5" />
            Student Rewards Program
          </span>
          <h1 className="font-display text-3xl sm:text-4xl font-semibold">
            Reward Points &amp; Course Credit Hub
          </h1>
          <p className="text-slate-300 text-sm leading-relaxed">
            Earn points every day you study and on every verified course purchase. Convert your
            points into course-only dollars that apply directly at checkout—on their own or merged
            with real money.
          </p>
        </div>

        <div className="flex flex-wrap gap-3">
          <Link
            to="/courses"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-accent-600 hover:bg-accent-700 text-white font-bold text-xs shadow-sm transition"
          >
            <HiOutlineShoppingBag className="w-4 h-4" />
            <span>Spend Credits on Courses</span>
          </Link>
          <Link
            to="/my-courses"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-white/10 hover:bg-white/15 border border-white/20 text-white font-bold text-xs transition"
          >
            <span>Resume Studying</span>
            <HiOutlineArrowRight className="w-4 h-4" />
          </Link>
        </div>
      </div>

      {/* Error State Banner */}
      {error && (
        <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 flex flex-wrap items-center justify-between gap-3 text-sm">
          <div className="flex items-center gap-2 font-semibold">
            <HiOutlineExclamationCircle className="w-5 h-5 flex-shrink-0" />
            <span>{error}</span>
          </div>
          <button
            type="button"
            onClick={() => fetchRewards()}
            className="px-3.5 py-1.5 rounded-lg bg-rose-700 text-white text-xs font-bold hover:bg-rose-800 transition"
          >
            Retry
          </button>
        </div>
      )}

      {/* Program Disabled Notice */}
      {!programEnabled && (
        <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 flex items-start gap-3 text-sm">
          <HiOutlineInformationCircle className="w-5 h-5 text-amber-600 flex-shrink-0 mt-0.5" />
          <div>
            <p className="font-bold">Reward Program Temporarily Paused</p>
            <p className="text-xs text-amber-800 mt-0.5">
              Earning new points and redemptions are currently disabled by the administrator. Your
              existing balance remains safely stored.
            </p>
          </div>
        </div>
      )}

      {/* 4 KPI Stat Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        <StatCard
          title="Available Reward Points"
          value={`${rewardPoints.toLocaleString()} pts`}
          icon={HiOutlineGift}
          color="gold"
          subtitle={`Rate: ${pointsPerDollar.toLocaleString()} pts = $1.00`}
        />
        <StatCard
          title="Course-Only Reward Dollars"
          value={`$${rewardCreditBalance.toFixed(2)}`}
          icon={HiOutlineCurrencyDollar}
          color="emerald"
          subtitle="Usable exclusively on courses"
        />
        <StatCard
          title="Today's Study Time"
          value={formatDuration(secondsStudied)}
          icon={HiOutlineClock}
          color="teal"
          subtitle={studyLog.studyDate ? `Logged for ${studyLog.studyDate}` : 'Tracked in classroom'}
        />
        <StatCard
          title="Lifetime Points Earned"
          value={`${lifetimeRewardPoints.toLocaleString()} pts`}
          icon={HiOutlineTrendingUp}
          color="accent"
          subtitle="Cumulative rewards earned"
        />
      </div>

      {/* Daily Check-In Banner */}
      <div className="bg-gradient-to-r from-gold-50 via-amber-50 to-white rounded-2xl border border-gold-200 p-5 sm:p-6 shadow-card flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3.5">
          <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-gold-500 to-amber-500 text-white flex items-center justify-center shadow-sm flex-shrink-0">
            <HiOutlineSparkles className="w-6 h-6" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="font-display text-xl font-semibold text-dark-900">
                Daily Check-In Bonus
              </h2>
              <span className="px-2 py-0.5 rounded-full bg-gold-100 border border-gold-300 font-mono text-[11px] font-bold text-gold-800">
                +{checkIn.points} {checkIn.points === 1 ? 'pt' : 'pts'} / day
              </span>
              {checkIn.streak > 0 && (
                <span className="px-2 py-0.5 rounded-full bg-secondary-50 border border-secondary-200 font-mono text-[11px] font-bold text-secondary-700">
                  {checkIn.streak}-day streak
                </span>
              )}
            </div>
            <p className="text-xs text-dark-600 mt-1">
              {!checkIn.enabled
                ? 'Daily check-in rewards are currently disabled by administrator.'
                : checkIn.checkedInToday
                ? 'You already claimed your daily check-in reward today. Come back tomorrow to keep your streak going!'
                : 'Claim your daily check-in point once every day (UTC) and watch your navbar reward badge light up.'}
            </p>
          </div>
        </div>

        {checkIn.enabled &&
          (checkIn.checkedInToday ? (
            <span className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-secondary-600 text-white text-xs font-bold whitespace-nowrap shadow-sm">
              <HiOutlineCheckCircle className="w-4 h-4" />
              Checked In Today ✓
            </span>
          ) : (
            <button
              type="button"
              onClick={handleDailyCheckIn}
              disabled={claimingCheckIn}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-gold-500 to-amber-500 hover:from-gold-600 hover:to-amber-600 text-white text-xs font-bold whitespace-nowrap shadow-sm transition disabled:opacity-60"
            >
              <HiOutlineSparkles className="w-4 h-4" />
              <span>
                {claimingCheckIn
                  ? 'Claiming...'
                  : `Claim Daily Check-In (+${checkIn.points} ${checkIn.points === 1 ? 'pt' : 'pts'})`}
              </span>
            </button>
          ))}
      </div>

      {/* Main Split Grid: Daily Milestones + Redeem Converter */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Daily Study-Hour Milestones Tracker */}
        <div className="lg:col-span-7 bg-white rounded-2xl border border-surface-border p-6 shadow-card space-y-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-primary-600">
                <HiOutlineLightningBolt className="w-3.5 h-3.5" />
                Daily Study Tracker
              </span>
              <h2 className="font-display text-2xl font-semibold text-dark-900 mt-1">
                Study-Hour Milestones
              </h2>
              <p className="text-xs text-dark-500 mt-1">
                Keep your classroom tab active to log study minutes automatically every 60 seconds.
              </p>
            </div>
            <span className="px-3 py-1.5 rounded-lg bg-primary-50 border border-primary-200 font-mono text-xs font-bold text-primary-800">
              Today: {formatDuration(secondsStudied)}
            </span>
          </div>

          {milestones.length > 0 ? (
            <div className="space-y-4">
              {milestones.map((m) => {
                const targetSeconds = Math.max(60, m.hours * 3600);
                const pct = Math.min(100, Math.round((secondsStudied / targetSeconds) * 100));
                const remainingSeconds = Math.max(0, targetSeconds - secondsStudied);
                const claimed = isMilestoneClaimed(m, studyLog.milestonesClaimed);

                return (
                  <div
                    key={m.id}
                    className={`p-4 rounded-xl border transition ${
                      claimed
                        ? 'bg-secondary-50/70 border-secondary-200'
                        : 'bg-surface-canvas border-surface-border'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
                      <div className="flex items-center gap-2.5">
                        <div
                          className={`w-8 h-8 rounded-lg flex items-center justify-center font-mono text-xs font-bold ${
                            claimed
                              ? 'bg-secondary-600 text-white'
                              : 'bg-white border border-surface-border text-primary-700'
                          }`}
                        >
                          {claimed ? <HiOutlineCheckCircle className="w-5 h-5" /> : `${m.hours}h`}
                        </div>
                        <div>
                          <p className="text-sm font-bold text-dark-900">{m.label}</p>
                          <p className="text-[11px] text-dark-500">
                            {claimed
                              ? 'Completed & credited today'
                              : `${formatRemaining(remainingSeconds)} (${pct}% complete)`}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        <span className="px-2.5 py-1 rounded-md bg-gold-50 border border-gold-200 font-mono text-xs font-bold text-gold-700">
                          +{m.points.toLocaleString()} pts
                        </span>
                        {claimed && (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-secondary-600 text-white text-[11px] font-bold">
                            <HiOutlineCheckCircle className="w-3.5 h-3.5" />
                            Claimed ✓
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="w-full h-2.5 rounded-full bg-white border border-surface-border overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all duration-500 ${
                          claimed ? 'bg-secondary-600' : 'bg-primary-600'
                        }`}
                        style={{ width: `${claimed ? 100 : pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="p-8 rounded-xl bg-surface-canvas border border-surface-border text-center text-sm text-dark-500">
              No daily study milestones are configured right now.
            </div>
          )}
        </div>

        {/* Redeem Points -> Course-Only Dollars Card */}
        <div className="lg:col-span-5 bg-white rounded-2xl border border-surface-border p-6 shadow-card flex flex-col justify-between space-y-5">
          <div className="space-y-4">
            <div>
              <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-gold-700">
                <HiOutlineSparkles className="w-3.5 h-3.5 text-gold-500" />
                Instant Conversion
              </span>
              <h2 className="font-display text-2xl font-semibold text-dark-900 mt-1">
                Redeem Points → Course Dollars
              </h2>
            </div>

            {/* Live Exchange Rate Banner */}
            <div className="flex items-center justify-between px-4 py-3 rounded-xl bg-gold-50 border border-gold-200 text-xs">
              <span className="font-semibold text-gold-800">Live Exchange Rate</span>
              <span className="font-mono font-extrabold text-gold-900">
                {pointsPerDollar.toLocaleString()} pts = $1.00
              </span>
            </div>

            <form onSubmit={handleRedeem} className="space-y-4">
              <div>
                <div className="flex justify-between items-center text-xs mb-1.5">
                  <label htmlFor="redeem-points-input" className="font-bold text-dark-700">
                    Points to Redeem
                  </label>
                  <span className="font-mono text-dark-500">
                    Min: {minRedeemPoints.toLocaleString()} • Avail:{' '}
                    {rewardPoints.toLocaleString()}
                  </span>
                </div>
                <input
                  id="redeem-points-input"
                  type="number"
                  min={minRedeemPoints}
                  max={rewardPoints}
                  step="1"
                  value={pointsInput}
                  disabled={!canRedeemAtAll || redeeming}
                  onChange={(e) => setPointsInput(e.target.value)}
                  placeholder={
                    canRedeemAtAll
                      ? `Enter ${minRedeemPoints} - ${rewardPoints}`
                      : `Need ${minRedeemPoints.toLocaleString()} pts minimum`
                  }
                  className="w-full px-3.5 py-2.5 rounded-xl border border-surface-border bg-white font-mono text-sm font-bold text-dark-900 outline-none focus:border-primary-600 focus:ring-2 focus:ring-primary-100 disabled:bg-surface-canvas disabled:text-dark-400"
                />

                {/* Preset Buttons */}
                <div className="grid grid-cols-4 gap-2 mt-2.5">
                  {[
                    { label: 'Min', value: minRedeemPoints },
                    { label: '25%', value: rewardPoints * 0.25 },
                    { label: '50%', value: rewardPoints * 0.5 },
                    { label: 'Max', value: rewardPoints },
                  ].map((preset) => (
                    <button
                      key={preset.label}
                      type="button"
                      disabled={!canRedeemAtAll || redeeming || preset.value < minRedeemPoints}
                      onClick={() => handlePreset(preset.value)}
                      className="py-1.5 rounded-lg border border-surface-border bg-surface-canvas hover:bg-primary-50 hover:border-primary-300 text-xs font-bold text-dark-800 transition disabled:opacity-40 disabled:cursor-not-allowed"
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Live Output Preview */}
              <div className="p-4 rounded-xl bg-secondary-50 border border-secondary-200 flex items-center justify-between">
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-wider text-secondary-700">
                    You Will Receive
                  </p>
                  <p className="text-[11px] text-secondary-800/80">Course-Only Reward Balance</p>
                </div>
                <span className="font-mono text-2xl font-extrabold text-secondary-700">
                  +${dollarOutput.toFixed(2)}
                </span>
              </div>

              {/* Validation Hints */}
              {!programEnabled ? (
                <p className="text-xs font-semibold text-amber-700">
                  Rewards program is currently disabled by administrator.
                </p>
              ) : !redemptionAllowed ? (
                <p className="text-xs font-semibold text-amber-700">
                  Point redemptions are temporarily paused by administrator.
                </p>
              ) : rewardPoints < minRedeemPoints ? (
                <p className="text-xs font-semibold text-dark-600">
                  Earn{' '}
                  <strong className="font-mono text-primary-700">
                    {(minRedeemPoints - rewardPoints).toLocaleString()} more pts
                  </strong>{' '}
                  to unlock your next redemption.
                </p>
              ) : pointsInput && parsedInput < minRedeemPoints ? (
                <p className="text-xs font-semibold text-rose-600">
                  Minimum redemption is {minRedeemPoints.toLocaleString()} points.
                </p>
              ) : parsedInput > rewardPoints ? (
                <p className="text-xs font-semibold text-rose-600">
                  You only have {rewardPoints.toLocaleString()} available points.
                </p>
              ) : null}

              <button
                type="submit"
                disabled={!isValidRedeemAmount || redeeming}
                className="btn-accent w-full py-3 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {redeeming
                  ? 'Converting Points...'
                  : isValidRedeemAmount
                  ? `Redeem ${parsedInput.toLocaleString()} pts for $${dollarOutput.toFixed(2)}`
                  : 'Redeem Points to Course Dollars'}
              </button>
            </form>
          </div>

          {/* Mandatory Course-Only Policy Notice */}
          <div className="p-3.5 rounded-xl bg-surface-canvas border border-surface-border flex items-start gap-2.5 text-xs text-dark-600 leading-relaxed">
            <HiOutlineInformationCircle className="w-4 h-4 text-primary-600 flex-shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold text-dark-800">
                Redeemed dollars can ONLY be used to purchase courses and can be merged with real
                money at checkout.
              </p>
              <p className="text-[11px] text-dark-500 mt-1">
                {settings.allowMergeWithRealMoney === false
                  ? 'Note: Orders must currently be covered 100% by reward dollars to apply credit.'
                  : `Up to ${Number(
                      settings.maxRewardCreditPercentPerOrder ?? 100
                    )}% of each course order can be paid using reward dollars.`}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* How to Earn Guide */}
      <div className="bg-white rounded-2xl border border-surface-border p-6 shadow-card space-y-4">
        <div>
          <span className="text-[11px] font-bold uppercase tracking-wider text-primary-600">
            Ways to Earn
          </span>
          <h2 className="font-display text-2xl font-semibold text-dark-900 mt-0.5">
            How You Earn Reward Points
          </h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="p-5 rounded-xl bg-surface-canvas border border-surface-border space-y-2">
            <div className="w-10 h-10 rounded-xl bg-amber-50 border border-amber-200 text-amber-700 flex items-center justify-center">
              <HiOutlineSparkles className="w-5 h-5" />
            </div>
            <h3 className="text-sm font-bold text-dark-900">Daily Check-In</h3>
            <p className="text-xs text-dark-600 leading-relaxed">
              Sign in and claim{' '}
              <strong className="font-mono text-amber-700">
                +{Number(settings.dailyCheckInPoints ?? 1)}{' '}
                {Number(settings.dailyCheckInPoints ?? 1) === 1 ? 'pt' : 'pts'}
              </strong>{' '}
              every single day right from the account menu or this page.
            </p>
          </div>

          <div className="p-5 rounded-xl bg-surface-canvas border border-surface-border space-y-2">
            <div className="w-10 h-10 rounded-xl bg-secondary-50 border border-secondary-200 text-secondary-700 flex items-center justify-center">
              <HiOutlineCurrencyDollar className="w-5 h-5" />
            </div>
            <h3 className="text-sm font-bold text-dark-900">Earn on Every Dollar Spent</h3>
            <p className="text-xs text-dark-600 leading-relaxed">
              Receive{' '}
              <strong className="font-mono text-secondary-700">
                +{Number(settings.pointsPerDollarSpent || 0)} pts
              </strong>{' '}
              for every <strong>$1.00</strong> of real money you spend on verified courses.
            </p>
          </div>

          <div className="p-5 rounded-xl bg-surface-canvas border border-surface-border space-y-2">
            <div className="w-10 h-10 rounded-xl bg-gold-50 border border-gold-200 text-gold-700 flex items-center justify-center">
              <HiOutlineShoppingBag className="w-5 h-5" />
            </div>
            <h3 className="text-sm font-bold text-dark-900">Course Purchase Bonus</h3>
            <p className="text-xs text-dark-600 leading-relaxed">
              Unlock an extra flat bonus of{' '}
              <strong className="font-mono text-gold-700">
                +{Number(settings.purchaseBonusPoints || 0)} pts
              </strong>{' '}
              on each qualifying verified course checkout.
            </p>
          </div>

          <div className="p-5 rounded-xl bg-surface-canvas border border-surface-border space-y-2">
            <div className="w-10 h-10 rounded-xl bg-primary-50 border border-primary-200 text-primary-700 flex items-center justify-center">
              <HiOutlineClock className="w-5 h-5" />
            </div>
            <h3 className="text-sm font-bold text-dark-900">Daily Study Milestones</h3>
            <p className="text-xs text-dark-600 leading-relaxed">
              {milestones.length > 0 ? (
                <>
                  Hit daily classroom targets:{' '}
                  {milestones.map((m, i) => (
                    <span key={m.id}>
                      {i > 0 ? ', ' : ''}
                      <strong className="font-mono text-primary-700">
                        {m.hours}h (+{m.points} pts)
                      </strong>
                    </span>
                  ))}
                  .
                </>
              ) : (
                'Consistent active study in unlocked lessons earns daily milestone rewards.'
              )}
            </p>
          </div>
        </div>
      </div>

      {/* Points & Credits History Table */}
      <div className="bg-white rounded-2xl border border-surface-border shadow-card overflow-hidden">
        <div className="p-6 border-b border-surface-border flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-2xl font-semibold text-dark-900">
              Points &amp; Credits History
            </h2>
            <p className="text-xs text-dark-500 mt-0.5">
              Complete ledger of earned points, redemptions, and course credit usage.
            </p>
          </div>
          <span className="text-xs font-mono font-bold px-2.5 py-1 rounded bg-surface-canvas border border-surface-border text-dark-600">
            {transactions.length} {transactions.length === 1 ? 'entry' : 'entries'}
          </span>
        </div>

        {transactions.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-surface-canvas border-b border-surface-border text-[11px] font-bold uppercase tracking-wider text-dark-500">
                  <th className="py-3 px-6">Date</th>
                  <th className="py-3 px-4">Type</th>
                  <th className="py-3 px-4">Description</th>
                  <th className="py-3 px-4 text-right">Points</th>
                  <th className="py-3 px-6 text-right">Course Dollars</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-surface-border text-xs">
                {transactions.map((tx, idx) => {
                  const badge = getTxBadge(tx.type || tx.category);
                  const ptsDelta = Number(tx.pointsDelta ?? tx.points ?? 0);
                  const creditDelta = Number(
                    tx.creditDelta ?? tx.dollarDelta ?? tx.dollars ?? tx.creditAmount ?? 0
                  );
                  const timestamp = tx.createdAt || tx.date;

                  return (
                    <tr key={tx._id || tx.id || idx} className="hover:bg-surface-canvas/60 transition">
                      <td className="py-3.5 px-6 font-mono text-dark-500 whitespace-nowrap">
                        {timestamp
                          ? new Date(timestamp).toLocaleString(undefined, {
                              month: 'short',
                              day: 'numeric',
                              year: 'numeric',
                              hour: '2-digit',
                              minute: '2-digit',
                            })
                          : '—'}
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <span
                          className={`inline-block px-2 py-0.5 rounded border text-[10px] font-bold uppercase ${badge.className}`}
                        >
                          {badge.label}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-dark-800 font-medium">
                        {tx.description || tx.note || tx.reason || 'Reward transaction'}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono font-bold whitespace-nowrap">
                        {ptsDelta !== 0 ? (
                          <span className={ptsDelta > 0 ? 'text-secondary-600' : 'text-rose-600'}>
                            {ptsDelta > 0 ? `+${ptsDelta.toLocaleString()}` : ptsDelta.toLocaleString()}{' '}
                            pts
                          </span>
                        ) : (
                          <span className="text-dark-400">—</span>
                        )}
                      </td>
                      <td className="py-3.5 px-6 text-right font-mono font-bold whitespace-nowrap">
                        {creditDelta !== 0 ? (
                          <span className={creditDelta > 0 ? 'text-secondary-600' : 'text-accent-600'}>
                            {creditDelta > 0 ? '+' : '-'}${Math.abs(creditDelta).toFixed(2)}
                          </span>
                        ) : (
                          <span className="text-dark-400">—</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="p-10 text-center space-y-2">
            <HiOutlineGift className="w-8 h-8 text-dark-300 mx-auto" />
            <p className="text-sm font-semibold text-dark-700">No reward activity yet</p>
            <p className="text-xs text-dark-500 max-w-md mx-auto">
              Start studying in any course classroom or enroll in a verified course to begin
              earning reward points and course credits.
            </p>
          </div>
        )}
      </div>
    </div>
  );
};

export default RewardsHub;
