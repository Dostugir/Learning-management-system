/**
 * ============================================================
 * SmartLearn LMS - Module Model (MySQL XAMPP)
 * ============================================================
 * 
 * Represents course modules stored in the `modules` table in MySQL / MariaDB.
 * 
 * @module models/Module
 */

const { BaseModel } = require('../config/mysqlModel');

class ModuleModel extends BaseModel {
  constructor() {
    super('modules', {
      modelName: 'Module',
      numericFields: ['order'],
      relations: {
        course: 'Course',
      },
    });
  }
}

const Module = new ModuleModel();
module.exports = Module;
