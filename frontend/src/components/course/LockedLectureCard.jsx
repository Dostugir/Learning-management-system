/**
 * SmartLearn LMS - Locked lecture placeholder
 * Shown while a lecture is scheduled for later, has expired, or needs enrollment.
 * Counts down to the release time and asks the page to reload when it unlocks.
 */
import React, { useEffect, useState } from 'react';
import { HiOutlineLockClosed, HiOutlineCalendar } from 'react-icons/hi';

const pad = (n) => String(n).padStart(2, '0');

const countdown = (ms) => {
  const s = Math.max(0, Math.floor(ms / 1000));
  const d = Math.floor(s / 86400);
  const h = Math.floor((s % 86400) / 3600);
  const m = Math.floor((s % 3600) / 60);
  return d > 0 ? `${d}d ${pad(h)}h ${pad(m)}m` : `${pad(h)}:${pad(m)}:${pad(s % 60)}`;
};

const LockedLectureCard = ({ lesson, isDark = false, onReleased }) => {
  const releaseAt = lesson?.releaseAt ? new Date(lesson.releaseAt) : null;
  const [now, setNow] = useState(Date.now());

  useEffect(() => {
    if (lesson?.lockReason !== 'scheduled' || !releaseAt) return undefined;
    const t = setInterval(() => {
      const n = Date.now();
      setNow(n);
      // Give the server scheduler a few seconds, then reload the lesson
      if (n >= releaseAt.getTime() + 3000) {
        clearInterval(t);
        onReleased?.();
      }
    }, 1000);
    return () => clearInterval(t);
  }, [lesson?._id, lesson?.lockReason]); // eslint-disable-line react-hooks/exhaustive-deps

  const copy = {
    scheduled: {
      title: 'This lecture has not been released yet',
      body: releaseAt
        ? `It unlocks on ${releaseAt.toLocaleString(undefined, { weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' })}. You will get a notification the moment it is available.`
        : 'It will be available soon.',
    },
    expired: {
      title: 'This lecture is no longer available',
      body: 'The instructor set an availability window for this lecture and it has closed.',
    },
    enrollment: {
      title: 'Enroll to unlock this lecture',
      body: 'Only free-preview lessons are open before enrollment.',
    },
  }[lesson?.lockReason || 'enrollment'];

  return (
    <div
      className={`mb-6 aspect-video w-full rounded-xl border flex flex-col items-center justify-center text-center gap-3 p-6 ${
        isDark ? 'bg-[#0e171b] border-slate-800 text-slate-100' : 'bg-surface-canvas border-surface-border text-dark-900'
      }`}
    >
      <HiOutlineLockClosed className="w-10 h-10 text-primary-600" />
      <h3 className="text-lg font-bold">{copy.title}</h3>
      <p className="text-sm opacity-80 max-w-md">{copy.body}</p>
      {lesson?.lockReason === 'scheduled' && releaseAt && (
        <div className="flex items-center gap-2 mt-1 px-4 py-2 rounded-xl bg-primary-600 text-white font-mono text-lg font-bold">
          <HiOutlineCalendar className="w-5 h-5" />
          {countdown(releaseAt.getTime() - now)}
        </div>
      )}
    </div>
  );
};

export default LockedLectureCard;
