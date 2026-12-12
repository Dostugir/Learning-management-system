/**
 * ============================================================
 * SmartLearn LMS - Lecture Schedule
 * ============================================================
 * Week calendar of live classes, video premieres, office hours and
 * scheduled lecture releases. Instructors / admins can schedule single
 * or weekly-repeating sessions, reschedule and cancel; everyone can
 * join live sessions and export the calendar (.ics).
 */
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import {
  HiOutlineCalendar,
  HiOutlineChevronLeft,
  HiOutlineChevronRight,
  HiOutlinePlus,
  HiOutlineDownload,
  HiOutlineVideoCamera,
  HiOutlineFilm,
  HiOutlineUserGroup,
  HiOutlineLockOpen,
} from 'react-icons/hi';
import API from '../../api/axios';
import { useAuth } from '../../context/AuthContext';
import Modal from '../../components/common/Modal';
import { downloadFile } from '../../utils/helpers';
import { useLiveEvent } from '../../utils/socket';

const DAY = 86400000;
const TYPE_STYLE = {
  live: { label: 'Live class', cls: 'border-l-primary-600 bg-primary-50', icon: HiOutlineVideoCamera },
  premiere: { label: 'Video premiere', cls: 'border-l-violet-600 bg-violet-50', icon: HiOutlineFilm },
  office_hours: { label: 'Office hours', cls: 'border-l-amber-500 bg-amber-50', icon: HiOutlineUserGroup },
  release: { label: 'Lecture release', cls: 'border-l-emerald-600 bg-emerald-50', icon: HiOutlineLockOpen },
};

const startOfWeek = (d) => {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  const diff = (x.getDay() + 6) % 7; // Monday-first
  return new Date(x.getTime() - diff * DAY);
};
const sameDay = (a, b) => a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
const timeOf = (d) => new Date(d).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
const toLocalInput = (d) => {
  const x = new Date(d);
  const p = (n) => String(n).padStart(2, '0');
  return `${x.getFullYear()}-${p(x.getMonth() + 1)}-${p(x.getDate())}T${p(x.getHours())}:${p(x.getMinutes())}`;
};

const EMPTY = {
  courseId: '',
  title: '',
  sessionType: 'live',
  startAt: '',
  durationMinutes: 60,
  meetingUrl: '',
  repeatWeeks: 1,
  description: '',
};

