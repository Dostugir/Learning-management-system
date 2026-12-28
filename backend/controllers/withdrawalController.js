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
const { queueUserEmail, sendMail, isMailConfigured } = require('../services/mailer');
const { getPlatformSettings, notifyAdmins } = require('../utils/settingsHelper');
const {
  round2,
  transferWithdrawalRefundFromInstructorToAdmin,
  reverseInstructorReturnWhenAdminDeclines,
  transferWithdrawalRefundFromAdminToStudent,
} = require('../services/moneyTransfer');
const {
  releaseRewardCreditForOrder,
  clawbackPurchaseRewardPoints,
} = require('../services/rewardService');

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
      'Withdrawal Pending',
      `Your withdrawal for "${course.title}" is pending.`,
      'info',
      '/my-courses'
    );

    res.status(201).json({
      success: true,
      message: 'Your withdrawal is pending.',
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
      .populate('orderId', 'transactionId amount instructorEarnings platformFee status paymentMethod')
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

    const [course, student, order] = await Promise.all([
      Course.findById(withdrawal.course),
      User.findById(withdrawal.student),
      withdrawal.orderId ? Order.findById(withdrawal.orderId) : Promise.resolve(null),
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
        '/admin?tab=withdrawals'
      );

      return res.status(200).json({
        success: true,
        message: 'Withdrawal request declined and student/admin notified.',
        withdrawal,
      });
    }

    // Stage 1: Instructor returns 90% share from Instructor Account -> Admin Account
    const stage1 = await transferWithdrawalRefundFromInstructorToAdmin(order, withdrawal);
    if (stage1 && stage1.ok === false) {
      return res.status(400).json({
        success: false,
        message: stage1.message || 'Could not transfer instructor share back to Admin account.',
      });
    }

    withdrawal.status = 'pending_admin';
    await withdrawal.save();

    const returnedAmt = round2(stage1?.returnedAmount || 0);
    const totalRefundAmt = round2(withdrawal.refundAmount || 0);

    await notifyAdmins(
      'Step 1 Complete: Instructor Returned Refund Share to Admin',
      returnedAmt > 0
        ? `Instructor accepted withdrawal for "${course?.title || 'course'}" and transferred $${returnedAmt.toFixed(2)} (90% share) back to Admin Account. Allow refund of $${totalRefundAmt.toFixed(2)} to ${student ? `${student.firstName} ${student.lastName}` : 'student'}.`
        : `Instructor accepted ${student ? `${student.firstName} ${student.lastName}` : 'a student'}'s withdrawal from "${course?.title || 'course'}". Ready for Admin allowance.`,
      'warning',
      '/admin?tab=withdrawals'
    );

    await createNotification(
      withdrawal.student,
      'Withdrawal Pending',
      `Your withdrawal for "${course?.title || 'course'}" is pending.`,
      'info',
      '/my-courses'
    );

    res.status(200).json({
      success: true,
      message:
        returnedAmt > 0
          ? `Withdrawal accepted & $${returnedAmt.toFixed(2)} (90%) returned to Admin Account! Forwarded to Admin to refund the student.`
          : 'Withdrawal accepted! Forwarded to Admin for final allowance and student refund.',
      withdrawal,
      returnedToAdmin: returnedAmt,
      instructorBalance: stage1?.instructorBalance,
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
        message:
          'Step 1 Required: Instructor must accept the withdrawal and refund their 90% share to Admin Account first.',
      });
    }

    const [course, student, enrollment, order] = await Promise.all([
      Course.findById(withdrawal.course),
      User.findById(withdrawal.student),
      Enrollment.findById(withdrawal.enrollment),
      withdrawal.orderId ? Order.findById(withdrawal.orderId) : Promise.resolve(null),
    ]);

    withdrawal.adminDecidedBy = req.user._id;
    withdrawal.adminDecidedAt = new Date();
    withdrawal.adminNote = note;

    if (decision === 'reject') {
      const reversed = await reverseInstructorReturnWhenAdminDeclines(order, withdrawal);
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
          reversed.reversed
            ? `Admin declined ${student ? `${student.firstName} ${student.lastName}` : 'student'}'s withdrawal from "${course?.title || 'course'}". Your $${reversed.restoredAmount.toFixed(2)} share was restored back to your Instructor Account.`
            : `Admin declined ${student ? `${student.firstName} ${student.lastName}` : 'student'}'s withdrawal from "${course?.title || 'course'}".`,
          'info',
          '/instructor/earnings'
        );
      }

      return res.status(200).json({
        success: true,
        message: reversed.reversed
          ? `Withdrawal declined and $${reversed.restoredAmount.toFixed(2)} restored to Instructor Account.`
          : 'Withdrawal request declined by Admin.',
        withdrawal,
      });
    }

    // Stage 2: Transfer full 100% refund from Admin Account -> Student Account
    const stage2 = await transferWithdrawalRefundFromAdminToStudent(order, withdrawal, student);
    if (stage2 && stage2.ok === false) {
      return res.status(400).json({
        success: false,
        message: stage2.message || 'Could not process refund transfer from Admin to Student.',
      });
    }

    if (order) {
      order.approvalNote = `Refunded (Instructor -> Admin -> Student)${note ? `: ${note}` : ''}`;
      order.approvedBy = req.user._id;
      order.approvedAt = new Date();
      await order.save();

      await releaseRewardCreditForOrder(order, 'Course withdrawal approved by Admin');
      await clawbackPurchaseRewardPoints(order, course?.title || 'course');
    }

    await withdrawal.save();

    // Drop active enrollment & safely decrement course enrollment count
    if (enrollment && enrollment.status !== 'dropped') {
      enrollment.status = 'dropped';
      await enrollment.save();

      if (course) {
        course.enrollmentCount = Math.max(0, Number(course.enrollmentCount || 0) - 1);
        await course.save();
      }
    }

    const refundAmount = round2(stage2?.refundAmount || withdrawal.refundAmount || 0);

    await createNotification(
      withdrawal.student,
      refundAmount > 0 ? 'Withdrawal Allowed & Money Refunded!' : 'Course Withdrawal Allowed',
      refundAmount > 0
        ? `Admin allowed your withdrawal from "${course?.title || 'course'}". $${refundAmount.toFixed(2)} has been refunded to your SmartLearn Wallet (Balance: $${Number(student?.walletBalance || 0).toFixed(2)}).`
        : `Admin allowed your withdrawal from "${course?.title || 'course'}". Your enrollment is now closed.`,
      'success',
      '/my-courses'
    );
    if (refundAmount > 0) {
      queueUserEmail('refund.processed', student, {
        courseTitle: course?.title || 'your course',
        amount: `$${refundAmount.toFixed(2)}`,
      });
    }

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

