/**
 * ============================================================
 * SmartLearn Academy - Institutional Footer
 * ============================================================
 */

import React from 'react';
import { Link } from 'react-router-dom';
import { HiOutlineAcademicCap } from 'react-icons/hi';
import { useAuth } from '../../context/AuthContext';

const Footer = () => {
  const { isAuthenticated, user } = useAuth();
  return (
    <footer className="bg-primary-900 text-slate-300 border-t border-primary-800 mt-auto">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-10">
          {/* Brand Column */}
          <div className="lg:col-span-4">
            <Link to="/" className="inline-flex items-center gap-2.5 mb-4">
              <div className="w-10 h-10 rounded-lg bg-white/10 border border-white/15 flex items-center justify-center">
                <HiOutlineAcademicCap className="w-6 h-6 text-gold-300" />
              </div>
              <div className="leading-none">
                <span className="text-xl font-extrabold text-white tracking-tight block">
                  SmartLearn
                </span>
                <span className="text-[10px] font-semibold uppercase tracking-[0.2em] text-primary-300 block">
                  Academy
                </span>
              </div>
            </Link>
            <p className="text-sm text-slate-300 leading-relaxed max-w-sm mb-4">
              Open university-grade learning, verified career credentials, and context-aware AI academic mentoring built for ambitious learners and organizations.
            </p>
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-white/5 border border-white/10 text-xs text-gold-200 font-medium">
              Verified Credentials • Audit &amp; Career Tracks
            </div>
          </div>

          {/* Explore Subjects */}
          <div className="lg:col-span-3">
            <h4 className="text-white text-xs font-bold uppercase tracking-wider mb-4">
              Subjects
            </h4>
            <ul className="space-y-2.5 text-sm">
              <li>
                <Link to="/courses?category=Artificial%20Intelligence" className="hover:text-white transition">
                  Artificial Intelligence
                </Link>
              </li>
              <li>
                <Link to="/courses?category=Web%20Development" className="hover:text-white transition">
                  Web Engineering
                </Link>
              </li>
              <li>
                <Link to="/courses?category=Data%20Science" className="hover:text-white transition">
                  Data Science &amp; Analytics
                </Link>
              </li>
              <li>
                <Link to="/courses?category=Cyber%20Security" className="hover:text-white transition">
                  Cyber Security
                </Link>
              </li>
              <li>
                <Link to="/courses?category=Computer%20Science" className="hover:text-white transition">
                  Computer Science
                </Link>
              </li>
            </ul>
          </div>

          {/* Credentials & Pathways */}
          <div className="lg:col-span-3">
            <h4 className="text-white text-xs font-bold uppercase tracking-wider mb-4">
              Pathways &amp; Tools
            </h4>
            <ul className="space-y-2.5 text-sm">
              <li>
                <Link to="/courses" className="hover:text-white transition">
                  Individual Courses
                </Link>
              </li>
              <li>
                <Link to="/programs" className="hover:text-white transition">
                  Professional Certificates
                </Link>
              </li>
              <li>
                <Link to="/courses?credentialType=Executive" className="hover:text-white transition">
                  Executive Tracks
                </Link>
              </li>
              <li>
                <Link to="/ai-chat" className="hover:text-white transition">
                  AI Course Tutor
                </Link>
              </li>
              <li>
                <Link to="/leaderboard" className="hover:text-white transition">
                  Academic Honor Roll
                </Link>
              </li>
            </ul>
          </div>

          {/* Organizations & Educators */}
          <div className="lg:col-span-2">
            <h4 className="text-white text-xs font-bold uppercase tracking-wider mb-4">
              Academy
            </h4>
            <ul className="space-y-2.5 text-sm">
              <li>
                <Link to="/enterprise" className="hover:text-white transition">
                  For Organizations
                </Link>
              </li>
              <li>
                {!isAuthenticated ? (
                  <Link to="/register" className="hover:text-white transition">
                    Teach on SmartLearn
                  </Link>
                ) : user?.role === 'instructor' || user?.role === 'admin' ? (
                  <Link to="/manage-courses" className="hover:text-white transition">
                    Instructor Studio
                  </Link>
                ) : (
                  <Link to="/my-courses" className="hover:text-white transition">
                    My Learning
                  </Link>
                )}
              </li>
              <li>
                <Link to="/certificate/CERT-2026-IUBAT-1001" className="hover:text-white transition">
                  Verify Credential
                </Link>
              </li>
              <li>
                <Link to="/dashboard" className="hover:text-white transition">
                  Learner Portal
                </Link>
              </li>
            </ul>
          </div>
        </div>

        <div className="border-t border-white/10 mt-12 pt-6 flex flex-col sm:flex-row justify-between items-center gap-4 text-xs text-slate-400">
          <p>© {new Date().getFullYear()} SmartLearn Academy. Original open learning platform.</p>
          <nav aria-label="Legal" className="flex flex-wrap justify-center gap-x-4 gap-y-1">
            <Link to="/terms" className="hover:text-white transition">Terms</Link>
            <Link to="/privacy" className="hover:text-white transition">Privacy</Link>
            <Link to="/refund-policy" className="hover:text-white transition">Refunds</Link>
            <Link to="/instructor-agreement" className="hover:text-white transition">Instructors</Link>
            <Link to="/academic-integrity" className="hover:text-white transition">Academic Integrity</Link>
            <Link to="/privacy#cookies" className="hover:text-white transition">Cookies</Link>
          </nav>
        </div>
      </div>
    </footer>
  );
};

export default Footer;
