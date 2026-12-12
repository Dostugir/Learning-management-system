/**
 * ============================================================
 * SmartLearn LMS - Default email templates
 * ============================================================
 *
 * These are seeded into `email_templates` on first boot; after that the
 * Admin edits subject / body / on-off / sender in the Email Center.
 * Placeholders use {{variable}} and are HTML-escaped when rendered.
 *
 * purpose → which mail account sends it:
 *   security : OTP / password events     (e.g. a no-reply security mailbox)
 *   billing  : payments, sales, payouts   (e.g. a billing mailbox)
 *   general  : course & learning updates  (e.g. the main mailbox)
 * @module services/emailTemplates
 */

const COMMON_VARS = ['name', 'appName', 'appUrl', 'year'];

const btn = (url, label) =>
  `<p style="margin:24px 0"><a href="${url}" style="background:#0f766e;color:#ffffff;padding:11px 20px;border-radius:8px;text-decoration:none;font-weight:600;display:inline-block">${label}</a></p>`;

const row = (label, value) =>
  `<tr><td style="padding:6px 0;color:#6b7785;width:160px">${label}</td><td style="padding:6px 0;color:#1f2d3d;font-weight:600">${value}</td></tr>`;

const table = (rows) => `<table style="width:100%;border-collapse:collapse;font-size:14px;margin:12px 0">${rows.join('')}</table>`;

