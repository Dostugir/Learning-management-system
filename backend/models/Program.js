/**
 * SmartLearn Academy - Program Model (Stacked Credentials)
 */

const { BaseModel } = require('../config/mysqlModel');

class ProgramModel extends BaseModel {
  constructor() {
    super('programs', {
      modelName: 'Program',
      jsonFields: ['skills', 'outcomes'],
      numericFields: ['durationMonths', 'price'],
    });
  }
}

module.exports = new ProgramModel();
