import React, { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import API from '../api/axios';
import { useAuth } from '../context/AuthContext';
import LoadingSpinner from '../components/LoadingSpinner';
import {
  HiOutlineCheckCircle,
  HiOutlineClock,
  HiOutlineXCircle,
  HiOutlineArrowRight,
  HiOutlineArrowLeft,
  HiOutlineCreditCard,
} from 'react-icons/hi';

const extractOrderId = (searchParams) => {
  const direct =
    searchParams.get('order_id') ||
    searchParams.get('orderId') ||
    searchParams.get('sp_order_id');
  if (direct) return direct.trim();

  // Handle gateways that concatenate ?order_id=... onto a query URL
  if (typeof window !== 'undefined' && window.location.search) {
    const match = window.location.search.match(/[?&]order_id=([^&#]+)/i);
    if (match?.[1]) return decodeURIComponent(match[1]).trim();
  }
  return '';
};

const ShurjoPayCallback = ({ mode = 'callback' }) => {
  const [searchParams] = useSearchParams();
  const { refreshUser } = useAuth();
  const orderId = extractOrderId(searchParams);

  const [status, setStatus] = useState(mode === 'cancel' ? 'cancelled' : 'verifying');
  const [message, setMessage] = useState(
    mode === 'cancel'
      ? 'Payment was cancelled on the shurjoPay checkout page.'
      : 'Verifying your shurjoPay transaction with the gateway...'
  );
  const [result, setResult] = useState(null);
  const ranRef = useRef(false);

  useEffect(() => {
    if (ranRef.current) return;
    ranRef.current = true;

    const finalize = async () => {
      if (mode === 'cancel') {
        try {
          const { data } = await API.post('/orders/shurjopay/cancel', { orderId });
          setResult(data);
        } catch {
          // Ignore cancel notification errors
        }
        return;
      }

      if (!orderId) {
        setStatus('failed');
        setMessage('Missing shurjoPay order reference in callback URL.');
        return;
      }

      try {
        const { data } = await API.post('/orders/shurjopay/verify', { orderId });
        setResult(data);
        await refreshUser?.();
        if (data.requiresApproval) {
          setStatus('pending_admin');
          setMessage(
            data.message ||
              'shurjoPay payment verified! Verified Track access unlocks once Admin accepts.'
          );
        } else {
          setStatus('success');
          setMessage(data.message || 'shurjoPay payment verified! Verified Track unlocked.');
        }
      } catch (err) {
        setResult(err.response?.data || null);
        setStatus('failed');
        setMessage(
          err.response?.data?.message || 'Unable to confirm your shurjoPay transaction.'
        );
      }
    };

    finalize();
  }, [mode, orderId, refreshUser]);

  const courseId = result?.course?._id || result?.order?.course || result?.courseId;
  const order = result?.order;
  const verification = result?.verification;

  if (status === 'verifying') {
    return (
      <div className="max-w-xl mx-auto px-4 py-16">
        <div className="bg-white rounded-3xl border border-surface-border shadow-card p-8 text-center">
          <LoadingSpinner text="Verifying shurjoPay payment..." />
          <p className="text-xs text-dark-500 mt-3">
            Please keep this tab open while we confirm your transaction cleanly.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-xl mx-auto px-4 py-12">
      <div className="bg-white rounded-3xl border border-surface-border shadow-card overflow-hidden">
        <div
          className={`px-7 py-6 border-b ${
            status === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-950'
              : status === 'pending_admin'
              ? 'bg-amber-50 border-amber-200 text-amber-950'
              : 'bg-rose-50 border-rose-200 text-rose-950'
          }`}
        >
          <div className="flex items-center gap-3">
            {status === 'success' ? (
              <HiOutlineCheckCircle className="w-9 h-9 text-emerald-600 flex-shrink-0" />
            ) : status === 'pending_admin' ? (
              <HiOutlineClock className="w-9 h-9 text-amber-600 flex-shrink-0" />
            ) : (
              <HiOutlineXCircle className="w-9 h-9 text-rose-600 flex-shrink-0" />
            )}
            <div>
              <span className="text-[11px] font-bold uppercase tracking-wider opacity-75 inline-flex items-center gap-1">
                <HiOutlineCreditCard className="w-3.5 h-3.5" />
                shurjoPay Payment Gateway
              </span>
              <h1 className="text-xl font-extrabold mt-0.5">
                {status === 'success'
                  ? 'Payment Confirmed'
                  : status === 'pending_admin'
                  ? 'Verified — Awaiting Admin Approval'
                  : status === 'cancelled'
                  ? 'Payment Cancelled'
                  : 'Payment Not Verified'}
              </h1>
            </div>
          </div>
        </div>

        <div className="p-7 space-y-5">
          <p className="text-sm text-dark-700 leading-relaxed">{message}</p>

          {(order || verification || orderId) && (
            <div className="rounded-2xl bg-surface-canvas border border-surface-border p-4 space-y-2 text-xs">
              {result?.course?.title && (
                <div className="flex justify-between gap-3">
                  <span className="text-dark-500 font-semibold">Course</span>
                  <span className="font-bold text-dark-900 text-right">{result.course.title}</span>
                </div>
              )}
              {order?.transactionId && (
                <div className="flex justify-between gap-3">
                  <span className="text-dark-500 font-semibold">Merchant TxID</span>
                  <span className="font-mono font-bold text-dark-800">{order.transactionId}</span>
                </div>
              )}
              {(order?.gatewayOrderId || orderId) && (
                <div className="flex justify-between gap-3">
                  <span className="text-dark-500 font-semibold">shurjoPay Order ID</span>
                  <span className="font-mono font-bold text-dark-800">
                    {order?.gatewayOrderId || orderId}
                  </span>
                </div>
              )}
              {verification?.bankTrxId && (
                <div className="flex justify-between gap-3">
                  <span className="text-dark-500 font-semibold">Bank / MFS TrxID</span>
                  <span className="font-mono font-bold text-dark-800">{verification.bankTrxId}</span>
                </div>
              )}
              {verification?.method && (
                <div className="flex justify-between gap-3">
                  <span className="text-dark-500 font-semibold">Channel</span>
                  <span className="font-bold text-dark-800 uppercase">{verification.method}</span>
                </div>
              )}
              {order?.amount !== undefined && (
                <div className="flex justify-between gap-3">
                  <span className="text-dark-500 font-semibold">Course Price</span>
                  <span className="font-mono font-extrabold text-primary-700">
                    ${Number(order.amount || 0).toFixed(2)}
                    {verification?.payableAmount && verification?.currency
                      ? ` (${verification.payableAmount} ${verification.currency})`
                      : ''}
                  </span>
                </div>
              )}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
            {courseId ? (
              <Link
                to={`/courses/${courseId}`}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-surface-border text-xs font-bold text-dark-700 hover:bg-surface-canvas transition"
              >
                <HiOutlineArrowLeft className="w-4 h-4" />
                Back to Course Details
              </Link>
            ) : (
              <Link
                to="/courses"
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-surface-border text-xs font-bold text-dark-700 hover:bg-surface-canvas transition"
              >
                <HiOutlineArrowLeft className="w-4 h-4" />
                Browse Catalog
              </Link>
            )}

            {status === 'success' && courseId ? (
              <Link
                to={`/course/${courseId}/learn`}
                className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-primary-800 hover:bg-primary-900 text-white text-xs font-bold shadow-sm transition"
              >
                <span>Open Classroom</span>
                <HiOutlineArrowRight className="w-4 h-4" />
              </Link>
            ) : status === 'pending_admin' ? (
              <Link
                to="/my-courses"
                className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold shadow-sm transition"
              >
                <span>Go to My Learning</span>
                <HiOutlineArrowRight className="w-4 h-4" />
              </Link>
            ) : null}
          </div>
        </div>
      </div>
    </div>
  );
};

export default ShurjoPayCallback;
