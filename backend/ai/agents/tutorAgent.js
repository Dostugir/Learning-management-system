/**
 * ============================================================
 * SmartLearn AI Agent - Academic Tutor Agent
 * ============================================================
 *
 * Orchestrates RAG Course Tutor + optional Student Study Path analysis
 * using Course/Module/Lesson context from MySQL.
 */

const Course = require('../../models/Course');
const Module = require('../../models/Module');
const Lesson = require('../../models/Lesson');
const Enrollment = require('../../models/Enrollment');
const Grade = require('../../models/Grade');
const { assertCapabilityEnabled } = require('../capabilityManager');
const { runRagTutorSkill } = require('../skills/ragTutorSkill');
const { runStudyPlanSkill } = require('../skills/studyPlanSkill');

const runTutorAgent = async ({ message, courseId, includeStudyTips = false }, user) => {
  const agentCap = await assertCapabilityEnabled('agent:tutor');

  let courseTitle = 'General Learning Assistant';
  let context = '';

  if (courseId) {
    const course = await Course.findById(courseId);
    if (course) {
      courseTitle = course.title;
      const modules = await Module.find({ course: courseId });
      const moduleIds = modules.map((m) => m._id);
      const lessons = moduleIds.length
        ? await Lesson.find({ module: { $in: moduleIds } }).limit(5)
        : [];
      context = lessons
        .map((l) => `Lesson: ${l.title}\nContent: ${l.content || ''}`)
        .join('\n---\n');
    }
  }

  const effectiveQuestion = agentCap.systemPromptOverride
    ? `[Agent Guidance: ${agentCap.systemPromptOverride}]\n\n${message}`
    : message;

  const tutorRes = await runRagTutorSkill({
    question: effectiveQuestion,
    courseContext: context,
    courseTitle,
    overrideProviderId: agentCap.preferredProviderId,
  });

  let studyTip = null;
  if (includeStudyTips && courseId && user?._id) {
    const [enrollment, grades] = await Promise.all([
      Enrollment.findOne({ user: user._id, course: courseId }),
      Grade.find({ user: user._id, course: courseId }),
    ]);
    const avgScore = grades.length
      ? Math.round(grades.reduce((s, g) => s + g.percentage, 0) / grades.length)
      : 80;
    const planRes = await runStudyPlanSkill({
      performanceData: {
        progress: enrollment ? enrollment.progress : 0,
        averageScore: avgScore,
        completedLessonsCount: enrollment ? (enrollment.completedLessons || []).length : 0,
        courseTitle,
      },
      overrideProviderId: agentCap.preferredProviderId,
    });
    studyTip = planRes.data;
  }

  return {
    reply: tutorRes.data,
    courseTitle,
    studyTip,
    meta: {
      agent: 'agent:tutor',
      ...tutorRes.meta,
    },
  };
};

module.exports = { runTutorAgent };
