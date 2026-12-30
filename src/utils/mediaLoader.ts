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

async function detectMagicMediaKind(file: File): Promise<'video' | 'audio' | 'image' | null> {
  try {
    const slice = file.slice(0, 16);
    const buf = await slice.arrayBuffer();
    const bytes = new Uint8Array(buf);
    if (bytes.length < 4) return null;

    // ISO Base Media File Format: MP4, MOV, M4V, 3GP, M4A
    const box4 = String.fromCharCode(bytes[4] || 0, bytes[5] || 0, bytes[6] || 0, bytes[7] || 0);
    if (box4 === 'ftyp') {
      const brand = String.fromCharCode(bytes[8] || 0, bytes[9] || 0, bytes[10] || 0, bytes[11] || 0);
      if (brand === 'M4A ' || brand === 'M4B ') return 'audio';
      if (brand === 'avif' || brand === 'heic' || brand === 'heix' || brand === 'mif1') return 'image';
      return 'video';
    }

    // EBML header: WebM / Matroska (.webm, .mkv)
    if (bytes[0] === 0x1a && bytes[1] === 0x45 && bytes[2] === 0xdf && bytes[3] === 0xa3) {
      return 'video';
    }

    // RIFF container: AVI, WAVE, WEBP
    if (bytes[0] === 0x52 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x46 && bytes.length >= 12) {
      const sub = String.fromCharCode(bytes[8], bytes[9], bytes[10], bytes[11]);
      if (sub === 'AVI ') return 'video';
      if (sub === 'WAVE') return 'audio';
      if (sub === 'WEBP') return 'image';
    }

    // MPEG-TS sync byte or MPEG-PS pack header
    if (bytes[0] === 0x00 && bytes[1] === 0x00 && bytes[2] === 0x01 && (bytes[3] === 0xba || bytes[3] === 0xb3)) {
      return 'video';
    }

    // FLV
    if (bytes[0] === 0x46 && bytes[1] === 0x4c && bytes[2] === 0x56 && bytes[3] === 0x01) {
      return 'video';
    }

    // Ogg container
    if (bytes[0] === 0x4f && bytes[1] === 0x67 && bytes[2] === 0x67 && bytes[3] === 0x53) {
      return 'audio';
    }

    // MP3 (ID3 or MPEG frame sync), FLAC
    if (
      (bytes[0] === 0x49 && bytes[1] === 0x44 && bytes[2] === 0x33) ||
      (bytes[0] === 0xff && (bytes[1] & 0xe0) === 0xe0) ||
      (bytes[0] === 0x66 && bytes[1] === 0x4c && bytes[2] === 0x61 && bytes[3] === 0x43)
    ) {
      return 'audio';
    }

    // PNG, JPEG, GIF, BMP
    if (
      (bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) ||
      (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) ||
      (bytes[0] === 0x47 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x38) ||
      (bytes[0] === 0x42 && bytes[1] === 0x4d)
    ) {
      return 'image';
    }
  } catch {
    // ignore slice errors
  }
  return null;
}

async function detectLocalMediaKind(file: File): Promise<'video' | 'audio' | 'image'> {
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
  if (/\.(jpg|jpeg|png|webp|gif|bmp|svg|avif|heic|heif)$/i.test(file.name)) {
    return 'image';
  }

  // Fallback for extensionless/MIME-less files (e.g. Android MediaStore IDs like "1000162714")
  const magic = await detectMagicMediaKind(file);
  if (magic) return magic;
  return 'image';
}

function isCanvasMostlyBlack(canvas: HTMLCanvasElement): boolean {
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return false;
  try {
    const data = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
    const step = Math.max(4, Math.floor(data.length / 400) * 4);
    for (let i = 0; i < data.length; i += step) {
      if (data[i] > 14 || data[i + 1] > 14 || data[i + 2] > 14) {
        return false;
      }
    }
    return true;
  } catch {
    return false;
  }
}

