/**
 * ============================================================
 * SmartLearn LMS - Auth Controller
 * ============================================================
 * 
 * Handles user authentication, registration, profile retrieval,
 * profile updates, and password changes.
 * 
 * @module controllers/authController
 */

const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const User = require('../models/User');
const PasswordResetToken = require('../models/PasswordResetToken');
const { getPlatformSettings } = require('../utils/settingsHelper');
const OtpCode = require('../models/OtpCode');
const PendingSignup = require('../models/PendingSignup');
const { sendTemplate, queueUserEmail } = require('../services/mailer');
const { recordAudit, clientIp } = require('../utils/audit');

const LOCK_MINUTES = 15;
const RESET_TOKEN_MINUTES = 30;
const hashToken = (raw) => crypto.createHash('sha256').update(String(raw)).digest('hex');

const SIGNUP_CODE_MINUTES = 15;
const SIGNUP_MAX_ATTEMPTS = 5;
const SIGNUP_RESEND_SECONDS = 60;
const SIGNUP_MAX_SENDS = 6;
const hashSignupCode = (email, code) =>
  crypto.createHash('sha256').update(`signup:${String(email).toLowerCase()}:${code}:${process.env.JWT_SECRET || ''}`).digest('hex');

/** Public user shape returned after sign-up / sign-in */
const authUser = (user) => ({
  id: user._id,
  firstName: user.firstName,
  lastName: user.lastName,
  email: user.email,
  phone: user.phone || '',
  role: user.role,
  avatar: user.avatar,
  bio: user.bio,
  emailVerified: Boolean(user.emailVerifiedAt),
  walletBalance: Number(user.walletBalance) || 0,
  rewardPoints: Math.max(0, Math.round(Number(user.rewardPoints) || 0)),
  lifetimeRewardPoints: Math.max(0, Math.round(Number(user.lifetimeRewardPoints) || 0)),
  rewardCreditBalance: Math.round((Number(user.rewardCreditBalance) || 0) * 100) / 100,
  canCreateCourse: user.canCreateCourse !== false,
  canUploadModule: user.canUploadModule !== false,
  canReceivePayment: user.canReceivePayment !== false,
});

/** Creates the account, sends the welcome email and returns the sign-in payload. */
const finishSignup = async (res, data, { verified }) => {
  const user = await User.create({
    firstName: data.firstName,
    lastName: data.lastName,
    email: data.email,
    password: data.password, // plain or bcrypt hash — the User save hook only hashes plain text
    role: data.role,
    phone: data.phone,
    bio: data.bio,
    termsAcceptedAt: new Date(),
    emailVerifiedAt: verified ? new Date() : null,
  });
  queueUserEmail('auth.welcome', user, { role: user.role });
  return res.status(201).json({
    success: true,
    message: verified ? 'Email verified — welcome to SmartLearn LMS!' : 'Registration successful! Welcome to SmartLearn LMS.',
    token: user.generateAuthToken(),
    user: authUser(user),
  });
};

const sendSignupCode = async (pending, code) =>
  sendTemplate('auth.verify_email', pending.email, {
    name: pending.payload?.firstName || 'there',
    otp: code,
    minutes: SIGNUP_CODE_MINUTES,
  });

/**
 * Register a new user. When the Admin requires email verification (default),
 * nothing is created yet: a 6-digit code is emailed and the sign-up waits in
 * pending_signups until POST /api/auth/register/verify.
 * @route POST /api/auth/register
 * @access Public
 */
