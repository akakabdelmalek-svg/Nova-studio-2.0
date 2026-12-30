import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeftRight,
  Captions,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Copy,
  Crop,
  Crosshair,
  Diamond,
  Eraser,
  FlipHorizontal,
  FlipVertical,
  Link2,
  Link2Off,
  Loader2,
  Maximize2,
  Minimize2,
  Plus,
  RotateCcw,
  Save,
  Scissors,
  Search,
  Sparkles,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  AnimationPreset,
  AspectRatio,
  CustomFontRecord,
  CustomTextFormatRecord,
  KeyframeEasing,
  MediaAsset,
  MediaFitMode,
  OverallAnimationPreset,
  PipFitMode,
  ProjectState,
  TextStyle,
  TimelineClip,
  TransformKeyframe,
  TransitionType,
} from '../types/studio';
import { evaluateClipTransform } from '../utils/canvasRenderer';
import { AnimationCategory } from '../utils/animationsCatalog';
import {
  ANIMATION_CATEGORIES,
  ASPECT_RATIO_DIMENSIONS,
  EFFECT_PRESETS,
  IN_OUT_ANIMATIONS,
  OVERALL_ANIMATIONS,
  TRANSITION_PRESETS,
  createDefaultColor,
  createDefaultCrop,
  createDefaultEffectLayer,
  createDefaultPanZoom,
  createDefaultTransform,
  uid,
} from '../utils/defaults';
import {
  ALL_BUILTIN_FONTS,
  FONT_FILE_INPUT_ACCEPT,
  FontCategory,
  FontOption,
  buildCanvasFontCss,
} from '../utils/fonts';
import {
  AUDIO_MEDIA_FILE_INPUT_ACCEPT,
  VISUAL_MEDIA_FILE_INPUT_ACCEPT,
} from '../utils/mediaLoader';
import { AnimationPreviewTile } from './AnimationPreviewTile';
import { EffectPreviewCanvas } from './EffectTransitionPreview';

interface InspectorPanelProps {
  project: ProjectState;
  selectedClip: TimelineClip | null;
  isMainTrackClip: boolean;
  playheadTime: number;
  aiBusyTask: string | null;
  aiStatusMessage: { type: 'info' | 'error'; text: string } | null;
  isPickingTrackTarget: boolean;
  customFonts?: CustomFontRecord[];
  customTextFormats?: CustomTextFormatRecord[];
  assets?: MediaAsset[];
  autoFocusTextToken?: number;
  onSeek: (time: number) => void;
  onImportFonts?: (files: FileList | File[]) => void;
  onDeleteCustomFont?: (fontId: string) => void;
  onSaveCustomTextFormat?: (name: string, style: TextStyle) => void;
  onDeleteCustomTextFormat?: (formatId: string) => void;
  onReplaceClipFromFiles?: (clipId: string, files: FileList | File[]) => void;
  onReplaceClipWithAsset?: (clipId: string, asset: MediaAsset) => void;
  onUpdateProject: (patch: Partial<ProjectState>) => void;
  onUpdateClip: (clipId: string, updater: (clip: TimelineClip) => TimelineClip) => void;
  onSplitClip: (clipId: string) => void;
  onDuplicateClip: (clipId: string) => void;
  onDeleteClip: (clipId: string) => void;
  onRunBackgroundRemoval: (clipId: string) => void;
  onRunGenerateSubtitles: (clipId: string) => void;
  onStartPickTrackTarget: (clipId: string) => void;
  className?: string;
  onMobileClose?: () => void;
}

type InspectorTab = 'basic' | 'color' | 'fx' | 'ai' | 'text';

const EASING_OPTIONS: Array<{ value: KeyframeEasing; label: string }> = [
  { value: 'easeInOut', label: 'Ease In-Out' },
  { value: 'linear', label: 'Linear' },
  { value: 'easeIn', label: 'Ease In' },
  { value: 'easeOut', label: 'Ease Out' },
];

const PIVOT_GRID_PRESETS: Array<{ label: string; px: number; py: number }> = [
  { label: 'Top-Left', px: -1, py: -1 },
  { label: 'Top', px: 0, py: -1 },
  { label: 'Top-Right', px: 1, py: -1 },
  { label: 'Left', px: -1, py: 0 },
  { label: 'Center', px: 0, py: 0 },
  { label: 'Right', px: 1, py: 0 },
  { label: 'Bottom-Left', px: -1, py: 1 },
  { label: 'Bottom', px: 0, py: 1 },
  { label: 'Bottom-Right', px: 1, py: 1 },
];

const FONT_CATEGORIES: FontCategory[] = [
  'All',
  'Custom',
  'MS Word Sans',
  'MS Word Serif',
  'Display & Script',
  'MS Word Mono',
  'Studio',
];

