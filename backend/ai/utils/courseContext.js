/**
 * ============================================================
 * SmartLearn AI System - Grounded Course Context & Access Helper
 * ============================================================
 *
 * Centralizes course/lesson access checks, keyword-ranked RAG context
 * retrieval (notes + unit info + video transcripts), and ownership assertions.
 */

const Course = require('../../models/Course');
const Module = require('../../models/Module');
const Lesson = require('../../models/Lesson');
const Enrollment = require('../../models/Enrollment');

const STOPWORDS = new Set([
  'the', 'and', 'for', 'are', 'but', 'not', 'you', 'all', 'can', 'her', 'was',
  'one', 'our', 'out', 'has', 'have', 'had', 'his', 'how', 'man', 'new', 'now',
  'old', 'see', 'two', 'way', 'who', 'did', 'its', 'let', 'put', 'say', 'she',
  'too', 'use', 'that', 'with', 'this', 'will', 'your', 'from', 'they', 'been',
  'have', 'many', 'some', 'them', 'than', 'then', 'when', 'what', 'which',
  'where', 'while', 'about', 'after', 'before', 'between', 'could', 'should',
  'would', 'there', 'their', 'these', 'those', 'into', 'more', 'most', 'other',
  'over', 'such', 'only', 'very', 'well', 'also', 'back', 'just', 'like', 'make',
  'each', 'much', 'even', 'want', 'because', 'does', 'doing', 'done', 'using',
  'used', 'lesson', 'course', 'module', 'unit', 'explain', 'please', 'help',
  'tell', 'give', 'what', 'mean', 'means',
]);