const register = async (req, res) => {
  try {
    const { firstName, lastName, email, password, role, phone = '', expertise = '' } = req.body;

    if (!firstName || !lastName || !email || !password) {
      return res.status(400).json({
        success: false,
        message: 'Please provide all required fields: firstName, lastName, email, password.',
      });
    }

    const settings = await getPlatformSettings();
    if (!settings.allowRegistration) {
      return res.status(403).json({
        success: false,
        message: 'New registrations are currently closed by the Admin.',
      });
    }

    const normalizedEmail = String(email).toLowerCase().trim();
    const existingUser = await User.findOne({ email: normalizedEmail });
    if (existingUser) {
      return res.status(400).json({
        success: false,
        message: 'An account with this email address already exists.',
      });
    }

    // Self-registration may only create student or instructor accounts
    const allowedRole = role === 'instructor' ? 'instructor' : 'student';
    const data = {
      firstName: String(firstName).trim(),
      lastName: String(lastName).trim(),
      email: normalizedEmail,
      role: allowedRole,
      phone: String(phone || '').replace(/[\s-]/g, ''),
      bio: allowedRole === 'instructor' ? String(expertise || '').trim() : '',
    };

    if (!settings.requireEmailVerification) {
      return finishSignup(res, { ...data, password }, { verified: false });
    }

    // Keep only a bcrypt hash of the password while the code is pending
    const passwordHash = await bcrypt.hash(password, await bcrypt.genSalt(10));
    const code = String(crypto.randomInt(0, 1000000)).padStart(6, '0');
    const expiresAt = new Date(Date.now() + SIGNUP_CODE_MINUTES * 60000);

    let pending = await PendingSignup.findOne({ email: normalizedEmail });
    if (pending && pending.lastSentAt && Date.now() - new Date(pending.lastSentAt).getTime() < SIGNUP_RESEND_SECONDS * 1000) {
      const wait = Math.ceil((SIGNUP_RESEND_SECONDS * 1000 - (Date.now() - new Date(pending.lastSentAt).getTime())) / 1000);
      return res.status(429).json({
        success: false,
        verificationRequired: true,
        email: normalizedEmail,
        retryAfter: wait,
        message: `A code was just sent to this email. Please wait ${wait}s before requesting another.`,
      });
    }
    if (pending) {
      pending.payload = { ...data, passwordHash };
      pending.codeHash = hashSignupCode(normalizedEmail, code);
      pending.attempts = 0;
      pending.expiresAt = expiresAt;
      pending.lastSentAt = new Date();
      pending.sendCount = 1;
      pending.requestIp = clientIp(req);
      await pending.save();
    } else {
      pending = await PendingSignup.create({
        email: normalizedEmail,
        payload: { ...data, passwordHash },
        codeHash: hashSignupCode(normalizedEmail, code),
        attempts: 0,
        expiresAt,
        lastSentAt: new Date(),
        sendCount: 1,
        requestIp: clientIp(req),
      });
    }

    const mail = await sendSignupCode(pending, code);
    const body = {
      success: true,
      verificationRequired: true,
      email: normalizedEmail,
      expiresInMinutes: SIGNUP_CODE_MINUTES,
      resendAfterSeconds: SIGNUP_RESEND_SECONDS,
      message: `We sent a 6-digit code to ${normalizedEmail}. Enter it to create your account.`,
    };
    if (!mail.delivered) {
      if (process.env.NODE_ENV !== 'production') {
        return res.status(202).json({ ...body, devOtp: code, mailError: mail.reason });
      }
      return res.status(502).json({ success: false, message: 'We could not send the verification email. Please try again shortly.' });
    }
    return res.status(202).json(body);
  } catch (error) {
    console.error('Error in register controller:', error);
    res.status(500).json({
      success: false,
      message: error.message || 'Server error during registration.',
    });
  }
};

/**
 * Confirm the emailed code and create the account
 * @route POST /api/auth/register/verify  { email, otp }
 * @access Public
 */
const verifySignup = async (req, res) => {
  try {
    const email = String(req.body.email || '').toLowerCase().trim();
    const otp = String(req.body.otp || '').trim();
    const pending = await PendingSignup.findOne({ email });
    if (!pending) {
      return res.status(400).json({ success: false, message: 'No sign-up is waiting for this email. Please start again.' });
    }
    if (new Date(pending.expiresAt) < new Date()) {
      return res.status(400).json({ success: false, expired: true, message: 'This code has expired. Request a new one.' });
    }
    if (Number(pending.attempts) >= SIGNUP_MAX_ATTEMPTS) {
      return res.status(429).json({ success: false, message: 'Too many wrong codes. Request a new code.' });
    }
    const a = Buffer.from(pending.codeHash);
    const b = Buffer.from(hashSignupCode(email, otp));
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
      pending.attempts = Number(pending.attempts || 0) + 1;
      await pending.save();
      const left = Math.max(0, SIGNUP_MAX_ATTEMPTS - pending.attempts);
      return res.status(400).json({
        success: false,
        message: left ? `That code is incorrect. ${left} attempt(s) left.` : 'Too many wrong codes. Request a new code.',
      });
    }

    // Someone may have registered this email meanwhile
    if (await User.findOne({ email })) {
      await PendingSignup.findByIdAndDelete(pending._id);
      return res.status(400).json({ success: false, message: 'An account with this email address already exists.' });
    }

    const p = pending.payload || {};
    await PendingSignup.findByIdAndDelete(pending._id);
    return finishSignup(
      res,
      { firstName: p.firstName, lastName: p.lastName, email, password: p.passwordHash, role: p.role, phone: p.phone, bio: p.bio },
      { verified: true }
    );
  } catch (error) {
    console.error('Error in verifySignup:', error);
    res.status(500).json({ success: false, message: 'Could not verify the code.' });
  }
};

