/**
 * ============================================================
 * SmartLearn Academy - Registration Page
 * ============================================================
 * Learner / instructor sign-up with live password rules (8+ characters,
 * a letter and a number), strength meter, show / hide toggle, optional
 * Bangladesh mobile number, instructor expertise, and terms acceptance.
 * Step 2 (when the Admin requires it): confirm the email with a 6-digit code
 * before the account is created.
 */

import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { HiOutlineAcademicCap, HiOutlineEye, HiOutlineEyeOff, HiOutlineCheck, HiOutlineX } from 'react-icons/hi';
import toast from 'react-hot-toast';
import API from '../../api/axios';
import OtpInput from '../../components/common/OtpInput';

const PHONE_RE = /^(\+?880|0)1[3-9]\d{8}$/;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

const PASSWORD_RULES = [
  { id: 'len', label: 'At least 8 characters', test: (p) => p.length >= 8 },
  { id: 'letter', label: 'At least one letter', test: (p) => /[A-Za-z]/.test(p) },
  { id: 'number', label: 'At least one number', test: (p) => /\d/.test(p) },
];

/** 0–4 score: required rules + bonus for length, mixed case and symbols */
const strengthOf = (p) => {
  if (!p) return 0;
  let score = PASSWORD_RULES.filter((r) => r.test(p)).length >= 3 ? 2 : 1;
  if (p.length >= 12) score += 1;
  if (/[a-z]/.test(p) && /[A-Z]/.test(p) && /[^A-Za-z0-9]/.test(p)) score += 1;
  return Math.min(4, score);
};
const STRENGTH = [
  { label: '', bar: 'bg-surface-border' },
  { label: 'Too weak', bar: 'bg-rose-500' },
  { label: 'Fair', bar: 'bg-amber-500' },
  { label: 'Good', bar: 'bg-emerald-500' },
  { label: 'Strong', bar: 'bg-emerald-700' },
];

const inputCls = (invalid) =>
  `w-full px-3 py-2 border rounded-lg text-sm outline-none transition focus:ring-2 ${
    invalid ? 'border-rose-400 focus:ring-rose-200' : 'border-surface-border focus:border-primary-600 focus:ring-primary-100'
  }`;

