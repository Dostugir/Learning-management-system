/**
 * ============================================================
 * SmartLearn LMS - Protected Lecture Video Delivery
 * ============================================================
 *
 * Raw lecture videos in backend/media are no longer public files.
 * A signed-in user asks for a short-lived token (bound to the file and to the
 * user) and plays /media/<file>?t=<token>. The token is checked by
 * `mediaGuard` in server.js on every byte-range request.
 *
 * What this protects against: direct links being shared, hot-linking from
 * other sites, simple "save video as" and download managers that do not send
 * byte-range requests, and viewing by users who are not enrolled.
 * What no web app can fully stop: OS-level screen recording or a camera
 * pointed at the screen — that needs DRM (Widevine / FairPlay). The player
 * adds deterrents (moving watermark with the viewer's identity, pause on tab
 * switch, capture-key detection) and this controller logs those events.
 *
 * @module controllers/mediaController
 */

const fs = require('fs');
const path = require('path');
const Lesson = require('../models/Lesson');
const Module = require('../models/Module');
const Course = require('../models/Course');
const User = require('../models/User');
const Enrollment = require('../models/Enrollment');
const { isModuleLockedForUser } = require('../utils/moduleUnlock');
const MediaAccessLog = require('../models/MediaAccessLog');
const { getPlatformSettings, notifyAdmins } = require('../utils/settingsHelper');
const { createStreamToken, verifyStreamToken } = require('../utils/streamToken');
const { clientIp } = require('../utils/audit');

const SITE_NAME = (process.env.SITE_NAME || 'SmartLearn Academy').trim();
const formatFullName = (u) => (u ? `${u.firstName || ''} ${u.lastName || ''}`.trim() : '');

const MEDIA_DIR = path.join(__dirname, '..', 'media');
const CLIENT_EVENTS = new Set([
  'tab_hidden',
  'window_blur',
  'capture_key',
  'context_menu',
  'devtools_open',
  'fullscreen_exit',
  'playback_started',
  'recorder_blocked',
  'watermark_tampered',
  'pip_blocked',
  'print_blocked',
]);

const HIGH_RISK_CAPTURE_EVENTS = new Set([
  'capture_key',
  'recorder_blocked',
  'watermark_tampered',
  'devtools_open',
]);

const isLocalMedia = (url = '') => String(url).startsWith('/media/');
const mediaFileName = (url = '') => path.basename(String(url).split('?')[0]);

const logMedia = async (req, lessonId, event, detail = '') => {
  try {
    await MediaAccessLog.create({
      user: req.user?._id || null,
      lesson: lessonId || null,
      event,
      ipAddress: clientIp(req),
      userAgent: String(req.headers['user-agent'] || '').slice(0, 255),
      detail: String(detail).slice(0, 255),
    });
  } catch (err) {
    console.warn('[media log] skipped:', err.message);
  }
};

/**
 * Decide whether `user` may watch `lesson`. Returns { ok, status, message, course }.
 * Managers (course owner, admin) always may; students need an active enrollment
 * (or a free-preview lesson) and the lesson must be released and not expired.
 */
const checkLessonAccess = async (user, lesson) => {
  const mod = await Module.findById(lesson.module);
  const course = mod ? await Course.findById(mod.course) : null;
  if (!course) return { ok: false, status: 404, message: 'Course not found for this lesson.' };

  const isManager = user.role === 'admin' || String(course.instructor) === String(user._id);
  if (isManager) return { ok: true, course, isManager };

  const now = new Date();
  if (lesson.releaseAt && new Date(lesson.releaseAt) > now) {
    return { ok: false, status: 403, message: 'This lecture has not been released yet.' };
  }
  if (lesson.availableUntil && new Date(lesson.availableUntil) < now) {
    return { ok: false, status: 403, message: 'This lecture is no longer available.' };
  }
  if (lesson.isFreePreview) return { ok: true, course, isManager };

  const enrollment = await Enrollment.findOne({ user: user._id, course: course._id });
  if (!enrollment || enrollment.status === 'dropped') {
    return { ok: false, status: 403, message: 'Enroll in this course to watch its lectures.' };
  }
  const lockCheck = await isModuleLockedForUser({ user, courseId: course._id, moduleId: mod._id });
  if (lockCheck.isLocked) {
    return {
      ok: false,
      status: 403,
      message: `Complete "${lockCheck.lockedByAssignment?.title || 'the required assignment'}" to unlock this module.`,
    };
  }
  return { ok: true, course, isManager };
};

