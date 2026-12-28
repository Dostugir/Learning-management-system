/**
 * ============================================================
 * SmartLearn LMS - User Model (MySQL XAMPP)
 * ============================================================
 *
 * Represents users across all roles (Student, Instructor, Admin)
 * stored in the `users` table in MySQL / MariaDB.
 *
 * @module models/User
 */

const { BaseModel } = require('../config/mysqlModel');

class UserModel extends BaseModel {
  constructor() {
    super('users', {
      modelName: 'User',
      booleanFields: ['isActive', 'canCreateCourse', 'canUploadModule', 'canReceivePayment'],
      numericFields: [
        'walletBalance',
        'rewardPoints',
        'lifetimeRewardPoints',
        'rewardCreditBalance',
        'failedLoginAttempts',
      ],
    });
  }
}

const User = new UserModel();
module.exports = User;
