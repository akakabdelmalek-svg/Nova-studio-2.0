import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeftRight,
  ChevronFirst,
  ChevronLast,
  ChevronLeft,
  ChevronRight,
  Copy,
  Eye,
  EyeOff,
  Lock,
  Magnet,
  PanelLeftClose,
  PanelLeftOpen,
  Pause,
  Play,
  Plus,
  Repeat,
  Scissors,
  SkipBack,
  SkipForward,
  Trash2,
  Unlock,
  Upload,
  Volume2,
  VolumeX,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { MediaAsset, ProjectState, TimelineClip, Track, TrackType } from '../types/studio';
import { formatTimecode } from '../utils/defaults';
import { MIN_CLIP_DUR } from '../utils/magneticTimeline';
import {
  AUDIO_MEDIA_FILE_INPUT_ACCEPT,
  MEDIA_FILE_INPUT_ACCEPT,
  VISUAL_MEDIA_FILE_INPUT_ACCEPT,
} from '../utils/mediaLoader';

interface TimelineProps {
  project: ProjectState;
  assetsMap: Map<string, MediaAsset>;
  playheadTime: number;
  totalDuration: number;
  selectedClipId: string | null;
  zoomPxPerSec: number;
  snapEnabled: boolean;
  sidebarCollapsed?: boolean;
  onToggleSidebar?: () => void;
  onDirectImportFiles?: (
    files: FileList | File[],
    target: 'auto' | 'video' | 'overlay' | 'audio',
    explicitTrackId?: string,
    explicitTime?: number
  ) => void;
  onReplaceSelectedFromFiles?: (clipId: string, files: FileList | File[]) => void;
  isImportingMedia?: boolean;
  importStatus?: { type: 'info' | 'error'; text: string } | null;
  onDismissImportStatus?: () => void;
  onQuickAddText?: () => void;
  onQuickAddEffect?: () => void;
  onChangeZoom: (pxPerSec: number) => void;
  onToggleSnap: () => void;
  onSeek: (time: number) => void;
  onSelectClip: (clipId: string | null) => void;
  onSplitAtPlayhead: () => void;
  onDuplicateSelected: () => void;
  onDeleteSelected: () => void;
  onAddTrack: (type: TrackType) => void;
  onToggleTrackProp: (trackId: string, prop: 'muted' | 'hidden' | 'locked') => void;
  onUpdateClip: (clipId: string, updater: (clip: TimelineClip) => TimelineClip, pushHistory?: boolean) => void;
  onDropAssetOnTrack: (assetId: string, trackId: string, time: number) => void;
  // Optional unified transport controls (shown inline on the toolbar below lg)
  isPlaying?: boolean;
  isLooping?: boolean;
  masterMuted?: boolean;
  onTogglePlay?: () => void;
  onStepFrame?: (delta: number) => void;
  onToggleLoop?: () => void;
  onToggleMute?: () => void;
  onSelectTransitionSlot?: (incomingClipId: string) => void;
  onReorderMainClip?: (clipId: string, targetIndex: number, pushHistory?: boolean) => void;
}

const TRACK_COLORS: Record<TrackType, string> = {
  video: 'bg-[#1D2332] border-2 border-amber-400/80',
  overlay: 'bg-[#1B2532] border-2 border-sky-400/80',
  effect: 'bg-[#221A33] border-2 border-fuchsia-400/85',
  text: 'bg-[#251F33] border-2 border-violet-400/80',
  audio: 'bg-[#162726] border-2 border-emerald-400/80',
};

const TRACK_EDGE_COLORS: Record<TrackType, string> = {
  video: 'bg-amber-400',
  overlay: 'bg-sky-400',
  effect: 'bg-fuchsia-400',
  text: 'bg-violet-400',
  audio: 'bg-emerald-400',
};

const TRACK_BAR_COLORS: Record<TrackType, string> = {
  video: 'bg-amber-400',
  overlay: 'bg-sky-400',
  effect: 'bg-fuchsia-400',
  text: 'bg-violet-400',
  audio: 'bg-emerald-400',
};

