/**
 * ============================================================
 * SmartLearn Personal Player - Standard In-Player Settings Menu
 * ============================================================
 *
 * Familiar multi-level settings menu modeled after standard web video
 * players (Quality, Playback Speed, Subtitles/CC, Transcript & Opacity,
 * Skip Step, Loop), sized to stay cleanly inside the player viewport.
 */

import React, { useEffect, useState } from 'react';
import {
  HiOutlineChevronLeft,
  HiOutlineChevronRight,
  HiOutlineCheck,
  HiOutlineRefresh,
  HiOutlineAdjustments,
  HiOutlineDocumentText,
  HiOutlineFastForward,
} from 'react-icons/hi';

const SPEED_PRESETS = [0.25, 0.5, 0.75, 1, 1.25, 1.5, 1.75, 2];
const TRANSPARENCY_PRESETS = [15, 40, 65, 85];

const MenuRow = ({ icon: Icon, label, value, onClick }) => (
  <button
    type="button"
    onClick={onClick}
    className="w-full flex items-center justify-between gap-2 px-3 py-2 rounded-lg text-xs hover:bg-white/10 transition text-left"
  >
    <span className="flex items-center gap-2 font-medium text-white/95 min-w-0">
      {Icon && <Icon className="w-4 h-4 text-white/75 shrink-0" />}
      <span className="truncate">{label}</span>
    </span>
    <span className="flex items-center gap-1 text-[11px] font-medium text-white/75 shrink-0">
      <span>{value}</span>
      <HiOutlineChevronRight className="w-3.5 h-3.5 text-white/55" />
    </span>
  </button>
);

const ToggleRow = ({ label, checked, onChange }) => (
  <button
    type="button"
    role="switch"
    aria-checked={checked}
    onClick={onChange}
    className="w-full flex items-center justify-between gap-2 px-3 py-2 rounded-lg text-xs hover:bg-white/10 transition"
  >
    <span className="font-medium text-white/95">{label}</span>
    <span
      className={`w-8 h-4 rounded-full p-0.5 transition flex items-center shrink-0 ${
        checked ? 'bg-primary-500 justify-end' : 'bg-white/25 justify-start'
      }`}
    >
      <span className="w-3 h-3 rounded-full bg-white shadow" />
    </span>
  </button>
);

const SubmenuHeader = ({ title, onBack }) => (
  <button
    type="button"
    onClick={onBack}
    className="w-full flex items-center gap-1.5 px-3 py-2.5 border-b border-white/15 text-xs font-bold text-white hover:bg-white/10 transition sticky top-0 bg-slate-950/95 z-10"
  >
    <HiOutlineChevronLeft className="w-4 h-4" />
    <span>{title}</span>
  </button>
);

