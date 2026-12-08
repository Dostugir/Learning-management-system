/**
 * ============================================================
 * SmartLearn LMS - Utility Helper Functions
 * ============================================================
 * 
 * This module provides reusable utility functions used across
 * the application, including notification creation, percentage
 * calculation, certificate number generation, and pagination.
 * 
 * @module utils/helpers
 */

const Notification = require('../models/Notification');
const { emitToUser } = require('./realtime');

/**
 * Creates a new notification record in the database.
 * Used by controllers to notify users about important events
 * (e.g., new enrollment, grade posted, course update).
 * 
 * @async
 * @function createNotification
 * @param {string} userId - User primary key ID (_id) of the user to notify
 * @param {string} title - Short notification title
 * @param {string} message - Detailed notification message
 * @param {string} [type='info'] - Notification type: 'info', 'success', 'warning', 'error'
 * @param {string} [link=''] - Optional URL/path the notification links to
 * @returns {Promise<Object>} The created Notification document
 * 
 * @example
 *   await createNotification(
 *     studentId,
 *     'Enrollment Confirmed',
 *     'You have been enrolled in "Intro to Node.js"',
 *     'success',
 *     '/courses/abc123'
 *   );
 */
const createNotification = async (userId, title, message, type = 'info', link = '') => {
  try {
    const notification = await Notification.create({
      user: userId,
      title,
      message,
      type,
      link,
    });

    // Live push to the user's private Socket.io room (no-op when offline)
    emitToUser(userId, 'notification:new', {
      _id: notification._id,
      title,
      message,
      type,
      link,
      isRead: false,
      createdAt: notification.createdAt || new Date(),
    });

    return notification;
  } catch (error) {
    // Log the error but don't throw — notifications are non-critical
    // and should not break the main business logic flow.
    console.error('⚠️ Failed to create notification:', error.message);
    return null;
  }
};

/**
 * Calculates a percentage from a score and a total.
 * Returns a number rounded to two decimal places.
 * 
 * @function calculatePercentage
 * @param {number} score - The achieved score
 * @param {number} total - The maximum possible score
 * @returns {number} The percentage (0–100), or 0 if total is 0
 * 
 * @example
 *   calculatePercentage(85, 100);  // => 85.00
 *   calculatePercentage(7, 10);    // => 70.00
 *   calculatePercentage(0, 0);     // => 0
 */
const calculatePercentage = (score, total) => {
  // Guard against division by zero
  if (total === 0) return 0;

  // Calculate and round to two decimal places
  return parseFloat(((score / total) * 100).toFixed(2));
};

/**
 * Generates a unique certificate number string.
 * Format: CERT-<timestamp>-<random4hex>
 * 
 * This produces a human-readable, virtually unique certificate
 * identifier combining the current timestamp with randomness.
 * 
 * @function generateCertificateNumber
 * @returns {string} A unique certificate number
 * 
 * @example
 *   generateCertificateNumber(); // => "CERT-1698765432100-A3F2"
 */
const generateCertificateNumber = () => {
  // Current timestamp in milliseconds for ordering and uniqueness
  const timestamp = Date.now();

  // Random 4-character hex string for additional uniqueness
  const randomPart = Math.random().toString(16).substring(2, 6).toUpperCase();

  return `CERT-${timestamp}-${randomPart}`;
};

/**
 * Applies pagination to a model query and returns both
 * the paginated results and pagination metadata.
 * 
 * @async
 * @function paginateResults
 * @param {Object} query - A model query builder instance (not yet executed)
 * @param {number|string} [page=1] - The page number to retrieve (1-indexed)
 * @param {number|string} [limit=10] - Number of documents per page
 * @returns {Promise<Object>} Object containing:
 *   - {Array} results - The documents for the requested page
 *   - {Object} pagination - Metadata about the pagination state
 *     - {number} currentPage - The current page number
 *     - {number} totalPages - Total number of pages
 *     - {number} totalResults - Total number of matching documents
 *     - {number} limit - Documents per page
 *     - {boolean} hasNextPage - Whether a next page exists
 *     - {boolean} hasPrevPage - Whether a previous page exists
 * 
 * @example
 *   const query = Course.find({ status: 'published' });
 *   const { results, pagination } = await paginateResults(query, 2, 10);
 */
const paginateResults = async (query, page = 1, limit = 10) => {
  // Parse and clamp page/limit to valid integers
  const pageNum = Math.max(1, parseInt(page, 10) || 1);
  const limitNum = Math.max(1, Math.min(100, parseInt(limit, 10) || 10)); // Max 100 per page

  // Calculate how many documents to skip
  const skip = (pageNum - 1) * limitNum;

  /* -------------------------------------------------------
   * Count total matching documents.
   * We clone the query so the count doesn't consume the
   * original query's cursor.
   * ------------------------------------------------------- */
  const totalResults = await query.model.countDocuments(query.getFilter());

  // Calculate total pages
  const totalPages = Math.ceil(totalResults / limitNum);

  /* -------------------------------------------------------
   * Execute the paginated query with skip & limit.
   * ------------------------------------------------------- */
  const results = await query.skip(skip).limit(limitNum);

  return {
    results,
    pagination: {
      currentPage: pageNum,
      totalPages,
      totalResults,
      limit: limitNum,
      hasNextPage: pageNum < totalPages,
      hasPrevPage: pageNum > 1,
    },
  };
};

/**
 * Letter grade on the Bangladesh UGC uniform grading scale.
 * @param {number} percentage 0–100
 * @returns {string}
 */
const computeLetterGrade = (percentage) => {
  const p = Number(percentage) || 0;
  if (p >= 80) return 'A+';
  if (p >= 75) return 'A';
  if (p >= 70) return 'A-';
  if (p >= 65) return 'B+';
  if (p >= 60) return 'B';
  if (p >= 55) return 'B-';
  if (p >= 50) return 'C+';
  if (p >= 45) return 'C';
  if (p >= 40) return 'D';
  return 'F';
};

module.exports = {
  computeLetterGrade,
  createNotification,
  calculatePercentage,
  generateCertificateNumber,
  paginateResults,
};
