/**
 * ============================================================
 * SmartLearn LMS - Instructor Payout Controller
 * ============================================================
 *
 * Available balance = Σ instructorEarnings of completed orders
 *                   − Σ payouts that are requested, approved or paid.
 * Flow: instructor requests → admin approves or rejects → admin marks paid.
 *
 * @module controllers/payoutController
 */

const InstructorPayout = require('../models/InstructorPayout');
const Order = require('../models/Order');
const User = require('../models/User');
const { createNotification } = require('../utils/helpers');
const { queueUserEmail } = require('../services/mailer');
const { getPlatformSettings, notifyAdmins } = require('../utils/settingsHelper');
const { recordAudit } = require('../utils/audit');

const round2 = (n) => Math.round(Number(n || 0) * 100) / 100;
const OPEN_STATUSES = ['requested', 'approved', 'paid'];

/** Earnings summary for one instructor. */
const computeBalance = async (instructorId) => {
  const orders = await Order.find({ instructor: instructorId, status: 'completed' });
  const earned = orders.reduce((sum, o) => sum + Number(o.instructorEarnings || 0), 0);
  const payouts = await InstructorPayout.find({ instructor: instructorId });
  const sumBy = (statuses) =>
    payouts.filter((p) => statuses.includes(p.status)).reduce((sum, p) => sum + Number(p.amount || 0), 0);
  const committed = sumBy(OPEN_STATUSES);
  return {
    totalEarned: round2(earned),
    paidOut: round2(sumBy(['paid'])),
    inProgress: round2(sumBy(['requested', 'approved'])),
    available: round2(Math.max(0, earned - committed)),
  };
};

/**
 * @route GET /api/payouts/my
 * @access Private (Instructor)
 */
const getMyPayouts = async (req, res) => {
  try {
    const [balance, payouts, settings] = await Promise.all([
      computeBalance(req.user._id),
      InstructorPayout.find({ instructor: req.user._id }).sort({ createdAt: -1 }),
      getPlatformSettings(),
    ]);
    res.status(200).json({
      success: true,
      balance,
      minPayoutAmount: settings.minPayoutAmount,
      canReceivePayment: req.user.canReceivePayment !== false,
      payouts,
    });
  } catch (error) {
    console.error('Error in getMyPayouts:', error);
    res.status(500).json({ success: false, message: 'Failed to load payouts.' });
  }
};

/**
 * @route POST /api/payouts
 * @body { amount, method, accountRef }
 * @access Private (Instructor)
 */
const requestPayout = async (req, res) => {
  try {
    if (req.user.canReceivePayment === false) {
      return res.status(403).json({
        success: false,
        message: 'Your account does not currently have Admin permission to receive payments.',
      });
    }
    const amount = round2(req.body.amount);
    const { method, accountRef } = req.body;
    const settings = await getPlatformSettings();
    if (amount < Number(settings.minPayoutAmount || 0)) {
      return res.status(400).json({
        success: false,
        message: `Minimum payout amount is $${Number(settings.minPayoutAmount).toFixed(2)}.`,
      });
    }
    const openRequest = await InstructorPayout.findOne({ instructor: req.user._id, status: 'requested' });
    if (openRequest) {
      return res.status(400).json({
        success: false,
        message: 'You already have a payout request awaiting Admin review.',
      });
    }
    const balance = await computeBalance(req.user._id);
    if (amount > balance.available) {
      return res.status(400).json({
        success: false,
        message: `Amount exceeds your available balance of $${balance.available.toFixed(2)}.`,
      });
    }

    const payout = await InstructorPayout.create({
      instructor: req.user._id,
      amount,
      method,
      accountRef: String(accountRef).trim(),
      status: 'requested',
    });

    await notifyAdmins(
      'Instructor Payout Requested',
      `${req.user.firstName} ${req.user.lastName} requested a $${amount.toFixed(2)} payout via ${method}.`,
      'warning',
      '/admin?tab=payouts'
    );
    await recordAudit(req, 'payout.requested', {
      entityType: 'payout',
      entityId: payout._id,
      summary: `Requested $${amount.toFixed(2)} via ${method}`,
    });

    res.status(201).json({
      success: true,
      message: 'Payout requested. The Admin team will review it shortly.',
      payout,
      balance: await computeBalance(req.user._id),
    });
  } catch (error) {
    console.error('Error in requestPayout:', error);
    res.status(500).json({ success: false, message: 'Failed to request payout.' });
  }
};

