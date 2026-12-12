/**
 * ============================================================
 * SmartLearn AI System - OpenAI & OpenAI-Compatible Adapter
 * ============================================================
 *
 * Works seamlessly with OpenAI, Groq, DeepSeek, OpenRouter, Together,
 * xAI, Mistral, Fireworks, and local Ollama servers (`/v1/chat/completions`).
 */

const { isPlaceholderKey, sanitizeHistory, safeNumber } = require('./baseProvider');

const DEFAULT_OPENAI_BASE_URL = 'https://api.openai.com/v1';

const isReasoningModel = (modelName = '') => /^(o1|o3|o4)([-.\b]|$)/i.test(String(modelName).trim());

const generateContent = async ({
  apiKey,
  providerType = 'openai',
  modelName = 'gpt-4o-mini',
  baseUrl,
  temperature = 0.7,
  maxTokens = 2048,
  extraHeaders = {},
  prompt,
  systemInstruction = '',
  history = [],
  responseFormat = 'text',
  signal,
}) => {
  const rootUrl = (baseUrl || DEFAULT_OPENAI_BASE_URL).replace(/\/+$/, '');
  const isLocalEndpoint = /^https?:\/\/(localhost|127\.0\.0\.1)/i.test(rootUrl);

  if (providerType === 'openai' && isPlaceholderKey(apiKey)) {
    throw new Error('OPENAI_API_KEY_NOT_CONFIGURED');
  }
  if (!isLocalEndpoint && isPlaceholderKey(apiKey)) {
    throw new Error(`${providerType.toUpperCase()}_API_KEY_NOT_CONFIGURED`);
  }

  const resolvedModel = String(modelName || 'gpt-4o-mini').trim();
  const messages = [];
  if (systemInstruction && systemInstruction.trim()) {
    messages.push({ role: 'system', content: systemInstruction.trim() });
  }
  for (const turn of sanitizeHistory(history)) {
    messages.push({ role: turn.role, content: turn.content });
  }
  messages.push({ role: 'user', content: String(prompt || '') });

  const headers = {
    'Content-Type': 'application/json',
    ...(extraHeaders && typeof extraHeaders === 'object' ? extraHeaders : {}),
  };

  if (!isPlaceholderKey(apiKey)) {
    headers.Authorization = `Bearer ${apiKey.trim()}`;
  }

  const endpoint = rootUrl.endsWith('/chat/completions')
    ? rootUrl
    : `${rootUrl}/chat/completions`;

  const buildBody = (allowJsonMode) => {
    const body = {
      model: resolvedModel,
      messages,
    };
    const tokenBudget = safeNumber(maxTokens, 2048, 64, 32768);
    if (isReasoningModel(resolvedModel)) {
      body.max_completion_tokens = tokenBudget;
    } else {
      body.temperature = safeNumber(temperature, 0.7, 0, 2);
      body.max_tokens = tokenBudget;
    }
    if (allowJsonMode && responseFormat === 'json_object') {
      body.response_format = { type: 'json_object' };
    }
    return body;
  };

  let response = await fetch(endpoint, {
    method: 'POST',
    headers,
    body: JSON.stringify(buildBody(true)),
    signal,
  });

  // Some third-party OpenAI-compatible gateways reject response_format; retry once cleanly without it
  if (!response.ok && responseFormat === 'json_object') {
    const firstErrorText = await response.text();
    if (response.status === 400 && /response_format/i.test(firstErrorText)) {
      response = await fetch(endpoint, {
        method: 'POST',
        headers,
        body: JSON.stringify(buildBody(false)),
        signal,
      });
    } else {
      throw new Error(`OpenAI-Compatible API Error (${response.status}): ${firstErrorText}`);
    }
  }

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`OpenAI-Compatible API Error (${response.status}): ${errorText}`);
  }

  const data = await response.json();
  const text = data?.choices?.[0]?.message?.content?.trim();

  if (!text) {
    throw new Error('Empty response returned from OpenAI-Compatible API');
  }

  return { text, modelName: resolvedModel, providerType };
};

module.exports = { generateContent };
