/**
 * ============================================================
 * SmartLearn LMS - Lecture Scheduling Controller
 * ============================================================
 *
 * Two kinds of scheduled events make up a learner's calendar:
 *  1. Lecture sessions (live class, video premiere, office hours) stored in
 *     `lecture_sessions`, optionally repeating weekly as a series.
 *  2. Recorded lecture releases: lessons with a `releaseAt` time unlock
 *     automatically (drip release) and notify enrolled students.
 *
 * Rules: only the course instructor or an admin schedules; sessions must start
 * in the future; an instructor cannot hold two overlapping sessions; enrolled
 * students are notified on create, reschedule and cancel; reminders and
 * live/completed status changes are handled by services/scheduler.js.
 *
 * @module controllers/scheduleController
 */

const crypto = require('crypto');
const LectureSession = require('../models/LectureSession');
const Course = require('../models/Course');
const Module = require('../models/Module');
const Lesson = require('../models/Lesson');
const Enrollment = require('../models/Enrollment');
const { createNotification } = require('../utils/helpers');
const User = require('../models/User');
const { queueUserEmail } = require('../services/mailer');
const { getPlatformSettings } = require('../utils/settingsHelper');
const { recordAudit } = require('../utils/audit');

const DAY = 24 * 60 * 60 * 1000;
const TYPE_LABEL = { live: 'Live class', premiere: 'Video premiere', office_hours: 'Office hours' };

const endOf = (s) => new Date(new Date(s.startAt).getTime() + Number(s.durationMinutes || 60) * 60000);

const fmt = (d) =>
  new Date(d).toLocaleString('en-GB', {
    weekday: 'short',
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
    timeZone: process.env.APP_TIMEZONE || 'Asia/Dhaka',
  });

const ownsCourse = (user, course) => user.role === 'admin' || String(course.instructor) === String(user._id);

/** Courses visible on the caller's calendar. */
const coursesForUser = async (user) => {
  if (user.role === 'admin') return Course.find({});
  if (user.role === 'instructor') return Course.find({ instructor: user._id });
  const enrollments = await Enrollment.find({ user: user._id });
  const ids = enrollments.filter((e) => e.status !== 'dropped').map((e) => e.course);
  return ids.length ? Course.find({ _id: { $in: ids } }) : [];
};

const notifyEnrolled = async (courseId, title, message, type = 'info', link = '/schedule', emailVars = null) => {
  const enrollments = await Enrollment.find({ course: courseId });
  const active = enrollments.filter((e) => e.status !== 'dropped');
  await Promise.all(active.map((e) => createNotification(e.user, title, message, type, link)));
  if (emailVars && active.length) {
    const users = await User.find({ _id: { $in: active.map((e) => e.user) } });
    users.forEach((u) => queueUserEmail('lecture.scheduled', u, emailVars));
  }
  return active.length;
};

/** Returns the first session of `instructorId` overlapping [start, end), ignoring `excludeIds`. */
const findConflict = async (instructorId, start, end, excludeIds = []) => {
  const windowStart = new Date(start.getTime() - 8 * 60 * 60000);
  const candidates = await LectureSession.find({
    instructor: instructorId,
    startAt: { $gte: windowStart, $lt: end },
  });
  return candidates.find(
    (s) =>
      s.status !== 'cancelled' &&
      !excludeIds.includes(String(s._id)) &&
      new Date(s.startAt) < end &&
      endOf(s) > start
  );
};

const serializeSession = (s, courseTitle, canSeeLink) => ({
  kind: 'session',
  _id: s._id,
  title: s.title,
  description: s.description || '',
  sessionType: s.sessionType,
  typeLabel: TYPE_LABEL[s.sessionType] || 'Session',
  courseId: String(s.course),
  courseTitle,
  lessonId: s.lesson || null,
  startAt: s.startAt,
  endAt: endOf(s),
  durationMinutes: s.durationMinutes,
  status: s.status,
  seriesId: s.seriesId || null,
  meetingUrl: canSeeLink ? s.meetingUrl || '' : '',
  recordingLesson: s.recordingLesson || null,
});

/**
 * Unified calendar: sessions + scheduled lecture releases
 * @route GET /api/schedule/my?from=ISO&to=ISO
 * @access Private
 */
