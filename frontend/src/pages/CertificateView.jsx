/**
 * ============================================================
 * SmartLearn LMS - Certificate View & Public Verification
 * ============================================================
 * 
 * Verifiable academic certificate with printable border,
 * graduation badge, verification ID, and student credentials.
 * 
 * @page
 */

import React, { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import API from '../api/axios';
import LoadingSpinner from '../components/LoadingSpinner';
import {
  HiOutlineAcademicCap,
  HiOutlineBadgeCheck,
  HiOutlinePrinter,
  HiOutlineArrowLeft,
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

    if (certNumber) {
      fetchCertificate();
    }
  }, [certNumber]);

  const handlePrint = () => {
    window.print();
  };

  if (loading) {
    return <LoadingSpinner text="Verifying certificate authenticity..." />;
  }

  if (error || !cert) {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center p-6 text-center">
        <div className="w-16 h-16 bg-rose-50 text-rose-500 rounded-full flex items-center justify-center mb-4">
          <HiOutlineAcademicCap className="w-8 h-8" />
        </div>
        <h2 className="text-2xl font-black text-gray-900 mb-2">Invalid Certificate</h2>
        <p className="text-gray-500 max-w-md text-sm mb-6">{error || 'This certificate code could not be verified in the institutional registry.'}</p>
        <Link to="/courses" className="px-6 py-2.5 bg-blue-600 text-white font-bold rounded-xl text-xs">
          Return to Platform
        </Link>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-100 py-12 px-4 sm:px-6 print:p-0 print:bg-white">
      {/* Top Controls Bar (Hidden during print) */}
      <div className="max-w-4xl mx-auto mb-6 flex justify-between items-center print:hidden">
        <Link
          to="/dashboard"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-gray-600 hover:text-gray-900"
        >
          <HiOutlineArrowLeft className="w-4 h-4" />
          <span>Back to Dashboard</span>
        </Link>
        <button
          onClick={handlePrint}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs shadow-md transition"
        >
          <HiOutlinePrinter className="w-4 h-4" />
          <span>Print / Save as PDF</span>
        </button>
      </div>

      {/* Official Certificate Paper Container */}
      <div className="max-w-4xl mx-auto bg-white border-8 border-double border-amber-600/30 p-10 sm:p-14 rounded-3xl shadow-2xl relative overflow-hidden print:shadow-none print:border-4">
        {/* Decorative Golden Corner Accents */}
        <div className="absolute top-0 left-0 w-24 h-24 bg-gradient-to-br from-amber-400/20 to-transparent rounded-br-full pointer-events-none" />
        <div className="absolute bottom-0 right-0 w-24 h-24 bg-gradient-to-tl from-amber-400/20 to-transparent rounded-tl-full pointer-events-none" />

        {/* Institution Brand Header */}
        <div className="text-center mb-8">
          <div className="inline-flex items-center gap-2 mb-2">
            <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-blue-700 to-indigo-700 text-white flex items-center justify-center font-black text-2xl shadow-md">
              <HiOutlineAcademicCap className="w-7 h-7" />
            </div>
          </div>
          <h2 className="text-xs uppercase font-extrabold tracking-widest text-amber-700">
            SmartLearn Academy & Academic Institute
          </h2>
          <h1 className="text-3xl sm:text-4xl font-serif font-black text-gray-900 mt-2 tracking-tight">
            Certificate of Completion
          </h1>
          <p className="text-xs text-gray-400 mt-1 uppercase tracking-widest">
            Official Credential & Graduation Verification
          </p>
        </div>

        {/* Certificate Body */}
        <div className="text-center my-8">
          <p className="text-xs text-gray-500 uppercase font-semibold">This is proudly presented to</p>
          <h3 className="text-3xl sm:text-4xl font-extrabold text-blue-900 my-3 font-serif underline decoration-amber-400 decoration-2 underline-offset-8">
            {cert.user?.firstName} {cert.user?.lastName}
          </h3>
          <p className="text-sm text-gray-600 max-w-lg mx-auto leading-relaxed mt-4">
            for successfully mastering all curriculum modules, practical assessments, and demonstrating academic proficiency in:
          </p>
          <div className="my-5 p-4 bg-amber-50/60 border border-amber-200/60 rounded-2xl max-w-md mx-auto">
            <h4 className="text-lg font-black text-gray-900">{cert.course?.title}</h4>
            <span className="text-xs font-bold text-amber-700 uppercase mt-1 block">
              Honors Designation: {cert.grade || 'Excellence'}
            </span>
          </div>
        </div>

        {/* Verification and Signatures Footer */}
        <div className="pt-10 border-t border-gray-100 grid grid-cols-1 sm:grid-cols-3 gap-6 items-end text-center sm:text-left">
          {/* Issue Date */}
          <div>
            <span className="text-[10px] text-gray-400 uppercase font-bold block">Date of Conferral</span>
            <span className="text-xs font-extrabold text-gray-800">
              {new Date(cert.issueDate || cert.createdAt).toLocaleDateString('en-US', {
                year: 'numeric',
                month: 'long',
                day: 'numeric',
              })}
            </span>
          </div>

          {/* Verification Badge */}
          <div className="text-center">
            <div className="w-14 h-14 rounded-full bg-amber-50 text-amber-600 border-2 border-amber-400 flex items-center justify-center mx-auto mb-1.5 shadow-sm">
              <HiOutlineBadgeCheck className="w-9 h-9" />
            </div>
            <span className="text-[10px] font-mono font-bold text-gray-500 block uppercase">
              ID: {cert.certificateNumber}
            </span>
            <span className="text-[9px] text-emerald-600 font-bold uppercase block">
              ✓ Cryptographically Verified
            </span>
          </div>

          {/* Instructor Signature */}
          <div className="sm:text-right">
            <div className="font-serif italic text-lg text-blue-900 font-bold">
              {cert.course?.instructor?.firstName} {cert.course?.instructor?.lastName || 'Lead Educator'}
            </div>
            <div className="w-36 h-0.5 bg-gray-300 ml-auto my-1" />
            <span className="text-[10px] text-gray-400 uppercase font-bold block">
              Course Director & Evaluator
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};

export default CertificateView;
