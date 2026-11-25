/**
 * SmartLearn Academy - Enterprise Inquiry Model
 */

const { BaseModel } = require('../config/mysqlModel');

class EnterpriseInquiryModel extends BaseModel {
  constructor() {
    super('enterprise_inquiries', {
      modelName: 'EnterpriseInquiry',
      jsonFields: ['focusAreas'],
    });
  }
}

module.exports = new EnterpriseInquiryModel();
