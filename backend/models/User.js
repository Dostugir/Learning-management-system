/**
 * ============================================================
 * SmartLearn LMS - User Model
 * ============================================================
 * 
 * Defines the User schema for authentication, authorization,
 * and profile management. Supports three roles: student,
 * instructor, and admin.
 * 
 * Features:
 * - Password hashing via bcryptjs (pre-save hook)
 * - Password comparison instance method
 * - JWT token generation instance method
 * - Email uniqueness enforcement
 * 
 * @module models/User
 */

const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');

/**
 * @typedef {Object} UserDocument
 * @property {string} firstName - User's first name
 * @property {string} lastName - User's last name
 * @property {string} email - User's unique email address
 * @property {string} password - Hashed password (excluded from queries by default)
 * @property {string} role - User role: 'student', 'instructor', or 'admin'
 * @property {string} avatar - URL/path to the user's avatar image
 * @property {string} bio - Short biography or description
 * @property {boolean} isActive - Whether the account is active
 * @property {Date} createdAt - Account creation timestamp
 */
const userSchema = new mongoose.Schema(
  {
    /** User's first name — required, trimmed, max 50 chars */
    firstName: {
      type: String,
      required: [true, 'First name is required'],
      trim: true,
      maxlength: [50, 'First name cannot exceed 50 characters'],
    },

    /** User's last name — required, trimmed, max 50 chars */
    lastName: {
      type: String,
      required: [true, 'Last name is required'],
      trim: true,
      maxlength: [50, 'Last name cannot exceed 50 characters'],
    },

    /**
     * User's email address — must be unique and valid format.
     * Stored in lowercase for consistent lookups.
     */
    email: {
      type: String,
      required: [true, 'Email is required'],
      unique: true,
      lowercase: true,
      trim: true,
      match: [
        /^\w+([.-]?\w+)*@\w+([.-]?\w+)*(\.\w{2,3})+$/,
        'Please provide a valid email address',
      ],
    },

    /**
     * User's password — required, minimum 6 characters.
     * The `select: false` option excludes it from query
     * results by default for security.
     */
    password: {
      type: String,
      required: [true, 'Password is required'],
      minlength: [6, 'Password must be at least 6 characters'],
      select: false,
    },

    /**
     * User role determining access level.
     * - student: Can enroll in courses, submit assessments
     * - instructor: Can create/manage courses and grade
     * - admin: Full system access
     */
    role: {
      type: String,
      enum: {
        values: ['student', 'instructor', 'admin'],
        message: 'Role must be student, instructor, or admin',
      },
      default: 'student',
    },

    /** URL or file path to the user's profile avatar */
    avatar: {
      type: String,
      default: '',
    },

    /** Short biography displayed on the user's profile */
    bio: {
      type: String,
      maxlength: [500, 'Bio cannot exceed 500 characters'],
      default: '',
    },

    /**
     * Account activation status.
     * Admins can deactivate accounts to deny access.
     */
    isActive: {
      type: Boolean,
      default: true,
    },
  },
  {
    /**
     * Enable automatic `createdAt` and `updatedAt` timestamps.
     * Mongoose adds these fields to every document automatically.
     */
    timestamps: true,
  }
);

/* -------------------------------------------------------
 * PRE-SAVE HOOK: Hash Password
 * 
 * Before saving a user document, this hook checks if the
 * password field has been modified. If so, it hashes the
 * plain-text password using bcryptjs with a salt round of 12.
 * 
 * This ensures passwords are never stored in plain text.
 * ------------------------------------------------------- */
userSchema.pre('save', async function (next) {
  // Only hash the password if it has been modified (or is new)
  if (!this.isModified('password')) {
    return next();
  }

  try {
    // Generate a salt with 12 rounds (good balance of security & speed)
    const salt = await bcrypt.genSalt(12);

    // Hash the password with the generated salt
    this.password = await bcrypt.hash(this.password, salt);

    next();
  } catch (error) {
    next(error);
  }
});

/* -------------------------------------------------------
 * INSTANCE METHOD: comparePassword
 * 
 * Compares a plain-text candidate password against the
 * stored hashed password using bcrypt's compare function.
 * 
 * @param {string} candidatePassword - The plain-text password to verify
 * @returns {Promise<boolean>} True if passwords match, false otherwise
 * 
 * @example
 *   const isMatch = await user.comparePassword('myPassword123');
 * ------------------------------------------------------- */
userSchema.methods.comparePassword = async function (candidatePassword) {
  return bcrypt.compare(candidatePassword, this.password);
};

/* -------------------------------------------------------
 * INSTANCE METHOD: generateAuthToken
 * 
 * Creates a signed JWT containing the user's ID and role.
 * The token expiration is configured via the JWT_EXPIRES_IN
 * environment variable (e.g., '7d' for 7 days).
 * 
 * @returns {string} Signed JWT token string
 * 
 * @example
 *   const token = user.generateAuthToken();
 *   // => "eyJhbGciOiJIUzI1NiIs..."
 * ------------------------------------------------------- */
userSchema.methods.generateAuthToken = function () {
  return jwt.sign(
    {
      id: this._id,
      role: this.role,
    },
    process.env.JWT_SECRET,
    {
      expiresIn: process.env.JWT_EXPIRES_IN || '7d',
    }
  );
};

/* -------------------------------------------------------
 * VIRTUAL: fullName
 * 
 * Provides a computed `fullName` property that concatenates
 * firstName and lastName. Not stored in the database.
 * 
 * @example
 *   user.fullName; // => "John Doe"
 * ------------------------------------------------------- */
userSchema.virtual('fullName').get(function () {
  return `${this.firstName} ${this.lastName}`;
});

// Ensure virtuals are included when converting to JSON/Object
userSchema.set('toJSON', { virtuals: true });
userSchema.set('toObject', { virtuals: true });

/**
 * User model compiled from the userSchema.
 * @type {import('mongoose').Model}
 */
const User = mongoose.model('User', userSchema);

module.exports = User;
