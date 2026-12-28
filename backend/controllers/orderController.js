/**
 * ============================================================
 * SmartLearn LMS - Order & Revenue Controller
 * ============================================================
 * 
 * Manages commercial monetization, checkout, payment processing,
 * and account settlement (100% -> Admin Account -> 90% Instructor / 10% Admin).
 * 
 * @module controllers/orderController
 */

const Order = require('../models/Order');
const Course = require('../models/Course');
const Enrollment = require('../models/Enrollment');
const Certificate = require('../models/Certificate');
const User = require('../models/User');
const Coupon = require('../models/Coupon');
const CouponRedemption = require('../models/CouponRedemption');
const { queueUserEmail } = require('../services/mailer');

const money = (n) => `$${Number(n || 0).toFixed(2)}`;
const methodLabel = (m) => ({ card: 'Card', bkash: 'bKash', nagad: 'Nagad', stripe: 'Stripe', wallet: 'SmartLearn Wallet', free: 'Free', shurjopay: 'shurjoPay' }[m] || m || '—');
const { createNotification, generateCertificateNumber } = require('../utils/helpers');
const { getPlatformSettings, notifyAdmins } = require('../utils/settingsHelper');
const {
  initiateShurjoPayCheckout,
  verifyShurjoPayOrder,
} = require('../services/shurjopay');
const {
  round2,
  calculateRevenueSplit,
  getPrimaryAdminAccount,
  collectPaymentToAdminAccount,
  transferInstructorShareFromAdmin,
  reverseAdminEscrowOnReject,
} = require('../services/moneyTransfer');
const { calculateOrderPricing } = require('../services/pricingEngine');
const {
  getRewardSettings,
  calculateRewardCreditSplit,
  reserveRewardCreditForOrder,
  releaseRewardCreditForOrder,
  awardPurchaseRewardPoints,
} = require('../services/rewardService');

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

/**
 * Idempotently record a CouponRedemption entry and update coupon counters
 * once an order reaches the `completed` status.
 */
const recordCouponRedemptionForOrder = async (order, pricingBreakdown = null) => {
  if (!order || !order.couponId) return null;

  const existing = await CouponRedemption.findOne({ order: order._id });
  if (existing) return existing;

  const coupon = await Coupon.findById(order.couponId);
  if (!coupon) return null;

  const discountAmount = round2(
    order.couponDiscountAmount ?? pricingBreakdown?.couponDiscount ?? 0
  );
  const originalAmount = round2(
    order.originalAmount ?? pricingBreakdown?.basePrice ?? order.amount ?? 0
  );
  const finalAmount = round2(order.amount ?? pricingBreakdown?.finalAmount ?? 0);

  const redemption = await CouponRedemption.create({
    coupon: coupon._id,
    user: order.user,
    course: order.course,
    order: order._id,
    couponCode: order.couponCode || coupon.code,
    originalAmount,
    discountAmount,
    finalAmount,
    redeemedAt: new Date(),
  });

  coupon.usedCount = Number(coupon.usedCount || 0) + 1;
  coupon.totalDiscountGiven = round2(Number(coupon.totalDiscountGiven || 0) + discountAmount);
  await coupon.save();

  return redemption;
};

