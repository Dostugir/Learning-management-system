/**
 * SmartLearn Academy - Personal Lesson Note Model
 */

const { BaseModel } = require('../config/mysqlModel');

class LessonNoteModel extends BaseModel {
  constructor() {
    super('lesson_notes', {
      modelName: 'LessonNote',
      relations: {
        user: 'User',
        course: 'Course',
        lesson: 'Lesson',
      },
    });
  }
}

module.exports = new LessonNoteModel();
