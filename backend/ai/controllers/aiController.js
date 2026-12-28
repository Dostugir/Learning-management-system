/**
 * ============================================================
 * SmartLearn AI System - User & Faculty AI Controller
 * ============================================================
 */

const Course = require('../../models/Course');
const Module = require('../../models/Module');
const Lesson = require('../../models/Lesson');
const Enrollment = require('../../models/Enrollment');
const Grade = require('../../models/Grade');
const Assessment = require('../../models/Assessment');
const Submission = require('../../models/Submission');
const Question = require('../../models/Question');
const skills = require('../skills');
const agents = require('../agents');
const { getAllCapabilities } = require('../capabilityManager');
const { resolveEffectiveProvider } = require('../providers/providerRouter');
const { isPlaceholderKey, safeNumber } = require('../providers/baseProvider');
const {
  isCourseManager,
  checkLessonAccessForAI,
  extractLessonText,
  buildCourseContextForAI,
} = require('../utils/courseContext');

const handleAIError = (res, error, defaultMessage) => {
  console.error('AI Controller Error:', error);
  const status = error.statusCode || 500;
  return res.status(status).json({
    success: false,
    message: error.message || defaultMessage,
  });
};

/**
 * Get active AI provider summary + enabled skills & agents (never exposes secrets)
 * @route GET /api/ai/capabilities
 * @access Private
 */
const getAICapabilities = async (req, res) => {
  try {
    const [active, caps] = await Promise.all([
      resolveEffectiveProvider(),
      getAllCapabilities(),
    ]);

    const role = req.user?.role || 'student';
    const filteredCaps = caps.map((c) => ({
      capabilityKey: c.capabilityKey,
      kind: c.kind,
      name: c.name,
      description: c.description,
      isEnabled: c.isEnabled,
      permittedForRole: !c.requiredRoles || c.requiredRoles.includes(role),
      modelOverride: c.preferredProvider ? c.preferredProvider.modelName : null,
    }));

    res.status(200).json({
      success: true,
      activeModel: active
        ? {
            name: active.name,
            providerType: active.providerType,
            modelName: active.modelName,
            hasConfiguredKey:
              !isPlaceholderKey(active.apiKey) ||
              /^https?:\/\/(localhost|127\.0\.0\.1)/i.test(active.baseUrl || ''),
            lastTestStatus: active.lastTestStatus || 'untested',
          }
        : null,
      skills: filteredCaps.filter((c) => c.kind === 'skill'),
      agents: filteredCaps.filter((c) => c.kind === 'agent'),
    });
  } catch (error) {
    return handleAIError(res, error, 'Failed to load AI capabilities.');
  }
};

/**
 * Invoke any orchestrated multi-skill AI agent
 * @route POST /api/ai/agents/run
 * @access Private
 */
const runAIAgent = async (req, res) => {
  try {
    const { agentKey, input, ...rest } = req.body;
    if (!agentKey) {
      return res.status(400).json({ success: false, message: 'agentKey is required.' });
    }

    const payload = input && typeof input === 'object' ? input : rest;
    const output = await agents.executeAgent({
      agentKey,
      input: payload,
      user: req.user,
    });

    res.status(200).json({
      success: true,
      ...output,
    });
  } catch (error) {
    return handleAIError(res, error, 'Failed to execute AI agent.');
  }
};

/**
 * 1. AI Chatbot / Virtual Tutor (RAG)
 * @route POST /api/ai/chat
 * @access Private
 */
