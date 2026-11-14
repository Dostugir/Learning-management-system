/**
 * ============================================================
 * SmartLearn LMS - Discussion Model
 * ============================================================
 * 
 * Represents a discussion thread/post within a Course.
 * Students and instructors can create discussion posts to
 * ask questions, share resources, or discuss course content.
 * 
 * Replies to discussions are stored in a separate Reply model.
 * 
 * @module models/Discussion
 */

const mongoose = require('mongoose');

/**
 * @typedef {Object} DiscussionDocument
 * @property {ObjectId} course - Reference to the Course
 * @property {ObjectId} user - Reference to the User who posted
 * @property {string} title - Discussion topic title
 * @property {string} content - Discussion body content
 * @property {boolean} isPinned - Whether the discussion is pinned to top
 * @property {Date} createdAt - When the discussion was created
 */
const discussionSchema = new mongoose.Schema(
  {
    /** Reference to the Course this discussion belongs to */
    course: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Course',
      required: [true, 'Discussion must belong to a course'],
    },

    /** Reference to the User who created this discussion */
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Discussion must have an author'],
    },

    /** Discussion title/topic — required, max 300 chars */
    title: {
      type: String,
      required: [true, 'Discussion title is required'],
      trim: true,
      maxlength: [300, 'Title cannot exceed 300 characters'],
    },

    /** Discussion body content */
    content: {
      type: String,
      required: [true, 'Discussion content is required'],
      maxlength: [10000, 'Content cannot exceed 10000 characters'],
    },

    /**
     * Whether this discussion is pinned to the top of the list.
     * Typically set by instructors for important announcements.
     */
    isPinned: {
      type: Boolean,
      default: false,
    },
  },
  {
    /** Enable automatic createdAt and updatedAt timestamps */
    timestamps: true,
  }
);

/* -------------------------------------------------------
 * INDEX: Efficient lookup of discussions for a course,
 * with pinned items appearing first.
 * ------------------------------------------------------- */
discussionSchema.index({ course: 1, isPinned: -1, createdAt: -1 });

/**
 * Discussion model compiled from the discussionSchema.
 * @type {import('mongoose').Model}
 */
const Discussion = mongoose.model('Discussion', discussionSchema);

module.exports = Discussion;
