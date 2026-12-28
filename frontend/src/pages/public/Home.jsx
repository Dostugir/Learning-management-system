/**
 * ============================================================
 * SmartLearn Academy - Editorial Homepage
 * ============================================================
 *
 * Original edX-inspired structure:
 * 1. Split Editorial Hero + Goal Search & Credential Preview
 * 2. Partner Institutions & Faculties Strip
 * 3. Interactive Subject Discipline Tabs with Live Courses
 * 4. Credential Pathways Comparison (Courses / Certificates / Executive)
 * 5. AI-Augmented Learning Intelligence Pillar
 * 6. Learner Career Outcomes & Testimonials
 * 7. Enterprise ("For Teams & Universities") Conversion Band
 */

import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import API from '../../api/axios';
import { useAuth } from '../../context/AuthContext';
import CourseCard from '../../components/course/CourseCard';
import LoadingSpinner from '../../components/common/LoadingSpinner';
import {
  HiOutlineSearch,
  HiOutlineSparkles,
  HiOutlineAcademicCap,
  HiOutlineBadgeCheck,
  HiOutlineArrowRight,
  HiOutlineDocumentText,
  HiOutlineChartBar,
  HiOutlineOfficeBuilding,
  HiOutlineCheckCircle,
} from 'react-icons/hi';

const SUBJECT_TABS = [
  'All',
  'Artificial Intelligence',
  'Web Development',
  'Data Science',
  'Cyber Security',
  'Business & Leadership',
];

const PARTNER_INSTITUTIONS = [
  { name: 'Institute of Software Architecture', tag: 'Engineering' },
  { name: 'Center for Machine Intelligence', tag: 'AI & Research' },
  { name: 'School of Quantitative Analytics', tag: 'Data Science' },
  { name: 'Graduate School of Executive Strategy', tag: 'Leadership' },
  { name: 'Institute of Cyber Resilience', tag: 'Security' },
];

const QUICK_GOALS = [
  'Artificial Intelligence',
  'React & Node.js',
  'Data Science',
  'Cyber Security',
  'Executive Strategy',
];

const TESTIMONIALS = [
  {
    quote:
      'Auditing the full-stack architecture track for free let me validate the rigor before upgrading for my verified certificate—which directly helped me land a senior backend role.',
    name: 'Nadia Chowdhury',
    role: 'Platform Software Engineer',
    outcome: 'Verified Full-Stack Track',
  },
  {
    quote:
      'Having the AI Tutor grounded inside every lecture unit turned complex RAG and neural optimization notes into interactive office hours whenever I studied.',
    name: 'Rafiqul Hasan',
    role: 'Applied ML Specialist',
    outcome: 'AI Systems Certificate',
  },
  {
    quote:
      'Our engineering organization onboarded 35 developers onto SmartLearn’s Data & Security Micro-Program with measurable gains in secure API reviews.',
    name: 'Farhana Karim',
    role: 'VP of Engineering',
    outcome: 'Enterprise Cohort',
  },
];

