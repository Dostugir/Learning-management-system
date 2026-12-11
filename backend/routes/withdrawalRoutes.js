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
  contactWithdrawalParticipant,
} = require('../controllers/withdrawalController');
const { protect, authorize } = require('../middleware/auth');
const { auditRoute } = require('../utils/audit');

router.use(protect);

router.post('/', authorize('student'), requestWithdrawal);
router.get('/my-requests', authorize('student'), getMyWithdrawals);
router.get('/instructor', authorize('instructor', 'admin'), getInstructorWithdrawals);
router.get('/admin', authorize('admin'), getAdminWithdrawals);
router.put(
  '/:id/instructor-decision',
  authorize('instructor', 'admin'),
  auditRoute('withdrawal.instructor_decided', 'withdrawal', ['decision', 'note']),
  decideWithdrawalInstructor
);
router.put(
  '/:id/admin-decision',
  authorize('admin'),
  auditRoute('withdrawal.admin_decided', 'withdrawal', ['decision', 'note']),
  decideWithdrawalAdmin
);
router.post(
  '/:id/contact',
  authorize('admin'),
  auditRoute('withdrawal.contact_sent', 'withdrawal', ['recipientRole', 'sendEmail', 'sendNotification']),
  contactWithdrawalParticipant
);

module.exports = router;
