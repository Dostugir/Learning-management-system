/**
 * ============================================================
 * SmartLearn LMS - Authentication & Authorization Middleware
 * ============================================================
 * 
 * This module provides two middleware functions:
 * 1. `protect` — Verifies JWT tokens and attaches the
 *    authenticated user to the request object.
 * 2. `authorize` — Restricts access based on user roles
 *    (e.g., admin, instructor, student).
 * 
 * @module middleware/auth
 */

const jwt = require('jsonwebtoken');
const User = require('../models/User');
const { runWithContext } = require('../utils/requestContext');
const { getPlatformSettings } = require('../utils/settingsHelper');

/**
 * Authentication middleware that protects routes by verifying
 * the JWT token provided in the Authorization header.
 * 
 * Expected header format: "Bearer <token>"
 * 
 * On success, the decoded user document (minus password) is
 * attached to `req.user` for downstream middleware/controllers.
 * 
 * @async
 * @function protect
 * @param {import('express').Request} req - Express request object
 * @param {import('express').Response} res - Express response object
 * @param {import('express').NextFunction} next - Express next middleware function
 * @returns {void}
 * 
 * @example
 *   router.get('/profile', protect, getProfile);
 */
const protect = async (req, res, next) => {
  try {
    let token;

    /* -------------------------------------------------------
     * Step 1: Extract token from the Authorization header
     * The header must start with "Bearer " followed by the
     * JWT string.
     * ------------------------------------------------------- */
    if (
      req.headers.authorization &&
      req.headers.authorization.startsWith('Bearer')
    ) {
      // Split "Bearer <token>" and take the token part
      token = req.headers.authorization.split(' ')[1];
    }

    /* -------------------------------------------------------
     * Step 2: If no token was found, deny access
     * ------------------------------------------------------- */
    if (!token) {
      return res.status(401).json({
        success: false,
        message: 'Access denied. No token provided. Please log in.',
      });
    }

    /* -------------------------------------------------------
     * Step 3: Verify and decode the token
     * jwt.verify() throws if the token is expired or invalid.
     * ------------------------------------------------------- */
    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    /* -------------------------------------------------------
     * Step 4: Find the user associated with the token
     * We exclude the password field for security.
     * ------------------------------------------------------- */
    const user = await User.findById(decoded.id).select('-password');

    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'The user belonging to this token no longer exists.',
      });
    }

    /* -------------------------------------------------------
     * Step 5: Check if the user account is still active
     * ------------------------------------------------------- */
    if (!user.isActive) {
      return res.status(401).json({
        success: false,
        message: 'Your account has been deactivated. Contact an admin.',
      });
    }

    /* -------------------------------------------------------
     * Step 6: Attach the user to the request object so
     * downstream handlers can access the authenticated user.
     * ------------------------------------------------------- */
    /* -------------------------------------------------------
     * Step 6: Maintenance mode — only admins keep access
     * ------------------------------------------------------- */
    if (user.role !== 'admin') {
      const settings = await getPlatformSettings();
      if (settings.maintenanceMode) {
        return res.status(503).json({
          success: false,
          maintenance: true,
          message: settings.maintenanceMessage || 'SmartLearn is under scheduled maintenance. Please try again soon.',
        });
      }
    }

    /* -------------------------------------------------------
     * Step 7: Attach the user to the request (and to the async
     * request context used by audit / AI usage logging).
     * ------------------------------------------------------- */
    req.user = user;
    return runWithContext({ user }, () => next());
  } catch (error) {
    /* -------------------------------------------------------
     * Handle specific JWT errors with user-friendly messages
     * ------------------------------------------------------- */
    if (error.name === 'JsonWebTokenError') {
      return res.status(401).json({
        success: false,
        message: 'Invalid token. Please log in again.',
      });
    }

    if (error.name === 'TokenExpiredError') {
      return res.status(401).json({
        success: false,
        message: 'Your session has expired. Please log in again.',
      });
    }

    // Generic server error fallback
    return res.status(500).json({
      success: false,
      message: 'Authentication failed. Server error.',
    });
  }
};

/**
 * Authorization middleware factory that restricts route access
 * to users with specific roles.
 * 
 * Must be used AFTER the `protect` middleware so that `req.user`
 * is available.
 * 
 * @function authorize
 * @param {...string} roles - Allowed roles (e.g., 'admin', 'instructor', 'student')
 * @returns {import('express').RequestHandler} Express middleware function
 * 
 * @example
 *   // Only admins can access this route
 *   router.delete('/users/:id', protect, authorize('admin'), deleteUser);
 * 
 *   // Admins and instructors can access this route
 *   router.post('/courses', protect, authorize('admin', 'instructor'), createCourse);
 */
const authorize = (...roles) => {
  return (req, res, next) => {
    /* -------------------------------------------------------
     * Check if the authenticated user's role is included in
     * the list of allowed roles.
     * ------------------------------------------------------- */
    if (!roles.includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        message: `Access denied. Role '${req.user.role}' is not authorized to access this resource.`,
      });
    }

    // User has the required role — proceed to the next handler
    next();
  };
};

const optionalProtect = async (req, res, next) => {
  try {
    if (
      req.headers.authorization &&
      req.headers.authorization.startsWith('Bearer')
    ) {
      const token = req.headers.authorization.split(' ')[1];
      if (token) {
        const decoded = jwt.verify(token, process.env.JWT_SECRET);
        const user = await User.findById(decoded.id).select('-password');
        if (user && user.isActive) {
          req.user = user;
        }
      }
    }
  } catch {
    // Public fallback when token is missing/expired
  }
  if (req.user) return runWithContext({ user: req.user }, () => next());
  next();
};

module.exports = { protect, authorize, optionalProtect };
