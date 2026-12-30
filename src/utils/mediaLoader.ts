import { AudioGenre, AudioMood, AudioSynthPreset, MediaAsset } from '../types/studio';
import { audioEngine } from './audioEngine';
import { uid } from './defaults';

import tokyoNightImg from '../assets/images/sample_tokyo_night_1794663235898.jpg';
import coastalCliffsImg from '../assets/images/sample_coastal_cliffs_1794663236304.jpg';
import mountainSummitImg from '../assets/images/sample_mountain_summit_1794663236829.jpg';
import studioPortraitImg from '../assets/images/sample_studio_portrait_1794663237060.jpg';

export function getBuiltInAssets(): MediaAsset[] {
  const synthConfigs: Array<{
    id: string;
    name: string;
    preset: AudioSynthPreset;
    genre: AudioGenre;
    mood: AudioMood;
    category: 'music' | 'sfx';
  }> = [
    { id: 'builtin_audio_lofi', name: 'Warm Rhodes Lo-Fi', preset: 'lofi-chill', genre: 'Lo-Fi', mood: 'Chill', category: 'music' },
    { id: 'builtin_audio_lofi_midnight', name: 'Midnight Tape Beat', preset: 'lofi-midnight', genre: 'Lo-Fi', mood: 'Chill', category: 'music' },
    { id: 'builtin_audio_ambient', name: 'Horizon Ambient Pad', preset: 'ambient-pad', genre: 'Ambient', mood: 'Uplifting', category: 'music' },
    { id: 'builtin_audio_nebula', name: 'Deep Nebula Drone', preset: 'ambient-nebula', genre: 'Ambient', mood: 'Suspense', category: 'music' },
    { id: 'builtin_audio_swell', name: 'Cinematic Swell', preset: 'cinematic-swell', genre: 'Cinematic', mood: 'Dramatic', category: 'music' },
    { id: 'builtin_audio_pulse', name: 'Apex Brass Pulse', preset: 'cinematic-pulse', genre: 'Cinematic', mood: 'Energetic', category: 'music' },
    { id: 'builtin_audio_riser', name: 'Tension Riser', preset: 'cinematic-riser', genre: 'Cinematic', mood: 'Suspense', category: 'sfx' },
    { id: 'builtin_audio_arp', name: 'Neon Synthwave Arp', preset: 'electronic-arp', genre: 'Electronic', mood: 'Energetic', category: 'music' },
    { id: 'builtin_audio_pluck', name: 'Glass Pluck Minimal', preset: 'electronic-pluck', genre: 'Electronic', mood: 'Uplifting', category: 'music' },
    { id: 'builtin_audio_strum', name: 'Sunlit Acoustic Strum', preset: 'acoustic-strum', genre: 'Acoustic', mood: 'Uplifting', category: 'music' },
    { id: 'builtin_audio_piano', name: 'Felt Piano Nocturne', preset: 'acoustic-piano', genre: 'Acoustic', mood: 'Chill', category: 'music' },
    { id: 'builtin_audio_whoosh', name: 'Transition Whoosh', preset: 'whoosh-fx', genre: 'SFX', mood: 'Crisp', category: 'sfx' },
    { id: 'builtin_audio_impact', name: 'Sub Bass Impact', preset: 'sub-impact', genre: 'SFX', mood: 'Dramatic', category: 'sfx' },
    { id: 'builtin_audio_pop', name: 'UI Accent Pop', preset: 'pop-click', genre: 'SFX', mood: 'Crisp', category: 'sfx' },
    { id: 'builtin_audio_shutter', name: 'Camera Shutter Click', preset: 'shutter-click', genre: 'SFX', mood: 'Crisp', category: 'sfx' },
    { id: 'builtin_audio_glitch', name: 'Digital Glitch Spark', preset: 'glitch-spark', genre: 'SFX', mood: 'Energetic', category: 'sfx' },
    { id: 'builtin_audio_wind', name: 'Soft Wind Sweeper', preset: 'wind-sweeper', genre: 'SFX', mood: 'Chill', category: 'sfx' },
    { id: 'builtin_audio_chime', name: 'Success Chime', preset: 'success-chime', genre: 'SFX', mood: 'Uplifting', category: 'sfx' },
  ];

  const audioAssets: MediaAsset[] = synthConfigs.map((cfg) => {
    const generated = audioEngine.generateSynthTrack(cfg.id, cfg.preset);
    return {
      id: cfg.id,
      name: cfg.name,
      kind: 'audio',
      url: generated.url,
      duration: generated.duration,
      waveform: generated.waveform,
      isBuiltIn: true,
      synthPreset: cfg.preset,
      genre: cfg.genre,
      mood: cfg.mood,
      category: cfg.category,
    };
  });

  const visualAssets: MediaAsset[] = [
    {
      id: 'builtin_tokyo_night',
      name: 'Tokyo Rain Dusk',
      kind: 'image',
      url: tokyoNightImg,
      thumbnailUrl: tokyoNightImg,
      duration: 5,
      width: 1920,
      height: 1080,
      isBuiltIn: true,
    },
    {
      id: 'builtin_coastal_cliffs',
      name: 'Mediterranean Cliffs',
      kind: 'image',
      url: coastalCliffsImg,
      thumbnailUrl: coastalCliffsImg,
      duration: 5,
      width: 1920,
      height: 1080,
      isBuiltIn: true,
    },
    {
      id: 'builtin_mountain_summit',
      name: 'Alpine Sunrise Ridge',
      kind: 'image',
      url: mountainSummitImg,
      thumbnailUrl: mountainSummitImg,
      duration: 5,
      width: 1920,
      height: 1080,
      isBuiltIn: true,
    },
    {
      id: 'builtin_studio_portrait',
      name: 'Filmmaker Portrait',
      kind: 'image',
      url: studioPortraitImg,
      thumbnailUrl: studioPortraitImg,
      duration: 4,
      width: 1080,
      height: 1080,
      isBuiltIn: true,
    },
    {
      id: 'builtin_color_obsidian',
      name: 'Obsidian Plate',
      kind: 'color',
      url: '',
      color: '#0b0d11',
      duration: 4,
      isBuiltIn: true,
    },
    {
      id: 'builtin_color_slate',
      name: 'Deep Slate Plate',
      kind: 'color',
      url: '',
      color: '#172030',
      duration: 4,
      isBuiltIn: true,
    },
    {
      id: 'builtin_color_amber',
      name: 'Warm Amber Plate',
      kind: 'color',
      url: '',
      color: '#78350f',
      duration: 4,
      isBuiltIn: true,
    },
  ];

  return [...visualAssets, ...audioAssets];
}

