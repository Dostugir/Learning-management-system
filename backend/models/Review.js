/**
 * SmartLearn Academy - Course Review Model
 */

const { BaseModel } = require('../config/mysqlModel');

class ReviewModel extends BaseModel {
  constructor() {
    super('reviews', {
      modelName: 'Review',
      numericFields: ['rating'],
      relations: {
        course: 'Course',
        user: 'User',
      },
    });
  }
}

module.exports = new ReviewModel();