const chatWithAI = async (req, res) => {
  try {
    const { courseId, lessonId, message, history = [] } = req.body;
    if (!message || !String(message).trim()) {
      return res.status(400).json({ success: false, message: 'Message prompt cannot be empty.' });
    }

    let courseTitle = 'General Learning Assistant';
    let lessonTitle = '';
    let context = '';

    if (courseId || lessonId) {
      const ctx = await buildCourseContextForAI({
        user: req.user,
        courseId,
        lessonId,
        query: message,
        maxChars: 14000,
      });
      if (!ctx.ok) {
        return res.status(ctx.status || 403).json({ success: false, message: ctx.message });
      }
      if (ctx.course) courseTitle = ctx.course.title;
      if (ctx.activeLesson) lessonTitle = ctx.activeLesson.title;
      context = ctx.contextText;
    }

    const result = await skills.runRagTutorSkill({
      question: message,
      courseContext: context,
      courseTitle,
      lessonTitle,
      history,
    });

    res.status(200).json({
      success: true,
      reply: result.data,
      courseTitle,
      lessonTitle: lessonTitle || null,
      meta: result.meta,
    });
  } catch (error) {
    return handleAIError(res, error, 'Failed to generate AI response.');
  }
};

/**
 * 2. Auto Quiz Generator
 * @route POST /api/ai/generate-quiz
 * @access Private (Instructor / Admin)
 */
const generateQuiz = async (req, res) => {
  try {
    const {
      courseId,
      lessonId,
      assessmentId,
      sourceText = '',
      topic = '',
      customPrompt = '',
      count = 5,
      difficulty = 'medium',
    } = req.body;

    let resolvedCourseId = courseId || null;
    let targetAssessment = null;

    if (assessmentId) {
      targetAssessment = await Assessment.findById(assessmentId);
      if (!targetAssessment) {
        return res.status(404).json({ success: false, message: 'Target assessment not found.' });
      }
      if (resolvedCourseId && String(targetAssessment.course) !== String(resolvedCourseId)) {
        return res.status(400).json({
          success: false,
          message: 'Target assessment does not belong to the selected course.',
        });
      }
      resolvedCourseId = resolvedCourseId || targetAssessment.course;
    }

    let courseContext = '';
    if (resolvedCourseId || lessonId) {
      const ctx = await buildCourseContextForAI({
        user: req.user,
        courseId: resolvedCourseId,
        lessonId,
        maxChars: 12000,
        requireManage: true,
      });
      if (!ctx.ok) {
        return res.status(ctx.status || 403).json({ success: false, message: ctx.message });
      }
      courseContext = ctx.contextText;
    } else if (targetAssessment) {
      const ownerCourse = await Course.findById(targetAssessment.course);
      if (!ownerCourse || !isCourseManager(req.user, ownerCourse)) {
        return res.status(403).json({
          success: false,
          message: 'Only the course instructor or an admin can generate questions for this assessment.',
        });
      }
    }

    const contentToAnalyze = [
      topic ? `Focus Topic: ${String(topic).trim()}` : '',
      customPrompt ? `Instructor Requirements: ${String(customPrompt).trim()}` : '',
      String(sourceText || '').trim(),
      courseContext,
    ]
      .filter(Boolean)
      .join('\n\n')
      .trim();

    if (!contentToAnalyze) {
      return res.status(400).json({
        success: false,
        message: 'Provide a topic, source text, or a course/lesson with content before generating a quiz.',
      });
    }

    const safeCount = Math.round(safeNumber(count, 5, 1, 20));
    const safeDifficulty = ['easy', 'medium', 'hard'].includes(String(difficulty || '').toLowerCase())
      ? String(difficulty).toLowerCase()
      : 'medium';

    const result = await skills.runQuizGeneratorSkill({
      content: contentToAnalyze,
      count: safeCount,
      difficulty: safeDifficulty,
    });
    const generatedQuestions = result.data;

    if (targetAssessment) {
      const existingQuestions = await Question.find({ assessment: targetAssessment._id });
      const baseOrder = existingQuestions.length;
      const savedQuestions = [];

      for (let i = 0; i < generatedQuestions.length; i += 1) {
        const q = generatedQuestions[i];
        const newQ = await Question.create({
          assessment: targetAssessment._id,
          questionText: q.questionText,
          type: q.type || 'mcq',
          options: q.options || [],
          correctAnswer: q.correctAnswer || '',
          marks: q.marks || 2,
          explanation: q.explanation || '',
          order: baseOrder + i + 1,
        });
        savedQuestions.push(newQ);
      }

      if (baseOrder === 0 && savedQuestions.length > 0) {
        const totalMarks = savedQuestions.reduce((sum, q) => sum + Number(q.marks || 0), 0);
        targetAssessment.totalMarks = totalMarks;
        targetAssessment.passingMarks = Math.max(1, Math.ceil(totalMarks * 0.5));
        await targetAssessment.save();
      }

      return res.status(201).json({
        success: true,
        message: `Successfully generated and saved ${savedQuestions.length} questions to assessment.`,
        questions: savedQuestions,
        meta: result.meta,
      });
    }

    res.status(200).json({
      success: true,
      message: 'Questions generated successfully.',
      questions: generatedQuestions,
      meta: result.meta,
    });
  } catch (error) {
    return handleAIError(res, error, 'Failed to generate AI quiz.');
  }
};

