/**
 * ============================================================
 * SmartLearn LMS - Submission Controller
 * ============================================================
 *
 * Student submissions, automatic grading of objective questions,
 * the instructor review queue and manual grading (with letter grades
 * on the Bangladesh UGC scale and an optional "returned" hand-back).
 *
 * @module controllers/submissionController
 */

const Submission = require('../models/Submission');
const Assessment = require('../models/Assessment');
const Question = require('../models/Question');
const Grade = require('../models/Grade');
const Course = require('../models/Course');
const Module = require('../models/Module');
const Enrollment = require('../models/Enrollment');
const { createNotification, calculatePercentage, computeLetterGrade } = require('../utils/helpers');
const { queueUserEmail } = require('../services/mailer');
const User = require('../models/User');
const { recordAudit } = require('../utils/audit');

const OBJECTIVE_TYPES = new Set(['mcq', 'truefalse']);

/** Instructor must own the course (admins may act on any course). */
const canManageCourse = async (user, courseId) => {
  if (user.role === 'admin') return true;
  const course = await Course.findById(courseId);
  return Boolean(course && String(course.instructor) === String(user._id));
};

/**
 * Submit assessment answers (auto-grades MCQ and True/False)
 * @route POST /api/submissions
 * @access Private (Student)
 */
const submitAssessment = async (req, res) => {
  try {
    const { assessmentId, answers, fileUrl } = req.body;

    if (!assessmentId) {
      return res.status(400).json({ success: false, message: 'assessmentId is required.' });
    }

    const assessment = await Assessment.findById(assessmentId);
    if (!assessment) {
      return res.status(404).json({ success: false, message: 'Assessment not found.' });
    }
    if (!assessment.isPublished) {
      return res.status(403).json({ success: false, message: 'This assessment is not open for submissions yet.' });
    }
    if (assessment.dueDate && new Date(assessment.dueDate) < new Date()) {
      return res.status(400).json({ success: false, message: 'The due date for this assessment has passed.' });
    }
    const enrollment = await Enrollment.findOne({ user: req.user._id, course: assessment.course });
    if (!enrollment || enrollment.status === 'dropped') {
      return res.status(403).json({ success: false, message: 'Enroll in this course before submitting assessments.' });
    }

    // Strict single-attempt enforcement for quizzes
    const existingSubs = await Submission.find({ assessment: assessmentId, user: req.user._id });
    if (assessment.type === 'quiz' && existingSubs.length > 0) {
      return res.status(409).json({
        success: false,
        alreadyAttempted: true,
        message: 'You have already completed this quiz. Each quiz can only be taken once.',
      });
    }

    const questions = await Question.find({ assessment: assessmentId });

    let calculatedScore = 0;
    let totalMarksAvailable = 0;
    // Manual review is needed whenever the assessment contains any written question,
    // even if the student left it blank.
    const needsManualReview = questions.some((q) => !OBJECTIVE_TYPES.has(q.type));

    const questionMap = new Map();
    questions.forEach((q) => {
      questionMap.set(q._id.toString(), q);
      totalMarksAvailable += q.marks || 5;
    });

    if (Array.isArray(answers)) {
      answers.forEach((ans) => {
        const questionDoc = questionMap.get(ans.question?.toString());
        if (!questionDoc) return;

        if (questionDoc.type === 'mcq') {
          const correctIndex = (questionDoc.options || []).findIndex((opt) => opt.isCorrect);
          if (correctIndex !== -1 && Number(ans.selectedOption) === correctIndex) {
            calculatedScore += questionDoc.marks || 5;
          }
        } else if (questionDoc.type === 'truefalse') {
          const expected = (questionDoc.correctAnswer || '').toLowerCase().trim();
          const submitted = (ans.textAnswer || '').toLowerCase().trim();
          if (expected && expected === submitted) {
            calculatedScore += questionDoc.marks || 5;
          }
        }
      });
    }

    const isFullyAutoGraded = !needsManualReview;
    const status = isFullyAutoGraded ? 'graded' : 'submitted';
    const totalMarks = totalMarksAvailable || assessment.totalMarks || 100;

    const submission = await Submission.create({
      assessment: assessmentId,
      user: req.user._id,
      answers: answers || [],
      fileUrl: fileUrl || '',
      score: calculatedScore,
      totalMarks,
      status,
      submittedAt: new Date(),
      gradedAt: isFullyAutoGraded ? new Date() : null,
    });

    if (isFullyAutoGraded) {
      const percentage = calculatePercentage(calculatedScore, totalMarks);
      await Grade.create({
        submission: submission._id,
        user: req.user._id,
        course: assessment.course,
        score: calculatedScore,
        totalMarks,
        percentage,
        letterGrade: computeLetterGrade(percentage),
        feedback: `Auto-graded. You scored ${calculatedScore}/${totalMarks} (${percentage}%).`,
      });

      await createNotification(
        req.user._id,
        'Quiz Graded',
        `Your submission for "${assessment.title}" has been graded: ${percentage}% (${computeLetterGrade(percentage)}).`,
        percentage >= (assessment.passingMarks || 40) ? 'success' : 'warning',
        `/grades`
      );
    } else {
      await createNotification(
        req.user._id,
        'Assignment Submitted',
        `Your submission for "${assessment.title}" has been received and is waiting for instructor review.`,
        'info',
        `/grades`
      );
      // Tell the course instructor there is something to review
      const course = await Course.findById(assessment.course);
      if (course?.instructor) {
        await createNotification(
          course.instructor,
          'Submission Awaiting Review',
          `${req.user.firstName} ${req.user.lastName} submitted "${assessment.title}" in "${course.title}".`,
          'warning',
          '/instructor/grading'
        );
      }
    }

    let unlockedNextModule = null;
    if (Boolean(assessment.unlocksNextModule) && assessment.afterModule) {
      const sortedMods = await Module.find({ course: assessment.course }).sort({ order: 1 });
      const curIdx = sortedMods.findIndex((m) => String(m._id) === String(assessment.afterModule));
      if (curIdx >= 0 && curIdx + 1 < sortedMods.length) {
        const nextMod = sortedMods[curIdx + 1];
        unlockedNextModule = { _id: nextMod._id, title: nextMod.title };
        await createNotification(
          req.user._id,
          'Next Module Unlocked!',
          `Submitting "${assessment.title}" unlocked "${nextMod.title}".`,
          'success',
          `/course/${assessment.course}/learn`
        );
      }
    }

    res.status(201).json({
      success: true,
      message: isFullyAutoGraded
        ? unlockedNextModule
          ? `Quiz submitted and auto-graded! "${unlockedNextModule.title}" is now unlocked.`
          : 'Quiz submitted and auto-graded successfully!'
        : unlockedNextModule
        ? `Assignment submitted! "${unlockedNextModule.title}" is now unlocked.`
        : 'Assignment submitted successfully. Pending instructor review.',
      submission,
      score: calculatedScore,
      totalMarks,
      status,
      unlockedNextModule,
    });
  } catch (error) {
    console.error('Error in submitAssessment:', error);
    res.status(500).json({
      success: false,
      message: error.message || 'Failed to submit assessment.',
    });
  }
};

