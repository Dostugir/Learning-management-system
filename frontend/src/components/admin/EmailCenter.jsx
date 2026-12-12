/**
 * ============================================================
 * SmartLearn LMS - Admin Email Center
 * ============================================================
 * Sender accounts (Gmail / any SMTP) per purpose, editable templates with
 * live preview and test send, and the delivery log.
 */
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import API from '../../api/axios';
import Modal from '../common/Modal';

const PURPOSE_INFO = {
  security: { label: 'Security', hint: 'OTP codes, password changes', cls: 'bg-rose-50 text-rose-800 border-rose-200' },
  billing: { label: 'Billing', hint: 'Payments, sales, payouts, refunds', cls: 'bg-emerald-50 text-emerald-800 border-emerald-200' },
  general: { label: 'General', hint: 'Welcome, courses, grades, lectures, announcements', cls: 'bg-primary-50 text-primary-800 border-primary-200' },
};

const EMPTY_ACCOUNT = {
  name: '',
  host: 'smtp.gmail.com',
  port: 587,
  username: '',
  appPassword: '',
  fromName: 'SmartLearn LMS',
  fromEmail: '',
  replyTo: '',
  purposes: ['general'],
  isActive: true,
  isDefault: false,
};

const errMsg = (err, fallback) => err?.response?.data?.message || fallback;
const when = (d) => (d ? new Date(d).toLocaleString([], { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }) : '—');

const PurposeChip = ({ p }) => (
  <span className={`px-2 py-0.5 rounded-full border text-[10px] font-bold uppercase ${PURPOSE_INFO[p]?.cls || ''}`}>
    {PURPOSE_INFO[p]?.label || p}
  </span>
);

