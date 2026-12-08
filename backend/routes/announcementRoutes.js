/**
 * SmartLearn LMS - Announcements (/api/announcements)
 * Admin: broadcast to everyone, a role, or a course. Instructor: own courses.
 */
const express = require('express');
const router = express.Router();
const { createAnnouncement, getAnnouncements } = require('../controllers/adminExtrasController');
const { protect, authorize } = require('../middleware/auth');
const { rules } = require('../middleware/validate');

router.use(protect, authorize('admin', 'instructor'));

router.get('/', getAnnouncements);
router.post('/', rules.announcement, createAnnouncement);

module.exports = router;