/**
 * 3. Content Summarizer
 * @route POST /api/ai/summarize
 * @access Private
 */
const summarizeContent = async (req, res) => {
  try {
    const { lessonId, text } = req.body;
    let content = String(text || '').trim();
    let lessonTitle = '';
    let courseTitle = '';

    if (lessonId) {
      const lesson = await Lesson.findById(lessonId);
      if (!lesson) {
        return res.status(404).json({ success: false, message: 'Lesson not found.' });
      }
      const access = await checkLessonAccessForAI(req.user, lesson);
      if (!access.ok) {
        return res.status(access.status || 403).json({ success: false, message: access.message });
      }

      lessonTitle = lesson.title || '';
      courseTitle = access.course?.title || '';
      // Always prefer full access-checked lesson notes + unit info + transcript over partial client text
      const fullLessonText = extractLessonText(lesson);
      content = fullLessonText || content;
    }

    if (!content) {
      return res.status(400).json({
        success: false,
        message: 'No notes, transcript, or text content found for summarization.',
      });
    }

    const result = await skills.runSummarizeSkill({
      text: content,
      lessonTitle,
      courseTitle,
    });

    res.status(200).json({
      success: true,
      summary: result.data,
      meta: result.meta,
    });
  } catch (error) {
    return handleAIError(res, error, 'Failed to summarize content.');
  }
};

/**
 * 4. Personalized Learning Recommendations
 * @route POST /api/ai/recommendations
 * @access Private
 */
