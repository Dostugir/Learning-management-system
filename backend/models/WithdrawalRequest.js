/**
 * ============================================================
 * SmartLearn LMS - Withdrawal Request Model (MySQL XAMPP)
 * ============================================================
 *
 * Tracks two-step course withdrawal & refund workflow:
 * pending_instructor -> pending_admin -> approved (refunded to student wallet).
 *
 * @module models/WithdrawalRequest
 */

const { BaseModel } = require('../config/mysqlModel');

class WithdrawalRequestModel extends BaseModel {
  constructor() {
    super('withdrawal_requests', {
      modelName: 'WithdrawalRequest',
      booleanFields: ['instructorReturnedToAdmin', 'adminReturnedToStudent'],
      numericFields: ['refundAmount', 'instructorReturnedAmount'],
      relations: {
        student: 'User',
        course: 'Course',
        instructor: 'User',
        enrollment: 'Enrollment',
        orderId: 'Order',
        instructorDecidedBy: 'User',
        adminDecidedBy: 'User',
      },
    });
  }
}

const WithdrawalRequest = new WithdrawalRequestModel();
module.exports = WithdrawalRequest;