/**
 * Get all submissions by currently logged-in student
 * @route GET /api/submissions/my-submissions
 * @access Private (Student)
 */
const getMySubmissions = async (req, res) => {
  try {
    const submissions = await Submission.find({ user: req.user._id })
      .populate({
        path: 'assessment',
        select: 'title type totalMarks passingMarks course',
        populate: {
          path: 'course',
          select: 'title',
        },
      })
      .sort({ submittedAt: -1 });

    const grades = await Grade.find({ submission: { $in: submissions.map((s) => s._id) } });
    const gradeBySubmission = new Map(grades.map((g) => [String(g.submission), g]));
    const enriched = submissions.map((s) => {
      const obj = s.toObject();
      const g = gradeBySubmission.get(String(s._id));
      obj.letterGrade = g?.letterGrade || '';
      obj.percentage = g?.percentage ?? null;
      obj.feedback = g?.feedback || '';
      return obj;
    });

    res.status(200).json({
      success: true,
      count: enriched.length,
      submissions: enriched,
    });
  } catch (error) {
    console.error('Error in getMySubmissions:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to retrieve submissions.',
    });
  }
};

/**
 * Get all submissions for an assessment (Instructor view)
 * @route GET /api/submissions/assessment/:assessmentId
 * @access Private (Course instructor / Admin)
 */
const getSubmissionsForAssessment = async (req, res) => {
  try {
    const { assessmentId } = req.params;
    const assessment = await Assessment.findById(assessmentId);
    if (!assessment) {
      return res.status(404).json({ success: false, message: 'Assessment not found.' });
    }
    if (!(await canManageCourse(req.user, assessment.course))) {
      return res.status(403).json({ success: false, message: 'You can only review submissions for your own courses.' });
    }

    const submissions = await Submission.find({ assessment: assessmentId })
      .populate('user', 'firstName lastName email avatar')
      .sort({ submittedAt: -1 });

    res.status(200).json({
      success: true,
      count: submissions.length,
      submissions,
    });
  } catch (error) {
    console.error('Error in getSubmissionsForAssessment:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to retrieve submissions.',
    });
  }
};

/**
 * Review queue for the signed-in instructor (all their courses) or admin (all courses)
 * @route GET /api/submissions/instructor/queue?status=submitted|graded|returned|all
 * @access Private (Instructor / Admin)
 */
