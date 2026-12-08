/**
 * SmartLearn LMS - Forgot password
 */
import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import { HiOutlineMail, HiOutlineAcademicCap } from 'react-icons/hi';
import API from '../api/axios';

const ForgotPassword = () => {
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);
  const [devLink, setDevLink] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    try {
      setSubmitting(true);
      const { data } = await API.post('/auth/forgot-password', { email });
      setSent(true);
      setDevLink(data.devResetUrl || '');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Could not send the reset link.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-[70vh] bg-surface-canvas flex flex-col justify-center py-12 px-4">
      <div className="mx-auto w-full max-w-md">
        <div className="flex justify-center">
          <span className="w-12 h-12 rounded-xl bg-primary-600 text-white flex items-center justify-center">
            <HiOutlineAcademicCap className="w-7 h-7" />
          </span>
        </div>
        <h1 className="mt-5 text-center font-display text-2xl font-semibold text-dark-900">Reset your password</h1>
        <p className="mt-1 text-center text-sm text-dark-500">We will email you a link that works for 30 minutes.</p>

        <div className="mt-8 bg-white py-8 px-6 shadow-card rounded-2xl border border-surface-border">
          {sent ? (
            <div className="space-y-4 text-sm text-dark-700">
              <p>
                If an account exists for <b>{email}</b>, a reset link is on its way. Check your inbox (and spam folder).
              </p>
              {devLink && (
                <div className="p-3 rounded-lg bg-amber-50 border border-amber-200 text-xs">
                  <p className="font-bold text-amber-900">Development mode — email is not configured</p>
                  <p className="text-amber-800 mt-1">Use this link to continue the flow locally:</p>
                  <a href={devLink} className="block mt-1 font-mono break-all text-primary-700 underline">
                    {devLink}
                  </a>
                </div>
              )}
              <Link to="/login" className="btn-outline w-full justify-center">
                Back to sign in
              </Link>
            </div>
          ) : (
            <form onSubmit={submit} className="space-y-5">
              <label className="block">
                <span className="block text-xs font-bold text-dark-700 uppercase tracking-wider mb-1.5">Email</span>
                <div className="relative">
                  <HiOutlineMail className="w-5 h-5 absolute left-3 top-2.5 text-dark-400" />
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="input-field pl-10 text-sm"
                    placeholder="you@example.com"
                    autoComplete="email"
                  />
                </div>
              </label>
              <button type="submit" disabled={submitting} className="btn-primary w-full">
                {submitting ? 'Sending…' : 'Send reset link'}
              </button>
              <p className="text-center text-xs text-dark-500">
                Remembered it?{' '}
                <Link to="/login" className="font-semibold text-primary-700 hover:underline">
                  Sign in
                </Link>
              </p>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};

export default ForgotPassword;
