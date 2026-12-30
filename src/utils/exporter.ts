import { ArrayBufferTarget as Mp4ArrayBufferTarget, Muxer as Mp4Muxer } from 'mp4-muxer';
import { ArrayBufferTarget as WebmArrayBufferTarget, Muxer as WebmMuxer } from 'webm-muxer';
import { ExportOptions, MediaAsset, ProjectState, TimelineClip } from '../types/studio';
import { audioEngine } from './audioEngine';
import {
  MediaElementCache,
  createMediaCache,
  getOrCreateImage,
  getVideoForClip,
  renderCompositionFrame,
} from './canvasRenderer';
import { getExportDimensions } from './defaults';

export interface ExportResult {
  blob: Blob;
  mimeType: string;
  extension: string;
  duration: number;
}

const EXPORT_SAMPLE_RATE = 48_000;
const EXPORT_AUDIO_BITRATE = 192_000;
const MAX_DECODE_AUDIO_BYTES = 120 * 1024 * 1024;

export function getSupportedExportMime(preferred: 'webm' | 'mp4'): {
  mimeType: string;
  extension: string;
} {
  // If WebCodecs is available, we produce deterministic MP4 (H.264+AAC) or WebM (VP9/VP8+Opus)
  if (typeof VideoEncoder !== 'undefined' && typeof AudioEncoder !== 'undefined') {
    if (preferred === 'mp4') {
      return { mimeType: 'video/mp4', extension: 'mp4' };
    }
    return { mimeType: 'video/webm', extension: 'webm' };
  }

  // Prefer WebM in MediaRecorder because Android's MediaRecorder MP4 muxer drops initial video frames
  const webmCandidates = [
    'video/webm;codecs=vp9,opus',
    'video/webm;codecs=vp8,opus',
    'video/webm',
  ];
  if (preferred === 'webm') {
    for (const mime of webmCandidates) {
      if (typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported(mime)) {
        return { mimeType: mime, extension: 'webm' };
      }
    }
  }

  const mp4Candidates = [
    'video/mp4;codecs=avc1.42E01E,mp4a.40.2',
    'video/mp4;codecs=avc1,mp4a.40.2',
    'video/mp4;codecs=avc1,mp4a',
    'video/mp4',
  ];
  if (preferred === 'mp4') {
    for (const mime of mp4Candidates) {
      if (typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported(mime)) {
        return { mimeType: mime, extension: 'mp4' };
      }
    }
  }

  for (const mime of webmCandidates) {
    if (typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported(mime)) {
      return { mimeType: mime, extension: 'webm' };
    }
  }

  return { mimeType: 'video/webm', extension: 'webm' };
}

function getEffectiveVideoDuration(vid: HTMLVideoElement, asset: MediaAsset): number | null {
  if (Number.isFinite(vid.duration) && vid.duration > 0) return vid.duration;
  if (Number.isFinite(asset.duration) && asset.duration > 0) return asset.duration;
  return null;
}

async function waitForImageReady(img: HTMLImageElement, timeoutMs = 4000): Promise<void> {
  if (!(img.complete && img.naturalWidth > 0)) {
    await new Promise<void>((resolve) => {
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
  // Ensure the bitmap is fully raster-decoded so frame 0 / transitions never draw blank on mobile
  if (typeof img.decode === 'function') {
    try {
      await Promise.race([
        img.decode(),
        new Promise<void>((resolve) => window.setTimeout(resolve, 1500)),
      ]);
    } catch {
      // ignore decode error
    }
  }
}

function waitForVideoReady(vid: HTMLVideoElement, timeoutMs = 6000): Promise<void> {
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
    try {
      vid.load();
    } catch {
      // ignore
    }
  });
}

function seekVideoExact(
  vid: HTMLVideoElement,
  targetTime: number,
  effectiveDuration: number | null,
  timeoutMs = 1800
): Promise<void> {
  const safeTarget =
    effectiveDuration !== null
      ? Math.max(0, Math.min(targetTime, Math.max(0, effectiveDuration - 0.02)))
      : Math.max(0, targetTime);

  if (vid.readyState >= 2 && !vid.seeking && Math.abs(vid.currentTime - safeTarget) < 0.008) {
    return Promise.resolve();
  }

  return new Promise<void>((resolve) => {
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      window.clearTimeout(timer);
      vid.removeEventListener('seeked', onSeeked);
      vid.removeEventListener('loadeddata', onReady);
      vid.removeEventListener('canplay', onReady);
      vid.removeEventListener('error', finish);
      resolve();
    };

    const onReady = () => {
      if (vid.readyState >= 2 && !vid.seeking) {
        finish();
      }
    };

    const onSeeked = () => {
      if (vid.readyState >= 2 && !vid.seeking) {
        finish();
      } else {
        vid.addEventListener('loadeddata', onReady);
        vid.addEventListener('canplay', onReady);
      }
    };

    const timer = window.setTimeout(finish, timeoutMs);
    vid.addEventListener('seeked', onSeeked);
    vid.addEventListener('error', finish);

    try {
      vid.currentTime = safeTarget;
    } catch {
      finish();
    }
  });
}

