/**
 * ============================================================
 * SmartLearn LMS - Course Model (MySQL XAMPP)
 * ============================================================
 * 
 * Represents educational courses stored in the `courses` table in MySQL / MariaDB.
 * 
 * @module models/Course
 */

const { BaseModel } = require('../config/mysqlModel');

class CourseModel extends BaseModel {
  constructor() {
    super('courses', {
      modelName: 'Course',
      numericFields: ['price', 'enrollmentCount', 'rating'],
      relations: {
        instructor: 'User',
      },
    });
  }
}

const Course = new CourseModel();
module.exports = Course;
