/**
 * ============================================================
 * SmartLearn LMS - Reward Points & Course Credit Service
 * ============================================================
 *
 * Manages:
 *  - Admin-configured reward rules & daily study-hour milestones
 *  - Course-only reward dollar splitting & hybrid real-money checkout
 *  - Idempotent credit reservation / refund restoration
 *  - Purchase point earning & withdrawal clawback protection
 *  - Anti-cheat daily study heartbeat tracking & milestone awards
 *  - Points -> Course-Only Dollars redemption
 *  - Manual Admin point/credit adjustments with full ledger audit
 *
 * @module services/rewardService
 */

const RewardSetting = require('../models/RewardSetting');
const RewardTransaction = require('../models/RewardTransaction');
const StudyDailyLog = require('../models/StudyDailyLog');
const User = require('../models/User');
const { createNotification } = require('../utils/helpers');

const round2 = (value) => Math.round((Number(value) || 0) * 100) / 100;
const toInt = (value) => Math.round(Number(value) || 0);

const DEFAULT_MILESTONES = [
  { id: 'm_30m', hours: 0.5, points: 15, label: '30m Study Warm-Up' },
  { id: 'm_1h', hours: 1, points: 35, label: '1 Hour Focus Goal' },
  { id: 'm_2h', hours: 2, points: 80, label: '2 Hours Deep Study' },
  { id: 'm_4h', hours: 4, points: 180, label: '4 Hours Scholar Marathon' },
];

const DEFAULT_REWARD_SETTINGS = {
  settingKey: 'global',
  enabled: true,
  allowRedemption: true,
  allowMergeWithRealMoney: true,
  pointsPerDollarSpent: 10,
  purchaseBonusPoints: 50,
  dailyCheckInPoints: 1,
  pointsPerDollar: 100,
  minRedeemPoints: 100,
  maxRewardCreditPercentPerOrder: 100,
  dailyMilestones: DEFAULT_MILESTONES,
};

let rewardSettingsCache = null;
let rewardSettingsCacheAt = 0;
const CACHE_TTL_MS = 15000;

const invalidateRewardSettingsCache = () => {
  rewardSettingsCache = null;
  rewardSettingsCacheAt = 0;
};

/** Format UTC date key (`YYYY-MM-DD`). */
const getUtcDateKey = (date = new Date()) => date.toISOString().slice(0, 10);

/** Validate and normalize Admin-configured daily study milestones. */
const normalizeMilestones = (rawList) => {
  if (!Array.isArray(rawList)) return [...DEFAULT_MILESTONES];
  const seen = new Set();
  const normalized = [];

  for (let i = 0; i < rawList.length; i += 1) {
    const item = rawList[i];
    if (!item || typeof item !== 'object') continue;
    const hours = round2(Number(item.hours));
    const points = toInt(item.points);
    if (!Number.isFinite(hours) || hours <= 0 || hours > 24) continue;
    if (!Number.isFinite(points) || points <= 0 || points > 100000) continue;

    const rawId = String(item.id || `m_${String(hours).replace('.', '_')}h_${i}`)
      .trim()
      .replace(/[^a-zA-Z0-9_-]/g, '')
      .slice(0, 40);
    const id = seen.has(rawId) || !rawId ? `m_${i + 1}_${Date.now().toString(36)}` : rawId;
    seen.add(id);

    const label = String(item.label || `${hours}h Study Goal`).trim().slice(0, 80);
    normalized.push({ id, hours, points, label });
  }

  return normalized.sort((a, b) => a.hours - b.hours).slice(0, 12);
};

