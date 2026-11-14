/**
 * ============================================================
 * SmartLearn LMS - AI Controller
 * ============================================================
 * 
 * Exposes AI endpoints for:
 * 1. AI Course Chatbot / Virtual Tutor (RAG-based)
 * 2. Automated Quiz Generation from Lesson Content
 * 3. Lesson Content Summarization
 * 4. Personalized Study Recommendations
 * 5. AI-Assisted Essay & Assignment Auto-Grading (with rubrics)
 * 6. AI Plagiarism & Originality Detection
 * 
 * @module controllers/aiController
 */

const aiService = require('../services/aiService');
const Course = require('../models/Course');
const Module = require('../models/Module');
const Lesson = require('../models/Lesson');
const Enrollment = require('../models/Enrollment');
const Grade = require('../models/Grade');
const Assessment = require('../models/Assessment');
const Question = require('../models/Question');

/**
 * 1. AI Chatbot / Virtual Tutor (RAG)
 * @route POST /api/ai/chat
 * @access Private
 */
const chatWithAI = async (req, res) => {
  try {
    const { courseId, message } = req.body;

    if (!message) {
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
        const lessons = await Lesson.find({ module: { $in: moduleIds } }).limit(5);

        context = lessons
          .map((l) => `Lesson: ${l.title}\nContent: ${l.content || ''}`)
          .join('\n---\n');
      }
    }

    const reply = await aiService.generateResponse(message, context, courseTitle);

    res.status(200).json({
      success: true,
      reply,
      courseTitle,
    });
  } catch (error) {
    console.error('Error in chatWithAI controller:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to generate AI response.',
    });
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
      if (lesson) contentToAnalyze = `${lesson.title}\n${lesson.content}`;
    } else if (courseId) {
      const modules = await Module.find({ course: courseId });
      const moduleIds = modules.map((m) => m._id);
      const lessons = await Lesson.find({ module: { $in: moduleIds } }).limit(4);
      contentToAnalyze = lessons.map((l) => `${l.title}\n${l.content}`).join('\n');
    }

    if (!contentToAnalyze) {
      contentToAnalyze = 'Learning Management Systems and Modern Full-Stack Web Development Architecture.';
    }

    const generatedQuestions = await aiService.generateQuizQuestions(
      contentToAnalyze,
      Number(count),
      difficulty
    );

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
      });
    }

    res.status(200).json({
      success: true,
      message: 'Questions generated successfully.',
      questions: generatedQuestions,
    });
  } catch (error) {
    console.error('Error in generateQuiz controller:', error);
    res.status(500).json({
      success: false,
      message: error.message || 'Failed to generate AI quiz.',
    });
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
        content = `${lesson.title}\n\n${lesson.content}`;
      }
    }

    if (!content) {
      return res.status(400).json({
        success: false,
        message: 'No text or valid lessonId provided for summarization.',
      });
    }

    const summary = await aiService.summarizeText(content);

    res.status(200).json({
      success: true,
      summary,
    });
  } catch (error) {
    console.error('Error in summarizeContent controller:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to summarize content.',
    });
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

    const enrollment = await Enrollment.findOne({ user: userId, course: courseId });
    const grades = await Grade.find({ user: userId, course: courseId });
    const course = await Course.findById(courseId);

    const averageScore =
      grades.length > 0
        ? Math.round(grades.reduce((sum, g) => sum + g.percentage, 0) / grades.length)
        : 80;

    const performanceData = {
      progress: enrollment ? enrollment.progress : 0,
      averageScore,
      completedLessonsCount: enrollment ? enrollment.completedLessons.length : 0,
      courseTitle: course ? course.title : 'Current Course',
    };

    const recommendations = await aiService.getStudyRecommendations(performanceData);

    res.status(200).json({
      success: true,
      recommendations,
      metrics: performanceData,
    });
  } catch (error) {
    console.error('Error in getRecommendations controller:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to generate recommendations.',
    });
  }
};

/**
 * 5. AI-Assisted Essay & Assignment Auto-Grading (Report AI Feature 5)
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

    const evaluation = await aiService.gradeAssignmentWithAI(
      questionPrompt,
      studentAnswer,
      Number(maxMarks)
    );

    res.status(200).json({
      success: true,
      evaluation,
    });
  } catch (error) {
    console.error('Error in gradeEssayWithAI controller:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to grade assignment with AI.',
    });
  }
};

/**
 * 6. AI Plagiarism & Originality Checker (Report AI Feature 6)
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

    const report = await aiService.checkPlagiarism(text);

    res.status(200).json({
      success: true,
      report,
    });
  } catch (error) {
    console.error('Error in checkPlagiarismWithAI controller:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to perform plagiarism scan.',
    });
  }
};

module.exports = {
  chatWithAI,
  generateQuiz,
  summarizeContent,
  getRecommendations,
  gradeEssayWithAI,
  checkPlagiarismWithAI,
};