/**
 * @route GET /api/media/lessons/:lessonId/token
 * @access Private
 */
const getLessonStreamToken = async (req, res) => {
  try {
    const lesson = await Lesson.findById(req.params.lessonId);
    if (!lesson) return res.status(404).json({ success: false, message: 'Lesson not found.' });

    const access = await checkLessonAccess(req.user, lesson);
    if (!access.ok) return res.status(access.status).json({ success: false, message: access.message });

    const rawUrl = lesson.videoUrl || lesson.contentUrl || '';
    const settings = await getPlatformSettings();
    const protection = {
      enabled: settings.enableVideoProtection,
      watermark: settings.enableVideoWatermark,
      pauseOnTabSwitch: settings.pauseVideoOnTabSwitch,
    };

    if (!isLocalMedia(rawUrl)) {
      // External (e.g. YouTube) — nothing to sign
      return res.status(200).json({ success: true, external: true, streamUrl: rawUrl, protection });
    }

    const file = mediaFileName(rawUrl);
    if (!fs.existsSync(path.join(MEDIA_DIR, file))) {
      return res.status(404).json({ success: false, message: 'The video file for this lecture is missing.' });
    }

    const minutes = settings.streamTokenMinutes || 15;
    const { token, expiresAt } = createStreamToken(file, req.user._id, minutes, clientIp(req));
    await logMedia(req, lesson._id, 'token_issued', file);

    // Flag the same account streaming from several networks at once (credential sharing)
    const since = new Date(Date.now() - 10 * 60 * 1000);
    const recent = await MediaAccessLog.find({ user: req.user._id, event: 'token_issued', createdAt: { $gte: since } });
    const ips = new Set(recent.map((r) => r.ipAddress).filter(Boolean));
    if (ips.size >= 3) {
      await logMedia(req, lesson._id, 'suspicious_multi_ip', `${ips.size} networks in 10 min`);
      await notifyAdmins(
        'Possible Account Sharing',
        `${req.user.firstName} ${req.user.lastName} (${req.user.email}) requested lecture streams from ${ips.size} different networks within 10 minutes.`,
        'warning',
        '/admin?tab=security'
      );
    }

    const instructorDoc = access.course?.instructor
      ? await User.findById(access.course.instructor)
      : null;
    const instructorName = formatFullName(instructorDoc);

    res.status(200).json({
      success: true,
      external: false,
      streamUrl: `/media/${file}?t=${encodeURIComponent(token)}`,
      expiresAt,
      protection,
      watermark: instructorName,
      watermarkInstructor: instructorName,
      watermarkSite: SITE_NAME,
    });
  } catch (error) {
    console.error('Error in getLessonStreamToken:', error);
    res.status(500).json({ success: false, message: 'Could not prepare the video stream.' });
  }
};

/**
 * Preview token for a freshly uploaded file (lesson editor), managers only.
 * @route GET /api/media/preview-token?file=<filename>
 * @access Private (Instructor / Admin)
 */
const getPreviewToken = async (req, res) => {
  try {
    const file = mediaFileName(req.query.file || '');
    if (!file || !fs.existsSync(path.join(MEDIA_DIR, file))) {
      return res.status(404).json({ success: false, message: 'Video file not found.' });
    }
    const settings = await getPlatformSettings();
    const instructorName = formatFullName(req.user);
    const { token, expiresAt } = createStreamToken(file, req.user._id, 30, clientIp(req));
    res.status(200).json({
      success: true,
      streamUrl: `/media/${file}?t=${encodeURIComponent(token)}`,
      expiresAt,
      protection: {
        enabled: settings.enableVideoProtection,
        watermark: settings.enableVideoWatermark,
        pauseOnTabSwitch: settings.pauseVideoOnTabSwitch,
      },
      watermark: instructorName,
      watermarkInstructor: instructorName,
      watermarkSite: SITE_NAME,
    });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Could not prepare the preview.' });
  }
};

