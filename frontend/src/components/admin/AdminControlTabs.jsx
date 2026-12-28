/**
 * ============================================================
 * SmartLearn LMS - Admin Control Centre (v2 tabs)
 * ============================================================
 * Operations overview, instructor payouts, audit trail, AI usage,
 * security & video-protection telemetry, announcements, reports
 * and advanced platform settings.
 */

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from 'recharts';
import API from '../../api/axios';
import AIWriterButton from '../common/AIWriterButton';
import { downloadFile } from '../../utils/helpers';

/* ------------------------------------------------------------ helpers */
const money = (n) => `$${Number(n || 0).toFixed(2)}`;
const when = (d) =>
  d
    ? new Date(d).toLocaleString('en-GB', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })
    : '—';
const errMsg = (err, fallback) => err?.response?.data?.message || fallback;

const Card = ({ title, subtitle, actions, children }) => (
  <div className="bg-white rounded-2xl border border-surface-border shadow-card overflow-hidden">
    {(title || actions) && (
      <div className="px-6 py-4 border-b border-surface-border flex flex-wrap items-center justify-between gap-3">
        <div>
          {title && <h2 className="text-lg font-bold text-dark-900">{title}</h2>}
          {subtitle && <p className="text-xs text-dark-500 mt-0.5">{subtitle}</p>}
        </div>
        {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
      </div>
    )}
    <div className="p-6">{children}</div>
  </div>
);

const Metric = ({ label, value, tone = 'slate', hint }) => {
  const tones = {
    slate: 'bg-surface-canvas text-dark-900',
    amber: 'bg-amber-50 text-amber-900',
    rose: 'bg-rose-50 text-rose-900',
    emerald: 'bg-emerald-50 text-emerald-900',
    blue: 'bg-primary-50 text-primary-900',
  };
  return (
    <div className={`rounded-xl p-4 border border-surface-border ${tones[tone]}`}>
      <p className="text-[11px] font-bold uppercase tracking-wider opacity-70">{label}</p>
      <p className="text-2xl font-mono font-extrabold mt-1">{value}</p>
      {hint && <p className="text-[11px] opacity-70 mt-0.5">{hint}</p>}
    </div>
  );
};

const StatusPill = ({ value }) => {
  const map = {
    requested: 'bg-amber-100 text-amber-800',
    approved: 'bg-primary-100 text-primary-800',
    paid: 'bg-emerald-100 text-emerald-800',
    rejected: 'bg-rose-100 text-rose-800',
    new: 'bg-amber-100 text-amber-800',
    contacted: 'bg-primary-100 text-primary-800',
    archived: 'bg-gray-100 text-gray-700',
  };
  return (
    <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${map[value] || 'bg-gray-100 text-gray-700'}`}>
      {String(value).replace(/_/g, ' ')}
    </span>
  );
};

const Empty = ({ text }) => <p className="text-xs text-dark-500 text-center py-8">{text}</p>;

/* ------------------------------------------------------------ Operations */
export const OperationsTab = ({ onJump }) => {
  const [data, setData] = useState(null);
  const load = useCallback(async () => {
    try {
      const { data: d } = await API.get('/admin/operations');
      setData(d);
    } catch (err) {
      toast.error(errMsg(err, 'Failed to load operations overview.'));
    }
  }, []);
  useEffect(() => {
    load();
  }, [load]);

  const unlock = async (id) => {
    try {
      const { data: d } = await API.put(`/admin/users/${id}/unlock`);
      toast.success(d.message);
      load();
    } catch (err) {
      toast.error(errMsg(err, 'Unlock failed.'));
    }
  };

  if (!data) return <Empty text="Loading operations overview…" />;
  const p = data.pending;
  const queue = [
    { label: 'Courses awaiting approval', value: p.pendingCourses, tab: 'courses' },
    { label: 'Payments awaiting acceptance', value: p.pendingOrders, tab: 'payments' },
    { label: 'Withdrawals awaiting admin', value: p.pendingWithdrawals, tab: 'withdrawals' },
    { label: 'Payout requests', value: p.requestedPayouts, tab: 'payouts' },
    { label: 'New enterprise inquiries', value: p.newInquiries, tab: 'overview' },
  ];

  return (
    <div className="space-y-6">
      <Card title="Work queue" subtitle="Everything waiting for an admin decision, in one place.">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          {queue.map((q) => (
            <button
              key={q.label}
              type="button"
              onClick={() => onJump(q.tab)}
              className={`text-left rounded-xl p-4 border transition hover:shadow-sm ${
                q.value > 0 ? 'border-amber-300 bg-amber-50' : 'border-surface-border bg-surface-canvas'
              }`}
            >
              <p className="text-[11px] font-bold uppercase tracking-wider text-dark-500">{q.label}</p>
              <p className="text-2xl font-mono font-extrabold text-dark-900 mt-1">{q.value}</p>
              <p className="text-[11px] text-primary-700 font-bold mt-1">Open →</p>
            </button>
          ))}
        </div>
      </Card>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <Metric label="Upcoming lecture sessions" value={data.activity.upcomingSessions} tone="blue" />
        <Metric label="AI calls · last 7 days" value={data.activity.aiCallsLast7Days} tone="slate" />
        <Metric
          label="Capture attempts · 7 days"
          value={data.security.captureEventsLast7Days}
          tone={data.security.captureEventsLast7Days ? 'amber' : 'emerald'}
          hint="PrintScreen / capture shortcuts in the player"
        />
        <Metric
          label="Account-sharing flags · 7 days"
          value={data.security.sharingFlagsLast7Days}
          tone={data.security.sharingFlagsLast7Days ? 'rose' : 'emerald'}
          hint="Same account streaming from 3+ networks"
        />
      </div>

      <Card title={`Locked accounts (${data.security.lockedUsers})`} subtitle="Temporarily locked after repeated failed sign-ins.">
        {data.security.lockedAccounts.length === 0 ? (
          <Empty text="No accounts are locked." />
        ) : (
          <div className="divide-y divide-surface-border">
            {data.security.lockedAccounts.map((u) => (
              <div key={u._id} className="py-3 flex items-center justify-between text-sm">
                <div>
                  <p className="font-bold text-dark-900">{u.name}</p>
                  <p className="text-xs text-dark-500 font-mono">{u.email} · until {when(u.lockedUntil)}</p>
                </div>
                <button type="button" className="btn-outline text-xs py-1.5" onClick={() => unlock(u._id)}>
                  Unlock now
                </button>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
};

/* ------------------------------------------------------------ Payouts */
export const PayoutsTab = () => {
  const [status, setStatus] = useState('requested');
  const [data, setData] = useState({ payouts: [], totals: {} });
  const [busy, setBusy] = useState(null);
  const load = useCallback(async () => {
    try {
      const { data: d } = await API.get(`/payouts/admin?status=${status}`);
      setData(d);
    } catch (err) {
      toast.error(errMsg(err, 'Failed to load payouts.'));
    }
  }, [status]);
  useEffect(() => {
    load();
  }, [load]);

  const decide = async (p, decision) => {
    const body = { decision };
    if (decision === 'reject') body.note = window.prompt('Reason shown to the instructor:', '') || '';
    if (decision === 'mark_paid') {
      const ref = window.prompt(`Transfer reference for ${money(p.amount)} via ${p.method} to ${p.accountRef}:`, '');
      if (!ref) return;
      body.payoutReference = ref;
    }
    try {
      setBusy(p._id);
      const { data: d } = await API.put(`/payouts/${p._id}/decision`, body);
      toast.success(d.message);
      load();
    } catch (err) {
      toast.error(errMsg(err, 'Update failed.'));
    } finally {
      setBusy(null);
    }
  };

  return (
    <Card
      title="Instructor payouts"
      subtitle="Instructors request their 80% earnings; approve, then record the bKash / Nagad / bank transfer reference."
      actions={
        <>
          <select value={status} onChange={(e) => setStatus(e.target.value)} className="input-field text-xs py-1.5 w-40">
            {['requested', 'approved', 'paid', 'rejected', 'all'].map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
          <button type="button" className="btn-outline text-xs py-1.5" onClick={() => downloadFile('/admin/export/payouts', 'payouts.csv')}>
            Export CSV
          </button>
        </>
      }
    >
      <div className="grid grid-cols-3 gap-3 mb-5">
        <Metric label="Requested" value={money(data.totals?.requested)} tone="amber" />
        <Metric label="Approved, unpaid" value={money(data.totals?.approved)} tone="blue" />
        <Metric label="Paid out" value={money(data.totals?.paid)} tone="emerald" />
      </div>
      {data.payouts.length === 0 ? (
        <Empty text="No payouts in this state." />
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="text-left text-dark-500 uppercase tracking-wider border-b border-surface-border">
                <th className="py-2 pr-3">Requested</th>
                <th className="py-2 pr-3">Instructor</th>
                <th className="py-2 pr-3">Amount</th>
                <th className="py-2 pr-3">Method / account</th>
                <th className="py-2 pr-3">Status</th>
                <th className="py-2 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-surface-border">
              {data.payouts.map((p) => (
                <tr key={p._id}>
                  <td className="py-3 pr-3 whitespace-nowrap">{when(p.createdAt)}</td>
                  <td className="py-3 pr-3">
                    <p className="font-bold text-dark-900">
                      {p.instructor?.firstName} {p.instructor?.lastName}
                    </p>
                    <p className="text-dark-500 font-mono">{p.instructor?.email}</p>
                  </td>
                  <td className="py-3 pr-3 font-mono font-bold">{money(p.amount)}</td>
                  <td className="py-3 pr-3">
                    <span className="uppercase font-bold">{p.method}</span> · <span className="font-mono">{p.accountRef}</span>
                    {p.payoutReference && <p className="text-emerald-700 font-mono">Ref {p.payoutReference}</p>}
                    {p.adminNote && <p className="text-dark-500 italic">“{p.adminNote}”</p>}
                  </td>
                  <td className="py-3 pr-3">
                    <StatusPill value={p.status} />
                  </td>
                  <td className="py-3 text-right whitespace-nowrap space-x-1.5">
                    {p.status === 'requested' && (
                      <button disabled={busy === p._id} type="button" className="btn-primary text-[11px] py-1 px-2.5" onClick={() => decide(p, 'approve')}>
                        Approve
                      </button>
                    )}
                    {['requested', 'approved'].includes(p.status) && (
                      <>
                        <button disabled={busy === p._id} type="button" className="btn-outline text-[11px] py-1 px-2.5" onClick={() => decide(p, 'mark_paid')}>
                          Mark paid
                        </button>
                        <button disabled={busy === p._id} type="button" className="text-[11px] font-bold text-rose-700 px-2" onClick={() => decide(p, 'reject')}>
                          Reject
                        </button>
                      </>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Card>
  );
};

/* ------------------------------------------------------------ Audit trail */
export const AuditTab = () => {
  const [logs, setLogs] = useState([]);
  const [search, setSearch] = useState('');
  const [action, setAction] = useState('');
  const load = useCallback(async () => {
    try {
      const params = new URLSearchParams();
      if (search) params.set('search', search);
      if (action) params.set('action', action);
      params.set('limit', '200');
      const { data } = await API.get(`/admin/audit-logs?${params.toString()}`);
      setLogs(data.logs || []);
    } catch (err) {
      toast.error(errMsg(err, 'Failed to load audit logs.'));
    }
  }, [search, action]);
  useEffect(() => {
    const t = setTimeout(load, 250);
    return () => clearTimeout(t);
  }, [load]);

  return (
    <Card
      title="Audit trail"
      subtitle="Every approval, refund, role / permission change, payout, schedule change and settings update — who, what, when and from where."
      actions={
        <>
          <select value={action} onChange={(e) => setAction(e.target.value)} className="input-field text-xs py-1.5 w-44">
            <option value="">All actions</option>
            {['course.', 'order.', 'withdrawal.', 'payout.', 'user.', 'settings.', 'schedule.', 'ai.', 'auth.', 'submission.', 'announcement.', 'export.'].map((a) => (
              <option key={a} value={a}>
                {a.replace('.', '')}
              </option>
            ))}
          </select>
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search summary…"
            className="input-field text-xs py-1.5 w-48"
          />
          <button type="button" className="btn-outline text-xs py-1.5" onClick={() => downloadFile('/admin/export/audit', 'audit-log.csv')}>
            Export CSV
          </button>
        </>
      }
    >
      {logs.length === 0 ? (
        <Empty text="No audit entries match." />
      ) : (
        <div className="overflow-x-auto max-h-[560px] overflow-y-auto">
          <table className="w-full text-xs">
            <thead className="sticky top-0 bg-white">
              <tr className="text-left text-dark-500 uppercase tracking-wider border-b border-surface-border">
                <th className="py-2 pr-3">Time</th>
                <th className="py-2 pr-3">Actor</th>
                <th className="py-2 pr-3">Action</th>
                <th className="py-2 pr-3">Details</th>
                <th className="py-2">IP</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-surface-border">
              {logs.map((l) => (
                <tr key={l._id} className="align-top">
                  <td className="py-2.5 pr-3 whitespace-nowrap font-mono">{when(l.createdAt)}</td>
                  <td className="py-2.5 pr-3">
                    {l.actor ? (
                      <>
                        <span className="font-bold text-dark-900">
                          {l.actor.firstName} {l.actor.lastName}
                        </span>
                        <span className="block text-dark-500 uppercase text-[10px]">{l.actor.role}</span>
                      </>
                    ) : (
                      <span className="text-dark-500">system</span>
                    )}
                  </td>
                  <td className="py-2.5 pr-3">
                    <span className="px-2 py-0.5 rounded bg-primary-50 text-primary-800 font-mono font-bold">{l.action}</span>
                  </td>
                  <td className="py-2.5 pr-3 text-dark-700">{l.summary}</td>
                  <td className="py-2.5 font-mono text-dark-500">{l.ipAddress || '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Card>
  );
};

/* ------------------------------------------------------------ AI usage */
export const AIUsageTab = () => {
  const [days, setDays] = useState(30);
  const [data, setData] = useState(null);
  useEffect(() => {
    API.get(`/admin/ai-usage?days=${days}`)
      .then(({ data: d }) => setData(d))
      .catch((err) => toast.error(errMsg(err, 'Failed to load AI usage.')));
  }, [days]);

  const series = useMemo(
    () =>
      Object.entries(data?.byDay || {})
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([day, calls]) => ({ day: day.slice(5), calls })),
    [data]
  );

  if (!data) return <Empty text="Loading AI usage…" />;
  const t = data.totals;
  const entries = (obj) => Object.entries(obj || {}).sort((a, b) => b[1] - a[1]);

  return (
    <div className="space-y-6">
      <Card
        title="AI usage & cost signals"
        subtitle="Every tutor, quiz, summary, grading and plagiarism call is logged with latency and whether the heuristic fallback answered."
        actions={
          <select value={days} onChange={(e) => setDays(Number(e.target.value))} className="input-field text-xs py-1.5 w-32">
            {[7, 30, 90].map((d) => (
              <option key={d} value={d}>
                Last {d} days
              </option>
            ))}
          </select>
        }
      >
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <Metric label="Calls" value={t.calls} tone="blue" />
          <Metric label="Fallback rate" value={`${t.fallbackRate}%`} tone={t.fallbackRate > 25 ? 'amber' : 'emerald'} hint="Answered without a live model" />
          <Metric label="Avg latency" value={`${t.avgLatencyMs} ms`} />
          <Metric label="Blocked (feature off)" value={t.blocked} tone={t.blocked ? 'amber' : 'slate'} />
        </div>
        <div className="h-56 mt-6">
          {series.length === 0 ? (
            <Empty text="No AI calls in this period." />
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={series} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
                <CartesianGrid stroke="#eef2f6" vertical={false} />
                <XAxis dataKey="day" tick={{ fontSize: 11, fill: '#6b7785' }} tickLine={false} axisLine={false} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#6b7785' }} tickLine={false} axisLine={false} />
                <Tooltip cursor={{ fill: '#f4f6f8' }} />
                <Bar dataKey="calls" fill="#0f766e" radius={[4, 4, 0, 0]} maxBarSize={28} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>
      </Card>
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card title="By capability">
          {entries(data.byCapability).map(([k, v]) => (
            <div key={k} className="flex justify-between py-1.5 text-xs border-b border-surface-border last:border-0">
              <span className="font-mono">{k}</span>
              <span className="font-bold">{v}</span>
            </div>
          ))}
          {entries(data.byCapability).length === 0 && <Empty text="—" />}
        </Card>
        <Card title="By provider">
          {entries(data.byProvider).map(([k, v]) => (
            <div key={k} className="flex justify-between py-1.5 text-xs border-b border-surface-border last:border-0">
              <span>{k}</span>
              <span className="font-bold">{v}</span>
            </div>
          ))}
          {entries(data.byProvider).length === 0 && <Empty text="—" />}
        </Card>
        <Card title="Top users">
          {(data.topUsers || []).map((u) => (
            <div key={u.email || u.name} className="flex justify-between py-1.5 text-xs border-b border-surface-border last:border-0">
              <span>
                {u.name} <span className="uppercase text-[10px] text-dark-500">{u.role}</span>
              </span>
              <span className="font-bold">{u.calls}</span>
            </div>
          ))}
          {(data.topUsers || []).length === 0 && <Empty text="—" />}
        </Card>
      </div>
    </div>
  );
};

/* ------------------------------------------------------------ Security */
const EVENT_LABEL = {
  token_issued: 'Stream opened',
  tab_hidden: 'Left tab while playing',
  window_blur: 'Window lost focus',
  capture_key: 'Capture shortcut pressed',
  recorder_blocked: 'Screen recorder blocked',
  watermark_tampered: 'Watermark tamper detected',
  pip_blocked: 'Picture-in-Picture blocked',
  print_blocked: 'Print / PDF save blocked',
  context_menu: 'Right-click on video',
  devtools_open: 'Developer tools opened',
  fullscreen_exit: 'Exited fullscreen',
  playback_started: 'Playback started',
  suspicious_multi_ip: 'Possible account sharing',
};

export const SecurityTab = () => {
  const [event, setEvent] = useState('all');
  const [data, setData] = useState({ logs: [], last7DaysByEvent: {} });
  useEffect(() => {
    API.get(`/media/logs?event=${event}`)
      .then(({ data: d }) => setData(d))
      .catch((err) => toast.error(errMsg(err, 'Failed to load media logs.')));
  }, [event]);

  return (
    <Card
      title="Video protection & security events"
      subtitle="Signed stream URLs, capture-shortcut detection, tab-switch pauses and multi-network streaming flags."
      actions={
        <select value={event} onChange={(e) => setEvent(e.target.value)} className="input-field text-xs py-1.5 w-52">
          <option value="all">All events</option>
          {Object.entries(EVENT_LABEL).map(([k, v]) => (
            <option key={k} value={k}>
              {v}
            </option>
          ))}
        </select>
      }
    >
      <div className="flex flex-wrap gap-2 mb-5">
        {Object.entries(data.last7DaysByEvent || {}).map(([k, v]) => (
          <span key={k} className="px-2.5 py-1 rounded-lg bg-surface-canvas border border-surface-border text-xs">
            {EVENT_LABEL[k] || k}: <b>{v}</b>
          </span>
        ))}
        {Object.keys(data.last7DaysByEvent || {}).length === 0 && <span className="text-xs text-dark-500">No events in the last 7 days.</span>}
      </div>
      {data.logs.length === 0 ? (
        <Empty text="No matching events." />
      ) : (
        <div className="overflow-x-auto max-h-[520px] overflow-y-auto">
          <table className="w-full text-xs">
            <thead className="sticky top-0 bg-white">
              <tr className="text-left text-dark-500 uppercase tracking-wider border-b border-surface-border">
                <th className="py-2 pr-3">Time</th>
                <th className="py-2 pr-3">User</th>
                <th className="py-2 pr-3">Lecture</th>
                <th className="py-2 pr-3">Event</th>
                <th className="py-2">Network</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-surface-border">
              {data.logs.map((l) => (
                <tr key={l._id}>
                  <td className="py-2 pr-3 font-mono whitespace-nowrap">{when(l.createdAt)}</td>
                  <td className="py-2 pr-3">{l.user ? `${l.user.firstName} ${l.user.lastName}` : '—'}</td>
                  <td className="py-2 pr-3">{l.lesson?.title || '—'}</td>
                  <td className="py-2 pr-3">
                    <span
                      className={`px-2 py-0.5 rounded font-bold ${
                        [
                          'capture_key',
                          'suspicious_multi_ip',
                          'devtools_open',
                          'recorder_blocked',
                          'watermark_tampered',
                          'pip_blocked',
                          'print_blocked',
                        ].includes(l.event)
                          ? 'bg-rose-50 text-rose-800'
                          : 'bg-surface-canvas text-dark-700'
                      }`}
                    >
                      {EVENT_LABEL[l.event] || l.event}
                    </span>
                    {l.detail && <span className="text-dark-500 ml-1.5">{l.detail}</span>}
                  </td>
                  <td className="py-2 font-mono text-dark-500">{l.ipAddress}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Card>
  );
};

/* ------------------------------------------------------------ Announcements */
export const AnnouncementsTab = ({ courses = [] }) => {
  const [form, setForm] = useState({ title: '', message: '', audience: 'all', priority: 'info', courseId: '', sendEmail: false });
  const [list, setList] = useState([]);
  const [sending, setSending] = useState(false);
  const load = useCallback(() => {
    API.get('/announcements')
      .then(({ data }) => setList(data.announcements || []))
      .catch(() => {});
  }, []);
  useEffect(() => {
    load();
  }, [load]);

  const send = async (e) => {
    e.preventDefault();
    if (form.audience === 'course' && !form.courseId) {
      toast.error('Choose a course.');
      return;
    }
    if (!window.confirm(`Send "${form.title}" to ${form.audience === 'course' ? 'the course' : form.audience} now?`)) return;
    try {
      setSending(true);
      const { data } = await API.post('/announcements', form);
      toast.success(data.message);
      setForm({ title: '', message: '', audience: 'all', priority: 'info', courseId: '', sendEmail: false });
      load();
    } catch (err) {
      toast.error(errMsg(err, 'Failed to send.'));
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
      <div className="lg:col-span-2">
        <Card title="New announcement" subtitle="Delivered instantly as an in-app notification (live when the user is online).">
          <form onSubmit={send} className="space-y-3">
            <input
              required
              minLength={3}
              className="input-field text-sm"
              placeholder="Title"
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
            />
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-dark-700 uppercase">Message</span>
              <AIWriterButton
                size="xs"
                value={form.message}
                onChange={(text) => setForm({ ...form, message: text })}
                fieldType="announcement"
                fieldLabel="Announcement"
                context={{ title: form.title, audience: form.audience, priority: form.priority }}
                placeholder="e.g. scheduled maintenance tonight..."
              />
            </div>
            <textarea
              required
              minLength={3}
              rows={5}
              className="input-field text-sm"
              placeholder="Message"
              value={form.message}
              onChange={(e) => setForm({ ...form, message: e.target.value })}
            />
            <div className="grid grid-cols-2 gap-3">
              <select className="input-field text-sm" value={form.audience} onChange={(e) => setForm({ ...form, audience: e.target.value })}>
                <option value="all">Everyone</option>
                <option value="student">All students</option>
                <option value="instructor">All instructors</option>
                <option value="admin">Admins</option>
                <option value="course">One course</option>
              </select>
              <select className="input-field text-sm" value={form.priority} onChange={(e) => setForm({ ...form, priority: e.target.value })}>
                <option value="info">Info</option>
                <option value="success">Good news</option>
                <option value="warning">Important</option>
                <option value="error">Urgent</option>
              </select>
            </div>
            {form.audience === 'course' && (
              <select className="input-field text-sm" value={form.courseId} onChange={(e) => setForm({ ...form, courseId: e.target.value })}>
                <option value="">Choose course…</option>
                {courses.map((c) => (
                  <option key={c._id} value={c._id}>
                    {c.title}
                  </option>
                ))}
              </select>
            )}
            <label className="flex items-center gap-2 text-xs font-semibold text-dark-700">
              <input type="checkbox" checked={form.sendEmail} onChange={(e) => setForm({ ...form, sendEmail: e.target.checked })} />
              Also send as email (uses the “Announcement” template)
            </label>
            <button type="submit" disabled={sending} className="btn-primary w-full justify-center text-sm">
              {sending ? 'Sending…' : 'Send announcement'}
            </button>
          </form>
        </Card>
      </div>
      <div className="lg:col-span-3">
        <Card title="Sent announcements">
          {list.length === 0 ? (
            <Empty text="Nothing sent yet." />
          ) : (
            <div className="divide-y divide-surface-border">
              {list.map((a) => (
                <div key={a._id} className="py-3">
                  <div className="flex justify-between gap-3">
                    <p className="font-bold text-sm text-dark-900">{a.title}</p>
                    <span className="text-[11px] text-dark-500 whitespace-nowrap">{when(a.createdAt)}</span>
                  </div>
                  <p className="text-xs text-dark-600 mt-0.5 whitespace-pre-line">{a.message}</p>
                  <p className="text-[11px] text-dark-500 mt-1">
                    To <b>{a.audience === 'course' ? a.course?.title || 'course' : a.audience}</b> · {a.recipientCount} recipient(s) · by{' '}
                    {a.author ? `${a.author.firstName} ${a.author.lastName}` : '—'}
                  </p>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>
    </div>
  );
};

/* ------------------------------------------------------------ Reports */
export const ReportsTab = () => {
  const reports = [
    { type: 'users', label: 'Users', desc: 'Accounts, roles, status, wallet and last login.' },
    { type: 'orders', label: 'Transactions ledger', desc: 'Every order with 80 / 20 split and payment method.' },
    { type: 'enrollments', label: 'Enrollments', desc: 'Track, status and progress per learner.' },
    { type: 'grades', label: 'Gradebook', desc: 'Scores, percentages and UGC letter grades.' },
    { type: 'payouts', label: 'Instructor payouts', desc: 'Requests, approvals and transfer references.' },
    { type: 'audit', label: 'Audit trail', desc: 'Last 5,000 administrative actions.' },
  ];
  const stamp = new Date().toISOString().slice(0, 10);
  return (
    <Card title="Reports & exports" subtitle="CSV files open in Excel / Google Sheets. Exports are themselves recorded in the audit trail.">
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {reports.map((r) => (
          <div key={r.type} className="rounded-xl border border-surface-border p-4 flex flex-col justify-between gap-3">
            <div>
              <p className="font-bold text-dark-900 text-sm">{r.label}</p>
              <p className="text-xs text-dark-500 mt-0.5">{r.desc}</p>
            </div>
            <button
              type="button"
              className="btn-outline text-xs py-1.5 self-start"
              onClick={() => downloadFile(`/admin/export/${r.type}`, `smartlearn-${r.type}-${stamp}.csv`)}
            >
              Download CSV
            </button>
          </div>
        ))}
      </div>
    </Card>
  );
};

/* ------------------------------------------------------------ Advanced settings */
export const AdvancedSettings = ({ settings, onSaved }) => {
  const [form, setForm] = useState({
    streamTokenMinutes: settings?.streamTokenMinutes ?? 15,
    maxLoginAttempts: settings?.maxLoginAttempts ?? 5,
    minPayoutAmount: settings?.minPayoutAmount ?? 10,
    maintenanceMessage: settings?.maintenanceMessage ?? '',
  });
  const [saving, setSaving] = useState(false);
  const save = async (e) => {
    e.preventDefault();
    try {
      setSaving(true);
      const { data } = await API.put('/admin/settings', {
        ...form,
        streamTokenMinutes: Number(form.streamTokenMinutes),
        maxLoginAttempts: Number(form.maxLoginAttempts),
        minPayoutAmount: Number(form.minPayoutAmount),
      });
      toast.success('Advanced settings saved.');
      onSaved?.(data.settings);
    } catch (err) {
      toast.error(errMsg(err, 'Failed to save.'));
    } finally {
      setSaving(false);
    }
  };
  const field = (key, label, hint, props = {}) => (
    <label className="block">
      <span className="text-xs font-bold text-dark-800">{label}</span>
      <input
        className="input-field text-sm mt-1"
        value={form[key]}
        onChange={(e) => setForm({ ...form, [key]: e.target.value })}
        {...props}
      />
      <span className="text-[11px] text-dark-500">{hint}</span>
    </label>
  );
  return (
    <form onSubmit={save} className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 items-start">
      {field('streamTokenMinutes', 'Video link lifetime (minutes)', 'How long a signed lecture-video URL works (2–240).', { type: 'number', min: 2, max: 240 })}
      {field('maxLoginAttempts', 'Failed sign-ins before lock', 'Account locks for 15 minutes (3–20).', { type: 'number', min: 3, max: 20 })}
      {field('minPayoutAmount', 'Minimum payout ($)', 'Smallest payout an instructor may request.', { type: 'number', min: 0, step: '0.01' })}
      {field('maintenanceMessage', 'Maintenance message', 'Shown to non-admins while maintenance mode is ON.', { maxLength: 255 })}
      <div className="md:col-span-2 lg:col-span-4">
        <button type="submit" disabled={saving} className="btn-primary text-xs">
          {saving ? 'Saving…' : 'Save advanced settings'}
        </button>
      </div>
    </form>
  );
};

/* ------------------------------------------------------------ Inquiry status */
export const InquiryStatusSelect = ({ inquiry, onChanged }) => {
  const change = async (status) => {
    try {
      await API.put(`/admin/inquiries/${inquiry._id}`, { status });
      toast.success(`Marked ${status}.`);
      onChanged?.();
    } catch (err) {
      toast.error(errMsg(err, 'Update failed.'));
    }
  };
  return (
    <div className="flex items-center gap-2">
      <StatusPill value={inquiry.status || 'new'} />
      <select
        value={inquiry.status || 'new'}
        onChange={(e) => change(e.target.value)}
        className="text-[11px] border border-surface-border rounded px-1.5 py-0.5 bg-white"
        aria-label="Inquiry status"
      >
        <option value="new">new</option>
        <option value="contacted">contacted</option>
        <option value="archived">archived</option>
      </select>
    </div>
  );
};
