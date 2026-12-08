/**
 * ============================================================
 * SmartLearn Academy - Registration Page
 * ============================================================
 */

import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { HiOutlineAcademicCap } from 'react-icons/hi';
import toast from 'react-hot-toast';

const Register = () => {
  const [formData, setFormData] = useState({
    firstName: '',
    lastName: '',
    email: '',
    password: '',
    confirmPassword: '',
    role: 'student',
  });
  const [isSubmitting, setIsSubmitting] = useState(false);

  const { register } = useAuth();
  const navigate = useNavigate();

  const handleChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const { firstName, lastName, email, password, confirmPassword, role } = formData;

    if (password !== confirmPassword) {
      toast.error('Passwords do not match');
      return;
    }

    if (password.length < 8 || !/[A-Za-z]/.test(password) || !/\d/.test(password)) {
      toast.error('Password must be at least 8 characters and include a letter and a number');
      return;
    }

    setIsSubmitting(true);
    const result = await register({ firstName, lastName, email, password, role });
    setIsSubmitting(false);

    if (result.success) {
      navigate('/dashboard', { replace: true });
    }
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
          Create Your Free Account
        </h2>
        <p className="mt-2 text-sm text-dark-500">
          Start auditing courses free or publish curriculum as faculty
        </p>
      </div>

      <div className="mt-8 sm:mx-auto sm:w-full sm:max-w-md px-4">
        <div className="bg-white py-8 px-6 shadow-card rounded-2xl border border-surface-border sm:px-10">
          <form className="space-y-4" onSubmit={handleSubmit}>
            <div className="grid grid-cols-2 gap-3 mb-2">
              <button
                type="button"
                onClick={() => setFormData({ ...formData, role: 'student' })}
                className={`py-2.5 text-xs font-bold rounded-lg border transition ${
                  formData.role === 'student'
                    ? 'border-primary-900 bg-primary-900 text-white'
                    : 'border-surface-border text-dark-600 hover:bg-surface-canvas'
                }`}
              >
                Learner Account
              </button>
              <button
                type="button"
                onClick={() => setFormData({ ...formData, role: 'instructor' })}
                className={`py-2.5 text-xs font-bold rounded-lg border transition ${
                  formData.role === 'instructor'
                    ? 'border-primary-900 bg-primary-900 text-white'
                    : 'border-surface-border text-dark-600 hover:bg-surface-canvas'
                }`}
              >
                Faculty / Instructor
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-dark-700 mb-1">First Name</label>
                <input
                  type="text"
                  required
                  name="firstName"
                  value={formData.firstName}
                  onChange={handleChange}
                  placeholder="Alex"
                  className="w-full px-3 py-2 border border-surface-border rounded-lg text-sm focus:border-primary-600 outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-dark-700 mb-1">Last Name</label>
                <input
                  type="text"
                  required
                  name="lastName"
                  value={formData.lastName}
                  onChange={handleChange}
                  placeholder="Morgan"
                  className="w-full px-3 py-2 border border-surface-border rounded-lg text-sm focus:border-primary-600 outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-dark-700 mb-1">Email</label>
              <input
                type="email"
                required
                name="email"
                value={formData.email}
                onChange={handleChange}
                placeholder="name@example.com"
                className="w-full px-3 py-2 border border-surface-border rounded-lg text-sm focus:border-primary-600 outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-dark-700 mb-1">Password</label>
              <input
                type="password"
                required
                name="password"
                value={formData.password}
                onChange={handleChange}
                placeholder="At least 6 characters"
                className="w-full px-3 py-2 border border-surface-border rounded-lg text-sm focus:border-primary-600 outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-dark-700 mb-1">Confirm Password</label>
              <input
                type="password"
                required
                name="confirmPassword"
                value={formData.confirmPassword}
                onChange={handleChange}
                placeholder="Repeat password"
                className="w-full px-3 py-2 border border-surface-border rounded-lg text-sm focus:border-primary-600 outline-none"
              />
            </div>

            <button type="submit" disabled={isSubmitting} className="btn-accent w-full py-3 mt-2">
              {isSubmitting ? 'Creating Account...' : 'Create Account →'}
            </button>
          </form>

          <div className="mt-6 text-center text-sm text-dark-500">
            Already registered?{' '}
            <Link to="/login" className="font-bold text-primary-600 hover:underline">
              Sign in here
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Register;
