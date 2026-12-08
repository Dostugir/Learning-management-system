/**
 * ============================================================
 * SmartLearn AI System - Shared Skill Execution Wrapper
 * ============================================================
 */

const { invokeAIModel } = require('../providers/providerRouter');
const { assertCapabilityEnabled } = require('../capabilityManager');
const AIUsageLog = require('../../models/AIUsageLog');
const { getCurrentUserId } = require('../../utils/requestContext');

/** Persist one AI call for cost / latency / fallback analytics. Never throws. */
const logUsage = async (entry) => {
  try {
    await AIUsageLog.create({ user: getCurrentUserId(), ...entry });
  } catch (err) {
    console.warn('[AI usage] log skipped:', err.message);
  }
};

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
  const startedAt = Date.now();
  let promptChars = 0;
  let cap;
  try {
    cap = await assertCapabilityEnabled(capabilityKey);
  } catch (err) {
    await logUsage({ capabilityKey, status: 'blocked', errorMessage: err.message, latencyMs: Date.now() - startedAt });
    throw err;
  }
  const systemInstruction = (cap.systemPromptOverride || '').trim() || defaultSystemInstruction;
  const preferredProviderId = overrideProviderId || cap.preferredProviderId || null;

  try {
    const prompt = typeof buildPrompt === 'function' ? buildPrompt() : String(buildPrompt || '');
    promptChars = prompt.length;
    const llmResult = await invokeAIModel({
      prompt,
      systemInstruction,
      preferredProviderId,
    });

    const data = parseOutput(llmResult.text);
    await logUsage({
      capabilityKey,
      provider: llmResult.providerId && llmResult.providerId !== 'env-gemini' ? llmResult.providerId : null,
      providerName: llmResult.providerName || '',
      modelName: llmResult.modelName || '',
      promptChars,
      responseChars: String(llmResult.text || '').length,
      latencyMs: Date.now() - startedAt,
      usedFallback: false,
      status: 'ok',
    });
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
    await logUsage({
      capabilityKey,
      providerName: 'SmartLearn Heuristic Fallback',
      modelName: 'fallback-v1',
      promptChars,
      responseChars: JSON.stringify(fallbackData || '').length,
      latencyMs: Date.now() - startedAt,
      usedFallback: true,
      status: 'fallback',
      errorMessage: String(error.message || '').slice(0, 500),
    });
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