const escapeHtml = (str = '') =>
  String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

/**
 * Admin contacts instructor and/or student by email & in-app notification for a withdrawal request
 * @route POST /api/withdrawals/:id/contact
 * @access Private (Admin)
 */
const contactWithdrawalParticipant = async (req, res) => {
  try {
    const {
      recipientRole = 'instructor',
      subject = '',
      message = '',
      sendEmail = true,
      sendNotification = true,
    } = req.body;

    if (!['instructor', 'student', 'both'].includes(recipientRole)) {
      return res.status(400).json({
        success: false,
        message: 'recipientRole must be "instructor", "student", or "both".',
      });
    }

    const trimmedMsg = String(message || '').trim();
    if (trimmedMsg.length < 3) {
      return res.status(400).json({
        success: false,
        message: 'Please write a message before sending.',
      });
    }

    const withdrawal = await WithdrawalRequest.findById(req.params.id);
    if (!withdrawal) {
      return res.status(404).json({ success: false, message: 'Withdrawal request not found.' });
    }

    const [course, student, instructor] = await Promise.all([
      Course.findById(withdrawal.course),
      User.findById(withdrawal.student),
      User.findById(withdrawal.instructor),
    ]);

    const finalSubject =
      String(subject || '').trim() ||
      `Withdrawal Update: ${course?.title || 'Course'}`;

    const targets = [];
    if ((recipientRole === 'instructor' || recipientRole === 'both') && instructor) {
      targets.push({ role: 'instructor', user: instructor, link: '/instructor/earnings' });
    }
    if ((recipientRole === 'student' || recipientRole === 'both') && student) {
      targets.push({ role: 'student', user: student, link: '/my-courses' });
    }

    if (targets.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'No valid recipient account found for this withdrawal request.',
      });
    }

    const htmlBody = `
      <div style="font-family:Arial,sans-serif;max-width:600px;margin:0 auto;padding:16px;color:#111827;">
        <h2 style="margin:0 0 8px;color:#0b4f4a;">${escapeHtml(finalSubject)}</h2>
        <p style="font-size:12px;color:#6b7280;margin:0 0 16px;">
          Course: <strong>${escapeHtml(course?.title || 'Course')}</strong>
        </p>
        <div style="padding:14px;border-radius:10px;background:#f8fafc;border:1px solid #e2e8f0;white-space:pre-wrap;font-size:14px;line-height:1.6;">
          ${escapeHtml(trimmedMsg)}
        </div>
        <p style="font-size:12px;color:#6b7280;margin-top:16px;">Sent by SmartLearn LMS Administration</p>
      </div>
    `;

    const deliveryResults = [];
    for (const target of targets) {
      const entry = {
        role: target.role,
        name: `${target.user.firstName || ''} ${target.user.lastName || ''}`.trim() || target.user.email,
        email: target.user.email,
        inAppNotified: false,
        emailDelivered: false,
        emailReason: null,
      };

      if (sendNotification) {
        await createNotification(target.user._id, finalSubject, trimmedMsg, 'info', target.link);
        entry.inAppNotified = true;
      }

      if (sendEmail && target.user.email) {
        const mailRes = await sendMail({
          to: target.user.email,
          subject: finalSubject,
          text: trimmedMsg,
          html: htmlBody,
        });
        entry.emailDelivered = Boolean(mailRes?.delivered);
        entry.emailReason = mailRes?.reason || null;
      }

      deliveryResults.push(entry);
    }

    const smtpConfigured = isMailConfigured();
    const emailedAny = deliveryResults.some((d) => d.emailDelivered);
    const names = deliveryResults.map((d) => `${d.name} (${d.email})`).join(', ');

    let summaryMsg;
    if (emailedAny) {
      summaryMsg = `Email & notification sent to ${names}.`;
    } else if (sendEmail && !smtpConfigured) {
      summaryMsg = `In-app notification delivered to ${names} (SMTP email not configured in .env; logged cleanly in server console).`;
    } else {
      summaryMsg = `Notification sent to ${names}.`;
    }

    res.status(200).json({
      success: true,
      smtpConfigured,
      deliveryResults,
      message: summaryMsg,
    });
  } catch (error) {
    console.error('Error in contactWithdrawalParticipant:', error);
    res.status(500).json({
      success: false,
      message: error.message || 'Failed to send message.',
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
  contactWithdrawalParticipant,
};
