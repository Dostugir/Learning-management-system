/**
 * ============================================================
 * SmartLearn LMS - Two-Step Withdrawal & Refund Routes
 * ============================================================
 */

const express = require('express');
const router = express.Router();
const {
  requestWithdrawal,
  getMyWithdrawals,
  getInstructorWithdrawals,
  getAdminWithdrawals,
  decideWithdrawalInstructor,
  decideWithdrawalAdmin,
} = require('../controllers/withdrawalController');
const { protect, authorize } = require('../middleware/auth');

router.use(protect);

router.post('/', authorize('student'), requestWithdrawal);
router.get('/my-requests', authorize('student'), getMyWithdrawals);
router.get('/instructor', authorize('instructor', 'admin'), getInstructorWithdrawals);
router.get('/admin', authorize('admin'), getAdminWithdrawals);
router.put('/:id/instructor-decision', authorize('instructor', 'admin'), decideWithdrawalInstructor);
router.put('/:id/admin-decision', authorize('admin'), decideWithdrawalAdmin);

module.exports = router;
