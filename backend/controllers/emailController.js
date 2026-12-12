/**
 * ============================================================
 * SmartLearn LMS - Admin Email Center
 * ============================================================
 *
 * Manage SMTP sender accounts (each serving security / billing / general
 * mail), edit every email template, preview / test-send, and read the
 * delivery log. App passwords are encrypted at rest and never returned.
 *
 * @module controllers/emailController
 */

const MailAccount = require('../models/MailAccount');
const EmailTemplate = require('../models/EmailTemplate');
const EmailLog = require('../models/EmailLog');
const {
  PURPOSES,
  encryptSecret,
  toRuntimeAccount,
  transporterFor,
  clearTransporterCache,
  sendMail,
  renderTemplate,
  clearTemplateCache,
  refreshMailReady,
} = require('../services/mailer');
const { DEFAULT_TEMPLATES } = require('../services/emailTemplates');
const { recordAudit } = require('../utils/audit');

const DAY = 86400000;

const publicAccount = (a) => {
  const o = a.toObject ? a.toObject() : { ...a };
  delete o.passwordEnc;
  o.hasPassword = Boolean(a.passwordEnc);
  o.purposes = Array.isArray(o.purposes) ? o.purposes : [];
  return o;
};

/** Sample values so previews look real */
const SAMPLE_VARS = {
  name: 'Ayesha',
  otp: '482913',
  minutes: 10,
  when: new Date().toUTCString(),
  ip: '203.0.113.7',
  role: 'student',
  courseTitle: 'Artificial Intelligence & Applied RAG Systems',
  amount: '$49.00',
  earning: '$44.10',
  fee: '$4.90',
  transactionId: 'TXN-1765432100-4821',
  method: 'shurjoPay',
  date: new Date().toUTCString(),
  courseUrl: 'http://localhost:5173/courses',
  studentName: 'Ayesha Siddiqua',
  status: 'paid',
  reference: 'BKASH-8X2K19',
  note: 'Thank you!',
  decision: 'approved',
  certificateNumber: 'CERT-1765432100-A3F2',
  certificateUrl: 'http://localhost:5173/certificate/CERT-1765432100-A3F2',
  assessmentTitle: 'Week 3 Essay',
  percentage: 82,
  letterGrade: 'A+',
  feedback: 'Clear argument with good examples.',
  action: 'Live class scheduled',
  sessionTitle: 'Backpropagation live Q&A',
  duration: '60 minutes',
  meetingUrl: 'https://meet.google.com/abc-defg-hij',
  title: 'Exam week timetable',
  message: 'Final exams start on Monday. Check your schedule for room details.',
};

/* ------------------------------------------------------------ overview */
const getEmailOverview = async (req, res) => {
  try {
    const since = new Date(Date.now() - 7 * DAY);
    const [accounts, templates, recent] = await Promise.all([
      MailAccount.find({}).sort({ createdAt: 1 }),
      EmailTemplate.find({}).sort({ templateKey: 1 }),
      EmailLog.find({ createdAt: { $gte: since } }),
    ]);
    const stats = recent.reduce(
      (acc, l) => {
        acc[l.status] = (acc[l.status] || 0) + 1;
        acc.byPurpose[l.purpose] = (acc.byPurpose[l.purpose] || 0) + 1;
        return acc;
      },
      { sent: 0, failed: 0, skipped: 0, byPurpose: {} }
    );
    // Which account will currently send each purpose
    const routing = {};
    PURPOSES.forEach((p) => {
      const active = accounts.filter((a) => a.isActive);
      const serves = active.filter((a) => (a.purposes || []).includes(p));
      const pick = serves.find((a) => a.isDefault) || serves[0] || active.find((a) => a.isDefault) || active[0];
      routing[p] = pick ? { _id: pick._id, name: pick.name, email: pick.fromEmail || pick.username } : null;
    });
    res.status(200).json({
      success: true,
      purposes: PURPOSES,
      accounts: accounts.map(publicAccount),
      templates,
      routing,
      stats7d: stats,
      envFallback: Boolean(process.env.EMAIL_USER),
    });
  } catch (error) {
    console.error('Error in getEmailOverview:', error);
    res.status(500).json({ success: false, message: 'Failed to load email settings.' });
  }
};

/* ------------------------------------------------------------ accounts */
const pickAccountFields = (body) => ({
  name: String(body.name || '').trim(),
  host: String(body.host || 'smtp.gmail.com').trim(),
  port: Number(body.port) || 587,
  secure: Number(body.port) === 465 ? true : Boolean(body.secure),
  username: String(body.username || '').trim().toLowerCase(),
  fromName: String(body.fromName || 'SmartLearn LMS').trim().slice(0, 120),
  fromEmail: String(body.fromEmail || body.username || '').trim().toLowerCase(),
  replyTo: String(body.replyTo || '').trim().toLowerCase(),
  purposes: (Array.isArray(body.purposes) ? body.purposes : []).filter((p) => PURPOSES.includes(p)),
  isActive: body.isActive !== undefined ? Boolean(body.isActive) : true,
  isDefault: Boolean(body.isDefault),
});

