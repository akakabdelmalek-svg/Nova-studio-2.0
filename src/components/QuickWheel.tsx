import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Film,
  FolderOpen,
  Layers,
  Mic,
  Music,
  Palette,
  Shapes,
  Sparkles,
  Type,
  Wand2,
  X,
} from 'lucide-react';

interface QuickWheelProps {
  isOpen: boolean;
  onClose: () => void;
  onDirectImportMain: () => void;
  onDirectImportOverlay: () => void;
  onDirectImportAudio: () => void;
  onAddBlankText: () => void;
  onAddEffectLayer: (fullFrame: boolean) => void;
  onOpenDrawerTab: (tab: 'media' | 'audio' | 'text' | 'effects' | 'stickers' | 'filters') => void;
}

interface Spoke {
  id: string;
  label: string;
  angleDeg: number;
  icon: React.ComponentType<{ className?: string }>;
  iconClass: string;
  ringClass?: string;
  onClick: () => void;
}

export const QuickWheel: React.FC<QuickWheelProps> = ({
  isOpen,
  onClose,
  onDirectImportMain,
  onDirectImportOverlay,
  onDirectImportAudio,
  onAddBlankText,
  onAddEffectLayer,
  onOpenDrawerTab,
}) => {
  const [layerMode, setLayerMode] = useState(false);

  useEffect(() => {
    if (!isOpen) setLayerMode(false);
  }, [isOpen]);

  if (!isOpen) return null;

  const closeAll = () => {
    setLayerMode(false);
    onClose();
  };

  // Authentic KineMaster-inspired radial layout (0° = right, -90° = top, 180° = left, 90° = bottom)
  const mainSpokes: Spoke[] = [
    {
      id: 'media',
      label: 'Media',
      angleDeg: -90,
      icon: Film,
      iconClass: 'text-[#0B0D11]',
      ringClass: 'bg-amber-500 hover:bg-amber-400 text-[#0B0D11] border-amber-300 shadow-lg',
      onClick: () => {
        onDirectImportMain();
        closeAll();
      },
    },
    {
      id: 'text',
      label: 'Text',
      angleDeg: -30,
      icon: Type,
      iconClass: 'text-violet-400',
      onClick: () => {
        onAddBlankText();
        closeAll();
      },
    },
    {
      id: 'layer',
      label: 'Layer',
      angleDeg: 30,
      icon: Layers,
      iconClass: 'text-sky-400',
      onClick: () => setLayerMode(true),
    },
    {
      id: 'voice',
      label: 'Voice',
      angleDeg: 90,
      icon: Mic,
      iconClass: 'text-rose-400',
      onClick: () => {
        onOpenDrawerTab('audio');
        closeAll();
      },
    },
    {
      id: 'audio',
      label: 'Audio',
      angleDeg: 150,
      icon: Music,
      iconClass: 'text-emerald-400',
      onClick: () => {
        onDirectImportAudio();
        closeAll();
      },
    },
    {
      id: 'fx',
      label: 'FX',
      angleDeg: 210,
      icon: Wand2,
      iconClass: 'text-fuchsia-400',
      onClick: () => {
        onAddEffectLayer(false);
        closeAll();
      },
    },
  ];

  const layerSpokes: Spoke[] = [
    {
      id: 'pip',
      label: 'Media PiP',
      angleDeg: -90,
      icon: Film,
      iconClass: 'text-sky-400',
      ringClass: 'bg-sky-500/20 hover:bg-sky-500/30 text-sky-100 border-sky-400/50',
      onClick: () => {
        onDirectImportOverlay();
        closeAll();
      },
    },
    {
      id: 'fx-full',
      label: 'FX Full',
      angleDeg: -30,
      icon: Wand2,
      iconClass: 'text-fuchsia-300',
      onClick: () => {
        onAddEffectLayer(true);
        closeAll();
      },
    },
    {
      id: 'fx-region',
      label: 'FX Region',
      angleDeg: 30,
      icon: Sparkles,
      iconClass: 'text-fuchsia-400',
      onClick: () => {
        onAddEffectLayer(false);
        closeAll();
      },
    },
    {
      id: 'stickers',
      label: 'Stickers',
      angleDeg: 90,
      icon: Shapes,
      iconClass: 'text-amber-400',
      onClick: () => {
        onOpenDrawerTab('stickers');
        closeAll();
      },
    },
    {
      id: 'color',
      label: 'Color',
      angleDeg: 150,
      icon: Palette,
      iconClass: 'text-emerald-400',
      onClick: () => {
        onOpenDrawerTab('filters');
        closeAll();
      },
    },
    {
      id: 'blank-text',
      label: 'Text',
      angleDeg: 210,
      icon: Type,
      iconClass: 'text-violet-400',
      onClick: () => {
        onAddBlankText();
        closeAll();
      },
    },
  ];

  const activeSpokes = layerMode ? layerSpokes : mainSpokes;
  const radius = 104;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 select-none"
      role="dialog"
      aria-modal="true"
      aria-label="KineMaster Quick Media Wheel"
    >
      {/* Dimmed Tap-Outside Backdrop */}
      <button
        type="button"
        aria-label="Close quick wheel"
        onClick={closeAll}
        className="fixed inset-0 bg-black/60 backdrop-blur-[2px] cursor-default"
      />

      {/* Centered KineMaster Radial Dial (never clips or overlaps +FX on Android portrait) */}
      <div className="relative z-10 flex flex-col items-center gap-4">
        <div className="relative w-[296px] h-[296px] max-w-[88vw] max-h-[88vw] flex items-center justify-center">
          {/* Outer Metallic Ring */}
          <div className="absolute inset-1 rounded-full bg-[#11141B]/95 border-2 border-white/15 shadow-[0_18px_60px_rgba(0,0,0,0.85)] backdrop-blur-md" />
          {/* Inner Decorative Ring Track */}
          <div className="absolute inset-[54px] rounded-full border border-dashed border-white/12 pointer-events-none" />

          {/* Radial Spokes */}
          {activeSpokes.map((sp) => {
            const Icon = sp.icon;
            const rad = (sp.angleDeg * Math.PI) / 180;
            const x = Math.round(Math.cos(rad) * radius);
            const y = Math.round(Math.sin(rad) * radius);
            return (
              <button
                key={sp.id}
                type="button"
                onClick={sp.onClick}
                style={{ transform: `translate(${x}px, ${y}px)` }}
                className={`absolute w-[68px] h-[68px] rounded-full border flex flex-col items-center justify-center gap-1 cursor-pointer transition-transform active:scale-95 ${
                  sp.ringClass ||
                  'bg-[#181D27] hover:bg-[#232A38] text-slate-100 border-white/15 shadow-md'
                }`}
              >
                <Icon className={`w-5 h-5 shrink-0 ${sp.iconClass}`} />
                <span className="text-[10px] font-semibold leading-none whitespace-nowrap">
                  {sp.label}
                </span>
              </button>
            );
          })}

          {/* Center Control Hub: Close or Back */}
          <button
            type="button"
            onClick={() => (layerMode ? setLayerMode(false) : closeAll())}
            aria-label={layerMode ? 'Back to main wheel' : 'Close wheel'}
            className={`relative z-10 w-[72px] h-[72px] rounded-full border-2 flex flex-col items-center justify-center gap-0.5 cursor-pointer transition-transform active:scale-95 shadow-xl ${
              layerMode
                ? 'bg-sky-500 hover:bg-sky-400 text-[#0B0D11] border-sky-200'
                : 'bg-[#0B0D11] hover:bg-[#1C212D] text-slate-100 border-amber-400/70'
            }`}
          >
            {layerMode ? (
              <>
                <ArrowLeft className="w-5 h-5 stroke-[2.5]" />
                <span className="text-[10px] font-bold">Back</span>
              </>
            ) : (
              <>
                <X className="w-6 h-6 stroke-[2.5]" />
                <span className="text-[9px] font-semibold uppercase tracking-wide text-slate-300">
                  Close
                </span>
              </>
            )}
          </button>
        </div>

        {/* Bottom Quick Action Pill Row (KineMaster Library shortcut) */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              onOpenDrawerTab('media');
              closeAll();
            }}
            className="min-h-[40px] px-4 rounded-full bg-[#11141B]/95 hover:bg-[#1A202C] border border-white/15 text-xs font-medium text-slate-200 flex items-center gap-1.5 shadow-lg cursor-pointer"
          >
            <FolderOpen className="w-3.5 h-3.5 text-amber-400" />
            <span>Open Media Library</span>
          </button>
        </div>
      </div>
    </div>
  );
};