/* ------------------------------------------------------------ accounts */
const AccountsPanel = ({ data, reload, adminEmail }) => {
  const [form, setForm] = useState(null);
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(null);

  const openNew = () => setForm({ ...EMPTY_ACCOUNT });
  const openEdit = (a) =>
    setForm({
      ...EMPTY_ACCOUNT,
      ...a,
      appPassword: '',
      purposes: a.purposes || [],
    });

  const save = async (e) => {
    e.preventDefault();
    if (!form.purposes.length) {
      toast.error('Choose at least one purpose.');
      return;
    }
    try {
      setSaving(true);
      const body = { ...form, port: Number(form.port) };
      const { data: d } = form._id
        ? await API.put(`/admin/email/accounts/${form._id}`, body)
        : await API.post('/admin/email/accounts', body);
      toast.success(d.message);
      setForm(null);
      reload();
    } catch (err) {
      toast.error(errMsg(err, 'Could not save the account.'));
    } finally {
      setSaving(false);
    }
  };

  const test = async (a) => {
    const to = window.prompt('Send a test email to:', adminEmail || a.username);
    if (!to) return;
    try {
      setTesting(a._id);
      const { data: d } = await API.post(`/admin/email/accounts/${a._id}/test`, { to });
      toast.success(d.message);
    } catch (err) {
      toast.error(errMsg(err, 'Test failed.'), { duration: 8000 });
    } finally {
      setTesting(null);
      reload();
    }
  };

  const remove = async (a) => {
    if (!window.confirm(`Remove the mailbox "${a.name}"? Emails for its purposes will use the next available account.`)) return;
    try {
      await API.delete(`/admin/email/accounts/${a._id}`);
      toast.success('Removed.');
      reload();
    } catch (err) {
      toast.error(errMsg(err, 'Could not remove.'));
    }
  };

  const toggle = async (a, field) => {
    try {
      await API.put(`/admin/email/accounts/${a._id}`, { [field]: !a[field] });
      reload();
    } catch (err) {
      toast.error(errMsg(err, 'Update failed.'));
    }
  };

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        {Object.entries(PURPOSE_INFO).map(([p, info]) => (
          <div key={p} className={`rounded-xl border p-4 ${info.cls}`}>
            <p className="text-[11px] font-bold uppercase tracking-wider">{info.label} emails</p>
            <p className="text-xs opacity-80">{info.hint}</p>
            <p className="text-sm font-bold mt-2">
              {data.routing?.[p] ? `${data.routing[p].name} · ${data.routing[p].email}` : 'No active account — emails will not send'}
            </p>
          </div>
        ))}
      </div>

      <div className="flex items-center justify-between">
        <p className="text-xs text-dark-500">
          Each email goes from the account assigned to its purpose (the <b>default</b> one first). Passwords are stored encrypted and never shown again.
        </p>
        <button type="button" className="btn-primary text-xs py-2" onClick={openNew}>
          + Add mailbox
        </button>
      </div>

      <div className="divide-y divide-surface-border border border-surface-border rounded-xl bg-white">
        {(data.accounts || []).map((a) => (
          <div key={a._id} className="p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="font-bold text-dark-900 flex items-center gap-2 flex-wrap">
                {a.name}
                {a.isDefault && <span className="px-2 py-0.5 rounded bg-primary-600 text-white text-[10px]">DEFAULT</span>}
                {!a.isActive && <span className="px-2 py-0.5 rounded bg-gray-200 text-gray-700 text-[10px]">PAUSED</span>}
              </p>
              <p className="text-xs text-dark-600 font-mono">
                {a.fromName} &lt;{a.fromEmail || a.username}&gt; · {a.host}:{a.port}
              </p>
              <div className="flex flex-wrap gap-1.5 mt-1.5">
                {(a.purposes || []).map((p) => (
                  <PurposeChip key={p} p={p} />
                ))}
              </div>
              <p className="text-[11px] text-dark-500 mt-1">
                Test:{' '}
                <span className={a.lastTestStatus === 'ok' ? 'text-emerald-700 font-bold' : a.lastTestStatus === 'failed' ? 'text-rose-700 font-bold' : ''}>
                  {a.lastTestStatus}
                </span>
                {a.lastTestedAt ? ` (${when(a.lastTestedAt)})` : ''} · {a.sentCount || 0} sent
                {a.lastTestStatus === 'failed' && a.lastTestMessage ? ` · ${a.lastTestMessage.slice(0, 120)}` : ''}
              </p>
            </div>
            <div className="flex flex-wrap gap-1.5">
              <button type="button" className="btn-outline text-[11px] py-1 px-2.5" disabled={testing === a._id} onClick={() => test(a)}>
                {testing === a._id ? 'Testing…' : 'Send test'}
              </button>
              <button type="button" className="btn-outline text-[11px] py-1 px-2.5" onClick={() => openEdit(a)}>
                Edit
              </button>
              <button type="button" className="btn-outline text-[11px] py-1 px-2.5" onClick={() => toggle(a, 'isActive')}>
                {a.isActive ? 'Pause' : 'Activate'}
              </button>
              {!a.isDefault && (
                <button type="button" className="btn-outline text-[11px] py-1 px-2.5" onClick={() => toggle(a, 'isDefault')}>
                  Make default
                </button>
              )}
              <button type="button" className="text-[11px] font-bold text-rose-700 px-2" onClick={() => remove(a)}>
                Remove
              </button>
            </div>
          </div>
        ))}
        {(data.accounts || []).length === 0 && (
          <p className="p-6 text-center text-xs text-dark-500">No mailboxes yet. Add one (for Gmail use an App Password).</p>
        )}
      </div>

      <Modal isOpen={Boolean(form)} onClose={() => setForm(null)} title={form?._id ? 'Edit mailbox' : 'Add mailbox'} maxWidth="max-w-xl">
        {form && (
          <form onSubmit={save} className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <label className="block col-span-2">
                <span className="text-xs font-bold text-dark-700 uppercase">Display name (internal)</span>
                <input required className="input-field text-sm mt-1" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Billing mailbox" />
              </label>
              <label className="block">
                <span className="text-xs font-bold text-dark-700 uppercase">SMTP host</span>
                <input required className="input-field text-sm mt-1" value={form.host} onChange={(e) => setForm({ ...form, host: e.target.value })} />
              </label>
              <label className="block">
                <span className="text-xs font-bold text-dark-700 uppercase">Port</span>
                <select className="input-field text-sm mt-1" value={form.port} onChange={(e) => setForm({ ...form, port: Number(e.target.value) })}>
                  <option value={587}>587 (STARTTLS)</option>
                  <option value={465}>465 (SSL)</option>
                  <option value={25}>25</option>
                  <option value={2525}>2525</option>
                </select>
              </label>
              <label className="block">
                <span className="text-xs font-bold text-dark-700 uppercase">Email / username</span>
                <input required type="email" className="input-field text-sm mt-1" value={form.username} onChange={(e) => setForm({ ...form, username: e.target.value })} placeholder="billing@gmail.com" />
              </label>
              <label className="block">
                <span className="text-xs font-bold text-dark-700 uppercase">App password {form._id && '(leave blank to keep)'}</span>
                <input
                  type="password"
                  required={!form._id}
                  autoComplete="new-password"
                  className="input-field text-sm mt-1"
                  value={form.appPassword}
                  onChange={(e) => setForm({ ...form, appPassword: e.target.value })}
                  placeholder="16-character Gmail app password"
                />
              </label>
              <label className="block">
                <span className="text-xs font-bold text-dark-700 uppercase">From name</span>
                <input className="input-field text-sm mt-1" value={form.fromName} onChange={(e) => setForm({ ...form, fromName: e.target.value })} />
              </label>
              <label className="block">
                <span className="text-xs font-bold text-dark-700 uppercase">Reply-to (optional)</span>
                <input type="email" className="input-field text-sm mt-1" value={form.replyTo} onChange={(e) => setForm({ ...form, replyTo: e.target.value })} />
              </label>
            </div>
            <div>
              <span className="text-xs font-bold text-dark-700 uppercase">Send these emails from this account</span>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 mt-1.5">
                {Object.entries(PURPOSE_INFO).map(([p, info]) => (
                  <label key={p} className={`flex items-start gap-2 p-2.5 rounded-lg border cursor-pointer ${form.purposes.includes(p) ? info.cls : 'border-surface-border'}`}>
                    <input
                      type="checkbox"
                      checked={form.purposes.includes(p)}
                      onChange={(e) =>
                        setForm({
                          ...form,
                          purposes: e.target.checked ? [...form.purposes, p] : form.purposes.filter((x) => x !== p),
                        })
                      }
                    />
                    <span>
                      <span className="block text-xs font-bold">{info.label}</span>
                      <span className="block text-[10px] opacity-80">{info.hint}</span>
                    </span>
                  </label>
                ))}
              </div>
            </div>
            <div className="flex gap-4 text-xs">
              <label className="flex items-center gap-1.5">
                <input type="checkbox" checked={form.isActive} onChange={(e) => setForm({ ...form, isActive: e.target.checked })} /> Active
              </label>
              <label className="flex items-center gap-1.5">
                <input type="checkbox" checked={form.isDefault} onChange={(e) => setForm({ ...form, isDefault: e.target.checked })} /> Default sender
              </label>
            </div>
            <p className="text-[11px] text-dark-500">
              Gmail: turn on 2-Step Verification, then create an App Password at Google Account → Security → App passwords. Spaces are removed automatically.
            </p>
            <button type="submit" disabled={saving} className="btn-primary w-full text-sm">
              {saving ? 'Saving…' : 'Save mailbox'}
            </button>
          </form>
        )}
      </Modal>
    </div>
  );
};

