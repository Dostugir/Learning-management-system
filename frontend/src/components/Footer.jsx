/**
 * ============================================================
 * SmartLearn LMS - Footer Component
 * ============================================================
 * 
 * Consistent application footer with navigation and practicum info.
 * 
 * @component
 */

import React from 'react';
import { Link } from 'react-router-dom';
import { HiOutlineAcademicCap } from 'react-icons/hi';

const Footer = () => {
  return (
    <footer className="bg-gray-900 text-gray-300 border-t border-gray-800 mt-auto">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-8">
          {/* Brand Info */}
          <div className="md:col-span-2">
            <div className="flex items-center gap-2 mb-4">
              <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-blue-600 to-indigo-500 flex items-center justify-center text-white shadow-md">
                <HiOutlineAcademicCap className="w-6 h-6" />
              </div>
              <span className="text-2xl font-black text-white tracking-tight">SmartLearn<span className="text-blue-500">.</span></span>
            </div>
            <p className="text-gray-400 text-sm max-w-sm mb-4">
              An intelligent, full-stack Learning Management System integrated with Google Gemini AI for automated quiz generation, personalized learning, and 24/7 AI tutoring.
            </p>
            <p className="text-xs text-blue-400 font-medium">
              Developed for IUBAT Practicum & Project Portfolio.
            </p>
          </div>

          {/* Quick Links */}
          <div>
            <h4 className="text-white text-sm font-semibold uppercase tracking-wider mb-4">Explore</h4>
            <ul className="space-y-2 text-sm">
              <li>
                <Link to="/courses" className="hover:text-white transition">Browse Courses</Link>
              </li>
              <li>
                <Link to="/dashboard" className="hover:text-white transition">Learning Dashboard</Link>
              </li>
              <li>
                <Link to="/ai-chat" className="hover:text-white transition">AI Course Assistant</Link>
              </li>
            </ul>
          </div>

          {/* System & Support */}
          <div>
            <h4 className="text-white text-sm font-semibold uppercase tracking-wider mb-4">Platform</h4>
            <ul className="space-y-2 text-sm">
              <li>
                <span className="text-gray-400">Node.js + Express Backend</span>
              </li>
              <li>
                <span className="text-gray-400">React.js + Tailwind Frontend</span>
              </li>
              <li>
                <span className="text-gray-400">MongoDB Database</span>
              </li>
              <li>
                <span className="text-gray-400">Gemini Generative AI</span>
              </li>
            </ul>
          </div>
        </div>

        <div className="border-t border-gray-800 mt-12 pt-8 flex flex-col md:flex-row justify-between items-center text-xs text-gray-500">
          <p>© {new Date().getFullYear()} SmartLearn LMS. All rights reserved.</p>
          <p className="mt-4 md:mt-0">Built with modern MERN + AI Architecture.</p>
        </div>
      </div>
    </footer>
  );
};

export default Footer;