/**
 * @route GET /api/payouts/admin?status=
 * @access Private (Admin)
 */
const getAllPayouts = async (req, res) => {
  try {
    const filter = {};
    if (req.query.status && req.query.status !== 'all') filter.status = req.query.status;
    const payouts = await InstructorPayout.find(filter)
      .populate('instructor', 'firstName lastName email')
      .populate('processedBy', 'firstName lastName')
      .sort({ createdAt: -1 });
    const totals = {
      requested: round2(payouts.filter((p) => p.status === 'requested').reduce((s, p) => s + Number(p.amount), 0)),
      approved: round2(payouts.filter((p) => p.status === 'approved').reduce((s, p) => s + Number(p.amount), 0)),
      paid: round2(payouts.filter((p) => p.status === 'paid').reduce((s, p) => s + Number(p.amount), 0)),
    };
    res.status(200).json({ success: true, count: payouts.length, totals, payouts });
  } catch (error) {
    console.error('Error in getAllPayouts:', error);
    res.status(500).json({ success: false, message: 'Failed to load payouts.' });
  }
};

/**
 * @route PUT /api/payouts/:id/decision
 * @body { decision: 'approve' | 'reject' | 'mark_paid', note?, payoutReference? }
 * @access Private (Admin)
 */
const decidePayout = async (req, res) => {
  try {
    const { decision, note = '', payoutReference = '' } = req.body;
    const payout = await InstructorPayout.findById(req.params.id);
    if (!payout) {
      return res.status(404).json({ success: false, message: 'Payout not found.' });
    }

    const allowed = {
      approve: ['requested'],
      reject: ['requested', 'approved'],
      mark_paid: ['requested', 'approved'],
    };
    if (!allowed[decision]) {
      return res.status(400).json({ success: false, message: 'Decision must be approve, reject or mark_paid.' });
    }
    if (!allowed[decision].includes(payout.status)) {
      return res.status(400).json({
        success: false,
        message: `Cannot ${decision.replace('_', ' ')} a payout that is "${payout.status}".`,
      });
    }
    if (decision === 'mark_paid' && !String(payoutReference).trim()) {
      return res.status(400).json({ success: false, message: 'Enter the transfer reference before marking as paid.' });
    }

    payout.status = decision === 'approve' ? 'approved' : decision === 'reject' ? 'rejected' : 'paid';
    payout.adminNote = note;
    payout.processedBy = req.user._id;
    payout.processedAt = new Date();
    if (decision === 'mark_paid') {
      payout.paidAt = new Date();
      payout.payoutReference = String(payoutReference).trim();
    }
    await payout.save();

    const instructor = await User.findById(payout.instructor);
    if (decision === 'mark_paid' && instructor) {
      instructor.walletBalance = round2(
        Math.max(0, (Number(instructor.walletBalance) || 0) - Number(payout.amount || 0))
      );
      await instructor.save();
    }
    const label = { approved: 'approved', rejected: 'declined', paid: 'paid' }[payout.status];
    await createNotification(
      payout.instructor,
      `Payout ${label.charAt(0).toUpperCase()}${label.slice(1)}`,
      `Your $${Number(payout.amount).toFixed(2)} payout via ${payout.method} was ${label}${note ? `: ${note}` : ''}.`,
      payout.status === 'rejected' ? 'error' : 'success',
      '/instructor/earnings'
    );
    queueUserEmail('payout.update', instructor, {
      status: label,
      amount: `$${Number(payout.amount).toFixed(2)}`,
      method: { bkash: 'bKash', nagad: 'Nagad', bank: 'Bank transfer' }[payout.method] || payout.method,
      reference: payout.payoutReference || '-',
      note: note || '-',
    });
    await recordAudit(req, `payout.${payout.status}`, {
      entityType: 'payout',
      entityId: payout._id,
      summary: `${label} $${Number(payout.amount).toFixed(2)} for ${instructor ? instructor.email : payout.instructor}`,
      metadata: { note, payoutReference },
    });

    res.status(200).json({ success: true, message: `Payout ${label}.`, payout });
  } catch (error) {
    console.error('Error in decidePayout:', error);
    res.status(500).json({ success: false, message: 'Failed to update payout.' });
  }
};

module.exports = { computeBalance, getMyPayouts, requestPayout, getAllPayouts, decidePayout };