const Register = () => {
  const [formData, setFormData] = useState({
    firstName: '',
    lastName: '',
    email: '',
    phone: '',
    expertise: '',
    password: '',
    confirmPassword: '',
    role: 'student',
    acceptTerms: false,
  });
  const [showPassword, setShowPassword] = useState(false);
  const [touched, setTouched] = useState({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [stage, setStage] = useState('details'); // 'details' | 'verify'
  const [pendingEmail, setPendingEmail] = useState('');
  const [code, setCode] = useState('');
  const [cooldown, setCooldown] = useState(0);
  const [expiresIn, setExpiresIn] = useState(15);
  const [devOtp, setDevOtp] = useState('');
  const [verifying, setVerifying] = useState(false);

  const { register, verifySignup } = useAuth();

  useEffect(() => {
    if (cooldown <= 0) return undefined;
    const t = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);
  const navigate = useNavigate();

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    setFormData({ ...formData, [name]: type === 'checkbox' ? checked : value });
  };
  const touch = (e) => setTouched((t) => ({ ...t, [e.target.name]: true }));

  const { password, confirmPassword } = formData;
  const rulesPassed = PASSWORD_RULES.every((r) => r.test(password));
  const strength = strengthOf(password);
  const cleanPhone = formData.phone.replace(/[\s-]/g, '');

  const errors = useMemo(() => {
    const e = {};
    if (!formData.firstName.trim()) e.firstName = 'Required';
    if (!formData.lastName.trim()) e.lastName = 'Required';
    if (!EMAIL_RE.test(formData.email.trim())) e.email = 'Enter a valid email address';
    if (cleanPhone && !PHONE_RE.test(cleanPhone)) e.phone = 'Use a Bangladesh mobile number, e.g. 01712345678';
    if (!rulesPassed) e.password = 'Password does not meet the rules below';
    else if (formData.email && password.toLowerCase().includes(formData.email.split('@')[0].toLowerCase()) && formData.email.split('@')[0].length >= 4) {
      e.password = 'Do not use your email name in the password';
    }
    if (confirmPassword !== password) e.confirmPassword = 'Passwords do not match';
    if (!formData.acceptTerms) e.acceptTerms = 'Please accept the terms to continue';
    return e;
  }, [formData, cleanPhone, rulesPassed, password, confirmPassword]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setTouched({ firstName: true, lastName: true, email: true, phone: true, password: true, confirmPassword: true, acceptTerms: true });
    const firstError = Object.values(errors)[0];
    if (firstError) {
      toast.error(firstError);
      return;
    }

    setIsSubmitting(true);
    const result = await register({
      firstName: formData.firstName.trim(),
      lastName: formData.lastName.trim(),
      email: formData.email.trim(),
      password,
      role: formData.role,
      phone: cleanPhone,
      expertise: formData.role === 'instructor' ? formData.expertise.trim() : '',
      acceptTerms: formData.acceptTerms,
    });
    setIsSubmitting(false);

    if (result.verificationRequired) {
      setPendingEmail(result.email || formData.email.trim().toLowerCase());
      setCooldown(result.retryAfter || result.resendAfterSeconds || 60);
      setExpiresIn(result.expiresInMinutes || 15);
      setDevOtp(result.devOtp || '');
      setCode('');
      setStage('verify');
      if (!result.retryAfter) toast.success('Check your email for a 6-digit code.');
      return;
    }
    if (result.success) {
      navigate('/dashboard', { replace: true });
    }
  };

  const handleVerify = async (e) => {
    e.preventDefault();
    if (code.length !== 6) {
      toast.error('Enter all 6 digits.');
      return;
    }
    setVerifying(true);
    const result = await verifySignup(pendingEmail, code);
    setVerifying(false);
    if (result.success) {
      navigate('/dashboard', { replace: true });
      return;
    }
    toast.error(result.message);
    setCode('');
  };

  const handleResend = async () => {
    try {
      const { data } = await API.post('/auth/register/resend', { email: pendingEmail });
      setCooldown(data.resendAfterSeconds || 60);
      setExpiresIn(data.expiresInMinutes || 15);
      setDevOtp(data.devOtp || '');
      setCode('');
      toast.success(data.message);
    } catch (err) {
      const body = err.response?.data || {};
      if (body.retryAfter) setCooldown(body.retryAfter);
      toast.error(body.message || 'Could not resend the code.');
    }
  };

  const show = (field) => touched[field] && errors[field];

  return (
    <div className="min-h-screen bg-surface-canvas flex flex-col justify-center py-12 sm:px-6 lg:px-8">
      <div className="sm:mx-auto sm:w-full sm:max-w-md text-center px-4">
        <Link to="/" className="inline-flex items-center gap-2 mb-4">
          <div className="w-12 h-12 rounded-xl bg-primary-900 flex items-center justify-center text-white shadow-card">
            <HiOutlineAcademicCap className="w-7 h-7 text-gold-300" />
          </div>
        </Link>
        <h2 className="font-display text-3xl font-semibold text-dark-900 tracking-tight">Create Your Free Account</h2>
        <p className="mt-2 text-sm text-dark-500">Start auditing courses free or publish curriculum as faculty</p>
      </div>

      <div className="mt-8 sm:mx-auto sm:w-full sm:max-w-md px-4">
        <div className="bg-white py-8 px-6 shadow-card rounded-2xl border border-surface-border sm:px-10">
          {stage === 'verify' ? (
            <form className="space-y-5" onSubmit={handleVerify}>
              <div className="text-center">
                <span className="inline-flex w-12 h-12 rounded-full bg-primary-50 text-primary-700 items-center justify-center text-xl font-bold">@</span>
                <h3 className="mt-3 text-lg font-bold text-dark-900">Verify your email</h3>
                <p className="text-sm text-dark-600 mt-1">
                  We sent a 6-digit code to <b className="break-all">{pendingEmail}</b>. Enter it below to create your account. The
                  code expires in {expiresIn} minutes.
                </p>
              </div>
              <OtpInput value={code} onChange={setCode} disabled={verifying} />
              {devOtp && (
                <p className="text-xs p-2.5 rounded-lg bg-amber-50 border border-amber-200 text-amber-900">
                  Development mode — the email could not be sent, so the code is shown here: <b className="font-mono">{devOtp}</b>
                </p>
              )}
              <button type="submit" disabled={verifying || code.length !== 6} className="btn-accent w-full py-3">
                {verifying ? 'Verifying…' : 'Verify & Create Account →'}
              </button>
              <div className="flex items-center justify-between text-xs">
                <button
                  type="button"
                  onClick={() => {
                    setStage('details');
                    setCode('');
                  }}
                  className="text-dark-500 hover:underline"
                >
                  ← Edit details / email
                </button>
                <button
                  type="button"
                  disabled={cooldown > 0}
                  onClick={handleResend}
                  className="font-semibold text-primary-700 hover:underline disabled:text-dark-400 disabled:no-underline"
                >
                  {cooldown > 0 ? `Resend code in ${cooldown}s` : 'Resend code'}
                </button>
              </div>
              <p className="text-[11px] text-dark-400 text-center">Can’t find it? Check the spam or promotions folder.</p>
            </form>
          ) : (
          <form className="space-y-4" onSubmit={handleSubmit} noValidate>
            <div className="grid grid-cols-2 gap-3 mb-2" role="radiogroup" aria-label="Account type">
              {[
                ['student', 'Learner Account'],
                ['instructor', 'Faculty / Instructor'],
              ].map(([value, label]) => (
                <button
                  key={value}
                  type="button"
                  role="radio"
                  aria-checked={formData.role === value}
                  onClick={() => setFormData({ ...formData, role: value })}
                  className={`py-2.5 text-xs font-bold rounded-lg border transition ${
                    formData.role === value
                      ? 'border-primary-900 bg-primary-900 text-white'
                      : 'border-surface-border text-dark-600 hover:bg-surface-canvas'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
            {formData.role === 'instructor' && (
              <p className="text-[11px] text-dark-500 -mt-1">
                Instructor accounts can create courses; new courses may need Admin approval before publishing.
              </p>
            )}

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="firstName" className="block text-xs font-bold text-dark-700 mb-1">First Name</label>
                <input id="firstName" type="text" name="firstName" autoComplete="given-name" maxLength={100} value={formData.firstName} onChange={handleChange} onBlur={touch} placeholder="Alex" className={inputCls(show('firstName'))} />
              </div>
              <div>
                <label htmlFor="lastName" className="block text-xs font-bold text-dark-700 mb-1">Last Name</label>
                <input id="lastName" type="text" name="lastName" autoComplete="family-name" maxLength={100} value={formData.lastName} onChange={handleChange} onBlur={touch} placeholder="Morgan" className={inputCls(show('lastName'))} />
              </div>
            </div>

            <div>
              <label htmlFor="email" className="block text-xs font-bold text-dark-700 mb-1">Email</label>
              <input id="email" type="email" name="email" autoComplete="email" value={formData.email} onChange={handleChange} onBlur={touch} placeholder="name@example.com" className={inputCls(show('email'))} />
              {show('email') ? (
                <p className="text-[11px] text-rose-600 mt-1">{errors.email}</p>
              ) : (
                <p className="text-[11px] text-dark-400 mt-1">Receipts, password-reset codes and course updates are sent here.</p>
              )}
            </div>

            <div>
              <label htmlFor="phone" className="block text-xs font-bold text-dark-700 mb-1">
                Mobile Number <span className="font-normal text-dark-400">(optional)</span>
              </label>
              <input id="phone" type="tel" name="phone" autoComplete="tel" inputMode="tel" maxLength={16} value={formData.phone} onChange={handleChange} onBlur={touch} placeholder="01712345678" className={inputCls(show('phone'))} />
              {show('phone') ? (
                <p className="text-[11px] text-rose-600 mt-1">{errors.phone}</p>
              ) : (
                <p className="text-[11px] text-dark-400 mt-1">
                  {formData.role === 'instructor' ? 'Useful for bKash / Nagad payouts.' : 'For bKash / Nagad payments and account recovery.'}
                </p>
              )}
            </div>

            {formData.role === 'instructor' && (
              <div>
                <label htmlFor="expertise" className="block text-xs font-bold text-dark-700 mb-1">
                  Area of Expertise <span className="font-normal text-dark-400">(optional)</span>
                </label>
                <input id="expertise" type="text" name="expertise" maxLength={200} value={formData.expertise} onChange={handleChange} placeholder="e.g. Machine Learning · 8 years industry experience" className={inputCls(false)} />
                <p className="text-[11px] text-dark-400 mt-1">Shown on your instructor profile; you can edit it later.</p>
              </div>
            )}

            <div>
              <label htmlFor="password" className="block text-xs font-bold text-dark-700 mb-1">Password</label>
              <div className="relative">
                <input
                  id="password"
                  type={showPassword ? 'text' : 'password'}
                  name="password"
                  autoComplete="new-password"
                  maxLength={128}
                  value={password}
                  onChange={handleChange}
                  onBlur={touch}
                  placeholder="At least 8 characters, with a letter and a number"
                  className={`${inputCls(show('password'))} pr-10`}
                  aria-describedby="password-rules"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((s) => !s)}
                  className="absolute inset-y-0 right-0 px-3 text-dark-400 hover:text-dark-700"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <HiOutlineEyeOff className="w-4 h-4" /> : <HiOutlineEye className="w-4 h-4" />}
                </button>
              </div>
              {password && (
                <div className="mt-2">
                  <div className="flex gap-1" aria-hidden="true">
                    {[1, 2, 3, 4].map((i) => (
                      <span key={i} className={`h-1.5 flex-1 rounded-full ${i <= strength ? STRENGTH[strength].bar : 'bg-surface-border'}`} />
                    ))}
                  </div>
                  <p className="text-[11px] text-dark-500 mt-1">
                    Strength: <b>{STRENGTH[strength].label}</b>
                    {strength < 4 && rulesPassed && ' — longer passwords with mixed case and a symbol are stronger'}
                  </p>
                </div>
              )}
              <ul id="password-rules" className="mt-2 space-y-0.5">
                {PASSWORD_RULES.map((r) => {
                  const ok = r.test(password);
                  return (
                    <li key={r.id} className={`text-[11px] flex items-center gap-1.5 ${ok ? 'text-emerald-700' : 'text-dark-500'}`}>
                      {ok ? <HiOutlineCheck className="w-3.5 h-3.5" /> : <span className="w-3.5 h-3.5 inline-flex items-center justify-center">•</span>}
                      {r.label}
                    </li>
                  );
                })}
              </ul>
              {show('password') && rulesPassed && <p className="text-[11px] text-rose-600 mt-1">{errors.password}</p>}
            </div>

            <div>
              <label htmlFor="confirmPassword" className="block text-xs font-bold text-dark-700 mb-1">Confirm Password</label>
              <input
                id="confirmPassword"
                type={showPassword ? 'text' : 'password'}
                name="confirmPassword"
                autoComplete="new-password"
                maxLength={128}
                value={confirmPassword}
                onChange={handleChange}
                onBlur={touch}
                placeholder="Repeat password"
                className={inputCls(show('confirmPassword'))}
              />
              {confirmPassword && (
                <p className={`text-[11px] mt-1 flex items-center gap-1 ${confirmPassword === password ? 'text-emerald-700' : 'text-rose-600'}`}>
                  {confirmPassword === password ? <HiOutlineCheck className="w-3.5 h-3.5" /> : <HiOutlineX className="w-3.5 h-3.5" />}
                  {confirmPassword === password ? 'Passwords match' : 'Passwords do not match'}
                </p>
              )}
            </div>

            <div>
              <label className="flex items-start gap-2 text-xs text-dark-700 cursor-pointer">
                <input type="checkbox" name="acceptTerms" checked={formData.acceptTerms} onChange={handleChange} className="mt-0.5 rounded border-surface-border text-primary-600" />
                <span>
                  I agree to the SmartLearn{' '}
                  <Link to="/terms" target="_blank" rel="noopener" className="text-primary-700 font-semibold underline hover:text-primary-900">Terms of Use</Link>,{' '}
                  <Link to="/privacy" target="_blank" rel="noopener" className="text-primary-700 font-semibold underline hover:text-primary-900">Privacy Policy</Link>{' '}
                  and{' '}
                  <Link to="/academic-integrity" target="_blank" rel="noopener" className="text-primary-700 font-semibold underline hover:text-primary-900">Academic Integrity rules</Link>
                  {formData.role === 'instructor' && (
                    <>
                      , and the{' '}
                      <Link to="/instructor-agreement" target="_blank" rel="noopener" className="text-primary-700 font-semibold underline hover:text-primary-900">Instructor Agreement</Link>
                    </>
                  )}
                  , including receiving account and transaction emails.
                </span>
              </label>
              <details className="mt-1.5 ml-6 text-[11px] text-dark-500">
                <summary className="cursor-pointer font-semibold text-primary-700">Read the key points</summary>
                <ul className="list-disc ml-4 mt-1 space-y-0.5">
                  <li>Your account is personal — do not share it; lecture videos are watermarked with your details.</li>
                  <li>Downloading or recording course videos is not permitted.</li>
                  <li>Payments, refunds and withdrawals follow the course and Admin approval rules.</li>
                  <li>We email receipts, verification codes and important course updates.</li>
                </ul>
              </details>
              {show('acceptTerms') && <p className="text-[11px] text-rose-600 mt-1 ml-6">{errors.acceptTerms}</p>}
            </div>

            <button type="submit" disabled={isSubmitting} className="btn-accent w-full py-3 mt-2">
              {isSubmitting ? 'Sending verification code…' : 'Create Account →'}
            </button>
          </form>
          )}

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
