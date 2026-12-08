/**
 * SmartLearn LMS - Announcement model (announcements)
 */
const { BaseModel } = require('../config/mysqlModel');

class AnnouncementModel extends BaseModel {
  constructor() {
    super('announcements', {
      modelName: 'Announcement',
      numericFields: ['recipientCount'],
      relations: { author: 'User', course: 'Course' },
    });
  }
}

const Announcement = new AnnouncementModel();
module.exports = Announcement;
