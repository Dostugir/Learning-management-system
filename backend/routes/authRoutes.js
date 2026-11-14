/**
 * ============================================================
 * SmartLearn LMS - Auth Routes
 * ============================================================
 * 
 * Defines endpoints for user registration, authentication,
 * profile retrieval, and password updates.
 * 
 * @module routes/authRoutes
 */

const express = require('express');
const router = express.Router();
const {
  register,
  login,
  getMe,
  updateProfile,
  changePassword,
} = require('../controllers/authController');
const { protect } = require('../middleware/auth');

// Public routes
router.post('/register', register);
router.post('/login', login);

// Protected routes (requires valid JWT token)
router.get('/me', protect, getMe);
router.get('/profile', protect, getMe);
router.put('/profile', protect, updateProfile);
router.put('/change-password', protect, changePassword);

module.exports = router;
