/**
 * ============================================================
 * SmartLearn LMS - Request Validation Rules (express-validator)
 * ============================================================
 *
 * Defines normalized field validation chains and shared error formatting
 * for authentication, Mail Center accounts, lecture scheduling, payouts,
 * and platform announcements.
 *
 * @module middleware/validate
 */
const { body, param, validationResult } = require('express-validator');

/** Collect validation failures and return the first readable error message. */
const handleValidation = (req, res, next) => {
  const result = validationResult(req);
  if (result.isEmpty()) return next();
  const errors = result.array().map((e) => ({ field: e.path, message: e.msg }));
  return res.status(400).json({ success: false, message: errors[0].message, errors });
};

/** Shared password strength policy: 8–128 chars with at least one letter and digit. */
const strongPassword = (field = 'password') =>
  body(field)
    .isString()
    .isLength({ min: 8, max: 128 })
    .withMessage('Password must be 8–128 characters.')
    .matches(/[A-Za-z]/)
    .withMessage('Password must contain at least one letter.')
    .matches(/\d/)
    .withMessage('Password must contain at least one number.');

const rules = {
  /* ── Authentication & OTP Verification ─────────────────────── */
  register: [
    body('firstName').trim().isLength({ min: 1, max: 100 }).withMessage('First name is required.'),
    body('lastName').trim().isLength({ min: 1, max: 100 }).withMessage('Last name is required.'),
    body('email').trim().isEmail().withMessage('A valid email address is required.').normalizeEmail({ gmail_remove_dots: false, gmail_remove_subaddress: false, outlookdotcom_remove_subaddress: false, yahoo_remove_subaddress: false, icloud_remove_subaddress: false }),
    strongPassword(),
    body('role').optional().isIn(['student', 'instructor']).withMessage('Role must be student or instructor.'),
    body('phone')
      .optional({ checkFalsy: true })
      .trim()
      .customSanitizer((v) => String(v).replace(/[\s-]/g, ''))
      .matches(/^(\+?880|0)1[3-9]\d{8}$/)
      .withMessage('Enter a valid Bangladesh mobile number, e.g. 01712345678.'),
    body('expertise').optional({ checkFalsy: true }).trim().isLength({ max: 200 }).withMessage('Area of expertise can be up to 200 characters.'),
    body('acceptTerms').custom((v) => v === true || v === 'true').withMessage('Please accept the Terms of Use and Privacy Policy.'),
    handleValidation,
  ],
  login: [
    body('email').trim().isEmail().withMessage('A valid email address is required.').normalizeEmail({ gmail_remove_dots: false, gmail_remove_subaddress: false, outlookdotcom_remove_subaddress: false, yahoo_remove_subaddress: false, icloud_remove_subaddress: false }),
    body('password').isString().isLength({ min: 1, max: 128 }).withMessage('Password is required.'),
    handleValidation,
  ],
  forgotPassword: [
    body('email').trim().isEmail().withMessage('A valid email address is required.').normalizeEmail({ gmail_remove_dots: false, gmail_remove_subaddress: false, outlookdotcom_remove_subaddress: false, yahoo_remove_subaddress: false, icloud_remove_subaddress: false }),
    handleValidation,
  ],
  verifyOtp: [
    body('email').trim().isEmail().withMessage('A valid email address is required.').normalizeEmail({ gmail_remove_dots: false, gmail_remove_subaddress: false, outlookdotcom_remove_subaddress: false, yahoo_remove_subaddress: false, icloud_remove_subaddress: false }),
    body('otp').trim().matches(/^\d{6}$/).withMessage('Enter the 6-digit code from your email.'),
    handleValidation,
  ],
  /* ── Admin Email Center Mailboxes ────────────────────────── */
  mailAccount: [
    body('name').trim().isLength({ min: 2, max: 120 }).withMessage('Give the account a name.'),
    body('host').trim().isLength({ min: 3, max: 190 }).withMessage('SMTP host is required.'),
    body('port').isInt({ min: 1, max: 65535 }).withMessage('SMTP port must be a number.'),
    body('username').trim().isEmail().withMessage('Username must be the sender email address.'),
    body('fromEmail').optional({ checkFalsy: true }).trim().isEmail().withMessage('From email must be valid.'),
    body('replyTo').optional({ checkFalsy: true }).trim().isEmail().withMessage('Reply-to must be valid.'),
    body('purposes').isArray({ min: 1 }).withMessage('Choose at least one purpose.'),
    body('purposes.*').isIn(['security', 'billing', 'general']),
    handleValidation,
  ],
  resetPassword: [
    param('token').isHexadecimal().isLength({ min: 64, max: 64 }).withMessage('Invalid reset link.'),
    strongPassword(),
    handleValidation,
  ],
  changePassword: [
    body('currentPassword').isString().isLength({ min: 1 }).withMessage('Current password is required.'),
    strongPassword('newPassword'),
    handleValidation,
  ],
  /* ── Lecture Scheduling & Instructor Payouts ─────────────── */
  lectureSession: [
    body('courseId').optional().isString().isLength({ min: 10, max: 36 }),
    body('title').trim().isLength({ min: 3, max: 255 }).withMessage('Session title must be 3–255 characters.'),
    body('startAt').isISO8601().withMessage('Start time must be a valid date/time.'),
    body('durationMinutes').optional().isInt({ min: 10, max: 480 }).withMessage('Duration must be 10–480 minutes.'),
    body('sessionType').optional().isIn(['live', 'premiere', 'office_hours']),
    body('platform')
      .optional({ checkFalsy: true })
      .isIn(['zoom', 'google_meet', 'teams', 'jitsi', 'in_person', 'other'])
      .withMessage('Invalid delivery platform.'),
    body('meetingUrl')
      .optional({ checkFalsy: true })
      .isURL({ protocols: ['http', 'https'], require_protocol: true })
      .withMessage('Meeting link must be a full http(s) URL.'),
    body('meetingPasscode')
      .optional({ checkFalsy: true })
      .trim()
      .isLength({ max: 80 })
      .withMessage('Meeting passcode can be up to 80 characters.'),
    body('roomLocation')
      .optional({ checkFalsy: true })
      .trim()
      .isLength({ max: 160 })
      .withMessage('Room location can be up to 160 characters.'),
    body('agendaTopics')
      .optional({ checkFalsy: true })
      .trim()
      .isLength({ max: 4000 })
      .withMessage('Agenda / topics can be up to 4000 characters.'),
    body('materialsUrl')
      .optional({ checkFalsy: true })
      .isURL({ protocols: ['http', 'https'], require_protocol: true })
      .withMessage('Materials link must be a full http(s) URL.'),
    body('recordingUrl')
      .optional({ checkFalsy: true })
      .isURL({ protocols: ['http', 'https'], require_protocol: true })
      .withMessage('Recording link must be a full http(s) URL.'),
    body('timezone')
      .optional({ checkFalsy: true })
      .trim()
      .isLength({ max: 60 })
      .withMessage('Timezone can be up to 60 characters.'),
    body('reminderMinutes')
      .optional()
      .isInt({ min: 5, max: 180 })
      .withMessage('Reminder lead time must be 5–180 minutes.'),
    body('isMandatory')
      .optional()
      .isBoolean()
      .withMessage('isMandatory must be true or false.'),
    body('maxAttendees')
      .optional()
      .isInt({ min: 0, max: 5000 })
      .withMessage('Max attendees must be 0–5000.'),
    body('repeatWeeks').optional().isInt({ min: 1, max: 16 }).withMessage('Repeat must be 1–16 weeks.'),
    handleValidation,
  ],
  payoutRequest: [
    body('amount').isFloat({ gt: 0, max: 1000000 }).withMessage('Enter a valid payout amount.'),
    body('method').isIn(['bkash', 'nagad', 'bank']).withMessage('Choose bKash, Nagad or bank transfer.'),
    body('accountRef').trim().isLength({ min: 5, max: 120 }).withMessage('Account number / reference is required.'),
    handleValidation,
  ],
  /* ── Platform & Course Announcements ─────────────────────── */
  announcement: [
    body('title').trim().isLength({ min: 3, max: 255 }).withMessage('Title must be 3–255 characters.'),
    body('message').trim().isLength({ min: 3, max: 4000 }).withMessage('Message must be 3–4000 characters.'),
    body('audience').optional().isIn(['all', 'student', 'instructor', 'admin', 'course']),
    body('priority').optional().isIn(['info', 'success', 'warning', 'error']),
    handleValidation,
  ],
};

module.exports = { rules };
