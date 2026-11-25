/**
 * ============================================================
 * SmartLearn Academy - Enrollment Model (MySQL XAMPP)
 * ============================================================
 */

const { BaseModel } = require('../config/mysqlModel');

class EnrollmentModel extends BaseModel {
  constructor() {
    super('enrollments', {
      modelName: 'Enrollment',
      jsonFields: ['completedLessons'],
      numericFields: ['progress', 'weeklyGoalLessons'],
      relations: {
        user: 'User',
        course: 'Course',
      },
    });
  }
}

const Enrollment = new EnrollmentModel();
module.exports = Enrollment;
