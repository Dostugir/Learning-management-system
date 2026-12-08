/**
 * ============================================================
 * SmartLearn AI Agent - Curriculum Architect Agent
 * ============================================================
 *
 * Orchestrates lesson summarization and aligned MCQ quiz generation
 * for instructors building or reviewing modules.
 */

const Course = require('../../models/Course');
const Module = require('../../models/Module');
const Lesson = require('../../models/Lesson');
const { assertCapabilityEnabled } = require('../capabilityManager');
const { runSummarizeSkill } = require('../skills/summarizeSkill');
const { runQuizGeneratorSkill } = require('../skills/quizGeneratorSkill');

const runCurriculumAgent = async ({
  courseId,
  topicText = '',
  count = 4,
  difficulty = 'medium',
}) => {
  const agentCap = await assertCapabilityEnabled('agent:curriculum');

  let sourceContent = String(topicText || '').trim();
  let courseTitle = 'Course Curriculum';

  if (!sourceContent && courseId) {
    const course = await Course.findById(courseId);
    if (course) {
      courseTitle = course.title;
      const modules = await Module.find({ course: courseId });
      const moduleIds = modules.map((m) => m._id);
      const lessons = moduleIds.length
        ? await Lesson.find({ module: { $in: moduleIds } }).limit(5)
        : [];
      sourceContent = lessons.map((l) => `${l.title}\n${l.content || ''}`).join('\n\n') || course.description;
    }
  }

  if (!sourceContent) {
    sourceContent = `${courseTitle}: Core concepts, architecture patterns, and applied engineering workflows.`;
  }

  const [summaryRes, quizRes] = await Promise.all([
    runSummarizeSkill({
      text: sourceContent,
      overrideProviderId: agentCap.preferredProviderId,
    }),
    runQuizGeneratorSkill({
      content: sourceContent,
      count: Number(count) || 4,
      difficulty,
      overrideProviderId: agentCap.preferredProviderId,
    }),
  ]);

  return {
    courseTitle,
    summary: summaryRes.data,
    questions: quizRes.data,
    meta: {
      agent: 'agent:curriculum',
      skillsInvoked: ['skill:summarize', 'skill:quiz'],
      providerUsed: quizRes.meta.providerUsed,
      modelUsed: quizRes.meta.modelUsed,
      usedFallback: quizRes.meta.usedFallback && summaryRes.meta.usedFallback,
    },
  };
};

module.exports = { runCurriculumAgent };
