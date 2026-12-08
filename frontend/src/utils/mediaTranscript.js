import API from '../api/axios';

export const getBackendOrigin = () => {
  const base = API?.defaults?.baseURL || 'http://localhost:5000/api';
  return base.replace(/\/api\/?$/, '');
};

export const resolveMediaUrl = (url = '') => {
  if (!url) return '';
  if (/^(https?:|blob:|data:)/i.test(url)) return url;
  const origin = getBackendOrigin();
  return url.startsWith('/') ? `${origin}${url}` : `${origin}/${url}`;
};

export const isYouTubeUrl = (url = '') =>
  url.includes('youtube.com') || url.includes('youtu.be');

export const formatCueTime = (seconds = 0) => {
  const sec = Math.max(0, Math.floor(Number(seconds) || 0));
  const hrs = Math.floor(sec / 3600);
  const mins = Math.floor((sec % 3600) / 60);
  const rem = sec % 60;
  const mm = String(mins).padStart(2, '0');
  const ss = String(rem).padStart(2, '0');
  return hrs > 0 ? `${hrs}:${mm}:${ss}` : `${mm}:${ss}`;
};

const parseTimestampToSeconds = (ts) => {
  if (typeof ts === 'number' && !Number.isNaN(ts)) return Math.max(0, ts);
  const clean = String(ts || '')
    .trim()
    .replace(',', '.');
  if (!clean) return null;
  const parts = clean.split(':').map((p) => Number(p));
  if (parts.some((n) => Number.isNaN(n))) return null;
  if (parts.length === 3) {
    return Math.round((parts[0] * 3600 + parts[1] * 60 + parts[2]) * 100) / 100;
  }
  if (parts.length === 2) {
    return Math.round((parts[0] * 60 + parts[1]) * 100) / 100;
  }
  return Math.round(parts[0] * 100) / 100;
};

const RANGE_LINE_RE =
  /^(\d{1,2}:\d{2}(?::\d{2})?(?:[.,]\d{1,3})?)\s*-->\s*(\d{1,2}:\d{2}(?::\d{2})?(?:[.,]\d{1,3})?)/;
const INLINE_TS_RE =
  /^[\[(]?\s*(\d{1,2}:\d{2}(?::\d{2})?(?:[.,]\d{1,3})?)\s*[\])]?[\s:-]+(.+)$/;

export const parseTranscriptClient = (rawText = '', durationSeconds = 0) => {
  const trimmed = String(rawText || '').replace(/\r\n/g, '\n').trim();
  if (!trimmed) return [];

  const lines = trimmed.split('\n');

  const rangeCues = [];
  for (let i = 0; i < lines.length; i++) {
    const match = lines[i].trim().match(RANGE_LINE_RE);
    if (match) {
      const start = parseTimestampToSeconds(match[1]);
      const end = parseTimestampToSeconds(match[2]);
      const textParts = [];
      let j = i + 1;
      while (j < lines.length && lines[j].trim() !== '') {
        if (!RANGE_LINE_RE.test(lines[j].trim())) {
          textParts.push(lines[j].trim());
        }
        j++;
      }
      const cueText = textParts.join(' ').trim();
      if (start !== null && end !== null && cueText) {
        rangeCues.push({
          index: rangeCues.length,
          start,
          end: end > start ? end : start + 4,
          text: cueText,
        });
      }
      i = j;
    }
  }
  if (rangeCues.length > 0) return rangeCues;

  const prefixedCues = [];
  for (const rawLine of lines) {
    const cleanLine = rawLine.trim();
    if (!cleanLine || /^WEBVTT/i.test(cleanLine)) continue;
    const match = cleanLine.match(INLINE_TS_RE);
    if (match) {
      const start = parseTimestampToSeconds(match[1]);
      const text = match[2].trim();
      if (start !== null && text) {
        prefixedCues.push({ index: prefixedCues.length, start, end: start + 5, text });
      }
    }
  }
  if (prefixedCues.length > 0) {
    prefixedCues.sort((a, b) => a.start - b.start);
    for (let i = 0; i < prefixedCues.length; i++) {
      const current = prefixedCues[i];
      const next = prefixedCues[i + 1];
      if (next) {
        current.end = Math.max(current.start + 0.5, next.start);
      } else {
        const total = Number(durationSeconds) > current.start ? Number(durationSeconds) : current.start + 6;
        current.end = Math.round(total * 100) / 100;
      }
      current.index = i;
    }
    return prefixedCues;
  }

  let plainLines = lines.map((l) => l.trim()).filter((l) => l && !/^WEBVTT/i.test(l));
  if (plainLines.length === 1 && plainLines[0].includes('. ')) {
    const sentences = plainLines[0]
      .split(/(?<=[.!?])\s+/)
      .map((s) => s.trim())
      .filter(Boolean);
    if (sentences.length > 1) plainLines = sentences;
  }

  const totalSec = Number(durationSeconds) > 0 ? Number(durationSeconds) : plainLines.length * 6;
  const wordCounts = plainLines.map((l) => Math.max(2, l.split(/\s+/).length));
  const totalWords = wordCounts.reduce((sum, w) => sum + w, 0) || 1;

  let cursor = 0;
  return plainLines.map((text, idx) => {
    const slice = (wordCounts[idx] / totalWords) * totalSec;
    const start = Math.round(cursor * 100) / 100;
    cursor += slice;
    const end = idx === plainLines.length - 1 ? Math.round(totalSec * 100) / 100 : Math.round(cursor * 100) / 100;
    return {
      index: idx,
      start,
      end: Math.max(start + 0.5, end),
      text,
    };
  });
};
