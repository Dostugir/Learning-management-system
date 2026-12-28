/**
 * ============================================================
 * SmartLearn LMS - Reward Points & Course Credit Routes
 * ============================================================
 *
 * Defines endpoints for reward program configuration, student
 * reward dashboards, daily study-hour heartbeats, redemptions,
 * and Admin oversight/adjustment controls.
 *
 * @module routes/rewardRoutes
 */

const express = require('express');
const router = express.Router();
const {
  getRewardConfig,
  getMyRewards,
  postStudyHeartbeat,
  postDailyCheckIn,
  redeemPoints,
  getAdminOverview,
  updateAdminSettings,
  adjustUserRewards,
} = require('../controllers/rewardController');
const { protect, authorize } = require('../middleware/auth');

// Authenticated program rules & personal reward dashboard
router.get('/config', protect, getRewardConfig);
router.get('/me', protect, getMyRewards);

// Student daily check-in, study heartbeat & redemption
router.post('/check-in', protect, authorize('student'), postDailyCheckIn);
router.post('/study-heartbeat', protect, authorize('student'), postStudyHeartbeat);
router.post('/redeem', protect, authorize('student'), redeemPoints);

// Admin reward controls & audit ledger
router.get('/admin/overview', protect, authorize('admin'), getAdminOverview);
router.put('/admin/settings', protect, authorize('admin'), updateAdminSettings);
router.post('/admin/adjust', protect, authorize('admin'), adjustUserRewards);

module.exports = router;
