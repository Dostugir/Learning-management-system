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
  verifySignup,
  resendSignupCode,
  verifyResetOtp,
  forgotPassword,
  resetPassword,
  register,
  login,
  getMe,
  updateProfile,
  changePassword,
} = require('../controllers/authController');
const { protect } = require('../middleware/auth');
const { rules } = require('../middleware/validate');
const { authLimiter, passwordResetLimiter, otpVerifyLimiter } = require('../middleware/rateLimiters');

// Public routes (rate limited + validated)
router.post('/register', authLimiter, rules.register, register);
router.post('/register/verify', otpVerifyLimiter, rules.verifyOtp, verifySignup);
router.post('/register/resend', passwordResetLimiter, rules.forgotPassword, resendSignupCode);
router.post('/login', authLimiter, rules.login, login);
router.post('/forgot-password', passwordResetLimiter, rules.forgotPassword, forgotPassword);
router.post('/verify-reset-otp', otpVerifyLimiter, rules.verifyOtp, verifyResetOtp);
router.post('/reset-password/:token', passwordResetLimiter, rules.resetPassword, resetPassword);

// Protected routes (requires valid JWT token)
router.get('/me', protect, getMe);
router.get('/profile', protect, getMe);
router.put('/profile', protect, updateProfile);
router.put('/change-password', protect, rules.changePassword, changePassword);

module.exports = router;
