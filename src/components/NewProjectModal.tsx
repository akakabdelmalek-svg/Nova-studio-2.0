import React, { useRef, useState } from 'react';
import {
  Film,
  Maximize2,
  Minimize2,
  Plus,
  Square,
  Upload,
  X,
} from 'lucide-react';
import { AspectRatio, MediaFitMode } from '../types/studio';
import { ASPECT_RATIO_DIMENSIONS } from '../utils/defaults';
import { MEDIA_FILE_INPUT_ACCEPT } from '../utils/mediaLoader';

export interface NewProjectConfig {
  name: string;
  aspectRatio: AspectRatio;
  fps: number;
  backgroundColor: string;
  mediaFitMode: MediaFitMode;
  initialFiles?: FileList | File[];
}

interface NewProjectModalProps {
  defaultName: string;
  defaultRatio?: AspectRatio;
  onCreate: (config: NewProjectConfig) => void;
  onClose: () => void;
}

const RATIOS: Array<{ id: AspectRatio; tag: string; desc: string; w: number; h: number }> = [
  { id: '16:9', tag: 'YouTube', desc: 'Landscape', w: 32, h: 18 },
  { id: '9:16', tag: 'Reels / TikTok', desc: 'Vertical', w: 18, h: 32 },
  { id: '1:1', tag: 'Instagram', desc: 'Square', w: 24, h: 24 },
  { id: '4:5', tag: 'Portrait', desc: 'Social Feed', w: 22, h: 28 },
  { id: '21:9', tag: 'Cinema', desc: 'Ultrawide', w: 36, h: 15 },
  { id: '4:3', tag: 'Classic', desc: 'Standard', w: 26, h: 20 },
];

const FIT_MODES: Array<{
  id: MediaFitMode;
  label: string;
  desc: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  {
    id: 'fill',
    label: 'Auto-Fill (Cover)',
    desc: 'Adjusts media to fill the whole frame with no black bars.',
    icon: Maximize2,
  },
  {
    id: 'fit',
    label: 'Auto-Fit (Contain)',
    desc: 'Keeps 100% of every photo & video visible inside the frame.',
    icon: Minimize2,
  },
  {
    id: 'original',
    label: 'Original Size',
    desc: 'Does not stretch or crop incoming media to the project format.',
    icon: Square,
  },
];

const MATTE_SWATCHES = ['#090b0f', '#000000', '#111827', '#1e1b4b', '#f8fafc', '#1c1917'];

