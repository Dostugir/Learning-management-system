/**
 * ============================================================
 * SmartLearn LMS - Notification Model
 * ============================================================
 * 
 * Stores in-app notifications for users. Notifications are
 * created when significant events occur (enrollment, grading,
 * new discussions, etc.) and can be marked as read by the user.
 * 
 * @module models/Notification
 */

const mongoose = require('mongoose');

/**
 * @typedef {Object} NotificationDocument
 * @property {ObjectId} user - Reference to the User to notify
 * @property {string} title - Notification title
 * @property {string} message - Notification body message
 * @property {string} type - Notification type: info, success, warning, error
 * @property {boolean} isRead - Whether the user has read this notification
 * @property {string} link - Optional link/path for navigation
 * @property {Date} createdAt - When the notification was created
 */
const notificationSchema = new mongoose.Schema(
  {
    /** Reference to the User who receives this notification */
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Notification must have a recipient user'],
    },

    /** Short notification title — required */
    title: {
      type: String,
      required: [true, 'Notification title is required'],
      trim: true,
      maxlength: [200, 'Title cannot exceed 200 characters'],
    },

    /** Detailed notification message */
    message: {
      type: String,
      required: [true, 'Notification message is required'],
      maxlength: [1000, 'Message cannot exceed 1000 characters'],
    },

    /**
     * Visual type/severity of the notification:
     * - info: General information (blue)
     * - success: Positive outcome (green)
     * - warning: Caution/attention needed (yellow)
     * - error: Something went wrong (red)
     */
    type: {
      type: String,
      enum: {
        values: ['info', 'success', 'warning', 'error'],
        message: 'Type must be info, success, warning, or error',
      },
      default: 'info',
    },

    /** Whether the user has read/acknowledged this notification */
    isRead: {
      type: Boolean,
      default: false,
    },

    /**
     * Optional URL or route path that the notification links to.
     * Clicking the notification navigates the user to this path.
     */
    link: {
      type: String,
      default: '',
    },
  },
  {
    /** Enable automatic createdAt and updatedAt timestamps */
    timestamps: true,
  }
);

/* -------------------------------------------------------
 * INDEX: Efficient lookup of unread notifications for a user,
 * sorted by newest first.
 * ------------------------------------------------------- */
notificationSchema.index({ user: 1, isRead: 1, createdAt: -1 });

/**
 * Notification model compiled from the notificationSchema.
 * @type {import('mongoose').Model}
 */
const Notification = mongoose.model('Notification', notificationSchema);

module.exports = Notification;
