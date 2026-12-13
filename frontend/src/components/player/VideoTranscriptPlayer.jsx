/**
 * ============================================================
 * SmartLearn Personal Player - Standard Video & Transcript Player
 * ============================================================
 *
 * Clean, standard web video player UI inside the frame:
 *   • Bottom control bar: Seekbar, Play/Pause, ±Skip, Volume + slider, Time,
 *     CC toggle, Right-Side Transcript Overlay toggle, Settings gear, Theater, Fullscreen
 *   • Unified Settings popover: Quality, Playback Speed, Subtitles/CC,
 *     Transcript Layout & Transparency Strength, Skip Step, Loop, Line-by-line
 *   • Synced right-side transcript (Side Panel or Transparent Overlay on Video)
 *     with timestamps removed and user settings persisted in localStorage
 */

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  HiPlay,
  HiPause,
  HiOutlineLockClosed,
  HiOutlineShieldCheck,
  HiOutlineCog,
  HiOutlineVolumeUp,
  HiOutlineVolumeOff,
  HiOutlineArrowsExpand,
  HiOutlineDocumentText,
  HiOutlineDesktopComputer,
  HiOutlineRewind,
  HiOutlineFastForward,
} from 'react-icons/hi';
import API from '../../api/axios';
import {
  resolveMediaUrl,
  isYouTubeUrl,
  isLocalMediaPath,
  formatCueTime,
  parseTranscriptClient,
  normalizeStoredCues,
  cuePlainText,
  groupCuesIntoParagraphs,
} from '../../utils/mediaTranscript';
import TranscriptPanel, { CueText } from './TranscriptPanel';
import PlayerSettingsMenu from './PlayerSettingsMenu';
import siteInfo from '../../content/legal/siteInfo';

const PREFS_STORAGE_KEY = 'smartlearn_personal_player_v1';
const VIDEO_MOMENT_PREFIX = 'smartlearn_video_moment_v1_';

