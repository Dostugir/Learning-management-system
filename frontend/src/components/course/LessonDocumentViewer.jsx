/**
 * ============================================================
 * SmartLearn Academy - Inline Lesson File & Document Viewer
 * ============================================================
 *
 * Opens uploaded PDFs, Docs (DOCX, PPTX, XLSX, CSV, MD, TXT, RTF),
 * and HTML files directly inside the Learning Page without leaving
 * the classroom or relying on external third-party viewers.
 */

import React, { useEffect, useMemo, useRef, useState } from 'react';
import ReactMarkdown from 'react-markdown';
import API from '../../api/axios';
import { resolveMediaUrl } from '../../utils/mediaTranscript';
import {
  HiOutlineDocumentText,
  HiOutlineCode,
  HiOutlineExternalLink,
  HiOutlineDownload,
  HiOutlineArrowsExpand,
  HiOutlineChevronLeft,
  HiOutlineChevronRight,
  HiOutlineRefresh,
  HiOutlineSearch,
} from 'react-icons/hi';

const DOC_EXTENSIONS = [
  '.pdf',
  '.html',
  '.htm',
  '.doc',
  '.docx',
  '.ppt',
  '.pptx',
  '.xls',
  '.xlsx',
  '.odt',
  '.odp',
  '.ods',
  '.txt',
  '.md',
  '.markdown',
  '.csv',
  '.rtf',
  '.json',
];

const getUrlExt = (url = '') => {
  const clean = String(url || '').split('?')[0].split('#')[0].trim().toLowerCase();
  const dot = clean.lastIndexOf('.');
  return dot !== -1 ? clean.slice(dot) : '';
};

const isNonVideoMaterialUrl = (url = '', contentType = '') => {
  if (['pdf', 'document', 'html'].includes(contentType)) return true;
  const ext = getUrlExt(url);
  return DOC_EXTENSIONS.includes(ext);
};

