/**
 * ============================================================
 * SmartLearn LMS - Submission Model (MySQL XAMPP)
 * ============================================================
 * 
 * Represents student assessment submissions stored in the `submissions` table in MySQL / MariaDB.
 * 
 * @module models/Submission
 */

const { BaseModel } = require('../config/mysqlModel');

class SubmissionModel extends BaseModel {
  constructor() {
    super('submissions', {
      modelName: 'Submission',
      jsonFields: ['answers'],
      numericFields: ['score', 'totalMarks'],
      relations: {
        assessment: 'Assessment',
        user: 'User',
      },
    });
  }
}

const Submission = new SubmissionModel();
module.exports = Submission;
