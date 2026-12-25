/**
 * ============================================================
 * SmartLearn LMS - Coupon Redemption Model (MySQL XAMPP)
 * ============================================================
 *
 * Tracks every applied coupon redemption per user, course, and order
 * for auditability and per-student usage enforcement.
 *
 * @module models/CouponRedemption
 */

const { BaseModel } = require('../config/mysqlModel');

class CouponRedemptionModel extends BaseModel {
  constructor() {
    super('coupon_redemptions', {
      modelName: 'CouponRedemption',
      numericFields: ['originalAmount', 'discountAmount', 'finalAmount'],
      relations: {
        coupon: 'Coupon',
        user: 'User',
        course: 'Course',
        order: 'Order',
      },
    });
  }
}

const CouponRedemption = new CouponRedemptionModel();
module.exports = CouponRedemption;
