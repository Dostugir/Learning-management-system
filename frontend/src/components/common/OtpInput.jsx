/**
 * SmartLearn LMS - 6-digit one-time code input
 * Auto-advances, supports Backspace navigation and pasting the whole code.
 */
import React, { useEffect, useRef } from 'react';

const OtpInput = ({ value, onChange, length = 6, autoFocus = true, disabled = false }) => {
  const inputs = useRef([]);
  const digits = Array.from({ length }, (_, i) => value[i] || '');

  useEffect(() => {
    if (autoFocus) inputs.current[0]?.focus();
  }, [autoFocus]);

  const setAt = (i, raw) => {
    const clean = String(raw).replace(/\D/g, '');
    if (clean.length > 1) {
      const next = clean.slice(0, length);
      onChange(next);
      inputs.current[Math.min(length - 1, next.length)]?.focus();
      return;
    }
    const arr = [...digits];
    arr[i] = clean;
    onChange(arr.join('').slice(0, length));
    if (clean && i < length - 1) inputs.current[i + 1]?.focus();
  };

  return (
    <div className="flex justify-between gap-2" onPaste={(e) => {
      e.preventDefault();
      setAt(0, e.clipboardData.getData('text'));
    }}>
      {digits.map((d, i) => (
        <input
          key={i}
          ref={(el) => {
            inputs.current[i] = el;
          }}
          value={d}
          disabled={disabled}
          inputMode="numeric"
          autoComplete={i === 0 ? 'one-time-code' : 'off'}
          maxLength={length}
          aria-label={`Digit ${i + 1}`}
          onChange={(e) => setAt(i, e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Backspace' && !digits[i] && i > 0) inputs.current[i - 1]?.focus();
          }}
          className="w-11 h-14 sm:w-12 text-center text-2xl font-mono font-bold rounded-lg border border-surface-border focus:border-primary-500 focus:ring-2 focus:ring-primary-500/30 outline-none disabled:bg-surface-canvas"
        />
      ))}
    </div>
  );
};

export default OtpInput;