/**
 * Send a fresh code for a pending sign-up
 * @route POST /api/auth/register/resend  { email }
 * @access Public
 */
const resendSignupCode = async (req, res) => {
  try {
    const email = String(req.body.email || '').toLowerCase().trim();
    const pending = await PendingSignup.findOne({ email });
    if (!pending) {
      return res.status(400).json({ success: false, message: 'No sign-up is waiting for this email. Please start again.' });
    }
    const since = Date.now() - new Date(pending.lastSentAt || 0).getTime();
    if (since < SIGNUP_RESEND_SECONDS * 1000) {
      const wait = Math.ceil((SIGNUP_RESEND_SECONDS * 1000 - since) / 1000);
      return res.status(429).json({ success: false, retryAfter: wait, message: `Please wait ${wait}s before requesting another code.` });
    }
    if (Number(pending.sendCount || 0) >= SIGNUP_MAX_SENDS) {
      return res.status(429).json({ success: false, message: 'Too many codes sent. Please start the sign-up again later.' });
    }
    const code = String(crypto.randomInt(0, 1000000)).padStart(6, '0');
    pending.codeHash = hashSignupCode(email, code);
    pending.attempts = 0;
    pending.expiresAt = new Date(Date.now() + SIGNUP_CODE_MINUTES * 60000);
    pending.lastSentAt = new Date();
    pending.sendCount = Number(pending.sendCount || 0) + 1;
    await pending.save();
    const mail = await sendSignupCode(pending, code);
    const body = {
      success: true,
      resendAfterSeconds: SIGNUP_RESEND_SECONDS,
      expiresInMinutes: SIGNUP_CODE_MINUTES,
      message: `A new code was sent to ${email}.`,
    };
    if (!mail.delivered && process.env.NODE_ENV !== 'production') {
      return res.status(200).json({ ...body, devOtp: code, mailError: mail.reason });
    }
    if (!mail.delivered) {
      return res.status(502).json({ success: false, message: 'We could not send the verification email. Please try again shortly.' });
    }
    return res.status(200).json(body);
  } catch (error) {
    console.error('Error in resendSignupCode:', error);
    res.status(500).json({ success: false, message: 'Could not resend the code.' });
  }
};

/**
 * Login user
 * @route POST /api/auth/login
 * @access Public
 */
