/**
 * ============================================================
 * SmartLearn LMS - Module Model
 * ============================================================
 * 
 * A Module represents a logical section/chapter within a Course.
 * Modules contain an ordered list of Lessons and provide
 * organizational structure for course content.
 * 
 * @module models/Module
 */

const mongoose = require('mongoose');

/**
 * @typedef {Object} ModuleDocument
 * @property {ObjectId} course - Reference to the parent Course
 * @property {string} title - Module title
 * @property {string} description - Module description
 * @property {number} order - Display order within the course
 * @property {Date} createdAt - When the module was created
 */
const moduleSchema = new mongoose.Schema(
  {
    /**
     * Reference to the Course this module belongs to.
     * Required — a module cannot exist without a course.
     */
    course: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Course',
      required: [true, 'Module must belong to a course'],
    },

    /** Module title — required, max 200 chars */
    title: {
      type: String,
      required: [true, 'Module title is required'],
      trim: true,
      maxlength: [200, 'Module title cannot exceed 200 characters'],
    },

    /** Optional description explaining what this module covers */
    description: {
      type: String,
      maxlength: [2000, 'Description cannot exceed 2000 characters'],
      default: '',
    },

    /**
     * Determines the display order of this module within its
     * parent course. Lower numbers appear first.
     */
    order: {
      type: Number,
      required: [true, 'Module order is required'],
      min: [0, 'Order must be a non-negative number'],
    },
  },
  {
    /** Enable automatic createdAt and updatedAt timestamps */
    timestamps: true,
  }
);

/* -------------------------------------------------------
 * COMPOUND INDEX: Efficient lookup of modules for a course,
 * sorted by their display order.
 * ------------------------------------------------------- */
moduleSchema.index({ course: 1, order: 1 });

/**
 * Module model compiled from the moduleSchema.
 * @type {import('mongoose').Model}
 */
const Module = mongoose.model('Module', moduleSchema);

module.exports = Module;
