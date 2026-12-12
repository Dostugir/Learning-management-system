/**
 * ============================================================
 * SmartLearn Academy - Academic Honor Roll & Leaderboard
 * ============================================================
 */

import React, { useState, useEffect } from 'react';
import API from '../../api/axios';
import LoadingSpinner from '../../components/common/LoadingSpinner';
import { HiOutlineAcademicCap } from 'react-icons/hi';

const Leaderboard = () => {
  const [leaderboard, setLeaderboard] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchLeaderboard = async () => {
      try {
        setLoading(true);
        const { data } = await API.get('/enrollments/leaderboard');
        setLeaderboard(data.leaderboard || []);
      } catch (err) {
        console.error('Failed to load leaderboard:', err);
      } finally {
        setLoading(false);
      }
    };
    fetchLeaderboard();
  }, []);

  if (loading) return <LoadingSpinner text="Calculating academic honor roll..." />;

  const topThree = leaderboard.slice(0, 3);

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
      <div className="text-center mb-12">
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-md bg-gold-50 text-gold-700 text-xs font-bold uppercase tracking-wider mb-3 border border-gold-200">
          <HiOutlineAcademicCap className="w-4 h-4 text-gold-600" />
          Merit &amp; Distinction
        </span>
        <h1 className="font-display text-4xl font-semibold text-dark-900 tracking-tight">
          Academic Honor Roll
        </h1>
        <p className="text-sm text-dark-500 max-w-lg mx-auto mt-2">
          Recognizing learners demonstrating mastery across completed courses and verified assessments.
        </p>
      </div>

      {topThree.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-10 items-end">
          {topThree[1] && (
            <div className="bg-white rounded-2xl p-6 border border-surface-border shadow-card text-center order-2 md:order-1">
              <span className="text-xs font-mono font-bold text-dark-500 uppercase">Rank #2</span>
              <h3 className="text-lg font-bold text-dark-900 mt-1">{topThree[1].name}</h3>
              <p className="text-sm font-mono font-bold text-primary-600 mt-1">
                {topThree[1].points} pts
              </p>
              <div className="mt-4 pt-4 border-t border-surface-border flex justify-around text-xs text-dark-600">
                <span>{topThree[1].completedCourses} Completed</span>
                <span>{topThree[1].averageScore}% Avg</span>
              </div>
            </div>
          )}

          {topThree[0] && (
            <div className="bg-primary-900 text-white rounded-2xl p-8 shadow-modal text-center order-1 md:order-2 border-2 border-gold-400">
              <span className="inline-block px-2.5 py-0.5 rounded bg-gold-500 text-dark-900 text-[10px] font-extrabold uppercase tracking-wider mb-2">
                Top Scholar #1
              </span>
              <h3 className="font-display text-2xl font-semibold text-white">{topThree[0].name}</h3>
              <p className="text-base font-mono font-bold text-gold-300 mt-1">
                {topThree[0].points} pts
              </p>
              <div className="mt-5 pt-4 border-t border-white/15 flex justify-around text-xs text-slate-200 font-semibold">
                <span>{topThree[0].completedCourses} Courses</span>
                <span>{topThree[0].averageScore}% Avg</span>
              </div>
            </div>
          )}

          {topThree[2] && (
            <div className="bg-white rounded-2xl p-6 border border-surface-border shadow-card text-center order-3">
              <span className="text-xs font-mono font-bold text-dark-500 uppercase">Rank #3</span>
              <h3 className="text-lg font-bold text-dark-900 mt-1">{topThree[2].name}</h3>
              <p className="text-sm font-mono font-bold text-primary-600 mt-1">
                {topThree[2].points} pts
              </p>
              <div className="mt-4 pt-4 border-t border-surface-border flex justify-around text-xs text-dark-600">
                <span>{topThree[2].completedCourses} Completed</span>
                <span>{topThree[2].averageScore}% Avg</span>
              </div>
            </div>
          )}
        </div>
      )}

      <div className="bg-white rounded-2xl border border-surface-border shadow-card overflow-hidden">
        <table className="min-w-full divide-y divide-surface-border text-left text-sm">
          <thead className="bg-surface-canvas text-xs font-bold text-dark-500 uppercase">
            <tr>
              <th className="px-6 py-4">Rank</th>
              <th className="px-6 py-4">Learner</th>
              <th className="px-6 py-4">Completed</th>
              <th className="px-6 py-4">Quiz Average</th>
              <th className="px-6 py-4 text-right">Points</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-surface-border">
            {leaderboard.map((item, index) => (
              <tr key={item._id} className="hover:bg-surface-canvas transition">
                <td className="px-6 py-4 font-mono font-bold text-dark-900">#{index + 1}</td>
                <td className="px-6 py-4 font-bold text-dark-900 flex items-center gap-3">
                  <div className="w-8 h-8 rounded-full bg-primary-50 text-primary-700 flex items-center justify-center font-bold text-xs">
                    {item.name[0]}
                  </div>
                  <span>{item.name}</span>
                </td>
                <td className="px-6 py-4 font-mono text-dark-700">{item.completedCourses}</td>
                <td className="px-6 py-4 font-mono text-dark-700">{item.averageScore}%</td>
                <td className="px-6 py-4 text-right font-mono font-bold text-primary-700">
                  {item.points}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export default Leaderboard;