export const MEDIA_FILE_INPUT_ACCEPT: string | undefined =
  typeof navigator !== 'undefined' && /android/i.test(navigator.userAgent)
    ? undefined
    : '.mp4,.m4v,.mov,.webm,.mkv,.avi,.3gp,.ogv,.flv,.wmv,.ts,.mts,.mpeg,.mpg,.jpg,.jpeg,.png,.webp,.gif,.bmp,.svg,.mp3,.wav,.m4a,.aac,.ogg,.flac,.opus,.weba,.wma,video/*,image/*,audio/*';

export const VISUAL_MEDIA_FILE_INPUT_ACCEPT: string | undefined =
  typeof navigator !== 'undefined' && /android/i.test(navigator.userAgent)
    ? undefined
    : '.mp4,.m4v,.mov,.webm,.mkv,.avi,.3gp,.ogv,.flv,.wmv,.ts,.mts,.mpeg,.mpg,.jpg,.jpeg,.png,.webp,.gif,.bmp,.svg,video/*,image/*';

export const AUDIO_MEDIA_FILE_INPUT_ACCEPT: string | undefined =
  typeof navigator !== 'undefined' && /android/i.test(navigator.userAgent)
    ? undefined
    : '.mp3,.wav,.m4a,.aac,.ogg,.oga,.flac,.opus,.weba,.wma,.aiff,.aif,audio/*';

