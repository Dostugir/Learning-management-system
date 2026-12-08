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
const Question = require('../../models/Question');
const skills = require('../skills');
const agents = require('../agents');
const { getAllCapabilities } = require('../capabilityManager');
const { resolveEffectiveProvider } = require('../providers/providerRouter');
const { isPlaceholderKey } = require('../providers/baseProvider');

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
    const { courseId, message } = req.body;
    if (!message || !String(message).trim()) {
      return res.status(400).json({ success: false, message: 'Message prompt cannot be empty.' });
    }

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

    const result = await skills.runRagTutorSkill({
      question: message,
      courseContext: context,
      courseTitle,
    });

    res.status(200).json({
      success: true,
      reply: result.data,
      courseTitle,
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
    const { courseId, lessonId, assessmentId, count = 5, difficulty = 'medium' } = req.body;

    let contentToAnalyze = '';

    if (lessonId) {
      const lesson = await Lesson.findById(lessonId);
      if (lesson) {
        contentToAnalyze = [lesson.title, lesson.lessonInfo, lesson.content, lesson.transcriptText]
          .filter(Boolean)
          .join('\n\n');
      }
    } else if (courseId) {
      const modules = await Module.find({ course: courseId });
      const moduleIds = modules.map((m) => m._id);
      const lessons = moduleIds.length
        ? await Lesson.find({ module: { $in: moduleIds } }).limit(4)
        : [];
      contentToAnalyze = lessons
        .map((l) => [l.title, l.lessonInfo, l.content, l.transcriptText].filter(Boolean).join('\n'))
        .join('\n\n');
    }

    if (!contentToAnalyze) {
      contentToAnalyze = 'Learning Management Systems and Modern Full-Stack Web Development Architecture.';
    }

    const result = await skills.runQuizGeneratorSkill({
      content: contentToAnalyze,
      count: Number(count),
      difficulty,
    });
    const generatedQuestions = result.data;

    if (assessmentId) {
      const savedQuestions = [];
      for (let i = 0; i < generatedQuestions.length; i++) {
        const q = generatedQuestions[i];
        const newQ = await Question.create({
          assessment: assessmentId,
          questionText: q.questionText,
          type: q.type || 'mcq',
          options: q.options || [],
          correctAnswer: q.correctAnswer || '',
          marks: q.marks || 5,
          explanation: q.explanation || '',
          order: i + 1,
        });
        savedQuestions.push(newQ);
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
    let content = text;

    if (!content && lessonId) {
      const lesson = await Lesson.findById(lessonId);
      if (lesson) {
        content = [lesson.title, lesson.lessonInfo, lesson.content, lesson.transcriptText]
          .filter(Boolean)
          .join('\n\n');
      }
    }

    if (!content) {
      return res.status(400).json({
        success: false,
        message: 'No text or valid lessonId provided for summarization.',
      });
    }

    const result = await skills.runSummarizeSkill({ text: content });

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

    const [enrollment, grades, course] = await Promise.all([
      Enrollment.findOne({ user: userId, course: courseId }),
      Grade.find({ user: userId, course: courseId }),
      courseId ? Course.findById(courseId) : null,
    ]);

    const averageScore =
      grades.length > 0
        ? Math.round(grades.reduce((sum, g) => sum + g.percentage, 0) / grades.length)
        : 80;

    const performanceData = {
      progress: enrollment ? enrollment.progress : 0,
      averageScore,
      completedLessonsCount: enrollment ? (enrollment.completedLessons || []).length : 0,
      courseTitle: course ? course.title : 'Current Course',
    };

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
    const { questionPrompt, studentAnswer, maxMarks = 20 } = req.body;
    if (!questionPrompt || !studentAnswer) {
      return res.status(400).json({
        success: false,
        message: 'Both questionPrompt and studentAnswer are required.',
      });
    }

    const result = await skills.runEssayGraderSkill({
      questionPrompt,
      studentAnswer,
      maxMarks: Number(maxMarks),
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
    const { text } = req.body;
    if (!text || text.trim().length < 20) {
      return res.status(400).json({
        success: false,
        message: 'Please provide at least 20 characters of text to scan for plagiarism.',
      });
    }

    const result = await skills.runPlagiarismCheckSkill({ text });

    res.status(200).json({
      success: true,
      report: result.data,
      meta: result.meta,
    });
  } catch (error) {
    return handleAIError(res, error, 'Failed to perform plagiarism scan.');
  }
};

module.exports = {
  getAICapabilities,
  runAIAgent,
  chatWithAI,
  generateQuiz,
  summarizeContent,
  getRecommendations,
  gradeEssayWithAI,
  checkPlagiarismWithAI,
};
