/**
 * SmartLearn LMS - Instructor payout panel
 * Shows the withdrawable balance (completed 90 % earnings minus payouts in
 * progress or paid), lets the instructor request a payout to bKash / Nagad /
 * bank, and lists payout history with Admin decisions and transfer references.
 */
import React, { useCallback, useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import API from '../../api/axios';

const money = (n) => `$${Number(n || 0).toFixed(2)}`;
const PILL = {
  requested: 'bg-amber-100 text-amber-800',
  approved: 'bg-primary-100 text-primary-800',
  paid: 'bg-emerald-100 text-emerald-800',
  rejected: 'bg-rose-100 text-rose-800',
};

const PayoutPanel = () => {
  const [data, setData] = useState(null);
  const [form, setForm] = useState({ amount: '', method: 'bkash', accountRef: '' });
  const [sending, setSending] = useState(false);

  const load = useCallback(async () => {
    try {
      const { data: d } = await API.get('/payouts/my');
      setData(d);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to load payouts.');
    }
  }, []);
  useEffect(() => {
    load();
  }, [load]);

  const submit = async (e) => {
    e.preventDefault();
    try {
      setSending(true);
      const { data: d } = await API.post('/payouts', { ...form, amount: Number(form.amount) });
      toast.success(d.message);
      setForm((f) => ({ ...f, amount: '' }));
      load();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Payout request failed.');
    } finally {
      setSending(false);
    }
  };

  if (!data) return null;
  const b = data.balance;
  const hasOpen = (data.payouts || []).some((p) => p.status === 'requested');

  return (
    <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden" id="payouts">
      <div className="px-6 py-4 border-b border-gray-100">
        <h3 className="text-base font-bold text-gray-900">Payouts</h3>
        <p className="text-xs text-gray-500">
          Withdraw your 90 % share of completed sales transferred from Admin account. The Admin approves payout requests and records the transfer reference.
        </p>
      </div>
      <div className="p-6 grid grid-cols-1 lg:grid-cols-5 gap-6">
        <div className="lg:col-span-2 space-y-4">
          <div className="grid grid-cols-2 gap-3">
            {[
              ['Available', b.available, 'bg-emerald-50 text-emerald-900'],
              ['In progress', b.inProgress, 'bg-amber-50 text-amber-900'],
              ['Paid out', b.paidOut, 'bg-surface-canvas text-dark-900'],
              ['Total earned', b.totalEarned, 'bg-surface-canvas text-dark-900'],
            ].map(([label, v, cls]) => (
              <div key={label} className={`rounded-xl p-3 border border-gray-100 ${cls}`}>
                <p className="text-[11px] font-bold uppercase tracking-wider opacity-70">{label}</p>
                <p className="text-xl font-mono font-extrabold">{money(v)}</p>
              </div>
            ))}
          </div>
          {!data.canReceivePayment ? (
            <p className="text-xs p-3 rounded-lg bg-rose-50 text-rose-800">
              Your account is not currently permitted to receive payments. Contact the Admin.
            </p>
          ) : hasOpen ? (
            <p className="text-xs p-3 rounded-lg bg-amber-50 text-amber-900">You have a payout request awaiting Admin review.</p>
          ) : (
            <form onSubmit={submit} className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <label className="block">
                  <span className="text-xs font-bold text-gray-700 uppercase">Amount ($)</span>
                  <input
                    type="number"
                    step="0.01"
                    min={data.minPayoutAmount || 0}
                    max={b.available}
                    required
                    className="input-field text-sm mt-1"
                    value={form.amount}
                    onChange={(e) => setForm({ ...form, amount: e.target.value })}
                    placeholder={`max ${b.available}`}
                  />
                </label>
                <label className="block">
                  <span className="text-xs font-bold text-gray-700 uppercase">Method</span>
                  <select
                    className="input-field text-sm mt-1"
                    value={form.method}
                    onChange={(e) => setForm({ ...form, method: e.target.value })}
                  >
                    <option value="bkash">bKash</option>
                    <option value="nagad">Nagad</option>
                    <option value="bank">Bank transfer</option>
                  </select>
                </label>
              </div>
              <label className="block">
                <span className="text-xs font-bold text-gray-700 uppercase">
                  {form.method === 'bank' ? 'Bank account (name · number · branch)' : 'Mobile wallet number'}
                </span>
                <input
                  required
                  minLength={5}
                  className="input-field text-sm mt-1"
                  value={form.accountRef}
                  onChange={(e) => setForm({ ...form, accountRef: e.target.value })}
                  placeholder={form.method === 'bank' ? 'A. Rahman · 1234567890 · Dhanmondi' : '01XXXXXXXXX'}
                />
              </label>
              <button
                type="submit"
                disabled={sending || b.available < (data.minPayoutAmount || 0)}
                className="btn-primary w-full text-xs"
              >
                {sending ? 'Submitting…' : 'Request payout'}
              </button>
              <p className="text-[11px] text-gray-500">
                Minimum payout {money(data.minPayoutAmount)}. Refunded orders are excluded automatically.
              </p>
            </form>
          )}
        </div>
        <div className="lg:col-span-3">
          <h4 className="text-xs font-bold uppercase tracking-wider text-gray-600 mb-2">History</h4>
          {(data.payouts || []).length === 0 ? (
            <p className="text-xs text-gray-500 py-6 text-center">No payout requests yet.</p>
          ) : (
            <div className="divide-y divide-gray-100">
              {data.payouts.map((p) => (
                <div key={p._id} className="py-2.5 flex items-center justify-between gap-3 text-xs">
                  <div>
                    <p className="font-bold text-gray-900">
                      {money(p.amount)} · <span className="uppercase">{p.method}</span>
                    </p>
                    <p className="text-gray-500">
                      {new Date(p.createdAt).toLocaleDateString()} · {p.accountRef}
                      {p.payoutReference ? ` · ref ${p.payoutReference}` : ''}
                    </p>
                    {p.adminNote && <p className="text-gray-500 italic">“{p.adminNote}”</p>}
                  </div>
                  <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${PILL[p.status] || ''}`}>
                    {p.status}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default PayoutPanel;