/** Normalize singleton settings document into a clean plain object. */
const normalizeSettingsDoc = (doc) => ({
  settingKey: 'global',
  enabled: doc?.enabled !== undefined ? Boolean(doc.enabled) : DEFAULT_REWARD_SETTINGS.enabled,
  allowRedemption:
    doc?.allowRedemption !== undefined
      ? Boolean(doc.allowRedemption)
      : DEFAULT_REWARD_SETTINGS.allowRedemption,
  allowMergeWithRealMoney:
    doc?.allowMergeWithRealMoney !== undefined
      ? Boolean(doc.allowMergeWithRealMoney)
      : DEFAULT_REWARD_SETTINGS.allowMergeWithRealMoney,
  pointsPerDollarSpent: Math.max(
    0,
    round2(doc?.pointsPerDollarSpent ?? DEFAULT_REWARD_SETTINGS.pointsPerDollarSpent)
  ),
  purchaseBonusPoints: Math.max(
    0,
    toInt(doc?.purchaseBonusPoints ?? DEFAULT_REWARD_SETTINGS.purchaseBonusPoints)
  ),
  dailyCheckInPoints: Math.max(
    0,
    toInt(doc?.dailyCheckInPoints ?? DEFAULT_REWARD_SETTINGS.dailyCheckInPoints)
  ),
  pointsPerDollar: Math.max(
    1,
    toInt(doc?.pointsPerDollar ?? DEFAULT_REWARD_SETTINGS.pointsPerDollar)
  ),
  minRedeemPoints: Math.max(
    1,
    toInt(doc?.minRedeemPoints ?? DEFAULT_REWARD_SETTINGS.minRedeemPoints)
  ),
  maxRewardCreditPercentPerOrder: Math.min(
    100,
    Math.max(
      1,
      toInt(doc?.maxRewardCreditPercentPerOrder ?? DEFAULT_REWARD_SETTINGS.maxRewardCreditPercentPerOrder)
    )
  ),
  dailyMilestones:
    Array.isArray(doc?.dailyMilestones) && doc.dailyMilestones.length > 0
      ? normalizeMilestones(doc.dailyMilestones)
      : [...DEFAULT_MILESTONES],
  updatedAt: doc?.updatedAt || null,
});

/** Load global Admin-managed reward settings (cached for 15s). */
const getRewardSettings = async ({ fresh = false } = {}) => {
  if (!fresh && rewardSettingsCache && Date.now() - rewardSettingsCacheAt < CACHE_TTL_MS) {
    return { ...rewardSettingsCache, dailyMilestones: [...rewardSettingsCache.dailyMilestones] };
  }

  let doc = await RewardSetting.findOne({ settingKey: 'global' });
  if (!doc) {
    try {
      doc = await RewardSetting.create({
        ...DEFAULT_REWARD_SETTINGS,
        dailyMilestones: [...DEFAULT_MILESTONES],
      });
    } catch {
      doc = await RewardSetting.findOne({ settingKey: 'global' });
    }
  }

  const normalized = normalizeSettingsDoc(doc || DEFAULT_REWARD_SETTINGS);
  rewardSettingsCache = normalized;
  rewardSettingsCacheAt = Date.now();
  return { ...normalized, dailyMilestones: [...normalized.dailyMilestones] };
};

/** Persist Admin updates to reward rules & study milestones. */
const updateRewardSettings = async (patch = {}, adminId = null) => {
  let doc = await RewardSetting.findOne({ settingKey: 'global' });
  if (!doc) {
    doc = await RewardSetting.create({
      ...DEFAULT_REWARD_SETTINGS,
      dailyMilestones: [...DEFAULT_MILESTONES],
    });
  }

  if (patch.enabled !== undefined) doc.enabled = Boolean(patch.enabled);
  if (patch.allowRedemption !== undefined) doc.allowRedemption = Boolean(patch.allowRedemption);
  if (patch.allowMergeWithRealMoney !== undefined) {
    doc.allowMergeWithRealMoney = Boolean(patch.allowMergeWithRealMoney);
  }
  if (patch.pointsPerDollarSpent !== undefined) {
    const val = round2(Number(patch.pointsPerDollarSpent));
    if (Number.isFinite(val)) doc.pointsPerDollarSpent = Math.min(10000, Math.max(0, val));
  }
  if (patch.purchaseBonusPoints !== undefined) {
    const val = toInt(patch.purchaseBonusPoints);
    if (Number.isFinite(val)) doc.purchaseBonusPoints = Math.min(100000, Math.max(0, val));
  }
  if (patch.dailyCheckInPoints !== undefined) {
    const val = toInt(patch.dailyCheckInPoints);
    if (Number.isFinite(val)) doc.dailyCheckInPoints = Math.min(10000, Math.max(0, val));
  }
  if (patch.pointsPerDollar !== undefined) {
    const val = toInt(patch.pointsPerDollar);
    if (Number.isFinite(val)) doc.pointsPerDollar = Math.min(1000000, Math.max(1, val));
  }
  if (patch.minRedeemPoints !== undefined) {
    const val = toInt(patch.minRedeemPoints);
    if (Number.isFinite(val)) doc.minRedeemPoints = Math.min(1000000, Math.max(1, val));
  }
  if (patch.maxRewardCreditPercentPerOrder !== undefined) {
    const val = toInt(patch.maxRewardCreditPercentPerOrder);
    if (Number.isFinite(val)) {
      doc.maxRewardCreditPercentPerOrder = Math.min(100, Math.max(1, val));
    }
  }
  if (patch.dailyMilestones !== undefined) {
    doc.dailyMilestones = normalizeMilestones(patch.dailyMilestones);
  }
  if (adminId) doc.updatedBy = adminId;

  await doc.save();
  invalidateRewardSettingsCache();
  return normalizeSettingsDoc(doc);
};

