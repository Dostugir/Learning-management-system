/**
 * ============================================================
 * SmartLearn LMS - Commercial Money Transfer & Revenue Split
 * ============================================================
 *
 * Implements exact account-to-account settlement:
 *   1. Student pays -> 100% gross amount enters Primary Admin Account
 *   2. Upon payment confirmation / Admin acceptance:
 *      - 90% transfers from Admin Account -> Instructor Account
 *      - 10% remains in Admin Account as Platform Earning
 *   3. Total Revenue = sum of completed gross sales
 */

const User = require('../models/User');

const INSTRUCTOR_SHARE_RATE = 0.9;
const PLATFORM_FEE_RATE = 0.1;

const round2 = (value) => Math.round((Number(value) || 0) * 100) / 100;

/** Exact 90% Instructor / 10% Admin Platform revenue split */
const calculateRevenueSplit = (amount) => {
  const gross = round2(Math.max(0, Number(amount) || 0));
  const instructorEarnings = round2(gross * INSTRUCTOR_SHARE_RATE);
  const platformFee = round2(gross - instructorEarnings);
  return { gross, instructorEarnings, platformFee };
};

/** Locate the primary platform Admin treasury account */
const getPrimaryAdminAccount = async () => {
  const activeAdmins = await User.find({ role: 'admin', isActive: true }).sort({ createdAt: 1 });
  if (activeAdmins && activeAdmins.length > 0) return activeAdmins[0];
  const anyAdmin = await User.find({ role: 'admin' }).sort({ createdAt: 1 });
  return anyAdmin?.[0] || null;
};

/** Step 1: Collect 100% student payment into the Admin account */
const collectPaymentToAdminAccount = async (order) => {
  const amount = round2(order?.amount || 0);
  if (!order || amount <= 0 || order.collectedToAdmin) {
    return { collected: false, admin: await getPrimaryAdminAccount() };
  }

  const admin = await getPrimaryAdminAccount();
  if (admin) {
    admin.walletBalance = round2((Number(admin.walletBalance) || 0) + amount);
    await admin.save();
  }

  order.collectedToAdmin = true;
  await order.save();
  return { collected: true, admin };
};

/** Step 2: Transfer 90% from Admin account to Instructor account, leaving 10% earning */
const transferInstructorShareFromAdmin = async (order) => {
  const amount = round2(order?.amount || 0);
  if (!order || amount <= 0 || order.settledToInstructor) {
    return { transferred: false };
  }

  if (!order.collectedToAdmin) {
    await collectPaymentToAdminAccount(order);
  }

  const { instructorEarnings, platformFee } = calculateRevenueSplit(amount);
  order.instructorEarnings = instructorEarnings;
  order.platformFee = platformFee;

  const [admin, instructor] = await Promise.all([
    getPrimaryAdminAccount(),
    User.findById(order.instructor),
  ]);

  if (admin) {
    admin.walletBalance = round2(
      Math.max(0, (Number(admin.walletBalance) || 0) - instructorEarnings)
    );
    await admin.save();
  }

  if (instructor) {
    instructor.walletBalance = round2((Number(instructor.walletBalance) || 0) + instructorEarnings);
    await instructor.save();
  }

  order.settledToInstructor = true;
  order.settledAt = new Date();
  await order.save();

  return {
    transferred: true,
    instructorEarnings,
    platformFee,
    adminBalance: admin ? Number(admin.walletBalance) : 0,
    instructorBalance: instructor ? Number(instructor.walletBalance) : 0,
  };
};

/** Reverse Admin escrow if a pending payment is rejected before settlement */
const reverseAdminEscrowOnReject = async (order) => {
  const amount = round2(order?.amount || 0);
  if (!order || amount <= 0 || !order.collectedToAdmin || order.settledToInstructor) {
    return false;
  }

  const admin = await getPrimaryAdminAccount();
  if (admin) {
    admin.walletBalance = round2(Math.max(0, (Number(admin.walletBalance) || 0) - amount));
    await admin.save();
  }

  order.collectedToAdmin = false;
  await order.save();
  return true;
};

/** Reverse settled 90% Instructor + 10% Admin balances cleanly when a withdrawal refund executes */
const reverseOrderTransferOnRefund = async (order) => {
  if (!order) return;
  const amount = round2(order.amount || 0);
  if (amount <= 0) return;

  const instructorShare = round2(order.instructorEarnings || 0);
  const adminShare = order.settledToInstructor ? round2(order.platformFee || 0) : amount;

  const admin = await getPrimaryAdminAccount();
  if (order.collectedToAdmin && admin && adminShare > 0) {
    admin.walletBalance = round2(Math.max(0, (Number(admin.walletBalance) || 0) - adminShare));
    await admin.save();
  }

  if (order.settledToInstructor && instructorShare > 0) {
    const instructor = await User.findById(order.instructor);
    if (instructor) {
      instructor.walletBalance = round2(
        Math.max(0, (Number(instructor.walletBalance) || 0) - instructorShare)
      );
      await instructor.save();
    }
  }
};

/**
 * Refund Stage 1: Instructor returns their 90% share back into Admin Account
 */
