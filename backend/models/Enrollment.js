/**
 * ============================================================
 * SmartLearn LMS - Enrollment Model (MySQL XAMPP)
 * ============================================================
 * 
 * Represents course enrollments and progress stored in the `enrollments` table in MySQL / MariaDB.
 * 
 * @module models/Enrollment
 */

const { BaseModel } = require('../config/mysqlModel');

class EnrollmentModel extends BaseModel {
  constructor() {
    super('enrollments', {
      modelName: 'Enrollment',
      jsonFields: ['completedLessons'],
      numericFields: ['progress'],
      relations: {
        user: 'User',
        course: 'Course',
      },
    });
  }
}

const Enrollment = new EnrollmentModel();
module.exports = Enrollment;
