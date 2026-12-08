/**
 * ============================================================
 * SmartLearn AI System - Anthropic Claude Provider Adapter
 * ============================================================
 */

const { isPlaceholderKey } = require('./baseProvider');

const DEFAULT_ANTHROPIC_BASE_URL = 'https://api.anthropic.com/v1';

const generateContent = async ({
  apiKey,
  modelName = 'claude-3-5-haiku-latest',
  baseUrl,
  temperature = 0.7,
  maxTokens = 2048,
  extraHeaders = {},
  prompt,
  systemInstruction = '',
  signal,
}) => {
  if (isPlaceholderKey(apiKey)) {
    throw new Error('ANTHROPIC_API_KEY_NOT_CONFIGURED');
  }

  const rootUrl = (baseUrl || DEFAULT_ANTHROPIC_BASE_URL).replace(/\/+$/, '');
  const endpoint = rootUrl.endsWith('/messages') ? rootUrl : `${rootUrl}/messages`;

  const payload = {
    model: modelName || 'claude-3-5-haiku-latest',
    max_tokens: Number(maxTokens || 2048),
    temperature: Number(temperature ?? 0.7),
    messages: [{ role: 'user', content: prompt }],
  };

  if (systemInstruction && systemInstruction.trim()) {
    payload.system = systemInstruction.trim();
  }

  const response = await fetch(endpoint, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': apiKey.trim(),
      'anthropic-version': '2023-06-01',
      ...(extraHeaders && typeof extraHeaders === 'object' ? extraHeaders : {}),
    },
    body: JSON.stringify(payload),
    signal,
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`Anthropic API Error (${response.status}): ${errorText}`);
  }

  const data = await response.json();
  const text = (data?.content || [])
    .filter((block) => block.type === 'text')
    .map((block) => block.text)
    .join('\n')
    .trim();

  if (!text) {
    throw new Error('Empty response returned from Anthropic API');
  }

  return { text, modelName: payload.model, providerType: 'anthropic' };
};

module.exports = { generateContent };
