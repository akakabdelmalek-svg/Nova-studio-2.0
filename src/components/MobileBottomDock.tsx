import React from 'react';
import { Film, Layers, Plus, SlidersHorizontal, Wand2 } from 'lucide-react';

export type PortraitDockAction = 'layers' | 'effects' | 'media' | 'inspector' | null;

interface MobileBottomDockProps {
  activeAction: PortraitDockAction;
  hasSelectedClip: boolean;
  onSelectLayers: () => void;
  onSelectEffects: () => void;
  onOpenWheel: () => void;
  onSelectMedia: () => void;
  onSelectInspector: () => void;
}

export const MobileBottomDock: React.FC<MobileBottomDockProps> = ({
  activeAction,
  hasSelectedClip,
  onSelectLayers,
  onSelectEffects,
  onOpenWheel,
  onSelectMedia,
  onSelectInspector,
}) => {
  const itemClass = (active: boolean) =>
    `min-h-[52px] flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium transition-colors cursor-pointer select-none relative z-10 ${
      active ? 'text-amber-400' : 'text-slate-300 hover:text-white'
    }`;

  return (
    <nav
      aria-label="Mobile Studio Dock"
      className="sm:hidden relative w-full max-w-full shrink-0 pt-5 bg-[#0B0D11] pb-safe select-none z-30 overflow-hidden"
    >
      {/* Flat dock bar surface starting below the reserved arch headroom */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-5 bottom-0 bg-[#0E1117] border-t border-white/10"
      />

      {/* Curved KineMaster-style arch contained inside the reserved pt-5 headroom */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute left-1/2 -translate-x-1/2 top-0.5 w-24 h-10 rounded-t-full bg-[#0E1117] border-t border-white/10 shadow-[0_-4px_14px_rgba(0,0,0,0.28)]"
      />

      <div className="relative grid grid-cols-5 items-end px-1 pt-0.5 pb-1">
        <button
          type="button"
          onClick={onSelectLayers}
          className={itemClass(activeAction === 'layers')}
        >
          <Layers className="w-[18px] h-[18px]" />
          <span className="truncate max-w-full">Layers</span>
        </button>

        <button
          type="button"
          onClick={onSelectEffects}
          className={itemClass(activeAction === 'effects')}
        >
          <Wand2 className="w-[18px] h-[18px]" />
          <span className="truncate max-w-full">Effects</span>
        </button>

        <div className="relative flex flex-col items-center justify-end pb-0.5 z-20">
          <button
            type="button"
            onClick={onOpenWheel}
            aria-label="Open KineMaster Quick Wheel"
            title="Open Quick Wheel"
            className="relative -top-2.5 -mb-2 w-11 h-11 rounded-full bg-amber-500 hover:bg-amber-400 active:scale-95 text-[#0B0D11] border-[3px] border-[var(--bg-surface-alt)] shadow-[0_0_16px_rgba(var(--accent-rgb),0.4)] flex items-center justify-center cursor-pointer transition-transform"
          >
            <Plus className="w-5 h-5 stroke-[2.5]" />
          </button>
          <span className="text-[10px] font-bold text-amber-400 leading-none mt-1">
            Wheel
          </span>
        </div>

        <button
          type="button"
          onClick={onSelectMedia}
          className={itemClass(activeAction === 'media')}
        >
          <Film className="w-[18px] h-[18px]" />
          <span className="truncate max-w-full">Media</span>
        </button>

        <button
          type="button"
          onClick={onSelectInspector}
          className={itemClass(activeAction === 'inspector')}
        >
          <SlidersHorizontal className="w-[18px] h-[18px]" />
          <span className="truncate max-w-full">{hasSelectedClip ? 'Edit / AI' : 'Settings'}</span>
        </button>
      </div>
    </nav>
  );
};
