// Instant goal replay circular recorder and smooth slow-motion broadcast playback.

import { MATCH_RULES } from './config.js';
import { lerp } from './rng.js';

const MAX_FRAMES = 220;

export function createReplayRecorder() {
  return {
    frames: [],
    active: false,
    cursor: 0,
    elapsed: 0,
    goalInfo: null,
    shotArc: [],
  };
}

export function captureReplayFrame(recorder, match) {
  if (recorder.active) return;
  const snap = {
    ball: {
      x: match.ball.x,
      y: match.ball.y,
      z: match.ball.z,
      vx: match.ball.vx,
      vy: match.ball.vy,
      rollAngle: match.ball.rollAngle,
      shotPower: match.ball.shotPower,
    },
    players: match.players.map((p) => ({
      id: p.id,
      x: p.x,
      y: p.y,
      facing: p.facing,
      stride: p.stride,
      diveTimer: p.diveTimer,
      diveDir: p.diveDir,
      tackleTimer: p.tackleTimer,
      stamina: p.stamina,
    })),
    nets: {
      left: { ...match.nets.left },
      right: { ...match.nets.right },
    },
  };
  recorder.frames.push(snap);
  if (recorder.frames.length > MAX_FRAMES) {
    recorder.frames.shift();
  }
}

export function startGoalReplay(recorder, goalInfo) {
  if (recorder.frames.length < 18) return false;
  recorder.active = true;
  recorder.elapsed = 0;
  const startIdx = Math.max(0, recorder.frames.length - 125);
  recorder.frames = recorder.frames.slice(startIdx);
  recorder.cursor = 0;
  recorder.goalInfo = goalInfo;

  // Build smooth shot trajectory arc from last 55 frames before ball entered net
  recorder.shotArc = recorder.frames
    .slice(Math.max(0, recorder.frames.length - 75))
    .filter((_, idx) => idx % 2 === 0)
    .map((f) => ({ x: f.ball.x, y: f.ball.y, z: f.ball.z }));
  return true;
}

export function stopGoalReplay(recorder) {
  recorder.active = false;
  recorder.cursor = 0;
  recorder.elapsed = 0;
  recorder.goalInfo = null;
}

export function stepReplayPlayback(recorder, dt) {
  if (!recorder.active || recorder.frames.length === 0) return null;
  recorder.elapsed += dt;
  recorder.cursor += dt * 60 * MATCH_RULES.replayPlaybackRate;

  if (recorder.cursor >= recorder.frames.length - 1 || recorder.elapsed >= MATCH_RULES.replayDurationSec) {
    stopGoalReplay(recorder);
    return null;
  }

  const i0 = Math.floor(recorder.cursor);
  const i1 = Math.min(recorder.frames.length - 1, i0 + 1);
  const t = recorder.cursor - i0;
  const f0 = recorder.frames[i0];
  const f1 = recorder.frames[i1];

  return {
    ball: {
      x: lerp(f0.ball.x, f1.ball.x, t),
      y: lerp(f0.ball.y, f1.ball.y, t),
      z: lerp(f0.ball.z, f1.ball.z, t),
      vx: lerp(f0.ball.vx, f1.ball.vx, t),
      vy: lerp(f0.ball.vy, f1.ball.vy, t),
      rollAngle: lerp(f0.ball.rollAngle, f1.ball.rollAngle, t),
      shotPower: f1.ball.shotPower,
    },
    players: f0.players.map((p0, idx) => {
      const p1 = f1.players[idx] || p0;
      return {
        ...p0,
        x: lerp(p0.x, p1.x, t),
        y: lerp(p0.y, p1.y, t),
        stride: lerp(p0.stride, p1.stride, t),
      };
    }),
    nets: f1.nets,
    progress: recorder.cursor / Math.max(1, recorder.frames.length - 1),
    shotArc: recorder.shotArc,
    goalInfo: recorder.goalInfo,
  };
}
