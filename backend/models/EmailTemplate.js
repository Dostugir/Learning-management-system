/**
 * SmartLearn LMS - EmailTemplate model (email_templates)
 */
const { BaseModel } = require('../config/mysqlModel');

class EmailTemplateModel extends BaseModel {
  constructor() {
    super('email_templates', {
      modelName: 'EmailTemplate',
      booleanFields: ['isEnabled'],
      jsonFields: ['variables'],
      relations: { mailAccount: 'MailAccount', updatedBy: 'User' },
    });
  }
}

const EmailTemplate = new EmailTemplateModel();
module.exports = EmailTemplate;
