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
const Order = require('../models/Order');
const WithdrawalRequest = require('../models/WithdrawalRequest');
const PlatformSetting = require('../models/PlatformSetting');
const {
  getPlatformSettings,
  SETTING_KEYS,
  NUMERIC_SETTING_KEYS,
  TEXT_SETTING_KEYS,
  invalidateSettingsCache,
} = require('../utils/settingsHelper');
const { recordAudit } = require('../utils/audit');
const { createNotification } = require('../utils/helpers');
const { queueUserEmail } = require('../services/mailer');
const { round2, getPrimaryAdminAccount } = require('../services/moneyTransfer');
const {
  encryptGatewaySecret,
  isMaskedSecret,
  maskSecret,
  testShurjoPayConnection,
} = require('../services/shurjopay');

const sanitizeAdminSettings = (settings) => ({
  ...settings,
  shurjopayPassword: settings.shurjopayPassword ? maskSecret(settings.shurjopayPassword) : '',
  shurjopayHasSavedPassword: Boolean(settings.shurjopayPassword),
});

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
    const pendingCourseApprovals = await Course.countDocuments({ approvalStatus: 'pending' });
    const pendingPaymentApprovals = await Order.countDocuments({ status: 'pending' });
    const pendingWithdrawals = await WithdrawalRequest.countDocuments({
      status: { $in: ['pending_instructor', 'pending_admin'] },
    });

    const totalEnrollments = await Enrollment.countDocuments();
    const completedEnrollments = await Enrollment.countDocuments({ status: 'completed' });

    const totalAssessments = await Assessment.countDocuments();
    const totalSubmissions = await Submission.countDocuments();

    const [completedOrders, adminAccount] = await Promise.all([
      Order.find({ status: 'completed' }),
      getPrimaryAdminAccount(),
    ]);
    const totalRevenue = round2(
      completedOrders.reduce((sum, o) => sum + Number(o.amount || 0), 0)
    );
    const instructorTransferredTotal = round2(
      completedOrders.reduce((sum, o) => sum + Number(o.instructorEarnings || 0), 0)
    );
    const adminEarnings = round2(
      completedOrders.reduce((sum, o) => sum + Number(o.platformFee || 0), 0)
    );
    const adminWalletBalance = round2(adminAccount?.walletBalance || 0);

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
        pendingCourseApprovals,
        pendingPaymentApprovals,
        pendingWithdrawals,
        totalEnrollments,
        completedEnrollments,
        totalAssessments,
        totalSubmissions,
        totalRevenue,
        instructorTransferredTotal,
        adminEarnings,
        adminWalletBalance,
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
      .populate('instructor', 'firstName lastName email canCreateCourse canUploadModule canReceivePayment')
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

/**
 * Get dynamic ON/OFF permission switches
 * @route GET /api/admin/settings
 * @access Private (Admin)
 */
const getAdminSettings = async (req, res) => {
  try {
    const settings = await getPlatformSettings();
    res.status(200).json({ success: true, settings: sanitizeAdminSettings(settings) });
  } catch (error) {
    console.error('Error in getAdminSettings:', error);
    res.status(500).json({ success: false, message: 'Failed to retrieve platform settings.' });
  }
};

/**
 * Update dynamic ON/OFF permission switches
 * @route PUT /api/admin/settings
 * @access Private (Admin)
 */
const updateAdminSettings = async (req, res) => {
  try {
    await getPlatformSettings();
    const doc = await PlatformSetting.findOne({ settingKey: 'global' });

    const changed = {};
    for (const key of SETTING_KEYS) {
      if (req.body[key] !== undefined) {
        doc[key] = Boolean(req.body[key]);
        changed[key] = doc[key];
      }
    }
    for (const [key, bounds] of Object.entries(NUMERIC_SETTING_KEYS)) {
      if (req.body[key] !== undefined) {
        const v = Number(req.body[key]);
        if (!Number.isFinite(v) || v < bounds.min || v > bounds.max) {
          return res.status(400).json({
            success: false,
            message: `${key} must be between ${bounds.min} and ${bounds.max}.`,
          });
        }
        doc[key] = v;
        changed[key] = v;
      }
    }
    for (const key of TEXT_SETTING_KEYS) {
      if (req.body[key] !== undefined) {
        let nextText = String(req.body[key]).slice(0, 255).trim();
        if (key === 'shurjopayMode') {
          nextText = nextText.toLowerCase() === 'production' ? 'production' : 'sandbox';
        } else if (key === 'shurjopayCurrency') {
          nextText = nextText.toUpperCase() === 'USD' ? 'USD' : 'BDT';
        }
        doc[key] = nextText;
        changed[key] = nextText;
      }
    }
    if (req.body.clearShurjopayPassword) {
      doc.shurjopayPassword = '';
      changed.shurjopayPassword = '[cleared]';
    } else if (
      req.body.shurjopayPassword !== undefined &&
      !isMaskedSecret(req.body.shurjopayPassword)
    ) {
      doc.shurjopayPassword = encryptGatewaySecret(req.body.shurjopayPassword);
      changed.shurjopayPassword = '[updated]';
    }
    doc.updatedBy = req.user._id;
    await doc.save();
    invalidateSettingsCache();
    await recordAudit(req, 'settings.updated', {
      entityType: 'platform_settings',
      entityId: doc._id,
      summary: `Changed ${Object.keys(changed).join(', ') || 'nothing'}`,
      metadata: changed,
    });

    const updated = await getPlatformSettings({ fresh: true });
    res.status(200).json({
      success: true,
      message: 'Platform settings updated successfully.',
      settings: sanitizeAdminSettings(updated),
    });
  } catch (error) {
    console.error('Error in updateAdminSettings:', error);
    res.status(500).json({ success: false, message: 'Failed to update platform settings.' });
  }
};