/* ------------------------------------------------------------ templates */
const TemplatesPanel = ({ data, reload, adminEmail }) => {
  const templates = data.templates || [];
  const [selectedKey, setSelectedKey] = useState(templates[0]?.templateKey || '');
  const selected = useMemo(() => templates.find((t) => t.templateKey === selectedKey) || templates[0], [templates, selectedKey]);
  const [draft, setDraft] = useState({ subject: '', bodyHtml: '', mailAccount: '' });
  const [preview, setPreview] = useState({ subject: '', html: '' });
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (selected) setDraft({ subject: selected.subject, bodyHtml: selected.bodyHtml, mailAccount: selected.mailAccount || '' });
  }, [selected?._id, selected?.updatedAt]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!selected) return undefined;
    const t = setTimeout(() => {
      API.post(`/admin/email/templates/${selected.templateKey}/preview`, { subject: draft.subject, bodyHtml: draft.bodyHtml })
        .then(({ data: d }) => setPreview({ subject: d.subject, html: d.html }))
        .catch(() => {});
    }, 350);
    return () => clearTimeout(t);
  }, [draft.subject, draft.bodyHtml, selected?.templateKey]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!selected) return <p className="text-xs text-dark-500">No templates.</p>;
  const dirty = draft.subject !== selected.subject || draft.bodyHtml !== selected.bodyHtml || (draft.mailAccount || '') !== (selected.mailAccount || '');

  const save = async () => {
    try {
      setBusy(true);
      await API.put(`/admin/email/templates/${selected.templateKey}`, { ...draft, mailAccount: draft.mailAccount || null });
      toast.success('Template saved.');
      reload();
    } catch (err) {
      toast.error(errMsg(err, 'Could not save.'));
    } finally {
      setBusy(false);
    }
  };
  const toggle = async (t) => {
    try {
      await API.put(`/admin/email/templates/${t.templateKey}`, { isEnabled: !t.isEnabled });
      reload();
    } catch (err) {
      toast.error(errMsg(err, 'Update failed.'));
    }
  };
  const reset = async () => {
    if (!window.confirm('Restore the original subject and text for this email?')) return;
    try {
      await API.post(`/admin/email/templates/${selected.templateKey}/reset`);
      toast.success('Restored.');
      reload();
    } catch (err) {
      toast.error(errMsg(err, 'Could not restore.'));
    }
  };
  const sendTest = async () => {
    const to = window.prompt('Send this email (with sample data) to:', adminEmail);
    if (!to) return;
    try {
      setBusy(true);
      const { data: d } = await API.post(`/admin/email/templates/${selected.templateKey}/test`, { to, subject: draft.subject, bodyHtml: draft.bodyHtml });
      toast.success(d.message);
    } catch (err) {
      toast.error(errMsg(err, 'Test failed.'), { duration: 8000 });
    } finally {
      setBusy(false);
    }
  };
  const insertVar = (v) => setDraft((d) => ({ ...d, bodyHtml: `${d.bodyHtml}{{${v}}}` }));

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
      <aside className="lg:col-span-3 border border-surface-border rounded-xl bg-white divide-y divide-surface-border max-h-[720px] overflow-y-auto">
        {templates.map((t) => (
          <div key={t._id} className={`p-3 text-xs ${t.templateKey === selected.templateKey ? 'bg-primary-50' : 'hover:bg-surface-canvas'}`}>
            <button type="button" className="text-left w-full" onClick={() => setSelectedKey(t.templateKey)}>
              <p className="font-bold text-dark-900">{t.name}</p>
              <p className="font-mono text-[10px] text-dark-500">{t.templateKey}</p>
            </button>
            <div className="flex items-center justify-between mt-1.5">
              <PurposeChip p={t.purpose} />
              <label className="flex items-center gap-1 text-[10px] font-bold cursor-pointer">
                <input type="checkbox" checked={t.isEnabled} onChange={() => toggle(t)} />
                {t.isEnabled ? 'ON' : 'OFF'}
              </label>
            </div>
          </div>
        ))}
      </aside>

      <section className="lg:col-span-4 space-y-3">
        <div>
          <p className="font-bold text-dark-900">{selected.name}</p>
          <p className="text-xs text-dark-500">{selected.description}</p>
        </div>
        <label className="block">
          <span className="text-xs font-bold text-dark-700 uppercase">Subject</span>
          <input className="input-field text-sm mt-1" value={draft.subject} onChange={(e) => setDraft({ ...draft, subject: e.target.value })} />
        </label>
        <label className="block">
          <span className="text-xs font-bold text-dark-700 uppercase">Body (HTML)</span>
          <textarea rows={14} className="input-field text-xs font-mono mt-1" value={draft.bodyHtml} onChange={(e) => setDraft({ ...draft, bodyHtml: e.target.value })} />
        </label>
        <div>
          <span className="text-xs font-bold text-dark-700 uppercase">Insert variable</span>
          <div className="flex flex-wrap gap-1 mt-1">
            {(selected.variables || []).map((v) => (
              <button key={v} type="button" onClick={() => insertVar(v)} className="px-1.5 py-0.5 rounded bg-surface-canvas border border-surface-border font-mono text-[10px] hover:border-primary-400">
                {`{{${v}}}`}
              </button>
            ))}
          </div>
        </div>
        <label className="block">
          <span className="text-xs font-bold text-dark-700 uppercase">Send from</span>
          <select className="input-field text-sm mt-1" value={draft.mailAccount} onChange={(e) => setDraft({ ...draft, mailAccount: e.target.value })}>
            <option value="">Automatic — {PURPOSE_INFO[selected.purpose]?.label} mailbox ({data.routing?.[selected.purpose]?.email || 'none'})</option>
            {(data.accounts || []).map((a) => (
              <option key={a._id} value={a._id}>
                {a.name} ({a.fromEmail || a.username})
              </option>
            ))}
          </select>
        </label>
        <div className="flex flex-wrap gap-2">
          <button type="button" disabled={!dirty || busy} onClick={save} className="btn-primary text-xs py-2">
            Save template
          </button>
          <button type="button" disabled={busy} onClick={sendTest} className="btn-outline text-xs py-2">
            Send test
          </button>
          <button type="button" onClick={reset} className="text-xs font-bold text-dark-500 px-2 hover:underline">
            Restore default
          </button>
        </div>
      </section>

      <section className="lg:col-span-5">
        <p className="text-xs font-bold text-dark-700 uppercase mb-1">Live preview (sample data)</p>
        <div className="rounded-xl border border-surface-border overflow-hidden bg-white">
          <div className="px-3 py-2 border-b border-surface-border text-xs">
            <span className="text-dark-500">Subject: </span>
            <b className="text-dark-900">{preview.subject}</b>
          </div>
          <iframe title="Email preview" sandbox="" srcDoc={preview.html} className="w-full h-[620px] border-0 bg-surface-canvas" />
        </div>
      </section>
    </div>
  );
};

