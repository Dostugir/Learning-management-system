/**
 * ============================================================
 * SmartLearn LMS - Notification Model (MySQL XAMPP)
 * ============================================================
 * 
 * Represents in-app notifications stored in the `notifications` table in MySQL / MariaDB.
 * 
 * @module models/Notification
 */

const { BaseModel } = require('../config/mysqlModel');

class NotificationModel extends BaseModel {
  constructor() {
    super('notifications', {
      modelName: 'Notification',
      booleanFields: ['isRead'],
      relations: {
        user: 'User',
      },
    });
  }
}

const Notification = new NotificationModel();
module.exports = Notification;
