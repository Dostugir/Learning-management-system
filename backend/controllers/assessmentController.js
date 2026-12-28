/**
 * ============================================================
 * SmartLearn LMS - Assessment Controller
 * ============================================================
 * 
 * Manages quizzes, assignments, and exams for courses,
 * as well as questions belonging to assessments.
 * 
 * @module controllers/assessmentController
 */

const Assessment = require('../models/Assessment');
const Question = require('../models/Question');
const Course = require('../models/Course');
const Module = require('../models/Module');
const Submission = require('../models/Submission');

const DENY = { success: false, message: 'You can only manage assessments for your own courses.' };

/** True when the user is admin or the instructor who owns the course. */
const ownsCourse = async (user, courseId) => {
  if (user.role === 'admin') return true;
  const course = await Course.findById(courseId);
  return Boolean(course && String(course.instructor) === String(user._id));
};

/** Validates a question payload; returns an error message or null. */
const validateQuestion = ({ questionText, type = 'mcq', options = [], correctAnswer = '' }) => {
  if (!questionText || !String(questionText).trim()) return 'Question text is required.';
  if (!['mcq', 'truefalse', 'shortanswer', 'essay'].includes(type)) return 'Unknown question type.';
  if (type === 'mcq') {
    const opts = Array.isArray(options) ? options.filter((o) => String(o?.text || '').trim()) : [];
    if (opts.length < 2) return 'Multiple-choice questions need at least two options.';
    if (opts.filter((o) => o.isCorrect).length !== 1) return 'Mark exactly one option as correct.';
  }
  if (type === 'truefalse' && !['true', 'false'].includes(String(correctAnswer).toLowerCase())) {
    return 'True / false questions need the correct answer set to true or false.';
  }
  return null;
};

/**
 * Create a new assessment
 * @route POST /api/assessments
 * @access Private (Instructor / Admin)
 */
