import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ExportModal } from './components/ExportModal';
import { HomeView } from './components/HomeView';
import { InspectorPanel } from './components/InspectorPanel';
import { LeftToolRail } from './components/LeftToolRail';
import { DrawerTab, MediaDrawer } from './components/MediaDrawer';
import { MobileBottomDock, PortraitDockAction } from './components/MobileBottomDock';
import { NewProjectConfig } from './components/NewProjectModal';
import { ProgramMonitor } from './components/ProgramMonitor';
import { ProjectsModal } from './components/ProjectsModal';
import { QuickWheel } from './components/QuickWheel';
import { ShortcutsModal } from './components/ShortcutsModal';
import { SideActionId, SideActionWheel } from './components/SideActionWheel';
import { ThemeModal } from './components/ThemeModal';
import { Timeline } from './components/Timeline';
import { TopBar } from './components/TopBar';
import { OfflineIndicator } from './components/PWAInstallButton';
import {
  AspectRatio,
  CustomFontRecord,
  CustomTextFormatRecord,
  ExportedVideoRecord,
  FilterPresetId,
  MediaAsset,
  ProjectState,
  StickerShape,
  TextStyle,
  TimelineClip,
  TrackType,
  TransitionType,
  VideoEffectType,
} from './types/studio';
import {
  runAIBackgroundRemoval,
  runAIObjectTracking,
  runAISubtitlesFromClip,
} from './utils/aiTools';
import { audioEngine } from './utils/audioEngine';
import { createMediaCache, evaluateClipTransform } from './utils/canvasRenderer';
import {
  BLANK_TEXT_PRESET,
  EFFECT_PRESETS,
  FILTER_PRESETS,
  createDefaultChromaKey,
  createDefaultColor,
  createDefaultEffectLayer,
  createDefaultTransform,
  uid,
} from './utils/defaults';
import {
  ThemePreferences,
  applyThemeToDocument,
  loadThemePreferences,
  saveThemePreferences,
} from './utils/theme';
import { loadCustomFontFace, readFontFileToRecord, unloadCustomFontFace } from './utils/fonts';
import {
  AUDIO_MEDIA_FILE_INPUT_ACCEPT,
  MEDIA_FILE_INPUT_ACCEPT,
  VISUAL_MEDIA_FILE_INPUT_ACCEPT,
  getBuiltInAssets,
  loadLocalMediaFile,
} from './utils/mediaLoader';
import {
  createBlankProject,
  createStarterProject,
  deleteCustomFontFromDB,
  deleteCustomTextFormatFromDB,
  deleteExportedVideoFromDB,
  deleteProjectFromDB,
  listCustomFontsFromDB,
  listCustomTextFormatsFromDB,
  listExportedVideosFromDB,
  listProjectsFromDB,
  loadAllMediaBlobsFromDB,
  saveCustomFontToDB,
  saveCustomTextFormatToDB,
  saveExportedVideoToDB,
  saveMediaBlobToDB,
  saveProjectToDB,
} from './utils/storage';
import {
  MIN_CLIP_DUR,
  applyMagneticClipUpdate,
  applyMagneticDelete,
  applyMagneticDuplicate,
  applyMagneticInsertOnVideoTrack,
  applyMagneticReorderMainClip,
  packMainTrack,
} from './utils/magneticTimeline';

