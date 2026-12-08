/**
 * ============================================================
 * SmartLearn LMS - Media & Transcript utilities
 * ============================================================
 *
 * Parses WebVTT, SRT, "[mm:ss] text" and plain-text transcripts into
 * time-coded cues and keeps the formatting a reader needs:
 *   • speaker labels  — WebVTT <v Name> tags or "Name:" prefixes
 *   • line breaks inside a cue
 *   • emphasis        — <b>, <i>, <u> (everything else is stripped, never rendered as HTML)
 *   • sound cues      — [Music], (applause), ♪ … ♪
 * and groups cues into readable paragraphs for the "Reading" view.
 */

import API from '../api/axios';

/* ------------------------------------------------------------ media helpers */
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

export const isYouTubeUrl = (url = '') => url.includes('youtube.com') || url.includes('youtu.be');

export const isLocalMediaPath = (url = '') => String(url).startsWith('/media/');

export const formatCueTime = (seconds = 0) => {
  const sec = Math.max(0, Math.floor(Number(seconds) || 0));
  const hrs = Math.floor(sec / 3600);
  const mins = Math.floor((sec % 3600) / 60);
  const rem = sec % 60;
  const mm = String(mins).padStart(2, '0');
  const ss = String(rem).padStart(2, '0');
  return hrs > 0 ? `${hrs}:${mm}:${ss}` : `${mm}:${ss}`;
};

/* ------------------------------------------------------------ parsing */
const parseTimestampToSeconds = (ts) => {
  if (typeof ts === 'number' && !Number.isNaN(ts)) return Math.max(0, ts);
  const clean = String(ts || '')
    .trim()
    .replace(',', '.');
  if (!clean) return null;
  const parts = clean.split(':').map((p) => Number(p));
  if (parts.some((n) => Number.isNaN(n))) return null;
  if (parts.length === 3) return Math.round((parts[0] * 3600 + parts[1] * 60 + parts[2]) * 1000) / 1000;
  if (parts.length === 2) return Math.round((parts[0] * 60 + parts[1]) * 1000) / 1000;
  return Math.round(parts[0] * 1000) / 1000;
};

