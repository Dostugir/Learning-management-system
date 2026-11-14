/**
 * ============================================================
 * SmartLearn LMS - Assessment Model
 * ============================================================
 * 
 * Defines the Assessment schema for quizzes, assignments, and
 * exams. Each assessment belongs to a Course and contains
 * metadata about grading, timing, and publication status.
 * 
 * Questions are stored in a separate Question model and
 * reference back to the assessment.
 * 
 * @module models/Assessment
 */

const mongoose = require('mongoose');

/**
 * @typedef {Object} AssessmentDocument
 * @property {ObjectId} course - Reference to the parent Course
 * @property {string} title - Assessment title
 * @property {string} description - Instructions or description
 * @property {string} type - Assessment type: quiz, assignment, or exam
 * @property {number} totalMarks - Maximum possible marks
 * @property {number} passingMarks - Minimum marks to pass
 * @property {number} duration - Time limit in minutes
 * @property {Date} dueDate - Submission deadline
 * @property {boolean} isPublished - Whether visible to students
 * @property {Date} createdAt - When the assessment was created
 */
const assessmentSchema = new mongoose.Schema(
  {
    /**
     * Reference to the Course this assessment belongs to.
     * Required — every assessment must belong to a course.
     */
    course: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Course',
      required: [true, 'Assessment must belong to a course'],
    },

    /** Assessment title — required, max 200 chars */
    title: {
      type: String,
      required: [true, 'Assessment title is required'],
      trim: true,
      maxlength: [200, 'Title cannot exceed 200 characters'],
    },

    /** Instructions or description for the assessment */
    description: {
      type: String,
      maxlength: [5000, 'Description cannot exceed 5000 characters'],
      default: '',
    },

    /**
     * Type of assessment:
     * - quiz: Short, typically auto-graded
     * - assignment: Longer work, may require manual grading
     * - exam: Timed, comprehensive evaluation
     */
    type: {
      type: String,
      enum: {
        values: ['quiz', 'assignment', 'exam'],
        message: 'Type must be quiz, assignment, or exam',
      },
      required: [true, 'Assessment type is required'],
    },

    /** Maximum possible marks for this assessment */
    totalMarks: {
      type: Number,
      required: [true, 'Total marks is required'],
      min: [1, 'Total marks must be at least 1'],
    },

    /** Minimum marks required to pass this assessment */
    passingMarks: {
      type: Number,
      required: [true, 'Passing marks is required'],
      min: [0, 'Passing marks cannot be negative'],
    },

    /**
     * Time limit for the assessment in minutes.
     * 0 means no time limit.
     */
    duration: {
      type: Number,
      default: 0,
      min: [0, 'Duration cannot be negative'],
    },

    /** Submission deadline — optional */
    dueDate: {
      type: Date,
    },

    /**
     * Publication status.
     * Unpublished assessments are only visible to the instructor.
     * Published assessments are visible to enrolled students.
     */
    isPublished: {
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
 * INDEX: Efficient lookup of assessments for a course.
 * ------------------------------------------------------- */
assessmentSchema.index({ course: 1 });

/**
 * Assessment model compiled from the assessmentSchema.
 * @type {import('mongoose').Model}
 */
const Assessment = mongoose.model('Assessment', assessmentSchema);

module.exports = Assessment;
