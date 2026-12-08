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
const User = require('../models/User');
const PasswordResetToken = require('../models/PasswordResetToken');
const { getPlatformSettings } = require('../utils/settingsHelper');
const { sendMail, isMailConfigured } = require('../utils/mailer');
const { recordAudit, clientIp } = require('../utils/audit');

const LOCK_MINUTES = 15;
const RESET_TOKEN_MINUTES = 30;
const hashToken = (raw) => crypto.createHash('sha256').update(String(raw)).digest('hex');

/**
 * Register a new user
 * @route POST /api/auth/register
 * @access Public
 */
const register = async (req, res) => {
  try {
    const { firstName, lastName, email, password, role } = req.body;

    if (!firstName || !lastName || !email || !password) {
      return res.status(400).json({
        success: false,
        message: 'Please provide all required fields: firstName, lastName, email, password.',
      });
    }

    // Check if user already exists
    const settings = await getPlatformSettings();
    if (!settings.allowRegistration) {
      return res.status(403).json({
        success: false,
        message: 'New registrations are currently closed by the Admin.',
      });
    }

    const existingUser = await User.findOne({ email: email.toLowerCase() });
    if (existingUser) {
      return res.status(400).json({
        success: false,
        message: 'An account with this email address already exists.',
      });
    }

    // Create user (role can be 'student' or 'instructor' during self-registration, 'admin' cannot be self-registered)
    const allowedRole = role === 'instructor' ? 'instructor' : 'student';

    const user = await User.create({
      firstName,
      lastName,
      email: email.toLowerCase(),
      password,
      role: allowedRole,
    });

    // Generate JWT token using model instance method
    const token = user.generateAuthToken();

    res.status(201).json({
      success: true,
      message: 'Registration successful! Welcome to SmartLearn LMS.',
      token,
      user: {
        id: user._id,
        firstName: user.firstName,
        lastName: user.lastName,
        email: user.email,
        role: user.role,
        avatar: user.avatar,
        bio: user.bio,
        walletBalance: Number(user.walletBalance) || 0,
        canCreateCourse: user.canCreateCourse !== false,
        canUploadModule: user.canUploadModule !== false,
        canReceivePayment: user.canReceivePayment !== false,
      },
    });
  } catch (error) {
    console.error('Error in register controller:', error);
    res.status(500).json({
      success: false,
      message: error.message || 'Server error during registration.',
    });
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
    const user = await User.findOne({ email: email.toLowerCase() }).select('+password');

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
        role: user.role,
        avatar: user.avatar,
        bio: user.bio,
        walletBalance: Number(user.walletBalance) || 0,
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
        role: user.role,
        avatar: user.avatar,
        bio: user.bio,
        walletBalance: Number(user.walletBalance) || 0,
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
        role: user.role,
        avatar: user.avatar,
        bio: user.bio,
        walletBalance: Number(user.walletBalance) || 0,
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

/**
 * Request a password reset link
 * @route POST /api/auth/forgot-password
 * @access Public
 * Always answers 200 so the endpoint cannot be used to discover accounts.
 */
const forgotPassword = async (req, res) => {
  try {
    const email = String(req.body.email || '').toLowerCase().trim();
    const generic = {
      success: true,
      message: 'If an account exists for that email, a password reset link has been sent.',
    };
    const user = email ? await User.findOne({ email }) : null;
    if (!user || !user.isActive) {
      return res.status(200).json(generic);
    }

    // Invalidate older unused tokens for this user
    const older = await PasswordResetToken.find({ user: user._id, usedAt: null });
    await Promise.all(
      older.map((t) => {
        t.usedAt = new Date();
        return t.save();
      })
    );

    const rawToken = crypto.randomBytes(32).toString('hex');
    await PasswordResetToken.create({
      user: user._id,
      tokenHash: hashToken(rawToken),
      expiresAt: new Date(Date.now() + RESET_TOKEN_MINUTES * 60000),
      requestIp: clientIp(req),
    });

    const clientUrl = process.env.CLIENT_URL || 'http://localhost:5173';
    const resetUrl = `${clientUrl}/reset-password/${rawToken}`;
    await sendMail({
      to: user.email,
      subject: 'Reset your SmartLearn password',
      text: `Hi ${user.firstName},\n\nUse this link within ${RESET_TOKEN_MINUTES} minutes to set a new password:\n${resetUrl}\n\nIf you did not request this, ignore this email.`,
      html: `<p>Hi ${user.firstName},</p><p>Use the button below within ${RESET_TOKEN_MINUTES} minutes to set a new password.</p><p><a href="${resetUrl}" style="background:#0f766e;color:#fff;padding:10px 18px;border-radius:6px;text-decoration:none">Reset password</a></p><p>If you did not request this, you can ignore this email.</p>`,
    });

    // In local development without SMTP, hand the link back so the flow can be tested.
    if (process.env.NODE_ENV !== 'production' && !isMailConfigured()) {
      return res.status(200).json({ ...generic, devResetUrl: resetUrl });
    }
    return res.status(200).json(generic);
  } catch (error) {
    console.error('Error in forgotPassword:', error);
    res.status(500).json({ success: false, message: 'Could not start password reset.' });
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
    await recordAudit({ headers: req.headers, ip: req.ip, user }, 'auth.password_reset', {
      entityType: 'user',
      entityId: user._id,
      summary: `Password reset via email link for ${user.email}`,
    });
    res.status(200).json({ success: true, message: 'Password updated. You can now sign in.' });
  } catch (error) {
    console.error('Error in resetPassword:', error);
    res.status(500).json({ success: false, message: 'Could not reset password.' });
  }
};

module.exports = {
  forgotPassword,
  resetPassword,
  register,
  login,
  getMe,
  updateProfile,
  changePassword,
};
