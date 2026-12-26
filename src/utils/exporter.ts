import { ExportOptions, MediaAsset, ProjectState, TimelineClip } from '../types/studio';
import { audioEngine } from './audioEngine';
import {
  createMediaCache,
  getOrCreateImage,
  getOrCreateVideo,
  renderCompositionFrame,
} from './canvasRenderer';
import { getExportDimensions } from './defaults';

export interface ExportResult {
  blob: Blob;
  mimeType: string;
  extension: string;
  duration: number;
}

export function getSupportedExportMime(preferred: 'webm' | 'mp4'): {
  mimeType: string;
  extension: string;
} {
  if (preferred === 'mp4') {
    const mp4Candidates = [
      'video/mp4;codecs=avc1.42E01E,mp4a.40.2',
      'video/mp4;codecs=avc1,mp4a.40.2',
      'video/mp4;codecs=avc1,mp4a',
      'video/mp4',
    ];
    for (const mime of mp4Candidates) {
      if (typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported(mime)) {
        return { mimeType: mime, extension: 'mp4' };
      }
    }
  }

  const webmCandidates = [
    'video/webm;codecs=vp9,opus',
    'video/webm;codecs=vp8,opus',
    'video/webm;codecs=vp9,pcm',
    'video/webm',
  ];
  for (const mime of webmCandidates) {
    if (typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported(mime)) {
      return { mimeType: mime, extension: 'webm' };
    }
  }

  return { mimeType: 'video/webm', extension: 'webm' };
}

function computeClipEnvelopeGain(clip: TimelineClip, elapsedInClip: number): number {
  const volPct = Number.isFinite(clip.volume) ? clip.volume : 100;
  const baseVol = Math.max(0, Math.min(2, volPct / 100));
  if (baseVol <= 0) return 0;

  const dur = Number.isFinite(clip.duration) ? Math.max(0.001, clip.duration) : 0.001;
  const fadeIn = Number.isFinite(clip.fadeIn) ? Math.max(0, clip.fadeIn) : 0;
  const fadeOut = Number.isFinite(clip.fadeOut) ? Math.max(0, clip.fadeOut) : 0;

  let env = 1;
  if (fadeIn > 0 && elapsedInClip < fadeIn) {
    env = Math.min(env, Math.max(0, elapsedInClip / fadeIn));
  }
  const remaining = dur - elapsedInClip;
  if (fadeOut > 0 && remaining < fadeOut) {
    env = Math.min(env, Math.max(0, remaining / fadeOut));
  }
  return baseVol * env;
}

