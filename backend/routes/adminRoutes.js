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
  getAllUsers,
  updateUserRole,
  toggleUserStatus,
  deleteUser,
  getAllCoursesAdmin,
  getAdminSettings,
  updateAdminSettings,
  updateUserPermissions,
  decideCourseApproval,
} = require('../controllers/adminController');
const { protect, authorize } = require('../middleware/auth');

// All admin routes require admin privileges
router.use(protect, authorize('admin'));

router.get('/dashboard', getDashboardStats);
router.get('/settings', getAdminSettings);
router.put('/settings', updateAdminSettings);
router.get('/users', getAllUsers);
router.put('/users/:id/role', updateUserRole);
router.put('/users/:id/permissions', updateUserPermissions);
router.put('/users/:id/toggle-status', toggleUserStatus);
router.delete('/users/:id', deleteUser);
router.get('/courses', getAllCoursesAdmin);
router.put('/courses/:id/approval', decideCourseApproval);

module.exports = router;
