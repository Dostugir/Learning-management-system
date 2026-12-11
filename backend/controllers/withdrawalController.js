/**
 * ============================================================
 * SmartLearn LMS - Two-Step Course Withdrawal & Refund Controller
 * ============================================================
 *
 * Implements the full withdrawal pipeline:
 * 1. Student requests withdrawal -> notifies BOTH Instructor & Admin
 * 2. Instructor accepts (or declines) in Instructor Panel -> notifies Admin & Student
 * 3. Admin allows (or declines) in Admin Panel -> drops enrollment, refunds order,
 *    credits money back to student walletBalance, and notifies Student & Instructor.
 *
 * @module controllers/withdrawalController
 */

const WithdrawalRequest = require('../models/WithdrawalRequest');
const Enrollment = require('../models/Enrollment');
const Course = require('../models/Course');
const Order = require('../models/Order');
const User = require('../models/User');
const { createNotification } = require('../utils/helpers');
const { getPlatformSettings, notifyAdmins } = require('../utils/settingsHelper');
const { reverseOrderTransferOnRefund } = require('../utils/moneyTransfer');

/**
 * Student submits a course withdrawal & refund request
 * @route POST /api/withdrawals
 * @access Private (Student)
 */
const requestWithdrawal = async (req, res) => {
  try {
    const { courseId, reason = '' } = req.body;

    if (!courseId) {
      return res.status(400).json({ success: false, message: 'courseId is required.' });
    }
    if (!String(reason).trim() || String(reason).trim().length < 3) {
      return res.status(400).json({
        success: false,
        message: 'Please provide a brief reason for withdrawing from this course.',
      });
    }

    const settings = await getPlatformSettings();
    if (!settings.allowStudentWithdrawals) {
      return res.status(403).json({
        success: false,
        message: 'Student course withdrawals are currently turned OFF by the Admin.',
      });
    }

    const course = await Course.findById(courseId);
    if (!course) {
      return res.status(404).json({ success: false, message: 'Course not found.' });
    }

    const enrollment = await Enrollment.findOne({
      user: req.user._id,
      course: courseId,
    });

    if (!enrollment || enrollment.status === 'dropped') {
      return res.status(404).json({
        success: false,
        message: 'No active enrollment found for this course.',
      });
    }

    const existingOpen = await WithdrawalRequest.findOne({
      student: req.user._id,
      course: courseId,
      status: { $in: ['pending_instructor', 'pending_admin'] },
    });

    if (existingOpen) {
      return res.status(400).json({
        success: false,
        message: 'You already have a withdrawal request under review for this course.',
      });
    }

    const completedOrders = await Order.find({
      user: req.user._id,
      course: courseId,
      status: 'completed',
    }).sort({ createdAt: -1 });

    const completedOrder = completedOrders[0] || null;
    const refundAmount = completedOrder ? Number(completedOrder.amount || 0) : 0;

    const twoStep = settings.requireTwoStepWithdrawalApproval;
    const initialStatus = twoStep ? 'pending_instructor' : 'pending_admin';

    const withdrawal = await WithdrawalRequest.create({
      student: req.user._id,
      course: course._id,
      instructor: course.instructor,
      enrollment: enrollment._id,
      orderId: completedOrder ? completedOrder._id : null,
      refundAmount,
      reason: String(reason).trim(),
      status: initialStatus,
    });

    if (course.instructor) {
      await createNotification(
        course.instructor,
        'Course Withdrawal Request',
        `${req.user.firstName} ${req.user.lastName} requested withdrawal from "${course.title}"${refundAmount > 0 ? ` ($${refundAmount.toFixed(2)})` : ''}. Please review and accept in your Instructor panel.`,
        'warning',
        '/dashboard'
      );
    }

    await notifyAdmins(
      'Student Withdrawal Request Submitted',
      `${req.user.firstName} ${req.user.lastName} requested to withdraw from "${course.title}"${refundAmount > 0 ? ` ($${refundAmount.toFixed(2)} refund)` : ''}. ${twoStep ? 'Awaiting Instructor acceptance, then Admin final allowance.' : 'Ready for Admin allowance.'}`,
      'warning',
      '/admin'
    );

    await createNotification(
      req.user._id,
      'Withdrawal Request Submitted',
      `Your withdrawal request for "${course.title}" was sent to both the Instructor and Admin.`,
      'info',
      '/my-courses'
    );

    res.status(201).json({
      success: true,
      message: twoStep
        ? 'Withdrawal request sent! Instructor and Admin have been notified. After Instructor acceptance, Admin will allow the refund.'
        : 'Withdrawal request submitted for Admin approval.',
      withdrawal,
    });
  } catch (error) {
    console.error('Error in requestWithdrawal:', error);
    res.status(500).json({
      success: false,
      message: error.message || 'Failed to submit withdrawal request.',
    });
  }
};

