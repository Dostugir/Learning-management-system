/**
 * ============================================================
 * SmartLearn Personal Player - Transcript Panel (Time-Free)
 * ============================================================
 *
 * Synchronized transcript displayed either beside the video ('side')
 * or floating over the right edge of the playing video ('overlay').
 * Includes live Transparency Strength settings, clean line-stepping
 * navigation, and timestamps omitted from all views.
 */

import React, { useEffect, useMemo, useRef } from 'react';
import {
  HiOutlineSearch,
  HiOutlineArrowsExpand,
  HiOutlineX,
  HiOutlineTemplate,
  HiOutlineChevronLeft,
  HiOutlineChevronRight,
  HiOutlineRefresh,
  HiOutlineEyeOff,
} from 'react-icons/hi';
import { formatCueSegments, cuePlainText } from '../../utils/mediaTranscript';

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
      <mark key={hit} className="bg-amber-300/85 text-slate-950 rounded px-0.5">
        {text.slice(hit, hit + q.length)}
      </mark>
    );
    i = hit + q.length;
  }
  return parts;
};

export const CueText = ({ text, query = '' }) =>
  formatCueSegments(text).map((seg, i) => {
    if (seg.br) return <br key={i} />;
    const cls = [
      seg.bold ? 'font-bold' : '',
      seg.italic ? 'italic' : '',
      seg.underline ? 'underline' : '',
      seg.sound ? 'italic opacity-70 text-[0.92em]' : '',
    ]
      .filter(Boolean)
      .join(' ');
    return (
      <span key={i} className={cls || undefined}>
        <Highlight text={seg.text} query={query} />
      </span>
    );
  });

const FONT_SIZE_CLASSES = {
  sm: { line: 'text-[11px] leading-relaxed', reading: 'text-xs leading-6' },
  md: { line: 'text-xs leading-relaxed', reading: 'text-[13px] leading-7' },
  lg: { line: 'text-sm leading-relaxed', reading: 'text-sm leading-7' },
};

