/**
 * SmartLearn LMS - PendingSignup model (pending_signups)
 * Holds a sign-up (with the password already bcrypt-hashed) until the
 * email address is confirmed with a one-time code.
 */
const { BaseModel } = require('../config/mysqlModel');

class PendingSignupModel extends BaseModel {
  constructor() {
    super('pending_signups', {
      modelName: 'PendingSignup',
      jsonFields: ['payload'],
      numericFields: ['attempts', 'sendCount'],
    });
  }
}

const PendingSignup = new PendingSignupModel();
module.exports = PendingSignup;