const exportSinkMap = new WeakMap<MediaElementCache, HTMLDivElement>();

function createPerClipVideoCache(
  project: ProjectState,
  assetsMap: Map<string, MediaAsset>
): MediaElementCache {
  const cache = createMediaCache();
  cache.clipVideos = new Map();

  let sink: HTMLDivElement | null = null;
  if (typeof document !== 'undefined' && document.body) {
    sink = document.createElement('div');
    sink.setAttribute('aria-hidden', 'true');
    sink.style.position = 'fixed';
    sink.style.left = '-9999px';
    sink.style.top = '-9999px';
    sink.style.width = '4px';
    sink.style.height = '4px';
    sink.style.opacity = '0.001';
    sink.style.pointerEvents = 'none';
    sink.style.overflow = 'hidden';
    document.body.appendChild(sink);
    exportSinkMap.set(cache, sink);
  }

  for (const clip of project.clips) {
    if (clip.kind !== 'video' || !clip.assetId) continue;
    const asset = assetsMap.get(clip.assetId);
    if (!asset || !asset.url) continue;
    const vid = document.createElement('video');
    if (/^https?:/i.test(asset.url)) {
      vid.crossOrigin = 'anonymous';
    }
    vid.src = asset.url;
    vid.playsInline = true;
    vid.preload = 'auto';
    vid.muted = true;
    vid.style.width = '2px';
    vid.style.height = '2px';
    sink?.appendChild(vid);
    cache.clipVideos.set(clip.id, vid);
    if (!cache.videos.has(asset.id)) {
      cache.videos.set(asset.id, vid);
    }
  }

  return cache;
}

function disposeMediaCache(cache: MediaElementCache): void {
  const seen = new Set<HTMLVideoElement>();
  const disposeVid = (v: HTMLVideoElement) => {
    if (seen.has(v)) return;
    seen.add(v);
    try {
      v.pause();
      v.muted = true;
      v.parentNode?.removeChild(v);
      v.removeAttribute('src');
      v.load();
    } catch {
      // ignore
    }
  };
  cache.clipVideos?.forEach(disposeVid);
  cache.videos.forEach(disposeVid);
  cache.clipVideos?.clear();
  cache.videos.clear();
  cache.lastVideoFrames?.clear();
  cache.images.clear();
  const sink = exportSinkMap.get(cache);
  if (sink) {
    try {
      sink.parentNode?.removeChild(sink);
    } catch {
      // ignore
    }
    exportSinkMap.delete(cache);
  }
}