/**
 * Get logged-in student's withdrawal requests
 * @route GET /api/withdrawals/my-requests
 * @access Private (Student)
 */
const getMyWithdrawals = async (req, res) => {
  try {
    const withdrawals = await WithdrawalRequest.find({ student: req.user._id })
      .populate('course', 'title price thumbnail')
      .populate('instructor', 'firstName lastName email')
      .sort({ createdAt: -1 });

    res.status(200).json({
      success: true,
      count: withdrawals.length,
      withdrawals,
    });
  } catch (error) {
    console.error('Error in getMyWithdrawals:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to retrieve your withdrawal requests.',
    });
  }
};

/**
 * Get withdrawal requests for an instructor's courses
 * @route GET /api/withdrawals/instructor
 * @access Private (Instructor / Admin)
 */
const getInstructorWithdrawals = async (req, res) => {
  try {
    const filter = req.user.role === 'admin' ? {} : { instructor: req.user._id };
    const withdrawals = await WithdrawalRequest.find(filter)
      .populate('student', 'firstName lastName email')
      .populate('course', 'title price thumbnail')
      .populate('orderId', 'transactionId amount status paymentMethod')
      .sort({ createdAt: -1 });

    res.status(200).json({
      success: true,
      count: withdrawals.length,
      withdrawals,
    });
  } catch (error) {
    console.error('Error in getInstructorWithdrawals:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to retrieve instructor withdrawal requests.',
    });
  }
};

/**
 * Get all withdrawal requests for Admin oversight
 * @route GET /api/withdrawals/admin
 * @access Private (Admin)
 */
const getAdminWithdrawals = async (req, res) => {
  try {
    const withdrawals = await WithdrawalRequest.find()
      .populate('student', 'firstName lastName email walletBalance')
      .populate('instructor', 'firstName lastName email')
      .populate('course', 'title price')
      .populate('orderId', 'transactionId amount instructorEarnings platformFee status paymentMethod')
      .sort({ createdAt: -1 });

    res.status(200).json({
      success: true,
      count: withdrawals.length,
      withdrawals,
    });
  } catch (error) {
    console.error('Error in getAdminWithdrawals:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to retrieve admin withdrawal requests.',
    });
  }
};

/**
 * Step 1 Decision: Instructor accepts or declines withdrawal request
 * @route PUT /api/withdrawals/:id/instructor-decision
 * @access Private (Instructor / Admin)
 */
