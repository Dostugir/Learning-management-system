/**
 * ============================================================
 * SmartLearn LMS - Global Error Handling Middleware
 * ============================================================
 * 
 * This module provides:
 * 1. `AppError` — A custom error class that carries an HTTP
 *    status code alongside the error message.
 * 2. `errorHandler` — Express error-handling middleware that
 *    catches all errors thrown in the app and returns a
 *    consistent JSON response. It handles MySQL-specific
 *    errors (duplicate key, foreign key, syntax) gracefully.
 * 
 * @module middleware/errorHandler
 */

/**
 * Custom application error class that extends the native Error.
 * Allows controllers to throw errors with a specific HTTP
 * status code that the global error handler will use.
 * 
 * @class AppError
 * @extends Error
 * 
 * @param {string} message - Human-readable error message
 * @param {number} statusCode - HTTP status code (e.g., 400, 404, 500)
 * 
 * @example
 *   throw new AppError('Course not found', 404);
 */
class AppError extends Error {
  constructor(message, statusCode) {
    super(message);

    /** @type {number} HTTP status code */
    this.statusCode = statusCode;

    /**
     * @type {string} Status string derived from the code:
     * - 4xx → 'fail' (client error)
     * - 5xx → 'error' (server error)
     */
    this.status = `${statusCode}`.startsWith('4') ? 'fail' : 'error';

    /**
     * @type {boolean} Marks this as an operational (expected) error
     * as opposed to a programming bug. The error handler uses
     * this flag to decide how much detail to expose.
     */
    this.isOperational = true;

    // Capture the stack trace, excluding this constructor from it
    Error.captureStackTrace(this, this.constructor);
  }
}

/**
 * Global Express error-handling middleware.
 * 
 * This function has four parameters (err, req, res, next) which
 * tells Express to treat it as an error handler rather than a
 * normal middleware.
 * 
 * It inspects the error type and normalizes the response so
 * the client always receives a consistent JSON structure:
 * 
 *   { success: false, message: "...", [errors: [...]] }
 * 
 * @function errorHandler
 * @param {Error} err - The error object
 * @param {import('express').Request} req - Express request object
 * @param {import('express').Response} res - Express response object
 * @param {import('express').NextFunction} next - Express next function
 * @returns {void}
 */
const errorHandler = (err, req, res, next) => {
  /* -------------------------------------------------------
   * Default values — if no statusCode was set, assume 500
   * (Internal Server Error).
   * ------------------------------------------------------- */
  err.statusCode = err.statusCode || 500;
  err.message = err.message || 'Internal Server Error';

  /* -------------------------------------------------------
   * Log the full error in development for debugging.
   * In production, you might send this to a logging service.
   * ------------------------------------------------------- */
  if (process.env.NODE_ENV === 'development') {
    console.error('❌ ERROR:', {
      message: err.message,
      statusCode: err.statusCode,
      stack: err.stack,
    });
  }

  /* -------------------------------------------------------
   * Handle MySQL Duplicate Key Errors (ER_DUP_ENTRY / 1062)
   * 
   * These occur when a UNIQUE index constraint is violated
   * (e.g., registering with an email that already exists).
   * ------------------------------------------------------- */
  if (err.code === 'ER_DUP_ENTRY' || err.errno === 1062 || err.code === 11000) {
    const match = err.message ? err.message.match(/Duplicate entry '([^']+)' for key '([^']+)'/) : null;
    const value = match ? match[1] : 'Value';
    const key = match ? match[2] : 'field';

    return res.status(400).json({
      success: false,
      message: `Duplicate entry '${value}' already exists for ${key}. Please use a different value.`,
    });
  }

  /* -------------------------------------------------------
   * Handle MySQL Foreign Key Constraint Failures (1452)
   * ------------------------------------------------------- */
  if (err.code === 'ER_NO_REFERENCED_ROW_2' || err.errno === 1452) {
    return res.status(400).json({
      success: false,
      message: 'Referenced relational record does not exist in the database.',
    });
  }

  /* -------------------------------------------------------
   * Handle Schema / Field Validation Errors
   * ------------------------------------------------------- */
  if (err.name === 'ValidationError' && err.errors) {
    const messages = Object.values(err.errors).map((val) => val.message);
    return res.status(400).json({
      success: false,
      message: 'Validation Error',
      errors: messages,
    });
  }

  /* -------------------------------------------------------
   * Handle Invalid ID / Cast Errors
   * ------------------------------------------------------- */
  if (err.name === 'CastError') {
    return res.status(400).json({
      success: false,
      message: `Invalid identifier: '${err.value}'. Expected a valid record ID.`,
    });
  }

  /* -------------------------------------------------------
   * Handle JWT Errors — although these are mostly caught in
   * the auth middleware, they can bubble up here too.
   * ------------------------------------------------------- */
  if (err.name === 'JsonWebTokenError') {
    return res.status(401).json({
      success: false,
      message: 'Invalid token. Please log in again.',
    });
  }

  if (err.name === 'TokenExpiredError') {
    return res.status(401).json({
      success: false,
      message: 'Your session has expired. Please log in again.',
    });
  }

  /* -------------------------------------------------------
   * Default Error Response
   * 
   * For operational (expected) errors, send the actual message.
   * For unexpected programming errors, send a generic message
   * to avoid leaking internal details to the client.
   * ------------------------------------------------------- */
  return res.status(err.statusCode).json({
    success: false,
    message: err.isOperational ? err.message : 'Something went wrong on the server.',
    // Include the stack trace only in development mode
    ...(process.env.NODE_ENV === 'development' && { stack: err.stack }),
  });
};

module.exports = { AppError, errorHandler };
