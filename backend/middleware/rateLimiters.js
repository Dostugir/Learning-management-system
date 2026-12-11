/**
 * SmartLearn LMS - Rate limiters (express-rate-limit)
 */
const rateLimit = require('express-rate-limit');

const json = (message) => ({ success: false, message });

const make = (windowMs, limit, message) =>
  rateLimit({
    windowMs,
    limit,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    message: json(message),
  });

module.exports = {
  // Whole API: generous ceiling to stop scripted abuse
  apiLimiter: make(15 * 60 * 1000, 1500, 'Too many requests. Please slow down and try again shortly.'),
  // Login / register: brute-force protection per IP
  authLimiter: make(15 * 60 * 1000, 30, 'Too many sign-in attempts from this network. Try again in 15 minutes.'),
  // Password reset emails
  passwordResetLimiter: make(60 * 60 * 1000, 8, 'Too many reset requests. Try again in an hour.'),
  // OTP verification: allow typos but stop guessing
  otpVerifyLimiter: make(15 * 60 * 1000, 20, 'Too many code attempts. Try again in 15 minutes.'),
  // AI calls cost money: cap per IP per minute
  aiLimiter: make(60 * 1000, 20, 'AI request limit reached. Please wait a minute.'),
  // Stream token minting
  mediaLimiter: make(60 * 1000, 60, 'Too many video requests. Please wait a moment.'),
};
