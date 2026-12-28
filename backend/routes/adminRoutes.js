/**
 * ============================================================
 * SmartLearn LMS - Admin Routes
 * ============================================================
 * 
 * Defines endpoints for system-wide analytics, user role updates,
 * and course catalog oversight.
 * 
 * @module routes/adminRoutes
 */

const express = require('express');
const router = express.Router();
const {
  getDashboardStats,
  getAdminAnalytics,
  getAllUsers,
  updateUserRole,
  toggleUserStatus,
  deleteUser,
  getAllCoursesAdmin,
  getAdminSettings,
  updateAdminSettings,
  testShurjoPayGateway,
  updateUserPermissions,
  decideCourseApproval,
} = require('../controllers/adminController');
const {
  getAuditLogs,
  getAIUsage,
  updateInquiryStatus,
  unlockUser,
  getOperationsOverview,
  exportCsv,
} = require('../controllers/adminExtrasController');
const { protect, authorize } = require('../middleware/auth');
const { auditRoute } = require('../utils/audit');

// All admin routes require admin privileges
router.use(protect, authorize('admin'));

router.get('/dashboard', getDashboardStats);
router.get('/analytics', getAdminAnalytics);
router.get('/operations', getOperationsOverview);
router.get('/settings', getAdminSettings);
router.put('/settings', updateAdminSettings); // audited inside the handler
router.post('/shurjopay/test', testShurjoPayGateway);
router.get('/users', getAllUsers);
router.put('/users/:id/role', auditRoute('user.role_changed', 'user', ['role']), updateUserRole);
router.put(
  '/users/:id/permissions',
  auditRoute('user.permissions_changed', 'user', ['canCreateCourse', 'canUploadModule', 'canReceivePayment']),
  updateUserPermissions
);
router.put('/users/:id/toggle-status', auditRoute('user.status_toggled', 'user'), toggleUserStatus);
router.put('/users/:id/unlock', auditRoute('user.unlocked', 'user'), unlockUser);
router.delete('/users/:id', auditRoute('user.deleted', 'user'), deleteUser);
router.get('/courses', getAllCoursesAdmin);
router.put(
  '/courses/:id/approval',
  auditRoute('course.approval_decided', 'course', ['decision', 'note', 'publishImmediately']),
  decideCourseApproval
);
router.get('/audit-logs', getAuditLogs);
router.get('/ai-usage', getAIUsage);
router.put('/inquiries/:id', auditRoute('inquiry.status_changed', 'enterprise_inquiry', ['status']), updateInquiryStatus);
router.get('/export/:type', exportCsv);

module.exports = router;
