/**
 * ============================================================
 * SmartLearn LMS - Order & Revenue Controller
 * ============================================================
 * 
 * Manages commercial monetization, checkout, payment processing,
 * and instructor revenue sharing (80/20 split).
 * 
 * @module controllers/orderController
 */

const Order = require('../models/Order');
const Course = require('../models/Course');
const Enrollment = require('../models/Enrollment');
const Certificate = require('../models/Certificate');
const User = require('../models/User');
const { createNotification, generateCertificateNumber } = require('../utils/helpers');
const { getPlatformSettings, notifyAdmins } = require('../utils/settingsHelper');

/**
 * Shared helper: unlocks/upgrades Verified Track enrollment, increments course count,
 * issues certificate if already at 100%, and notifies both student and instructor.
 */
const activateVerifiedEnrollmentAndNotify = async (order, course, studentId, isAdminAcceptance = false) => {
  const existingEnrollment = await Enrollment.findOne({
    user: studentId,
    course: course._id,
  });

  let enrollment;
  let certificate = null;
  let wasUpgrade = false;

  if (existingEnrollment) {
    const wasDropped = existingEnrollment.status === 'dropped';
    wasUpgrade = existingEnrollment.trackType === 'audit';
    existingEnrollment.status = 'active';
    existingEnrollment.trackType = 'verified';
    await existingEnrollment.save();
    enrollment = existingEnrollment;

    if (wasDropped) {
      course.enrollmentCount = (course.enrollmentCount || 0) + 1;
      await course.save();
    }

    if (existingEnrollment.progress >= 100) {
      const existingCert = await Certificate.findOne({
        user: studentId,
        course: course._id,
      });
      if (!existingCert) {
        certificate = await Certificate.create({
          user: studentId,
          course: course._id,
          certificateNumber: generateCertificateNumber(),
          grade: 'Completed with Honors',
        });
      }
    }
  } else {
    enrollment = await Enrollment.create({
      user: studentId,
      course: course._id,
      status: 'active',
      progress: 0,
      completedLessons: [],
      trackType: 'verified',
      weeklyGoalLessons: 3,
    });

    course.enrollmentCount = (course.enrollmentCount || 0) + 1;
    await course.save();
  }

  await createNotification(
    studentId,
    isAdminAcceptance
      ? 'Payment Accepted by Admin'
      : wasUpgrade
      ? 'Upgraded to Verified Track'
      : 'Order Confirmed',
    isAdminAcceptance
      ? `Admin accepted your $${order.amount} payment for "${course.title}" (TxID: ${order.transactionId}). Verified Track access is now active!`
      : `Payment of $${order.amount} for "${course.title}" succeeded (TxID: ${order.transactionId}).`,
    'success',
    `/course/${course._id}/learn`
  );

  if (course.instructor) {
    await createNotification(
      course.instructor,
      isAdminAcceptance ? 'Payment Accepted — Verified Sale' : 'Verified Enrollment Sale',
      `Verified purchase for "${course.title}" confirmed. You earned $${order.instructorEarnings} (80% split).`,
      'success',
      '/instructor/earnings'
    );
  }

  return { enrollment, certificate, wasUpgrade };
};

/**
 * Process a course purchase / checkout (supports upgrading an Audit track to Verified)
 * @route POST /api/orders/checkout
 * @access Private (Student)
 */
