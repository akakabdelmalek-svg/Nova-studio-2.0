import React from 'react';
import { Film, Layers, Plus, SlidersHorizontal, Wand2 } from 'lucide-react';

export type SideActionId = 'media' | 'effects' | 'layers' | 'inspector' | null;

interface SideActionWheelProps {
  activeAction: SideActionId;
  hasSelectedClip: boolean;
  onSelectMedia: () => void;
  onSelectEffects: () => void;
  onSelectLayers: () => void;
  onSelectInspector: () => void;
  onOpenQuickWheel: () => void;
}

export const SideActionWheel: React.FC<SideActionWheelProps> = ({
  activeAction,
  hasSelectedClip,
  onSelectMedia,
  onSelectEffects,
  onSelectLayers,
  onSelectInspector,
  onOpenQuickWheel,
}) => {
  const tileClass = (active: boolean) =>
    `flex flex-col items-center justify-center gap-0.5 rounded-xl px-1.5 py-2 sm:px-2 sm:py-2.5 text-[10px] font-medium transition-colors cursor-pointer select-none min-w-[46px] sm:min-w-[54px] ${
      active
        ? 'bg-amber-500/15 text-amber-400 ring-1 ring-amber-500/40'
        : 'text-slate-300 hover:text-white hover:bg-white/8'
    }`;

  return (
    <aside
      aria-label="Quick Studio Actions"
      className="lg:hidden w-[112px] sm:w-[146px] md:w-[164px] shrink-0 bg-[#0E1117] border-l border-white/8 flex flex-col items-center justify-center px-1.5 sm:px-2 py-2 gap-1 sm:gap-1.5 select-none overflow-hidden"
    >
      {/* Top pair: Media · Edit / AI */}
      <div className="w-full grid grid-cols-2 gap-1 place-items-center">
        <button
          type="button"
          onClick={onSelectMedia}
          className={tileClass(activeAction === 'media')}
          title="Open Media Library"
        >
          <Film className="w-4 h-4 sm:w-[18px] sm:h-[18px]" />
          <span className="leading-tight">Media</span>
        </button>

        <button
          type="button"
          onClick={onSelectInspector}
          className={tileClass(activeAction === 'inspector')}
          title={hasSelectedClip ? 'Edit Selected Clip & AI Tools' : 'Project Settings'}
        >
          <SlidersHorizontal className="w-4 h-4 sm:w-[18px] sm:h-[18px]" />
          <span className="leading-tight whitespace-nowrap">
            {hasSelectedClip ? 'Edit / AI' : 'Settings'}
          </span>
        </button>
      </div>

      {/* Center hero raised + Wheel button */}
      <div className="flex flex-col items-center justify-center my-0.5 sm:my-1">
        <button
          type="button"
          onClick={onOpenQuickWheel}
          aria-label="Open KineMaster Quick Wheel"
          title="Open Quick Wheel"
          className="w-12 h-12 sm:w-14 sm:h-14 rounded-full bg-amber-500 hover:bg-amber-400 active:scale-95 text-[#0B0D11] border-[3px] border-[var(--bg-surface-alt)] shadow-[0_6px_18px_rgba(var(--accent-rgb),0.4)] flex items-center justify-center cursor-pointer transition-transform"
        >
          <Plus className="w-6 h-6 sm:w-7 sm:h-7 stroke-[2.5]" />
        </button>
        <span className="text-[10px] font-bold text-amber-400 leading-none mt-1">
          Wheel
        </span>
      </div>

      {/* Bottom pair: Effects · Layers */}
      <div className="w-full grid grid-cols-2 gap-1 place-items-center">
        <button
          type="button"
          onClick={onSelectEffects}
          className={tileClass(activeAction === 'effects')}
          title="Effects"
        >
          <Wand2 className="w-4 h-4 sm:w-[18px] sm:h-[18px]" />
          <span className="leading-tight">Effects</span>
        </button>

        <button
          type="button"
          onClick={onSelectLayers}
          className={tileClass(activeAction === 'layers')}
          title="Text, Audio, Transitions & Stickers"
        >
          <Layers className="w-4 h-4 sm:w-[18px] sm:h-[18px]" />
          <span className="leading-tight">Layers</span>
        </button>
      </div>
    </aside>
  );
};
