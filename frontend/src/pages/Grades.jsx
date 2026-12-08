/**
 * ============================================================
 * SmartLearn LMS - Grades Page
 * ============================================================
 * 
 * Student Gradebook and Assessment performance ledger.
 * Displays scores, percentages, and instructor feedback.
 * 
 * @page
 */

import React, { useState, useEffect } from 'react';
import API from '../api/axios';
import LoadingSpinner from '../components/LoadingSpinner';
import EmptyState from '../components/EmptyState';
import { HiOutlineBadgeCheck, HiOutlineDocumentText } from 'react-icons/hi';

const Grades = () => {
  const [submissions, setSubmissions] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchGrades = async () => {
      try {
        setLoading(true);
        const { data } = await API.get('/submissions/my-submissions');
        setSubmissions(data.submissions || []);
      } catch (err) {
        console.error('Failed to load submissions:', err);
      } finally {
        setLoading(false);
      }
    };

    fetchGrades();
  }, []);

  if (loading) {
    return <LoadingSpinner text="Retrieving grade records..." />;
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      <div className="mb-8">
        <h1 className="text-3xl font-black text-gray-900">Academic Gradebook</h1>
        <p className="text-gray-500 text-sm mt-1">
          Review your quiz results, assignment scores, and teacher evaluations
        </p>
      </div>

      {submissions.length > 0 ? (
        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
          <table className="min-w-full divide-y divide-gray-200 text-left text-sm">
            <thead className="bg-gray-50/50 text-xs font-bold text-gray-500 uppercase">
              <tr>
                <th className="px-6 py-4">Assessment</th>
                <th className="px-6 py-4">Course</th>
                <th className="px-6 py-4">Score</th>
                <th className="px-6 py-4">Percentage</th>
                <th className="px-6 py-4">Status</th>
                <th className="px-6 py-4">Date</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {submissions.map((sub) => {
                const percentage = Math.round((sub.score / (sub.totalMarks || 1)) * 100);
                const passingMarks = sub.assessment?.passingMarks;
                const assessmentTotal = sub.assessment?.totalMarks || sub.totalMarks || 100;
                const passingPercentage =
                  passingMarks !== undefined && passingMarks !== null
                    ? Math.round((passingMarks / assessmentTotal) * 100)
                    : 40;
                const isPassed = percentage >= passingPercentage;

                return (
                  <tr key={sub._id} className="hover:bg-gray-50/50 transition">
                    <td className="px-6 py-4 font-bold text-gray-900">
                      {sub.assessment?.title || 'Assessment'}
                    </td>
                    <td className="px-6 py-4 text-gray-600">
                      {sub.assessment?.course?.title || 'Course'}
                    </td>
                    <td className="px-6 py-4 font-semibold text-gray-800">
                      {sub.score} / {sub.totalMarks}
                    </td>
                    <td className="px-6 py-4">
                      {sub.status === 'submitted' ? (
                        <span className="px-2.5 py-1 text-xs font-bold rounded-lg bg-amber-100 text-amber-800">
                          Awaiting instructor review
                        </span>
                      ) : (
                        <span className={`px-2.5 py-1 text-xs font-bold rounded-lg ${
                          isPassed ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-800'
                        }`}>
                          {percentage}% {sub.letterGrade ? `· ${sub.letterGrade} ` : ''}{isPassed ? 'Passed' : 'Below pass mark'}
                        </span>
                      )}
                      {sub.feedback && sub.status !== 'submitted' && (
                        <p className="text-[11px] text-gray-500 mt-1.5 max-w-xs" title={sub.feedback}>
                          “{sub.feedback.length > 140 ? `${sub.feedback.slice(0, 140)}…` : sub.feedback}”
                        </p>
                      )}
                    </td>
                    <td className="px-6 py-4 uppercase text-xs font-semibold text-gray-500">
                      {sub.status === 'returned' ? <span className="text-amber-700">Returned with feedback</span> : sub.status}
                    </td>
                    <td className="px-6 py-4 text-xs text-gray-400">
                      {new Date(sub.submittedAt).toLocaleDateString()}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : (
        <EmptyState
          icon={HiOutlineBadgeCheck}
          title="No graded submissions yet"
          description="Take quizzes and submit assignments to see your academic records here."
          actionText="View Enrolled Courses"
          actionLink="/my-courses"
        />
      )}
    </div>
  );
};

export default Grades;
