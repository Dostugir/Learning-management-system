/**
 * ============================================================
 * SmartLearn LMS - Question Model (MySQL XAMPP)
 * ============================================================
 * 
 * Represents quiz & assessment questions stored in the `questions` table in MySQL / MariaDB.
 * 
 * @module models/Question
 */

const { BaseModel } = require('../config/mysqlModel');

class QuestionModel extends BaseModel {
  constructor() {
    super('questions', {
      modelName: 'Question',
      jsonFields: ['options'],
      numericFields: ['marks', 'order'],
      relations: {
        assessment: 'Assessment',
      },
    });
  }
}

const Question = new QuestionModel();
module.exports = Question;