/** Tokenize text into normalized content words, filtering short tokens and stopwords. */
const tokenize = (text) =>
  String(text || '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]+/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 2 && !STOPWORDS.has(w));

/** Extract highest-frequency domain keywords from text. */
const extractTopKeywords = (text, limit = 12) => {
  const counts = new Map();
  for (const token of tokenize(text)) {
    counts.set(token, (counts.get(token) || 0) + 1);
  }
  return Array.from(counts.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, limit)
    .map(([word]) => word);
};

/** Return true if user is admin or the course instructor. */
const isCourseManager = (user, course) =>
  Boolean(user && course && (user.role === 'admin' || String(course.instructor) === String(user._id)));

/** Verify course exists and user is admin or owning instructor. */
const assertCourseManager = async (user, courseId) => {
  if (!courseId) {
    return { ok: false, status: 400, message: 'courseId is required.' };
  }
  const course = await Course.findById(courseId);
  if (!course) {
    return { ok: false, status: 404, message: 'Course not found.' };
  }
  if (!isCourseManager(user, course)) {
    return {
      ok: false,
      status: 403,
      message: 'Only the course instructor or an admin can perform this AI action on this course.',
    };
  }
  return { ok: true, course };
};

/**
 * Check whether `user` may read `lesson` content for AI tools.
 * Enforces manager bypass, release schedule, free preview, and active enrollment.
 */
const checkLessonAccessForAI = async (user, lesson) => {
  if (!lesson) {
    return { ok: false, status: 404, message: 'Lesson not found.' };
  }
  const mod = await Module.findById(lesson.module);
  const course = mod ? await Course.findById(mod.course) : null;
  if (!course) {
    return { ok: false, status: 404, message: 'Course not found for this lesson.' };
  }

  const manager = isCourseManager(user, course);
  if (manager) {
    return { ok: true, course, module: mod, isManager: true };
  }

  const now = new Date();
  if (lesson.releaseAt && new Date(lesson.releaseAt) > now) {
    return { ok: false, status: 403, message: 'This lecture has not been released yet.' };
  }
  if (lesson.availableUntil && new Date(lesson.availableUntil) < now) {
    return { ok: false, status: 403, message: 'This lecture is no longer available.' };
  }
  if (lesson.isFreePreview) {
    return { ok: true, course, module: mod, isManager: false };
  }

  const enrollment = user?._id
    ? await Enrollment.findOne({ user: user._id, course: course._id })
    : null;
  if (!enrollment || enrollment.status === 'dropped') {
    return { ok: false, status: 403, message: 'Enroll in this course to use AI on its lectures.' };
  }

  return { ok: true, course, module: mod, isManager: false };
};

/** Combine unit info, lecture notes, and transcript text cleanly for a single lesson. */
const extractLessonText = (lesson) => {
  if (!lesson) return '';
  let transcript = String(lesson.transcriptText || '').trim();
  if (!transcript && Array.isArray(lesson.transcriptCues) && lesson.transcriptCues.length > 0) {
    transcript = lesson.transcriptCues
      .map((cue) => (cue && cue.text ? String(cue.text).trim() : ''))
      .filter(Boolean)
      .join(' ');
  }

  return [
    lesson.lessonInfo ? `Unit Summary: ${String(lesson.lessonInfo).trim()}` : '',
    lesson.content ? `Lecture Notes:\n${String(lesson.content).trim()}` : '',
    transcript ? `Transcript:\n${transcript}` : '',
  ]
    .filter(Boolean)
    .join('\n\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
};

const isLessonCurrentlyAvailable = (lesson, now) => {
  if (lesson.releaseAt && new Date(lesson.releaseAt) > now) return false;
  if (lesson.availableUntil && new Date(lesson.availableUntil) < now) return false;
  return true;
};

/**
 * Retrieve ordered, access-checked, keyword-ranked course context for AI prompts.
 */
const buildCourseContextForAI = async ({
  user,
  courseId = null,
  lessonId = null,
  query = '',
  maxChars = 14000,
  requireManage = false,
}) => {
  let resolvedCourseId = courseId;
  let activeLesson = null;

  if (lessonId) {
    activeLesson = await Lesson.findById(lessonId);
    if (!activeLesson) {
      return { ok: false, status: 404, message: 'Lesson not found.' };
    }
    const access = await checkLessonAccessForAI(user, activeLesson);
    if (!access.ok) {
      return access;
    }
    resolvedCourseId = resolvedCourseId || access.course._id;
  }

  if (!resolvedCourseId) {
    return {
      ok: true,
      course: null,
      activeLesson: null,
      accessibleLessons: [],
      orderedLessons: [],
      totalLessons: 0,
      contextText: '',
      isManager: false,
    };
  }

  const course = await Course.findById(resolvedCourseId);
  if (!course) {
    return { ok: false, status: 404, message: 'Course not found.' };
  }

  const manager = isCourseManager(user, course);
  if (requireManage && !manager) {
    return {
      ok: false,
      status: 403,
      message: 'Only the course instructor or an admin can perform this AI action on this course.',
    };
  }

  const enrollment = !manager && user?._id
    ? await Enrollment.findOne({ user: user._id, course: course._id })
    : null;
  const hasEnrollment = Boolean(enrollment && enrollment.status !== 'dropped');

  const modules = (await Module.find({ course: course._id })).sort(
    (a, b) => Number(a.order || 0) - Number(b.order || 0)
  );
  const moduleIds = modules.map((m) => m._id);
  const moduleOrderMap = new Map(modules.map((m, idx) => [String(m._id), idx]));

  const allLessons = moduleIds.length ? await Lesson.find({ module: { $in: moduleIds } }) : [];
  const orderedLessons = allLessons.sort((a, b) => {
    const modDiff =
      (moduleOrderMap.get(String(a.module)) ?? 0) - (moduleOrderMap.get(String(b.module)) ?? 0);
    if (modDiff !== 0) return modDiff;
    return Number(a.order || 0) - Number(b.order || 0);
  });

  const now = new Date();
  const accessibleLessons = orderedLessons.filter((lesson) => {
    if (manager) return true;
    if (!isLessonCurrentlyAvailable(lesson, now)) return false;
    return hasEnrollment || Boolean(lesson.isFreePreview);
  });

  if (!manager && !hasEnrollment && accessibleLessons.length === 0) {
    return {
      ok: false,
      status: 403,
      message: 'Enroll in this course to ask course-grounded AI questions.',
    };
  }

  // Keyword-rank lessons against user query while prioritizing activeLesson first
  const queryTokens = new Set(tokenize(query));
  const rankedLessons = accessibleLessons
    .map((lesson, idx) => {
      const body = extractLessonText(lesson);
      let score = 0;
      if (activeLesson && String(lesson._id) === String(activeLesson._id)) {
        score += 10000;
      }
      if (queryTokens.size > 0) {
        const titleLower = String(lesson.title || '').toLowerCase();
        const bodyLower = body.toLowerCase();
        for (const tok of queryTokens) {
          if (titleLower.includes(tok)) score += 8;
          if (bodyLower.includes(tok)) score += 2;
        }
      }
      return { lesson, body, score, idx };
    })
    .sort((a, b) => (b.score !== a.score ? b.score - a.score : a.idx - b.idx));

  const outcomesText = Array.isArray(course.learningOutcomes) && course.learningOutcomes.length > 0
    ? course.learningOutcomes.filter(Boolean).join('; ')
    : '';

  const headerLines = [
    `Course Title: ${course.title}`,
    course.category || course.level
      ? `Category / Level: ${[course.category, course.level].filter(Boolean).join(' • ')}`
      : '',
    course.description ? `Course Overview: ${String(course.description).trim().slice(0, 800)}` : '',
    outcomesText ? `Learning Outcomes: ${outcomesText.slice(0, 600)}` : '',
  ].filter(Boolean);

  let contextText = headerLines.join('\n');
  for (const item of rankedLessons) {
    const contentPart = item.body || '(No text notes or transcript recorded for this unit.)';
    const block = `\n\n### Lesson: ${item.lesson.title}\n${contentPart}`;
    if (contextText.length + block.length <= maxChars) {
      contextText += block;
    } else {
      const remaining = maxChars - contextText.length;
      if (remaining > 180) {
        contextText += `${block.slice(0, remaining - 3)}...`;
      }
      break;
    }
  }

  return {
    ok: true,
    course,
    activeLesson,
    accessibleLessons,
    orderedLessons,
    totalLessons: orderedLessons.length,
    contextText: contextText.trim(),
    isManager: manager,
  };
};

module.exports = {
  tokenize,
  extractTopKeywords,
  isCourseManager,
  assertCourseManager,
  checkLessonAccessForAI,
  extractLessonText,
  buildCourseContextForAI,
};
