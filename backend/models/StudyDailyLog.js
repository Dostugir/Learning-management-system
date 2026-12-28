/**
 * ============================================================
 * SmartLearn LMS - Daily Study Log Model (MySQL XAMPP)
 * ============================================================
 *
 * Tracks per-student daily study seconds and claimed milestone IDs
 * in the `study_daily_logs` table.
 *
 * @module models/StudyDailyLog
 */

const { BaseModel } = require('../config/mysqlModel');

class StudyDailyLogModel extends BaseModel {
  constructor() {
    super('study_daily_logs', {
      modelName: 'StudyDailyLog',
      numericFields: ['secondsStudied'],
      jsonFields: ['milestonesClaimed'],
      relations: {
        user: 'User',
      },
    });
  }
}

const StudyDailyLog = new StudyDailyLogModel();
module.exports = StudyDailyLog;
