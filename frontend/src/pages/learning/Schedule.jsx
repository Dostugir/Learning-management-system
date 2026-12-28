/**
 * ============================================================
 * SmartLearn LMS - Lecture Schedule & Lecturer Scheduler Studio
 * ============================================================
 * Full week calendar + agenda list for live classes, video premieres,
 * office hours, and scheduled lecture releases.
 *
 * Lecturers / admins can create & edit sessions with full fields:
 * delivery platform, meeting link & passcode, room location, timezone,
 * reminder lead time, linked syllabus lesson, agenda/topics, materials URL,
 * mandatory flag, max attendees, weekly repeat series, and post-lecture
 * recording attachment (URL or LMS lesson).
 */
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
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
  HiOutlinePencilAlt,
  HiOutlineDuplicate,
  HiOutlineLocationMarker,
  HiOutlineLink,
  HiOutlineDocumentText,
  HiOutlineClipboardCopy,
  HiOutlineViewGrid,
  HiOutlineViewList,
  HiOutlinePlay,
} from 'react-icons/hi';
import API from '../../api/axios';
import AIWriterButton from '../../components/common/AIWriterButton';
import { useAuth } from '../../context/AuthContext';
import Modal from '../../components/common/Modal';
import { downloadFile } from '../../utils/helpers';
import { useLiveEvent } from '../../utils/socket';

const DAY = 86400000;

const TYPE_STYLE = {
  live: { label: 'Live class', cls: 'border-l-primary-600 bg-primary-50/70', icon: HiOutlineVideoCamera },
  premiere: { label: 'Video premiere', cls: 'border-l-violet-600 bg-violet-50/70', icon: HiOutlineFilm },
  office_hours: { label: 'Office hours', cls: 'border-l-amber-500 bg-amber-50/70', icon: HiOutlineUserGroup },
  release: { label: 'Lecture release', cls: 'border-l-emerald-600 bg-emerald-50/70', icon: HiOutlineLockOpen },
};

const PLATFORM_OPTIONS = [
  { value: 'zoom', label: 'Zoom' },
  { value: 'google_meet', label: 'Google Meet' },
  { value: 'teams', label: 'Microsoft Teams' },
  { value: 'jitsi', label: 'Jitsi Meet' },
  { value: 'in_person', label: 'In-Person Classroom' },
  { value: 'other', label: 'Other' },
];

const PLATFORM_LABEL = Object.fromEntries(PLATFORM_OPTIONS.map((p) => [p.value, p.label]));

const TIMEZONE_OPTIONS = [
  'Asia/Dhaka',
  'UTC',
  'America/New_York',
  'America/Los_Angeles',
  'Europe/London',
  'Asia/Kolkata',
  'Asia/Singapore',
];

const REMINDER_OPTIONS = [
  { value: 10, label: '10 minutes before' },
  { value: 15, label: '15 minutes before' },
  { value: 30, label: '30 minutes before' },
  { value: 60, label: '1 hour before' },
  { value: 120, label: '2 hours before' },
];

const startOfWeek = (d) => {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  const diff = (x.getDay() + 6) % 7; // Monday-first
  return new Date(x.getTime() - diff * DAY);
};
const sameDay = (a, b) =>
  a.getFullYear() === b.getFullYear() &&
  a.getMonth() === b.getMonth() &&
  a.getDate() === b.getDate();
const timeOf = (d) => new Date(d).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
const toLocalInput = (d) => {
  const x = new Date(d);
  const p = (n) => String(n).padStart(2, '0');
  return `${x.getFullYear()}-${p(x.getMonth() + 1)}-${p(x.getDate())}T${p(x.getHours())}:${p(x.getMinutes())}`;
};

const EMPTY_FORM = {
  courseId: '',
  title: '',
  sessionType: 'live',
  platform: 'zoom',
  startAt: '',
  durationMinutes: 60,
  timezone: 'Asia/Dhaka',
  reminderMinutes: 15,
  repeatWeeks: 1,
  meetingUrl: '',
  meetingPasscode: '',
  roomLocation: '',
  lessonId: '',
  recordingLesson: '',
  recordingUrl: '',
  materialsUrl: '',
  agendaTopics: '',
  description: '',
  isMandatory: false,
  maxAttendees: 0,
};