const getMySchedule = async (req, res) => {
  try {
    const from = req.query.from ? new Date(req.query.from) : new Date(Date.now() - DAY);
    const to = req.query.to ? new Date(req.query.to) : new Date(Date.now() + 30 * DAY);
    if (Number.isNaN(from.getTime()) || Number.isNaN(to.getTime()) || to <= from) {
      return res.status(400).json({ success: false, message: 'Invalid date range.' });
    }

    const courses = await coursesForUser(req.user);
    const courseIds = courses.map((c) => c._id);
    const titleById = new Map(courses.map((c) => [String(c._id), c.title]));
    if (courseIds.length === 0) {
      return res.status(200).json({ success: true, from, to, events: [] });
    }

    const sessions = await LectureSession.find({
      course: { $in: courseIds },
      startAt: { $gte: from, $lt: to },
    }).sort({ startAt: 1 });

    const modules = await Module.find({ course: { $in: courseIds } });
    const courseByModule = new Map(modules.map((m) => [String(m._id), String(m.course)]));
    const releases = modules.length
      ? await Lesson.find({ module: { $in: modules.map((m) => m._id) }, releaseAt: { $gte: from, $lt: to } })
      : [];

    const events = [
      ...sessions.map((s) => serializeSession(s, titleById.get(String(s.course)) || '', true)),
      ...releases.map((l) => {
        const courseId = courseByModule.get(String(l.module));
        return {
          kind: 'release',
          _id: `release-${l._id}`,
          lessonId: l._id,
          title: l.title,
          typeLabel: 'Lecture release',
          courseId,
          courseTitle: titleById.get(courseId) || '',
          startAt: l.releaseAt,
          endAt: l.releaseAt,
          status: new Date(l.releaseAt) <= new Date() ? 'released' : 'scheduled',
          durationMinutes: Number(l.duration || 0),
        };
      }),
    ].sort((a, b) => new Date(a.startAt) - new Date(b.startAt));

    res.status(200).json({ success: true, from, to, events });
  } catch (error) {
    console.error('Error in getMySchedule:', error);
    res.status(500).json({ success: false, message: 'Failed to load schedule.' });
  }
};

/**
 * @route GET /api/schedule/course/:courseId
 * @access Private (enrolled, owner or admin)
 */
const getCourseSessions = async (req, res) => {
  try {
    const course = await Course.findById(req.params.courseId);
    if (!course) return res.status(404).json({ success: false, message: 'Course not found.' });
    const manager = ownsCourse(req.user, course);
    if (!manager) {
      const e = await Enrollment.findOne({ user: req.user._id, course: course._id });
      if (!e || e.status === 'dropped') {
        return res.status(403).json({ success: false, message: 'Enroll to see this course schedule.' });
      }
    }
    const sessions = await LectureSession.find({ course: course._id }).sort({ startAt: 1 });
    res.status(200).json({
      success: true,
      sessions: sessions.map((s) => serializeSession(s, course.title, true)),
    });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Failed to load course sessions.' });
  }
};

/**
 * Create one session or a weekly series
 * @route POST /api/schedule/sessions
 * @body { courseId, title, description?, sessionType?, startAt, durationMinutes?, meetingUrl?, lessonId?, repeatWeeks? }
 * @access Private (Instructor / Admin, course owner)
 */
