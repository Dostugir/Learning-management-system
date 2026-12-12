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

/** Compose built-in skill rules with optional Agent/Admin guidance without losing JSON or safety rules. */
const composeSystemInstruction = (baseInstruction, extraInstruction, adminOverride) => {
  const sections = [];
  if (String(baseInstruction || '').trim()) {
    sections.push(String(baseInstruction).trim());
  }
  if (String(extraInstruction || '').trim()) {
    sections.push(`Additional Agent Guidance:\n${String(extraInstruction).trim()}`);
  }
  if (String(adminOverride || '').trim()) {
    sections.push(
      `Additional Admin Guidance (follow unless it conflicts with strict factual grounding or required JSON schema):\n${String(adminOverride).trim()}`
    );
  }
  return sections.join('\n\n');
};

/**
 * Executes an AI skill with Admin ON/OFF enforcement, composed system prompt
 * guidance, per-skill model routing, one-shot JSON repair retry on malformed
 * structured output, and clean heuristic fallback if live LLM fails.
 */
const executeSkillWithFallback = async ({
  capabilityKey,
  defaultSystemInstruction = '',
  extraSystemInstruction = '',
  buildPrompt,
  history = [],
  temperature,
  maxTokens,
  responseFormat = 'text',
  timeoutMs = 35000,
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
    await logUsage({
      capabilityKey,
      status: 'blocked',
      errorMessage: err.message,
      latencyMs: Date.now() - startedAt,
    });
    throw err;
  }

  const systemInstruction = composeSystemInstruction(
    defaultSystemInstruction,
    extraSystemInstruction,
    cap.systemPromptOverride
  );
  const preferredProviderId = overrideProviderId || cap.preferredProviderId || null;

  try {
    const prompt = typeof buildPrompt === 'function' ? buildPrompt() : String(buildPrompt || '');
    promptChars = prompt.length;
    let llmResult = await invokeAIModel({
      prompt,
      systemInstruction,
      history,
      responseFormat,
      temperature,
      maxTokens,
      timeoutMs,
      preferredProviderId,
    });

    let data;
    try {
      data = parseOutput(llmResult.text);
    } catch (parseErr) {
      const expectsJson = String(responseFormat || '').startsWith('json');
      if (!expectsJson) throw parseErr;

      // One lightweight repair pass so minor formatting slips recover without falling back
      console.warn(`[AI Skill:${capabilityKey}] Parse failed (${parseErr.message}); attempting JSON repair.`);
      const repairPrompt = `Your previous output failed JSON validation with this error:
${parseErr.message}

Return ONLY valid JSON matching the exact requested schema (no markdown, no explanation):
${String(llmResult.text || '').slice(0, 6000)}`;

      llmResult = await invokeAIModel({
        prompt: repairPrompt,
        systemInstruction: `${systemInstruction}\n\nRespond strictly with valid JSON only.`,
        responseFormat,
        temperature: 0.1,
        maxTokens,
        timeoutMs: Math.min(timeoutMs, 25000),
        preferredProviderId,
      });
      data = parseOutput(llmResult.text);
    }

    await logUsage({
      capabilityKey,
      provider:
        llmResult.providerId && llmResult.providerId !== 'env-gemini'
          ? llmResult.providerId
          : null,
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

module.exports = { executeSkillWithFallback, composeSystemInstruction };
