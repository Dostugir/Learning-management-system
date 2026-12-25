/**
 * ============================================================
 * SmartLearn LMS - Coupon & Promotional Discount Routes
 * ============================================================
 *
 * Defines endpoints for public course coupon discovery,
 * checkout validation, Admin multi-scope coupon management,
 * and Instructor course-specific coupon management.
 *
 * @module routes/couponRoutes
 */

const express = require('express');
const router = express.Router();
const {
  getPublicCourseCoupons,
  validateCoupon,
  getAdminCoupons,
  createAdminCoupon,
  getInstructorCoupons,
  createInstructorCoupon,
  updateCoupon,
  toggleCoupon,
  deleteCoupon,
} = require('../controllers/couponController');
const { protect, authorize, optionalProtect } = require('../middleware/auth');

// Public & student-facing endpoints
router.get('/course/:courseId/public', optionalProtect, getPublicCourseCoupons);
router.post('/validate', protect, validateCoupon);

// Admin multi-scope coupon endpoints
router.get('/admin', protect, authorize('admin'), getAdminCoupons);
router.post('/admin', protect, authorize('admin'), createAdminCoupon);

// Instructor course coupon endpoints
router.get('/instructor', protect, authorize('instructor', 'admin'), getInstructorCoupons);
router.post('/instructor', protect, authorize('instructor', 'admin'), createInstructorCoupon);

// Shared coupon mutation endpoints (ownership enforced in controller)
router.put('/:id', protect, authorize('instructor', 'admin'), updateCoupon);
router.patch('/:id/toggle', protect, authorize('instructor', 'admin'), toggleCoupon);
router.delete('/:id', protect, authorize('instructor', 'admin'), deleteCoupon);

module.exports = router;