/**
 * Update per-user dynamic permissions (course creation, module upload, payment receive)
 * @route PUT /api/admin/users/:id/permissions
 * @access Private (Admin)
 */
const updateUserPermissions = async (req, res) => {
  try {
    const { canCreateCourse, canUploadModule, canReceivePayment } = req.body;
    const user = await User.findById(req.params.id);

    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found.' });
    }

    if (canCreateCourse !== undefined) user.canCreateCourse = Boolean(canCreateCourse);
    if (canUploadModule !== undefined) user.canUploadModule = Boolean(canUploadModule);
    if (canReceivePayment !== undefined) user.canReceivePayment = Boolean(canReceivePayment);
    await user.save();

    await createNotification(
      user._id,
      'Account Permissions Updated by Admin',
      `Your instructor permissions were updated: Course Creation (${user.canCreateCourse ? 'ON' : 'OFF'}), Module Upload (${user.canUploadModule ? 'ON' : 'OFF'}), Payment Receive (${user.canReceivePayment ? 'ON' : 'OFF'}).`,
      'info',
      '/dashboard'
    );

    res.status(200).json({
      success: true,
      message: `Permissions updated for ${user.firstName} ${user.lastName}.`,
      user: {
        _id: user._id,
        id: user._id,
        firstName: user.firstName,
        lastName: user.lastName,
        email: user.email,
        role: user.role,
        isActive: user.isActive,
        canCreateCourse: Boolean(user.canCreateCourse),
        canUploadModule: Boolean(user.canUploadModule),
        canReceivePayment: Boolean(user.canReceivePayment),
        walletBalance: Number(user.walletBalance) || 0,
      },
    });
  } catch (error) {
    console.error('Error in updateUserPermissions:', error);
    res.status(500).json({ success: false, message: 'Failed to update user permissions.' });
  }
};

/**
 * Admin approves or rejects a course creation request (enables module uploads on approval)
 * @route PUT /api/admin/courses/:id/approval
 * @access Private (Admin)
 */
const decideCourseApproval = async (req, res) => {
  try {
    const { decision, note = '', publishImmediately = false } = req.body;
    if (!['approve', 'reject'].includes(decision)) {
      return res.status(400).json({
        success: false,
        message: 'Decision must be either "approve" or "reject".',
      });
    }

    const course = await Course.findById(req.params.id);
    if (!course) {
      return res.status(404).json({ success: false, message: 'Course not found.' });
    }

    course.approvalStatus = decision === 'approve' ? 'approved' : 'rejected';
    course.approvalNote = note;
    course.approvedBy = req.user._id;
    course.approvedAt = new Date();

    if (decision === 'reject') {
      course.status = 'draft';
    } else if (publishImmediately) {
      course.status = 'published';
    }

    await course.save();

    await createNotification(
      course.instructor,
      decision === 'approve' ? 'Course Creation Accepted!' : 'Course Creation Declined',
      decision === 'approve'
        ? `Admin accepted "${course.title}". You can now upload modules, add lessons, and publish the course!`
        : `Admin declined "${course.title}"${note ? `: ${note}` : ''}. Update the course details and re-submit for acceptance.`,
      decision === 'approve' ? 'success' : 'error',
      `/edit-course/${course._id}`
    );
    queueUserEmail('course.approval', await User.findById(course.instructor), {
      courseTitle: course.title,
      decision: decision === 'approve' ? (publishImmediately ? 'approved and published' : 'approved') : 'not approved',
      note: note || (decision === 'approve' ? 'You can now upload modules and publish.' : 'Update the course and re-submit.'),
    });

    res.status(200).json({
      success: true,
      message:
        decision === 'approve'
          ? 'Course approved! Instructor can now upload modules and publish.'
          : 'Course rejected and instructor notified.',
      course,
    });
  } catch (error) {
    console.error('Error in decideCourseApproval:', error);
    res.status(500).json({ success: false, message: 'Failed to update course approval status.' });
  }
};

/**
 * Test live shurjoPay v2 merchant token connection
 * @route POST /api/admin/shurjopay/test
 * @access Private (Admin)
 */
const testShurjoPayGateway = async (req, res) => {
  try {
    const saved = await getPlatformSettings({ fresh: true });
    const candidate = { ...saved };

    if (req.body?.shurjopayMode !== undefined) {
      candidate.shurjopayMode =
        String(req.body.shurjopayMode).toLowerCase() === 'production' ? 'production' : 'sandbox';
    }
    if (req.body?.shurjopayEndpoint !== undefined) {
      candidate.shurjopayEndpoint = String(req.body.shurjopayEndpoint).trim();
    }
    if (req.body?.shurjopayUsername !== undefined) {
      candidate.shurjopayUsername = String(req.body.shurjopayUsername).trim();
    }
    if (req.body?.shurjopayPassword !== undefined && !isMaskedSecret(req.body.shurjopayPassword)) {
      candidate.shurjopayPassword = String(req.body.shurjopayPassword).trim();
    }
    if (req.body?.shurjopayPrefix !== undefined) {
      candidate.shurjopayPrefix = String(req.body.shurjopayPrefix).trim();
    }

    const result = await testShurjoPayConnection(candidate);
    res.status(200).json(result);
  } catch (error) {
    console.error('shurjoPay connection test failed:', error);
    res.status(502).json({
      success: false,
      message: error.message || 'shurjoPay token connection test failed.',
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
  getAdminSettings,
  updateAdminSettings,
  testShurjoPayGateway,
  updateUserPermissions,
  decideCourseApproval,
};
