/**
 * ============================================================
 * SmartLearn LMS - Submission Model
 * ============================================================
 * 
 * Records a student's submission for an Assessment. Stores
 * answers (for MCQ/TF/short-answer), uploaded files (for
 * assignments), and grading results.
 * 
 * Workflow:
 * 1. Student submits → status = 'submitted'
 * 2. Auto-grade (MCQ/TF) or instructor reviews → status = 'graded'
 * 3. Instructor may return for revision → status = 'returned'
 * 
 * @module models/Submission
 */

const mongoose = require('mongoose');

/**
 * Sub-schema for individual question answers within a submission.
 * 
 * @typedef {Object} AnswerEntry
 * @property {ObjectId} question - Reference to the Question
 * @property {number|null} selectedOption - Index of chosen MCQ option
 * @property {string} textAnswer - Text-based answer (short answer / essay)
 */
const answerSchema = new mongoose.Schema(
  {
    /** Reference to the Question being answered */
    question: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Question',
      required: true,
    },

    /**
     * For MCQ questions: the index of the selected option
     * within the question's options array.
     * Null for non-MCQ questions.
     */
    selectedOption: {
      type: Number,
      default: null,
    },

    /**
     * Text answer for short-answer and essay questions.
     * Also stores "true"/"false" for true/false questions.
     */
    textAnswer: {
      type: String,
      default: '',
    },
  },
  {
    /** Disable auto _id for answer subdocuments */
    _id: false,
  }
);

/**
 * @typedef {Object} SubmissionDocument
 * @property {ObjectId} assessment - Reference to the Assessment
 * @property {ObjectId} user - Reference to the submitting student (User)
 * @property {AnswerEntry[]} answers - Array of question answers
 * @property {string} fileUrl - URL to uploaded file (for assignments)
 * @property {number} score - Achieved score after grading
 * @property {number} totalMarks - Maximum possible marks
 * @property {string} status - Submission lifecycle status
 * @property {Date} submittedAt - When the submission was made
 * @property {Date} gradedAt - When the submission was graded
 */
const submissionSchema = new mongoose.Schema(
  {
    /**
     * Reference to the Assessment this submission is for.
     * Required — every submission belongs to an assessment.
     */
    assessment: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Assessment',
      required: [true, 'Submission must reference an assessment'],
    },

    /**
     * Reference to the student (User) who submitted.
     * Required — every submission belongs to a user.
     */
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Submission must have a user'],
    },

    /** Array of answers for each question */
    answers: [answerSchema],

    /**
     * URL to an uploaded file for assignment submissions.
     * Empty string if no file was uploaded.
     */
    fileUrl: {
      type: String,
      default: '',
    },

    /** Score achieved after grading (auto or manual) */
    score: {
      type: Number,
      default: 0,
      min: 0,
    },

    /** Maximum possible marks (copied from Assessment for snapshot) */
    totalMarks: {
      type: Number,
      default: 0,
      min: 0,
    },

    /**
     * Submission lifecycle status:
     * - submitted: Student has submitted, awaiting grading
     * - graded: Submission has been graded
     * - returned: Instructor returned for revision
     */
    status: {
      type: String,
      enum: {
        values: ['submitted', 'graded', 'returned'],
        message: 'Status must be submitted, graded, or returned',
      },
      default: 'submitted',
    },

    /** When the student submitted their answers */
    submittedAt: {
      type: Date,
      default: Date.now,
    },

    /** When the submission was graded (null if not yet graded) */
    gradedAt: {
      type: Date,
    },
  },
  {
    /** Enable automatic createdAt and updatedAt timestamps */
    timestamps: true,
  }
);

/* -------------------------------------------------------
 * COMPOUND INDEX: Prevent duplicate submissions from the
 * same user for the same assessment.
 * ------------------------------------------------------- */
submissionSchema.index({ assessment: 1, user: 1 }, { unique: true });

/**
 * Submission model compiled from the submissionSchema.
 * @type {import('mongoose').Model}
 */
const Submission = mongoose.model('Submission', submissionSchema);

module.exports = Submission;
