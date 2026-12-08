/**
 * ============================================================
 * SmartLearn Academy - Line-by-Line Synchronized Video Player
 * ============================================================
 *
 * Plays raw uploaded videos (`/media/...`) or direct MP4/WebM URLs
 * synchronized line by line with interactive timestamps:
 * - Highlights and scrolls the active transcript line automatically
 * - Live toggleable in-video subtitle/caption banner
 * - Click any transcript line to jump & play from that timestamp
 * - Optional "Step Line-by-Line" mode (plays one line & pauses cleanly)
 */

import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  HiOutlinePlay,
  HiOutlinePause,
  HiOutlineRefresh,
  HiOutlineChevronLeft,
  HiOutlineChevronRight,
  HiOutlineSearch,
} from 'react-icons/hi';
import {
  resolveMediaUrl,
  isYouTubeUrl,
  formatCueTime,
  parseTranscriptClient,
} from '../utils/mediaTranscript';

const getEmbedVideoUrl = (url = '') => {
  if (!url) return '';
  if (url.includes('youtube.com/watch?v=')) {
    const vid = url.split('watch?v=')[1]?.split('&')[0];
    return `https://www.youtube.com/embed/${vid}`;
  }
  if (url.includes('youtu.be/')) {
    const vid = url.split('youtu.be/')[1]?.split('?')[0];
    return `https://www.youtube.com/embed/${vid}`;
  }
  return url;
};