export const InspectorPanel: React.FC<InspectorPanelProps> = ({
  project,
  selectedClip,
  isMainTrackClip,
  playheadTime,
  aiBusyTask,
  aiStatusMessage,
  isPickingTrackTarget,
  customFonts = [],
  customTextFormats = [],
  assets = [],
  autoFocusTextToken = 0,
  onSeek,
  onImportFonts,
  onDeleteCustomFont,
  onSaveCustomTextFormat,
  onDeleteCustomTextFormat,
  onReplaceClipFromFiles,
  onReplaceClipWithAsset,
  onUpdateProject,
  onUpdateClip,
  onSplitClip,
  onDuplicateClip,
  onDeleteClip,
  onRunBackgroundRemoval,
  onRunGenerateSubtitles,
  onStartPickTrackTarget,
  className,
  onMobileClose,
}) => {
  const [tab, setTab] = useState<InspectorTab>('basic');
  const [fontPickerOpen, setFontPickerOpen] = useState(false);
  const [fontSearch, setFontSearch] = useState('');
  const [fontCategory, setFontCategory] = useState<FontCategory>('All');
  const [formatNameInput, setFormatNameInput] = useState('');
  const [formatSavedFlash, setFormatSavedFlash] = useState(false);
  const [defaultEasing, setDefaultEasing] = useState<KeyframeEasing>('easeInOut');
  const [scaleLinked, setScaleLinked] = useState(true);
  const [panZoomSide, setPanZoomSide] = useState<'start' | 'end'>('start');
  const [animTab, setAnimTab] = useState<'in' | 'out' | 'overall'>('in');
  const [animCategory, setAnimCategory] = useState<AnimationCategory>('All');
  const [fxLayerSearch, setFxLayerSearch] = useState('');
  const [replaceLibraryOpen, setReplaceLibraryOpen] = useState(false);
  const fontInputRef = useRef<HTMLInputElement>(null);
  const replaceFileInputRef = useRef<HTMLInputElement>(null);
  const textAreaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    setReplaceLibraryOpen(false);
  }, [selectedClip?.id]);

  useEffect(() => {
    if (autoFocusTextToken > 0 && selectedClip?.kind === 'text') {
      setTab('text');
      const t = window.setTimeout(() => {
        textAreaRef.current?.focus();
        textAreaRef.current?.select();
      }, 60);
      return () => window.clearTimeout(t);
    }
  }, [autoFocusTextToken, selectedClip?.id, selectedClip?.kind]);

  const filteredAnimOptions = useMemo(() => {
    if (animCategory === 'All') return IN_OUT_ANIMATIONS;
    return IN_OUT_ANIMATIONS.filter((a) => a.category === animCategory);
  }, [animCategory]);

  const filteredFxLayerPresets = useMemo(() => {
    const q = fxLayerSearch.trim().toLowerCase();
    if (!q) return EFFECT_PRESETS.slice(0, 36);
    return EFFECT_PRESETS.filter((fx) =>
      `${fx.label} ${fx.category} ${fx.description}`.toLowerCase().includes(q)
    ).slice(0, 36);
  }, [fxLayerSearch]);

  const allFonts = useMemo<FontOption[]>(() => {
    const customOptions: FontOption[] = customFonts.map((cf) => ({
      family: cf.family,
      label: cf.family,
      category: 'Custom',
      fallbackStack: 'sans-serif',
      isCustom: true,
      customId: cf.id,
    }));
    return [...customOptions, ...ALL_BUILTIN_FONTS];
  }, [customFonts]);

  const filteredFonts = useMemo(() => {
    const q = fontSearch.trim().toLowerCase();
    return allFonts.filter((f) => {
      if (fontCategory !== 'All' && f.category !== fontCategory) return false;
      if (q) {
        return `${f.label} ${f.family} ${f.category}`.toLowerCase().includes(q);
      }
      return true;
    });
  }, [allFonts, fontSearch, fontCategory]);

  if (!selectedClip) {
    return (
      <aside
        className={
          className ||
          'w-76 xl:w-80 shrink-0 bg-[#11141B] border-l border-white/8 flex flex-col min-h-0 select-none'
        }
      >
        <div className="px-4 py-3 border-b border-white/8 flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2">
            {onMobileClose && (
              <span className="lg:hidden w-8 h-1 rounded-full bg-white/25" aria-hidden="true" />
            )}
            <h2 className="text-xs font-semibold text-slate-200">Project Settings</h2>
          </div>
          {onMobileClose && (
            <button
              type="button"
              onClick={onMobileClose}
              className="lg:hidden px-2.5 py-1 rounded bg-white/8 hover:bg-white/15 text-xs font-medium text-slate-200 flex items-center gap-1 cursor-pointer min-h-[32px]"
            >
              <X className="w-3.5 h-3.5" />
              <span>Done</span>
            </button>
          )}
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-5">
          <div>
            <label htmlFor="proj-name" className="block text-[11px] font-medium text-slate-400 mb-1.5">
              Project Name
            </label>
            <input
              id="proj-name"
              type="text"
              value={project.name}
              onChange={(e) => onUpdateProject({ name: e.target.value })}
              className="w-full px-2.5 py-1.5 rounded bg-[#0B0D11] border border-white/10 text-xs text-white focus:outline-none focus:border-amber-500"
            />
          </div>

          <div>
            <label className="block text-[11px] font-medium text-slate-400 mb-1.5">
              Canvas Aspect Ratio
            </label>
            <div className="grid grid-cols-2 gap-1.5">
              {(Object.keys(ASPECT_RATIO_DIMENSIONS) as AspectRatio[]).map((ratio) => (
                <button
                  key={ratio}
                  type="button"
                  onClick={() => onUpdateProject({ aspectRatio: ratio })}
                  className={`px-2.5 py-2 rounded text-xs font-medium text-left transition-colors cursor-pointer ${
                    project.aspectRatio === ratio
                      ? 'bg-amber-500/15 text-amber-400 border border-amber-500/50'
                      : 'bg-[#161A23] text-slate-300 border border-white/8 hover:border-white/20'
                  }`}
                >
                  <span className="font-mono-tabular block font-semibold">{ratio}</span>
                  <span className="text-[10px] text-slate-400">
                    {ASPECT_RATIO_DIMENSIONS[ratio].label.split(' ')[1]}
                  </span>
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-medium text-slate-400 mb-1.5">
              Auto-Adjust Media to Format
            </label>
            <div className="grid grid-cols-3 gap-1.5">
              {([
                { id: 'fill', label: 'Fill' },
                { id: 'fit', label: 'Fit' },
                { id: 'original', label: 'Original' },
              ] as Array<{ id: MediaFitMode; label: string }>).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => onUpdateProject({ mediaFitMode: m.id })}
                  className={`py-2 rounded text-xs font-medium cursor-pointer border transition-colors ${
                    (project.mediaFitMode || 'fill') === m.id
                      ? 'bg-amber-500/15 text-amber-400 border-amber-500/50 font-semibold'
                      : 'bg-[#161A23] text-slate-300 border-white/8 hover:border-white/20'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-medium text-slate-400 mb-1.5">
              Timeline Frame Rate
            </label>
            <div className="grid grid-cols-3 gap-1.5">
              {[24, 30, 60].map((fps) => (
                <button
                  key={fps}
                  type="button"
                  onClick={() => onUpdateProject({ fps })}
                  className={`py-1.5 rounded text-xs font-mono-tabular font-medium cursor-pointer transition-colors ${
                    project.fps === fps
                      ? 'bg-amber-500 text-[#0B0D11] font-semibold'
                      : 'bg-[#161A23] text-slate-300 border border-white/8 hover:border-white/20'
                  }`}
                >
                  {fps} fps
                </button>
              ))}
            </div>
          </div>

          <div>
            <label htmlFor="proj-bg" className="block text-[11px] font-medium text-slate-400 mb-1.5">
              Canvas Matte Color
            </label>
            <div className="flex items-center gap-2">
              <input
                id="proj-bg"
                type="color"
                value={project.backgroundColor}
                onChange={(e) => onUpdateProject({ backgroundColor: e.target.value })}
                className="w-8 h-8 rounded bg-transparent border border-white/15 cursor-pointer"
              />
              <span className="text-xs font-mono-tabular text-slate-300">
                {project.backgroundColor}
              </span>
            </div>
          </div>

          <div className="pt-4 border-t border-white/8 space-y-2 text-xs text-slate-400">
            <p className="text-slate-300 font-medium">Quick Tip</p>
            <p className="leading-relaxed">
              Select any clip on the timeline to adjust transforms, color grading, stacked FX,
              transitions, chroma key, AI background removal, AI subtitles, or object tracking.
            </p>
          </div>
        </div>
      </aside>
    );
  }

  const isVisual = selectedClip.kind !== 'audio';
  const isMediaVisual = selectedClip.kind === 'image' || selectedClip.kind === 'video';
  const isAudioCapable = selectedClip.kind === 'audio' || selectedClip.kind === 'video';
  const isEffectLayer = selectedClip.kind === 'effect';
  const isTrackableOverlay = !isMainTrackClip && isVisual && !isEffectLayer;

  const availableTabs: Array<{ id: InspectorTab; label: string }> = [
    { id: 'basic', label: isEffectLayer ? 'FX Layer' : isAudioCapable && !isVisual ? 'Audio' : 'Transform' },
    ...(selectedClip.kind === 'text' ? [{ id: 'text' as const, label: 'Style' }] : []),
    ...(isMediaVisual ? [{ id: 'color' as const, label: 'Color' }] : []),
    ...(isVisual && !isEffectLayer ? [{ id: 'fx' as const, label: `FX (${(selectedClip.effects || []).length})` }] : []),
    ...(!isEffectLayer ? [{ id: 'ai' as const, label: 'AI & Key' }] : []),
  ];

  const activeTab = availableTabs.some((t) => t.id === tab) ? tab : availableTabs[0].id;

  return (
    <aside
      className={
        className ||
        'w-76 xl:w-80 shrink-0 bg-[#11141B] border-l border-white/8 flex flex-col min-h-0 select-none'
      }
    >
      {/* Header + Quick Clip Actions */}
      <div className="px-3.5 sm:px-4 py-2.5 border-b border-white/8 flex items-center justify-between gap-2 shrink-0">
        <div className="min-w-0">
          <h2 className="text-xs font-semibold text-white truncate">{selectedClip.name}</h2>
          <p className="text-[11px] text-slate-400 font-mono-tabular">
            {selectedClip.startTime.toFixed(2)}s · {selectedClip.duration.toFixed(2)}s
          </p>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          {(selectedClip.kind === 'video' ||
            selectedClip.kind === 'image' ||
            selectedClip.kind === 'color' ||
            selectedClip.kind === 'audio') &&
            onReplaceClipFromFiles && (
              <button
                type="button"
                onClick={() => replaceFileInputRef.current?.click()}
                title="Replace Clip Media"
                className="p-1.5 rounded text-sky-300 hover:text-sky-200 hover:bg-sky-500/15 cursor-pointer"
              >
                <ArrowLeftRight className="w-3.5 h-3.5" />
              </button>
            )}
          <button
            type="button"
            onClick={() => onSplitClip(selectedClip.id)}
            title="Split at Playhead (S)"
            className="p-1.5 rounded text-slate-300 hover:text-white hover:bg-white/8 cursor-pointer"
          >
            <Scissors className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => onDuplicateClip(selectedClip.id)}
            title="Duplicate Clip"
            className="p-1.5 rounded text-slate-300 hover:text-white hover:bg-white/8 cursor-pointer"
          >
            <Copy className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => onDeleteClip(selectedClip.id)}
            title="Delete Clip (Del)"
            className="p-1.5 rounded text-rose-400 hover:text-rose-300 hover:bg-rose-500/10 cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
          {onMobileClose && (
            <button
              type="button"
              onClick={onMobileClose}
              className="lg:hidden ml-1 px-2.5 py-1 rounded bg-white/8 hover:bg-white/15 text-xs font-medium text-slate-200 flex items-center gap-1 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
              <span>Done</span>
            </button>
          )}
        </div>
      </div>

      {/* Sub-Tabs */}
      <div className="flex border-b border-white/8 bg-[#0E1117]">
        {availableTabs.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`flex-1 py-2 text-[11px] font-medium border-b-2 transition-colors cursor-pointer whitespace-nowrap ${
              activeTab === t.id
                ? 'border-amber-500 text-amber-400 bg-[#161A23]'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Tab Body */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {aiStatusMessage && (
          <div
            className={`p-2.5 rounded border text-xs leading-snug ${
              aiStatusMessage.type === 'error'
                ? 'bg-rose-500/10 border-rose-500/40 text-rose-300'
                : 'bg-sky-500/10 border-sky-500/35 text-sky-200'
            }`}
          >
            {aiStatusMessage.text}
          </div>
        )}

        {(selectedClip.kind === 'video' ||
          selectedClip.kind === 'image' ||
          selectedClip.kind === 'color' ||
          selectedClip.kind === 'audio') &&
          (onReplaceClipFromFiles || onReplaceClipWithAsset) && (() => {
            const isAudioTarget = selectedClip.kind === 'audio';
            const compatibleAssets = assets.filter((a) =>
              isAudioTarget ? a.kind === 'audio' : a.kind !== 'audio'
            );
            return (
              <>
                <input
                  ref={replaceFileInputRef}
                  type="file"
                  accept={
                    isAudioTarget
                      ? AUDIO_MEDIA_FILE_INPUT_ACCEPT
                      : VISUAL_MEDIA_FILE_INPUT_ACCEPT
                  }
                  className="hidden"
                  onChange={(e) => {
                    const picked = e.target.files ? Array.from(e.target.files) : [];
                    e.target.value = '';
                    if (picked.length > 0 && onReplaceClipFromFiles) {
                      onReplaceClipFromFiles(selectedClip.id, picked);
                    }
                  }}
                />
                {activeTab === 'basic' && (
                  <div className="p-2.5 rounded-md bg-[#0E1117] border border-white/8 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-semibold text-slate-200">
                        Replace Media
                      </span>
                      <span className="text-[10px] text-slate-400 truncate max-w-[140px]">
                        {selectedClip.name}
                      </span>
                    </div>
                    <div className="grid grid-cols-2 gap-1.5">
                      {onReplaceClipFromFiles && (
                        <button
                          type="button"
                          onClick={() => replaceFileInputRef.current?.click()}
                          className="py-1.5 px-2 rounded bg-sky-500/15 hover:bg-sky-500/25 border border-sky-400/40 text-sky-200 text-[11px] font-semibold flex items-center justify-center gap-1 cursor-pointer whitespace-nowrap"
                        >
                          <Upload className="w-3 h-3" />
                          <span>From Device</span>
                        </button>
                      )}
                      {onReplaceClipWithAsset && (
                        <button
                          type="button"
                          onClick={() => setReplaceLibraryOpen((v) => !v)}
                          className={`py-1.5 px-2 rounded border text-[11px] font-medium flex items-center justify-center gap-1 cursor-pointer whitespace-nowrap ${
                            replaceLibraryOpen
                              ? 'bg-amber-500/15 border-amber-500/50 text-amber-300'
                              : 'bg-[#161A23] border-white/10 text-slate-200 hover:border-white/25'
                          }`}
                        >
                          <ArrowLeftRight className="w-3 h-3" />
                          <span>From Library</span>
                        </button>
                      )}
                    </div>
                    {replaceLibraryOpen && onReplaceClipWithAsset && (
                      <div className="pt-1.5 border-t border-white/8 space-y-1 max-h-44 overflow-y-auto pr-0.5">
                        {compatibleAssets.length === 0 ? (
                          <p className="text-[11px] text-slate-400 py-2 text-center">
                            No compatible media in library yet.
                          </p>
                        ) : (
                          compatibleAssets.map((a) => {
                            const isCurrent = selectedClip.assetId === a.id;
                            return (
                              <button
                                key={a.id}
                                type="button"
                                onClick={() => {
                                  onReplaceClipWithAsset(selectedClip.id, a);
                                  setReplaceLibraryOpen(false);
                                }}
                                className={`w-full p-1.5 rounded border text-left flex items-center gap-2 cursor-pointer transition-colors ${
                                  isCurrent
                                    ? 'bg-amber-500/12 border-amber-500/50 text-amber-200'
                                    : 'bg-[#161A23] border-white/8 hover:border-white/25 text-slate-200'
                                }`}
                              >
                                {a.kind === 'color' ? (
                                  <span
                                    className="w-8 h-5 rounded shrink-0 border border-white/15"
                                    style={{ backgroundColor: a.color || '#111827' }}
                                  />
                                ) : a.thumbnailUrl ? (
                                  <img
                                    src={a.thumbnailUrl}
                                    alt=""
                                    className="w-8 h-5 rounded object-cover shrink-0 bg-black"
                                  />
                                ) : (
                                  <span className="w-8 h-5 rounded shrink-0 bg-[#0B0D11] border border-white/10 flex items-center justify-center text-[9px] font-mono-tabular text-slate-400 uppercase">
                                    {a.kind}
                                  </span>
                                )}
                                <span className="text-[11px] font-medium truncate flex-1">
                                  {a.name}
                                </span>
                                <span className="text-[10px] font-mono-tabular text-slate-400 shrink-0">
                                  {a.duration.toFixed(1)}s
                                </span>
                              </button>
                            );
                          })
                        )}
                      </div>
                    )}
                  </div>
                )}
              </>
            );
          })()}

        {activeTab === 'basic' && (() => {
          const localTime = Number(
            Math.max(0, Math.min(selectedClip.duration, playheadTime - selectedClip.startTime)).toFixed(3)
          );
          const evaluatedTf = evaluateClipTransform(selectedClip, localTime);
          const sortedKeyframes = [...(selectedClip.keyframes || [])].sort(
            (a, b) => a.time - b.time
          );
          const activeKf = sortedKeyframes.find((k) => Math.abs(k.time - localTime) <= 0.08) || null;
          const prevKf = [...sortedKeyframes].reverse().find((k) => k.time < localTime - 0.08) || null;
          const nextKf = sortedKeyframes.find((k) => k.time > localTime + 0.08) || null;

          const applyTransformPatch = (
            patch: Partial<{
              x: number;
              y: number;
              scale: number;
              rotation: number;
              opacity: number;
              pivotX: number;
              pivotY: number;
            }>
          ) => {
            onUpdateClip(selectedClip.id, (c) => {
              const curEval = evaluateClipTransform(c, localTime);
              const nextVals = {
                x: patch.x ?? curEval.x,
                y: patch.y ?? curEval.y,
                scale: patch.scale ?? curEval.scale,
                rotation: patch.rotation ?? curEval.rotation,
                opacity: patch.opacity ?? curEval.opacity,
                pivotX: patch.pivotX ?? curEval.pivotX,
                pivotY: patch.pivotY ?? curEval.pivotY,
              };
              const list = [...(c.keyframes || [])];
              if (list.length === 0) {
                return {
                  ...c,
                  transform: { ...c.transform, ...nextVals },
                };
              }
              const idx = list.findIndex((k) => Math.abs(k.time - localTime) <= 0.08);
              if (idx >= 0) {
                list[idx] = { ...list[idx], ...nextVals };
              } else {
                list.push({
                  id: uid('kf'),
                  time: localTime,
                  ...nextVals,
                  easing: defaultEasing,
                });
                list.sort((a, b) => a.time - b.time);
              }
              return {
                ...c,
                transform: { ...c.transform, ...nextVals },
                keyframes: list,
              };
            });
          };

          const handleToggleOrUpdateKeyframe = () => {
            onUpdateClip(selectedClip.id, (c) => {
              const list = [...(c.keyframes || [])];
              const existingIdx = list.findIndex((k) => Math.abs(k.time - localTime) <= 0.08);
              if (existingIdx >= 0) {
                list.splice(existingIdx, 1);
                return { ...c, keyframes: list };
              }
              const cur = evaluateClipTransform(c, localTime);
              const created: TransformKeyframe = {
                id: uid('kf'),
                time: localTime,
                x: cur.x,
                y: cur.y,
                scale: cur.scale,
                rotation: cur.rotation,
                opacity: cur.opacity,
                pivotX: cur.pivotX,
                pivotY: cur.pivotY,
                easing: defaultEasing,
              };
              list.push(created);
              list.sort((a, b) => a.time - b.time);
              return { ...c, keyframes: list };
            });
          };

          return (
          <>
            {/* Dedicated FX Layer Settings (when timeline clip is kind === 'effect') */}
            {isEffectLayer && (() => {
              const fxCfg = selectedClip.effectLayer || createDefaultEffectLayer('blur');
              const updateFxLayer = (patch: Partial<typeof fxCfg>) =>
                onUpdateClip(selectedClip.id, (c) => ({
                  ...c,
                  effectLayer: { ...(c.effectLayer || createDefaultEffectLayer(fxCfg.type)), ...patch },
                }));
              return (
                <div className="space-y-3 pb-3 border-b border-white/8">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-1.5">
                      <Sparkles className="w-3.5 h-3.5 text-fuchsia-400" />
                      <span className="text-xs font-semibold text-slate-100">FX Layer Clip</span>
                    </div>
                    <span className="text-[10px] font-mono-tabular text-fuchsia-300">
                      {fxCfg.fullFrame ? 'Full Frame' : 'Movable Region'}
                    </span>
                  </div>

                  {/* Full-frame vs Movable Region */}
                  <div className="grid grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      onClick={() => updateFxLayer({ fullFrame: true })}
                      className={`min-h-[38px] px-2 rounded text-xs font-medium border flex items-center justify-center gap-1.5 cursor-pointer ${
                        fxCfg.fullFrame
                          ? 'bg-fuchsia-500/20 border-fuchsia-400/50 text-fuchsia-200'
                          : 'bg-[#161A23] border-white/10 text-slate-300 hover:border-white/25'
                      }`}
                    >
                      <Maximize2 className="w-3.5 h-3.5" />
                      <span>Full Frame</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => updateFxLayer({ fullFrame: false })}
                      className={`min-h-[38px] px-2 rounded text-xs font-medium border flex items-center justify-center gap-1.5 cursor-pointer ${
                        !fxCfg.fullFrame
                          ? 'bg-fuchsia-500/20 border-fuchsia-400/50 text-fuchsia-200'
                          : 'bg-[#161A23] border-white/10 text-slate-300 hover:border-white/25'
                      }`}
                    >
                      <Minimize2 className="w-3.5 h-3.5" />
                      <span>Region Box</span>
                    </button>
                  </div>

                  <SliderRow
                    label="Intensity"
                    value={fxCfg.intensity}
                    min={0}
                    max={100}
                    unit="%"
                    onChange={(val) => updateFxLayer({ intensity: val })}
                  />
                  <SliderRow
                    label="Effect Speed"
                    value={fxCfg.speed}
                    min={0.25}
                    max={3}
                    step={0.05}
                    unit="x"
                    onChange={(val) => updateFxLayer({ speed: val })}
                  />

                  {!fxCfg.fullFrame && (
                    <div className="space-y-2.5 pt-1">
                      <div className="grid grid-cols-2 gap-2">
                        <SliderRow
                          label="Width"
                          value={Math.round(fxCfg.regionWidth * 100)}
                          min={10}
                          max={100}
                          unit="%"
                          onChange={(val) => updateFxLayer({ regionWidth: val / 100 })}
                        />
                        <SliderRow
                          label="Height"
                          value={Math.round(fxCfg.regionHeight * 100)}
                          min={10}
                          max={100}
                          unit="%"
                          onChange={(val) => updateFxLayer({ regionHeight: val / 100 })}
                        />
                      </div>
                      <SliderRow
                        label="Corner Radius"
                        value={fxCfg.cornerRadius}
                        min={0}
                        max={50}
                        unit="%"
                        onChange={(val) => updateFxLayer({ cornerRadius: val })}
                      />
                      <p className="text-[10px] text-slate-400 leading-snug">
                        Drag the violet box directly on the preview monitor to target a face, license plate, or area.
                      </p>
                    </div>
                  )}

                  {/* Effect Type Picker */}
                  <div className="space-y-2 pt-2 border-t border-white/8">
                    <div className="relative">
                      <Search className="w-3.5 h-3.5 text-slate-500 absolute left-2 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        value={fxLayerSearch}
                        onChange={(e) => setFxLayerSearch(e.target.value)}
                        placeholder="Switch effect (Blur, Glitch, VHS...)"
                        className="w-full pl-7 pr-2 py-1.5 rounded bg-[#0B0D11] border border-white/10 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-amber-500"
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-1.5 max-h-52 overflow-y-auto pr-0.5">
                      {filteredFxLayerPresets.map((fx) => {
                        const active = fxCfg.type === fx.type;
                        return (
                          <button
                            key={fx.type}
                            type="button"
                            onClick={() =>
                              onUpdateClip(selectedClip.id, (c) => ({
                                ...c,
                                name: `FX: ${fx.label}`,
                                effectLayer: { ...(c.effectLayer || createDefaultEffectLayer(fx.type)), type: fx.type },
                              }))
                            }
                            className={`p-1 rounded border text-left cursor-pointer ${
                              active ? 'border-fuchsia-400 bg-fuchsia-500/15' : 'border-white/8 bg-[#161A23] hover:border-white/25'
                            }`}
                          >
                            <div className="aspect-video rounded overflow-hidden bg-black mb-1">
                              <EffectPreviewCanvas effectType={fx.type} width={112} height={63} className="w-full h-full object-cover" />
                            </div>
                            <span className="text-[10px] font-medium text-slate-100 block truncate px-0.5">{fx.label}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              );
            })()}

            {isVisual && (
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1.5">
                    <span className="text-xs font-semibold text-slate-200">Transform</span>
                    {sortedKeyframes.length > 0 && (
                      <span className="text-[10px] font-mono-tabular text-sky-400">
                        · {sortedKeyframes.length} KF
                      </span>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateClip(selectedClip.id, (c) => ({
                        ...c,
                        pipFitMode: 'pip',
                        transform: createDefaultTransform(),
                        keyframes: [],
                      }))
                    }
                    className="text-[11px] text-slate-400 hover:text-amber-400 flex items-center gap-1 cursor-pointer"
                  >
                    <RotateCcw className="w-3 h-3" />
                    Reset
                  </button>
                </div>

                {!isMainTrackClip && isMediaVisual && (
                  <div className="p-2.5 rounded-md bg-[#0E1117] border border-white/8 space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-medium text-slate-300">
                        PIP Background Size
                      </span>
                      <span className="text-[10px] text-slate-400">
                        {(selectedClip.pipFitMode || 'pip') === 'fill'
                          ? 'Covers full frame'
                          : (selectedClip.pipFitMode || 'pip') === 'fit'
                            ? 'Fits inside frame'
                            : 'Floating overlay'}
                      </span>
                    </div>
                    <div className="grid grid-cols-3 gap-1.5">
                      {([
                        { id: 'pip', label: 'PIP' },
                        { id: 'fit', label: 'Fit' },
                        { id: 'fill', label: 'Fill' },
                      ] as Array<{ id: PipFitMode; label: string }>).map((m) => {
                        const active = (selectedClip.pipFitMode || 'pip') === m.id;
                        return (
                          <button
                            key={m.id}
                            type="button"
                            onClick={() =>
                              onUpdateClip(selectedClip.id, (c) => {
                                const base = {
                                  ...c,
                                  pipFitMode: m.id,
                                  transform: {
                                    ...c.transform,
                                    x: 0,
                                    y: 0,
                                    scale: 1,
                                    scaleX: 1,
                                    scaleY: 1,
                                    rotation: 0,
                                    pivotX: 0,
                                    pivotY: 0,
                                  },
                                };
                                if (!c.keyframes || c.keyframes.length === 0) {
                                  return base;
                                }
                                const list = [...c.keyframes];
                                const curEval = evaluateClipTransform(c, localTime);
                                const idx = list.findIndex((k) => Math.abs(k.time - localTime) <= 0.08);
                                const kfVals = {
                                  x: 0,
                                  y: 0,
                                  scale: 1,
                                  rotation: 0,
                                  opacity: curEval.opacity,
                                  pivotX: 0,
                                  pivotY: 0,
                                };
                                if (idx >= 0) {
                                  list[idx] = { ...list[idx], ...kfVals };
                                } else {
                                  list.push({
                                    id: uid('kf'),
                                    time: localTime,
                                    ...kfVals,
                                    easing: defaultEasing,
                                  });
                                  list.sort((a, b) => a.time - b.time);
                                }
                                return { ...base, keyframes: list };
                              })
                            }
                            className={`py-1.5 rounded text-xs font-medium cursor-pointer border transition-colors ${
                              active
                                ? 'bg-amber-500/15 text-amber-400 border-amber-500/50 font-semibold'
                                : 'bg-[#161A23] text-slate-300 border-white/8 hover:border-white/20'
                            }`}
                          >
                            {m.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                <SliderRow
                  label="Scale"
                  value={Math.round(evaluatedTf.scale * 100)}
                  min={10}
                  max={250}
                  unit="%"
                  onChange={(val) => applyTransformPatch({ scale: val / 100 })}
                />

                {/* Independent Scale X / Scale Y with aspect link */}
                <div className="p-2.5 rounded-md bg-[#0E1117] border border-white/8 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-medium text-slate-300">Scale X / Y (Stretch)</span>
                    <button
                      type="button"
                      onClick={() => setScaleLinked((v) => !v)}
                      title={scaleLinked ? 'Unlock X/Y aspect ratio' : 'Lock X/Y aspect ratio'}
                      className={`px-1.5 py-0.5 rounded text-[10px] font-medium flex items-center gap-1 cursor-pointer border ${
                        scaleLinked
                          ? 'bg-amber-500/15 border-amber-500/40 text-amber-300'
                          : 'bg-[#161A23] border-white/10 text-slate-400'
                      }`}
                    >
                      {scaleLinked ? <Link2 className="w-3 h-3" /> : <Link2Off className="w-3 h-3" />}
                      <span>{scaleLinked ? 'Locked' : 'Free'}</span>
                    </button>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <SliderRow
                      label="Scale X"
                      value={Math.round((selectedClip.transform.scaleX ?? 1) * 100)}
                      min={10}
                      max={300}
                      unit="%"
                      onChange={(val) =>
                        onUpdateClip(selectedClip.id, (c) => ({
                          ...c,
                          transform: {
                            ...c.transform,
                            scaleX: val / 100,
                            scaleY: scaleLinked ? val / 100 : (c.transform.scaleY ?? 1),
                          },
                        }))
                      }
                    />
                    <SliderRow
                      label="Scale Y"
                      value={Math.round((selectedClip.transform.scaleY ?? 1) * 100)}
                      min={10}
                      max={300}
                      unit="%"
                      onChange={(val) =>
                        onUpdateClip(selectedClip.id, (c) => ({
                          ...c,
                          transform: {
                            ...c.transform,
                            scaleY: val / 100,
                            scaleX: scaleLinked ? val / 100 : (c.transform.scaleX ?? 1),
                          },
                        }))
                      }
                    />
                  </div>
                </div>

                <SliderRow
                  label="Opacity"
                  value={Math.round(evaluatedTf.opacity * 100)}
                  min={0}
                  max={100}
                  unit="%"
                  onChange={(val) => applyTransformPatch({ opacity: val / 100 })}
                />

                <SliderRow
                  label="Rotation"
                  value={Math.round(evaluatedTf.rotation)}
                  min={-360}
                  max={360}
                  unit="°"
                  onChange={(val) => applyTransformPatch({ rotation: val })}
                />

                <div className="grid grid-cols-2 gap-2">
                  <SliderRow
                    label="Pos X"
                    value={Math.round(evaluatedTf.x * 100)}
                    min={-120}
                    max={120}
                    unit="%"
                    onChange={(val) => applyTransformPatch({ x: val / 100 })}
                  />
                  <SliderRow
                    label="Pos Y"
                    value={Math.round(evaluatedTf.y * 100)}
                    min={-120}
                    max={120}
                    unit="%"
                    onChange={(val) => applyTransformPatch({ y: val / 100 })}
                  />
                </div>

                <div className="flex gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateClip(selectedClip.id, (c) => ({
                        ...c,
                        transform: { ...c.transform, flipH: !c.transform.flipH },
                      }))
                    }
                    className={`flex-1 py-1.5 rounded text-xs font-medium flex items-center justify-center gap-1.5 border cursor-pointer ${
                      selectedClip.transform.flipH
                        ? 'bg-amber-500/15 border-amber-500/50 text-amber-400'
                        : 'bg-[#161A23] border-white/8 text-slate-300'
                    }`}
                  >
                    <FlipHorizontal className="w-3.5 h-3.5" />
                    Flip H
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateClip(selectedClip.id, (c) => ({
                        ...c,
                        transform: { ...c.transform, flipV: !c.transform.flipV },
                      }))
                    }
                    className={`flex-1 py-1.5 rounded text-xs font-medium flex items-center justify-center gap-1.5 border cursor-pointer ${
                      selectedClip.transform.flipV
                        ? 'bg-amber-500/15 border-amber-500/50 text-amber-400'
                        : 'bg-[#161A23] border-white/8 text-slate-300'
                    }`}
                  >
                    <FlipVertical className="w-3.5 h-3.5" />
                    Flip V
                  </button>
                </div>

                {/* Crop & Deform Section (PIP / Visual Clips) */}
                {!isEffectLayer && (() => {
                  const crop = selectedClip.transform.crop || createDefaultCrop();
                  const updateCrop = (patch: Partial<typeof crop>) =>
                    onUpdateClip(selectedClip.id, (c) => ({
                      ...c,
                      transform: {
                        ...c.transform,
                        crop: { ...(c.transform.crop || createDefaultCrop()), ...patch },
                      },
                    }));
                  return (
                    <div className="pt-3 border-t border-white/8 space-y-2.5">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-1.5">
                          <Crop className="w-3.5 h-3.5 text-amber-400" />
                          <span className="text-xs font-semibold text-slate-200">Crop & Deform</span>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            onUpdateClip(selectedClip.id, (c) => ({
                              ...c,
                              transform: {
                                ...c.transform,
                                scaleX: 1,
                                scaleY: 1,
                                skewX: 0,
                                skewY: 0,
                                perspectiveX: 0,
                                perspectiveY: 0,
                                crop: createDefaultCrop(),
                              },
                            }))
                          }
                          className="text-[11px] text-slate-400 hover:text-amber-400 cursor-pointer"
                        >
                          Reset
                        </button>
                      </div>

                      <div className="grid grid-cols-2 gap-2">
                        <SliderRow
                          label="Crop Top"
                          value={Math.round(crop.top * 100)}
                          min={0}
                          max={48}
                          unit="%"
                          onChange={(val) => updateCrop({ top: val / 100 })}
                        />
                        <SliderRow
                          label="Crop Bottom"
                          value={Math.round(crop.bottom * 100)}
                          min={0}
                          max={48}
                          unit="%"
                          onChange={(val) => updateCrop({ bottom: val / 100 })}
                        />
                        <SliderRow
                          label="Crop Left"
                          value={Math.round(crop.left * 100)}
                          min={0}
                          max={48}
                          unit="%"
                          onChange={(val) => updateCrop({ left: val / 100 })}
                        />
                        <SliderRow
                          label="Crop Right"
                          value={Math.round(crop.right * 100)}
                          min={0}
                          max={48}
                          unit="%"
                          onChange={(val) => updateCrop({ right: val / 100 })}
                        />
                      </div>

                      <SliderRow
                        label="Corner Radius"
                        value={crop.cornerRadius ?? 0}
                        min={0}
                        max={50}
                        unit="%"
                        onChange={(val) => updateCrop({ cornerRadius: val })}
                      />

                      <div className="grid grid-cols-2 gap-2 pt-1">
                        <SliderRow
                          label="Skew X"
                          value={Math.round(selectedClip.transform.skewX ?? 0)}
                          min={-45}
                          max={45}
                          unit="°"
                          onChange={(val) =>
                            onUpdateClip(selectedClip.id, (c) => ({
                              ...c,
                              transform: { ...c.transform, skewX: val },
                            }))
                          }
                        />
                        <SliderRow
                          label="Skew Y"
                          value={Math.round(selectedClip.transform.skewY ?? 0)}
                          min={-45}
                          max={45}
                          unit="°"
                          onChange={(val) =>
                            onUpdateClip(selectedClip.id, (c) => ({
                              ...c,
                              transform: { ...c.transform, skewY: val },
                            }))
                          }
                        />
                        <SliderRow
                          label="Tilt X (3D)"
                          value={Math.round(selectedClip.transform.perspectiveX ?? 0)}
                          min={-80}
                          max={80}
                          unit="%"
                          onChange={(val) =>
                            onUpdateClip(selectedClip.id, (c) => ({
                              ...c,
                              transform: { ...c.transform, perspectiveX: val },
                            }))
                          }
                        />
                        <SliderRow
                          label="Tilt Y (3D)"
                          value={Math.round(selectedClip.transform.perspectiveY ?? 0)}
                          min={-80}
                          max={80}
                          unit="%"
                          onChange={(val) =>
                            onUpdateClip(selectedClip.id, (c) => ({
                              ...c,
                              transform: { ...c.transform, perspectiveY: val },
                            }))
                          }
                        />
                      </div>
                    </div>
                  );
                })()}

                {/* Pan & Zoom (Start → End framing) */}
                {!isEffectLayer && (() => {
                  const pz = selectedClip.transform.panZoom || createDefaultPanZoom();
                  const updatePz = (patch: Partial<typeof pz>) =>
                    onUpdateClip(selectedClip.id, (c) => {
                      const prev = c.transform.panZoom || createDefaultPanZoom();
                      const next = { ...prev, ...patch };
                      if (next.lockSame) {
                        if (patch.startScale !== undefined || patch.startX !== undefined || patch.startY !== undefined || patch.lockSame) {
                          next.endScale = next.startScale;
                          next.endX = next.startX;
                          next.endY = next.startY;
                        }
                      }
                      return {
                        ...c,
                        transform: { ...c.transform, panZoom: next },
                      };
                    });

                  const isStart = pz.lockSame || panZoomSide === 'start';
                  const activeScale = isStart ? pz.startScale : pz.endScale;
                  const activeX = isStart ? pz.startX : pz.endX;
                  const activeY = isStart ? pz.startY : pz.endY;

                  return (
                    <div className="pt-3 border-t border-white/8 space-y-2.5">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold text-slate-200">Pan & Zoom</span>
                        <label className="relative inline-flex items-center cursor-pointer">
                          <input
                            type="checkbox"
                            checked={pz.enabled}
                            onChange={(e) => updatePz({ enabled: e.target.checked })}
                            className="sr-only peer"
                          />
                          <div className="w-8 h-4.5 bg-[#232834] rounded-full peer peer-checked:bg-amber-500 after:content-[''] after:absolute after:top-0.5 after:left-[2px] after:bg-white after:rounded-full after:h-3.5 after:w-3.5 after:transition-all peer-checked:after:translate-x-3.5" />
                        </label>
                      </div>

                      {pz.enabled && (
                        <div className="space-y-2.5 p-2.5 rounded-md bg-[#0E1117] border border-white/8">
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => setPanZoomSide('start')}
                              className={`flex-1 py-1.5 rounded text-[11px] font-semibold cursor-pointer border ${
                                isStart
                                  ? 'bg-amber-500/20 border-amber-500 text-amber-300'
                                  : 'bg-[#161A23] border-white/10 text-slate-400'
                              }`}
                            >
                              Start
                            </button>
                            <button
                              type="button"
                              onClick={() => updatePz({ lockSame: !pz.lockSame })}
                              title="Keep Start & End zoom equal"
                              className={`px-2 py-1.5 rounded text-[11px] font-bold cursor-pointer border ${
                                pz.lockSame
                                  ? 'bg-sky-500/20 border-sky-400 text-sky-300'
                                  : 'bg-[#161A23] border-white/10 text-slate-400'
                              }`}
                            >
                              =
                            </button>
                            <button
                              type="button"
                              disabled={pz.lockSame}
                              onClick={() => setPanZoomSide('end')}
                              className={`flex-1 py-1.5 rounded text-[11px] font-semibold cursor-pointer border disabled:opacity-40 ${
                                !isStart
                                  ? 'bg-amber-500/20 border-amber-500 text-amber-300'
                                  : 'bg-[#161A23] border-white/10 text-slate-400'
                              }`}
                            >
                              End
                            </button>
                            <button
                              type="button"
                              disabled={pz.lockSame}
                              title="Swap Start & End"
                              onClick={() =>
                                updatePz({
                                  startScale: pz.endScale,
                                  startX: pz.endX,
                                  startY: pz.endY,
                                  endScale: pz.startScale,
                                  endX: pz.startX,
                                  endY: pz.startY,
                                })
                              }
                              className="p-1.5 rounded bg-[#161A23] border border-white/10 text-slate-300 hover:text-white disabled:opacity-35 cursor-pointer"
                            >
                              <ArrowLeftRight className="w-3.5 h-3.5" />
                            </button>
                          </div>

                          <SliderRow
                            label={pz.lockSame ? 'Constant Zoom' : isStart ? 'Start Zoom' : 'End Zoom'}
                            value={Math.round(activeScale * 100)}
                            min={50}
                            max={400}
                            unit="%"
                            onChange={(val) =>
                              updatePz(isStart ? { startScale: val / 100 } : { endScale: val / 100 })
                            }
                          />

                          <div className="grid grid-cols-2 gap-2">
                            <SliderRow
                              label="Pan X"
                              value={Math.round(activeX * 100)}
                              min={-100}
                              max={100}
                              unit="%"
                              onChange={(val) =>
                                updatePz(isStart ? { startX: val / 100 } : { endX: val / 100 })
                              }
                            />
                            <SliderRow
                              label="Pan Y"
                              value={Math.round(activeY * 100)}
                              min={-100}
                              max={100}
                              unit="%"
                              onChange={(val) =>
                                updatePz(isStart ? { startY: val / 100 } : { endY: val / 100 })
                              }
                            />
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })()}

                {/* Pivot Point (Anchor) Section */}
                <div className="pt-3 border-t border-white/8 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-1.5">
                      <Crosshair className="w-3.5 h-3.5 text-sky-400" />
                      <span className="text-xs font-semibold text-slate-200">Pivot Point (Anchor)</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => applyTransformPatch({ pivotX: 0, pivotY: 0 })}
                      className="text-[11px] text-slate-400 hover:text-sky-400 cursor-pointer"
                    >
                      Center
                    </button>
                  </div>

                  <div className="flex items-center gap-3">
                    <div
                      className="grid grid-cols-3 gap-1 p-1.5 rounded bg-[#0B0D11] border border-white/10 shrink-0"
                      aria-label="Pivot anchor presets"
                    >
                      {PIVOT_GRID_PRESETS.map((pt) => {
                        const isMatch =
                          Math.abs(evaluatedTf.pivotX - pt.px) < 0.08 &&
                          Math.abs(evaluatedTf.pivotY - pt.py) < 0.08;
                        return (
                          <button
                            key={pt.label}
                            type="button"
                            title={`Pivot: ${pt.label}`}
                            onClick={() => applyTransformPatch({ pivotX: pt.px, pivotY: pt.py })}
                            className={`w-5 h-5 rounded-sm flex items-center justify-center cursor-pointer transition-colors ${
                              isMatch
                                ? 'bg-sky-500 text-[#0B0D11]'
                                : 'bg-[#181C26] hover:bg-white/15 text-slate-400'
                            }`}
                          >
                            <span
                              className={`w-1.5 h-1.5 rounded-full ${
                                isMatch ? 'bg-[#0B0D11]' : 'bg-slate-400'
                              }`}
                            />
                          </button>
                        );
                      })}
                    </div>

                    <div className="flex-1 space-y-2 min-w-0">
                      <SliderRow
                        label="Pivot X"
                        value={Math.round(evaluatedTf.pivotX * 100)}
                        min={-150}
                        max={150}
                        unit="%"
                        onChange={(val) => applyTransformPatch({ pivotX: val / 100 })}
                      />
                      <SliderRow
                        label="Pivot Y"
                        value={Math.round(evaluatedTf.pivotY * 100)}
                        min={-150}
                        max={150}
                        unit="%"
                        onChange={(val) => applyTransformPatch({ pivotY: val / 100 })}
                      />
                    </div>
                  </div>
                  <p className="text-[10px] text-slate-400 leading-snug">
                    Rotation and scaling orbit around the cyan pivot crosshair. Drag the crosshair directly on the video frame.
                  </p>
                </div>

                {/* Keyframe Animation Section */}
                <div className="pt-3 border-t border-white/8 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-1.5">
                      <Diamond className="w-3.5 h-3.5 text-amber-400" />
                      <span className="text-xs font-semibold text-slate-200">Keyframe Animation</span>
                    </div>
                    <span className="text-[10px] font-mono-tabular text-slate-400">
                      @{localTime.toFixed(2)}s
                    </span>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      disabled={!prevKf}
                      onClick={() => prevKf && onSeek(selectedClip.startTime + prevKf.time)}
                      title="Previous Keyframe"
                      className="p-1.5 rounded bg-[#161A23] border border-white/10 text-slate-200 hover:bg-white/10 disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer"
                    >
                      <ChevronLeft className="w-3.5 h-3.5" />
                    </button>

                    <button
                      type="button"
                      onClick={handleToggleOrUpdateKeyframe}
                      className={`flex-1 py-1.5 px-2.5 rounded text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                        activeKf
                          ? 'bg-sky-500/20 border border-sky-400/50 text-sky-300 hover:bg-rose-500/20 hover:border-rose-400/50 hover:text-rose-300'
                          : 'bg-amber-500 hover:bg-amber-400 text-[#0B0D11]'
                      }`}
                    >
                      <Diamond className="w-3.5 h-3.5" />
                      <span>{activeKf ? 'Remove Keyframe' : 'Add Keyframe'}</span>
                    </button>

                    <button
                      type="button"
                      disabled={!nextKf}
                      onClick={() => nextKf && onSeek(selectedClip.startTime + nextKf.time)}
                      title="Next Keyframe"
                      className="p-1.5 rounded bg-[#161A23] border border-white/10 text-slate-200 hover:bg-white/10 disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer"
                    >
                      <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <div className="flex items-center justify-between gap-2">
                    <label className="text-[11px] text-slate-400 shrink-0">Curve Easing</label>
                    <select
                      value={activeKf ? activeKf.easing : defaultEasing}
                      onChange={(e) => {
                        const easing = e.target.value as KeyframeEasing;
                        setDefaultEasing(easing);
                        if (activeKf) {
                          onUpdateClip(selectedClip.id, (c) => ({
                            ...c,
                            keyframes: (c.keyframes || []).map((k) =>
                              k.id === activeKf.id ? { ...k, easing } : k
                            ),
                          }));
                        }
                      }}
                      className="flex-1 px-2 py-1 rounded bg-[#0B0D11] border border-white/10 text-xs text-slate-200"
                    >
                      {EASING_OPTIONS.map((o) => (
                        <option key={o.value} value={o.value}>
                          {o.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  {sortedKeyframes.length > 0 && (
                    <div className="space-y-1 max-h-36 overflow-y-auto pr-0.5">
                      {sortedKeyframes.map((kf) => {
                        const isCur = Math.abs(kf.time - localTime) <= 0.08;
                        return (
                          <div
                            key={kf.id}
                            className={`flex items-center justify-between gap-1.5 px-2 py-1 rounded border text-[11px] ${
                              isCur
                                ? 'bg-sky-500/15 border-sky-400/50 text-sky-200'
                                : 'bg-[#0B0D11] border-white/8 text-slate-300'
                            }`}
                          >
                            <button
                              type="button"
                              onClick={() => onSeek(selectedClip.startTime + kf.time)}
                              className="flex-1 text-left font-mono-tabular truncate cursor-pointer flex items-center gap-1.5"
                            >
                              <Diamond className="w-2.5 h-2.5 text-amber-400 shrink-0" />
                              <span>{kf.time.toFixed(2)}s</span>
                              <span className="text-slate-500">·</span>
                              <span>{Math.round(kf.scale * 100)}%</span>
                              <span className="text-slate-500">·</span>
                              <span>{Math.round(kf.rotation)}°</span>
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                onUpdateClip(selectedClip.id, (c) => ({
                                  ...c,
                                  keyframes: (c.keyframes || []).filter((k) => k.id !== kf.id),
                                }))
                              }
                              title="Delete Keyframe"
                              className="p-0.5 text-slate-500 hover:text-rose-400 cursor-pointer"
                            >
                              <X className="w-3 h-3" />
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* KineMaster & CapCut Animations (In / Out / Overall) with live previews */}
                <div className="pt-3 border-t border-white/8 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-slate-200">
                      Animations
                    </span>
                    <span className="text-[10px] text-slate-400">
                      KineMaster · CapCut
                    </span>
                  </div>

                  {/* Segmented In / Out / Overall Tabs */}
                  <div className="grid grid-cols-3 gap-1 bg-[#0B0D11] p-1 rounded-md border border-white/8">
                    {([
                      { id: 'in', label: 'In' },
                      { id: 'out', label: 'Out' },
                      { id: 'overall', label: 'Overall' },
                    ] as const).map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => setAnimTab(m.id)}
                        className={`py-1 rounded text-[11px] font-semibold cursor-pointer transition-colors ${
                          animTab === m.id
                            ? 'bg-amber-500 text-[#0B0D11]'
                            : 'text-slate-300 hover:text-white'
                        }`}
                      >
                        {m.label}
                      </button>
                    ))}
                  </div>

                  {animTab !== 'overall' ? (
                    <>
                      <div className="flex flex-wrap gap-1">
                        {ANIMATION_CATEGORIES.map((cat) => (
                          <button
                            key={cat}
                            type="button"
                            onClick={() => setAnimCategory(cat)}
                            className={`px-2 py-0.5 rounded text-[10px] font-medium cursor-pointer whitespace-nowrap ${
                              animCategory === cat
                                ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                                : 'bg-[#161A23] text-slate-400 hover:text-white border border-transparent'
                            }`}
                          >
                            {cat}
                          </button>
                        ))}
                      </div>

                      <div className="grid grid-cols-3 gap-1.5 max-h-56 overflow-y-auto pr-0.5">
                        {filteredAnimOptions.map((item) => {
                          const currentVal =
                            animTab === 'in' ? selectedClip.inAnimation : selectedClip.outAnimation;
                          const isSelected = currentVal === item.value;
                          return (
                            <button
                              key={`${animTab}_${item.value}`}
                              type="button"
                              onClick={() =>
                                onUpdateClip(selectedClip.id, (c) =>
                                  animTab === 'in'
                                    ? {
                                        ...c,
                                        inAnimation: item.value as AnimationPreset,
                                        inAnimDuration: c.inAnimDuration > 0 ? c.inAnimDuration : 0.45,
                                      }
                                    : {
                                        ...c,
                                        outAnimation: item.value as AnimationPreset,
                                        outAnimDuration: c.outAnimDuration > 0 ? c.outAnimDuration : 0.45,
                                      }
                                )
                              }
                              className={`p-1 rounded border text-center cursor-pointer transition-colors ${
                                isSelected
                                  ? 'border-amber-500 bg-amber-500/15'
                                  : 'border-white/8 bg-[#161A23] hover:border-white/25'
                              }`}
                            >
                              <div className="aspect-[16/10] rounded overflow-hidden bg-[#0B0D11] mb-1">
                                <AnimationPreviewTile
                                  mode={animTab}
                                  preset={item.value}
                                  width={84}
                                  height={52}
                                />
                              </div>
                              <span className="text-[10px] font-medium text-slate-100 block truncate">
                                {item.label}
                              </span>
                            </button>
                          );
                        })}
                      </div>

                      <SliderRow
                        label={animTab === 'in' ? 'In Duration' : 'Out Duration'}
                        value={
                          Math.round(
                            (animTab === 'in'
                              ? selectedClip.inAnimDuration
                              : selectedClip.outAnimDuration) * 10
                          ) / 10
                        }
                        min={0.1}
                        max={2.5}
                        step={0.1}
                        unit="s"
                        onChange={(val) =>
                          onUpdateClip(selectedClip.id, (c) =>
                            animTab === 'in'
                              ? { ...c, inAnimDuration: val }
                              : { ...c, outAnimDuration: val }
                          )
                        }
                      />
                    </>
                  ) : (
                    <>
                      <div className="grid grid-cols-3 gap-1.5 max-h-56 overflow-y-auto pr-0.5">
                        {OVERALL_ANIMATIONS.map((item) => {
                          const isSelected = (selectedClip.overallAnimation || 'none') === item.value;
                          return (
                            <button
                              key={`ov_${item.value}`}
                              type="button"
                              onClick={() =>
                                onUpdateClip(selectedClip.id, (c) => ({
                                  ...c,
                                  overallAnimation: item.value as OverallAnimationPreset,
                                  overallAnimSpeed: c.overallAnimSpeed || 1,
                                }))
                              }
                              className={`p-1 rounded border text-center cursor-pointer transition-colors ${
                                isSelected
                                  ? 'border-amber-500 bg-amber-500/15'
                                  : 'border-white/8 bg-[#161A23] hover:border-white/25'
                              }`}
                            >
                              <div className="aspect-[16/10] rounded overflow-hidden bg-[#0B0D11] mb-1">
                                <AnimationPreviewTile
                                  mode="overall"
                                  preset={item.value}
                                  width={84}
                                  height={52}
                                />
                              </div>
                              <span className="text-[10px] font-medium text-slate-100 block truncate">
                                {item.label}
                              </span>
                            </button>
                          );
                        })}
                      </div>

                      <SliderRow
                        label="Loop Speed"
                        value={selectedClip.overallAnimSpeed ?? 1}
                        min={0.25}
                        max={3}
                        step={0.05}
                        unit="x"
                        onChange={(val) =>
                          onUpdateClip(selectedClip.id, (c) => ({ ...c, overallAnimSpeed: val }))
                        }
                      />
                    </>
                  )}
                </div>

                {isMainTrackClip && (
                  <div className="pt-3 border-t border-white/8 space-y-2">
                    <span className="text-xs font-semibold text-slate-200 block">
                      Incoming Transition
                    </span>
                    <select
                      value={selectedClip.transitionIn.type}
                      onChange={(e) =>
                        onUpdateClip(selectedClip.id, (c) => ({
                          ...c,
                          transitionIn: {
                            ...c.transitionIn,
                            type: e.target.value as TransitionType,
                          },
                        }))
                      }
                      className="w-full px-2 py-1.5 rounded bg-[#0B0D11] border border-white/10 text-xs text-slate-200"
                    >
                      {TRANSITION_PRESETS.map((tr) => (
                        <option key={tr.type} value={tr.type}>
                          {tr.label}
                        </option>
                      ))}
                    </select>
                    {selectedClip.transitionIn.type !== 'none' && (
                      <SliderRow
                        label="Transition Duration"
                        value={Math.round(selectedClip.transitionIn.duration * 10) / 10}
                        min={0.2}
                        max={2.5}
                        step={0.1}
                        unit="s"
                        onChange={(val) =>
                          onUpdateClip(selectedClip.id, (c) => ({
                            ...c,
                            transitionIn: { ...c.transitionIn, duration: val },
                          }))
                        }
                      />
                    )}
                  </div>
                )}
              </div>
            )}

            {/* Speed & Audio Controls */}
            {(selectedClip.kind === 'video' || selectedClip.kind === 'audio') && (
              <div className="pt-3 border-t border-white/8 space-y-3">
                <span className="text-xs font-semibold text-slate-200 block">Speed & Audio</span>
                <SliderRow
                  label="Playback Speed"
                  value={selectedClip.speed}
                  min={0.25}
                  max={3}
                  step={0.05}
                  unit="x"
                  onChange={(val) =>
                    onUpdateClip(selectedClip.id, (c) => ({ ...c, speed: val }))
                  }
                />
                <SliderRow
                  label="Volume"
                  value={selectedClip.volume}
                  min={0}
                  max={200}
                  unit="%"
                  onChange={(val) =>
                    onUpdateClip(selectedClip.id, (c) => ({ ...c, volume: val }))
                  }
                />
                {selectedClip.kind === 'audio' && (
                  <div className="grid grid-cols-2 gap-2">
                    <SliderRow
                      label="Fade In"
                      value={selectedClip.fadeIn}
                      min={0}
                      max={4}
                      step={0.1}
                      unit="s"
                      onChange={(val) =>
                        onUpdateClip(selectedClip.id, (c) => ({ ...c, fadeIn: val }))
                      }
                    />
                    <SliderRow
                      label="Fade Out"
                      value={selectedClip.fadeOut}
                      min={0}
                      max={4}
                      step={0.1}
                      unit="s"
                      onChange={(val) =>
                        onUpdateClip(selectedClip.id, (c) => ({ ...c, fadeOut: val }))
                      }
                    />
                  </div>
                )}
              </div>
            )}

            {/* Sticker Color Customization */}
            {selectedClip.kind === 'sticker' && selectedClip.sticker && (
              <div className="pt-3 border-t border-white/8 space-y-3">
                <span className="text-xs font-semibold text-slate-200 block">Sticker Styling</span>
                <div className="flex items-center gap-3">
                  <div className="flex-1">
                    <label className="text-[11px] text-slate-400 block mb-1">Primary</label>
                    <input
                      type="color"
                      value={selectedClip.sticker.primaryColor}
                      onChange={(e) =>
                        onUpdateClip(selectedClip.id, (c) => ({
                          ...c,
                          sticker: c.sticker ? { ...c.sticker, primaryColor: e.target.value } : undefined,
                        }))
                      }
                      className="w-full h-7 rounded bg-transparent border border-white/10 cursor-pointer"
                    />
                  </div>
                  <div className="flex-1">
                    <label className="text-[11px] text-slate-400 block mb-1">Secondary</label>
                    <input
                      type="color"
                      value={selectedClip.sticker.secondaryColor}
                      onChange={(e) =>
                        onUpdateClip(selectedClip.id, (c) => ({
                          ...c,
                          sticker: c.sticker ? { ...c.sticker, secondaryColor: e.target.value } : undefined,
                        }))
                      }
                      className="w-full h-7 rounded bg-transparent border border-white/10 cursor-pointer"
                    />
                  </div>
                </div>
                {selectedClip.sticker.label !== undefined && (
                  <div>
                    <label className="text-[11px] text-slate-400 block mb-1">Badge Label</label>
                    <input
                      type="text"
                      value={selectedClip.sticker.label}
                      onChange={(e) =>
                        onUpdateClip(selectedClip.id, (c) => ({
                          ...c,
                          sticker: c.sticker ? { ...c.sticker, label: e.target.value } : undefined,
                        }))
                      }
                      className="w-full px-2.5 py-1.5 rounded bg-[#0B0D11] border border-white/10 text-xs text-white"
                    />
                  </div>
                )}
              </div>
            )}
          </>
          );
        })()}

        {activeTab === 'text' && selectedClip.text && (
          <div className="space-y-3">
            <div>
              <label className="text-[11px] text-slate-400 block mb-1">Text Content</label>
              <textarea
                ref={textAreaRef}
                rows={3}
                value={selectedClip.text.content}
                placeholder="Type your text..."
                onChange={(e) =>
                  onUpdateClip(selectedClip.id, (c) => ({
                    ...c,
                    text: c.text ? { ...c.text, content: e.target.value } : undefined,
                  }))
                }
                className="w-full px-2.5 py-2 rounded bg-[#0B0D11] border border-white/10 text-xs text-white focus:outline-none focus:border-amber-500 resize-none"
              />
            </div>

            {/* Microsoft Word + Custom Font Family Browser */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label className="text-[11px] text-slate-400">
                  Font Family ({allFonts.length} available)
                </label>
                {onImportFonts && (
                  <>
                    <input
                      ref={fontInputRef}
                      type="file"
                      multiple
                      accept={FONT_FILE_INPUT_ACCEPT}
                      className="hidden"
                      onChange={(e) => {
                        const picked = e.target.files ? Array.from(e.target.files) : [];
                        e.target.value = '';
                        if (picked.length > 0) {
                          onImportFonts(picked);
                        }
                      }}
                    />
                    <button
                      type="button"
                      onClick={() => fontInputRef.current?.click()}
                      className="text-[11px] font-medium text-amber-400 hover:text-amber-300 flex items-center gap-1 cursor-pointer"
                    >
                      <Upload className="w-3 h-3" />
                      <span>Import Font</span>
                    </button>
                  </>
                )}
              </div>

              <button
                type="button"
                onClick={() => setFontPickerOpen((v) => !v)}
                className="w-full px-2.5 py-2 rounded bg-[#0B0D11] border border-white/12 hover:border-amber-500/60 text-left flex items-center justify-between gap-2 cursor-pointer"
              >
                <span
                  className="text-sm text-white truncate"
                  style={{ fontFamily: buildCanvasFontCss(selectedClip.text.fontFamily) }}
                >
                  {selectedClip.text.fontFamily}
                </span>
                <ChevronDown
                  className={`w-4 h-4 text-slate-400 shrink-0 transition-transform ${
                    fontPickerOpen ? 'rotate-180' : ''
                  }`}
                />
              </button>

              {fontPickerOpen && (
                <div className="rounded-md bg-[#0B0D11] border border-white/12 p-2 space-y-2">
                  <div className="relative">
                    <Search className="w-3.5 h-3.5 text-slate-500 absolute left-2 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={fontSearch}
                      onChange={(e) => setFontSearch(e.target.value)}
                      placeholder="Search Calibri, Aptos, Times New Roman..."
                      className="w-full pl-7 pr-2 py-1 rounded bg-[#161A23] border border-white/10 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-amber-500"
                    />
                  </div>

                  <div className="flex flex-wrap gap-1">
                    {FONT_CATEGORIES.map((cat) => (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => setFontCategory(cat)}
                        className={`px-1.5 py-0.5 rounded text-[10px] font-medium cursor-pointer whitespace-nowrap ${
                          fontCategory === cat
                            ? 'bg-amber-500 text-[#0B0D11]'
                            : 'bg-[#161A23] text-slate-300 hover:text-white'
                        }`}
                      >
                        {cat === 'MS Word Sans'
                          ? 'Word Sans'
                          : cat === 'MS Word Serif'
                            ? 'Word Serif'
                            : cat === 'Display & Script'
                              ? 'Script'
                              : cat === 'MS Word Mono'
                                ? 'Word Mono'
                                : cat === 'Custom'
                                  ? `My Fonts (${customFonts.length})`
                                  : cat}
                      </button>
                    ))}
                  </div>

                  <div className="max-h-48 overflow-y-auto divide-y divide-white/[0.04] pr-0.5">
                    {filteredFonts.length === 0 ? (
                      <div className="py-4 text-center space-y-1.5">
                        <p className="text-[11px] text-slate-400">
                          {fontCategory === 'Custom'
                            ? 'No custom fonts imported yet.'
                            : 'No matching fonts found.'}
                        </p>
                        {fontCategory === 'Custom' && onImportFonts && (
                          <button
                            type="button"
                            onClick={() => fontInputRef.current?.click()}
                            className="px-2.5 py-1 rounded bg-amber-500 text-[#0B0D11] text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                          >
                            <Plus className="w-3 h-3" />
                            <span>Upload .ttf / .otf / .woff</span>
                          </button>
                        )}
                      </div>
                    ) : (
                      filteredFonts.map((f) => {
                        const selected =
                          selectedClip.text?.fontFamily.toLowerCase() === f.family.toLowerCase();
                        return (
                          <div
                            key={`${f.category}_${f.family}_${f.customId || ''}`}
                            className={`flex items-center justify-between gap-1 px-2 py-1.5 rounded cursor-pointer ${
                              selected ? 'bg-amber-500/15 text-amber-300' : 'hover:bg-white/[0.04]'
                            }`}
                          >
                            <button
                              type="button"
                              onClick={() => {
                                onUpdateClip(selectedClip.id, (c) => ({
                                  ...c,
                                  text: c.text ? { ...c.text, fontFamily: f.family } : undefined,
                                }));
                                setFontPickerOpen(false);
                              }}
                              className="flex-1 min-w-0 text-left flex items-center justify-between gap-2 cursor-pointer"
                            >
                              <span
                                className="text-xs text-slate-100 truncate"
                                style={{ fontFamily: buildCanvasFontCss(f.family) }}
                              >
                                {f.label}
                              </span>
                              <span className="text-[9px] text-slate-500 shrink-0">
                                {f.isCustom ? 'Imported' : f.category.replace('MS Word ', '')}
                              </span>
                            </button>
                            {f.isCustom && f.customId && onDeleteCustomFont && (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  onDeleteCustomFont(f.customId!);
                                }}
                                title="Delete imported font"
                                className="p-1 text-slate-500 hover:text-rose-400 cursor-pointer shrink-0"
                              >
                                <Trash2 className="w-3 h-3" />
                              </button>
                            )}
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>
              )}
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="text-[11px] text-slate-400 block mb-1">Weight</label>
                <select
                  value={selectedClip.text.fontWeight}
                  onChange={(e) =>
                    onUpdateClip(selectedClip.id, (c) => ({
                      ...c,
                      text: c.text
                        ? { ...c.text, fontWeight: parseInt(e.target.value, 10) }
                        : undefined,
                    }))
                  }
                  className="w-full px-2 py-1.5 rounded bg-[#0B0D11] border border-white/10 text-xs text-slate-200"
                >
                  <option value={300}>Light (300)</option>
                  <option value={400}>Regular (400)</option>
                  <option value={600}>SemiBold (600)</option>
                  <option value={700}>Bold (700)</option>
                  <option value={800}>Heavy (800)</option>
                </select>
              </div>
              <div>
                <label className="text-[11px] text-slate-400 block mb-1">Align</label>
                <select
                  value={selectedClip.text.align}
                  onChange={(e) =>
                    onUpdateClip(selectedClip.id, (c) => ({
                      ...c,
                      text: c.text
                        ? { ...c.text, align: e.target.value as 'left' | 'center' | 'right' }
                        : undefined,
                    }))
                  }
                  className="w-full px-2 py-1.5 rounded bg-[#0B0D11] border border-white/10 text-xs text-slate-200"
                >
                  <option value="left">Left</option>
                  <option value="center">Center</option>
                  <option value="right">Right</option>
                </select>
              </div>
            </div>

            <SliderRow
              label="Font Size"
              value={selectedClip.text.fontSize}
              min={16}
              max={140}
              unit="px"
              onChange={(val) =>
                onUpdateClip(selectedClip.id, (c) => ({
                  ...c,
                  text: c.text ? { ...c.text, fontSize: val } : undefined,
                }))
              }
            />

            <SliderRow
              label="Letter Spacing"
              value={selectedClip.text.letterSpacing}
              min={-4}
              max={24}
              step={0.5}
              unit="px"
              onChange={(val) =>
                onUpdateClip(selectedClip.id, (c) => ({
                  ...c,
                  text: c.text ? { ...c.text, letterSpacing: val } : undefined,
                }))
              }
            />

            <div className="grid grid-cols-3 gap-2">
              <div>
                <label className="text-[11px] text-slate-400 block mb-1">Text</label>
                <input
                  type="color"
                  value={selectedClip.text.color}
                  onChange={(e) =>
                    onUpdateClip(selectedClip.id, (c) => ({
                      ...c,
                      text: c.text ? { ...c.text, color: e.target.value } : undefined,
                    }))
                  }
                  className="w-full h-7 rounded bg-transparent border border-white/10 cursor-pointer"
                />
              </div>
              <div>
                <label className="text-[11px] text-slate-400 block mb-1">Backdrop</label>
                <input
                  type="color"
                  value={selectedClip.text.bgColor}
                  onChange={(e) =>
                    onUpdateClip(selectedClip.id, (c) => ({
                      ...c,
                      text: c.text ? { ...c.text, bgColor: e.target.value } : undefined,
                    }))
                  }
                  className="w-full h-7 rounded bg-transparent border border-white/10 cursor-pointer"
                />
              </div>
              <div>
                <label className="text-[11px] text-slate-400 block mb-1">Outline</label>
                <input
                  type="color"
                  value={selectedClip.text.strokeColor}
                  onChange={(e) =>
                    onUpdateClip(selectedClip.id, (c) => ({
                      ...c,
                      text: c.text ? { ...c.text, strokeColor: e.target.value } : undefined,
                    }))
                  }
                  className="w-full h-7 rounded bg-transparent border border-white/10 cursor-pointer"
                />
              </div>
            </div>

            <SliderRow
              label="Backdrop Opacity"
              value={Math.round(selectedClip.text.bgOpacity * 100)}
              min={0}
              max={100}
              unit="%"
              onChange={(val) =>
                onUpdateClip(selectedClip.id, (c) => ({
                  ...c,
                  text: c.text ? { ...c.text, bgOpacity: val / 100 } : undefined,
                }))
              }
            />

            <SliderRow
              label="Outline Width"
              value={selectedClip.text.strokeWidth}
              min={0}
              max={12}
              unit="px"
              onChange={(val) =>
                onUpdateClip(selectedClip.id, (c) => ({
                  ...c,
                  text: c.text ? { ...c.text, strokeWidth: val } : undefined,
                }))
              }
            />

            {/* Saved Custom Text Formats */}
            {onSaveCustomTextFormat && (
              <div className="pt-3 border-t border-white/8 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-200">
                    Saved Text Formats
                  </span>
                  <span className="text-[10px] text-slate-400 font-mono-tabular">
                    {customTextFormats.length} saved
                  </span>
                </div>

                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (!selectedClip.text) return;
                    const trimmed = formatNameInput.trim();
                    const finalName =
                      trimmed || `Format ${customTextFormats.length + 1}`;
                    onSaveCustomTextFormat(finalName, selectedClip.text);
                    setFormatNameInput('');
                    setFormatSavedFlash(true);
                    window.setTimeout(() => setFormatSavedFlash(false), 1500);
                  }}
                  className="flex items-center gap-1.5"
                >
                  <input
                    type="text"
                    value={formatNameInput}
                    onChange={(e) => setFormatNameInput(e.target.value)}
                    placeholder="Name this style (e.g. Neon Title)..."
                    className="flex-1 min-w-0 px-2 py-1.5 rounded bg-[#0B0D11] border border-white/10 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-amber-500"
                  />
                  <button
                    type="submit"
                    className="px-2.5 py-1.5 rounded bg-amber-500 hover:bg-amber-400 text-[#0B0D11] text-[11px] font-semibold flex items-center gap-1 shrink-0 cursor-pointer transition-colors"
                  >
                    {formatSavedFlash ? (
                      <>
                        <Check className="w-3.5 h-3.5" />
                        <span>Saved</span>
                      </>
                    ) : (
                      <>
                        <Save className="w-3.5 h-3.5" />
                        <span>Save</span>
                      </>
                    )}
                  </button>
                </form>

                {customTextFormats.length === 0 ? (
                  <p className="text-[11px] text-slate-400 leading-relaxed">
                    Save your current font, colors, outline, backdrop, spacing, and alignment to reuse anywhere with one tap.
                  </p>
                ) : (
                  <div className="space-y-1.5 max-h-52 overflow-y-auto pr-0.5">
                    {customTextFormats.map((fmt) => {
                      const rawHex = fmt.style.bgColor.replace('#', '');
                      const hex =
                        rawHex.length === 3
                          ? rawHex
                              .split('')
                              .map((ch) => ch + ch)
                              .join('')
                          : rawHex;
                      const r = parseInt(hex.slice(0, 2) || '0', 16) || 0;
                      const g = parseInt(hex.slice(2, 4) || '0', 16) || 0;
                      const b = parseInt(hex.slice(4, 6) || '0', 16) || 0;
                      const bgCss = `rgba(${r}, ${g}, ${b}, ${Math.max(0, Math.min(1, fmt.style.bgOpacity))})`;
                      return (
                        <div
                          key={fmt.id}
                          className="flex items-center gap-1.5 p-2 rounded-md bg-[#161A23] hover:bg-[#1D222E] border border-white/8 hover:border-amber-500/45 transition-colors"
                        >
                          <button
                            type="button"
                            onClick={() =>
                              onUpdateClip(selectedClip.id, (c) => ({
                                ...c,
                                text: c.text
                                  ? {
                                      ...fmt.style,
                                      content: c.text.content,
                                    }
                                  : undefined,
                              }))
                            }
                            title={`Apply "${fmt.name}" to current text`}
                            className="flex-1 min-w-0 text-left cursor-pointer space-y-1"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-[11px] font-semibold text-slate-100 truncate">
                                {fmt.name}
                              </span>
                              <span className="text-[9px] text-slate-400 truncate shrink-0">
                                {fmt.style.fontFamily}
                              </span>
                            </div>
                            <div className="rounded px-2 py-0.5 bg-[#0B0D11]/80 inline-flex max-w-full overflow-hidden">
                              <span
                                className="text-xs truncate px-1.5 py-0.5 rounded-sm leading-tight"
                                style={{
                                  fontFamily: buildCanvasFontCss(fmt.style.fontFamily),
                                  fontWeight: fmt.style.fontWeight,
                                  color: fmt.style.color,
                                  backgroundColor: bgCss,
                                  letterSpacing: `${Math.min(4, fmt.style.letterSpacing * 0.4)}px`,
                                  WebkitTextStroke:
                                    fmt.style.strokeWidth > 0
                                      ? `${Math.min(2, fmt.style.strokeWidth * 0.35)}px ${fmt.style.strokeColor}`
                                      : undefined,
                                }}
                              >
                                {fmt.sampleText || selectedClip.text?.content || 'Sample Text'}
                              </span>
                            </div>
                          </button>

                          {onDeleteCustomTextFormat && (
                            <button
                              type="button"
                              onClick={() => onDeleteCustomTextFormat(fmt.id)}
                              title={`Delete "${fmt.name}"`}
                              aria-label={`Delete ${fmt.name}`}
                              className="p-1.5 rounded text-slate-400 hover:text-rose-400 hover:bg-rose-500/10 cursor-pointer shrink-0"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {activeTab === 'color' && isMediaVisual && (
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-200">Color Grading</span>
              <button
                type="button"
                onClick={() =>
                  onUpdateClip(selectedClip.id, (c) => ({ ...c, color: createDefaultColor() }))
                }
                className="text-[11px] text-slate-400 hover:text-amber-400 flex items-center gap-1 cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" />
                Reset
              </button>
            </div>

            <SliderRow
              label="Brightness"
              value={selectedClip.color.brightness}
              min={-70}
              max={70}
              onChange={(val) =>
                onUpdateClip(selectedClip.id, (c) => ({
                  ...c,
                  color: { ...c.color, preset: 'none', brightness: val },
                }))
              }
            />
            <SliderRow
              label="Contrast"
              value={selectedClip.color.contrast}
              min={-70}
              max={80}
              onChange={(val) =>
                onUpdateClip(selectedClip.id, (c) => ({
                  ...c,
                  color: { ...c.color, preset: 'none', contrast: val },
                }))
              }
            />
            <SliderRow
              label="Saturation"
              value={selectedClip.color.saturation}
              min={-100}
              max={100}
              onChange={(val) =>
                onUpdateClip(selectedClip.id, (c) => ({
                  ...c,
                  color: { ...c.color, preset: 'none', saturation: val },
                }))
              }
            />
            <SliderRow
              label="Hue Shift"
              value={selectedClip.color.hue}
              min={-180}
              max={180}
              unit="°"
              onChange={(val) =>
                onUpdateClip(selectedClip.id, (c) => ({
                  ...c,
                  color: { ...c.color, preset: 'none', hue: val },
                }))
              }
            />
            <SliderRow
              label="Vignette"
              value={selectedClip.color.vignette}
              min={0}
              max={100}
              unit="%"
              onChange={(val) =>
                onUpdateClip(selectedClip.id, (c) => ({
                  ...c,
                  color: { ...c.color, vignette: val },
                }))
              }
            />
            <SliderRow
              label="Soft Blur"
              value={selectedClip.color.blur}
              min={0}
              max={16}
              step={0.5}
              unit="px"
              onChange={(val) =>
                onUpdateClip(selectedClip.id, (c) => ({
                  ...c,
                  color: { ...c.color, blur: val },
                }))
              }
            />
          </div>
        )}

        {activeTab === 'fx' && isVisual && (
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-200">Active Clip Effects</span>
              {(selectedClip.effects || []).length > 0 && (
                <button
                  type="button"
                  onClick={() =>
                    onUpdateClip(selectedClip.id, (c) => ({ ...c, effects: [] }))
                  }
                  className="text-[11px] text-rose-400 hover:text-rose-300 cursor-pointer"
                >
                  Clear All
                </button>
              )}
            </div>

            {(selectedClip.effects || []).length === 0 ? (
              <div className="p-4 rounded-md bg-[#161A23] border border-white/8 text-center space-y-1.5">
                <p className="text-xs text-slate-300 font-medium">No Effects Applied</p>
                <p className="text-[11px] text-slate-400 leading-relaxed">
                  Open the Effects tab on the left drawer to stack Glitch, VHS, Light Leak, Anime,
                  Snow, Blur, Kaleidoscope, and 60+ free effects onto this clip.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {(selectedClip.effects || []).map((fx) => (
                  <div
                    key={fx.id}
                    className="p-3 rounded-md bg-[#161A23] border border-white/8 space-y-2.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <label className="flex items-center gap-2 text-xs font-semibold text-slate-100 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={fx.enabled}
                          onChange={(e) =>
                            onUpdateClip(selectedClip.id, (c) => ({
                              ...c,
                              effects: (c.effects || []).map((item) =>
                                item.id === fx.id ? { ...item, enabled: e.target.checked } : item
                              ),
                            }))
                          }
                          className="accent-amber-500 w-3.5 h-3.5"
                        />
                        <span className="capitalize">{fx.type.replace(/([A-Z])/g, ' $1')}</span>
                      </label>

                      <button
                        type="button"
                        onClick={() =>
                          onUpdateClip(selectedClip.id, (c) => ({
                            ...c,
                            effects: (c.effects || []).filter((item) => item.id !== fx.id),
                          }))
                        }
                        className="text-[11px] text-rose-400 hover:text-rose-300 cursor-pointer"
                      >
                        Remove
                      </button>
                    </div>

                    <SliderRow
                      label="Intensity"
                      value={fx.intensity}
                      min={0}
                      max={100}
                      unit="%"
                      onChange={(val) =>
                        onUpdateClip(selectedClip.id, (c) => ({
                          ...c,
                          effects: (c.effects || []).map((item) =>
                            item.id === fx.id ? { ...item, intensity: val } : item
                          ),
                        }))
                      }
                    />

                    <SliderRow
                      label="Speed"
                      value={fx.speed}
                      min={0.25}
                      max={3}
                      step={0.05}
                      unit="x"
                      onChange={(val) =>
                        onUpdateClip(selectedClip.id, (c) => ({
                          ...c,
                          effects: (c.effects || []).map((item) =>
                            item.id === fx.id ? { ...item, speed: val } : item
                          ),
                        }))
                      }
                    />
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {activeTab === 'ai' && (
          <div className="space-y-4">
            {/* 1. AI Automatic Background Removal */}
            {isMediaVisual && (
              <div className="space-y-2.5 pb-4 border-b border-white/8">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-200">
                    AI Background Removal
                  </span>
                  {selectedClip.aiMask?.enabled && (
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateClip(selectedClip.id, (c) => ({
                          ...c,
                          aiMask: c.aiMask ? { ...c.aiMask, enabled: false } : undefined,
                        }))
                      }
                      className="text-[11px] text-rose-400 hover:text-rose-300 cursor-pointer"
                    >
                      Disable
                    </button>
                  )}
                </div>
                <p className="text-[11px] text-slate-400 leading-relaxed">
                  Automatically isolates the main subject from its background using AI vision segmentation.
                </p>
                <button
                  type="button"
                  disabled={Boolean(aiBusyTask)}
                  onClick={() => onRunBackgroundRemoval(selectedClip.id)}
                  className="w-full py-2 px-3 rounded-md bg-amber-500 hover:bg-amber-400 disabled:opacity-50 text-[#0B0D11] text-xs font-semibold flex items-center justify-center gap-2 cursor-pointer transition-colors"
                >
                  {aiBusyTask === 'bg-remove' ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Eraser className="w-3.5 h-3.5" />
                  )}
                  <span>
                    {aiBusyTask === 'bg-remove'
                      ? 'Detecting Subject...'
                      : selectedClip.aiMask?.enabled
                        ? 'Re-run AI Cutout'
                        : 'Remove Background'}
                  </span>
                </button>

                {selectedClip.aiMask && selectedClip.aiMask.polygon.length > 0 && (
                  <div className="space-y-2.5 pt-2">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="text-slate-400">Subject</span>
                      <span className="text-slate-200 font-medium truncate max-w-40">
                        {selectedClip.aiMask.subjectLabel}
                      </span>
                    </div>
                    <SliderRow
                      label="Edge Feather"
                      value={selectedClip.aiMask.feather}
                      min={0}
                      max={28}
                      unit="px"
                      onChange={(val) =>
                        onUpdateClip(selectedClip.id, (c) => ({
                          ...c,
                          aiMask: c.aiMask ? { ...c.aiMask, enabled: true, feather: val } : undefined,
                        }))
                      }
                    />
                    <SliderRow
                      label="Mask Expand"
                      value={Math.round(selectedClip.aiMask.expand * 100)}
                      min={-20}
                      max={30}
                      unit="%"
                      onChange={(val) =>
                        onUpdateClip(selectedClip.id, (c) => ({
                          ...c,
                          aiMask: c.aiMask ? { ...c.aiMask, enabled: true, expand: val / 100 } : undefined,
                        }))
                      }
                    />
                    <SliderRow
                      label="Edge Color Cleanup"
                      value={selectedClip.aiMask.colorCleanup}
                      min={0}
                      max={60}
                      unit="%"
                      onChange={(val) =>
                        onUpdateClip(selectedClip.id, (c) => ({
                          ...c,
                          aiMask: c.aiMask ? { ...c.aiMask, enabled: true, colorCleanup: val } : undefined,
                        }))
                      }
                    />
                    <label className="flex items-center justify-between text-xs text-slate-300 cursor-pointer pt-1">
                      <span>Invert Cutout</span>
                      <input
                        type="checkbox"
                        checked={selectedClip.aiMask.invert}
                        onChange={(e) =>
                          onUpdateClip(selectedClip.id, (c) => ({
                            ...c,
                            aiMask: c.aiMask ? { ...c.aiMask, invert: e.target.checked } : undefined,
                          }))
                        }
                        className="accent-amber-500 w-3.5 h-3.5"
                      />
                    </label>
                  </div>
                )}
              </div>
            )}

            {/* 2. AI Subtitles from Audio */}
            {isAudioCapable && (
              <div className="space-y-2.5 pb-4 border-b border-white/8">
                <span className="text-xs font-semibold text-slate-200 block">
                  AI Subtitles from Audio
                </span>
                <p className="text-[11px] text-slate-400 leading-relaxed">
                  Transcribes speech from this clip and inserts timed subtitle layers onto the Titles track.
                </p>
                <button
                  type="button"
                  disabled={Boolean(aiBusyTask)}
                  onClick={() => onRunGenerateSubtitles(selectedClip.id)}
                  className="w-full py-2 px-3 rounded-md bg-[#1B202C] hover:bg-[#232938] disabled:opacity-50 border border-white/12 text-slate-100 text-xs font-semibold flex items-center justify-center gap-2 cursor-pointer transition-colors"
                >
                  {aiBusyTask === 'subtitles' ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin text-amber-400" />
                  ) : (
                    <Captions className="w-3.5 h-3.5 text-amber-400" />
                  )}
                  <span>
                    {aiBusyTask === 'subtitles' ? 'Transcribing Audio...' : 'Generate AI Subtitles'}
                  </span>
                </button>
              </div>
            )}

            {/* 3. AI Object Motion Tracking */}
            {isTrackableOverlay && (
              <div className="space-y-2.5 pb-4 border-b border-white/8">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-200">
                    AI Object Tracking
                  </span>
                  {selectedClip.motionTrack?.enabled && (
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateClip(selectedClip.id, (c) => ({
                          ...c,
                          motionTrack: c.motionTrack
                            ? { ...c.motionTrack, enabled: false }
                            : undefined,
                        }))
                      }
                      className="text-[11px] text-rose-400 hover:text-rose-300 cursor-pointer"
                    >
                      Clear Track
                    </button>
                  )}
                </div>
                <p className="text-[11px] text-slate-400 leading-relaxed">
                  Lock this overlay, sticker, or label onto any moving object across the underlying video frames.
                </p>
                <button
                  type="button"
                  disabled={Boolean(aiBusyTask)}
                  onClick={() => onStartPickTrackTarget(selectedClip.id)}
                  className={`w-full py-2 px-3 rounded-md text-xs font-semibold flex items-center justify-center gap-2 cursor-pointer transition-colors ${
                    isPickingTrackTarget
                      ? 'bg-sky-500 text-[#0B0D11]'
                      : 'bg-[#1B202C] hover:bg-[#232938] border border-white/12 text-slate-100'
                  }`}
                >
                  {aiBusyTask === 'track' ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin text-sky-400" />
                  ) : (
                    <Crosshair className="w-3.5 h-3.5 text-sky-400" />
                  )}
                  <span>
                    {aiBusyTask === 'track'
                      ? 'Tracking Across Frames...'
                      : isPickingTrackTarget
                        ? 'Click Target on Preview'
                        : 'Pick Object on Preview'}
                  </span>
                </button>

                {selectedClip.motionTrack && selectedClip.motionTrack.keyframes.length > 0 && (
                  <div className="p-2.5 rounded bg-[#0B0D11] border border-white/8 space-y-1 text-[11px]">
                    <div className="flex items-center justify-between">
                      <span className="text-slate-400">Target</span>
                      <span className="text-sky-300 font-medium truncate max-w-36">
                        {selectedClip.motionTrack.targetLabel}
                      </span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-slate-400">Keyframes</span>
                      <span className="font-mono-tabular text-slate-200">
                        {selectedClip.motionTrack.keyframes.length} points
                      </span>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* 4. Chroma Key (Green Screen) */}
            {isMediaVisual && (
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <span className="text-xs font-semibold text-slate-200 block">Chroma Key</span>
                    <span className="text-[11px] text-slate-400">Remove solid green/blue screen</span>
                  </div>
                  <label className="relative inline-flex items-center cursor-pointer">
                    <input
                      type="checkbox"
                      checked={selectedClip.chromaKey.enabled}
                      onChange={(e) =>
                        onUpdateClip(selectedClip.id, (c) => ({
                          ...c,
                          chromaKey: { ...c.chromaKey, enabled: e.target.checked },
                        }))
                      }
                      className="sr-only peer"
                    />
                    <div className="w-9 h-5 bg-[#232834] rounded-full peer peer-checked:bg-amber-500 after:content-[''] after:absolute after:top-0.5 after:left-[2px] after:bg-white after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:after:translate-x-4" />
                  </label>
                </div>

                {selectedClip.chromaKey.enabled && (
                  <>
                    <div className="flex items-center justify-between">
                      <span className="text-xs text-slate-300">Key Color</span>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            onUpdateClip(selectedClip.id, (c) => ({
                              ...c,
                              chromaKey: { ...c.chromaKey, color: '#00d148' },
                            }))
                          }
                          className="w-5 h-5 rounded bg-[#00d148] border border-white/20 cursor-pointer"
                          title="Green Screen"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            onUpdateClip(selectedClip.id, (c) => ({
                              ...c,
                              chromaKey: { ...c.chromaKey, color: '#0055ff' },
                            }))
                          }
                          className="w-5 h-5 rounded bg-[#0055ff] border border-white/20 cursor-pointer"
                          title="Blue Screen"
                        />
                        <input
                          type="color"
                          value={selectedClip.chromaKey.color}
                          onChange={(e) =>
                            onUpdateClip(selectedClip.id, (c) => ({
                              ...c,
                              chromaKey: { ...c.chromaKey, color: e.target.value },
                            }))
                          }
                          className="w-6 h-6 rounded bg-transparent border border-white/15 cursor-pointer"
                        />
                      </div>
                    </div>

                    <SliderRow
                      label="Similarity"
                      value={selectedClip.chromaKey.similarity}
                      min={1}
                      max={95}
                      unit="%"
                      onChange={(val) =>
                        onUpdateClip(selectedClip.id, (c) => ({
                          ...c,
                          chromaKey: { ...c.chromaKey, similarity: val },
                        }))
                      }
                    />
                    <SliderRow
                      label="Edge Smoothness"
                      value={selectedClip.chromaKey.smoothness}
                      min={0}
                      max={80}
                      unit="%"
                      onChange={(val) =>
                        onUpdateClip(selectedClip.id, (c) => ({
                          ...c,
                          chromaKey: { ...c.chromaKey, smoothness: val },
                        }))
                      }
                    />
                  </>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </aside>
  );
};

interface SliderRowProps {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  unit?: string;
  onChange: (val: number) => void;
}

const SliderRow: React.FC<SliderRowProps> = ({
  label,
  value,
  min,
  max,
  step = 1,
  unit = '',
  onChange,
}) => (
  <div>
    <div className="flex items-center justify-between text-[11px] mb-1">
      <span className="text-slate-400">{label}</span>
      <span className="font-mono-tabular text-slate-200">
        {value}
        {unit}
      </span>
    </div>
    <input
      type="range"
      min={min}
      max={max}
      step={step}
      value={value}
      onChange={(e) => onChange(parseFloat(e.target.value))}
      className="studio-slider w-full"
    />
  </div>
);