const DEFAULT_TEMPLATES = [
  {
    templateKey: 'auth.otp',
    name: 'Password reset OTP',
    purpose: 'security',
    description: 'Six-digit one-time code sent when someone asks to reset a password.',
    variables: [...COMMON_VARS, 'otp', 'minutes'],
    subject: '{{otp}} is your {{appName}} verification code',
    bodyHtml: `<p>Hi {{name}},</p>
<p>Use this code to reset your password. It expires in <b>{{minutes}} minutes</b> and can be used once.</p>
<p style="font-size:32px;letter-spacing:8px;font-weight:700;color:#1f3a5f;background:#f1f5f9;border-radius:10px;padding:14px 18px;display:inline-block;margin:8px 0">{{otp}}</p>
<p>If you did not request this, you can ignore this email — your password stays the same. Never share this code with anyone, including SmartLearn staff.</p>`,
  },
  {
    templateKey: 'auth.verify_email',
    name: 'Verify email (signup)',
    purpose: 'security',
    description: 'Six-digit code sent to confirm the email address before a new account is created.',
    variables: [...COMMON_VARS, 'otp', 'minutes'],
    subject: '{{otp}} — confirm your email for {{appName}}',
    bodyHtml: `<p>Hi {{name}},</p>
<p>Welcome! Enter this code on the sign-up page to confirm your email address and create your account. It expires in <b>{{minutes}} minutes</b>.</p>
<p style="font-size:32px;letter-spacing:8px;font-weight:700;color:#1f3a5f;background:#f1f5f9;border-radius:10px;padding:14px 18px;display:inline-block;margin:8px 0">{{otp}}</p>
<p>If you did not try to create an account, you can safely ignore this email — no account will be created.</p>`,
  },
  {
    templateKey: 'auth.password_changed',
    name: 'Password changed',
    purpose: 'security',
    description: 'Security notice after a password is reset or changed.',
    variables: [...COMMON_VARS, 'when', 'ip'],
    subject: 'Your {{appName}} password was changed',
    bodyHtml: `<p>Hi {{name}},</p>
<p>The password for your account was changed on <b>{{when}}</b> (IP {{ip}}).</p>
<p>If this was you, no action is needed. If not, reset your password immediately and contact the admin team.</p>
${btn('{{appUrl}}/forgot-password', 'Secure my account')}`,
  },
  {
    templateKey: 'auth.welcome',
    name: 'Welcome',
    purpose: 'general',
    description: 'Sent right after a new account is created.',
    variables: [...COMMON_VARS, 'role'],
    subject: 'Welcome to {{appName}}, {{name}}!',
    bodyHtml: `<p>Hi {{name}},</p>
<p>Your <b>{{role}}</b> account is ready. Browse the catalogue, join live lectures and learn with the AI tutor.</p>
${btn('{{appUrl}}/dashboard', 'Go to my dashboard')}`,
  },
  {
    templateKey: 'payment.success',
    name: 'Payment successful (student)',
    purpose: 'billing',
    description: 'Receipt sent to the student when a course purchase is completed.',
    variables: [...COMMON_VARS, 'courseTitle', 'amount', 'transactionId', 'method', 'date', 'courseUrl'],
    subject: 'Payment received — {{courseTitle}}',
    bodyHtml: `<p>Hi {{name}},</p>
<p>Thank you! Your payment was successful and your verified access is now active.</p>
${table([row('Course', '{{courseTitle}}'), row('Amount', '{{amount}}'), row('Method', '{{method}}'), row('Transaction ID', '{{transactionId}}'), row('Date', '{{date}}')])}
${btn('{{courseUrl}}', 'Start learning')}
<p style="color:#6b7785;font-size:12px">Keep this email as your receipt.</p>`,
  },
  {
    templateKey: 'payment.pending',
    name: 'Payment awaiting approval (student)',
    purpose: 'billing',
    description: 'Sent when a payment is received but needs Admin acceptance.',
    variables: [...COMMON_VARS, 'courseTitle', 'amount', 'transactionId'],
    subject: 'Payment received — awaiting approval ({{courseTitle}})',
    bodyHtml: `<p>Hi {{name}},</p>
<p>We received your payment of <b>{{amount}}</b> for <b>{{courseTitle}}</b> (Tx {{transactionId}}). It is being reviewed by the Admin team and your access will unlock as soon as it is accepted.</p>`,
  },
  {
    templateKey: 'payment.rejected',
    name: 'Payment declined (student)',
    purpose: 'billing',
    description: 'Sent when the Admin declines a payment.',
    variables: [...COMMON_VARS, 'courseTitle', 'amount', 'transactionId', 'note'],
    subject: 'Payment declined — {{courseTitle}}',
    bodyHtml: `<p>Hi {{name}},</p>
<p>Your payment of <b>{{amount}}</b> for <b>{{courseTitle}}</b> (Tx {{transactionId}}) was declined.</p>
<p>Reason: {{note}}</p>
<p>Any wallet balance used has been returned. Reply to this email if you need help.</p>`,
  },
  {
    templateKey: 'sale.received',
    name: 'Money received (instructor sale)',
    purpose: 'billing',
    description: 'Sent to the instructor when a student buys their course.',
    variables: [...COMMON_VARS, 'courseTitle', 'studentName', 'amount', 'earning', 'fee', 'transactionId'],
    subject: 'You earned {{earning}} — new sale of {{courseTitle}}',
    bodyHtml: `<p>Hi {{name}},</p>
<p>Good news — <b>{{studentName}}</b> bought <b>{{courseTitle}}</b>.</p>
${table([row('Sale amount', '{{amount}}'), row('Your earning', '{{earning}}'), row('Platform fee', '{{fee}}'), row('Transaction ID', '{{transactionId}}')])}
${btn('{{appUrl}}/instructor/earnings', 'View earnings')}`,
  },
  {
    templateKey: 'payout.update',
    name: 'Payout update (instructor)',
    purpose: 'billing',
    description: 'Sent when a payout request is approved, paid or declined.',
    variables: [...COMMON_VARS, 'status', 'amount', 'method', 'reference', 'note'],
    subject: 'Payout {{status}} — {{amount}}',
    bodyHtml: `<p>Hi {{name}},</p>
<p>Your payout request has been <b>{{status}}</b>.</p>
${table([row('Amount', '{{amount}}'), row('Method', '{{method}}'), row('Reference', '{{reference}}'), row('Note', '{{note}}')])}
${btn('{{appUrl}}/instructor/earnings', 'Open earnings')}`,
  },
  {
    templateKey: 'refund.processed',
    name: 'Refund processed (student)',
    purpose: 'billing',
    description: 'Sent when a withdrawal is approved and money is refunded.',
    variables: [...COMMON_VARS, 'courseTitle', 'amount'],
    subject: 'Refund of {{amount}} processed — {{courseTitle}}',
    bodyHtml: `<p>Hi {{name}},</p>
<p>Your withdrawal from <b>{{courseTitle}}</b> was approved and <b>{{amount}}</b> has been refunded.</p>`,
  },
  {
    templateKey: 'course.approval',
    name: 'Course approval decision (instructor)',
    purpose: 'general',
    description: 'Sent when the Admin approves or rejects a new course.',
    variables: [...COMMON_VARS, 'courseTitle', 'decision', 'note'],
    subject: 'Your course "{{courseTitle}}" was {{decision}}',
    bodyHtml: `<p>Hi {{name}},</p>
<p>The Admin team has <b>{{decision}}</b> your course <b>{{courseTitle}}</b>.</p>
<p>Note: {{note}}</p>
${btn('{{appUrl}}/manage-courses', 'Open Course Studio')}`,
  },
  {
    templateKey: 'certificate.issued',
    name: 'Certificate issued',
    purpose: 'general',
    description: 'Sent when a learner completes a verified course.',
    variables: [...COMMON_VARS, 'courseTitle', 'certificateNumber', 'certificateUrl'],
    subject: 'Congratulations — your {{courseTitle}} certificate',
    bodyHtml: `<p>Hi {{name}},</p>
<p>You completed <b>{{courseTitle}}</b>. Your verifiable certificate number is <b>{{certificateNumber}}</b>.</p>
${btn('{{certificateUrl}}', 'View certificate')}`,
  },
  {
    templateKey: 'grade.published',
    name: 'Grade published',
    purpose: 'general',
    description: 'Sent when an instructor grades a written submission.',
    variables: [...COMMON_VARS, 'assessmentTitle', 'percentage', 'letterGrade', 'feedback'],
    subject: 'Your grade for {{assessmentTitle}}: {{letterGrade}}',
    bodyHtml: `<p>Hi {{name}},</p>
<p>Your submission for <b>{{assessmentTitle}}</b> has been graded: <b>{{percentage}}% ({{letterGrade}})</b>.</p>
<p>Feedback: {{feedback}}</p>
${btn('{{appUrl}}/grades', 'See my grades')}`,
  },
  {
    templateKey: 'lecture.scheduled',
    name: 'Lecture scheduled / changed',
    purpose: 'general',
    description: 'Sent to enrolled students when a session is scheduled, rescheduled or cancelled.',
    variables: [...COMMON_VARS, 'action', 'sessionTitle', 'courseTitle', 'when', 'duration'],
    subject: '{{action}}: {{sessionTitle}} ({{courseTitle}})',
    bodyHtml: `<p>Hi {{name}},</p>
<p><b>{{action}}</b> — {{sessionTitle}} in <b>{{courseTitle}}</b>.</p>
${table([row('When', '{{when}}'), row('Duration', '{{duration}}')])}
${btn('{{appUrl}}/schedule', 'Open my schedule')}`,
  },
  {
    templateKey: 'lecture.reminder',
    name: 'Lecture starting soon',
    purpose: 'general',
    description: 'Reminder 15 minutes before a scheduled session.',
    variables: [...COMMON_VARS, 'sessionTitle', 'courseTitle', 'minutes', 'meetingUrl'],
    subject: 'Starting in {{minutes}} min: {{sessionTitle}}',
    bodyHtml: `<p>Hi {{name}},</p>
<p><b>{{sessionTitle}}</b> in <b>{{courseTitle}}</b> starts in {{minutes}} minutes.</p>
${btn('{{meetingUrl}}', 'Join session')}`,
  },
  {
    templateKey: 'announcement',
    name: 'Announcement',
    purpose: 'general',
    description: 'Email copy of an Admin / instructor announcement (when “also email” is ticked).',
    variables: [...COMMON_VARS, 'title', 'message'],
    subject: '{{title}}',
    bodyHtml: `<p>Hi {{name}},</p>
<p style="white-space:pre-line">{{message}}</p>`,
  },
];