function scheduleBufferClip(
  ctx: AudioContext,
  destination: AudioNode,
  clip: TimelineClip,
  buffer: AudioBuffer,
  exportStartAudioTime: number,
  allowLoop: boolean
): { source: AudioBufferSourceNode; gain: GainNode } | null {
  if (!Number.isFinite(buffer.duration) || buffer.duration <= 0) return null;

  const clipStart = Number.isFinite(clip.startTime) ? Math.max(0, clip.startTime) : 0;
  const clipDur = Number.isFinite(clip.duration) ? Math.max(0, clip.duration) : 0;
  if (clipDur <= 0.005) return null;

  const speed = Math.max(0.25, Math.min(4, Number.isFinite(clip.speed) ? clip.speed : 1));
  const srcOffset = Number.isFinite(clip.sourceOffset) ? Math.max(0, clip.sourceOffset) : 0;
  const shouldLoop = allowLoop && buffer.duration >= 3.0;

  if (!shouldLoop && srcOffset >= buffer.duration) return null;

  const offsetInSource = shouldLoop
    ? ((srcOffset % buffer.duration) + buffer.duration) % buffer.duration
    : Math.max(0, srcOffset);

  const maxPlayableDur = shouldLoop
    ? clipDur
    : Math.max(0.005, (buffer.duration - offsetInSource) / speed);
  const playDuration = Math.min(clipDur, maxPlayableDur);
  if (playDuration <= 0.005) return null;

  const volPct = Number.isFinite(clip.volume) ? clip.volume : 100;
  const baseVol = Math.max(0, Math.min(2, volPct / 100));
  if (baseVol <= 0) return null;

  const source = ctx.createBufferSource();
  source.buffer = buffer;
  source.playbackRate.value = speed;

  if (shouldLoop && offsetInSource + playDuration * speed > buffer.duration) {
    source.loop = true;
    source.loopStart = 0;
    source.loopEnd = buffer.duration;
  }

  const gain = ctx.createGain();
  const startAt = exportStartAudioTime + clipStart;

  const fadeIn = Number.isFinite(clip.fadeIn) ? Math.max(0, clip.fadeIn) : 0;
  const fadeOut = Number.isFinite(clip.fadeOut) ? Math.max(0, clip.fadeOut) : 0;

  let fadeInEndOffset = 0;
  if (fadeIn > 0) {
    const safeFadeIn = Math.min(playDuration, fadeIn);
    gain.gain.setValueAtTime(0, startAt);
    gain.gain.linearRampToValueAtTime(baseVol, startAt + safeFadeIn);
    fadeInEndOffset = safeFadeIn;
  } else if (playDuration > 0.015) {
    // 4ms micro de-click ramp on hard cuts
    gain.gain.setValueAtTime(0, startAt);
    gain.gain.linearRampToValueAtTime(baseVol, startAt + 0.004);
    fadeInEndOffset = 0.004;
  } else {
    gain.gain.setValueAtTime(baseVol, startAt);
  }

  if (fadeOut > 0 && playDuration > fadeInEndOffset + 0.02) {
    const safeFadeOut = Math.min(fadeOut, playDuration - fadeInEndOffset);
    const fadeStartOffset = Math.max(fadeInEndOffset, playDuration - safeFadeOut);
    gain.gain.setValueAtTime(baseVol, startAt + fadeStartOffset);
    gain.gain.linearRampToValueAtTime(0.0001, startAt + playDuration);
  }

  source.connect(gain);
  gain.connect(destination);

  try {
    source.start(startAt, offsetInSource);
    source.stop(startAt + playDuration + 0.05);
  } catch {
    try {
      source.disconnect();
      gain.disconnect();
    } catch {
      // ignore
    }
    return null;
  }

  return { source, gain };
}

function waitForImageReady(img: HTMLImageElement, timeoutMs = 2500): Promise<void> {
  if (img.complete && img.naturalWidth > 0) return Promise.resolve();
  return new Promise<void>((resolve) => {
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      window.clearTimeout(timer);
      img.removeEventListener('load', finish);
      img.removeEventListener('error', finish);
      resolve();
    };
    const timer = window.setTimeout(finish, timeoutMs);
    img.addEventListener('load', finish);
    img.addEventListener('error', finish);
  });
}

function waitForVideoReady(vid: HTMLVideoElement, timeoutMs = 3000): Promise<void> {
  if (vid.readyState >= 2) return Promise.resolve();
  return new Promise<void>((resolve) => {
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      window.clearTimeout(timer);
      vid.removeEventListener('loadeddata', finish);
      vid.removeEventListener('canplay', finish);
      vid.removeEventListener('error', finish);
      resolve();
    };
    const timer = window.setTimeout(finish, timeoutMs);
    vid.addEventListener('loadeddata', finish);
    vid.addEventListener('canplay', finish);
    vid.addEventListener('error', finish);
  });
}

function waitForSeek(vid: HTMLVideoElement, targetTime: number, timeoutMs = 800): Promise<void> {
  const hasValidDur = Number.isFinite(vid.duration) && vid.duration > 0;
  if (!hasValidDur) return Promise.resolve();
  const safeTarget = Math.max(0, Math.min(targetTime, Math.max(0, vid.duration - 0.05)));
  if (Math.abs(vid.currentTime - safeTarget) < 0.03) return Promise.resolve();

  return new Promise<void>((resolve) => {
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      window.clearTimeout(timer);
      vid.removeEventListener('seeked', finish);
      vid.removeEventListener('error', finish);
      resolve();
    };
    const timer = window.setTimeout(finish, timeoutMs);
    vid.addEventListener('seeked', finish);
    vid.addEventListener('error', finish);
    try {
      vid.currentTime = safeTarget;
    } catch {
      finish();
    }
  });
}

