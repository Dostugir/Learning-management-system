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

/** Parse finite numbers safely and clamp within optional bounds. */
const safeNumber = (value, fallback, min = -Infinity, max = Infinity) => {
  if (value === undefined || value === null || value === '') return fallback;
  const n = Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
};

/** Normalize multi-turn chat history into clean `{ role, content }` items. */
const sanitizeHistory = (history, maxTurns = 10) => {
  if (!Array.isArray(history)) return [];
  return history
    .map((item) => {
      if (!item || typeof item !== 'object') return null;
      const rawRole = String(item.role || '').toLowerCase();
      const role = rawRole === 'assistant' || rawRole === 'model' || rawRole === 'ai'
        ? 'assistant'
        : rawRole === 'user'
          ? 'user'
          : null;
      const content = String(item.content || item.text || '').trim();
      if (!role || !content) return null;
      return { role, content: content.slice(0, 2000) };
    })
    .filter(Boolean)
    .slice(-Math.max(1, maxTurns));
};

/** Scan raw text for the first balanced JSON block starting at `startChar`. */
const scanBalancedJsonSlice = (text, openChar, closeChar, fromIndex = 0) => {
  const start = text.indexOf(openChar, fromIndex);
  if (start === -1) return null;

  let depth = 0;
  let inString = false;
  let escaped = false;

  for (let i = start; i < text.length; i += 1) {
    const ch = text[i];
    if (inString) {
      if (escaped) {
        escaped = false;
      } else if (ch === '\\') {
        escaped = true;
      } else if (ch === '"') {
        inString = false;
      }
      continue;
    }

    if (ch === '"') {
      inString = true;
    } else if (ch === openChar) {
      depth += 1;
    } else if (ch === closeChar) {
      depth -= 1;
      if (depth === 0) {
        return text.slice(start, i + 1);
      }
    }
  }
  return null;
};

/**
 * Extract valid JSON payload string from raw LLM output (handles plain JSON,
 * markdown code fences, and prose containing stray brackets like `Note [1]:`).
 */
const extractJsonPayload = (raw, expectedType = 'any') => {
  const trimmed = String(raw || '').trim();
  if (!trimmed) return '';

  // 1. Direct valid JSON
  try {
    const parsed = JSON.parse(trimmed);
    if (
      expectedType === 'any' ||
      (expectedType === 'array' && Array.isArray(parsed)) ||
      (expectedType === 'object' && parsed && !Array.isArray(parsed) && typeof parsed === 'object')
    ) {
      return trimmed;
    }
  } catch {
    // Continue to fenced / balanced extraction
  }

  // 2. Code fence extraction (```json ... ``` or ``` ... ```)
  const fenceRegex = /```(?:json)?\s*([\s\S]*?)```/gi;
  let match;
  while ((match = fenceRegex.exec(trimmed)) !== null) {
    const inner = match[1].trim();
    try {
      const parsed = JSON.parse(inner);
      if (
        expectedType === 'any' ||
        (expectedType === 'array' && Array.isArray(parsed)) ||
        (expectedType === 'object' && parsed && !Array.isArray(parsed) && typeof parsed === 'object')
      ) {
        return inner;
      }
    } catch {
      // Keep scanning inside fence or whole text
    }
  }

  // 3. String-aware balanced scan across candidate `{...}` / `[...]` starts
  const tryOpenChar = (openChar, closeChar, skipFootnotes = false) => {
    let cursor = 0;
    let firstFootnoteMatch = null;
    while (cursor < trimmed.length) {
      const idx = trimmed.indexOf(openChar, cursor);
      if (idx === -1) break;
      const slice = scanBalancedJsonSlice(trimmed, openChar, closeChar, idx);
      if (slice) {
        try {
          const parsed = JSON.parse(slice);
          const isFootnote =
            openChar === '[' &&
            Array.isArray(parsed) &&
            parsed.length <= 2 &&
            parsed.every((item) => typeof item === 'number');
          if (!skipFootnotes || !isFootnote) {
            return { slice, index: idx };
          }
          if (!firstFootnoteMatch) firstFootnoteMatch = { slice, index: idx };
        } catch {
          // Move past this opening bracket and try the next one (e.g. skip prose `[Note]`)
        }
      }
      cursor = idx + 1;
    }
    return firstFootnoteMatch;
  };

  if (expectedType === 'array') {
    return tryOpenChar('[', ']', true)?.slice || tryOpenChar('{', '}')?.slice || trimmed;
  }
  if (expectedType === 'object') {
    return tryOpenChar('{', '}')?.slice || tryOpenChar('[', ']', true)?.slice || trimmed;
  }

  const objMatch = tryOpenChar('{', '}');
  const arrMatch = tryOpenChar('[', ']', true);
  if (arrMatch && (!objMatch || arrMatch.index < objMatch.index)) {
    return arrMatch.slice;
  }
  return objMatch?.slice || arrMatch?.slice || trimmed;
};

/** Backward-compatible alias using robust balanced JSON extraction. */
const stripJsonMarkdown = (raw) => extractJsonPayload(raw, 'any');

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
    temperature: safeNumber(doc.temperature, 0.7, 0, 2),
    maxTokens: safeNumber(doc.maxTokens, 2048, 64, 32768),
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
  safeNumber,
  sanitizeHistory,
  extractJsonPayload,
  stripJsonMarkdown,
  sanitizeProviderForClient,
};