const TranscriptPanel = ({
  mode = 'side',
  isDark = false,
  isYT = false,
  protectedMode = false,
  cues = [],
  paragraphs = [],
  activeIndex = -1,
  currentTime = 0,
  hasSpeakers = false,
  view = 'lines',
  onChangeView,
  autoScroll = true,
  onChangeAutoScroll,
  searchQuery = '',
  onChangeSearchQuery,
  transparency = 45,
  onChangeTransparency,
  fontSize = 'md',
  placement = 'side',
  onChangePlacement,
  isFullscreen = false,
  inSidebar = false,
  onPlayCueIndex,
  onCloseOverlay,
  onHideTranscript,
}) => {
  const listContainerRef = useRef(null);
  const activeItemRef = useRef(null);

  const isOverlay = mode === 'overlay';
  const query = searchQuery.trim();

  const filteredCues = useMemo(() => {
    if (!query) return cues;
    const q = query.toLowerCase();
    return cues.filter(
      (c) => cuePlainText(c.text).toLowerCase().includes(q) || c.speaker?.toLowerCase().includes(q)
    );
  }, [cues, query]);

  useEffect(() => {
    if (!autoScroll || !listContainerRef.current || !activeItemRef.current) return;
    const container = listContainerRef.current;
    const el = activeItemRef.current;
    const targetTop = el.offsetTop - container.clientHeight / 2 + el.clientHeight / 2;
    container.scrollTo({ top: Math.max(0, targetTop), behavior: 'smooth' });
  }, [activeIndex, autoScroll, view, mode]);

  const clampTransparency = Math.min(95, Math.max(0, Number(transparency) || 0));
  const overlayBgAlpha = Math.max(0.05, Math.round(0.94 * (1 - clampTransparency / 100) * 100) / 100);
  const overlayBorderAlpha = Math.max(0.08, Math.round(0.28 * (1 - clampTransparency / 120) * 100) / 100);
  const overlayBlurPx = Math.round(14 * (1 - (clampTransparency / 100) * 0.72));

  const sideBgAlpha = Math.max(0.12, Math.round((1 - (clampTransparency / 100) * 0.85) * 100) / 100);
  const panelStyle = isOverlay
    ? {
        backgroundColor: `rgba(9, 17, 22, ${overlayBgAlpha})`,
        borderColor: `rgba(255, 255, 255, ${overlayBorderAlpha})`,
        backdropFilter: `blur(${overlayBlurPx}px)`,
        WebkitBackdropFilter: `blur(${overlayBlurPx}px)`,
      }
    : {
        backgroundColor: isDark
          ? `rgba(14, 23, 27, ${sideBgAlpha})`
          : `rgba(247, 246, 242, ${sideBgAlpha})`,
      };

  const sizeCls = FONT_SIZE_CLASSES[fontSize] || FONT_SIZE_CLASSES.md;
  const textShadowStyle =
    isOverlay && clampTransparency >= 40
      ? { textShadow: '0 1px 4px rgba(0, 0, 0, 0.9)' }
      : undefined;

  return (
    <div
      style={panelStyle}
      onClick={(e) => e.stopPropagation()}
      onDoubleClick={(e) => e.stopPropagation()}
      className={`flex flex-col overflow-hidden rounded-xl border transition-colors h-full ${
        isOverlay
          ? 'text-white shadow-2xl'
          : `${inSidebar ? 'min-h-[420px]' : 'min-h-[320px] max-h-[460px] lg:max-h-none'} ${
              isDark ? 'border-slate-800 text-slate-100' : 'border-surface-border text-dark-900'
            }`
      } ${protectedMode ? 'protected-media' : ''}`}
    >
      {/* Header */}
      <div
        className={`px-3 py-2 border-b flex flex-wrap items-center justify-between gap-1.5 ${
          isOverlay ? 'border-white/15 bg-black/25' : 'border-current/10'
        }`}
      >
        <div className="min-w-0">
          <h4 className="text-[11px] font-bold uppercase tracking-wider flex items-center gap-1.5">
            <span>Transcript</span>
            {isOverlay && (
              <span className="px-1.5 py-0.5 rounded bg-primary-500/80 text-white text-[9px] font-bold">
                Overlay
              </span>
            )}
          </h4>
          <p className={`text-[10px] truncate ${isOverlay ? 'text-slate-200/80' : 'opacity-70'}`}>
            {cues.length} lines{hasSpeakers ? ' · speakers' : ''} · click to jump
          </p>
        </div>

        <div className="flex items-center gap-1.5 flex-wrap">
          <div
            className={`flex rounded-lg border overflow-hidden text-[10px] font-bold ${
              isOverlay ? 'border-white/20 bg-black/25' : 'border-current/15'
            }`}
          >
            {['lines', 'reading'].map((v) => (
              <button
                key={v}
                type="button"
                onClick={() => onChangeView?.(v)}
                className={`px-2 py-0.5 capitalize transition ${
                  view === v
                    ? 'bg-primary-600 text-white'
                    : isOverlay
                    ? 'text-white/80 hover:text-white'
                    : 'opacity-75 hover:opacity-100'
                }`}
              >
                {v}
              </button>
            ))}
          </div>

          <label
            className="flex items-center gap-1 text-[10px] font-semibold cursor-pointer select-none"
            title="Keep active line centered automatically"
          >
            <input
              type="checkbox"
              checked={autoScroll}
              onChange={(e) => onChangeAutoScroll?.(e.target.checked)}
              className="rounded border-gray-400 text-primary-600 w-3 h-3"
            />
            <span>Sync</span>
          </label>

          {!isFullscreen && !isYT && onChangePlacement && (
            <button
              type="button"
              onClick={() => onChangePlacement(placement === 'overlay' ? 'side' : 'overlay')}
              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md border text-[10px] font-bold transition ${
                isOverlay
                  ? 'border-white/20 text-white/90 hover:bg-white/15'
                  : 'border-primary-600/30 text-primary-700 bg-primary-50/70 hover:bg-primary-100'
              }`}
              title={
                isOverlay
                  ? 'Dock transcript to right side of player'
                  : 'Float transcript on right side of playing video'
              }
            >
              {isOverlay ? (
                <HiOutlineTemplate className="w-3 h-3" />
              ) : (
                <HiOutlineArrowsExpand className="w-3 h-3" />
              )}
              <span>{isOverlay ? 'Dock' : 'Overlay'}</span>
            </button>
          )}

          {isOverlay && onCloseOverlay && (
            <button
              type="button"
              onClick={onCloseOverlay}
              className="p-1 rounded-md hover:bg-white/15 text-white/80 hover:text-white transition"
              title="Close transcript overlay"
            >
              <HiOutlineX className="w-3.5 h-3.5" />
            </button>
          )}

          {!isOverlay && onHideTranscript && (
            <button
              type="button"
              onClick={onHideTranscript}
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md border border-current/20 hover:bg-rose-500/10 hover:text-rose-600 text-[10px] font-bold transition"
              title="Hide Transcript & show Courseware Outline"
            >
              <HiOutlineEyeOff className="w-3 h-3" />
              <span>Hide</span>
            </button>
          )}
        </div>
      </div>

      {/* Transparency Strength Control */}
      <div
        className={`px-3 py-1.5 border-b flex items-center gap-2 text-[10px] ${
          isOverlay ? 'border-white/15 bg-black/25 text-white/90' : 'border-current/10 bg-black/[0.02]'
        }`}
      >
        <span className="font-semibold whitespace-nowrap">Transparency</span>
        <input
          type="range"
          min={0}
          max={95}
          step={5}
          value={clampTransparency}
          onChange={(e) => onChangeTransparency?.(Number(e.target.value))}
          aria-label="Transcript transparency strength"
          className="flex-1 h-1 accent-primary-500 cursor-pointer"
        />
        <span className="font-mono font-bold w-8 text-right">{clampTransparency}%</span>
      </div>

      {/* Search */}
      <div className={`p-2 border-b relative ${isOverlay ? 'border-white/15' : 'border-current/10'}`}>
        <HiOutlineSearch
          className={`w-3.5 h-3.5 absolute left-4 top-3.5 ${isOverlay ? 'text-white/60' : 'opacity-50'}`}
        />
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => onChangeSearchQuery?.(e.target.value)}
          placeholder="Search transcript…"
          className={`w-full pl-7 pr-14 py-1 text-xs rounded-lg border outline-none ${
            isOverlay
              ? 'bg-black/35 border-white/20 text-white placeholder:text-white/50 focus:border-primary-400'
              : isDark
              ? 'bg-slate-900/90 border-slate-700 text-slate-100'
              : 'bg-white/90 border-surface-border text-dark-800'
          }`}
        />
        {query && (
          <span
            className={`absolute right-4 top-3 text-[10px] ${isOverlay ? 'text-white/75' : 'opacity-60'}`}
          >
            {filteredCues.length} match{filteredCues.length === 1 ? '' : 'es'}
          </span>
        )}
      </div>

      {/* Transcript Body (Timestamps removed) */}
      <div ref={listContainerRef} style={textShadowStyle} className="flex-1 overflow-y-auto p-2">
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
                  onClick={() => onPlayCueIndex?.(cue.index)}
                  className={`w-full text-left px-3 py-2 rounded-lg transition flex items-start gap-2 border ${sizeCls.line} ${
                    isActive
                      ? isOverlay
                        ? 'bg-primary-600/75 border-primary-300/70 text-white font-medium shadow-sm'
                        : isDark
                        ? 'bg-primary-900/70 border-primary-500 text-white font-medium shadow-sm'
                        : 'bg-primary-50 border-primary-400 text-primary-950 font-medium shadow-sm'
                      : isOverlay
                      ? 'border-transparent hover:bg-white/15 text-white/90'
                      : isDark
                      ? 'border-transparent hover:bg-slate-800/70 text-slate-300'
                      : 'border-transparent hover:bg-white/80 text-dark-800'
                  }`}
                >
                  <span
                    className={`mt-1.5 w-1.5 h-1.5 rounded-full shrink-0 transition ${
                      isActive
                        ? 'bg-amber-400 scale-125'
                        : isOverlay
                        ? 'bg-white/30'
                        : 'bg-primary-600/30'
                    }`}
                  />
                  <span className="flex-1">
                    {showSpeaker && (
                      <span
                        className={`block text-[10px] font-bold uppercase tracking-wide mb-0.5 ${
                          isOverlay || isDark ? 'text-amber-300' : 'text-primary-700'
                        }`}
                      >
                        {cue.speaker}
                      </span>
                    )}
                    <CueText text={cue.text} query={query} />
                  </span>
                </button>
              );
            })}
            {filteredCues.length === 0 && (
              <p className="text-center text-xs opacity-70 py-6">No matching lines.</p>
            )}
          </div>
        ) : (
          <div className={`space-y-3.5 px-1.5 py-1 ${sizeCls.reading}`}>
            {paragraphs.map((p) => (
              <div key={`${p.index}-${p.start}`}>
                {p.speaker && (
                  <div className="mb-0.5">
                    <span
                      className={`text-[11px] font-bold uppercase tracking-wide ${
                        isOverlay || isDark ? 'text-amber-300' : 'text-primary-700'
                      }`}
                    >
                      {p.speaker}
                    </span>
                  </div>
                )}
                <p>
                  {p.cues.map((cue) => {
                    const isActive = cue.index === activeIndex;
                    return (
                      <span
                        key={cue.index}
                        ref={isActive ? activeItemRef : null}
                        role="button"
                        tabIndex={0}
                        onClick={() => onPlayCueIndex?.(cue.index)}
                        onKeyDown={(e) => e.key === 'Enter' && onPlayCueIndex?.(cue.index)}
                        className={`cursor-pointer rounded px-0.5 transition ${
                          isActive
                            ? isOverlay
                              ? 'bg-primary-500/80 text-white'
                              : isDark
                              ? 'bg-primary-700/75 text-white'
                              : 'bg-primary-100 text-primary-950'
                            : cue.end <= currentTime
                            ? isOverlay
                              ? 'text-white/95'
                              : 'opacity-95'
                            : isOverlay
                            ? 'text-white/75 hover:text-white'
                            : 'opacity-75 hover:opacity-100'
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

      {/* Line-Stepping Footer (keeps player bar clean & standard) */}
      {!isYT && cues.length > 0 && (
        <div
          className={`px-2.5 py-1.5 border-t flex items-center justify-between gap-1 text-[10px] font-semibold ${
            isOverlay ? 'border-white/15 bg-black/25' : 'border-current/10'
          }`}
        >
          <button
            type="button"
            disabled={activeIndex <= 0}
            onClick={() => onPlayCueIndex?.(Math.max(0, activeIndex - 1))}
            className={`inline-flex items-center gap-0.5 px-2 py-1 rounded border transition disabled:opacity-35 ${
              isOverlay ? 'border-white/20 hover:bg-white/10' : 'border-current/15 hover:bg-black/5'
            }`}
          >
            <HiOutlineChevronLeft className="w-3 h-3" />
            <span>Prev</span>
          </button>

          <button
            type="button"
            onClick={() => onPlayCueIndex?.(Math.max(0, activeIndex))}
            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded border transition ${
              isOverlay ? 'border-white/20 hover:bg-white/10' : 'border-current/15 hover:bg-black/5'
            }`}
          >
            <HiOutlineRefresh className="w-3 h-3" />
            <span>Replay line</span>
          </button>

          <button
            type="button"
            disabled={activeIndex >= cues.length - 1}
            onClick={() => onPlayCueIndex?.(Math.min(cues.length - 1, activeIndex + 1))}
            className={`inline-flex items-center gap-0.5 px-2 py-1 rounded border transition disabled:opacity-35 ${
              isOverlay ? 'border-white/20 hover:bg-white/10' : 'border-current/15 hover:bg-black/5'
            }`}
          >
            <span>Next</span>
            <HiOutlineChevronRight className="w-3 h-3" />
          </button>
        </div>
      )}
    </div>
  );
};

export default TranscriptPanel;