const readVideoMoment = (lessonId) => {
  if (!lessonId || typeof sessionStorage === 'undefined') return null;
  try {
    const raw = sessionStorage.getItem(`${VIDEO_MOMENT_PREFIX}${lessonId}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed.time === 'number' && parsed.time > 0.5) {
      return parsed;
    }
  } catch {
    // Ignore storage issues
  }
  return null;
};

const writeVideoMoment = (lessonId, time, wasPlaying = false) => {
  if (!lessonId || typeof sessionStorage === 'undefined') return;
  try {
    sessionStorage.setItem(
      `${VIDEO_MOMENT_PREFIX}${lessonId}`,
      JSON.stringify({
        time: Math.max(0, Number(time) || 0),
        wasPlaying: Boolean(wasPlaying),
        updatedAt: Date.now(),
      })
    );
  } catch {
    // Ignore quota limits
  }
};

const DEFAULT_PREFS = {
  speed: 1,
  quality: 'auto',
  volume: 1,
  muted: false,
  showCaptions: true,
  captionSize: 'md',
  captionBgOpacity: 80,
  transcriptPlacement: 'side', // 'side' | 'overlay' | 'off'
  transcriptTransparency: 45, // 0..95
  transcriptFontSize: 'md',
  transcriptView: 'lines', // 'lines' | 'reading'
  autoScroll: true,
  stepByLine: false,
  loop: false,
  skipSeconds: 10,
  theater: false,
};

const loadStoredPrefs = () => {
  try {
    const raw = localStorage.getItem(PREFS_STORAGE_KEY);
    if (!raw) return DEFAULT_PREFS;
    const parsed = JSON.parse(raw);
    return { ...DEFAULT_PREFS, ...(parsed && typeof parsed === 'object' ? parsed : {}) };
  } catch {
    return DEFAULT_PREFS;
  }
};

const getEmbedVideoUrl = (url = '', startSec = 0) => {
  if (!url) return '';
  const startParam = startSec >= 2 ? `&start=${Math.floor(startSec)}` : '';
  if (url.includes('youtube.com/watch?v=')) {
    const vid = url.split('watch?v=')[1]?.split('&')[0];
    return `https://www.youtube-nocookie.com/embed/${vid}?rel=0&modestbranding=1${startParam}`;
  }
  if (url.includes('youtu.be/')) {
    const vid = url.split('youtu.be/')[1]?.split('?')[0];
    return `https://www.youtube-nocookie.com/embed/${vid}?rel=0&modestbranding=1${startParam}`;
  }
  return url;
};

/* Strip any "· email · ID ..." metadata so only the clean display name renders. */
const extractNameOnly = (raw = '') =>
  String(raw || '')
    .split(/[·|]/)[0]
    .replace(/\b\S+@\S+\b/g, '')
    .replace(/\bID\s+[a-z0-9_-]+/gi, '')
    .replace(/\s{2,}/g, ' ')
    .trim();

/* ---------------------------------------------------------------- signed source */
const useLectureSource = (lesson, rawPath, instructorName = '') => {
  const isYT = isYouTubeUrl(rawPath);
  const needsSigning = !isYT && (lesson?.protectedVideo || isLocalMediaPath(rawPath));
  const [state, setState] = useState(() => ({
    url: !needsSigning && rawPath ? resolveMediaUrl(rawPath) : '',
    loading: false,
    error: '',
    protection: null,
    watermark: '',
    watermarkInstructor: '',
    watermarkSite: siteInfo.productName || 'SmartLearn Academy',
    expiresAt: null,
    qualities: lesson?.qualitySources || null,
  }));

  const fetchSource = useCallback(async () => {
    if (!needsSigning) {
      setState({
        url: rawPath ? resolveMediaUrl(rawPath) : '',
        loading: false,
        error: '',
        protection: null,
        watermark: '',
        watermarkInstructor: '',
        watermarkSite: siteInfo.productName || 'SmartLearn Academy',
        expiresAt: null,
        qualities: lesson?.qualitySources || null,
      });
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
      const instructorWatermark = extractNameOnly(
        data.watermarkInstructor || instructorName || data.watermark || ''
      );
      const siteWatermark = String(
        data.watermarkSite || siteInfo.productName || 'SmartLearn Academy'
      ).trim();
      const next = {
        url: resolveMediaUrl(data.streamUrl),
        loading: false,
        error: '',
        protection: data.protection || null,
        watermark: instructorWatermark,
        watermarkInstructor: instructorWatermark,
        watermarkSite: siteWatermark,
        expiresAt: data.expiresAt ? new Date(data.expiresAt).getTime() : null,
        qualities: data.qualities || lesson?.qualitySources || null,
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
  }, [lesson?._id, lesson?.protectedVideo, lesson?.qualitySources, rawPath, needsSigning, instructorName]);

  useEffect(() => {
    fetchSource();
  }, [fetchSource]);

  return { ...state, needsSigning, refresh: fetchSource };
};

/* ================================================================= component */
const VideoTranscriptPlayer = ({
  lesson,
  instructorName = '',
  isDark = false,
  onTheaterChange,
  transcriptSidebarTarget = null,
  transcriptCommand = null,
  onTranscriptStateChange,
}) => {
  const videoRef = useRef(null);
  const frameRef = useRef(null);
  const watermarkLayerRef = useRef(null);
  const seekBarRef = useRef(null);
  const hideTimerRef = useRef(null);
  const pauseTargetRef = useRef(null);
  const resumeRef = useRef(null);
  const isDraggingSeekRef = useRef(false);
  const lastMomentSaveAtRef = useRef(0);
  const latestPlaybackRef = useRef({ lessonId: null, time: 0, playing: false });

  const [prefs, setPrefs] = useState(loadStoredPrefs);
  const [currentTime, setCurrentTime] = useState(() => readVideoMoment(lesson?._id)?.time || 0);
  const [videoDurationSec, setVideoDurationSec] = useState(0);
  const [bufferedEnd, setBufferedEnd] = useState(0);
  const [nativeHeight, setNativeHeight] = useState(0);
  const [nativeResolution, setNativeResolution] = useState('');
  const [isPlaying, setIsPlaying] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [controlsVisible, setControlsVisible] = useState(true);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [volumeOpen, setVolumeOpen] = useState(false);
  const [hoverSeek, setHoverSeek] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [shield, setShield] = useState('');
  const [statusFlash, setStatusFlash] = useState('');

  const rawCandidate = lesson?.contentUrl || lesson?.videoUrl || '';
  const isNonVideoMaterial =
    ['pdf', 'document', 'html'].includes(lesson?.contentType) ||
    rawCandidate.startsWith('/uploads/') ||
    /\.(pdf|html?|docx?|pptx?|xlsx?|odt|odp|ods|txt|md|markdown|csv|rtf|json)(?:[?#].*)?$/i.test(
      rawCandidate
    );
  const rawPath = isNonVideoMaterial && !lesson?.protectedVideo ? '' : rawCandidate;
  const source = useLectureSource(lesson, rawPath, instructorName);
  const isYT = isYouTubeUrl(rawPath);
  const protection = source.protection;

  useEffect(() => {
    try {
      localStorage.setItem(PREFS_STORAGE_KEY, JSON.stringify(prefs));
    } catch {
      // Ignore storage errors
    }
  }, [prefs]);

  useEffect(() => {
    onTheaterChange?.(Boolean(prefs.theater));
  }, [prefs.theater, onTheaterChange]);

  const updatePref = useCallback((key, value) => {
    setPrefs((prev) => ({ ...prev, [key]: value }));
  }, []);

  const flashNotice = useCallback((text) => {
    setStatusFlash(text);
  }, []);

  const toggleTheater = useCallback(() => {
    setPrefs((prev) => {
      const next = !prev.theater;
      flashNotice(next ? 'Theater Mode ON' : 'Default View');
      return { ...prev, theater: next };
    });
  }, [flashNotice]);

  useEffect(() => {
    if (!statusFlash) return undefined;
    const t = setTimeout(() => setStatusFlash(''), 1600);
    return () => clearTimeout(t);
  }, [statusFlash]);

  const report = useCallback(
    (event, detail = '') => {
      if (!source.needsSigning) return;
      API.post('/media/events', { lessonId: lesson?._id || null, event, detail }).catch(() => {});
    },
    [lesson?._id, source.needsSigning]
  );

  useEffect(() => {
    latestPlaybackRef.current = {
      lessonId: lesson?._id || null,
      time: currentTime,
      playing: isPlaying,
    };
  }, [lesson?._id, currentTime, isPlaying]);

  useEffect(() => {
    const activeLessonId = lesson?._id;
    const saved = readVideoMoment(activeLessonId);
    const savedTime = saved?.time || 0;

    setCurrentTime(savedTime);
    setVideoDurationSec(0);
    setBufferedEnd(0);
    setNativeHeight(0);
    setNativeResolution('');
    setIsPlaying(false);
    setSettingsOpen(false);
    pauseTargetRef.current = null;
    resumeRef.current =
      savedTime > 0.5 ? { time: savedTime, play: Boolean(saved?.wasPlaying) } : null;
    setSearchQuery('');
    setShield('');

    return () => {
      const v = videoRef.current;
      const snap = latestPlaybackRef.current;
      const useVideoClock = Boolean(
        v && v.readyState >= 1 && !resumeRef.current && Number.isFinite(v.currentTime)
      );
      const t = useVideoClock ? v.currentTime : snap.time;
      const playing = useVideoClock ? !v.paused : snap.playing;
      if (activeLessonId && Number.isFinite(t) && t > 0) {
        writeVideoMoment(activeLessonId, t, playing);
      }
    };
  }, [lesson?._id]);

  /* ---------- stream qualities */
  const variantSources = source.qualities && typeof source.qualities === 'object' ? source.qualities : null;

  const qualities = useMemo(() => {
    const autoLabel = nativeHeight ? `Auto (${nativeHeight}p)` : 'Auto';
    const opts = [
      {
        id: 'auto',
        label: autoLabel,
        shortLabel: nativeHeight ? `${nativeHeight}p` : 'Auto',
        badge: 'AUTO',
        sublabel: 'Original stream quality',
        url: source.url,
      },
    ];
    const presets = [
      { id: '1080p', label: '1080p', shortLabel: '1080p', badge: 'HD' },
      { id: '720p', label: '720p', shortLabel: '720p', badge: 'HD' },
      { id: '480p', label: '480p', shortLabel: '480p', badge: 'SD' },
      { id: '360p', label: '360p', shortLabel: '360p', badge: 'LITE' },
    ];
    presets.forEach((p) => {
      const explicitUrl = variantSources?.[p.id];
      opts.push({
        ...p,
        url: explicitUrl ? resolveMediaUrl(explicitUrl) : null,
        sublabel: explicitUrl
          ? 'Dedicated stream'
          : p.id === '480p' || p.id === '360p'
          ? 'Data saver buffer'
          : 'High pre-buffer',
      });
    });
    return opts;
  }, [nativeHeight, source.url, variantSources]);

  const activeQualityOption = qualities.find((q) => q.id === prefs.quality) || qualities[0];
  const mediaUrl = activeQualityOption?.url || source.url;

  const handleSelectQuality = useCallback(
    (qualityId) => {
      const target = qualities.find((q) => q.id === qualityId);
      if (target?.url && target.url !== mediaUrl && videoRef.current) {
        const v = videoRef.current;
        resumeRef.current = { time: v.currentTime || currentTime, play: !v.paused };
      }
      updatePref('quality', qualityId);
      flashNotice(`Quality: ${qualityId === 'auto' ? 'Auto' : qualityId}`);
    },
    [qualities, mediaUrl, currentTime, updatePref, flashNotice]
  );

  /* ---------- cues */
  const cues = useMemo(() => {
    const stored = Array.isArray(lesson?.transcriptCues) ? lesson.transcriptCues : [];
    const hasExplicitTiming = /\d{1,2}:\d{2}/.test(lesson?.transcriptText || '');
    if (lesson?.transcriptText && (stored.length === 0 || (!hasExplicitTiming && videoDurationSec > 0))) {
      return parseTranscriptClient(lesson.transcriptText, videoDurationSec || Number(lesson?.duration || 10) * 60);
    }
    if (stored.length > 0) {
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

  const paragraphs = useMemo(() => groupCuesIntoParagraphs(cues), [cues]);
  const hasSpeakers = cues.some((c) => c.speaker);

  const hoverCue = useMemo(() => {
    if (!hoverSeek || cues.length === 0) return null;
    return cues.find((c) => hoverSeek.time >= c.start && hoverSeek.time < c.end) || null;
  }, [hoverSeek, cues]);

  /* ---------- playback & volume sync */
  const seekTo = useCallback((t, play = true) => {
    const v = videoRef.current;
    if (!v) return;
    const maxD = Number.isFinite(v.duration) && v.duration > 0 ? v.duration : Number.MAX_SAFE_INTEGER;
    const nextTime = Math.min(maxD, Math.max(0, t));
    v.currentTime = nextTime;
    setCurrentTime(nextTime);
    if (play) v.play().catch(() => {});
  }, []);

  const playCueIndex = useCallback(
    (idx) => {
      if (idx < 0 || idx >= cues.length || !videoRef.current) return;
      pauseTargetRef.current = prefs.stepByLine ? cues[idx].end : null;
      seekTo(cues[idx].start + 0.01, true);
    },
    [cues, prefs.stepByLine, seekTo]
  );

  const togglePlay = useCallback(() => {
    const v = videoRef.current;
    if (!v) return;
    if (!v.paused) {
      v.pause();
      pauseTargetRef.current = null;
      return;
    }
    const idx = activeIndex >= 0 ? activeIndex : 0;
    pauseTargetRef.current = prefs.stepByLine && cues[idx] ? cues[idx].end : null;
    setShield('');
    v.play().catch(() => {});
  }, [activeIndex, cues, prefs.stepByLine]);

  const handleToggleStepByLine = useCallback(() => {
    pauseTargetRef.current = null;
    setPrefs((p) => {
      const next = !p.stepByLine;
      flashNotice(`Line-by-line ${next ? 'ON' : 'OFF'}`);
      return { ...p, stepByLine: next };
    });
  }, [flashNotice]);

  useEffect(() => {
    const v = videoRef.current;
    if (!v) return;
    v.playbackRate = Number(prefs.speed) || 1;
    v.volume = Math.min(1, Math.max(0, Number(prefs.volume ?? 1)));
    v.muted = Boolean(prefs.muted);
    v.loop = Boolean(prefs.loop);
  }, [prefs.speed, prefs.volume, prefs.muted, prefs.loop, mediaUrl]);

  const handleTimeUpdate = () => {
    const v = videoRef.current;
    if (!v) return;
    const t = v.currentTime || 0;
    setCurrentTime(t);
    const now = Date.now();
    if (lesson?._id && now - lastMomentSaveAtRef.current >= 500) {
      lastMomentSaveAtRef.current = now;
      writeVideoMoment(lesson._id, t, !v.paused);
    }
    if (v.buffered && v.buffered.length > 0) {
      setBufferedEnd(v.buffered.end(v.buffered.length - 1));
    }
    if (prefs.stepByLine && pauseTargetRef.current !== null && t >= pauseTargetRef.current) {
      v.pause();
      pauseTargetRef.current = null;
    }
  };

  /* ---------- signed URL refresh */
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
    if (v.videoHeight) {
      setNativeHeight(v.videoHeight);
      setNativeResolution(`${v.videoWidth}×${v.videoHeight} (${v.videoHeight}p)`);
    }
    v.playbackRate = Number(prefs.speed) || 1;
    v.volume = Math.min(1, Math.max(0, Number(prefs.volume ?? 1)));
    v.muted = Boolean(prefs.muted);
    v.loop = Boolean(prefs.loop);
    if (resumeRef.current) {
      v.currentTime = resumeRef.current.time;
      if (resumeRef.current.play) v.play().catch(() => {});
      resumeRef.current = null;
    }
  };

  const handleVideoError = () => {
    if (!source.needsSigning || source.loading) return;
    const v = videoRef.current;
    resumeRef.current = { time: v?.currentTime || currentTime, play: isPlaying };
    source.refresh();
  };

  /* ---------- auto-hide HUD timer */
  const bumpControls = useCallback(() => {
    setControlsVisible(true);
    if (hideTimerRef.current) clearTimeout(hideTimerRef.current);
    if (!isPlaying || settingsOpen || isDraggingSeekRef.current) return;
    hideTimerRef.current = setTimeout(() => {
      setControlsVisible(false);
    }, 2600);
  }, [isPlaying, settingsOpen]);

  useEffect(() => {
    bumpControls();
    return () => {
      if (hideTimerRef.current) clearTimeout(hideTimerRef.current);
    };
  }, [isPlaying, settingsOpen, bumpControls]);

  /* ---------- fullscreen */
  useEffect(() => {
    const onFs = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFs);
    return () => document.removeEventListener('fullscreenchange', onFs);
  }, []);

  const toggleFullscreen = useCallback(() => {
    if (document.fullscreenElement) {
      document.exitFullscreen?.().catch(() => {});
    } else {
      frameRef.current?.requestFullscreen?.().catch(() => {});
    }
  }, []);

  /* ---------- seek bar pointer scrubbing */
  const resolveSeekFromClientX = useCallback(
    (clientX) => {
      const bar = seekBarRef.current;
      if (!bar || !videoDurationSec) return null;
      const rect = bar.getBoundingClientRect();
      const ratio = Math.min(1, Math.max(0, (clientX - rect.left) / Math.max(1, rect.width)));
      return {
        ratio,
        time: ratio * videoDurationSec,
        xPct: Math.min(94, Math.max(6, ratio * 100)),
      };
    },
    [videoDurationSec]
  );

  const handleSeekPointerDown = (e) => {
    e.stopPropagation();
    const pos = resolveSeekFromClientX(e.clientX);
    if (!pos || !videoRef.current) return;
    isDraggingSeekRef.current = true;
    pauseTargetRef.current = null;
    videoRef.current.currentTime = pos.time;
    setCurrentTime(pos.time);
    setHoverSeek(pos);
  };

  useEffect(() => {
    const onMove = (e) => {
      if (!isDraggingSeekRef.current) return;
      const pos = resolveSeekFromClientX(e.clientX);
      if (!pos || !videoRef.current) return;
      videoRef.current.currentTime = pos.time;
      setCurrentTime(pos.time);
      setHoverSeek(pos);
    };
    const onUp = () => {
      if (isDraggingSeekRef.current) {
        isDraggingSeekRef.current = false;
        bumpControls();
      }
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
  }, [resolveSeekFromClientX, bumpControls]);

  /* ---------- screen-recorder & capture restrictions */
  const protectedMode = source.needsSigning && !isYT && protection?.enabled !== false;
  const showWatermark = Boolean(
    protectedMode &&
      protection?.watermark !== false &&
      (source.watermarkInstructor || source.watermarkSite)
  );

  // Tab switch, blur, capture/recorder hotkeys, DevTools keys, print & stream capture blocking
  useEffect(() => {
    if (!protectedMode) return undefined;
    const pauseOnSwitch = protection?.pauseOnTabSwitch !== false;

    const triggerShield = (reason, eventName = null, detail = '') => {
      try {
        videoRef.current?.pause();
      } catch {
        // Ignore pause errors
      }
      setShield(reason);
      if (eventName) report(eventName, detail);
    };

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
      const k = String(e.key || '');
      const lower = k.toLowerCase();

      const isPrintScreen =
        k === 'PrintScreen' ||
        e.code === 'PrintScreen' ||
        (e.metaKey && e.shiftKey && ['3', '4', '5', '6', 's', 'S'].includes(k)) ||
        (e.metaKey && e.altKey && ['r', 'R', 'g', 'G'].includes(k)) ||
        (e.metaKey && lower === 'g') ||
        (e.ctrlKey && e.shiftKey && e.altKey && lower === 's');

      if (isPrintScreen) {
        e.preventDefault?.();
        triggerShield('blank', 'capture_key', k || e.code || 'CaptureKey');
        if (navigator.clipboard?.writeText) navigator.clipboard.writeText(' ').catch(() => {});
        return;
      }

      const isDevToolsKey =
        k === 'F12' ||
        ((e.ctrlKey || e.metaKey) && e.shiftKey && ['i', 'j', 'c', 'k'].includes(lower));
      if (isDevToolsKey) {
        e.preventDefault?.();
        triggerShield('devtools', 'devtools_open', k);
        return;
      }

      if ((e.ctrlKey || e.metaKey) && ['p', 's', 'u'].includes(lower)) {
        e.preventDefault?.();
        triggerShield(
          'blank',
          lower === 'p' ? 'print_blocked' : 'capture_key',
          `${e.ctrlKey ? 'Ctrl' : 'Cmd'}+${k.toUpperCase()}`
        );
      }
    };

    const onBeforePrint = () => triggerShield('blank', 'print_blocked', 'beforeprint');

    const onFsChange = () => {
      if (!document.fullscreenElement && videoRef.current && !videoRef.current.paused) {
        report('fullscreen_exit');
      }
    };

    // Guard against in-tab browser getDisplayMedia recording calls while lecture is mounted
    const md = navigator.mediaDevices;
    const origGetDisplayMedia = md && typeof md.getDisplayMedia === 'function' ? md.getDisplayMedia : null;
    if (md && origGetDisplayMedia) {
      try {
        md.getDisplayMedia = function blockedGetDisplayMedia() {
          triggerShield('recorder', 'recorder_blocked', 'getDisplayMedia');
          return Promise.reject(
            new DOMException('Screen recording is restricted for protected lectures.', 'NotAllowedError')
          );
        };
      } catch {
        // Ignore read-only mediaDevices implementations
      }
    }

    // Guard <video>.captureStream / Picture-in-Picture extraction
    const v = videoRef.current;
    const origCapture = v && typeof v.captureStream === 'function' ? v.captureStream : null;
    const origMozCapture = v && typeof v.mozCaptureStream === 'function' ? v.mozCaptureStream : null;
    const onEnterPip = () => {
      document.exitPictureInPicture?.().catch(() => {});
      triggerShield('recorder', 'pip_blocked', 'enterpictureinpicture');
    };
    if (v) {
      v.addEventListener('enterpictureinpicture', onEnterPip);
      try {
        Object.defineProperty(v, 'captureStream', {
          configurable: true,
          value: () => {
            triggerShield('recorder', 'recorder_blocked', 'captureStream');
            throw new DOMException('Capture stream disabled for protected lectures.', 'NotAllowedError');
          },
        });
        Object.defineProperty(v, 'mozCaptureStream', {
          configurable: true,
          value: () => {
            triggerShield('recorder', 'recorder_blocked', 'mozCaptureStream');
            throw new DOMException('Capture stream disabled for protected lectures.', 'NotAllowedError');
          },
        });
      } catch {
        // Fallback if video properties cannot be shadowed
      }
    }

    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('blur', onBlur);
    window.addEventListener('keyup', onKey);
    window.addEventListener('keydown', onKey);
    window.addEventListener('beforeprint', onBeforePrint);
    document.addEventListener('fullscreenchange', onFsChange);

    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('blur', onBlur);
      window.removeEventListener('keyup', onKey);
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('beforeprint', onBeforePrint);
      document.removeEventListener('fullscreenchange', onFsChange);
      if (md && origGetDisplayMedia) {
        try {
          md.getDisplayMedia = origGetDisplayMedia;
        } catch {
          // Ignore restore failure
        }
      }
      if (v) {
        v.removeEventListener('enterpictureinpicture', onEnterPip);
        try {
          if (origCapture) Object.defineProperty(v, 'captureStream', { configurable: true, value: origCapture });
          else delete v.captureStream;
          if (origMozCapture) Object.defineProperty(v, 'mozCaptureStream', { configurable: true, value: origMozCapture });
          else delete v.mozCaptureStream;
        } catch {
          // Ignore restore failure
        }
      }
    };
  }, [protectedMode, protection?.pauseOnTabSwitch, report, mediaUrl]);

  // Watermark anti-tamper monitor: pause & black out if watermark DOM/styles are altered or removed
  useEffect(() => {
    if (!protectedMode || !showWatermark || !mediaUrl) return undefined;
    let lastReportedAt = 0;

    const flagTamper = (detail) => {
      videoRef.current?.pause();
      setShield((prev) => (prev === 'tamper' ? prev : 'tamper'));
      const now = Date.now();
      if (now - lastReportedAt > 10000) {
        lastReportedAt = now;
        report('watermark_tampered', detail);
      }
    };

    const checkIntegrity = () => {
      const container = frameRef.current;
      const layer = watermarkLayerRef.current;
      if (!container || !layer || !container.contains(layer) || layer.children.length === 0) {
        flagTamper('dom_missing');
        return;
      }
      const st = window.getComputedStyle(layer);
      if (st.display === 'none' || st.visibility === 'hidden' || Number(st.opacity) < 0.1) {
        flagTamper('style_hidden');
        return;
      }
      for (const child of Array.from(layer.children)) {
        const cst = window.getComputedStyle(child);
        if (cst.display === 'none' || cst.visibility === 'hidden' || Number(cst.opacity) < 0.05) {
          flagTamper('child_hidden');
          return;
        }
      }
    };

    const observer = typeof MutationObserver !== 'undefined' ? new MutationObserver(checkIntegrity) : null;
    if (observer && frameRef.current && watermarkLayerRef.current) {
      observer.observe(frameRef.current, { childList: true });
      observer.observe(watermarkLayerRef.current, {
        childList: true,
        subtree: true,
        attributes: true,
        attributeFilter: ['style', 'class', 'hidden'],
      });
    }
    const interval = setInterval(checkIntegrity, 3000);
    return () => {
      observer?.disconnect();
      clearInterval(interval);
    };
  }, [protectedMode, showWatermark, mediaUrl, report]);

  /* ---------- transcript right-side / overlay logic */
  const toggleRightTranscriptOverlay = useCallback(() => {
    if (cues.length === 0) return;
    setPrefs((prev) => {
      let next;
      if (isFullscreen) {
        next = prev.transcriptPlacement === 'off' ? 'overlay' : 'off';
      } else {
        next = prev.transcriptPlacement === 'overlay' ? 'side' : 'overlay';
      }
      flashNotice(
        next === 'overlay'
          ? 'Transcript Overlay'
          : next === 'off'
          ? 'Transcript Off'
          : 'Transcript Side'
      );
      return { ...prev, transcriptPlacement: next };
    });
  }, [cues.length, isFullscreen, flashNotice]);

  const showOverlayTranscript =
    !isYT &&
    cues.length > 0 &&
    !shield &&
    (prefs.transcriptPlacement === 'overlay' ||
      (isFullscreen && prefs.transcriptPlacement !== 'off'));

  const renderSideInSidebar = Boolean(
    transcriptSidebarTarget &&
      cues.length > 0 &&
      !isFullscreen &&
      !prefs.theater &&
      ((isYT && prefs.transcriptPlacement !== 'off') ||
        (!isYT && prefs.transcriptPlacement === 'side'))
  );

  const showSideTranscript = Boolean(
    !renderSideInSidebar &&
      cues.length > 0 &&
      !isFullscreen &&
      ((isYT && prefs.transcriptPlacement !== 'off') ||
        (!isYT && prefs.transcriptPlacement === 'side'))
  );

  useEffect(() => {
    onTranscriptStateChange?.({
      hasTranscript: cues.length > 0,
      placement: prefs.transcriptPlacement,
      inSidebar: renderSideInSidebar,
    });
  }, [cues.length, prefs.transcriptPlacement, renderSideInSidebar, onTranscriptStateChange]);

  useEffect(() => {
    if (!transcriptCommand?.placement) return;
    updatePref('transcriptPlacement', transcriptCommand.placement);
    if (transcriptCommand.placement === 'off') flashNotice('Transcript Hidden');
    else if (transcriptCommand.placement === 'side') flashNotice('Transcript Open');
  }, [transcriptCommand, updatePref, flashNotice]);

  /* ---------- keyboard shortcuts */
  const onPlayerKeyDown = (e) => {
    if (['INPUT', 'TEXTAREA', 'SELECT'].includes(e.target.tagName)) return;
    const v = videoRef.current;
    const step = Number(prefs.skipSeconds) || 10;
    if (e.key === 'Escape' && settingsOpen) {
      setSettingsOpen(false);
      return;
    }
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
        seekTo(v.currentTime - step, !v.paused);
        flashNotice(`-${step}s`);
        break;
      case 'l':
      case 'L':
      case 'ArrowRight':
        e.preventDefault();
        seekTo(v.currentTime + step, !v.paused);
        flashNotice(`+${step}s`);
        break;
      case 'ArrowUp':
        e.preventDefault();
        setPrefs((p) => {
          const nextVol = Math.min(1, Math.round((p.volume + 0.1) * 100) / 100);
          return { ...p, volume: nextVol, muted: false };
        });
        break;
      case 'ArrowDown':
        e.preventDefault();
        setPrefs((p) => {
          const nextVol = Math.max(0, Math.round((p.volume - 0.1) * 100) / 100);
          return { ...p, volume: nextVol, muted: nextVol === 0 };
        });
        break;
      case 'm':
      case 'M':
        updatePref('muted', !prefs.muted);
        break;
      case 'c':
      case 'C':
        updatePref('showCaptions', !prefs.showCaptions);
        break;
      case 't':
      case 'T':
        toggleRightTranscriptOverlay();
        break;
      case 'w':
      case 'W':
        if (!isFullscreen) toggleTheater();
        break;
      case 'f':
      case 'F':
        toggleFullscreen();
        break;
      default:
    }
  };

  /* ---------- render */
  const hasVideo = Boolean(rawPath || lesson?.protectedVideo);
  if (!hasVideo && cues.length === 0) return null;

  const progressPct = videoDurationSec > 0 ? Math.min(100, (currentTime / videoDurationSec) * 100) : 0;
  const bufferedPct = videoDurationSec > 0 ? Math.min(100, (bufferedEnd / videoDurationSec) * 100) : 0;

  const captionSizeCls =
    prefs.captionSize === 'sm'
      ? 'text-[11px] sm:text-xs'
      : prefs.captionSize === 'lg'
      ? 'text-sm sm:text-base'
      : 'text-xs sm:text-sm';

  return (
    <div className="mb-6 space-y-2.5">
      <div className={`grid grid-cols-1 ${showSideTranscript ? 'lg:grid-cols-12' : ''} gap-4 items-stretch`}>
        {/* ---------------- Video Player Frame */}
        <div
          className={
            showSideTranscript
              ? `${prefs.theater ? 'lg:col-span-9' : 'lg:col-span-8'} flex flex-col gap-2`
              : 'flex flex-col gap-2'
          }
          tabIndex={-1}
          onKeyDown={onPlayerKeyDown}
        >
          {hasVideo && (
            <div
              ref={frameRef}
              onMouseMove={bumpControls}
              onMouseLeave={() => {
                if (isPlaying && !settingsOpen && !isDraggingSeekRef.current) setControlsVisible(false);
                setVolumeOpen(false);
              }}
              onContextMenu={(e) => {
                if (protectedMode) {
                  e.preventDefault();
                  report('context_menu');
                }
              }}
              className={`relative w-full bg-black overflow-hidden select-none group/player ${
                isFullscreen
                  ? 'h-screen w-screen rounded-none border-0'
                  : prefs.theater
                  ? 'aspect-video max-h-[76vh] rounded-xl border border-slate-700 shadow-2xl'
                  : 'aspect-video rounded-xl border border-surface-border shadow-md'
              } ${protectedMode ? 'protected-media' : ''}`}
            >
              {isYT ? (
                <iframe
                  src={getEmbedVideoUrl(rawPath, currentTime)}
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
                  key={`${lesson?._id || rawPath}::${activeQualityOption?.url || 'src'}`}
                  playsInline
                  preload={prefs.quality === '480p' || prefs.quality === '360p' ? 'metadata' : 'auto'}
                  src={mediaUrl}
                  controlsList="nodownload noremoteplayback noplaybackrate"
                  disablePictureInPicture
                  disableRemotePlayback
                  x-webkit-airplay="deny"
                  onClick={() => {
                    if (settingsOpen) {
                      setSettingsOpen(false);
                      return;
                    }
                    togglePlay();
                  }}
                  onDoubleClick={toggleFullscreen}
                  onLoadedMetadata={handleLoadedMetadata}
                  onTimeUpdate={handleTimeUpdate}
                  onPlay={() => {
                    if (protectedMode && protection?.pauseOnTabSwitch !== false && !document.hasFocus()) {
                      videoRef.current?.pause();
                      setIsPlaying(false);
                      setShield('blur');
                      report('window_blur', 'play_without_focus');
                      return;
                    }
                    setIsPlaying(true);
                    setShield('');
                  }}
                  onPause={() => {
                    setIsPlaying(false);
                    setControlsVisible(true);
                    if (lesson?._id && videoRef.current) {
                      writeVideoMoment(lesson._id, videoRef.current.currentTime || 0, false);
                    }
                  }}
                  onEnded={() => {
                    if (!prefs.loop) {
                      setIsPlaying(false);
                      pauseTargetRef.current = null;
                      if (lesson?._id) {
                        writeVideoMoment(lesson._id, 0, false);
                      }
                      setControlsVisible(true);
                    }
                  }}
                  onError={handleVideoError}
                  onDragStart={(e) => e.preventDefault()}
                  className={`w-full h-full object-contain cursor-pointer ${
                    shield ? 'opacity-0 invisible' : ''
                  }`}
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center text-slate-300 text-sm">
                  Preparing secure stream…
                </div>
              )}

              {/* Dual-contrast forensic watermark: instructor name + website name */}
              {showWatermark && (
                <div
                  ref={watermarkLayerRef}
                  className="pointer-events-none absolute inset-0 overflow-hidden z-20 select-none"
                  aria-hidden="true"
                >
                  {source.watermarkInstructor && (
                    <div
                      style={{
                        textShadow: '0 1px 2px rgba(0, 0, 0, 0.9), 0 0 6px rgba(0, 0, 0, 0.75)',
                      }}
                      className="watermark-drift absolute top-0 left-0 text-[11px] sm:text-xs font-semibold text-white/45 whitespace-nowrap"
                    >
                      {source.watermarkInstructor}
                    </div>
                  )}
                  {source.watermarkSite && (
                    <div
                      style={{
                        textShadow: '0 1px 2px rgba(0, 0, 0, 0.9)',
                      }}
                      className="absolute bottom-16 left-3 text-[10px] text-white/35 font-mono"
                    >
                      {source.watermarkSite}
                    </div>
                  )}
                </div>
              )}

              {/* Subtle Top Title Bar */}
              {!isYT && mediaUrl && !shield && (
                <div
                  className={`pointer-events-none absolute inset-x-0 top-0 z-20 px-3.5 pt-2.5 pb-6 bg-gradient-to-b from-black/70 to-transparent transition-opacity duration-200 ${
                    controlsVisible || settingsOpen ? 'opacity-100' : 'opacity-0'
                  }`}
                >
                  <p
                    className={`text-xs sm:text-sm font-semibold text-white truncate drop-shadow ${
                      showOverlayTranscript ? 'max-w-[54%]' : ''
                    }`}
                  >
                    {lesson?.title || 'Lecture Video'}
                  </p>
                </div>
              )}

              {/* Transient action flash badge */}
              {statusFlash && (
                <div className="pointer-events-none absolute top-10 left-1/2 -translate-x-1/2 z-30 px-3 py-1 rounded-full bg-black/80 text-white text-xs font-semibold border border-white/15 shadow-lg">
                  {statusFlash}
                </div>
              )}

              {/* Center Play Button when paused */}
              {!isYT && mediaUrl && !isPlaying && !shield && (
                <button
                  type="button"
                  onClick={togglePlay}
                  aria-label="Play video"
                  className="absolute inset-0 m-auto w-14 h-14 sm:w-16 sm:h-16 rounded-full bg-primary-600/90 hover:bg-primary-500 text-white flex items-center justify-center shadow-2xl border border-white/25 transition transform hover:scale-105 z-20"
                >
                  <HiPlay className="w-7 h-7 sm:w-8 sm:h-8 ml-0.5" />
                </button>
              )}

              {/* Live Caption Overlay */}
              {!isYT && prefs.showCaptions && activeCue && !shield && (
                <div
                  className={`pointer-events-none absolute inset-x-4 z-20 flex justify-center transition-all duration-200 ${
                    controlsVisible ? 'bottom-20' : 'bottom-5'
                  } ${showOverlayTranscript ? 'sm:pr-[44%]' : ''}`}
                >
                  <div
                    style={{
                      backgroundColor: `rgba(0, 0, 0, ${Math.min(1, Math.max(0, prefs.captionBgOpacity / 100))})`,
                    }}
                    className={`max-w-2xl px-3.5 py-1 rounded-lg text-white text-center leading-snug shadow-lg ${captionSizeCls}`}
                  >
                    {activeCue.speaker && (
                      <span className="text-amber-300 font-bold mr-1.5">{activeCue.speaker}:</span>
                    )}
                    <CueText text={activeCue.text} />
                  </div>
                </div>
              )}

              {/* Right-Side Transparent Transcript Overlay (inside video frame) */}
              {showOverlayTranscript && (
                <div
                  className={`absolute top-2.5 right-2.5 z-30 w-[min(340px,74%)] sm:w-[min(340px,42%)] min-w-[215px] transition-all duration-200 ${
                    controlsVisible || settingsOpen ? 'bottom-16' : 'bottom-3'
                  }`}
                >
                  <TranscriptPanel
                    mode="overlay"
                    isDark={isDark}
                    isYT={isYT}
                    protectedMode={protectedMode}
                    cues={cues}
                    paragraphs={paragraphs}
                    activeIndex={activeIndex}
                    currentTime={currentTime}
                    hasSpeakers={hasSpeakers}
                    view={prefs.transcriptView}
                    onChangeView={(v) => updatePref('transcriptView', v)}
                    autoScroll={prefs.autoScroll}
                    onChangeAutoScroll={(val) => updatePref('autoScroll', val)}
                    searchQuery={searchQuery}
                    onChangeSearchQuery={setSearchQuery}
                    transparency={prefs.transcriptTransparency}
                    onChangeTransparency={(val) => updatePref('transcriptTransparency', val)}
                    fontSize={prefs.transcriptFontSize}
                    placement={prefs.transcriptPlacement}
                    onChangePlacement={(val) => updatePref('transcriptPlacement', val)}
                    isFullscreen={isFullscreen}
                    onPlayCueIndex={playCueIndex}
                    onCloseOverlay={() => updatePref('transcriptPlacement', isFullscreen ? 'off' : 'side')}
                  />
                </div>
              )}

              {/* Standard In-Player Settings Menu */}
              {!isYT && mediaUrl && !shield && settingsOpen && (
                <div className="absolute right-3 bottom-16 top-3 flex items-end justify-end z-40 pointer-events-none">
                  <div className="h-full flex items-end">
                    <PlayerSettingsMenu
                      isOpen={settingsOpen}
                      initialTab="main"
                      cuesCount={cues.length}
                      prefs={prefs}
                      qualities={qualities}
                      nativeResolution={nativeResolution}
                      onUpdatePref={updatePref}
                      onSelectQuality={handleSelectQuality}
                      onToggleStepByLine={handleToggleStepByLine}
                      onResetPrefs={() => {
                        setPrefs(DEFAULT_PREFS);
                        flashNotice('Settings Reset');
                      }}
                    />
                  </div>
                </div>
              )}

              {/* Bottom Standard Video Player Control Bar */}
              {!isYT && mediaUrl && !shield && (
                <div
                  onClick={(e) => e.stopPropagation()}
                  onDoubleClick={(e) => e.stopPropagation()}
                  className={`absolute inset-x-0 bottom-0 z-30 px-3 pb-2 pt-6 bg-gradient-to-t from-black/90 via-black/55 to-transparent transition-opacity duration-200 ${
                    controlsVisible || settingsOpen ? 'opacity-100' : 'opacity-0 pointer-events-none'
                  }`}
                >
                  {/* Scrubbable Seek Bar */}
                  <div
                    ref={seekBarRef}
                    onPointerDown={handleSeekPointerDown}
                    onMouseMove={(e) => {
                      const pos = resolveSeekFromClientX(e.clientX);
                      if (pos) setHoverSeek(pos);
                    }}
                    onMouseLeave={() => {
                      if (!isDraggingSeekRef.current) setHoverSeek(null);
                    }}
                    className="relative h-4 flex items-center cursor-pointer group/seek mb-1"
                  >
                    {hoverSeek && (
                      <div
                        style={{ left: `${hoverSeek.xPct}%` }}
                        className="pointer-events-none -translate-x-1/2 bottom-5 absolute px-2 py-1 rounded-md bg-slate-950/95 border border-white/20 text-white text-[10px] shadow-xl whitespace-nowrap max-w-[230px]"
                      >
                        <div className="font-mono font-bold text-center">
                          {formatCueTime(hoverSeek.time)}
                        </div>
                        {hoverCue && (
                          <div className="text-white/80 truncate text-[9px] mt-0.5">
                            {cuePlainText(hoverCue.text)}
                          </div>
                        )}
                      </div>
                    )}

                    <div className="w-full h-1 group-hover/seek:h-1.5 bg-white/25 rounded-full overflow-hidden relative transition-all">
                      <div
                        style={{ width: `${bufferedPct}%` }}
                        className="absolute inset-y-0 left-0 bg-white/35 rounded-full"
                      />
                      <div
                        style={{ width: `${progressPct}%` }}
                        className="absolute inset-y-0 left-0 bg-primary-400 rounded-full"
                      />
                    </div>
                    <div
                      style={{ left: `${progressPct}%` }}
                      className="w-3 h-3 rounded-full bg-white border-2 border-primary-500 shadow -translate-x-1/2 absolute scale-0 group-hover/seek:scale-100 transition-transform"
                    />
                  </div>

                  {/* Control Row */}
                  <div className="flex items-center justify-between gap-2 text-white">
                    {/* Left: Play/Pause, Skip, Volume, Clock */}
                    <div className="flex items-center gap-1 sm:gap-1.5 min-w-0">
                      <button
                        type="button"
                        onClick={togglePlay}
                        className="p-1.5 rounded-lg hover:bg-white/15 transition"
                        title={isPlaying ? 'Pause (Space)' : 'Play (Space)'}
                      >
                        {isPlaying ? <HiPause className="w-5 h-5" /> : <HiPlay className="w-5 h-5" />}
                      </button>

                      <button
                        type="button"
                        onClick={() => seekTo(currentTime - prefs.skipSeconds, isPlaying)}
                        className="p-1.5 rounded-lg hover:bg-white/15 transition hidden sm:inline-flex items-center"
                        title={`Rewind ${prefs.skipSeconds}s (J)`}
                      >
                        <HiOutlineRewind className="w-4 h-4" />
                      </button>

                      <button
                        type="button"
                        onClick={() => seekTo(currentTime + prefs.skipSeconds, isPlaying)}
                        className="p-1.5 rounded-lg hover:bg-white/15 transition hidden sm:inline-flex items-center"
                        title={`Forward ${prefs.skipSeconds}s (L)`}
                      >
                        <HiOutlineFastForward className="w-4 h-4" />
                      </button>

                      <div
                        className="flex items-center gap-1"
                        onMouseEnter={() => setVolumeOpen(true)}
                      >
                        <button
                          type="button"
                          onClick={() => updatePref('muted', !prefs.muted)}
                          className="p-1.5 rounded-lg hover:bg-white/15 transition"
                          title="Mute / Unmute (M)"
                        >
                          {prefs.muted || prefs.volume === 0 ? (
                            <HiOutlineVolumeOff className="w-4 h-4 text-rose-300" />
                          ) : (
                            <HiOutlineVolumeUp className="w-4 h-4" />
                          )}
                        </button>
                        <input
                          type="range"
                          min={0}
                          max={1}
                          step={0.05}
                          value={prefs.muted ? 0 : prefs.volume}
                          onChange={(e) => {
                            const val = Number(e.target.value);
                            setPrefs((p) => ({ ...p, volume: val, muted: val === 0 }));
                          }}
                          aria-label="Volume"
                          className={`transition-all duration-200 h-1 accent-primary-400 cursor-pointer ${
                            volumeOpen ? 'w-14 sm:w-16 opacity-100 mr-1' : 'w-0 sm:w-12 opacity-0 sm:opacity-90'
                          }`}
                        />
                      </div>

                      <span className="font-mono text-[11px] text-white/90 whitespace-nowrap ml-0.5">
                        {formatCueTime(currentTime)} / {formatCueTime(videoDurationSec)}
                      </span>
                    </div>

                    {/* Right: CC, Transcript Overlay, Settings, Theater, Fullscreen */}
                    <div className="flex items-center gap-1 shrink-0">
                      {cues.length > 0 && (
                        <>
                          <button
                            type="button"
                            onClick={() => updatePref('showCaptions', !prefs.showCaptions)}
                            className={`px-2 py-0.5 rounded text-[11px] font-bold transition ${
                              prefs.showCaptions
                                ? 'bg-primary-600 text-white border border-primary-400'
                                : 'text-white/80 hover:bg-white/15'
                            }`}
                            title="Subtitles / Captions (C)"
                          >
                            CC
                          </button>

                          <button
                            type="button"
                            onClick={toggleRightTranscriptOverlay}
                            className={`p-1.5 rounded-lg transition ${
                              showOverlayTranscript
                                ? 'bg-primary-600 text-white'
                                : 'text-white/85 hover:bg-white/15'
                            }`}
                            title="Right-side Transparent Transcript Overlay (T)"
                          >
                            <HiOutlineDocumentText className="w-4 h-4" />
                          </button>
                        </>
                      )}

                      <button
                        type="button"
                        onClick={() => {
                          setSettingsOpen((o) => !o);
                          setControlsVisible(true);
                        }}
                        className={`p-1.5 rounded-lg transition ${
                          settingsOpen ? 'bg-white/20 text-primary-300 rotate-45' : 'hover:bg-white/15'
                        }`}
                        title="Settings (Quality, Speed, Transcript, Captions)"
                      >
                        <HiOutlineCog className="w-4 h-4 transition-transform" />
                      </button>

                      {!isFullscreen && (
                        <button
                          type="button"
                          onClick={toggleTheater}
                          className={`hidden sm:inline-flex p-1.5 rounded-lg transition ${
                            prefs.theater ? 'bg-primary-600 text-white' : 'hover:bg-white/15'
                          }`}
                          title={prefs.theater ? 'Exit Theater View (W)' : 'Theater View (W)'}
                        >
                          <HiOutlineDesktopComputer className="w-4 h-4" />
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={toggleFullscreen}
                        className="p-1.5 rounded-lg hover:bg-white/15 transition"
                        title="Fullscreen (F)"
                      >
                        <HiOutlineArrowsExpand className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {/* Shield after tab switch, capture key, recorder hook, DevTools, or tamper */}
              {shield && (
                <button
                  type="button"
                  onClick={() => {
                    if (document.hidden || !document.hasFocus()) return;
                    togglePlay();
                  }}
                  className={`absolute inset-0 z-50 flex flex-col items-center justify-center gap-2 text-white text-sm font-semibold px-6 text-center ${
                    shield === 'blur' ? 'bg-black/95 backdrop-blur-2xl' : 'bg-black'
                  }`}
                >
                  <HiOutlineShieldCheck className="w-8 h-8 text-amber-400" />
                  <span>
                    {shield === 'devtools'
                      ? 'Developer tools inspection is restricted during protected lectures.'
                      : shield === 'recorder'
                      ? 'Screen recording and media stream capture are restricted on this lecture.'
                      : shield === 'tamper'
                      ? 'Watermark tampering detected — lecture playback paused.'
                      : shield === 'blank'
                      ? 'Screen capture and printing are not permitted for lecture videos.'
                      : 'Paused while window or tab was out of focus.'}
                  </span>
                  <span className="text-xs font-normal opacity-80">Return focus and click to resume</span>
                </button>
              )}
            </div>
          )}

          {/* Slim Meta Strip */}
          {(protectedMode || (cues.length > 0 && prefs.transcriptPlacement === 'off')) && (
            <div className="px-1 flex flex-wrap items-center justify-between gap-2 text-[11px] opacity-70">
              {!isYT && protectedMode ? (
                <span className="inline-flex items-center gap-1">
                  <HiOutlineShieldCheck className="w-3.5 h-3.5" />
                  Protected lecture · stream refreshes automatically · Space play · J/L ±{prefs.skipSeconds}s · C captions · T transcript · F fullscreen
                </span>
              ) : (
                <span />
              )}

              {cues.length > 0 && prefs.transcriptPlacement === 'off' && (
                <button
                  type="button"
                  onClick={() => updatePref('transcriptPlacement', 'side')}
                  className="text-primary-600 hover:underline font-semibold"
                >
                  Show right transcript panel
                </button>
              )}
            </div>
          )}
        </div>

        {/* ---------------- Docked Right-Side Transcript Panel (Modals / Theater) */}
        {showSideTranscript && (
          <div className={`${prefs.theater ? 'lg:col-span-3' : 'lg:col-span-4'} relative min-h-[320px] lg:min-h-0`}>
            <div className="lg:absolute lg:inset-0 h-full">
              <TranscriptPanel
                mode="side"
                isDark={isDark}
                isYT={isYT}
                protectedMode={protectedMode}
                cues={cues}
                paragraphs={paragraphs}
                activeIndex={activeIndex}
                currentTime={currentTime}
                hasSpeakers={hasSpeakers}
                view={prefs.transcriptView}
                onChangeView={(v) => updatePref('transcriptView', v)}
                autoScroll={prefs.autoScroll}
                onChangeAutoScroll={(val) => updatePref('autoScroll', val)}
                searchQuery={searchQuery}
                onChangeSearchQuery={setSearchQuery}
                transparency={prefs.transcriptTransparency}
                onChangeTransparency={(val) => updatePref('transcriptTransparency', val)}
                fontSize={prefs.transcriptFontSize}
                placement={prefs.transcriptPlacement}
                onChangePlacement={(val) => updatePref('transcriptPlacement', val)}
                isFullscreen={isFullscreen}
                onPlayCueIndex={playCueIndex}
                onHideTranscript={() => {
                  updatePref('transcriptPlacement', 'off');
                  flashNotice('Transcript Hidden');
                }}
              />
            </div>
          </div>
        )}
      </div>

      {/* Portal Transcript into Courseware Outline Sidebar when active on LearningPage */}
      {renderSideInSidebar &&
        transcriptSidebarTarget &&
        createPortal(
          <TranscriptPanel
            mode="side"
            inSidebar={true}
            isDark={isDark}
            isYT={isYT}
            protectedMode={protectedMode}
            cues={cues}
            paragraphs={paragraphs}
            activeIndex={activeIndex}
            currentTime={currentTime}
            hasSpeakers={hasSpeakers}
            view={prefs.transcriptView}
            onChangeView={(v) => updatePref('transcriptView', v)}
            autoScroll={prefs.autoScroll}
            onChangeAutoScroll={(val) => updatePref('autoScroll', val)}
            searchQuery={searchQuery}
            onChangeSearchQuery={setSearchQuery}
            transparency={prefs.transcriptTransparency}
            onChangeTransparency={(val) => updatePref('transcriptTransparency', val)}
            fontSize={prefs.transcriptFontSize}
            placement={prefs.transcriptPlacement}
            onChangePlacement={(val) => updatePref('transcriptPlacement', val)}
            isFullscreen={isFullscreen}
            onPlayCueIndex={playCueIndex}
            onHideTranscript={() => {
              updatePref('transcriptPlacement', 'off');
              flashNotice('Transcript Hidden');
            }}
          />,
          transcriptSidebarTarget
        )}
    </div>
  );
};

export default VideoTranscriptPlayer;
