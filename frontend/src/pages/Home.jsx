/**
 * ============================================================
 * SmartLearn LMS - Home Page
 * ============================================================
 * 
 * Landing page showcasing LMS features, AI integrations,
 * featured courses, and quick access buttons.
 * 
 * @page
 */

import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import API from '../api/axios';
import CourseCard from '../components/CourseCard';
import LoadingSpinner from '../components/LoadingSpinner';
import {
  HiOutlineSparkles,
  HiOutlineAcademicCap,
  HiOutlineDocumentText,
  HiOutlineChatAlt2,
  HiOutlineChartBar,
  HiOutlineBadgeCheck,
  HiOutlineArrowRight,
} from 'react-icons/hi';

const Home = () => {
  const [courses, setCourses] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchFeatured = async () => {
      try {
        const { data } = await API.get('/courses?sort=popular');
        setCourses(data.courses?.slice(0, 3) || []);
      } catch (err) {
        console.error('Failed to fetch courses:', err);
      } finally {
        setLoading(false);
      }
    };
    fetchFeatured();
  }, []);

  const features = [
    {
      icon: HiOutlineSparkles,
      title: 'AI Virtual Tutor (RAG)',
      desc: 'Ask questions about lecture notes and syllabus 24/7. Context-grounded explanations powered by Google Gemini.',
      color: 'from-amber-500 to-orange-500',
    },
    {
      icon: HiOutlineDocumentText,
      title: 'Auto Quiz Generation',
      desc: 'Instructors can generate full multi-format quizzes from lecture notes in seconds using machine intelligence.',
      color: 'from-blue-500 to-cyan-500',
    },
    {
      icon: HiOutlineChartBar,
      title: 'Adaptive Learning Path',
      desc: 'Personalized recommendations tailored to student assessment scores and lesson completion rates.',
      color: 'from-emerald-500 to-teal-500',
    },
    {
      icon: HiOutlineChatAlt2,
      title: 'Course Discussion Forums',
      desc: 'Collaborate with instructors and classmates, ask questions, reply to threads, and share knowledge.',
      color: 'from-purple-500 to-indigo-500',
    },
    {
      icon: HiOutlineAcademicCap,
      title: 'Full Curriculum Delivery',
      desc: 'Modular video player, PDF reader, and rich markdown text lessons organized in sequential chapters.',
      color: 'from-rose-500 to-pink-500',
    },
    {
      icon: HiOutlineBadgeCheck,
      title: 'Instant Automated Grading',
      desc: 'Immediate feedback on MCQs, detailed progress tracking, and verifiable completion certificates.',
      color: 'from-emerald-600 to-green-500',
    },
  ];

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col">
      {/* Hero Section */}
      <section className="relative overflow-hidden bg-gradient-to-br from-blue-900 via-indigo-900 to-slate-900 text-white pt-20 pb-28 px-4 sm:px-6 lg:px-8">
        <div className="absolute inset-0 opacity-10 bg-[radial-gradient(#3b82f6_1px,transparent_1px)] [background-size:16px_16px]" />
        
        <div className="relative max-w-5xl mx-auto text-center">
          <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-blue-500/20 border border-blue-400/30 text-blue-300 text-xs font-semibold uppercase tracking-wider mb-8">
            <HiOutlineSparkles className="w-4 h-4 text-blue-400" />
            AI-Integrated Learning Management System
          </div>

          <h1 className="text-4xl sm:text-6xl font-black tracking-tight leading-tight mb-6">
            Master Any Subject with <span className="text-transparent bg-clip-text bg-gradient-to-r from-blue-400 via-teal-300 to-emerald-400">Intelligent AI Assistance</span>
          </h1>

          <p className="text-lg sm:text-xl text-gray-300 max-w-3xl mx-auto mb-10 leading-relaxed font-normal">
            A next-generation platform for students, instructors, and universities. Complete with AI quiz generation, lecture summarization, real-time tutoring, and verifiable certificates.
          </p>

          <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
            <Link
              to="/courses"
              className="w-full sm:w-auto px-8 py-3.5 rounded-xl font-bold bg-gradient-to-r from-blue-500 to-indigo-600 hover:from-blue-600 hover:to-indigo-700 text-white shadow-lg shadow-blue-500/25 transition transform hover:-translate-y-0.5 text-center flex items-center justify-center gap-2"
            >
              <span>Explore Courses</span>
              <HiOutlineArrowRight className="w-5 h-5" />
            </Link>
            <Link
              to="/login"
              className="w-full sm:w-auto px-8 py-3.5 rounded-xl font-semibold bg-white/10 hover:bg-white/15 border border-white/20 text-white transition text-center"
            >
              Sign In to Dashboard
            </Link>
          </div>

          {/* Demonstration Credentials Pill */}
          <div className="mt-12 inline-block p-3 px-6 rounded-2xl bg-white/5 border border-white/10 text-xs text-gray-300 text-left">
            <span className="font-semibold text-blue-300">Quick Demo Accounts:</span> Admin: <code className="text-white">admin@smartlearn.com</code> | Instructor: <code className="text-white">instructor1@smartlearn.com</code> | Student: <code className="text-white">student1@smartlearn.com</code> (Passwords: <code className="text-white">admin123</code> / <code className="text-white">instructor123</code> / <code className="text-white">student123</code>)
          </div>
        </div>
      </section>

      {/* Feature Grid */}
      <section className="py-20 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto">
        <div className="text-center mb-16">
          <h2 className="text-xs font-bold text-blue-600 uppercase tracking-widest mb-2">Built For Academic Excellence</h2>
          <p className="text-3xl font-extrabold text-gray-900 tracking-tight">Core Capabilities & AI Features</p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
          {features.map((feat, idx) => (
            <div
              key={idx}
              className="bg-white rounded-2xl p-8 border border-gray-100 shadow-sm hover:shadow-xl hover:-translate-y-1 transition duration-300"
            >
              <div className={`w-12 h-12 rounded-xl bg-gradient-to-tr ${feat.color} text-white flex items-center justify-center mb-6 shadow-md`}>
                <feat.icon className="w-6 h-6" />
              </div>
              <h3 className="text-lg font-bold text-gray-900 mb-2">{feat.title}</h3>
              <p className="text-sm text-gray-600 leading-relaxed">{feat.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Featured Courses */}
      <section className="py-16 bg-white border-t border-gray-100 px-4 sm:px-6 lg:px-8">
        <div className="max-w-7xl mx-auto">
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-end mb-10 gap-4">
            <div>
              <h2 className="text-xs font-bold text-blue-600 uppercase tracking-widest mb-2">Curriculum</h2>
              <p className="text-3xl font-extrabold text-gray-900">Featured Courses</p>
            </div>
            <Link to="/courses" className="text-sm font-semibold text-blue-600 hover:text-blue-700 flex items-center gap-1">
              View all courses <HiOutlineArrowRight className="w-4 h-4" />
            </Link>
          </div>

          {loading ? (
            <LoadingSpinner text="Loading courses..." />
          ) : courses.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
              {courses.map((course) => (
                <CourseCard key={course._id} course={course} />
              ))}
            </div>
          ) : (
            <div className="text-center py-12 text-gray-500">
              No published courses found yet.
            </div>
          )}
        </div>
      </section>
    </div>
  );
};

export default Home;