export const Timeline: React.FC<TimelineProps> = ({
  project,
  assetsMap,
  playheadTime,
  totalDuration,
  selectedClipId,
  zoomPxPerSec,
  snapEnabled,
  sidebarCollapsed = false,
  onToggleSidebar,
  onDirectImportFiles,
  onReplaceSelectedFromFiles,
  isImportingMedia = false,
  importStatus = null,
  onDismissImportStatus,
  onQuickAddText,
  onQuickAddEffect,
  onChangeZoom,
  onToggleSnap,
  onSeek,
  onSelectClip,
  onSplitAtPlayhead,
  onDuplicateSelected,
  onDeleteSelected,
  onAddTrack,
  onToggleTrackProp,
  onUpdateClip,
  onDropAssetOnTrack,
  isPlaying = false,
  isLooping = false,
  masterMuted = false,
  onTogglePlay,
  onStepFrame,
  onToggleLoop,
  onToggleMute,
  onSelectTransitionSlot,
  onReorderMainClip,
}) => {
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const desktopToolbarRef = useRef<HTMLDivElement>(null);
  const mobileToolbarRef = useRef<HTMLDivElement>(null);
  const directImportRef = useRef<HTMLInputElement>(null);
  const directTargetRef = useRef<'auto' | 'video' | 'overlay' | 'audio'>('auto');
  const directTrackIdRef = useRef<string | undefined>(undefined);
  const replaceImportRef = useRef<HTMLInputElement>(null);
  const replaceClipIdRef = useRef<string | null>(null);
  const programmaticScrollRef = useRef(false);
  const userScrollLockRef = useRef(0);
  const [laneViewportW, setLaneViewportW] = useState(400);
  const [scrollBucket, setScrollBucket] = useState(0);
  const [dragOverTrackId, setDragOverTrackId] = useState<string | null>(null);
  const [toolbarScrollState, setToolbarScrollState] = useState({ left: false, right: false });
  const [snapGuideTime, setSnapGuideTime] = useState<number | null>(null);
  const [activeTrim, setActiveTrim] = useState<{
    clipId: string;
    mode: 'trim-left' | 'trim-right';
    duration: number;
  } | null>(null);

  const TIMELINE_HEIGHT_KEY = 'nova_studio_timeline_height_px';
  const MIN_TIMELINE_HEIGHT = 96;

  const [viewportH, setViewportH] = useState<number>(() =>
    typeof window !== 'undefined' ? window.innerHeight : 800
  );
  const [isPortraitMobile, setIsPortraitMobile] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth < 640 : false
  );
  const [customHeightPx, setCustomHeightPx] = useState<number | null>(() => {
    try {
      const raw = window.localStorage.getItem(TIMELINE_HEIGHT_KEY);
      if (!raw) return null;
      const parsed = Number(raw);
      return Number.isFinite(parsed) && parsed >= MIN_TIMELINE_HEIGHT ? parsed : null;
    } catch {
      return null;
    }
  });
  const [isResizingHeight, setIsResizingHeight] = useState(false);

  useEffect(() => {
    const onResize = () => {
      setViewportH(window.innerHeight);
      setIsPortraitMobile(window.innerWidth < 640);
    };
    onResize();
    window.addEventListener('resize', onResize);
    window.addEventListener('orientationchange', onResize);
    return () => {
      window.removeEventListener('resize', onResize);
      window.removeEventListener('orientationchange', onResize);
    };
  }, []);

  useEffect(() => {
    const updateScrollState = () => {
      const el = desktopToolbarRef.current;
      if (!el) return;
      const canLeft = el.scrollLeft > 1;
      const canRight = el.scrollLeft + el.clientWidth < el.scrollWidth - 1;
      setToolbarScrollState((prev) =>
        prev.left === canLeft && prev.right === canRight
          ? prev
          : { left: canLeft, right: canRight }
      );
    };

    const attachWheel = (el: HTMLDivElement | null, notifyDesktop: boolean) => {
      if (!el) return () => {};
      const onWheel = (e: WheelEvent) => {
        if (el.scrollWidth <= el.clientWidth + 1) return;
        const delta = Math.abs(e.deltaY) >= Math.abs(e.deltaX) ? e.deltaY : e.deltaX;
        if (delta === 0) return;
        e.preventDefault();
        el.scrollLeft += delta;
        if (notifyDesktop) updateScrollState();
      };
      const onScroll = () => {
        if (notifyDesktop) updateScrollState();
      };
      el.addEventListener('wheel', onWheel, { passive: false });
      el.addEventListener('scroll', onScroll, { passive: true });
      return () => {
        el.removeEventListener('wheel', onWheel);
        el.removeEventListener('scroll', onScroll);
      };
    };

    const cleanupDesktop = attachWheel(desktopToolbarRef.current, true);
    const cleanupMobile = attachWheel(mobileToolbarRef.current, false);

    const desktopEl = desktopToolbarRef.current;
    const ro =
      typeof ResizeObserver !== 'undefined' && desktopEl
        ? new ResizeObserver(updateScrollState)
        : null;
    if (ro && desktopEl) ro.observe(desktopEl);

    updateScrollState();
    window.addEventListener('resize', updateScrollState);

    return () => {
      cleanupDesktop();
      cleanupMobile();
      ro?.disconnect();
      window.removeEventListener('resize', updateScrollState);
    };
  }, [sidebarCollapsed, selectedClipId, isPortraitMobile]);

  const scrollDesktopToolbarBy = (delta: number) => {
    desktopToolbarRef.current?.scrollBy({ left: delta, behavior: 'smooth' });
  };

  const maxTimelineHeight = Math.max(
    120,
    Math.min(Math.floor(viewportH * 0.6), Math.max(120, viewportH - 180))
  );
  const clampedCustomHeight =
    customHeightPx !== null
      ? Math.max(MIN_TIMELINE_HEIGHT, Math.min(maxTimelineHeight, Math.round(customHeightPx)))
      : null;

  const persistTimelineHeight = (h: number | null) => {
    try {
      if (h === null) {
        window.localStorage.removeItem(TIMELINE_HEIGHT_KEY);
      } else {
        window.localStorage.setItem(TIMELINE_HEIGHT_KEY, String(Math.round(h)));
      }
    } catch {
      // ignore storage errors
    }
  };

  const timelineSectionRef = useRef<HTMLElement>(null);

  const startResizeHeight = (e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    const startY = e.clientY;
    const startHeight =
      timelineSectionRef.current?.getBoundingClientRect().height ??
      clampedCustomHeight ??
      180;
    let latestHeight = Math.max(
      MIN_TIMELINE_HEIGHT,
      Math.min(maxTimelineHeight, Math.round(startHeight))
    );

    setIsResizingHeight(true);
    setCustomHeightPx(latestHeight);
    const prevCursor = document.body.style.cursor;
    document.body.style.cursor = 'ns-resize';

    const handleTarget = e.currentTarget;
    handleTarget.setPointerCapture?.(e.pointerId);

    const onMove = (ev: PointerEvent) => {
      const dy = startY - ev.clientY;
      const vh = window.innerHeight;
      const maxNow = Math.max(120, Math.min(Math.floor(vh * 0.6), Math.max(120, vh - 180)));
      latestHeight = Math.max(
        MIN_TIMELINE_HEIGHT,
        Math.min(maxNow, Math.round(startHeight + dy))
      );
      setCustomHeightPx(latestHeight);
    };

    const onUp = () => {
      setIsResizingHeight(false);
      document.body.style.cursor = prevCursor;
      persistTimelineHeight(latestHeight);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
  };

  const resetTimelineHeight = () => {
    setCustomHeightPx(null);
    persistTimelineHeight(null);
  };

  const handleResizeKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const base =
      clampedCustomHeight ??
      Math.round(timelineSectionRef.current?.getBoundingClientRect().height ?? 180);
    if (e.key === 'ArrowUp') {
      e.preventDefault();
      const next = Math.min(maxTimelineHeight, base + 16);
      setCustomHeightPx(next);
      persistTimelineHeight(next);
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      const next = Math.max(MIN_TIMELINE_HEIGHT, base - 16);
      setCustomHeightPx(next);
      persistTimelineHeight(next);
    } else if (e.key === 'Home' || e.key === 'Enter') {
      e.preventDefault();
      resetTimelineHeight();
    }
  };

  const selectedClip = selectedClipId
    ? project.clips.find((c) => c.id === selectedClipId) || null
    : null;
  const canReplaceSelectedClip = Boolean(
    selectedClip &&
      (selectedClip.kind === 'video' ||
        selectedClip.kind === 'image' ||
        selectedClip.kind === 'color' ||
        selectedClip.kind === 'audio')
  );

  const openDirectImport = (target: 'auto' | 'video' | 'overlay' | 'audio', explicitTrackId?: string) => {
    directTargetRef.current = target;
    directTrackIdRef.current = explicitTrackId;
    if (directImportRef.current) {
      const acceptVal =
        target === 'audio'
          ? AUDIO_MEDIA_FILE_INPUT_ACCEPT
          : target === 'video' || target === 'overlay'
            ? VISUAL_MEDIA_FILE_INPUT_ACCEPT
            : MEDIA_FILE_INPUT_ACCEPT;
      if (acceptVal) {
        directImportRef.current.accept = acceptVal;
      } else {
        directImportRef.current.removeAttribute('accept');
      }
      directImportRef.current.click();
    }
  };

  const openReplaceSelectedPicker = () => {
    if (!selectedClip || !canReplaceSelectedClip || !replaceImportRef.current) return;
    replaceClipIdRef.current = selectedClip.id;
    const acceptVal =
      selectedClip.kind === 'audio' ? AUDIO_MEDIA_FILE_INPUT_ACCEPT : VISUAL_MEDIA_FILE_INPUT_ACCEPT;
    if (acceptVal) {
      replaceImportRef.current.accept = acceptVal;
    } else {
      replaceImportRef.current.removeAttribute('accept');
    }
    replaceImportRef.current.click();
  };

  // Measure scrollable viewport width so time 0 and end align with KineMaster's fixed center playhead
  useEffect(() => {
    const el = scrollContainerRef.current;
    if (!el) return;
    const measure = () => {
      if (el.clientWidth > 0) setLaneViewportW(el.clientWidth);
    };
    measure();
    const obs = new ResizeObserver(measure);
    obs.observe(el);
    window.addEventListener('resize', measure);
    window.addEventListener('orientationchange', measure);
    return () => {
      obs.disconnect();
      window.removeEventListener('resize', measure);
      window.removeEventListener('orientationchange', measure);
    };
  }, [sidebarCollapsed]);

  // Lock scrollable media span tightly to actual media duration (no empty space tail!)
  const maxScrubTime = Math.max(0, totalDuration);
  const timelineSpan = Math.max(maxScrubTime, 0.5);
  const canvasWidthPx = Math.max(120, Math.ceil(timelineSpan * zoomPxPerSec));
  const centerPadPx = Math.max(0, Math.floor(laneViewportW / 2));
  const totalContentWidthPx = centerPadPx + canvasWidthPx + centerPadPx;

  // Keep timeline scroll position locked underneath the fixed center playhead during playback/seek/zoom
  useEffect(() => {
    const el = scrollContainerRef.current;
    if (!el) return;
    if (!isPlaying && performance.now() < userScrollLockRef.current) return;
    const clampedT = Math.max(0, Math.min(maxScrubTime, playheadTime));
    const targetLeft = clampedT * zoomPxPerSec;
    if (Math.abs(el.scrollLeft - targetLeft) > 0.75) {
      programmaticScrollRef.current = true;
      el.scrollLeft = targetLeft;
      const nextBucket = Math.floor(targetLeft / 240);
      setScrollBucket((prev) => (prev === nextBucket ? prev : nextBucket));
      window.requestAnimationFrame(() => {
        programmaticScrollRef.current = false;
      });
    }
  }, [playheadTime, zoomPxPerSec, centerPadPx, isPlaying, maxScrubTime]);

  const handleLaneScroll = () => {
    const el = scrollContainerRef.current;
    if (!el) return;
    const nextBucket = Math.floor(el.scrollLeft / 240);
    setScrollBucket((prev) => (prev === nextBucket ? prev : nextBucket));
    if (programmaticScrollRef.current) {
      programmaticScrollRef.current = false;
      return;
    }
    userScrollLockRef.current = performance.now() + 200;
    const nextTime = Math.max(0, Math.min(maxScrubTime, el.scrollLeft / zoomPxPerSec));
    if (Math.abs(nextTime - playheadTime) > 0.008) {
      onSeek(Number(nextTime.toFixed(3)));
    }
  };

  let majorStep = zoomPxPerSec >= 90 ? 1 : zoomPxPerSec >= 45 ? 2 : 5;
  while (timelineSpan / majorStep > 240) {
    majorStep *= 2;
  }
  const ticks: number[] = [];
  for (let t = 0; t <= timelineSpan; t += majorStep) {
    ticks.push(t);
  }
  const subStep = majorStep / 2;
  const subTicks: number[] = [];
  for (let t = subStep; t <= timelineSpan; t += majorStep) {
    subTicks.push(Number(t.toFixed(3)));
  }

  const timeFromClientX = (clientX: number): number => {
    const el = scrollContainerRef.current;
    if (!el) return 0;
    const rect = el.getBoundingClientRect();
    const x = clientX - rect.left + el.scrollLeft - centerPadPx;
    return Math.max(0, x / zoomPxPerSec);
  };

  const handleRulerPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    const seek = (clientX: number) => {
      userScrollLockRef.current = 0;
      onSeek(Number(Math.max(0, Math.min(maxScrubTime, timeFromClientX(clientX))).toFixed(3)));
    };
    seek(e.clientX);
    const onMove = (ev: PointerEvent) => seek(ev.clientX);
    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
  };

  const findSnapPoints = (excludeClipId: string): number[] => {
    const pts = [0, playheadTime];
    for (const c of project.clips) {
      if (c.id === excludeClipId) continue;
      pts.push(c.startTime, c.startTime + c.duration);
    }
    return pts;
  };

  const snapTime = (raw: number, points: number[]): { value: number; snapped: number | null } => {
    if (!snapEnabled) return { value: raw, snapped: null };
    const threshold = 10 / zoomPxPerSec;
    let best = raw;
    let snapped: number | null = null;
    let minDiff = threshold;
    for (const p of points) {
      const diff = Math.abs(raw - p);
      if (diff < minDiff) {
        minDiff = diff;
        best = p;
        snapped = p;
      }
    }
    return { value: best, snapped };
  };

  const startDragClip = (
    e: React.PointerEvent,
    clip: TimelineClip,
    mode: 'move' | 'trim-left' | 'trim-right'
  ) => {
    e.stopPropagation();
    onSelectClip(clip.id);
    const track = project.tracks.find((t) => t.id === clip.trackId);
    if (track?.locked) return;

    const isMainVideo = track?.type === 'video';
    const startClientX = e.clientX;
    const origStart = clip.startTime;
    const origDur = clip.duration;
    const origOffset = clip.sourceOffset;
    const snapPoints = findSnapPoints(clip.id);

    // Pre-drag snapshot of main-track clip order & midpoints for jitter-free magnetic reordering
    const laneSnapshot = isMainVideo
      ? project.clips
          .filter((c) => c.trackId === clip.trackId)
          .sort((a, b) => a.startTime - b.startTime)
      : [];
    let currentOrderIdx = laneSnapshot.findIndex((c) => c.id === clip.id);

    if (mode === 'trim-left' || mode === 'trim-right') {
      setActiveTrim({ clipId: clip.id, mode, duration: origDur });
    }

    const onMove = (ev: PointerEvent) => {
      const dt = (ev.clientX - startClientX) / zoomPxPerSec;

      if (mode === 'move') {
        if (isMainVideo && onReorderMainClip && laneSnapshot.length > 1) {
          // Magnetic reorder: slide past neighbor midpoints without leaving gaps
          const draggedCenter = Math.max(0, origStart + origDur * 0.5 + dt);
          const others = laneSnapshot.filter((c) => c.id !== clip.id);
          let targetIdx = others.length;
          let cursor = 0;
          for (let i = 0; i < others.length; i++) {
            const mid = cursor + others[i].duration * 0.5;
            if (draggedCenter < mid) {
              targetIdx = i;
              break;
            }
            cursor += others[i].duration;
          }
          if (targetIdx !== currentOrderIdx) {
            currentOrderIdx = targetIdx;
            onReorderMainClip(clip.id, targetIdx, false);
          }
          setSnapGuideTime(null);
          return;
        }

        const rawStart = Math.max(0, origStart + dt);
        const sStart = snapTime(rawStart, snapPoints);
        const sEnd = snapTime(rawStart + origDur, snapPoints);
        let finalStart = rawStart;
        let guide: number | null = null;
        if (sStart.snapped !== null) {
          finalStart = sStart.value;
          guide = sStart.snapped;
        } else if (sEnd.snapped !== null) {
          finalStart = Math.max(0, sEnd.value - origDur);
          guide = sEnd.snapped;
        }
        setSnapGuideTime(guide);
        onUpdateClip(
          clip.id,
          (c) => ({ ...c, startTime: Number(finalStart.toFixed(3)) }),
          false
        );
      } else if (mode === 'trim-left') {
        if (isMainVideo) {
          // Magnetic trim-left: shorten/extend duration and ripple whole timeline cleanly (zero gap!)
          const maxDelta = origDur - MIN_CLIP_DUR;
          const minDelta = clip.kind === 'video' ? -origOffset / Math.max(0.25, clip.speed) : -Math.max(origDur, 60);
          const actualDt = Math.max(minDelta, Math.min(maxDelta, dt));
          const newDur = Math.max(MIN_CLIP_DUR, Number((origDur - actualDt).toFixed(3)));
          setSnapGuideTime(null);
          setActiveTrim({ clipId: clip.id, mode: 'trim-left', duration: newDur });
          onUpdateClip(
            clip.id,
            (c) => ({
              ...c,
              duration: newDur,
              sourceOffset: Math.max(0, Number((origOffset + actualDt * c.speed).toFixed(3))),
            }),
            false
          );
          return;
        }

        const maxDelta = origDur - MIN_CLIP_DUR;
        const minDelta = -origStart;
        const clampedDt = Math.max(minDelta, Math.min(maxDelta, dt));
        const rawNewStart = origStart + clampedDt;
        const snapped = snapTime(rawNewStart, snapPoints);
        const finalStart = Math.min(origStart + maxDelta, Math.max(0, snapped.value));
        const actualDt = finalStart - origStart;
        const newDur = Number((origDur - actualDt).toFixed(3));
        setSnapGuideTime(snapped.snapped);
        setActiveTrim({ clipId: clip.id, mode: 'trim-left', duration: newDur });
        onUpdateClip(
          clip.id,
          (c) => ({
            ...c,
            startTime: Number(finalStart.toFixed(3)),
            duration: newDur,
            sourceOffset: Math.max(0, Number((origOffset + actualDt * c.speed).toFixed(3))),
          }),
          false
        );
      } else {
        const rawNewEnd = Math.max(origStart + MIN_CLIP_DUR, origStart + origDur + dt);
        const snapped = snapTime(rawNewEnd, snapPoints);
        setSnapGuideTime(snapped.snapped);
        const finalDur = Number(Math.max(MIN_CLIP_DUR, snapped.value - origStart).toFixed(3));
        setActiveTrim({ clipId: clip.id, mode: 'trim-right', duration: finalDur });
        onUpdateClip(
          clip.id,
          (c) => ({ ...c, duration: finalDur }),
          false
        );
      }
    };

    const onUp = () => {
      setSnapGuideTime(null);
      setActiveTrim(null);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
  };

  return (
    <section
      ref={timelineSectionRef}
      style={!isPortraitMobile && clampedCustomHeight !== null ? { height: `${clampedCustomHeight}px` } : undefined}
      className={`relative w-full max-w-full min-w-0 overflow-hidden bg-[#11141B] border-t border-white/8 flex flex-col min-h-0 flex-1 select-none ${
        clampedCustomHeight === null
          ? 'sm:flex-none sm:shrink-0 sm:h-[clamp(144px,29dvh,228px)] lg:h-[clamp(176px,30dvh,268px)]'
          : 'sm:flex-none sm:shrink-0'
      }`}
    >
      {/* Top Drag Handle to Adjust Timeline Height (Double-click to Reset) */}
      <div
        role="separator"
        aria-orientation="horizontal"
        aria-label="Resize timeline height (double-click to reset)"
        tabIndex={0}
        onPointerDown={startResizeHeight}
        onDoubleClick={resetTimelineHeight}
        onKeyDown={handleResizeKeyDown}
        title="Drag up or down to resize timeline (double-click to reset)"
        className={`hidden sm:flex group relative h-3 sm:h-2.5 shrink-0 items-center justify-center cursor-ns-resize touch-none bg-[#0E1117] border-b border-white/[0.06] transition-colors ${
          isResizingHeight ? 'bg-amber-500/20' : 'hover:bg-amber-500/12'
        }`}
      >
        <span
          className={`h-1 rounded-full transition-all pointer-events-none ${
            isResizingHeight
              ? 'w-14 bg-amber-400'
              : 'w-10 bg-slate-400/55 group-hover:w-12 group-hover:bg-amber-400'
          }`}
        />
        {isResizingHeight && clampedCustomHeight !== null && (
          <span className="pointer-events-none absolute -top-6 left-1/2 -translate-x-1/2 z-40 rounded bg-amber-500 px-1.5 py-0.5 text-[10px] font-bold font-mono-tabular text-[#0B0D11] shadow-md whitespace-nowrap">
            {clampedCustomHeight}px
          </span>
        )}
      </div>

      {/* Hidden Direct Multi-Media Importer */}
      <input
        ref={directImportRef}
        type="file"
        multiple
        accept={MEDIA_FILE_INPUT_ACCEPT}
        className="hidden"
        onChange={(e) => {
          const picked = e.target.files ? Array.from(e.target.files) : [];
          e.target.value = '';
          if (picked.length > 0 && onDirectImportFiles) {
            onDirectImportFiles(picked, directTargetRef.current, directTrackIdRef.current);
          }
        }}
      />

      {/* Hidden Replace Selected Clip Media Picker */}
      <input
        ref={replaceImportRef}
        type="file"
        accept={VISUAL_MEDIA_FILE_INPUT_ACCEPT}
        className="hidden"
        onChange={(e) => {
          const picked = e.target.files ? Array.from(e.target.files) : [];
          e.target.value = '';
          const targetClipId = replaceClipIdRef.current;
          if (picked.length > 0 && targetClipId && onReplaceSelectedFromFiles) {
            onReplaceSelectedFromFiles(targetClipId, picked);
          }
        }}
      />

      {/* Desktop / Tablet / Landscape: Single Compact 48px Playback & Action Toolbar */}
      <div className="hidden sm:flex h-12 px-2.5 lg:px-3.5 border-b border-white/8 bg-[#0E1117] items-center gap-2 lg:gap-3 shrink-0 min-w-0 overflow-hidden">
        {/* Non-scrolling Primary Playback Cluster (always visible & centered) */}
        <div className="flex items-center gap-1 lg:gap-1.5 shrink-0">
          <div className="flex items-center gap-1 text-[11px] lg:text-xs font-mono-tabular whitespace-nowrap pr-1">
            <span className="text-amber-400 font-semibold">{formatTimecode(playheadTime)}</span>
            <span className="text-slate-500">/</span>
            <span className="text-slate-400">{formatTimecode(totalDuration)}</span>
          </div>

          {onTogglePlay && (
            <>
              <span className="h-4 w-px bg-white/10 mx-0.5" aria-hidden="true" />
              <div className="flex items-center gap-0.5 lg:gap-1">
                <button
                  type="button"
                  onClick={() => onSeek(0)}
                  title="Jump to Start (Home)"
                  aria-label="Jump to Start"
                  className="p-1.5 rounded text-slate-300 hover:text-white hover:bg-white/8 cursor-pointer"
                >
                  <ChevronFirst className="w-4 h-4" />
                </button>
                {onStepFrame && (
                  <button
                    type="button"
                    onClick={() => onStepFrame(-1)}
                    title="Step Back 1 Frame (Left Arrow)"
                    aria-label="Step Back"
                    className="p-1.5 rounded text-slate-300 hover:text-white hover:bg-white/8 cursor-pointer"
                  >
                    <SkipBack className="w-3.5 h-3.5" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={onTogglePlay}
                  title="Play / Pause (Space)"
                  aria-label={isPlaying ? 'Pause' : 'Play'}
                  className="w-8 h-8 rounded-full bg-amber-500 hover:bg-amber-400 text-[#0B0D11] flex items-center justify-center cursor-pointer mx-0.5 shadow-sm transition-colors"
                >
                  {isPlaying ? (
                    <Pause className="w-3.5 h-3.5 fill-current" />
                  ) : (
                    <Play className="w-3.5 h-3.5 fill-current ml-0.5" />
                  )}
                </button>
                {onStepFrame && (
                  <button
                    type="button"
                    onClick={() => onStepFrame(1)}
                    title="Step Forward 1 Frame (Right Arrow)"
                    aria-label="Step Forward"
                    className="p-1.5 rounded text-slate-300 hover:text-white hover:bg-white/8 cursor-pointer"
                  >
                    <SkipForward className="w-3.5 h-3.5" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => onSeek(totalDuration)}
                  title="Jump to End (End)"
                  aria-label="Jump to End"
                  className="p-1.5 rounded text-slate-300 hover:text-white hover:bg-white/8 cursor-pointer"
                >
                  <ChevronLast className="w-4 h-4" />
                </button>
              </div>
            </>
          )}
        </div>

        <span className="h-5 w-px bg-white/10 shrink-0" aria-hidden="true" />

        {/* Internally Scrollable Secondary Editing Controls */}
        <div className="relative flex-1 min-w-0 h-full flex items-center">
          {toolbarScrollState.left && (
            <button
              type="button"
              onClick={() => scrollDesktopToolbarBy(-180)}
              title="Scroll controls left"
              aria-label="Scroll controls left"
              className="absolute left-0 z-10 h-full w-7 flex items-center justify-start pl-0.5 bg-gradient-to-r from-[#0E1117] via-[#0E1117]/90 to-transparent text-slate-300 hover:text-white cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4 drop-shadow" />
            </button>
          )}
          <div
            ref={desktopToolbarRef}
            className="flex-1 min-w-0 flex items-center justify-start gap-1 lg:gap-1.5 overflow-x-auto overflow-y-hidden py-1 pr-1 [scrollbar-width:thin] [scrollbar-color:rgba(148,163,184,0.35)_transparent]"
          >
          {onToggleSidebar && (
            <button
              type="button"
              onClick={onToggleSidebar}
              title={sidebarCollapsed ? 'Show track labels sidebar' : 'Hide track labels sidebar'}
              aria-label={sidebarCollapsed ? 'Show track labels sidebar' : 'Hide track labels sidebar'}
              className={`h-8 w-8 shrink-0 rounded text-xs font-medium flex items-center justify-center cursor-pointer ${
                sidebarCollapsed
                  ? 'bg-amber-500/15 text-amber-400'
                  : 'text-slate-300 hover:text-white hover:bg-white/8'
              }`}
            >
              {sidebarCollapsed ? (
                <PanelLeftOpen className="w-3.5 h-3.5" />
              ) : (
                <PanelLeftClose className="w-3.5 h-3.5" />
              )}
            </button>
          )}

          {onDirectImportFiles && (
            <button
              type="button"
              onClick={() => openDirectImport('auto')}
              title="Import multiple photos, videos, or audio directly to timeline"
              className="h-8 px-2.5 shrink-0 rounded text-xs font-semibold bg-amber-500 hover:bg-amber-400 text-[#0B0D11] flex items-center gap-1 cursor-pointer whitespace-nowrap"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>+ Media</span>
            </button>
          )}

          <button
            type="button"
            onClick={onSplitAtPlayhead}
            title="Split Clip at Playhead (S)"
            className="h-8 px-2 shrink-0 rounded text-xs font-medium text-slate-200 hover:bg-white/8 flex items-center gap-1 cursor-pointer whitespace-nowrap"
          >
            <Scissors className="w-3.5 h-3.5 text-amber-400" />
            <span>Split</span>
          </button>

          <button
            type="button"
            disabled={!selectedClipId}
            onClick={onDuplicateSelected}
            title="Duplicate Selected Clip"
            className="h-8 px-2 shrink-0 rounded text-xs font-medium text-slate-200 hover:bg-white/8 disabled:text-slate-600 disabled:cursor-not-allowed flex items-center gap-1 cursor-pointer whitespace-nowrap"
          >
            <Copy className="w-3.5 h-3.5" />
            <span>Duplicate</span>
          </button>

          {onReplaceSelectedFromFiles && (
            <button
              type="button"
              disabled={!canReplaceSelectedClip}
              onClick={openReplaceSelectedPicker}
              title="Replace selected clip's video, image, or audio"
              className="h-8 px-2 shrink-0 rounded text-xs font-medium text-sky-300 hover:bg-sky-500/10 disabled:text-slate-600 disabled:cursor-not-allowed flex items-center gap-1 cursor-pointer whitespace-nowrap"
            >
              <ArrowLeftRight className="w-3.5 h-3.5" />
              <span>Replace</span>
            </button>
          )}

          <button
            type="button"
            disabled={!selectedClipId}
            onClick={onDeleteSelected}
            title="Delete Selected Clip (Del)"
            className="h-8 px-2 shrink-0 rounded text-xs font-medium text-rose-400 hover:bg-rose-500/10 disabled:text-slate-600 disabled:cursor-not-allowed flex items-center gap-1 cursor-pointer whitespace-nowrap"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>Delete</span>
          </button>

          <span className="h-4 w-px bg-white/10 mx-0.5 shrink-0" aria-hidden="true" />

          <button
            type="button"
            onClick={onToggleSnap}
            title="Toggle Magnetic Snapping"
            className={`h-8 px-2 shrink-0 rounded text-xs font-medium flex items-center gap-1 cursor-pointer whitespace-nowrap ${
              snapEnabled
                ? 'bg-amber-500/15 text-amber-400'
                : 'text-slate-400 hover:text-slate-200 hover:bg-white/5'
            }`}
          >
            <Magnet className="w-3.5 h-3.5" />
            <span>Snap</span>
          </button>

          {onToggleLoop && (
            <button
              type="button"
              onClick={onToggleLoop}
              title="Toggle Loop Playback"
              aria-label="Toggle Loop Playback"
              className={`h-8 w-8 shrink-0 rounded flex items-center justify-center cursor-pointer ${
                isLooping
                  ? 'text-amber-400 bg-amber-500/15'
                  : 'text-slate-400 hover:text-slate-200 hover:bg-white/5'
              }`}
            >
              <Repeat className="w-3.5 h-3.5" />
            </button>
          )}

          {onToggleMute && (
            <button
              type="button"
              onClick={onToggleMute}
              title={masterMuted ? 'Unmute' : 'Mute'}
              aria-label={masterMuted ? 'Unmute' : 'Mute'}
              className="h-8 w-8 shrink-0 rounded flex items-center justify-center text-slate-400 hover:text-slate-200 hover:bg-white/5 cursor-pointer"
            >
              {masterMuted ? (
                <VolumeX className="w-3.5 h-3.5 text-rose-400" />
              ) : (
                <Volume2 className="w-3.5 h-3.5" />
              )}
            </button>
          )}

          <span className="h-4 w-px bg-white/10 mx-0.5 shrink-0" aria-hidden="true" />

          <button
            type="button"
            onClick={() => onAddTrack('overlay')}
            className="h-8 px-1.5 shrink-0 rounded text-[11px] font-medium text-slate-300 hover:text-white hover:bg-white/8 flex items-center gap-1 cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-3 h-3 text-sky-400" />
            <span>Overlay</span>
          </button>
          <button
            type="button"
            onClick={() => onAddTrack('effect')}
            className="h-8 px-1.5 shrink-0 rounded text-[11px] font-medium text-slate-300 hover:text-white hover:bg-white/8 flex items-center gap-1 cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-3 h-3 text-fuchsia-400" />
            <span>FX</span>
          </button>
          <button
            type="button"
            onClick={() => onAddTrack('text')}
            className="h-8 px-1.5 shrink-0 rounded text-[11px] font-medium text-slate-300 hover:text-white hover:bg-white/8 flex items-center gap-1 cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-3 h-3 text-violet-400" />
            <span>Text</span>
          </button>
          <button
            type="button"
            onClick={() => onAddTrack('audio')}
            className="h-8 px-1.5 shrink-0 rounded text-[11px] font-medium text-slate-300 hover:text-white hover:bg-white/8 flex items-center gap-1 cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-3 h-3 text-emerald-400" />
            <span>Audio</span>
          </button>

          <div className="flex items-center gap-1 pl-1 shrink-0">
            <button
              type="button"
              onClick={() => onChangeZoom(Math.max(24, zoomPxPerSec - 15))}
              title="Zoom Out"
              className="p-1 text-slate-400 hover:text-white cursor-pointer"
            >
              <ZoomOut className="w-3.5 h-3.5" />
            </button>
            <input
              type="range"
              min={24}
              max={360}
              value={zoomPxPerSec}
              onChange={(e) => onChangeZoom(parseInt(e.target.value, 10))}
              aria-label="Timeline zoom"
              className="studio-slider w-14 lg:w-20"
            />
            <button
              type="button"
              onClick={() => onChangeZoom(Math.min(360, zoomPxPerSec + 15))}
              title="Zoom In"
              className="p-1 text-slate-400 hover:text-white cursor-pointer"
            >
              <ZoomIn className="w-3.5 h-3.5" />
            </button>
          </div>
          </div>
          {toolbarScrollState.right && (
            <button
              type="button"
              onClick={() => scrollDesktopToolbarBy(180)}
              title="Scroll controls right"
              aria-label="Scroll controls right"
              className="absolute right-0 z-10 h-full w-7 flex items-center justify-end pr-0.5 bg-gradient-to-l from-[#0E1117] via-[#0E1117]/90 to-transparent text-slate-300 hover:text-white cursor-pointer"
            >
              <ChevronRight className="w-4 h-4 drop-shadow" />
            </button>
          )}
        </div>
      </div>

      {/* Portrait Mobile (< sm): Row 1 Playback Controls + Row 2 Scrollable Editing Controls */}
      <div className="flex sm:hidden flex-col shrink-0 min-w-0 bg-[#0E1117]">
        {/* Row 1: Compact Playback Bar (fits narrow mobile screens without overflow) */}
        <div className="h-10 px-2 border-b border-white/[0.06] flex items-center justify-between gap-1 min-w-0 overflow-hidden">
          <div className="flex items-center gap-0.5 text-[10px] font-mono-tabular whitespace-nowrap shrink-0">
            <span className="text-amber-400 font-semibold">{formatTimecode(playheadTime)}</span>
            <span className="text-slate-500">/</span>
            <span className="text-slate-400">{formatTimecode(totalDuration)}</span>
          </div>

          {onTogglePlay && (
            <div className="flex items-center gap-0.5 shrink-0">
              <button
                type="button"
                onClick={() => onSeek(0)}
                title="Jump to Start"
                aria-label="Jump to Start"
                className="p-1 rounded text-slate-300 hover:text-white hover:bg-white/8 cursor-pointer"
              >
                <ChevronFirst className="w-3.5 h-3.5" />
              </button>
              {onStepFrame && (
                <button
                  type="button"
                  onClick={() => onStepFrame(-1)}
                  title="Step Back"
                  aria-label="Step Back"
                  className="p-1 rounded text-slate-300 hover:text-white hover:bg-white/8 cursor-pointer"
                >
                  <SkipBack className="w-3.5 h-3.5" />
                </button>
              )}
              <button
                type="button"
                onClick={onTogglePlay}
                title="Play / Pause"
                aria-label={isPlaying ? 'Pause' : 'Play'}
                className="w-7 h-7 rounded-full bg-amber-500 hover:bg-amber-400 text-[#0B0D11] flex items-center justify-center cursor-pointer mx-0.5 shadow-sm"
              >
                {isPlaying ? (
                  <Pause className="w-3 h-3 fill-current" />
                ) : (
                  <Play className="w-3 h-3 fill-current ml-0.5" />
                )}
              </button>
              {onStepFrame && (
                <button
                  type="button"
                  onClick={() => onStepFrame(1)}
                  title="Step Forward"
                  aria-label="Step Forward"
                  className="p-1 rounded text-slate-300 hover:text-white hover:bg-white/8 cursor-pointer"
                >
                  <SkipForward className="w-3.5 h-3.5" />
                </button>
              )}
              <button
                type="button"
                onClick={() => onSeek(totalDuration)}
                title="Jump to End"
                aria-label="Jump to End"
                className="p-1 rounded text-slate-300 hover:text-white hover:bg-white/8 cursor-pointer"
              >
                <ChevronLast className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          <div className="flex items-center gap-0.5 shrink-0">
            {onToggleLoop && (
              <button
                type="button"
                onClick={onToggleLoop}
                title="Toggle Loop Playback"
                aria-label="Toggle Loop Playback"
                className={`p-1 rounded cursor-pointer ${
                  isLooping
                    ? 'text-amber-400 bg-amber-500/15'
                    : 'text-slate-400 hover:text-slate-200 hover:bg-white/5'
                }`}
              >
                <Repeat className="w-3.5 h-3.5" />
              </button>
            )}
            {onToggleMute && (
              <button
                type="button"
                onClick={onToggleMute}
                title={masterMuted ? 'Unmute' : 'Mute'}
                aria-label={masterMuted ? 'Unmute' : 'Mute'}
                className="p-1 rounded text-slate-400 hover:text-slate-200 hover:bg-white/5 cursor-pointer"
              >
                {masterMuted ? (
                  <VolumeX className="w-3.5 h-3.5 text-rose-400" />
                ) : (
                  <Volume2 className="w-3.5 h-3.5" />
                )}
              </button>
            )}
          </div>
        </div>

        {/* Row 2: Internally Scrollable Secondary Editing Controls */}
        <div
          ref={mobileToolbarRef}
          className="h-9 px-2 border-b border-white/8 flex items-center gap-1 min-w-0 overflow-x-auto no-scrollbar touch-pan-x"
        >
          {onToggleSidebar && (
            <button
              type="button"
              onClick={onToggleSidebar}
              title={sidebarCollapsed ? 'Show track labels sidebar' : 'Hide track labels sidebar'}
              aria-label={sidebarCollapsed ? 'Show track labels sidebar' : 'Hide track labels sidebar'}
              className={`h-7 w-7 shrink-0 rounded flex items-center justify-center cursor-pointer ${
                sidebarCollapsed
                  ? 'bg-amber-500/15 text-amber-400'
                  : 'text-slate-300 hover:text-white hover:bg-white/8'
              }`}
            >
              {sidebarCollapsed ? (
                <PanelLeftOpen className="w-3.5 h-3.5" />
              ) : (
                <PanelLeftClose className="w-3.5 h-3.5" />
              )}
            </button>
          )}

          {onDirectImportFiles && (
            <button
              type="button"
              onClick={() => openDirectImport('auto')}
              title="Import multiple photos, videos, or audio directly to timeline"
              className="h-7 px-2 shrink-0 rounded text-[11px] font-semibold bg-amber-500 hover:bg-amber-400 text-[#0B0D11] flex items-center gap-1 cursor-pointer whitespace-nowrap"
            >
              <Upload className="w-3 h-3" />
              <span>+ Media</span>
            </button>
          )}

          <button
            type="button"
            onClick={onSplitAtPlayhead}
            title="Split Clip at Playhead"
            className="h-7 px-2 shrink-0 rounded text-[11px] font-medium text-slate-200 hover:bg-white/8 flex items-center gap-1 cursor-pointer whitespace-nowrap"
          >
            <Scissors className="w-3.5 h-3.5 text-amber-400" />
            <span>Split</span>
          </button>

          <button
            type="button"
            disabled={!selectedClipId}
            onClick={onDuplicateSelected}
            title="Duplicate Selected Clip"
            className="h-7 px-1.5 shrink-0 rounded text-[11px] font-medium text-slate-200 hover:bg-white/8 disabled:text-slate-600 disabled:cursor-not-allowed flex items-center gap-1 cursor-pointer whitespace-nowrap"
          >
            <Copy className="w-3.5 h-3.5" />
            <span>Dup</span>
          </button>

          {onReplaceSelectedFromFiles && (
            <button
              type="button"
              disabled={!canReplaceSelectedClip}
              onClick={openReplaceSelectedPicker}
              title="Replace Selected Media"
              className="h-7 px-1.5 shrink-0 rounded text-[11px] font-medium text-sky-300 hover:bg-sky-500/10 disabled:text-slate-600 disabled:cursor-not-allowed flex items-center gap-1 cursor-pointer whitespace-nowrap"
            >
              <ArrowLeftRight className="w-3.5 h-3.5" />
              <span>Replace</span>
            </button>
          )}

          <button
            type="button"
            disabled={!selectedClipId}
            onClick={onDeleteSelected}
            title="Delete Selected Clip"
            className="h-7 px-1.5 shrink-0 rounded text-[11px] font-medium text-rose-400 hover:bg-rose-500/10 disabled:text-slate-600 disabled:cursor-not-allowed flex items-center gap-1 cursor-pointer whitespace-nowrap"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>Del</span>
          </button>

          <button
            type="button"
            onClick={onToggleSnap}
            title="Toggle Magnetic Snapping"
            className={`h-7 px-1.5 shrink-0 rounded text-[11px] font-medium flex items-center gap-1 cursor-pointer whitespace-nowrap ${
              snapEnabled
                ? 'bg-amber-500/15 text-amber-400'
                : 'text-slate-400 hover:text-slate-200 hover:bg-white/5'
            }`}
          >
            <Magnet className="w-3.5 h-3.5" />
            <span>Snap</span>
          </button>

          <span className="h-4 w-px bg-white/10 mx-0.5 shrink-0" aria-hidden="true" />

          <button
            type="button"
            onClick={() => onAddTrack('overlay')}
            className="h-7 px-1.5 shrink-0 rounded text-[11px] font-medium text-slate-300 hover:text-white hover:bg-white/8 flex items-center gap-0.5 cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-3 h-3 text-sky-400" />
            <span>PiP</span>
          </button>
          <button
            type="button"
            onClick={() => onAddTrack('effect')}
            className="h-7 px-1.5 shrink-0 rounded text-[11px] font-medium text-slate-300 hover:text-white hover:bg-white/8 flex items-center gap-0.5 cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-3 h-3 text-fuchsia-400" />
            <span>FX</span>
          </button>
          <button
            type="button"
            onClick={() => onAddTrack('text')}
            className="h-7 px-1.5 shrink-0 rounded text-[11px] font-medium text-slate-300 hover:text-white hover:bg-white/8 flex items-center gap-0.5 cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-3 h-3 text-violet-400" />
            <span>Text</span>
          </button>
          <button
            type="button"
            onClick={() => onAddTrack('audio')}
            className="h-7 px-1.5 shrink-0 rounded text-[11px] font-medium text-slate-300 hover:text-white hover:bg-white/8 flex items-center gap-0.5 cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-3 h-3 text-emerald-400" />
            <span>Audio</span>
          </button>

          <div className="flex items-center gap-1 pl-1 shrink-0">
            <button
              type="button"
              onClick={() => onChangeZoom(Math.max(24, zoomPxPerSec - 15))}
              title="Zoom Out"
              className="p-1 text-slate-400 hover:text-white cursor-pointer"
            >
              <ZoomOut className="w-3.5 h-3.5" />
            </button>
            <input
              type="range"
              min={24}
              max={360}
              value={zoomPxPerSec}
              onChange={(e) => onChangeZoom(parseInt(e.target.value, 10))}
              aria-label="Timeline zoom"
              className="studio-slider w-14"
            />
            <button
              type="button"
              onClick={() => onChangeZoom(Math.min(360, zoomPxPerSec + 15))}
              title="Zoom In"
              className="p-1 text-slate-400 hover:text-white cursor-pointer"
            >
              <ZoomIn className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Main Timeline Body: Track Headers Left + Scrollable Lanes Right */}
      <div className="flex-1 flex min-h-0 overflow-hidden">
        {/* Track Headers Column (Collapsible) */}
        {sidebarCollapsed ? (
          <div className="w-5 shrink-0 border-r border-white/8 bg-[#0E1117] flex flex-col">
            <button
              type="button"
              onClick={onToggleSidebar}
              title="Expand track labels"
              aria-label="Expand track labels"
              className="h-7 border-b border-white/8 flex items-center justify-center text-slate-400 hover:text-amber-400 cursor-pointer shrink-0"
            >
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
            <div className="flex-1 overflow-y-auto divide-y divide-white/[0.05]">
              {project.tracks.map((track) => (
                <button
                  key={track.id}
                  type="button"
                  onClick={onToggleSidebar}
                  title={`${track.name} — tap to expand`}
                  className={`${
                    track.type === 'video' ? 'h-14 lg:h-16' : 'h-11 lg:h-12'
                  } w-full flex items-center justify-center hover:bg-white/5 cursor-pointer`}
                >
                  <span
                    className={`w-1.5 ${
                      track.type === 'video' ? 'h-9' : 'h-6'
                    } rounded-full ${TRACK_BAR_COLORS[track.type]}`}
                  />
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className="w-28 sm:w-40 lg:w-48 shrink-0 border-r border-white/8 bg-[#0E1117] flex flex-col">
            {/* Corner cell matching ruler height */}
            <div className="h-7 border-b border-white/8 px-2 sm:px-3 flex items-center justify-between text-[10px] sm:text-[11px] font-mono-tabular text-slate-400 shrink-0">
              <span>Tracks ({project.tracks.length})</span>
              {onToggleSidebar && (
                <button
                  type="button"
                  onClick={onToggleSidebar}
                  title="Hide track labels sidebar"
                  aria-label="Hide track labels sidebar"
                  className="p-0.5 rounded text-slate-400 hover:text-white cursor-pointer"
                >
                  <PanelLeftClose className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            <div className="flex-1 overflow-y-auto divide-y divide-white/[0.05]">
              {project.tracks.map((track) => (
                <TrackHeaderRow
                  key={track.id}
                  track={track}
                  onToggleProp={onToggleTrackProp}
                  onQuickAdd={
                    track.type === 'text'
                      ? onQuickAddText
                      : track.type === 'effect'
                        ? onQuickAddEffect
                        : onDirectImportFiles
                          ? () =>
                              openDirectImport(
                                track.type === 'overlay'
                                  ? 'overlay'
                                  : track.type === 'audio'
                                    ? 'audio'
                                    : 'video',
                                track.id
                              )
                          : undefined
                  }
                />
              ))}
            </div>
          </div>
        )}

        {/* Scrollable KineMaster Viewport + Fixed Center Red Playhead */}
        <div
          className="flex-1 relative min-w-0 overflow-hidden bg-[#0B0D11]"
          onDragOver={(e) => {
            if (onDirectImportFiles) {
              e.preventDefault();
              e.dataTransfer.dropEffect = 'copy';
            }
          }}
          onDragLeave={(e) => {
            if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
              setDragOverTrackId(null);
            }
          }}
          onDrop={(e) => {
            setDragOverTrackId(null);
            if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
              e.preventDefault();
              onDirectImportFiles?.(Array.from(e.dataTransfer.files), 'auto');
            }
          }}
        >
          {(isImportingMedia || importStatus) && (
            <div className="pointer-events-auto absolute top-8 left-1/2 -translate-x-1/2 z-40 max-w-[90%] flex items-center gap-2 px-3 py-1.5 rounded-md border shadow-lg text-[11px] font-medium backdrop-blur-sm bg-[#11141B]/95 border-white/15 text-slate-100">
              {isImportingMedia ? (
                <>
                  <span className="w-2 h-2 rounded-full bg-amber-400 animate-pulse shrink-0" />
                  <span className="truncate">Importing video/media into timeline...</span>
                </>
              ) : importStatus ? (
                <>
                  <span
                    className={`w-2 h-2 rounded-full shrink-0 ${
                      importStatus.type === 'error' ? 'bg-rose-400' : 'bg-emerald-400'
                    }`}
                  />
                  <span
                    className={`truncate ${
                      importStatus.type === 'error' ? 'text-rose-200' : 'text-slate-100'
                    }`}
                  >
                    {importStatus.text}
                  </span>
                  {onDismissImportStatus && (
                    <button
                      type="button"
                      onClick={onDismissImportStatus}
                      aria-label="Dismiss status"
                      className="ml-1 text-slate-400 hover:text-white cursor-pointer"
                    >
                      ×
                    </button>
                  )}
                </>
              ) : null}
            </div>
          )}

          <div
            ref={scrollContainerRef}
            onScroll={handleLaneScroll}
            onClick={() => onSelectClip(null)}
            className="w-full h-full overflow-x-auto overflow-y-auto relative"
          >
            <div className="relative min-h-full" style={{ width: `${totalContentWidthPx}px` }}>
              {/* Sticky KineMaster Time Ruler with Major & Half-Step Ticks */}
              <div
                onPointerDown={handleRulerPointerDown}
                className="sticky top-0 z-20 h-7 bg-[#11141B] border-b border-white/10 cursor-pointer touch-none"
              >
                {ticks.map((t) => (
                  <div
                    key={t}
                    className="absolute top-0 bottom-0 flex flex-col justify-between"
                    style={{ left: `${centerPadPx + t * zoomPxPerSec}px` }}
                  >
                    <span className="text-[10px] font-bold font-mono-tabular text-slate-300 pl-1 pt-0.5 leading-none whitespace-nowrap">
                      {formatTimecode(t).slice(0, 5)}
                    </span>
                    <span className="w-[1.5px] h-2.5 bg-slate-400/60" />
                  </div>
                ))}
                {subTicks.map((t) => (
                  <div
                    key={`sub-${t}`}
                    className="absolute bottom-0 w-px h-1.5 bg-slate-500/45"
                    style={{ left: `${centerPadPx + t * zoomPxPerSec}px` }}
                  />
                ))}
                {/* Origin Start Marker dot */}
                <span
                  className="absolute bottom-0 w-1 h-2.5 bg-amber-400/80 rounded-t-sm"
                  style={{ left: `${centerPadPx}px` }}
                />
              </div>

              {/* Subtle KineMaster Vertical Background Grid Lines */}
              <div className="pointer-events-none absolute top-7 bottom-0 left-0 right-0 z-0">
                {ticks.map((t) => (
                  <div
                    key={`grid-${t}`}
                    className="absolute top-0 bottom-0 w-px bg-white/[0.04]"
                    style={{ left: `${centerPadPx + t * zoomPxPerSec}px` }}
                  />
                ))}
              </div>

              {/* Track Lanes */}
              <div className="relative z-10 divide-y divide-white/[0.05]">
                {project.tracks.map((track) => {
                  const isMainVideo = track.type === 'video';
                  const laneClips = project.clips
                    .filter((c) => c.trackId === track.id)
                    .sort((a, b) => a.startTime - b.startTime);

                  return (
                    <div
                      key={track.id}
                      onDragOver={(e) => {
                        e.preventDefault();
                        e.dataTransfer.dropEffect = 'copy';
                        if (dragOverTrackId !== track.id) setDragOverTrackId(track.id);
                      }}
                      onDragLeave={(e) => {
                        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
                          setDragOverTrackId((prev) => (prev === track.id ? null : prev));
                        }
                      }}
                      onDrop={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        setDragOverTrackId(null);
                        const dropTime = timeFromClientX(e.clientX);
                        const assetId = e.dataTransfer.getData('application/nova-asset-id');
                        if (assetId) {
                          onDropAssetOnTrack(assetId, track.id, dropTime);
                          return;
                        }
                        if (e.dataTransfer.files && e.dataTransfer.files.length > 0 && onDirectImportFiles) {
                          const target =
                            track.type === 'overlay'
                              ? 'overlay'
                              : track.type === 'audio'
                                ? 'audio'
                                : track.type === 'video'
                                  ? 'video'
                                  : 'auto';
                          const explicitTrId =
                            track.type === 'video' || track.type === 'overlay' || track.type === 'audio'
                              ? track.id
                              : undefined;
                          onDirectImportFiles(
                            Array.from(e.dataTransfer.files),
                            target,
                            explicitTrId,
                            dropTime
                          );
                        }
                      }}
                      className={`${isMainVideo ? 'h-14 lg:h-16' : 'h-11 lg:h-12'} relative transition-colors ${
                        track.locked ? 'opacity-70' : ''
                      } ${dragOverTrackId === track.id ? 'bg-amber-500/12 ring-1 ring-inset ring-amber-400/70' : ''}`}
                    >
                      {laneClips.map((clip) => {
                        const asset = clip.assetId ? assetsMap.get(clip.assetId) : undefined;
                        const isSelected = clip.id === selectedClipId;
                        const isTrimmingLeft =
                          activeTrim?.clipId === clip.id && activeTrim.mode === 'trim-left';
                        const isTrimmingRight =
                          activeTrim?.clipId === clip.id && activeTrim.mode === 'trim-right';
                        const isTrimming = isTrimmingLeft || isTrimmingRight;
                        const leftPx = centerPadPx + clip.startTime * zoomPxPerSec;
                        const rawWidthPx = Math.max(12, clip.duration * zoomPxPerSec);
                        // Small 1px cut gap on each side so adjacent clip boundaries never blend together
                        const displayLeftPx = leftPx + 1;
                        const displayWidthPx = Math.max(10, rawWidthPx - 2);
                        const tileWidth = 64;
                        const totalTiles = Math.max(1, Math.ceil(displayWidthPx / tileWidth));
                        const winStartPx = Math.max(0, scrollBucket * 240 - 240);
                        const winEndPx = scrollBucket * 240 + laneViewportW + 480;
                        const firstTile = Math.max(
                          0,
                          Math.floor((winStartPx - displayLeftPx) / tileWidth)
                        );
                        const lastTile = Math.min(
                          totalTiles - 1,
                          Math.ceil((winEndPx - displayLeftPx) / tileWidth)
                        );
                        const visibleTileIndices: number[] = [];
                        for (let i = firstTile; i <= lastTile; i++) {
                          visibleTileIndices.push(i);
                        }

                        return (
                          <div
                            key={clip.id}
                            onPointerDown={(e) => startDragClip(e, clip, 'move')}
                            onClick={(e) => {
                              e.stopPropagation();
                              onSelectClip(clip.id);
                            }}
                            style={{ left: `${displayLeftPx}px`, width: `${displayWidthPx}px` }}
                            className={`absolute top-1 bottom-1 rounded-[6px] cursor-grab active:cursor-grabbing touch-none transition-shadow ${
                              TRACK_COLORS[track.type]
                            } ${
                              isSelected
                                ? '!border-amber-400 ring-2 ring-amber-400/90 shadow-[0_0_0_2px_rgba(0,0,0,0.75),0_4px_14px_rgba(0,0,0,0.6)] z-20'
                                : 'shadow-[0_0_0_1px_rgba(0,0,0,0.65)] hover:border-white/75 z-10'
                            }`}
                          >
                          {/* Floating Live Duration Badge While Trimming */}
                          {isTrimming && (
                            <div className="pointer-events-none absolute -top-6 left-1/2 -translate-x-1/2 z-40 rounded bg-white px-1.5 py-0.5 text-[10px] font-bold font-mono-tabular text-[#0B0D11] shadow-[0_2px_10px_rgba(0,0,0,0.65)] whitespace-nowrap">
                              {activeTrim.duration.toFixed(2)}s
                            </div>
                          )}

                          {/* Inner Clipped Visual Wrapper */}
                          <div className="absolute inset-0 rounded-[4px] overflow-hidden">
                            {/* Background Visual Strip (Windowed Thumbnails for smooth long-video performance) */}
                            {asset?.thumbnailUrl && (clip.kind === 'image' || clip.kind === 'video') && (
                              <div className="absolute inset-0 opacity-50 pointer-events-none">
                                {visibleTileIndices.map((idx) => (
                                  <img
                                    key={idx}
                                    src={
                                      asset.thumbnails && asset.thumbnails.length > 0
                                        ? asset.thumbnails[idx % asset.thumbnails.length]
                                        : asset.thumbnailUrl
                                    }
                                    alt=""
                                    draggable={false}
                                    referrerPolicy="no-referrer"
                                    style={{ left: `${idx * tileWidth}px` }}
                                    className="absolute top-0 bottom-0 h-full w-16 object-cover"
                                  />
                                ))}
                              </div>
                            )}

                            {clip.kind === 'color' && asset?.color && (
                              <div
                                className="absolute inset-0 opacity-65 pointer-events-none"
                                style={{ backgroundColor: asset.color }}
                              />
                            )}

                            {clip.kind === 'audio' && asset?.waveform && (
                              <div className="absolute inset-0 flex items-center gap-[2px] px-1.5 opacity-55 pointer-events-none">
                                {asset.waveform.map((pk, idx) => (
                                  <div
                                    key={idx}
                                    className="flex-1 bg-emerald-400 rounded-sm"
                                    style={{ height: `${Math.max(14, Math.round(pk * 78))}%` }}
                                  />
                                ))}
                              </div>
                            )}

                            {/* Clip Label & Subtle Feature Flags */}
                            <div
                              className={`relative z-10 h-full flex items-center justify-between gap-1 pointer-events-none bg-gradient-to-b from-black/50 via-black/25 to-black/50 ${
                                isSelected ? 'px-5 sm:px-4' : 'px-2.5'
                              }`}
                            >
                              <span className="clip-label-light text-[11px] font-semibold truncate drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)]">
                                {clip.kind === 'text' && clip.text ? clip.text.content : clip.name}
                              </span>
                              <div className="flex items-center gap-1 shrink-0 text-[10px] font-mono-tabular text-slate-200/90">
                                {clip.kind === 'effect' && clip.effectLayer && (
                                  <span className="bg-black/60 px-1 rounded text-fuchsia-300">
                                    {clip.effectLayer.fullFrame ? 'FX · Full' : 'FX · Region'}
                                  </span>
                                )}
                                {clip.transitionIn.type !== 'none' && track.type === 'video' && (
                                  <span className="bg-black/60 px-1 rounded text-amber-300">
                                    {clip.transitionIn.type}
                                  </span>
                                )}
                                {clip.aiMask?.enabled && (
                                  <span className="bg-black/60 px-1 rounded text-emerald-300">
                                    Cutout
                                  </span>
                                )}
                                {clip.motionTrack?.enabled && (
                                  <span className="bg-black/60 px-1 rounded text-sky-300">
                                    Track
                                  </span>
                                )}
                              </div>
                            </div>

                            {/* Keyframe Diamonds */}
                            {clip.keyframes && clip.keyframes.length > 0 && (
                              <div className="absolute inset-x-0 bottom-1 h-3 pointer-events-none z-20">
                                {clip.keyframes.map((kf) => {
                                  const kx = kf.time * zoomPxPerSec;
                                  const isAtPlayhead =
                                    Math.abs(playheadTime - (clip.startTime + kf.time)) < 0.08;
                                  return (
                                    <button
                                      key={kf.id}
                                      type="button"
                                      onPointerDown={(e) => e.stopPropagation()}
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        onSelectClip(clip.id);
                                        onSeek(clip.startTime + kf.time);
                                      }}
                                      title={`Keyframe @ ${kf.time.toFixed(2)}s`}
                                      style={{ left: `${kx}px` }}
                                      className={`pointer-events-auto absolute top-1/2 -translate-x-1/2 -translate-y-1/2 w-2.5 h-2.5 rotate-45 border cursor-pointer transition-transform hover:scale-125 ${
                                        isAtPlayhead
                                          ? 'bg-sky-400 border-white scale-110'
                                          : 'bg-amber-400 border-[#0B0D11]'
                                      }`}
                                    />
                                  );
                                })}
                              </div>
                            )}
                          </div>

                          {/* Left & Right CapCut-Style Trim Grip Handles (Always Visible) */}
                          <div
                            onPointerDown={(e) => startDragClip(e, clip, 'trim-left')}
                            title="Drag to trim start"
                            className={`absolute -left-[2px] -top-[2px] -bottom-[2px] rounded-l-[5px] cursor-ew-resize z-30 touch-none flex items-center justify-center transition-colors ${
                              isSelected
                                ? `w-4 sm:w-3.5 shadow-[1px_0_4px_rgba(0,0,0,0.45)] ${
                                    isTrimmingLeft ? 'bg-amber-400' : 'bg-white hover:bg-amber-300'
                                  }`
                                : 'w-3.5 sm:w-2.5 bg-transparent hover:bg-white/25'
                            }`}
                          >
                            {isSelected ? (
                              <span className="w-[2px] h-5 rounded-full bg-[#0B0D11]/85 pointer-events-none" />
                            ) : (
                              <span
                                className={`absolute left-0 top-0 bottom-0 w-[4px] rounded-l-[4px] opacity-95 pointer-events-none ${TRACK_EDGE_COLORS[track.type]}`}
                              />
                            )}
                          </div>
                          <div
                            onPointerDown={(e) => startDragClip(e, clip, 'trim-right')}
                            title="Drag to trim end"
                            className={`absolute -right-[2px] -top-[2px] -bottom-[2px] rounded-r-[5px] cursor-ew-resize z-30 touch-none flex items-center justify-center transition-colors ${
                              isSelected
                                ? `w-4 sm:w-3.5 shadow-[-1px_0_4px_rgba(0,0,0,0.45)] ${
                                    isTrimmingRight ? 'bg-amber-400' : 'bg-white hover:bg-amber-300'
                                  }`
                                : 'w-3.5 sm:w-2.5 bg-transparent hover:bg-white/25'
                            }`}
                          >
                            {isSelected ? (
                              <span className="w-[2px] h-5 rounded-full bg-[#0B0D11]/85 pointer-events-none" />
                            ) : (
                              <span
                                className={`absolute right-0 top-0 bottom-0 w-[4px] rounded-r-[4px] opacity-95 pointer-events-none ${TRACK_EDGE_COLORS[track.type]}`}
                              />
                            )}
                          </div>
                        </div>
                      );
                    })}

                      {/* KineMaster Transition Boxes on Main Video Cut Seams */}
                      {isMainVideo &&
                        laneClips.slice(0, -1).map((prevClip, idx) => {
                          const nextClip = laneClips[idx + 1];
                          const gap = nextClip.startTime - (prevClip.startTime + prevClip.duration);
                          if (gap > 0.15 || gap < -0.15) return null;
                          const hasTx = nextClip.transitionIn.type !== 'none';
                          return (
                            <button
                              key={`tx-${prevClip.id}-${nextClip.id}`}
                              type="button"
                              onPointerDown={(e) => e.stopPropagation()}
                              onClick={(e) => {
                                e.stopPropagation();
                                onSelectClip(nextClip.id);
                                onSeek(nextClip.startTime);
                                onSelectTransitionSlot?.(nextClip.id);
                              }}
                              title={
                                hasTx
                                  ? `Transition: ${nextClip.transitionIn.type} (tap to edit)`
                                  : 'Add transition between clips'
                              }
                              aria-label={hasTx ? 'Edit transition' : 'Add transition'}
                              style={{ left: `${centerPadPx + nextClip.startTime * zoomPxPerSec}px` }}
                              className={`absolute top-1/2 -translate-x-1/2 -translate-y-1/2 z-30 w-5 h-5 sm:w-6 sm:h-6 rounded-[5px] flex items-center justify-center shadow-[0_2px_8px_rgba(0,0,0,0.65)] cursor-pointer transition-transform hover:scale-110 active:scale-95 ${
                                hasTx
                                  ? 'bg-amber-400 text-[#0B0D11] border border-white'
                                  : 'bg-white text-[#0B0D11] border border-slate-400/80'
                              }`}
                            >
                              {hasTx ? (
                                <span className="text-[9px] font-black leading-none">◆</span>
                              ) : (
                                <span className="flex items-center gap-[2px] pointer-events-none">
                                  <span className="w-1 h-2.5 bg-[#0B0D11] rounded-[1px]" />
                                  <span className="w-[1px] h-3.5 bg-slate-500" />
                                  <span className="w-1 h-2.5 bg-[#0B0D11] rounded-[1px]" />
                                </span>
                              )}
                            </button>
                          );
                        })}
                    </div>
                  );
                })}
              </div>

              {/* Snap Alignment Guide Line */}
              {snapGuideTime !== null && (
                <div
                  className="absolute top-0 bottom-0 w-px bg-sky-400 z-20 pointer-events-none"
                  style={{ left: `${centerPadPx + snapGuideTime * zoomPxPerSec}px` }}
                />
              )}
            </div>
          </div>

          {/* KineMaster Iconic Fixed Center Red Playhead Needle + Live Timecode Cap */}
          <div className="pointer-events-none absolute top-0 bottom-0 left-1/2 -translate-x-1/2 z-30 flex flex-col items-center">
            <div className="clip-label-light bg-red-500 text-[9px] font-bold font-mono-tabular px-1.5 py-[2px] rounded-b-[4px] shadow-[0_2px_8px_rgba(239,68,68,0.55)] leading-none whitespace-nowrap">
              {formatTimecode(playheadTime).slice(0, 8)}
            </div>
            <div className="w-0 h-0 border-l-[4px] border-r-[4px] border-t-[4px] border-l-transparent border-r-transparent border-t-red-500" />
            <div className="flex-1 w-[2px] bg-red-500 shadow-[0_0_8px_rgba(239,68,68,0.55)]" />
          </div>
        </div>
      </div>
    </section>
  );
};

const TrackHeaderRow: React.FC<{
  track: Track;
  onToggleProp: (trackId: string, prop: 'muted' | 'hidden' | 'locked') => void;
  onQuickAdd?: () => void;
}> = ({ track, onToggleProp, onQuickAdd }) => (
  <div
    className={`${
      track.type === 'video' ? 'h-14 lg:h-16' : 'h-11 lg:h-12'
    } px-1.5 sm:px-2 flex items-center justify-between gap-0.5 sm:gap-1`}
  >
    <div className="flex items-center gap-1.5 min-w-0">
      <span className={`w-1 h-5 rounded-full shrink-0 ${TRACK_BAR_COLORS[track.type]}`} />
      <span className="text-[10px] sm:text-[11px] font-medium text-slate-300 truncate">
        {track.name}
      </span>
    </div>
    <div className="flex items-center gap-0 sm:gap-0.5 shrink-0">
      {onQuickAdd && (
        <button
          type="button"
          onClick={onQuickAdd}
          title={`Quick add to ${track.name}`}
          className="p-1 rounded text-slate-400 hover:text-amber-400 hover:bg-white/8 cursor-pointer"
        >
          <Plus className="w-3 h-3" />
        </button>
      )}
      {(track.type === 'audio' || track.type === 'video') && (
        <button
          type="button"
          onClick={() => onToggleProp(track.id, 'muted')}
          title={track.muted ? 'Unmute Track' : 'Mute Track'}
          className={`p-1 rounded cursor-pointer ${
            track.muted ? 'text-rose-400 bg-rose-500/10' : 'text-slate-500 hover:text-slate-200'
          }`}
        >
          {track.muted ? <VolumeX className="w-3 h-3" /> : <Volume2 className="w-3 h-3" />}
        </button>
      )}
      {track.type !== 'audio' && (
        <button
          type="button"
          onClick={() => onToggleProp(track.id, 'hidden')}
          title={track.hidden ? 'Show Track' : 'Hide Track'}
          className={`p-1 rounded cursor-pointer ${
            track.hidden ? 'text-amber-400 bg-amber-500/10' : 'text-slate-500 hover:text-slate-200'
          }`}
        >
          {track.hidden ? <EyeOff className="w-3 h-3" /> : <Eye className="w-3 h-3" />}
        </button>
      )}
      <button
        type="button"
        onClick={() => onToggleProp(track.id, 'locked')}
        title={track.locked ? 'Unlock Track' : 'Lock Track'}
        className={`p-1 rounded cursor-pointer ${
          track.locked ? 'text-amber-400 bg-amber-500/10' : 'text-slate-500 hover:text-slate-200'
        }`}
      >
        {track.locked ? <Lock className="w-3 h-3" /> : <Unlock className="w-3 h-3" />}
      </button>
    </div>
  </div>
);