/**
 * Pure helper calculating how much course-only Reward Credit applies vs real money due.
 */
const calculateRewardCreditSplit = ({
  subtotalBeforeReward = 0,
  userRewardCreditBalance = 0,
  useRewardCredit = false,
  requestedRewardCreditAmount = null,
  rewardSettings = DEFAULT_REWARD_SETTINGS,
}) => {
  const subtotal = round2(Math.max(0, Number(subtotalBeforeReward) || 0));
  const balance = round2(Math.max(0, Number(userRewardCreditBalance) || 0));
  const maxPct = Math.min(100, Math.max(1, toInt(rewardSettings?.maxRewardCreditPercentPerOrder ?? 100)));
  const maxAllowedByPolicy = round2((subtotal * maxPct) / 100);
  const maxUsable = round2(Math.min(balance, subtotal, maxAllowedByPolicy));

  if (!useRewardCredit || !rewardSettings?.enabled || subtotal <= 0 || balance <= 0) {
    return {
      rewardCreditApplied: 0,
      realMoneyDue: subtotal,
      maxAllowedByPolicy,
      maxUsable,
    };
  }

  let desired = maxUsable;
  if (
    requestedRewardCreditAmount !== null &&
    requestedRewardCreditAmount !== undefined &&
    requestedRewardCreditAmount !== ''
  ) {
    const reqNum = Number(requestedRewardCreditAmount);
    if (Number.isFinite(reqNum) && reqNum >= 0) {
      desired = round2(Math.min(reqNum, maxUsable));
    }
  }

  // If merging with real money is turned OFF by Admin, only allow full coverage
  if (rewardSettings.allowMergeWithRealMoney === false && desired > 0 && desired < subtotal) {
    return {
      rewardCreditApplied: 0,
      realMoneyDue: subtotal,
      maxAllowedByPolicy,
      maxUsable: 0,
      mergeDisabled: true,
    };
  }

  const rewardCreditApplied = round2(Math.max(0, Math.min(desired, subtotal)));
  const realMoneyDue = round2(Math.max(0, subtotal - rewardCreditApplied));

  return {
    rewardCreditApplied,
    realMoneyDue,
    maxAllowedByPolicy,
    maxUsable,
  };
};

/** Safe append-only ledger insert (ignores duplicate referenceKey cleanly). */
const writeLedger = async (entry) => {
  if (entry.referenceKey) {
    const existing = await RewardTransaction.findOne({ referenceKey: entry.referenceKey });
    if (existing) return existing;
  }
  return RewardTransaction.create(entry);
};

/**
 * Idempotently deduct course-only reward dollars when an order reserves credit.
 */
const reserveRewardCreditForOrder = async (order, userId, rewardCreditAmount) => {
  const amount = round2(Math.max(0, Number(rewardCreditAmount) || 0));
  if (!order || amount <= 0 || order.rewardCreditDeducted) {
    return { deducted: false, amount: 0 };
  }

  const user = await User.findById(userId || order.user);
  if (!user) {
    const err = new Error('Buyer account not found.');
    err.statusCode = 404;
    throw err;
  }

  const currentBal = round2(Math.max(0, Number(user.rewardCreditBalance) || 0));
  if (currentBal + 0.001 < amount) {
    const err = new Error(
      `Insufficient Course Reward Dollars ($${currentBal.toFixed(2)} available, $${amount.toFixed(2)} requested).`
    );
    err.statusCode = 400;
    throw err;
  }

  user.rewardCreditBalance = round2(Math.max(0, currentBal - amount));
  await user.save();

  order.rewardCreditUsed = amount;
  order.rewardCreditDeducted = true;
  await order.save();

  await writeLedger({
    user: user._id,
    type: 'credit_spend',
    pointsDelta: 0,
    creditDelta: -amount,
    pointsBalanceAfter: toInt(user.rewardPoints),
    creditBalanceAfter: user.rewardCreditBalance,
    course: order.course || null,
    order: order._id,
    referenceKey: `credit_spend:${order._id}`,
    description: `Applied $${amount.toFixed(2)} Reward Dollars on order ${order.transactionId}`,
    meta: { realMoneyDue: round2(order.amount || 0) },
  });

  return { deducted: true, amount, rewardCreditBalance: user.rewardCreditBalance };
};

