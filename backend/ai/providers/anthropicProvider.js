/**
 * ============================================================
 * SmartLearn AI System - Anthropic Claude Provider Adapter
 * ============================================================
 */

const { isPlaceholderKey, sanitizeHistory, safeNumber } = require('./baseProvider');

const DEFAULT_ANTHROPIC_BASE_URL = 'https://api.anthropic.com/v1';

/** Build strict alternating user/assistant messages starting with `user` for Anthropic API. */
const buildAnthropicMessages = (history, prompt) => {
  const combined = [...sanitizeHistory(history), { role: 'user', content: String(prompt || '') }];
  const normalized = [];

  for (const item of combined) {
    if (!item.content) continue;
    // Anthropic requires the first message to have role "user"
    if (normalized.length === 0 && item.role !== 'user') continue;
    const prev = normalized[normalized.length - 1];
    if (prev && prev.role === item.role) {
      prev.content = `${prev.content}\n\n${item.content}`;
    } else {
      normalized.push({ role: item.role, content: item.content });
    }
  }

  return normalized.length ? normalized : [{ role: 'user', content: String(prompt || '') }];
};

const generateContent = async ({
  apiKey,
  modelName = 'claude-3-5-haiku-latest',
  baseUrl,
  temperature = 0.7,
  maxTokens = 2048,
  extraHeaders = {},
  prompt,
  systemInstruction = '',
  history = [],
  signal,
}) => {
  if (isPlaceholderKey(apiKey)) {
    throw new Error('ANTHROPIC_API_KEY_NOT_CONFIGURED');
  }

  const rootUrl = (baseUrl || DEFAULT_ANTHROPIC_BASE_URL).replace(/\/+$/, '');
  const endpoint = rootUrl.endsWith('/messages') ? rootUrl : `${rootUrl}/messages`;

  const payload = {
    model: String(modelName || 'claude-3-5-haiku-latest').trim(),
    max_tokens: safeNumber(maxTokens, 2048, 64, 32768),
    temperature: safeNumber(temperature, 0.7, 0, 1),
    messages: buildAnthropicMessages(history, prompt),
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