const login = async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({
        success: false,
        message: 'Please provide both email and password.',
      });
    }

    // Explicitly select password field since it is omitted by default in schema
    const normalizedEmail = String(email || '').trim().toLowerCase();
    const user = await User.findOne({ email: normalizedEmail }).select('+password');

    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password credentials.',
      });
    }

    if (!user.isActive) {
      return res.status(403).json({
        success: false,
        message: 'Your account has been deactivated. Please contact support.',
      });
    }

    // Temporary lockout after repeated failed attempts (brute-force protection)
    if (user.lockedUntil && new Date(user.lockedUntil) > new Date()) {
      const mins = Math.ceil((new Date(user.lockedUntil) - new Date()) / 60000);
      return res.status(423).json({
        success: false,
        message: `Too many failed attempts. Account locked for ${mins} more minute(s).`,
      });
    }

    const settings = await getPlatformSettings();
    if (settings.maintenanceMode && user.role !== 'admin') {
      return res.status(503).json({
        success: false,
        maintenance: true,
        message: settings.maintenanceMessage || 'SmartLearn is under scheduled maintenance. Please try again soon.',
      });
    }

    const isMatch = await user.comparePassword(password);
    if (!isMatch) {
      const attempts = Number(user.failedLoginAttempts || 0) + 1;
      user.failedLoginAttempts = attempts;
      const maxAttempts = settings.maxLoginAttempts || 5;
      if (attempts >= maxAttempts) {
        user.lockedUntil = new Date(Date.now() + LOCK_MINUTES * 60000);
        user.failedLoginAttempts = 0;
        await user.save();
        await recordAudit({ headers: req.headers, ip: req.ip, user }, 'auth.lockout', {
          entityType: 'user',
          entityId: user._id,
          summary: `${user.email} locked for ${LOCK_MINUTES} min after ${maxAttempts} failed logins`,
        });
        return res.status(423).json({
          success: false,
          message: `Too many failed attempts. Account locked for ${LOCK_MINUTES} minutes.`,
        });
      }
      await user.save();
      return res.status(401).json({
        success: false,
        message: `Invalid email or password credentials. ${maxAttempts - attempts} attempt(s) left.`,
      });
    }

    user.failedLoginAttempts = 0;
    user.lockedUntil = null;
    user.lastLoginAt = new Date();
    await user.save();

    const token = user.generateAuthToken();

    res.status(200).json({
      success: true,
      message: 'Logged in successfully.',
      token,
      user: {
        id: user._id,
        firstName: user.firstName,
        lastName: user.lastName,
        email: user.email,
        phone: user.phone || '',
        role: user.role,
        avatar: user.avatar,
        bio: user.bio,
        walletBalance: Number(user.walletBalance) || 0,
        rewardPoints: Math.max(0, Math.round(Number(user.rewardPoints) || 0)),
        lifetimeRewardPoints: Math.max(0, Math.round(Number(user.lifetimeRewardPoints) || 0)),
        rewardCreditBalance: Math.round((Number(user.rewardCreditBalance) || 0) * 100) / 100,
        canCreateCourse: user.canCreateCourse !== false,
        canUploadModule: user.canUploadModule !== false,
        canReceivePayment: user.canReceivePayment !== false,
      },
    });
  } catch (error) {
    console.error('Error in login controller:', error);
    res.status(500).json({
      success: false,
      message: error.message || 'Server error during login.',
    });
  }
};

/**
 * Get current user profile
 * @route GET /api/auth/me
 * @access Private (authenticated users)
 */
const getMe = async (req, res) => {
  try {
    const user = await User.findById(req.user._id);
    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User profile not found.',
      });
    }

    res.status(200).json({
      success: true,
      user: {
        id: user._id,
        firstName: user.firstName,
        lastName: user.lastName,
        email: user.email,
        phone: user.phone || '',
        role: user.role,
        avatar: user.avatar,
        bio: user.bio,
        walletBalance: Number(user.walletBalance) || 0,
        rewardPoints: Math.max(0, Math.round(Number(user.rewardPoints) || 0)),
        lifetimeRewardPoints: Math.max(0, Math.round(Number(user.lifetimeRewardPoints) || 0)),
        rewardCreditBalance: Math.round((Number(user.rewardCreditBalance) || 0) * 100) / 100,
        canCreateCourse: user.canCreateCourse !== false,
        canUploadModule: user.canUploadModule !== false,
        canReceivePayment: user.canReceivePayment !== false,
        createdAt: user.createdAt,
      },
    });
  } catch (error) {
    console.error('Error in getMe controller:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to retrieve user profile.',
    });
  }
};

/**
 * Update user profile
 * @route PUT /api/auth/profile
 * @access Private
 */