/**
 * Idempotently refund course-only reward dollars back to the student
 * (cancelled/failed/rejected checkout or approved withdrawal).
 */
const releaseRewardCreditForOrder = async (order, reason = 'Order cancelled or refunded') => {
  const amount = round2(Math.max(0, Number(order?.rewardCreditUsed) || 0));
  if (!order || amount <= 0 || !order.rewardCreditDeducted) {
    return { restored: false, amount: 0 };
  }

  const user = await User.findById(order.user);
  if (user) {
    user.rewardCreditBalance = round2((Number(user.rewardCreditBalance) || 0) + amount);
    await user.save();

    await writeLedger({
      user: user._id,
      type: 'credit_refund',
      pointsDelta: 0,
      creditDelta: amount,
      pointsBalanceAfter: toInt(user.rewardPoints),
      creditBalanceAfter: user.rewardCreditBalance,
      course: order.course || null,
      order: order._id,
      referenceKey: `credit_refund:${order._id}`,
      description: `Restored $${amount.toFixed(2)} Reward Dollars (${reason})`,
      meta: { transactionId: order.transactionId, reason },
    });
  }

  order.rewardCreditDeducted = false;
  await order.save();
  return { restored: true, amount, rewardCreditBalance: user ? user.rewardCreditBalance : 0 };
};

/**
 * Idempotently award reward points on completed paid real-money orders.
 */
const awardPurchaseRewardPoints = async (order, courseTitle = 'course') => {
  const realPaid = round2(Math.max(0, Number(order?.amount) || 0));
  if (!order || realPaid <= 0 || order.status !== 'completed') {
    return { awarded: false, points: 0 };
  }

  const refKey = `purchase:${order._id}`;
  const existing = await RewardTransaction.findOne({ referenceKey: refKey });
  if (existing) {
    return { awarded: false, alreadyAwarded: true, points: toInt(order.rewardPointsEarned) };
  }

  const settings = await getRewardSettings();
  if (!settings.enabled) {
    return { awarded: false, points: 0 };
  }

  const earnedPoints = Math.max(
    0,
    Math.round(realPaid * Number(settings.pointsPerDollarSpent || 0)) +
      toInt(settings.purchaseBonusPoints || 0)
  );
  if (earnedPoints <= 0) {
    return { awarded: false, points: 0 };
  }

  const user = await User.findById(order.user);
  if (!user) return { awarded: false, points: 0 };

  user.rewardPoints = Math.max(0, toInt(user.rewardPoints) + earnedPoints);
  user.lifetimeRewardPoints = Math.max(0, toInt(user.lifetimeRewardPoints) + earnedPoints);
  await user.save();

  order.rewardPointsEarned = earnedPoints;
  await order.save();

  await writeLedger({
    user: user._id,
    type: 'purchase_earn',
    pointsDelta: earnedPoints,
    creditDelta: 0,
    pointsBalanceAfter: user.rewardPoints,
    creditBalanceAfter: round2(user.rewardCreditBalance),
    course: order.course || null,
    order: order._id,
    referenceKey: refKey,
    description: `Earned +${earnedPoints} pts for purchasing "${courseTitle}" ($${realPaid.toFixed(2)} paid)`,
    meta: {
      realPaid,
      pointsPerDollarSpent: settings.pointsPerDollarSpent,
      purchaseBonusPoints: settings.purchaseBonusPoints,
    },
  });

  await createNotification(
    user._id,
    `+${earnedPoints} Reward Points Earned!`,
    `You earned ${earnedPoints} reward points from purchasing "${courseTitle}". Redeem points anytime for course-only dollars!`,
    'success',
    '/rewards'
  );

  return { awarded: true, points: earnedPoints, rewardPoints: user.rewardPoints };
};

