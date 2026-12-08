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
    const { course, title, description, type, totalMarks, passingMarks, duration, dueDate, isPublished } = req.body;

    if (!course || !title) {
      return res.status(400).json({
        success: false,
        message: 'Course ID and Assessment title are required.',
      });
    }

    if (!(await ownsCourse(req.user, course))) {
      return res.status(403).json(DENY);
    }

    const assessment = await Assessment.create({
      course,
      title,
      description: description || '',
      type: type || 'quiz',
      totalMarks: totalMarks ? Number(totalMarks) : 100,
      passingMarks: passingMarks ? Number(passingMarks) : 40,
      duration: duration ? Number(duration) : 30,
      dueDate: dueDate || null,
      isPublished: isPublished !== undefined ? isPublished : true,
    });

    res.status(201).json({
      success: true,
      message: 'Assessment created successfully.',
      assessment,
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

    const assessments = await Assessment.find(filter).sort({ createdAt: -1 });

    res.status(200).json({
      success: true,
      count: assessments.length,
      assessments,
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

    // If user is a student, strip the isCorrect flag so they cannot inspect answers in frontend
    if (req.user.role === 'student') {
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

    res.status(200).json({
      success: true,
      assessment: {
        ...assessment.toObject(),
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

    const { title, description, type, totalMarks, passingMarks, duration, dueDate, isPublished } = req.body;

    if (title) assessment.title = title;
    if (description !== undefined) assessment.description = description;
    if (type) assessment.type = type;
    if (totalMarks !== undefined) assessment.totalMarks = Number(totalMarks);
    if (passingMarks !== undefined) assessment.passingMarks = Number(passingMarks);
    if (duration !== undefined) assessment.duration = Number(duration);
    if (dueDate !== undefined) assessment.dueDate = dueDate;
    if (isPublished !== undefined) assessment.isPublished = isPublished;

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

module.exports = {
  createAssessment,
  getAssessmentsByCourse,
  getAssessmentById,
  updateAssessment,
  deleteAssessment,
  addQuestion,
  updateQuestion,
  deleteQuestion,
};
