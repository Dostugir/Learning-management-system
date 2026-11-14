/**
 * ============================================================
 * SmartLearn LMS - Reply Model (MySQL XAMPP)
 * ============================================================
 * 
 * Represents discussion thread replies stored in the `replies` table in MySQL / MariaDB.
 * 
 * @module models/Reply
 */

const { BaseModel } = require('../config/mysqlModel');

class ReplyModel extends BaseModel {
  constructor() {
    super('replies', {
      modelName: 'Reply',
      relations: {
        discussion: 'Discussion',
        user: 'User',
      },
    });
  }
}

const Reply = new ReplyModel();
module.exports = Reply;
