/**
 * SmartLearn LMS - AIUsageLog model (ai_usage_logs)
 */
const { BaseModel } = require('../config/mysqlModel');

class AIUsageLogModel extends BaseModel {
  constructor() {
    super('ai_usage_logs', {
      modelName: 'AIUsageLog',
      booleanFields: ['usedFallback'],
      numericFields: ['promptChars', 'responseChars', 'latencyMs'],
      relations: { user: 'User' },
    });
  }
}

const AIUsageLog = new AIUsageLogModel();
module.exports = AIUsageLog;
