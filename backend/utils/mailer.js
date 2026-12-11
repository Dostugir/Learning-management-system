/**
 * ============================================================
 * SmartLearn LMS - Mail engine (multi-account, templated, logged)
 * ============================================================
 *
 * • Several SMTP sender accounts are managed by the Admin (table mail_accounts).
 *   Each account serves one or more purposes: security | billing | general.
 *   App passwords are stored AES-256-GCM encrypted, never returned to the UI.
 * • Every event email comes from an admin-editable template (email_templates),
 *   rendered with {{variables}} (HTML-escaped) inside a branded layout.
 * • Sender choice: template's pinned account → active default account for the
 *   purpose → any active account for the purpose → any active account → .env.
 * • Every attempt is written to email_logs.
 *
 * Backwards compatible: sendMail({ to, subject, text, html }) still works.
 */
const crypto = require('crypto');
const nodemailer = require('nodemailer');
const MailAccount = require('../models/MailAccount');
const EmailTemplate = require('../models/EmailTemplate');
const EmailLog = require('../models/EmailLog');
const { DEFAULT_TEMPLATES, wrapLayout } = require('./emailTemplates');

const PURPOSES = ['security', 'billing', 'general'];
const isPlaceholder = (v) => !v || /your_|example|app_password_here/i.test(String(v));

/* ------------------------------------------------------------ encryption */
const keyBytes = () =>
  crypto.createHash('sha256').update(`${process.env.MAIL_SECRET || process.env.JWT_SECRET || 'smartlearn'}::mail`).digest();

const encryptSecret = (plain) => {
  if (!plain) return '';
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', keyBytes(), iv);
  const enc = Buffer.concat([cipher.update(String(plain), 'utf8'), cipher.final()]);
  return `v1:${iv.toString('base64')}:${cipher.getAuthTag().toString('base64')}:${enc.toString('base64')}`;
};

const decryptSecret = (stored) => {
  if (!stored) return '';
  try {
    const [v, iv, tag, data] = String(stored).split(':');
    if (v !== 'v1') return '';
    const decipher = crypto.createDecipheriv('aes-256-gcm', keyBytes(), Buffer.from(iv, 'base64'));
    decipher.setAuthTag(Buffer.from(tag, 'base64'));
    return Buffer.concat([decipher.update(Buffer.from(data, 'base64')), decipher.final()]).toString('utf8');
  } catch {
    return '';
  }
};

/* ------------------------------------------------------------ accounts */
const envAccount = () => {
  if (isPlaceholder(process.env.EMAIL_HOST) || isPlaceholder(process.env.EMAIL_USER) || isPlaceholder(process.env.EMAIL_PASS)) {
    return null;
  }
  const port = Number(process.env.EMAIL_PORT) || 587;
  return {
    _id: null,
    name: '.env SMTP',
    host: process.env.EMAIL_HOST,
    port,
    secure: port === 465,
    username: process.env.EMAIL_USER,
    password: String(process.env.EMAIL_PASS).replace(/\s+/g, ''),
    fromName: process.env.EMAIL_FROM_NAME || 'SmartLearn LMS',
    fromEmail: process.env.EMAIL_USER,
    replyTo: '',
  };
};

const toRuntimeAccount = (doc) => ({
  _id: doc._id,
  name: doc.name,
  host: doc.host,
  port: Number(doc.port) || 587,
  secure: Boolean(doc.secure),
  username: doc.username,
  password: decryptSecret(doc.passwordEnc),
  fromName: doc.fromName || 'SmartLearn LMS',
  fromEmail: doc.fromEmail || doc.username,
  replyTo: doc.replyTo || '',
});

const resolveAccount = async (purpose = 'general', pinnedAccountId = null) => {
  try {
    if (pinnedAccountId) {
      const pinned = await MailAccount.findById(pinnedAccountId);
      if (pinned && pinned.isActive) return toRuntimeAccount(pinned);
    }
    const active = await MailAccount.find({ isActive: true });
    const serves = active.filter((a) => (Array.isArray(a.purposes) ? a.purposes : []).includes(purpose));
    const pick =
      serves.find((a) => a.isDefault) || serves[0] || active.find((a) => a.isDefault) || active[0] || null;
    if (pick) return toRuntimeAccount(pick);
  } catch (err) {
    console.warn('[mail] account lookup failed, using .env:', err.message);
  }
  return envAccount();
};