const getRecommendations = async (req, res) => {
  try {
    const { courseId } = req.body;
    const userId = req.user._id;
    let performanceData;

    if (courseId) {
      const course = await Course.findById(courseId);
      if (!course) {
        return res.status(404).json({ success: false, message: 'Course not found.' });
      }

      const [enrollment, grades, modules, assessments, submissions] = await Promise.all([
        Enrollment.findOne({ user: userId, course: courseId }),
        Grade.find({ user: userId, course: courseId }),
        Module.find({ course: courseId }),
        Assessment.find({ course: courseId }),
        Submission.find({ user: userId }),
      ]);

      const moduleIds = modules.map((m) => m._id);
      const moduleOrderMap = new Map(
        modules
          .slice()
          .sort((a, b) => Number(a.order || 0) - Number(b.order || 0))
          .map((m, idx) => [String(m._id), idx])
      );
      const allLessons = moduleIds.length ? await Lesson.find({ module: { $in: moduleIds } }) : [];
      const orderedLessons = allLessons.sort((a, b) => {
        const modDiff =
          (moduleOrderMap.get(String(a.module)) ?? 0) - (moduleOrderMap.get(String(b.module)) ?? 0);
        return modDiff !== 0 ? modDiff : Number(a.order || 0) - Number(b.order || 0);
      });

      const completedSet = new Set((enrollment?.completedLessons || []).map(String));
      const remainingLessons = orderedLessons
        .filter((l) => !completedSet.has(String(l._id)))
        .map((l) => l.title)
        .slice(0, 8);

      const assessmentMap = new Map(assessments.map((a) => [String(a._id), a]));
      const subMap = new Map(submissions.map((s) => [String(s._id), s]));
      const weakAssessments = grades
        .map((g) => {
          const sub = subMap.get(String(g.submission));
          const assessment = sub ? assessmentMap.get(String(sub.assessment)) : null;
          return {
            title: assessment?.title || 'Course Assessment',
            percentage: Number(g.percentage || 0),
          };
        })
        .filter((item) => item.percentage < 70)
        .slice(0, 5);

      const hasGrades = grades.length > 0;
      const averageScore = hasGrades
        ? Math.round(grades.reduce((sum, g) => sum + Number(g.percentage || 0), 0) / grades.length)
        : null;

      performanceData = {
        progress: enrollment ? Number(enrollment.progress || 0) : 0,
        hasGrades,
        averageScore,
        completedLessonsCount: completedSet.size,
        totalLessons: orderedLessons.length,
        remainingLessons,
        weakAssessments,
        courseTitle: course.title,
      };
    } else {
      const [enrollments, grades] = await Promise.all([
        Enrollment.find({ user: userId }).populate('course', 'title'),
        Grade.find({ user: userId }).populate('course', 'title'),
      ]);

      const activeEnrollments = enrollments.filter((e) => e.status !== 'dropped');
      const avgProgress = activeEnrollments.length
        ? Math.round(
            activeEnrollments.reduce((sum, e) => sum + Number(e.progress || 0), 0) /
              activeEnrollments.length
          )
        : 0;
      const totalCompleted = activeEnrollments.reduce(
        (sum, e) => sum + (Array.isArray(e.completedLessons) ? e.completedLessons.length : 0),
        0
      );
      const hasGrades = grades.length > 0;
      const averageScore = hasGrades
        ? Math.round(grades.reduce((sum, g) => sum + Number(g.percentage || 0), 0) / grades.length)
        : null;

      const remainingCourseTitles = activeEnrollments
        .filter((e) => Number(e.progress || 0) < 100 && e.course?.title)
        .map((e) => e.course.title)
        .slice(0, 6);

      const weakAssessments = grades
        .filter((g) => Number(g.percentage || 0) < 70)
        .map((g) => ({
          title: g.course?.title ? `${g.course.title} Assessment` : 'Course Assessment',
          percentage: Number(g.percentage || 0),
        }))
        .slice(0, 5);

      performanceData = {
        progress: avgProgress,
        hasGrades,
        averageScore,
        completedLessonsCount: totalCompleted,
        totalLessons: 0,
        remainingLessons: remainingCourseTitles,
        weakAssessments,
        courseTitle:
          activeEnrollments.length > 0
            ? `${activeEnrollments.length} Active Enrolled Course${activeEnrollments.length > 1 ? 's' : ''}`
            : 'Learning Dashboard',
      };
    }

    const result = await skills.runStudyPlanSkill({ performanceData });

    res.status(200).json({
      success: true,
      recommendations: result.data,
      metrics: performanceData,
      meta: result.meta,
    });
  } catch (error) {
    return handleAIError(res, error, 'Failed to generate recommendations.');
  }
};

/**
 * 5. AI-Assisted Essay & Assignment Auto-Grading
 * @route POST /api/ai/grade-essay
 * @access Private (Instructor / Admin)
 */
const gradeEssayWithAI = async (req, res) => {
  try {
    const { questionPrompt, rubric = '', studentAnswer, maxMarks = 20 } = req.body;
    if (!questionPrompt || !String(questionPrompt).trim() || !studentAnswer || !String(studentAnswer).trim()) {
      return res.status(400).json({
        success: false,
        message: 'Both questionPrompt and studentAnswer are required.',
      });
    }

    const result = await skills.runEssayGraderSkill({
      questionPrompt,
      rubric,
      studentAnswer,
      maxMarks: safeNumber(maxMarks, 20, 1, 1000),
    });

    res.status(200).json({
      success: true,
      evaluation: result.data,
      meta: result.meta,
    });
  } catch (error) {
    return handleAIError(res, error, 'Failed to grade assignment with AI.');
  }
};

