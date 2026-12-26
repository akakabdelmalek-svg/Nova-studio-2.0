import { ProjectState, TimelineClip } from '../types/studio';

export const MIN_CLIP_DUR = 0.05;
const round3 = (n: number) => Number(n.toFixed(3));

/**
 * Ensures the primary video track(s) are tightly packed edge-to-edge starting
 * at 0.000s with zero gaps and zero overlaps, and no clip starts below 0.
 */
export function packMainTrack(project: ProjectState): ProjectState {
  const videoTrackIds = new Set(
    project.tracks.filter((t) => t.type === 'video').map((t) => t.id)
  );
  if (videoTrackIds.size === 0) return project;

  let changed = false;
  const nextStartById = new Map<string, number>();

  for (const trackId of videoTrackIds) {
    const lane = project.clips
      .filter((c) => c.trackId === trackId)
      .sort((a, b) => a.startTime - b.startTime);

    let cursor = 0;
    for (const c of lane) {
      const targetStart = round3(cursor);
      if (Math.abs(c.startTime - targetStart) > 0.0005) {
        nextStartById.set(c.id, targetStart);
        changed = true;
      }
      cursor += Math.max(MIN_CLIP_DUR, c.duration);
    }
  }

  // Clamp any negative start times on non-video tracks
  for (const c of project.clips) {
    if (!videoTrackIds.has(c.trackId) && c.startTime < 0) {
      nextStartById.set(c.id, 0);
      changed = true;
    }
  }

  if (!changed) return project;
  return {
    ...project,
    clips: project.clips.map((c) => {
      const ns = nextStartById.get(c.id);
      return ns !== undefined ? { ...c, startTime: ns } : c;
    }),
  };
}

/**
 * Shifts all non-video (overlay, effect, text, audio) clips starting at or after
 * `anchorTime` by `delta` seconds so the whole timeline stays in sync when a
 * main-track clip changes duration, is inserted, duplicated, or deleted.
 */
function rippleLayerClips(
  clips: TimelineClip[],
  videoTrackIds: Set<string>,
  anchorTime: number,
  delta: number,
  clampInsideWindow?: { start: number; end: number }
): TimelineClip[] {
  if (Math.abs(delta) < 0.0005 && !clampInsideWindow) return clips;
  return clips.map((c) => {
    if (videoTrackIds.has(c.trackId)) return c;
    if (c.startTime >= anchorTime - 0.04) {
      return { ...c, startTime: round3(Math.max(0, c.startTime + delta)) };
    }
    if (
      clampInsideWindow &&
      c.startTime >= clampInsideWindow.start - 0.04 &&
      c.startTime < clampInsideWindow.end
    ) {
      return { ...c, startTime: round3(Math.max(0, clampInsideWindow.start)) };
    }
    return c;
  });
}

/** Returns total length of the primary video track (0 if empty). */
export function getMainTrackDuration(project: ProjectState): number {
  const mainTrack = project.tracks.find((t) => t.type === 'video');
  if (!mainTrack) return 0;
  return project.clips
    .filter((c) => c.trackId === mainTrack.id)
    .reduce((sum, c) => sum + Math.max(MIN_CLIP_DUR, c.duration), 0);
}

/**
 * Applies a clip update while guaranteeing zero gaps on the main video track
 * and rippling downstream main + layer clips whenever duration changes.
 */
export function applyMagneticClipUpdate(
  prev: ProjectState,
  clipId: string,
  updater: (clip: TimelineClip) => TimelineClip
): ProjectState {
  const oldClip = prev.clips.find((c) => c.id === clipId);
  if (!oldClip) return prev;

  const videoTrackIds = new Set(
    prev.tracks.filter((t) => t.type === 'video').map((t) => t.id)
  );
  const isMain = videoTrackIds.has(oldClip.trackId);

  const rawUpdated = updater(oldClip);
  const rawDur = Number.isFinite(rawUpdated.duration) ? rawUpdated.duration : oldClip.duration;
  const rawStart = Number.isFinite(rawUpdated.startTime) ? rawUpdated.startTime : oldClip.startTime;
  const safeDur = round3(Math.max(MIN_CLIP_DUR, rawDur));
  const safeStart = round3(Math.max(0, rawStart));
  const updated: TimelineClip = {
    ...rawUpdated,
    duration: safeDur,
    startTime: safeStart,
  };

  if (isMain) {
    const oldEnd = oldClip.startTime + oldClip.duration;
    const durDelta = safeDur - oldClip.duration;

    // Replace the edited clip (keep its startTime pinned at oldClip.startTime so packMainTrack preserves order)
    let nextClips = prev.clips.map((c) =>
      c.id === clipId
        ? { ...updated, startTime: oldClip.startTime }
        : c
    );

    if (Math.abs(durDelta) > 0.0005) {
      nextClips = rippleLayerClips(nextClips, videoTrackIds, oldEnd, durDelta);
    }

    return packMainTrack({ ...prev, clips: nextClips });
  }

  // Secondary layer clip: prevent pushing past the end of the main storyline into empty space
  const mainEnd = getMainTrackDuration(prev);
  const maxAllowedStart = mainEnd > 0 ? Math.max(0, mainEnd - MIN_CLIP_DUR) : Math.max(0, updated.startTime);
  const clampedStart = round3(Math.min(maxAllowedStart, Math.max(0, updated.startTime)));

  return {
    ...prev,
    clips: prev.clips.map((c) =>
      c.id === clipId ? { ...updated, startTime: clampedStart } : c
    ),
  };
}

/**
 * Reorders a clip inside its main video track without ever creating gaps,
 * shifting all clips edge-to-edge starting from 0.000s.
 */