function scheduleBufferClip(
  ctx: BaseAudioContext,
  destination: AudioNode,
  clip: TimelineClip,
  buffer: AudioBuffer,
  startOffsetSec: number,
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
  const startAt = startOffsetSec + clipStart;

  const fadeIn = Number.isFinite(clip.fadeIn) ? Math.max(0, clip.fadeIn) : 0;
  const fadeOut = Number.isFinite(clip.fadeOut) ? Math.max(0, clip.fadeOut) : 0;

  let fadeInEndOffset = 0;
  if (fadeIn > 0) {
    const safeFadeIn = Math.min(playDuration, fadeIn);
    gain.gain.setValueAtTime(0, startAt);
    gain.gain.linearRampToValueAtTime(baseVol, startAt + safeFadeIn);
    fadeInEndOffset = safeFadeIn;
  } else if (playDuration > 0.015) {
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

async function prepareProjectMediaAndAudio(
  project: ProjectState,
  assetsMap: Map<string, MediaAsset>,
  cache: MediaElementCache
): Promise<{
  audioBuffers: Map<string, AudioBuffer>;
  decodedVideoAudioBuffers: Map<string, AudioBuffer>;
}> {
  const tracksById = new Map(project.tracks.map((tr) => [tr.id, tr]));
  const audioBuffers = new Map<string, AudioBuffer>();
  const decodedVideoAudioBuffers = new Map<string, AudioBuffer>();
  const tasks: Promise<void>[] = [];
  const warmedImages = new Set<string>();
  const decodedAudioTried = new Set<string>();
  const decodedVideoTried = new Set<string>();

  for (const clip of project.clips) {
    if (!clip.assetId) continue;
    const asset = assetsMap.get(clip.assetId);
    if (!asset) continue;
    const track = tracksById.get(clip.trackId);

    if (asset.kind === 'image' && !warmedImages.has(asset.id)) {
      warmedImages.add(asset.id);
      getOrCreateImage(cache, asset);
      const img = cache.images.get(asset.id);
      if (img) tasks.push(waitForImageReady(img, 4000));
    }

    if (asset.kind === 'video') {
      const vid = getVideoForClip(cache, clip.id, asset);
      if (vid) {
        tasks.push(waitForVideoReady(vid, 6000));
      }
      if (!clip.muted && !track?.muted && !decodedVideoTried.has(asset.id) && asset.url) {
        decodedVideoTried.add(asset.id);
        tasks.push(
          audioEngine
            .ensureDecodedBuffer(`vid_audio_${asset.id}`, asset.url, {
              maxBytes: MAX_DECODE_AUDIO_BYTES,
            })
            .then((buf) => {
              if (buf) decodedVideoAudioBuffers.set(asset.id, buf);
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
        tasks.push(
          audioEngine
            .ensureDecodedBuffer(asset.id, asset.url, { maxBytes: MAX_DECODE_AUDIO_BYTES })
            .then((buf) => {
              if (buf) audioBuffers.set(asset.id, buf);
            })
        );
      }
    }
  }

  await Promise.all(tasks);
  return { audioBuffers, decodedVideoAudioBuffers };
}

async function renderOfflineAudioMix(
  project: ProjectState,
  totalDuration: number,
  sampleRate: number,
  audioBuffers: Map<string, AudioBuffer>,
  decodedVideoAudioBuffers: Map<string, AudioBuffer>
): Promise<AudioBuffer> {
  const numChannels = 2;
  const totalSamples = Math.max(1, Math.ceil(totalDuration * sampleRate));
  const offlineCtx = new OfflineAudioContext(numChannels, totalSamples, sampleRate);

  const masterGain = offlineCtx.createGain();
  masterGain.gain.value = 1;

  const limiter = offlineCtx.createDynamicsCompressor();
  limiter.threshold.value = -1.5;
  limiter.knee.value = 6;
  limiter.ratio.value = 12;
  limiter.attack.value = 0.003;
  limiter.release.value = 0.15;

  masterGain.connect(limiter);
  limiter.connect(offlineCtx.destination);

  const tracksById = new Map(project.tracks.map((tr) => [tr.id, tr]));

  for (const clip of project.clips) {
    if (clip.muted || !clip.assetId) continue;
    const track = tracksById.get(clip.trackId);
    if (track?.muted) continue;

    if (clip.kind === 'audio') {
      const buf = audioBuffers.get(clip.assetId);
      if (!buf) continue;
      scheduleBufferClip(offlineCtx, masterGain, clip, buf, 0, true);
    } else if (clip.kind === 'video') {
      const buf = decodedVideoAudioBuffers.get(clip.assetId);
      if (!buf) continue;
      scheduleBufferClip(offlineCtx, masterGain, clip, buf, 0, false);
    }
  }

  return offlineCtx.startRendering();
}

interface ValidatedWebCodecsPlan {
  videoConfig: VideoEncoderConfig;
  videoMuxerCodec: 'avc' | 'V_VP9' | 'V_VP8';
  audioConfig: AudioEncoderConfig;
  audioMuxerCodec: 'aac' | 'A_OPUS';
  container: 'mp4' | 'webm';
}

async function tryConfigureVideoEncoder(
  cfg: VideoEncoderConfig
): Promise<VideoEncoderConfig | null> {
  try {
    const support = await VideoEncoder.isConfigSupported(cfg);
    if (!support.supported) return null;
    const finalCfg = support.config || cfg;
    const probe = new VideoEncoder({
      output: () => {},
      error: () => {},
    });
    probe.configure(finalCfg);
    probe.close();
    return finalCfg;
  } catch {
    return null;
  }
}

async function tryConfigureAudioEncoder(
  cfg: AudioEncoderConfig
): Promise<AudioEncoderConfig | null> {
  try {
    const support = await AudioEncoder.isConfigSupported(cfg);
    if (!support.supported) return null;
    const finalCfg = support.config || cfg;
    const probe = new AudioEncoder({
      output: () => {},
      error: () => {},
    });
    probe.configure(finalCfg);
    probe.close();
    return finalCfg;
  } catch {
    return null;
  }
}

async function pickValidatedWebCodecsPlan(
  preferred: 'mp4' | 'webm',
  width: number,
  height: number,
  fps: number,
  videoBitrate: number
): Promise<ValidatedWebCodecsPlan | null> {
  if (typeof VideoEncoder === 'undefined' || typeof AudioEncoder === 'undefined') {
    return null;
  }

  const hwModes: HardwareAcceleration[] = ['no-preference', 'prefer-software', 'prefer-hardware'];

  const tryMp4Plan = async (): Promise<ValidatedWebCodecsPlan | null> => {
    const aacBitrates = [EXPORT_AUDIO_BITRATE, 128_000, 96_000];
    let audioConfig: AudioEncoderConfig | null = null;
    for (const sr of [EXPORT_SAMPLE_RATE, 44_100]) {
      for (const br of aacBitrates) {
        const tested = await tryConfigureAudioEncoder({
          codec: 'mp4a.40.2',
          sampleRate: sr,
          numberOfChannels: 2,
          bitrate: br,
        });
        if (tested) {
          audioConfig = tested;
          break;
        }
      }
      if (audioConfig) break;
    }
    if (!audioConfig) return null;

    const avcCodecs = [
      'avc1.640034',
      'avc1.640033',
      'avc1.64002a',
      'avc1.4d002a',
      'avc1.420028',
      'avc1.42001f',
      'avc1.42E01E',
    ];
    for (const hw of hwModes) {
      for (const codec of avcCodecs) {
        const tested = await tryConfigureVideoEncoder({
          codec,
          width,
          height,
          bitrate: videoBitrate,
          framerate: fps,
          hardwareAcceleration: hw,
          avc: { format: 'avc' },
        });
        if (tested) {
          return {
            videoConfig: tested,
            videoMuxerCodec: 'avc',
            audioConfig,
            audioMuxerCodec: 'aac',
            container: 'mp4',
          };
        }
      }
    }
    return null;
  };

  const tryWebmPlan = async (): Promise<ValidatedWebCodecsPlan | null> => {
    let audioConfig: AudioEncoderConfig | null = null;
    for (const br of [EXPORT_AUDIO_BITRATE, 128_000, 96_000]) {
      const tested = await tryConfigureAudioEncoder({
        codec: 'opus',
        sampleRate: EXPORT_SAMPLE_RATE,
        numberOfChannels: 2,
        bitrate: br,
      });
      if (tested) {
        audioConfig = tested;
        break;
      }
    }
    if (!audioConfig) return null;

    const webmCodecs: Array<{ codec: string; muxer: 'V_VP9' | 'V_VP8' }> = [
      { codec: 'vp09.00.10.08', muxer: 'V_VP9' },
      { codec: 'vp8', muxer: 'V_VP8' },
    ];
    for (const hw of hwModes) {
      for (const c of webmCodecs) {
        const tested = await tryConfigureVideoEncoder({
          codec: c.codec,
          width,
          height,
          bitrate: videoBitrate,
          framerate: fps,
          hardwareAcceleration: hw,
        });
        if (tested) {
          return {
            videoConfig: tested,
            videoMuxerCodec: c.muxer,
            audioConfig,
            audioMuxerCodec: 'A_OPUS',
            container: 'webm',
          };
        }
      }
    }
    return null;
  };

  // Always prefer deterministic WebCodecs (MP4 then WebM) over MediaRecorder!
  // This avoids Android MediaRecorder's 3-second video drop & A/V desync completely.
  if (preferred === 'mp4') {
    const mp4 = await tryMp4Plan();
    if (mp4) return mp4;
    return tryWebmPlan();
  }
  const webm = await tryWebmPlan();
  if (webm) return webm;
  return tryMp4Plan();
}

function waitForEncoderQueue(
  encoder: VideoEncoder | AudioEncoder,
  maxQueue: number,
  timeoutMs = 2000
): Promise<void> {
  if (encoder.encodeQueueSize <= maxQueue) return Promise.resolve();
  return new Promise<void>((resolve) => {
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      window.clearTimeout(timer);
      encoder.ondequeue = null;
      resolve();
    };
    const timer = window.setTimeout(finish, timeoutMs);
    encoder.ondequeue = () => {
      if (encoder.encodeQueueSize <= maxQueue) finish();
    };
  });
}

async function runWebCodecsExportPlan(
  plan: ValidatedWebCodecsPlan,
  project: ProjectState,
  assetsMap: Map<string, MediaAsset>,
  totalDuration: number,
  width: number,
  height: number,
  fps: number,
  onProgress: (percent: number, currentTime: number) => void,
  signal: AbortSignal,
  onStatus?: (message: string) => void
): Promise<ExportResult> {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d', { willReadFrequently: false });
  if (!ctx) {
    throw new Error('Could not initialize 2D canvas context for export.');
  }

  const cache = createPerClipVideoCache(project, assetsMap);
  let videoEncoder: VideoEncoder | null = null;
  let audioEncoder: AudioEncoder | null = null;

  try {
    onStatus?.('Preparing media & decoding audio...');
    onProgress(3, 0);

    const { audioBuffers, decodedVideoAudioBuffers } = await prepareProjectMediaAndAudio(
      project,
      assetsMap,
      cache
    );
    if (signal.aborted) {
      throw new DOMException('Export cancelled', 'AbortError');
    }

    const audioSampleRate = plan.audioConfig.sampleRate || EXPORT_SAMPLE_RATE;

    onStatus?.('Mixing audio offline...');
    onProgress(8, 0);
    const renderedAudio = await renderOfflineAudioMix(
      project,
      totalDuration,
      audioSampleRate,
      audioBuffers,
      decodedVideoAudioBuffers
    );
    if (signal.aborted) {
      throw new DOMException('Export cancelled', 'AbortError');
    }

    let fatalError: Error | null = null;
    const isMp4 = plan.container === 'mp4';
    const mp4Target = isMp4 ? new Mp4ArrayBufferTarget() : null;
    const webmTarget = !isMp4 ? new WebmArrayBufferTarget() : null;

    const mp4Muxer = isMp4
      ? new Mp4Muxer({
          target: mp4Target!,
          video: {
            codec: 'avc',
            width,
            height,
            frameRate: fps,
          },
          audio: {
            codec: 'aac',
            numberOfChannels: 2,
            sampleRate: audioSampleRate,
          },
          fastStart: 'in-memory',
          firstTimestampBehavior: 'offset',
        })
      : null;

    const webmMuxer = !isMp4
      ? new WebmMuxer({
          target: webmTarget!,
          video: {
            codec: plan.videoMuxerCodec as 'V_VP9' | 'V_VP8',
            width,
            height,
            frameRate: fps,
          },
          audio: {
            codec: 'A_OPUS',
            numberOfChannels: 2,
            sampleRate: audioSampleRate,
          },
          firstTimestampBehavior: 'offset',
        })
      : null;

    videoEncoder = new VideoEncoder({
      output: (chunk, meta) => {
        if (mp4Muxer) mp4Muxer.addVideoChunk(chunk, meta);
        else if (webmMuxer) webmMuxer.addVideoChunk(chunk, meta);
      },
      error: (err) => {
        fatalError = err instanceof Error ? err : new Error('Video encoder failed.');
      },
    });
    videoEncoder.configure(plan.videoConfig);

    audioEncoder = new AudioEncoder({
      output: (chunk, meta) => {
        if (mp4Muxer) mp4Muxer.addAudioChunk(chunk, meta);
        else if (webmMuxer) webmMuxer.addAudioChunk(chunk, meta);
      },
      error: (err) => {
        fatalError = err instanceof Error ? err : new Error('Audio encoder failed.');
      },
    });
    audioEncoder.configure(plan.audioConfig);

    onStatus?.('Rendering every video frame...');

    const trackClipsMap = new Map<string, TimelineClip[]>();
    for (const track of project.tracks) {
      if (track.type === 'audio' || track.hidden) continue;
      trackClipsMap.set(
        track.id,
        project.clips
          .filter((c) => c.trackId === track.id)
          .sort((a, b) => a.startTime - b.startTime)
      );
    }

    const totalFrames = Math.max(1, Math.round(totalDuration * fps));

    for (let frameIdx = 0; frameIdx < totalFrames; frameIdx++) {
      if (signal.aborted) {
        throw new DOMException('Export cancelled', 'AbortError');
      }
      if (fatalError) throw fatalError;

      const t = frameIdx / fps;
      const renderT = Math.min(t, Math.max(0, totalDuration - 0.001));

      const seekPromises: Promise<void>[] = [];
      for (const track of project.tracks) {
        if (track.type === 'audio' || track.hidden) continue;
        const clipsOnTrack = trackClipsMap.get(track.id) || [];
        const isMain = track.type === 'video';

        for (let ci = 0; ci < clipsOnTrack.length; ci++) {
          const clip = clipsOnTrack[ci];
          if (renderT < clip.startTime || renderT >= clip.startTime + clip.duration) continue;

          const speed = Math.max(0.25, Math.min(4, Number.isFinite(clip.speed) ? clip.speed : 1));
          const localTime = renderT - clip.startTime;

          if (clip.kind === 'video' && clip.assetId) {
            const asset = assetsMap.get(clip.assetId);
            const vid = asset ? getVideoForClip(cache, clip.id, asset) : null;
            if (asset && vid) {
              const targetVidTime = (clip.sourceOffset || 0) + localTime * speed;
              const effDur = getEffectiveVideoDuration(vid, asset);
              seekPromises.push(seekVideoExact(vid, targetVidTime, effDur));
            }
          }

          const tDur =
            isMain && clip.transitionIn.type !== 'none'
              ? Math.min(clip.transitionIn.duration, clip.duration * 0.8)
              : 0;
          if (isMain && tDur > 0 && localTime < tDur && ci > 0) {
            const prevClip = clipsOnTrack[ci - 1];
            if (prevClip.kind === 'video' && prevClip.assetId) {
              const prevAsset = assetsMap.get(prevClip.assetId);
              const prevVid = prevAsset ? getVideoForClip(cache, prevClip.id, prevAsset) : null;
              if (prevAsset && prevVid) {
                const prevSpeed = Math.max(
                  0.25,
                  Math.min(4, Number.isFinite(prevClip.speed) ? prevClip.speed : 1)
                );
                const prevTarget = (prevClip.sourceOffset || 0) + prevClip.duration * prevSpeed;
                const prevEffDur = getEffectiveVideoDuration(prevVid, prevAsset);
                seekPromises.push(seekVideoExact(prevVid, prevTarget, prevEffDur));
              }
            }
          }
        }
      }

      if (seekPromises.length > 0) {
        await Promise.all(seekPromises);
      }

      renderCompositionFrame(ctx, project, assetsMap, renderT, width, height, cache, null, false);

      const frameTimestampUs = Math.round((frameIdx * 1_000_000) / fps);
      const nextFrameTimestampUs = Math.round(((frameIdx + 1) * 1_000_000) / fps);
      const frame = new VideoFrame(canvas, {
        timestamp: frameTimestampUs,
        duration: Math.max(1, nextFrameTimestampUs - frameTimestampUs),
      });
      try {
        videoEncoder.encode(frame, { keyFrame: frameIdx % fps === 0 });
      } finally {
        frame.close();
      }

      if (videoEncoder.encodeQueueSize > 6) {
        await waitForEncoderQueue(videoEncoder, 4, 2000);
      }

      onProgress(Math.min(90, 10 + ((frameIdx + 1) / totalFrames) * 80), t);
      if (frameIdx % 4 === 0) {
        await new Promise<void>((r) => setTimeout(r, 0));
      }
    }

    onStatus?.('Encoding synchronized audio...');
    onProgress(92, totalDuration);

    const numChannels = renderedAudio.numberOfChannels;
    const totalSamples = renderedAudio.length;
    const ch0 = renderedAudio.getChannelData(0);
    const ch1 = numChannels > 1 ? renderedAudio.getChannelData(1) : ch0;
    const chunkFrames = plan.container === 'mp4' ? 1024 : 960;

    for (let offset = 0; offset < totalSamples; offset += chunkFrames) {
      if (signal.aborted) {
        throw new DOMException('Export cancelled', 'AbortError');
      }
      if (fatalError) throw fatalError;

      const frames = Math.min(chunkFrames, totalSamples - offset);
      const planar = new Float32Array(frames * 2);
      planar.set(ch0.subarray(offset, offset + frames), 0);
      planar.set(ch1.subarray(offset, offset + frames), frames);

      const audioData = new AudioData({
        format: 'f32-planar',
        sampleRate: renderedAudio.sampleRate,
        numberOfFrames: frames,
        numberOfChannels: 2,
        timestamp: Math.round((offset / renderedAudio.sampleRate) * 1_000_000),
        data: planar,
      });

      try {
        audioEncoder.encode(audioData);
      } finally {
        audioData.close();
      }

      if (audioEncoder.encodeQueueSize > 16) {
        await waitForEncoderQueue(audioEncoder, 8, 2000);
      }
      onProgress(92 + ((offset + frames) / totalSamples) * 6, totalDuration);
    }

    onStatus?.('Finalizing video container...');
    await Promise.all([videoEncoder.flush(), audioEncoder.flush()]);
    if (fatalError) throw fatalError;

    if (mp4Muxer && mp4Target) {
      mp4Muxer.finalize();
      const blob = new Blob([mp4Target.buffer], { type: 'video/mp4' });
      if (blob.size === 0) throw new Error('Export produced an empty MP4 file.');
      onProgress(100, totalDuration);
      return {
        blob,
        mimeType: 'video/mp4',
        extension: 'mp4',
        duration: totalDuration,
      };
    }

    if (webmMuxer && webmTarget) {
      webmMuxer.finalize();
      const blob = new Blob([webmTarget.buffer], { type: 'video/webm' });
      if (blob.size === 0) throw new Error('Export produced an empty WebM file.');
      onProgress(100, totalDuration);
      return {
        blob,
        mimeType: 'video/webm',
        extension: 'webm',
        duration: totalDuration,
      };
    }

    throw new Error('Muxer did not produce output.');
  } finally {
    try {
      if (videoEncoder && videoEncoder.state !== 'closed') videoEncoder.close();
    } catch {
      // ignore
    }
    try {
      if (audioEncoder && audioEncoder.state !== 'closed') audioEncoder.close();
    } catch {
      // ignore
    }
    disposeMediaCache(cache);
  }
}

async function exportWithMediaRecorderFallback(
  project: ProjectState,
  assetsMap: Map<string, MediaAsset>,
  totalDuration: number,
  options: ExportOptions,
  onProgress: (percent: number, currentTime: number) => void,
  signal: AbortSignal,
  onStatus?: (message: string) => void
): Promise<ExportResult> {
  const rawDims = getExportDimensions(project.aspectRatio, options.resolution);
  const width = Math.max(2, rawDims.width & ~1);
  const height = Math.max(2, rawDims.height & ~1);
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Could not initialize 2D canvas context for video export.');
  }

  const cache = createPerClipVideoCache(project, assetsMap);
  const tracksById = new Map(project.tracks.map((tr) => [tr.id, tr]));

  onStatus?.('Preparing media & audio tracks...');
  const audioCtx = await audioEngine.resumeContext();
  const { audioBuffers, decodedVideoAudioBuffers } = await prepareProjectMediaAndAudio(
    project,
    assetsMap,
    cache
  );

  if (signal.aborted) {
    disposeMediaCache(cache);
    throw new DOMException('Export cancelled', 'AbortError');
  }

  // Paint frame 0 cleanly BEFORE capturing stream
  renderCompositionFrame(ctx, project, assetsMap, 0, width, height, cache, null, false);

  const fps = options.fps;
  const videoBitrate =
    options.quality === 'master' ? 22_000_000 : options.quality === 'high' ? 10_000_000 : 4_500_000;

  // Use manual requestFrame mode when supported so frame 0 is guaranteed to arrive immediately
  const supportsManualFrame =
    typeof CanvasCaptureMediaStreamTrack !== 'undefined' &&
    typeof canvas.captureStream === 'function';
  const stream = canvas.captureStream(supportsManualFrame ? 0 : fps);
  const videoTrack = stream.getVideoTracks()[0] as CanvasCaptureMediaStreamTrack | undefined;

  const audioDest = audioCtx.createMediaStreamDestination();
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

  const keepAliveOsc = audioCtx.createOscillator();
  const keepAliveGain = audioCtx.createGain();
  keepAliveGain.gain.value = 0;
  keepAliveOsc.connect(keepAliveGain);
  keepAliveGain.connect(audioDest);
  keepAliveOsc.start();

  for (const track of audioDest.stream.getAudioTracks()) {
    stream.addTrack(track);
  }

  // Prefer WebM VP8/VP9 + Opus here to avoid Android MediaRecorder's broken MP4 muxer timing
  const { mimeType, extension } = getSupportedExportMime('webm');
  let recorder: MediaRecorder;
  try {
    recorder = new MediaRecorder(stream, {
      mimeType,
      videoBitsPerSecond: videoBitrate,
      audioBitsPerSecond: EXPORT_AUDIO_BITRATE,
    });
  } catch {
    try {
      recorder = new MediaRecorder(stream, { mimeType, videoBitsPerSecond: videoBitrate });
    } catch {
      recorder = new MediaRecorder(stream, { videoBitsPerSecond: videoBitrate });
    }
  }

  const resolvedType = recorder.mimeType || mimeType;
  const resolvedExt = resolvedType.includes('mp4') ? 'mp4' : extension;
  const chunks: BlobPart[] = [];
  recorder.ondataavailable = (e) => {
    if (e.data && e.data.size > 0) chunks.push(e.data);
  };

  const scheduledSources: Array<{ source: AudioBufferSourceNode; gain: GainNode }> = [];
  let cleaned = false;
  const cleanup = () => {
    if (cleaned) return;
    cleaned = true;
    try {
      keepAliveOsc.stop();
      keepAliveOsc.disconnect();
      keepAliveGain.disconnect();
    } catch {
      // ignore
    }
    for (const item of scheduledSources) {
      try {
        item.source.stop();
        item.source.disconnect();
        item.gain.disconnect();
      } catch {
        // ignore
      }
    }
    try {
      masterGain.disconnect();
      limiter.disconnect();
      audioDest.disconnect();
    } catch {
      // ignore
    }
    disposeMediaCache(cache);
    stream.getTracks().forEach((t) => t.stop());
  };

  const recordingFinished = new Promise<Blob>((resolve, reject) => {
    recorder.onstop = () => {
      cleanup();
      const blob = new Blob(chunks, { type: resolvedType });
      if (blob.size === 0) {
        reject(new Error('Export produced an empty video file.'));
        return;
      }
      resolve(blob);
    };
    recorder.onerror = () => {
      cleanup();
      reject(new Error('MediaRecorder failed while encoding video.'));
    };
  });

  onStatus?.('Recording video & mixed audio...');
  await audioEngine.resumeContext();

  // Wait for recorder to ACTUALLY enter recording state before scheduling audio or advancing t=0!
  // This prevents Android MediaRecorder from discarding the first 2-3s of video while audio runs.
  const startedPromise = new Promise<void>((resolve) => {
    const timer = window.setTimeout(resolve, 600);
    recorder.addEventListener(
      'start',
      () => {
        window.clearTimeout(timer);
        resolve();
      },
      { once: true }
    );
  });

  recorder.start();
  await startedPromise;

  // Push initial frame 0 immediately so the encoder has a keyframe at pts=0 before audio starts
  renderCompositionFrame(ctx, project, assetsMap, 0, width, height, cache, null, false);
  videoTrack?.requestFrame?.();

  const leadIn = 0.05;
  const exportStartAudioTime = audioCtx.currentTime + leadIn;
  const startWallMs = performance.now() + leadIn * 1000;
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
      const node = scheduleBufferClip(audioCtx, masterGain, clip, buf, exportStartAudioTime, false);
      if (node) scheduledSources.push(node);
    }
  }

  let rafId = 0;
  let tailTimerId: number | null = null;
  let doneLoop = false;

  await new Promise<void>((resolve, reject) => {
    const tick = () => {
      if (signal.aborted) {
        if (doneLoop) return;
        doneLoop = true;
        cancelAnimationFrame(rafId);
        if (tailTimerId !== null) window.clearTimeout(tailTimerId);
        if (recorder.state !== 'inactive') {
          try {
            recorder.stop();
          } catch {
            cleanup();
          }
        } else {
          cleanup();
        }
        reject(new DOMException('Export cancelled', 'AbortError'));
        return;
      }

      const nowAudio = audioCtx.currentTime;
      if (nowAudio > lastAudioClock) {
        audioClockAlive = true;
        lastAudioClock = nowAudio;
      }
      const wallElapsed = (performance.now() - startWallMs) / 1000;
      const rawElapsed = audioClockAlive ? nowAudio - exportStartAudioTime : wallElapsed;
      const renderT = Math.max(0, Math.min(rawElapsed, Math.max(0, totalDuration - 0.001)));

      for (const clip of project.clips) {
        if (clip.kind !== 'video' || !clip.assetId) continue;
        const asset = assetsMap.get(clip.assetId);
        const vid = asset ? getVideoForClip(cache, clip.id, asset) : null;
        if (!asset || !vid) continue;
        const track = tracksById.get(clip.trackId);
        if (track?.hidden) {
          if (!vid.paused) vid.pause();
          continue;
        }
        const isActive =
          rawElapsed >= 0 && renderT >= clip.startTime && renderT < clip.startTime + clip.duration;
        if (isActive) {
          const speed = Math.max(0.25, Math.min(4, Number.isFinite(clip.speed) ? clip.speed : 1));
          const effDur = getEffectiveVideoDuration(vid, asset);
          const rawTarget = (clip.sourceOffset || 0) + (renderT - clip.startTime) * speed;
          const safeTarget =
            effDur !== null
              ? Math.max(0, Math.min(rawTarget, Math.max(0, effDur - 0.05)))
              : Math.max(0, rawTarget);
          vid.playbackRate = speed;
          if (vid.paused) {
            if (effDur !== null && Math.abs(vid.currentTime - safeTarget) > 0.08) {
              vid.currentTime = safeTarget;
            }
            void vid.play().catch(() => {});
          } else if (effDur !== null && Math.abs(vid.currentTime - safeTarget) > 0.2) {
            vid.currentTime = safeTarget;
          }
        } else if (!vid.paused) {
          vid.pause();
        }
      }

      renderCompositionFrame(ctx, project, assetsMap, renderT, width, height, cache, null, false);
      videoTrack?.requestFrame?.();
      onProgress(Math.min(99, (Math.max(0, rawElapsed) / totalDuration) * 100), renderT);

      if (rawElapsed >= totalDuration) {
        doneLoop = true;
        onStatus?.('Finalizing video & audio...');
        cache.clipVideos?.forEach((v) => v.pause());
        for (const item of scheduledSources) {
          try {
            item.source.stop();
          } catch {
            // ignore
          }
        }
        tailTimerId = window.setTimeout(() => {
          if (recorder.state !== 'inactive') {
            try {
              recorder.requestData();
            } catch {
              // ignore
            }
            try {
              recorder.stop();
            } catch {
              cleanup();
            }
          }
          onProgress(100, totalDuration);
          resolve();
        }, 80);
        return;
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
  });

  const blob = await recordingFinished;
  return { blob, mimeType: resolvedType, extension: resolvedExt, duration: totalDuration };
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

  audioEngine.stopAll();
  audioEngine.stopPreview();

  const rawDims = getExportDimensions(project.aspectRatio, options.resolution);
  const width = Math.max(2, rawDims.width & ~1);
  const height = Math.max(2, rawDims.height & ~1);
  const fps = options.fps;
  const videoBitrate =
    options.quality === 'master' ? 22_000_000 : options.quality === 'high' ? 10_000_000 : 4_500_000;

  // 1. Validate & run deterministic WebCodecs export (MP4 H.264+AAC or WebM VP9/VP8+Opus).
  //    Tries hardware/software profiles and automatically falls back from MP4 WebCodecs -> WebM WebCodecs
  //    before ever touching MediaRecorder!
  if (
    typeof VideoEncoder !== 'undefined' &&
    typeof VideoFrame !== 'undefined' &&
    typeof AudioEncoder !== 'undefined' &&
    typeof AudioData !== 'undefined' &&
    typeof OfflineAudioContext !== 'undefined'
  ) {
    const primaryPlan = await pickValidatedWebCodecsPlan(
      options.format,
      width,
      height,
      fps,
      videoBitrate
    );

    if (primaryPlan) {
      try {
        return await runWebCodecsExportPlan(
          primaryPlan,
          project,
          assetsMap,
          totalDuration,
          width,
          height,
          fps,
          onProgress,
          signal,
          onStatus
        );
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') throw err;
        console.warn(`WebCodecs ${primaryPlan.container} failed, trying alternate WebCodecs:`, err);

        // If MP4 WebCodecs failed mid-encode on Android, retry with WebM WebCodecs (VP9/VP8+Opus)
        const alternateFormat = primaryPlan.container === 'mp4' ? 'webm' : 'mp4';
        const altPlan = await pickValidatedWebCodecsPlan(
          alternateFormat,
          width,
          height,
          fps,
          videoBitrate
        );
        if (altPlan && altPlan.container !== primaryPlan.container) {
          try {
            return await runWebCodecsExportPlan(
              altPlan,
              project,
              assetsMap,
              totalDuration,
              width,
              height,
              fps,
              onProgress,
              signal,
              onStatus
            );
          } catch (altErr) {
            if (altErr instanceof DOMException && altErr.name === 'AbortError') throw altErr;
            console.warn('Alternate WebCodecs also failed, falling back to MediaRecorder:', altErr);
          }
        }
      }
    }
  }

  // 2. Hardened MediaRecorder fallback (only if WebCodecs is unavailable or fails on all codecs)
  return exportWithMediaRecorderFallback(
    project,
    assetsMap,
    totalDuration,
    options,
    onProgress,
    signal,
    onStatus
  );
}
