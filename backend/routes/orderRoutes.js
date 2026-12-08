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
  checkout,
  getMyOrders,
  getInstructorEarnings,
  getAllOrdersAdmin,
  decideOrderPayment,
} = require('../controllers/orderController');
const { protect, authorize } = require('../middleware/auth');

router.use(protect);

router.post('/checkout', authorize('student'), checkout);
router.get('/my-orders', authorize('student'), getMyOrders);
router.get('/instructor/earnings', authorize('instructor', 'admin'), getInstructorEarnings);
router.get('/admin/all', authorize('admin'), getAllOrdersAdmin);
router.put('/admin/:orderId/decision', authorize('admin'), decideOrderPayment);

module.exports = router;
