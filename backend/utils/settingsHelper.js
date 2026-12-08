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
  requireAdminPaymentApproval: true,
  allowStudentWithdrawals: true,
  requireTwoStepWithdrawalApproval: true,
};

const SETTING_KEYS = [
  'allowCourseCreation',
  'requireAdminCourseApproval',
  'allowModuleUpload',
  'allowPaymentReceive',
  'requireAdminPaymentApproval',
  'allowStudentWithdrawals',
  'requireTwoStepWithdrawalApproval',
];

/**
 * Return normalized singleton platform settings, auto-creating defaults if absent.
 */
const getPlatformSettings = async () => {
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
    normalized[key] = doc?.[key] === undefined ? DEFAULT_SETTINGS[key] : Boolean(doc[key]);
  }

  return normalized;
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
  DEFAULT_SETTINGS,
  SETTING_KEYS,
  getPlatformSettings,
  notifyAdmins,
};
