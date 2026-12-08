/**
 * ============================================================
 * SmartLearn Academy - Course Model (MySQL XAMPP)
 * ============================================================
 */

const { BaseModel } = require('../config/mysqlModel');

class CourseModel extends BaseModel {
  constructor() {
    super('courses', {
      modelName: 'Course',
      jsonFields: ['learningOutcomes', 'skills'],
      booleanFields: ['auditAvailable'],
      numericFields: ['price', 'enrollmentCount', 'rating', 'durationWeeks', 'effortHours'],
      relations: {
        instructor: 'User',
        approvedBy: 'User',
      },
    });
  }
}

const Course = new CourseModel();
module.exports = Course;
