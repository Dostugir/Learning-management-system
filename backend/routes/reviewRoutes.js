/**
 * SmartLearn Academy - Course Review Routes
 */

const express = require('express');
const router = express.Router();
const { getCourseReviews, upsertCourseReview } = require('../controllers/engagementController');
const { protect } = require('../middleware/auth');

router.get('/course/:courseId', getCourseReviews);
router.post('/course/:courseId', protect, upsertCourseReview);

module.exports = router;