/**
 * Idempotently reverse earned purchase points when a student withdraws & receives a refund.
 */
const clawbackPurchaseRewardPoints = async (order, courseTitle = 'course') => {
  const earned = Math.max(0, toInt(order?.rewardPointsEarned || 0));
  if (!order || earned <= 0) {
    return { clawedBack: false, points: 0 };
  }

  const refKey = `clawback:${order._id}`;
  const existing = await RewardTransaction.findOne({ referenceKey: refKey });
  if (existing) {
    return { clawedBack: false, alreadyProcessed: true, points: 0 };
  }

  const user = await User.findById(order.user);
  if (!user) return { clawedBack: false, points: 0 };

  const currentPts = Math.max(0, toInt(user.rewardPoints));
  const deducted = Math.min(currentPts, earned);
  user.rewardPoints = Math.max(0, currentPts - deducted);
  await user.save();

  await writeLedger({
    user: user._id,
    type: 'points_clawback',
    pointsDelta: -deducted,
    creditDelta: 0,
    pointsBalanceAfter: user.rewardPoints,
    creditBalanceAfter: round2(user.rewardCreditBalance),
    course: order.course || null,
    order: order._id,
    referenceKey: refKey,
    description: `Reversed ${deducted} reward pts after refund of "${courseTitle}"`,
    meta: { originalEarned: earned },
  });

  return { clawedBack: true, points: deducted, rewardPoints: user.rewardPoints };
};

/**
 * Record active study seconds with anti-cheat elapsed-time caps and award
 * any newly reached daily study-hour milestones.
 */
const recordStudyHeartbeat = async ({ userId, courseId = null, lessonId = null, seconds = 60 }) => {
  const settings = await getRewardSettings();
  const studyDate = getUtcDateKey();
  const now = new Date();

  let log = await StudyDailyLog.findOne({ user: userId, studyDate });
  if (!log) {
    log = await StudyDailyLog.create({
      user: userId,
      studyDate,
      secondsStudied: 0,
      milestonesClaimed: [],
      lastPingAt: null,
      lastLesson: lessonId || null,
    });
  }

  const requested = Math.max(0, Math.min(120, toInt(seconds || 60)));
  let acceptedSeconds = Math.min(requested, 60);
  if (log.lastPingAt) {
    const elapsedSec = Math.max(0, Math.floor((now.getTime() - new Date(log.lastPingAt).getTime()) / 1000));
    acceptedSeconds = Math.min(requested, elapsedSec + 10, 120);
  }

  const nextSeconds = Math.min(86400, toInt(log.secondsStudied) + acceptedSeconds);
  log.secondsStudied = nextSeconds;
  log.lastPingAt = now;
  if (lessonId) log.lastLesson = lessonId;

  const claimedSet = new Set(Array.isArray(log.milestonesClaimed) ? log.milestonesClaimed : []);
  const newlyAwardedMilestones = [];
  let totalMilestonePoints = 0;

  if (settings.enabled && Array.isArray(settings.dailyMilestones)) {
    const hoursStudied = nextSeconds / 3600;
    for (const m of settings.dailyMilestones) {
      if (claimedSet.has(m.id)) continue;
      if (hoursStudied + 0.0001 >= Number(m.hours)) {
        const refKey = `milestone:${userId}:${studyDate}:${m.id}`;
        const existingTx = await RewardTransaction.findOne({ referenceKey: refKey });
        claimedSet.add(m.id);
        if (!existingTx) {
          newlyAwardedMilestones.push(m);
          totalMilestonePoints += toInt(m.points);
        }
      }
    }
  }

  log.milestonesClaimed = Array.from(claimedSet);
  await log.save();

  const user = await User.findById(userId);
  if (user && totalMilestonePoints > 0) {
    user.rewardPoints = Math.max(0, toInt(user.rewardPoints) + totalMilestonePoints);
    user.lifetimeRewardPoints = Math.max(0, toInt(user.lifetimeRewardPoints) + totalMilestonePoints);
    await user.save();

    for (const m of newlyAwardedMilestones) {
      await writeLedger({
        user: user._id,
        type: 'study_milestone',
        pointsDelta: toInt(m.points),
        creditDelta: 0,
        pointsBalanceAfter: user.rewardPoints,
        creditBalanceAfter: round2(user.rewardCreditBalance),
        course: courseId || null,
        referenceKey: `milestone:${userId}:${studyDate}:${m.id}`,
        description: `Daily Study Milestone reached: ${m.label} (${m.hours}h) → +${m.points} pts`,
        meta: { studyDate, milestoneId: m.id, hours: m.hours },
      });
    }

    await createNotification(
      user._id,
      `Study Milestone Unlocked! (+${totalMilestonePoints} pts)`,
      `Great focus! You reached: ${newlyAwardedMilestones.map((m) => m.label).join(', ')} today.`,
      'success',
      '/rewards'
    );
  }

  return {
    studyDate,
    secondsAccepted: acceptedSeconds,
    secondsStudied: nextSeconds,
    hoursStudied: Math.round((nextSeconds / 3600) * 100) / 100,
    milestonesClaimed: log.milestonesClaimed,
    newlyAwardedMilestones,
    pointsAwarded: totalMilestonePoints,
    rewardPoints: user ? toInt(user.rewardPoints) : 0,
    rewardCreditBalance: user ? round2(user.rewardCreditBalance) : 0,
  };
};

