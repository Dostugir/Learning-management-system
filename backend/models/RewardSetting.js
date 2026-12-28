/**
 * ============================================================
 * SmartLearn LMS - Reward Settings Model (MySQL XAMPP)
 * ============================================================
 *
 * Singleton Admin-managed configuration for reward points earning,
 * daily study-hour milestones, and redemption into course-only dollars.
 *
 * @module models/RewardSetting
 */

const { BaseModel } = require('../config/mysqlModel');

class RewardSettingModel extends BaseModel {
  constructor() {
    super('reward_settings', {
      modelName: 'RewardSetting',
      booleanFields: ['enabled', 'allowRedemption', 'allowMergeWithRealMoney'],
      numericFields: [
        'pointsPerDollarSpent',
        'purchaseBonusPoints',
        'dailyCheckInPoints',
        'pointsPerDollar',
        'minRedeemPoints',
        'maxRewardCreditPercentPerOrder',
      ],
      jsonFields: ['dailyMilestones'],
      relations: {
        updatedBy: 'User',
      },
    });
  }
}

const RewardSetting = new RewardSettingModel();
module.exports = RewardSetting;