const Home = () => {
  const { isAuthenticated, user } = useAuth();
  const navigate = useNavigate();

  const [courses, setCourses] = useState([]);
  const [activeSubject, setActiveSubject] = useState('All');
  const [heroSearch, setHeroSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [bookmarkedIds, setBookmarkedIds] = useState(new Set());

  useEffect(() => {
    const fetchCourses = async () => {
      try {
        setLoading(true);
        const { data } = await API.get('/courses?sort=popular');
        setCourses(data.courses || []);
      } catch (err) {
        console.error('Failed to fetch courses:', err);
      } finally {
        setLoading(false);
      }
    };
    fetchCourses();
  }, []);

  useEffect(() => {
    if (!isAuthenticated) return;
    const fetchBookmarks = async () => {
      try {
        const { data } = await API.get('/bookmarks');
        setBookmarkedIds(new Set((data.bookmarks || []).map((b) => b.course?._id || b.course)));
      } catch {}
    };
    fetchBookmarks();
  }, [isAuthenticated]);

  const filteredCourses =
    activeSubject === 'All'
      ? courses.slice(0, 6)
      : courses.filter((c) => c.category === activeSubject).slice(0, 6);

  const handleHeroSearch = (e) => {
    e.preventDefault();
    const q = heroSearch.trim();
    navigate(q ? `/courses?search=${encodeURIComponent(q)}` : '/courses');
  };

  return (
    <div className="min-h-screen bg-surface-canvas flex flex-col">
      {/* 1. Split Editorial Hero */}
      <section className="relative bg-primary-900 text-white border-b border-primary-800 overflow-hidden">
        <div
          className="absolute inset-0 opacity-[0.06]"
          style={{
            backgroundImage:
              'linear-gradient(to right, #ffffff 1px, transparent 1px), linear-gradient(to bottom, #ffffff 1px, transparent 1px)',
            backgroundSize: '40px 40px',
          }}
        />

        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 lg:py-24 grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
          {/* Left Hero Pitch & Search */}
          <div className="lg:col-span-7">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-md bg-white/10 border border-white/15 text-gold-200 text-xs font-semibold uppercase tracking-wider mb-6">
              <HiOutlineAcademicCap className="w-4 h-4 text-gold-300" />
              <span>Open University Rigor • Career-Ready Credentials</span>
            </div>

            <h1 className="font-display text-4xl sm:text-5xl lg:text-6xl font-semibold tracking-tight leading-[1.08] text-white mb-6">
              Build skills that define your next chapter.
            </h1>

            <p className="text-base sm:text-lg text-slate-300 max-w-2xl mb-8 leading-relaxed">
              Audit foundational university courses for free, earn verified Professional Certificates, and learn faster with a 24/7 AI Tutor grounded directly in your course syllabus.
            </p>

            {/* Goal-Based Search Input */}
            <form
              onSubmit={handleHeroSearch}
              className="flex flex-col sm:flex-row gap-2.5 max-w-2xl bg-white p-2 rounded-xl shadow-modal"
            >
              <div className="relative flex-1">
                <HiOutlineSearch className="w-5 h-5 text-dark-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={heroSearch}
                  onChange={(e) => setHeroSearch(e.target.value)}
                  placeholder="Search AI, full-stack web, data science, or certificates..."
                  className="w-full pl-11 pr-4 py-3 text-sm text-dark-900 placeholder:text-dark-500 outline-none rounded-lg"
                />
              </div>
              <button
                type="submit"
                className="px-6 py-3 rounded-lg bg-accent-600 hover:bg-accent-700 text-white font-bold text-sm transition flex items-center justify-center gap-2 flex-shrink-0"
              >
                <span>Explore Courses</span>
                <HiOutlineArrowRight className="w-4 h-4" />
              </button>
            </form>

            {/* Trending Skill Chips */}
            <div className="mt-5 flex flex-wrap items-center gap-2 text-xs">
              <span className="text-slate-400 font-medium mr-1">Popular goals:</span>
              {QUICK_GOALS.map((goal) => (
                <Link
                  key={goal}
                  to={`/courses?search=${encodeURIComponent(goal)}`}
                  className="px-3 py-1 rounded-full bg-white/10 hover:bg-white/20 text-slate-200 border border-white/10 transition"
                >
                  {goal}
                </Link>
              ))}
            </div>
          </div>

          {/* Right Hero Pathway Showcase Card */}
          <div className="lg:col-span-5">
            <div className="bg-white text-dark-900 rounded-2xl border border-surface-border shadow-modal p-6 sm:p-7 space-y-5">
              <div className="flex items-center justify-between border-b border-surface-border pb-4">
                <div>
                  <span className="text-[11px] font-bold uppercase tracking-wider text-primary-600">
                    Flexible Learning Model
                  </span>
                  <h2 className="font-display text-2xl font-semibold text-dark-900 mt-0.5">
                    Two Tracks, Zero Barriers
                  </h2>
                </div>
                <div className="w-10 h-10 rounded-xl bg-gold-50 text-gold-600 flex items-center justify-center border border-gold-200">
                  <HiOutlineBadgeCheck className="w-6 h-6" />
                </div>
              </div>

              <div className="space-y-3.5">
                <div className="p-3.5 rounded-xl bg-surface-canvas border border-surface-border flex items-start gap-3">
                  <HiOutlineCheckCircle className="w-5 h-5 text-secondary-600 flex-shrink-0 mt-0.5" />
                  <div>
                    <p className="text-sm font-bold text-dark-900">Free Audit Access</p>
                    <p className="text-xs text-dark-500 mt-0.5">
                      Explore lecture notes, videos, and community forums at zero cost.
                    </p>
                  </div>
                </div>

                <div className="p-3.5 rounded-xl bg-primary-50/70 border border-primary-200 flex items-start gap-3">
                  <HiOutlineBadgeCheck className="w-5 h-5 text-gold-600 flex-shrink-0 mt-0.5" />
                  <div>
                    <p className="text-sm font-bold text-dark-900">Verified Career Credentials</p>
                    <p className="text-xs text-dark-500 mt-0.5">
                      Unlock graded exams, AI rubric evaluation, and shareable verified diplomas.
                    </p>
                  </div>
                </div>

                <div className="p-3.5 rounded-xl bg-ai-50/70 border border-ai-200 flex items-start gap-3">
                  <HiOutlineSparkles className="w-5 h-5 text-ai-600 flex-shrink-0 mt-0.5" />
                  <div>
                    <p className="text-sm font-bold text-dark-900">Inline Gemini AI Course Tutor</p>
                    <p className="text-xs text-dark-500 mt-0.5">
                      Instant concept explanations, lesson summaries, and adaptive study paths.
                    </p>
                  </div>
                </div>
              </div>

              <div className="pt-2 flex flex-col sm:flex-row gap-2.5">
                <Link
                  to="/programs"
                  className="flex-1 py-2.5 px-4 rounded-lg bg-primary-600 hover:bg-primary-800 text-white text-xs font-bold text-center transition"
                >
                  View Certificate Programs
                </Link>
                {isAuthenticated ? (
                  <Link
                    to="/dashboard"
                    className="py-2.5 px-4 rounded-lg border border-surface-border hover:bg-surface-sand text-dark-900 text-xs font-bold text-center transition"
                  >
                    Go to Dashboard
                  </Link>
                ) : (
                  <Link
                    to="/login"
                    className="py-2.5 px-4 rounded-lg border border-surface-border hover:bg-surface-sand text-dark-900 text-xs font-bold text-center transition"
                  >
                    Sign In
                  </Link>
                )}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. Partner Faculties & Academic Institutions Strip */}
      <section className="bg-surface-sand border-b border-surface-border py-8 px-4 sm:px-6 lg:px-8">
        <div className="max-w-7xl mx-auto">
          <p className="text-center text-[11px] font-bold uppercase tracking-[0.18em] text-dark-500 mb-5">
            Curriculum Developed Across Specialized Academic Faculties &amp; Industry Labs
          </p>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
            {PARTNER_INSTITUTIONS.map((inst) => (
              <div
                key={inst.name}
                className="bg-white/80 border border-surface-border rounded-lg px-4 py-3 text-center flex flex-col justify-center"
              >
                <span className="text-[10px] font-bold uppercase tracking-wider text-primary-600 mb-0.5">
                  {inst.tag}
                </span>
                <span className="text-xs font-bold text-dark-900 leading-tight">
                  {inst.name}
                </span>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 3. Interactive Subject Tabs + Live Course Grid */}
      <section className="py-16 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto w-full">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-8">
          <div>
            <span className="text-xs font-bold uppercase tracking-wider text-primary-600">
              Curated Curriculum
            </span>
            <h2 className="font-display text-3xl sm:text-4xl font-semibold text-dark-900 mt-1">
              Explore Courses by Discipline
            </h2>
          </div>
          <Link
            to="/courses"
            className="inline-flex items-center gap-1.5 text-sm font-bold text-primary-600 hover:text-primary-800"
          >
            <span>View Full Catalog</span>
            <HiOutlineArrowRight className="w-4 h-4" />
          </Link>
        </div>

        {/* Discipline Filter Tabs */}
        <div className="flex items-center gap-2 overflow-x-auto scrollbar-hide pb-3 mb-8 border-b border-surface-border">
          {SUBJECT_TABS.map((subject) => {
            const active = activeSubject === subject;
            return (
              <button
                key={subject}
                type="button"
                onClick={() => setActiveSubject(subject)}
                className={`px-4 py-2 rounded-lg text-xs font-bold whitespace-nowrap transition ${
                  active
                    ? 'bg-primary-900 text-white shadow-sm'
                    : 'bg-white text-dark-700 border border-surface-border hover:bg-surface-sand'
                }`}
              >
                {subject === 'All' ? 'Featured Across All Subjects' : subject}
              </button>
            );
          })}
        </div>

        {loading ? (
          <LoadingSpinner text="Loading catalog courses..." />
        ) : filteredCourses.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredCourses.map((course) => (
              <CourseCard
                key={course._id}
                course={course}
                initialBookmarked={bookmarkedIds.has(course._id)}
                trackingSource="homepage"
              />
            ))}
          </div>
        ) : (
          <div className="bg-white rounded-xl border border-surface-border p-10 text-center">
            <p className="text-sm text-dark-500 mb-4">
              No published courses found in {activeSubject} yet.
            </p>
            <button
              type="button"
              onClick={() => setActiveSubject('All')}
              className="btn-primary text-xs"
            >
              Show All Subjects
            </button>
          </div>
        )}
      </section>

      {/* 4. Credential Pathways Comparison */}
      <section className="bg-white border-y border-surface-border py-16 px-4 sm:px-6 lg:px-8">
        <div className="max-w-7xl mx-auto">
          <div className="max-w-2xl mb-10">
            <span className="text-xs font-bold uppercase tracking-wider text-primary-600">
              Credential Architecture
            </span>
            <h2 className="font-display text-3xl sm:text-4xl font-semibold text-dark-900 mt-1">
              Choose the Learning Format That Fits Your Career Goal
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="rounded-xl border border-surface-border bg-surface-canvas p-7 flex flex-col justify-between">
              <div>
                <span className="inline-block px-2.5 py-1 rounded bg-secondary-50 text-secondary-700 text-[11px] font-bold uppercase tracking-wider mb-4">
                  Self-Paced • Audit Free
                </span>
                <h3 className="font-display text-2xl font-semibold text-dark-900 mb-2">
                  Individual Courses
                </h3>
                <p className="text-sm text-dark-600 leading-relaxed mb-5">
                  Master a specific technical or analytical subject in 4–8 weeks. Audit lecture modules freely or upgrade for verified grading.
                </p>
              </div>
              <Link
                to="/courses"
                className="inline-flex items-center gap-1.5 text-sm font-bold text-primary-600 hover:text-primary-800"
              >
                <span>Browse Single Courses</span>
                <HiOutlineArrowRight className="w-4 h-4" />
              </Link>
            </div>

            <div className="rounded-xl border-2 border-primary-600 bg-white p-7 shadow-card flex flex-col justify-between">
              <div>
                <span className="inline-block px-2.5 py-1 rounded bg-gold-50 text-gold-700 text-[11px] font-bold uppercase tracking-wider mb-4">
                  Stackable • Career Track
                </span>
                <h3 className="font-display text-2xl font-semibold text-dark-900 mb-2">
                  Professional Certificates
                </h3>
                <p className="text-sm text-dark-600 leading-relaxed mb-5">
                  Complete a curated sequence of 2–3 aligned courses with unified progress tracking and earn a flagship credential.
                </p>
              </div>
              <Link
                to="/programs"
                className="inline-flex items-center gap-1.5 text-sm font-bold text-accent-600 hover:text-accent-700"
              >
                <span>Explore Stacked Programs</span>
                <HiOutlineArrowRight className="w-4 h-4" />
              </Link>
            </div>

            <div className="rounded-xl border border-surface-border bg-primary-900 text-white p-7 flex flex-col justify-between">
              <div>
                <span className="inline-block px-2.5 py-1 rounded bg-white/10 text-gold-200 text-[11px] font-bold uppercase tracking-wider mb-4">
                  Senior Leaders
                </span>
                <h3 className="font-display text-2xl font-semibold text-white mb-2">
                  Executive Education
                </h3>
                <p className="text-sm text-slate-300 leading-relaxed mb-5">
                  Focused 4-week strategic tracks covering AI governance, engineering leadership, and organizational transformation.
                </p>
              </div>
              <Link
                to="/courses?credentialType=Executive"
                className="inline-flex items-center gap-1.5 text-sm font-bold text-gold-300 hover:text-gold-200"
              >
                <span>View Executive Tracks</span>
                <HiOutlineArrowRight className="w-4 h-4" />
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* 5. AI-Augmented Learning Intelligence */}
      <section className="py-16 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto w-full">
        <div className="text-center max-w-2xl mx-auto mb-12">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-ai-50 text-ai-600 border border-ai-200 text-xs font-bold uppercase tracking-wider mb-3">
            <HiOutlineSparkles className="w-4 h-4" />
            Built-In Learning Intelligence
          </span>
          <h2 className="font-display text-3xl sm:text-4xl font-semibold text-dark-900">
            Academic Depth Paired with Context-Aware AI
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {[
            {
              icon: HiOutlineSparkles,
              title: 'Inline Lesson AI Tutor (RAG)',
              desc: 'Ask questions directly inside the classroom player and get explanations grounded in your active lecture modules.',
              badge: 'Student Support',
            },
            {
              icon: HiOutlineDocumentText,
              title: 'Instant Lesson Summaries & Notes',
              desc: 'Distill long technical readings into structured revision checklists alongside private per-lesson study notes.',
              badge: 'Study Acceleration',
            },
            {
              icon: HiOutlineChartBar,
              title: 'AI Rubric Grading & Originality Check',
              desc: 'Instructors generate multi-format quizzes from syllabus notes and evaluate essays with transparent rubric feedback.',
              badge: 'Faculty Studio',
            },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.title}
                className="bg-white rounded-xl border border-surface-border p-6 shadow-card"
              >
                <div className="flex items-center justify-between mb-4">
                  <div className="w-10 h-10 rounded-lg bg-ai-50 text-ai-600 flex items-center justify-center border border-ai-200">
                    <Icon className="w-5 h-5" />
                  </div>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-dark-500">
                    {item.badge}
                  </span>
                </div>
                <h3 className="text-base font-bold text-dark-900 mb-2">{item.title}</h3>
                <p className="text-sm text-dark-500 leading-relaxed">{item.desc}</p>
              </div>
            );
          })}
        </div>
      </section>

      {/* 6. Learner Outcomes & Testimonials */}
      <section className="bg-surface-sand border-t border-surface-border py-16 px-4 sm:px-6 lg:px-8">
        <div className="max-w-7xl mx-auto">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-end mb-10">
            <div className="lg:col-span-7">
              <span className="text-xs font-bold uppercase tracking-wider text-primary-600">
                Verified Outcomes
              </span>
              <h2 className="font-display text-3xl sm:text-4xl font-semibold text-dark-900 mt-1">
                Built for Measurable Career Mobility
              </h2>
            </div>
            <div className="lg:col-span-5 grid grid-cols-3 gap-4">
              <div className="bg-white rounded-lg border border-surface-border p-3.5 text-center">
                <span className="font-mono text-xl font-extrabold text-primary-700 block">89%</span>
                <span className="text-[11px] text-dark-500">Skill Confidence</span>
              </div>
              <div className="bg-white rounded-lg border border-surface-border p-3.5 text-center">
                <span className="font-mono text-xl font-extrabold text-primary-700 block">24/7</span>
                <span className="text-[11px] text-dark-500">AI Office Hours</span>
              </div>
              <div className="bg-white rounded-lg border border-surface-border p-3.5 text-center">
                <span className="font-mono text-xl font-extrabold text-primary-700 block">100%</span>
                <span className="text-[11px] text-dark-500">Verifiable IDs</span>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {TESTIMONIALS.map((t) => (
              <div
                key={t.name}
                className="bg-white rounded-xl border border-surface-border p-6 flex flex-col justify-between shadow-card"
              >
                <p className="text-sm text-dark-700 leading-relaxed italic mb-6">
                  "{t.quote}"
                </p>
                <div className="pt-4 border-t border-surface-border flex items-center justify-between gap-2">
                  <div>
                    <p className="text-sm font-bold text-dark-900">{t.name}</p>
                    <p className="text-xs text-dark-500">{t.role}</p>
                  </div>
                  <span className="text-[10px] font-bold px-2.5 py-1 rounded bg-primary-50 text-primary-700">
                    {t.outcome}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 7. Enterprise / For Teams Conversion Band */}
      <section className="py-16 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto w-full">
        <div className="bg-primary-900 rounded-2xl p-8 sm:p-12 text-white grid grid-cols-1 lg:grid-cols-12 gap-8 items-center shadow-modal">
          <div className="lg:col-span-8">
            <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-gold-300 mb-3">
              <HiOutlineOfficeBuilding className="w-4 h-4" />
              <span>SmartLearn for Organizations</span>
            </div>
            <h2 className="font-display text-3xl sm:text-4xl font-semibold text-white mb-3">
              Upskill Engineering, Data &amp; Leadership Teams at Scale
            </h2>
            <p className="text-sm sm:text-base text-slate-300 max-w-2xl leading-relaxed">
              Equip your workforce or university cohort with curated skill tracks, verified certification oversight, and analytics built for measurable capability growth.
            </p>
          </div>
          <div className="lg:col-span-4 flex flex-col sm:flex-row lg:flex-col gap-3 justify-end">
            <Link
              to="/enterprise"
              className="px-6 py-3.5 rounded-lg bg-accent-600 hover:bg-accent-700 text-white font-bold text-sm text-center transition shadow-sm"
            >
              Explore Team Plans →
            </Link>
            {isAuthenticated ? (
              <Link
                to="/dashboard"
                className="px-6 py-3 rounded-lg bg-white/10 hover:bg-white/15 border border-white/20 text-white font-semibold text-sm text-center transition"
              >
                Go to Dashboard
              </Link>
            ) : (
              <Link
                to="/register"
                className="px-6 py-3 rounded-lg bg-white/10 hover:bg-white/15 border border-white/20 text-white font-semibold text-sm text-center transition"
              >
                Create Free Learner Account
              </Link>
            )}
          </div>
        </div>
      </section>
    </div>
  );
};

export default Home;