const createSession = async (req, res) => {
  try {
    const settings = await getPlatformSettings();
    if (!settings.allowLectureScheduling && req.user.role !== 'admin') {
      return res.status(403).json({ success: false, message: 'Lecture scheduling is currently turned OFF by the Admin.' });
    }
    const {
      courseId,
      title,
      description = '',
      sessionType = 'live',
      startAt,
      durationMinutes = 60,
      meetingUrl = '',
      lessonId = null,
      repeatWeeks = 1,
    } = req.body;

    const course = await Course.findById(courseId);
    if (!course) return res.status(404).json({ success: false, message: 'Course not found.' });
    if (!ownsCourse(req.user, course)) {
      return res.status(403).json({ success: false, message: 'You can only schedule lectures for your own courses.' });
    }
    if (sessionType === 'live' && !meetingUrl) {
      return res.status(400).json({ success: false, message: 'Live classes need a meeting link (Zoom, Meet, Teams…).' });
    }
    if (lessonId) {
      const lesson = await Lesson.findById(lessonId);
      const mod = lesson ? await Module.findById(lesson.module) : null;
      if (!mod || String(mod.course) !== String(course._id)) {
        return res.status(400).json({ success: false, message: 'The linked lesson does not belong to this course.' });
      }
    }

    const first = new Date(startAt);
    if (first.getTime() < Date.now() + 60 * 1000) {
      return res.status(400).json({ success: false, message: 'Sessions must start in the future.' });
    }
    const weeks = Math.min(16, Math.max(1, Number(repeatWeeks) || 1));
    const duration = Math.min(480, Math.max(10, Number(durationMinutes) || 60));
    const seriesId = weeks > 1 ? crypto.randomUUID() : null;

    // Validate every occurrence before writing anything
    const occurrences = [];
    for (let i = 0; i < weeks; i += 1) {
      const start = new Date(first.getTime() + i * 7 * DAY);
      const end = new Date(start.getTime() + duration * 60000);
      // eslint-disable-next-line no-await-in-loop
      const clash = await findConflict(course.instructor, start, end);
      if (clash) {
        return res.status(409).json({
          success: false,
          message: `Time clash: "${clash.title}" is already scheduled on ${fmt(clash.startAt)}.`,
        });
      }
      occurrences.push(start);
    }

    const created = [];
    for (const start of occurrences) {
      // eslint-disable-next-line no-await-in-loop
      const s = await LectureSession.create({
        course: course._id,
        lesson: lessonId || null,
        instructor: course.instructor,
        title: String(title).trim(),
        description,
        sessionType,
        startAt: start,
        durationMinutes: duration,
        meetingUrl,
        status: 'scheduled',
        seriesId,
      });
      created.push(s);
    }

    const label = TYPE_LABEL[sessionType] || 'Session';
    const when = weeks > 1 ? `${fmt(first)} and weekly for ${weeks} weeks` : fmt(first);
    const notified = await notifyEnrolled(
      course._id,
      `${label} scheduled: ${title}`,
      `"${course.title}" — ${when} (${duration} min).`,
      'info',
      '/schedule',
      { action: `${label} scheduled`, sessionTitle: title, courseTitle: course.title, when, duration: `${duration} minutes` }
    );
    await recordAudit(req, 'schedule.created', {
      entityType: 'lecture_session',
      entityId: created[0]._id,
      summary: `${label} "${title}" for ${course.title} (${weeks} occurrence${weeks > 1 ? 's' : ''})`,
      metadata: { seriesId, notified },
    });

    res.status(201).json({
      success: true,
      message: `${created.length} session${created.length > 1 ? 's' : ''} scheduled; ${notified} student(s) notified.`,
      sessions: created.map((s) => serializeSession(s, course.title, true)),
    });
  } catch (error) {
    console.error('Error in createSession:', error);
    res.status(500).json({ success: false, message: 'Failed to schedule the session.' });
  }
};

/**
 * Reschedule / edit
 * @route PUT /api/schedule/sessions/:id
 * @access Private (owner / admin)
 */
const updateSession = async (req, res) => {
  try {
    const session = await LectureSession.findById(req.params.id);
    if (!session) return res.status(404).json({ success: false, message: 'Session not found.' });
    const course = await Course.findById(session.course);
    if (!course || !ownsCourse(req.user, course)) {
      return res.status(403).json({ success: false, message: 'You can only edit your own sessions.' });
    }
    if (['completed', 'cancelled'].includes(session.status)) {
      return res.status(400).json({ success: false, message: `A ${session.status} session cannot be edited.` });
    }

    const { title, description, sessionType, startAt, durationMinutes, meetingUrl, recordingLesson } = req.body;
    const oldStart = new Date(session.startAt).getTime();
    if (startAt !== undefined) {
      const s = new Date(startAt);
      if (Number.isNaN(s.getTime()) || s.getTime() < Date.now()) {
        return res.status(400).json({ success: false, message: 'New start time must be in the future.' });
      }
      session.startAt = s;
    }
    if (durationMinutes !== undefined) session.durationMinutes = Math.min(480, Math.max(10, Number(durationMinutes)));
    if (title) session.title = String(title).trim();
    if (description !== undefined) session.description = description;
    if (sessionType) session.sessionType = sessionType;
    if (meetingUrl !== undefined) session.meetingUrl = meetingUrl;
    if (recordingLesson !== undefined) session.recordingLesson = recordingLesson || null;

    const start = new Date(session.startAt);
    const clash = await findConflict(session.instructor, start, endOf(session), [String(session._id)]);
    if (clash) {
      return res.status(409).json({
        success: false,
        message: `Time clash: "${clash.title}" is already scheduled on ${fmt(clash.startAt)}.`,
      });
    }

    const rescheduled = start.getTime() !== oldStart;
    if (rescheduled) session.reminderSentAt = null;
    await session.save();

    if (rescheduled) {
      await notifyEnrolled(
        course._id,
        `Rescheduled: ${session.title}`,
        `"${course.title}" — now on ${fmt(session.startAt)} (${session.durationMinutes} min).`,
        'warning',
        '/schedule',
        {
          action: 'Rescheduled',
          sessionTitle: session.title,
          courseTitle: course.title,
          when: fmt(session.startAt),
          duration: `${session.durationMinutes} minutes`,
        }
      );
    }
    await recordAudit(req, 'schedule.updated', {
      entityType: 'lecture_session',
      entityId: session._id,
      summary: `${rescheduled ? 'Rescheduled' : 'Edited'} "${session.title}"`,
    });

    res.status(200).json({ success: true, message: 'Session updated.', session: serializeSession(session, course.title, true) });
  } catch (error) {
    console.error('Error in updateSession:', error);
    res.status(500).json({ success: false, message: 'Failed to update the session.' });
  }
};