export default function App() {
  const [activeView, setActiveView] = useState<'home' | 'editor'>('home');
  const [assets, setAssets] = useState<MediaAsset[]>(() => getBuiltInAssets());
  const [customFonts, setCustomFonts] = useState<CustomFontRecord[]>([]);
  const [customTextFormats, setCustomTextFormats] = useState<CustomTextFormatRecord[]>([]);
  const [project, setProject] = useState<ProjectState>(() => createStarterProject());
  const [savedProjects, setSavedProjects] = useState<ProjectState[]>([]);
  const [exportedVideos, setExportedVideos] = useState<ExportedVideoRecord[]>([]);
  const [undoStack, setUndoStack] = useState<ProjectState[]>([]);
  const [redoStack, setRedoStack] = useState<ProjectState[]>([]);

  const [playheadTime, setPlayheadTime] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isLooping, setIsLooping] = useState(false);
  const [masterMuted, setMasterMuted] = useState(false);
  const [masterVolume, setMasterVolume] = useState(0.9);
  const [selectedClipId, setSelectedClipId] = useState<string | null>('clip_v1_tokyo');
  const [zoomPxPerSec, setZoomPxPerSec] = useState(64);
  const [snapEnabled, setSnapEnabled] = useState(true);
  const [saveLabel, setSaveLabel] = useState('Saved');
  const [theme, setTheme] = useState<ThemePreferences>(() => loadThemePreferences());
  const [showThemeModal, setShowThemeModal] = useState(false);
  const [trackSidebarCollapsed, setTrackSidebarCollapsed] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem('nova_studio_track_sidebar_collapsed') === '1';
    } catch {
      return false;
    }
  });
  const [autoFocusTextToken, setAutoFocusTextToken] = useState(0);

  const [showExportModal, setShowExportModal] = useState(false);
  const [exportAutoStart, setExportAutoStart] = useState(false);
  const [showProjectsModal, setShowProjectsModal] = useState(false);
  const [showShortcutsModal, setShowShortcutsModal] = useState(false);
  const [mobilePanel, setMobilePanel] = useState<'drawer' | 'inspector' | null>(null);
  const [mobileDrawerTab, setMobileDrawerTab] = useState<DrawerTab>('media');
  const [sidePanelMode, setSidePanelMode] = useState<'media' | 'inspector' | 'none'>('none');
  const [quickWheelOpen, setQuickWheelOpen] = useState(false);
  const [thumbnailSaved, setThumbnailSaved] = useState(false);

  const [aiBusyTask, setAiBusyTask] = useState<string | null>(null);
  const [isImportingMedia, setIsImportingMedia] = useState(false);
  const [aiStatusMessage, setAiStatusMessage] = useState<{
    type: 'info' | 'error';
    text: string;
  } | null>(null);
  const [pickingTrackClipId, setPickingTrackClipId] = useState<string | null>(null);

  const hasHydratedRef = useRef(false);
  const lastSavedStampRef = useRef<number>(0);
  const projectRef = useRef<ProjectState>(project);
  projectRef.current = project;
  const playheadTimeRef = useRef<number>(playheadTime);
  playheadTimeRef.current = playheadTime;
  const isPlayingRef = useRef<boolean>(isPlaying);
  isPlayingRef.current = isPlaying;
  const quickImportRef = useRef<HTMLInputElement>(null);
  const quickImportTargetRef = useRef<'auto' | 'video' | 'overlay' | 'audio'>('auto');

  useEffect(() => {
    if (!aiStatusMessage || aiStatusMessage.type !== 'info') return;
    const timer = window.setTimeout(() => {
      setAiStatusMessage((prev) => (prev === aiStatusMessage ? null : prev));
    }, 4500);
    return () => window.clearTimeout(timer);
  }, [aiStatusMessage]);

  useEffect(() => {
    applyThemeToDocument(theme);
    saveThemePreferences(theme);
  }, [theme]);

  const toggleTrackSidebar = useCallback(() => {
    setTrackSidebarCollapsed((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem('nova_studio_track_sidebar_collapsed', next ? '1' : '0');
      } catch {
        // ignore storage errors
      }
      return next;
    });
  }, []);

  const mediaCache = useMemo(() => createMediaCache(), []);
  const assetsMap = useMemo(() => {
    const map = new Map<string, MediaAsset>();
    for (const a of assets) map.set(a.id, a);
    return map;
  }, [assets]);

  const totalDuration = useMemo(() => {
    if (project.clips.length === 0) return 0;
    return Math.max(
      ...project.clips.map((c) => c.startTime + c.duration)
    );
  }, [project.clips]);

  const selectedClip = useMemo(
    () => project.clips.find((c) => c.id === selectedClipId) || null,
    [project.clips, selectedClipId]
  );

  const isMainTrackClip = useMemo(() => {
    if (!selectedClip) return false;
    const t = project.tracks.find((tr) => tr.id === selectedClip.trackId);
    return t?.type === 'video';
  }, [project.tracks, selectedClip]);

  // Hydrate saved projects and uploaded local media blobs from IndexedDB
  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const [blobs, projs, exportsList, storedFonts, storedFormats] = await Promise.all([
          loadAllMediaBlobsFromDB(),
          listProjectsFromDB(),
          listExportedVideosFromDB(),
          listCustomFontsFromDB(),
          listCustomTextFormatsFromDB(),
        ]);
        if (!active) return;

        if (storedFonts.length > 0) {
          await Promise.all(storedFonts.map((f) => loadCustomFontFace(f)));
          if (active) setCustomFonts(storedFonts);
        }

        if (storedFormats.length > 0) {
          setCustomTextFormats(storedFormats);
        }

        if (exportsList.length > 0) {
          setExportedVideos(exportsList);
        }

        if (blobs.length > 0) {
          const restored: MediaAsset[] = [];
          for (const item of blobs) {
            try {
              const file = new File([item.blob], item.name, { type: item.type });
              const loaded = await loadLocalMediaFile(file, item.id);
              restored.push(loaded.asset);
            } catch {
              // Skip unreadable/corrupt blob without aborting remaining hydration
            }
          }
          if (active && restored.length > 0) {
            setAssets((prev) => {
              const ids = new Set(prev.map((p) => p.id));
              return [...restored.filter((r) => !ids.has(r.id)), ...prev];
            });
          }
        }

        const seeded = typeof window !== 'undefined' && window.localStorage.getItem('nova_studio_seeded') === '1';
        if (projs.length > 0) {
          if (typeof window !== 'undefined') window.localStorage.setItem('nova_studio_seeded', '1');
          setSavedProjects(projs);
          setProject(packMainTrack(projs[0]));
          setSelectedClipId(projs[0].clips[0]?.id || null);
        } else if (!seeded) {
          const starter = createStarterProject();
          await saveProjectToDB(starter);
          if (typeof window !== 'undefined') window.localStorage.setItem('nova_studio_seeded', '1');
          if (active) setSavedProjects([starter]);
        } else {
          setSavedProjects([]);
          setProject(createBlankProject('Untitled Video', '16:9'));
          setSelectedClipId(null);
        }
      } catch {
        // IndexedDB optional in restricted contexts
      } finally {
        if (active) {
          hasHydratedRef.current = true;
        }
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  // Automatic debounced autosave whenever structural project state changes
  useEffect(() => {
    if (!hasHydratedRef.current) return;
    if (project.updatedAt === lastSavedStampRef.current) return;
    setSaveLabel('Saving...');
    const timer = window.setTimeout(async () => {
      try {
        await saveProjectToDB(project);
        lastSavedStampRef.current = project.updatedAt;
        const list = await listProjectsFromDB();
        setSavedProjects(list);
        setSaveLabel('Saved');
      } catch {
        setSaveLabel('Save');
      }
    }, 600);
    return () => window.clearTimeout(timer);
  }, [project]);

  // Flush pending autosave when user hides tab or closes page
  useEffect(() => {
    const flushSave = () => {
      if (!hasHydratedRef.current) return;
      if (projectRef.current.updatedAt === lastSavedStampRef.current) return;
      void saveProjectToDB(projectRef.current).catch(() => {});
      lastSavedStampRef.current = projectRef.current.updatedAt;
    };
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') flushSave();
    };
    window.addEventListener('beforeunload', flushSave);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.removeEventListener('beforeunload', flushSave);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, []);

  const commitProjectChange = useCallback(
    (updater: (prev: ProjectState) => ProjectState, pushHistory = true) => {
      setProject((prev) => {
        if (pushHistory) {
          setUndoStack((st) => [...st.slice(-39), prev]);
          setRedoStack([]);
        }
        return { ...packMainTrack(updater(prev)), updatedAt: Date.now() };
      });
    },
    []
  );

  const handleUndo = useCallback(() => {
    setUndoStack((prevUndo) => {
      if (prevUndo.length === 0) return prevUndo;
      const previous = prevUndo[prevUndo.length - 1];
      setProject((curr) => {
        setRedoStack((r) => [...r, curr]);
        return previous;
      });
      return prevUndo.slice(0, -1);
    });
  }, []);

  const handleRedo = useCallback(() => {
    setRedoStack((prevRedo) => {
      if (prevRedo.length === 0) return prevRedo;
      const next = prevRedo[prevRedo.length - 1];
      setProject((curr) => {
        setUndoStack((u) => [...u, curr]);
        return next;
      });
      return prevRedo.slice(0, -1);
    });
  }, []);

  const handleSaveProject = useCallback(async () => {
    try {
      setSaveLabel('Saving...');
      await saveProjectToDB(project);
      lastSavedStampRef.current = project.updatedAt;
      const list = await listProjectsFromDB();
      setSavedProjects(list);
      setSaveLabel('Saved');
    } catch {
      setSaveLabel('Save');
    }
  }, [project]);

  // Playback Loop
  const playStartRef = useRef<{ wallMs: number; timelineSec: number }>({
    wallMs: 0,
    timelineSec: 0,
  });

  const stopPlayback = useCallback(() => {
    setIsPlaying(false);
    audioEngine.stopAll();
  }, []);

  const startPlayback = useCallback(
    (fromTime?: number) => {
      const startT = fromTime !== undefined ? fromTime : playheadTime >= totalDuration ? 0 : playheadTime;
      if (totalDuration <= 0.01) return;
      setPlayheadTime(startT);
      playStartRef.current = { wallMs: performance.now(), timelineSec: startT };
      audioEngine.startPlaybackAt(
        startT,
        project.clips,
        project.tracks,
        masterMuted,
        masterVolume
      );
      setIsPlaying(true);
    },
    [playheadTime, totalDuration, project.clips, project.tracks, masterMuted, masterVolume]
  );

  const togglePlay = useCallback(() => {
    if (isPlaying) {
      stopPlayback();
    } else {
      startPlayback();
    }
  }, [isPlaying, stopPlayback, startPlayback]);

  useEffect(() => {
    if (!isPlaying) return;
    let rafId = 0;

    const tick = () => {
      const elapsed = (performance.now() - playStartRef.current.wallMs) / 1000;
      const nextT = playStartRef.current.timelineSec + elapsed;
      if (nextT >= totalDuration) {
        if (isLooping && totalDuration > 0.1) {
          playStartRef.current = { wallMs: performance.now(), timelineSec: 0 };
          setPlayheadTime(0);
          audioEngine.startPlaybackAt(
            0,
            project.clips,
            project.tracks,
            masterMuted,
            masterVolume
          );
        } else {
          setPlayheadTime(totalDuration);
          stopPlayback();
          return;
        }
      } else {
        setPlayheadTime(nextT);
      }
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [isPlaying, totalDuration, isLooping, project.clips, project.tracks, masterMuted, masterVolume, stopPlayback]);

  // Preload decoded Web Audio tracks for imported video clips so timeline playback is glitch-free
  useEffect(() => {
    let active = true;
    const seenAssets = new Set<string>();
    for (const clip of project.clips) {
      if (clip.kind !== 'video' || !clip.assetId || seenAssets.has(clip.assetId)) continue;
      seenAssets.add(clip.assetId);
      const asset = assetsMap.get(clip.assetId);
      if (!asset?.url) continue;
      if (audioEngine.getVideoAudioBuffer(asset.id)) continue;

      void audioEngine.preloadVideoAudio(asset.id, asset.url, () => {
        if (!active || !isPlayingRef.current) return;
        const latest = projectRef.current;
        audioEngine.startPlaybackAt(
          playheadTimeRef.current,
          latest.clips,
          latest.tracks,
          masterMuted,
          masterVolume
        );
      });
    }
    return () => {
      active = false;
    };
  }, [project.clips, assetsMap, masterMuted, masterVolume]);

  // Keep Web Audio in sync when mute, volume, or structural clip edits happen mid-playback
  useEffect(() => {
    if (!isPlayingRef.current) return;
    if (performance.now() - playStartRef.current.wallMs < 50) return;
    audioEngine.startPlaybackAt(
      playheadTimeRef.current,
      project.clips,
      project.tracks,
      masterMuted,
      masterVolume
    );
  }, [project.clips, project.tracks, masterMuted, masterVolume]);

  const handleSeek = useCallback(
    (time: number) => {
      const clamped = Math.max(0, Math.min(totalDuration, time));
      setPlayheadTime(clamped);
      if (isPlaying) {
        playStartRef.current = { wallMs: performance.now(), timelineSec: clamped };
        audioEngine.startPlaybackAt(
          clamped,
          project.clips,
          project.tracks,
          masterMuted,
          masterVolume
        );
      }
    },
    [totalDuration, isPlaying, project.clips, project.tracks, masterMuted, masterVolume]
  );

  const handleStepFrame = useCallback(
    (delta: number) => {
      stopPlayback();
      const step = 1 / (project.fps || 30);
      setPlayheadTime((t) => Math.max(0, Math.min(totalDuration, t + delta * step)));
    },
    [stopPlayback, project.fps, totalDuration]
  );

  // Import local files
  const handleImportFiles = useCallback(async (files: FileList | File[]) => {
    const fileList = Array.from(files);
    if (fileList.length === 0) return;
    setIsImportingMedia(true);
    setAiStatusMessage((prev) => (prev?.type === 'error' ? null : prev));
    try {
      const imported: MediaAsset[] = [];
      for (const file of fileList) {
        try {
          const { asset, blob } = await loadLocalMediaFile(file);
          imported.push(asset);
          void saveMediaBlobToDB({
            id: asset.id,
            name: file.name,
            type: file.type,
            blob,
          }).catch(() => {});
        } catch (err) {
          setAiStatusMessage({
            type: 'error',
            text: err instanceof Error ? err.message : `Could not import ${file.name}.`,
          });
        }
      }
      if (imported.length > 0) {
        setAssets((prev) => [...imported, ...prev]);
      }
    } finally {
      setIsImportingMedia(false);
    }
  }, []);

  const handleImportFonts = useCallback(
    async (files: FileList | File[]) => {
      const existing = customFonts.map((f) => f.family);
      const added: CustomFontRecord[] = [];
      let hadError = false;
      for (const file of Array.from(files)) {
        try {
          const rec = await readFontFileToRecord(file, [
            ...existing,
            ...added.map((a) => a.family),
          ]);
          await saveCustomFontToDB(rec).catch(() => {});
          added.push(rec);
        } catch (err) {
          hadError = true;
          setAiStatusMessage({
            type: 'error',
            text: err instanceof Error ? err.message : `Could not import font ${file.name}.`,
          });
        }
      }
      if (added.length > 0) {
        setCustomFonts((prev) => [...added, ...prev]);
        if (!hadError) {
          setAiStatusMessage({
            type: 'info',
            text: `Imported font: ${added.map((a) => a.family).join(', ')}`,
          });
        }
        // Automatically apply newly imported font if a text clip is currently selected
        if (selectedClip && selectedClip.kind === 'text') {
          commitProjectChange((prev) => ({
            ...prev,
            clips: prev.clips.map((c) =>
              c.id === selectedClip.id && c.text
                ? { ...c, text: { ...c.text, fontFamily: added[0].family } }
                : c
            ),
          }));
        }
      }
    },
    [customFonts, selectedClip, commitProjectChange]
  );

  const handleDeleteCustomFont = useCallback(async (fontId: string) => {
    unloadCustomFontFace(fontId);
    await deleteCustomFontFromDB(fontId).catch(() => {});
    setCustomFonts((prev) => prev.filter((f) => f.id !== fontId));
  }, []);

  const handleSaveCustomTextFormat = useCallback(async (name: string, style: TextStyle) => {
    const cleanName = name.trim() || 'Custom Format';
    const { content, ...formatStyle } = style;
    const record: CustomTextFormatRecord = {
      id: uid('tfmt'),
      name: cleanName,
      style: { ...formatStyle },
      sampleText: content.trim().slice(0, 60) || undefined,
      createdAt: Date.now(),
    };
    await saveCustomTextFormatToDB(record).catch(() => {});
    setCustomTextFormats((prev) => [record, ...prev]);
  }, []);

  const handleDeleteCustomTextFormat = useCallback(async (formatId: string) => {
    await deleteCustomTextFormatFromDB(formatId).catch(() => {});
    setCustomTextFormats((prev) => prev.filter((f) => f.id !== formatId));
  }, []);

  const handleImportRecordedAudio = useCallback(
    async (blob: Blob, name: string) => {
      try {
        const file = new File([blob], `${name}.webm`, { type: blob.type || 'audio/webm' });
        const { asset } = await loadLocalMediaFile(file);
        asset.name = name;
        await saveMediaBlobToDB({
          id: asset.id,
          name: file.name,
          type: file.type,
          blob,
        });
        setAssets((prev) => [asset, ...prev]);

        // Automatically insert at playhead onto Audio track
        const audioTrack = project.tracks.find((t) => t.type === 'audio');
        if (audioTrack) {
          const newClip: TimelineClip = {
            id: uid('clip'),
            trackId: audioTrack.id,
            assetId: asset.id,
            kind: 'audio',
            name: asset.name,
            startTime: Number(playheadTime.toFixed(2)),
            duration: Math.max(MIN_CLIP_DUR, Number(asset.duration.toFixed(2))),
            sourceOffset: 0,
            sourceDuration: asset.duration,
            speed: 1,
            volume: 100,
            fadeIn: 0.1,
            fadeOut: 0.2,
            muted: false,
            transform: createDefaultTransform(),
            color: createDefaultColor(),
            chromaKey: createDefaultChromaKey(),
            inAnimation: 'none',
            outAnimation: 'none',
            inAnimDuration: 0,
            outAnimDuration: 0,
            transitionIn: { type: 'none', duration: 0.5 },
          };
          commitProjectChange((prev) => ({ ...prev, clips: [...prev.clips, newClip] }));
          setSelectedClipId(newClip.id);
        }
      } catch (err) {
        setAiStatusMessage({
          type: 'error',
          text: err instanceof Error ? err.message : 'Could not import voiceover recording.',
        });
      }
    },
    [project.tracks, playheadTime, commitProjectChange]
  );

  // Add Media Clip
  const handleAddMediaClip = useCallback(
    (
      asset: MediaAsset,
      targetTrackType?: 'video' | 'overlay' | 'audio',
      explicitTrackId?: string,
      explicitTime?: number
    ) => {
      const resolvedType: TrackType =
        targetTrackType || (asset.kind === 'audio' ? 'audio' : 'video');
      const curPlayhead = playheadTimeRef.current;
      const newClipId = uid('clip');
      let placedWindow: { startTime: number; duration: number } | null = null;

      commitProjectChange((prev) => {
        let nextTracks = prev.tracks;
        let track = explicitTrackId
          ? prev.tracks.find((t) => t.id === explicitTrackId)
          : prev.tracks.find((t) => t.type === resolvedType);

        if (!track) {
          const fallbackId = uid('track');
          track = {
            id: fallbackId,
            name:
              resolvedType === 'audio'
                ? 'A1 · Audio'
                : resolvedType === 'overlay'
                  ? 'V2 · Overlay (PiP)'
                  : 'V1 · Main',
            type: resolvedType,
            muted: false,
            hidden: false,
            locked: false,
          };
          nextTracks =
            resolvedType === 'video' ? [track, ...prev.tracks] : [...prev.tracks, track];
        }

        let insertTime = explicitTime !== undefined ? Math.max(0, explicitTime) : curPlayhead;
        if (explicitTime === undefined && resolvedType === 'video') {
          const mainClips = prev.clips.filter((c) => c.trackId === track.id);
          insertTime = mainClips.reduce((acc, c) => Math.max(acc, c.startTime + c.duration), 0);
        }

        const newClip: TimelineClip = {
          id: newClipId,
          trackId: track.id,
          assetId: asset.id,
          kind: asset.kind,
          name: asset.name,
          startTime: Number(insertTime.toFixed(2)),
          duration: Math.max(MIN_CLIP_DUR, Number(asset.duration.toFixed(2))),
          sourceOffset: 0,
          sourceDuration: asset.duration,
          speed: 1,
          volume: 100,
          fadeIn: asset.kind === 'audio' ? 0.4 : 0,
          fadeOut: asset.kind === 'audio' ? 0.6 : 0,
          muted: false,
          transform:
            resolvedType === 'overlay'
              ? { ...createDefaultTransform(), scale: 0.72, x: 0.35, y: 0.25 }
              : createDefaultTransform(),
          color: createDefaultColor(),
          chromaKey: createDefaultChromaKey(),
          inAnimation: resolvedType === 'overlay' ? 'fade' : 'none',
          outAnimation: resolvedType === 'overlay' ? 'fade' : 'none',
          inAnimDuration: 0.35,
          outAnimDuration: 0.35,
          transitionIn: { type: 'none', duration: 0.6 },
        };

        const updatedState =
          resolvedType === 'video'
            ? applyMagneticInsertOnVideoTrack(
                { ...prev, tracks: nextTracks },
                newClip,
                explicitTime
              )
            : {
                ...prev,
                tracks: nextTracks,
                clips: [...prev.clips, newClip],
              };

        const placed = updatedState.clips.find((c) => c.id === newClipId);
        if (placed) {
          placedWindow = { startTime: placed.startTime, duration: placed.duration };
        }
        return updatedState;
      });

      setSelectedClipId(newClipId);
      if (placedWindow) {
        const w = placedWindow as { startTime: number; duration: number };
        if (
          resolvedType === 'video' ||
          curPlayhead < w.startTime - 0.02 ||
          curPlayhead >= w.startTime + w.duration
        ) {
          setPlayheadTime(w.startTime);
        }
      }
    },
    [commitProjectChange]
  );

  const handleAddTextClip = useCallback(
    (preset: { label: string; style: TextStyle; x?: number; y?: number }) => {
      const track = project.tracks.find((t) => t.type === 'text');
      if (!track) return;
      const newClip: TimelineClip = {
        id: uid('clip'),
        trackId: track.id,
        kind: 'text',
        name: preset.label,
        startTime: Number(playheadTime.toFixed(2)),
        duration: 4,
        sourceOffset: 0,
        sourceDuration: 10,
        speed: 1,
        volume: 100,
        fadeIn: 0,
        fadeOut: 0,
        muted: false,
        transform: {
          ...createDefaultTransform(),
          x: preset.x ?? 0,
          y: preset.y ?? 0,
        },
        color: createDefaultColor(),
        chromaKey: createDefaultChromaKey(),
        text: { ...preset.style },
        inAnimation: 'fade',
        outAnimation: 'fade',
        inAnimDuration: 0.4,
        outAnimDuration: 0.4,
        transitionIn: { type: 'none', duration: 0.5 },
      };

      commitProjectChange((prev) => ({ ...prev, clips: [...prev.clips, newClip] }));
      setSelectedClipId(newClip.id);
    },
    [project.tracks, playheadTime, commitProjectChange]
  );

  const handleAddStickerClip = useCallback(
    (preset: {
      shape: StickerShape;
      label: string;
      primaryColor: string;
      secondaryColor: string;
      textLabel?: string;
    }) => {
      const track = project.tracks.find((t) => t.type === 'overlay');
      if (!track) return;
      const newClip: TimelineClip = {
        id: uid('clip'),
        trackId: track.id,
        kind: 'sticker',
        name: preset.label,
        startTime: Number(playheadTime.toFixed(2)),
        duration: 4,
        sourceOffset: 0,
        sourceDuration: 10,
        speed: 1,
        volume: 100,
        fadeIn: 0,
        fadeOut: 0,
        muted: false,
        transform: createDefaultTransform(),
        color: createDefaultColor(),
        chromaKey: createDefaultChromaKey(),
        sticker: {
          shape: preset.shape,
          primaryColor: preset.primaryColor,
          secondaryColor: preset.secondaryColor,
          label: preset.textLabel,
        },
        inAnimation: 'pop',
        outAnimation: 'fade',
        inAnimDuration: 0.35,
        outAnimDuration: 0.35,
        transitionIn: { type: 'none', duration: 0.5 },
      };

      commitProjectChange((prev) => ({ ...prev, clips: [...prev.clips, newClip] }));
      setSelectedClipId(newClip.id);
    },
    [project.tracks, playheadTime, commitProjectChange]
  );

  // Add Blank Custom Text directly (no preset needed)
  const handleAddBlankText = useCallback(() => {
    const track = project.tracks.find((t) => t.type === 'text');
    if (!track) return;
    const newClip: TimelineClip = {
      id: uid('clip'),
      trackId: track.id,
      kind: 'text',
      name: BLANK_TEXT_PRESET.label,
      startTime: Number(playheadTime.toFixed(2)),
      duration: 4,
      sourceOffset: 0,
      sourceDuration: 10,
      speed: 1,
      volume: 100,
      fadeIn: 0,
      fadeOut: 0,
      muted: false,
      transform: createDefaultTransform(),
      color: createDefaultColor(),
      chromaKey: createDefaultChromaKey(),
      text: { ...BLANK_TEXT_PRESET.style },
      inAnimation: 'fade',
      outAnimation: 'fade',
      inAnimDuration: 0.4,
      outAnimDuration: 0.4,
      transitionIn: { type: 'none', duration: 0.5 },
    };
    commitProjectChange((prev) => ({ ...prev, clips: [...prev.clips, newClip] }));
    setSelectedClipId(newClip.id);
    setAutoFocusTextToken((t) => t + 1);
    if (window.innerWidth < 1024) {
      setMobilePanel('inspector');
    }
  }, [project.tracks, playheadTime, commitProjectChange]);

  // Add Effect Layer Timeline Clip (both full-frame and movable region modes)
  const handleAddEffectLayerClip = useCallback(
    (effectType: VideoEffectType = 'blur', fullFrame = true) => {
      const fxMeta = EFFECT_PRESETS.find((f) => f.type === effectType);
      const label = fxMeta ? `FX: ${fxMeta.label}` : `FX: ${effectType}`;
      const newClipId = uid('clip');
      const existingFxTrack = projectRef.current.tracks.find((t) => t.type === 'effect');
      const fxTrackId = existingFxTrack ? existingFxTrack.id : uid('track');

      commitProjectChange((prev) => {
        let nextTracks = prev.tracks;
        let fxTrack = prev.tracks.find((t) => t.type === 'effect');
        if (!fxTrack) {
          fxTrack = {
            id: fxTrackId,
            name: 'FX1 · Effects',
            type: 'effect',
            muted: false,
            hidden: false,
            locked: false,
          };
          const textIdx = prev.tracks.findIndex((t) => t.type === 'text');
          if (textIdx >= 0) {
            nextTracks = [
              ...prev.tracks.slice(0, textIdx + 1),
              fxTrack,
              ...prev.tracks.slice(textIdx + 1),
            ];
          } else {
            nextTracks = [fxTrack, ...prev.tracks];
          }
        }
        const newClip: TimelineClip = {
          id: newClipId,
          trackId: fxTrack.id,
          kind: 'effect',
          name: label,
          startTime: Number(playheadTime.toFixed(2)),
          duration: 4,
          sourceOffset: 0,
          sourceDuration: 60,
          speed: 1,
          volume: 100,
          fadeIn: 0,
          fadeOut: 0,
          muted: false,
          transform: createDefaultTransform(),
          color: createDefaultColor(),
          chromaKey: createDefaultChromaKey(),
          effectLayer: {
            ...createDefaultEffectLayer(effectType),
            fullFrame,
          },
          inAnimation: 'fade',
          outAnimation: 'fade',
          inAnimDuration: 0.3,
          outAnimDuration: 0.3,
          transitionIn: { type: 'none', duration: 0.5 },
        };
        return {
          ...prev,
          tracks: nextTracks,
          clips: [...prev.clips, newClip],
        };
      });
      setSelectedClipId(newClipId);
    },
    [playheadTime, commitProjectChange]
  );

  // Direct Multi-Media Import Straight to Timeline (skips manual library drag step)
  const handleDirectImportToTimeline = useCallback(
    async (
      files: FileList | File[],
      target: 'auto' | 'video' | 'overlay' | 'audio' = 'auto',
      explicitTrackId?: string,
      explicitTime?: number
    ) => {
      const fileList = Array.from(files);
      if (fileList.length === 0) return;

      setIsImportingMedia(true);
      setAiStatusMessage((prev) => (prev?.type === 'error' ? null : prev));

      try {
        const importedAssets: MediaAsset[] = [];
        const errors: string[] = [];

        // Probe in small batches of 2 so multi-video imports stay responsive without spiking mobile memory
        const CONCURRENCY = 2;
        for (let i = 0; i < fileList.length; i += CONCURRENCY) {
          const batch = fileList.slice(i, i + CONCURRENCY);
          const settled = await Promise.allSettled(
            batch.map(async (file) => {
              const { asset, blob } = await loadLocalMediaFile(file);
              void saveMediaBlobToDB({
                id: asset.id,
                name: file.name,
                type: file.type,
                blob,
              }).catch(() => {});

              // If user explicitly targeted the Audio lane with a video file, extract its audio track cleanly
              if (target === 'audio' && asset.kind === 'video') {
                try {
                  const decoded = await audioEngine.decodeUrl(asset.id, asset.url);
                  const audioAsset: MediaAsset = {
                    id: uid('asset'),
                    name: `${asset.name} (Audio)`,
                    kind: 'audio',
                    url: asset.url,
                    duration: decoded.duration,
                    waveform: decoded.waveform,
                    genre: 'SFX',
                    mood: 'Crisp',
                    category: 'music',
                    mimeType: asset.mimeType,
                  };
                  return audioAsset;
                } catch {
                  throw new Error(`Video "${asset.name}" has no audio track to add to Audio.`);
                }
              }

              if (target === 'audio' && asset.kind !== 'audio') {
                throw new Error(`"${file.name}" is an image and cannot be added to an audio track.`);
              }

              return asset;
            })
          );

          for (let j = 0; j < settled.length; j++) {
            const res = settled[j];
            if (res.status === 'fulfilled') {
              importedAssets.push(res.value);
            } else {
              const err = res.reason;
              errors.push(
                err instanceof Error ? err.message : `Could not read "${batch[j].name}".`
              );
            }
          }
        }

        if (importedAssets.length === 0) {
          if (errors.length > 0) {
            setAiStatusMessage({ type: 'error', text: errors[0] });
          }
          return;
        }

        setAssets((prev) => [...importedAssets, ...prev]);

        const curPlayhead = playheadTimeRef.current;
        const createdIds: string[] = [];
        let firstPlacedWindow: { startTime: number; duration: number; isMainVideo: boolean } | null =
          null;

        commitProjectChange((prev) => {
          let nextTracks = [...prev.tracks];
          let mainTrack = nextTracks.find((t) => t.type === 'video');
          let overlayTrack = nextTracks.find((t) => t.type === 'overlay');
          let audioTrack = nextTracks.find((t) => t.type === 'audio');
          const explicitTrack = explicitTrackId
            ? nextTracks.find((t) => t.id === explicitTrackId)
            : undefined;

          if (explicitTrack?.type === 'video') mainTrack = explicitTrack;
          if (explicitTrack?.type === 'overlay') overlayTrack = explicitTrack;
          if (explicitTrack?.type === 'audio') audioTrack = explicitTrack;

          const ensureTrack = (type: 'video' | 'overlay' | 'audio') => {
            if (type === 'video') {
              if (!mainTrack) {
                mainTrack = {
                  id: uid('track'),
                  name: 'V1 · Main',
                  type: 'video',
                  muted: false,
                  hidden: false,
                  locked: false,
                };
                nextTracks = [mainTrack, ...nextTracks];
              }
              return mainTrack;
            }
            if (type === 'overlay') {
              if (!overlayTrack) {
                overlayTrack = {
                  id: uid('track'),
                  name: 'V2 · Overlay (PiP)',
                  type: 'overlay',
                  muted: false,
                  hidden: false,
                  locked: false,
                };
                nextTracks = [...nextTracks, overlayTrack];
              }
              return overlayTrack;
            }
            if (!audioTrack) {
              audioTrack = {
                id: uid('track'),
                name: 'A1 · Audio',
                type: 'audio',
                muted: false,
                hidden: false,
                locked: false,
              };
              nextTracks = [...nextTracks, audioTrack];
            }
            return audioTrack;
          };

          let workingState: ProjectState = { ...prev, tracks: nextTracks };
          let overlayCursor =
            explicitTime !== undefined ? Math.max(0, explicitTime) : curPlayhead;
          let audioCursor =
            explicitTime !== undefined ? Math.max(0, explicitTime) : curPlayhead;
          let videoDropCursor = explicitTime !== undefined ? Math.max(0, explicitTime) : undefined;

          for (const asset of importedAssets) {
            const resolvedType: 'video' | 'overlay' | 'audio' =
              asset.kind === 'audio'
                ? 'audio'
                : target === 'overlay' || explicitTrack?.type === 'overlay'
                  ? 'overlay'
                  : 'video';

            const destTrack = ensureTrack(resolvedType);
            workingState = { ...workingState, tracks: nextTracks };

            const dur = Math.max(MIN_CLIP_DUR, Number(asset.duration.toFixed(2)));
            const id = uid('clip');
            createdIds.push(id);

            if (destTrack.type === 'video') {
              const newClip: TimelineClip = {
                id,
                trackId: destTrack.id,
                assetId: asset.id,
                kind: asset.kind,
                name: asset.name,
                startTime: 0,
                duration: dur,
                sourceOffset: 0,
                sourceDuration: asset.duration,
                speed: 1,
                volume: 100,
                fadeIn: 0,
                fadeOut: 0,
                muted: false,
                transform: createDefaultTransform(),
                color: createDefaultColor(),
                chromaKey: createDefaultChromaKey(),
                inAnimation: 'none',
                outAnimation: 'none',
                inAnimDuration: 0.35,
                outAnimDuration: 0.35,
                transitionIn: { type: 'none', duration: 0.6 },
              };
              workingState = applyMagneticInsertOnVideoTrack(
                workingState,
                newClip,
                videoDropCursor
              );
              const inserted = workingState.clips.find((c) => c.id === id);
              if (inserted && videoDropCursor !== undefined) {
                videoDropCursor = inserted.startTime + inserted.duration;
              }
            } else {
              const startAt = destTrack.type === 'overlay' ? overlayCursor : audioCursor;
              const newClip: TimelineClip = {
                id,
                trackId: destTrack.id,
                assetId: asset.id,
                kind: asset.kind,
                name: asset.name,
                startTime: Number(startAt.toFixed(2)),
                duration: dur,
                sourceOffset: 0,
                sourceDuration: asset.duration,
                speed: 1,
                volume: 100,
                fadeIn: asset.kind === 'audio' ? 0.2 : 0,
                fadeOut: asset.kind === 'audio' ? 0.35 : 0,
                muted: false,
                transform:
                  destTrack.type === 'overlay'
                    ? { ...createDefaultTransform(), scale: 0.72, x: 0.25, y: 0.2 }
                    : createDefaultTransform(),
                color: createDefaultColor(),
                chromaKey: createDefaultChromaKey(),
                inAnimation: destTrack.type === 'overlay' ? 'fade' : 'none',
                outAnimation: destTrack.type === 'overlay' ? 'fade' : 'none',
                inAnimDuration: 0.35,
                outAnimDuration: 0.35,
                transitionIn: { type: 'none', duration: 0.6 },
              };
              workingState = {
                ...workingState,
                clips: [...workingState.clips, newClip],
              };
              if (destTrack.type === 'overlay') overlayCursor += dur;
              else audioCursor += dur;
            }
          }

          if (createdIds.length === 0) return prev;
          const packed = packMainTrack(workingState);
          const firstClip = packed.clips.find((c) => c.id === createdIds[0]);
          if (firstClip) {
            const firstTrack = packed.tracks.find((t) => t.id === firstClip.trackId);
            firstPlacedWindow = {
              startTime: firstClip.startTime,
              duration: firstClip.duration,
              isMainVideo: firstTrack?.type === 'video',
            };
          }
          return packed;
        });

        if (createdIds.length > 0) {
          setSelectedClipId(createdIds[createdIds.length - 1]);
          if (firstPlacedWindow) {
            const w = firstPlacedWindow as {
              startTime: number;
              duration: number;
              isMainVideo: boolean;
            };
            if (
              w.isMainVideo ||
              curPlayhead < w.startTime - 0.02 ||
              curPlayhead >= w.startTime + w.duration
            ) {
              setPlayheadTime(w.startTime);
            }
          }
          if (errors.length > 0) {
            setAiStatusMessage({
              type: 'error',
              text: `Imported ${createdIds.length} clip(s), skipped ${errors.length}: ${errors[0]}`,
            });
          } else {
            setAiStatusMessage({
              type: 'info',
              text:
                createdIds.length === 1
                  ? `Added "${importedAssets[0].name}" to timeline.`
                  : `Added ${createdIds.length} clips to timeline.`,
            });
          }
        }
      } finally {
        setIsImportingMedia(false);
      }
    },
    [commitProjectChange]
  );

  const handleUpdateClip = useCallback(
    (clipId: string, updater: (clip: TimelineClip) => TimelineClip, pushHistory = true) => {
      commitProjectChange(
        (prev) => applyMagneticClipUpdate(prev, clipId, updater),
        pushHistory
      );
    },
    [commitProjectChange]
  );

  const handleReplaceClipWithAsset = useCallback(
    (clipId: string, newAsset: MediaAsset) => {
      const target = projectRef.current.clips.find((c) => c.id === clipId);
      if (!target) return;

      if (target.kind === 'audio' && newAsset.kind !== 'audio') {
        setAiStatusMessage({
          type: 'error',
          text: 'Audio clips can only be replaced with an audio file.',
        });
        return;
      }
      if (target.kind !== 'audio' && newAsset.kind === 'audio') {
        setAiStatusMessage({
          type: 'error',
          text: 'Video or image clips can only be replaced with a video, photo, or color plate.',
        });
        return;
      }

      // Evict stale cached decoder/frame surfaces for this clip ID so the replacement renders immediately
      const oldVid = mediaCache.clipVideos?.get(clipId);
      if (oldVid) {
        try {
          oldVid.pause();
          oldVid.parentNode?.removeChild(oldVid);
        } catch {
          // ignore
        }
        mediaCache.clipVideos?.delete(clipId);
      }
      mediaCache.lastVideoFrames?.delete(clipId);
      mediaCache.wakingVideoClips?.delete(clipId);

      handleUpdateClip(clipId, (c) => {
        const spd = Math.max(0.25, c.speed || 1);
        const maxNewDur =
          newAsset.kind === 'video' || newAsset.kind === 'audio'
            ? Math.max(MIN_CLIP_DUR, Number((newAsset.duration / spd).toFixed(2)))
            : c.duration;
        const nextDur =
          newAsset.kind === 'image' || newAsset.kind === 'color'
            ? c.duration
            : Math.min(c.duration, maxNewDur);

        return {
          ...c,
          assetId: newAsset.id,
          kind: newAsset.kind,
          name: newAsset.name,
          sourceOffset: 0,
          sourceDuration: newAsset.duration,
          duration: Math.max(MIN_CLIP_DUR, nextDur),
          aiMask: undefined,
        };
      });

      setAiStatusMessage({
        type: 'info',
        text: `Replaced clip media with "${newAsset.name}".`,
      });
    },
    [mediaCache, handleUpdateClip]
  );

  const handleReplaceClipFromFiles = useCallback(
    async (clipId: string, files: FileList | File[]) => {
      const picked = Array.from(files);
      if (picked.length === 0) return;
      const target = projectRef.current.clips.find((c) => c.id === clipId);
      if (!target) return;

      setIsImportingMedia(true);
      try {
        const { asset, blob } = await loadLocalMediaFile(picked[0]);
        void saveMediaBlobToDB({
          id: asset.id,
          name: picked[0].name,
          type: picked[0].type,
          blob,
        }).catch(() => {});
        setAssets((prev) => [asset, ...prev]);
        handleReplaceClipWithAsset(clipId, asset);
      } catch (err) {
        setAiStatusMessage({
          type: 'error',
          text:
            err instanceof Error
              ? err.message
              : `Could not load replacement file ${picked[0].name}.`,
        });
      } finally {
        setIsImportingMedia(false);
      }
    },
    [handleReplaceClipWithAsset]
  );

  const handleReorderMainClip = useCallback(
    (clipId: string, targetIndex: number, pushHistory = false) => {
      commitProjectChange(
        (prev) => applyMagneticReorderMainClip(prev, clipId, targetIndex),
        pushHistory
      );
    },
    [commitProjectChange]
  );

  const handleSplitClip = useCallback(
    (targetId?: string) => {
      const clip =
        (targetId ? project.clips.find((c) => c.id === targetId) : selectedClip) ||
        project.clips.find(
          (c) =>
            playheadTime > c.startTime + MIN_CLIP_DUR &&
            playheadTime < c.startTime + c.duration - MIN_CLIP_DUR
        );
      if (!clip) return;
      if (
        playheadTime <= clip.startTime + MIN_CLIP_DUR ||
        playheadTime >= clip.startTime + clip.duration - MIN_CLIP_DUR
      ) {
        return;
      }

      const firstDur = Number((playheadTime - clip.startTime).toFixed(3));
      const secondDur = Number((clip.duration - firstDur).toFixed(3));

      const leftPart: TimelineClip = {
        ...clip,
        duration: firstDur,
        transform: {
          ...clip.transform,
          crop: clip.transform.crop ? { ...clip.transform.crop } : undefined,
          panZoom: clip.transform.panZoom ? { ...clip.transform.panZoom } : undefined,
        },
        effectLayer: clip.effectLayer ? { ...clip.effectLayer } : undefined,
        keyframes: clip.keyframes
          ? clip.keyframes.filter((k) => k.time <= firstDur + 0.001).map((k) => ({ ...k }))
          : undefined,
      };
      const rightPart: TimelineClip = {
        ...clip,
        id: uid('clip'),
        startTime: Number(playheadTime.toFixed(3)),
        duration: secondDur,
        sourceOffset: Number((clip.sourceOffset + firstDur * clip.speed).toFixed(3)),
        transform: {
          ...clip.transform,
          crop: clip.transform.crop ? { ...clip.transform.crop } : undefined,
          panZoom: clip.transform.panZoom ? { ...clip.transform.panZoom } : undefined,
        },
        effectLayer: clip.effectLayer ? { ...clip.effectLayer } : undefined,
        keyframes: clip.keyframes
          ? clip.keyframes
              .filter((k) => k.time >= firstDur - 0.001)
              .map((k) => ({ ...k, id: uid('kf'), time: Math.max(0, Number((k.time - firstDur).toFixed(3))) }))
          : undefined,
        transitionIn: { type: 'none', duration: 0.5 },
      };

      commitProjectChange((prev) => ({
        ...prev,
        clips: prev.clips.flatMap((c) => (c.id === clip.id ? [leftPart, rightPart] : [c])),
      }));
      setSelectedClipId(rightPart.id);
    },
    [project.clips, selectedClip, playheadTime, commitProjectChange]
  );

  const handleDuplicateClip = useCallback(
    (targetId?: string) => {
      const id = targetId || selectedClipId;
      const clip = project.clips.find((c) => c.id === id);
      if (!clip) return;
      const copy: TimelineClip = {
        ...clip,
        id: uid('clip'),
        name: `${clip.name} Copy`,
        startTime: Number((clip.startTime + clip.duration).toFixed(2)),
        transform: {
          ...clip.transform,
          crop: clip.transform.crop ? { ...clip.transform.crop } : undefined,
          panZoom: clip.transform.panZoom ? { ...clip.transform.panZoom } : undefined,
        },
        keyframes: clip.keyframes ? clip.keyframes.map((k) => ({ ...k, id: uid('kf') })) : undefined,
        color: { ...clip.color },
        chromaKey: { ...clip.chromaKey },
        text: clip.text ? { ...clip.text } : undefined,
        sticker: clip.sticker ? { ...clip.sticker } : undefined,
        effectLayer: clip.effectLayer ? { ...clip.effectLayer } : undefined,
        aiMask: clip.aiMask ? { ...clip.aiMask } : undefined,
        motionTrack: clip.motionTrack ? { ...clip.motionTrack } : undefined,
        transitionIn: { type: 'none', duration: 0.5 },
      };
      commitProjectChange((prev) => applyMagneticDuplicate(prev, clip, copy));
      setSelectedClipId(copy.id);
    },
    [selectedClipId, project.clips, commitProjectChange]
  );

  const handleDeleteClip = useCallback(
    (targetId?: string) => {
      const id = targetId || selectedClipId;
      if (!id) return;
      commitProjectChange((prev) => applyMagneticDelete(prev, id));
      if (selectedClipId === id) setSelectedClipId(null);
    },
    [selectedClipId, commitProjectChange]
  );

  const handleAddTrack = useCallback(
    (type: TrackType) => {
      const count = project.tracks.filter((t) => t.type === type).length + 1;
      const prefix = type === 'overlay' ? 'V' : type === 'effect' ? 'FX' : type === 'text' ? 'T' : 'A';
      const label = type === 'overlay' ? 'Overlay' : type === 'effect' ? 'Effects' : type === 'text' ? 'Text' : 'Audio';
      const newTrack = {
        id: uid('track'),
        name: `${prefix}${count + (type === 'overlay' ? 1 : 0)} · ${label}`,
        type,
        muted: false,
        hidden: false,
        locked: false,
      };
      commitProjectChange((prev) => {
        if (type === 'audio') {
          return { ...prev, tracks: [...prev.tracks, newTrack] };
        }
        return { ...prev, tracks: [newTrack, ...prev.tracks] };
      });
    },
    [project.tracks, commitProjectChange]
  );

  const handleToggleTrackProp = useCallback(
    (trackId: string, prop: 'muted' | 'hidden' | 'locked') => {
      commitProjectChange((prev) => ({
        ...prev,
        tracks: prev.tracks.map((t) => (t.id === trackId ? { ...t, [prop]: !t[prop] } : t)),
      }));
    },
    [commitProjectChange]
  );

  const handleApplyFilter = useCallback(
    (presetId: FilterPresetId) => {
      if (!selectedClip) return;
      const preset = FILTER_PRESETS.find((f) => f.id === presetId);
      if (!preset) return;
      handleUpdateClip(selectedClip.id, (c) => ({
        ...c,
        color: { preset: preset.id, ...preset.values },
      }));
    },
    [selectedClip, handleUpdateClip]
  );

  const handleApplyTransition = useCallback(
    (type: TransitionType) => {
      const mainTrackIds = new Set(
        project.tracks.filter((t) => t.type === 'video').map((t) => t.id)
      );
      let target = selectedClip && isMainTrackClip ? selectedClip : null;
      if (!target) {
        target =
          project.clips.find(
            (c) =>
              mainTrackIds.has(c.trackId) &&
              playheadTime >= c.startTime &&
              playheadTime < c.startTime + c.duration
          ) ||
          project.clips.find((c) => mainTrackIds.has(c.trackId)) ||
          null;
      }
      if (!target) return;
      setSelectedClipId(target.id);
      handleUpdateClip(target.id, (c) => ({
        ...c,
        transitionIn: { ...c.transitionIn, type },
      }));
    },
    [selectedClip, isMainTrackClip, project.tracks, project.clips, playheadTime, handleUpdateClip]
  );

  const handleToggleEffect = useCallback(
    (effectType: VideoEffectType) => {
      let target = selectedClip && selectedClip.kind !== 'audio' ? selectedClip : null;
      if (!target) {
        target =
          project.clips.find(
            (c) =>
              c.kind !== 'audio' &&
              playheadTime >= c.startTime &&
              playheadTime < c.startTime + c.duration
          ) ||
          project.clips.find((c) => c.kind !== 'audio') ||
          null;
      }
      if (!target) return;
      setSelectedClipId(target.id);
      handleUpdateClip(target.id, (c) => {
        const list = c.effects || [];
        const existing = list.find((fx) => fx.type === effectType);
        if (existing) {
          return {
            ...c,
            effects: list.filter((fx) => fx.type !== effectType),
          };
        }
        return {
          ...c,
          effects: [
            ...list,
            {
              id: uid('fx'),
              type: effectType,
              intensity: 75,
              speed: 1,
              enabled: true,
            },
          ],
        };
      });
    },
    [selectedClip, project.clips, playheadTime, handleUpdateClip]
  );

  // AI Feature 1: Automatic Background Removal
  const handleRunBackgroundRemoval = useCallback(
    async (clipId: string) => {
      const clip = project.clips.find((c) => c.id === clipId);
      if (!clip || !clip.assetId) return;
      const asset = assetsMap.get(clip.assetId);
      if (!asset) return;

      stopPlayback();
      setAiBusyTask('bg-remove');
      setAiStatusMessage(null);

      try {
        const localTime = Math.max(0, Math.min(clip.duration, playheadTime - clip.startTime));
        const mask = await runAIBackgroundRemoval(clip, asset, mediaCache, localTime);
        handleUpdateClip(clip.id, (c) => ({ ...c, aiMask: mask }));
        setAiStatusMessage({
          type: 'info',
          text: `Isolated "${mask.subjectLabel}". Adjust feather or expansion below.`,
        });
      } catch (err) {
        setAiStatusMessage({
          type: 'error',
          text: err instanceof Error ? err.message : 'Background removal failed.',
        });
      } finally {
        setAiBusyTask(null);
      }
    },
    [project.clips, assetsMap, playheadTime, mediaCache, stopPlayback, handleUpdateClip]
  );

  // AI Feature 2: AI Subtitles from Audio
  const handleRunGenerateSubtitles = useCallback(
    async (clipId: string) => {
      const clip = project.clips.find((c) => c.id === clipId);
      if (!clip || !clip.assetId) return;
      const asset = assetsMap.get(clip.assetId);
      if (!asset) return;

      stopPlayback();
      setAiBusyTask('subtitles');
      setAiStatusMessage(null);

      try {
        const { cues } = await runAISubtitlesFromClip(clip, asset);
        if (cues.length === 0) {
          setAiStatusMessage({
            type: 'info',
            text: 'No spoken dialogue detected in this clip. Try a voiceover or video with speech.',
          });
          return;
        }

        const textTrack = project.tracks.find((t) => t.type === 'text');
        if (!textTrack) return;

        const newClips: TimelineClip[] = cues.map((cue, idx) => ({
          id: uid('sub'),
          trackId: textTrack.id,
          kind: 'text',
          name: `Sub ${idx + 1}`,
          startTime: Number((clip.startTime + Math.max(0, cue.startSec)).toFixed(2)),
          duration: Math.max(MIN_CLIP_DUR, Number((cue.endSec - cue.startSec).toFixed(2))),
          sourceOffset: 0,
          sourceDuration: 10,
          speed: 1,
          volume: 100,
          fadeIn: 0,
          fadeOut: 0,
          muted: false,
          transform: { ...createDefaultTransform(), x: 0, y: 0.72 },
          color: createDefaultColor(),
          chromaKey: createDefaultChromaKey(),
          text: {
            content: cue.text,
            fontFamily: 'Plus Jakarta Sans',
            fontSize: 34,
            fontWeight: 600,
            color: '#ffffff',
            bgColor: '#0b0d11',
            bgOpacity: 0.78,
            strokeColor: '#000000',
            strokeWidth: 2,
            align: 'center',
            letterSpacing: 0,
          },
          inAnimation: 'fade',
          outAnimation: 'fade',
          inAnimDuration: 0.15,
          outAnimDuration: 0.15,
          transitionIn: { type: 'none', duration: 0.5 },
        }));

        commitProjectChange((prev) => ({
          ...prev,
          clips: [...prev.clips, ...newClips],
        }));

        setAiStatusMessage({
          type: 'info',
          text: `Generated ${newClips.length} timed subtitle clips on ${textTrack.name}.`,
        });
      } catch (err) {
        setAiStatusMessage({
          type: 'error',
          text: err instanceof Error ? err.message : 'Subtitle generation failed.',
        });
      } finally {
        setAiBusyTask(null);
      }
    },
    [project.clips, project.tracks, assetsMap, stopPlayback, commitProjectChange]
  );

  // AI Feature 3: Object Tracking
  const handleStartPickTrackTarget = useCallback(
    (clipId: string) => {
      stopPlayback();
      const clip = project.clips.find((c) => c.id === clipId);
      if (clip) {
        setPlayheadTime(clip.startTime);
      }
      setMobilePanel(null);
      setPickingTrackClipId((prev) => (prev === clipId ? null : clipId));
      setAiStatusMessage({
        type: 'info',
        text: 'Click directly on the object in the video preview to track it.',
      });
    },
    [project.clips, stopPlayback]
  );

  const handlePickTrackTarget = useCallback(
    async (normX: number, normY: number) => {
      const targetClipId = pickingTrackClipId;
      setPickingTrackClipId(null);
      if (!targetClipId) return;

      const clip = project.clips.find((c) => c.id === targetClipId);
      if (!clip) return;

      setAiBusyTask('track');
      setAiStatusMessage(null);

      try {
        const res = await runAIObjectTracking(
          project,
          assetsMap,
          mediaCache,
          clip,
          normX,
          normY,
          clip.name
        );

        handleUpdateClip(clip.id, (c) => ({
          ...c,
          motionTrack: {
            enabled: true,
            targetLabel: res.targetLabel,
            keyframes: res.keyframes,
          },
        }));

        setAiStatusMessage({
          type: 'info',
          text: `Tracked "${res.targetLabel}" across ${res.keyframes.length} keyframes.`,
        });
      } catch (err) {
        setAiStatusMessage({
          type: 'error',
          text: err instanceof Error ? err.message : 'Object tracking failed.',
        });
      } finally {
        setAiBusyTask(null);
      }
    },
    [pickingTrackClipId, project, assetsMap, mediaCache, handleUpdateClip]
  );

  // Keyboard Shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        activeView !== 'editor' ||
        showExportModal ||
        showProjectsModal ||
        showShortcutsModal ||
        showThemeModal
      ) {
        return;
      }
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }

      if (e.code === 'Space') {
        e.preventDefault();
        togglePlay();
      } else if (e.key.toLowerCase() === 's' && !e.metaKey && !e.ctrlKey) {
        e.preventDefault();
        handleSplitClip();
      } else if (e.key === 'Delete' || e.key === 'Backspace') {
        if (selectedClipId) {
          e.preventDefault();
          handleDeleteClip();
        }
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        handleStepFrame(-1);
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        handleStepFrame(1);
      } else if (e.key === 'Home') {
        e.preventDefault();
        handleSeek(0);
      } else if (e.key === 'End') {
        e.preventDefault();
        handleSeek(totalDuration);
      } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) handleRedo();
        else handleUndo();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    activeView,
    showExportModal,
    showProjectsModal,
    showShortcutsModal,
    showThemeModal,
    togglePlay,
    handleSplitClip,
    handleDeleteClip,
    selectedClipId,
    handleStepFrame,
    handleSeek,
    totalDuration,
    handleUndo,
    handleRedo,
  ]);

  const handleCreateNewVideo = useCallback(
    async (config: NewProjectConfig) => {
      stopPlayback();
      const blank = createBlankProject(
        config.name || `Video ${savedProjects.length + 1}`,
        config.aspectRatio,
        {
          fps: config.fps,
          backgroundColor: config.backgroundColor,
          mediaFitMode: config.mediaFitMode,
        }
      );
      const initialFiles = config.initialFiles;

      if (initialFiles && initialFiles.length > 0) {
        const imported: MediaAsset[] = [];
        let videoCursor = 0;
        let audioCursor = 0;
        const mainTrack = blank.tracks.find((t) => t.type === 'video');
        const audioTrack = blank.tracks.find((t) => t.type === 'audio');

        for (const file of Array.from(initialFiles)) {
          try {
            const { asset, blob } = await loadLocalMediaFile(file);
            imported.push(asset);
            void saveMediaBlobToDB({
              id: asset.id,
              name: file.name,
              type: file.type,
              blob,
            }).catch(() => {});

            if (asset.kind === 'audio' && audioTrack) {
              blank.clips.push({
                id: uid('clip'),
                trackId: audioTrack.id,
                assetId: asset.id,
                kind: 'audio',
                name: asset.name,
                startTime: Number(audioCursor.toFixed(2)),
                duration: Math.max(MIN_CLIP_DUR, Number(asset.duration.toFixed(2))),
                sourceOffset: 0,
                sourceDuration: asset.duration,
                speed: 1,
                volume: 100,
                fadeIn: 0.2,
                fadeOut: 0.4,
                muted: false,
                transform: createDefaultTransform(),
                color: createDefaultColor(),
                chromaKey: createDefaultChromaKey(),
                inAnimation: 'none',
                outAnimation: 'none',
                inAnimDuration: 0,
                outAnimDuration: 0,
                transitionIn: { type: 'none', duration: 0.5 },
              });
              audioCursor += asset.duration;
            } else if (mainTrack) {
              blank.clips.push({
                id: uid('clip'),
                trackId: mainTrack.id,
                assetId: asset.id,
                kind: asset.kind,
                name: asset.name,
                startTime: Number(videoCursor.toFixed(2)),
                duration: Math.max(MIN_CLIP_DUR, Number(asset.duration.toFixed(2))),
                sourceOffset: 0,
                sourceDuration: asset.duration,
                speed: 1,
                volume: 100,
                fadeIn: 0,
                fadeOut: 0,
                muted: false,
                transform: createDefaultTransform(),
                color: createDefaultColor(),
                chromaKey: createDefaultChromaKey(),
                inAnimation: 'none',
                outAnimation: 'none',
                inAnimDuration: 0.35,
                outAnimDuration: 0.35,
                transitionIn: { type: 'none', duration: 0.6 },
              });
              videoCursor += asset.duration;
            }
          } catch {
            // ignore unreadable file
          }
        }
        if (imported.length > 0) {
          setAssets((prev) => [...imported, ...prev]);
        }
      }

      const packedBlank = packMainTrack(blank);
      await saveProjectToDB(packedBlank).catch(() => {});
      lastSavedStampRef.current = packedBlank.updatedAt;
      const list = await listProjectsFromDB().catch(() => [packedBlank]);
      setSavedProjects(list);
      setProject(packedBlank);
      setPlayheadTime(0);
      setSelectedClipId(packedBlank.clips[0]?.id || null);
      setUndoStack([]);
      setRedoStack([]);
      setActiveView('editor');
    },
    [savedProjects.length, stopPlayback]
  );

  const handleOpenProjectInEditor = useCallback(
    (proj: ProjectState) => {
      stopPlayback();
      lastSavedStampRef.current = proj.updatedAt;
      setProject(packMainTrack(proj));
      setPlayheadTime(0);
      setSelectedClipId(proj.clips[0]?.id || null);
      setUndoStack([]);
      setRedoStack([]);
      setActiveView('editor');
    },
    [stopPlayback]
  );

  const handleDeleteProject = useCallback(
    async (id: string) => {
      if (typeof window !== 'undefined') {
        window.localStorage.setItem('nova_studio_seeded', '1');
      }
      await deleteProjectFromDB(id).catch(() => {});
      const list = await listProjectsFromDB().catch(() => []);
      setSavedProjects(list);
      if (project.id === id) {
        stopPlayback();
        const fallback = list[0] || createBlankProject('Untitled Video', project.aspectRatio);
        setProject(fallback);
        setPlayheadTime(0);
        setSelectedClipId(fallback.clips[0]?.id || null);
        setUndoStack([]);
        setRedoStack([]);
      }
    },
    [project.id, project.aspectRatio, stopPlayback]
  );

  const handleLoadStarterProject = useCallback(async () => {
    stopPlayback();
    const starter = { ...createStarterProject(), id: uid('proj'), name: 'Horizon Travel Reel' };
    await saveProjectToDB(starter).catch(() => {});
    lastSavedStampRef.current = starter.updatedAt;
    const list = await listProjectsFromDB().catch(() => [starter]);
    setSavedProjects(list);
    setProject(starter);
    setPlayheadTime(0);
    setSelectedClipId(starter.clips[0]?.id || null);
    setUndoStack([]);
    setRedoStack([]);
    setActiveView('editor');
  }, [stopPlayback]);

  if (activeView === 'home') {
    return (
      <>
        <HomeView
          projects={savedProjects}
          currentProject={project}
          exportedVideos={exportedVideos}
          assetsMap={assetsMap}
          onCreateNewVideo={(cfg) => void handleCreateNewVideo(cfg)}
          onOpenProject={handleOpenProjectInEditor}
          onDeleteProject={(id) => void handleDeleteProject(id)}
          onLoadStarterProject={() => void handleLoadStarterProject()}
          onOpenTheme={() => setShowThemeModal(true)}
          onDeleteExportedVideo={async (id) => {
            await deleteExportedVideoFromDB(id).catch(() => {});
            setExportedVideos((prev) => prev.filter((v) => v.id !== id));
          }}
          onGoToEditorToExport={() => {
            setActiveView('editor');
            setShowExportModal(true);
          }}
        />
        {showThemeModal && (
          <div className="nova-theme-root">
            <ThemeModal
              theme={theme}
              onChangeTheme={setTheme}
              onClose={() => setShowThemeModal(false)}
            />
          </div>
        )}
        <OfflineIndicator />
      </>
    );
  }

  const isWideMobileOrTablet = () =>
    typeof window !== 'undefined' && window.innerWidth >= 640;

  const handleSideDrawerAction = (tab: DrawerTab) => {
    if (isWideMobileOrTablet()) {
      const isLayerTab =
        tab === 'text' ||
        tab === 'filters' ||
        tab === 'stickers' ||
        tab === 'transitions' ||
        tab === 'effects';
      const currentlySame =
        sidePanelMode === 'media' &&
        (isLayerTab
          ? mobileDrawerTab === 'text' ||
            mobileDrawerTab === 'filters' ||
            mobileDrawerTab === 'stickers' ||
            mobileDrawerTab === 'transitions' ||
            mobileDrawerTab === 'effects'
          : mobileDrawerTab === tab);
      if (currentlySame) {
        setSidePanelMode('none');
      } else {
        setMobileDrawerTab(tab);
        setSidePanelMode('media');
      }
      return;
    }

    if (mobilePanel === 'drawer' && mobileDrawerTab === tab) {
      setMobilePanel(null);
    } else {
      setMobileDrawerTab(tab);
      setMobilePanel('drawer');
    }
  };

  const handleSideInspectorAction = () => {
    if (isWideMobileOrTablet()) {
      setSidePanelMode((prev) => (prev === 'inspector' ? 'none' : 'inspector'));
      return;
    }
    setMobilePanel((prev) => (prev === 'inspector' ? null : 'inspector'));
  };

  const activeSideAction: SideActionId = (() => {
    if (sidePanelMode === 'inspector') return 'inspector';
    if (sidePanelMode === 'media') {
      if (mobileDrawerTab === 'media') return 'media';
      if (mobileDrawerTab === 'audio') return 'audio';
      return 'layers';
    }
    return null;
  })();

  const activePortraitDock: PortraitDockAction = (() => {
    if (mobilePanel === 'inspector') return 'inspector';
    if (mobilePanel === 'drawer') {
      if (mobileDrawerTab === 'media') return 'media';
      if (mobileDrawerTab === 'effects') return 'effects';
      return 'layers';
    }
    return null;
  })();

  const handleCaptureThumbnail = () => {
    const canvas = document.querySelector<HTMLCanvasElement>('canvas[data-program-monitor="true"]');
    if (!canvas) return;
    canvas.toBlob(async (blob) => {
      if (!blob) return;
      const safeName = (project.name || 'nova-frame').replace(/[^\w-]+/g, '_');
      const fileName = `${safeName}_thumb_${Date.now()}.png`;
      try {
        const file = new File([blob], fileName, { type: 'image/png' });
        const { asset, blob: savedBlob } = await loadLocalMediaFile(file);
        setAssets((prev) => [asset, ...prev]);
        await saveMediaBlobToDB({
          id: asset.id,
          name: fileName,
          type: 'image/png',
          blob: savedBlob,
        });
      } catch {
        // still allow direct download below
      }
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${safeName}_thumbnail.png`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      setThumbnailSaved(true);
      window.setTimeout(() => setThumbnailSaved(false), 1800);
    }, 'image/png');
  };

  const handleToggleMonitorFullscreen = () => {
    const canvas = document.querySelector<HTMLCanvasElement>('canvas[data-program-monitor="true"]');
    const stage = canvas?.closest('section') || document.documentElement;
    if (!document.fullscreenElement) {
      void stage.requestFullscreen?.().catch(() => {});
    } else {
      void document.exitFullscreen?.().catch(() => {});
    }
  };

  const openQuickImport = (target: 'auto' | 'video' | 'overlay' | 'audio') => {
    quickImportTargetRef.current = target;
    if (quickImportRef.current) {
      const acceptVal =
        target === 'audio'
          ? AUDIO_MEDIA_FILE_INPUT_ACCEPT
          : target === 'video' || target === 'overlay'
            ? VISUAL_MEDIA_FILE_INPUT_ACCEPT
            : MEDIA_FILE_INPUT_ACCEPT;
      if (acceptVal) {
        quickImportRef.current.accept = acceptVal;
      } else {
        quickImportRef.current.removeAttribute('accept');
      }
      quickImportRef.current.click();
    }
  };

  return (
    <div className="nova-theme-root fixed inset-0 sm:static sm:inset-auto sm:h-[100dvh] w-full max-w-full overflow-hidden flex flex-col bg-[#0B0D11] text-[#F1F3F7]">
      {/* Hidden QuickWheel Direct Multi-Media Importer */}
      <input
        ref={quickImportRef}
        type="file"
        multiple
        accept={MEDIA_FILE_INPUT_ACCEPT}
        className="hidden"
        onChange={(e) => {
          const picked = e.target.files ? Array.from(e.target.files) : [];
          e.target.value = '';
          if (picked.length > 0) {
            void handleDirectImportToTimeline(picked, quickImportTargetRef.current);
          }
        }}
      />

      <TopBar
        aspectRatio={project.aspectRatio}
        canUndo={undoStack.length > 0}
        canRedo={redoStack.length > 0}
        saveLabel={saveLabel}
        onUndo={handleUndo}
        onRedo={handleRedo}
        onSaveProject={handleSaveProject}
        onOpenHome={() => {
          stopPlayback();
          const snap = { ...project, updatedAt: Date.now() };
          lastSavedStampRef.current = snap.updatedAt;
          setSavedProjects((prev) => [snap, ...prev.filter((p) => p.id !== snap.id)]);
          saveProjectToDB(snap)
            .then(() => listProjectsFromDB())
            .then((list) => setSavedProjects(list))
            .catch(() => {});
          setActiveView('home');
        }}
        onOpenProjects={async () => {
          try {
            const list = await listProjectsFromDB();
            setSavedProjects(list);
          } catch {
            // ignore
          }
          setShowProjectsModal(true);
        }}
        onChangeAspectRatio={(ratio: AspectRatio) =>
          commitProjectChange((p) => ({ ...p, aspectRatio: ratio }))
        }
        onOpenShortcuts={() => setShowShortcutsModal(true)}
        onOpenTheme={() => setShowThemeModal(true)}
        onQuickSaveVideo={() => {
          stopPlayback();
          setExportAutoStart(true);
          setShowExportModal(true);
        }}
        onOpenExport={() => {
          stopPlayback();
          setExportAutoStart(false);
          setShowExportModal(true);
        }}
      />

      {/* Upper Studio Workspace:
          - Portrait Android (<sm): Tight aspect-ratio preview with zero wasted vertical space
          - Tablet, Landscape Phone & Desktop (sm+): LeftToolRail + Huge Center Preview + Circular Wheel on Right */}
      <main className="w-full max-w-full min-w-0 flex-none sm:flex-1 min-h-0 flex flex-col sm:flex-row overflow-hidden relative">
        <LeftToolRail
          canUndo={undoStack.length > 0}
          canRedo={redoStack.length > 0}
          settingsActive={sidePanelMode === 'inspector'}
          onBackHome={() => {
            stopPlayback();
            const snap = { ...project, updatedAt: Date.now() };
            lastSavedStampRef.current = snap.updatedAt;
            setSavedProjects((prev) => [snap, ...prev.filter((p) => p.id !== snap.id)]);
            saveProjectToDB(snap)
              .then(() => listProjectsFromDB())
              .then((list) => setSavedProjects(list))
              .catch(() => {});
            setActiveView('home');
          }}
          onUndo={handleUndo}
          onRedo={handleRedo}
          onToggleFullscreen={handleToggleMonitorFullscreen}
          onToggleSettings={handleSideInspectorAction}
        />

        <ProgramMonitor
          project={project}
          assetsMap={assetsMap}
          mediaCache={mediaCache}
          playheadTime={playheadTime}
          totalDuration={totalDuration}
          isPlaying={isPlaying}
          isLooping={isLooping}
          masterMuted={masterMuted}
          masterVolume={masterVolume}
          selectedClip={selectedClip}
          isPickingTrackTarget={Boolean(pickingTrackClipId)}
          onCancelPickTrackTarget={() => setPickingTrackClipId(null)}
          onPickTrackTarget={handlePickTrackTarget}
          onTogglePlay={togglePlay}
          onOpenQuickWheel={() => setQuickWheelOpen(true)}
          onSeek={handleSeek}
          onStepFrame={handleStepFrame}
          onToggleLoop={() => setIsLooping((v) => !v)}
          onToggleMute={() => setMasterMuted((v) => !v)}
          onChangeVolume={(v) => {
            setMasterVolume(v);
            if (v > 0 && masterMuted) setMasterMuted(false);
          }}
          onUpdateClipTransform={(clipId, x, y) =>
            handleUpdateClip(
              clipId,
              (c) => {
                const localT = Number(
                  Math.max(0, Math.min(c.duration, playheadTime - c.startTime)).toFixed(3)
                );
                const list = [...(c.keyframes || [])];
                if (list.length > 0) {
                  const idx = list.findIndex((k) => Math.abs(k.time - localT) <= 0.08);
                  if (idx >= 0) {
                    list[idx] = { ...list[idx], x, y };
                  } else {
                    const cur = evaluateClipTransform(c, localT);
                    list.push({
                      id: uid('kf'),
                      time: localT,
                      x,
                      y,
                      scale: cur.scale,
                      rotation: cur.rotation,
                      opacity: cur.opacity,
                      pivotX: cur.pivotX,
                      pivotY: cur.pivotY,
                      easing: 'easeInOut',
                    });
                    list.sort((a, b) => a.time - b.time);
                  }
                }
                return { ...c, transform: { ...c.transform, x, y }, keyframes: list.length ? list : c.keyframes };
              },
              false
            )
          }
          onUpdateClipPivot={(clipId, pivotX, pivotY) =>
            handleUpdateClip(
              clipId,
              (c) => {
                const localT = Number(
                  Math.max(0, Math.min(c.duration, playheadTime - c.startTime)).toFixed(3)
                );
                const list = [...(c.keyframes || [])];
                if (list.length > 0) {
                  const idx = list.findIndex((k) => Math.abs(k.time - localT) <= 0.08);
                  if (idx >= 0) {
                    list[idx] = { ...list[idx], pivotX, pivotY };
                  } else {
                    const cur = evaluateClipTransform(c, localT);
                    list.push({
                      id: uid('kf'),
                      time: localT,
                      x: cur.x,
                      y: cur.y,
                      scale: cur.scale,
                      rotation: cur.rotation,
                      opacity: cur.opacity,
                      pivotX,
                      pivotY,
                      easing: 'easeInOut',
                    });
                    list.sort((a, b) => a.time - b.time);
                  }
                }
                return {
                  ...c,
                  transform: { ...c.transform, pivotX, pivotY },
                  keyframes: list.length ? list : c.keyframes,
                };
              },
              false
            )
          }
          onSelectClip={(id) => {
            setSelectedClipId(id);
            setAiStatusMessage(null);
          }}
        />

        {/* Right-Side Iconic KineMaster Circular Wheel (Tablet, Landscape & Desktop) */}
        <SideActionWheel
          activeAction={activeSideAction}
          hasSelectedClip={Boolean(selectedClip)}
          thumbnailSaved={thumbnailSaved}
          onCaptureThumbnail={handleCaptureThumbnail}
          onSelectMedia={() => handleSideDrawerAction('media')}
          onSelectLayers={() => handleSideDrawerAction('text')}
          onSelectAudio={() => handleSideDrawerAction('audio')}
          onSelectRec={() => {
            setMobileDrawerTab('audio');
            setSidePanelMode('media');
          }}
          onOpenQuickWheel={() => setQuickWheelOpen(true)}
          onSelectInspector={handleSideInspectorAction}
        />
      </main>

      {/* KineMaster-Style Centered Radial Quick Wheel */}
      <QuickWheel
        isOpen={quickWheelOpen}
        onClose={() => setQuickWheelOpen(false)}
        onDirectImportMain={() => openQuickImport('video')}
        onDirectImportOverlay={() => openQuickImport('overlay')}
        onDirectImportAudio={() => openQuickImport('audio')}
        onAddBlankText={handleAddBlankText}
        onAddEffectLayer={(fullFrame) => handleAddEffectLayerClip('blur', fullFrame)}
        onOpenDrawerTab={(t) => {
          setMobileDrawerTab(t);
          if (isWideMobileOrTablet()) {
            setSidePanelMode('media');
          } else {
            setMobilePanel('drawer');
          }
        }}
      />

      {/* Bottom Multi-Track Timeline */}
      <Timeline
        project={project}
        assetsMap={assetsMap}
        playheadTime={playheadTime}
        totalDuration={totalDuration}
        selectedClipId={selectedClipId}
        zoomPxPerSec={zoomPxPerSec}
        snapEnabled={snapEnabled}
        sidebarCollapsed={trackSidebarCollapsed}
        onToggleSidebar={toggleTrackSidebar}
        onDirectImportFiles={(files, target, explicitTrackId, explicitTime) =>
          void handleDirectImportToTimeline(files, target, explicitTrackId, explicitTime)
        }
        onReplaceSelectedFromFiles={(clipId, files) =>
          void handleReplaceClipFromFiles(clipId, files)
        }
        isImportingMedia={isImportingMedia}
        importStatus={aiStatusMessage}
        onDismissImportStatus={() => setAiStatusMessage(null)}
        onQuickAddText={handleAddBlankText}
        onQuickAddEffect={() => handleAddEffectLayerClip('blur', true)}
        onChangeZoom={setZoomPxPerSec}
        onToggleSnap={() => setSnapEnabled((v) => !v)}
        onSeek={handleSeek}
        onSelectClip={(id) => {
          setSelectedClipId(id);
          setAiStatusMessage(null);
        }}
        onSplitAtPlayhead={() => handleSplitClip()}
        onDuplicateSelected={() => handleDuplicateClip()}
        onDeleteSelected={() => handleDeleteClip()}
        onAddTrack={handleAddTrack}
        onToggleTrackProp={handleToggleTrackProp}
        onUpdateClip={handleUpdateClip}
        onReorderMainClip={handleReorderMainClip}
        onDropAssetOnTrack={(assetId, trackId, time) => {
          const asset = assetsMap.get(assetId);
          const track = project.tracks.find((t) => t.id === trackId);
          if (!asset || !track) return;
          if (asset.kind === 'audio') {
            const audioTrack =
              track.type === 'audio'
                ? track
                : project.tracks.find((t) => t.type === 'audio');
            handleAddMediaClip(asset, 'audio', audioTrack?.id, time);
            return;
          }
          if (track.type === 'audio') {
            setAiStatusMessage({
              type: 'error',
              text: 'Drop videos or photos onto a Video or Overlay track.',
            });
            return;
          }
          if (track.type === 'text' || track.type === 'effect') {
            const fallbackOverlay = project.tracks.find((t) => t.type === 'overlay');
            const fallbackVideo = project.tracks.find((t) => t.type === 'video');
            const dest = fallbackOverlay || fallbackVideo;
            handleAddMediaClip(
              asset,
              dest?.type === 'video' ? 'video' : 'overlay',
              dest?.id,
              time
            );
            return;
          }
          handleAddMediaClip(
            asset,
            track.type === 'overlay' ? 'overlay' : 'video',
            trackId,
            time
          );
        }}
        isPlaying={isPlaying}
        isLooping={isLooping}
        masterMuted={masterMuted}
        onTogglePlay={togglePlay}
        onStepFrame={handleStepFrame}
        onToggleLoop={() => setIsLooping((v) => !v)}
        onToggleMute={() => setMasterMuted((v) => !v)}
        onSelectTransitionSlot={() => {
          setMobileDrawerTab('transitions');
          if (isWideMobileOrTablet()) {
            setSidePanelMode('media');
          } else {
            setMobilePanel('drawer');
          }
        }}
      />

      {/* Portrait Android Bottom Curved KineMaster Dock (below sm only) */}
      <MobileBottomDock
        activeAction={activePortraitDock}
        hasSelectedClip={Boolean(selectedClip)}
        onSelectLayers={() => handleSideDrawerAction('text')}
        onSelectEffects={() => handleSideDrawerAction('effects')}
        onOpenWheel={() => setQuickWheelOpen(true)}
        onSelectMedia={() => handleSideDrawerAction('media')}
        onSelectInspector={handleSideInspectorAction}
      />

      {/* Landscape Phone, Tablet & Desktop Slide-Over Panel (keeps huge preview intact when closed) */}
      {sidePanelMode !== 'none' && (
        <div className="hidden sm:flex fixed inset-0 z-40">
          <button
            type="button"
            aria-label="Close panel"
            onClick={() => setSidePanelMode('none')}
            className="flex-1 bg-black/45 backdrop-blur-[1px] cursor-default order-2"
          />
          <div className="order-1 w-[312px] md:w-[348px] max-w-[82vw] h-full bg-[#11141B] border-r border-white/15 shadow-[12px_0_40px_rgba(0,0,0,0.65)] flex flex-col overflow-hidden">
            {sidePanelMode === 'media' ? (
              <MediaDrawer
                className="flex-1 w-full min-h-0 bg-[#11141B] flex flex-col select-none"
                controlledTab={mobileDrawerTab}
                onTabChange={setMobileDrawerTab}
                onMobileClose={() => setSidePanelMode('none')}
                assets={assets}
                hasSelectedClip={Boolean(
                  selectedClip && (selectedClip.kind === 'image' || selectedClip.kind === 'video')
                )}
                selectedClipSupportsTransition={isMainTrackClip}
                activeFilterId={selectedClip?.color.preset || 'none'}
                activeTransitionType={selectedClip?.transitionIn.type || 'none'}
                activeEffectTypes={(selectedClip?.effects || [])
                  .filter((fx) => fx.enabled)
                  .map((fx) => fx.type)}
                onImportFiles={handleImportFiles}
                onImportRecordedAudio={handleImportRecordedAudio}
                onAddMediaClip={(asset, type) => {
                  handleAddMediaClip(asset, type);
                  setSidePanelMode('none');
                }}
                onAddTextClip={(preset) => {
                  handleAddTextClip(preset);
                  setSidePanelMode('none');
                }}
                onAddBlankText={handleAddBlankText}
                onAddStickerClip={(preset) => {
                  handleAddStickerClip(preset);
                  setSidePanelMode('none');
                }}
                onApplyFilter={handleApplyFilter}
                onToggleEffect={handleToggleEffect}
                onAddEffectLayerClip={(fxType, fullFrame) => {
                  handleAddEffectLayerClip(fxType, fullFrame);
                  setSidePanelMode('none');
                }}
                onApplyTransition={handleApplyTransition}
                customFonts={customFonts}
                onImportFonts={handleImportFonts}
                fontStatusMessage={aiStatusMessage}
                customTextFormats={customTextFormats}
                onDeleteCustomTextFormat={(id) => void handleDeleteCustomTextFormat(id)}
              />
            ) : (
              <InspectorPanel
                className="flex-1 w-full min-h-0 bg-[#11141B] flex flex-col select-none"
                onMobileClose={() => setSidePanelMode('none')}
                project={project}
                selectedClip={selectedClip}
                isMainTrackClip={isMainTrackClip}
                playheadTime={playheadTime}
                aiBusyTask={aiBusyTask}
                aiStatusMessage={aiStatusMessage}
                isPickingTrackTarget={Boolean(pickingTrackClipId)}
                customFonts={customFonts}
                customTextFormats={customTextFormats}
                assets={assets}
                autoFocusTextToken={autoFocusTextToken}
                onSeek={handleSeek}
                onImportFonts={handleImportFonts}
                onDeleteCustomFont={(id) => void handleDeleteCustomFont(id)}
                onSaveCustomTextFormat={(name, style) => void handleSaveCustomTextFormat(name, style)}
                onDeleteCustomTextFormat={(id) => void handleDeleteCustomTextFormat(id)}
                onReplaceClipFromFiles={(clipId, files) =>
                  void handleReplaceClipFromFiles(clipId, files)
                }
                onReplaceClipWithAsset={handleReplaceClipWithAsset}
                onUpdateProject={(patch) => commitProjectChange((p) => ({ ...p, ...patch }))}
                onUpdateClip={handleUpdateClip}
                onSplitClip={(id) => handleSplitClip(id)}
                onDuplicateClip={(id) => handleDuplicateClip(id)}
                onDeleteClip={(id) => handleDeleteClip(id)}
                onRunBackgroundRemoval={handleRunBackgroundRemoval}
                onRunGenerateSubtitles={handleRunGenerateSubtitles}
                onStartPickTrackTarget={handleStartPickTrackTarget}
              />
            )}
          </div>
        </div>
      )}

      {/* Narrow Portrait Phone Slide-Up Bottom Sheet (below sm only) */}
      {mobilePanel && (
        <div className="sm:hidden fixed inset-x-0 bottom-0 top-[34dvh] z-40 rounded-t-2xl bg-[#11141B] border-t border-white/15 shadow-[0_-12px_40px_rgba(0,0,0,0.8)] flex flex-col overflow-hidden pb-safe">
          {mobilePanel === 'drawer' ? (
            <MediaDrawer
              className="flex-1 w-full min-h-0 bg-[#11141B] flex flex-col select-none"
              controlledTab={mobileDrawerTab}
              onTabChange={setMobileDrawerTab}
              onMobileClose={() => setMobilePanel(null)}
              assets={assets}
              hasSelectedClip={Boolean(
                selectedClip && (selectedClip.kind === 'image' || selectedClip.kind === 'video')
              )}
              selectedClipSupportsTransition={isMainTrackClip}
              activeFilterId={selectedClip?.color.preset || 'none'}
              activeTransitionType={selectedClip?.transitionIn.type || 'none'}
              activeEffectTypes={(selectedClip?.effects || [])
                .filter((fx) => fx.enabled)
                .map((fx) => fx.type)}
              onImportFiles={handleImportFiles}
              onImportRecordedAudio={handleImportRecordedAudio}
              onAddMediaClip={(asset, type) => {
                handleAddMediaClip(asset, type);
                setMobilePanel(null);
              }}
              onAddTextClip={(preset) => {
                handleAddTextClip(preset);
                setMobilePanel(null);
              }}
              onAddBlankText={handleAddBlankText}
              onAddStickerClip={(preset) => {
                handleAddStickerClip(preset);
                setMobilePanel(null);
              }}
              onApplyFilter={handleApplyFilter}
              onToggleEffect={handleToggleEffect}
              onAddEffectLayerClip={(fxType, fullFrame) => {
                handleAddEffectLayerClip(fxType, fullFrame);
                setMobilePanel(null);
              }}
              onApplyTransition={handleApplyTransition}
              customFonts={customFonts}
              onImportFonts={handleImportFonts}
              fontStatusMessage={aiStatusMessage}
              customTextFormats={customTextFormats}
              onDeleteCustomTextFormat={(id) => void handleDeleteCustomTextFormat(id)}
            />
          ) : (
            <InspectorPanel
              className="flex-1 w-full min-h-0 bg-[#11141B] flex flex-col select-none"
              onMobileClose={() => setMobilePanel(null)}
              project={project}
              selectedClip={selectedClip}
              isMainTrackClip={isMainTrackClip}
              playheadTime={playheadTime}
              aiBusyTask={aiBusyTask}
              aiStatusMessage={aiStatusMessage}
              isPickingTrackTarget={Boolean(pickingTrackClipId)}
              customFonts={customFonts}
              customTextFormats={customTextFormats}
              assets={assets}
              autoFocusTextToken={autoFocusTextToken}
              onSeek={handleSeek}
              onImportFonts={handleImportFonts}
              onDeleteCustomFont={(id) => void handleDeleteCustomFont(id)}
              onSaveCustomTextFormat={(name, style) => void handleSaveCustomTextFormat(name, style)}
              onDeleteCustomTextFormat={(id) => void handleDeleteCustomTextFormat(id)}
              onReplaceClipFromFiles={(clipId, files) =>
                void handleReplaceClipFromFiles(clipId, files)
              }
              onReplaceClipWithAsset={handleReplaceClipWithAsset}
              onUpdateProject={(patch) => commitProjectChange((p) => ({ ...p, ...patch }))}
              onUpdateClip={handleUpdateClip}
              onSplitClip={(id) => handleSplitClip(id)}
              onDuplicateClip={(id) => handleDuplicateClip(id)}
              onDeleteClip={(id) => handleDeleteClip(id)}
              onRunBackgroundRemoval={handleRunBackgroundRemoval}
              onRunGenerateSubtitles={handleRunGenerateSubtitles}
              onStartPickTrackTarget={handleStartPickTrackTarget}
            />
          )}
        </div>
      )}

      {showExportModal && (
        <ExportModal
          project={project}
          assetsMap={assetsMap}
          totalDuration={totalDuration}
          autoStart={exportAutoStart}
          onExportComplete={async (res, dims, duration) => {
            const firstVisual = project.clips.find(
              (c) => c.assetId && (c.kind === 'video' || c.kind === 'image')
            );
            const thumb = firstVisual?.assetId
              ? assetsMap.get(firstVisual.assetId)?.thumbnailUrl
              : undefined;
            const record: ExportedVideoRecord = {
              id: uid('export'),
              projectId: project.id,
              name: project.name || 'Nova Studio Video',
              createdAt: Date.now(),
              duration,
              width: dims.width,
              height: dims.height,
              extension: res.extension,
              mimeType: res.mimeType,
              sizeBytes: res.blob.size,
              blob: res.blob,
              thumbnailUrl: thumb,
            };
            await saveExportedVideoToDB(record).catch(() => {});
            setExportedVideos((prev) => [record, ...prev]);
          }}
          onGoToMyVideos={() => {
            setShowExportModal(false);
            setActiveView('home');
            setTimeout(() => {
              document.getElementById('my-videos')?.scrollIntoView({ behavior: 'smooth' });
            }, 60);
          }}
          onClose={() => setShowExportModal(false)}
        />
      )}

      {showProjectsModal && (
        <ProjectsModal
          projects={savedProjects}
          currentProjectId={project.id}
          onSelectProject={(p) => {
            stopPlayback();
            const packed = packMainTrack(p);
            lastSavedStampRef.current = packed.updatedAt;
            setProject(packed);
            setPlayheadTime(0);
            setSelectedClipId(packed.clips[0]?.id || null);
            setUndoStack([]);
            setRedoStack([]);
            setShowProjectsModal(false);
          }}
          onNewBlank={async () => {
            stopPlayback();
            const blank = createBlankProject(`Project ${savedProjects.length + 1}`);
            await saveProjectToDB(blank).catch(() => {});
            const list = await listProjectsFromDB().catch(() => [blank]);
            setSavedProjects(list);
            lastSavedStampRef.current = blank.updatedAt;
            setProject(blank);
            setPlayheadTime(0);
            setSelectedClipId(null);
            setUndoStack([]);
            setRedoStack([]);
            setShowProjectsModal(false);
          }}
          onNewStarter={async () => {
            stopPlayback();
            const starter = { ...createStarterProject(), id: uid('proj'), name: 'Starter Reel Copy' };
            await saveProjectToDB(starter).catch(() => {});
            const list = await listProjectsFromDB().catch(() => [starter]);
            setSavedProjects(list);
            lastSavedStampRef.current = starter.updatedAt;
            setProject(starter);
            setPlayheadTime(0);
            setSelectedClipId(starter.clips[0]?.id || null);
            setUndoStack([]);
            setRedoStack([]);
            setShowProjectsModal(false);
          }}
          onDeleteProject={(id) => void handleDeleteProject(id)}
          onClose={() => setShowProjectsModal(false)}
        />
      )}

      {showShortcutsModal && (
        <ShortcutsModal onClose={() => setShowShortcutsModal(false)} />
      )}
      {showThemeModal && (
        <ThemeModal
          theme={theme}
          onChangeTheme={setTheme}
          onClose={() => setShowThemeModal(false)}
        />
      )}
      <OfflineIndicator />
    </div>
  );
}
