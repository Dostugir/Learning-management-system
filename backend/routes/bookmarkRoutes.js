/**
 * SmartLearn Academy - Bookmark Routes
 */

const express = require('express');
const router = express.Router();
const { getMyBookmarks, toggleBookmark } = require('../controllers/engagementController');
const { protect } = require('../middleware/auth');

router.use(protect);
router.get('/', getMyBookmarks);
router.post('/toggle', toggleBookmark);

module.exports = router;
