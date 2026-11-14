/**
 * ============================================================
 * SmartLearn LMS - Grade Model
 * ============================================================
 * 
 * Represents a finalized grade record for a student's submission.
 * Created when an instructor grades a submission (or auto-graded
 * for MCQ/TF assessments). Stores the score, percentage,
 * instructor feedback, and who graded it.
 * 
 * @module models/Grade
 */

const mongoose = require('mongoose');

/**
 * @typedef {Object} GradeDocument
 * @property {ObjectId} submission - Reference to the graded Submission
 * @property {ObjectId} user - Reference to the student (User)
 * @property {ObjectId} course - Reference to the Course
 * @property {number} score - Points earned
 * @property {number} totalMarks - Maximum possible points
 * @property {number} percentage - Score as a percentage (0–100)
 * @property {string} feedback - Instructor's feedback comments
 * @property {ObjectId} gradedBy - Reference to the grading instructor (User)
 * @property {Date} gradedAt - When the grade was recorded
 */
const gradeSchema = new mongoose.Schema(
  {
    /** Reference to the Submission that was graded */
    submission: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Submission',
      required: [true, 'Grade must reference a submission'],
    },

    /** Reference to the student who received the grade */
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Grade must reference a user'],
    },

    /** Reference to the Course for easy grade lookups by course */
    course: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Course',
      required: [true, 'Grade must reference a course'],
    },

    /** Points earned by the student */
    score: {
      type: Number,
      required: [true, 'Score is required'],
      min: 0,
    },

    /** Maximum possible points for the assessment */
    totalMarks: {
      type: Number,
      required: [true, 'Total marks is required'],
      min: 1,
    },

    /** Calculated percentage (score / totalMarks * 100) */
    percentage: {
      type: Number,
      required: [true, 'Percentage is required'],
      min: 0,
      max: 100,
    },

    /** Instructor's feedback comments on the submission */
    feedback: {
      type: String,
      default: '',
      maxlength: [2000, 'Feedback cannot exceed 2000 characters'],
    },

    /**
     * Reference to the instructor (User) who graded this.
     * Null for auto-graded submissions.
     */
    gradedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
    },

    /** Timestamp of when the grade was recorded */
    gradedAt: {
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
 * INDEXES: Efficient lookup of grades by user/course/submission.
 * ------------------------------------------------------- */
gradeSchema.index({ user: 1, course: 1 });
gradeSchema.index({ submission: 1 });

/**
 * Grade model compiled from the gradeSchema.
 * @type {import('mongoose').Model}
 */
const Grade = mongoose.model('Grade', gradeSchema);

module.exports = Grade;