function detectLocalMediaKind(file: File): 'video' | 'audio' | 'image' {
  const mime = (file.type || '').toLowerCase();
  if (
    mime.startsWith('video/') ||
    mime === 'application/mp4' ||
    mime === 'application/x-mpegurl' ||
    mime === 'application/vnd.apple.mpegurl'
  ) {
    return 'video';
  }
  if (mime.startsWith('audio/')) {
    return 'audio';
  }
  if (mime.startsWith('image/')) {
    return 'image';
  }
  if (
    /\.(mp4|m4v|mov|webm|mkv|avi|3gp|3g2|ogv|flv|wmv|ts|mts|m2ts|mpeg|mpg|vob|asf)$/i.test(
      file.name
    )
  ) {
    return 'video';
  }
  if (/\.(mp3|wav|m4a|aac|ogg|oga|flac|opus|weba|wma|aiff|aif)$/i.test(file.name)) {
    return 'audio';
  }
  return 'image';
}

async function extractVideoThumbnails(videoUrl: string, duration: number, count = 4): Promise<{
  width: number;
  height: number;
  thumbnails: string[];
}> {
  return new Promise((resolve) => {
    const video = document.createElement('video');
    video.src = videoUrl;
    video.muted = true;
    video.playsInline = true;
    video.preload = 'auto';

    const thumbnails: string[] = [];
    let currentIdx = 0;
    let settled = false;
    let timeoutId: number | null = null;
    let seekTimerId: number | null = null;

    const finish = (result: { width: number; height: number; thumbnails: string[] }) => {
      if (settled) return;
      settled = true;
      if (timeoutId !== null) window.clearTimeout(timeoutId);
      if (seekTimerId !== null) window.clearTimeout(seekTimerId);
      video.onloadeddata = null;
      video.onseeked = null;
      video.onerror = null;
      video.removeAttribute('src');
      video.load();
      resolve(result);
    };

    timeoutId = window.setTimeout(() => {
      finish({ width: video.videoWidth || 1280, height: video.videoHeight || 720, thumbnails });
    }, 2600);

    video.onloadeddata = () => {
      if (settled) return;
      const w = video.videoWidth || 1280;
      const h = video.videoHeight || 720;
      const canvas = document.createElement('canvas');
      canvas.width = 160;
      canvas.height = Math.max(90, Math.round((160 * h) / w));
      const ctx = canvas.getContext('2d');
      const safeDur = Number.isFinite(duration) && duration > 0 ? duration : 1;

      // Capture first frame right away so even unseekable streams get a poster thumbnail
      if (ctx) {
        try {
          ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
          thumbnails.push(canvas.toDataURL('image/jpeg', 0.7));
        } catch {
          // ignore
        }
      }

      const captureNext = () => {
        if (settled) return;
        if (seekTimerId !== null) {
          window.clearTimeout(seekTimerId);
          seekTimerId = null;
        }
        if (currentIdx >= count) {
          finish({ width: w, height: h, thumbnails });
          return;
        }
        const targetTime = Math.min(
          Math.max(0.05, (safeDur * (currentIdx + 0.5)) / count),
          Math.max(0.05, safeDur - 0.05)
        );
        seekTimerId = window.setTimeout(() => {
          finish({ width: w, height: h, thumbnails });
        }, 700);
        try {
          video.currentTime = targetTime;
        } catch {
          finish({ width: w, height: h, thumbnails });
        }
      };

      video.onseeked = () => {
        if (settled) return;
        if (ctx) {
          try {
            ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
            thumbnails.push(canvas.toDataURL('image/jpeg', 0.7));
          } catch {
            // ignore
          }
        }
        currentIdx++;
        captureNext();
      };

      currentIdx = thumbnails.length > 0 ? 1 : 0;
      captureNext();
    };

    video.onerror = () => {
      finish({ width: 1280, height: 720, thumbnails: [] });
    };
  });
}