const PlayerSettingsMenu = ({
  isOpen,
  initialTab = 'main',
  cuesCount = 0,
  prefs,
  qualities = [],
  nativeResolution = '',
  onUpdatePref,
  onSelectQuality,
  onToggleStepByLine,
  onResetPrefs,
}) => {
  const [tab, setTab] = useState(initialTab);

  useEffect(() => {
    if (isOpen) {
      setTab(initialTab || 'main');
    }
  }, [isOpen, initialTab]);

  if (!isOpen) return null;

  const activeQualityMeta = qualities.find((q) => q.id === prefs.quality) || qualities[0];
  const placementLabel =
    prefs.transcriptPlacement === 'overlay'
      ? 'Overlay'
      : prefs.transcriptPlacement === 'side'
      ? 'Right side'
      : 'Off';

  return (
    <div
      onClick={(e) => e.stopPropagation()}
      onDoubleClick={(e) => e.stopPropagation()}
      className="pointer-events-auto w-64 sm:w-72 max-h-full overflow-y-auto rounded-xl bg-slate-950/95 backdrop-blur-md border border-white/20 text-white shadow-2xl select-none"
    >
      {/* ---------------- Main Standard Menu */}
      {tab === 'main' && (
        <div className="p-1.5 space-y-0.5">
          <MenuRow
            icon={HiOutlineFastForward}
            label="Playback speed"
            value={prefs.speed === 1 ? 'Normal' : `${prefs.speed}×`}
            onClick={() => setTab('speed')}
          />

          <MenuRow
            icon={HiOutlineAdjustments}
            label="Quality"
            value={activeQualityMeta?.shortLabel || 'Auto'}
            onClick={() => setTab('quality')}
          />

          <MenuRow
            icon={HiOutlineDocumentText}
            label="Subtitles / CC"
            value={prefs.showCaptions ? 'On' : 'Off'}
            onClick={() => setTab('captions')}
          />

          {cuesCount > 0 && (
            <MenuRow
              icon={HiOutlineDocumentText}
              label="Transcript"
              value={`${placementLabel} · ${prefs.transcriptTransparency}%`}
              onClick={() => setTab('transcript')}
            />
          )}

          <div className="my-1 border-t border-white/10 pt-1 space-y-0.5">
            <ToggleRow
              label="Loop video"
              checked={prefs.loop}
              onChange={() => onUpdatePref('loop', !prefs.loop)}
            />

            {cuesCount > 0 && (
              <ToggleRow
                label="Line-by-line pause"
                checked={prefs.stepByLine}
                onChange={onToggleStepByLine}
              />
            )}
          </div>

          <div className="px-3 py-1.5 border-t border-white/10 flex items-center justify-between text-[11px]">
            <span className="text-white/75">Skip step</span>
            <div className="flex gap-1">
              {[5, 10, 15].map((sec) => (
                <button
                  key={sec}
                  type="button"
                  onClick={() => onUpdatePref('skipSeconds', sec)}
                  className={`px-1.5 py-0.5 rounded text-[10px] font-bold transition ${
                    prefs.skipSeconds === sec
                      ? 'bg-primary-600 text-white'
                      : 'bg-white/10 text-white/75 hover:bg-white/20'
                  }`}
                >
                  {sec}s
                </button>
              ))}
            </div>
          </div>

          <div className="pt-1 border-t border-white/10">
            <button
              type="button"
              onClick={onResetPrefs}
              className="w-full flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg text-[11px] font-medium text-white/70 hover:text-white hover:bg-white/10 transition"
            >
              <HiOutlineRefresh className="w-3.5 h-3.5" />
              <span>Reset to defaults</span>
            </button>
          </div>
        </div>
      )}

      {/* ---------------- Quality Submenu (Standard Vertical Checkmark List) */}
      {tab === 'quality' && (
        <div>
          <SubmenuHeader title="Quality" onBack={() => setTab('main')} />
          <div className="p-1.5 space-y-0.5">
            {qualities.map((q) => {
              const selected = prefs.quality === q.id;
              return (
                <button
                  key={q.id}
                  type="button"
                  onClick={() => {
                    onSelectQuality?.(q.id);
                    setTab('main');
                  }}
                  className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-xs transition ${
                    selected ? 'bg-white/15 text-white' : 'hover:bg-white/10 text-white/85'
                  }`}
                >
                  <span className="w-4 shrink-0 flex items-center justify-center">
                    {selected && <HiOutlineCheck className="w-4 h-4 text-primary-400" />}
                  </span>
                  <div className="flex-1 text-left">
                    <div className="font-medium flex items-center gap-1.5">
                      <span>{q.label}</span>
                      {q.badge && (
                        <span className="text-[9px] font-bold text-primary-300">{q.badge}</span>
                      )}
                    </div>
                    {q.sublabel && <div className="text-[10px] text-white/55">{q.sublabel}</div>}
                  </div>
                </button>
              );
            })}
            {nativeResolution && (
              <div className="px-3 py-1.5 mt-1 border-t border-white/10 text-[10px] text-white/60">
                Detected stream: <span className="text-white/90 font-mono">{nativeResolution}</span>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ---------------- Playback Speed Submenu (Standard Vertical Checkmark List + Custom) */}
      {tab === 'speed' && (
        <div>
          <SubmenuHeader title="Playback speed" onBack={() => setTab('main')} />
          <div className="p-1.5 space-y-0.5">
            {SPEED_PRESETS.map((s) => {
              const selected = prefs.speed === s;
              return (
                <button
                  key={s}
                  type="button"
                  onClick={() => {
                    onUpdatePref('speed', s);
                    setTab('main');
                  }}
                  className={`w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg text-xs transition ${
                    selected ? 'bg-white/15 text-white font-semibold' : 'hover:bg-white/10 text-white/85'
                  }`}
                >
                  <span className="w-4 shrink-0 flex items-center justify-center">
                    {selected && <HiOutlineCheck className="w-4 h-4 text-primary-400" />}
                  </span>
                  <span>{s === 1 ? 'Normal' : `${s}×`}</span>
                </button>
              );
            })}

            <div className="px-3 py-2 mt-1 border-t border-white/10 space-y-1">
              <div className="flex justify-between text-[11px] text-white/75">
                <span>Custom</span>
                <span className="font-mono font-bold text-primary-300">{prefs.speed}×</span>
              </div>
              <input
                type="range"
                min={0.25}
                max={2.5}
                step={0.05}
                value={prefs.speed}
                onChange={(e) => onUpdatePref('speed', Number(e.target.value))}
                className="w-full h-1 accent-primary-400 cursor-pointer"
              />
            </div>
          </div>
        </div>
      )}

      {/* ---------------- Captions Submenu */}
      {tab === 'captions' && (
        <div>
          <SubmenuHeader title="Subtitles / CC" onBack={() => setTab('main')} />
          <div className="p-2 space-y-3 text-xs">
            <ToggleRow
              label="Show captions"
              checked={prefs.showCaptions}
              onChange={() => onUpdatePref('showCaptions', !prefs.showCaptions)}
            />

            <div className="px-1 space-y-1.5 border-t border-white/10 pt-2">
              <span className="block text-[10px] font-bold uppercase tracking-wider text-white/60">
                Font size
              </span>
              <div className="grid grid-cols-3 gap-1">
                {[
                  { id: 'sm', label: 'Small' },
                  { id: 'md', label: 'Normal' },
                  { id: 'lg', label: 'Large' },
                ].map((sz) => (
                  <button
                    key={sz.id}
                    type="button"
                    onClick={() => onUpdatePref('captionSize', sz.id)}
                    className={`py-1 rounded text-[11px] font-semibold border transition ${
                      prefs.captionSize === sz.id
                        ? 'bg-primary-600 border-primary-400 text-white'
                        : 'border-white/15 bg-white/5 hover:bg-white/15 text-white/80'
                    }`}
                  >
                    {sz.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="px-1 space-y-1 border-t border-white/10 pt-2">
              <div className="flex justify-between text-[11px]">
                <span className="text-white/85">Background opacity</span>
                <span className="font-mono font-bold text-primary-300">
                  {prefs.captionBgOpacity}%
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                step={5}
                value={prefs.captionBgOpacity}
                onChange={(e) => onUpdatePref('captionBgOpacity', Number(e.target.value))}
                className="w-full h-1 accent-primary-400 cursor-pointer"
              />
            </div>
          </div>
        </div>
      )}

      {/* ---------------- Transcript & Transparency Submenu */}
      {tab === 'transcript' && (
        <div>
          <SubmenuHeader title="Transcript settings" onBack={() => setTab('main')} />
          <div className="p-2.5 space-y-3 text-xs">
            <div className="space-y-1.5">
              <span className="block text-[10px] font-bold uppercase tracking-wider text-white/60">
                Layout
              </span>
              <div className="grid grid-cols-3 gap-1">
                {[
                  { id: 'side', label: 'Right Side' },
                  { id: 'overlay', label: 'Overlay' },
                  { id: 'off', label: 'Off' },
                ].map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => onUpdatePref('transcriptPlacement', opt.id)}
                    className={`py-1.5 rounded text-[11px] font-semibold border transition ${
                      prefs.transcriptPlacement === opt.id
                        ? 'bg-primary-600 border-primary-400 text-white'
                        : 'border-white/15 bg-white/5 hover:bg-white/15 text-white/80'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1.5 border-t border-white/10 pt-2">
              <div className="flex justify-between text-[11px]">
                <span className="text-white/90 font-medium">Transparency strength</span>
                <span className="font-mono font-bold text-primary-300">
                  {prefs.transcriptTransparency}%
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={95}
                step={5}
                value={prefs.transcriptTransparency}
                onChange={(e) => onUpdatePref('transcriptTransparency', Number(e.target.value))}
                className="w-full h-1 accent-primary-400 cursor-pointer"
              />
              <div className="grid grid-cols-4 gap-1">
                {TRANSPARENCY_PRESETS.map((val) => (
                  <button
                    key={val}
                    type="button"
                    onClick={() => onUpdatePref('transcriptTransparency', val)}
                    className={`py-1 rounded text-[10px] font-semibold border transition ${
                      prefs.transcriptTransparency === val
                        ? 'bg-primary-600 border-primary-400 text-white'
                        : 'border-white/15 bg-white/5 hover:bg-white/10 text-white/75'
                    }`}
                  >
                    {val}%
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1.5 border-t border-white/10 pt-2">
              <span className="block text-[10px] font-bold uppercase tracking-wider text-white/60">
                Text size
              </span>
              <div className="grid grid-cols-3 gap-1">
                {[
                  { id: 'sm', label: 'Small' },
                  { id: 'md', label: 'Normal' },
                  { id: 'lg', label: 'Large' },
                ].map((sz) => (
                  <button
                    key={sz.id}
                    type="button"
                    onClick={() => onUpdatePref('transcriptFontSize', sz.id)}
                    className={`py-1 rounded text-[11px] font-semibold border transition ${
                      prefs.transcriptFontSize === sz.id
                        ? 'bg-primary-600 border-primary-400 text-white'
                        : 'border-white/15 bg-white/5 hover:bg-white/15 text-white/80'
                    }`}
                  >
                    {sz.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="border-t border-white/10 pt-1.5 space-y-0.5">
              <ToggleRow
                label="Auto-scroll sync"
                checked={prefs.autoScroll}
                onChange={() => onUpdatePref('autoScroll', !prefs.autoScroll)}
              />
              <ToggleRow
                label="Pause after each line"
                checked={prefs.stepByLine}
                onChange={onToggleStepByLine}
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default PlayerSettingsMenu;
