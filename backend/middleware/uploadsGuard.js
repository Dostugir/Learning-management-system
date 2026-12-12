/**
 * SmartLearn LMS - /uploads access guard
 *
 * - Lesson documents (PDF, Word, slides, sheets, HTML, text) need a signed,
 *   short-lived `?t=` token issued by GET /api/courses/media/preview-document
 *   after the course-access check, so paid material can't be opened by URL.
 * - HTML and SVG are served with `Content-Security-Policy: sandbox`, so an
 *   uploaded page can never run script in the API's origin; HTML opened
 *   directly is also downloaded instead of rendered.
 * - Images (thumbnails, avatars) stay public.
 */
const path = require('path');
const { DOCUMENT_EXTENSIONS } = require('./upload');
const { verifyFileToken } = require('../utils/streamToken');

const ACTIVE_CONTENT = new Set(['.html', '.htm', '.xhtml', '.svg', '.xml']);

const uploadsGuard = (req, res, next) => {
  let fileName;
  try {
    fileName = path.basename(decodeURIComponent(req.path));
  } catch {
    return res.status(400).json({ success: false, message: 'Bad file path.' });
  }
  const ext = path.extname(fileName).toLowerCase();

  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Robots-Tag', 'noindex, nofollow');

  if (ACTIVE_CONTENT.has(ext)) {
    res.setHeader('Content-Security-Policy', "sandbox; default-src 'none'; img-src * data:; style-src 'unsafe-inline' *");
  }

  if (DOCUMENT_EXTENSIONS.has(ext) || ACTIVE_CONTENT.has(ext) && ext !== '.svg') {
    const check = verifyFileToken(String(req.query.t || ''), fileName);
    if (!check.ok) {
      return res.status(403).json({
        success: false,
        message: check.reason === 'expired'
          ? 'This file link has expired. Reopen the lesson to get a fresh link.'
          : 'Lesson files can only be opened from inside the course.',
      });
    }
    res.setHeader('Cache-Control', 'private, no-store');
  }

  if (ext === '.html' || ext === '.htm' || ext === '.xhtml') {
    res.setHeader('Content-Disposition', `attachment; filename="${fileName.replace(/"/g, '')}"`);
  } else {
    res.setHeader('Content-Disposition', 'inline');
  }
  return next();
};

module.exports = { uploadsGuard };