/* ------------------------------------------------------------ logs */
const LogsPanel = () => {
  const [status, setStatus] = useState('all');
  const [logs, setLogs] = useState([]);
  useEffect(() => {
    API.get(`/admin/email/logs?status=${status}&limit=200`)
      .then(({ data }) => setLogs(data.logs || []))
      .catch((err) => toast.error(errMsg(err, 'Failed to load log.')));
  }, [status]);
  return (
    <div className="space-y-3">
      <select className="input-field text-xs py-1.5 w-40" value={status} onChange={(e) => setStatus(e.target.value)}>
        {['all', 'sent', 'failed', 'skipped'].map((s) => (
          <option key={s} value={s}>
            {s}
          </option>
        ))}
      </select>
      <div className="overflow-x-auto max-h-[600px] overflow-y-auto border border-surface-border rounded-xl bg-white">
        <table className="w-full text-xs">
          <thead className="sticky top-0 bg-white">
            <tr className="text-left text-dark-500 uppercase tracking-wider border-b border-surface-border">
              <th className="py-2 px-3">Time</th>
              <th className="py-2 px-3">To</th>
              <th className="py-2 px-3">Email</th>
              <th className="py-2 px-3">From</th>
              <th className="py-2 px-3">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-surface-border">
            {logs.map((l) => (
              <tr key={l._id} className="align-top">
                <td className="py-2 px-3 font-mono whitespace-nowrap">{when(l.createdAt)}</td>
                <td className="py-2 px-3">{l.toEmail}</td>
                <td className="py-2 px-3">
                  <p className="text-dark-900">{l.subject}</p>
                  <p className="font-mono text-[10px] text-dark-500">
                    {l.templateKey} · {l.purpose}
                  </p>
                </td>
                <td className="py-2 px-3 font-mono">{l.senderEmail || '—'}</td>
                <td className="py-2 px-3">
                  <span
                    className={`px-2 py-0.5 rounded font-bold ${
                      l.status === 'sent' ? 'bg-emerald-50 text-emerald-800' : l.status === 'failed' ? 'bg-rose-50 text-rose-800' : 'bg-gray-100 text-gray-700'
                    }`}
                  >
                    {l.status}
                  </span>
                  {l.errorMessage && <p className="text-rose-700 mt-1 max-w-xs">{l.errorMessage.slice(0, 160)}</p>}
                </td>
              </tr>
            ))}
            {logs.length === 0 && (
              <tr>
                <td colSpan={5} className="py-8 text-center text-dark-500">
                  No emails yet.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};

/* ------------------------------------------------------------ container */
const EmailCenter = ({ adminEmail }) => {
  const [data, setData] = useState(null);
  const [view, setView] = useState('accounts');
  const load = useCallback(async () => {
    try {
      const { data: d } = await API.get('/admin/email');
      setData(d);
    } catch (err) {
      toast.error(errMsg(err, 'Failed to load email settings.'));
    }
  }, []);
  useEffect(() => {
    load();
  }, [load]);

  if (!data) return <p className="text-xs text-dark-500 py-8 text-center">Loading email settings…</p>;
  const s = data.stats7d || {};

  return (
    <div className="bg-white rounded-2xl border border-surface-border shadow-card overflow-hidden">
      <div className="px-6 py-4 border-b border-surface-border flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-dark-900">Email Center</h2>
          <p className="text-xs text-dark-500">
            Last 7 days: <b className="text-emerald-700">{s.sent || 0} sent</b> · <b className="text-rose-700">{s.failed || 0} failed</b> ·{' '}
            {s.skipped || 0} skipped
          </p>
        </div>
        <div className="flex gap-1.5">
          {[
            ['accounts', 'Mailboxes'],
            ['templates', `Templates (${(data.templates || []).length})`],
            ['logs', 'Delivery log'],
          ].map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setView(id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold border ${
                view === id ? 'bg-primary-900 text-white border-primary-900' : 'bg-white border-surface-border text-dark-700'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>
      <div className="p-6">
        {view === 'accounts' && <AccountsPanel data={data} reload={load} adminEmail={adminEmail} />}
        {view === 'templates' && <TemplatesPanel data={data} reload={load} adminEmail={adminEmail} />}
        {view === 'logs' && <LogsPanel />}
      </div>
    </div>
  );
};

export default EmailCenter;