/**
 * 6. AI Plagiarism & Originality Checker
 * @route POST /api/ai/check-plagiarism
 * @access Private
 */
const checkPlagiarismWithAI = async (req, res) => {
  try {
    const { text, courseId = null } = req.body;
    if (!text || String(text).trim().length < 20) {
      return res.status(400).json({
        success: false,
        message: 'Please provide at least 20 characters of text to scan for plagiarism.',
      });
    }

    let referenceTexts = [];
    if (courseId) {
      const ctx = await buildCourseContextForAI({
        user: req.user,
        courseId,
        maxChars: 10000,
      });
      if (ctx.ok && ctx.contextText) {
        referenceTexts = [ctx.contextText];
      }
    }

    const result = await skills.runPlagiarismCheckSkill({ text, referenceTexts });

    res.status(200).json({
      success: true,
      report: result.data,
      meta: result.meta,
    });
  } catch (error) {
    return handleAIError(res, error, 'Failed to perform plagiarism scan.');
  }
};

/**
 * Inline AI Writer for any form field across Student, Instructor & Admin portals
 * @route POST /api/ai/write
 * @access Private
 */
const writeWithAI = async (req, res) => {
  try {
    const {
      fieldType = 'general',
      fieldLabel = '',
      action = 'draft',
      currentText = '',
      instruction = '',
      context = {},
      maxLength = 1200,
    } = req.body || {};

    const safeContext =
      context && typeof context === 'object' && !Array.isArray(context) ? context : {};

    const result = await skills.runAiWriterSkill({
      fieldType: String(fieldType || 'general').slice(0, 60),
      fieldLabel: String(fieldLabel || '').slice(0, 80),
      action: String(action || 'draft').slice(0, 24),
      currentText: String(currentText || '').slice(0, 4000),
      instruction: String(instruction || '').slice(0, 500),
      context: safeContext,
      userRole: req.user?.role || 'student',
      maxLength: Math.min(3000, Math.max(80, Number(maxLength) || 1200)),
    });

    res.status(200).json({
      success: true,
      text: result.data,
      action,
      meta: result.meta,
    });
  } catch (error) {
    return handleAIError(res, error, 'Failed to generate AI text.');
  }
};

/**
 * 2b. AI Assignment Generator (Drafts full assignment + rubric + tasks)
 * @route POST /api/ai/generate-assignment
 * @access Private (Instructor / Admin)
 */
