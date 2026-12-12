/**
 * SmartLearn LMS - Signed, short-lived, IP-bound video stream tokens
 *
 * token = base64url(resource|userId|expiresAtMs|ipTag).hmacSHA256
 * The token is bound to one lesson, one user, and the viewer's IP, and
 * expires after the admin-configured number of minutes.
 */
const crypto = require('crypto');

const secret = () => `${process.env.JWT_SECRET || 'smartlearn'}::media-stream`;

const sign = (payload) => crypto.createHmac('sha256', secret()).update(payload).digest('base64url');

const normalizeIp = (ip = '') => {
  const clean = String(ip || '').trim().replace(/^::ffff:/i, '');
  if (clean === '::1') return '127.0.0.1';
  return clean;
};

const ipTag = (ip = '') => {
  const norm = normalizeIp(ip);
  if (!norm) return '';
  return crypto.createHash('sha256').update(norm).digest('base64url').slice(0, 8);
};

const createStreamToken = (lessonId, userId, minutes = 15, viewerIp = '') => {
  const expiresAt = Date.now() + Math.max(1, Number(minutes) || 15) * 60 * 1000;
  const tag = ipTag(viewerIp);
  const payload = `${lessonId}|${userId}|${expiresAt}|${tag}`;
  const body = Buffer.from(payload).toString('base64url');
  return { token: `${body}.${sign(payload)}`, expiresAt: new Date(expiresAt) };
};

const verifyStreamToken = (token, lessonId, viewerIp = '') => {
  if (!token || typeof token !== 'string' || !token.includes('.')) return { ok: false, reason: 'missing' };
  const [body, sig] = token.split('.');
  let payload;
  try {
    payload = Buffer.from(body, 'base64url').toString('utf8');
  } catch {
    return { ok: false, reason: 'malformed' };
  }
  const expected = sign(payload);
  const a = Buffer.from(sig || '');
  const b = Buffer.from(expected);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return { ok: false, reason: 'bad_signature' };
  const [tokLesson, userId, exp, tokIpTag = ''] = payload.split('|');
  if (tokLesson !== String(lessonId)) return { ok: false, reason: 'wrong_lesson' };
  if (tokIpTag && viewerIp && tokIpTag !== ipTag(viewerIp)) return { ok: false, reason: 'ip_mismatch' };
  if (Date.now() > Number(exp)) return { ok: false, reason: 'expired' };
  return { ok: true, userId };
};

/**
 * Lesson documents in /uploads (PDF, Word, slides, HTML…) use the same signed
 * format, scoped to one file name and not bound to IP (PDF viewers and
 * downloads may come through a different network path).
 */
const createFileToken = (fileName, userId = 'guest', minutes = 30) =>
  createStreamToken(`doc:${fileName}`, userId, minutes, '');
const verifyFileToken = (token, fileName) => verifyStreamToken(token, `doc:${fileName}`, '');

module.exports = { createStreamToken, verifyStreamToken, createFileToken, verifyFileToken, normalizeIp };
