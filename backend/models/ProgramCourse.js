/**
 * SmartLearn Academy - ProgramCourse Join Model
 */

const { BaseModel } = require('../config/mysqlModel');

class ProgramCourseModel extends BaseModel {
  constructor() {
    super('program_courses', {
      modelName: 'ProgramCourse',
      numericFields: ['order'],
      relations: {
        program: 'Program',
        course: 'Course',
      },
    });
  }
}

module.exports = new ProgramCourseModel();
