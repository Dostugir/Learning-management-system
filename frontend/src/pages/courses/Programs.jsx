/**
 * ============================================================
 * SmartLearn Academy - Stacked Credential Programs Directory
 * ============================================================
 */

import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import API from '../../api/axios';
import LoadingSpinner from '../../components/common/LoadingSpinner';
import {
  HiOutlineBadgeCheck,
  HiOutlineClock,
  HiOutlineBookOpen,
  HiOutlineArrowRight,
  HiOutlineAcademicCap,
} from 'react-icons/hi';

const Programs = () => {
  const [programs, setPrograms] = useState([]);
  const [loading, setLoading] = useState(true);
  const [typeFilter, setTypeFilter] = useState('All');

  useEffect(() => {
    const fetchPrograms = async () => {
      try {
        setLoading(true);
        const { data } = await API.get('/programs');
        setPrograms(data.programs || []);
      } catch (err) {
        console.error('Failed to load programs:', err);
      } finally {
        setLoading(false);
      }
    };
    fetchPrograms();
  }, []);

  const visiblePrograms =
    typeFilter === 'All'
      ? programs
      : programs.filter((p) => p.programType === typeFilter);

  return (
    <div className="min-h-screen bg-surface-canvas pb-16">
      <section className="bg-primary-900 text-white py-14 px-4 sm:px-6 lg:px-8 border-b border-primary-800">
        <div className="max-w-7xl mx-auto">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-md bg-white/10 text-gold-300 text-xs font-bold uppercase tracking-wider mb-3">
            <HiOutlineBadgeCheck className="w-4 h-4" />
            Stackable Career Credentials
          </span>
          <h1 className="font-display text-3xl sm:text-5xl font-semibold">
            Professional Certificates &amp; Micro-Programs
          </h1>
          <p className="text-slate-300 text-sm sm:text-base max-w-2xl mt-3 leading-relaxed">
            Multi-course sequences built to take you from core principles to verified mastery across AI, full-stack software architecture, and technical leadership.
          </p>
        </div>
      </section>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
        {/* Filter Pills */}
        <div className="flex flex-wrap items-center gap-2 mb-8">
          {['All', 'Professional Certificate', 'Micro-Program'].map((t) => (
            <button
              key={t}
              onClick={() => setTypeFilter(t)}
              className={`px-4 py-2 rounded-lg text-xs font-bold transition ${
                typeFilter === t
                  ? 'bg-primary-900 text-white'
                  : 'bg-white text-dark-700 border border-surface-border hover:bg-surface-sand'
              }`}
            >
              {t === 'All' ? 'All Stacked Programs' : t}
            </button>
          ))}
        </div>

        {loading ? (
          <LoadingSpinner text="Loading credential programs..." />
        ) : visiblePrograms.length > 0 ? (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
            {visiblePrograms.map((prog) => (
              <div
                key={prog._id}
                className="bg-white rounded-2xl border border-surface-border shadow-card hover:shadow-card-hover transition overflow-hidden flex flex-col"
              >
                <div className="h-48 relative bg-primary-900 overflow-hidden">
                  {prog.thumbnail ? (
                    <img
                      src={prog.thumbnail}
                      alt={prog.title}
                      className="w-full h-full object-cover opacity-85"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center">
                      <HiOutlineAcademicCap className="w-16 h-16 text-white/20" />
                    </div>
                  )}
                  <div className="absolute inset-0 bg-gradient-to-t from-primary-950/90 via-primary-950/30 to-transparent" />
                  <div className="absolute top-4 left-4 flex items-center gap-2">
                    <span className="px-2.5 py-1 rounded bg-gold-500 text-dark-900 text-[10px] font-extrabold uppercase tracking-wider">
                      {prog.programType}
                    </span>
                    <span className="px-2.5 py-1 rounded bg-white/15 backdrop-blur-sm text-white text-[10px] font-semibold">
                      {prog.level}
                    </span>
                  </div>
                  <div className="absolute bottom-4 left-5 right-5 text-white">
                    <p className="text-xs font-semibold text-gold-200">{prog.institutionName}</p>
                    <h2 className="font-display text-2xl font-semibold leading-snug mt-0.5">
                      {prog.title}
                    </h2>
                  </div>
                </div>

                <div className="p-6 flex-1 flex flex-col justify-between space-y-5">
                  <div>
                    <p className="text-sm text-dark-600 leading-relaxed mb-4">{prog.description}</p>

                    <div className="flex flex-wrap gap-2 mb-4">
                      {(prog.skills || []).map((skill) => (
                        <span
                          key={skill}
                          className="px-2.5 py-1 rounded-md bg-surface-canvas border border-surface-border text-xs font-semibold text-dark-700"
                        >
                          {skill}
                        </span>
                      ))}
                    </div>

                    {/* Included Course Sequence Preview */}
                    <div className="bg-surface-canvas rounded-xl border border-surface-border p-4">
                      <p className="text-[11px] font-bold uppercase tracking-wider text-dark-500 mb-2">
                        Included Curriculum ({prog.courseCount || prog.courses?.length || 0} Courses)
                      </p>
                      <div className="space-y-1.5">
                        {(prog.courses || []).map((c, idx) => (
                          <div key={c._id} className="flex items-center justify-between text-xs">
                            <span className="font-semibold text-dark-900 truncate pr-2">
                              {idx + 1}. {c.title}
                            </span>
                            <span className="text-dark-500 font-mono flex-shrink-0">
                              {c.durationWeeks || 4}w
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>

                  <div className="pt-4 border-t border-surface-border flex items-center justify-between gap-4">
                    <div className="flex items-center gap-4 text-xs text-dark-500">
                      <span className="inline-flex items-center gap-1 font-mono">
                        <HiOutlineClock className="w-4 h-4 text-primary-600" />
                        {prog.durationMonths} Months
                      </span>
                      <span className="inline-flex items-center gap-1 font-mono">
                        <HiOutlineBookOpen className="w-4 h-4 text-primary-600" />
                        {prog.courseCount || prog.courses?.length || 0} Courses
                      </span>
                    </div>

                    <Link
                      to={`/programs/${prog._id}`}
                      className="btn-primary text-xs py-2.5"
                    >
                      <span>View Program Roadmap</span>
                      <HiOutlineArrowRight className="w-4 h-4" />
                    </Link>
                  </div>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="bg-white rounded-xl border border-surface-border p-12 text-center text-dark-500">
            No programs published in this category yet.
          </div>
        )}
      </div>
    </div>
  );
};

export default Programs;