const checkout = async (req, res) => {
  try {
    const { courseId, paymentMethod = 'card' } = req.body;

    if (!courseId) {
      return res.status(400).json({ success: false, message: 'courseId is required.' });
    }

    const course = await Course.findById(courseId);
    if (!course) {
      return res.status(404).json({ success: false, message: 'Course not found.' });
    }

    const existingEnrollment = await Enrollment.findOne({
      user: req.user._id,
      course: courseId,
    });

    if (
      existingEnrollment &&
      existingEnrollment.status !== 'dropped' &&
      existingEnrollment.trackType !== 'audit'
    ) {
      return res.status(400).json({
        success: false,
        message: 'You already hold Verified Track access for this course.',
      });
    }

    const pendingOrder = await Order.findOne({
      user: req.user._id,
      course: courseId,
      status: 'pending',
    });
    if (pendingOrder) {
      return res.status(400).json({
        success: false,
        message: 'You already have a payment pending Admin acceptance for this course.',
      });
    }

    const amount = Number(course.price || 0);
    const settings = await getPlatformSettings();

    if (amount > 0) {
      if (!settings.allowPaymentReceive) {
        return res.status(403).json({
          success: false,
          message: 'Course payment receiving is currently turned OFF by the Admin.',
        });
      }

      const instructorUser = await User.findById(course.instructor);
      if (instructorUser && instructorUser.canReceivePayment === false) {
        return res.status(403).json({
          success: false,
          message: 'This instructor does not currently have Admin permission to receive course payments.',
        });
      }
    }

    let buyer = null;
    if (paymentMethod === 'wallet' && amount > 0) {
      buyer = await User.findById(req.user._id);
      const balance = Number(buyer?.walletBalance || 0);
      if (balance < amount) {
        return res.status(400).json({
          success: false,
          message: `Insufficient wallet balance ($${balance.toFixed(2)} available, $${amount.toFixed(2)} required).`,
        });
      }
      buyer.walletBalance = Math.round((balance - amount) * 100) / 100;
      await buyer.save();
    }

    const instructorEarnings = Math.round(amount * 0.8 * 100) / 100;
    const platformFee = Math.round(amount * 0.2 * 100) / 100;
    const transactionId = `TXN-${Date.now()}-${Math.floor(Math.random() * 10000)}`;

    const requiresApproval = amount > 0 && settings.requireAdminPaymentApproval;

    const order = await Order.create({
      user: req.user._id,
      course: course._id,
      instructor: course.instructor,
      transactionId,
      amount,
      instructorEarnings,
      platformFee,
      paymentMethod,
      status: requiresApproval ? 'pending' : 'completed',
      approvalNote: '',
      approvedBy: requiresApproval ? null : req.user._id,
      approvedAt: requiresApproval ? null : new Date(),
    });

    if (requiresApproval) {
      await notifyAdmins(
        'Payment Acceptance Required',
        `${req.user.firstName} ${req.user.lastName} paid $${amount} via ${paymentMethod} for "${course.title}" (${transactionId}). Accept to activate enrollment.`,
        'warning',
        '/admin'
      );

      await createNotification(
        req.user._id,
        'Payment Pending Admin Acceptance',
        `Your $${amount} payment for "${course.title}" (${transactionId}) was received and is awaiting Admin acceptance.`,
        'info',
        '/my-courses'
      );

      return res.status(201).json({
        success: true,
        requiresApproval: true,
        message: 'Payment submitted! Verified Track access will unlock once Admin accepts your payment.',
        order,
        walletBalance: buyer ? Number(buyer.walletBalance) : undefined,
      });
    }

    const { enrollment, certificate, wasUpgrade } = await activateVerifiedEnrollmentAndNotify(
      order,
      course,
      req.user._id,
      false
    );

    res.status(201).json({
      success: true,
      requiresApproval: false,
      message: wasUpgrade
        ? 'Upgraded to Verified Track! Assessments and certificate unlocked.'
        : 'Checkout completed! Verified Track access unlocked.',
      order,
      enrollment,
      certificate,
      walletBalance: buyer ? Number(buyer.walletBalance) : undefined,
    });
  } catch (error) {
    console.error('Error in checkout controller:', error);
    res.status(500).json({
      success: false,
      message: error.message || 'Payment processing failed.',
    });
  }
};

/**
 * Get student's purchase receipts
 * @route GET /api/orders/my-orders
 * @access Private (Student)
 */
const getMyOrders = async (req, res) => {
  try {
    const orders = await Order.find({ user: req.user._id })
      .populate('course', 'title thumbnail category')
      .sort({ createdAt: -1 });

    res.status(200).json({
      success: true,
      count: orders.length,
      orders,
    });
  } catch (error) {
    console.error('Error in getMyOrders:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to retrieve purchase receipts.',
    });
  }
};

/**
 * Get instructor revenue analytics & sales
 * @route GET /api/orders/instructor/earnings
 * @access Private (Instructor)
 */
const getInstructorEarnings = async (req, res) => {
  try {
    const allOrders = await Order.find({ instructor: req.user._id })
      .populate('course', 'title price')
      .populate('user', 'firstName lastName email')
      .sort({ createdAt: -1 });

    const completedOrders = allOrders.filter((o) => o.status === 'completed');
    const pendingOrders = allOrders.filter((o) => o.status === 'pending');
    const refundedOrders = allOrders.filter((o) => o.status === 'refunded');

    const totalSales = completedOrders.length;
    const grossRevenue = completedOrders.reduce((sum, o) => sum + Number(o.amount || 0), 0);
    const netEarnings = completedOrders.reduce((sum, o) => sum + Number(o.instructorEarnings || 0), 0);
    const pendingAmount = pendingOrders.reduce((sum, o) => sum + Number(o.instructorEarnings || 0), 0);
    const refundedAmount = refundedOrders.reduce((sum, o) => sum + Number(o.amount || 0), 0);

    res.status(200).json({
      success: true,
      totalSales,
      grossRevenue: Math.round(grossRevenue * 100) / 100,
      netEarnings: Math.round(netEarnings * 100) / 100,
      pendingCount: pendingOrders.length,
      pendingAmount: Math.round(pendingAmount * 100) / 100,
      refundedCount: refundedOrders.length,
      refundedAmount: Math.round(refundedAmount * 100) / 100,
      recentSales: completedOrders,
      pendingSales: pendingOrders,
      refundedSales: refundedOrders,
      allOrders,
    });
  } catch (error) {
    console.error('Error in getInstructorEarnings:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to retrieve instructor earnings.',
    });
  }
};