const afterAccountChange = async (defaultId) => {
  if (defaultId) {
    const others = await MailAccount.find({ isDefault: true });
    await Promise.all(
      others
        .filter((a) => String(a._id) !== String(defaultId))
        .map((a) => {
          a.isDefault = false;
          return a.save();
        })
    );
  }
  clearTransporterCache();
  await refreshMailReady();
};

const createMailAccount = async (req, res) => {
  try {
    const password = String(req.body.appPassword || '').replace(/\s+/g, '');
    if (password.length < 8) {
      return res.status(400).json({ success: false, message: 'Enter the SMTP / Gmail app password (16 characters for Gmail).' });
    }
    const fields = pickAccountFields(req.body);
    const account = await MailAccount.create({ ...fields, passwordEnc: encryptSecret(password), createdBy: req.user._id });
    await afterAccountChange(fields.isDefault ? account._id : null);
    await recordAudit(req, 'email.account_created', {
      entityType: 'mail_account',
      entityId: account._id,
      summary: `${fields.name} <${fields.username}> for ${fields.purposes.join(', ')}`,
    });
    res.status(201).json({ success: true, message: 'Mail account added. Send a test to confirm it works.', account: publicAccount(account) });
  } catch (error) {
    console.error('Error in createMailAccount:', error);
    res.status(500).json({ success: false, message: 'Failed to add mail account.' });
  }
};

const updateMailAccount = async (req, res) => {
  try {
    const account = await MailAccount.findById(req.params.id);
    if (!account) return res.status(404).json({ success: false, message: 'Mail account not found.' });
    const fields = pickAccountFields({ ...account.toObject(), ...req.body });
    Object.assign(account, fields);
    const password = String(req.body.appPassword || '').replace(/\s+/g, '');
    if (password) {
      account.passwordEnc = encryptSecret(password);
      account.lastTestStatus = 'untested';
      account.lastTestMessage = '';
    }
    await account.save();
    await afterAccountChange(fields.isDefault ? account._id : null);
    await recordAudit(req, 'email.account_updated', {
      entityType: 'mail_account',
      entityId: account._id,
      summary: `${account.name} <${account.username}>${password ? ' (password changed)' : ''}`,
    });
    res.status(200).json({ success: true, message: 'Mail account updated.', account: publicAccount(account) });
  } catch (error) {
    console.error('Error in updateMailAccount:', error);
    res.status(500).json({ success: false, message: 'Failed to update mail account.' });
  }
};

const deleteMailAccount = async (req, res) => {
  try {
    const account = await MailAccount.findById(req.params.id);
    if (!account) return res.status(404).json({ success: false, message: 'Mail account not found.' });
    await MailAccount.findByIdAndDelete(req.params.id);
    await afterAccountChange(null);
    clearTemplateCache();
    await recordAudit(req, 'email.account_deleted', {
      entityType: 'mail_account',
      entityId: req.params.id,
      summary: `${account.name} <${account.username}>`,
    });
    res.status(200).json({ success: true, message: 'Mail account removed.' });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Failed to remove mail account.' });
  }
};

/** Verifies SMTP login and sends a short test email */
const testMailAccount = async (req, res) => {
  const account = await MailAccount.findById(req.params.id);
  if (!account) return res.status(404).json({ success: false, message: 'Mail account not found.' });
  const to = String(req.body?.to || req.user.email).trim();
  const runtime = toRuntimeAccount(account);
  try {
    await transporterFor(runtime).verify();
    const result = await sendMail({
      to,
      subject: `SmartLearn test from ${account.name}`,
      html: renderTemplate(
        {
          subject: 'test',
          bodyHtml: `<p>This is a test email from the <b>${account.name}</b> mailbox (${runtime.fromEmail}).</p><p>Purposes: ${(account.purposes || []).join(', ')}.</p><p>If you can read this, the account is ready.</p>`,
        },
        {}
      ).html,
      purpose: (account.purposes || ['general'])[0],
      templateKey: 'test',
      userId: req.user._id,
      account: runtime,
    });
    if (!result.delivered) throw new Error(result.reason || 'Delivery failed');
    account.lastTestStatus = 'ok';
    account.lastTestMessage = `Sent to ${to}`;
    account.lastTestedAt = new Date();
    await account.save();
    res.status(200).json({ success: true, message: `Connection OK — test email sent to ${to}.` });
  } catch (error) {
    account.lastTestStatus = 'failed';
    account.lastTestMessage = String(error.message).slice(0, 500);
    account.lastTestedAt = new Date();
    await account.save();
    const hint = /535|Username and Password not accepted|BadCredentials/i.test(error.message)
      ? ' For Gmail use a 16-character App Password (Google Account → Security → 2-Step Verification → App passwords), not the normal password.'
      : '';
    res.status(400).json({ success: false, message: `SMTP test failed: ${error.message}.${hint}` });
  }
};

