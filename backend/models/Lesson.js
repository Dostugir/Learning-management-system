/**
 * ============================================================
 * SmartLearn LMS - Lesson Model (MySQL XAMPP)
 * ============================================================
 * 
 * Represents course lessons stored in the `lessons` table in MySQL / MariaDB.
 * 
 * @module models/Lesson
 */

const { BaseModel } = require('../config/mysqlModel');

class LessonModel extends BaseModel {
  constructor() {
    super('lessons', {
      modelName: 'Lesson',
      booleanFields: ['isFreePreview'],
      numericFields: ['duration', 'order'],
      jsonFields: ['attachments', 'transcriptCues'],
      relations: {
        module: 'Module',
      },
    });
  }
}

const Lesson = new LessonModel();
module.exports = Lesson;