/** Branded wrapper applied around every template body. * @module services/emailTemplates
 */
const wrapLayout = ({ bodyHtml, appName, appUrl, year, preheader = '' }) => `<!doctype html>
<html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;background:#f4f6f8;font-family:Segoe UI,Helvetica,Arial,sans-serif;color:#1f2d3d">
<span style="display:none;opacity:0;height:0;overflow:hidden">${preheader}</span>
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="padding:24px 12px">
<tr><td align="center">
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:600px;background:#ffffff;border-radius:14px;overflow:hidden;border:1px solid #e3e8ee">
<tr><td style="background:#1f3a5f;padding:18px 28px;color:#ffffff;font-size:18px;font-weight:700">${appName}</td></tr>
<tr><td style="padding:28px;font-size:15px;line-height:1.6">${bodyHtml}</td></tr>
<tr><td style="padding:16px 28px;background:#f8fafc;color:#6b7785;font-size:12px;border-top:1px solid #e3e8ee">
© ${year} ${appName} · <a href="${appUrl}" style="color:#0f766e">${appUrl.replace(/^https?:\/\//, '')}</a><br>
You are receiving this email because you have an account on ${appName}.
</td></tr></table></td></tr></table></body></html>`;

module.exports = { DEFAULT_TEMPLATES, wrapLayout };
