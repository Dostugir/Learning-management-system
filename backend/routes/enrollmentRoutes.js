/**
 * ============================================================
 * SmartLearn Academy - Enrollment Routes
 * ============================================================
 */

const express = require('express');
const router = express.Router();
const {
  enrollInCourse,
  getMyEnrollments,
  getCourseEnrollments,
  getInstructorRoster,
  updateProgress,
  updateStudyGoal,
  getLessonNote,
  saveLessonNote,
  dropCourse,
  getMyCertificates,
  verifyCertificate,
  getLeaderboard,
} = require('../controllers/enrollmentController');
const { protect, authorize } = require('../middleware/auth');

// Public endpoints
router.get('/verify-certificate/:certNumber', verifyCertificate);
router.get('/leaderboard', getLeaderboard);

// Protected endpoints
router.use(protect);

router.post('/enroll', authorize('student'), enrollInCourse);
router.get('/my-enrollments', getMyEnrollments);
router.get('/my-certificates', authorize('student'), getMyCertificates);
router.get('/instructor/roster', authorize('instructor', 'admin'), getInstructorRoster);
router.get('/course/:courseId', authorize('instructor', 'admin'), getCourseEnrollments);
router.put('/progress', authorize('student'), updateProgress);
router.put('/goal', authorize('student'), updateStudyGoal);
router.get('/notes/:lessonId', getLessonNote);
router.put('/notes/:lessonId', saveLessonNote);
router.put('/drop/:courseId', authorize('student'), dropCourse);

module.exports = router;