/** Shared validation before creating or initiating a paid checkout order */
const validateCheckoutEligibility = async (req, res, courseId, couponCode = '') => {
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
    await releaseRewardCreditForOrder(stale, 'Superseded checkout session');
    stale.status = 'failed';
    stale.gatewayStatus = 'superseded';
    await stale.save();
  }

  const settings = await getPlatformSettings();
  const normalizedCode = String(couponCode || '').trim().toUpperCase();
  let coupon = null;

  if (normalizedCode) {
    coupon = await Coupon.findOne({ code: normalizedCode });
    if (!coupon) {
      res.status(400).json({ success: false, message: 'Invalid coupon code.' });
      return null;
    }
  }

  const [paidSalesCount, userCompletedOrdersCount, userRedemptionsCount] = await Promise.all([
    Order.countDocuments({ course: course._id, status: 'completed', amount: { $gt: 0 } }),
    Order.countDocuments({ user: req.user._id, status: 'completed', amount: { $gt: 0 } }),
    coupon
      ? CouponRedemption.countDocuments({ coupon: coupon._id, user: req.user._id })
      : Promise.resolve(0),
  ]);

  let pricingBreakdown;
  try {
    pricingBreakdown = calculateOrderPricing({
      course,
      coupon,
      user: req.user,
      paidSalesCount,
      userRedemptionsCount,
      userCompletedOrdersCount,
      allowInstructorCoupons: settings.allowInstructorCoupons !== false,
    });
  } catch (err) {
    res.status(err.statusCode || 400).json({
      success: false,
      message: err.message || 'Coupon cannot be applied to this course.',
    });
    return null;
  }

  const amount = pricingBreakdown.finalAmount;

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

  return { course, amount, pricingBreakdown, coupon, settings };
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
      isAdminAcceptance ? 'Payment Accepted — 90% Transferred' : 'Verified Enrollment Sale — 90% Credited',
      `Verified purchase ($${Number(order.amount || 0).toFixed(2)}) for "${course.title}" settled. $${Number(order.instructorEarnings || 0).toFixed(2)} (90%) transferred from Admin Account to your Instructor Account ($${Number(order.platformFee || 0).toFixed(2)} / 10% platform fee).`,
      'success',
      '/instructor/earnings'
    );
  }

  // Email receipts: student (billing) and instructor "money received" (billing)
  try {
    const [student, instructor] = await Promise.all([
      User.findById(studentId),
      course.instructor ? User.findById(course.instructor) : null,
    ]);
    const appUrl = (process.env.CLIENT_URL || 'http://localhost:5173').split(',')[0].trim();
    if (Number(order.amount || 0) > 0) {
      queueUserEmail('payment.success', student, {
        courseTitle: course.title,
        amount: money(order.amount),
        transactionId: order.transactionId,
        method: methodLabel(order.paymentMethod),
        date: new Date().toUTCString(),
        courseUrl: `${appUrl}/course/${course._id}/learn`,
      });
      queueUserEmail('sale.received', instructor, {
        courseTitle: course.title,
        studentName: student ? `${student.firstName} ${student.lastName}` : 'A student',
        amount: money(order.amount),
        earning: money(order.instructorEarnings),
        fee: money(order.platformFee),
        transactionId: order.transactionId,
      });
    }
    if (certificate && student) {
      queueUserEmail('certificate.issued', student, {
        courseTitle: course.title,
        certificateNumber: certificate.certificateNumber,
        certificateUrl: `${appUrl}/certificate/${certificate.certificateNumber}`,
      });
    }
  } catch (mailErr) {
    console.warn('[mail] order emails skipped:', mailErr.message);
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
    const {
      courseId,
      paymentMethod = 'card',
      couponCode = '',
      useRewardCredit = false,
      rewardCreditAmount = null,
    } = req.body;
    if (paymentMethod === 'shurjopay') {
      return res.status(400).json({
        success: false,
        message: 'Use /api/orders/shurjopay/initiate for shurjoPay gateway checkouts.',
      });
    }

    const valid = await validateCheckoutEligibility(req, res, courseId, couponCode);
    if (!valid) return;
    const { course, amount, pricingBreakdown, coupon, settings } = valid;

    const subtotalBeforeReward = amount;
    const [rewardSettings, buyerDoc] = await Promise.all([
      getRewardSettings(),
      User.findById(req.user._id),
    ]);

    const rewardSplit = calculateRewardCreditSplit({
      subtotalBeforeReward,
      userRewardCreditBalance: buyerDoc?.rewardCreditBalance || 0,
      useRewardCredit: Boolean(useRewardCredit),
      requestedRewardCreditAmount: rewardCreditAmount,
      rewardSettings,
    });

    if (rewardSplit.mergeDisabled) {
      return res.status(400).json({
        success: false,
        message: 'Merging Course Reward Dollars with real money is currently disabled by Admin.',
      });
    }

    const realMoneyDue = rewardSplit.realMoneyDue;
    const rewardCreditApplied = rewardSplit.rewardCreditApplied;
    const finalPricing = {
      ...pricingBreakdown,
      rewardCreditApplied,
      realMoneyDue,
    };

    if (realMoneyDue <= 0) {
      const transactionId = `TXN-${Date.now()}-${Math.floor(Math.random() * 10000)}`;
      const freeNoteParts = [];
      if (coupon) freeNoteParts.push(`coupon ${coupon.code}`);
      if (rewardCreditApplied > 0) {
        freeNoteParts.push(`$${rewardCreditApplied.toFixed(2)} Course Reward Dollars`);
      }

      const order = await Order.create({
        user: req.user._id,
        course: course._id,
        instructor: course.instructor,
        transactionId,
        amount: 0,
        originalAmount: pricingBreakdown.basePrice,
        courseDiscountAmount: pricingBreakdown.courseSaleDiscount,
        couponDiscountAmount: pricingBreakdown.couponDiscount,
        rewardCreditUsed: rewardCreditApplied,
        rewardCreditDeducted: false,
        couponId: coupon ? coupon._id : null,
        couponCode: coupon ? coupon.code : '',
        instructorEarnings: 0,
        platformFee: 0,
        paymentMethod: 'free',
        status: 'completed',
        collectedToAdmin: false,
        settledToInstructor: false,
        approvalNote: freeNoteParts.length > 0 ? `Free checkout via ${freeNoteParts.join(' + ')}` : '',
        approvedBy: req.user._id,
        approvedAt: new Date(),
      });

      let rewardReserve = null;
      if (rewardCreditApplied > 0) {
        try {
          rewardReserve = await reserveRewardCreditForOrder(order, req.user._id, rewardCreditApplied);
        } catch (reserveErr) {
          order.status = 'failed';
          await order.save().catch(() => {});
          return res.status(reserveErr.statusCode || 400).json({
            success: false,
            message: reserveErr.message || 'Could not apply Course Reward Dollars.',
          });
        }
      }

      await recordCouponRedemptionForOrder(order, pricingBreakdown);

      const { enrollment, certificate, wasUpgrade } = await activateVerifiedEnrollmentAndNotify(
        order,
        course,
        req.user._id,
        false
      );

      const updatedRewardCreditBalance =
        rewardReserve?.rewardCreditBalance ?? round2(buyerDoc?.rewardCreditBalance || 0);

      return res.status(201).json({
        success: true,
        requiresApproval: false,
        message: rewardCreditApplied > 0
          ? wasUpgrade
            ? 'Upgraded to Verified Track using Course Reward Dollars!'
            : 'Checkout completed using Course Reward Dollars! Verified Track unlocked.'
          : wasUpgrade
          ? 'Upgraded to Verified Track for free!'
          : 'Checkout completed! Verified Track unlocked.',
        order,
        enrollment,
        certificate,
        rewardCreditUsed: rewardCreditApplied,
        rewardCreditBalance: updatedRewardCreditBalance,
        rewardPointsEarned: 0,
        pricing: finalPricing,
      });
    }

    let buyer = buyerDoc;
    if (paymentMethod === 'wallet' && realMoneyDue > 0) {
      buyer = buyer || (await User.findById(req.user._id));
      const balance = Number(buyer?.walletBalance || 0);
      if (balance < realMoneyDue) {
        return res.status(400).json({
          success: false,
          message: `Insufficient wallet balance ($${balance.toFixed(2)} available, $${realMoneyDue.toFixed(2)} required).`,
        });
      }
    }

    const { instructorEarnings, platformFee } = calculateRevenueSplit(realMoneyDue);
    const transactionId = `TXN-${Date.now()}-${Math.floor(Math.random() * 10000)}`;

    const requiresApproval = realMoneyDue > 0 && settings.requireAdminPaymentApproval;

    const order = await Order.create({
      user: req.user._id,
      course: course._id,
      instructor: course.instructor,
      transactionId,
      amount: realMoneyDue,
      originalAmount: pricingBreakdown.basePrice,
      courseDiscountAmount: pricingBreakdown.courseSaleDiscount,
      couponDiscountAmount: pricingBreakdown.couponDiscount,
      rewardCreditUsed: rewardCreditApplied,
      rewardCreditDeducted: false,
      couponId: coupon ? coupon._id : null,
      couponCode: coupon ? coupon.code : '',
      instructorEarnings,
      platformFee,
      paymentMethod,
      status: requiresApproval ? 'pending' : 'completed',
      collectedToAdmin: false,
      settledToInstructor: false,
      approvalNote: '',
      approvedBy: requiresApproval ? null : req.user._id,
      approvedAt: requiresApproval ? null : new Date(),
    });

    let rewardReserve = null;
    if (rewardCreditApplied > 0) {
      try {
        rewardReserve = await reserveRewardCreditForOrder(order, req.user._id, rewardCreditApplied);
      } catch (reserveErr) {
        order.status = 'failed';
        await order.save().catch(() => {});
        return res.status(reserveErr.statusCode || 400).json({
          success: false,
          message: reserveErr.message || 'Could not reserve Course Reward Dollars.',
        });
      }
    }

    if (paymentMethod === 'wallet' && realMoneyDue > 0) {
      buyer = await User.findById(req.user._id);
      const balance = Number(buyer?.walletBalance || 0);
      if (balance < realMoneyDue) {
        await releaseRewardCreditForOrder(order, 'Insufficient wallet balance');
        order.status = 'failed';
        await order.save().catch(() => {});
        return res.status(400).json({
          success: false,
          message: `Insufficient wallet balance ($${balance.toFixed(2)} available, $${realMoneyDue.toFixed(2)} required).`,
        });
      }
      buyer.walletBalance = round2(Math.max(0, balance - realMoneyDue));
      await buyer.save();
    }

    const updatedRewardCreditBalance =
      rewardReserve?.rewardCreditBalance ?? round2(buyer?.rewardCreditBalance ?? buyerDoc?.rewardCreditBalance ?? 0);

    // Step 1: Send 100% of paid funds to the Primary Admin Account
    await collectPaymentToAdminAccount(order);

    if (requiresApproval) {
      await notifyAdmins(
        'Payment Received in Admin Account — Acceptance Required',
        `${req.user.firstName} ${req.user.lastName} paid $${realMoneyDue.toFixed(2)} via ${paymentMethod} for "${course.title}" (${transactionId}). Accept to transfer $${instructorEarnings.toFixed(2)} (90%) to instructor and retain $${platformFee.toFixed(2)} (10%).`,
        'warning',
        '/admin?tab=payments'
      );

      await createNotification(
        req.user._id,
        'Payment Sent to Admin Account — Pending Acceptance',
        `Your $${realMoneyDue.toFixed(2)} payment for "${course.title}" (${transactionId}) reached Admin Account and awaits acceptance.`,
        'info',
        '/my-courses'
      );
      queueUserEmail('payment.pending', req.user, { courseTitle: course.title, amount: money(realMoneyDue), transactionId });

      return res.status(201).json({
        success: true,
        requiresApproval: true,
        message: 'Payment sent to Admin account! Verified Track unlocks once Admin accepts.',
        order,
        pricing: finalPricing,
        rewardCreditUsed: rewardCreditApplied,
        rewardCreditBalance: updatedRewardCreditBalance,
        walletBalance: buyer ? Number(buyer.walletBalance) : undefined,
      });
    }

    // Step 2: Immediately settle 90% from Admin Account -> Instructor Account, keeping 10%
    const transfer = await transferInstructorShareFromAdmin(order);
    await recordCouponRedemptionForOrder(order, pricingBreakdown);

    const { enrollment, certificate, wasUpgrade } = await activateVerifiedEnrollmentAndNotify(
      order,
      course,
      req.user._id,
      false
    );

    const rewardAward = await awardPurchaseRewardPoints(order, course.title);

    res.status(201).json({
      success: true,
      requiresApproval: false,
      message: wasUpgrade
        ? 'Upgraded to Verified Track! 90% transferred to instructor & 10% retained.'
        : 'Checkout completed! Payment settled (90% instructor / 10% platform).',
      order,
      enrollment,
      certificate,
      transfer,
      pricing: finalPricing,
      rewardCreditUsed: rewardCreditApplied,
      rewardCreditBalance: updatedRewardCreditBalance,
      rewardPointsEarned: order.rewardPointsEarned || rewardAward?.points || 0,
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
    const [allOrders, instructorUser] = await Promise.all([
      Order.find({ instructor: req.user._id })
        .populate('course', 'title price')
        .populate('user', 'firstName lastName email')
        .sort({ createdAt: -1 }),
      User.findById(req.user._id),
    ]);

    const completedOrders = allOrders.filter((o) => o.status === 'completed');
    const pendingOrders = allOrders.filter(
      (o) =>
        o.status === 'pending' &&
        !(o.paymentMethod === 'shurjopay' && o.gatewayStatus === 'initiated')
    );
    const refundedOrders = allOrders.filter((o) => o.status === 'refunded');

    const totalSales = completedOrders.length;
    const grossRevenue = completedOrders.reduce((sum, o) => sum + Number(o.amount || 0), 0);
    const netEarnings = completedOrders.reduce((sum, o) => sum + Number(o.instructorEarnings || 0), 0);
    const platformFeeTotal = completedOrders.reduce((sum, o) => sum + Number(o.platformFee || 0), 0);
    const pendingAmount = pendingOrders.reduce((sum, o) => sum + Number(o.instructorEarnings || 0), 0);
    const refundedAmount = refundedOrders.reduce((sum, o) => sum + Number(o.amount || 0), 0);

    res.status(200).json({
      success: true,
      totalSales,
      grossRevenue: round2(grossRevenue),
      netEarnings: round2(netEarnings),
      platformFeeTotal: round2(platformFeeTotal),
      instructorWalletBalance: round2(instructorUser?.walletBalance || 0),
      pendingCount: pendingOrders.length,
      pendingAmount: round2(pendingAmount),
      refundedCount: refundedOrders.length,
      refundedAmount: round2(refundedAmount),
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
    const [orders, adminUser] = await Promise.all([
      Order.find()
        .populate('user', 'firstName lastName email')
        .populate('course', 'title price')
        .populate('instructor', 'firstName lastName email walletBalance')
        .sort({ createdAt: -1 }),
      getPrimaryAdminAccount(),
    ]);

    const completedOrders = orders.filter((o) => o.status === 'completed');
    const pendingOrders = orders.filter(
      (o) =>
        o.status === 'pending' &&
        !(o.paymentMethod === 'shurjopay' && o.gatewayStatus === 'initiated')
    );
    const refundedOrders = orders.filter((o) => o.status === 'refunded');

    const totalRevenue = completedOrders.reduce((sum, o) => sum + Number(o.amount || 0), 0);
    const instructorTransferredTotal = completedOrders.reduce(
      (sum, o) => sum + Number(o.instructorEarnings || 0),
      0
    );
    const adminEarnings = completedOrders.reduce((sum, o) => sum + Number(o.platformFee || 0), 0);
    const pendingEscrowTotal = pendingOrders.reduce((sum, o) => sum + Number(o.amount || 0), 0);
    const refundedVolume = refundedOrders.reduce((sum, o) => sum + Number(o.amount || 0), 0);

    res.status(200).json({
      success: true,
      totalOrders: orders.length,
      completedCount: completedOrders.length,
      pendingCount: pendingOrders.length,
      refundedCount: refundedOrders.length,
      totalRevenue: round2(totalRevenue),
      totalVolume: round2(totalRevenue),
      instructorTransferredTotal: round2(instructorTransferredTotal),
      adminEarnings: round2(adminEarnings),
      platformRevenue: round2(adminEarnings),
      pendingEscrowTotal: round2(pendingEscrowTotal),
      refundedVolume: round2(refundedVolume),
      adminAccount: adminUser
        ? {
            _id: adminUser._id,
            name: `${adminUser.firstName || ''} ${adminUser.lastName || ''}`.trim() || adminUser.email,
            email: adminUser.email,
            walletBalance: round2(adminUser.walletBalance || 0),
          }
        : null,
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
      await reverseAdminEscrowOnReject(order);
      await releaseRewardCreditForOrder(order, 'Payment rejected by Admin');
      order.status = 'failed';
      await order.save();

      if (order.paymentMethod === 'wallet' && Number(order.amount || 0) > 0) {
        const student = await User.findById(order.user);
        if (student) {
          student.walletBalance =
            round2((Number(student.walletBalance) || 0) + Number(order.amount));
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
      queueUserEmail('payment.rejected', await User.findById(order.user), {
        courseTitle: course.title,
        amount: money(order.amount),
        transactionId: order.transactionId,
        note: note || 'No reason was given.',
      });

      return res.status(200).json({
        success: true,
        message: 'Payment rejected and student notified.',
        order,
      });
    }

    order.status = 'completed';
    await order.save();

    // Transfer 90% from Admin Account -> Instructor Account, retaining 10% platform earning
    const transfer = await transferInstructorShareFromAdmin(order);
    await recordCouponRedemptionForOrder(order);

    const { enrollment, certificate } = await activateVerifiedEnrollmentAndNotify(
      order,
      course,
      order.user,
      true
    );

    const rewardAward = await awardPurchaseRewardPoints(order, course.title);

    res.status(200).json({
      success: true,
      message: `Payment accepted! $${Number(order.instructorEarnings || 0).toFixed(2)} (90%) sent to instructor account; $${Number(order.platformFee || 0).toFixed(2)} (10%) Admin earning retained.`,
      order,
      transfer,
      enrollment,
      certificate,
      rewardPointsEarned: order.rewardPointsEarned || rewardAward?.points || 0,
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
      couponCode = '',
      useRewardCredit = false,
      rewardCreditAmount = null,
      customerPhone = '01700000000',
      customerAddress = 'Dhaka, Bangladesh',
      customerCity = 'Dhaka',
    } = req.body;

    const valid = await validateCheckoutEligibility(req, res, courseId, couponCode);
    if (!valid) return;
    const { course, amount, pricingBreakdown, coupon, settings } = valid;

    if (amount <= 0) {
      return res.status(400).json({
        success: false,
        message: 'This course is free after discount/coupon; complete free checkout via /api/orders/checkout.',
      });
    }

    const [rewardSettings, buyerDoc] = await Promise.all([
      getRewardSettings(),
      User.findById(req.user._id),
    ]);

    const rewardSplit = calculateRewardCreditSplit({
      subtotalBeforeReward: amount,
      userRewardCreditBalance: buyerDoc?.rewardCreditBalance || 0,
      useRewardCredit: Boolean(useRewardCredit),
      requestedRewardCreditAmount: rewardCreditAmount,
      rewardSettings,
    });

    if (rewardSplit.mergeDisabled) {
      return res.status(400).json({
        success: false,
        message: 'Merging Course Reward Dollars with real money is currently disabled by Admin.',
      });
    }

    const realMoneyDue = rewardSplit.realMoneyDue;
    const rewardCreditApplied = rewardSplit.rewardCreditApplied;

    if (realMoneyDue <= 0) {
      return res.status(400).json({
        success: false,
        message: 'Your Course Reward Dollars cover the full amount; complete checkout via /api/orders/checkout.',
      });
    }

    if (!settings.shurjopayEnabled) {
      return res.status(403).json({
        success: false,
        message: 'shurjoPay gateway is currently turned OFF by Admin.',
      });
    }

    const { instructorEarnings, platformFee } = calculateRevenueSplit(realMoneyDue);
    const transactionId = `SP-${Date.now()}-${Math.floor(1000 + Math.random() * 9000)}`;

    order = await Order.create({
      user: req.user._id,
      course: course._id,
      instructor: course.instructor,
      transactionId,
      amount: realMoneyDue,
      originalAmount: pricingBreakdown.basePrice,
      courseDiscountAmount: pricingBreakdown.courseSaleDiscount,
      couponDiscountAmount: pricingBreakdown.couponDiscount,
      rewardCreditUsed: rewardCreditApplied,
      rewardCreditDeducted: false,
      couponId: coupon ? coupon._id : null,
      couponCode: coupon ? coupon.code : '',
      instructorEarnings,
      platformFee,
      paymentMethod: 'shurjopay',
      status: 'pending',
      gatewayOrderId: '',
      gatewayStatus: 'initiated',
      gatewayPayload: '',
      collectedToAdmin: false,
      settledToInstructor: false,
      approvalNote: '',
      approvedBy: null,
      approvedAt: null,
    });

    if (rewardCreditApplied > 0) {
      await reserveRewardCreditForOrder(order, req.user._id, rewardCreditApplied);
    }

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
    order.gatewayAmount = Number(spSession.payableAmount) || 0;
    order.gatewayCurrency = String(spSession.currency || '');
    await order.save();

    res.status(201).json({
      success: true,
      checkoutUrl: spSession.checkoutUrl,
      orderId: order._id,
      transactionId: order.transactionId,
      spOrderId: order.gatewayOrderId,
      payableAmount: spSession.payableAmount,
      realMoneyDue,
      rewardCreditUsed: rewardCreditApplied,
      currency: spSession.currency,
      mode: spSession.mode,
    });
  } catch (error) {
    if (order) {
      await releaseRewardCreditForOrder(order, 'shurjoPay init failed').catch(() => {});
      order.status = 'failed';
      order.gatewayStatus = 'init_failed';
      order.gatewayPayload = JSON.stringify({ error: error.message });
      await order.save().catch(() => {});
    }
    console.error('Error in initiateShurjoPay:', error);
    res.status(error.statusCode || 502).json({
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
      await releaseRewardCreditForOrder(order, 'shurjoPay verification failed');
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

    // The gateway must confirm at least the amount we asked it to charge
    const expected = Number(order.gatewayAmount) || 0;
    const paid = Number(verification.amount || verification.payableAmount) || 0;
    const currencyOk =
      !order.gatewayCurrency || !verification.currency ||
      String(order.gatewayCurrency).toUpperCase() === String(verification.currency).toUpperCase();
    if (expected > 0 && (paid + 0.01 < expected || !currencyOk)) {
      await releaseRewardCreditForOrder(order, 'shurjoPay verification failed');
      order.status = 'failed';
      order.gatewayStatus = 'amount_mismatch';
      order.approvalNote = `shurjoPay reported ${paid} ${verification.currency || ''}, expected ${expected} ${order.gatewayCurrency || ''}.`;
      await order.save();
      console.warn(`[shurjoPay] amount mismatch on order ${order._id}: ${order.approvalNote}`);
      return res.status(400).json({
        success: false,
        message: 'The paid amount does not match this order. Please contact support with your transaction ID.',
        order,
        course,
      });
    }

    order.gatewayStatus = 'verified';
    if (verification.bankTrxId) {
      order.approvalNote = `shurjoPay Bank Tx: ${verification.bankTrxId} (${verification.method})`;
    }

    // Step 1: Verified payment enters Admin Account
    await collectPaymentToAdminAccount(order);

    const requiresApproval = Number(order.amount || 0) > 0 && settings.requireAdminPaymentApproval;

    if (requiresApproval) {
      order.status = 'pending';
      await order.save();

      await notifyAdmins(
        'shurjoPay Received in Admin Account — Acceptance Required',
        `${req.user.firstName} ${req.user.lastName} paid $${order.amount} via shurjoPay (${verification.bankTrxId || order.transactionId}) for "${course.title}". Accept to transfer 90% ($${Number(order.instructorEarnings || 0).toFixed(2)}) to instructor & keep 10% ($${Number(order.platformFee || 0).toFixed(2)}).`,
        'info',
        '/admin?tab=payments'
      );

      await createNotification(
        req.user._id,
        'shurjoPay Sent to Admin Account — Pending Acceptance',
        `Your shurjoPay payment (${order.transactionId}) for "${course.title}" reached Admin Account and awaits acceptance.`,
        'info',
        '/my-courses'
      );
      queueUserEmail('payment.pending', req.user, {
        courseTitle: course.title,
        amount: money(order.amount),
        transactionId: order.transactionId,
      });

      return res.status(200).json({
        success: true,
        requiresApproval: true,
        message: 'shurjoPay verified and received in Admin Account! Verified Track unlocks once Admin accepts.',
        order,
        course,
        verification,
      });
    }

    order.status = 'completed';
    order.approvedBy = req.user._id;
    order.approvedAt = new Date();
    await order.save();

    // Step 2: Settle 90% to Instructor Account, keep 10% Admin earning
    const transfer = await transferInstructorShareFromAdmin(order);
    await recordCouponRedemptionForOrder(order);

    const { enrollment, certificate, wasUpgrade } = await activateVerifiedEnrollmentAndNotify(
      order,
      course,
      req.user._id,
      false
    );

    const rewardAward = await awardPurchaseRewardPoints(order, course.title);

    res.status(200).json({
      success: true,
      requiresApproval: false,
      message: wasUpgrade
        ? 'shurjoPay verified! 90% transferred to instructor & Upgraded to Verified Track.'
        : 'shurjoPay verified! 90% transferred to instructor & Verified Track unlocked.',
      order,
      course,
      enrollment,
      certificate,
      transfer,
      verification,
      rewardPointsEarned: order.rewardPointsEarned || rewardAward?.points || 0,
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
      await releaseRewardCreditForOrder(order, 'shurjoPay checkout cancelled');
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
