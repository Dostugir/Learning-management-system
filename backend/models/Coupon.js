/**
 * ============================================================
 * SmartLearn LMS - Coupon Model (MySQL XAMPP)
 * ============================================================
 *
 * Stores Admin system-wide/category/course coupons and Instructor
 * course-specific promotional coupons in the `coupons` table.
 *
 * @module models/Coupon
 */

const { BaseModel } = require('../config/mysqlModel');

class CouponModel extends BaseModel {
  constructor() {
    super('coupons', {
      modelName: 'Coupon',
      booleanFields: [
        'stackableWithSale',
        'firstTimeBuyersOnly',
        'autoApply',
        'isPublic',
        'isActive',
      ],
      numericFields: [
        'discountValue',
        'maxDiscountAmount',
        'minOrderAmount',
        'maxUses',
        'maxUsesPerUser',
        'usedCount',
        'totalDiscountGiven',
      ],
      relations: {
        course: 'Course',
        createdBy: 'User',
      },
    });
  }
}

const Coupon = new CouponModel();
module.exports = Coupon;
