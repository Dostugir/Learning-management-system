/**
 * ============================================================
 * SmartLearn LMS - Assessment Model (MySQL XAMPP)
 * ============================================================
 * 
 * Represents quizzes, assignments, and exams stored in the `assessments` table in MySQL / MariaDB.
 * 
 * @module models/Assessment
 */

const { BaseModel } = require('../config/mysqlModel');

class AssessmentModel extends BaseModel {
  constructor() {
    super('assessments', {
      modelName: 'Assessment',
      booleanFields: ['isPublished', 'allowFileSubmission', 'unlocksNextModule'],
      numericFields: ['totalMarks', 'passingMarks', 'duration'],
      relations: {
        course: 'Course',
        afterModule: 'Module',
      },
    });
  }
}

const Assessment = new AssessmentModel();
module.exports = Assessment;
