/**
 * ============================================================
 * SmartLearn LMS - Question Model
 * ============================================================
 * 
 * Represents a single question within an Assessment.
 * Supports multiple question types: MCQ, True/False,
 * Short Answer, and Essay.
 * 
 * MCQ questions store their options with correctness flags.
 * Non-MCQ questions store a correctAnswer string for
 * auto-grading (short answer) or reference (essay).
 * 
 * @module models/Question
 */

const mongoose = require('mongoose');

/**
 * Sub-schema for MCQ option entries.
 * Each option has a text label and a boolean indicating
 * whether it is the correct answer.
 * 
 * @typedef {Object} OptionEntry
 * @property {string} text - The option text
 * @property {boolean} isCorrect - Whether this is the correct option
 */
const optionSchema = new mongoose.Schema(
  {
    /** The text content of this option */
    text: {
      type: String,
      required: [true, 'Option text is required'],
      trim: true,
    },

    /** Whether this option is the correct answer */
    isCorrect: {
      type: Boolean,
      default: false,
    },
  },
  {
    /** Disable the automatic _id for subdocuments to keep data lean */
    _id: true,
  }
);

/**
 * @typedef {Object} QuestionDocument
 * @property {ObjectId} assessment - Reference to the parent Assessment
 * @property {string} questionText - The question prompt
 * @property {string} type - Question type: mcq, truefalse, shortanswer, essay
 * @property {OptionEntry[]} options - Answer options (for MCQ questions)
 * @property {string} correctAnswer - Correct answer text (for non-MCQ questions)
 * @property {number} marks - Points this question is worth
 * @property {string} explanation - Explanation shown after answering
 * @property {number} order - Display order within the assessment
 */
const questionSchema = new mongoose.Schema(
  {
    /**
     * Reference to the Assessment this question belongs to.
     * Required — every question must belong to an assessment.
     */
    assessment: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Assessment',
      required: [true, 'Question must belong to an assessment'],
    },

    /** The question text/prompt — required */
    questionText: {
      type: String,
      required: [true, 'Question text is required'],
      trim: true,
    },

    /**
     * Question type:
     * - mcq: Multiple Choice Question (uses options array)
     * - truefalse: True/False question (uses correctAnswer)
     * - shortanswer: Short text answer (uses correctAnswer)
     * - essay: Long-form answer (manually graded)
     */
    type: {
      type: String,
      enum: {
        values: ['mcq', 'truefalse', 'shortanswer', 'essay'],
        message: 'Type must be mcq, truefalse, shortanswer, or essay',
      },
      required: [true, 'Question type is required'],
    },

    /**
     * Array of answer options for MCQ questions.
     * Each option includes text and whether it's correct.
     * Typically 2–6 options per question.
     */
    options: [optionSchema],

    /**
     * The correct answer for non-MCQ questions:
     * - truefalse: "true" or "false"
     * - shortanswer: The expected answer text
     * - essay: Reference/model answer (for grading guidance)
     */
    correctAnswer: {
      type: String,
      default: '',
    },

    /** How many marks this question is worth */
    marks: {
      type: Number,
      required: [true, 'Question marks value is required'],
      min: [1, 'Marks must be at least 1'],
    },

    /**
     * Explanation or rationale for the correct answer.
     * Shown to students after they submit their answers.
     */
    explanation: {
      type: String,
      default: '',
    },

    /**
     * Display order of this question within the assessment.
     * Lower numbers appear first.
     */
    order: {
      type: Number,
      default: 0,
      min: 0,
    },
  },
  {
    /** Enable automatic createdAt and updatedAt timestamps */
    timestamps: true,
  }
);

/* -------------------------------------------------------
 * COMPOUND INDEX: Efficient lookup and ordering of questions
 * within an assessment.
 * ------------------------------------------------------- */
questionSchema.index({ assessment: 1, order: 1 });

/**
 * Question model compiled from the questionSchema.
 * @type {import('mongoose').Model}
 */
const Question = mongoose.model('Question', questionSchema);

module.exports = Question;
