/**
 * SmartLearn LMS - MailAccount model (mail_accounts)
 */
const { BaseModel } = require('../config/mysqlModel');

class MailAccountModel extends BaseModel {
  constructor() {
    super('mail_accounts', {
      modelName: 'MailAccount',
      booleanFields: ['secure', 'isActive', 'isDefault'],
      numericFields: ['port', 'sentCount'],
      jsonFields: ['purposes'],
      relations: { createdBy: 'User' },
    });
  }
}

const MailAccount = new MailAccountModel();
module.exports = MailAccount;
