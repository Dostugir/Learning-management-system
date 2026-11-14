/**
 * ============================================================
 * SmartLearn LMS - Grade Model (MySQL XAMPP)
 * ============================================================
 * 
 * Represents student grades and transcripts stored in the `grades` table in MySQL / MariaDB.
 * 
 * @module models/Grade
 */

const { BaseModel } = require('../config/mysqlModel');

class GradeModel extends BaseModel {
  constructor() {
    super('grades', {
      modelName: 'Grade',
      numericFields: ['score', 'totalMarks', 'percentage'],
      relations: {
        submission: 'Submission',
        user: 'User',
        course: 'Course',
        gradedBy: 'User',
      },
    });
  }
}

const Grade = new GradeModel();
module.exports = Grade;
