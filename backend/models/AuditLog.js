/**
 * SmartLearn LMS - AuditLog model (audit_logs)
 */
const { BaseModel } = require('../config/mysqlModel');

class AuditLogModel extends BaseModel {
  constructor() {
    super('audit_logs', {
      modelName: 'AuditLog',
      jsonFields: ['metadata'],
      relations: { actor: 'User' },
    });
  }
}

const AuditLog = new AuditLogModel();
module.exports = AuditLog;