/**
 * Redeem student reward points into course-only Reward Dollars (`rewardCreditBalance`).
 */
const redeemPointsToCourseCredit = async ({ userId, points }) => {
  const settings = await getRewardSettings({ fresh: true });
  if (!settings.enabled) {
    const err = new Error('The Reward Points program is currently turned OFF by the Admin.');
    err.statusCode = 403;
    throw err;
  }
  if (!settings.allowRedemption) {
    const err = new Error('Point redemption is currently paused by the Admin.');
    err.statusCode = 403;
    throw err;
  }

  const pts = toInt(points);
  if (!Number.isFinite(pts) || pts <= 0) {
    const err = new Error('Enter a valid positive number of points to redeem.');
    err.statusCode = 400;
    throw err;
  }
  if (pts < settings.minRedeemPoints) {
    const err = new Error(`Minimum redemption is ${settings.minRedeemPoints} points.`);
    err.statusCode = 400;
    throw err;
  }

  const user = await User.findById(userId);
  if (!user) {
    const err = new Error('User account not found.');
    err.statusCode = 404;
    throw err;
  }

  const available = Math.max(0, toInt(user.rewardPoints));
  if (pts > available) {
    const err = new Error(`You only have ${available} reward points available.`);
    err.statusCode = 400;
    throw err;
  }

  const dollarsCredited = round2(pts / Number(settings.pointsPerDollar || 100));
  if (dollarsCredited <= 0) {
    const err = new Error('Points amount is too small to convert into at least $0.01.');
    err.statusCode = 400;
    throw err;
  }

  user.rewardPoints = Math.max(0, available - pts);
  user.rewardCreditBalance = round2((Number(user.rewardCreditBalance) || 0) + dollarsCredited);
  await user.save();

  const tx = await RewardTransaction.create({
    user: user._id,
    type: 'redeem',
    pointsDelta: -pts,
    creditDelta: dollarsCredited,
    pointsBalanceAfter: user.rewardPoints,
    creditBalanceAfter: user.rewardCreditBalance,
    description: `Redeemed ${pts} pts → $${dollarsCredited.toFixed(2)} Course-Only Reward Dollars`,
    meta: { pointsPerDollar: settings.pointsPerDollar },
  });

  await createNotification(
    user._id,
    `Redeemed $${dollarsCredited.toFixed(2)} Course Credit`,
    `Converted ${pts} points into $${dollarsCredited.toFixed(2)} Course-Only Reward Dollars. Use them alone or merged with real money at checkout!`,
    'success',
    '/courses'
  );

  return {
    pointsRedeemed: pts,
    dollarsCredited,
    rewardPoints: user.rewardPoints,
    rewardCreditBalance: user.rewardCreditBalance,
    transaction: tx,
  };
};

/**
 * Admin-only manual reward points / course credit adjustment with ledger audit.
 */