const TS = '(\\d{1,2}:\\d{2}(?::\\d{2})?(?:[.,]\\d{1,3})?)';
const RANGE_LINE_RE = new RegExp(`^${TS}\\s*-->\\s*${TS}`);
const INLINE_TS_RE = new RegExp(`^[\\[(]?\\s*${TS}\\s*[\\])]?[\\s:-]+(.+)$`);
const SPEAKER_PREFIX_RE = /^([A-Z][\w.'-]*(?:\s[A-Z][\w.'-]*){0,2}|[A-Z0-9 .'-]{2,24}):\s+(.+)$/s;
const VOICE_TAG_RE = /^<v(?:\.[\w.-]+)?\s+([^>]+)>/i;

const ROLE_WORDS = /^(instructor|teacher|professor|lecturer|student|host|speaker|narrator|interviewer|guest|moderator|q|a)$/i;

/** "DR. RAHMAN", "Ayesha Khan", "Prof. Lee", "Instructor" → speaker; "Remember" → not. */
const looksLikeSpeaker = (label = '') => {
  const words = label.trim().split(/\s+/);
  if (words.length > 3) return false;
  if (/^[A-Z0-9 .'-]{2,24}$/.test(label) && /[A-Z]{2}/.test(label)) return true; // ALL CAPS
  if (/^(dr|mr|mrs|ms|prof)\.?$/i.test(words[0]) && words.length >= 2) return true;
  if (words.length >= 2 && words.every((w) => /^[A-Z][a-z'.-]+$/.test(w))) return true;
  return words.length === 1 && ROLE_WORDS.test(words[0]);
};

/** Pulls a speaker from "<v Name>" or "Name: " and returns { speaker, text }. */
const extractSpeaker = (raw) => {
  let text = String(raw || '').trim();
  let speaker = '';
  const voice = text.match(VOICE_TAG_RE);
  if (voice) {
    speaker = voice[1].trim();
    text = text.replace(VOICE_TAG_RE, '').replace(/<\/v>/gi, '').trim();
  } else {
    const pref = text.match(SPEAKER_PREFIX_RE);
    if (pref && looksLikeSpeaker(pref[1])) {
      speaker = pref[1].trim();
      text = pref[2].trim();
    }
  }
  return { speaker, text };
};

/** Normalises whitespace while keeping intentional line breaks. */
const tidy = (t) =>
  String(t || '')
    .replace(/<\d{1,2}:\d{2}(?::\d{2})?[.,]\d{1,3}>/g, '') // WebVTT karaoke timestamps
    .replace(/<\/?c(\.[\w.-]+)?>/gi, '') // class spans
    .replace(/<\/?(ruby|rt|lang)[^>]*>/gi, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .split('\n')
    .map((l) => l.replace(/\s+/g, ' ').trim())
    .filter(Boolean)
    .join('\n');

const finalizeCues = (cues, durationSeconds) => {
  const sorted = cues
    .filter((c) => c.text)
    .sort((a, b) => a.start - b.start)
    .map((c, i) => ({ ...c, index: i }));
  for (let i = 0; i < sorted.length; i += 1) {
    const next = sorted[i + 1];
    if (!Number.isFinite(sorted[i].end) || sorted[i].end <= sorted[i].start) {
      sorted[i].end = next
        ? Math.max(sorted[i].start + 0.5, next.start)
        : Math.max(sorted[i].start + 4, Number(durationSeconds) || sorted[i].start + 6);
    }
  }
  return sorted;
};

/**
 * Parse a raw transcript (VTT / SRT / timestamped / plain) into cues.
 * @returns {{index:number,start:number,end:number,text:string,speaker:string}[]}
 */
export const parseTranscriptClient = (rawText = '', durationSeconds = 0) => {
  const trimmed = String(rawText || '')
    .replace(/^﻿/, '')
    .replace(/\r\n?/g, '\n')
    .trim();
  if (!trimmed) return [];
  const lines = trimmed.split('\n');

  // 1. WebVTT / SRT cue blocks
  const rangeCues = [];
  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i].trim();
    if (/^(NOTE|STYLE|REGION)\b/.test(line)) {
      while (i < lines.length && lines[i].trim() !== '') i += 1;
      continue;
    }
    const match = line.match(RANGE_LINE_RE);
    if (!match) continue;
    const start = parseTimestampToSeconds(match[1]);
    const end = parseTimestampToSeconds(match[2]);
    const textParts = [];
    let j = i + 1;
    while (j < lines.length && lines[j].trim() !== '' && !RANGE_LINE_RE.test(lines[j].trim())) {
      textParts.push(lines[j]);
      j += 1;
    }
    const { speaker, text } = extractSpeaker(textParts.join('\n'));
    const clean = tidy(text);
    if (start !== null && clean) rangeCues.push({ start, end: end > start ? end : start + 4, text: clean, speaker });
    i = j - 1;
  }
  if (rangeCues.length) return finalizeCues(rangeCues, durationSeconds);

  // 2. "[00:12] text" or "00:12 - text" lines
  const prefixed = [];
  lines.forEach((rawLine) => {
    const line = rawLine.trim();
    if (!line || /^WEBVTT/i.test(line)) return;
    const m = line.match(INLINE_TS_RE);
    if (m) {
      const { speaker, text } = extractSpeaker(m[2]);
      prefixed.push({ start: parseTimestampToSeconds(m[1]), end: NaN, text: tidy(text), speaker });
    } else if (prefixed.length) {
      // continuation line belongs to the previous cue
      prefixed[prefixed.length - 1].text += `\n${tidy(line)}`;
    }
  });
  if (prefixed.length) return finalizeCues(prefixed, durationSeconds);

  // 3. Plain text — spread over the video length by word weight
  let plain = lines.map((l) => l.trim()).filter((l) => l && !/^WEBVTT/i.test(l));
  if (plain.length === 1 && /[.!?]\s/.test(plain[0])) {
    plain = plain[0].split(/(?<=[.!?])\s+/).filter(Boolean);
  }
  const parsed = plain.map((l) => extractSpeaker(l));
  const totalSec = Number(durationSeconds) > 0 ? Number(durationSeconds) : parsed.length * 6;
  const weights = parsed.map((p) => Math.max(2, p.text.split(/\s+/).length));
  const totalWords = weights.reduce((s, w) => s + w, 0) || 1;
  let cursor = 0;
  return parsed.map((p, idx) => {
    const start = cursor;
    cursor += (weights[idx] / totalWords) * totalSec;
    return {
      index: idx,
      start: Math.round(start * 100) / 100,
      end: Math.round((idx === parsed.length - 1 ? totalSec : cursor) * 100) / 100,
      text: tidy(p.text),
      speaker: p.speaker,
    };
  });
};

/** Normalises stored cues from the API (older lessons have no speaker field). */
export const normalizeStoredCues = (stored = []) =>
  finalizeCues(
    stored.map((c) => {
      const base = extractSpeaker(c.text);
      return {
        start: Number(c.start || 0),
        end: Number(c.end || 0),
        text: tidy(base.text),
        speaker: c.speaker || base.speaker || '',
      };
    }),
    0
  );

/* ------------------------------------------------------------ formatting */
const SOUND_RE = /(\[[^\]]{1,40}\]|\((?:music|applause|laughter|silence|inaudible|crosstalk|sighs?|coughs?)[^)]*\)|♪[^♪]*♪)/gi;

/**
 * Splits cue text into safe display segments. Only <b>, <i>, <u> are honoured;
 * any other markup is dropped — nothing is ever injected as HTML.
 * @returns {{text:string,bold?:boolean,italic?:boolean,underline?:boolean,sound?:boolean,br?:boolean}[]}
 */
export const formatCueSegments = (text = '') => {
  const out = [];
  const state = { bold: false, italic: false, underline: false };
  const tagRe = /<\/?([biu])>|<[^>]*>/gi;
  String(text)
    .split('\n')
    .forEach((line, li) => {
      if (li > 0) out.push({ text: '', br: true });
      let last = 0;
      let m;
      const pushText = (t) => {
        if (!t) return;
        t.split(SOUND_RE).forEach((part) => {
          if (!part) return;
          const isSound = SOUND_RE.test(part);
          SOUND_RE.lastIndex = 0;
          out.push({ text: part, ...state, sound: isSound });
        });
      };
      // eslint-disable-next-line no-cond-assign
      while ((m = tagRe.exec(line)) !== null) {
        pushText(line.slice(last, m.index));
        if (m[1]) {
          const key = { b: 'bold', i: 'italic', u: 'underline' }[m[1].toLowerCase()];
          state[key] = !m[0].startsWith('</');
        }
        last = m.index + m[0].length;
      }
      pushText(line.slice(last));
    });
  return out;
};

/** Plain text of a cue (for search and caption fallbacks). */
export const cuePlainText = (text = '') =>
  formatCueSegments(text)
    .map((s) => (s.br ? ' ' : s.text))
    .join('')
    .trim();

/**
 * Groups cues into reading paragraphs: a new paragraph starts when the
 * speaker changes, after a pause longer than `gapSeconds`, or when the
 * paragraph grows past `maxWords`.
 */
export const groupCuesIntoParagraphs = (cues = [], { gapSeconds = 2.5, maxWords = 70 } = {}) => {
  const paragraphs = [];
  let current = null;
  cues.forEach((cue, i) => {
    const prev = cues[i - 1];
    const words = cuePlainText(cue.text).split(/\s+/).length;
    const speakerChanged = cue.speaker && (!current || cue.speaker !== current.speaker);
    const longGap = prev && cue.start - prev.end > gapSeconds;
    const tooLong = current && current.words + words > maxWords && /[.!?]["')\]]?$/.test(cuePlainText(prev?.text || ''));
    if (!current || speakerChanged || longGap || tooLong) {
      current = { start: cue.start, speaker: cue.speaker || current?.speaker || '', cues: [], words: 0 };
      paragraphs.push(current);
    }
    current.cues.push(cue);
    current.words += words;
  });
  return paragraphs;
};
