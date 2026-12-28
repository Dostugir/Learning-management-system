/**
 * ============================================================
 * SmartLearn LMS - Order Model (MySQL XAMPP)
 * ============================================================
 *
 * Represents course purchases, commercial transactions, applied discounts/coupons,
 * reward credits/points, and instructor revenue stored in `orders`.
 *
 * @module models/Order
 */

const { BaseModel } = require('../config/mysqlModel');

class OrderModel extends BaseModel {
  constructor() {
    super('orders', {
      modelName: 'Order',
      booleanFields: ['collectedToAdmin', 'settledToInstructor', 'rewardCreditDeducted'],
      numericFields: [
        'amount',
        'originalAmount',
        'courseDiscountAmount',
        'couponDiscountAmount',
        'rewardCreditUsed',
        'rewardPointsEarned',
        'instructorEarnings',
        'platformFee',
        'gatewayAmount',
      ],
      relations: {
        user: 'User',
        course: 'Course',
        instructor: 'User',
        couponId: 'Coupon',
      },
    });
  }
}

const Order = new OrderModel();
module.exports = Order;