/**
 * Cancel one session, or the rest of its series with { wholeSeries: true }
 * @route PUT /api/schedule/sessions/:id/cancel
 * @access Private (owner / admin)
 */
const cancelSession = async (req, res) => {
  try {
    const session = await LectureSession.findById(req.params.id);
    if (!session) return res.status(404).json({ success: false, message: 'Session not found.' });
    const course = await Course.findById(session.course);
    if (!course || !ownsCourse(req.user, course)) {
      return res.status(403).json({ success: false, message: 'You can only cancel your own sessions.' });
    }
    let targets = [session];
    if (req.body?.wholeSeries && session.seriesId) {
      const series = await LectureSession.find({ seriesId: session.seriesId });
      targets = series.filter((s) => s.status === 'scheduled' && new Date(s.startAt) >= new Date(session.startAt));
    }
    targets = targets.filter((s) => s.status === 'scheduled' || s.status === 'live');
    for (const s of targets) {
      s.status = 'cancelled';
      // eslint-disable-next-line no-await-in-loop
      await s.save();
    }
    if (targets.length) {
      await notifyEnrolled(
        course._id,
        `Cancelled: ${session.title}`,
        targets.length > 1
          ? `${targets.length} upcoming sessions of "${session.title}" in "${course.title}" were cancelled.`
          : `"${course.title}" — the session on ${fmt(session.startAt)} was cancelled.`,
        'error',
        '/schedule',
        {
          action: targets.length > 1 ? `Cancelled (${targets.length} sessions)` : 'Cancelled',
          sessionTitle: session.title,
          courseTitle: course.title,
          when: fmt(session.startAt),
          duration: `${session.durationMinutes} minutes`,
        }
      );
    }
    await recordAudit(req, 'schedule.cancelled', {
      entityType: 'lecture_session',
      entityId: session._id,
      summary: `Cancelled ${targets.length} session(s) of "${session.title}"`,
    });
    res.status(200).json({ success: true, message: `${targets.length} session(s) cancelled.`, cancelled: targets.length });
  } catch (error) {
    console.error('Error in cancelSession:', error);
    res.status(500).json({ success: false, message: 'Failed to cancel the session.' });
  }
};

/**
 * Calendar export (iCalendar / .ics) of the caller's next 90 days
 * @route GET /api/schedule/my.ics
 * @access Private
 */
const exportIcs = async (req, res) => {
  try {
    const courses = await coursesForUser(req.user);
    const titleById = new Map(courses.map((c) => [String(c._id), c.title]));
    const from = new Date(Date.now() - DAY);
    const to = new Date(Date.now() + 90 * DAY);
    const sessions = courses.length
      ? await LectureSession.find({ course: { $in: courses.map((c) => c._id) }, startAt: { $gte: from, $lt: to } })
      : [];
    const stamp = (d) => new Date(d).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
    const esc = (t) => String(t || '').replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\n/g, '\\n');
    const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//SmartLearn LMS//Lecture Schedule//EN', 'CALSCALE:GREGORIAN'];
    sessions
      .filter((s) => s.status !== 'cancelled')
      .forEach((s) => {
        lines.push(
          'BEGIN:VEVENT',
          `UID:${s._id}@smartlearn`,
          `DTSTAMP:${stamp(new Date())}`,
          `DTSTART:${stamp(s.startAt)}`,
          `DTEND:${stamp(endOf(s))}`,
          `SUMMARY:${esc(`${TYPE_LABEL[s.sessionType] || 'Session'}: ${s.title}`)}`,
          `DESCRIPTION:${esc(`${titleById.get(String(s.course)) || ''}${s.meetingUrl ? `\nJoin: ${s.meetingUrl}` : ''}`)}`,
          ...(s.meetingUrl ? [`URL:${s.meetingUrl}`] : []),
          'BEGIN:VALARM',
          'TRIGGER:-PT15M',
          'ACTION:DISPLAY',
          'DESCRIPTION:Lecture starts in 15 minutes',
          'END:VALARM',
          'END:VEVENT'
        );
      });
    lines.push('END:VCALENDAR');
    res.setHeader('Content-Type', 'text/calendar; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="smartlearn-schedule.ics"');
    res.status(200).send(lines.join('\r\n'));
  } catch (error) {
    console.error('Error in exportIcs:', error);
    res.status(500).json({ success: false, message: 'Failed to export calendar.' });
  }
};

module.exports = {
  getMySchedule,
  getCourseSessions,
  createSession,
  updateSession,
  cancelSession,
  exportIcs,
  notifyEnrolled,
  endOf,
  fmt,
};
