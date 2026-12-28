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

/**
 * Comprehensive Admin trend graphs & analytics across revenue, growth,
 * reach/impressions, categories, payment methods, AI usage, and rewards.
 * @route GET /api/admin/analytics?days=30
 * @access Private (Admin)
 */
const getAdminAnalytics = async (req, res) => {
  try {
    const AIUsageLog = require('../models/AIUsageLog');
    const RewardTransaction = require('../models/RewardTransaction');
    const Certificate = require('../models/Certificate');
    const CourseAnalyticsEvent = require('../models/CourseAnalyticsEvent');

    const DAY_MS = 24 * 60 * 60 * 1000;
    const rawDays = Number(req.query.days) || 30;
    const days = [7, 14, 30, 90].includes(rawDays) ? rawDays : 30;

    const round1 = (v) => Math.round((Number(v) || 0) * 10) / 10;
    const utcKey = (date) => new Date(date).toISOString().slice(0, 10);
    const labelOf = (iso) =>
      new Date(`${iso}T00:00:00.000Z`).toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        timeZone: 'UTC',
      });
    const deltaPct = (cur, prev) => {
      const c = Number(cur || 0);
      const p = Number(prev || 0);
      if (p <= 0) return c > 0 ? 100 : 0;
      return round1(((c - p) / p) * 100);
    };

    const todayUtc = new Date();
    todayUtc.setUTCHours(0, 0, 0, 0);
    const currentStart = new Date(todayUtc.getTime() - (days - 1) * DAY_MS);
    const prevStart = new Date(currentStart.getTime() - days * DAY_MS);

    const dayKeys = [];
    const revMap = new Map();
    const growthMap = new Map();
    const engageMap = new Map();

    for (let i = 0; i < days; i += 1) {
      const d = new Date(currentStart.getTime() + i * DAY_MS);
      const key = utcKey(d);
      const label = labelOf(key);
      dayKeys.push(key);
      revMap.set(key, { date: key, label, grossRevenue: 0, adminEarnings: 0, instructorShare: 0, orders: 0, refunds: 0 });
      growthMap.set(key, { date: key, label, newUsers: 0, newStudents: 0, newInstructors: 0, enrollments: 0, completions: 0 });
      engageMap.set(key, { date: key, label, impressions: 0, reachSet: new Set(), views: 0, aiCalls: 0, checkIns: 0 });
    }

    const [
      users,
      courses,
      orders,
      enrollments,
      withdrawals,
      events,
      aiLogs,
      rewardTxs,
      certificatesCount,
    ] = await Promise.all([
      User.find({}),
      Course.find({}),
      Order.find({}),
      Enrollment.find({}),
      WithdrawalRequest.find({}),
      CourseAnalyticsEvent.find({}),
      AIUsageLog.find({}),
      RewardTransaction.find({}),
      Certificate.countDocuments(),
    ]);

    // Period delta counters
    let curRevenue = 0;
    let prevRevenue = 0;
    let curUsers = 0;
    let prevUsers = 0;
    let curEnrollments = 0;
    let prevEnrollments = 0;
    let curImpressions = 0;
    let prevImpressions = 0;
    let curAiCalls = 0;
    let prevAiCalls = 0;

    // 1. Users & roles
    const roleCounts = { student: 0, instructor: 0, admin: 0 };
    users.forEach((u) => {
      if (roleCounts[u.role] !== undefined) roleCounts[u.role] += 1;
      const d = u.createdAt ? new Date(u.createdAt) : null;
      if (!d) return;
      if (d >= currentStart) curUsers += 1;
      else if (d >= prevStart && d < currentStart) prevUsers += 1;
      const g = growthMap.get(utcKey(d));
      if (g) {
        g.newUsers += 1;
        if (u.role === 'student') g.newStudents += 1;
        if (u.role === 'instructor') g.newInstructors += 1;
      }
    });

    // 2. Courses lookup & category map
    const courseById = new Map();
    const categoryMap = new Map();
    const courseStatusCounts = { published: 0, draft: 0, pending: 0 };
    const topCourseMap = new Map();
    let ratingSum = 0;
    let ratedCourses = 0;

    courses.forEach((c) => {
      courseById.set(String(c._id), c);
      if (c.approvalStatus === 'pending') courseStatusCounts.pending += 1;
      else if (c.status === 'published') courseStatusCounts.published += 1;
      else courseStatusCounts.draft += 1;

      const r = Number(c.rating || 0);
      if (r > 0) {
        ratingSum += r;
        ratedCourses += 1;
      }

      const cat = c.category || 'Other';
      if (!categoryMap.has(cat)) {
        categoryMap.set(cat, { category: cat, courses: 0, enrollments: 0, revenue: 0, impressions: 0, reachSet: new Set() });
      }
      categoryMap.get(cat).courses += 1;

      topCourseMap.set(String(c._id), {
        _id: c._id,
        title: c.title,
        category: cat,
        price: Number(c.price || 0),
        impressions: 0,
        reachSet: new Set(),
        views: 0,
        enrollments: 0,
        revenue: 0,
        rating: round1(c.rating || 0),
      });
    });

    // 3. Orders & Payment methods
    const methodLabels = {
      card: 'Card',
      bkash: 'bKash',
      nagad: 'Nagad',
      stripe: 'Stripe',
      shurjopay: 'shurjoPay',
      wallet: 'Wallet',
      free: 'Free / Coupon',
    };
    const paymentMethodMap = new Map();

    orders.forEach((o) => {
      if (o.status !== 'completed') return;
      const amt = Number(o.amount || 0);
      const adminFee = Number(o.platformFee || 0);
      const instShare = Number(o.instructorEarnings || 0);
      const d = o.createdAt ? new Date(o.createdAt) : null;

      if (d) {
        if (d >= currentStart) curRevenue += amt;
        else if (d >= prevStart && d < currentStart) prevRevenue += amt;
        const r = revMap.get(utcKey(d));
        if (r) {
          r.grossRevenue = round2(r.grossRevenue + amt);
          r.adminEarnings = round2(r.adminEarnings + adminFee);
          r.instructorShare = round2(r.instructorShare + instShare);
          r.orders += 1;
        }
      }

      const pm = o.paymentMethod || 'card';
      if (!paymentMethodMap.has(pm)) {
        paymentMethodMap.set(pm, { method: pm, label: methodLabels[pm] || pm, orders: 0, revenue: 0 });
      }
      const pmEntry = paymentMethodMap.get(pm);
      pmEntry.orders += 1;
      pmEntry.revenue = round2(pmEntry.revenue + amt);

      const crs = courseById.get(String(o.course));
      if (crs) {
        const catEntry = categoryMap.get(crs.category || 'Other');
        if (catEntry) catEntry.revenue = round2(catEntry.revenue + amt);
      }
      const tc = topCourseMap.get(String(o.course));
      if (tc) tc.revenue = round2(tc.revenue + amt);
    });

    // Refunds plotted on revenue trend
    withdrawals.forEach((w) => {
      if (w.status !== 'refunded' && w.status !== 'approved') return;
      const d = w.updatedAt ? new Date(w.updatedAt) : w.createdAt ? new Date(w.createdAt) : null;
      if (!d) return;
      const r = revMap.get(utcKey(d));
      if (r) r.refunds = round2(r.refunds + Number(w.refundAmount || 0));
    });

    // 4. Enrollments & statuses
    const enrollStatus = { active: 0, completed: 0, dropped: 0 };
    let totalValidEnrollments = 0;

    enrollments.forEach((e) => {
      if (enrollStatus[e.status] !== undefined) enrollStatus[e.status] += 1;
      if (e.status !== 'dropped') totalValidEnrollments += 1;

      const d = e.createdAt ? new Date(e.createdAt) : null;
      if (d) {
        if (d >= currentStart && e.status !== 'dropped') curEnrollments += 1;
        else if (d >= prevStart && d < currentStart && e.status !== 'dropped') prevEnrollments += 1;
        const g = growthMap.get(utcKey(d));
        if (g && e.status !== 'dropped') g.enrollments += 1;
      }
      if (e.status === 'completed') {
        const cd = e.updatedAt ? new Date(e.updatedAt) : d;
        const g = cd ? growthMap.get(utcKey(cd)) : null;
        if (g) g.completions += 1;
      }

      if (e.status !== 'dropped') {
        const crs = courseById.get(String(e.course));
        if (crs) {
          const catEntry = categoryMap.get(crs.category || 'Other');
          if (catEntry) catEntry.enrollments += 1;
        }
        const tc = topCourseMap.get(String(e.course));
        if (tc) tc.enrollments += 1;
      }
    });

    // 5. Course impressions, reach & views
    const globalReachSet = new Set();
    let totalImpressions = 0;
    let totalViews = 0;

    events.forEach((ev) => {
      const vKey = String(ev.visitorKey || '');
      const d = ev.createdAt ? new Date(ev.createdAt) : null;
      const dayKey = ev.eventDate || (d ? utcKey(d) : '');
      const en = engageMap.get(dayKey);

      if (vKey) {
        globalReachSet.add(vKey);
        if (en) en.reachSet.add(vKey);
      }

      const crs = courseById.get(String(ev.course));
      const catEntry = crs ? categoryMap.get(crs.category || 'Other') : null;
      const tc = topCourseMap.get(String(ev.course));
      if (vKey && catEntry) catEntry.reachSet.add(vKey);
      if (vKey && tc) tc.reachSet.add(vKey);

      if (ev.eventType === 'impression') {
        totalImpressions += 1;
        if (en) en.impressions += 1;
        if (catEntry) catEntry.impressions += 1;
        if (tc) tc.impressions += 1;
        if (d >= currentStart) curImpressions += 1;
        else if (d >= prevStart && d < currentStart) prevImpressions += 1;
      } else if (ev.eventType === 'view') {
        totalViews += 1;
        if (en) en.views += 1;
        if (tc) tc.views += 1;
      }
    });

    // 6. AI Usage
    const aiCapMap = new Map();
    aiLogs.forEach((log) => {
      const d = log.createdAt ? new Date(log.createdAt) : null;
      if (d) {
        if (d >= currentStart) curAiCalls += 1;
        else if (d >= prevStart && d < currentStart) prevAiCalls += 1;
        const en = engageMap.get(utcKey(d));
        if (en) en.aiCalls += 1;
      }
      const key = log.capabilityKey || 'unknown';
      if (!aiCapMap.has(key)) aiCapMap.set(key, { key, name: key.replace(/^(skill|agent):/, ''), calls: 0, fallbacks: 0 });
      const entry = aiCapMap.get(key);
      entry.calls += 1;
      if (log.usedFallback) entry.fallbacks += 1;
    });

    // 7. Reward Economy
    const rewardEconomy = {
      pointsIssued: 0,
      pointsRedeemed: 0,
      creditsIssued: 0,
      creditsSpent: 0,
      dailyCheckIns: 0,
      studyMilestones: 0,
    };
    rewardTxs.forEach((tx) => {
      const pDelta = Number(tx.pointsDelta || 0);
      const cDelta = Number(tx.creditDelta || 0);
      if (pDelta > 0) rewardEconomy.pointsIssued += pDelta;
      if (tx.type === 'redeem' && pDelta < 0) rewardEconomy.pointsRedeemed += Math.abs(pDelta);
      if (cDelta > 0 && tx.type !== 'credit_refund') rewardEconomy.creditsIssued = round2(rewardEconomy.creditsIssued + cDelta);
      if (tx.type === 'credit_spend' && cDelta < 0) rewardEconomy.creditsSpent = round2(rewardEconomy.creditsSpent + Math.abs(cDelta));
      if (tx.type === 'study_milestone') rewardEconomy.studyMilestones += 1;
      if (tx.type === 'daily_checkin') {
        rewardEconomy.dailyCheckIns += 1;
        const en = tx.createdAt ? engageMap.get(utcKey(tx.createdAt)) : null;
        if (en) en.checkIns += 1;
      }
    });

    const totalReach = globalReachSet.size;
    const revenueTrend = dayKeys.map((k) => revMap.get(k));
    const growthTrend = dayKeys.map((k) => growthMap.get(k));
    const engagementTrend = dayKeys.map((k) => {
      const en = engageMap.get(k);
      return {
        date: en.date,
        label: en.label,
        impressions: en.impressions,
        reach: en.reachSet.size,
        views: en.views,
        aiCalls: en.aiCalls,
        checkIns: en.checkIns,
      };
    });

    const categoryPerformance = Array.from(categoryMap.values())
      .map((c) => ({
        category: c.category,
        courses: c.courses,
        enrollments: c.enrollments,
        revenue: round2(c.revenue),
        impressions: c.impressions,
        reach: c.reachSet.size,
      }))
      .sort((a, b) => b.revenue + b.enrollments * 10 - (a.revenue + a.enrollments * 10));

    const aiCapabilitySplit = Array.from(aiCapMap.values())
      .map((a) => ({
        key: a.key,
        name: a.name,
        calls: a.calls,
        fallbackRate: a.calls > 0 ? round1((a.fallbacks / a.calls) * 100) : 0,
      }))
      .sort((a, b) => b.calls - a.calls)
      .slice(0, 8);

    const topCourses = Array.from(topCourseMap.values())
      .map((tc) => ({
        _id: tc._id,
        title: tc.title,
        category: tc.category,
        price: tc.price,
        impressions: tc.impressions,
        reach: tc.reachSet.size,
        views: tc.views,
        ctrPercent: tc.impressions > 0 ? Math.min(100, round1((tc.views / tc.impressions) * 100)) : 0,
        enrollments: tc.enrollments,
        revenue: round2(tc.revenue),
        rating: tc.rating,
      }))
      .sort((a, b) => b.revenue + b.enrollments * 50 + b.impressions - (a.revenue + a.enrollments * 50 + a.impressions))
      .slice(0, 8);

    res.status(200).json({
      success: true,
      days,
      deltas: {
        revenue: { current: round2(curRevenue), deltaPct: deltaPct(curRevenue, prevRevenue) },
        users: { current: curUsers, deltaPct: deltaPct(curUsers, prevUsers) },
        enrollments: { current: curEnrollments, deltaPct: deltaPct(curEnrollments, prevEnrollments) },
        impressions: { current: curImpressions, deltaPct: deltaPct(curImpressions, prevImpressions) },
        aiCalls: { current: curAiCalls, deltaPct: deltaPct(curAiCalls, prevAiCalls) },
      },
      revenueTrend,
      growthTrend,
      engagementTrend,
      userRoleDistribution: [
        { name: 'Students', value: roleCounts.student },
        { name: 'Instructors', value: roleCounts.instructor },
        { name: 'Admins', value: roleCounts.admin },
      ],
      paymentMethodSplit: Array.from(paymentMethodMap.values()).sort((a, b) => b.revenue - a.revenue),
      enrollmentStatusSplit: [
        { name: 'Active', value: enrollStatus.active },
        { name: 'Completed', value: enrollStatus.completed },
        { name: 'Dropped', value: enrollStatus.dropped },
      ],
      courseStatusSplit: [
        { name: 'Published', value: courseStatusCounts.published },
        { name: 'Draft', value: courseStatusCounts.draft },
        { name: 'Pending Approval', value: courseStatusCounts.pending },
      ],
      categoryPerformance,
      aiCapabilitySplit,
      rewardEconomy,
      platformReachSummary: {
        totalImpressions,
        totalReach,
        totalViews,
        overallCtr: totalImpressions > 0 ? Math.min(100, round1((totalViews / totalImpressions) * 100)) : 0,
        overallConversion: totalViews > 0 ? Math.min(100, round1((totalValidEnrollments / totalViews) * 100)) : 0,
        certificatesIssued: certificatesCount,
        avgCourseRating: ratedCourses > 0 ? round1(ratingSum / ratedCourses) : 0,
      },
      topCourses,
    });
  } catch (error) {
    console.error('Error in getAdminAnalytics:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to compile admin analytics.',
    });
  }
};

module.exports = {
  getDashboardStats,
  getAdminAnalytics,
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
