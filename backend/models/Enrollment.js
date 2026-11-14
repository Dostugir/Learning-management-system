/**
 * ============================================================
 * SmartLearn LMS - Enrollment Model
 * ============================================================
 * 
 * Tracks student enrollments in courses. Each enrollment
 * records the student, the course, progress percentage,
 * which lessons have been completed, and the enrollment status.
 * 
 * A compound unique index on (user, course) prevents duplicate
 * enrollments.
 * 
 * @module models/Enrollment
 */

const mongoose = require('mongoose');

/**
 * @typedef {Object} EnrollmentDocument
 * @property {ObjectId} user - Reference to the enrolled student (User)
 * @property {ObjectId} course - Reference to the enrolled Course
 * @property {string} status - Enrollment status: active, completed, dropped
 * @property {number} progress - Completion percentage (0–100)
 * @property {ObjectId[]} completedLessons - Array of completed Lesson IDs
 * @property {Date} enrolledAt - When the student enrolled
 */
const enrollmentSchema = new mongoose.Schema(
  {
    /**
     * Reference to the student (User) who enrolled.
     * Required — every enrollment belongs to a user.
     */
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Enrollment must have a user'],
    },

    /**
     * Reference to the Course the student enrolled in.
     * Required — every enrollment belongs to a course.
     */
    course: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Course',
      required: [true, 'Enrollment must have a course'],
    },

    /**
     * Current enrollment status:
     * - active: Student is actively taking the course
     * - completed: Student has finished the course
     * - dropped: Student has dropped/withdrawn from the course
     */
    status: {
      type: String,
      enum: {
        values: ['active', 'completed', 'dropped'],
        message: 'Status must be active, completed, or dropped',
      },
      default: 'active',
    },

    /**
     * Overall completion progress as a percentage (0–100).
     * Automatically recalculated when lessons are completed.
     */
    progress: {
      type: Number,
      default: 0,
      min: [0, 'Progress cannot be less than 0'],
      max: [100, 'Progress cannot exceed 100'],
    },

    /**
     * Array of Lesson ObjectIds that the student has completed.
     * Used to calculate progress and track individual lesson completion.
     */
    completedLessons: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Lesson',
      },
    ],

    /**
     * Timestamp of when the student enrolled in the course.
     * Defaults to the current date/time.
     */
    enrolledAt: {
      type: Date,
      default: Date.now,
    },
  },
  {
    /** Enable automatic createdAt and updatedAt timestamps */
    timestamps: true,
  }
);

/* -------------------------------------------------------
 * COMPOUND UNIQUE INDEX: Prevents a student from enrolling
 * in the same course more than once.
 * ------------------------------------------------------- */
enrollmentSchema.index({ user: 1, course: 1 }, { unique: true });

/**
 * Enrollment model compiled from the enrollmentSchema.
 * @type {import('mongoose').Model}
 */
const Enrollment = mongoose.model('Enrollment', enrollmentSchema);

module.exports = Enrollment;
