/**
 * ============================================================
 * SmartLearn LMS - Admin control centre (v2 additions)
 * ============================================================
 *
 * Audit trail, AI usage analytics, broadcast announcements,
 * enterprise lead handling, account unlock, operations overview
 * and CSV exports for reporting.
 *
 * @module controllers/adminExtrasController
 */

const AuditLog = require('../models/AuditLog');
const AIUsageLog = require('../models/AIUsageLog');
const Announcement = require('../models/Announcement');
const EnterpriseInquiry = require('../models/EnterpriseInquiry');
const User = require('../models/User');
const Course = require('../models/Course');
const Order = require('../models/Order');
const Grade = require('../models/Grade');
const Enrollment = require('../models/Enrollment');
const InstructorPayout = require('../models/InstructorPayout');
const LectureSession = require('../models/LectureSession');
const MediaAccessLog = require('../models/MediaAccessLog');
const WithdrawalRequest = require('../models/WithdrawalRequest');
const { createNotification } = require('../utils/helpers');
const { queueUserEmail } = require('../services/mailer');
const { recordAudit } = require('../utils/audit');

const DAY = 24 * 3600 * 1000;

/**
 * @route GET /api/admin/audit-logs?action=&limit=&search=
 */
const getAuditLogs = async (req, res) => {
  try {
    const filter = {};
    if (req.query.action) filter.action = { $regex: String(req.query.action) };
    if (req.query.search) filter.summary = { $regex: String(req.query.search) };
    const logs = await AuditLog.find(filter)
      .populate('actor', 'firstName lastName email role')
      .sort({ createdAt: -1 })
      .limit(Math.min(500, Number(req.query.limit) || 150));
    res.status(200).json({ success: true, count: logs.length, logs });
  } catch (error) {
    console.error('Error in getAuditLogs:', error);
    res.status(500).json({ success: false, message: 'Failed to load audit logs.' });
  }
};

/**
 * @route GET /api/admin/ai-usage?days=30
 */
const getAIUsage = async (req, res) => {
  try {
    const days = Math.min(365, Math.max(1, Number(req.query.days) || 30));
    const since = new Date(Date.now() - days * DAY);
    const rows = await AIUsageLog.find({ createdAt: { $gte: since } })
      .populate('user', 'firstName lastName email role')
      .sort({ createdAt: -1 });

    const byCap = {};
    const byProvider = {};
    const byDay = {};
    const byUser = {};
    let latencySum = 0;
    let fallbacks = 0;
    let blocked = 0;
    rows.forEach((r) => {
      byCap[r.capabilityKey] = (byCap[r.capabilityKey] || 0) + 1;
      const prov = r.providerName || 'unknown';
      byProvider[prov] = (byProvider[prov] || 0) + 1;
      const d = new Date(r.createdAt).toISOString().slice(0, 10);
      byDay[d] = (byDay[d] || 0) + 1;
      if (r.user) {
        const key = r.user._id ? String(r.user._id) : String(r.user);
        if (!byUser[key]) {
          byUser[key] = {
            name: r.user.firstName ? `${r.user.firstName} ${r.user.lastName}` : key,
            email: r.user.email || '',
            role: r.user.role || '',
            calls: 0,
          };
        }
        byUser[key].calls += 1;
      }
      latencySum += Number(r.latencyMs || 0);
      if (r.usedFallback) fallbacks += 1;
      if (r.status === 'blocked') blocked += 1;
    });
    const total = rows.length;
    res.status(200).json({
      success: true,
      days,
      totals: {
        calls: total,
        fallbackRate: total ? Math.round((fallbacks / total) * 1000) / 10 : 0,
        blocked,
        avgLatencyMs: total ? Math.round(latencySum / total) : 0,
        promptChars: rows.reduce((s, r) => s + Number(r.promptChars || 0), 0),
        responseChars: rows.reduce((s, r) => s + Number(r.responseChars || 0), 0),
      },
      byCapability: byCap,
      byProvider,
      byDay,
      topUsers: Object.values(byUser).sort((a, b) => b.calls - a.calls).slice(0, 10),
      recent: rows.slice(0, 50),
    });
  } catch (error) {
    console.error('Error in getAIUsage:', error);
    res.status(500).json({ success: false, message: 'Failed to load AI usage.' });
  }
};

