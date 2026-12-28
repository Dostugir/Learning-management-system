/**
 * ============================================================
 * SmartLearn Academy - Course Analytics Event Model (MySQL)
 * ============================================================
 * Stores privacy-safe impressions, unique reach keys, course page views,
 * preview plays, and checkout opens for Admin & Instructor insights.
 */

const { BaseModel } = require('../config/mysqlModel');

class CourseAnalyticsEventModel extends BaseModel {
  constructor() {
    super('course_analytics_events', {
      modelName: 'CourseAnalyticsEvent',
      relations: {
        course: 'Course',
        user: 'User',
      },
    });
  }
}

const CourseAnalyticsEvent = new CourseAnalyticsEventModel();
module.exports = CourseAnalyticsEvent;
