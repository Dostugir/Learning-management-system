/**
 * ============================================================
 * SmartLearn LMS - Admin Controller
 * ============================================================
 * 
 * Provides administrative analytics, user management,
 * and system oversight controls.
 * 
 * @module controllers/adminController
 */

const User = require('../models/User');
const Course = require('../models/Course');
const Enrollment = require('../models/Enrollment');
const Assessment = require('../models/Assessment');
const Submission = require('../models/Submission');

/**
 * Get comprehensive system statistics and KPI metrics
 * @route GET /api/admin/dashboard
 * @access Private (Admin)
 */
const getDashboardStats = async (req, res) => {
  try {
    const totalUsers = await User.countDocuments();
    const studentCount = await User.countDocuments({ role: 'student' });
    const instructorCount = await User.countDocuments({ role: 'instructor' });
    const adminCount = await User.countDocuments({ role: 'admin' });

    const totalCourses = await Course.countDocuments();
    const publishedCourses = await Course.countDocuments({ status: 'published' });
    const draftCourses = await Course.countDocuments({ status: 'draft' });

    const totalEnrollments = await Enrollment.countDocuments();
    const completedEnrollments = await Enrollment.countDocuments({ status: 'completed' });

    const totalAssessments = await Assessment.countDocuments();
    const totalSubmissions = await Submission.countDocuments();

    // Top 5 popular courses
    const popularCourses = await Course.find({ status: 'published' })
      .sort({ enrollmentCount: -1 })
      .limit(5)
      .select('title category enrollmentCount rating price');

    res.status(200).json({
      success: true,
      stats: {
        totalUsers,
        studentCount,
        instructorCount,
        adminCount,
        totalCourses,
        publishedCourses,
        draftCourses,
        totalEnrollments,
        completedEnrollments,
        totalAssessments,
        totalSubmissions,
      },
      popularCourses,
    });
  } catch (error) {
    console.error('Error in getDashboardStats:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to retrieve administrative statistics.',
    });
  }
};

/**
 * Get all users with search and pagination
 * @route GET /api/admin/users
 * @access Private (Admin)
 */
const getAllUsers = async (req, res) => {
  try {
    const { search, role, page = 1, limit = 20 } = req.query;

    const query = {};

    if (search) {
      query.$or = [
        { firstName: { $regex: search, $options: 'i' } },
        { lastName: { $regex: search, $options: 'i' } },
        { email: { $regex: search, $options: 'i' } },
      ];
    }

    if (role && role !== 'all') {
      query.role = role;
    }

    const skip = (Number(page) - 1) * Number(limit);
    const total = await User.countDocuments(query);

    const users = await User.find(query)
      .select('-password')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(Number(limit));

    res.status(200).json({
      success: true,
      total,
      page: Number(page),
      pages: Math.ceil(total / Number(limit)),
      users,
    });
  } catch (error) {
    console.error('Error in getAllUsers:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to retrieve users.',
    });
  }
};

/**
 * Update user role
 * @route PUT /api/admin/users/:id/role
 * @access Private (Admin)
 */
const updateUserRole = async (req, res) => {
  try {
    const { role } = req.body;
    if (!['student', 'instructor', 'admin'].includes(role)) {
      return res.status(400).json({ success: false, message: 'Invalid role provided.' });
    }

    const user = await User.findByIdAndUpdate(
      req.params.id,
      { role },
      { new: true }
    ).select('-password');

    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found.' });
    }

    res.status(200).json({
      success: true,
      message: `User role updated to ${role}.`,
      user,
    });
  } catch (error) {
    console.error('Error in updateUserRole:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to update user role.',
    });
  }
};

/**
 * Toggle user active/inactive status
 * @route PUT /api/admin/users/:id/toggle-status
 * @access Private (Admin)
 */
const toggleUserStatus = async (req, res) => {
  try {
    const user = await User.findById(req.params.id);
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found.' });
    }

    user.isActive = !user.isActive;
    await user.save();

    res.status(200).json({
      success: true,
      message: `User account has been ${user.isActive ? 'activated' : 'deactivated'}.`,
      isActive: user.isActive,
    });
  } catch (error) {
    console.error('Error in toggleUserStatus:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to toggle user status.',
    });
  }
};

/**
 * Delete a user
 * @route DELETE /api/admin/users/:id
 * @access Private (Admin)
 */
const deleteUser = async (req, res) => {
  try {
    const user = await User.findByIdAndDelete(req.params.id);
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found.' });
    }

    // Clean up user enrollments
    await Enrollment.deleteMany({ user: req.params.id });

    res.status(200).json({
      success: true,
      message: 'User removed from system.',
    });
  } catch (error) {
    console.error('Error in deleteUser:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to delete user.',
    });
  }
};

/**
 * Get all courses for administration (including drafts)
 * @route GET /api/admin/courses
 * @access Private (Admin)
 */
const getAllCoursesAdmin = async (req, res) => {
  try {
    const courses = await Course.find()
      .populate('instructor', 'firstName lastName email')
      .sort({ createdAt: -1 });

    res.status(200).json({
      success: true,
      count: courses.length,
      courses,
    });
  } catch (error) {
    console.error('Error in getAllCoursesAdmin:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to retrieve all courses.',
    });
  }
};

module.exports = {
  getDashboardStats,
  getAllUsers,
  updateUserRole,
  toggleUserStatus,
  deleteUser,
  getAllCoursesAdmin,
};
