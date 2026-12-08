/**
 * ============================================================
 * SmartLearn AI System - Base Provider Definitions & Helpers
 * ============================================================
 */

const PROVIDER_CATALOG = [
  {
    id: 'gemini',
    label: 'Google Gemini',
    providerType: 'gemini',
    defaultBaseUrl: 'https://generativelanguage.googleapis.com/v1beta',
    suggestedModels: [
      'gemini-3.5-flash-lite',
      'gemini-3.5-flash',
      'gemini-3.8-flash',
      'gemini-flash-lite-latest',
      'gemini-flash-latest',
    ],
    requiresKey: true,
    docsUrl: 'https://aistudio.google.com/apikey',
  },
  {
    id: 'openai',
    label: 'OpenAI (GPT)',
    providerType: 'openai',
    defaultBaseUrl: 'https://api.openai.com/v1',
    suggestedModels: ['gpt-4o-mini', 'gpt-4o', 'gpt-4.1-mini', 'o3-mini'],
    requiresKey: true,
    docsUrl: 'https://platform.openai.com/api-keys',
  },
  {
    id: 'anthropic',
    label: 'Anthropic Claude',
    providerType: 'anthropic',
    defaultBaseUrl: 'https://api.anthropic.com/v1',
    suggestedModels: ['claude-3-5-haiku-latest', 'claude-3-7-sonnet-latest', 'claude-3-5-sonnet-latest'],
    requiresKey: true,
    docsUrl: 'https://console.anthropic.com/',
  },
  {
    id: 'openai_compatible',
    label: 'OpenAI-Compatible (Groq / DeepSeek / OpenRouter / Ollama)',
    providerType: 'openai_compatible',
    defaultBaseUrl: 'https://api.groq.com/openai/v1',
    suggestedModels: [
      'llama-3.3-70b-versatile',
      'deepseek-chat',
      'openai/gpt-4o-mini',
      'qwen2.5:7b',
    ],
    requiresKey: false,
    docsUrl: '',
  },
];

const PLACEHOLDER_KEYS = new Set([
  'your_gemini_api_key_here',
  'your_openai_api_key_here',
  'your_api_key_here',
]);

const isPlaceholderKey = (key) => {
  if (!key || typeof key !== 'string') return true;
  const trimmed = key.trim();
  return !trimmed || PLACEHOLDER_KEYS.has(trimmed);
};

const isMaskedApiKey = (val) => {
  if (!val || typeof val !== 'string') return true;
  return val.includes('••••') || val.trim() === '';
};

const maskApiKey = (key) => {
  if (isPlaceholderKey(key)) return '';
  const trimmed = key.trim();
  if (trimmed.length <= 10) return '••••' + trimmed.slice(-3);
  return `${trimmed.slice(0, 5)}••••${trimmed.slice(-4)}`;
};

/**
 * Extract valid JSON from raw LLM output (strips markdown fences or leading prose).
 */
const stripJsonMarkdown = (raw) => {
  const noFences = String(raw || '')
    .replace(/```json/gi, '')
    .replace(/```/g, '')
    .trim();

  if (noFences.startsWith('{') || noFences.startsWith('[')) {
    return noFences;
  }

  const firstObj = noFences.indexOf('{');
  const firstArr = noFences.indexOf('[');
  const startIdx =
    firstArr !== -1 && (firstObj === -1 || firstArr < firstObj) ? firstArr : firstObj;
  const endChar = startIdx === firstArr && firstArr !== -1 ? ']' : '}';
  const endIdx = noFences.lastIndexOf(endChar);

  if (startIdx !== -1 && endIdx > startIdx) {
    return noFences.slice(startIdx, endIdx + 1);
  }
  return noFences;
};

/**
 * Sanitize a DB AIProvider document so raw secret keys are never exposed in responses.
 */
const sanitizeProviderForClient = (doc) => {
  if (!doc) return null;
  return {
    _id: doc._id,
    name: doc.name,
    providerType: doc.providerType,
    modelName: doc.modelName,
    maskedApiKey: maskApiKey(doc.apiKey),
    hasApiKey: !isPlaceholderKey(doc.apiKey),
    baseUrl: doc.baseUrl || '',
    temperature: Number(doc.temperature ?? 0.7),
    maxTokens: Number(doc.maxTokens || 2048),
    extraHeaders: doc.extraHeaders || {},
    isActive: Boolean(doc.isActive),
    isEnabled: Boolean(doc.isEnabled),
    lastTestStatus: doc.lastTestStatus || 'untested',
    lastTestMessage: doc.lastTestMessage || '',
    lastTestedAt: doc.lastTestedAt || null,
    createdAt: doc.createdAt,
    updatedAt: doc.updatedAt,
  };
};

module.exports = {
  PROVIDER_CATALOG,
  isPlaceholderKey,
  isMaskedApiKey,
  maskApiKey,
  stripJsonMarkdown,
  sanitizeProviderForClient,
};