const adminAdjustUserRewards = async ({
  adminId,
  targetUserId,
  pointsDelta = 0,
  creditDelta = 0,
  reason = '',
}) => {
  const cleanReason = String(reason || '').trim();
  if (!cleanReason) {
    const err = new Error('A reason is required for manual reward adjustments.');
    err.statusCode = 400;
    throw err;
  }

  const pDelta = toInt(pointsDelta);
  const cDelta = round2(Number(creditDelta) || 0);
  if (pDelta === 0 && cDelta === 0) {
    const err = new Error('Provide a non-zero pointsDelta or creditDelta.');
    err.statusCode = 400;
    throw err;
  }

  const target = await User.findById(targetUserId);
  if (!target) {
    const err = new Error('Target user not found.');
    err.statusCode = 404;
    throw err;
  }

  const nextPoints = Math.max(0, toInt(target.rewardPoints) + pDelta);
  const actualPointsDelta = nextPoints - toInt(target.rewardPoints);
  const nextCredit = round2(Math.max(0, (Number(target.rewardCreditBalance) || 0) + cDelta));
  const actualCreditDelta = round2(nextCredit - (Number(target.rewardCreditBalance) || 0));

  target.rewardPoints = nextPoints;
  if (actualPointsDelta > 0) {
    target.lifetimeRewardPoints = Math.max(0, toInt(target.lifetimeRewardPoints) + actualPointsDelta);
  }
  target.rewardCreditBalance = nextCredit;
  await target.save();

  const tx = await RewardTransaction.create({
    user: target._id,
    type: 'admin_adjust',
    pointsDelta: actualPointsDelta,
    creditDelta: actualCreditDelta,
    pointsBalanceAfter: target.rewardPoints,
    creditBalanceAfter: target.rewardCreditBalance,
    description: `Admin adjustment: ${cleanReason}`,
    createdBy: adminId || null,
    meta: { requestedPointsDelta: pDelta, requestedCreditDelta: cDelta },
  });

  await createNotification(
    target._id,
    'Reward Balance Updated by Admin',
    `Admin updated your rewards (${actualPointsDelta >= 0 ? '+' : ''}${actualPointsDelta} pts, ${actualCreditDelta >= 0 ? '+' : ''}$${actualCreditDelta.toFixed(2)} course credit): ${cleanReason}`,
    'info',
    '/rewards'
  );

  return { user: target, transaction: tx };
};

/**
 * Pure helper to compute whether today is checked in and the consecutive UTC day streak.
 */
const computeCheckInStreak = (transactions = [], todayKey = getUtcDateKey()) => {
  const dateSet = new Set();
  for (const tx of transactions || []) {
    let key = '';
    if (tx?.meta?.studyDate && /^\d{4}-\d{2}-\d{2}$/.test(String(tx.meta.studyDate))) {
      key = String(tx.meta.studyDate);
    } else if (tx?.referenceKey && /\d{4}-\d{2}-\d{2}$/.test(String(tx.referenceKey))) {
      key = String(tx.referenceKey).slice(-10);
    } else if (tx?.createdAt) {
      const d = new Date(tx.createdAt);
      if (!Number.isNaN(d.getTime())) key = d.toISOString().slice(0, 10);
    }
    if (key) dateSet.add(key);
  }

  const checkedInToday = dateSet.has(todayKey);
  const shiftDays = (isoDate, delta) => {
    const d = new Date(`${isoDate}T00:00:00.000Z`);
    d.setUTCDate(d.getUTCDate() + delta);
    return d.toISOString().slice(0, 10);
  };

  let streak = 0;
  let cursor = checkedInToday ? todayKey : shiftDays(todayKey, -1);
  while (dateSet.has(cursor)) {
    streak += 1;
    cursor = shiftDays(cursor, -1);
  }

  return { checkedInToday, streak };
};

/**
 * Fetch current user's daily check-in status, streak, and active reward amount.
 */
const getDailyCheckInStatus = async (userId) => {
  const studyDate = getUtcDateKey();
  const [settings, txs] = await Promise.all([
    getRewardSettings(),
    RewardTransaction.find({ user: userId, type: 'daily_checkin' })
      .sort({ createdAt: -1 })
      .limit(60),
  ]);

  const { checkedInToday, streak } = computeCheckInStreak(txs, studyDate);
  const points = Math.max(0, toInt(settings.dailyCheckInPoints));

  return {
    checkedInToday,
    streak,
    studyDate,
    points,
    enabled: Boolean(settings.enabled && points > 0),
  };
};

/**
 * Idempotently claim today's daily check-in reward (+1 pt by default).
 */
