/**
 * ============================================================
 * SmartLearn LMS - Submission Routes
 * ============================================================
 * 
 * Defines endpoints for submitting assessments, auto-grading,
 * and instructor grading reviews.
 * 
 * @module routes/submissionRoutes
 */

const express = require('express');
const router = express.Router();
const {
  getInstructorSubmissionQueue,
  submitAssessment,
  getMySubmissions,
  getSubmissionsForAssessment,
  gradeSubmission,
} = require('../controllers/submissionController');
const { protect, authorize } = require('../middleware/auth');

router.use(protect);

router.post('/', authorize('student'), submitAssessment);
router.get('/my-submissions', getMySubmissions);
router.get('/instructor/queue', authorize('instructor', 'admin'), getInstructorSubmissionQueue);
router.get('/assessment/:assessmentId', authorize('instructor', 'admin'), getSubmissionsForAssessment);
router.put('/grade/:submissionId', authorize('instructor', 'admin'), gradeSubmission);

module.exports = router;