const formatBytes = (bytes = 0) => {
  const n = Number(bytes) || 0;
  if (!n) return '';
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${Math.round(n / 1024)} KB`;
  return `${(n / (1024 * 1024)).toFixed(1)} MB`;
};

const badgeForItem = (url = '', fileType = '') => {
  const ext = getUrlExt(url).replace('.', '').toUpperCase();
  if (ext) return ext;
  if (fileType === 'pdf') return 'PDF';
  if (fileType === 'html') return 'HTML';
  return 'DOC';
};

const buildStyledDocxSrcDoc = (htmlContent = '', isDark = false) => `<!doctype html>
<html>
<head>
<meta charset="utf-8" />
<style>
  body {
    margin: 0;
    padding: 28px 32px;
    font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
    line-height: 1.7;
    font-size: 15px;
    color: ${isDark ? '#e2e8f0' : '#1e293b'};
    background: ${isDark ? '#0f172a' : '#ffffff'};
  }
  h1, h2, h3, h4 {
    color: ${isDark ? '#f8fafc' : '#0b2b34'};
    margin-top: 1.4em;
    margin-bottom: 0.5em;
    line-height: 1.3;
  }
  h1 { font-size: 1.75em; border-bottom: 1px solid ${isDark ? '#334155' : '#e2e8f0'}; padding-bottom: 0.3em; }
  p { margin: 0 0 1em; }
  table { border-collapse: collapse; width: 100%; margin: 1.2em 0; font-size: 14px; }
  th, td { border: 1px solid ${isDark ? '#334155' : '#cbd5e1'}; padding: 8px 10px; text-align: left; }
  th { background: ${isDark ? '#1e293b' : '#f1f5f9'}; font-weight: 600; }
  img { max-width: 100%; height: auto; border-radius: 8px; }
  pre, code { background: ${isDark ? '#1e293b' : '#f1f5f9'}; padding: 2px 6px; border-radius: 4px; font-size: 0.9em; }
  blockquote { border-left: 3px solid #0f5257; padding-left: 14px; margin: 1em 0; opacity: 0.9; }
</style>
</head>
<body>${htmlContent || '<p>Empty document.</p>'}</body>
</html>`;

const LessonDocumentViewer = ({ lesson, isDark = false }) => {
  const viewerRef = useRef(null);
  const [selectedIdx, setSelectedIdx] = useState(0);
  const [preview, setPreview] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [pdfBlobUrl, setPdfBlobUrl] = useState('');
  const [tallMode, setTallMode] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);

  // Per-format interactive states
  const [htmlWidth, setHtmlWidth] = useState('100%');
  const [htmlReloadKey, setHtmlReloadKey] = useState(0);
  const [slideIdx, setSlideIdx] = useState(0);
  const [sheetIdx, setSheetIdx] = useState(0);
  const [tableSearch, setTableSearch] = useState('');
  const [wrapText, setWrapText] = useState(true);

  const materials = useMemo(() => {
    if (!lesson) return [];
    const list = [];
    const seen = new Set();

    const primaryUrl = String(lesson.contentUrl || lesson.videoUrl || '').trim();
    if (primaryUrl && isNonVideoMaterialUrl(primaryUrl, lesson.contentType)) {
      const clean = primaryUrl.split('?')[0];
      seen.add(clean);
      list.push({
        id: 'primary-material',
        name: lesson.title || clean.split('/').pop() || 'Lesson Document',
        url: primaryUrl,
        fileType: lesson.contentType || 'document',
        size: 0,
        isPrimary: true,
      });
    }

    if (Array.isArray(lesson.attachments)) {
      lesson.attachments.forEach((att, idx) => {
        if (!att?.url) return;
        const clean = String(att.url).split('?')[0];
        if (seen.has(clean)) return;
        seen.add(clean);
        list.push({
          id: att.id || `att-${idx}`,
          name: att.name || clean.split('/').pop() || `Material ${idx + 1}`,
          url: att.url,
          fileType: att.fileType || 'document',
          size: att.size || 0,
        });
      });
    }

    return list;
  }, [lesson]);

  useEffect(() => {
    setSelectedIdx(0);
    setSlideIdx(0);
    setSheetIdx(0);
    setTableSearch('');
  }, [lesson?._id, materials.length]);

  const activeItem = materials[selectedIdx] || materials[0] || null;
  const activeUrl = activeItem?.url || '';
  const isLocalUpload = activeUrl.startsWith('/uploads/');
  // Local uploads need the signed, short-lived link the preview endpoint returns
  const resolvedDirectUrl = isLocalUpload
    ? (preview?.fileUrl ? resolveMediaUrl(preview.fileUrl) : '')
    : resolveMediaUrl(activeUrl);

  useEffect(() => {
    const onFs = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFs);
    return () => document.removeEventListener('fullscreenchange', onFs);
  }, []);

  // Load parsed preview payload + local PDF blob URL
  useEffect(() => {
    let cancelled = false;
    let createdBlob = '';

    setPreview(null);
    setError('');
    setPdfBlobUrl('');
    setSlideIdx(0);
    setSheetIdx(0);
    setTableSearch('');

    if (!activeItem || !activeUrl) return undefined;

    const loadMaterial = async () => {
      try {
        setLoading(true);
        if (isLocalUpload) {
          const { data } = await API.get('/courses/media/preview-document', {
            params: { url: activeUrl, lessonId: lesson?._id || undefined },
          });
          if (cancelled) return;
          setPreview(data);

          if (data.kind === 'pdf') {
            const pdfRes = await fetch(resolveMediaUrl(data.fileUrl));
            if (pdfRes.ok) {
              const blob = await pdfRes.blob();
              if (!cancelled) {
                createdBlob = URL.createObjectURL(blob);
                setPdfBlobUrl(createdBlob);
              }
            }
          }
        } else {
          // External URL: infer PDF or HTML for direct inline framing
          const ext = getUrlExt(activeUrl);
          if (ext === '.pdf' || activeItem.fileType === 'pdf') {
            setPreview({ kind: 'pdf', fileUrl: activeUrl, external: true });
          } else if (ext === '.html' || ext === '.htm' || activeItem.fileType === 'html') {
            setPreview({ kind: 'external_html', fileUrl: activeUrl });
          } else {
            setPreview({
              kind: 'external_link',
              fileUrl: activeUrl,
              ext,
            });
          }
        }
      } catch (err) {
        if (!cancelled) {
          setError(err.response?.data?.message || 'Unable to open this file inside the Learning Page.');
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    loadMaterial();

    return () => {
      cancelled = true;
      if (createdBlob) URL.revokeObjectURL(createdBlob);
    };
  }, [activeItem?.id, activeUrl, isLocalUpload, lesson?._id]);

  if (materials.length === 0) return null;

  const viewportHeightCls = isFullscreen
    ? 'h-[calc(100vh-110px)]'
    : tallMode
    ? 'h-[760px]'
    : 'h-[580px]';

  const toneCard = isDark
    ? 'bg-[#0e171b] border-slate-800 text-slate-100'
    : 'bg-surface-canvas border-surface-border text-dark-900';

  const toggleFullscreen = () => {
    if (document.fullscreenElement) {
      document.exitFullscreen?.().catch(() => {});
    } else {
      viewerRef.current?.requestFullscreen?.().catch(() => {});
    }
  };

  return (
    <div
      ref={viewerRef}
      className={`mb-6 rounded-2xl border overflow-hidden shadow-sm ${toneCard} ${
        isFullscreen ? 'p-4 rounded-none h-screen flex flex-col' : ''
      }`}
    >
      {/* File Switcher Tabs when Lesson Has Multiple PDFs / Docs / HTML Files */}
      <div className="px-4 py-2.5 border-b border-current/10 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5 min-w-0">
          {materials.map((item, idx) => {
            const active = idx === selectedIdx;
            const extBadge = badgeForItem(item.url, item.fileType);
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setSelectedIdx(idx)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border transition max-w-[240px] ${
                  active
                    ? 'bg-primary-600 border-primary-600 text-white shadow-sm'
                    : isDark
                    ? 'bg-slate-900 border-slate-700 text-slate-300 hover:border-primary-500'
                    : 'bg-white border-surface-border text-dark-700 hover:border-primary-400'
                }`}
                title={item.name}
              >
                {extBadge === 'HTML' ? (
                  <HiOutlineCode className="w-3.5 h-3.5 shrink-0" />
                ) : (
                  <HiOutlineDocumentText className="w-3.5 h-3.5 shrink-0" />
                )}
                <span className="truncate">{item.name}</span>
                <span
                  className={`px-1.5 py-0.5 rounded text-[9px] font-bold shrink-0 ${
                    active
                      ? 'bg-white/20 text-white'
                      : isDark
                      ? 'bg-slate-800 text-slate-300'
                      : 'bg-surface-sand text-dark-600'
                  }`}
                >
                  {extBadge}
                </span>
              </button>
            );
          })}
        </div>

        {/* Viewer Action Toolbar */}
        <div className="flex flex-wrap items-center gap-1.5 shrink-0 text-xs">
          {(preview?.size || activeItem?.size) > 0 && (
            <span className="text-[11px] font-mono opacity-65 px-1">
              {formatBytes(preview?.size || activeItem?.size)}
            </span>
          )}

          {preview?.kind === 'html' && (
            <div className="hidden sm:flex items-center rounded-lg border border-current/15 overflow-hidden text-[10px] font-bold">
              {[
                { label: 'Full', w: '100%' },
                { label: 'Tablet', w: '768px' },
                { label: 'Mobile', w: '390px' },
              ].map((vp) => (
                <button
                  key={vp.label}
                  type="button"
                  onClick={() => setHtmlWidth(vp.w)}
                  className={`px-2 py-1 transition ${
                    htmlWidth === vp.w ? 'bg-primary-600 text-white' : 'opacity-75 hover:opacity-100'
                  }`}
                >
                  {vp.label}
                </button>
              ))}
            </div>
          )}

          {preview?.kind === 'html' && (
            <button
              type="button"
              onClick={() => setHtmlReloadKey((k) => k + 1)}
              className="p-1.5 rounded-lg border border-current/15 hover:bg-black/5 transition"
              title="Reload HTML page"
            >
              <HiOutlineRefresh className="w-3.5 h-3.5" />
            </button>
          )}

          {!isFullscreen && (
            <button
              type="button"
              onClick={() => setTallMode((t) => !t)}
              className="px-2.5 py-1 rounded-lg border border-current/15 text-[11px] font-semibold hover:bg-black/5 transition"
            >
              {tallMode ? 'Compact' : 'Expand'}
            </button>
          )}

          <button
            type="button"
            onClick={toggleFullscreen}
            className="p-1.5 rounded-lg border border-current/15 hover:bg-black/5 transition"
            title="Fullscreen Reader"
          >
            <HiOutlineArrowsExpand className="w-3.5 h-3.5" />
          </button>

          {resolvedDirectUrl && (<>
          <a
            href={resolvedDirectUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-current/15 text-[11px] font-semibold hover:bg-black/5 transition"
            title="Open in new tab"
          >
            <HiOutlineExternalLink className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Open</span>
          </a>

          <a
            href={resolvedDirectUrl}
            download={activeItem?.name || true}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-primary-600 hover:bg-primary-700 text-white text-[11px] font-bold transition"
          >
            <HiOutlineDownload className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Download</span>
          </a>
          </>)}
        </div>
      </div>

      {/* Main Viewer Canvas */}
      <div className={isFullscreen ? 'flex-1 min-h-0 mt-2' : ''}>
        {loading ? (
          <div className={`${viewportHeightCls} flex items-center justify-center text-xs font-semibold opacity-70`}>
            Loading file viewer…
          </div>
        ) : error ? (
          <div className="p-10 text-center space-y-2">
            <p className="text-sm font-semibold text-rose-600">{error}</p>
{resolvedDirectUrl && (
            <a
              href={resolvedDirectUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-xs font-bold text-primary-600 hover:underline"
            >
              Open or download directly instead
            </a>
            )}
          </div>
        ) : preview?.kind === 'pdf' ? (
          <div className={`${viewportHeightCls} w-full bg-slate-800`}>
            <iframe
              key={`${activeItem.id}-${pdfBlobUrl || resolvedDirectUrl}`}
              src={`${pdfBlobUrl || resolvedDirectUrl}#toolbar=1&navpanes=0`}
              title={activeItem.name}
              className="w-full h-full border-0 bg-white"
            />
          </div>
        ) : preview?.kind === 'html' ? (
          <div className={`${viewportHeightCls} w-full bg-slate-200/60 flex justify-center overflow-auto p-2`}>
            <iframe
              key={`${activeItem.id}-${htmlReloadKey}`}
              srcDoc={preview.htmlContent || ''}
              title={activeItem.name}
              sandbox="allow-scripts allow-forms allow-popups"
              style={{ width: htmlWidth, maxWidth: '100%' }}
              className="h-full bg-white border border-surface-border rounded-lg shadow-sm transition-all duration-200"
            />
          </div>
        ) : preview?.kind === 'external_html' ? (
          <div className={`${viewportHeightCls} w-full bg-white`}>
            <iframe
              src={resolvedDirectUrl}
              title={activeItem.name}
              sandbox="allow-scripts allow-forms allow-popups"
              className="w-full h-full border-0 bg-white"
            />
          </div>
        ) : preview?.kind === 'docx' ? (
          <div className={`${viewportHeightCls} w-full`}>
            <iframe
              title={activeItem.name}
              sandbox=""
              srcDoc={buildStyledDocxSrcDoc(preview.htmlContent, isDark)}
              className="w-full h-full border-0"
            />
          </div>
        ) : preview?.kind === 'pptx' ? (
          <div className={`${viewportHeightCls} flex flex-col justify-between p-4 sm:p-6 overflow-y-auto`}>
            {preview.slides?.length > 0 ? (
              (() => {
                const safeIdx = Math.min(slideIdx, preview.slides.length - 1);
                const slide = preview.slides[safeIdx];
                return (
                  <>
                    <div
                      className={`flex-1 rounded-xl border p-6 sm:p-10 shadow-sm flex flex-col justify-center ${
                        isDark ? 'bg-[#142025] border-slate-700' : 'bg-white border-surface-border'
                      }`}
                    >
                      <span className="text-[10px] font-bold uppercase tracking-wider text-primary-600 mb-2">
                        Slide {slide.number} of {preview.slides.length}
                      </span>
                      <h3 className="text-xl sm:text-2xl font-bold mb-4 leading-snug">
                        {slide.title}
                      </h3>
                      {slide.bullets?.length > 0 && (
                        <ul className="space-y-2.5 text-sm sm:text-base list-disc pl-5 opacity-90">
                          {slide.bullets.map((line, i) => (
                            <li key={i}>{line}</li>
                          ))}
                        </ul>
                      )}
                      {slide.notes && (
                        <div className="mt-6 pt-4 border-t border-current/10 text-xs opacity-75 whitespace-pre-wrap">
                          <strong className="uppercase tracking-wider text-[10px] block mb-1">
                            Speaker Notes
                          </strong>
                          {slide.notes}
                        </div>
                      )}
                    </div>

                    <div className="pt-3 flex items-center justify-between gap-2 text-xs">
                      <button
                        type="button"
                        disabled={safeIdx <= 0}
                        onClick={() => setSlideIdx((s) => Math.max(0, s - 1))}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-current/15 font-bold disabled:opacity-40 hover:bg-black/5"
                      >
                        <HiOutlineChevronLeft className="w-4 h-4" />
                        <span>Prev Slide</span>
                      </button>

                      <div className="flex flex-wrap gap-1 justify-center">
                        {preview.slides.map((s, idx) => (
                          <button
                            key={s.number}
                            type="button"
                            onClick={() => setSlideIdx(idx)}
                            className={`w-7 h-7 rounded-md text-[11px] font-bold transition ${
                              idx === safeIdx
                                ? 'bg-primary-600 text-white'
                                : 'border border-current/15 opacity-70 hover:opacity-100'
                            }`}
                          >
                            {s.number}
                          </button>
                        ))}
                      </div>

                      <button
                        type="button"
                        disabled={safeIdx >= preview.slides.length - 1}
                        onClick={() => setSlideIdx((s) => Math.min(preview.slides.length - 1, s + 1))}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-current/15 font-bold disabled:opacity-40 hover:bg-black/5"
                      >
                        <span>Next Slide</span>
                        <HiOutlineChevronRight className="w-4 h-4" />
                      </button>
                    </div>
                  </>
                );
              })()
            ) : (
              <div className="h-full flex items-center justify-center text-xs opacity-70">
                No readable slide text extracted. Click Download to open the presentation file.
              </div>
            )}
          </div>
        ) : preview?.kind === 'xlsx' || preview?.kind === 'csv' ? (
          (() => {
            const sheets =
              preview.kind === 'xlsx'
                ? preview.sheets || []
                : [{ name: 'Data', rows: preview.rows || [] }];
            const safeSheet = sheets[Math.min(sheetIdx, Math.max(0, sheets.length - 1))] || {
              name: 'Sheet',
              rows: [],
            };
            const allRows = safeSheet.rows || [];
            const headerRow = allRows[0] || [];
            const dataRows = allRows.slice(1).filter((r) =>
              !tableSearch.trim()
                ? true
                : r.some((cell) =>
                    String(cell || '').toLowerCase().includes(tableSearch.trim().toLowerCase())
                  )
            );
            return (
              <div className={`${viewportHeightCls} flex flex-col`}>
                <div className="px-4 py-2 border-b border-current/10 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap gap-1.5">
                    {sheets.map((s, idx) => (
                      <button
                        key={s.name}
                        type="button"
                        onClick={() => setSheetIdx(idx)}
                        className={`px-2.5 py-1 rounded-md text-xs font-bold transition ${
                          idx === sheetIdx
                            ? 'bg-primary-600 text-white'
                            : 'border border-current/15 opacity-75 hover:opacity-100'
                        }`}
                      >
                        {s.name}
                      </button>
                    ))}
                  </div>
                  <div className="relative">
                    <HiOutlineSearch className="w-3.5 h-3.5 absolute left-2.5 top-2 opacity-50" />
                    <input
                      type="text"
                      value={tableSearch}
                      onChange={(e) => setTableSearch(e.target.value)}
                      placeholder="Filter rows…"
                      className={`pl-7 pr-2.5 py-1 rounded-lg border text-xs outline-none ${
                        isDark ? 'bg-slate-900 border-slate-700' : 'bg-white border-surface-border'
                      }`}
                    />
                  </div>
                </div>

                <div className="flex-1 overflow-auto">
                  {allRows.length > 0 ? (
                    <table className="w-full text-xs border-collapse text-left">
                      <thead className={isDark ? 'bg-slate-800 sticky top-0' : 'bg-surface-sand sticky top-0'}>
                        <tr>
                          <th className="px-3 py-2 border-b border-r border-current/10 font-mono text-[10px] opacity-60">
                            #
                          </th>
                          {headerRow.map((col, ci) => (
                            <th key={ci} className="px-3 py-2 border-b border-r border-current/10 font-bold whitespace-nowrap">
                              {col || `Col ${ci + 1}`}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-current/10">
                        {dataRows.map((row, ri) => (
                          <tr key={ri} className="hover:bg-primary-500/5">
                            <td className="px-3 py-1.5 border-r border-current/10 font-mono text-[10px] opacity-60">
                              {ri + 1}
                            </td>
                            {headerRow.map((_, ci) => (
                              <td key={ci} className="px-3 py-1.5 border-r border-current/10 whitespace-nowrap">
                                {row[ci] ?? ''}
                              </td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  ) : (
                    <div className="p-8 text-center text-xs opacity-65">No rows found in this sheet.</div>
                  )}
                </div>
              </div>
            );
          })()
        ) : preview?.kind === 'markdown' ? (
          <div className={`${viewportHeightCls} overflow-y-auto p-6 sm:p-8`}>
            <div className={`prose max-w-none text-sm leading-relaxed ${isDark ? 'prose-invert' : ''}`}>
              <ReactMarkdown>{preview.textContent || ''}</ReactMarkdown>
            </div>
          </div>
        ) : preview?.kind === 'text' ? (
          <div className={`${viewportHeightCls} flex flex-col`}>
            <div className="px-4 py-1.5 border-b border-current/10 flex justify-end">
              <button
                type="button"
                onClick={() => setWrapText((w) => !w)}
                className="text-[11px] font-semibold opacity-75 hover:opacity-100 underline"
              >
                {wrapText ? 'Disable word wrap' : 'Enable word wrap'}
              </button>
            </div>
            <pre
              className={`flex-1 overflow-auto p-5 text-xs sm:text-sm font-mono leading-relaxed ${
                wrapText ? 'whitespace-pre-wrap break-words' : 'whitespace-pre'
              }`}
            >
              {preview.textContent || ''}
            </pre>
          </div>
        ) : (
          <div className="p-10 text-center space-y-3">
            <HiOutlineDocumentText className="w-10 h-10 mx-auto text-primary-600 opacity-80" />
            <p className="text-sm font-semibold">{activeItem.name}</p>
            <p className="text-xs opacity-75 max-w-md mx-auto">
              {preview?.message || 'This file format can be opened or downloaded directly below.'}
            </p>
            <div className="flex justify-center gap-2 pt-1">
              <a
                href={resolvedDirectUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="btn-outline text-xs py-2 px-4"
              >
                Open File
              </a>
              <a
                href={resolvedDirectUrl}
                download={activeItem.name || true}
                className="btn-primary text-xs py-2 px-4"
              >
                Download
              </a>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default LessonDocumentViewer;