const createAssessment = async (req, res) => {
  try {
    const {
      course,
      title,
      description,
      type,
      totalMarks,
      passingMarks,
      duration,
      dueDate,
      isPublished,
      rubric,
      submissionInstructions,
      allowFileSubmission,
      afterModule,
      unlocksNextModule,
      questions,
    } = req.body;

    if (!course || !title) {
      return res.status(400).json({
        success: false,
        message: 'Course ID and Assessment title are required.',
      });
    }

    if (!(await ownsCourse(req.user, course))) {
      return res.status(403).json(DENY);
    }

    const safeType = ['quiz', 'assignment', 'exam'].includes(type) ? type : 'quiz';
    let resolvedAfterModule = null;
    if (afterModule) {
      const targetMod = await Module.findById(afterModule);
      if (!targetMod || String(targetMod.course) !== String(course)) {
        return res.status(400).json({
          success: false,
          message: 'Selected module does not belong to this course.',
        });
      }
      resolvedAfterModule = targetMod._id;
    }
    const resolvedUnlocksNext =
      safeType === 'assignment' && resolvedAfterModule
        ? unlocksNextModule !== undefined
          ? Boolean(unlocksNextModule)
          : true
        : false;
    const rawQuestions = Array.isArray(questions) ? questions : [];

    // Validate inline questions before writing the assessment
    for (let i = 0; i < rawQuestions.length; i += 1) {
      const qErr = validateQuestion(rawQuestions[i] || {});
      if (qErr) {
        return res.status(400).json({
          success: false,
          message: `Question/Task #${i + 1}: ${qErr}`,
        });
      }
    }

    const summedMarks = rawQuestions.reduce((sum, q) => sum + Math.max(1, Number(q.marks || 5)), 0);
    const resolvedTotalMarks =
      totalMarks !== undefined && totalMarks !== '' && Number(totalMarks) > 0
        ? Number(totalMarks)
        : summedMarks > 0
        ? summedMarks
        : safeType === 'assignment'
        ? 50
        : 100;
    const resolvedPassingMarks =
      passingMarks !== undefined && passingMarks !== '' && Number(passingMarks) >= 0
        ? Math.min(resolvedTotalMarks, Number(passingMarks))
        : Math.round(resolvedTotalMarks * 0.4);
    const resolvedDuration =
      duration !== undefined && duration !== '' && Number(duration) >= 0
        ? Number(duration)
        : safeType === 'assignment'
        ? 0
        : 30;

    const assessment = await Assessment.create({
      course,
      title: String(title).trim(),
      description: description || '',
      type: safeType,
      totalMarks: resolvedTotalMarks,
      passingMarks: resolvedPassingMarks,
      duration: resolvedDuration,
      dueDate: dueDate || null,
      rubric: rubric || '',
      submissionInstructions: submissionInstructions || '',
      allowFileSubmission: allowFileSubmission !== undefined ? Boolean(allowFileSubmission) : true,
      afterModule: resolvedAfterModule,
      unlocksNextModule: resolvedUnlocksNext,
      isPublished: isPublished !== undefined ? Boolean(isPublished) : true,
    });

    let questionsCreated = 0;
    for (let i = 0; i < rawQuestions.length; i += 1) {
      const q = rawQuestions[i];
      const qType = q.type || (safeType === 'assignment' ? 'essay' : 'mcq');
      // eslint-disable-next-line no-await-in-loop
      await Question.create({
        assessment: assessment._id,
        questionText: String(q.questionText).trim(),
        type: qType,
        options:
          qType === 'mcq'
            ? (q.options || [])
                .filter((o) => String(o?.text || '').trim())
                .map((o) => ({ text: String(o.text).trim(), isCorrect: Boolean(o.isCorrect) }))
            : [],
        correctAnswer: qType === 'truefalse' ? String(q.correctAnswer || '').toLowerCase() : '',
        marks: Math.max(1, Number(q.marks || 5)),
        explanation: String(q.explanation || '').trim(),
        order: i + 1,
      });
      questionsCreated += 1;
    }

    res.status(201).json({
      success: true,
      message: `${safeType === 'assignment' ? 'Assignment' : safeType === 'exam' ? 'Exam' : 'Quiz'} created successfully${
        questionsCreated > 0 ? ` with ${questionsCreated} ${safeType === 'assignment' ? 'task(s)' : 'question(s)'}.` : '.'
      }`,
      assessment: {
        ...assessment.toObject(),
        questionCount: questionsCreated,
      },
      questionsCreated,
    });
  } catch (error) {
    console.error('Error in createAssessment:', error);
    res.status(500).json({
      success: false,
      message: error.message || 'Failed to create assessment.',
    });
  }
};

/**
 * Get all assessments for a course
 * @route GET /api/assessments/course/:courseId
 * @access Private
 */
const getAssessmentsByCourse = async (req, res) => {
  try {
    const { courseId } = req.params;

    const filter = { course: courseId };
    // Students only see published assessments
    if (req.user.role === 'student') {
      filter.isPublished = true;
    }

    const [assessments, modules] = await Promise.all([
      Assessment.find(filter).sort({ createdAt: -1 }),
      Module.find({ course: courseId }).sort({ order: 1 }),
    ]);

    const moduleMap = new Map(
      modules.map((m, idx) => [String(m._id), { title: m.title, order: m.order ?? idx + 1, index: idx }])
    );

    const ids = assessments.map((a) => a._id);
    const questionCounts = new Map();
    if (ids.length > 0) {
      const qs = await Question.find({ assessment: { $in: ids } });
      qs.forEach((q) => {
        const key = String(q.assessment);
        questionCounts.set(key, (questionCounts.get(key) || 0) + 1);
      });
    }

    const subByAssessment = new Map();
    if (req.user.role === 'student' && ids.length > 0) {
      const subs = await Submission.find({ user: req.user._id, assessment: { $in: ids } }).sort({ submittedAt: -1 });
      subs.forEach((s) => {
        const key = String(s.assessment);
        if (!subByAssessment.has(key)) subByAssessment.set(key, s);
      });
    }

    let enriched = assessments.map((a) => {
      const obj = a.toObject();
      const modId = obj.afterModule && typeof obj.afterModule === 'object' ? obj.afterModule._id : obj.afterModule;
      const modInfo = modId ? moduleMap.get(String(modId)) : null;
      const mySub = subByAssessment.get(String(obj._id)) || null;
      return {
        ...obj,
        afterModule: modId ? String(modId) : null,
        afterModuleTitle: modInfo ? modInfo.title : null,
        afterModuleOrder: modInfo ? modInfo.order : null,
        questionCount: questionCounts.get(String(obj._id)) || 0,
        alreadyAttempted: Boolean(mySub),
        mySubmission: mySub
          ? {
              _id: mySub._id,
              status: mySub.status,
              score: mySub.score,
              totalMarks: mySub.totalMarks,
              submittedAt: mySub.submittedAt,
            }
          : null,
      };
    });

    // Strict single-attempt quizzes disappear for students once taken
    if (req.user.role === 'student' && req.query.includeCompleted !== 'true') {
      enriched = enriched.filter((a) => !(a.type === 'quiz' && a.alreadyAttempted));
    }

    res.status(200).json({
      success: true,
      count: enriched.length,
      assessments: enriched,
    });
  } catch (error) {
    console.error('Error in getAssessmentsByCourse:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to retrieve assessments.',
    });
  }
};

