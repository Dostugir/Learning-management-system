/**
 * SmartLearn LMS - Forgot password (email OTP)
 * Step 1: email → a 6-digit code is emailed (10-minute expiry, 60 s resend cooldown)
 * Step 2: enter the code → server returns a short-lived reset token
 * Step 3: choose a new password
 */
import React, { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { HiOutlineMail, HiOutlineAcademicCap, HiOutlineLockClosed, HiOutlineShieldCheck } from 'react-icons/hi';
import API from '../../api/axios';

const RULES = [
  { test: (p) => p.length >= 8, label: 'At least 8 characters' },
  { test: (p) => /[A-Za-z]/.test(p), label: 'Contains a letter' },
  { test: (p) => /\d/.test(p), label: 'Contains a number' },
];

const Steps = ({ step }) => (
  <ol className="flex items-center justify-center gap-2 text-[11px] font-bold mt-4">
    {['Email', 'Code', 'New password'].map((label, i) => (
      <li key={label} className="flex items-center gap-2">
        <span
          className={`w-6 h-6 rounded-full flex items-center justify-center ${
            i + 1 <= step ? 'bg-primary-600 text-white' : 'bg-surface-border text-dark-500'
          }`}
        >
          {i + 1}
        </span>
        <span className={i + 1 <= step ? 'text-dark-900' : 'text-dark-400'}>{label}</span>
        {i < 2 && <span className="w-6 h-px bg-surface-border" />}
      </li>
    ))}
  </ol>
);

const ForgotPassword = () => {
  const navigate = useNavigate();
  const [step, setStep] = useState(1);
  const [email, setEmail] = useState('');
  const [digits, setDigits] = useState(['', '', '', '', '', '']);
  const [resetToken, setResetToken] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [busy, setBusy] = useState(false);
  const [cooldown, setCooldown] = useState(0);
  const [devOtp, setDevOtp] = useState('');
  const inputs = useRef([]);

  useEffect(() => {
    if (cooldown <= 0) return undefined;
    const t = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);

  const sendCode = async (e) => {
    e?.preventDefault();
    try {
      setBusy(true);
      const { data } = await API.post('/auth/forgot-password', { email });
      setStep(2);
      setCooldown(data.resendAfterSeconds || 60);
      setDevOtp(data.devOtp || '');
      setDigits(['', '', '', '', '', '']);
      toast.success('If that email is registered, a 6-digit code is on its way.');
      setTimeout(() => inputs.current[0]?.focus(), 50);
    } catch (err) {
      const retry = err.response?.data?.retryAfter;
      if (retry) {
        setStep(2);
        setCooldown(retry);
      }
      toast.error(err.response?.data?.message || 'Could not send the code.');
    } finally {
      setBusy(false);
    }
  };

  const setDigit = (i, v) => {
    const clean = v.replace(/\D/g, '');
    if (clean.length > 1) {
      // pasted the whole code
      const next = clean.slice(0, 6).split('');
      setDigits([...next, ...Array(6 - next.length).fill('')]);
      inputs.current[Math.min(5, next.length)]?.focus();
      return;
    }
    const next = [...digits];
    next[i] = clean;
    setDigits(next);
    if (clean && i < 5) inputs.current[i + 1]?.focus();
  };

  const verify = async (e) => {
    e.preventDefault();
    const otp = digits.join('');
    if (otp.length !== 6) {
      toast.error('Enter all 6 digits.');
      return;
    }
    try {
      setBusy(true);
      const { data } = await API.post('/auth/verify-reset-otp', { email, otp });
      setResetToken(data.resetToken);
      setStep(3);
      toast.success('Code verified.');
    } catch (err) {
      toast.error(err.response?.data?.message || 'That code did not work.');
      setDigits(['', '', '', '', '', '']);
      inputs.current[0]?.focus();
    } finally {
      setBusy(false);
    }
  };

  const save = async (e) => {
    e.preventDefault();
    try {
      setBusy(true);
      const { data } = await API.post(`/auth/reset-password/${resetToken}`, { password });
      toast.success(data.message || 'Password updated.');
      navigate('/login', { replace: true });
    } catch (err) {
      toast.error(err.response?.data?.message || 'Could not update the password.');
    } finally {
      setBusy(false);
    }
  };

  const strong = RULES.every((r) => r.test(password)) && password === confirm;

  return (
    <div className="min-h-[70vh] bg-surface-canvas flex flex-col justify-center py-12 px-4">
      <div className="mx-auto w-full max-w-md">
        <div className="flex justify-center">
          <span className="w-12 h-12 rounded-xl bg-primary-600 text-white flex items-center justify-center">
            <HiOutlineAcademicCap className="w-7 h-7" />
          </span>
        </div>
        <h1 className="mt-5 text-center font-display text-2xl font-semibold text-dark-900">Reset your password</h1>
        <Steps step={step} />

        <div className="mt-6 bg-white py-8 px-6 shadow-card rounded-2xl border border-surface-border">
          {step === 1 && (
            <form onSubmit={sendCode} className="space-y-5">
              <p className="text-sm text-dark-600">Enter your account email and we will send you a 6-digit verification code.</p>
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
              <button type="submit" disabled={busy} className="btn-primary w-full">
                {busy ? 'Sending…' : 'Send code'}
              </button>
            </form>
          )}

          {step === 2 && (
            <form onSubmit={verify} className="space-y-5">
              <p className="text-sm text-dark-600">
                Enter the code sent to <b>{email}</b>. It expires in 10 minutes.
              </p>
              <div className="flex justify-between gap-2" onPaste={(e) => setDigit(0, e.clipboardData.getData('text'))}>
                {digits.map((d, i) => (
                  <input
                    key={i}
                    ref={(el) => {
                      inputs.current[i] = el;
                    }}
                    value={d}
                    inputMode="numeric"
                    autoComplete={i === 0 ? 'one-time-code' : 'off'}
                    maxLength={6}
                    aria-label={`Digit ${i + 1}`}
                    onChange={(e) => setDigit(i, e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Backspace' && !digits[i] && i > 0) inputs.current[i - 1]?.focus();
                    }}
                    className="w-12 h-14 text-center text-2xl font-mono font-bold rounded-lg border border-surface-border focus:border-primary-500 focus:ring-2 focus:ring-primary-500/30 outline-none"
                  />
                ))}
              </div>
              {devOtp && (
                <p className="text-xs p-2.5 rounded-lg bg-amber-50 border border-amber-200 text-amber-900">
                  Development mode — email delivery failed, so the code is shown here: <b className="font-mono">{devOtp}</b>
                </p>
              )}
              <button type="submit" disabled={busy} className="btn-primary w-full">
                <HiOutlineShieldCheck className="w-4 h-4" />
                {busy ? 'Checking…' : 'Verify code'}
              </button>
              <div className="flex items-center justify-between text-xs">
                <button type="button" onClick={() => setStep(1)} className="text-dark-500 hover:underline">
                  Change email
                </button>
                <button
                  type="button"
                  disabled={cooldown > 0 || busy}
                  onClick={sendCode}
                  className="font-semibold text-primary-700 hover:underline disabled:text-dark-400 disabled:no-underline"
                >
                  {cooldown > 0 ? `Resend code in ${cooldown}s` : 'Resend code'}
                </button>
              </div>
            </form>
          )}

          {step === 3 && (
            <form onSubmit={save} className="space-y-4">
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
                {RULES.map((r) => (
                  <li key={r.label} className={r.test(password) ? 'text-emerald-700' : 'text-dark-500'}>
                    {r.test(password) ? '✓' : '○'} {r.label}
                  </li>
                ))}
                <li className={confirm && password === confirm ? 'text-emerald-700' : 'text-dark-500'}>
                  {confirm && password === confirm ? '✓' : '○'} Passwords match
                </li>
              </ul>
              <button type="submit" disabled={!strong || busy} className="btn-primary w-full">
                {busy ? 'Saving…' : 'Update password'}
              </button>
              <p className="text-[11px] text-dark-500">You will get a confirmation email once the password is changed.</p>
            </form>
          )}

          <p className="text-center text-xs text-dark-500 mt-6">
            Remembered it?{' '}
            <Link to="/login" className="font-semibold text-primary-700 hover:underline">
              Sign in
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
};

export default ForgotPassword;
