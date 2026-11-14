/**
 * ============================================================
 * SmartLearn LMS - Course Model
 * ============================================================
 * 
 * Defines the Course schema representing an educational course
 * created by an instructor. Each course can contain multiple
 * modules, which in turn contain lessons.
 * 
 * Features:
 * - Auto-generated slug from the course title using slugify
 * - References the instructor (User) who created it
 * - Tracks enrollment count and average rating
 * - Supports draft/published/archived lifecycle
 * 
 * @module models/Course
 */

const mongoose = require('mongoose');
const slugify = require('slugify');

/**
 * @typedef {Object} CourseDocument
 * @property {string} title - Course title
 * @property {string} slug - URL-friendly slug auto-generated from title
 * @property {string} description - Detailed course description
 * @property {string} category - Course category/subject area
 * @property {string} thumbnail - URL/path to course thumbnail image
 * @property {ObjectId} instructor - Reference to the User who created the course
 * @property {string} status - Course lifecycle status
 * @property {number} price - Course price (0 = free)
 * @property {number} enrollmentCount - Number of enrolled students
 * @property {number} rating - Average course rating (0-5)
 * @property {Date} createdAt - When the course was created
 */
const courseSchema = new mongoose.Schema(
  {
    /** Course title — required, unique, max 200 chars */
    title: {
      type: String,
      required: [true, 'Course title is required'],
      trim: true,
      maxlength: [200, 'Title cannot exceed 200 characters'],
    },

    /**
     * URL-friendly slug auto-generated from the title.
     * Used for SEO-friendly URLs (e.g., /courses/intro-to-nodejs).
     * Set as unique to prevent collisions.
     */
    slug: {
      type: String,
      unique: true,
    },

    /** Detailed course description — required */
    description: {
      type: String,
      required: [true, 'Course description is required'],
      maxlength: [5000, 'Description cannot exceed 5000 characters'],
    },

    /** Course category for filtering and organization */
    category: {
      type: String,
      required: [true, 'Course category is required'],
      trim: true,
    },

    /** URL or file path to the course's thumbnail/cover image */
    thumbnail: {
      type: String,
      default: '',
    },

    /**
     * Reference to the instructor (User) who created this course.
     * Required — every course must have an instructor.
     */
    instructor: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Course must have an instructor'],
    },

    /**
     * Course lifecycle status:
     * - draft: Being created, not visible to students
     * - published: Live and available for enrollment
     * - archived: No longer active, kept for records
     */
    status: {
      type: String,
      enum: {
        values: ['draft', 'published', 'archived'],
        message: 'Status must be draft, published, or archived',
      },
      default: 'draft',
    },

    /**
     * Course price in USD. Defaults to 0 (free).
     * Must be a non-negative number.
     */
    price: {
      type: Number,
      default: 0,
      min: [0, 'Price cannot be negative'],
    },

    /**
     * Total number of students currently enrolled.
     * Incremented/decremented by the enrollment controller.
     */
    enrollmentCount: {
      type: Number,
      default: 0,
      min: 0,
    },

    /**
     * Average course rating from student reviews (0–5).
     * Updated when students rate the course.
     */
    rating: {
      type: Number,
      default: 0,
      min: [0, 'Rating cannot be less than 0'],
      max: [5, 'Rating cannot exceed 5'],
    },
  },
  {
    /** Enable automatic createdAt and updatedAt timestamps */
    timestamps: true,
  }
);

/* -------------------------------------------------------
 * PRE-SAVE HOOK: Generate Slug from Title
 * 
 * Before saving, if the title has been modified, this hook
 * generates a URL-friendly slug using the `slugify` library.
 * It appends a random suffix to ensure uniqueness.
 * ------------------------------------------------------- */
courseSchema.pre('save', function (next) {
  // Only regenerate the slug if the title has changed
  if (!this.isModified('title')) {
    return next();
  }

  // Generate slug: lowercase, remove special chars
  let slug = slugify(this.title, {
    lower: true,      // Convert to lowercase
    strict: true,     // Remove special characters
    trim: true,       // Trim leading/trailing whitespace
  });

  // Append a short random suffix to avoid slug collisions
  const randomSuffix = Math.random().toString(36).substring(2, 7);
  this.slug = `${slug}-${randomSuffix}`;

  next();
});

/* -------------------------------------------------------
 * INDEX: Enable text search on title and description
 * This allows efficient full-text searching of courses.
 * ------------------------------------------------------- */
courseSchema.index({ title: 'text', description: 'text' });

/* -------------------------------------------------------
 * INDEX: Speed up queries filtering by category and status
 * ------------------------------------------------------- */
courseSchema.index({ category: 1, status: 1 });
courseSchema.index({ instructor: 1 });

/**
 * Course model compiled from the courseSchema.
 * @type {import('mongoose').Model}
 */
const Course = mongoose.model('Course', courseSchema);

module.exports = Course;