/**
 * Get assessment details and its questions
 * @route GET /api/assessments/:id
 * @access Private
 */
const getAssessmentById = async (req, res) => {
  try {
    const assessment = await Assessment.findById(req.params.id).populate('course', 'title instructor');

    if (!assessment) {
      return res.status(404).json({ success: false, message: 'Assessment not found.' });
    }

    // Fetch associated questions ordered
    let questions = await Question.find({ assessment: assessment._id }).sort({ order: 1 });

    // If user is a student, check prior submission & strip answer keys
    let alreadyAttempted = false;
    let mySubmission = null;
    if (req.user.role === 'student') {
      const priorSub = await Submission.findOne({ user: req.user._id, assessment: assessment._id }).sort({ submittedAt: -1 });
      if (priorSub) {
        alreadyAttempted = true;
        mySubmission = {
          _id: priorSub._id,
          status: priorSub.status,
          score: priorSub.score,
          totalMarks: priorSub.totalMarks,
          submittedAt: priorSub.submittedAt,
        };
      }
      if (assessment.type === 'quiz' && alreadyAttempted) {
        questions = [];
      } else {
        questions = questions.map((q) => {
          const qObj = q.toObject();
          if (qObj.options) {
            qObj.options = qObj.options.map((opt) => ({ text: opt.text, _id: opt._id }));
          }
          delete qObj.correctAnswer;
          delete qObj.explanation;
          return qObj;
        });
      }
    }

    res.status(200).json({
      success: true,
      assessment: {
        ...assessment.toObject(),
        alreadyAttempted,
        mySubmission,
        questions,
      },
    });
  } catch (error) {
    console.error('Error in getAssessmentById:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to retrieve assessment.',
    });
  }
};

/**
 * Update an assessment
 * @route PUT /api/assessments/:id
 * @access Private (Instructor / Admin)
 */
const updateAssessment = async (req, res) => {
  try {
    const assessment = await Assessment.findById(req.params.id);
    if (!assessment) {
      return res.status(404).json({ success: false, message: 'Assessment not found.' });
    }

    if (!(await ownsCourse(req.user, assessment.course))) {
      return res.status(403).json(DENY);
    }

    const {
      title,
      description,
      type,
      totalMarks,
      passingMarks,
      duration,
      dueDate,
      isPublished,
      rubric,
      submissionInstructions,
      allowFileSubmission,
      afterModule,
      unlocksNextModule,
    } = req.body;

    if (title) assessment.title = String(title).trim();
    if (description !== undefined) assessment.description = description;
    if (type && ['quiz', 'assignment', 'exam'].includes(type)) assessment.type = type;
    if (totalMarks !== undefined) assessment.totalMarks = Number(totalMarks);
    if (passingMarks !== undefined) assessment.passingMarks = Number(passingMarks);
    if (duration !== undefined) assessment.duration = Number(duration);
    if (dueDate !== undefined) assessment.dueDate = dueDate || null;
    if (rubric !== undefined) assessment.rubric = String(rubric || '');
    if (submissionInstructions !== undefined) {
      assessment.submissionInstructions = String(submissionInstructions || '');
    }
    if (allowFileSubmission !== undefined) {
      assessment.allowFileSubmission = Boolean(allowFileSubmission);
    }
    if (afterModule !== undefined) {
      if (!afterModule) {
        assessment.afterModule = null;
        assessment.unlocksNextModule = false;
      } else {
        const targetMod = await Module.findById(afterModule);
        if (!targetMod || String(targetMod.course) !== String(assessment.course)) {
          return res.status(400).json({
            success: false,
            message: 'Selected module does not belong to this course.',
          });
        }
        assessment.afterModule = targetMod._id;
      }
    }
    if (unlocksNextModule !== undefined) {
      assessment.unlocksNextModule = Boolean(unlocksNextModule) && assessment.type === 'assignment' && Boolean(assessment.afterModule);
    }
    if (isPublished !== undefined) assessment.isPublished = Boolean(isPublished);

    await assessment.save();

    res.status(200).json({
      success: true,
      message: 'Assessment updated successfully.',
      assessment,
    });
  } catch (error) {
    console.error('Error in updateAssessment:', error);
    res.status(500).json({
      success: false,
      message: error.message || 'Failed to update assessment.',
    });
  }
};

