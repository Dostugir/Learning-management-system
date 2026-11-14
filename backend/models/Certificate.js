/**
 * ============================================================
 * SmartLearn LMS - Certificate Model (MySQL XAMPP)
 * ============================================================
 * 
 * Represents completion certificates stored in the `certificates` table in MySQL / MariaDB.
 * 
 * @module models/Certificate
 */

const { BaseModel } = require('../config/mysqlModel');

class CertificateModel extends BaseModel {
  constructor() {
    super('certificates', {
      modelName: 'Certificate',
      relations: {
        user: 'User',
        course: 'Course',
      },
    });
  }
}

const Certificate = new CertificateModel();
module.exports = Certificate;
