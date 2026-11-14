/**
 * ============================================================
 * SmartLearn LMS - Lesson Model
 * ============================================================
 * 
 * A Lesson is the smallest unit of educational content. Each
 * lesson belongs to a Module and can contain video, PDF, text,
 * or link-based content.
 * 
 * @module models/Lesson
 */

const mongoose = require('mongoose');

/**
 * @typedef {Object} LessonDocument
 * @property {ObjectId} module - Reference to the parent Module
 * @property {string} title - Lesson title
 * @property {string} content - Rich text content (for text-based lessons)
 * @property {string} contentType - Type of content: video, pdf, text, or link
 * @property {string} contentUrl - URL to external/uploaded content
 * @property {number} duration - Estimated duration in minutes
 * @property {number} order - Display order within the module
 * @property {Date} createdAt - When the lesson was created
 */
const lessonSchema = new mongoose.Schema(
  {
    /**
     * Reference to the Module this lesson belongs to.
     * Required — a lesson cannot exist without a module.
     */
    module: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Module',
      required: [true, 'Lesson must belong to a module'],
    },

    /** Lesson title — required, max 200 chars */
    title: {
      type: String,
      required: [true, 'Lesson title is required'],
      trim: true,
      maxlength: [200, 'Lesson title cannot exceed 200 characters'],
    },

    /**
     * Rich text content for text-based lessons.
     * Can contain HTML/Markdown for rendering in the frontend.
     */
    content: {
      type: String,
      default: '',
    },

    /**
     * Type of content this lesson contains:
     * - video: Video file or stream
     * - pdf: PDF document
     * - text: Rich text content (stored in `content` field)
     * - link: External resource URL
     */
    contentType: {
      type: String,
      enum: {
        values: ['video', 'pdf', 'text', 'link'],
        message: 'Content type must be video, pdf, text, or link',
      },
      required: [true, 'Content type is required'],
    },

    /**
     * URL pointing to the content resource.
     * For video/pdf types, this is the file URL.
     * For link type, this is the external resource URL.
     */
    contentUrl: {
      type: String,
      default: '',
    },

    /**
     * Estimated duration of the lesson in minutes.
     * Used for progress tracking and time estimates.
     */
    duration: {
      type: Number,
      default: 0,
      min: [0, 'Duration cannot be negative'],
    },

    /**
     * Display order of this lesson within its parent module.
     * Lower numbers appear first.
     */
    order: {
      type: Number,
      required: [true, 'Lesson order is required'],
      min: [0, 'Order must be a non-negative number'],
    },
  },
  {
    /** Enable automatic createdAt and updatedAt timestamps */
    timestamps: true,
  }
);

/* -------------------------------------------------------
 * COMPOUND INDEX: Efficient lookup of lessons in a module,
 * sorted by their display order.
 * ------------------------------------------------------- */
lessonSchema.index({ module: 1, order: 1 });

/**
 * Lesson model compiled from the lessonSchema.
 * @type {import('mongoose').Model}
 */
const Lesson = mongoose.model('Lesson', lessonSchema);

module.exports = Lesson;
