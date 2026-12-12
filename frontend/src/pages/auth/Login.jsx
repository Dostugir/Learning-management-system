/**
 * ============================================================
 * SmartLearn Academy - Login Page
 * ============================================================
 */

import React, { useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { HiOutlineAcademicCap, HiOutlineMail, HiOutlineLockClosed } from 'react-icons/hi';

const Login = () => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const redirectPath = location.state?.from?.pathname || '/dashboard';

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!email || !password) return;

    setIsSubmitting(true);
    const result = await login(email, password);
    setIsSubmitting(false);

    if (result.success) {
      navigate(redirectPath, { replace: true });
    }
  };

  const handleAutofill = (demoEmail, demoPassword) => {
    setEmail(demoEmail);
    setPassword(demoPassword);
  };

  return (
    <div className="min-h-screen bg-surface-canvas flex flex-col justify-center py-12 sm:px-6 lg:px-8">
      <div className="sm:mx-auto sm:w-full sm:max-w-md text-center px-4">
        <Link to="/" className="inline-flex items-center gap-2 mb-4">
          <div className="w-12 h-12 rounded-xl bg-primary-900 flex items-center justify-center text-white shadow-card">
            <HiOutlineAcademicCap className="w-7 h-7 text-gold-300" />
          </div>
        </Link>
        <h2 className="font-display text-3xl font-semibold text-dark-900 tracking-tight">
          Sign In to SmartLearn
        </h2>
        <p className="mt-2 text-sm text-dark-500">
          Access your courses, verified credentials, and inline AI Tutor
        </p>
      </div>

      <div className="mt-8 sm:mx-auto sm:w-full sm:max-w-md px-4">
        <div className="bg-white py-8 px-6 shadow-card rounded-2xl border border-surface-border sm:px-10">
          <form className="space-y-5" onSubmit={handleSubmit}>
            <div>
              <label className="block text-xs font-bold text-dark-700 uppercase tracking-wider mb-1.5">
                Email Address
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-dark-400">
                  <HiOutlineMail className="w-5 h-5" />
                </div>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@smartlearn.com"
                  className="block w-full pl-10 pr-3.5 py-2.5 border border-surface-border rounded-lg text-sm focus:ring-2 focus:ring-primary-100 focus:border-primary-600 outline-none transition"
                />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="block text-xs font-bold text-dark-700 uppercase tracking-wider">Password</label>
                <Link to="/forgot-password" className="text-xs font-semibold text-primary-700 hover:underline">
                  Forgot password?
                </Link>
              </div>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-dark-400">
                  <HiOutlineLockClosed className="w-5 h-5" />
                </div>
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="block w-full pl-10 pr-3.5 py-2.5 border border-surface-border rounded-lg text-sm focus:ring-2 focus:ring-primary-100 focus:border-primary-600 outline-none transition"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={isSubmitting}
              className="btn-accent w-full py-3"
            >
              {isSubmitting ? 'Signing in...' : 'Sign In →'}
            </button>
          </form>

          {/* Demo Role Switcher */}
          <div className="mt-8 pt-6 border-t border-surface-border">
            <p className="text-[11px] font-bold text-dark-500 uppercase tracking-wider mb-3 text-center">
              Quick Demo Role Autofill
            </p>
            <div className="grid grid-cols-3 gap-2 text-xs font-bold">
              <button
                type="button"
                onClick={() => handleAutofill('student1@smartlearn.com', 'student123')}
                className="p-2 border border-primary-200 bg-primary-50 hover:bg-primary-100 text-primary-700 rounded-lg text-center transition"
              >
                Learner
              </button>
              <button
                type="button"
                onClick={() => handleAutofill('instructor1@smartlearn.com', 'instructor123')}
                className="p-2 border border-secondary-200 bg-secondary-50 hover:bg-secondary-100 text-secondary-700 rounded-lg text-center transition"
              >
                Faculty
              </button>
              <button
                type="button"
                onClick={() => handleAutofill('admin@smartlearn.com', 'admin123')}
                className="p-2 border border-gold-200 bg-gold-50 hover:bg-gold-100 text-gold-700 rounded-lg text-center transition"
              >
                Admin
              </button>
            </div>
          </div>

          <div className="mt-6 text-center text-sm text-dark-500">
            New to SmartLearn Academy?{' '}
            <Link to="/register" className="font-bold text-primary-600 hover:underline">
              Create a free account
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Login;