/**
 * Delete an assessment and its questions
 * @route DELETE /api/assessments/:id
 * @access Private (Instructor / Admin)
 */
const deleteAssessment = async (req, res) => {
  try {
    const existing = await Assessment.findById(req.params.id);
    if (!existing) {
      return res.status(404).json({ success: false, message: 'Assessment not found.' });
    }
    if (!(await ownsCourse(req.user, existing.course))) {
      return res.status(403).json(DENY);
    }
    await Assessment.findByIdAndDelete(req.params.id);

    await Question.deleteMany({ assessment: req.params.id });

    res.status(200).json({
      success: true,
      message: 'Assessment and all associated questions deleted.',
    });
  } catch (error) {
    console.error('Error in deleteAssessment:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to delete assessment.',
    });
  }
};

/**
 * Add a question to an assessment
 * @route POST /api/assessments/:assessmentId/questions
 * @access Private (Instructor / Admin)
 */
const addQuestion = async (req, res) => {
  try {
    const { assessmentId } = req.params;
    const { questionText, type, options, correctAnswer, marks, explanation, order } = req.body;

    const assessment = await Assessment.findById(assessmentId);
    if (!assessment) {
      return res.status(404).json({ success: false, message: 'Assessment not found.' });
    }
    if (!(await ownsCourse(req.user, assessment.course))) {
      return res.status(403).json(DENY);
    }
    const invalid = validateQuestion(req.body);
    if (invalid) {
      return res.status(400).json({ success: false, message: invalid });
    }

    const count = await Question.countDocuments({ assessment: assessmentId });

    const question = await Question.create({
      assessment: assessmentId,
      questionText,
      type: type || 'mcq',
      options: options || [],
      correctAnswer: correctAnswer || '',
      marks: marks !== undefined ? Number(marks) : 5,
      explanation: explanation || '',
      order: order !== undefined ? order : count + 1,
    });

    res.status(201).json({
      success: true,
      message: 'Question added successfully.',
      question,
    });
  } catch (error) {
    console.error('Error in addQuestion:', error);
    res.status(500).json({
      success: false,
      message: error.message || 'Failed to add question.',
    });
  }
};

/**
 * Update a question
 * @route PUT /api/assessments/questions/:questionId
 * @access Private (Instructor / Admin)
 */
