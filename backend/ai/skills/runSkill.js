/**
 * ============================================================
 * SmartLearn AI System - Shared Skill Execution Wrapper
 * ============================================================
 */

const { invokeAIModel } = require('../providers/providerRouter');
const { assertCapabilityEnabled } = require('../capabilityManager');

/**
 * Executes an AI skill with Admin ON/OFF enforcement, custom prompt override,
 * per-skill model routing, and clean heuristic fallback if live LLM fails.
 */
const executeSkillWithFallback = async ({
  capabilityKey,
  defaultSystemInstruction = '',
  buildPrompt,
  parseOutput = (text) => text,
  fallbackHandler,
  overrideProviderId = null,
}) => {
  const cap = await assertCapabilityEnabled(capabilityKey);
  const systemInstruction = (cap.systemPromptOverride || '').trim() || defaultSystemInstruction;
  const preferredProviderId = overrideProviderId || cap.preferredProviderId || null;

  try {
    const prompt = typeof buildPrompt === 'function' ? buildPrompt() : String(buildPrompt || '');
    const llmResult = await invokeAIModel({
      prompt,
      systemInstruction,
      preferredProviderId,
    });

    const data = parseOutput(llmResult.text);
    return {
      data,
      meta: {
        capabilityKey,
        providerUsed: llmResult.providerName,
        providerType: llmResult.providerType,
        modelUsed: llmResult.modelName,
        usedFallback: false,
      },
    };
  } catch (error) {
    if (error.statusCode === 403) throw error;
    console.warn(`[AI Skill:${capabilityKey}] Fallback triggered: ${error.message}`);
    const fallbackData = await fallbackHandler(error);
    return {
      data: fallbackData,
      meta: {
        capabilityKey,
        providerUsed: 'SmartLearn Heuristic Fallback',
        providerType: 'heuristic',
        modelUsed: 'fallback-v1',
        usedFallback: true,
        fallbackReason: error.message,
      },
    };
  }
};

module.exports = { executeSkillWithFallback };
