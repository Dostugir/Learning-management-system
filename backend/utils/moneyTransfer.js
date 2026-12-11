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
};
