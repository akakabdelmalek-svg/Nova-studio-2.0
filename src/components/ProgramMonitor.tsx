import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import {
  ChevronFirst,
  ChevronLast,
  Crosshair,
  Grid,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  PlusCircle,
  Repeat,
  SkipBack,
  SkipForward,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { MediaAsset, ProjectState, TimelineClip } from '../types/studio';
import { audioEngine } from '../utils/audioEngine';
import {
  MediaElementCache,
  ensureClipVideo,
  evaluateClipTransform,
  measureClipLocalBounds,
  renderCompositionFrame,
} from '../utils/canvasRenderer';
import { ASPECT_RATIO_DIMENSIONS, formatTimecode } from '../utils/defaults';

interface ProgramMonitorProps {
  project: ProjectState;
  assetsMap: Map<string, MediaAsset>;
  mediaCache: MediaElementCache;
  playheadTime: number;
  totalDuration: number;
  isPlaying: boolean;
  isLooping: boolean;
  masterMuted: boolean;
  masterVolume: number;
  selectedClip: TimelineClip | null;
  isPickingTrackTarget: boolean;
  onCancelPickTrackTarget: () => void;
  onPickTrackTarget: (normX: number, normY: number) => void;
  onTogglePlay: () => void;
  onSeek: (time: number) => void;
  onStepFrame: (delta: number) => void;
  onToggleLoop: () => void;
  onToggleMute: () => void;
  onChangeVolume: (vol: number) => void;
  onUpdateClipTransform: (clipId: string, x: number, y: number) => void;
  onUpdateClipPivot?: (clipId: string, pivotX: number, pivotY: number) => void;
  onSelectClip: (clipId: string) => void;
  onOpenQuickWheel?: () => void;
}

export const ProgramMonitor: React.FC<ProgramMonitorProps> = ({
  project,
  assetsMap,
  mediaCache,
  playheadTime,
  totalDuration,
  isPlaying,
  isLooping,
  masterMuted,
  masterVolume,
  selectedClip,
  isPickingTrackTarget,
  onCancelPickTrackTarget,
  onPickTrackTarget,
  onTogglePlay,
  onSeek,
  onStepFrame,
  onToggleLoop,
  onToggleMute,
  onChangeVolume,
  onUpdateClipTransform,
  onUpdateClipPivot,
  onSelectClip,
  onOpenQuickWheel,
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const stageWrapRef = useRef<HTMLDivElement>(null);
  const [showGuides, setShowGuides] = useState(false);
  const [stageBox, setStageBox] = useState<{ w: number; h: number }>({ w: 0, h: 0 });
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [fsControlsVisible, setFsControlsVisible] = useState(true);
  const [hoverTime, setHoverTime] = useState<number | null>(null);
  const [isScrubbingFs, setIsScrubbingFs] = useState(false);
  const hideTimerRef = useRef<number | null>(null);
  const dragStateRef = useRef<{
    clipId: string;
    mode: 'position' | 'pivot';
    startClientX: number;
    startClientY: number;
    origX: number;
    origY: number;
    boundsW: number;
    boundsH: number;
  } | null>(null);

  const dims = ASPECT_RATIO_DIMENSIONS[project.aspectRatio];

  const [isPortraitMobile, setIsPortraitMobile] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth < 640 : false
  );
  const [viewportH, setViewportH] = useState<number>(() =>
    typeof window !== 'undefined' ? window.innerHeight : 760
  );

  useEffect(() => {
    const update = () => {
      setIsPortraitMobile(window.innerWidth < 640);
      setViewportH(window.innerHeight);
    };
    update();
    window.addEventListener('resize', update);
    window.addEventListener('orientationchange', update);
    return () => {
      window.removeEventListener('resize', update);
      window.removeEventListener('orientationchange', update);
    };
  }, []);

  // Explicitly measure stage container so aspect-fitted canvas never collapses in Android portrait
  useLayoutEffect(() => {
    const el = stageWrapRef.current;
    if (!el) return;
    const measure = () => {
      const r = el.getBoundingClientRect();
      if (r.width > 0 && r.height > 0) {
        setStageBox({ w: r.width, h: r.height });
      }
    };
    measure();
    const rafId = window.requestAnimationFrame(measure);
    const obs = new ResizeObserver(measure);
    obs.observe(el);
    window.addEventListener('orientationchange', measure);
    window.addEventListener('resize', measure);
    return () => {
      window.cancelAnimationFrame(rafId);
      obs.disconnect();
      window.removeEventListener('orientationchange', measure);
      window.removeEventListener('resize', measure);
    };
  }, []);

  const clearHideTimer = useCallback(() => {
    if (hideTimerRef.current !== null) {
      window.clearTimeout(hideTimerRef.current);
      hideTimerRef.current = null;
    }
  }, []);

  const wakeFsControls = useCallback(() => {
    setFsControlsVisible(true);
    clearHideTimer();
    if (isPlaying && !isScrubbingFs) {
      hideTimerRef.current = window.setTimeout(() => {
        setFsControlsVisible(false);
      }, 2800);
    }
  }, [clearHideTimer, isPlaying, isScrubbingFs]);

  useEffect(() => {
    const syncFs = () => {
      const doc = document as Document & { webkitFullscreenElement?: Element | null };
      const fsEl = document.fullscreenElement || doc.webkitFullscreenElement || null;
      const active = Boolean(fsEl && stageRef.current && (fsEl === stageRef.current || fsEl.contains(stageRef.current)));
      setIsFullscreen(active);
      if (active) {
        setFsControlsVisible(true);
      } else {
        clearHideTimer();
        setHoverTime(null);
        setIsScrubbingFs(false);
      }
      const el = stageWrapRef.current;
      if (el) {
        window.requestAnimationFrame(() => {
          const r = el.getBoundingClientRect();
          if (r.width > 0 && r.height > 0) {
            setStageBox({ w: r.width, h: r.height });
          }
        });
      }
    };
    document.addEventListener('fullscreenchange', syncFs);
    document.addEventListener('webkitfullscreenchange', syncFs);
    return () => {
      document.removeEventListener('fullscreenchange', syncFs);
      document.removeEventListener('webkitfullscreenchange', syncFs);
      clearHideTimer();
    };
  }, [clearHideTimer]);

  useEffect(() => {
    if (!isFullscreen) return;
    if (!isPlaying || isScrubbingFs) {
      setFsControlsVisible(true);
      clearHideTimer();
    } else {
      wakeFsControls();
    }
  }, [isFullscreen, isPlaying, isScrubbingFs, clearHideTimer, wakeFsControls]);

  const fittedStyle = (() => {
    const targetAspect = dims.width / dims.height;

    if (isPortraitMobile && !isFullscreen) {
      const availW = stageBox.w > 0 ? stageBox.w : Math.max(200, (typeof window !== 'undefined' ? window.innerWidth : 360) - 12);
      const maxH = Math.max(120, Math.floor(viewportH * 0.40));
      let w = Math.floor(availW);
      let h = Math.floor(w / targetAspect);
      if (h > maxH) {
        h = maxH;
        w = Math.max(48, Math.floor(h * targetAspect));
      }
      return { width: `${w}px`, height: `${h}px` };
    }

    if (stageBox.w <= 0 || stageBox.h <= 0) {
      return {
        aspectRatio: `${dims.width} / ${dims.height}`,
        maxHeight: '100%',
        maxWidth: '100%',
      };
    }
    const boxAspect = stageBox.w / stageBox.h;
    if (boxAspect > targetAspect) {
      const h = Math.max(24, Math.floor(stageBox.h));
      const w = Math.max(24, Math.floor(Math.min(stageBox.w, h * targetAspect)));
      return { width: `${w}px`, height: `${h}px` };
    }
    const w = Math.max(24, Math.floor(stageBox.w));
    const h = Math.max(24, Math.floor(Math.min(stageBox.h, w / targetAspect)));
    return { width: `${w}px`, height: `${h}px` };
  })();

  const attachedVideosRef = useRef<WeakSet<HTMLVideoElement>>(new WeakSet());
  const wokenVideosRef = useRef<WeakMap<HTMLVideoElement, string>>(new WeakMap());
  const lastSeekAtRef = useRef<WeakMap<HTMLVideoElement, number>>(new WeakMap());
  const pendingPlayRef = useRef<WeakSet<HTMLVideoElement>>(new WeakSet());
  const autoplayMutedRef = useRef<WeakSet<HTMLVideoElement>>(new WeakSet());
  const clipVideoMetaRef = useRef<Map<HTMLVideoElement, { clipId: string }>>(new Map());
  const videoSinkRef = useRef<HTMLDivElement>(null);
  const redrawRafRef = useRef<number | null>(null);
  const latestRenderStateRef = useRef({
    project,
    assetsMap,
    playheadTime,
    isPlaying,
    selectedClipId: selectedClip?.id ?? null,
    showGuides,
    width: dims.width,
    height: dims.height,
    mediaCache,
  });
  latestRenderStateRef.current = {
    project,
    assetsMap,
    playheadTime,
    isPlaying,
    selectedClipId: selectedClip?.id ?? null,
    showGuides,
    width: dims.width,
    height: dims.height,
    mediaCache,
  };

  const scheduleCanvasRedraw = useCallback(() => {
    if (redrawRafRef.current !== null) return;
    redrawRafRef.current = window.requestAnimationFrame(() => {
      redrawRafRef.current = null;
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      const st = latestRenderStateRef.current;
      renderCompositionFrame(
        ctx,
        st.project,
        st.assetsMap,
        st.playheadTime,
        st.width,
        st.height,
        st.mediaCache,
        st.isPlaying ? null : st.selectedClipId,
        st.showGuides
      );
    });
  }, []);

  const wakeVideoElement = useCallback(
    (clipId: string, vid: HTMLVideoElement, targetTime: number) => {
      const vidSrc = vid.getAttribute('src') || '';
      if (!vidSrc || wokenVideosRef.current.get(vid) === vidSrc) return;
      if (vid.readyState < 2 || vid.videoWidth <= 0) return;
      if (latestRenderStateRef.current.isPlaying) {
        wokenVideosRef.current.set(vid, vidSrc);
        return;
      }

      wokenVideosRef.current.set(vid, vidSrc);
      if (!mediaCache.wakingVideoClips) {
        mediaCache.wakingVideoClips = new Set();
      }
      mediaCache.wakingVideoClips.add(clipId);

      const wasMuted = vid.muted;
      vid.muted = true;

      let finished = false;
      const finishWake = () => {
        if (finished) return;
        finished = true;
        mediaCache.wakingVideoClips?.delete(clipId);
        try {
          if (!latestRenderStateRef.current.isPlaying) {
            vid.pause();
            vid.muted = wasMuted;
            if (Number.isFinite(vid.duration) && vid.duration > 0) {
              const safeT = Math.max(0, Math.min(targetTime, Math.max(0, vid.duration - 0.05)));
              if (Math.abs(vid.currentTime - safeT) > 0.04) {
                vid.currentTime = safeT;
              }
            }
          } else {
            vid.muted = wasMuted;
          }
        } catch {
          // ignore
        }
        scheduleCanvasRedraw();
      };

      const rvfc = (
        vid as HTMLVideoElement & {
          requestVideoFrameCallback?: (cb: () => void) => number;
        }
      ).requestVideoFrameCallback;

      void vid
        .play()
        .then(() => {
          if (typeof rvfc === 'function') {
            const safety = window.setTimeout(finishWake, 160);
            rvfc.call(vid, () => {
              window.clearTimeout(safety);
              finishWake();
            });
          } else {
            window.setTimeout(finishWake, 65);
          }
        })
        .catch(() => {
          mediaCache.wakingVideoClips?.delete(clipId);
          vid.muted = wasMuted;
          try {
            if (Number.isFinite(vid.duration) && vid.duration > 0.1) {
              const safeT = Math.max(0, Math.min(targetTime, Math.max(0, vid.duration - 0.05)));
              const nudged =
                safeT > 0.05 ? safeT - 0.02 : Math.min(vid.duration - 0.05, safeT + 0.02);
              vid.currentTime = nudged;
              window.setTimeout(() => {
                try {
                  if (!latestRenderStateRef.current.isPlaying) {
                    vid.currentTime = safeT;
                  }
                } catch {
                  // ignore
                }
                scheduleCanvasRedraw();
              }, 45);
            }
          } catch {
            // ignore
          }
        });
    },
    [mediaCache, scheduleCanvasRedraw]
  );

  useEffect(() => {
    const handleVisibilityOrFocus = () => {
      if (document.visibilityState === 'hidden') return;
      wokenVideosRef.current = new WeakMap();
      const st = latestRenderStateRef.current;
      if (!st.isPlaying) {
        const tracksById = new Map(st.project.tracks.map((tr) => [tr.id, tr]));
        for (const clip of st.project.clips) {
          if (clip.kind !== 'video' || !clip.assetId) continue;
          const tr = tracksById.get(clip.trackId);
          if (tr?.hidden) continue;
          const vid = st.mediaCache.clipVideos?.get(clip.id);
          if (!vid) continue;
          const isActive =
            st.playheadTime >= clip.startTime && st.playheadTime < clip.startTime + clip.duration;
          const targetT = isActive
            ? clip.sourceOffset + (st.playheadTime - clip.startTime) * clip.speed
            : clip.sourceOffset || 0;
          wakeVideoElement(clip.id, vid, targetT);
        }
      }
      scheduleCanvasRedraw();
    };

    const handleFontsLoaded = () => {
      scheduleCanvasRedraw();
    };

    document.addEventListener('visibilitychange', handleVisibilityOrFocus);
    window.addEventListener('focus', handleVisibilityOrFocus);
    document.fonts?.addEventListener?.('loadingdone', handleFontsLoaded);

    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityOrFocus);
      window.removeEventListener('focus', handleVisibilityOrFocus);
      document.fonts?.removeEventListener?.('loadingdone', handleFontsLoaded);
      if (redrawRafRef.current !== null) {
        window.cancelAnimationFrame(redrawRafRef.current);
        redrawRafRef.current = null;
      }
      mediaCache.wakingVideoClips?.clear();
      mediaCache.clipVideos?.forEach((v) => {
        try {
          v.pause();
          v.parentNode?.removeChild(v);
        } catch {
          // ignore
        }
      });
    };
  }, [mediaCache, scheduleCanvasRedraw, wakeVideoElement]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const tracksById = new Map(project.tracks.map((tr) => [tr.id, tr]));
    const activeVideoClipIds = new Set<string>();
    const sink = videoSinkRef.current;

    for (const clip of project.clips) {
      if (clip.kind !== 'video' || !clip.assetId) continue;
      activeVideoClipIds.add(clip.id);
      const asset = assetsMap.get(clip.assetId);
      if (!asset) continue;
      const vid = ensureClipVideo(mediaCache, clip.id, asset);
      if (!vid) continue;

      clipVideoMetaRef.current.set(vid, { clipId: clip.id });

      if (sink && vid.parentNode !== sink) {
        try {
          sink.appendChild(vid);
        } catch {
          // ignore
        }
      }

      if (!attachedVideosRef.current.has(vid)) {
        attachedVideosRef.current.add(vid);
        const onVideoReadyOrSeeked = () => {
          const meta = clipVideoMetaRef.current.get(vid);
          const vidSrc = vid.getAttribute('src') || '';
          if (meta && vidSrc && wokenVideosRef.current.get(vid) !== vidSrc && vid.readyState >= 2) {
            const st = latestRenderStateRef.current;
            const c = st.project.clips.find((cl) => cl.id === meta.clipId);
            if (c) {
              const isAct =
                st.playheadTime >= c.startTime && st.playheadTime < c.startTime + c.duration;
              const targetT = isAct
                ? c.sourceOffset + (st.playheadTime - c.startTime) * c.speed
                : c.sourceOffset || 0;
              wakeVideoElement(meta.clipId, vid, targetT);
            }
          }
          scheduleCanvasRedraw();
        };
        vid.addEventListener('loadedmetadata', onVideoReadyOrSeeked);
        vid.addEventListener('loadeddata', onVideoReadyOrSeeked);
        vid.addEventListener('canplay', onVideoReadyOrSeeked);
        vid.addEventListener('seeked', onVideoReadyOrSeeked);
      }

      const track = tracksById.get(clip.trackId);
      if (track?.hidden) {
        if (!vid.paused) vid.pause();
        continue;
      }

      const isActive =
        playheadTime >= clip.startTime && playheadTime < clip.startTime + clip.duration;
      const hasValidDur = Number.isFinite(vid.duration) && vid.duration > 0;

      if (isActive) {
        const targetTime = clip.sourceOffset + (playheadTime - clip.startTime) * clip.speed;
        const targetRate = Math.max(0.25, Math.min(4, clip.speed));
        if (Math.abs(vid.playbackRate - targetRate) > 0.001) {
          vid.playbackRate = targetRate;
        }
        const hasWebAudio = Boolean(audioEngine.getVideoAudioBuffer(clip.assetId));
        const shouldMute =
          hasWebAudio ||
          masterMuted ||
          clip.muted ||
          Boolean(track?.muted) ||
          autoplayMutedRef.current.has(vid);
        if (vid.muted !== shouldMute) {
          vid.muted = shouldMute;
        }
        const targetVol = Math.max(0, Math.min(1, (clip.volume / 100) * masterVolume));
        if (!shouldMute && Math.abs(vid.volume - targetVol) > 0.01) {
          vid.volume = targetVol;
        }

        const clampedTarget = hasValidDur
          ? Math.max(0, Math.min(targetTime, Math.max(0, vid.duration - 0.05)))
          : Math.max(0, targetTime);

        const vidSrc = vid.getAttribute('src') || '';
        const nowMs = performance.now();
        const lastSeekMs = lastSeekAtRef.current.get(vid) ?? 0;

        if (isPlaying) {
          if (vidSrc) wokenVideosRef.current.set(vid, vidSrc);
          mediaCache.wakingVideoClips?.delete(clip.id);

          const atMediaEnd = hasValidDur && clampedTarget >= vid.duration - 0.06;
          if (vid.paused) {
            if (!atMediaEnd && !pendingPlayRef.current.has(vid)) {
              if (
                hasValidDur &&
                !vid.seeking &&
                Math.abs(vid.currentTime - clampedTarget) > 0.16 &&
                nowMs - lastSeekMs > 250
              ) {
                lastSeekAtRef.current.set(vid, nowMs);
                vid.currentTime = clampedTarget;
              }
              pendingPlayRef.current.add(vid);
              void vid
                .play()
                .catch(() => {
                  if (!vid.muted) {
                    autoplayMutedRef.current.add(vid);
                    vid.muted = true;
                    return vid.play().catch(() => {});
                  }
                })
                .finally(() => {
                  pendingPlayRef.current.delete(vid);
                });
            }
          } else {
            const driftThreshold = hasWebAudio ? 0.45 : 0.72;
            if (
              hasValidDur &&
              !vid.seeking &&
              !atMediaEnd &&
              Math.abs(vid.currentTime - clampedTarget) > driftThreshold &&
              nowMs - lastSeekMs > 900
            ) {
              lastSeekAtRef.current.set(vid, nowMs);
              vid.currentTime = clampedTarget;
            }
          }
        } else {
          autoplayMutedRef.current.delete(vid);
          if (!vid.paused && !mediaCache.wakingVideoClips?.has(clip.id)) {
            vid.pause();
          }
          if (hasValidDur && !vid.seeking && Math.abs(vid.currentTime - clampedTarget) > 0.04) {
            lastSeekAtRef.current.set(vid, nowMs);
            vid.currentTime = clampedTarget;
          }
          if (vidSrc && wokenVideosRef.current.get(vid) !== vidSrc && vid.readyState >= 2) {
            wakeVideoElement(clip.id, vid, clampedTarget);
          }
        }
      } else {
        const vidSrc = vid.getAttribute('src') || '';
        if (!vid.paused && !mediaCache.wakingVideoClips?.has(clip.id)) {
          vid.pause();
        }
        const cueTime = hasValidDur
          ? Math.max(0, Math.min(clip.sourceOffset || 0, Math.max(0, vid.duration - 0.05)))
          : Math.max(0, clip.sourceOffset || 0);
        // Pre-cue upcoming video PIPs near the playhead so entry has zero buffering gap
        if (
          hasValidDur &&
          !vid.seeking &&
          playheadTime < clip.startTime &&
          clip.startTime - playheadTime <= 1.5
        ) {
          if (Math.abs(vid.currentTime - cueTime) > 0.15) {
            vid.currentTime = cueTime;
          }
        }
        if (vidSrc && wokenVideosRef.current.get(vid) !== vidSrc && vid.readyState >= 2 && !isPlaying) {
          wakeVideoElement(clip.id, vid, cueTime);
        }
      }
    }

    // Dispose removed clip video elements & cached frames to keep decoder slots free
    if (mediaCache.clipVideos) {
      for (const [cid, vid] of mediaCache.clipVideos.entries()) {
        if (!activeVideoClipIds.has(cid)) {
          try {
            vid.pause();
            vid.muted = true;
            vid.parentNode?.removeChild(vid);
            vid.removeAttribute('src');
            vid.load();
          } catch {
            // ignore
          }
          mediaCache.clipVideos.delete(cid);
          mediaCache.lastVideoFrames?.delete(cid);
          mediaCache.wakingVideoClips?.delete(cid);
          for (const [aid, sharedVid] of mediaCache.videos.entries()) {
            if (sharedVid === vid) {
              mediaCache.videos.delete(aid);
            }
          }
        }
      }
    }

    renderCompositionFrame(
      ctx,
      project,
      assetsMap,
      playheadTime,
      dims.width,
      dims.height,
      mediaCache,
      isPlaying ? null : selectedClip?.id,
      showGuides
    );
  }, [
    project,
    assetsMap,
    mediaCache,
    playheadTime,
    isPlaying,
    masterMuted,
    masterVolume,
    selectedClip?.id,
    showGuides,
    dims.width,
    dims.height,
    scheduleCanvasRedraw,
    wakeVideoElement,
  ]);

  useEffect(() => {
    const id = window.setInterval(() => {
      if (isPlaying) return;
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      renderCompositionFrame(
        ctx,
        project,
        assetsMap,
        playheadTime,
        dims.width,
        dims.height,
        mediaCache,
        selectedClip?.id,
        showGuides
      );
    }, 350);
    return () => window.clearInterval(id);
  }, [
    isPlaying,
    project,
    assetsMap,
    playheadTime,
    dims.width,
    dims.height,
    mediaCache,
    selectedClip?.id,
    showGuides,
  ]);

  const handleCanvasPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const canvasPxX = ((e.clientX - rect.left) / rect.width) * dims.width;
    const canvasPxY = ((e.clientY - rect.top) / rect.height) * dims.height;
    const normX = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    const normY = ((e.clientY - rect.top) / rect.height) * 2 - 1;

    if (isPickingTrackTarget) {
      onPickTrackTarget(
        Math.max(-1, Math.min(1, Number(normX.toFixed(3)))),
        Math.max(-1, Math.min(1, Number(normY.toFixed(3))))
      );
      return;
    }

    const ctx = canvas.getContext('2d');
    if (
      ctx &&
      onUpdateClipPivot &&
      selectedClip &&
      selectedClip.kind !== 'audio' &&
      playheadTime >= selectedClip.startTime &&
      playheadTime < selectedClip.startTime + selectedClip.duration
    ) {
      const selTrack = project.tracks.find((t) => t.id === selectedClip.trackId);
      if (selTrack && !selTrack.hidden && !selTrack.locked) {
        const isMain = selTrack.type === 'video';
        const localT = Math.max(0, playheadTime - selectedClip.startTime);
        const tf = evaluateClipTransform(selectedClip, localT);
        const showPivotHandle =
          !isMain ||
          Math.abs(tf.pivotX) > 0.005 ||
          Math.abs(tf.pivotY) > 0.005 ||
          (selectedClip.keyframes?.length ?? 0) > 0;
        if (showPivotHandle) {
          const asset = selectedClip.assetId ? assetsMap.get(selectedClip.assetId) : undefined;
          const bounds = measureClipLocalBounds(
            ctx,
            selectedClip,
            asset,
            dims.width,
            dims.height,
            mediaCache,
            isMain,
            project.mediaFitMode || 'fill'
          );
          const anchorX =
            dims.width / 2 + tf.x * (dims.width / 2) + tf.pivotX * (bounds.w * 0.5);
          const anchorY =
            dims.height / 2 + tf.y * (dims.height / 2) + tf.pivotY * (bounds.h * 0.5);
          const hitRadiusCanvas = 22 * (dims.width / Math.max(1, rect.width));
          if (Math.hypot(canvasPxX - anchorX, canvasPxY - anchorY) <= hitRadiusCanvas) {
            dragStateRef.current = {
              clipId: selectedClip.id,
              mode: 'pivot',
              startClientX: e.clientX,
              startClientY: e.clientY,
              origX: tf.pivotX,
              origY: tf.pivotY,
              boundsW: Math.max(40, bounds.w),
              boundsH: Math.max(40, bounds.h),
            };
            e.currentTarget.setPointerCapture(e.pointerId);
            return;
          }
        }
      }
    }

    const activeNonMain = project.clips
      .filter((c) => {
        const track = project.tracks.find((t) => t.id === c.trackId);
        if (c.kind === 'effect' && c.effectLayer?.fullFrame) return false;
        return (
          track &&
          !track.hidden &&
          !track.locked &&
          track.type !== 'video' &&
          track.type !== 'audio' &&
          playheadTime >= c.startTime &&
          playheadTime < c.startTime + c.duration
        );
      })
      .reverse();

    let targetClip =
      selectedClip && activeNonMain.some((c) => c.id === selectedClip.id) ? selectedClip : null;

    if (!targetClip) {
      targetClip =
        activeNonMain.find((c) => {
          const tf = evaluateClipTransform(c, Math.max(0, playheadTime - c.startTime));
          return Math.abs(normX - tf.x) < 0.35 && Math.abs(normY - tf.y) < 0.28;
        }) ||
        activeNonMain[0] ||
        null;
    }

    if (!targetClip) return;
    onSelectClip(targetClip.id);
    const tf = evaluateClipTransform(targetClip, Math.max(0, playheadTime - targetClip.startTime));
    dragStateRef.current = {
      clipId: targetClip.id,
      mode: 'position',
      startClientX: e.clientX,
      startClientY: e.clientY,
      origX: tf.x,
      origY: tf.y,
      boundsW: dims.width,
      boundsH: dims.height,
    };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handleCanvasPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const drag = dragStateRef.current;
    const canvas = canvasRef.current;
    if (!drag || !canvas) return;
    const rect = canvas.getBoundingClientRect();

    if (drag.mode === 'pivot' && onUpdateClipPivot) {
      const dxPx = ((e.clientX - drag.startClientX) / rect.width) * dims.width;
      const dyPx = ((e.clientY - drag.startClientY) / rect.height) * dims.height;
      const dPivX = dxPx / (drag.boundsW * 0.5);
      const dPivY = dyPx / (drag.boundsH * 0.5);
      let nextPivX = Math.max(-1.5, Math.min(1.5, Number((drag.origX + dPivX).toFixed(3))));
      let nextPivY = Math.max(-1.5, Math.min(1.5, Number((drag.origY + dPivY).toFixed(3))));
      if (Math.abs(nextPivX) < 0.04) nextPivX = 0;
      if (Math.abs(nextPivY) < 0.04) nextPivY = 0;
      onUpdateClipPivot(drag.clipId, nextPivX, nextPivY);
      return;
    }

    const dx = ((e.clientX - drag.startClientX) / rect.width) * 2;
    const dy = ((e.clientY - drag.startClientY) / rect.height) * 2;
    const nextX = Math.max(-1.2, Math.min(1.2, Number((drag.origX + dx).toFixed(3))));
    const nextY = Math.max(-1.2, Math.min(1.2, Number((drag.origY + dy).toFixed(3))));
    onUpdateClipTransform(drag.clipId, nextX, nextY);
  };

  const handleCanvasPointerUp = () => {
    dragStateRef.current = null;
  };

  const toggleFullscreen = () => {
    const el = stageRef.current as (HTMLElement & { webkitRequestFullscreen?: () => Promise<void> | void }) | null;
    const doc = document as Document & {
      webkitFullscreenElement?: Element | null;
      webkitExitFullscreen?: () => Promise<void> | void;
    };
    if (!el) return;
    if (!document.fullscreenElement && !doc.webkitFullscreenElement) {
      const req = el.requestFullscreen?.() ?? el.webkitRequestFullscreen?.();
      if (req && typeof (req as Promise<void>).catch === 'function') {
        void (req as Promise<void>).catch(() => {});
      }
    } else {
      const exit = document.exitFullscreen?.() ?? doc.webkitExitFullscreen?.();
      if (exit && typeof (exit as Promise<void>).catch === 'function') {
        void (exit as Promise<void>).catch(() => {});
      }
    }
  };

  const progressPct =
    totalDuration > 0 ? Math.max(0, Math.min(100, (playheadTime / totalDuration) * 100)) : 0;

  return (
    <section
      ref={stageRef}
      onPointerMove={isFullscreen ? wakeFsControls : undefined}
      onPointerDown={isFullscreen ? wakeFsControls : undefined}
      className={`relative w-full sm:flex-1 min-w-0 sm:min-h-0 sm:h-full flex flex-col items-center justify-center select-none overflow-hidden ${
        isFullscreen
          ? '!bg-black !p-0 !h-full !w-full'
          : 'bg-[#0B0D11] px-1.5 py-1.5 sm:px-2 sm:py-1.5 lg:px-3 lg:py-2'
      }`}
    >
      {/* Hidden compositor-active DOM sink so browsers never evict decoded GPU surfaces of clip videos */}
      <div
        ref={videoSinkRef}
        aria-hidden="true"
        className="pointer-events-none fixed -left-[9999px] -top-[9999px] w-1 h-1 opacity-[0.001] overflow-hidden [&>video]:w-[2px] [&>video]:h-[2px] [&>video]:block"
      />
      {/* Desktop Top Monitor Bar (hidden in fullscreen) */}
      <div className={`${isFullscreen ? 'hidden' : 'hidden lg:flex'} w-full items-center justify-between text-xs text-slate-400 px-1 pb-1.5 shrink-0 gap-2`}>
        <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
          <span className="font-medium text-slate-200 truncate">{project.name}</span>
          <span className="hidden sm:inline" aria-hidden="true">·</span>
          <span className="font-mono-tabular text-slate-400 shrink-0 hidden sm:inline">
            {dims.width}×{dims.height}
          </span>
          <span className="hidden md:inline" aria-hidden="true">·</span>
          <span className="font-mono-tabular text-slate-400 shrink-0 hidden md:inline">{project.fps} fps</span>
        </div>

        <div className="flex items-center gap-1 sm:gap-2 shrink-0">
          {isPickingTrackTarget && (
            <button
              type="button"
              onClick={onCancelPickTrackTarget}
              className="px-2 py-1 rounded bg-sky-500/20 border border-sky-400/50 text-sky-300 text-[11px] font-medium flex items-center gap-1 cursor-pointer"
            >
              <Crosshair className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Click object in frame to track (Cancel)</span>
              <span className="sm:hidden">Cancel Track</span>
            </button>
          )}
          {onOpenQuickWheel && (
            <button
              type="button"
              onClick={onOpenQuickWheel}
              title="Open KineMaster Media Wheel"
              className="hidden lg:inline-flex px-2.5 py-1 rounded bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/40 text-amber-300 text-[11px] font-semibold items-center gap-1 cursor-pointer transition-colors"
            >
              <PlusCircle className="w-3.5 h-3.5" />
              <span>Wheel</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => setShowGuides((v) => !v)}
            title="Toggle Safe Area & Center Guides"
            className={`px-2 py-1 rounded text-[11px] font-medium flex items-center gap-1 transition-colors cursor-pointer ${
              showGuides
                ? 'bg-amber-500/15 text-amber-400'
                : 'text-slate-400 hover:text-slate-200 hover:bg-white/5'
            }`}
          >
            <Grid className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Guides</span>
          </button>
          <button
            type="button"
            onClick={toggleFullscreen}
            title="Toggle Fullscreen Preview"
            className="p-1.5 rounded text-slate-400 hover:text-slate-200 hover:bg-white/5 transition-colors cursor-pointer"
          >
            <Maximize2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Mobile/Tablet Floating Corner Monitor Controls (hidden in fullscreen where dedicated overlay shows) */}
      <div className={`${isFullscreen ? 'hidden' : 'lg:hidden'} absolute top-1.5 right-1.5 z-20 flex items-center gap-1`}>
        {isPickingTrackTarget && (
          <button
            type="button"
            onClick={onCancelPickTrackTarget}
            className="px-2 py-1 rounded-md bg-sky-500/85 text-white text-[10px] font-semibold flex items-center gap-1 cursor-pointer shadow"
          >
            <Crosshair className="w-3 h-3" />
            <span>Cancel</span>
          </button>
        )}
        <button
          type="button"
          onClick={() => setShowGuides((v) => !v)}
          title="Toggle Guides"
          aria-label="Toggle Guides"
          className={`p-1.5 rounded-md backdrop-blur-sm transition-colors cursor-pointer ${
            showGuides
              ? 'bg-amber-500/85 text-[#0B0D11]'
              : 'bg-black/45 text-white/90 hover:bg-black/65'
          }`}
        >
          <Grid className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onClick={toggleFullscreen}
          title="Fullscreen Preview"
          aria-label="Fullscreen Preview"
          className="p-1.5 rounded-md bg-black/45 text-white/90 hover:bg-black/65 backdrop-blur-sm transition-colors cursor-pointer"
        >
          <Maximize2 className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Aspect-Fitted Canvas Stage (tight wrap on portrait mobile, full middle stage on sm+, full viewport in fullscreen) */}
      <div
        ref={stageWrapRef}
        className={`w-full min-w-0 flex items-center justify-center overflow-hidden ${
          isFullscreen ? 'flex-1 h-full min-h-0' : 'sm:flex-1 sm:min-h-0'
        }`}
      >
        <div
          className={`relative shrink-0 flex items-center justify-center overflow-hidden bg-black ${
            isFullscreen
              ? 'border-0 rounded-none'
              : `rounded-lg border shadow-2xl ${
                  isPickingTrackTarget ? 'border-sky-400 ring-2 ring-sky-500/40' : 'border-white/15'
                }`
          }`}
          style={fittedStyle}
        >
          <canvas
            ref={canvasRef}
            data-program-monitor="true"
            width={dims.width}
            height={dims.height}
            onPointerDown={handleCanvasPointerDown}
            onPointerMove={handleCanvasPointerMove}
            onPointerUp={handleCanvasPointerUp}
            className={`block w-full h-full touch-none ${
              isPickingTrackTarget ? 'cursor-crosshair' : 'cursor-move'
            }`}
          />
        </div>
      </div>

      {/* Fullscreen Top Overlay Bar (project info, guides, exit fullscreen) */}
      {isFullscreen && (
        <div
          className={`absolute inset-x-0 top-0 z-30 flex items-center justify-between gap-3 px-4 py-3 bg-gradient-to-b from-black/80 via-black/35 to-transparent transition-opacity duration-200 ${
            fsControlsVisible ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
          }`}
        >
          <div className="flex items-center gap-2 min-w-0 text-white text-xs sm:text-sm">
            <span className="font-semibold truncate">{project.name}</span>
            <span className="hidden sm:inline text-white/50">·</span>
            <span className="hidden sm:inline font-mono-tabular text-white/75 text-xs shrink-0">
              {dims.width}×{dims.height}
            </span>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => setShowGuides((v) => !v)}
              title="Toggle Guides"
              aria-label="Toggle Guides"
              className={`p-2 rounded-full transition-colors cursor-pointer ${
                showGuides
                  ? 'bg-amber-500 text-[#0B0D11]'
                  : 'bg-black/45 text-white hover:bg-white/20'
              }`}
            >
              <Grid className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={toggleFullscreen}
              title="Exit Fullscreen (Esc)"
              aria-label="Exit Fullscreen"
              className="p-2 rounded-full bg-black/45 text-white hover:bg-white/20 transition-colors cursor-pointer"
            >
              <Minimize2 className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Fullscreen YouTube-Style Bottom Transport & Timeline Scrubber Bar */}
      {isFullscreen && (
        <div
          onPointerDown={(e) => e.stopPropagation()}
          className={`absolute inset-x-0 bottom-0 z-30 flex flex-col gap-2 px-3 sm:px-6 pt-12 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:pb-[max(1.25rem,env(safe-area-inset-bottom))] bg-gradient-to-t from-black/90 via-black/55 to-transparent transition-opacity duration-200 ${
            fsControlsVisible ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
          }`}
        >
          {/* YouTube-Style Scrub Progress Bar */}
          <div
            className="group relative w-full h-6 flex items-center cursor-pointer touch-none"
            onPointerMove={(e) => {
              const r = e.currentTarget.getBoundingClientRect();
              const ratio = Math.max(0, Math.min(1, (e.clientX - r.left) / Math.max(1, r.width)));
              setHoverTime(ratio * totalDuration);
            }}
            onPointerLeave={() => {
              if (!isScrubbingFs) setHoverTime(null);
            }}
          >
            {/* Floating Hover / Scrub Time Tooltip */}
            {hoverTime !== null && totalDuration > 0 && (
              <span
                style={{
                  left: `${Math.max(5, Math.min(95, (hoverTime / totalDuration) * 100))}%`,
                }}
                className="pointer-events-none absolute -top-6 -translate-x-1/2 rounded bg-black/85 border border-white/15 px-1.5 py-0.5 text-[10px] font-mono-tabular font-semibold text-white whitespace-nowrap shadow"
              >
                {formatTimecode(hoverTime)}
              </span>
            )}

            {/* Track Background */}
            <div className="relative w-full h-1.5 group-hover:h-2 transition-all rounded-full bg-white/30 overflow-hidden">
              <div
                className="absolute inset-y-0 left-0 bg-amber-500 rounded-full"
                style={{ width: `${progressPct}%` }}
              />
            </div>

            {/* Scrubber Thumb Dot */}
            <div
              className="pointer-events-none absolute top-1/2 -translate-x-1/2 -translate-y-1/2 w-3.5 h-3.5 sm:w-4 sm:h-4 rounded-full bg-amber-400 border-2 border-white shadow-[0_0_8px_rgba(0,0,0,0.65)] transition-transform group-hover:scale-110"
              style={{ left: `${progressPct}%` }}
            />

            {/* Accessible Native Range Input for Click/Drag/Touch/Keyboard Seeking */}
            <input
              type="range"
              min={0}
              max={Math.max(0.05, totalDuration)}
              step={0.01}
              value={Math.min(playheadTime, Math.max(0.05, totalDuration))}
              onPointerDown={() => {
                setIsScrubbingFs(true);
                clearHideTimer();
              }}
              onPointerUp={() => {
                setIsScrubbingFs(false);
                wakeFsControls();
              }}
              onChange={(e) => {
                const nextT = Math.max(0, Math.min(totalDuration, parseFloat(e.target.value)));
                setHoverTime(nextT);
                onSeek(nextT);
              }}
              aria-label="Seek video playback"
              className="absolute inset-0 w-full h-full opacity-0 cursor-pointer touch-none"
            />
          </div>

          {/* Mobile Timecode Row under scrubber (matches mobile YouTube) */}
          <div className="flex sm:hidden items-center justify-between text-[11px] font-mono-tabular -mt-1 px-0.5">
            <span className="font-semibold text-amber-400">{formatTimecode(playheadTime)}</span>
            <span className="text-white/80">{formatTimecode(totalDuration)}</span>
          </div>

          {/* Fullscreen Transport Control Buttons Row */}
          <div className="flex items-center justify-between gap-2 min-w-0">
            <div className="flex items-center gap-0.5 sm:gap-2 min-w-0">
              <button
                type="button"
                onClick={() => onSeek(0)}
                title="Jump to Start (Home)"
                aria-label="Jump to Start"
                className="p-1.5 sm:p-2 rounded-full text-white/90 hover:text-white hover:bg-white/15 cursor-pointer shrink-0"
              >
                <ChevronFirst className="w-4 h-4 sm:w-5 sm:h-5" />
              </button>
              <button
                type="button"
                onClick={() => onStepFrame(-1)}
                title="Step Back 1 Frame (Left Arrow)"
                aria-label="Step Back 1 Frame"
                className="p-1.5 sm:p-2 rounded-full text-white/90 hover:text-white hover:bg-white/15 cursor-pointer shrink-0"
              >
                <SkipBack className="w-4 h-4 sm:w-5 sm:h-5" />
              </button>
              <button
                type="button"
                onClick={onTogglePlay}
                title={isPlaying ? 'Pause (Space)' : 'Play (Space)'}
                aria-label={isPlaying ? 'Pause' : 'Play'}
                className="w-10 h-10 sm:w-11 sm:h-11 rounded-full bg-amber-500 hover:bg-amber-400 active:scale-95 text-[#0B0D11] flex items-center justify-center shadow-lg cursor-pointer shrink-0 transition-transform mx-0.5"
              >
                {isPlaying ? (
                  <Pause className="w-5 h-5 fill-current" />
                ) : (
                  <Play className="w-5 h-5 fill-current ml-0.5" />
                )}
              </button>
              <button
                type="button"
                onClick={() => onStepFrame(1)}
                title="Step Forward 1 Frame (Right Arrow)"
                aria-label="Step Forward 1 Frame"
                className="p-1.5 sm:p-2 rounded-full text-white/90 hover:text-white hover:bg-white/15 cursor-pointer shrink-0"
              >
                <SkipForward className="w-4 h-4 sm:w-5 sm:h-5" />
              </button>
              <button
                type="button"
                onClick={() => onSeek(totalDuration)}
                title="Jump to End (End)"
                aria-label="Jump to End"
                className="p-1.5 sm:p-2 rounded-full text-white/90 hover:text-white hover:bg-white/15 cursor-pointer shrink-0"
              >
                <ChevronLast className="w-4 h-4 sm:w-5 sm:h-5" />
              </button>

              <div className="hidden sm:flex items-center gap-1 text-xs font-mono-tabular text-white whitespace-nowrap pl-2 shrink-0">
                <span className="font-semibold text-amber-400">{formatTimecode(playheadTime)}</span>
                <span className="text-white/50">/</span>
                <span className="text-white/80">{formatTimecode(totalDuration)}</span>
              </div>
            </div>

            <div className="flex items-center gap-1 sm:gap-2 shrink-0">
              <button
                type="button"
                onClick={onToggleLoop}
                title="Toggle Loop Playback"
                aria-label="Toggle Loop Playback"
                className={`p-1.5 sm:p-2 rounded-full transition-colors cursor-pointer ${
                  isLooping
                    ? 'bg-amber-500/25 text-amber-400'
                    : 'text-white/85 hover:text-white hover:bg-white/15'
                }`}
              >
                <Repeat className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={onToggleMute}
                title={masterMuted ? 'Unmute' : 'Mute'}
                aria-label={masterMuted ? 'Unmute' : 'Mute'}
                className="p-1.5 sm:p-2 rounded-full text-white/85 hover:text-white hover:bg-white/15 cursor-pointer"
              >
                {masterMuted || masterVolume === 0 ? (
                  <VolumeX className="w-4 h-4 text-rose-400" />
                ) : (
                  <Volume2 className="w-4 h-4" />
                )}
              </button>

              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={masterMuted ? 0 : masterVolume}
                onChange={(e) => onChangeVolume(parseFloat(e.target.value))}
                aria-label="Fullscreen volume"
                className="studio-slider hidden sm:block w-20"
              />

              <button
                type="button"
                onClick={toggleFullscreen}
                title="Exit Fullscreen (Esc)"
                aria-label="Exit Fullscreen"
                className="p-1.5 sm:p-2 rounded-full text-white/90 hover:text-white hover:bg-white/15 cursor-pointer"
              >
                <Minimize2 className="w-4 h-4 sm:w-5 sm:h-5" />
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
