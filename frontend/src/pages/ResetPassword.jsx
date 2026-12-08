/**
 * SmartLearn LMS - Set a new password from an emailed link
 */
import React, { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { HiOutlineLockClosed } from 'react-icons/hi';
import API from '../api/axios';

const rules = [
  { test: (p) => p.length >= 8, label: 'At least 8 characters' },
  { test: (p) => /[A-Za-z]/.test(p), label: 'Contains a letter' },
  { test: (p) => /\d/.test(p), label: 'Contains a number' },
];

const ResetPassword = () => {
  const { token } = useParams();
  const navigate = useNavigate();
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const valid = rules.every((r) => r.test(password)) && password === confirm;

  const submit = async (e) => {
    e.preventDefault();
    if (!valid) return;
    try {
      setSubmitting(true);
      const { data } = await API.post(`/auth/reset-password/${token}`, { password });
      toast.success(data.message);
      navigate('/login', { replace: true });
    } catch (err) {
      toast.error(err.response?.data?.message || 'Could not reset password.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-[70vh] bg-surface-canvas flex flex-col justify-center py-12 px-4">
      <div className="mx-auto w-full max-w-md">
        <h1 className="text-center font-display text-2xl font-semibold text-dark-900">Choose a new password</h1>
        <form onSubmit={submit} className="mt-8 bg-white py-8 px-6 shadow-card rounded-2xl border border-surface-border space-y-4">
          {[
            ['New password', password, setPassword],
            ['Confirm password', confirm, setConfirm],
          ].map(([label, value, set]) => (
            <label key={label} className="block">
              <span className="block text-xs font-bold text-dark-700 uppercase tracking-wider mb-1.5">{label}</span>
              <div className="relative">
                <HiOutlineLockClosed className="w-5 h-5 absolute left-3 top-2.5 text-dark-400" />
                <input
                  type="password"
                  required
                  value={value}
                  onChange={(e) => set(e.target.value)}
                  className="input-field pl-10 text-sm"
                  autoComplete="new-password"
                />
              </div>
            </label>
          ))}
          <ul className="text-xs space-y-1">
            {rules.map((r) => (
              <li key={r.label} className={r.test(password) ? 'text-emerald-700' : 'text-dark-500'}>
                {r.test(password) ? '✓' : '○'} {r.label}
              </li>
            ))}
            <li className={confirm && password === confirm ? 'text-emerald-700' : 'text-dark-500'}>
              {confirm && password === confirm ? '✓' : '○'} Passwords match
            </li>
          </ul>
          <button type="submit" disabled={!valid || submitting} className="btn-primary w-full">
            {submitting ? 'Saving…' : 'Update password'}
          </button>
          <p className="text-center text-xs text-dark-500">
            Link expired?{' '}
            <Link to="/forgot-password" className="font-semibold text-primary-700 hover:underline">
              Request a new one
            </Link>
          </p>
        </form>
      </div>
    </div>
  );
};

export default ResetPassword;
