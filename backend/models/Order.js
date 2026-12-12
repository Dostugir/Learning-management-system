/**
 * ============================================================
 * SmartLearn LMS - Order Model (MySQL XAMPP)
 * ============================================================
 * 
 * Represents course purchases, commercial transactions, and instructor revenue
 * stored in the `orders` table in MySQL / MariaDB.
 * 
 * @module models/Order
 */

const { BaseModel } = require('../config/mysqlModel');

class OrderModel extends BaseModel {
  constructor() {
    super('orders', {
      modelName: 'Order',
      booleanFields: ['collectedToAdmin', 'settledToInstructor'],
      numericFields: ['amount', 'instructorEarnings', 'platformFee', 'gatewayAmount'],
      relations: {
        user: 'User',
        course: 'Course',
        instructor: 'User',
      },
    });
  }
}

const Order = new OrderModel();
module.exports = Order;