const decideWithdrawalInstructor = async (req, res) => {
  try {
    const { decision, note = '' } = req.body;
    if (!['approve', 'reject'].includes(decision)) {
      return res.status(400).json({
        success: false,
        message: 'Decision must be either "approve" or "reject".',
      });
    }

    const withdrawal = await WithdrawalRequest.findById(req.params.id);
    if (!withdrawal) {
      return res.status(404).json({ success: false, message: 'Withdrawal request not found.' });
    }

    if (
      String(withdrawal.instructor) !== String(req.user._id) &&
      req.user.role !== 'admin'
    ) {
      return res.status(403).json({
        success: false,
        message: 'You are not authorized to review withdrawal requests for this course.',
      });
    }

    if (withdrawal.status !== 'pending_instructor') {
      return res.status(400).json({
        success: false,
        message: `Cannot review request because current status is "${withdrawal.status}".`,
      });
    }

    const [course, student] = await Promise.all([
      Course.findById(withdrawal.course),
      User.findById(withdrawal.student),
    ]);

    withdrawal.instructorDecidedBy = req.user._id;
    withdrawal.instructorDecidedAt = new Date();
    withdrawal.instructorNote = note;

    if (decision === 'reject') {
      withdrawal.status = 'rejected_by_instructor';
      await withdrawal.save();

      await createNotification(
        withdrawal.student,
        'Withdrawal Declined by Instructor',
        `Your withdrawal request for "${course?.title || 'course'}" was declined by the Instructor${note ? `: ${note}` : ''}.`,
        'error',
        '/my-courses'
      );

      await notifyAdmins(
        'Withdrawal Declined by Instructor',
        `Instructor declined withdrawal request from ${student ? `${student.firstName} ${student.lastName}` : 'student'} for "${course?.title || 'course'}".`,
        'info',
        '/admin'
      );

      return res.status(200).json({
        success: true,
        message: 'Withdrawal request declined and student/admin notified.',
        withdrawal,
      });
    }

    withdrawal.status = 'pending_admin';
    await withdrawal.save();

    await notifyAdmins(
      'Instructor Accepted Withdrawal — Admin Action Needed',
      `Instructor accepted ${student ? `${student.firstName} ${student.lastName}` : 'a student'}'s withdrawal from "${course?.title || 'course'}" ($${Number(withdrawal.refundAmount || 0).toFixed(2)}). Allow it in Admin Panel to refund the student.`,
      'warning',
      '/admin'
    );

    await createNotification(
      withdrawal.student,
      'Instructor Accepted Withdrawal',
      `Instructor accepted your withdrawal request for "${course?.title || 'course'}". Admin will review next to finalize and return your money.`,
      'info',
      '/my-courses'
    );

    res.status(200).json({
      success: true,
      message: 'Withdrawal accepted! Forwarded to Admin for final allowance and student refund.',
      withdrawal,
    });
  } catch (error) {
    console.error('Error in decideWithdrawalInstructor:', error);
    res.status(500).json({
      success: false,
      message: error.message || 'Failed to record instructor decision.',
    });
  }
};

/**
 * Step 2 Decision: Admin allows or rejects withdrawal -> credits refund back to student wallet
 * @route PUT /api/withdrawals/:id/admin-decision
 * @access Private (Admin)
 */
