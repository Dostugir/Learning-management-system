/**
 * ============================================================
 * SmartLearn AI System - OpenAI & OpenAI-Compatible Adapter
 * ============================================================
 *
 * Works seamlessly with OpenAI, Groq, DeepSeek, OpenRouter, Together,
 * xAI, Mistral, Fireworks, and local Ollama servers (`/v1/chat/completions`).
 */

const { isPlaceholderKey } = require('./baseProvider');

const DEFAULT_OPENAI_BASE_URL = 'https://api.openai.com/v1';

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

  const messages = [];
  if (systemInstruction && systemInstruction.trim()) {
    messages.push({ role: 'system', content: systemInstruction.trim() });
  }
  messages.push({ role: 'user', content: prompt });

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

  const response = await fetch(endpoint, {
    method: 'POST',
    headers,
    body: JSON.stringify({
      model: modelName || 'gpt-4o-mini',
      messages,
      temperature: Number(temperature ?? 0.7),
      max_tokens: Number(maxTokens || 2048),
    }),
    signal,
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`OpenAI-Compatible API Error (${response.status}): ${errorText}`);
  }

  const data = await response.json();
  const text = data?.choices?.[0]?.message?.content?.trim();

  if (!text) {
    throw new Error('Empty response returned from OpenAI-Compatible API');
  }

  return { text, modelName: modelName || 'gpt-4o-mini', providerType };
};

module.exports = { generateContent };
