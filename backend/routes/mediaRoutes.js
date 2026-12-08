/**
 * SmartLearn LMS - Protected media routes (/api/media)
 */
const express = require('express');
const router = express.Router();
const {
  getLessonStreamToken,
  getPreviewToken,
  reportMediaEvent,
  getMediaLogs,
} = require('../controllers/mediaController');
const { protect, authorize } = require('../middleware/auth');
const { mediaLimiter } = require('../middleware/rateLimiters');

router.use(protect);

router.get('/lessons/:lessonId/token', mediaLimiter, getLessonStreamToken);
router.get('/preview-token', authorize('instructor', 'admin'), getPreviewToken);
router.post('/events', mediaLimiter, reportMediaEvent);
router.get('/logs', authorize('admin'), getMediaLogs);

module.exports = router;
