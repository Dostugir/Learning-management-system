/**
 * ============================================================
 * SmartLearn LMS - Discussion Forum Controller
 * ============================================================
 * 
 * Manages course discussion threads, student questions,
 * peer-to-peer replies, and instructor announcements/pins.
 * 
 * @module controllers/discussionController
 */

const Discussion = require('../models/Discussion');
const Reply = require('../models/Reply');
const Course = require('../models/Course');
const { createNotification } = require('../utils/helpers');

/**
 * Create a new discussion thread
 * @route POST /api/discussions
 * @access Private
 */
const createDiscussion = async (req, res) => {
  try {
    const { courseId, title, content, isPinned } = req.body;

    if (!courseId || !title || !content) {
      return res.status(400).json({
        success: false,
        message: 'Course ID, title, and content are required.',
      });
    }

    const course = await Course.findById(courseId);
    if (!course) {
      return res.status(404).json({ success: false, message: 'Course not found.' });
    }

    // Only instructor or admin can pin posts
    const canPin = (req.user.role === 'instructor' || req.user.role === 'admin') && isPinned;

    const discussion = await Discussion.create({
      course: courseId,
      user: req.user._id,
      title,
      content,
      isPinned: !!canPin,
    });

    const populated = await Discussion.findById(discussion._id).populate('user', 'firstName lastName avatar role');

    res.status(201).json({
      success: true,
      message: 'Discussion topic created.',
      discussion: populated,
    });
  } catch (error) {
    console.error('Error in createDiscussion:', error);
    res.status(500).json({
      success: false,
      message: error.message || 'Failed to create discussion.',
    });
  }
};

/**
 * Get all discussion threads for a specific course
 * @route GET /api/discussions/course/:courseId
 * @access Private
 */
const getDiscussionsByCourse = async (req, res) => {
  try {
    const { courseId } = req.params;

    const discussions = await Discussion.find({ course: courseId })
      .populate('user', 'firstName lastName avatar role')
      .sort({ isPinned: -1, createdAt: -1 });

    // Fetch reply counts for each discussion
    const discussionIds = discussions.map((d) => d._id);
    const replyCounts = await Reply.aggregate([
      { $match: { discussion: { $in: discussionIds } } },
      { $group: { _id: '$discussion', count: { $sum: 1 } } },
    ]);

    const countMap = new Map();
    replyCounts.forEach((r) => countMap.set(r._id.toString(), r.count));

    const enriched = discussions.map((d) => ({
      ...d.toObject(),
      replyCount: countMap.get(d._id.toString()) || 0,
    }));

    res.status(200).json({
      success: true,
      count: enriched.length,
      discussions: enriched,
    });
  } catch (error) {
    console.error('Error in getDiscussionsByCourse:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to retrieve discussions.',
    });
  }
};

/**
 * Get a single discussion thread with all its replies
 * @route GET /api/discussions/:id
 * @access Private
 */
const getDiscussionById = async (req, res) => {
  try {
    const discussion = await Discussion.findById(req.params.id)
      .populate('user', 'firstName lastName avatar role')
      .populate('course', 'title');

    if (!discussion) {
      return res.status(404).json({ success: false, message: 'Discussion not found.' });
    }

    const replies = await Reply.find({ discussion: req.params.id })
      .populate('user', 'firstName lastName avatar role')
      .sort({ createdAt: 1 });

    res.status(200).json({
      success: true,
      discussion,
      replies,
    });
  } catch (error) {
    console.error('Error in getDiscussionById:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to retrieve discussion thread.',
    });
  }
};

/**
 * Delete a discussion thread and all its replies
 * @route DELETE /api/discussions/:id
 * @access Private
 */
const deleteDiscussion = async (req, res) => {
  try {
    const discussion = await Discussion.findById(req.params.id);
    if (!discussion) {
      return res.status(404).json({ success: false, message: 'Discussion not found.' });
    }

    // Only owner or admin can delete
    if (discussion.user.toString() !== req.user._id.toString() && req.user.role !== 'admin') {
      return res.status(403).json({ success: false, message: 'Not authorized to delete this discussion.' });
    }

    await Reply.deleteMany({ discussion: req.params.id });
    await Discussion.findByIdAndDelete(req.params.id);

    res.status(200).json({
      success: true,
      message: 'Discussion and replies deleted successfully.',
    });
  } catch (error) {
    console.error('Error in deleteDiscussion:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to delete discussion.',
    });
  }
};

/**
 * Add a reply to a discussion thread
 * @route POST /api/discussions/:discussionId/replies
 * @access Private
 */
const addReply = async (req, res) => {
  try {
    const { discussionId } = req.params;
    const { content } = req.body;

    if (!content) {
      return res.status(400).json({ success: false, message: 'Reply content cannot be empty.' });
    }

    const discussion = await Discussion.findById(discussionId);
    if (!discussion) {
      return res.status(404).json({ success: false, message: 'Discussion thread not found.' });
    }

    const reply = await Reply.create({
      discussion: discussionId,
      user: req.user._id,
      content,
    });

    const populatedReply = await Reply.findById(reply._id).populate('user', 'firstName lastName avatar role');

    // Notify thread author if someone else replies
    if (discussion.user.toString() !== req.user._id.toString()) {
      await createNotification(
        discussion.user,
        'New Reply to Your Discussion',
        `${req.user.firstName} ${req.user.lastName} replied to your post "${discussion.title}".`,
        'info',
        `/course/${discussion.course}/discussions`
      );
    }

    res.status(201).json({
      success: true,
      message: 'Reply posted.',
      reply: populatedReply,
    });
  } catch (error) {
    console.error('Error in addReply:', error);
    res.status(500).json({
      success: false,
      message: error.message || 'Failed to add reply.',
    });
  }
};

/**
 * Delete a reply
 * @route DELETE /api/discussions/replies/:replyId
 * @access Private
 */
const deleteReply = async (req, res) => {
  try {
    const reply = await Reply.findById(req.params.replyId);
    if (!reply) {
      return res.status(404).json({ success: false, message: 'Reply not found.' });
    }

    if (reply.user.toString() !== req.user._id.toString() && req.user.role !== 'admin') {
      return res.status(403).json({ success: false, message: 'Not authorized to delete this reply.' });
    }

    await Reply.findByIdAndDelete(req.params.replyId);

    res.status(200).json({
      success: true,
      message: 'Reply deleted.',
    });
  } catch (error) {
    console.error('Error in deleteReply:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to delete reply.',
    });
  }
};

module.exports = {
  createDiscussion,
  getDiscussionsByCourse,
  getDiscussionById,
  deleteDiscussion,
  addReply,
  deleteReply,
};
