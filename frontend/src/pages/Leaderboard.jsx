/**
 * ============================================================
 * SmartLearn LMS - Gamification Leaderboard
 * ============================================================
 * 
 * Student rankings based on completed curriculum courses,
 * quiz assessment averages, and cumulative learning points.
 * 
 * @page
 */

import React, { useState, useEffect } from 'react';
import API from '../api/axios';
import LoadingSpinner from '../components/LoadingSpinner';
import { HiOutlineFire, HiOutlineBadgeCheck, HiOutlineSparkles } from 'react-icons/hi';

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

  if (loading) {
    return <LoadingSpinner text="Calculating academic rankings..." />;
  }

  const topThree = leaderboard.slice(0, 3);
  const remaining = leaderboard.slice(3);

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      <div className="text-center mb-12">
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-50 text-amber-700 text-xs font-bold uppercase tracking-wider mb-3 border border-amber-200">
          <HiOutlineFire className="w-4 h-4 text-amber-500" />
          Academic Gamification
        </span>
        <h1 className="text-4xl font-black text-gray-900 tracking-tight">Student Honor Roll & Leaderboard</h1>
        <p className="text-sm text-gray-500 max-w-lg mx-auto mt-2">
          Recognizing the top learners who master curriculum modules, excel in quizzes, and earn verifiable certifications.
        </p>
      </div>

      {/* Top 3 Podium Cards */}
      {topThree.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-12 items-end">
          {/* Rank 2 (Silver) */}
          {topThree[1] && (
            <div className="bg-white rounded-3xl p-6 border border-gray-100 shadow-md text-center transform md:-translate-y-2 order-2 md:order-1">
              <span className="text-3xl mb-2 block">🥈</span>
              <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">Rank #2</span>
              <h3 className="text-lg font-bold text-gray-900 mt-1">{topThree[1].name}</h3>
              <p className="text-xs text-blue-600 font-semibold mt-1">{topThree[1].points} Points</p>
              <div className="mt-4 pt-4 border-t border-gray-100 flex justify-around text-xs text-gray-500 font-medium">
                <span>{topThree[1].completedCourses} Completed</span>
                <span>{topThree[1].averageScore}% Avg</span>
              </div>
            </div>
          )}

          {/* Rank 1 (Gold) */}
          {topThree[0] && (
            <div className="bg-gradient-to-b from-amber-500 to-amber-600 text-white rounded-3xl p-8 shadow-xl text-center transform md:-translate-y-6 order-1 md:order-2 border-4 border-amber-300">
              <span className="text-4xl mb-2 block animate-bounce">👑</span>
              <span className="text-xs font-extrabold uppercase tracking-widest text-amber-200">Champion #1</span>
              <h3 className="text-2xl font-black mt-1 text-white">{topThree[0].name}</h3>
              <p className="text-sm font-extrabold text-amber-100 mt-1">{topThree[0].points} Points</p>
              <div className="mt-6 pt-4 border-t border-amber-400/40 flex justify-around text-xs text-amber-100 font-bold">
                <span>{topThree[0].completedCourses} Courses Done</span>
                <span>{topThree[0].averageScore}% Avg Score</span>
              </div>
            </div>
          )}

          {/* Rank 3 (Bronze) */}
          {topThree[2] && (
            <div className="bg-white rounded-3xl p-6 border border-gray-100 shadow-md text-center order-3">
              <span className="text-3xl mb-2 block">🥉</span>
              <span className="text-xs font-bold text-amber-800 uppercase tracking-wider">Rank #3</span>
              <h3 className="text-lg font-bold text-gray-900 mt-1">{topThree[2].name}</h3>
              <p className="text-xs text-blue-600 font-semibold mt-1">{topThree[2].points} Points</p>
              <div className="mt-4 pt-4 border-t border-gray-100 flex justify-around text-xs text-gray-500 font-medium">
                <span>{topThree[2].completedCourses} Completed</span>
                <span>{topThree[2].averageScore}% Avg</span>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Full Leaderboard Table */}
      <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
        <table className="min-w-full divide-y divide-gray-200 text-left text-sm">
          <thead className="bg-gray-50/50 text-xs font-bold text-gray-500 uppercase">
            <tr>
              <th className="px-6 py-4">Rank</th>
              <th className="px-6 py-4">Student Name</th>
              <th className="px-6 py-4">Completed Courses</th>
              <th className="px-6 py-4">Assessment Average</th>
              <th className="px-6 py-4 text-right">Total Points</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {leaderboard.map((item, index) => (
              <tr key={item._id} className="hover:bg-gray-50/50 transition">
                <td className="px-6 py-4 font-black text-gray-900">
                  {index === 0 ? '🥇 1' : index === 1 ? '🥈 2' : index === 2 ? '🥉 3' : `#${index + 1}`}
                </td>
                <td className="px-6 py-4 font-bold text-gray-900 flex items-center gap-3">
                  <div className="w-8 h-8 rounded-full bg-blue-50 text-blue-700 flex items-center justify-center font-bold text-xs">
                    {item.name[0]}
                  </div>
                  <span>{item.name}</span>
                </td>
                <td className="px-6 py-4 text-gray-600 font-semibold">{item.completedCourses}</td>
                <td className="px-6 py-4 text-gray-600 font-semibold">{item.averageScore}%</td>
                <td className="px-6 py-4 text-right font-black text-blue-600">{item.points}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export default Leaderboard;
