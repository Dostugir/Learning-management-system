/**
 * ============================================================
 * SmartLearn LMS - Order / Payment Routes
 * ============================================================
 * 
 * Defines endpoints for course monetization, student checkout,
 * instructor earnings, and platform transaction auditing.
 * 
 * @module routes/orderRoutes
 */

const express = require('express');
const router = express.Router();
const {
  createPaymentSession,
  checkout,
  initiateShurjoPay,
  verifyShurjoPay,
  cancelShurjoPay,
  getMyOrders,
  getInstructorEarnings,
  getAllOrdersAdmin,
  decideOrderPayment,
} = require('../controllers/orderController');
const { protect, authorize } = require('../middleware/auth');
const { auditRoute } = require('../utils/audit');

router.use(protect);

router.post('/session', authorize('student'), createPaymentSession);
router.post('/checkout', authorize('student'), checkout);
router.post('/shurjopay/initiate', authorize('student'), initiateShurjoPay);
router.post('/shurjopay/verify', authorize('student'), verifyShurjoPay);
router.post('/shurjopay/cancel', authorize('student'), cancelShurjoPay);
router.get('/my-orders', authorize('student'), getMyOrders);
router.get('/instructor/earnings', authorize('instructor', 'admin'), getInstructorEarnings);
router.get('/admin/all', authorize('admin'), getAllOrdersAdmin);
router.put(
  '/admin/:orderId/decision',
  authorize('admin'),
  auditRoute('order.payment_decided', 'order', ['decision', 'note']),
  decideOrderPayment
);

module.exports = router;