/**
 * Get all orders for system admin
 * @route GET /api/orders/admin/all
 * @access Private (Admin)
 */
const getAllOrdersAdmin = async (req, res) => {
  try {
    const orders = await Order.find()
      .populate('user', 'firstName lastName email')
      .populate('course', 'title price')
      .populate('instructor', 'firstName lastName email')
      .sort({ createdAt: -1 });

    const completedOrders = orders.filter((o) => o.status === 'completed');
    const pendingOrders = orders.filter((o) => o.status === 'pending');
    const refundedOrders = orders.filter((o) => o.status === 'refunded');

    const totalVolume = completedOrders.reduce((sum, o) => sum + Number(o.amount || 0), 0);
    const platformRevenue = completedOrders.reduce((sum, o) => sum + Number(o.platformFee || 0), 0);
    const refundedVolume = refundedOrders.reduce((sum, o) => sum + Number(o.amount || 0), 0);

    res.status(200).json({
      success: true,
      totalOrders: orders.length,
      completedCount: completedOrders.length,
      pendingCount: pendingOrders.length,
      refundedCount: refundedOrders.length,
      totalVolume: Math.round(totalVolume * 100) / 100,
      platformRevenue: Math.round(platformRevenue * 100) / 100,
      refundedVolume: Math.round(refundedVolume * 100) / 100,
      orders,
    });
  } catch (error) {
    console.error('Error in getAllOrdersAdmin:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to retrieve admin transactions.',
    });
  }
};

/**
 * Admin accepts or rejects a pending payment order
 * @route PUT /api/orders/admin/:orderId/decision
 * @access Private (Admin)
 */
const decideOrderPayment = async (req, res) => {
  try {
    const { decision, note = '' } = req.body;
    if (!['approve', 'reject'].includes(decision)) {
      return res.status(400).json({
        success: false,
        message: 'Decision must be either "approve" or "reject".',
      });
    }

    const order = await Order.findById(req.params.orderId);
    if (!order) {
      return res.status(404).json({ success: false, message: 'Order not found.' });
    }

    if (order.status !== 'pending') {
      return res.status(400).json({
        success: false,
        message: `Order has already been finalized with status "${order.status}".`,
      });
    }

    const course = await Course.findById(order.course);
    if (!course) {
      return res.status(404).json({ success: false, message: 'Associated course not found.' });
    }

    order.approvedBy = req.user._id;
    order.approvedAt = new Date();
    order.approvalNote = note;

    if (decision === 'reject') {
      order.status = 'failed';
      await order.save();

      if (order.paymentMethod === 'wallet' && Number(order.amount || 0) > 0) {
        const student = await User.findById(order.user);
        if (student) {
          student.walletBalance =
            Math.round(((Number(student.walletBalance) || 0) + Number(order.amount)) * 100) / 100;
          await student.save();
        }
      }

      await createNotification(
        order.user,
        'Payment Rejected by Admin',
        `Your $${order.amount} payment (${order.transactionId}) for "${course.title}" was declined by Admin${note ? `: ${note}` : ''}.`,
        'error',
        `/courses/${course._id}`
      );

      return res.status(200).json({
        success: true,
        message: 'Payment rejected and student notified.',
        order,
      });
    }

    order.status = 'completed';
    await order.save();

    const { enrollment, certificate } = await activateVerifiedEnrollmentAndNotify(
      order,
      course,
      order.user,
      true
    );

    res.status(200).json({
      success: true,
      message: 'Payment accepted! Student Verified Track unlocked and instructor credited.',
      order,
      enrollment,
      certificate,
    });
  } catch (error) {
    console.error('Error in decideOrderPayment:', error);
    res.status(500).json({
      success: false,
      message: error.message || 'Failed to process payment decision.',
    });
  }
};

module.exports = {
  checkout,
  getMyOrders,
  getInstructorEarnings,
  getAllOrdersAdmin,
  decideOrderPayment,
};
