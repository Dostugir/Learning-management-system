/**
 * ============================================================
 * SmartLearn LMS - Platform Settings Model (MySQL XAMPP)
 * ============================================================
 *
 * Stores dynamic ON/OFF feature & admin-approval switches in `platform_settings`.
 *
 * @module models/PlatformSetting
 */

const { BaseModel } = require('../config/mysqlModel');

class PlatformSettingModel extends BaseModel {
  constructor() {
    super('platform_settings', {
      modelName: 'PlatformSetting',
      booleanFields: [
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
        'shurjopayEnabled',
        'allowInstructorCoupons',
      ],
      numericFields: ['streamTokenMinutes', 'maxLoginAttempts', 'minPayoutAmount', 'shurjopayExchangeRate'],
      relations: {
        updatedBy: 'User',
      },
    });
  }
}

const PlatformSetting = new PlatformSettingModel();
module.exports = PlatformSetting;
