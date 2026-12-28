/**
 * ============================================================
 * SmartLearn LMS - Reward Points & Study Milestones Controller
 * ============================================================
 *
 * Manages student reward balances, daily study-hour heartbeats,
 * points-to-course-credit redemption, and Admin reward controls.
 *
 * @module controllers/rewardController
 */

const User = require('../models/User');
const RewardTransaction = require('../models/RewardTransaction');
const StudyDailyLog = require('../models/StudyDailyLog');
const {
  getUtcDateKey,
  getRewardSettings,
  updateRewardSettings,
  recordStudyHeartbeat,
  redeemPointsToCourseCredit,
  adminAdjustUserRewards,
  getDailyCheckInStatus,
  claimDailyCheckIn,
} = require('../services/rewardService');

const round2 = (value) => Math.round((Number(value) || 0) * 100) / 100;
const toInt = (value) => Math.round(Number(value) || 0);

/**
 * Get public/authenticated reward program rules for checkout & UI
 * @route GET /api/rewards/config
 * @access Private
 */
const getRewardConfig = async (req, res) => {
  try {
    const settings = await getRewardSettings();
    res.status(200).json({
      success: true,
      config: {
        enabled: settings.enabled,
        allowRedemption: settings.allowRedemption,
        allowMergeWithRealMoney: settings.allowMergeWithRealMoney,
        pointsPerDollarSpent: settings.pointsPerDollarSpent,
        purchaseBonusPoints: settings.purchaseBonusPoints,
        dailyCheckInPoints: settings.dailyCheckInPoints,
        pointsPerDollar: settings.pointsPerDollar,
        minRedeemPoints: settings.minRedeemPoints,
        maxRewardCreditPercentPerOrder: settings.maxRewardCreditPercentPerOrder,
        dailyMilestones: settings.dailyMilestones,
      },
    });
  } catch (error) {
    console.error('Error in getRewardConfig:', error);
    res.status(error.statusCode || 500).json({
      success: false,
      message: error.message || 'Failed to load reward configuration.',
    });
  }
};

/**
 * Get current user's reward balance, today's study log, rules & ledger
 * @route GET /api/rewards/me
 * @access Private
 */
const getMyRewards = async (req, res) => {
  try {
    const studyDate = getUtcDateKey();
    const [user, settings, studyLogDoc, transactions, checkIn] = await Promise.all([
      User.findById(req.user._id),
      getRewardSettings(),
      StudyDailyLog.findOne({ user: req.user._id, studyDate }),
      RewardTransaction.find({ user: req.user._id })
        .populate('course', 'title')
        .sort({ createdAt: -1 })
        .limit(50),
      getDailyCheckInStatus(req.user._id),
    ]);

    const secondsStudied = Math.max(0, toInt(studyLogDoc?.secondsStudied || 0));

    res.status(200).json({
      success: true,
      rewardPoints: Math.max(0, toInt(user?.rewardPoints || 0)),
      lifetimeRewardPoints: Math.max(0, toInt(user?.lifetimeRewardPoints || 0)),
      rewardCreditBalance: round2(user?.rewardCreditBalance || 0),
      studyLog: {
        studyDate,
        secondsStudied,
        hoursStudied: Math.round((secondsStudied / 3600) * 100) / 100,
        milestonesClaimed: Array.isArray(studyLogDoc?.milestonesClaimed)
          ? studyLogDoc.milestonesClaimed
          : [],
      },
      checkIn,
      settings,
      transactions,
    });
  } catch (error) {
    console.error('Error in getMyRewards:', error);
    res.status(error.statusCode || 500).json({
      success: false,
      message: error.message || 'Failed to load your reward details.',
    });
  }
};

/**
 * Record active study time and award any newly reached daily milestones
 * @route POST /api/rewards/study-heartbeat
 * @access Private (Student)
 */
const postStudyHeartbeat = async (req, res) => {
  try {
    const { courseId = null, lessonId = null, seconds = 60 } = req.body || {};
    const result = await recordStudyHeartbeat({
      userId: req.user._id,
      courseId,
      lessonId,
      seconds,
    });

    res.status(200).json({
      success: true,
      ...result,
    });
  } catch (error) {
    console.error('Error in postStudyHeartbeat:', error);
    res.status(error.statusCode || 500).json({
      success: false,
      message: error.message || 'Failed to record study heartbeat.',
    });
  }
};

/**
 * Claim today's daily check-in reward (+1 pt by default)
 * @route POST /api/rewards/check-in
 * @access Private (Student)
 */
const postDailyCheckIn = async (req, res) => {
  try {
    const result = await claimDailyCheckIn({ userId: req.user._id });
    const message = result.alreadyCheckedIn
      ? result.message || "You have already claimed today's daily check-in reward."
      : `Daily check-in claimed! +${result.pointsAwarded} ${
          result.pointsAwarded === 1 ? 'point' : 'points'
        } added (${result.checkInStreak}-day streak).`;

    res.status(200).json({
      success: true,
      message,
      ...result,
    });
  } catch (error) {
    console.error('Error in postDailyCheckIn:', error);
    res.status(error.statusCode || 500).json({
      success: false,
      message: error.message || 'Failed to claim daily check-in reward.',
    });
  }
};

/**
 * Redeem student reward points into Course-Only Reward Dollars
 * @route POST /api/rewards/redeem
 * @access Private (Student)
 */