const transferWithdrawalRefundFromInstructorToAdmin = async (order, withdrawal) => {
  if (!withdrawal) return { ok: true, transferred: false, returnedAmount: 0 };
  if (withdrawal.instructorReturnedToAdmin) {
    return {
      ok: true,
      transferred: false,
      alreadyReturned: true,
      returnedAmount: round2(withdrawal.instructorReturnedAmount || 0),
    };
  }

  const gross = round2(order?.amount || withdrawal.refundAmount || 0);
  if (!order || gross <= 0 || !order.settledToInstructor) {
    return { ok: true, transferred: false, returnedAmount: 0 };
  }

  const returnAmount = round2(
    order.instructorEarnings || calculateRevenueSplit(gross).instructorEarnings
  );
  if (returnAmount <= 0) {
    return { ok: true, transferred: false, returnedAmount: 0 };
  }

  const [instructor, admin] = await Promise.all([
    User.findById(order.instructor || withdrawal.instructor),
    getPrimaryAdminAccount(),
  ]);

  const instrBal = round2(instructor?.walletBalance || 0);
  if (instructor && instrBal < returnAmount) {
    return {
      ok: false,
      insufficientBalance: true,
      available: instrBal,
      required: returnAmount,
      message: `Insufficient balance ($${instrBal.toFixed(2)}) in Instructor Account to refund $${returnAmount.toFixed(2)} (90% share) back to Admin Account.`,
    };
  }

  if (instructor) {
    instructor.walletBalance = round2(instrBal - returnAmount);
    await instructor.save();
  }
  if (admin) {
    admin.walletBalance = round2((Number(admin.walletBalance) || 0) + returnAmount);
    await admin.save();
  }

  order.settledToInstructor = false;
  order.settledAt = null;
  await order.save();

  withdrawal.instructorReturnedToAdmin = true;
  withdrawal.instructorReturnedAmount = returnAmount;

  return {
    ok: true,
    transferred: true,
    returnedAmount: returnAmount,
    instructorBalance: instructor ? Number(instructor.walletBalance) : 0,
    adminBalance: admin ? Number(admin.walletBalance) : 0,
  };
};

/**
 * If Admin rejects a withdrawal AFTER Instructor already returned 90% in Stage 1,
 * return that 90% share cleanly back to Instructor Account.
 */
const reverseInstructorReturnWhenAdminDeclines = async (order, withdrawal) => {
  const returnAmount = round2(withdrawal?.instructorReturnedAmount || 0);
  if (!withdrawal?.instructorReturnedToAdmin || returnAmount <= 0) {
    return { reversed: false, restoredAmount: 0 };
  }

  const [admin, instructor] = await Promise.all([
    getPrimaryAdminAccount(),
    User.findById(order?.instructor || withdrawal.instructor),
  ]);

  if (admin) {
    admin.walletBalance = round2(Math.max(0, (Number(admin.walletBalance) || 0) - returnAmount));
    await admin.save();
  }
  if (instructor) {
    instructor.walletBalance = round2((Number(instructor.walletBalance) || 0) + returnAmount);
    await instructor.save();
  }

  if (order) {
    order.settledToInstructor = true;
    order.settledAt = new Date();
    await order.save();
  }

  withdrawal.instructorReturnedToAdmin = false;
  withdrawal.instructorReturnedAmount = 0;
  return { reversed: true, restoredAmount: returnAmount };
};

/**
 * Refund Stage 2: Admin sends full 100% refund from Admin Account -> Student Account
 */
const transferWithdrawalRefundFromAdminToStudent = async (order, withdrawal, student) => {
  const refundAmount = round2(withdrawal?.refundAmount || order?.amount || 0);
  if (withdrawal?.adminReturnedToStudent) {
    return {
      ok: true,
      alreadyRefunded: true,
      refundAmount,
      studentBalance: Number(student?.walletBalance || 0),
    };
  }

  if (order && order.status === 'completed' && !withdrawal.instructorReturnedToAdmin && order.settledToInstructor) {
    const stage1 = await transferWithdrawalRefundFromInstructorToAdmin(order, withdrawal);
    if (stage1 && stage1.ok === false) return stage1;
  }

  let admin = await getPrimaryAdminAccount();
  if (refundAmount > 0 && admin && (order?.collectedToAdmin || withdrawal?.instructorReturnedToAdmin)) {
    admin.walletBalance = round2(Math.max(0, (Number(admin.walletBalance) || 0) - refundAmount));
    await admin.save();
  }

  if (order && order.status === 'completed') {
    order.collectedToAdmin = false;
    order.settledToInstructor = false;
    order.status = 'refunded';
    await order.save();
  }

  if (student && refundAmount > 0) {
    student.walletBalance = round2((Number(student.walletBalance) || 0) + refundAmount);
    await student.save();
  }

  withdrawal.adminReturnedToStudent = refundAmount > 0;
  withdrawal.status = 'approved';
  withdrawal.refundedAt = new Date();

  return {
    ok: true,
    refundAmount,
    studentBalance: Number(student?.walletBalance || 0),
    adminBalance: admin ? Number(admin.walletBalance) : 0,
  };
};

module.exports = {
  INSTRUCTOR_SHARE_RATE,
  PLATFORM_FEE_RATE,
  round2,
  calculateRevenueSplit,
  getPrimaryAdminAccount,
  collectPaymentToAdminAccount,
  transferInstructorShareFromAdmin,
  reverseAdminEscrowOnReject,
  reverseOrderTransferOnRefund,
  transferWithdrawalRefundFromInstructorToAdmin,
  reverseInstructorReturnWhenAdminDeclines,
  transferWithdrawalRefundFromAdminToStudent,
};