const generateAssignment = async (req, res) => {
  try {
    const {
      courseId,
      lessonId,
      assessmentId,
      topic = '',
      customPrompt = '',
      sourceText = '',
      assignmentStyle = 'written',
      taskCount = 3,
      difficulty = 'medium',
      totalMarks = 50,
    } = req.body || {};

    let resolvedCourseId = courseId || null;
    let targetAssessment = null;

    if (assessmentId) {
      targetAssessment = await Assessment.findById(assessmentId);
      if (!targetAssessment) {
        return res.status(404).json({ success: false, message: 'Target assignment not found.' });
      }
      resolvedCourseId = resolvedCourseId || targetAssessment.course;
    }

    let courseTitle = '';
    let courseContext = '';
    if (resolvedCourseId || lessonId) {
      const ctx = await buildCourseContextForAI({
        user: req.user,
        courseId: resolvedCourseId,
        lessonId,
        maxChars: 10000,
        requireManage: true,
      });
      if (!ctx.ok) {
        return res.status(ctx.status || 403).json({ success: false, message: ctx.message });
      }
      courseTitle = ctx.course?.title || '';
      courseContext = ctx.contextText || '';
    } else if (targetAssessment) {
      const ownerCourse = await Course.findById(targetAssessment.course);
      if (!ownerCourse || !isCourseManager(req.user, ownerCourse)) {
        return res.status(403).json({
          success: false,
          message: 'Only the course instructor or an admin can generate tasks for this assignment.',
        });
      }
      courseTitle = ownerCourse.title || '';
    }

    const combinedContent = [String(sourceText || '').trim(), courseContext].filter(Boolean).join('\n\n');
    if (!String(topic || '').trim() && !String(customPrompt || '').trim() && !combinedContent) {
      return res.status(400).json({
        success: false,
        message: 'Provide a topic, instructions, or a course/lesson with content to generate an assignment.',
      });
    }

    const result = await skills.runAssignmentGeneratorSkill({
      courseTitle,
      topic: String(topic || '').trim(),
      content: combinedContent,
      assignmentStyle,
      taskCount: Math.round(safeNumber(taskCount, 3, 1, 10)),
      difficulty,
      totalMarks: Math.round(safeNumber(totalMarks, 50, 5, 500)),
      customPrompt: String(customPrompt || '').trim(),
    });

    const assignmentDraft = result.data;
    let savedQuestions = [];

    if (targetAssessment && Array.isArray(assignmentDraft?.tasks)) {
      const existing = await Question.find({ assessment: targetAssessment._id });
      const baseOrder = existing.length;
      for (let i = 0; i < assignmentDraft.tasks.length; i += 1) {
        const t = assignmentDraft.tasks[i];
        // eslint-disable-next-line no-await-in-loop
        const created = await Question.create({
          assessment: targetAssessment._id,
          questionText: t.questionText,
          type: t.type === 'shortanswer' ? 'shortanswer' : 'essay',
          options: [],
          correctAnswer: '',
          marks: Math.max(1, Number(t.marks || 10)),
          explanation: t.explanation || '',
          order: baseOrder + i + 1,
        });
        savedQuestions.push(created);
      }
    }

    // Compute smart recommended module placement for this assignment
    let recommendedModuleId = null;
    let recommendedModuleTitle = null;
    if (resolvedCourseId) {
      const [mods, existingAssignments] = await Promise.all([
        Module.find({ course: resolvedCourseId }).sort({ order: 1 }),
        Assessment.find({ course: resolvedCourseId, type: 'assignment' }),
      ]);
      if (mods.length > 0) {
        let picked = null;
        if (lessonId) {
          const les = await Lesson.findById(lessonId);
          if (les) picked = mods.find((m) => String(m._id) === String(les.module)) || null;
        }
        if (!picked && topic) {
          const words = String(topic)
            .toLowerCase()
            .split(/\W+/)
            .filter((w) => w.length >= 4);
          if (words.length > 0) {
            picked = mods.find((m) => {
              const titleLower = String(m.title || '').toLowerCase();
              return words.some((w) => titleLower.includes(w));
            }) || null;
          }
        }
        if (!picked) {
          const used = new Set(existingAssignments.filter((a) => a.afterModule).map((a) => String(a.afterModule)));
          picked = mods.find((m) => !used.has(String(m._id))) || mods[mods.length - 1];
        }
        recommendedModuleId = String(picked._id);
        recommendedModuleTitle = picked.title;
      }
    }

    res.status(200).json({
      success: true,
      assignmentDraft,
      savedQuestions,
      recommendedModuleId,
      recommendedModuleTitle,
      meta: result.meta,
    });
  } catch (error) {
    return handleAIError(res, error, 'Failed to generate AI assignment.');
  }
};

module.exports = {
  getAICapabilities,
  runAIAgent,
  chatWithAI,
  generateQuiz,
  generateAssignment,
  summarizeContent,
  getRecommendations,
  gradeEssayWithAI,
  checkPlagiarismWithAI,
  writeWithAI,
};
