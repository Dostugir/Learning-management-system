/**
 * ============================================================
 * SmartLearn AI System - Google Gemini Provider Adapter
 * ============================================================
 */

const { isPlaceholderKey } = require('./baseProvider');

const DEFAULT_GEMINI_BASE_URL = 'https://generativelanguage.googleapis.com/v1beta';

const generateContent = async ({
  apiKey,
  modelName = 'gemini-2.0-flash',
  baseUrl,
  temperature = 0.7,
  maxTokens = 2048,
  prompt,
  systemInstruction = '',
  signal,
}) => {
  if (isPlaceholderKey(apiKey)) {
    throw new Error('GEMINI_API_KEY_NOT_CONFIGURED');
  }

  const rootUrl = (baseUrl || DEFAULT_GEMINI_BASE_URL).replace(/\/+$/, '');
  const cleanModel = String(modelName || 'gemini-2.0-flash').replace(/^models\//, '');
  const url = `${rootUrl}/models/${encodeURIComponent(cleanModel)}:generateContent?key=${encodeURIComponent(apiKey.trim())}`;

  const payload = {
    contents: [
      {
        role: 'user',
        parts: [{ text: prompt }],
      },
    ],
    generationConfig: {
      temperature: Number(temperature ?? 0.7),
      topP: 0.95,
      maxOutputTokens: Number(maxTokens || 2048),
    },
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
  const text = data?.candidates?.[0]?.content?.parts
    ?.map((p) => p.text || '')
    .join('')
    .trim();

  if (!text) {
    throw new Error('Empty response returned from Gemini API');
  }

  return { text, modelName: cleanModel, providerType: 'gemini' };
};

module.exports = { generateContent };
