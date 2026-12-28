/**
 * ============================================================
 * SmartLearn LMS - Reward Transaction Ledger Model (MySQL XAMPP)
 * ============================================================
 *
 * Append-only audit ledger of every reward point and course-only
 * credit change (purchases, study milestones, redemptions, checkout
 * spends, refunds, clawbacks, and admin adjustments).
 *
 * @module models/RewardTransaction
 */

const { BaseModel } = require('../config/mysqlModel');

class RewardTransactionModel extends BaseModel {
  constructor() {
    super('reward_transactions', {
      modelName: 'RewardTransaction',
      numericFields: [
        'pointsDelta',
        'creditDelta',
        'pointsBalanceAfter',
        'creditBalanceAfter',
      ],
      jsonFields: ['meta'],
      relations: {
        user: 'User',
        course: 'Course',
        order: 'Order',
        createdBy: 'User',
      },
    });
  }
}

const RewardTransaction = new RewardTransactionModel();
module.exports = RewardTransaction;