/**
 * Broadcast an announcement as in-app notifications.
 * Admin: audience all | student | instructor | admin | course (needs courseId)
 * Instructor: audience course only, for their own course
 * @route POST /api/announcements
 */
const createAnnouncement = async (req, res) => {
  try {
    const { title, message, priority = 'info', courseId = null, sendEmail = false } = req.body;
    let { audience = 'all' } = req.body;
    let course = null;

    if (req.user.role === 'instructor') audience = 'course';
    if (audience === 'course') {
      course = courseId ? await Course.findById(courseId) : null;
      if (!course) return res.status(400).json({ success: false, message: 'Choose the course to announce to.' });
      if (req.user.role !== 'admin' && String(course.instructor) !== String(req.user._id)) {
        return res.status(403).json({ success: false, message: 'You can only announce to your own courses.' });
      }
    }

    let recipients = [];
    if (audience === 'course') {
      const enrollments = await Enrollment.find({ course: course._id });
      recipients = enrollments.filter((e) => e.status !== 'dropped').map((e) => e.user);
    } else {
      const filter = { isActive: true };
      if (audience !== 'all') filter.role = audience;
      recipients = (await User.find(filter)).map((u) => u._id);
    }

    const announcement = await Announcement.create({
      author: req.user._id,
      course: course ? course._id : null,
      audience,
      title: String(title).trim(),
      message: String(message).trim(),
      priority,
      recipientCount: recipients.length,
    });

    const heading = course ? `📢 ${course.title}: ${title}` : `📢 ${title}`;
    const link = course ? `/course/${course._id}/learn` : '/dashboard';
    // Send in small batches to keep the connection pool healthy
    for (let i = 0; i < recipients.length; i += 25) {
      // eslint-disable-next-line no-await-in-loop
      await Promise.all(recipients.slice(i, i + 25).map((u) => createNotification(u, heading, message, priority, link)));
    }
    if (sendEmail && recipients.length) {
      const people = await User.find({ _id: { $in: recipients } });
      people.forEach((p) => queueUserEmail('announcement', p, { title: heading.replace(/^📢\s*/, ''), message }));
    }

    await recordAudit(req, 'announcement.sent', {
      entityType: 'announcement',
      entityId: announcement._id,
      summary: `"${title}" to ${audience}${course ? ` (${course.title})` : ''} — ${recipients.length} recipients`,
    });

    res.status(201).json({
      success: true,
      message: `Announcement delivered to ${recipients.length} user(s).`,
      announcement,
    });
  } catch (error) {
    console.error('Error in createAnnouncement:', error);
    res.status(500).json({ success: false, message: 'Failed to send announcement.' });
  }
};

/**
 * @route GET /api/announcements  (admin: all, instructor: own)
 */
const getAnnouncements = async (req, res) => {
  try {
    const filter = req.user.role === 'admin' ? {} : { author: req.user._id };
    const announcements = await Announcement.find(filter)
      .populate('author', 'firstName lastName role')
      .populate('course', 'title')
      .sort({ createdAt: -1 })
      .limit(100);
    res.status(200).json({ success: true, announcements });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Failed to load announcements.' });
  }
};

/**
 * @route PUT /api/admin/inquiries/:id  { status: new | contacted | archived }
 */
const updateInquiryStatus = async (req, res) => {
  try {
    const { status } = req.body;
    if (!['new', 'contacted', 'archived'].includes(status)) {
      return res.status(400).json({ success: false, message: 'Status must be new, contacted or archived.' });
    }
    const inquiry = await EnterpriseInquiry.findById(req.params.id);
    if (!inquiry) return res.status(404).json({ success: false, message: 'Inquiry not found.' });
    inquiry.status = status;
    await inquiry.save();
    res.status(200).json({ success: true, message: `Inquiry marked ${status}.`, inquiry });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Failed to update inquiry.' });
  }
};

/**
 * @route PUT /api/admin/users/:id/unlock
 */
