/**
 * ============================================================
 * SmartLearn LMS - Protected, transcript-synchronised lecture player
 * ============================================================
 *
 * Playback
 *  • Local lecture videos stream through short-lived signed URLs from
 *    /api/media (refreshed automatically before they expire)
 *  • Speed control, ±10 s skip and keyboard shortcuts (Space/K, J, L, C, F)
 *
 * Protection (deterrents — browsers cannot fully block OS screen capture)
 *  • No download button, no picture-in-picture, no right-click menu
 *  • Moving watermark with the viewer's name, email and ID
 *  • Pauses and blurs when the tab or window loses focus
 *  • Blanks the frame and logs PrintScreen / capture shortcuts
 *
 * Transcript
 *  • Lines view: time-coded cues, active line highlighted and kept centred
 *  • Reading view: cues grouped into speaker paragraphs, active words highlighted
 *  • Speaker labels, line breaks, bold / italic / underline, [sound cues]
 *  • Search with match highlighting; click anything to seek
 */

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  HiOutlinePlay,
  HiOutlinePause,
  HiOutlineRefresh,
  HiOutlineChevronLeft,
  HiOutlineChevronRight,
  HiOutlineSearch,
  HiOutlineLockClosed,
  HiOutlineShieldCheck,
} from 'react-icons/hi';
import API from '../api/axios';
import {
  resolveMediaUrl,
  isYouTubeUrl,
  isLocalMediaPath,
  formatCueTime,
  parseTranscriptClient,
  normalizeStoredCues,
  formatCueSegments,
  cuePlainText,
  groupCuesIntoParagraphs,
} from '../utils/mediaTranscript';

const SPEEDS = [0.75, 1, 1.25, 1.5, 1.75, 2];

const getEmbedVideoUrl = (url = '') => {
  if (!url) return '';
  if (url.includes('youtube.com/watch?v=')) {
    const vid = url.split('watch?v=')[1]?.split('&')[0];
    return `https://www.youtube-nocookie.com/embed/${vid}?rel=0&modestbranding=1`;
  }
  if (url.includes('youtu.be/')) {
    const vid = url.split('youtu.be/')[1]?.split('?')[0];
    return `https://www.youtube-nocookie.com/embed/${vid}?rel=0&modestbranding=1`;
  }
  return url;
};

/* ---------------------------------------------------------------- text rendering */
const Highlight = ({ text, query }) => {
  if (!query) return text;
  const q = query.toLowerCase();
  const parts = [];
  let i = 0;
  const lower = text.toLowerCase();
  while (i < text.length) {
    const hit = lower.indexOf(q, i);
    if (hit === -1) {
      parts.push(text.slice(i));
      break;
    }
    if (hit > i) parts.push(text.slice(i, hit));
    parts.push(
      <mark key={hit} className="bg-amber-200 text-inherit rounded px-0.5">
        {text.slice(hit, hit + q.length)}
      </mark>
    );
    i = hit + q.length;
  }
  return parts;
};

/** Renders a cue's safe segments (bold / italic / underline / sound cues / line breaks). */
const CueText = ({ text, query = '' }) =>
  formatCueSegments(text).map((seg, i) => {
    if (seg.br) return <br key={i} />;
    const cls = [
      seg.bold ? 'font-bold' : '',
      seg.italic ? 'italic' : '',
      seg.underline ? 'underline' : '',
      seg.sound ? 'italic opacity-60 text-[0.92em]' : '',
    ]
      .filter(Boolean)
      .join(' ');
    return (
      <span key={i} className={cls || undefined}>
        <Highlight text={seg.text} query={query} />
      </span>
    );
  });

