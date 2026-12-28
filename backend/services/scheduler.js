/**
 * SmartLearn LMS - Background scheduler (runs every minute inside the API process)
 *
 *  • Releases scheduled lectures and notifies enrolled students once
 *  • Sends a reminder 15 minutes before each scheduled session
 *  • Moves sessions scheduled → live → completed
 * @module services/scheduler
 */
const Lesson = require('../models/Lesson');
const Module = require('../models/Module');
const Course = require('../models/Course');
const LectureSession = require('../models/LectureSession');
const { createNotification } = require('../utils/helpers');
const User = require('../models/User');
const { queueUserEmail } = require('./mailer');
const { emitToUser } = require('./realtime');

const TICK_MS = 60 * 1000;
const REMINDER_MIN = 15;
let timer = null;
let running = false;

const enrolledUsers = async (courseId) => {
  const Enrollment = require('../models/Enrollment');
  const list = await Enrollment.find({ course: courseId });
  return list.filter((e) => e.status !== 'dropped').map((e) => e.user);
};

const releaseLectures = async (now) => {
  const due = await Lesson.find({ releaseAt: { $lte: now }, releaseNotifiedAt: null }).limit(100);
  for (const lesson of due) {
    const mod = await Module.findById(lesson.module);
    const course = mod ? await Course.findById(mod.course) : null;
    lesson.releaseNotifiedAt = now;
    await lesson.save();
    if (!course) continue;
    const users = await enrolledUsers(course._id);
    await Promise.all(
      users.map((u) =>
        createNotification(
          u,
          'New Lecture Released',
          `"${lesson.title}" is now available in "${course.title}".`,
          'success',
          `/course/${course._id}/learn`
        )
      )
    );
    users.forEach((u) => emitToUser(u, 'schedule:changed', { courseId: String(course._id) }));
  }
  return due.length;
};

const remindSessions = async (now) => {
  const maxLeadWindow = new Date(now.getTime() + 180 * 60000);
  const upcoming = await LectureSession.find({
    status: 'scheduled',
    startAt: { $gte: now, $lte: maxLeadWindow },
    reminderSentAt: null,
  });
  let sent = 0;
  for (const s of upcoming) {
    const leadMin = Math.max(5, Math.min(180, Number(s.reminderMinutes || REMINDER_MIN)));
    const msUntilStart = new Date(s.startAt).getTime() - now.getTime();
    if (msUntilStart > leadMin * 60000) continue;
    s.reminderSentAt = now;
    await s.save();
    sent += 1;
    const course = await Course.findById(s.course);
    const users = await enrolledUsers(s.course);
    const mins = Math.max(1, Math.round(msUntilStart / 60000));
    const msg = `"${s.title}" in "${course?.title || 'your course'}" starts in ${mins} minute(s).`;
    await Promise.all([...users, s.instructor].map((u) => createNotification(u, 'Lecture Starting Soon', msg, 'warning', '/schedule')));
    const people = await User.find({ _id: { $in: [...users, s.instructor] } });
    const appUrl = (process.env.CLIENT_URL || 'http://localhost:5173').split(',')[0].trim();
    people.forEach((p) =>
      queueUserEmail('lecture.reminder', p, {
        sessionTitle: s.title,
        courseTitle: course?.title || 'your course',
        minutes: mins,
        meetingUrl: s.meetingUrl || `${appUrl}/schedule`,
      })
    );
  }
  return sent;
};

const advanceStatuses = async (now) => {
  const active = await LectureSession.find({ status: { $in: ['scheduled', 'live'] }, startAt: { $lte: now } });
  let changed = 0;
  for (const s of active) {
    const end = new Date(new Date(s.startAt).getTime() + Number(s.durationMinutes || 60) * 60000);
    const next = end <= now ? 'completed' : 'live';
    if (next !== s.status) {
      s.status = next;
      await s.save();
      changed += 1;
    }
  }
  return changed;
};

const tick = async () => {
  if (running) return;
  running = true;
  try {
    const now = new Date();
    await releaseLectures(now);
    await remindSessions(now);
    await advanceStatuses(now);
  } catch (error) {
    console.error('[scheduler] tick failed:', error.message);
  } finally {
    running = false;
  }
};

const startScheduler = () => {
  if (timer || process.env.DISABLE_SCHEDULER === 'true') return;
  setTimeout(tick, 5000);
  timer = setInterval(tick, TICK_MS);
  console.log('⏰ Lecture scheduler started (1-minute interval)');
};

module.exports = { startScheduler };
