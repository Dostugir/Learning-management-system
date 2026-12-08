/**
 * SmartLearn LMS - InstructorPayout model (instructor_payouts)
 */
const { BaseModel } = require('../config/mysqlModel');

class InstructorPayoutModel extends BaseModel {
  constructor() {
    super('instructor_payouts', {
      modelName: 'InstructorPayout',
      numericFields: ['amount'],
      relations: { instructor: 'User', processedBy: 'User' },
    });
  }
}

const InstructorPayout = new InstructorPayoutModel();
module.exports = InstructorPayout;
