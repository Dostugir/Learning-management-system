/**
 * SmartLearn LMS - Transactional email
 *
 * Uses SMTP settings from .env (EMAIL_HOST / EMAIL_PORT / EMAIL_USER / EMAIL_PASS).
 * When SMTP is not configured the message is logged instead, so password reset
 * still works in local development (the API also returns the link in dev mode).
 */
const nodemailer = require('nodemailer');

const isPlaceholder = (v) => !v || /your_|example|app_password_here/i.test(String(v));

const isMailConfigured = () =>
  !isPlaceholder(process.env.EMAIL_HOST) && !isPlaceholder(process.env.EMAIL_USER) && !isPlaceholder(process.env.EMAIL_PASS);

let transporter = null;
const getTransporter = () => {
  if (!isMailConfigured()) return null;
  if (!transporter) {
    transporter = nodemailer.createTransport({
      host: process.env.EMAIL_HOST,
      port: Number(process.env.EMAIL_PORT) || 587,
      secure: Number(process.env.EMAIL_PORT) === 465,
      auth: { user: process.env.EMAIL_USER, pass: process.env.EMAIL_PASS },
    });
  }
  return transporter;
};

const sendMail = async ({ to, subject, text, html }) => {
  const t = getTransporter();
  if (!t) {
    console.log(`📧 [mail disabled] To: ${to} | ${subject}\n${text}`);
    return { delivered: false, reason: 'smtp_not_configured' };
  }
  try {
    await t.sendMail({ from: `"SmartLearn LMS" <${process.env.EMAIL_USER}>`, to, subject, text, html });
    return { delivered: true };
  } catch (error) {
    console.error('📧 Mail delivery failed:', error.message);
    return { delivered: false, reason: error.message };
  }
};

module.exports = { sendMail, isMailConfigured };
