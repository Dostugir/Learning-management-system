/**
 * ============================================================
 * SmartLearn LMS - Submission & Grading Controller
 * ============================================================
 * 
 * Manages student submissions for quizzes, assignments, and exams.
 * Includes automated grading logic for MCQs and True/False tests,
 * and manual grading endpoints with feedback for instructors.
 * 
 * @module controllers/submissionController
 */

const Submission = require('../models/Submission');
const Assessment = require('../models/Assessment');
const Question = require('../models/Question');
const Grade = require('../models/Grade');
const { createNotification, calculatePercentage } = require('../utils/helpers');

/**
 * Submit assessment answers (Auto-grades MCQ and True/False)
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

    // Retrieve all questions with correct answers for grading
    const questions = await Question.find({ assessment: assessmentId });

    let calculatedScore = 0;
    let totalMarksAvailable = 0;
    let isFullyAutoGraded = true;

    // Build question map for instant lookup
    const questionMap = new Map();
    questions.forEach((q) => {
      questionMap.set(q._id.toString(), q);
      totalMarksAvailable += q.marks || 5;
    });

    // Check each submitted answer
    if (Array.isArray(answers)) {
      answers.forEach((ans) => {
        const questionDoc = questionMap.get(ans.question?.toString());
        if (!questionDoc) return;

        if (questionDoc.type === 'mcq') {
          // Compare chosen option index with isCorrect option in questionDoc
          const correctIndex = questionDoc.options.findIndex((opt) => opt.isCorrect);
          if (correctIndex !== -1 && ans.selectedOption === correctIndex) {
            calculatedScore += questionDoc.marks || 5;
          }
        } else if (questionDoc.type === 'truefalse') {
          const expected = (questionDoc.correctAnswer || '').toLowerCase().trim();
          const submitted = (ans.textAnswer || '').toLowerCase().trim();
          if (expected && expected === submitted) {
            calculatedScore += questionDoc.marks || 5;
          }
        } else {
          // Short answer / essay requires manual instructor review
          isFullyAutoGraded = false;
        }
      });
    }

    const status = isFullyAutoGraded ? 'graded' : 'submitted';

    const submission = await Submission.create({
      assessment: assessmentId,
      user: req.user._id,
      answers: answers || [],
      fileUrl: fileUrl || '',
      score: calculatedScore,
      totalMarks: totalMarksAvailable || assessment.totalMarks || 100,
      status,
      submittedAt: new Date(),
      gradedAt: isFullyAutoGraded ? new Date() : null,
    });

    // If auto-graded, create a formal Grade record immediately
    if (isFullyAutoGraded) {
      const percentage = calculatePercentage(calculatedScore, totalMarksAvailable || 100);

      await Grade.create({
        submission: submission._id,
        user: req.user._id,
        course: assessment.course,
        score: calculatedScore,
        totalMarks: totalMarksAvailable || 100,
        percentage,
        feedback: `Auto-graded. You scored ${calculatedScore}/${totalMarksAvailable} (${percentage}%).`,
      });

      await createNotification(
        req.user._id,
        'Quiz Graded',
        `Your submission for "${assessment.title}" has been graded: ${percentage}%.`,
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
    }

    res.status(201).json({
      success: true,
      message: isFullyAutoGraded
        ? 'Quiz submitted and auto-graded successfully!'
        : 'Assignment submitted successfully. Pending instructor review.',
      submission,
      score: calculatedScore,
      totalMarks: totalMarksAvailable,
      status,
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

    res.status(200).json({
      success: true,
      count: submissions.length,
      submissions,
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
 * @access Private (Instructor / Admin)
 */
const getSubmissionsForAssessment = async (req, res) => {
  try {
    const { assessmentId } = req.params;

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
 * Grade a submission and give feedback (Instructor)
 * @route PUT /api/submissions/grade/:submissionId
 * @access Private (Instructor / Admin)
 */
const gradeSubmission = async (req, res) => {
  try {
    const { submissionId } = req.params;
    const { score, feedback } = req.body;

    const submission = await Submission.findById(submissionId).populate('assessment');
    if (!submission) {
      return res.status(404).json({ success: false, message: 'Submission not found.' });
    }

    submission.score = Number(score);
    submission.status = 'graded';
    submission.gradedAt = new Date();
    await submission.save();

    const percentage = calculatePercentage(submission.score, submission.totalMarks);

    // Upsert Grade document
    let grade = await Grade.findOne({ submission: submission._id });
    if (grade) {
      grade.score = submission.score;
      grade.percentage = percentage;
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
        totalMarks: submission.totalMarks,
        percentage,
        feedback: feedback || '',
        gradedBy: req.user._id,
        gradedAt: new Date(),
      });
    }

    // Send notification to student
    await createNotification(
      submission.user,
      'Grade Published',
      `Your submission for "${submission.assessment.title}" has been graded: ${percentage}%.`,
      'info',
      `/grades`
    );

    res.status(200).json({
      success: true,
      message: 'Submission graded successfully.',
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
  gradeSubmission,
};