/**
 * Player-reported protection events (tab switch, capture key, devtools…)
 * @route POST /api/media/events
 * @access Private
 */
const reportMediaEvent = async (req, res) => {
  const { lessonId = null, event, detail = '' } = req.body || {};
  if (!CLIENT_EVENTS.has(event)) {
    return res.status(400).json({ success: false, message: 'Unknown media event.' });
  }
  await logMedia(req, lessonId, event, detail);

  if (HIGH_RISK_CAPTURE_EVENTS.has(event) && req.user) {
    try {
      const since = new Date(Date.now() - 10 * 60 * 1000);
      const recentRiskCount = await MediaAccessLog.countDocuments({
        user: req.user._id,
        event,
        createdAt: { $gte: since },
      });
      if (recentRiskCount === 3) {
        await notifyAdmins(
          'Screen Recording / Capture Attempt Detected',
          `${req.user.firstName} ${req.user.lastName} (${req.user.email}) triggered "${event}" ${recentRiskCount} times in 10 minutes.`,
          'warning',
          '/admin?tab=security'
        );
      }
    } catch (err) {
      console.warn('[media capture alert] skipped:', err.message);
    }
  }

  res.status(201).json({ success: true });
};

/**
 * Express middleware placed in front of the static /media folder.
 * When protection is ON every request needs a valid IP-bound token for that file,
 * must be a byte-range request from a browser <video> element, and is never cached.
 */
const mediaGuard = async (req, res, next) => {
  try {
    const settings = await getPlatformSettings();
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, private');
    res.setHeader('Pragma', 'no-cache');
    res.setHeader('Content-Disposition', 'inline');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Robots-Tag', 'noindex, nofollow');
    if (!settings.enableVideoProtection) return next();

    const file = mediaFileName(req.path);
    const check = verifyStreamToken(String(req.query.t || ''), file, clientIp(req));
    if (!check.ok) {
      return res.status(403).json({ success: false, message: `Video access denied (${check.reason}).` });
    }
    if (!req.headers.range) {
      // Browsers' <video> elements always stream with Range; whole-file grabs do not.
      return res.status(403).json({ success: false, message: 'Direct download of lecture videos is disabled.' });
    }
    if (req.headers['sec-fetch-site'] === 'cross-site') {
      return res.status(403).json({ success: false, message: 'Cross-site lecture video embedding is forbidden.' });
    }
    const dest = req.headers['sec-fetch-dest'];
    if (dest && !['video', 'audio'].includes(dest)) {
      return res.status(403).json({ success: false, message: 'Lecture videos can only be played in the SmartLearn player.' });
    }
    return next();
  } catch (error) {
    return res.status(500).json({ success: false, message: 'Media access check failed.' });
  }
};

/**
 * @route GET /api/media/logs?event=&limit=
 * @access Private (Admin)
 */
const getMediaLogs = async (req, res) => {
  try {
    const filter = {};
    if (req.query.event && req.query.event !== 'all') filter.event = req.query.event;
    const logs = await MediaAccessLog.find(filter)
      .populate('user', 'firstName lastName email')
      .populate('lesson', 'title')
      .sort({ createdAt: -1 })
      .limit(Math.min(500, Number(req.query.limit) || 200));
    const since = new Date(Date.now() - 7 * 24 * 3600 * 1000);
    const lastWeek = await MediaAccessLog.find({ createdAt: { $gte: since } });
    const counts = lastWeek.reduce((acc, l) => {
      acc[l.event] = (acc[l.event] || 0) + 1;
      return acc;
    }, {});
    res.status(200).json({ success: true, logs, last7DaysByEvent: counts });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Failed to load media logs.' });
  }
};

module.exports = {
  checkLessonAccess,
  getLessonStreamToken,
  getPreviewToken,
  reportMediaEvent,
  mediaGuard,
  getMediaLogs,
  isLocalMedia,
};