const updateProfile = async (req, res) => {
  try {
    const { firstName, lastName, bio, avatar } = req.body;

    const user = await User.findById(req.user._id);
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found.' });
    }

    if (firstName) user.firstName = firstName;
    if (lastName) user.lastName = lastName;
    if (bio !== undefined) user.bio = bio;
    if (avatar !== undefined) user.avatar = avatar;

    await user.save();

    res.status(200).json({
      success: true,
      message: 'Profile updated successfully.',
      user: {
        id: user._id,
        firstName: user.firstName,
        lastName: user.lastName,
        email: user.email,
        phone: user.phone || '',
        role: user.role,
        avatar: user.avatar,
        bio: user.bio,
        walletBalance: Number(user.walletBalance) || 0,
        rewardPoints: Math.max(0, Math.round(Number(user.rewardPoints) || 0)),
        lifetimeRewardPoints: Math.max(0, Math.round(Number(user.lifetimeRewardPoints) || 0)),
        rewardCreditBalance: Math.round((Number(user.rewardCreditBalance) || 0) * 100) / 100,
        canCreateCourse: user.canCreateCourse !== false,
        canUploadModule: user.canUploadModule !== false,
        canReceivePayment: user.canReceivePayment !== false,
      },
    });
  } catch (error) {
    console.error('Error in updateProfile controller:', error);
    res.status(500).json({
      success: false,
      message: error.message || 'Failed to update profile.',
    });
  }
};

/**
 * Change user password
 * @route PUT /api/auth/change-password
 * @access Private
 */
const changePassword = async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body;

    if (!currentPassword || !newPassword) {
      return res.status(400).json({
        success: false,
        message: 'Please provide both current and new passwords.',
      });
    }

    const user = await User.findById(req.user._id).select('+password');
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found.' });
    }

    const isMatch = await user.comparePassword(currentPassword);
    if (!isMatch) {
      return res.status(400).json({
        success: false,
        message: 'Current password does not match records.',
      });
    }

    user.password = newPassword;
    await user.save(); // Triggers pre-save bcrypt hash
    queueUserEmail('auth.password_changed', user, { when: new Date().toUTCString(), ip: clientIp(req) || 'unknown' });

    res.status(200).json({
      success: true,
      message: 'Password changed successfully. Please keep your credentials secure.',
    });
  } catch (error) {
    console.error('Error in changePassword controller:', error);
    res.status(500).json({
      success: false,
      message: error.message || 'Failed to change password.',
    });
  }
};

const OTP_MINUTES = 10;
const OTP_MAX_ATTEMPTS = 5;
const OTP_RESEND_SECONDS = 60;
const hashOtp = (userId, code) => crypto.createHash('sha256').update(`${userId}:${code}:${process.env.JWT_SECRET || ''}`).digest('hex');

/**
 * Step 1 — email a 6-digit one-time code
 * @route POST /api/auth/forgot-password  { email }
 * @access Public
 * Always answers 200 so the endpoint cannot be used to discover accounts.
 */
const forgotPassword = async (req, res) => {
  try {
    const email = String(req.body.email || '').toLowerCase().trim();
    const generic = {
      success: true,
      otpSent: true,
      expiresInMinutes: OTP_MINUTES,
      resendAfterSeconds: OTP_RESEND_SECONDS,
      message: 'If an account exists for that email, a 6-digit code has been sent to it.',
    };
    const user = email ? await User.findOne({ email }) : null;
    if (!user || !user.isActive) {
      return res.status(200).json(generic);
    }

    const open = await OtpCode.find({ user: user._id, purpose: 'password_reset', usedAt: null });
    const newest = open.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))[0];
    if (newest && Date.now() - new Date(newest.createdAt).getTime() < OTP_RESEND_SECONDS * 1000) {
      const wait = Math.ceil((OTP_RESEND_SECONDS * 1000 - (Date.now() - new Date(newest.createdAt).getTime())) / 1000);
      return res.status(429).json({ success: false, message: `Please wait ${wait}s before requesting another code.`, retryAfter: wait });
    }
    // Only the newest code is valid
    await Promise.all(
      open.map((o) => {
        o.usedAt = new Date();
        return o.save();
      })
    );

    const code = String(crypto.randomInt(0, 1000000)).padStart(6, '0');
    await OtpCode.create({
      user: user._id,
      email: user.email,
      purpose: 'password_reset',
      codeHash: hashOtp(user._id, code),
      attempts: 0,
      expiresAt: new Date(Date.now() + OTP_MINUTES * 60000),
      requestIp: clientIp(req),
    });

    const mail = await sendTemplate(
      'auth.otp',
      user.email,
      { name: user.firstName, otp: code, minutes: OTP_MINUTES },
      { userId: user._id }
    );

    // Local development without a working mailbox: show the code so the flow can be tested
    if (!mail.delivered && process.env.NODE_ENV !== 'production') {
      return res.status(200).json({ ...generic, devOtp: code, mailError: mail.reason });
    }
    return res.status(200).json(generic);
  } catch (error) {
    console.error('Error in forgotPassword:', error);
    res.status(500).json({ success: false, message: 'Could not start password reset.' });
  }
};

