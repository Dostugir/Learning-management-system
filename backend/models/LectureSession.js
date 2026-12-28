/**
 * SmartLearn LMS - LectureSession model (lecture_sessions)
 */
const { BaseModel } = require('../config/mysqlModel');

class LectureSessionModel extends BaseModel {
  constructor() {
    super('lecture_sessions', {
      modelName: 'LectureSession',
      booleanFields: ['isMandatory'],
      numericFields: ['durationMinutes', 'reminderMinutes', 'maxAttendees'],
      relations: { course: 'Course', lesson: 'Lesson', instructor: 'User', recordingLesson: 'Lesson' },
    });
  }
}

const LectureSession = new LectureSessionModel();
module.exports = LectureSession;
