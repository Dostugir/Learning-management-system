/**
 * ============================================================
 * SmartLearn AI System - AI Provider & API Key Model (MySQL)
 * ============================================================
 *
 * Stores Admin-configured AI model providers and credentials
 * (Google Gemini, OpenAI, Anthropic Claude, or any OpenAI-compatible
 * endpoint such as Groq, DeepSeek, OpenRouter, Ollama, etc.).
 */

const { BaseModel } = require('../../config/mysqlModel');

class AIProviderModel extends BaseModel {
  constructor() {
    super('ai_providers', {
      modelName: 'AIProvider',
      booleanFields: ['isActive', 'isEnabled'],
      numericFields: ['temperature', 'maxTokens'],
      jsonFields: ['extraHeaders'],
      relations: {
        createdBy: 'User',
      },
    });
  }
}

const AIProvider = new AIProviderModel();
module.exports = AIProvider;
