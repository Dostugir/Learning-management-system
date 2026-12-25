/**
 * ============================================================
 * SmartLearn LMS - Dynamic Platform Settings & Admin Alerts
 * ============================================================
 */

const PlatformSetting = require('../models/PlatformSetting');
const User = require('../models/User');
const { createNotification } = require('./helpers');

const DEFAULT_SETTINGS = {
  settingKey: 'global',
  allowCourseCreation: true,
  requireAdminCourseApproval: true,
  allowModuleUpload: true,
  allowPaymentReceive: true,
  requireAdminPaymentApproval: false,
  allowStudentWithdrawals: true,
  requireTwoStepWithdrawalApproval: true,
  allowRegistration: true,
  maintenanceMode: false,
  enableVideoProtection: true,
  enableVideoWatermark: true,
  pauseVideoOnTabSwitch: true,
  allowLectureScheduling: true,
  requireEmailVerification: true,
  allowInstructorCoupons: true,
  shurjopayEnabled: true,
  shurjopayMode: 'sandbox',
  shurjopayEndpoint: '',
  shurjopayUsername: '',
  shurjopayPassword: '',
  shurjopayPrefix: 'SP',
  shurjopayCurrency: 'BDT',
  shurjopayExchangeRate: 120,
  maintenanceMessage: '',
  streamTokenMinutes: 15,
  maxLoginAttempts: 5,
  minPayoutAmount: 10,
};

const SETTING_KEYS = [
  'allowCourseCreation',
  'requireAdminCourseApproval',
  'allowModuleUpload',
  'allowPaymentReceive',
  'requireAdminPaymentApproval',
  'allowStudentWithdrawals',
  'requireTwoStepWithdrawalApproval',
  'allowRegistration',
  'maintenanceMode',
  'enableVideoProtection',
  'enableVideoWatermark',
  'pauseVideoOnTabSwitch',
  'allowLectureScheduling',
  'requireEmailVerification',
  'allowInstructorCoupons',
  'shurjopayEnabled',
];

// Non-boolean admin settings with their validation bounds
const NUMERIC_SETTING_KEYS = {
  streamTokenMinutes: { min: 2, max: 240 },
  maxLoginAttempts: { min: 3, max: 20 },
  minPayoutAmount: { min: 0, max: 100000 },
  shurjopayExchangeRate: { min: 1, max: 500 },
};
const TEXT_SETTING_KEYS = [
  'maintenanceMessage',
  'shurjopayMode',
  'shurjopayEndpoint',
  'shurjopayUsername',
  'shurjopayPrefix',
  'shurjopayCurrency',
];

let settingsCache = null;
let settingsCacheAt = 0;
const SETTINGS_CACHE_MS = 15000;

const invalidateSettingsCache = () => {
  settingsCache = null;
  settingsCacheAt = 0;
};

/**
 * Return normalized singleton platform settings, auto-creating defaults if absent.
 */
const getPlatformSettings = async ({ fresh = false } = {}) => {
  if (!fresh && settingsCache && Date.now() - settingsCacheAt < SETTINGS_CACHE_MS) {
    return { ...settingsCache };
  }
  let doc = await PlatformSetting.findOne({ settingKey: 'global' });

  if (!doc) {
    try {
      doc = await PlatformSetting.create({ ...DEFAULT_SETTINGS });
    } catch (err) {
      // Handle rare concurrent first-boot creation race
      doc = await PlatformSetting.findOne({ settingKey: 'global' });
    }
  }

  const normalized = {
    _id: doc?._id,
    settingKey: 'global',
    updatedBy: doc?.updatedBy || null,
    updatedAt: doc?.updatedAt || new Date(),
  };

  for (const key of SETTING_KEYS) {
    normalized[key] = doc?.[key] === undefined || doc?.[key] === null ? DEFAULT_SETTINGS[key] : Boolean(doc[key]);
  }
  for (const key of Object.keys(NUMERIC_SETTING_KEYS)) {
    const v = Number(doc?.[key]);
    normalized[key] = Number.isFinite(v) && doc?.[key] !== null ? v : DEFAULT_SETTINGS[key];
  }
  for (const key of TEXT_SETTING_KEYS) {
    normalized[key] = doc?.[key] ? String(doc[key]) : DEFAULT_SETTINGS[key];
  }
  normalized.shurjopayPassword = doc?.shurjopayPassword ? String(doc.shurjopayPassword) : '';

  settingsCache = normalized;
  settingsCacheAt = Date.now();
  return { ...normalized };
};

/**
 * Send an in-app notification to all active admin accounts.
 */
const notifyAdmins = async (title, message, type = 'info', link = '/admin') => {
  try {
    const admins = await User.find({ role: 'admin', isActive: true });
    if (!admins || admins.length === 0) return [];

    const results = await Promise.all(
      admins.map((admin) => createNotification(admin._id, title, message, type, link))
    );
    return results.filter(Boolean);
  } catch (error) {
    console.error('Error notifying admins:', error.message);
    return [];
  }
};

module.exports = {
  SETTING_KEYS,
  NUMERIC_SETTING_KEYS,
  TEXT_SETTING_KEYS,
  invalidateSettingsCache,
  getPlatformSettings,
  notifyAdmins,
};