const unlockUser = async (req, res) => {
  try {
    const user = await User.findById(req.params.id);
    if (!user) return res.status(404).json({ success: false, message: 'User not found.' });
    user.lockedUntil = null;
    user.failedLoginAttempts = 0;
    await user.save();
    res.status(200).json({ success: true, message: `${user.email} unlocked.` });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Failed to unlock user.' });
  }
};

/**
 * Pending-work counters and security signals for the admin overview
 * @route GET /api/admin/operations
 */
const getOperationsOverview = async (req, res) => {
  try {
    const now = new Date();
    const weekAgo = new Date(Date.now() - 7 * DAY);
    const [
      pendingCourses,
      pendingOrders,
      pendingWithdrawals,
      requestedPayouts,
      upcomingSessions,
      lockedUsers,
      newInquiries,
      captureEvents,
      sharingFlags,
      aiCalls,
    ] = await Promise.all([
      Course.countDocuments({ approvalStatus: 'pending' }),
      Order.countDocuments({ status: 'pending' }),
      WithdrawalRequest.countDocuments({ status: 'pending_admin' }),
      InstructorPayout.countDocuments({ status: 'requested' }),
      LectureSession.countDocuments({ status: 'scheduled', startAt: { $gte: now } }),
      User.countDocuments({ lockedUntil: { $gt: now } }),
      EnterpriseInquiry.countDocuments({ status: 'new' }),
      MediaAccessLog.countDocuments({ event: 'capture_key', createdAt: { $gte: weekAgo } }),
      MediaAccessLog.countDocuments({ event: 'suspicious_multi_ip', createdAt: { $gte: weekAgo } }),
      AIUsageLog.countDocuments({ createdAt: { $gte: weekAgo } }),
    ]);
    const locked = await User.find({ lockedUntil: { $gt: now } });
    res.status(200).json({
      success: true,
      pending: { pendingCourses, pendingOrders, pendingWithdrawals, requestedPayouts, newInquiries },
      activity: { upcomingSessions, aiCallsLast7Days: aiCalls },
      security: {
        lockedUsers,
        captureEventsLast7Days: captureEvents,
        sharingFlagsLast7Days: sharingFlags,
        lockedAccounts: locked.map((u) => ({
          _id: u._id,
          name: `${u.firstName} ${u.lastName}`,
          email: u.email,
          lockedUntil: u.lockedUntil,
        })),
      },
    });
  } catch (error) {
    console.error('Error in getOperationsOverview:', error);
    res.status(500).json({ success: false, message: 'Failed to load operations overview.' });
  }
};

/* ----------------------------------------------------------- CSV export */
const csvCell = (v) => {
  if (v === null || v === undefined) return '';
  let s = v instanceof Date ? v.toISOString() : typeof v === 'object' ? JSON.stringify(v) : String(v);
  // Neutralise spreadsheet formula injection
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};
const toCsv = (headers, rows) =>
  [headers.map((h) => h.label).join(','), ...rows.map((r) => headers.map((h) => csvCell(h.get(r))).join(','))].join(
    '\r\n'
  );

const nameOf = (u) => (u && u.firstName ? `${u.firstName} ${u.lastName}` : '');