export function applyMagneticReorderMainClip(
  prev: ProjectState,
  clipId: string,
  targetIndex: number
): ProjectState {
  const moving = prev.clips.find((c) => c.id === clipId);
  if (!moving) return prev;

  const lane = prev.clips
    .filter((c) => c.trackId === moving.trackId)
    .sort((a, b) => a.startTime - b.startTime);
  const fromIdx = lane.findIndex((c) => c.id === clipId);
  if (fromIdx < 0) return prev;

  const clampedIdx = Math.max(0, Math.min(lane.length - 1, targetIndex));
  if (fromIdx === clampedIdx) return prev;

  const reordered = [...lane];
  const [item] = reordered.splice(fromIdx, 1);
  reordered.splice(clampedIdx, 0, item);

  let cursor = 0;
  const startMap = new Map<string, number>();
  for (const c of reordered) {
    startMap.set(c.id, round3(cursor));
    cursor += Math.max(MIN_CLIP_DUR, c.duration);
  }

  return {
    ...prev,
    clips: prev.clips.map((c) => {
      const ns = startMap.get(c.id);
      return ns !== undefined ? { ...c, startTime: ns } : c;
    }),
  };
}

/**
 * Magnetic ripple delete: closes any gap on the main video track and slides
 * downstream secondary layer clips left by the deleted clip's duration.
 */
export function applyMagneticDelete(prev: ProjectState, clipId: string): ProjectState {
  const deleted = prev.clips.find((c) => c.id === clipId);
  if (!deleted) return prev;

  const videoTrackIds = new Set(
    prev.tracks.filter((t) => t.type === 'video').map((t) => t.id)
  );
  let nextClips = prev.clips.filter((c) => c.id !== clipId);

  if (videoTrackIds.has(deleted.trackId)) {
    const oldEnd = deleted.startTime + deleted.duration;
    nextClips = rippleLayerClips(nextClips, videoTrackIds, oldEnd, -deleted.duration, {
      start: deleted.startTime,
      end: oldEnd,
    });
    return packMainTrack({ ...prev, clips: nextClips });
  }

  return { ...prev, clips: nextClips };
}

/**
 * Magnetic duplicate: inserts copy flush after the original and ripples
 * downstream main and layer clips forward when on a video track.
 */
export function applyMagneticDuplicate(
  prev: ProjectState,
  original: TimelineClip,
  copy: TimelineClip
): ProjectState {
  const videoTrackIds = new Set(
    prev.tracks.filter((t) => t.type === 'video').map((t) => t.id)
  );
  const idx = prev.clips.findIndex((c) => c.id === original.id);
  const inserted =
    idx >= 0
      ? [...prev.clips.slice(0, idx + 1), copy, ...prev.clips.slice(idx + 1)]
      : [...prev.clips, copy];

  if (videoTrackIds.has(original.trackId)) {
    const anchor = original.startTime + original.duration;
    const rippled = rippleLayerClips(
      inserted.map((c) => (c.id === copy.id ? { ...c, startTime: round3(anchor) } : c)),
      videoTrackIds,
      anchor,
      copy.duration
    );
    // Avoid double-shifting the newly inserted copy itself
    const restored = rippled.map((c) =>
      c.id === copy.id ? { ...c, startTime: round3(anchor) } : c
    );
    return packMainTrack({ ...prev, clips: restored });
  }

  return { ...prev, clips: inserted };
}

/**
 * Inserts a clip onto a main video track tightly at the nearest cut slot and
 * ripples downstream main and layer clips forward.
 */
export function applyMagneticInsertOnVideoTrack(
  prev: ProjectState,
  newClip: TimelineClip,
  dropTime?: number
): ProjectState {
  const videoTrackIds = new Set(
    prev.tracks.filter((t) => t.type === 'video').map((t) => t.id)
  );
  const lane = prev.clips
    .filter((c) => c.trackId === newClip.trackId)
    .sort((a, b) => a.startTime - b.startTime);

  if (dropTime === undefined || lane.length === 0) {
    const end = lane.reduce((s, c) => s + Math.max(MIN_CLIP_DUR, c.duration), 0);
    return packMainTrack({
      ...prev,
      clips: [...prev.clips, { ...newClip, startTime: round3(end) }],
    });
  }

  // Choose insertion slot index by comparing dropTime against clip midpoints
  let insertIdx = lane.length;
  for (let i = 0; i < lane.length; i++) {
    const mid = lane[i].startTime + lane[i].duration * 0.5;
    if (dropTime < mid) {
      insertIdx = i;
      break;
    }
  }

  const cutTime =
    insertIdx === 0
      ? 0
      : insertIdx < lane.length
        ? lane[insertIdx].startTime
        : lane[lane.length - 1].startTime + lane[lane.length - 1].duration;

  const rippledLayers = rippleLayerClips(prev.clips, videoTrackIds, cutTime, newClip.duration);
  const targetBeforeId = insertIdx < lane.length ? lane[insertIdx].id : null;

  let nextClips: TimelineClip[];
  const placedClip: TimelineClip = {
    ...newClip,
    startTime: round3(cutTime),
  };

  if (targetBeforeId) {
    const pos = rippledLayers.findIndex((c) => c.id === targetBeforeId);
    nextClips =
      pos >= 0
        ? [...rippledLayers.slice(0, pos), placedClip, ...rippledLayers.slice(pos)]
        : [...rippledLayers, placedClip];
  } else {
    nextClips = [...rippledLayers, placedClip];
  }

  return packMainTrack({ ...prev, clips: nextClips });
}
