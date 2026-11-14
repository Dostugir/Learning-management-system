/**
 * ============================================================
 * SmartLearn LMS - Discussion Model (MySQL XAMPP)
 * ============================================================
 * 
 * Represents course discussion topics stored in the `discussions` table in MySQL / MariaDB.
 * 
 * @module models/Discussion
 */

const { BaseModel } = require('../config/mysqlModel');

class DiscussionModel extends BaseModel {
  constructor() {
    super('discussions', {
      modelName: 'Discussion',
      booleanFields: ['isPinned'],
      relations: {
        course: 'Course',
        user: 'User',
      },
    });
  }
}

const Discussion = new DiscussionModel();
module.exports = Discussion;
