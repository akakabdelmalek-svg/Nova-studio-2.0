import React from 'react';
import { Check, FilePlay, Layers, Mic, Music, PenLine, Plus, SlidersHorizontal } from 'lucide-react';

export type SideActionId = 'media' | 'layers' | 'audio' | 'rec' | 'inspector' | null;

interface SideActionWheelProps {
  activeAction: SideActionId;
  hasSelectedClip?: boolean;
  thumbnailSaved?: boolean;
  onCaptureThumbnail: () => void;
  onSelectMedia: () => void;
  onSelectLayers: () => void;
  onSelectAudio: () => void;
  onSelectRec: () => void;
  onOpenQuickWheel: () => void;
  onSelectInspector: () => void;
}

export const SideActionWheel: React.FC<SideActionWheelProps> = ({
  activeAction,
  hasSelectedClip = false,
  thumbnailSaved = false,
  onCaptureThumbnail,
  onSelectMedia,
  onSelectLayers,
  onSelectAudio,
  onSelectRec,
  onOpenQuickWheel,
  onSelectInspector,
}) => {
  const spokeClass = (active: boolean) =>
    `flex flex-col items-center justify-center gap-0.5 rounded-xl p-1.5 text-[10px] font-medium transition-colors cursor-pointer select-none ${
      active
        ? 'text-amber-400'
        : 'text-slate-200 hover:text-amber-400'
    }`;

  return (
    <aside
      aria-label="KineMaster Media Wheel"
      className="hidden sm:flex w-[172px] md:w-[206px] lg:w-[228px] shrink-0 bg-[#0B0D11] border-l border-white/[0.06] flex-col items-center justify-center px-2 py-1.5 relative select-none overflow-hidden"
    >
      {/* Top-Left Thumbnail Capture Button (matches mockup) */}
      <button
        type="button"
        onClick={onCaptureThumbnail}
        title="Capture current frame as thumbnail & add to Media Library"
        className="absolute top-1.5 left-2 z-10 flex flex-col items-center gap-0.5 cursor-pointer group"
      >
        <span
          className={`w-9 h-7 rounded border flex items-center justify-center transition-colors ${
            thumbnailSaved
              ? 'border-emerald-400 bg-emerald-500/20 text-emerald-400'
              : 'border-white/20 bg-[#11141B] text-slate-200 group-hover:border-amber-400 group-hover:text-amber-400'
          }`}
        >
          {thumbnailSaved ? (
            <Check className="w-3.5 h-3.5" />
          ) : (
            <PenLine className="w-3.5 h-3.5" />
          )}
        </span>
        <span className="text-[9px] font-medium text-slate-300 leading-none">
          {thumbnailSaved ? 'Saved!' : 'Thumbnail'}
        </span>
      </button>

      {/* Iconic KineMaster Circular Wheel */}
      <div className="relative w-[150px] h-[150px] md:w-[172px] md:h-[172px] lg:w-[192px] lg:h-[192px] max-w-full aspect-square rounded-full bg-[#11141B] border border-white/10 shadow-[0_12px_32px_rgba(0,0,0,0.55)] flex items-center justify-center shrink-0">
        {/* Top: Media */}
        <button
          type="button"
          onClick={onSelectMedia}
          title="Open Media Library"
          className={`${spokeClass(activeAction === 'media')} absolute top-1.5 left-1/2 -translate-x-1/2`}
        >
          <FilePlay className="w-[18px] h-[18px]" />
          <span className="leading-none">Media</span>
        </button>

        {/* Left: Layers */}
        <button
          type="button"
          onClick={onSelectLayers}
          title="Layers (Text, FX, Stickers, Overlay)"
          className={`${spokeClass(activeAction === 'layers')} absolute left-1.5 top-1/2 -translate-y-1/2`}
        >
          <Layers className="w-[18px] h-[18px]" />
          <span className="leading-none">Layers</span>
        </button>

        {/* Right: Audio */}
        <button
          type="button"
          onClick={onSelectAudio}
          title="Audio & Music"
          className={`${spokeClass(activeAction === 'audio')} absolute right-1.5 top-1/2 -translate-y-1/2`}
        >
          <Music className="w-[18px] h-[18px]" />
          <span className="leading-none">Audio</span>
        </button>

        {/* Bottom: REC (Voiceover) */}
        <button
          type="button"
          onClick={onSelectRec}
          title="Record Voiceover"
          className={`${spokeClass(activeAction === 'rec')} absolute bottom-1.5 left-1/2 -translate-x-1/2`}
        >
          <Mic className="w-[18px] h-[18px]" />
          <span className="leading-none">REC</span>
        </button>

        {/* Center Hero + Wheel Button */}
        <div className="flex flex-col items-center justify-center">
          <button
            type="button"
            onClick={onOpenQuickWheel}
            aria-label="Open Full Quick Wheel"
            title="Open Full Quick Wheel"
            className="w-12 h-12 md:w-13 md:h-13 rounded-full bg-amber-500 hover:bg-amber-400 active:scale-95 text-[#0B0D11] shadow-[0_0_22px_rgba(var(--accent-rgb),0.45)] flex items-center justify-center cursor-pointer transition-transform"
          >
            <Plus className="w-6 h-6 stroke-[2.5]" />
          </button>
          <span className="text-[10px] font-bold text-amber-400 leading-none mt-1">
            Wheel
          </span>
        </div>
      </div>

      {/* Edit / AI Inspector Button below the wheel */}
      <button
        type="button"
        onClick={onSelectInspector}
        title={hasSelectedClip ? 'Edit Selected Clip & AI Tools' : 'Project Settings & AI Tools'}
        aria-label={hasSelectedClip ? 'Edit / AI' : 'Settings'}
        className={`mt-2.5 flex flex-col items-center justify-center gap-1 rounded-xl px-4 py-1.5 text-[11px] font-medium border transition-colors cursor-pointer select-none shrink-0 ${
          activeAction === 'inspector'
            ? 'bg-amber-500/15 border-amber-500/50 text-amber-400'
            : 'bg-[#11141B] border-white/10 text-slate-200 hover:border-amber-400/50 hover:text-amber-400'
        }`}
      >
        <SlidersHorizontal className="w-[18px] h-[18px]" />
        <span className="leading-none whitespace-nowrap">
          {hasSelectedClip ? 'Edit / AI' : 'Settings'}
        </span>
      </button>
    </aside>
  );
};