const claimDailyCheckIn = async ({ userId }) => {
  const settings = await getRewardSettings({ fresh: true });
  if (!settings.enabled) {
    const err = new Error('Reward program is currently disabled by administrator.');
    err.statusCode = 400;
    throw err;
  }

  const pointsAwarded = Math.max(0, toInt(settings.dailyCheckInPoints));
  if (pointsAwarded <= 0) {
    const err = new Error('Daily check-in rewards are currently disabled by administrator.');
    err.statusCode = 400;
    throw err;
  }

  const studyDate = getUtcDateKey();
  const referenceKey = `checkin:${userId}:${studyDate}`;

  const existing = await RewardTransaction.findOne({ referenceKey });
  if (existing) {
    const [user, status] = await Promise.all([
      User.findById(userId),
      getDailyCheckInStatus(userId),
    ]);
    return {
      alreadyCheckedIn: true,
      pointsAwarded: 0,
      studyDate,
      checkInStreak: status.streak,
      rewardPoints: Math.max(0, toInt(user?.rewardPoints)),
      lifetimeRewardPoints: Math.max(0, toInt(user?.lifetimeRewardPoints)),
      rewardCreditBalance: round2(user?.rewardCreditBalance || 0),
      message: "You have already claimed today's daily check-in reward.",
    };
  }

  const user = await User.findById(userId);
  if (!user) {
    const err = new Error('User account not found.');
    err.statusCode = 404;
    throw err;
  }

  const prevPoints = Math.max(0, toInt(user.rewardPoints));
  const prevLifetime = Math.max(0, toInt(user.lifetimeRewardPoints));
  user.rewardPoints = prevPoints + pointsAwarded;
  user.lifetimeRewardPoints = prevLifetime + pointsAwarded;
  await user.save();

  let tx = null;
  try {
    tx = await RewardTransaction.create({
      user: user._id,
      type: 'daily_checkin',
      pointsDelta: pointsAwarded,
      creditDelta: 0,
      pointsBalanceAfter: user.rewardPoints,
      creditBalanceAfter: round2(user.rewardCreditBalance || 0),
      referenceKey,
      description: `Daily check-in reward (+${pointsAwarded} ${pointsAwarded === 1 ? 'pt' : 'pts'}) — ${studyDate}`,
      meta: { studyDate, dailyCheckInPoints: pointsAwarded },
    });
  } catch (createErr) {
    const isDuplicate =
      createErr?.code === 'ER_DUP_ENTRY' ||
      createErr?.errno === 1062 ||
      /duplicate/i.test(String(createErr?.message || ''));
    // Roll back balance increment if a concurrent request won the unique referenceKey race
    user.rewardPoints = prevPoints;
    user.lifetimeRewardPoints = prevLifetime;
    await user.save();
    if (isDuplicate) {
      const status = await getDailyCheckInStatus(userId);
      return {
        alreadyCheckedIn: true,
        pointsAwarded: 0,
        studyDate,
        checkInStreak: status.streak,
        rewardPoints: prevPoints,
        lifetimeRewardPoints: prevLifetime,
        rewardCreditBalance: round2(user.rewardCreditBalance || 0),
        message: "You have already claimed today's daily check-in reward.",
      };
    }
    throw createErr;
  }

  const status = await getDailyCheckInStatus(userId);
  await createNotification(
    user._id,
    'Daily Check-In Claimed!',
    `You earned +${pointsAwarded} reward ${pointsAwarded === 1 ? 'point' : 'points'} for checking in today (${status.streak}-day streak).`,
    'success',
    '/rewards'
  );

  return {
    alreadyCheckedIn: false,
    pointsAwarded,
    studyDate,
    checkInStreak: status.streak,
    rewardPoints: user.rewardPoints,
    lifetimeRewardPoints: user.lifetimeRewardPoints,
    rewardCreditBalance: round2(user.rewardCreditBalance || 0),
    transaction: tx,
  };
};

module.exports = {
  DEFAULT_MILESTONES,
  DEFAULT_REWARD_SETTINGS,
  getUtcDateKey,
  normalizeMilestones,
  getRewardSettings,
  updateRewardSettings,
  calculateRewardCreditSplit,
  reserveRewardCreditForOrder,
  releaseRewardCreditForOrder,
  awardPurchaseRewardPoints,
  clawbackPurchaseRewardPoints,
  recordStudyHeartbeat,
  redeemPointsToCourseCredit,
  adminAdjustUserRewards,
  computeCheckInStreak,
  getDailyCheckInStatus,
  claimDailyCheckIn,
};