const transporterCache = new Map();
const transporterFor = (acct) => {
  const key = `${acct._id || 'env'}|${acct.host}|${acct.port}|${acct.username}|${acct.password.length}`;
  if (!transporterCache.has(key)) {
    transporterCache.set(
      key,
      nodemailer.createTransport({
        host: acct.host,
        port: acct.port,
        secure: acct.secure || acct.port === 465,
        auth: { user: acct.username, pass: acct.password },
        connectionTimeout: 15000,
        greetingTimeout: 10000,
        socketTimeout: 20000,
      })
    );
  }
  return transporterCache.get(key);
};
const clearTransporterCache = () => transporterCache.clear();

const isMailConfigured = () => Boolean(envAccount()) || mailAccountsReady;
let mailAccountsReady = false;

/* ------------------------------------------------------------ sending */
const logEmail = async (entry) => {
  try {
    await EmailLog.create(entry);
  } catch (err) {
    console.warn('[mail] log skipped:', err.message);
  }
};

/**
 * Low-level send. Returns { delivered, reason?, messageId?, sender? }.
 * @param {object} opts { to, subject, html, text, purpose, templateKey, userId, accountId, account }
 */
const sendMail = async ({ to, subject, html, text, purpose = 'general', templateKey = '', userId = null, accountId = null, account = null }) => {
  const acct = account || (await resolveAccount(purpose, accountId));
  if (!acct || !acct.password) {
    console.log(`📧 [mail disabled] To: ${to} | ${subject}`);
    await logEmail({ toEmail: to, user: userId, templateKey, purpose, subject, status: 'skipped', errorMessage: 'No mail account configured' });
    return { delivered: false, reason: 'smtp_not_configured' };
  }
  try {
    const info = await transporterFor(acct).sendMail({
      from: `"${acct.fromName}" <${acct.fromEmail || acct.username}>`,
      to,
      subject,
      html,
      text: text || String(html || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim(),
      ...(acct.replyTo ? { replyTo: acct.replyTo } : {}),
    });
    await logEmail({
      toEmail: to,
      user: userId,
      templateKey,
      purpose,
      subject,
      mailAccount: acct._id,
      senderEmail: acct.fromEmail || acct.username,
      status: 'sent',
      messageId: String(info.messageId || '').slice(0, 250),
    });
    if (acct._id) {
      MailAccount.findByIdAndUpdate(acct._id, { $inc: { sentCount: 1 } }).catch(() => {});
    }
    return { delivered: true, messageId: info.messageId, sender: acct.fromEmail || acct.username };
  } catch (error) {
    console.error(`📧 Mail delivery failed via ${acct.username}:`, error.message);
    await logEmail({
      toEmail: to,
      user: userId,
      templateKey,
      purpose,
      subject,
      mailAccount: acct._id,
      senderEmail: acct.username,
      status: 'failed',
      errorMessage: String(error.message).slice(0, 1000),
    });
    return { delivered: false, reason: error.message };
  }
};

/* ------------------------------------------------------------ templates */
const esc = (v) =>
  String(v ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

const baseVars = () => {
  const appUrl = (process.env.CLIENT_URL || 'http://localhost:5173').split(',')[0].trim().replace(/\/$/, '');
  return { appName: process.env.EMAIL_FROM_NAME || 'SmartLearn LMS', appUrl, year: new Date().getFullYear() };
};

const fill = (tpl, vars) => String(tpl || '').replace(/{{\s*([\w.]+)\s*}}/g, (_, k) => (vars[k] === undefined ? '' : esc(vars[k])));

/** Renders a template object with vars → { subject, html } */
const renderTemplate = (template, vars = {}) => {
  const all = { ...baseVars(), ...vars };
  const subject = fill(template.subject, all).replace(/&amp;/g, '&').replace(/&quot;/g, '"');
  const bodyHtml = fill(template.bodyHtml, all);
  return { subject, html: wrapLayout({ bodyHtml, appName: esc(all.appName), appUrl: esc(all.appUrl), year: all.year, preheader: esc(subject) }) };
};

let templateCache = { at: 0, map: new Map() };
const getTemplate = async (key) => {
  if (Date.now() - templateCache.at > 20000) {
    const all = await EmailTemplate.find({});
    templateCache = { at: Date.now(), map: new Map(all.map((t) => [t.templateKey, t])) };
  }
  return templateCache.map.get(key) || DEFAULT_TEMPLATES.find((t) => t.templateKey === key) || null;
};
const clearTemplateCache = () => {
  templateCache = { at: 0, map: new Map() };
};

/**
 * Send a templated email. Disabled templates are skipped silently.
 * @returns {Promise<{delivered:boolean, reason?:string}>}
 */
const sendTemplate = async (templateKey, to, vars = {}, { userId = null } = {}) => {
  if (!to) return { delivered: false, reason: 'no_recipient' };
  const tpl = await getTemplate(templateKey);
  if (!tpl) return { delivered: false, reason: 'unknown_template' };
  if (tpl.isEnabled === false) return { delivered: false, reason: 'template_disabled' };
  const { subject, html } = renderTemplate(tpl, vars);
  return sendMail({ to, subject, html, purpose: tpl.purpose || 'general', templateKey, userId, accountId: tpl.mailAccount || null });
};

/** Fire-and-forget version for request handlers (never delays or breaks the response). */
const queueTemplate = (templateKey, to, vars = {}, opts = {}) => {
  setImmediate(() => {
    sendTemplate(templateKey, to, vars, opts).catch((err) => console.warn(`[mail] ${templateKey} failed:`, err.message));
  });
};

/** Convenience: email a user document by template. */
const queueUserEmail = (templateKey, user, vars = {}) => {
  if (!user?.email) return;
  queueTemplate(templateKey, user.email, { name: user.firstName || 'there', ...vars }, { userId: user._id });
};

/* ------------------------------------------------------------ bootstrap */
const ensureMailDefaults = async () => {
  try {
    const existing = await EmailTemplate.find({});
    const keys = new Set(existing.map((t) => t.templateKey));
    for (const t of DEFAULT_TEMPLATES) {
      if (!keys.has(t.templateKey)) {
        // eslint-disable-next-line no-await-in-loop
        await EmailTemplate.create({ ...t, isEnabled: true });
      }
    }
    const accounts = await MailAccount.find({});
    const env = envAccount();
    if (accounts.length === 0 && env) {
      await MailAccount.create({
        name: 'Main mailbox (from .env)',
        host: env.host,
        port: env.port,
        secure: env.secure,
        username: env.username,
        passwordEnc: encryptSecret(env.password),
        fromName: env.fromName,
        fromEmail: env.fromEmail,
        purposes: [...PURPOSES],
        isActive: true,
        isDefault: true,
      });
      console.log(`📧 Mail account seeded from .env (${env.username}) for security, billing and general emails`);
    }
    mailAccountsReady = (await MailAccount.find({ isActive: true })).length > 0;
    clearTemplateCache();
  } catch (err) {
    console.warn('[mail] default setup skipped:', err.message);
  }
};

const refreshMailReady = async () => {
  mailAccountsReady = (await MailAccount.find({ isActive: true })).length > 0;
};

module.exports = {
  PURPOSES,
  encryptSecret,
  decryptSecret,
  resolveAccount,
  toRuntimeAccount,
  clearTransporterCache,
  transporterFor,
  sendMail,
  sendTemplate,
  queueTemplate,
  queueUserEmail,
  renderTemplate,
  getTemplate,
  clearTemplateCache,
  ensureMailDefaults,
  refreshMailReady,
  isMailConfigured,
};
