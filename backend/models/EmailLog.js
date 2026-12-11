/**
 * SmartLearn LMS - EmailLog model (email_logs)
 */
const { BaseModel } = require('../config/mysqlModel');

class EmailLogModel extends BaseModel {
  constructor() {
    super('email_logs', {
      modelName: 'EmailLog',
      relations: { user: 'User', mailAccount: 'MailAccount' },
    });
  }
}

const EmailLog = new EmailLogModel();
module.exports = EmailLog;