const updateQuestion = async (req, res) => {
  try {
    const { questionId } = req.params;
    const question = await Question.findById(questionId);

    if (!question) {
      return res.status(404).json({ success: false, message: 'Question not found.' });
    }
    const parent = await Assessment.findById(question.assessment);
    if (!parent || !(await ownsCourse(req.user, parent.course))) {
      return res.status(403).json(DENY);
    }

    const { questionText, type, options, correctAnswer, marks, explanation, order } = req.body;
    const invalid = validateQuestion({
      questionText: questionText ?? question.questionText,
      type: type ?? question.type,
      options: options ?? question.options,
      correctAnswer: correctAnswer ?? question.correctAnswer,
    });
    if (invalid) {
      return res.status(400).json({ success: false, message: invalid });
    }

    if (questionText) question.questionText = questionText;
    if (type) question.type = type;
    if (options) question.options = options;
    if (correctAnswer !== undefined) question.correctAnswer = correctAnswer;
    if (marks !== undefined) question.marks = Number(marks);
    if (explanation !== undefined) question.explanation = explanation;
    if (order !== undefined) question.order = order;

    await question.save();

    res.status(200).json({
      success: true,
      message: 'Question updated successfully.',
      question,
    });
  } catch (error) {
    console.error('Error in updateQuestion:', error);
    res.status(500).json({
      success: false,
      message: error.message || 'Failed to update question.',
    });
  }
};

/**
 * Delete a question
 * @route DELETE /api/assessments/questions/:questionId
 * @access Private (Instructor / Admin)
 */
const deleteQuestion = async (req, res) => {
  try {
    const question = await Question.findById(req.params.questionId);
    if (!question) {
      return res.status(404).json({ success: false, message: 'Question not found.' });
    }
    const parent = await Assessment.findById(question.assessment);
    if (!parent || !(await ownsCourse(req.user, parent.course))) {
      return res.status(403).json(DENY);
    }
    await Question.findByIdAndDelete(req.params.questionId);

    res.status(200).json({
      success: true,
      message: 'Question deleted successfully.',
    });
  } catch (error) {
    console.error('Error in deleteQuestion:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to delete question.',
    });
  }
};

/**
 * Automatically distribute assignments sequentially after course modules
 * @route POST /api/assessments/course/:courseId/auto-assign-modules
 * @access Private (Instructor / Admin)
 */
const autoAssignModulesForCourse = async (req, res) => {
  try {
    const { courseId } = req.params;
    const mode = req.body?.mode === 'rebalance' ? 'rebalance' : 'unassigned';

    if (!(await ownsCourse(req.user, courseId))) {
      return res.status(403).json(DENY);
    }

    const [modules, allAssignments] = await Promise.all([
      Module.find({ course: courseId }).sort({ order: 1 }),
      Assessment.find({ course: courseId, type: 'assignment' }).sort({ createdAt: 1 }),
    ]);

    if (modules.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'Add at least one module to the course before auto-assigning assignments.',
      });
    }
    if (allAssignments.length === 0) {
      return res.status(200).json({
        success: true,
        updatedCount: 0,
        message: 'No assignments found to assign to modules.',
      });
    }

    const occupiedModIds = new Set(
      allAssignments.filter((a) => Boolean(a.afterModule)).map((a) => String(a.afterModule))
    );

    let updatedCount = 0;
    let cursor = 0;

    for (let i = 0; i < allAssignments.length; i += 1) {
      const a = allAssignments[i];
      if (mode === 'unassigned' && a.afterModule) continue;

      let targetMod = null;
      if (mode === 'unassigned') {
        targetMod = modules.find((m) => !occupiedModIds.has(String(m._id))) || modules[modules.length - 1];
        occupiedModIds.add(String(targetMod._id));
      } else {
        const idx = Math.min(modules.length - 1, cursor);
        targetMod = modules[idx];
        cursor += 1;
      }

      const modIdx = modules.findIndex((m) => String(m._id) === String(targetMod._id));
      a.afterModule = targetMod._id;
      a.unlocksNextModule = modIdx >= 0 && modIdx < modules.length - 1;
      // eslint-disable-next-line no-await-in-loop
      await a.save();
      updatedCount += 1;
    }

    res.status(200).json({
      success: true,
      updatedCount,
      message:
        updatedCount > 0
          ? `Automatically placed ${updatedCount} assignment(s) across course modules.`
          : 'Every assignment is already assigned to a module.',
    });
  } catch (error) {
    console.error('Error in autoAssignModulesForCourse:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to auto-assign assignments to modules.',
    });
  }
};

module.exports = {
  createAssessment,
  getAssessmentsByCourse,
  getAssessmentById,
  updateAssessment,
  deleteAssessment,
  autoAssignModulesForCourse,
  addQuestion,
  updateQuestion,
  deleteQuestion,
};