const Schedule = () => {
  const { isInstructor, isAdmin } = useAuth();
  const canSchedule = isInstructor || isAdmin;
  const [weekStart, setWeekStart] = useState(() => startOfWeek(new Date()));
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [courses, setCourses] = useState([]);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState(EMPTY);
  const [saving, setSaving] = useState(false);
  const [now, setNow] = useState(Date.now());

  const weekEnd = useMemo(() => new Date(weekStart.getTime() + 7 * DAY), [weekStart]);
  const days = useMemo(() => Array.from({ length: 7 }, (_, i) => new Date(weekStart.getTime() + i * DAY)), [weekStart]);

  const load = useCallback(async () => {
    try {
      setLoading(true);
      const { data } = await API.get(`/schedule/my?from=${weekStart.toISOString()}&to=${weekEnd.toISOString()}`);
      setEvents(data.events || []);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to load the schedule.');
    } finally {
      setLoading(false);
    }
  }, [weekStart, weekEnd]);

  useEffect(() => {
    load();
  }, [load]);
  useLiveEvent(true, 'schedule:changed', load);
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 30000);
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    if (!canSchedule) return;
    const path = isAdmin ? '/admin/courses' : '/courses/instructor/my-courses';
    API.get(path)
      .then(({ data }) => setCourses(data.courses || []))
      .catch(() => {});
  }, [canSchedule, isAdmin]);

  const upcoming = useMemo(
    () =>
      events
        .filter((e) => e.kind === 'session' && e.status !== 'cancelled' && new Date(e.endAt).getTime() > now)
        .sort((a, b) => new Date(a.startAt) - new Date(b.startAt))[0],
    [events, now]
  );

  const openCreate = (day) => {
    const base = day ? new Date(day) : new Date(Date.now() + DAY);
    base.setHours(day ? 10 : base.getHours() + 1, 0, 0, 0);
    setForm({ ...EMPTY, courseId: courses[0]?._id || '', startAt: toLocalInput(base) });
    setOpen(true);
  };

  const submit = async (e) => {
    e.preventDefault();
    try {
      setSaving(true);
      const { data } = await API.post('/schedule/sessions', {
        ...form,
        startAt: new Date(form.startAt).toISOString(),
        durationMinutes: Number(form.durationMinutes),
        repeatWeeks: Number(form.repeatWeeks),
      });
      toast.success(data.message);
      setOpen(false);
      setWeekStart(startOfWeek(new Date(form.startAt)));
      load();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Could not schedule the session.');
    } finally {
      setSaving(false);
    }
  };

  const reschedule = async (ev) => {
    const value = window.prompt('New start (YYYY-MM-DD HH:MM, your local time):', toLocalInput(ev.startAt).replace('T', ' '));
    if (!value) return;
    const when = new Date(value.replace(' ', 'T'));
    if (Number.isNaN(when.getTime())) {
      toast.error('That date/time could not be read.');
      return;
    }
    try {
      const { data } = await API.put(`/schedule/sessions/${ev._id}`, { startAt: when.toISOString() });
      toast.success(data.message);
      load();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Reschedule failed.');
    }
  };

  const cancel = async (ev) => {
    const wholeSeries = ev.seriesId ? window.confirm('Cancel all remaining sessions in this weekly series? (Cancel = only this one)') : false;
    if (!wholeSeries && !window.confirm(`Cancel "${ev.title}" on ${new Date(ev.startAt).toLocaleString()}? Students will be notified.`)) return;
    try {
      const { data } = await API.put(`/schedule/sessions/${ev._id}/cancel`, { wholeSeries });
      toast.success(data.message);
      load();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Cancel failed.');
    }
  };

  const EventCard = ({ ev }) => {
    const style = TYPE_STYLE[ev.kind === 'release' ? 'release' : ev.sessionType] || TYPE_STYLE.live;
    const Icon = style.icon;
    const start = new Date(ev.startAt).getTime();
    const end = new Date(ev.endAt).getTime();
    const isLive = ev.kind === 'session' && ev.status !== 'cancelled' && now >= start && now < end;
    const joinable = ev.meetingUrl && ev.status !== 'cancelled' && now >= start - 15 * 60000 && now < end;
    const cancelled = ev.status === 'cancelled';
    return (
      <div className={`rounded-lg border border-surface-border border-l-4 p-2.5 text-xs ${style.cls} ${cancelled ? 'opacity-50' : ''}`}>
        <div className="flex items-center justify-between gap-1">
          <span className="font-mono font-bold text-dark-800">
            {timeOf(ev.startAt)}
            {ev.kind === 'session' && `–${timeOf(ev.endAt)}`}
          </span>
          {isLive && <span className="px-1.5 py-0.5 rounded bg-rose-600 text-white text-[10px] font-bold animate-pulse">LIVE</span>}
          {cancelled && <span className="px-1.5 py-0.5 rounded bg-gray-200 text-gray-700 text-[10px] font-bold">CANCELLED</span>}
        </div>
        <p className={`font-bold text-dark-900 mt-1 leading-snug ${cancelled ? 'line-through' : ''}`}>{ev.title}</p>
        <p className="text-dark-600 flex items-center gap-1 mt-0.5">
          <Icon className="w-3.5 h-3.5 shrink-0" /> {ev.typeLabel || style.label}
        </p>
        <p className="text-dark-500 truncate" title={ev.courseTitle}>
          {ev.courseTitle}
        </p>
        <div className="flex flex-wrap gap-1.5 mt-2">
          {joinable && (
            <a href={ev.meetingUrl} target="_blank" rel="noopener noreferrer" className="px-2 py-1 rounded bg-primary-600 text-white font-bold">
              Join
            </a>
          )}
          {ev.kind === 'release' && ev.status === 'released' && (
            <Link to={`/course/${ev.courseId}/learn?lesson=${ev.lessonId}`} className="px-2 py-1 rounded bg-emerald-600 text-white font-bold">
              Watch
            </Link>
          )}
          {canSchedule && ev.kind === 'session' && ['scheduled'].includes(ev.status) && (
            <>
              <button type="button" onClick={() => reschedule(ev)} className="px-2 py-1 rounded border border-surface-border bg-white font-semibold">
                Reschedule
              </button>
              <button type="button" onClick={() => cancel(ev)} className="px-2 py-1 rounded text-rose-700 font-semibold">
                Cancel
              </button>
            </>
          )}
        </div>
      </div>
    );
  };

  const today = new Date(now);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-5 border-b border-surface-border">
        <div>
          <span className="text-xs font-bold uppercase tracking-wider text-primary-700 bg-primary-50 px-2.5 py-1 rounded">
            Lecture schedule
          </span>
          <h1 className="font-display text-3xl font-semibold text-dark-900 mt-2 flex items-center gap-2">
            <HiOutlineCalendar className="w-7 h-7 text-primary-600" />
            {canSchedule ? 'Lecture Scheduler' : 'My Lecture Calendar'}
          </h1>
          <p className="text-xs text-dark-500 mt-1">
            Live classes, video premieres, office hours and scheduled lecture releases. Reminders arrive 15 minutes before each session.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" className="btn-outline text-xs py-2" onClick={() => downloadFile('/schedule/my.ics', 'smartlearn-schedule.ics')}>
            <HiOutlineDownload className="w-4 h-4" /> Add to calendar (.ics)
          </button>
          {canSchedule && (
            <button type="button" className="btn-primary text-xs py-2" onClick={() => openCreate(null)} disabled={courses.length === 0}>
              <HiOutlinePlus className="w-4 h-4" /> Schedule session
            </button>
          )}
        </div>
      </div>

      {upcoming && (
        <div className="rounded-2xl border border-primary-200 bg-primary-50/60 p-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-primary-700">Next up</p>
            <p className="font-bold text-dark-900">
              {upcoming.title} <span className="font-normal text-dark-600">· {upcoming.courseTitle}</span>
            </p>
            <p className="text-xs text-dark-600">
              {new Date(upcoming.startAt).toLocaleString([], { weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' })} ·{' '}
              {upcoming.durationMinutes} min
            </p>
          </div>
          {upcoming.meetingUrl && (
            <a href={upcoming.meetingUrl} target="_blank" rel="noopener noreferrer" className="btn-primary text-xs">
              Open meeting link
            </a>
          )}
        </div>
      )}

      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <button type="button" className="btn-outline text-xs py-1.5 px-2.5" onClick={() => setWeekStart(new Date(weekStart.getTime() - 7 * DAY))} aria-label="Previous week">
            <HiOutlineChevronLeft className="w-4 h-4" />
          </button>
          <button type="button" className="btn-outline text-xs py-1.5" onClick={() => setWeekStart(startOfWeek(new Date()))}>
            This week
          </button>
          <button type="button" className="btn-outline text-xs py-1.5 px-2.5" onClick={() => setWeekStart(new Date(weekStart.getTime() + 7 * DAY))} aria-label="Next week">
            <HiOutlineChevronRight className="w-4 h-4" />
          </button>
        </div>
        <p className="text-sm font-bold text-dark-800">
          {weekStart.toLocaleDateString([], { day: 'numeric', month: 'short' })} –{' '}
          {new Date(weekEnd.getTime() - DAY).toLocaleDateString([], { day: 'numeric', month: 'short', year: 'numeric' })}
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-7 gap-3">
        {days.map((day) => {
          const list = events.filter((e) => sameDay(new Date(e.startAt), day));
          const isToday = sameDay(day, today);
          return (
            <div key={day.toISOString()} className={`rounded-xl border min-h-[140px] flex flex-col ${isToday ? 'border-primary-400 bg-white shadow-sm' : 'border-surface-border bg-white'}`}>
              <div className={`px-3 py-2 border-b text-xs font-bold flex items-center justify-between ${isToday ? 'border-primary-200 text-primary-800' : 'border-surface-border text-dark-700'}`}>
                <span>{day.toLocaleDateString([], { weekday: 'short' })}</span>
                <span className={`w-6 h-6 rounded-full flex items-center justify-center ${isToday ? 'bg-primary-600 text-white' : ''}`}>{day.getDate()}</span>
              </div>
              <div className="p-2 space-y-2 flex-1">
                {list.map((ev) => (
                  <EventCard key={ev._id} ev={ev} />
                ))}
                {!loading && list.length === 0 && canSchedule && day.getTime() + DAY > now && (
                  <button type="button" onClick={() => openCreate(day)} className="w-full text-[11px] text-dark-400 hover:text-primary-700 py-2">
                    + add
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>
      {!loading && events.length === 0 && (
        <p className="text-center text-sm text-dark-500">Nothing scheduled this week.</p>
      )}

      <div className="flex flex-wrap gap-3 text-[11px] text-dark-600">
        {Object.entries(TYPE_STYLE).map(([k, v]) => (
          <span key={k} className={`px-2 py-1 rounded border-l-4 border border-surface-border ${v.cls}`}>
            {v.label}
          </span>
        ))}
      </div>

      <Modal isOpen={open} onClose={() => setOpen(false)} title="Schedule a lecture session" maxWidth="max-w-xl">
        <form onSubmit={submit} className="space-y-3">
          <label className="block">
            <span className="text-xs font-bold text-dark-700 uppercase">Course</span>
            <select required className="input-field text-sm mt-1" value={form.courseId} onChange={(e) => setForm({ ...form, courseId: e.target.value })}>
              {courses.map((c) => (
                <option key={c._id} value={c._id}>
                  {c.title}
                </option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className="text-xs font-bold text-dark-700 uppercase">Title</span>
            <input required minLength={3} className="input-field text-sm mt-1" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="Week 3 · Backpropagation live Q&A" />
          </label>
          <div className="grid grid-cols-2 gap-3">
            <label className="block">
              <span className="text-xs font-bold text-dark-700 uppercase">Type</span>
              <select className="input-field text-sm mt-1" value={form.sessionType} onChange={(e) => setForm({ ...form, sessionType: e.target.value })}>
                <option value="live">Live class</option>
                <option value="premiere">Video premiere</option>
                <option value="office_hours">Office hours</option>
              </select>
            </label>
            <label className="block">
              <span className="text-xs font-bold text-dark-700 uppercase">Duration (min)</span>
              <input type="number" min={10} max={480} required className="input-field text-sm mt-1" value={form.durationMinutes} onChange={(e) => setForm({ ...form, durationMinutes: e.target.value })} />
            </label>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <label className="block">
              <span className="text-xs font-bold text-dark-700 uppercase">Starts</span>
              <input type="datetime-local" required className="input-field text-sm mt-1" value={form.startAt} onChange={(e) => setForm({ ...form, startAt: e.target.value })} />
            </label>
            <label className="block">
              <span className="text-xs font-bold text-dark-700 uppercase">Repeat weekly</span>
              <select className="input-field text-sm mt-1" value={form.repeatWeeks} onChange={(e) => setForm({ ...form, repeatWeeks: e.target.value })}>
                {[1, 2, 4, 6, 8, 10, 12, 14, 16].map((n) => (
                  <option key={n} value={n}>
                    {n === 1 ? 'Does not repeat' : `${n} weeks`}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <label className="block">
            <span className="text-xs font-bold text-dark-700 uppercase">
              Meeting link {form.sessionType === 'live' ? '(required for live classes)' : '(optional)'}
            </span>
            <input
              type="url"
              required={form.sessionType === 'live'}
              className="input-field text-sm mt-1"
              value={form.meetingUrl}
              onChange={(e) => setForm({ ...form, meetingUrl: e.target.value })}
              placeholder="https://meet.google.com/… or Zoom / Teams link"
            />
          </label>
          <label className="block">
            <span className="text-xs font-bold text-dark-700 uppercase">Notes for students</span>
            <textarea rows={2} className="input-field text-sm mt-1" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
          </label>
          <p className="text-[11px] text-dark-500">
            Enrolled students are notified now and reminded 15 minutes before each session. Overlapping sessions for the same instructor are rejected.
          </p>
          <button type="submit" disabled={saving} className="btn-primary w-full">
            {saving ? 'Scheduling…' : 'Schedule'}
          </button>
        </form>
      </Modal>
    </div>
  );
};

export default Schedule;
