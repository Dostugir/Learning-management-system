/**
 * SmartLearn LMS - MediaAccessLog model (media_access_logs)
 */
const { BaseModel } = require('../config/mysqlModel');

class MediaAccessLogModel extends BaseModel {
  constructor() {
    super('media_access_logs', {
      modelName: 'MediaAccessLog',
      relations: { user: 'User', lesson: 'Lesson' },
    });
  }
}

const MediaAccessLog = new MediaAccessLogModel();
module.exports = MediaAccessLog;
