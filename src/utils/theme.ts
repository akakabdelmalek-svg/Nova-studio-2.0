export type ThemePresetId =
  | 'obsidian'
  | 'midnight'
  | 'carbon'
  | 'crimson'
  | 'emerald'
  | 'daylight';

export interface ThemePreset {
  id: ThemePresetId;
  name: string;
  description: string;
  isLight: boolean;
  defaultAccent: string;
  bgCanvas: string;
  bgSurface: string;
  bgSurfaceAlt: string;
  bgElevated: string;
  borderSubtle: string;
  borderStrong: string;
  textPrimary: string;
  textSecondary: string;
  textMuted: string;
  scrollbarTrack: string;
  scrollbarThumb: string;
}

export const THEME_PRESETS: ThemePreset[] = [
  {
    id: 'obsidian',
    name: 'Nova Obsidian',
    description: 'Studio charcoal & warm amber',
    isLight: false,
    defaultAccent: '#f59e0b',
    bgCanvas: '#0b0d11',
    bgSurface: '#11141b',
    bgSurfaceAlt: '#0e1117',
    bgElevated: '#161a23',
    borderSubtle: 'rgba(255,255,255,0.08)',
    borderStrong: 'rgba(255,255,255,0.16)',
    textPrimary: '#f1f3f7',
    textSecondary: '#cbd5e1',
    textMuted: '#94a3b8',
    scrollbarTrack: '#0e1117',
    scrollbarThumb: '#272c38',
  },
  {
    id: 'midnight',
    name: 'Midnight Slate',
    description: 'Cool deep navy & electric sky',
    isLight: false,
    defaultAccent: '#38bdf8',
    bgCanvas: '#070c17',
    bgSurface: '#0d1526',
    bgSurfaceAlt: '#0a1120',
    bgElevated: '#131f38',
    borderSubtle: 'rgba(148,163,184,0.13)',
    borderStrong: 'rgba(148,163,184,0.24)',
    textPrimary: '#f1f5f9',
    textSecondary: '#cbd5e1',
    textMuted: '#94a3b8',
    scrollbarTrack: '#0a1120',
    scrollbarThumb: '#1e2f4f',
  },
  {
    id: 'carbon',
    name: 'Cinema Carbon',
    description: 'Warm graphite & coral accent',
    isLight: false,
    defaultAccent: '#fb7185',
    bgCanvas: '#121010',
    bgSurface: '#1a1717',
    bgSurfaceAlt: '#151212',
    bgElevated: '#231f1f',
    borderSubtle: 'rgba(255,245,240,0.09)',
    borderStrong: 'rgba(255,245,240,0.18)',
    textPrimary: '#fafaf9',
    textSecondary: '#d6d3d1',
    textMuted: '#a8a29e',
    scrollbarTrack: '#151212',
    scrollbarThumb: '#362f2f',
  },
  {
    id: 'crimson',
    name: 'Crimson Suite',
    description: 'Deep burgundy dark & rose gold',
    isLight: false,
    defaultAccent: '#e11d48',
    bgCanvas: '#12080d',
    bgSurface: '#1b0d14',
    bgSurfaceAlt: '#160a10',
    bgElevated: '#26131d',
    borderSubtle: 'rgba(255,210,225,0.09)',
    borderStrong: 'rgba(255,210,225,0.18)',
    textPrimary: '#fff1f2',
    textSecondary: '#e5cbd2',
    textMuted: '#b796a0',
    scrollbarTrack: '#160a10',
    scrollbarThumb: '#3d1e2e',
  },
  {
    id: 'emerald',
    name: 'Emerald Grade',
    description: 'Colorist pine dark & mint',
    isLight: false,
    defaultAccent: '#10b981',
    bgCanvas: '#07110e',
    bgSurface: '#0d1c17',
    bgSurfaceAlt: '#0a1612',
    bgElevated: '#132821',
    borderSubtle: 'rgba(167,243,208,0.1)',
    borderStrong: 'rgba(167,243,208,0.2)',
    textPrimary: '#ecfdf5',
    textSecondary: '#c4dfd4',
    textMuted: '#8fb4a6',
    scrollbarTrack: '#0a1612',
    scrollbarThumb: '#1d3c32',
  },
  {
    id: 'daylight',
    name: 'Daylight Studio',
    description: 'Crisp light workspace & cobalt',
    isLight: true,
    defaultAccent: '#2563eb',
    bgCanvas: '#f1f5f9',
    bgSurface: '#ffffff',
    bgSurfaceAlt: '#e2e8f0',
    bgElevated: '#f8fafc',
    borderSubtle: 'rgba(15,23,42,0.11)',
    borderStrong: 'rgba(15,23,42,0.22)',
    textPrimary: '#0f172a',
    textSecondary: '#334155',
    textMuted: '#64748b',
    scrollbarTrack: '#e2e8f0',
    scrollbarThumb: '#94a3b8',
  },
];