const EXPORTS = {
  users: async () => ({
    rows: await User.find({}).sort({ createdAt: -1 }),
    headers: [
      { label: 'id', get: (u) => u._id },
      { label: 'first_name', get: (u) => u.firstName },
      { label: 'last_name', get: (u) => u.lastName },
      { label: 'email', get: (u) => u.email },
      { label: 'role', get: (u) => u.role },
      { label: 'active', get: (u) => (u.isActive ? 'yes' : 'no') },
      { label: 'wallet_balance', get: (u) => u.walletBalance },
      { label: 'last_login', get: (u) => u.lastLoginAt },
      { label: 'created', get: (u) => u.createdAt },
    ],
  }),
  orders: async () => ({
    rows: await Order.find({})
      .populate('user', 'firstName lastName email')
      .populate('course', 'title')
      .populate('instructor', 'firstName lastName')
      .sort({ createdAt: -1 }),
    headers: [
      { label: 'transaction_id', get: (o) => o.transactionId },
      { label: 'date', get: (o) => o.createdAt },
      { label: 'student', get: (o) => nameOf(o.user) },
      { label: 'student_email', get: (o) => o.user?.email },
      { label: 'course', get: (o) => o.course?.title },
      { label: 'instructor', get: (o) => nameOf(o.instructor) },
      { label: 'amount', get: (o) => o.amount },
      { label: 'instructor_earnings', get: (o) => o.instructorEarnings },
      { label: 'platform_fee', get: (o) => o.platformFee },
      { label: 'method', get: (o) => o.paymentMethod },
      { label: 'status', get: (o) => o.status },
    ],
  }),
  grades: async () => ({
    rows: await Grade.find({})
      .populate('user', 'firstName lastName email')
      .populate('course', 'title')
      .sort({ createdAt: -1 }),
    headers: [
      { label: 'student', get: (g) => nameOf(g.user) },
      { label: 'email', get: (g) => g.user?.email },
      { label: 'course', get: (g) => g.course?.title },
      { label: 'score', get: (g) => g.score },
      { label: 'total', get: (g) => g.totalMarks },
      { label: 'percentage', get: (g) => g.percentage },
      { label: 'letter_grade', get: (g) => g.letterGrade },
      { label: 'graded_at', get: (g) => g.gradedAt },
    ],
  }),
  enrollments: async () => ({
    rows: await Enrollment.find({})
      .populate('user', 'firstName lastName email')
      .populate('course', 'title')
      .sort({ createdAt: -1 }),
    headers: [
      { label: 'student', get: (e) => nameOf(e.user) },
      { label: 'email', get: (e) => e.user?.email },
      { label: 'course', get: (e) => e.course?.title },
      { label: 'track', get: (e) => e.trackType },
      { label: 'status', get: (e) => e.status },
      { label: 'progress', get: (e) => e.progress },
      { label: 'enrolled_at', get: (e) => e.enrolledAt || e.createdAt },
    ],
  }),
  payouts: async () => ({
    rows: await InstructorPayout.find({}).populate('instructor', 'firstName lastName email').sort({ createdAt: -1 }),
    headers: [
      { label: 'requested', get: (p) => p.createdAt },
      { label: 'instructor', get: (p) => nameOf(p.instructor) },
      { label: 'email', get: (p) => p.instructor?.email },
      { label: 'amount', get: (p) => p.amount },
      { label: 'method', get: (p) => p.method },
      { label: 'status', get: (p) => p.status },
      { label: 'reference', get: (p) => p.payoutReference },
      { label: 'paid_at', get: (p) => p.paidAt },
    ],
  }),
  audit: async () => ({
    rows: await AuditLog.find({}).populate('actor', 'firstName lastName email').sort({ createdAt: -1 }).limit(5000),
    headers: [
      { label: 'time', get: (a) => a.createdAt },
      { label: 'actor', get: (a) => nameOf(a.actor) },
      { label: 'actor_email', get: (a) => a.actor?.email },
      { label: 'action', get: (a) => a.action },
      { label: 'entity', get: (a) => a.entityType },
      { label: 'entity_id', get: (a) => a.entityId },
      { label: 'summary', get: (a) => a.summary },
      { label: 'ip', get: (a) => a.ipAddress },
    ],
  }),
};

/**
 * @route GET /api/admin/export/:type   (users | orders | grades | enrollments | payouts | audit)
 */
const exportCsv = async (req, res) => {
  try {
    const builder = EXPORTS[req.params.type];
    if (!builder) return res.status(400).json({ success: false, message: 'Unknown export type.' });
    const { rows, headers } = await builder();
    const csv = toCsv(headers, rows);
    await recordAudit(req, 'export.csv', {
      entityType: req.params.type,
      summary: `Exported ${rows.length} ${req.params.type} rows`,
    });
    const stamp = new Date().toISOString().slice(0, 10);
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="smartlearn-${req.params.type}-${stamp}.csv"`);
    res.status(200).send(`﻿${csv}`);
  } catch (error) {
    console.error('Error in exportCsv:', error);
    res.status(500).json({ success: false, message: 'Export failed.' });
  }
};

module.exports = {
  getAuditLogs,
  getAIUsage,
  createAnnouncement,
  getAnnouncements,
  updateInquiryStatus,
  unlockUser,
  getOperationsOverview,
  exportCsv,
};
