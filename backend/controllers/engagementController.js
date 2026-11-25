/**
 * ============================================================
 * SmartLearn Academy - Reviews, Bookmarks & Enterprise Controller
 * ============================================================
 */

const Review = require('../models/Review');
const Course = require('../models/Course');
const Bookmark = require('../models/Bookmark');
const EnterpriseInquiry = require('../models/EnterpriseInquiry');

/**
 * Get reviews and rating breakdown for a course
 * @route GET /api/reviews/course/:courseId
 * @access Public
 */
const getCourseReviews = async (req, res) => {
  try {
    const { courseId } = req.params;
    const reviews = await Review.find({ course: courseId })
      .populate('user', 'firstName lastName avatar')
      .sort({ createdAt: -1 });

    const breakdown = { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 };
    let sum = 0;

    reviews.forEach((r) => {
      const star = Math.min(5, Math.max(1, Math.round(Number(r.rating) || 5)));
      breakdown[star] += 1;
      sum += star;
    });

    const averageRating = reviews.length > 0 ? Math.round((sum / reviews.length) * 10) / 10 : 0;

    res.status(200).json({
      success: true,
      count: reviews.length,
      averageRating,
      breakdown,
      reviews,
    });
  } catch (error) {
    console.error('Error in getCourseReviews:', error);
    res.status(500).json({ success: false, message: 'Failed to retrieve course reviews.' });
  }
};

/**
 * Submit or update a review for a course
 * @route POST /api/reviews/course/:courseId
 * @access Private
 */
const upsertCourseReview = async (req, res) => {
  try {
    const { courseId } = req.params;
    const { rating, title = '', comment } = req.body;

    const course = await Course.findById(courseId);
    if (!course) {
      return res.status(404).json({ success: false, message: 'Course not found.' });
    }

    const numericRating = Math.min(5, Math.max(1, Math.round(Number(rating) || 5)));
    if (!comment || !comment.trim()) {
      return res.status(400).json({ success: false, message: 'Review comment is required.' });
    }

    let review = await Review.findOne({ course: courseId, user: req.user._id });
    if (review) {
      review.rating = numericRating;
      review.title = title;
      review.comment = comment.trim();
      await review.save();
    } else {
      review = await Review.create({
        course: courseId,
        user: req.user._id,
        rating: numericRating,
        title,
        comment: comment.trim(),
      });
    }

    const allReviews = await Review.find({ course: courseId }).lean();
    if (allReviews.length > 0) {
      const avg =
        allReviews.reduce((acc, r) => acc + (Number(r.rating) || 5), 0) / allReviews.length;
      course.rating = Math.round(avg * 100) / 100;
      await course.save();
    }

    res.status(201).json({
      success: true,
      message: 'Thank you! Your review has been published.',
      review,
      newCourseRating: course.rating,
    });
  } catch (error) {
    console.error('Error in upsertCourseReview:', error);
    res.status(500).json({ success: false, message: 'Failed to save review.' });
  }
};

/**
 * Get authenticated user's bookmarked courses
 * @route GET /api/bookmarks
 * @access Private
 */
const getMyBookmarks = async (req, res) => {
  try {
    const bookmarks = await Bookmark.find({ user: req.user._id })
      .populate({
        path: 'course',
        populate: { path: 'instructor', select: 'firstName lastName' },
      })
      .sort({ createdAt: -1 });

    res.status(200).json({
      success: true,
      count: bookmarks.length,
      bookmarks,
    });
  } catch (error) {
    console.error('Error in getMyBookmarks:', error);
    res.status(500).json({ success: false, message: 'Failed to retrieve saved courses.' });
  }
};

/**
 * Toggle course bookmark
 * @route POST /api/bookmarks/toggle
 * @access Private
 */
const toggleBookmark = async (req, res) => {
  try {
    const { courseId } = req.body;
    if (!courseId) {
      return res.status(400).json({ success: false, message: 'courseId is required.' });
    }

    const existing = await Bookmark.findOne({ user: req.user._id, course: courseId });
    if (existing) {
      await Bookmark.findByIdAndDelete(existing._id);
      return res.status(200).json({
        success: true,
        bookmarked: false,
        message: 'Removed from saved courses.',
      });
    }

    const bookmark = await Bookmark.create({ user: req.user._id, course: courseId });
    res.status(201).json({
      success: true,
      bookmarked: true,
      message: 'Course saved to your library.',
      bookmark,
    });
  } catch (error) {
    console.error('Error in toggleBookmark:', error);
    res.status(500).json({ success: false, message: 'Failed to update saved courses.' });
  }
};

/**
 * Submit B2B / Enterprise inquiry
 * @route POST /api/enterprise/inquiries
 * @access Public
 */
const submitEnterpriseInquiry = async (req, res) => {
  try {
    const { fullName, workEmail, organization, teamSize, focusAreas, message } = req.body;

    if (!fullName || !workEmail || !organization) {
      return res.status(400).json({
        success: false,
        message: 'Full name, work email, and organization name are required.',
      });
    }

    const inquiry = await EnterpriseInquiry.create({
      fullName: fullName.trim(),
      workEmail: workEmail.trim(),
      organization: organization.trim(),
      teamSize: teamSize || '10-50',
      focusAreas: Array.isArray(focusAreas) ? focusAreas : [],
      message: message || '',
      status: 'new',
    });

    res.status(201).json({
      success: true,
      message: 'Inquiry submitted! Our academic partnerships team will respond within 1 business day.',
      inquiry,
    });
  } catch (error) {
    console.error('Error in submitEnterpriseInquiry:', error);
    res.status(500).json({ success: false, message: 'Failed to submit inquiry.' });
  }
};

/**
 * List enterprise inquiries for system admins
 * @route GET /api/enterprise/inquiries
 * @access Private (Admin)
 */
const getEnterpriseInquiries = async (req, res) => {
  try {
    const inquiries = await EnterpriseInquiry.find().sort({ createdAt: -1 });
    res.status(200).json({
      success: true,
      count: inquiries.length,
      inquiries,
    });
  } catch (error) {
    console.error('Error in getEnterpriseInquiries:', error);
    res.status(500).json({ success: false, message: 'Failed to retrieve inquiries.' });
  }
};

module.exports = {
  getCourseReviews,
  upsertCourseReview,
  getMyBookmarks,
  toggleBookmark,
  submitEnterpriseInquiry,
  getEnterpriseInquiries,
};
