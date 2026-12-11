/**
 * SmartLearn LMS - OtpCode model (otp_codes)
 */
const { BaseModel } = require('../config/mysqlModel');

class OtpCodeModel extends BaseModel {
  constructor() {
    super('otp_codes', {
      modelName: 'OtpCode',
      numericFields: ['attempts'],
      relations: { user: 'User' },
    });
  }
}

const OtpCode = new OtpCodeModel();
module.exports = OtpCode;
