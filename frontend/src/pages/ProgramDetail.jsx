/**
 * ============================================================
 * SmartLearn Academy - Stacked Program Roadmap Page
 * ============================================================
 */

import React, { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import API from '../api/axios';
import LoadingSpinner from '../components/LoadingSpinner';
import {
  HiOutlineBadgeCheck,
  HiOutlineCheckCircle,
  HiOutlineClock,
  HiOutlineArrowRight,
  HiOutlineArrowLeft,
} from 'react-icons/hi';

const ProgramDetail = () => {
  const { id } = useParams();
  const [program, setProgram] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchProgram = async () => {
      try {
        setLoading(true);
        const { data } = await API.get(`/programs/${id}`);
        setProgram(data.program);
      } catch (err) {
        console.error('Failed to load program:', err);
      } finally {
        setLoading(false);
      }
    };
    fetchProgram();
  }, [id]);

  if (loading) return <LoadingSpinner text="Loading program roadmap..." />;

  if (!program) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-20 text-center">
        <h2 className="font-display text-2xl font-semibold text-dark-900">Program not found.</h2>
        <Link to="/programs" className="text-primary-600 font-bold text-sm mt-3 inline-block">
          Return to Programs
        </Link>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-surface-canvas pb-16">
      {/* Header Banner */}
      <div className="bg-primary-900 text-white py-14 px-4 sm:px-6 lg:px-8 border-b border-primary-800">
        <div className="max-w-7xl mx-auto">
          <Link
            to="/programs"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-300 hover:text-white mb-5"
          >
            <HiOutlineArrowLeft className="w-4 h-4" />
            <span>All Programs</span>
          </Link>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            <div className="lg:col-span-8">
              <div className="flex flex-wrap items-center gap-2 mb-3">
                <span className="px-2.5 py-1 rounded bg-gold-500 text-dark-900 text-[11px] font-extrabold uppercase">
                  {program.programType}
                </span>
                <span className="text-xs font-semibold text-gold-200">{program.institutionName}</span>
              </div>
              <h1 className="font-display text-3xl sm:text-5xl font-semibold mb-3">
                {program.title}
              </h1>
              <p className="text-slate-300 text-sm sm:text-base max-w-2xl leading-relaxed">
                {program.description}
              </p>
            </div>

            <div className="lg:col-span-4 bg-white text-dark-900 rounded-2xl p-6 border border-surface-border shadow-modal">
              <p className="text-xs font-bold uppercase tracking-wider text-dark-500">
                Program Progress
              </p>
              <div className="flex items-baseline justify-between mt-1 mb-3">
                <span className="font-mono text-3xl font-extrabold text-primary-700">
                  {program.overallProgress || 0}%
                </span>
                <span className="text-xs font-semibold text-dark-500">
                  {program.courseCount} Stackable Courses
                </span>
              </div>
              <div className="w-full h-2.5 rounded-full bg-surface-sand overflow-hidden mb-4">
                <div
                  className="h-full bg-secondary-600 rounded-full transition-all"
                  style={{ width: `${program.overallProgress || 0}%` }}
                />
              </div>
              <div className="flex items-center justify-between text-xs text-dark-600 pt-3 border-t border-surface-border">
                <span>Estimated Pace</span>
                <span className="font-mono font-bold">{program.durationMonths} Months</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Outcomes + Ordered Course Sequence */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 grid grid-cols-1 lg:grid-cols-12 gap-10">
        <div className="lg:col-span-8 space-y-6">
          <h2 className="font-display text-2xl font-semibold text-dark-900">
            Stackable Course Roadmap
          </h2>

          <div className="space-y-4">
            {(program.courses || []).map((course, idx) => {
              const up = course.userProgress;
              return (
                <div
                  key={course._id}
                  className="bg-white rounded-xl border border-surface-border p-6 shadow-card flex flex-col sm:flex-row justify-between gap-5"
                >
                  <div className="space-y-2 flex-1">
                    <div className="flex items-center gap-2.5">
                      <span className="px-2.5 py-0.5 rounded bg-primary-50 text-primary-700 text-xs font-bold font-mono">
                        Course {idx + 1}
                      </span>
                      <span className="text-xs font-semibold text-dark-500">
                        {course.level} • {course.durationWeeks || 4} Weeks
                      </span>
                      {up && (
                        <span className="px-2 py-0.5 rounded bg-secondary-50 text-secondary-700 text-[11px] font-bold">
                          {up.progress}% Done
                        </span>
                      )}
                    </div>

                    <h3 className="text-lg font-bold text-dark-900">{course.title}</h3>
                    <p className="text-xs text-dark-500 leading-relaxed">{course.description}</p>
                  </div>

                  <div className="flex sm:flex-col items-center sm:items-end justify-between gap-2 flex-shrink-0">
                    <span className="font-mono text-sm font-bold text-dark-900">
                      {course.price > 0 ? `$${course.price}` : 'Free'}
                    </span>
                    <Link
                      to={up ? `/course/${course._id}/learn` : `/courses/${course._id}`}
                      className="btn-primary text-xs py-2 px-4"
                    >
                      <span>{up ? 'Resume Course' : 'Inspect Syllabus'}</span>
                      <HiOutlineArrowRight className="w-3.5 h-3.5" />
                    </Link>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Outcomes Sidebar */}
        <aside className="lg:col-span-4 space-y-6">
          <div className="bg-white rounded-xl border border-surface-border p-6 shadow-card">
            <h3 className="text-sm font-bold uppercase tracking-wider text-dark-900 mb-4 flex items-center gap-2">
              <HiOutlineBadgeCheck className="w-5 h-5 text-gold-500" />
              Program Outcomes
            </h3>
            <ul className="space-y-3">
              {(program.outcomes || []).map((out, i) => (
                <li key={i} className="flex items-start gap-2.5 text-sm text-dark-700">
                  <HiOutlineCheckCircle className="w-5 h-5 text-secondary-600 flex-shrink-0 mt-0.5" />
                  <span>{out}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="bg-white rounded-xl border border-surface-border p-6 shadow-card">
            <h3 className="text-sm font-bold uppercase tracking-wider text-dark-900 mb-3">
              Skills Mastered
            </h3>
            <div className="flex flex-wrap gap-2">
              {(program.skills || []).map((s) => (
                <span
                  key={s}
                  className="px-3 py-1 rounded-lg bg-surface-canvas border border-surface-border text-xs font-semibold text-dark-800"
                >
                  {s}
                </span>
              ))}
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
};

export default ProgramDetail;