export async function loadLocalMediaFile(
  file: File,
  existingId?: string
): Promise<{ asset: MediaAsset; blob: Blob }> {
  const id = existingId || uid('asset');
  const url = URL.createObjectURL(file);
  const cleanName = file.name.replace(/\.[^/.]+$/, '') || file.name || 'Media';
  const detectedKind = detectLocalMediaKind(file);

  if (detectedKind === 'video') {
    const meta = await new Promise<{ duration: number; width: number; height: number }>((resolve) => {
      const v = document.createElement('video');
      v.preload = 'metadata';
      v.muted = true;
      v.playsInline = true;
      let done = false;
      const finish = (d: number, w: number, h: number) => {
        if (done) return;
        done = true;
        window.clearTimeout(timer);
        v.onloadedmetadata = null;
        v.onloadeddata = null;
        v.onerror = null;
        v.removeAttribute('src');
        v.load();
        resolve({
          duration: Number.isFinite(d) && d > 0 ? d : 5,
          width: w > 0 ? w : 1280,
          height: h > 0 ? h : 720,
        });
      };
      const timer = window.setTimeout(
        () => finish(v.duration, v.videoWidth, v.videoHeight),
        2500
      );
      v.onloadedmetadata = () => {
        if (Number.isFinite(v.duration) && v.duration > 0) {
          finish(v.duration, v.videoWidth, v.videoHeight);
        }
      };
      v.onloadeddata = () => finish(v.duration, v.videoWidth, v.videoHeight);
      v.onerror = () => finish(5, 1280, 720);
      v.src = url;
    });

    const thumbs = await extractVideoThumbnails(url, meta.duration, 5);
    const width = thumbs.width > 0 ? thumbs.width : meta.width;
    const height = thumbs.height > 0 ? thumbs.height : meta.height;
    return {
      blob: file,
      asset: {
        id,
        name: cleanName,
        kind: 'video',
        url,
        duration: meta.duration,
        width,
        height,
        thumbnailUrl: thumbs.thumbnails[0],
        thumbnails: thumbs.thumbnails,
        mimeType: file.type || 'video/mp4',
      },
    };
  }

  if (detectedKind === 'audio') {
    try {
      const decoded = await audioEngine.decodeUrl(id, url);
      return {
        blob: file,
        asset: {
          id,
          name: cleanName,
          kind: 'audio',
          url,
          duration: decoded.duration,
          waveform: decoded.waveform,
          genre: 'SFX',
          mood: 'Crisp',
          category: 'music',
          mimeType: file.type,
        },
      };
    } catch {
      const duration = await new Promise<number>((resolve) => {
        const a = document.createElement('audio');
        let done = false;
        const finish = (d: number) => {
          if (done) return;
          done = true;
          window.clearTimeout(timer);
          a.onloadedmetadata = null;
          a.onerror = null;
          a.removeAttribute('src');
          a.load();
          resolve(d);
        };
        const timer = window.setTimeout(() => finish(10), 4000);
        a.onloadedmetadata = () => finish(Number.isFinite(a.duration) && a.duration > 0 ? a.duration : 10);
        a.onerror = () => finish(10);
        a.src = url;
      });
      return {
        blob: file,
        asset: {
          id,
          name: cleanName,
          kind: 'audio',
          url,
          duration,
          waveform: Array.from({ length: 64 }, () => 0.35),
          genre: 'SFX',
          mood: 'Crisp',
          category: 'music',
          mimeType: file.type,
        },
      };
    }
  }

  const dims = await new Promise<{ width: number; height: number }>((resolve) => {
    const img = new Image();
    let done = false;
    const finish = (w: number, h: number) => {
      if (done) return;
      done = true;
      window.clearTimeout(timer);
      img.onload = null;
      img.onerror = null;
      resolve({ width: w || 1280, height: h || 720 });
    };
    const timer = window.setTimeout(() => finish(1280, 720), 4000);
    img.onload = () => finish(img.naturalWidth, img.naturalHeight);
    img.onerror = () => finish(1280, 720);
    img.src = url;
  });

  return {
    blob: file,
    asset: {
      id,
      name: cleanName,
      kind: 'image',
      url,
      thumbnailUrl: url,
      duration: 5,
      width: dims.width,
      height: dims.height,
      mimeType: file.type,
    },
  };
}
