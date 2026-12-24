import React from 'react';
import { ChevronLeft, Redo2, Scan, Settings, Undo2 } from 'lucide-react';

interface LeftToolRailProps {
  canUndo: boolean;
  canRedo: boolean;
  settingsActive: boolean;
  onBackHome: () => void;
  onUndo: () => void;
  onRedo: () => void;
  onToggleFullscreen: () => void;
  onToggleSettings: () => void;
}

export const LeftToolRail: React.FC<LeftToolRailProps> = ({
  canUndo,
  canRedo,
  settingsActive,
  onBackHome,
  onUndo,
  onRedo,
  onToggleFullscreen,
  onToggleSettings,
}) => {
  const btnBase =
    'w-9 h-9 rounded-lg flex items-center justify-center transition-colors cursor-pointer';

  return (
    <aside
      aria-label="Editor Quick Rail"
      className="hidden sm:flex w-11 md:w-12 shrink-0 bg-[#0B0D11] border-r border-white/[0.06] flex-col items-center justify-between py-2.5 select-none overflow-hidden"
    >
      <button
        type="button"
        onClick={onBackHome}
        title="Back to Home"
        aria-label="Back to Home"
        className={`${btnBase} text-slate-200 hover:text-white hover:bg-white/10`}
      >
        <ChevronLeft className="w-5 h-5" />
      </button>

      <button
        type="button"
        onClick={onUndo}
        disabled={!canUndo}
        title="Undo"
        aria-label="Undo"
        className={`${btnBase} text-slate-300 hover:text-white hover:bg-white/10 disabled:text-slate-600 disabled:hover:bg-transparent disabled:cursor-not-allowed`}
      >
        <Undo2 className="w-[18px] h-[18px]" />
      </button>

      <button
        type="button"
        onClick={onRedo}
        disabled={!canRedo}
        title="Redo"
        aria-label="Redo"
        className={`${btnBase} text-slate-300 hover:text-white hover:bg-white/10 disabled:text-slate-600 disabled:hover:bg-transparent disabled:cursor-not-allowed`}
      >
        <Redo2 className="w-[18px] h-[18px]" />
      </button>

      <button
        type="button"
        onClick={onToggleFullscreen}
        title="Fullscreen Preview"
        aria-label="Fullscreen Preview"
        className={`${btnBase} text-slate-300 hover:text-white hover:bg-white/10`}
      >
        <Scan className="w-[18px] h-[18px]" />
      </button>

      <button
        type="button"
        onClick={onToggleSettings}
        title="Clip Settings & AI"
        aria-label="Clip Settings & AI"
        className={`${btnBase} ${
          settingsActive
            ? 'bg-amber-500/20 text-amber-400'
            : 'text-slate-300 hover:text-white hover:bg-white/10'
        }`}
      >
        <Settings className="w-[18px] h-[18px]" />
      </button>
    </aside>
  );
};