/**
 * Step 2 — verify the code; returns a short-lived reset token
 * @route POST /api/auth/verify-reset-otp  { email, otp }
 * @access Public
 */
const verifyResetOtp = async (req, res) => {
  try {
    const email = String(req.body.email || '').toLowerCase().trim();
    const otp = String(req.body.otp || '').trim();
    const invalid = { success: false, message: 'The code is incorrect or has expired.' };
    const user = email ? await User.findOne({ email }) : null;
    if (!user) return res.status(400).json(invalid);

    const open = await OtpCode.find({ user: user._id, purpose: 'password_reset', usedAt: null });
    const record = open.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))[0];
    if (!record || new Date(record.expiresAt) < new Date()) return res.status(400).json(invalid);
    if (Number(record.attempts) >= OTP_MAX_ATTEMPTS) {
      return res.status(429).json({ success: false, message: 'Too many wrong codes. Request a new code.' });
    }

    const a = Buffer.from(record.codeHash);
    const b = Buffer.from(hashOtp(user._id, otp));
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
      record.attempts = Number(record.attempts || 0) + 1;
      if (record.attempts >= OTP_MAX_ATTEMPTS) record.usedAt = new Date();
      await record.save();
      const left = Math.max(0, OTP_MAX_ATTEMPTS - record.attempts);
      return res.status(400).json({
        success: false,
        message: left ? `The code is incorrect. ${left} attempt(s) left.` : 'Too many wrong codes. Request a new code.',
      });
    }

    record.usedAt = new Date();
    await record.save();

    const rawToken = crypto.randomBytes(32).toString('hex');
    await PasswordResetToken.create({
      user: user._id,
      tokenHash: hashToken(rawToken),
      expiresAt: new Date(Date.now() + 15 * 60000),
      requestIp: clientIp(req),
    });
    res.status(200).json({ success: true, resetToken: rawToken, message: 'Code verified. Choose a new password.' });
  } catch (error) {
    console.error('Error in verifyResetOtp:', error);
    res.status(500).json({ success: false, message: 'Could not verify the code.' });
  }
};

/**
 * Set a new password with a reset token
 * @route POST /api/auth/reset-password/:token
 * @access Public
 */
const resetPassword = async (req, res) => {
  try {
    const { password } = req.body;
    const record = await PasswordResetToken.findOne({ tokenHash: hashToken(req.params.token) });
    if (!record || record.usedAt || new Date(record.expiresAt) < new Date()) {
      return res.status(400).json({ success: false, message: 'This reset link is invalid or has expired.' });
    }
    const user = await User.findById(record.user).select('+password');
    if (!user) {
      return res.status(400).json({ success: false, message: 'This reset link is invalid or has expired.' });
    }
    user.password = password;
    user.failedLoginAttempts = 0;
    user.lockedUntil = null;
    await user.save();
    record.usedAt = new Date();
    await record.save();
    queueUserEmail('auth.password_changed', user, { when: new Date().toUTCString(), ip: clientIp(req) || 'unknown' });
    await recordAudit({ headers: req.headers, ip: req.ip, user }, 'auth.password_reset', {
      entityType: 'user',
      entityId: user._id,
      summary: `Password reset (email OTP) for ${user.email}`,
    });
    res.status(200).json({ success: true, message: 'Password updated. You can now sign in.' });
  } catch (error) {
    console.error('Error in resetPassword:', error);
    res.status(500).json({ success: false, message: 'Could not reset password.' });
  }
};

module.exports = {
  verifySignup,
  resendSignupCode,
  verifyResetOtp,
  forgotPassword,
  resetPassword,
  register,
  login,
  getMe,
  updateProfile,
  changePassword,
};
