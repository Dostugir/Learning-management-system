/**
 * SmartLearn LMS - Lecture scheduling routes (/api/schedule)
 */
const express = require('express');
const router = express.Router();
const {
  getMySchedule,
  getCourseSessions,
  createSession,
  updateSession,
  cancelSession,
  exportIcs,
} = require('../controllers/scheduleController');
const { protect, authorize } = require('../middleware/auth');
const { rules } = require('../middleware/validate');

router.use(protect);

router.get('/my', getMySchedule);
router.get('/my.ics', exportIcs);
router.get('/course/:courseId', getCourseSessions);
router.post('/sessions', authorize('instructor', 'admin'), rules.lectureSession, createSession);
router.put('/sessions/:id', authorize('instructor', 'admin'), updateSession);
router.put('/sessions/:id/cancel', authorize('instructor', 'admin'), cancelSession);

module.exports = router;
