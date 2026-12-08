/**
 * ============================================================
 * SmartLearn LMS - Notification Routes
 * ============================================================
 * 
 * Defines endpoints for user notifications and read statuses.
 * 
 * @module routes/notificationRoutes
 */

const express = require('express');
const router = express.Router();
const {
  getMyNotifications,
  markAsRead,
  markAllAsRead,
  deleteNotification,
} = require('../controllers/notificationController');
const { protect } = require('../middleware/auth');

router.use(protect);

router.get('/', getMyNotifications);
router.put('/read-all', markAllAsRead);
router.put('/:id/read', markAsRead);
router.delete('/:id', deleteNotification);

module.exports = router;