const redeemPoints = async (req, res) => {
  try {
    const { points } = req.body || {};
    const result = await redeemPointsToCourseCredit({
      userId: req.user._id,
      points,
    });

    res.status(200).json({
      success: true,
      message: `Redeemed ${result.pointsRedeemed} points into $${result.dollarsCredited.toFixed(2)} Course-Only Reward Dollars!`,
      ...result,
    });
  } catch (error) {
    console.error('Error in redeemPoints:', error);
    res.status(error.statusCode || 500).json({
      success: false,
      message: error.message || 'Failed to redeem reward points.',
    });
  }
};

/**
 * Admin overview of reward settings, economy summary, student balances & ledger
 * @route GET /api/rewards/admin/overview
 * @access Private (Admin)
 */
const getAdminOverview = async (req, res) => {
  try {
    const [settings, allUsers, allTransactions, transactions] = await Promise.all([
      getRewardSettings({ fresh: true }),
      User.find().sort({ rewardPoints: -1 }),
      RewardTransaction.find(),
      RewardTransaction.find()
        .populate('user', 'firstName lastName email role')
        .populate('course', 'title')
        .sort({ createdAt: -1 })
        .limit(80),
    ]);

    const students = (allUsers || [])
      .filter(
        (u) =>
          u.role === 'student' ||
          toInt(u.rewardPoints) > 0 ||
          round2(u.rewardCreditBalance) > 0
      )
      .map((u) => ({
        _id: u._id,
        firstName: u.firstName,
        lastName: u.lastName,
        email: u.email,
        role: u.role,
        rewardPoints: Math.max(0, toInt(u.rewardPoints)),
        lifetimeRewardPoints: Math.max(0, toInt(u.lifetimeRewardPoints)),
        rewardCreditBalance: round2(u.rewardCreditBalance),
      }));

    let totalPointsIssued = 0;
    let totalPointsRedeemed = 0;
    let totalCreditsIssued = 0;
    let totalCreditsSpent = 0;
    let milestonesClaimedCount = 0;
    let dailyCheckInsCount = 0;

    for (const tx of allTransactions || []) {
      const pDelta = toInt(tx.pointsDelta);
      const cDelta = round2(tx.creditDelta);

      if (pDelta > 0) totalPointsIssued += pDelta;
      if (tx.type === 'redeem' && pDelta < 0) totalPointsRedeemed += Math.abs(pDelta);
      if (cDelta > 0 && tx.type !== 'credit_refund') totalCreditsIssued += cDelta;
      if (tx.type === 'credit_spend' && cDelta < 0) totalCreditsSpent += Math.abs(cDelta);
      if (tx.type === 'study_milestone') milestonesClaimedCount += 1;
      if (tx.type === 'daily_checkin') dailyCheckInsCount += 1;
    }

    const outstandingPoints = students.reduce((sum, u) => sum + u.rewardPoints, 0);
    const outstandingCredits = round2(
      students.reduce((sum, u) => sum + u.rewardCreditBalance, 0)
    );

    res.status(200).json({
      success: true,
      settings,
      summary: {
        totalPointsIssued,
        totalPointsRedeemed,
        totalCreditsIssued: round2(totalCreditsIssued),
        totalCreditsSpent: round2(totalCreditsSpent),
        milestonesClaimedCount,
        dailyCheckInsCount,
        outstandingPoints,
        outstandingCredits,
      },
      students,
      transactions,
    });
  } catch (error) {
    console.error('Error in getAdminOverview:', error);
    res.status(error.statusCode || 500).json({
      success: false,
      message: error.message || 'Failed to load reward administration overview.',
    });
  }
};

/**
 * Update global reward rules & daily study milestones
 * @route PUT /api/rewards/admin/settings
 * @access Private (Admin)
 */
const updateAdminSettings = async (req, res) => {
  try {
    const settings = await updateRewardSettings(req.body || {}, req.user._id);
    res.status(200).json({
      success: true,
      message: 'Reward rules and daily study milestones updated.',
      settings,
    });
  } catch (error) {
    console.error('Error in updateAdminSettings:', error);
    res.status(error.statusCode || 500).json({
      success: false,
      message: error.message || 'Failed to update reward settings.',
    });
  }
};

/**
 * Manually adjust a student's reward points and/or course-only dollars
 * @route POST /api/rewards/admin/adjust
 * @access Private (Admin)
 */
const adjustUserRewards = async (req, res) => {
  try {
    const { userId, pointsDelta = 0, creditDelta = 0, reason = '' } = req.body || {};
    const { user, transaction } = await adminAdjustUserRewards({
      adminId: req.user._id,
      targetUserId: userId,
      pointsDelta,
      creditDelta,
      reason,
    });

    res.status(200).json({
      success: true,
      message: 'Student reward balance updated.',
      user: {
        _id: user._id,
        firstName: user.firstName,
        lastName: user.lastName,
        email: user.email,
        rewardPoints: Math.max(0, toInt(user.rewardPoints)),
        lifetimeRewardPoints: Math.max(0, toInt(user.lifetimeRewardPoints)),
        rewardCreditBalance: round2(user.rewardCreditBalance),
      },
      transaction,
    });
  } catch (error) {
    console.error('Error in adjustUserRewards:', error);
    res.status(error.statusCode || 500).json({
      success: false,
      message: error.message || 'Failed to adjust student reward balance.',
    });
  }
};

module.exports = {
  getRewardConfig,
  getMyRewards,
  postStudyHeartbeat,
  postDailyCheckIn,
  redeemPoints,
  getAdminOverview,
  updateAdminSettings,
  adjustUserRewards,
};
