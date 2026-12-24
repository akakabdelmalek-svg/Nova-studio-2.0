import React from 'react';
import { Check, Palette, RotateCcw, X } from 'lucide-react';
import {
  ACCENT_SWATCHES,
  THEME_PRESETS,
  ThemePreferences,
  ThemePresetId,
} from '../utils/theme';

interface ThemeModalProps {
  theme: ThemePreferences;
  onChangeTheme: (next: ThemePreferences) => void;
  onClose: () => void;
}

export const ThemeModal: React.FC<ThemeModalProps> = ({
  theme,
  onChangeTheme,
  onClose,
}) => {
  const activePreset =
    THEME_PRESETS.find((p) => p.id === theme.presetId) || THEME_PRESETS[0];
  const currentAccent = theme.customAccentHex || activePreset.defaultAccent;

  const selectPreset = (presetId: ThemePresetId) => {
    onChangeTheme({ presetId, customAccentHex: null });
  };

  const selectAccent = (hex: string) => {
    onChangeTheme({ ...theme, customAccentHex: hex });
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full sm:max-w-lg rounded-t-2xl sm:rounded-xl bg-[#11141B] border border-white/12 shadow-2xl overflow-hidden flex flex-col max-h-[88dvh]"
      >
        <div className="px-5 py-3.5 border-b border-white/8 flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2">
            <Palette className="w-4 h-4 text-amber-400" />
            <h2 className="font-display text-sm font-semibold text-white">
              Theme & Accent Colors
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close theme selector"
            className="p-1.5 rounded text-slate-400 hover:text-white cursor-pointer min-h-[36px] min-w-[36px] flex items-center justify-center"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-5 overflow-y-auto">
          {/* Theme Presets */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-200">Studio Themes</span>
              <span className="text-[11px] text-slate-400">{THEME_PRESETS.length} presets</span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
              {THEME_PRESETS.map((preset) => {
                const isSelected = theme.presetId === preset.id;
                const previewAccent = isSelected
                  ? currentAccent
                  : preset.defaultAccent;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => selectPreset(preset.id)}
                    className={`p-2.5 rounded-lg border text-left transition-all cursor-pointer relative ${
                      isSelected
                        ? 'border-amber-500 ring-1 ring-amber-500/40 bg-[#161A23]'
                        : 'border-white/10 bg-[#0E1117] hover:border-white/25'
                    }`}
                  >
                    {/* Mini UI swatch card */}
                    <div
                      className="h-12 rounded-md border overflow-hidden mb-2 flex flex-col justify-between p-1.5"
                      style={{
                        backgroundColor: preset.bgCanvas,
                        borderColor: preset.borderStrong,
                      }}
                    >
                      <div className="flex items-center justify-between">
                        <span
                          className="h-1.5 w-8 rounded-full"
                          style={{ backgroundColor: preset.textPrimary, opacity: 0.7 }}
                        />
                        <span
                          className="w-2.5 h-2.5 rounded-full"
                          style={{ backgroundColor: previewAccent }}
                        />
                      </div>
                      <div className="flex gap-1">
                        <span
                          className="h-3 flex-1 rounded-xs"
                          style={{ backgroundColor: preset.bgSurface }}
                        />
                        <span
                          className="h-3 w-5 rounded-xs"
                          style={{ backgroundColor: previewAccent }}
                        />
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-1">
                      <span className="text-xs font-semibold text-white truncate">
                        {preset.name}
                      </span>
                      {isSelected && (
                        <Check className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                      )}
                    </div>
                    <span className="text-[10px] text-slate-400 block truncate mt-0.5">
                      {preset.description}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Custom Accent Color Picker */}
          <div className="pt-4 border-t border-white/8 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-200">Custom Accent Color</span>
              {theme.customAccentHex && (
                <button
                  type="button"
                  onClick={() => onChangeTheme({ ...theme, customAccentHex: null })}
                  className="text-[11px] text-slate-400 hover:text-amber-400 flex items-center gap-1 cursor-pointer"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>Preset Default</span>
                </button>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {ACCENT_SWATCHES.map((hex) => {
                const active = currentAccent.toLowerCase() === hex.toLowerCase();
                return (
                  <button
                    key={hex}
                    type="button"
                    onClick={() => selectAccent(hex)}
                    title={hex}
                    style={{ backgroundColor: hex }}
                    className={`w-8 h-8 rounded-full cursor-pointer flex items-center justify-center transition-transform hover:scale-110 ${
                      active ? 'ring-2 ring-white ring-offset-2 ring-offset-[#11141B] scale-105' : ''
                    }`}
                  >
                    {active && (
                      <Check
                        className="w-4 h-4 stroke-[3]"
                        style={{ color: hex === '#eab308' || hex === '#38bdf8' ? '#0b0d11' : '#ffffff' }}
                      />
                    )}
                  </button>
                );
              })}
            </div>

            <div className="flex items-center gap-3 pt-1">
              <input
                type="color"
                value={currentAccent}
                onChange={(e) => selectAccent(e.target.value)}
                aria-label="Pick custom accent color"
                className="w-11 h-10 rounded-md bg-transparent border border-white/15 cursor-pointer shrink-0"
              />
              <div className="flex-1 min-w-0">
                <label className="text-[10px] text-slate-400 block mb-0.5">
                  Hex Color Code
                </label>
                <input
                  type="text"
                  value={currentAccent}
                  onChange={(e) => {
                    const v = e.target.value.trim();
                    if (/^#[0-9a-fA-F]{6}$/.test(v)) selectAccent(v);
                  }}
                  placeholder="#f59e0b"
                  className="w-full px-2.5 py-1.5 rounded bg-[#0B0D11] border border-white/10 text-xs font-mono-tabular text-white focus:outline-none focus:border-amber-500"
                />
              </div>
            </div>
          </div>
        </div>

        <div className="px-5 py-3 bg-[#0E1117] border-t border-white/8 flex items-center justify-end shrink-0 pb-safe">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[40px] px-5 py-2 rounded-md bg-amber-500 hover:bg-amber-400 text-[#0B0D11] text-xs font-semibold cursor-pointer"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};