export const NewProjectModal: React.FC<NewProjectModalProps> = ({
  defaultName,
  defaultRatio = '16:9',
  onCreate,
  onClose,
}) => {
  const [name, setName] = useState(defaultName);
  const [aspectRatio, setAspectRatio] = useState<AspectRatio>(defaultRatio);
  const [fps, setFps] = useState<number>(30);
  const [backgroundColor, setBackgroundColor] = useState('#090b0f');
  const [mediaFitMode, setMediaFitMode] = useState<MediaFitMode>('fill');
  const fileInputRef = useRef<HTMLInputElement>(null);

  const dims = ASPECT_RATIO_DIMENSIONS[aspectRatio];

  const handleSubmit = (files?: FileList | File[]) => {
    onCreate({
      name: name.trim() || defaultName,
      aspectRatio,
      fps,
      backgroundColor,
      mediaFitMode,
      initialFiles: files,
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full sm:max-w-xl rounded-t-2xl sm:rounded-xl bg-[#11141B] border border-white/12 shadow-2xl overflow-hidden flex flex-col max-h-[92dvh]"
      >
        <div className="px-5 py-3.5 border-b border-white/8 flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2">
            <Film className="w-4 h-4 text-amber-400" />
            <h2 className="font-display text-sm sm:text-base font-semibold text-white">
              Create New Project
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close new project dialog"
            className="p-1.5 rounded text-slate-400 hover:text-white cursor-pointer min-h-[36px] min-w-[36px] flex items-center justify-center"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <input
          ref={fileInputRef}
          type="file"
          multiple
          accept={MEDIA_FILE_INPUT_ACCEPT}
          className="hidden"
          onChange={(e) => {
            const picked = e.target.files ? Array.from(e.target.files) : [];
            e.target.value = '';
            if (picked.length > 0) {
              handleSubmit(picked);
            }
          }}
        />

        <div className="p-5 space-y-5 overflow-y-auto">
          {/* Project Name */}
          <div>
            <label htmlFor="new-proj-name" className="block text-xs font-semibold text-slate-200 mb-1.5">
              Project Name
            </label>
            <input
              id="new-proj-name"
              type="text"
              autoFocus
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="My Video Project"
              className="w-full px-3 py-2.5 rounded-lg bg-[#0B0D11] border border-white/12 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-amber-500"
            />
          </div>

          {/* Video Format / Aspect Ratio */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-semibold text-slate-200">Video Format</span>
              <span className="text-[11px] font-mono-tabular text-slate-400">
                {dims.width}×{dims.height}
              </span>
            </div>
            <div className="grid grid-cols-3 gap-2">
              {RATIOS.map((r) => {
                const active = aspectRatio === r.id;
                return (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => setAspectRatio(r.id)}
                    className={`p-2.5 rounded-lg border flex flex-col items-center justify-center gap-1.5 cursor-pointer transition-all min-h-[78px] ${
                      active
                        ? 'bg-amber-500/15 border-amber-500 text-amber-300'
                        : 'bg-[#0E1117] border-white/8 text-slate-300 hover:border-white/25'
                    }`}
                  >
                    <span
                      className={`rounded-xs border-2 ${
                        active ? 'border-amber-400 bg-amber-500/20' : 'border-slate-500'
                      }`}
                      style={{ width: r.w, height: r.h }}
                    />
                    <div className="text-center leading-tight">
                      <span className="text-xs font-mono-tabular font-semibold block">
                        {r.id}
                      </span>
                      <span className="text-[10px] text-slate-400 block">{r.tag}</span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Auto-Adjust Media to Format */}
          <div>
            <span className="text-xs font-semibold text-slate-200 block mb-2">
              Auto-Adjust Media to Format
            </span>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              {FIT_MODES.map((m) => {
                const Icon = m.icon;
                const active = mediaFitMode === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setMediaFitMode(m.id)}
                    className={`p-2.5 rounded-lg border text-left transition-colors cursor-pointer ${
                      active
                        ? 'bg-amber-500/15 border-amber-500'
                        : 'bg-[#0E1117] border-white/8 hover:border-white/25'
                    }`}
                  >
                    <div className="flex items-center gap-1.5 mb-1">
                      <Icon className={`w-3.5 h-3.5 ${active ? 'text-amber-400' : 'text-slate-400'}`} />
                      <span className={`text-xs font-semibold ${active ? 'text-amber-300' : 'text-slate-200'}`}>
                        {m.label}
                      </span>
                    </div>
                    <p className="text-[10px] text-slate-400 leading-snug">{m.desc}</p>
                  </button>
                );
              })}
            </div>
          </div>

          {/* FPS & Canvas Matte Color */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <span className="text-xs font-semibold text-slate-200 block mb-2">Frame Rate</span>
              <div className="grid grid-cols-3 gap-1.5">
                {[24, 30, 60].map((v) => (
                  <button
                    key={v}
                    type="button"
                    onClick={() => setFps(v)}
                    className={`py-2 rounded-md text-xs font-mono-tabular font-medium cursor-pointer border transition-colors ${
                      fps === v
                        ? 'bg-amber-500 text-[#0B0D11] border-amber-500 font-semibold'
                        : 'bg-[#0E1117] text-slate-300 border-white/8 hover:border-white/25'
                    }`}
                  >
                    {v} fps
                  </button>
                ))}
              </div>
            </div>

            <div>
              <span className="text-xs font-semibold text-slate-200 block mb-2">
                Background Matte
              </span>
              <div className="flex items-center gap-2">
                {MATTE_SWATCHES.map((hex) => (
                  <button
                    key={hex}
                    type="button"
                    onClick={() => setBackgroundColor(hex)}
                    style={{ backgroundColor: hex }}
                    title={hex}
                    className={`w-7 h-7 rounded-full border cursor-pointer transition-transform hover:scale-110 ${
                      backgroundColor.toLowerCase() === hex.toLowerCase()
                        ? 'border-amber-400 ring-2 ring-amber-400/50 scale-105'
                        : 'border-white/20'
                    }`}
                  />
                ))}
                <input
                  type="color"
                  value={backgroundColor}
                  onChange={(e) => setBackgroundColor(e.target.value)}
                  className="w-7 h-7 rounded bg-transparent border border-white/20 cursor-pointer"
                />
              </div>
            </div>
          </div>
        </div>

        <div className="px-5 py-3.5 bg-[#0E1117] border-t border-white/8 flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-end gap-2 shrink-0 pb-safe">
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="min-h-[44px] px-4 py-2 rounded-lg bg-[#181C26] hover:bg-[#212633] border border-white/12 text-slate-100 text-xs font-semibold flex items-center justify-center gap-2 cursor-pointer"
          >
            <Upload className="w-4 h-4 text-sky-400" />
            <span>Create & Import Media</span>
          </button>
          <button
            type="button"
            onClick={() => handleSubmit()}
            className="min-h-[44px] px-5 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-[#0B0D11] text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-4 h-4 stroke-[2.5]" />
            <span>Create Project</span>
          </button>
        </div>
      </div>
    </div>
  );
};