/* ---------------------------------------------------------------- signed source */
const useLectureSource = (lesson, rawPath) => {
  const [state, setState] = useState({ url: '', loading: false, error: '', protection: null, watermark: '', expiresAt: null });
  const isYT = isYouTubeUrl(rawPath);
  const needsSigning = !isYT && (lesson?.protectedVideo || isLocalMediaPath(rawPath));

  const fetchSource = useCallback(async () => {
    if (!needsSigning) {
      setState({ url: rawPath ? resolveMediaUrl(rawPath) : '', loading: false, error: '', protection: null, watermark: '', expiresAt: null });
      return null;
    }
    if (!localStorage.getItem('smartlearn_token')) {
      setState((s) => ({ ...s, loading: false, error: 'Sign in to watch this lecture.' }));
      return null;
    }
    setState((s) => ({ ...s, loading: true, error: '' }));
    try {
      const { data } = lesson?._id
        ? await API.get(`/media/lessons/${lesson._id}/token`)
        : await API.get(`/media/preview-token?file=${encodeURIComponent(rawPath.split('/').pop())}`);
      const next = {
        url: resolveMediaUrl(data.streamUrl),
        loading: false,
        error: '',
        protection: data.protection || null,
        watermark: data.watermark || '',
        expiresAt: data.expiresAt ? new Date(data.expiresAt).getTime() : null,
      };
      setState(next);
      return next;
    } catch (err) {
      setState((s) => ({
        ...s,
        loading: false,
        url: '',
        error: err.response?.data?.message || 'This lecture could not be loaded.',
      }));
      return null;
    }
  }, [lesson?._id, lesson?.protectedVideo, rawPath, needsSigning]);

  useEffect(() => {
    fetchSource();
  }, [fetchSource]);

  return { ...state, needsSigning, refresh: fetchSource };
};

