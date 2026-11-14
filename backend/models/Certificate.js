/**
 * ============================================================
 * SmartLearn LMS - Certificate Model
 * ============================================================
 * 
 * Represents a certificate of completion issued to a student
 * after they successfully complete a course. Each certificate
 * has a unique, auto-generated certificate number.
 * 
 * @module models/Certificate
 */

const mongoose = require('mongoose');

/**
 * @typedef {Object} CertificateDocument
 * @property {ObjectId} user - Reference to the student (User)
 * @property {ObjectId} course - Reference to the completed Course
 * @property {string} certificateNumber - Unique auto-generated ID
 * @property {Date} issueDate - When the certificate was issued
 * @property {string} grade - Final grade/letter (e.g., A, B+, Pass)
 */
const certificateSchema = new mongoose.Schema(
  {
    /** Reference to the student who earned this certificate */
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Certificate must reference a user'],
    },

    /** Reference to the completed Course */
    course: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Course',
      required: [true, 'Certificate must reference a course'],
    },

    /**
     * Unique certificate number for verification.
     * Auto-generated using the generateCertificateNumber helper.
     * Format: CERT-<timestamp>-<random>
     */
    certificateNumber: {
      type: String,
      unique: true,
      required: [true, 'Certificate number is required'],
    },

    /** Date when the certificate was issued */
    issueDate: {
      type: Date,
      default: Date.now,
    },

    /**
     * Final grade or classification.
     * Examples: "A", "B+", "Pass", "Distinction"
     */
    grade: {
      type: String,
      default: '',
    },
  },
  {
    /** Enable automatic createdAt and updatedAt timestamps */
    timestamps: true,
  }
);

/* -------------------------------------------------------
 * COMPOUND INDEX: Prevent issuing multiple certificates
 * for the same user-course combination.
 * ------------------------------------------------------- */
certificateSchema.index({ user: 1, course: 1 }, { unique: true });

/**
 * Certificate model compiled from the certificateSchema.
 * @type {import('mongoose').Model}
 */
const Certificate = mongoose.model('Certificate', certificateSchema);

module.exports = Certificate;