/* ------------------------------------------------------------ templates */
const updateTemplate = async (req, res) => {
  try {
    const tpl = await EmailTemplate.findOne({ templateKey: req.params.key });
    if (!tpl) return res.status(404).json({ success: false, message: 'Template not found.' });
    const { subject, bodyHtml, isEnabled, mailAccount, purpose } = req.body;
    if (subject !== undefined) {
      if (!String(subject).trim()) return res.status(400).json({ success: false, message: 'Subject cannot be empty.' });
      tpl.subject = String(subject).slice(0, 255);
    }
    if (bodyHtml !== undefined) {
      if (/<script|javascript:|on\w+\s*=/i.test(bodyHtml)) {
        return res.status(400).json({ success: false, message: 'Scripts and inline event handlers are not allowed in emails.' });
      }
      tpl.bodyHtml = String(bodyHtml);
    }
    if (isEnabled !== undefined) tpl.isEnabled = Boolean(isEnabled);
    if (mailAccount !== undefined) tpl.mailAccount = mailAccount || null;
    if (purpose !== undefined && PURPOSES.includes(purpose)) tpl.purpose = purpose;
    tpl.updatedBy = req.user._id;
    await tpl.save();
    clearTemplateCache();
    await recordAudit(req, 'email.template_updated', {
      entityType: 'email_template',
      entityId: tpl._id,
      summary: `${tpl.templateKey}${isEnabled !== undefined ? ` (${tpl.isEnabled ? 'enabled' : 'disabled'})` : ''}`,
    });
    res.status(200).json({ success: true, message: 'Template saved.', template: tpl });
  } catch (error) {
    console.error('Error in updateTemplate:', error);
    res.status(500).json({ success: false, message: 'Failed to save template.' });
  }
};

const resetTemplate = async (req, res) => {
  const def = DEFAULT_TEMPLATES.find((t) => t.templateKey === req.params.key);
  const tpl = await EmailTemplate.findOne({ templateKey: req.params.key });
  if (!def || !tpl) return res.status(404).json({ success: false, message: 'Template not found.' });
  tpl.subject = def.subject;
  tpl.bodyHtml = def.bodyHtml;
  tpl.purpose = def.purpose;
  tpl.variables = def.variables;
  tpl.updatedBy = req.user._id;
  await tpl.save();
  clearTemplateCache();
  res.status(200).json({ success: true, message: 'Template restored to the default text.', template: tpl });
};

const previewTemplate = async (req, res) => {
  const tpl = await EmailTemplate.findOne({ templateKey: req.params.key });
  if (!tpl) return res.status(404).json({ success: false, message: 'Template not found.' });
  const draft = { subject: req.body.subject ?? tpl.subject, bodyHtml: req.body.bodyHtml ?? tpl.bodyHtml };
  const { subject, html } = renderTemplate(draft, { ...SAMPLE_VARS, name: req.user.firstName || SAMPLE_VARS.name });
  res.status(200).json({ success: true, subject, html });
};

const testTemplate = async (req, res) => {
  const tpl = await EmailTemplate.findOne({ templateKey: req.params.key });
  if (!tpl) return res.status(404).json({ success: false, message: 'Template not found.' });
  const to = String(req.body?.to || req.user.email).trim();
  const draft = { subject: req.body.subject ?? tpl.subject, bodyHtml: req.body.bodyHtml ?? tpl.bodyHtml };
  const { subject, html } = renderTemplate(draft, { ...SAMPLE_VARS, name: req.user.firstName || SAMPLE_VARS.name });
  const result = await sendMail({
    to,
    subject: `[TEST] ${subject}`,
    html,
    purpose: tpl.purpose,
    templateKey: tpl.templateKey,
    userId: req.user._id,
    accountId: tpl.mailAccount || null,
  });
  if (!result.delivered) {
    return res.status(400).json({ success: false, message: `Test email failed: ${result.reason}` });
  }
  res.status(200).json({ success: true, message: `Test sent to ${to} from ${result.sender}.` });
};

/* ------------------------------------------------------------ logs */
const getEmailLogs = async (req, res) => {
  try {
    const filter = {};
    if (req.query.status && req.query.status !== 'all') filter.status = req.query.status;
    if (req.query.purpose && req.query.purpose !== 'all') filter.purpose = req.query.purpose;
    const logs = await EmailLog.find(filter)
      .sort({ createdAt: -1 })
      .limit(Math.min(500, Number(req.query.limit) || 150));
    res.status(200).json({ success: true, logs });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Failed to load email log.' });
  }
};

module.exports = {
  getEmailOverview,
  createMailAccount,
  updateMailAccount,
  deleteMailAccount,
  testMailAccount,
  updateTemplate,
  resetTemplate,
  previewTemplate,
  testTemplate,
  getEmailLogs,
};