const VideoTranscriptPlayer = ({ lesson, isDark = false }) => {
  const videoRef = useRef(null);
  const listContainerRef = useRef(null);
  const activeItemRef = useRef(null);
  const pauseTargetRef = useRef(null);

  const [currentTime, setCurrentTime] = useState(0);
  const [videoDurationSec, setVideoDurationSec] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [autoScroll, setAutoScroll] = useState(true);
  const [showCaptions, setShowCaptions] = useState(true);
  const [stepByLine, setStepByLine] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  const rawPath = lesson?.contentUrl || lesson?.videoUrl || '';
  const mediaUrl = resolveMediaUrl(rawPath);
  const isYT = isYouTubeUrl(mediaUrl);

  // Reset player state when lesson switches
  useEffect(() => {
    setCurrentTime(0);
    setVideoDurationSec(0);
    setIsPlaying(false);
    pauseTargetRef.current = null;
    setSearchQuery('');
  }, [lesson?._id]);

  // Compute time-synced cues cleanly
  const cues = useMemo(() => {
    const stored = Array.isArray(lesson?.transcriptCues) ? lesson.transcriptCues : [];
    const fallbackDuration = videoDurationSec || Number(lesson?.duration || 10) * 60;

    // If lesson has raw text without explicit timestamps and we now know actual video duration, recompute timing evenly
    const hasExplicitTiming = /\d{1,2}:\d{2}/.test(lesson?.transcriptText || '');
    if (!hasExplicitTiming && lesson?.transcriptText && videoDurationSec > 0) {
      return parseTranscriptClient(lesson.transcriptText, videoDurationSec);
    }

    if (stored.length > 0) {
      return stored.map((c, idx) => ({
        index: idx,
        start: Number(c.start || 0),
        end: Number(c.end || Number(c.start || 0) + 5),
        text: String(c.text || ''),
      }));
    }

    if (lesson?.transcriptText) {
      return parseTranscriptClient(lesson.transcriptText, fallbackDuration);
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

  const filteredCues = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return cues;
    return cues.filter((c) => c.text.toLowerCase().includes(q));
  }, [cues, searchQuery]);

  // Inner-panel auto-scroll keeping active transcript line centered smoothly
  useEffect(() => {
    if (!autoScroll || !listContainerRef.current || !activeItemRef.current) return;
    const container = listContainerRef.current;
    const el = activeItemRef.current;
    const targetTop = el.offsetTop - container.clientHeight / 2 + el.clientHeight / 2;
    container.scrollTo({ top: Math.max(0, targetTop), behavior: 'smooth' });
  }, [activeIndex, autoScroll]);

  const playCueIndex = (idx) => {
    if (idx < 0 || idx >= cues.length || !videoRef.current) return;
    const cue = cues[idx];
    videoRef.current.currentTime = Math.max(0, cue.start + 0.01);
    pauseTargetRef.current = stepByLine ? cue.end : null;
    videoRef.current.play().catch(() => {});
  };

  const handleTimeUpdate = () => {
    if (!videoRef.current) return;
    const t = videoRef.current.currentTime || 0;
    setCurrentTime(t);

    if (stepByLine && pauseTargetRef.current !== null && t >= pauseTargetRef.current) {
      videoRef.current.pause();
      pauseTargetRef.current = null;
    }
  };

  const handleTogglePlayLine = () => {
    if (!videoRef.current) return;
    if (!videoRef.current.paused) {
      videoRef.current.pause();
      pauseTargetRef.current = null;
      return;
    }
    const targetIdx = activeIndex >= 0 ? activeIndex : 0;
    if (cues[targetIdx] && stepByLine) {
      pauseTargetRef.current = cues[targetIdx].end;
    } else {
      pauseTargetRef.current = null;
    }
    videoRef.current.play().catch(() => {});
  };

  if (!mediaUrl && cues.length === 0) return null;

  return (
    <div className="mb-6 space-y-4">
      <div className={`grid grid-cols-1 ${cues.length > 0 ? 'lg:grid-cols-12' : ''} gap-4 items-stretch`}>
        {/* Video Frame */}
        <div className={cues.length > 0 ? 'lg:col-span-8 flex flex-col gap-2.5' : 'flex flex-col gap-2.5'}>
          {mediaUrl && (
            <div className="relative aspect-video w-full rounded-xl overflow-hidden bg-black border border-surface-border shadow-sm">
              {isYT ? (
                <iframe
                  src={getEmbedVideoUrl(mediaUrl)}
                  title={lesson.title}
                  className="w-full h-full border-0"
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                  allowFullScreen
                />
              ) : (
                <video
                  ref={videoRef}
                  controls
                  playsInline
                  preload="metadata"
                  src={mediaUrl}
                  onLoadedMetadata={() => {
                    if (videoRef.current?.duration && Number.isFinite(videoRef.current.duration)) {
                      setVideoDurationSec(videoRef.current.duration);
                    }
                  }}
                  onTimeUpdate={handleTimeUpdate}
                  onPlay={() => setIsPlaying(true)}
                  onPause={() => setIsPlaying(false)}
                  onEnded={() => {
                    setIsPlaying(false);
                    pauseTargetRef.current = null;
                  }}
                  className="w-full h-full object-contain"
                />
              )}

              {/* Live Caption Overlay */}
              {!isYT && showCaptions && activeCue && (
                <div className="pointer-events-none absolute inset-x-4 bottom-12 flex justify-center">
                  <div className="max-w-xl px-4 py-1.5 rounded-lg bg-black/80 text-white text-xs sm:text-sm font-medium text-center shadow-lg backdrop-blur-sm">
                    {activeCue.text}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Line-by-Line Transport Controls for Raw / Direct Video */}
          {!isYT && mediaUrl && cues.length > 0 && (
            <div
              className={`p-3 rounded-xl border flex flex-wrap items-center justify-between gap-2 text-xs ${
                isDark ? 'bg-[#0e171b] border-slate-800 text-slate-200' : 'bg-surface-canvas border-surface-border text-dark-800'
              }`}
            >
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={handleTogglePlayLine}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-primary-600 hover:bg-primary-700 text-white font-bold transition"
                >
                  {isPlaying ? <HiOutlinePause className="w-3.5 h-3.5" /> : <HiOutlinePlay className="w-3.5 h-3.5" />}
                  <span>{isPlaying ? 'Pause' : 'Play'}</span>
                </button>
                <button
                  type="button"
                  disabled={activeIndex <= 0}
                  onClick={() => playCueIndex(Math.max(0, activeIndex - 1))}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-current/15 font-semibold hover:bg-black/5 disabled:opacity-40"
                >
                  <HiOutlineChevronLeft className="w-3.5 h-3.5" />
                  <span>Prev Line</span>
                </button>
                <button
                  type="button"
                  disabled={cues.length === 0}
                  onClick={() => playCueIndex(Math.max(0, activeIndex))}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-current/15 font-semibold hover:bg-black/5 disabled:opacity-40"
                  title="Replay active line"
                >
                  <HiOutlineRefresh className="w-3.5 h-3.5" />
                  <span>Replay Line</span>
                </button>
                <button
                  type="button"
                  disabled={activeIndex >= cues.length - 1}
                  onClick={() => playCueIndex(Math.min(cues.length - 1, activeIndex + 1))}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-current/15 font-semibold hover:bg-black/5 disabled:opacity-40"
                >
                  <span>Next Line</span>
                  <HiOutlineChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const next = !stepByLine;
                    setStepByLine(next);
                    if (!next) pauseTargetRef.current = null;
                  }}
                  className={`px-2.5 py-1 rounded-lg border font-bold text-[11px] transition ${
                    stepByLine
                      ? 'bg-amber-500 text-white border-amber-500'
                      : 'border-current/20 opacity-80 hover:opacity-100'
                  }`}
                  title="Play one transcript line at a time and pause automatically"
                >
                  Line-by-Line Pause: {stepByLine ? 'ON' : 'OFF'}
                </button>
                <button
                  type="button"
                  onClick={() => setShowCaptions((c) => !c)}
                  className={`px-2.5 py-1 rounded-lg border font-bold text-[11px] transition ${
                    showCaptions
                      ? 'bg-primary-600 text-white border-primary-600'
                      : 'border-current/20 opacity-75'
                  }`}
                >
                  CC
                </button>
                <span className="font-mono text-[11px] opacity-75">
                  Line {Math.max(1, activeIndex + 1)}/{cues.length}
                </span>
              </div>
            </div>
          )}
        </div>

        {/* Interactive Synced Transcript Side Panel */}
        {cues.length > 0 && (
          <div
            className={`lg:col-span-4 rounded-xl border flex flex-col overflow-hidden max-h-[380px] ${
              isDark ? 'bg-[#0e171b] border-slate-800 text-slate-100' : 'bg-surface-canvas border-surface-border text-dark-900'
            }`}
          >
            <div className="px-3.5 py-2.5 border-b border-current/10 flex items-center justify-between gap-2">
              <div>
                <h4 className="text-xs font-bold uppercase tracking-wider">
                  Transcript ({cues.length} lines)
                </h4>
                <p className="text-[10px] opacity-70">Click any line to jump video</p>
              </div>
              <label className="flex items-center gap-1.5 text-[11px] font-semibold cursor-pointer">
                <input
                  type="checkbox"
                  checked={autoScroll}
                  onChange={(e) => setAutoScroll(e.target.checked)}
                  className="rounded border-gray-400 text-primary-600"
                />
                <span>Sync Scroll</span>
              </label>
            </div>

            <div className="p-2 border-b border-current/10 relative">
              <HiOutlineSearch className="w-3.5 h-3.5 absolute left-4 top-4 opacity-50" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search transcript..."
                className={`w-full pl-7 pr-2.5 py-1 text-xs rounded-lg border outline-none ${
                  isDark
                    ? 'bg-slate-900 border-slate-700 text-slate-100'
                    : 'bg-white border-surface-border text-dark-800'
                }`}
              />
            </div>

            <div ref={listContainerRef} className="flex-1 overflow-y-auto p-2 space-y-1.5">
              {filteredCues.map((cue) => {
                const isActive = cue.index === activeIndex;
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
                    <span className={`leading-relaxed ${isActive ? 'font-semibold' : ''}`}>
                      {cue.text}
                    </span>
                  </button>
                );
              })}
              {filteredCues.length === 0 && (
                <p className="text-center text-xs opacity-60 py-6">No matching lines.</p>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default VideoTranscriptPlayer;
