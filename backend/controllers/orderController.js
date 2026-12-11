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
const {
  initiateShurjoPayCheckout,
  verifyShurjoPayOrder,
} = require('../utils/shurjopay');

const resolveTrustedClientOrigin = (req) => {
  const allowed = (process.env.CLIENT_URL || 'http://localhost:5173')
    .split(',')
    .map((o) => o.trim().replace(/\/+$/, ''))
    .filter(Boolean);
  const origin = String(req.headers?.origin || '').trim().replace(/\/+$/, '');
  if (
    origin &&
    (allowed.includes(origin) ||
      /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(origin))
  ) {
    return origin;
  }
  return allowed[0] || 'http://localhost:5173';
};

/** Shared validation before creating or initiating a paid checkout order */
const validateCheckoutEligibility = async (req, res, courseId) => {
  if (!courseId) {
    res.status(400).json({ success: false, message: 'courseId is required.' });
    return null;
  }

  const course = await Course.findById(courseId);
  if (!course) {
    res.status(404).json({ success: false, message: 'Course not found.' });
    return null;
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
    res.status(400).json({
      success: false,
      message: 'You already hold Verified Track access for this course.',
    });
    return null;
  }

  const pendingOrders = await Order.find({
    user: req.user._id,
    course: courseId,
    status: 'pending',
  });

  // Allow retrying if the only pending order was an uncompleted gateway checkout attempt
  const blockingPending = (pendingOrders || []).find(
    (o) => !(o.paymentMethod === 'shurjopay' && o.gatewayStatus === 'initiated')
  );
  if (blockingPending) {
    res.status(400).json({
      success: false,
      message: 'You already have a payment pending Admin acceptance for this course.',
    });
    return null;
  }

  // Close abandoned unverified gateway checkouts before starting a fresh one
  for (const stale of pendingOrders || []) {
    stale.status = 'failed';
    stale.gatewayStatus = 'superseded';
    await stale.save();
  }

  const amount = Number(course.price || 0);
  const settings = await getPlatformSettings();

  if (amount > 0) {
    if (!settings.allowPaymentReceive) {
      res.status(403).json({
        success: false,
        message: 'Course payment receiving is currently turned OFF by the Admin.',
      });
      return null;
    }

    const instructorUser = await User.findById(course.instructor);
    if (instructorUser && instructorUser.canReceivePayment === false) {
      res.status(403).json({
        success: false,
        message: 'This instructor does not currently have Admin permission to receive course payments.',
      });
      return null;
    }
  }

  return { course, amount, settings };
};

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
    if (paymentMethod === 'shurjopay') {
      return res.status(400).json({
        success: false,
        message: 'Use /api/orders/shurjopay/initiate for shurjoPay gateway checkouts.',
      });
    }

    const valid = await validateCheckoutEligibility(req, res, courseId);
    if (!valid) return;
    const { course, amount, settings } = valid;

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

    if (order.paymentMethod === 'shurjopay' && order.gatewayStatus === 'initiated') {
      return res.status(400).json({
        success: false,
        message: 'Cannot approve an unverified shurjoPay session before gateway confirmation.',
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

/**
 * Initiate a real shurjoPay v2 checkout session and return gateway redirect URL
 * @route POST /api/orders/shurjopay/initiate
 * @access Private (Student)
 */
const initiateShurjoPay = async (req, res) => {
  let order = null;
  try {
    const {
      courseId,
      customerPhone = '01700000000',
      customerAddress = 'Dhaka, Bangladesh',
      customerCity = 'Dhaka',
    } = req.body;

    const valid = await validateCheckoutEligibility(req, res, courseId);
    if (!valid) return;
    const { course, amount, settings } = valid;

    if (amount <= 0) {
      return res.status(400).json({
        success: false,
        message: 'Free courses do not require shurjoPay checkout; enroll directly.',
      });
    }

    if (!settings.shurjopayEnabled) {
      return res.status(403).json({
        success: false,
        message: 'shurjoPay gateway is currently turned OFF by Admin.',
      });
    }

    const instructorEarnings = Math.round(amount * 0.8 * 100) / 100;
    const platformFee = Math.round(amount * 0.2 * 100) / 100;
    const transactionId = `SP-${Date.now()}-${Math.floor(1000 + Math.random() * 9000)}`;

    order = await Order.create({
      user: req.user._id,
      course: course._id,
      instructor: course.instructor,
      transactionId,
      amount,
      instructorEarnings,
      platformFee,
      paymentMethod: 'shurjopay',
      status: 'pending',
      gatewayOrderId: '',
      gatewayStatus: 'initiated',
      gatewayPayload: '',
      approvalNote: '',
      approvedBy: null,
      approvedAt: null,
    });

    const spSession = await initiateShurjoPayCheckout({
      settings,
      order,
      course,
      user: req.user,
      customerPhone,
      customerAddress,
      customerCity,
      clientIp: req.ip,
      clientBaseUrl: resolveTrustedClientOrigin(req),
    });

    order.gatewayOrderId = spSession.spOrderId || order.transactionId;
    order.gatewayPayload = JSON.stringify(spSession.raw || {});
    await order.save();

    res.status(201).json({
      success: true,
      checkoutUrl: spSession.checkoutUrl,
      orderId: order._id,
      transactionId: order.transactionId,
      spOrderId: order.gatewayOrderId,
      payableAmount: spSession.payableAmount,
      currency: spSession.currency,
      mode: spSession.mode,
    });
  } catch (error) {
    if (order) {
      order.status = 'failed';
      order.gatewayStatus = 'init_failed';
      order.gatewayPayload = JSON.stringify({ error: error.message });
      await order.save().catch(() => {});
    }
    console.error('Error in initiateShurjoPay:', error);
    res.status(502).json({
      success: false,
      message: error.message || 'Could not initiate shurjoPay checkout.',
    });
  }
};

/**
 * Verify completed shurjoPay payment on callback & fulfill enrollment / Admin queue
 * @route POST /api/orders/shurjopay/verify
 * @access Private (Student)
 */
const verifyShurjoPay = async (req, res) => {
  try {
    const rawOrderId = String(req.body?.orderId || req.query?.order_id || '').trim();
    if (!rawOrderId) {
      return res.status(400).json({ success: false, message: 'shurjoPay orderId is required.' });
    }

    let order =
      (await Order.findOne({ gatewayOrderId: rawOrderId, user: req.user._id })) ||
      (await Order.findOne({ transactionId: rawOrderId, user: req.user._id })) ||
      (await Order.findOne({ _id: rawOrderId, user: req.user._id }));

    if (!order) {
      return res.status(404).json({
        success: false,
        message: 'Matching shurjoPay order was not found for your account.',
      });
    }

    const course = await Course.findById(order.course);
    if (!course) {
      return res.status(404).json({ success: false, message: 'Associated course not found.' });
    }

    if (order.status === 'completed') {
      const enrollment = await Enrollment.findOne({ user: req.user._id, course: course._id });
      return res.status(200).json({
        success: true,
        alreadyCompleted: true,
        requiresApproval: false,
        message: 'Your shurjoPay transaction was already confirmed.',
        order,
        course,
        enrollment,
      });
    }

    if (order.status === 'pending' && order.gatewayStatus === 'verified') {
      return res.status(200).json({
        success: true,
        requiresApproval: true,
        message: 'shurjoPay payment verified and awaiting Admin acceptance.',
        order,
        course,
      });
    }

    const settings = await getPlatformSettings({ fresh: true });
    const verification = await verifyShurjoPayOrder(
      order.gatewayOrderId || rawOrderId,
      settings
    );

    order.gatewayPayload = JSON.stringify(verification.raw || {});

    if (!verification.verified) {
      order.status = 'failed';
      order.gatewayStatus = verification.bankStatus || `sp_code_${verification.spCode || 'failed'}`;
      await order.save();
      return res.status(400).json({
        success: false,
        message: verification.message || 'shurjoPay payment was not completed.',
        order,
        course,
        verification,
      });
    }

    order.gatewayStatus = 'verified';
    if (verification.bankTrxId) {
      order.approvalNote = `shurjoPay Bank Tx: ${verification.bankTrxId} (${verification.method})`;
    }

    const requiresApproval = Number(order.amount || 0) > 0 && settings.requireAdminPaymentApproval;

    if (requiresApproval) {
      order.status = 'pending';
      await order.save();

      await notifyAdmins(
        'shurjoPay Payment Verified — Acceptance Required',
        `${req.user.firstName} ${req.user.lastName} paid $${order.amount} via shurjoPay (${verification.bankTrxId || order.transactionId}) for "${course.title}". Accept to activate Verified Track.`,
        'info',
        '/admin?tab=payments'
      );

      await createNotification(
        req.user._id,
        'shurjoPay Verified — Pending Admin Acceptance',
        `Your shurjoPay payment (${order.transactionId}) for "${course.title}" was verified and awaits Admin acceptance.`,
        'info',
        '/my-courses'
      );

      return res.status(200).json({
        success: true,
        requiresApproval: true,
        message: 'shurjoPay payment verified! Verified Track unlocks once Admin accepts.',
        order,
        course,
        verification,
      });
    }

    order.status = 'completed';
    order.approvedBy = req.user._id;
    order.approvedAt = new Date();
    await order.save();

    const { enrollment, certificate, wasUpgrade } = await activateVerifiedEnrollmentAndNotify(
      order,
      course,
      req.user._id,
      false
    );

    res.status(200).json({
      success: true,
      requiresApproval: false,
      message: wasUpgrade
        ? 'shurjoPay verified & upgraded to Verified Track!'
        : 'shurjoPay verified! Verified Track access unlocked.',
      order,
      course,
      enrollment,
      certificate,
      verification,
    });
  } catch (error) {
    console.error('Error in verifyShurjoPay:', error);
    res.status(502).json({
      success: false,
      message: error.message || 'Failed to verify shurjoPay payment.',
    });
  }
};

/**
 * Mark an interrupted shurjoPay session as cancelled cleanly so student can retry
 * @route POST /api/orders/shurjopay/cancel
 * @access Private (Student)
 */
const cancelShurjoPay = async (req, res) => {
  try {
    const rawOrderId = String(req.body?.orderId || req.query?.order_id || '').trim();
    let order = null;
    if (rawOrderId) {
      order =
        (await Order.findOne({ gatewayOrderId: rawOrderId, user: req.user._id })) ||
        (await Order.findOne({ transactionId: rawOrderId, user: req.user._id })) ||
        (await Order.findOne({ _id: rawOrderId, user: req.user._id }));
    } else {
      const pending = await Order.find({
        user: req.user._id,
        paymentMethod: 'shurjopay',
        status: 'pending',
        gatewayStatus: 'initiated',
      }).sort({ createdAt: -1 });
      order = pending?.[0] || null;
    }

    if (order && order.status === 'pending' && order.gatewayStatus === 'initiated') {
      order.status = 'failed';
      order.gatewayStatus = 'cancelled';
      await order.save();
    }

    res.status(200).json({
      success: true,
      message: 'shurjoPay checkout session cancelled.',
      order,
      courseId: order?.course || null,
    });
  } catch (error) {
    console.error('Error in cancelShurjoPay:', error);
    res.status(500).json({ success: false, message: 'Failed to cancel checkout session.' });
  }
};

module.exports = {
  checkout,
  initiateShurjoPay,
  verifyShurjoPay,
  cancelShurjoPay,
  getMyOrders,
  getInstructorEarnings,
  getAllOrdersAdmin,
  decideOrderPayment,
};
