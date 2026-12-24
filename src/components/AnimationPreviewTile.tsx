import React, { useEffect, useRef } from 'react';
import { AnimationPreset, OverallAnimationPreset } from '../types/studio';
import { createMediaCache, renderAnimationPreviewFrame } from '../utils/canvasRenderer';

const SHARED_ANIM_CACHE = createMediaCache();

interface AnimationPreviewTileProps {
  mode: 'in' | 'out' | 'overall';
  preset: AnimationPreset | OverallAnimationPreset;
  width?: number;
  height?: number;
  className?: string;
}

export const AnimationPreviewTile: React.FC<AnimationPreviewTileProps> = ({
  mode,
  preset,
  width = 104,
  height = 58,
  className,
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Render static representative frame immediately
    renderAnimationPreviewFrame(ctx, mode, preset, mode === 'in' ? 0.52 : mode === 'out' ? 0.35 : 0.4, width, height, SHARED_ANIM_CACHE);

    if (preset === 'none') return;

    let rafId = 0;
    const startMs = performance.now();
    const cycleMs = 1500;
    const animate = () => {
      const elapsed = (performance.now() - startMs) % cycleMs;
      const p = elapsed / cycleMs;
      renderAnimationPreviewFrame(ctx, mode, preset, p, width, height, SHARED_ANIM_CACHE);
      rafId = requestAnimationFrame(animate);
    };

    const obs = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          if (!rafId) rafId = requestAnimationFrame(animate);
        } else if (rafId) {
          cancelAnimationFrame(rafId);
          rafId = 0;
        }
      },
      { threshold: 0.1 }
    );
    obs.observe(canvas);

    return () => {
      obs.disconnect();
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, [mode, preset, width, height]);

  return (
    <canvas
      ref={canvasRef}
      width={width}
      height={height}
      className={className || 'w-full h-full object-cover block'}
    />
  );
};
