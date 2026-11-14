/**
 * ============================================================
 * SmartLearn LMS - Discussion Routes
 * ============================================================
 * 
 * Defines endpoints for course forums, threads, and peer replies.
 * 
 * @module routes/discussionRoutes
 */

const express = require('express');
const router = express.Router();
const {
  createDiscussion,
  getDiscussionsByCourse,
  getDiscussionById,
  deleteDiscussion,
  addReply,
  deleteReply,
} = require('../controllers/discussionController');
const { protect } = require('../middleware/auth');

router.use(protect);

router.post('/', createDiscussion);
router.get('/course/:courseId', getDiscussionsByCourse);
router.get('/:id', getDiscussionById);
router.delete('/:id', deleteDiscussion);

// Replies
router.post('/:discussionId/replies', addReply);
router.delete('/replies/:replyId', deleteReply);

module.exports = router;