function createSilenceKeepAlive(ctx: AudioContext, destination: AudioNode): { stop: () => void } {
  if (typeof ctx.createConstantSource === 'function') {
    const constant = ctx.createConstantSource();
    constant.offset.value = 0;
    constant.connect(destination);
    constant.start();
    return {
      stop: () => {
        try {
          constant.stop();
        } catch {
          // ignore
        }
        try {
          constant.disconnect();
        } catch {
          // ignore
        }
      },
    };
  }

  const osc = ctx.createOscillator();
  const silentGain = ctx.createGain();
  silentGain.gain.value = 0;
  osc.connect(silentGain);
  silentGain.connect(destination);
  osc.start();
  return {
    stop: () => {
      try {
        osc.stop();
      } catch {
        // ignore
      }
      try {
        osc.disconnect();
        silentGain.disconnect();
      } catch {
        // ignore
      }
    },
  };
}

export async function exportProjectVideo(
  project: ProjectState,
  assetsMap: Map<string, MediaAsset>,
  totalDuration: number,
  options: ExportOptions,
  onProgress: (percent: number, currentTime: number) => void,
  signal: AbortSignal,
  onStatus?: (message: string) => void
): Promise<ExportResult> {
  if (totalDuration <= 0.05) {
    throw new Error('Timeline is empty. Add at least one clip before exporting.');
  }

  // Stop any editor preview playback or audition audio before exporting
  audioEngine.stopAll();
  audioEngine.stopPreview();

  const { width, height } = getExportDimensions(project.aspectRatio, options.resolution);
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Could not initialize 2D canvas context for video export.');
  }

  const cache = createMediaCache();
  const tracksById = new Map(project.tracks.map((tr) => [tr.id, tr]));

  onStatus?.('Preparing media & audio tracks...');

  // Ensure AudioContext is unlocked & running before decoding/scheduling
  const audioCtx = await audioEngine.resumeContext();

  // Pre-warm images, videos, and decode audio tracks (including embedded video audio)
  const audioBuffers = new Map<string, AudioBuffer>();
  const decodedVideoAudioBuffers = new Map<string, AudioBuffer>();
  const videoFallbackAudioAssets = new Set<string>();
  const loadTasks: Promise<void>[] = [];
  const warmedImages = new Set<string>();
  const warmedVideos = new Set<string>();
  const decodedAudioTried = new Set<string>();
  const decodedVideoTried = new Set<string>();

  for (const clip of project.clips) {
    if (!clip.assetId) continue;
    const asset = assetsMap.get(clip.assetId);
    if (!asset) continue;
    const track = tracksById.get(clip.trackId);

    if (asset.kind === 'image' && !warmedImages.has(asset.id)) {
      warmedImages.add(asset.id);
      const img = getOrCreateImage(cache, asset);
      if (img) {
        loadTasks.push(waitForImageReady(img, 2500));
      } else {
        const freshImg = cache.images.get(asset.id);
        if (freshImg) loadTasks.push(waitForImageReady(freshImg, 2500));
      }
    }

    if (asset.kind === 'video') {
      if (!warmedVideos.has(asset.id)) {
        warmedVideos.add(asset.id);
        const v = getOrCreateVideo(cache, asset);
        if (v) {
          loadTasks.push(
            waitForVideoReady(v, 3000).then(async () => {
              // Pre-seek clips starting near t=0 so frame 0 isn't blank
              if (clip.startTime <= 0.1) {
                await waitForSeek(v, clip.sourceOffset || 0, 800);
              }
            })
          );
        }
      }

      if (!clip.muted && !track?.muted && !decodedVideoTried.has(asset.id)) {
        decodedVideoTried.add(asset.id);
        loadTasks.push(
          audioEngine
            .ensureDecodedBuffer(`vid_audio_${asset.id}`, asset.url, {
              maxBytes: 60 * 1024 * 1024,
            })
            .then((buf) => {
              if (buf) {
                decodedVideoAudioBuffers.set(asset.id, buf);
              } else {
                // Large file or decoder-unsupported codec -> fall back to live element audio capture
                videoFallbackAudioAssets.add(asset.id);
              }
            })
        );
      }
    }

    if (
      clip.kind === 'audio' &&
      !clip.muted &&
      !track?.muted &&
      !decodedAudioTried.has(asset.id)
    ) {
      decodedAudioTried.add(asset.id);
      const existing = audioEngine.getBuffer(asset.id);
      if (existing && Number.isFinite(existing.duration) && existing.duration > 0) {
        audioBuffers.set(asset.id, existing);
      } else if (asset.url) {
        loadTasks.push(
          audioEngine.ensureDecodedBuffer(asset.id, asset.url).then((buf) => {
            if (buf) audioBuffers.set(asset.id, buf);
          })
        );
      }
    }
  }

  await Promise.all(loadTasks);

  if (signal.aborted) {
    cache.videos.forEach((v) => {
      v.pause();
      v.removeAttribute('src');
      v.load();
    });
    throw new DOMException('Export cancelled', 'AbortError');
  }

  // Paint frame 0 before starting MediaRecorder so the video stream starts sharp
  renderCompositionFrame(ctx, project, assetsMap, 0, width, height, cache, null, false);

  const fps = options.fps;
  const videoBitrate =
    options.quality === 'master' ? 22_000_000 : options.quality === 'high' ? 10_000_000 : 4_500_000;
  const audioBitrate = 192_000;

  const stream = canvas.captureStream(fps);
  const audioDest = audioCtx.createMediaStreamDestination();

  // Isolated export audio bus: masterGain -> safety limiter -> MediaStreamDestination
  const masterGain = audioCtx.createGain();
  masterGain.gain.value = 1;
  const limiter = audioCtx.createDynamicsCompressor();
  limiter.threshold.value = -1.5;
  limiter.knee.value = 6;
  limiter.ratio.value = 12;
  limiter.attack.value = 0.003;
  limiter.release.value = 0.15;
  masterGain.connect(limiter);
  limiter.connect(audioDest);

  // Continuous zero-amplitude keep-alive prevents MediaRecorder from dropping audio during silent gaps
  const keepAlive = createSilenceKeepAlive(audioCtx, audioDest);

  // Fallback MediaElementAudioSource routing for video assets whose audio couldn't be pre-decoded
  const fallbackVideoNodes = new Map<
    string,
    { source: MediaElementAudioSourceNode; gain: GainNode }
  >();
  for (const assetId of videoFallbackAudioAssets) {
    const vid = cache.videos.get(assetId);
    if (!vid) continue;
    try {
      vid.muted = false;
      vid.volume = 1;
      const source = audioCtx.createMediaElementSource(vid);
      const gain = audioCtx.createGain();
      gain.gain.value = 0;
      source.connect(gain);
      gain.connect(masterGain);
      fallbackVideoNodes.set(assetId, { source, gain });
    } catch {
      // Keep muted if browser rejects element capture (e.g. tainted cross-origin)
      vid.muted = true;
    }
  }

  for (const track of audioDest.stream.getAudioTracks()) {
    stream.addTrack(track);
  }

  const { mimeType, extension } = getSupportedExportMime(options.format);
  let recorder: MediaRecorder;
  try {
    recorder = new MediaRecorder(stream, {
      mimeType,
      videoBitsPerSecond: videoBitrate,
      audioBitsPerSecond: audioBitrate,
    });
  } catch {
    try {
      recorder = new MediaRecorder(stream, {
        mimeType,
        videoBitsPerSecond: videoBitrate,
      });
    } catch {
      recorder = new MediaRecorder(stream, {
        videoBitsPerSecond: videoBitrate,
      });
    }
  }

  const resolvedType = recorder.mimeType || mimeType;
  const chunks: BlobPart[] = [];
  recorder.ondataavailable = (e) => {
    if (e.data && e.data.size > 0) chunks.push(e.data);
  };

  const scheduledSources: Array<{ source: AudioBufferSourceNode; gain: GainNode }> = [];
  let cleaned = false;

  const cleanupMedia = () => {
    if (cleaned) return;
    cleaned = true;

    keepAlive.stop();

    for (const item of scheduledSources) {
      try {
        item.source.stop();
      } catch {
        // ignore
      }
      try {
        item.source.disconnect();
        item.gain.disconnect();
      } catch {
        // ignore
      }
    }
    scheduledSources.length = 0;

    fallbackVideoNodes.forEach(({ source, gain }) => {
      try {
        source.disconnect();
        gain.disconnect();
      } catch {
        // ignore
      }
    });
    fallbackVideoNodes.clear();

    try {
      masterGain.disconnect();
      limiter.disconnect();
      audioDest.disconnect();
    } catch {
      // ignore
    }

    cache.videos.forEach((v) => {
      try {
        v.pause();
        v.muted = true;
        v.removeAttribute('src');
        v.load();
      } catch {
        // ignore
      }
    });

    stream.getTracks().forEach((t) => t.stop());
  };

  const recordingFinished = new Promise<Blob>((resolve, reject) => {
    recorder.onstop = () => {
      cleanupMedia();
      const blob = new Blob(chunks, { type: resolvedType });
      if (blob.size === 0) {
        reject(new Error('Export produced an empty video file. Please try WebM format.'));
        return;
      }
      resolve(blob);
    };
    recorder.onerror = () => {
      cleanupMedia();
      reject(new Error('MediaRecorder failed while encoding video.'));
    };
  });

  onStatus?.('Rendering frames & mixed audio...');

  // Re-ensure context is running right before starting recorder
  await audioEngine.resumeContext();
  recorder.start(250);

  // Schedule all audio clips and decoded video audio tracks relative to a shared hardware clock lead-in
  const leadInSec = 0.08;
  const exportStartAudioTime = audioCtx.currentTime + leadInSec;
  const startWallMs = performance.now() + leadInSec * 1000;
  let lastAudioClock = audioCtx.currentTime;
  let audioClockAlive = audioCtx.state === 'running';

  for (const clip of project.clips) {
    if (clip.muted || !clip.assetId) continue;
    const track = tracksById.get(clip.trackId);
    if (track?.muted) continue;

    if (clip.kind === 'audio') {
      const buf = audioBuffers.get(clip.assetId);
      if (!buf) continue;
      const node = scheduleBufferClip(audioCtx, masterGain, clip, buf, exportStartAudioTime, true);
      if (node) scheduledSources.push(node);
    } else if (clip.kind === 'video') {
      const buf = decodedVideoAudioBuffers.get(clip.assetId);
      if (!buf) continue;
      // Do NOT loop embedded video audio past source duration
      const node = scheduleBufferClip(audioCtx, masterGain, clip, buf, exportStartAudioTime, false);
      if (node) scheduledSources.push(node);
    }
  }

  let rafId = 0;
  let tailTimerId: number | null = null;
  let finishedLoop = false;

  await new Promise<void>((resolve, reject) => {
    const cancelNow = () => {
      if (finishedLoop) return;
      finishedLoop = true;
      cancelAnimationFrame(rafId);
      if (tailTimerId !== null) window.clearTimeout(tailTimerId);
      if (recorder.state !== 'inactive') {
        try {
          recorder.stop();
        } catch {
          cleanupMedia();
        }
      } else {
        cleanupMedia();
      }
      reject(new DOMException('Export cancelled', 'AbortError'));
    };

    const tick = () => {
      if (signal.aborted) {
        cancelNow();
        return;
      }

      const nowAudio = audioCtx.currentTime;
      if (nowAudio > lastAudioClock) {
        audioClockAlive = true;
        lastAudioClock = nowAudio;
      }
      const wallElapsed = (performance.now() - startWallMs) / 1000;
      const rawElapsed = audioClockAlive ? nowAudio - exportStartAudioTime : wallElapsed;
      const t = Math.max(0, Math.min(totalDuration, rawElapsed));

      // Sync video elements & fallback live audio gains (collect active assets first so array order never causes pause/play flicker)
      const activeVideoAssetIds = new Set<string>();
      const activeFallbackAssetIds = new Set<string>();

      for (const clip of project.clips) {
        if (clip.kind !== 'video' || !clip.assetId) continue;
        const asset = assetsMap.get(clip.assetId);
        if (!asset) continue;
        const vid = getOrCreateVideo(cache, asset);
        if (!vid) continue;
        const track = tracksById.get(clip.trackId);
        if (track?.hidden) continue;

        const isActive = rawElapsed >= 0 && t >= clip.startTime && t < clip.startTime + clip.duration;
        if (!isActive) continue;

        activeVideoAssetIds.add(asset.id);
        const speed = Math.max(0.25, Math.min(4, Number.isFinite(clip.speed) ? clip.speed : 1));
        const targetVidTime = (clip.sourceOffset || 0) + (t - clip.startTime) * speed;
        const hasValidDur = Number.isFinite(vid.duration) && vid.duration > 0;
        const safeTarget = hasValidDur
          ? Math.max(0, Math.min(targetVidTime, Math.max(0, vid.duration - 0.05)))
          : Math.max(0, targetVidTime);
        vid.playbackRate = speed;

        // Update fallback live audio gain envelope when video audio wasn't pre-decoded
        const fallbackNode = fallbackVideoNodes.get(asset.id);
        if (fallbackNode) {
          activeFallbackAssetIds.add(asset.id);
          const targetGain =
            clip.muted || track?.muted
              ? 0
              : computeClipEnvelopeGain(clip, Math.max(0, t - clip.startTime));
          fallbackNode.gain.gain.setTargetAtTime(targetGain, audioCtx.currentTime, 0.01);
        } else {
          // Audio already scheduled via pre-decoded AudioBuffer; keep video element muted
          vid.muted = true;
        }

        if (vid.paused) {
          if (hasValidDur && Math.abs(vid.currentTime - safeTarget) > 0.08) {
            vid.currentTime = safeTarget;
          }
          void vid.play().catch(() => {});
        } else if (hasValidDur && Math.abs(vid.currentTime - safeTarget) > 0.25) {
          vid.currentTime = safeTarget;
        }
      }

      // Pause any video elements not active at current playhead time
      cache.videos.forEach((vid, assetId) => {
        if (!activeVideoAssetIds.has(assetId) && !vid.paused) {
          vid.pause();
        }
      });

      // Silence any inactive fallback video audio nodes
      fallbackVideoNodes.forEach(({ gain }, assetId) => {
        if (!activeFallbackAssetIds.has(assetId)) {
          gain.gain.setTargetAtTime(0, audioCtx.currentTime, 0.01);
        }
      });

      renderCompositionFrame(ctx, project, assetsMap, t, width, height, cache, null, false);
      onProgress(Math.min(99, (t / totalDuration) * 100), t);

      if (rawElapsed >= totalDuration) {
        finishedLoop = true;
        onStatus?.('Finalizing video & audio...');
        cache.videos.forEach((v) => v.pause());
        fallbackVideoNodes.forEach(({ gain }) => {
          gain.gain.setTargetAtTime(0, audioCtx.currentTime, 0.01);
        });

        // Allow final buffered audio samples in MediaStreamDestination to flush before stopping
        tailTimerId = window.setTimeout(() => {
          if (signal.aborted) {
            if (recorder.state !== 'inactive') {
              try {
                recorder.stop();
              } catch {
                cleanupMedia();
              }
            }
            reject(new DOMException('Export cancelled', 'AbortError'));
            return;
          }
          if (recorder.state !== 'inactive') {
            try {
              recorder.requestData();
            } catch {
              // ignore
            }
            try {
              recorder.stop();
            } catch {
              cleanupMedia();
            }
          }
          onProgress(100, totalDuration);
          resolve();
        }, 160);
        return;
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
  });

  const blob = await recordingFinished;
  return { blob, mimeType: resolvedType, extension, duration: totalDuration };
}