/* ================================================================= component */
const VideoTranscriptPlayer = ({ lesson, isDark = false }) => {
  const videoRef = useRef(null);
  const frameRef = useRef(null);
  const listContainerRef = useRef(null);
  const activeItemRef = useRef(null);
  const pauseTargetRef = useRef(null);
  const resumeRef = useRef(null);

  const [currentTime, setCurrentTime] = useState(0);
  const [videoDurationSec, setVideoDurationSec] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [autoScroll, setAutoScroll] = useState(true);
  const [showCaptions, setShowCaptions] = useState(true);
  const [stepByLine, setStepByLine] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [view, setView] = useState('lines');
  const [speed, setSpeed] = useState(1);
  const [shield, setShield] = useState(''); // '', 'blur', 'blank'

  const rawPath = lesson?.contentUrl || lesson?.videoUrl || '';
  const source = useLectureSource(lesson, rawPath);
  const mediaUrl = source.url;
  const isYT = isYouTubeUrl(rawPath);
  const protection = source.protection;

  const report = useCallback(
    (event, detail = '') => {
      if (!source.needsSigning) return;
      API.post('/media/events', { lessonId: lesson?._id || null, event, detail }).catch(() => {});
    },
    [lesson?._id, source.needsSigning]
  );

  // Reset player state when the lesson changes
  useEffect(() => {
    setCurrentTime(0);
    setVideoDurationSec(0);
    setIsPlaying(false);
    pauseTargetRef.current = null;
    setSearchQuery('');
    setShield('');
  }, [lesson?._id]);

  /* ---------- cues */
  const cues = useMemo(() => {
    const stored = Array.isArray(lesson?.transcriptCues) ? lesson.transcriptCues : [];
    const hasExplicitTiming = /\d{1,2}:\d{2}/.test(lesson?.transcriptText || '');
    if (lesson?.transcriptText && (stored.length === 0 || (!hasExplicitTiming && videoDurationSec > 0))) {
      return parseTranscriptClient(lesson.transcriptText, videoDurationSec || Number(lesson?.duration || 10) * 60);
    }
    if (stored.length > 0) {
      // Re-parse raw VTT/SRT client-side when available so speakers & emphasis survive
      if (lesson?.transcriptText && hasExplicitTiming) {
        const parsed = parseTranscriptClient(lesson.transcriptText, videoDurationSec);
        if (parsed.length) return parsed;
      }
      return normalizeStoredCues(stored);
    }
    return [];
  }, [lesson?._id, lesson?.transcriptCues, lesson?.transcriptText, lesson?.duration, videoDurationSec]);

  const activeIndex = useMemo(() => {
    if (cues.length === 0) return -1;
    const exact = cues.findIndex((c) => currentTime >= c.start && currentTime < c.end);
    if (exact !== -1) return exact;
    if (currentTime >= cues[cues.length - 1].end) return cues.length - 1;
    return -1;
  }, [cues, currentTime]);
  const activeCue = activeIndex >= 0 ? cues[activeIndex] : null;

  const query = searchQuery.trim();
  const filteredCues = useMemo(() => {
    if (!query) return cues;
    const q = query.toLowerCase();
    return cues.filter((c) => cuePlainText(c.text).toLowerCase().includes(q) || c.speaker?.toLowerCase().includes(q));
  }, [cues, query]);
  const paragraphs = useMemo(() => groupCuesIntoParagraphs(cues), [cues]);
  const hasSpeakers = cues.some((c) => c.speaker);

  // Keep the active line / sentence centred in the transcript panel
  useEffect(() => {
    if (!autoScroll || !listContainerRef.current || !activeItemRef.current) return;
    const container = listContainerRef.current;
    const el = activeItemRef.current;
    const targetTop = el.offsetTop - container.clientHeight / 2 + el.clientHeight / 2;
    container.scrollTo({ top: Math.max(0, targetTop), behavior: 'smooth' });
  }, [activeIndex, autoScroll, view]);

  /* ---------- playback helpers */
  const seekTo = (t, play = true) => {
    if (!videoRef.current) return;
    videoRef.current.currentTime = Math.max(0, t + 0.01);
    if (play) videoRef.current.play().catch(() => {});
  };

  const playCueIndex = (idx) => {
    if (idx < 0 || idx >= cues.length || !videoRef.current) return;
    pauseTargetRef.current = stepByLine ? cues[idx].end : null;
    seekTo(cues[idx].start);
  };

  const togglePlay = useCallback(() => {
    const v = videoRef.current;
    if (!v) return;
    if (!v.paused) {
      v.pause();
      pauseTargetRef.current = null;
      return;
    }
    const idx = activeIndex >= 0 ? activeIndex : 0;
    pauseTargetRef.current = stepByLine && cues[idx] ? cues[idx].end : null;
    setShield('');
    v.play().catch(() => {});
  }, [activeIndex, cues, stepByLine]);

  const handleTimeUpdate = () => {
    const v = videoRef.current;
    if (!v) return;
    setCurrentTime(v.currentTime || 0);
    if (stepByLine && pauseTargetRef.current !== null && v.currentTime >= pauseTargetRef.current) {
      v.pause();
      pauseTargetRef.current = null;
    }
  };

  useEffect(() => {
    if (videoRef.current) videoRef.current.playbackRate = speed;
  }, [speed, mediaUrl]);

  /* ---------- signed URL refresh (before expiry, keeping position) */
  useEffect(() => {
    if (!source.needsSigning || !source.expiresAt) return undefined;
    const wait = Math.max(15000, source.expiresAt - Date.now() - 60000);
    const t = setTimeout(() => {
      const v = videoRef.current;
      resumeRef.current = v ? { time: v.currentTime, play: !v.paused } : null;
      source.refresh();
    }, wait);
    return () => clearTimeout(t);
  }, [source.expiresAt, source.needsSigning, source.refresh]);

  const handleLoadedMetadata = () => {
    const v = videoRef.current;
    if (!v) return;
    if (v.duration && Number.isFinite(v.duration)) setVideoDurationSec(v.duration);
    v.playbackRate = speed;
    if (resumeRef.current) {
      v.currentTime = resumeRef.current.time;
      if (resumeRef.current.play) v.play().catch(() => {});
      resumeRef.current = null;
    }
  };

  const handleVideoError = () => {
    // Expired / revoked link: fetch a fresh one once and resume
    if (!source.needsSigning || source.loading) return;
    const v = videoRef.current;
    resumeRef.current = { time: v?.currentTime || currentTime, play: isPlaying };
    source.refresh();
  };

  /* ---------- protection deterrents */
  const protectedMode = source.needsSigning && !isYT;
  useEffect(() => {
    if (!protectedMode) return undefined;
    const pauseOnSwitch = protection?.pauseOnTabSwitch !== false;
    const onVisibility = () => {
      if (document.hidden && videoRef.current && !videoRef.current.paused) {
        report('tab_hidden');
        if (pauseOnSwitch) {
          videoRef.current.pause();
          setShield('blur');
        }
      }
    };
    const onBlur = () => {
      if (videoRef.current && !videoRef.current.paused && pauseOnSwitch) {
        report('window_blur');
        videoRef.current.pause();
        setShield('blur');
      }
    };
    const onKey = (e) => {
      const k = e.key;
      const isCapture =
        k === 'PrintScreen' ||
        (e.metaKey && e.shiftKey && ['3', '4', '5', 's', 'S'].includes(k)) ||
        (e.ctrlKey && e.shiftKey && ['s', 'S'].includes(k) && e.altKey);
      if (isCapture) {
        report('capture_key', k);
        videoRef.current?.pause();
        setShield('blank');
        if (navigator.clipboard?.writeText) navigator.clipboard.writeText(' ').catch(() => {});
      }
    };
    const onFsChange = () => {
      if (!document.fullscreenElement && videoRef.current && !videoRef.current.paused) report('fullscreen_exit');
    };
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('blur', onBlur);
    window.addEventListener('keyup', onKey);
    window.addEventListener('keydown', onKey);
    document.addEventListener('fullscreenchange', onFsChange);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('blur', onBlur);
      window.removeEventListener('keyup', onKey);
      window.removeEventListener('keydown', onKey);
      document.removeEventListener('fullscreenchange', onFsChange);
    };
  }, [protectedMode, protection?.pauseOnTabSwitch, report]);

  /* ---------- keyboard shortcuts (when the player area has focus) */
  const onPlayerKeyDown = (e) => {
    if (['INPUT', 'TEXTAREA', 'SELECT'].includes(e.target.tagName)) return;
    const v = videoRef.current;
    if (!v) return;
    switch (e.key) {
      case ' ':
      case 'k':
      case 'K':
        e.preventDefault();
        togglePlay();
        break;
      case 'j':
      case 'J':
      case 'ArrowLeft':
        e.preventDefault();
        seekTo(Math.max(0, v.currentTime - 10), !v.paused);
        break;
      case 'l':
      case 'L':
      case 'ArrowRight':
        e.preventDefault();
        seekTo(v.currentTime + 10, !v.paused);
        break;
      case 'c':
      case 'C':
        setShowCaptions((x) => !x);
        break;
      case 'f':
      case 'F':
        if (document.fullscreenElement) document.exitFullscreen?.();
        else frameRef.current?.requestFullscreen?.();
        break;
      default:
    }
  };

  /* ---------- render */
  const hasVideo = Boolean(rawPath || lesson?.protectedVideo);
  if (!hasVideo && cues.length === 0) return null;
  const panelTone = isDark ? 'bg-[#0e171b] border-slate-800 text-slate-100' : 'bg-surface-canvas border-surface-border text-dark-900';
  const showWatermark = protectedMode && protection?.watermark !== false && source.watermark;

  return (
    <div className="mb-6 space-y-4">
      <div className={`grid grid-cols-1 ${cues.length > 0 ? 'lg:grid-cols-12' : ''} gap-4 items-stretch`}>
        {/* ---------------- Video frame */}
        <div
          className={cues.length > 0 ? 'lg:col-span-8 flex flex-col gap-2.5' : 'flex flex-col gap-2.5'}
          tabIndex={-1}
          onKeyDown={onPlayerKeyDown}
        >
          {hasVideo && (
            <div
              ref={frameRef}
              className={`relative aspect-video w-full rounded-xl overflow-hidden bg-black border border-surface-border shadow-sm ${
                protectedMode ? 'protected-media' : ''
              }`}
              onContextMenu={(e) => {
                if (protectedMode) {
                  e.preventDefault();
                  report('context_menu');
                }
              }}
            >
              {isYT ? (
                <iframe
                  src={getEmbedVideoUrl(rawPath)}
                  title={lesson.title}
                  className="w-full h-full border-0"
                  allow="accelerometer; autoplay; encrypted-media; gyroscope"
                  allowFullScreen
                />
              ) : source.error ? (
                <div className="w-full h-full flex flex-col items-center justify-center gap-2 text-center p-6 text-slate-200">
                  <HiOutlineLockClosed className="w-8 h-8 opacity-70" />
                  <p className="text-sm font-semibold">{source.error}</p>
                  <button type="button" onClick={() => source.refresh()} className="text-xs underline opacity-80">
                    Try again
                  </button>
                </div>
              ) : mediaUrl ? (
                <video
                  ref={videoRef}
                  key={lesson?._id || rawPath}
                  controls
                  playsInline
                  preload="metadata"
                  src={mediaUrl}
                  controlsList="nodownload noremoteplayback"
                  disablePictureInPicture
                  disableRemotePlayback
                  onLoadedMetadata={handleLoadedMetadata}
                  onTimeUpdate={handleTimeUpdate}
                  onPlay={() => {
                    setIsPlaying(true);
                    setShield('');
                  }}
                  onPause={() => setIsPlaying(false)}
                  onEnded={() => {
                    setIsPlaying(false);
                    pauseTargetRef.current = null;
                  }}
                  onError={handleVideoError}
                  onDragStart={(e) => e.preventDefault()}
                  className="w-full h-full object-contain"
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center text-slate-300 text-sm">Preparing secure stream…</div>
              )}

              {/* Viewer watermark (deters screen recording; identifies leaks) */}
              {showWatermark && (
                <div className="pointer-events-none absolute inset-0 overflow-hidden select-none" aria-hidden="true">
                  <div className="watermark-drift absolute top-0 left-0 text-[11px] sm:text-xs font-semibold text-white/35 whitespace-nowrap drop-shadow">
                    {source.watermark}
                  </div>
                  <div className="absolute bottom-14 right-3 text-[10px] text-white/25 font-mono">{source.watermark}</div>
                </div>
              )}

              {/* Shield after tab switch / capture key */}
              {shield && (
                <button
                  type="button"
                  onClick={togglePlay}
                  className={`absolute inset-0 flex flex-col items-center justify-center gap-2 text-white text-sm font-semibold ${
                    shield === 'blank' ? 'bg-black' : 'bg-black/60 backdrop-blur-xl'
                  }`}
                >
                  <HiOutlineShieldCheck className="w-8 h-8" />
                  <span>{shield === 'blank' ? 'Screen capture is not permitted for lecture videos.' : 'Paused while you were away.'}</span>
                  <span className="text-xs font-normal opacity-80">Click to resume</span>
                </button>
              )}

              {/* Caption overlay */}
              {!isYT && showCaptions && activeCue && !shield && (
                <div className="pointer-events-none absolute inset-x-4 bottom-12 flex justify-center">
                  <div className="max-w-2xl px-4 py-1.5 rounded-lg bg-black/80 text-white text-xs sm:text-sm text-center leading-snug shadow-lg">
                    {activeCue.speaker && <span className="text-amber-300 font-bold mr-1.5">{activeCue.speaker}:</span>}
                    <CueText text={activeCue.text} />
                  </div>
                </div>
              )}
            </div>
          )}

          {/* ---------------- Transport */}
          {!isYT && mediaUrl && (
            <div className={`p-3 rounded-xl border flex flex-wrap items-center justify-between gap-2 text-xs ${panelTone}`}>
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={togglePlay}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-primary-600 hover:bg-primary-700 text-white font-bold transition"
                >
                  {isPlaying ? <HiOutlinePause className="w-3.5 h-3.5" /> : <HiOutlinePlay className="w-3.5 h-3.5" />}
                  <span>{isPlaying ? 'Pause' : 'Play'}</span>
                </button>
                {cues.length > 0 && (
                  <>
                    <button
                      type="button"
                      disabled={activeIndex <= 0}
                      onClick={() => playCueIndex(Math.max(0, activeIndex - 1))}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-current/15 font-semibold hover:bg-black/5 disabled:opacity-40"
                    >
                      <HiOutlineChevronLeft className="w-3.5 h-3.5" />
                      <span>Prev line</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => playCueIndex(Math.max(0, activeIndex))}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-current/15 font-semibold hover:bg-black/5"
                      title="Replay active line"
                    >
                      <HiOutlineRefresh className="w-3.5 h-3.5" />
                      <span>Replay</span>
                    </button>
                    <button
                      type="button"
                      disabled={activeIndex >= cues.length - 1}
                      onClick={() => playCueIndex(Math.min(cues.length - 1, activeIndex + 1))}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-current/15 font-semibold hover:bg-black/5 disabled:opacity-40"
                    >
                      <span>Next line</span>
                      <HiOutlineChevronRight className="w-3.5 h-3.5" />
                    </button>
                  </>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <label className="flex items-center gap-1 font-semibold">
                  <span className="opacity-70">Speed</span>
                  <select
                    value={speed}
                    onChange={(e) => setSpeed(Number(e.target.value))}
                    className={`rounded-md border px-1.5 py-0.5 text-[11px] ${isDark ? 'bg-slate-900 border-slate-700' : 'bg-white border-surface-border'}`}
                  >
                    {SPEEDS.map((s) => (
                      <option key={s} value={s}>
                        {s}×
                      </option>
                    ))}
                  </select>
                </label>
                {cues.length > 0 && (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        setStepByLine((x) => !x);
                        pauseTargetRef.current = null;
                      }}
                      className={`px-2.5 py-1 rounded-lg border font-bold text-[11px] transition ${
                        stepByLine ? 'bg-amber-500 text-white border-amber-500' : 'border-current/20 opacity-80 hover:opacity-100'
                      }`}
                      title="Play one transcript line at a time and pause automatically"
                    >
                      Line-by-line {stepByLine ? 'ON' : 'OFF'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowCaptions((c) => !c)}
                      className={`px-2.5 py-1 rounded-lg border font-bold text-[11px] transition ${
                        showCaptions ? 'bg-primary-600 text-white border-primary-600' : 'border-current/20 opacity-75'
                      }`}
                      title="Captions (C)"
                    >
                      CC
                    </button>
                  </>
                )}
                <span className="font-mono text-[11px] opacity-75">
                  {formatCueTime(currentTime)} / {formatCueTime(videoDurationSec)}
                </span>
              </div>
              {protectedMode && (
                <p className="w-full text-[10px] opacity-60 flex items-center gap-1">
                  <HiOutlineShieldCheck className="w-3 h-3" />
                  Protected lecture · streaming link expires automatically · downloading and recording are not permitted
                  <span className="ml-auto hidden sm:inline">Shortcuts: Space play · J/L ±10s · C captions · F fullscreen</span>
                </p>
              )}
            </div>
          )}
        </div>

        {/* ---------------- Transcript panel */}
        {cues.length > 0 && (
          <div className={`lg:col-span-4 rounded-xl border flex flex-col overflow-hidden max-h-[440px] ${panelTone} ${protectedMode ? 'protected-media' : ''}`}>
            <div className="px-3.5 py-2.5 border-b border-current/10 flex items-center justify-between gap-2">
              <div>
                <h4 className="text-xs font-bold uppercase tracking-wider">Transcript</h4>
                <p className="text-[10px] opacity-70">
                  {cues.length} lines{hasSpeakers ? ' · speakers labelled' : ''} · click to jump
                </p>
              </div>
              <div className="flex items-center gap-2">
                <div className="flex rounded-lg border border-current/15 overflow-hidden text-[11px] font-bold">
                  {['lines', 'reading'].map((v) => (
                    <button
                      key={v}
                      type="button"
                      onClick={() => setView(v)}
                      className={`px-2 py-0.5 capitalize ${view === v ? 'bg-primary-600 text-white' : 'opacity-75 hover:opacity-100'}`}
                    >
                      {v}
                    </button>
                  ))}
                </div>
                <label className="flex items-center gap-1 text-[11px] font-semibold cursor-pointer" title="Keep the active line in view">
                  <input
                    type="checkbox"
                    checked={autoScroll}
                    onChange={(e) => setAutoScroll(e.target.checked)}
                    className="rounded border-gray-400 text-primary-600"
                  />
                  <span>Sync</span>
                </label>
              </div>
            </div>

            <div className="p-2 border-b border-current/10 relative">
              <HiOutlineSearch className="w-3.5 h-3.5 absolute left-4 top-4 opacity-50" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search transcript…"
                className={`w-full pl-7 pr-2.5 py-1 text-xs rounded-lg border outline-none ${
                  isDark ? 'bg-slate-900 border-slate-700 text-slate-100' : 'bg-white border-surface-border text-dark-800'
                }`}
              />
              {query && (
                <span className="absolute right-4 top-3.5 text-[10px] opacity-60">
                  {filteredCues.length} match{filteredCues.length === 1 ? '' : 'es'}
                </span>
              )}
            </div>

            <div ref={listContainerRef} className="flex-1 overflow-y-auto p-2">
              {view === 'lines' || query ? (
                <div className="space-y-1">
                  {filteredCues.map((cue, i) => {
                    const isActive = cue.index === activeIndex;
                    const prev = filteredCues[i - 1];
                    const showSpeaker = cue.speaker && (!prev || prev.speaker !== cue.speaker || query);
                    return (
                      <button
                        key={cue.index}
                        ref={isActive ? activeItemRef : null}
                        type="button"
                        disabled={isYT}
                        onClick={() => playCueIndex(cue.index)}
                        className={`w-full text-left p-2.5 rounded-lg text-xs transition flex items-start gap-2.5 border ${
                          isActive
                            ? isDark
                              ? 'bg-primary-900/60 border-primary-500 text-white shadow-sm'
                              : 'bg-primary-50 border-primary-400 text-primary-950 shadow-sm'
                            : isDark
                            ? 'border-transparent hover:bg-slate-800/70 text-slate-300'
                            : 'border-transparent hover:bg-white text-dark-700'
                        }`}
                      >
                        <span
                          className={`font-mono text-[10px] font-bold px-1.5 py-0.5 rounded shrink-0 mt-0.5 ${
                            isActive
                              ? 'bg-primary-600 text-white'
                              : isDark
                              ? 'bg-slate-800 text-slate-400'
                              : 'bg-white border border-surface-border text-dark-500'
                          }`}
                        >
                          {formatCueTime(cue.start)}
                        </span>
                        <span className="leading-relaxed">
                          {showSpeaker && (
                            <span className={`block text-[10px] font-bold uppercase tracking-wide mb-0.5 ${isDark ? 'text-amber-300' : 'text-primary-700'}`}>
                              {cue.speaker}
                            </span>
                          )}
                          <CueText text={cue.text} query={query} />
                        </span>
                      </button>
                    );
                  })}
                  {filteredCues.length === 0 && <p className="text-center text-xs opacity-60 py-6">No matching lines.</p>}
                </div>
              ) : (
                <div className="space-y-4 px-1.5 py-1 text-[13px] leading-7">
                  {paragraphs.map((p) => (
                    <div key={p.start}>
                      <div className="flex items-center gap-2 mb-0.5">
                        <button
                          type="button"
                          onClick={() => seekTo(p.start)}
                          disabled={isYT}
                          className={`font-mono text-[10px] font-bold px-1.5 rounded ${isDark ? 'bg-slate-800 text-slate-400' : 'bg-white border border-surface-border text-dark-500'}`}
                        >
                          {formatCueTime(p.start)}
                        </button>
                        {p.speaker && (
                          <span className={`text-[11px] font-bold uppercase tracking-wide ${isDark ? 'text-amber-300' : 'text-primary-700'}`}>
                            {p.speaker}
                          </span>
                        )}
                      </div>
                      <p>
                        {p.cues.map((cue) => {
                          const isActive = cue.index === activeIndex;
                          return (
                            <span
                              key={cue.index}
                              ref={isActive ? activeItemRef : null}
                              role="button"
                              tabIndex={0}
                              onClick={() => playCueIndex(cue.index)}
                              onKeyDown={(e) => e.key === 'Enter' && playCueIndex(cue.index)}
                              className={`cursor-pointer rounded px-0.5 transition ${
                                isActive
                                  ? isDark
                                    ? 'bg-primary-700/70 text-white'
                                    : 'bg-primary-100 text-primary-950'
                                  : cue.end <= currentTime
                                  ? 'opacity-90'
                                  : 'opacity-70 hover:opacity-100'
                              }`}
                            >
                              <CueText text={cue.text} />{' '}
                            </span>
                          );
                        })}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default VideoTranscriptPlayer;
