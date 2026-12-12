/**
 * ============================================================
 * SmartLearn Academy - Verified Academic Diploma & Verification
 * ============================================================
 */

import React, { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import API from '../../api/axios';
import LoadingSpinner from '../../components/common/LoadingSpinner';
import toast from 'react-hot-toast';
import {
  HiOutlineAcademicCap,
  HiOutlineBadgeCheck,
  HiOutlinePrinter,
  HiOutlineArrowLeft,
  HiOutlineShare,
} from 'react-icons/hi';

const CertificateView = () => {
  const { certNumber } = useParams();
  const [cert, setCert] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const fetchCertificate = async () => {
      try {
        setLoading(true);
        const { data } = await API.get(`/enrollments/verify-certificate/${certNumber}`);
        setCert(data.certificate);
      } catch (err) {
        setError(err.response?.data?.message || 'Certificate verification failed.');
      } finally {
        setLoading(false);
      }
    };

    if (certNumber) fetchCertificate();
  }, [certNumber]);

  const handleCopyShareLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      toast.success('Verification URL copied for LinkedIn / Resume!');
    } catch {
      toast.error('Copy failed.');
    }
  };

  if (loading) return <LoadingSpinner text="Verifying credential registry..." />;

  if (error || !cert) {
    return (
      <div className="min-h-screen bg-surface-canvas flex flex-col items-center justify-center p-6 text-center">
        <div className="w-16 h-16 bg-rose-50 text-rose-700 rounded-full flex items-center justify-center mb-4">
          <HiOutlineAcademicCap className="w-8 h-8" />
        </div>
        <h2 className="font-display text-2xl font-semibold text-dark-900 mb-2">
          Credential Not Found
        </h2>
        <p className="text-dark-500 max-w-md text-sm mb-6">
          {error || 'This verification ID does not match an active credential.'}
        </p>
        <Link to="/courses" className="btn-primary text-xs">
          Return to Catalog
        </Link>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-surface-sand py-12 px-4 sm:px-6 print:p-0 print:bg-white">
      {/* Controls Bar */}
      <div className="max-w-4xl mx-auto mb-6 flex flex-wrap justify-between items-center gap-3 print:hidden">
        <Link
          to="/dashboard"
          className="inline-flex items-center gap-1.5 text-xs font-bold text-dark-700 hover:text-dark-900"
        >
          <HiOutlineArrowLeft className="w-4 h-4" />
          <span>Back to Dashboard</span>
        </Link>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={handleCopyShareLink}
            className="btn-outline text-xs py-2"
          >
            <HiOutlineShare className="w-4 h-4 text-primary-600" />
            <span>Copy Verification Link</span>
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="btn-primary text-xs py-2"
          >
            <HiOutlinePrinter className="w-4 h-4" />
            <span>Print / Save PDF</span>
          </button>
        </div>
      </div>

      {/* Diploma Frame */}
      <div className="max-w-4xl mx-auto bg-white border-[10px] border-double border-primary-900/20 p-10 sm:p-16 rounded-2xl shadow-modal relative overflow-hidden print:shadow-none print:border-4">
        {/* Top Accent Strip */}
        <div className="absolute top-0 inset-x-0 h-2 bg-gradient-to-r from-primary-900 via-gold-500 to-primary-900" />

        <div className="text-center mb-10">
          <div className="w-12 h-12 rounded-xl bg-primary-900 text-gold-300 flex items-center justify-center mx-auto mb-3 shadow-sm">
            <HiOutlineAcademicCap className="w-7 h-7" />
          </div>
          <p className="text-xs uppercase font-extrabold tracking-[0.22em] text-primary-700">
            {cert.course?.institutionName || 'SmartLearn Academy'}
          </p>
          <h1 className="font-display text-3xl sm:text-5xl font-semibold text-dark-900 mt-2">
            Verified Certificate of Completion
          </h1>
        </div>

        <div className="text-center my-8">
          <p className="text-xs text-dark-500 uppercase tracking-widest font-semibold">
            This credential is officially conferred upon
          </p>
          <h2 className="font-display text-3xl sm:text-5xl font-semibold text-primary-900 my-4 underline decoration-gold-400 decoration-2 underline-offset-8">
            {cert.user?.firstName} {cert.user?.lastName}
          </h2>
          <p className="text-sm text-dark-600 max-w-lg mx-auto leading-relaxed mt-4">
            for successfully completing all instructional modules, verified assessments, and demonstrating mastery in:
          </p>

          <div className="my-6 p-5 bg-surface-canvas border border-gold-200 rounded-xl max-w-lg mx-auto">
            <h3 className="font-display text-xl sm:text-2xl font-semibold text-dark-900">
              {cert.course?.title}
            </h3>
            <span className="text-xs font-bold text-gold-700 uppercase tracking-wider mt-1.5 block">
              Standing: {cert.grade || 'Completed with Distinction'}
            </span>
          </div>
        </div>

        {/* Footer Registry Metadata */}
        <div className="pt-10 border-t border-surface-border grid grid-cols-1 sm:grid-cols-3 gap-6 items-end text-center sm:text-left">
          <div>
            <span className="text-[10px] text-dark-500 uppercase font-bold block">
              Date of Conferral
            </span>
            <span className="text-xs font-bold text-dark-900">
              {new Date(cert.issueDate || cert.createdAt).toLocaleDateString('en-US', {
                year: 'numeric',
                month: 'long',
                day: 'numeric',
              })}
            </span>
          </div>

          <div className="text-center">
            <div className="w-14 h-14 rounded-full bg-gold-50 text-gold-600 border-2 border-gold-400 flex items-center justify-center mx-auto mb-1.5">
              <HiOutlineBadgeCheck className="w-8 h-8" />
            </div>
            <span className="text-[11px] font-mono font-bold text-dark-700 block">
              {cert.certificateNumber}
            </span>
            <span className="text-[10px] text-secondary-600 font-bold uppercase block">
              Verified Public Registry
            </span>
          </div>

          <div className="sm:text-right">
            <div className="font-display italic text-lg text-primary-900 font-semibold">
              {cert.course?.instructor?.firstName} {cert.course?.instructor?.lastName || 'Faculty Lead'}
            </div>
            <div className="w-36 h-0.5 bg-surface-border sm:ml-auto mx-auto my-1" />
            <span className="text-[10px] text-dark-500 uppercase font-bold block">
              Course Director &amp; Evaluator
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};

export default CertificateView;
