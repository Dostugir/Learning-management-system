/**
 * SmartLearn LMS - Signed, short-lived video stream tokens
 *
 * token = base64url(resource|userId|expiresAtMs).hmacSHA256
 * The token is bound to one lesson and one user and expires after the
 * admin-configured number of minutes, so a copied URL stops working quickly.
 */
const crypto = require('crypto');

const secret = () => `${process.env.JWT_SECRET || 'smartlearn'}::media-stream`;

const sign = (payload) => crypto.createHmac('sha256', secret()).update(payload).digest('base64url');

const createStreamToken = (lessonId, userId, minutes = 15) => {
  const expiresAt = Date.now() + Math.max(1, Number(minutes) || 15) * 60 * 1000;
  const payload = `${lessonId}|${userId}|${expiresAt}`;
  const body = Buffer.from(payload).toString('base64url');
  return { token: `${body}.${sign(payload)}`, expiresAt: new Date(expiresAt) };
};

const verifyStreamToken = (token, lessonId) => {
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
  const [tokLesson, userId, exp] = payload.split('|');
  if (tokLesson !== String(lessonId)) return { ok: false, reason: 'wrong_lesson' };
  if (Date.now() > Number(exp)) return { ok: false, reason: 'expired' };
  return { ok: true, userId };
};

module.exports = { createStreamToken, verifyStreamToken };
