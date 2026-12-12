/**
 * ============================================================
 * SmartLearn AI Agent - Curriculum Architect Agent
 * ============================================================
 *
 * Orchestrates grounded lesson summarization and aligned quiz generation
 * for instructors building or reviewing modules.
 */

const Assessment = require('../../models/Assessment');
const Question = require('../../models/Question');
const { assertCapabilityEnabled } = require('../capabilityManager');
const { buildCourseContextForAI, isCourseManager } = require('../utils/courseContext');
const { runSummarizeSkill } = require('../skills/summarizeSkill');
const { runQuizGeneratorSkill } = require('../skills/quizGeneratorSkill');

const runCurriculumAgent = async (
  {
    courseId = null,
    lessonId = null,
    assessmentId = null,
    topicText = '',
    count = 4,
    difficulty = 'medium',
  },
  user
) => {
  const agentCap = await assertCapabilityEnabled('agent:curriculum');

  let courseTitle = 'Course Curriculum';
  let lessonTitle = '';
  let resolvedCourseId = courseId || null;
  let courseContextText = '';

  if (courseId || lessonId) {
    const ctx = await buildCourseContextForAI({
      user,
      courseId,
      lessonId,
      query: topicText,
      maxChars: 14000,
      requireManage: true,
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
    courseContextText = ctx.contextText;
  }

  const explicitTopic = String(topicText || '').trim();
  const sourceContent = [explicitTopic, courseContextText].filter(Boolean).join('\n\n').trim();

  if (!sourceContent) {
    const err = new Error('Provide topicText, lessonId, or a courseId with content to run Curriculum Architect.');
    err.statusCode = 400;
    throw err;
  }

  const [summaryRes, quizRes] = await Promise.all([
    runSummarizeSkill({
      text: sourceContent,
      lessonTitle,
      courseTitle,
      extraSystemInstruction: agentCap.systemPromptOverride,
      overrideProviderId: agentCap.preferredProviderId,
    }),
    runQuizGeneratorSkill({
      content: sourceContent,
      count: Number(count) || 4,
      difficulty,
      extraSystemInstruction: agentCap.systemPromptOverride,
      overrideProviderId: agentCap.preferredProviderId,
    }),
  ]);

  let finalQuestions = quizRes.data;

  // Optionally persist generated questions to a verified instructor-owned assessment
  if (assessmentId) {
    const assessment = await Assessment.findById(assessmentId);
    if (!assessment) {
      const err = new Error('Target assessment not found.');
      err.statusCode = 404;
      throw err;
    }
    if (resolvedCourseId && String(assessment.course) !== String(resolvedCourseId)) {
      const err = new Error('Assessment does not belong to the specified course.');
      err.statusCode = 400;
      throw err;
    }
    if (!resolvedCourseId) {
      const Course = require('../../models/Course');
      const ownerCourse = await Course.findById(assessment.course);
      if (!ownerCourse || !isCourseManager(user, ownerCourse)) {
        const err = new Error('You do not have permission to modify this assessment.');
        err.statusCode = 403;
        throw err;
      }
    }

    const existingQuestions = await Question.find({ assessment: assessmentId });
    const baseOrder = existingQuestions.length;
    const saved = [];
    for (let i = 0; i < finalQuestions.length; i += 1) {
      const q = finalQuestions[i];
      const created = await Question.create({
        assessment: assessmentId,
        questionText: q.questionText,
        type: q.type || 'mcq',
        options: q.options || [],
        correctAnswer: q.correctAnswer || '',
        marks: q.marks || 2,
        explanation: q.explanation || '',
        order: baseOrder + i + 1,
      });
      saved.push(created);
    }

    if (baseOrder === 0 && saved.length > 0) {
      const totalMarks = saved.reduce((sum, q) => sum + Number(q.marks || 0), 0);
      assessment.totalMarks = totalMarks;
      assessment.passingMarks = Math.max(1, Math.ceil(totalMarks * 0.5));
      await assessment.save();
    }

    finalQuestions = saved;
  }

  return {
    courseTitle,
    lessonTitle: lessonTitle || null,
    summary: summaryRes.data,
    questions: finalQuestions,
    meta: {
      agent: 'agent:curriculum',
      skillsInvoked: ['skill:summarize', 'skill:quiz'],
      providerUsed: quizRes.meta.providerUsed,
      modelUsed: quizRes.meta.modelUsed,
      usedFallback: Boolean(quizRes.meta.usedFallback || summaryRes.meta.usedFallback),
    },
  };
};

module.exports = { runCurriculumAgent };