const decideWithdrawalAdmin = async (req, res) => {
  try {
    const { decision, note = '' } = req.body;
    if (!['approve', 'reject'].includes(decision)) {
      return res.status(400).json({
        success: false,
        message: 'Decision must be either "approve" or "reject".',
      });
    }

    const withdrawal = await WithdrawalRequest.findById(req.params.id);
    if (!withdrawal) {
      return res.status(404).json({ success: false, message: 'Withdrawal request not found.' });
    }

    if (['approved', 'rejected_by_instructor', 'rejected_by_admin'].includes(withdrawal.status)) {
      return res.status(400).json({
        success: false,
        message: `Withdrawal request is already finalized (${withdrawal.status}).`,
      });
    }

    const settings = await getPlatformSettings();
    if (settings.requireTwoStepWithdrawalApproval && withdrawal.status === 'pending_instructor') {
      return res.status(400).json({
        success: false,
        message: 'Instructor acceptance is required first before Admin can allow this withdrawal.',
      });
    }

    const [course, student, enrollment] = await Promise.all([
      Course.findById(withdrawal.course),
      User.findById(withdrawal.student),
      Enrollment.findById(withdrawal.enrollment),
    ]);

    withdrawal.adminDecidedBy = req.user._id;
    withdrawal.adminDecidedAt = new Date();
    withdrawal.adminNote = note;

    if (decision === 'reject') {
      withdrawal.status = 'rejected_by_admin';
      await withdrawal.save();

      await createNotification(
        withdrawal.student,
        'Withdrawal Declined by Admin',
        `Admin declined your withdrawal request for "${course?.title || 'course'}"${note ? `: ${note}` : ''}.`,
        'error',
        '/my-courses'
      );

      if (withdrawal.instructor) {
        await createNotification(
          withdrawal.instructor,
          'Admin Declined Withdrawal Request',
          `Admin declined ${student ? `${student.firstName} ${student.lastName}` : 'student'}'s withdrawal from "${course?.title || 'course'}".`,
          'info',
          '/dashboard'
        );
      }

      return res.status(200).json({
        success: true,
        message: 'Withdrawal request declined by Admin.',
        withdrawal,
      });
    }

    // Drop active enrollment & safely decrement course enrollment count
    if (enrollment && enrollment.status !== 'dropped') {
      enrollment.status = 'dropped';
      await enrollment.save();

      if (course) {
        course.enrollmentCount = Math.max(0, Number(course.enrollmentCount || 0) - 1);
        await course.save();
      }
    }

    // Mark payment order refunded & reverse settled Admin (10%) / Instructor (90%) wallet shares
    if (withdrawal.orderId) {
      const order = await Order.findById(withdrawal.orderId);
      if (order && order.status === 'completed') {
        await reverseOrderTransferOnRefund(order);
        order.status = 'refunded';
        order.approvalNote = `Refunded on withdrawal${note ? `: ${note}` : ''}`;
        order.approvedBy = req.user._id;
        order.approvedAt = new Date();
        await order.save();
      }
    }

    // Return money to student's SmartLearn Wallet
    const refundAmount = Number(withdrawal.refundAmount || 0);
    if (student && refundAmount > 0) {
      student.walletBalance =
        Math.round(((Number(student.walletBalance) || 0) + refundAmount) * 100) / 100;
      await student.save();
    }

    withdrawal.status = 'approved';
    withdrawal.refundedAt = new Date();
    await withdrawal.save();

    await createNotification(
      withdrawal.student,
      refundAmount > 0 ? 'Withdrawal Allowed & Money Refunded!' : 'Course Withdrawal Allowed',
      refundAmount > 0
        ? `Admin allowed your withdrawal from "${course?.title || 'course'}". $${refundAmount.toFixed(2)} has been refunded to your SmartLearn Wallet (Balance: $${Number(student?.walletBalance || 0).toFixed(2)}).`
        : `Admin allowed your withdrawal from "${course?.title || 'course'}". Your enrollment is now closed.`,
      'success',
      '/my-courses'
    );

    if (withdrawal.instructor) {
      await createNotification(
        withdrawal.instructor,
        'Withdrawal & Refund Finalized by Admin',
        `Admin finalized ${student ? `${student.firstName} ${student.lastName}` : 'student'}'s withdrawal from "${course?.title || 'course'}"${refundAmount > 0 ? ` ($${refundAmount.toFixed(2)} refunded)` : ''}.`,
        'info',
        '/instructor/earnings'
      );
    }

    res.status(200).json({
      success: true,
      message:
        refundAmount > 0
          ? `Withdrawal allowed! $${refundAmount.toFixed(2)} returned to student wallet.`
          : 'Withdrawal allowed and student enrollment closed.',
      withdrawal,
      walletBalance: Number(student?.walletBalance || 0),
    });
  } catch (error) {
    console.error('Error in decideWithdrawalAdmin:', error);
    res.status(500).json({
      success: false,
      message: error.message || 'Failed to finalize withdrawal approval.',
    });
  }
};

module.exports = {
  requestWithdrawal,
  getMyWithdrawals,
  getInstructorWithdrawals,
  getAdminWithdrawals,
  decideWithdrawalInstructor,
  decideWithdrawalAdmin,
};
