/**
 * ============================================================
 * SmartLearn LMS - Reply Model
 * ============================================================
 * 
 * Represents a reply to a Discussion post. Each reply is
 * linked to a specific discussion and the user who posted it.
 * 
 * @module models/Reply
 */

const mongoose = require('mongoose');

/**
 * @typedef {Object} ReplyDocument
 * @property {ObjectId} discussion - Reference to the parent Discussion
 * @property {ObjectId} user - Reference to the User who replied
 * @property {string} content - Reply content text
 * @property {Date} createdAt - When the reply was posted
 */
const replySchema = new mongoose.Schema(
  {
    /** Reference to the Discussion this reply belongs to */
    discussion: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Discussion',
      required: [true, 'Reply must belong to a discussion'],
    },

    /** Reference to the User who posted this reply */
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Reply must have an author'],
    },

    /** The reply content — required, max 5000 chars */
    content: {
      type: String,
      required: [true, 'Reply content is required'],
      maxlength: [5000, 'Reply cannot exceed 5000 characters'],
    },
  },
  {
    /** Enable automatic createdAt and updatedAt timestamps */
    timestamps: true,
  }
);

/* -------------------------------------------------------
 * INDEX: Efficient lookup of replies for a discussion,
 * sorted by creation time.
 * ------------------------------------------------------- */
replySchema.index({ discussion: 1, createdAt: 1 });

/**
 * Reply model compiled from the replySchema.
 * @type {import('mongoose').Model}
 */
const Reply = mongoose.model('Reply', replySchema);

module.exports = Reply;