export const ACCENT_SWATCHES = [
  '#f59e0b',
  '#38bdf8',
  '#2563eb',
  '#a855f7',
  '#ec4899',
  '#e11d48',
  '#f97316',
  '#10b981',
  '#14b8a6',
  '#eab308',
];

export interface ThemePreferences {
  presetId: ThemePresetId;
  customAccentHex: string | null;
}

const STORAGE_KEY = 'nova_studio_theme_v1';

export function loadThemePreferences(): ThemePreferences {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return { presetId: 'obsidian', customAccentHex: null };
    const parsed = JSON.parse(raw) as Partial<ThemePreferences>;
    const validPreset = THEME_PRESETS.some((p) => p.id === parsed.presetId)
      ? (parsed.presetId as ThemePresetId)
      : 'obsidian';
    const validAccent =
      typeof parsed.customAccentHex === 'string' && /^#[0-9a-fA-F]{6}$/.test(parsed.customAccentHex)
        ? parsed.customAccentHex
        : null;
    return { presetId: validPreset, customAccentHex: validAccent };
  } catch {
    return { presetId: 'obsidian', customAccentHex: null };
  }
}

export function saveThemePreferences(prefs: ThemePreferences): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(prefs));
  } catch {
    // ignore storage errors
  }
}

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean;
  const num = parseInt(full, 16);
  if (Number.isNaN(num)) return [245, 158, 11];
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

function rgbToHex(r: number, g: number, b: number): string {
  const cl = (v: number) => Math.max(0, Math.min(255, Math.round(v)));
  return (
    '#' +
    [cl(r), cl(g), cl(b)]
      .map((v) => v.toString(16).padStart(2, '0'))
      .join('')
  );
}

function adjustLightness(hex: string, delta: number): string {
  const [r, g, b] = hexToRgb(hex);
  if (delta >= 0) {
    return rgbToHex(r + (255 - r) * delta, g + (255 - g) * delta, b + (255 - b) * delta);
  }
  const f = 1 + delta;
  return rgbToHex(r * f, g * f, b * f);
}

export function computeContrastForeground(hex: string): string {
  const [r, g, b] = hexToRgb(hex);
  // Relative luminance (sRGB approximation)
  const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return lum > 0.58 ? '#0b0d11' : '#ffffff';
}

export function applyThemeToDocument(prefs: ThemePreferences): void {
  if (typeof document === 'undefined') return;
  const preset = THEME_PRESETS.find((p) => p.id === prefs.presetId) || THEME_PRESETS[0];
  const accent = prefs.customAccentHex || preset.defaultAccent;
  const accentHover = adjustLightness(accent, preset.isLight ? -0.1 : 0.18);
  const accentDark = adjustLightness(accent, -0.18);
  const [ar, ag, ab] = hexToRgb(accent);
  const accentContrast = computeContrastForeground(accent);

  const root = document.documentElement;
  root.dataset.theme = preset.id;
  if (preset.isLight) {
    root.classList.remove('dark');
    root.classList.add('light');
  } else {
    root.classList.add('dark');
    root.classList.remove('light');
  }

  root.style.setProperty('--bg-canvas', preset.bgCanvas);
  root.style.setProperty('--bg-surface', preset.bgSurface);
  root.style.setProperty('--bg-surface-alt', preset.bgSurfaceAlt);
  root.style.setProperty('--bg-elevated', preset.bgElevated);
  root.style.setProperty('--border-subtle', preset.borderSubtle);
  root.style.setProperty('--border-strong', preset.borderStrong);
  root.style.setProperty('--text-primary', preset.textPrimary);
  root.style.setProperty('--text-secondary', preset.textSecondary);
  root.style.setProperty('--text-muted', preset.textMuted);
  root.style.setProperty('--scrollbar-track', preset.scrollbarTrack);
  root.style.setProperty('--scrollbar-thumb', preset.scrollbarThumb);

  root.style.setProperty('--accent', accent);
  root.style.setProperty('--accent-hover', accentHover);
  root.style.setProperty('--accent-dark', accentDark);
  root.style.setProperty('--accent-soft', `rgba(${ar}, ${ag}, ${ab}, ${preset.isLight ? 0.14 : 0.18})`);
  root.style.setProperty('--accent-border', `rgba(${ar}, ${ag}, ${ab}, 0.45)`);
  root.style.setProperty('--accent-contrast', accentContrast);
  root.style.setProperty('--accent-rgb', `${ar}, ${ag}, ${ab}`);

  // Remap Tailwind amber tokens so all accents react instantly to presets and custom picker
  root.style.setProperty('--color-amber-300', adjustLightness(accent, 0.34));
  root.style.setProperty('--color-amber-400', accentHover);
  root.style.setProperty('--color-amber-500', accent);
  root.style.setProperty('--color-amber-600', accentDark);
}