const getInstructorSubmissionQueue = async (req, res) => {
  try {
    const status = String(req.query.status || 'submitted');
    const courseFilter = req.user.role === 'admin' ? {} : { instructor: req.user._id };
    const courses = await Course.find(courseFilter);
    const courseIds = courses.map((c) => c._id);
    if (courseIds.length === 0) {
      return res.status(200).json({ success: true, count: 0, submissions: [] });
    }
    const assessments = await Assessment.find({ course: { $in: courseIds } });
    if (assessments.length === 0) {
      return res.status(200).json({ success: true, count: 0, submissions: [] });
    }
    const assessmentIds = assessments.map((a) => a._id);
    const assessMap = new Map(assessments.map((a) => [String(a._id), a]));
    const courseMap = new Map(courses.map((c) => [String(c._id), c.title]));

    const filter = { assessment: { $in: assessmentIds } };
    if (status !== 'all') filter.status = status;
    const submissions = await Submission.find(filter)
      .populate('user', 'firstName lastName email')
      .sort({ submittedAt: -1 })
      .limit(300);

    const questions = await Question.find({ assessment: { $in: assessmentIds } });
    const qByAssessment = new Map();
    questions.forEach((q) => {
      const key = String(q.assessment);
      if (!qByAssessment.has(key)) qByAssessment.set(key, []);
      qByAssessment.get(key).push(q.toObject());
    });
    const grades = await Grade.find({ submission: { $in: submissions.map((s) => s._id) } });
    const gradeBySubmission = new Map(grades.map((g) => [String(g.submission), g]));

    const enriched = submissions.map((s) => {
      const obj = s.toObject();
      const a = assessMap.get(String(obj.assessment));
      const g = gradeBySubmission.get(String(obj._id));
      obj.assessmentTitle = a?.title || 'Assessment';
      obj.assessmentType = a?.type || 'quiz';
      obj.courseTitle = courseMap.get(String(a?.course)) || '';
      obj.feedback = g?.feedback || '';
      obj.letterGrade = g?.letterGrade || '';
      obj.questions = (qByAssessment.get(String(obj.assessment)) || []).sort(
        (x, y) => (x.order || 0) - (y.order || 0)
      );
      return obj;
    });

    res.status(200).json({ success: true, count: enriched.length, submissions: enriched });
  } catch (error) {
    console.error('Error in getInstructorSubmissionQueue:', error);
    res.status(500).json({ success: false, message: 'Failed to load the review queue.' });
  }
};

/**
 * Grade a submission and give feedback
 * @route PUT /api/submissions/grade/:submissionId
 * @body { score, feedback, returnToStudent? }
 * @access Private (Course instructor / Admin)
 */
const gradeSubmission = async (req, res) => {
  try {
    const { submissionId } = req.params;
    const { score, feedback, returnToStudent = false } = req.body;

    const submission = await Submission.findById(submissionId).populate('assessment');
    if (!submission) {
      return res.status(404).json({ success: false, message: 'Submission not found.' });
    }
    if (!submission.assessment || !(await canManageCourse(req.user, submission.assessment.course))) {
      return res.status(403).json({ success: false, message: 'You can only grade submissions for your own courses.' });
    }

    const maxMarks = Number(submission.totalMarks || 100);
    const numericScore = Number(score);
    if (!Number.isFinite(numericScore) || numericScore < 0 || numericScore > maxMarks) {
      return res.status(400).json({ success: false, message: `Score must be between 0 and ${maxMarks}.` });
    }

    submission.score = numericScore;
    // "returned" = graded and handed back with feedback for the student to act on
    submission.status = returnToStudent ? 'returned' : 'graded';
    submission.gradedAt = new Date();
    await submission.save();

    const percentage = calculatePercentage(submission.score, maxMarks);
    const letterGrade = computeLetterGrade(percentage);

    let grade = await Grade.findOne({ submission: submission._id });
    if (grade) {
      grade.score = submission.score;
      grade.percentage = percentage;
      grade.letterGrade = letterGrade;
      grade.feedback = feedback || grade.feedback;
      grade.gradedBy = req.user._id;
      grade.gradedAt = new Date();
      await grade.save();
    } else {
      grade = await Grade.create({
        submission: submission._id,
        user: submission.user,
        course: submission.assessment.course,
        score: submission.score,
        totalMarks: maxMarks,
        percentage,
        letterGrade,
        feedback: feedback || '',
        gradedBy: req.user._id,
        gradedAt: new Date(),
      });
    }

    await recordAudit(req, 'submission.graded', {
      entityType: 'submission',
      entityId: submission._id,
      summary: `Graded "${submission.assessment.title}": ${submission.score}/${maxMarks} (${letterGrade})`,
      metadata: { returned: Boolean(returnToStudent), percentage },
    });

    await createNotification(
      submission.user,
      returnToStudent ? 'Submission Returned with Feedback' : 'Grade Published',
      `Your submission for "${submission.assessment.title}" has been graded: ${percentage}% (${letterGrade}).`,
      returnToStudent ? 'warning' : 'info',
      `/grades`
    );

    queueUserEmail('grade.published', await User.findById(submission.user), {
      assessmentTitle: submission.assessment.title,
      percentage,
      letterGrade,
      feedback: feedback || 'No written feedback.',
    });

    res.status(200).json({
      success: true,
      message: returnToStudent ? 'Submission graded and returned to the student.' : 'Submission graded successfully.',
      submission,
      grade,
    });
  } catch (error) {
    console.error('Error in gradeSubmission:', error);
    res.status(500).json({
      success: false,
      message: error.message || 'Failed to grade submission.',
    });
  }
};

module.exports = {
  submitAssessment,
  getMySubmissions,
  getSubmissionsForAssessment,
  getInstructorSubmissionQueue,
  gradeSubmission,
};
