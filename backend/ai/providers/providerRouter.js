/**
 * ============================================================
 * SmartLearn AI System - Dynamic Multi-Provider Router
 * ============================================================
 *
 * Resolves the active Admin-configured AI model/API key (or capability-specific
 * model override) from MySQL `ai_providers`, falling back cleanly to the global
 * active provider or `.env` if needed.
 */

const AIProvider = require('../models/AIProvider');
const geminiAdapter = require('./geminiProvider');
const openaiAdapter = require('./openaiProvider');
const anthropicAdapter = require('./anthropicProvider');
const { isPlaceholderKey, sanitizeProviderForClient } = require('./baseProvider');

const ADAPTER_MAP = {
  gemini: geminiAdapter,
  openai: openaiAdapter,
  openai_compatible: openaiAdapter,
  anthropic: anthropicAdapter,
};

let seededEnvChecked = false;

/**
 * Bootstrap an initial Gemini provider record from .env only on clean installs
 * where ai_providers has no records yet.
 */
const ensureInitialProviders = async () => {
  if (seededEnvChecked) return;
  try {
    const existingCount = await AIProvider.countDocuments();
    if (existingCount === 0 && !isPlaceholderKey(process.env.GEMINI_API_KEY)) {
      await AIProvider.create({
        name: 'Default Gemini (.env)',
        providerType: 'gemini',
        modelName: 'gemini-3.5-flash-lite',
        apiKey: process.env.GEMINI_API_KEY.trim(),
        baseUrl: 'https://generativelanguage.googleapis.com/v1beta',
        temperature: 0.7,
        maxTokens: 2048,
        isActive: true,
        isEnabled: true,
        lastTestStatus: 'untested',
      });
    }
    seededEnvChecked = true;
  } catch (err) {
    console.warn('[AI Router] Initial provider bootstrap skipped:', err.message);
  }
};

/**
 * Resolve the effective provider document for an invocation.
 */
const resolveEffectiveProvider = async ({ preferredProviderId = null, overrideProvider = null } = {}) => {
  if (overrideProvider) return overrideProvider;

  await ensureInitialProviders();

  if (preferredProviderId) {
    const preferred = await AIProvider.findById(preferredProviderId);
    if (preferred && preferred.isEnabled) {
      return preferred;
    }
  }

  const active = await AIProvider.findOne({ isActive: true, isEnabled: true });
  if (active) return active;

  const fallbackEnabled = await AIProvider.findOne({ isEnabled: true });
  if (fallbackEnabled) return fallbackEnabled;

  // Ephemeral fallback if DB has zero enabled providers but .env key exists
  if (!isPlaceholderKey(process.env.GEMINI_API_KEY)) {
    return {
      _id: 'env-gemini',
      name: 'Environment Gemini Key',
      providerType: 'gemini',
      modelName: 'gemini-3.5-flash-lite',
      apiKey: process.env.GEMINI_API_KEY.trim(),
      baseUrl: 'https://generativelanguage.googleapis.com/v1beta',
      temperature: 0.7,
      maxTokens: 2048,
      isActive: true,
      isEnabled: true,
    };
  }

  return null;
};

const callAdapterWithTimeout = async ({
  provider,
  prompt,
  systemInstruction,
  history,
  responseFormat,
  temperature,
  maxTokens,
  timeoutMs,
}) => {
  const adapter = ADAPTER_MAP[provider.providerType];
  if (!adapter) {
    throw new Error(`Unsupported AI provider type: ${provider.providerType}`);
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const result = await adapter.generateContent({
      apiKey: provider.apiKey,
      providerType: provider.providerType,
      modelName: provider.modelName,
      baseUrl: provider.baseUrl,
      temperature: temperature ?? provider.temperature ?? 0.7,
      maxTokens: maxTokens ?? provider.maxTokens ?? 2048,
      extraHeaders: provider.extraHeaders || {},
      prompt,
      systemInstruction,
      history,
      responseFormat,
      signal: controller.signal,
    });

    return {
      text: result.text,
      providerId: provider._id,
      providerName: provider.name,
      providerType: result.providerType,
      modelName: result.modelName,
    };
  } finally {
    clearTimeout(timer);
  }
};

/**
 * Execute an LLM completion against the resolved provider adapter, with automatic
 * secondary failover from a broken capability override to the active global provider.
 */
const invokeAIModel = async ({
  prompt,
  systemInstruction = '',
  history = [],
  responseFormat = 'text',
  preferredProviderId = null,
  overrideProvider = null,
  temperature,
  maxTokens,
  timeoutMs = 35000,
}) => {
  const provider = await resolveEffectiveProvider({ preferredProviderId, overrideProvider });

  if (!provider) {
    throw new Error('NO_ACTIVE_AI_PROVIDER_CONFIGURED');
  }

  try {
    return await callAdapterWithTimeout({
      provider,
      prompt,
      systemInstruction,
      history,
      responseFormat,
      temperature,
      maxTokens,
      timeoutMs,
    });
  } catch (primaryErr) {
    // If a skill-specific preferred provider failed, fall back to the active default provider once
    if (
      !overrideProvider &&
      preferredProviderId &&
      String(provider._id) === String(preferredProviderId)
    ) {
      const globalDefault = await resolveEffectiveProvider({ preferredProviderId: null });
      if (globalDefault && String(globalDefault._id) !== String(provider._id)) {
        console.warn(
          `[AI Router] Preferred provider "${provider.name}" failed (${primaryErr.message}); failing over to "${globalDefault.name}".`
        );
        return callAdapterWithTimeout({
          provider: globalDefault,
          prompt,
          systemInstruction,
          history,
          responseFormat,
          temperature,
          maxTokens,
          timeoutMs,
        });
      }
    }
    throw primaryErr;
  }
};

/**
 * Test live connectivity for any Admin-saved AI provider and save diagnostics.
 */
const testProviderConnection = async (providerDoc) => {
  const startedAt = Date.now();
  try {
    const result = await invokeAIModel({
      prompt: 'Respond strictly with the word: CONNECTED',
      systemInstruction: 'You are performing a health check.',
      overrideProvider: providerDoc,
      temperature: 0,
      maxTokens: 512,
      timeoutMs: 15000,
    });

    const latencyMs = Date.now() - startedAt;
    if (providerDoc && typeof providerDoc.save === 'function') {
      providerDoc.lastTestStatus = 'connected';
      providerDoc.lastTestMessage = `Connected (${result.modelName}) in ${latencyMs}ms`;
      providerDoc.lastTestedAt = new Date();
      await providerDoc.save();
    }

    return {
      connected: true,
      latencyMs,
      replySample: result.text.slice(0, 80),
      provider: sanitizeProviderForClient(providerDoc),
    };
  } catch (error) {
    const latencyMs = Date.now() - startedAt;
    const message = error.name === 'AbortError' ? 'Request timed out (15s)' : error.message;

    if (providerDoc && typeof providerDoc.save === 'function') {
      providerDoc.lastTestStatus = 'failed';
      providerDoc.lastTestMessage = message.slice(0, 500);
      providerDoc.lastTestedAt = new Date();
      await providerDoc.save();
    }

    return {
      connected: false,
      latencyMs,
      error: message,
      provider: sanitizeProviderForClient(providerDoc),
    };
  }
};

module.exports = {
  ensureInitialProviders,
  resolveEffectiveProvider,
  invokeAIModel,
  testProviderConnection,
};
