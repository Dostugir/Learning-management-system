/**
 * ============================================================
 * SmartLearn AI Agent - Academic Tutor Agent
 * ============================================================
 *
 * Orchestrates RAG Course Tutor (with multi-turn history & transcript/notes
 * context) + optional Student Study Path analysis from real MySQL telemetry.
 */

const Enrollment = require('../../models/Enrollment');
const Grade = require('../../models/Grade');
const { assertCapabilityEnabled } = require('../capabilityManager');
const { buildCourseContextForAI } = require('../utils/courseContext');
const { runRagTutorSkill } = require('../skills/ragTutorSkill');
const { runStudyPlanSkill } = require('../skills/studyPlanSkill');

const runTutorAgent = async (
  { message, courseId = null, lessonId = null, history = [], includeStudyTips = false },
  user
) => {
  const agentCap = await assertCapabilityEnabled('agent:tutor');

  if (!message || !String(message).trim()) {
    const err = new Error('Message prompt cannot be empty.');
    err.statusCode = 400;
    throw err;
  }

  let courseTitle = 'General Learning Assistant';
  let lessonTitle = '';
  let contextText = '';
  let resolvedCourseId = courseId || null;
  let orderedLessons = [];

  if (courseId || lessonId) {
    const ctx = await buildCourseContextForAI({
      user,
      courseId,
      lessonId,
      query: message,
      maxChars: 14000,
    });
    if (!ctx.ok) {
      const err = new Error(ctx.message);
      err.statusCode = ctx.status || 403;
      throw err;
    }
    if (ctx.course) {
      courseTitle = ctx.course.title;
      resolvedCourseId = ctx.course._id;
    }
    if (ctx.activeLesson) {
      lessonTitle = ctx.activeLesson.title;
    }
    contextText = ctx.contextText;
    orderedLessons = ctx.orderedLessons;
  }

  const tutorRes = await runRagTutorSkill({
    question: message,
    courseContext: contextText,
    courseTitle,
    lessonTitle,
    history,
    extraSystemInstruction: agentCap.systemPromptOverride,
    overrideProviderId: agentCap.preferredProviderId,
  });

  let studyTip = null;
  let studyTipMeta = null;
  if (includeStudyTips && resolvedCourseId && user?._id) {
    const [enrollment, grades] = await Promise.all([
      Enrollment.findOne({ user: user._id, course: resolvedCourseId }),
      Grade.find({ user: user._id, course: resolvedCourseId }),
    ]);

    if (enrollment && enrollment.status !== 'dropped') {
      const completedSet = new Set((enrollment.completedLessons || []).map(String));
      const remainingLessons = orderedLessons
        .filter((l) => !completedSet.has(String(l._id)))
        .map((l) => l.title)
        .slice(0, 6);
      const hasGrades = grades.length > 0;
      const avgScore = hasGrades
        ? Math.round(grades.reduce((s, g) => s + Number(g.percentage || 0), 0) / grades.length)
        : null;

      const planRes = await runStudyPlanSkill({
        performanceData: {
          progress: Number(enrollment.progress || 0),
          hasGrades,
          averageScore: avgScore,
          completedLessonsCount: completedSet.size,
          totalLessons: orderedLessons.length,
          remainingLessons,
          weakAssessments: grades
            .filter((g) => Number(g.percentage || 0) < 70)
            .map((g) => ({ title: g.letterGrade ? `Graded Submission (${g.percentage}%)` : 'Assessment', percentage: g.percentage }))
            .slice(0, 4),
          courseTitle,
        },
        extraSystemInstruction: agentCap.systemPromptOverride,
        overrideProviderId: agentCap.preferredProviderId,
      });
      studyTip = planRes.data;
      studyTipMeta = planRes.meta;
    }
  }

  const usedFallback = Boolean(tutorRes.meta?.usedFallback || studyTipMeta?.usedFallback);

  return {
    reply: tutorRes.data,
    courseTitle,
    lessonTitle: lessonTitle || null,
    studyTip,
    meta: {
      agent: 'agent:tutor',
      ...tutorRes.meta,
      usedFallback,
    },
  };
};

module.exports = { runTutorAgent };
