/**
 * SmartLearn LMS - PasswordResetToken model (password_reset_tokens)
 */
const { BaseModel } = require('../config/mysqlModel');

class PasswordResetTokenModel extends BaseModel {
  constructor() {
    super('password_reset_tokens', {
      modelName: 'PasswordResetToken',
      relations: { user: 'User' },
    });
  }
}

const PasswordResetToken = new PasswordResetTokenModel();
module.exports = PasswordResetToken;