async function probeVideoAndExtractThumbnails(
  videoUrl: string,
  fileName: string,
  count = 4
): Promise<{
  duration: number;
  width: number;
  height: number;
  thumbnailUrl?: string;
  thumbnails: string[];
}> {
  const video = document.createElement('video');
  video.muted = true;
  video.playsInline = true;
  video.preload = 'auto';
  video.style.position = 'fixed';
  video.style.left = '-9999px';
  video.style.top = '-9999px';
  video.style.width = '2px';
  video.style.height = '2px';
  video.style.opacity = '0.001';
  video.style.pointerEvents = 'none';
  document.body?.appendChild(video);

  const cleanup = () => {
    video.onloadedmetadata = null;
    video.onloadeddata = null;
    video.oncanplay = null;
    video.ondurationchange = null;
    video.onseeked = null;
    video.onerror = null;
    try {
      video.pause();
      video.removeAttribute('src');
      video.load();
      video.parentNode?.removeChild(video);
    } catch {
      // ignore
    }
  };

  try {
    const ready = await new Promise<{ duration: number; width: number; height: number; errorMsg?: string }>(
      (resolve) => {
        let done = false;
        let resolvedMeta = false;
        let timerId = 0;

        const readFiniteDuration = () => {
          const d = video.duration;
          return Number.isFinite(d) && d > 0 ? d : 0;
        };

        const finish = (errorMsg?: string) => {
          if (done) return;
          done = true;
          window.clearTimeout(timerId);
          video.onloadedmetadata = null;
          video.onloadeddata = null;
          video.oncanplay = null;
          video.ondurationchange = null;
          video.onseeked = null;
          video.onerror = null;
          const d = readFiniteDuration();
          resolve({
            duration: d > 0 ? d : 5,
            width: video.videoWidth > 0 ? video.videoWidth : 1280,
            height: video.videoHeight > 0 ? video.videoHeight : 720,
            errorMsg,
          });
        };

        timerId = window.setTimeout(() => {
          finish(
            video.error && video.videoWidth === 0
              ? `Could not decode video "${fileName}". Codec or format is unsupported.`
              : undefined
          );
        }, 4500);

        const tryFinishReady = () => {
          if (done) return;
          if (video.readyState >= 2 && video.videoWidth > 0) {
            const d = readFiniteDuration();
            if (d > 0) {
              finish();
              return;
            }
            // Handle Infinity duration (WebM / fragmented MP4)
            if (!resolvedMeta) {
              resolvedMeta = true;
              const onInfinityProbe = () => {
                if (done) return;
                if (readFiniteDuration() > 0) {
                  try {
                    video.currentTime = 0;
                  } catch {
                    // ignore
                  }
                  finish();
                }
              };
              video.ondurationchange = onInfinityProbe;
              video.onseeked = () => {
                if (readFiniteDuration() > 0) {
                  onInfinityProbe();
                } else {
                  finish();
                }
              };
              try {
                video.currentTime = 1e101;
              } catch {
                finish();
              }
            }
          }
        };

        video.onloadedmetadata = () => {
          tryFinishReady();
        };
        video.onloadeddata = () => {
          tryFinishReady();
        };
        video.oncanplay = () => {
          tryFinishReady();
        };
        video.onerror = () => {
          if (video.videoWidth > 0) {
            finish();
          } else {
            finish(`Could not load video "${fileName}". Format or codec may be unsupported.`);
          }
        };

        video.src = videoUrl;
        video.load();
      }
    );

    if (ready.errorMsg && video.videoWidth === 0) {
      throw new Error(ready.errorMsg);
    }

    const duration = ready.duration;
    const width = video.videoWidth > 0 ? video.videoWidth : ready.width;
    const height = video.videoHeight > 0 ? video.videoHeight : ready.height;
    const thumbnails: string[] = [];
    let bestThumb: string | undefined;

    if (video.readyState >= 2 && video.videoWidth > 0) {
      const canvas = document.createElement('canvas');
      canvas.width = 160;
      canvas.height = Math.max(90, Math.round((160 * height) / Math.max(1, width)));
      const ctx = canvas.getContext('2d');

      const captureCurrent = () => {
        if (!ctx) return null;
        try {
          ctx.clearRect(0, 0, canvas.width, canvas.height);
          ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
          return {
            url: canvas.toDataURL('image/jpeg', 0.72),
            isBlack: isCanvasMostlyBlack(canvas),
          };
        } catch {
          return null;
        }
      };

      const seekTo = (targetTime: number) =>
        new Promise<void>((resolve) => {
          let settled = false;
          const finishSeek = () => {
            if (settled) return;
            settled = true;
            window.clearTimeout(timer);
            video.onseeked = null;
            resolve();
          };
          const timer = window.setTimeout(finishSeek, 750);
          video.onseeked = finishSeek;
          try {
            if (Math.abs(video.currentTime - targetTime) < 0.04) {
              finishSeek();
              return;
            }
            video.currentTime = targetTime;
          } catch {
            finishSeek();
          }
        });

      if (video.currentTime > 0.25) {
        await seekTo(0.05);
      }

      const firstShot = captureCurrent();
      let firstWasBlack = false;
      if (firstShot) {
        thumbnails.push(firstShot.url);
        bestThumb = firstShot.url;
        firstWasBlack = firstShot.isBlack;
      }

      const safeDur = Number.isFinite(duration) && duration > 0.2 ? duration : 1;
      const fractions = count <= 1 ? [] : Array.from({ length: count - 1 }, (_, i) => (i + 1) / count);
      for (const frac of fractions) {
        const targetTime = Math.max(0.05, Math.min(safeDur - 0.05, safeDur * frac));
        await seekTo(targetTime);
        const shot = captureCurrent();
        if (shot) {
          thumbnails.push(shot.url);
          if ((firstWasBlack || !bestThumb) && !shot.isBlack) {
            bestThumb = shot.url;
            firstWasBlack = false;
          }
        }
      }
    }

    return {
      duration,
      width,
      height,
      thumbnailUrl: bestThumb || thumbnails[0],
      thumbnails,
    };
  } finally {
    cleanup();
  }
}

export async function loadLocalMediaFile(
  file: File,
  existingId?: string
): Promise<{ asset: MediaAsset; blob: Blob }> {
  if (file.size === 0) {
    throw new Error(`File "${file.name}" is empty (0 bytes).`);
  }
  const id = existingId || uid('asset');
  const url = URL.createObjectURL(file);
  const cleanName = file.name.replace(/\.[^/.]+$/, '') || file.name || 'Media';
  const detectedKind = await detectLocalMediaKind(file);

  if (detectedKind === 'video') {
    let probed: {
      duration: number;
      width: number;
      height: number;
      thumbnailUrl?: string;
      thumbnails: string[];
    };
    try {
      probed = await probeVideoAndExtractThumbnails(url, file.name, 4);
    } catch (err) {
      URL.revokeObjectURL(url);
      throw err;
    }
    return {
      blob: file,
      asset: {
        id,
        name: cleanName,
        kind: 'video',
        url,
        duration: probed.duration,
        width: probed.width,
        height: probed.height,
        thumbnailUrl: probed.thumbnailUrl,
        thumbnails: probed.thumbnails,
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
