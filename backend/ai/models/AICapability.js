/**
 * ============================================================
 * SmartLearn AI System - AI Capability Config Model (MySQL)
 * ============================================================
 *
 * Manages runtime ON/OFF toggles, custom system instructions, and
 * optional per-skill / per-agent AI model overrides from Admin Panel.
 */

const { BaseModel } = require('../../config/mysqlModel');

class AICapabilityModel extends BaseModel {
  constructor() {
    super('ai_capabilities', {
      modelName: 'AICapability',
      booleanFields: ['isEnabled'],
      relations: {
        preferredProviderId: 'AIProvider',
        updatedBy: 'User',
      },
    });
  }
}

const AICapability = new AICapabilityModel();
module.exports = AICapability;
