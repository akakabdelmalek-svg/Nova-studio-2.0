import { AnimationPreset, OverallAnimationPreset } from '../types/studio';

export type AnimationCategory =
  | 'All'
  | 'Basic'
  | 'Slide & Wipe'
  | 'Zoom & Spin'
  | 'Bounce & Elastic'
  | 'Text & Glitch';

export interface AnimationPresetItem {
  value: AnimationPreset;
  label: string;
  category: Exclude<AnimationCategory, 'All'>;
  source: 'KineMaster' | 'CapCut' | 'Classic';
}

export const ANIMATION_CATEGORIES: AnimationCategory[] = [
  'All',
  'Basic',
  'Slide & Wipe',
  'Zoom & Spin',
  'Bounce & Elastic',
  'Text & Glitch',
];

export const IN_OUT_ANIMATIONS: AnimationPresetItem[] = [
  { value: 'none', label: 'None', category: 'Basic', source: 'Classic' },
  { value: 'fade', label: 'Fade', category: 'Basic', source: 'Classic' },
  { value: 'blurFade', label: 'Blur Fade', category: 'Basic', source: 'CapCut' },
  { value: 'flashIn', label: 'Flash', category: 'Basic', source: 'CapCut' },
  { value: 'pop', label: 'Pop', category: 'Zoom & Spin', source: 'KineMaster' },
  { value: 'popOpen', label: 'Pop Open', category: 'Zoom & Spin', source: 'KineMaster' },
  { value: 'zoomIn', label: 'Zoom In', category: 'Zoom & Spin', source: 'CapCut' },
  { value: 'zoomOut', label: 'Zoom Out', category: 'Zoom & Spin', source: 'CapCut' },
  { value: 'zoomSwing', label: 'Zoom Swing', category: 'Zoom & Spin', source: 'CapCut' },
  { value: 'scaleUp', label: 'Scale Up', category: 'Zoom & Spin', source: 'KineMaster' },
  { value: 'scaleDown', label: 'Scale Down', category: 'Zoom & Spin', source: 'KineMaster' },
  { value: 'spinCW', label: 'Spin CW', category: 'Zoom & Spin', source: 'KineMaster' },
  { value: 'spinCCW', label: 'Spin CCW', category: 'Zoom & Spin', source: 'KineMaster' },
  { value: 'vortex', label: 'Vortex', category: 'Zoom & Spin', source: 'CapCut' },
  { value: 'flipX', label: 'Flip Horizontal', category: 'Zoom & Spin', source: 'CapCut' },
  { value: 'flipY', label: 'Flip Vertical', category: 'Zoom & Spin', source: 'CapCut' },
  { value: 'rollIn', label: 'Roll', category: 'Zoom & Spin', source: 'CapCut' },
  { value: 'slideRight', label: 'Slide Right', category: 'Slide & Wipe', source: 'KineMaster' },
  { value: 'slideLeft', label: 'Slide Left', category: 'Slide & Wipe', source: 'KineMaster' },
  { value: 'slideUp', label: 'Slide Up', category: 'Slide & Wipe', source: 'KineMaster' },
  { value: 'slideDown', label: 'Slide Down', category: 'Slide & Wipe', source: 'KineMaster' },
  { value: 'enterSlideRight', label: 'Enter Right', category: 'Slide & Wipe', source: 'KineMaster' },
  { value: 'enterSlideLeft', label: 'Enter Left', category: 'Slide & Wipe', source: 'KineMaster' },
  { value: 'wipeRight', label: 'Wipe Right', category: 'Slide & Wipe', source: 'KineMaster' },
  { value: 'wipeLeft', label: 'Wipe Left', category: 'Slide & Wipe', source: 'KineMaster' },
  { value: 'wipeUp', label: 'Wipe Up', category: 'Slide & Wipe', source: 'KineMaster' },
  { value: 'wipeDown', label: 'Wipe Down', category: 'Slide & Wipe', source: 'KineMaster' },
  { value: 'splitOpen', label: 'Split Open', category: 'Slide & Wipe', source: 'CapCut' },
  { value: 'drop', label: 'Drop', category: 'Bounce & Elastic', source: 'KineMaster' },
  { value: 'bounce', label: 'Bounce', category: 'Bounce & Elastic', source: 'CapCut' },
  { value: 'elastic', label: 'Elastic', category: 'Bounce & Elastic', source: 'CapCut' },
  { value: 'rubberBand', label: 'Rubber Band', category: 'Bounce & Elastic', source: 'KineMaster' },
  { value: 'swingTop', label: 'Swing Top', category: 'Bounce & Elastic', source: 'CapCut' },
  { value: 'swingBottom', label: 'Swing Bottom', category: 'Bounce & Elastic', source: 'CapCut' },
  { value: 'fallDown', label: 'Fall Down', category: 'Bounce & Elastic', source: 'CapCut' },
  { value: 'converge', label: 'Converge', category: 'Text & Glitch', source: 'KineMaster' },
  { value: 'letterByLetter', label: 'Typewriter', category: 'Text & Glitch', source: 'KineMaster' },
  { value: 'wordPop', label: 'Word Pop', category: 'Text & Glitch', source: 'CapCut' },
  { value: 'glitchIn', label: 'Glitch', category: 'Text & Glitch', source: 'CapCut' },
  { value: 'waveIn', label: 'Wave', category: 'Text & Glitch', source: 'CapCut' },
  { value: 'shakeIn', label: 'Shake Impact', category: 'Text & Glitch', source: 'CapCut' },
  { value: 'shatterFade', label: 'Snap Fade', category: 'Text & Glitch', source: 'CapCut' },
];

export interface OverallAnimationItem {
  value: OverallAnimationPreset;
  label: string;
  source: 'KineMaster' | 'CapCut' | 'Classic';
}

export const OVERALL_ANIMATIONS: OverallAnimationItem[] = [
  { value: 'none', label: 'None', source: 'Classic' },
  { value: 'blinkSlow', label: 'Blink Slow', source: 'KineMaster' },
  { value: 'flicker', label: 'Flicker', source: 'KineMaster' },
  { value: 'pulse', label: 'Pulse', source: 'KineMaster' },
  { value: 'heartbeat', label: 'Heartbeat', source: 'CapCut' },
  { value: 'jitter', label: 'Jitter', source: 'KineMaster' },
  { value: 'floating', label: 'Floating', source: 'KineMaster' },
  { value: 'drifting', label: 'Drifting', source: 'KineMaster' },
  { value: 'squishing', label: 'Squishing', source: 'KineMaster' },
  { value: 'pendulum', label: 'Pendulum', source: 'CapCut' },
  { value: 'wobble', label: 'Wobble', source: 'CapCut' },
  { value: 'ring', label: 'Ring', source: 'KineMaster' },
  { value: 'fountain', label: 'Wave Bounce', source: 'KineMaster' },
  { value: 'rainFall', label: 'Drift Fall', source: 'CapCut' },
];
