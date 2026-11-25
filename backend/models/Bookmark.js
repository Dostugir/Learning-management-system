/**
 * SmartLearn Academy - Bookmark Model
 */

const { BaseModel } = require('../config/mysqlModel');

class BookmarkModel extends BaseModel {
  constructor() {
    super('bookmarks', {
      modelName: 'Bookmark',
      relations: {
        user: 'User',
        course: 'Course',
      },
    });
  }
}

module.exports = new BookmarkModel();
