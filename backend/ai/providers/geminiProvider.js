/**
 * ============================================================
 * SmartLearn AI System - Google Gemini Provider Adapter
 * ============================================================
 */

const { isPlaceholderKey, sanitizeHistory, safeNumber } = require('./baseProvider');

const DEFAULT_GEMINI_BASE_URL = 'https://generativelanguage.googleapis.com/v1beta';

const generateContent = async ({
  apiKey,
  modelName = 'gemini-3.5-flash-lite',
  baseUrl,
  temperature = 0.7,
  maxTokens = 2048,
  prompt,
  systemInstruction = '',
  history = [],
  responseFormat = 'text',
  signal,
}) => {
  if (isPlaceholderKey(apiKey)) {
    throw new Error('GEMINI_API_KEY_NOT_CONFIGURED');
  }

  const rootUrl = (baseUrl || DEFAULT_GEMINI_BASE_URL).replace(/\/+$/, '');
  const cleanModel = String(modelName || 'gemini-3.5-flash-lite').replace(/^models\//, '');
  const url = `${rootUrl}/models/${encodeURIComponent(cleanModel)}:generateContent?key=${encodeURIComponent(apiKey.trim())}`;

  const sanitizedTurns = sanitizeHistory(history);
  const contents = sanitizedTurns.map((turn) => ({
    role: turn.role === 'assistant' ? 'model' : 'user',
    parts: [{ text: turn.content }],
  }));
  contents.push({
    role: 'user',
    parts: [{ text: String(prompt || '') }],
  });

  const generationConfig = {
    temperature: safeNumber(temperature, 0.7, 0, 2),
    topP: 0.95,
    maxOutputTokens: safeNumber(maxTokens, 2048, 64, 32768),
  };

  if (responseFormat === 'json_object' || responseFormat === 'json_array') {
    generationConfig.responseMimeType = 'application/json';
  }

  const payload = {
    contents,
    generationConfig,
  };

  if (systemInstruction && systemInstruction.trim()) {
    payload.systemInstruction = {
      parts: [{ text: systemInstruction.trim() }],
    };
  }

  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
    signal,
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`Gemini API Error (${response.status}): ${errorText}`);
  }

  const data = await response.json();
  if (data?.promptFeedback?.blockReason) {
    throw new Error(`Gemini blocked prompt (${data.promptFeedback.blockReason}).`);
  }

  const candidate = data?.candidates?.[0];
  const text = candidate?.content?.parts
    ?.map((p) => p.text || '')
    .join('')
    .trim();

  if (!text) {
    if (candidate?.finishReason === 'SAFETY') {
      throw new Error('Gemini blocked this response due to safety filters.');
    }
    if (candidate?.finishReason === 'MAX_TOKENS') {
      throw new Error('Gemini hit Max Output Tokens before emitting text. Increase Max Output Tokens (e.g. 512+).');
    }
    throw new Error('Empty response returned from Gemini API');
  }

  return { text, modelName: cleanModel, providerType: 'gemini' };
};

module.exports = { generateContent };