const Schedule = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialCourseParam = searchParams.get('course') || '';

  const { isInstructor, isAdmin } = useAuth();
  const canSchedule = isInstructor || isAdmin;

  const [viewMode, setViewMode] = useState('week'); // 'week' | 'agenda'
  const [courseFilter, setCourseFilter] = useState(initialCourseParam);
  const [weekStart, setWeekStart] = useState(() => startOfWeek(new Date()));
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [courses, setCourses] = useState([]);
  const [courseLessons, setCourseLessons] = useState([]);
  const [loadingLessons, setLoadingLessons] = useState(false);

  const [open, setOpen] = useState(false);
  const [editingSession, setEditingSession] = useState(null); // null = create, object = edit
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [now, setNow] = useState(Date.now());

  const weekEnd = useMemo(() => new Date(weekStart.getTime() + 7 * DAY), [weekStart]);
  const days = useMemo(
    () => Array.from({ length: 7 }, (_, i) => new Date(weekStart.getTime() + i * DAY)),
    [weekStart]
  );

  // Sync URL query param when filter changes
  const handleCourseFilterChange = (val) => {
    setCourseFilter(val);
    const next = new URLSearchParams(searchParams);
    if (val) next.set('course', val);
    else next.delete('course');
    setSearchParams(next, { replace: true });
  };

  const load = useCallback(async () => {
    try {
      setLoading(true);
      const fromDate =
        viewMode === 'agenda' ? new Date(Date.now() - 30 * DAY) : weekStart;
      const toDate =
        viewMode === 'agenda' ? new Date(Date.now() + 60 * DAY) : weekEnd;
      const qs = new URLSearchParams({
        from: fromDate.toISOString(),
        to: toDate.toISOString(),
      });
      if (courseFilter) qs.set('courseId', courseFilter);
      const { data } = await API.get(`/schedule/my?${qs.toString()}`);
      setEvents(data.events || []);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to load the schedule.');
    } finally {
      setLoading(false);
    }
  }, [viewMode, weekStart, weekEnd, courseFilter]);

  useEffect(() => {
    load();
  }, [load]);

  useLiveEvent(true, 'schedule:changed', load);

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 30000);
    return () => clearInterval(t);
  }, []);

  // Load courses for filter (for instructors/admins from management endpoint; for students derived or enrolled)
  useEffect(() => {
    if (canSchedule) {
      const path = isAdmin ? '/admin/courses' : '/courses/instructor/my-courses';
      API.get(path)
        .then(({ data }) => setCourses(data.courses || []))
        .catch(() => {});
    } else {
      API.get('/enrollments/my-enrollments')
        .then(({ data }) => {
          const enrolledCourses = (data.enrollments || [])
            .filter((e) => e.status !== 'dropped' && e.course)
            .map((e) => e.course);
          setCourses(enrolledCourses);
        })
        .catch(() => {});
    }
  }, [canSchedule, isAdmin]);

  // Fetch syllabus lessons when the selected course inside the modal changes
  useEffect(() => {
    if (!open || !form.courseId) {
      setCourseLessons([]);
      return;
    }
    let cancelled = false;
    setLoadingLessons(true);
    API.get(`/courses/${form.courseId}`)
      .then(({ data }) => {
        if (cancelled) return;
        const modules = data?.course?.modules || [];
        const flat = [];
        modules.forEach((m, mi) => {
          (m.lessons || []).forEach((l) => {
            flat.push({ _id: l._id, title: l.title, moduleTitle: m.title || `Module ${mi + 1}` });
          });
        });
        setCourseLessons(flat);
      })
      .catch(() => {
        if (!cancelled) setCourseLessons([]);
      })
      .finally(() => {
        if (!cancelled) setLoadingLessons(false);
      });
    return () => {
      cancelled = true;
    };
  }, [open, form.courseId]);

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
    setEditingSession(null);
    setForm({
      ...EMPTY_FORM,
      courseId: courseFilter || courses[0]?._id || '',
      startAt: toLocalInput(base),
    });
    setOpen(true);
  };

  const openEdit = (ev) => {
    setEditingSession(ev);
    setForm({
      courseId: ev.courseId || '',
      title: ev.title || '',
      sessionType: ev.sessionType || 'live',
      platform: ev.platform || 'zoom',
      startAt: toLocalInput(ev.startAt),
      durationMinutes: ev.durationMinutes || 60,
      timezone: ev.timezone || 'Asia/Dhaka',
      reminderMinutes: ev.reminderMinutes || 15,
      repeatWeeks: 1,
      meetingUrl: ev.meetingUrl || '',
      meetingPasscode: ev.meetingPasscode || '',
      roomLocation: ev.roomLocation || '',
      lessonId: ev.lessonId || '',
      recordingLesson: ev.recordingLesson || '',
      recordingUrl: ev.recordingUrl || '',
      materialsUrl: ev.materialsUrl || '',
      agendaTopics: ev.agendaTopics || '',
      description: ev.description || '',
      isMandatory: Boolean(ev.isMandatory),
      maxAttendees: ev.maxAttendees || 0,
    });
    setOpen(true);
  };

  const openDuplicate = (ev) => {
    const nextWeek = new Date(new Date(ev.startAt).getTime() + 7 * DAY);
    const futureBase = nextWeek.getTime() > Date.now() ? nextWeek : new Date(Date.now() + DAY);
    setEditingSession(null);
    setForm({
      courseId: ev.courseId || '',
      title: ev.title || '',
      sessionType: ev.sessionType || 'live',
      platform: ev.platform || 'zoom',
      startAt: toLocalInput(futureBase),
      durationMinutes: ev.durationMinutes || 60,
      timezone: ev.timezone || 'Asia/Dhaka',
      reminderMinutes: ev.reminderMinutes || 15,
      repeatWeeks: 1,
      meetingUrl: ev.meetingUrl || '',
      meetingPasscode: ev.meetingPasscode || '',
      roomLocation: ev.roomLocation || '',
      lessonId: ev.lessonId || '',
      recordingLesson: '',
      recordingUrl: '',
      materialsUrl: ev.materialsUrl || '',
      agendaTopics: ev.agendaTopics || '',
      description: ev.description || '',
      isMandatory: Boolean(ev.isMandatory),
      maxAttendees: ev.maxAttendees || 0,
    });
    setOpen(true);
  };

  const isEditingCompleted = editingSession?.status === 'completed';

  const submit = async (e) => {
    e.preventDefault();
    try {
      setSaving(true);
      if (editingSession) {
        const payload = isEditingCompleted
          ? {
              recordingUrl: form.recordingUrl.trim(),
              recordingLesson: form.recordingLesson || null,
              materialsUrl: form.materialsUrl.trim(),
              agendaTopics: form.agendaTopics.trim(),
              description: form.description,
            }
          : {
              title: form.title.trim(),
              sessionType: form.sessionType,
              platform: form.platform,
              startAt: new Date(form.startAt).toISOString(),
              durationMinutes: Number(form.durationMinutes),
              timezone: form.timezone,
              reminderMinutes: Number(form.reminderMinutes),
              meetingUrl: form.meetingUrl.trim(),
              meetingPasscode: form.meetingPasscode.trim(),
              roomLocation: form.roomLocation.trim(),
              lessonId: form.lessonId || null,
              recordingLesson: form.recordingLesson || null,
              recordingUrl: form.recordingUrl.trim(),
              materialsUrl: form.materialsUrl.trim(),
              agendaTopics: form.agendaTopics.trim(),
              description: form.description,
              isMandatory: Boolean(form.isMandatory),
              maxAttendees: Number(form.maxAttendees) || 0,
            };
        const { data } = await API.put(`/schedule/sessions/${editingSession._id}`, payload);
        toast.success(data.message || 'Session updated.');
      } else {
        const { data } = await API.post('/schedule/sessions', {
          courseId: form.courseId,
          title: form.title.trim(),
          sessionType: form.sessionType,
          platform: form.platform,
          startAt: new Date(form.startAt).toISOString(),
          durationMinutes: Number(form.durationMinutes),
          timezone: form.timezone,
          reminderMinutes: Number(form.reminderMinutes),
          repeatWeeks: Number(form.repeatWeeks),
          meetingUrl: form.meetingUrl.trim(),
          meetingPasscode: form.meetingPasscode.trim(),
          roomLocation: form.roomLocation.trim(),
          lessonId: form.lessonId || null,
          materialsUrl: form.materialsUrl.trim(),
          agendaTopics: form.agendaTopics.trim(),
          description: form.description,
          isMandatory: Boolean(form.isMandatory),
          maxAttendees: Number(form.maxAttendees) || 0,
        });
        toast.success(data.message);
        setWeekStart(startOfWeek(new Date(form.startAt)));
      }
      setOpen(false);
      setEditingSession(null);
      load();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Could not save the session.');
    } finally {
      setSaving(false);
    }
  };

  const cancel = async (ev) => {
    const wholeSeries = ev.seriesId
      ? window.confirm('Cancel all remaining sessions in this weekly series? (Cancel = only this one)')
      : false;
    if (
      !wholeSeries &&
      !window.confirm(
        `Cancel "${ev.title}" on ${new Date(ev.startAt).toLocaleString()}? Students will be notified.`
      )
    ) {
      return;
    }
    try {
      const { data } = await API.put(`/schedule/sessions/${ev._id}/cancel`, { wholeSeries });
      toast.success(data.message);
      load();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Cancel failed.');
    }
  };

  const copyPasscode = (code) => {
    navigator.clipboard?.writeText(code);
    toast.success('Passcode copied!');
  };

  const EventCard = ({ ev, compact = true }) => {
    const style = TYPE_STYLE[ev.kind === 'release' ? 'release' : ev.sessionType] || TYPE_STYLE.live;
    const Icon = style.icon;
    const start = new Date(ev.startAt).getTime();
    const end = new Date(ev.endAt).getTime();
    const isLive = ev.kind === 'session' && ev.status !== 'cancelled' && now >= start && now < end;
    const joinable =
      ev.meetingUrl &&
      ev.status !== 'cancelled' &&
      ev.status !== 'completed' &&
      now >= start - 15 * 60000 &&
      now < end;
    const cancelled = ev.status === 'cancelled';
    const completed = ev.status === 'completed';

    return (
      <div
        className={`rounded-xl border border-surface-border border-l-4 ${
          compact ? 'p-2.5 text-xs' : 'p-4 text-xs flex flex-col md:flex-row md:items-start justify-between gap-4'
        } ${style.cls} ${cancelled ? 'opacity-55' : ''}`}
      >
        <div className={compact ? '' : 'space-y-1.5 flex-1 min-w-0'}>
          <div className="flex flex-wrap items-center justify-between gap-1.5">
            <span className="font-mono font-bold text-dark-800">
              {!compact &&
                `${new Date(ev.startAt).toLocaleDateString([], {
                  weekday: 'short',
                  day: 'numeric',
                  month: 'short',
                })} · `}
              {timeOf(ev.startAt)}
              {ev.kind === 'session' && `–${timeOf(ev.endAt)}`}
            </span>
            <div className="flex flex-wrap items-center gap-1">
              {isLive && (
                <span className="px-1.5 py-0.5 rounded bg-rose-600 text-white text-[10px] font-bold animate-pulse">
                  LIVE
                </span>
              )}
              {completed && (
                <span className="px-1.5 py-0.5 rounded bg-slate-200 text-slate-700 text-[10px] font-bold">
                  COMPLETED
                </span>
              )}
              {cancelled && (
                <span className="px-1.5 py-0.5 rounded bg-gray-200 text-gray-700 text-[10px] font-bold">
                  CANCELLED
                </span>
              )}
              {ev.isMandatory && (
                <span className="px-1.5 py-0.5 rounded bg-rose-100 text-rose-800 text-[10px] font-bold">
                  MANDATORY
                </span>
              )}
              {ev.seriesId && !compact && (
                <span className="px-1.5 py-0.5 rounded bg-primary-100 text-primary-800 text-[10px] font-bold">
                  WEEKLY SERIES
                </span>
              )}
            </div>
          </div>

          <p className={`font-bold text-dark-900 ${compact ? 'mt-1 leading-snug' : 'text-sm'} ${cancelled ? 'line-through' : ''}`}>
            {ev.title}
          </p>

          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-dark-600 mt-0.5">
            <span className="inline-flex items-center gap-1">
              <Icon className="w-3.5 h-3.5 shrink-0" />
              {ev.typeLabel || style.label}
            </span>
            {ev.kind === 'session' && ev.platform && (
              <span className="px-1.5 py-0.5 rounded bg-white/80 border border-surface-border text-[10px] font-semibold text-dark-700">
                {PLATFORM_LABEL[ev.platform] || ev.platform}
              </span>
            )}
            {ev.kind === 'session' && ev.maxAttendees > 0 && !compact && (
              <span className="text-[11px] text-dark-500">Cap: {ev.maxAttendees}</span>
            )}
          </div>

          <p className="text-dark-500 truncate" title={ev.courseTitle}>
            {ev.courseTitle}
          </p>

          {ev.roomLocation && (
            <p className="text-[11px] text-dark-700 flex items-center gap-1 mt-0.5">
              <HiOutlineLocationMarker className="w-3.5 h-3.5 text-primary-600 shrink-0" />
              <span className="truncate">{ev.roomLocation}</span>
            </p>
          )}

          {ev.meetingPasscode && !cancelled && (
            <button
              type="button"
              onClick={() => copyPasscode(ev.meetingPasscode)}
              className="mt-1 inline-flex items-center gap-1 text-[10px] font-mono font-semibold text-dark-600 hover:text-primary-700 bg-white/70 border border-surface-border px-1.5 py-0.5 rounded"
              title="Click to copy passcode"
            >
              <HiOutlineClipboardCopy className="w-3 h-3" />
              Code: {ev.meetingPasscode}
            </button>
          )}

          {!compact && ev.agendaTopics && (
            <p className="text-xs text-dark-600 bg-white/70 border border-surface-border rounded-lg p-2 mt-1 whitespace-pre-line">
              {ev.agendaTopics}
            </p>
          )}
        </div>

        <div className={`flex flex-wrap gap-1.5 ${compact ? 'mt-2' : 'shrink-0 md:justify-end'}`}>
          {joinable && (
            <a
              href={ev.meetingUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-primary-600 hover:bg-primary-700 text-white font-bold"
            >
              <HiOutlineLink className="w-3 h-3" />
              Join
            </a>
          )}
          {ev.materialsUrl && !cancelled && (
            <a
              href={ev.materialsUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border border-surface-border bg-white text-dark-700 hover:bg-surface-canvas font-semibold"
            >
              <HiOutlineDocumentText className="w-3 h-3" />
              Materials
            </a>
          )}
          {ev.recordingUrl && (
            <a
              href={ev.recordingUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold"
            >
              <HiOutlinePlay className="w-3 h-3" />
              Replay
            </a>
          )}
          {!ev.recordingUrl && ev.recordingLesson && (
            <Link
              to={`/course/${ev.courseId}/learn?lesson=${ev.recordingLesson}`}
              className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold"
            >
              <HiOutlinePlay className="w-3 h-3" />
              Replay
            </Link>
          )}
          {ev.kind === 'release' && ev.status === 'released' && (
            <Link
              to={`/course/${ev.courseId}/learn?lesson=${ev.lessonId}`}
              className="px-2.5 py-1 rounded-lg bg-emerald-600 text-white font-bold"
            >
              Watch
            </Link>
          )}
          {canSchedule && ev.kind === 'session' && !cancelled && (
            <>
              <button
                type="button"
                onClick={() => openEdit(ev)}
                className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border border-surface-border bg-white hover:bg-surface-canvas font-semibold"
              >
                <HiOutlinePencilAlt className="w-3 h-3" />
                {completed ? 'Recording' : 'Edit'}
              </button>
              <button
                type="button"
                onClick={() => openDuplicate(ev)}
                className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border border-surface-border bg-white hover:bg-surface-canvas font-semibold"
                title="Duplicate +7 days"
              >
                <HiOutlineDuplicate className="w-3 h-3" />
              </button>
              {ev.status === 'scheduled' && (
                <button
                  type="button"
                  onClick={() => cancel(ev)}
                  className="px-2 py-1 rounded-lg text-rose-700 hover:bg-rose-50 font-semibold"
                >
                  Cancel
                </button>
              )}
            </>
          )}
        </div>
      </div>
    );
  };

  const today = new Date(now);
  const timezoneList = useMemo(() => {
    const browserTz = Intl.DateTimeFormat().resolvedOptions().timeZone;
    return Array.from(new Set([browserTz, ...TIMEZONE_OPTIONS].filter(Boolean)));
  }, []);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-5 border-b border-surface-border">
        <div>
          <span className="text-xs font-bold uppercase tracking-wider text-primary-700 bg-primary-50 px-2.5 py-1 rounded">
            Lecture schedule
          </span>
          <h1 className="font-display text-3xl font-semibold text-dark-900 mt-2 flex items-center gap-2">
            <HiOutlineCalendar className="w-7 h-7 text-primary-600" />
            {canSchedule ? 'Lecture Scheduler Studio' : 'My Lecture Calendar'}
          </h1>
          <p className="text-xs text-dark-500 mt-1">
            Plan live classes, video premieres, office hours, in-person rooms, and drip lecture releases with automatic student reminders.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            className="btn-outline text-xs py-2"
            onClick={() => downloadFile('/schedule/my.ics', 'smartlearn-schedule.ics')}
          >
            <HiOutlineDownload className="w-4 h-4" /> Export (.ics)
          </button>
          {canSchedule && (
            <button
              type="button"
              className="btn-primary text-xs py-2"
              onClick={() => openCreate(null)}
              disabled={courses.length === 0}
            >
              <HiOutlinePlus className="w-4 h-4" /> Schedule Lecture
            </button>
          )}
        </div>
      </div>

      {/* Empty courses notice for lecturers */}
      {canSchedule && courses.length === 0 && (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 flex flex-wrap items-center justify-between gap-3 text-xs text-amber-900">
          <div>
            <p className="font-bold text-sm">Create a course before scheduling lectures</p>
            <p className="mt-0.5">
              Every live class, premiere, or office hours session must be linked to one of your courses.
            </p>
          </div>
          <Link to="/create-course" className="btn-accent text-xs py-2">
            + Create Your First Course
          </Link>
        </div>
      )}

      {/* Next Up Banner */}
      {upcoming && (
        <div className="rounded-2xl border border-primary-200 bg-primary-50/60 p-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-primary-700">
              Next up {upcoming.isMandatory ? '· Mandatory' : ''}
            </p>
            <p className="font-bold text-dark-900">
              {upcoming.title} <span className="font-normal text-dark-600">· {upcoming.courseTitle}</span>
            </p>
            <p className="text-xs text-dark-600">
              {new Date(upcoming.startAt).toLocaleString([], {
                weekday: 'long',
                day: 'numeric',
                month: 'long',
                hour: '2-digit',
                minute: '2-digit',
              })}{' '}
              · {upcoming.durationMinutes} min · {PLATFORM_LABEL[upcoming.platform] || upcoming.platform || 'Live'}
              {upcoming.roomLocation ? ` · ${upcoming.roomLocation}` : ''}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {upcoming.meetingUrl && (
              <a
                href={upcoming.meetingUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="btn-primary text-xs py-2"
              >
                Open meeting link
              </a>
            )}
            {canSchedule && (
              <button
                type="button"
                onClick={() => openEdit(upcoming)}
                className="btn-outline text-xs py-2"
              >
                Edit details
              </button>
            )}
          </div>
        </div>
      )}

      {/* Filter & View Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-white rounded-xl border border-surface-border p-3 shadow-sm">
        <div className="flex flex-wrap items-center gap-2">
          <select
            className="input-field text-xs py-1.5 w-auto min-w-[200px]"
            value={courseFilter}
            onChange={(e) => handleCourseFilterChange(e.target.value)}
            aria-label="Filter by course"
          >
            <option value="">All Courses ({courses.length})</option>
            {courses.map((c) => (
              <option key={c._id} value={c._id}>
                {c.title}
              </option>
            ))}
          </select>

          {viewMode === 'week' && (
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                className="btn-outline text-xs py-1.5 px-2.5"
                onClick={() => setWeekStart(new Date(weekStart.getTime() - 7 * DAY))}
                aria-label="Previous week"
              >
                <HiOutlineChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                className="btn-outline text-xs py-1.5"
                onClick={() => setWeekStart(startOfWeek(new Date()))}
              >
                This week
              </button>
              <button
                type="button"
                className="btn-outline text-xs py-1.5 px-2.5"
                onClick={() => setWeekStart(new Date(weekStart.getTime() + 7 * DAY))}
                aria-label="Next week"
              >
                <HiOutlineChevronRight className="w-4 h-4" />
              </button>
              <span className="text-xs font-bold text-dark-800 ml-1">
                {weekStart.toLocaleDateString([], { day: 'numeric', month: 'short' })} –{' '}
                {new Date(weekEnd.getTime() - DAY).toLocaleDateString([], {
                  day: 'numeric',
                  month: 'short',
                  year: 'numeric',
                })}
              </span>
            </div>
          )}
        </div>

        <div className="inline-flex rounded-lg border border-surface-border bg-surface-canvas p-0.5">
          <button
            type="button"
            onClick={() => setViewMode('week')}
            className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-md text-xs font-semibold transition ${
              viewMode === 'week' ? 'bg-white text-primary-700 shadow-sm' : 'text-dark-600'
            }`}
          >
            <HiOutlineViewGrid className="w-3.5 h-3.5" />
            Week Grid
          </button>
          <button
            type="button"
            onClick={() => setViewMode('agenda')}
            className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-md text-xs font-semibold transition ${
              viewMode === 'agenda' ? 'bg-white text-primary-700 shadow-sm' : 'text-dark-600'
            }`}
          >
            <HiOutlineViewList className="w-3.5 h-3.5" />
            Agenda List
          </button>
        </div>
      </div>

      {/* Calendar Week Grid OR Agenda List */}
      {viewMode === 'week' ? (
        <div className="grid grid-cols-1 md:grid-cols-7 gap-3">
          {days.map((day) => {
            const list = events.filter((e) => sameDay(new Date(e.startAt), day));
            const isToday = sameDay(day, today);
            return (
              <div
                key={day.toISOString()}
                className={`rounded-xl border min-h-[160px] flex flex-col ${
                  isToday
                    ? 'border-primary-400 bg-white shadow-sm'
                    : 'border-surface-border bg-white'
                }`}
              >
                <div
                  className={`px-3 py-2 border-b text-xs font-bold flex items-center justify-between ${
                    isToday
                      ? 'border-primary-200 text-primary-800'
                      : 'border-surface-border text-dark-700'
                  }`}
                >
                  <span>{day.toLocaleDateString([], { weekday: 'short' })}</span>
                  <span
                    className={`w-6 h-6 rounded-full flex items-center justify-center ${
                      isToday ? 'bg-primary-600 text-white' : ''
                    }`}
                  >
                    {day.getDate()}
                  </span>
                </div>
                <div className="p-2 space-y-2 flex-1">
                  {list.map((ev) => (
                    <EventCard key={ev._id} ev={ev} compact />
                  ))}
                  {!loading && list.length === 0 && canSchedule && courses.length > 0 && day.getTime() + DAY > now && (
                    <button
                      type="button"
                      onClick={() => openCreate(day)}
                      className="w-full text-[11px] text-dark-400 hover:text-primary-700 py-3 rounded-lg border border-dashed border-transparent hover:border-primary-300 transition"
                    >
                      + add session
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="space-y-3">
          <p className="text-xs text-dark-500">
            Showing sessions and lecture releases from the past 30 days through the next 60 days.
          </p>
          {events.map((ev) => (
            <EventCard key={ev._id} ev={ev} compact={false} />
          ))}
        </div>
      )}

      {!loading && events.length === 0 && (
        <div className="rounded-2xl border border-dashed border-surface-border bg-white p-10 text-center space-y-2">
          <HiOutlineCalendar className="w-8 h-8 text-dark-300 mx-auto" />
          <p className="text-sm font-semibold text-dark-700">
            {viewMode === 'week' ? 'Nothing scheduled this week.' : 'No sessions found in this window.'}
          </p>
          {canSchedule && courses.length > 0 && (
            <button type="button" onClick={() => openCreate(null)} className="btn-primary text-xs mt-2">
              <HiOutlinePlus className="w-4 h-4" /> Schedule Your First Session
            </button>
          )}
        </div>
      )}

      <div className="flex flex-wrap gap-3 text-[11px] text-dark-600">
        {Object.entries(TYPE_STYLE).map(([k, v]) => (
          <span key={k} className={`px-2 py-1 rounded border-l-4 border border-surface-border ${v.cls}`}>
            {v.label}
          </span>
        ))}
      </div>

      {/* Create / Edit Lecture Session Modal */}
      <Modal
        isOpen={open}
        onClose={() => {
          setOpen(false);
          setEditingSession(null);
        }}
        title={
          isEditingCompleted
            ? 'Attach Recording & Materials'
            : editingSession
            ? 'Edit / Reschedule Lecture Session'
            : 'Schedule a Lecture Session'
        }
        maxWidth="max-w-2xl"
      >
        <form onSubmit={submit} className="space-y-4">
          {!isEditingCompleted && (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="block sm:col-span-2">
                  <span className="text-xs font-bold text-dark-700 uppercase">Course *</span>
                  <select
                    required
                    disabled={Boolean(editingSession)}
                    className="input-field text-sm mt-1"
                    value={form.courseId}
                    onChange={(e) => setForm({ ...form, courseId: e.target.value, lessonId: '', recordingLesson: '' })}
                  >
                    <option value="" disabled>Select course...</option>
                    {courses.map((c) => (
                      <option key={c._id} value={c._id}>
                        {c.title}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="block sm:col-span-2">
                  <span className="text-xs font-bold text-dark-700 uppercase">Session Title *</span>
                  <input
                    required
                    minLength={3}
                    className="input-field text-sm mt-1"
                    value={form.title}
                    onChange={(e) => setForm({ ...form, title: e.target.value })}
                    placeholder="Week 3 · Neural Networks Live Q&A"
                  />
                </label>

                <label className="block">
                  <span className="text-xs font-bold text-dark-700 uppercase">Session Type</span>
                  <select
                    className="input-field text-sm mt-1"
                    value={form.sessionType}
                    onChange={(e) => setForm({ ...form, sessionType: e.target.value })}
                  >
                    <option value="live">Live class</option>
                    <option value="premiere">Video premiere</option>
                    <option value="office_hours">Office hours</option>
                  </select>
                </label>

                <label className="block">
                  <span className="text-xs font-bold text-dark-700 uppercase">Delivery Platform</span>
                  <select
                    className="input-field text-sm mt-1"
                    value={form.platform}
                    onChange={(e) => setForm({ ...form, platform: e.target.value })}
                  >
                    {PLATFORM_OPTIONS.map((p) => (
                      <option key={p.value} value={p.value}>
                        {p.label}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <label className="block sm:col-span-2">
                  <span className="text-xs font-bold text-dark-700 uppercase">Start Date &amp; Time *</span>
                  <input
                    type="datetime-local"
                    required
                    className="input-field text-sm mt-1"
                    value={form.startAt}
                    onChange={(e) => setForm({ ...form, startAt: e.target.value })}
                  />
                </label>
                <label className="block">
                  <span className="text-xs font-bold text-dark-700 uppercase">Duration (min)</span>
                  <input
                    type="number"
                    min={10}
                    max={480}
                    required
                    className="input-field text-sm mt-1"
                    value={form.durationMinutes}
                    onChange={(e) => setForm({ ...form, durationMinutes: e.target.value })}
                  />
                </label>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <label className="block">
                  <span className="text-xs font-bold text-dark-700 uppercase">Timezone</span>
                  <select
                    className="input-field text-sm mt-1"
                    value={form.timezone}
                    onChange={(e) => setForm({ ...form, timezone: e.target.value })}
                  >
                    {timezoneList.map((tz) => (
                      <option key={tz} value={tz}>
                        {tz}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="block">
                  <span className="text-xs font-bold text-dark-700 uppercase">Reminder Lead Time</span>
                  <select
                    className="input-field text-sm mt-1"
                    value={form.reminderMinutes}
                    onChange={(e) => setForm({ ...form, reminderMinutes: Number(e.target.value) })}
                  >
                    {REMINDER_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </label>

                {!editingSession ? (
                  <label className="block">
                    <span className="text-xs font-bold text-dark-700 uppercase">Repeat Weekly</span>
                    <select
                      className="input-field text-sm mt-1"
                      value={form.repeatWeeks}
                      onChange={(e) => setForm({ ...form, repeatWeeks: Number(e.target.value) })}
                    >
                      {[1, 2, 4, 6, 8, 10, 12, 14, 16].map((n) => (
                        <option key={n} value={n}>
                          {n === 1 ? 'Does not repeat' : `${n} weeks`}
                        </option>
                      ))}
                    </select>
                  </label>
                ) : (
                  <label className="block">
                    <span className="text-xs font-bold text-dark-700 uppercase">Max Attendees</span>
                    <input
                      type="number"
                      min={0}
                      max={5000}
                      className="input-field text-sm mt-1"
                      value={form.maxAttendees}
                      onChange={(e) => setForm({ ...form, maxAttendees: e.target.value })}
                      placeholder="0 = Unlimited"
                    />
                  </label>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="block sm:col-span-2">
                  <span className="text-xs font-bold text-dark-700 uppercase">
                    Meeting Link{' '}
                    {form.sessionType === 'live' && form.platform !== 'in_person'
                      ? '(required for online live class)'
                      : '(optional)'}
                  </span>
                  <input
                    type="url"
                    required={form.sessionType === 'live' && form.platform !== 'in_person'}
                    className="input-field text-sm mt-1"
                    value={form.meetingUrl}
                    onChange={(e) => setForm({ ...form, meetingUrl: e.target.value })}
                    placeholder="https://zoom.us/j/... or https://meet.google.com/..."
                  />
                </label>

                <label className="block">
                  <span className="text-xs font-bold text-dark-700 uppercase">Meeting Passcode</span>
                  <input
                    type="text"
                    maxLength={80}
                    className="input-field text-sm mt-1 font-mono"
                    value={form.meetingPasscode}
                    onChange={(e) => setForm({ ...form, meetingPasscode: e.target.value })}
                    placeholder="Optional passcode"
                  />
                </label>

                <label className="block">
                  <span className="text-xs font-bold text-dark-700 uppercase">
                    Room / Hall Location {form.platform === 'in_person' ? '*' : '(optional)'}
                  </span>
                  <input
                    type="text"
                    maxLength={160}
                    required={form.platform === 'in_person'}
                    className="input-field text-sm mt-1"
                    value={form.roomLocation}
                    onChange={(e) => setForm({ ...form, roomLocation: e.target.value })}
                    placeholder="e.g. Room 402, Science Building"
                  />
                </label>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="block">
                  <span className="text-xs font-bold text-dark-700 uppercase">
                    Linked Syllabus Lesson
                  </span>
                  <select
                    className="input-field text-sm mt-1"
                    value={form.lessonId}
                    disabled={loadingLessons}
                    onChange={(e) => setForm({ ...form, lessonId: e.target.value })}
                  >
                    <option value="">{loadingLessons ? 'Loading lessons...' : 'None (standalone session)'}</option>
                    {courseLessons.map((l) => (
                      <option key={l._id} value={l._id}>
                        {l.moduleTitle} — {l.title}
                      </option>
                    ))}
                  </select>
                </label>

                {!editingSession && (
                  <label className="block">
                    <span className="text-xs font-bold text-dark-700 uppercase">
                      Max Attendees (0 = unlimited)
                    </span>
                    <input
                      type="number"
                      min={0}
                      max={5000}
                      className="input-field text-sm mt-1"
                      value={form.maxAttendees}
                      onChange={(e) => setForm({ ...form, maxAttendees: e.target.value })}
                    />
                  </label>
                )}
              </div>

              <label className="flex items-center gap-2 text-xs font-semibold text-dark-800 cursor-pointer">
                <input
                  type="checkbox"
                  checked={Boolean(form.isMandatory)}
                  onChange={(e) => setForm({ ...form, isMandatory: e.target.checked })}
                  className="rounded border-surface-border text-primary-600 focus:ring-primary-500"
                />
                <span>Mark as mandatory / attendance-tracked session</span>
              </label>
            </>
          )}

          {/* Post-lecture recording & shared materials */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-surface-border">
            <label className="block sm:col-span-2">
              <span className="text-xs font-bold text-dark-700 uppercase">
                Pre-Reading / Slides / Materials URL
              </span>
              <input
                type="url"
                className="input-field text-sm mt-1"
                value={form.materialsUrl}
                onChange={(e) => setForm({ ...form, materialsUrl: e.target.value })}
                placeholder="https://drive.google.com/... or slide deck URL"
              />
            </label>

            {editingSession && (
              <>
                <label className="block">
                  <span className="text-xs font-bold text-dark-700 uppercase">
                    Recording Replay URL
                  </span>
                  <input
                    type="url"
                    className="input-field text-sm mt-1"
                    value={form.recordingUrl}
                    onChange={(e) => setForm({ ...form, recordingUrl: e.target.value })}
                    placeholder="https://..."
                  />
                </label>

                <label className="block">
                  <span className="text-xs font-bold text-dark-700 uppercase">
                    Link Recording to LMS Lesson
                  </span>
                  <select
                    className="input-field text-sm mt-1"
                    value={form.recordingLesson}
                    disabled={loadingLessons}
                    onChange={(e) => setForm({ ...form, recordingLesson: e.target.value })}
                  >
                    <option value="">None</option>
                    {courseLessons.map((l) => (
                      <option key={l._id} value={l._id}>
                        {l.moduleTitle} — {l.title}
                      </option>
                    ))}
                  </select>
                </label>
              </>
            )}
          </div>

          <label className="block">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-dark-700 uppercase">Agenda / Topics Covered</span>
              <AIWriterButton
                size="xs"
                value={form.agendaTopics}
                onChange={(text) => setForm({ ...form, agendaTopics: text })}
                fieldType="lecture_agenda"
                fieldLabel="Lecture Agenda"
                context={{
                  title: form.title,
                  sessionType: form.sessionType,
                  durationMinutes: form.durationMinutes,
                }}
              />
            </div>
            <textarea
              rows={2}
              className="input-field text-sm mt-1"
              value={form.agendaTopics}
              onChange={(e) => setForm({ ...form, agendaTopics: e.target.value })}
              placeholder="1. Recap of gradient descent&#10;2. Live coding lab&#10;3. Student Q&A"
            />
          </label>

          <label className="block">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-dark-700 uppercase">Notes for Students</span>
              <AIWriterButton
                size="xs"
                value={form.description}
                onChange={(text) => setForm({ ...form, description: text })}
                fieldType="lecture_notes"
                fieldLabel="Session Notes"
                context={{
                  title: form.title,
                  sessionType: form.sessionType,
                  platform: form.platform,
                }}
              />
            </div>
            <textarea
              rows={2}
              className="input-field text-sm mt-1"
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              placeholder="Any prep instructions or reminders..."
            />
          </label>

          <p className="text-[11px] text-dark-500">
            Enrolled students are notified automatically on schedule/reschedule and reminded before start time. Overlapping sessions for the same lecturer are blocked.
          </p>

          <button type="submit" disabled={saving} className="btn-primary w-full">
            {saving
              ? 'Saving...'
              : isEditingCompleted
              ? 'Save Recording & Notes'
              : editingSession
              ? 'Save Changes'
              : 'Schedule Lecture'}
          </button>
        </form>
      </Modal>
    </div>
  );
};

export default Schedule;
