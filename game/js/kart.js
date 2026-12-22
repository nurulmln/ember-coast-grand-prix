// kart.js — one kart's state and arcade driving physics: grip, drift, boost, spin.

import { nearestSample, progressDelta, surfaceAt, START_PROGRESS, SAMPLES } from './track.js';

export const RACER_DEFS = [
  { name: 'YOU', body: '#ffcf3f', trim: '#e5484d', helmet: '#fff3d6' },
  { name: 'MIRA', body: '#e5484d', trim: '#7a1f2b', helmet: '#ffd9dc' },
  { name: 'JUNO', body: '#3fa7ff', trim: '#174a7c', helmet: '#e3f2ff' },
  { name: 'PIP', body: '#51c878', trim: '#1e5c38', helmet: '#e6ffe9' },
  { name: 'SABLE', body: '#9b5de5', trim: '#47246e', helmet: '#f1e4ff' },
  { name: 'ORIN', body: '#ff8c42', trim: '#8a3c10', helmet: '#ffe9d6' },
  { name: 'TESS', body: '#2ec4b6', trim: '#0f5a52', helmet: '#dcfffa' },
  { name: 'BRAM', body: '#f15bb5', trim: '#7c2457', helmet: '#ffe0f2' },
];

export function createKart(definition, slot, startPose, isPlayer) {
  return {
    name: definition.name,
    bodyColour: definition.body,
    trimColour: definition.trim,
    helmetColour: definition.helmet,
    isPlayer,
    slot,
    x: startPose.x,
    y: startPose.y,
    heading: startPose.heading,
    velocityX: 0,
    velocityY: 0,
    speed: 0,
    steerVisual: 0,
    drifting: false,
    driftDirection: 0,
    driftCharge: 0,
    boostTimer: 0,
    spinTimer: 0,
    shieldTimer: 0,
    item: null,
    itemRouletteTimer: 0,
    progressIndex: START_PROGRESS - 14 - Math.floor(slot / 2) * 17,
    totalProgress: START_PROGRESS - 14 - Math.floor(slot / 2) * 17,
    lap: 1,
    finished: false,
    finishTime: 0,
    racePosition: slot + 1,
    wheelSpin: 0,
    surface: 'asphalt',
    aiSkill: 0.9,
    aiLane: 0,
    aiItemTimer: 0,
  };
}

const SURFACE_GRIP = { asphalt: 1, dirt: 0.72, rough: 0.45 };
const SURFACE_TOP_SPEED = { asphalt: 1, dirt: 0.78, rough: 0.52 };

/**
 * Advance one kart. controls: { throttle, brake, steer (-1..1), drift }.
 * The kart keeps a velocity vector; grip bleeds off the sideways part, so
 * drifting (low grip, extra turn) slides the tail out and charges a boost.
 */
export function driveKart(kart, controls, deltaSeconds, events) {
  const dt = Math.min(deltaSeconds, 1 / 30);
  kart.surface = surfaceAt(kart.x, kart.y);
  const grip = SURFACE_GRIP[kart.surface];

  const forwardX = Math.cos(kart.heading);
  const forwardY = Math.sin(kart.heading);
  let forwardSpeed = kart.velocityX * forwardX + kart.velocityY * forwardY;
  let sideSpeed = -kart.velocityX * forwardY + kart.velocityY * forwardX;

  const spinning = kart.spinTimer > 0;
  if (spinning) {
    kart.spinTimer -= dt;
    kart.heading += dt * 11;
    forwardSpeed *= Math.pow(0.12, dt);
    sideSpeed *= Math.pow(0.12, dt);
    kart.drifting = false;
    kart.driftCharge = 0;
  } else {
    // Steering bites harder at speed, then eases off near top speed.
    const speedRatio = Math.min(1, Math.abs(forwardSpeed) / 330);
    const wantDrift = controls.drift && Math.abs(controls.steer) > 0.25 && forwardSpeed > 190;
    if (wantDrift && !kart.drifting) {
      kart.drifting = true;
      kart.driftDirection = Math.sign(controls.steer);
      kart.driftCharge = 0;
    }
    if (kart.drifting) {
      if (!controls.drift || forwardSpeed < 130) {
        // Releasing a charged drift fires the mini-boost it earned.
        if (kart.driftCharge > 0.55) {
          kart.boostTimer = Math.max(kart.boostTimer, 0.55 + kart.driftCharge * 0.55);
          events.push({ type: 'driftBoost', kart });
        }
        kart.drifting = false;
        kart.driftCharge = 0;
      } else {
        kart.driftCharge = Math.min(1.6, kart.driftCharge + dt);
        kart.heading += kart.driftDirection * (1.55 + 0.55 * Math.abs(controls.steer)) * dt * (0.55 + speedRatio * 0.6);
      }
    }
    if (!kart.drifting) {
      kart.heading += controls.steer * 2.35 * dt * speedRatio * (forwardSpeed < 0 ? -1 : 1);
    }
    kart.steerVisual += (controls.steer - kart.steerVisual) * Math.min(1, dt * 12);

    const boosting = kart.boostTimer > 0;
    if (boosting) kart.boostTimer -= dt;
    const topSpeed = 430 * SURFACE_TOP_SPEED[kart.surface] * (boosting ? 1.42 : 1) * (kart.isPlayer ? 1 : kart.aiSkill);
    if (controls.throttle > 0) {
      const push = (boosting ? 560 : 335) * grip;
      forwardSpeed += push * controls.throttle * dt * Math.max(0, 1 - forwardSpeed / (topSpeed * 1.12));
    }
    if (controls.brake > 0) {
      forwardSpeed -= (forwardSpeed > 12 ? 520 : 190) * controls.brake * dt;
      forwardSpeed = Math.max(forwardSpeed, -125);
    }
    // Rolling drag pulls speed toward the surface's ceiling.
    const drag = forwardSpeed > topSpeed ? 1.5 : 0.32;
    forwardSpeed -= forwardSpeed * drag * dt * (controls.throttle > 0 ? 0.35 : 1);
  }

  // Sideways velocity decays with grip; drifting keeps the slide alive.
  const sideGrip = kart.drifting ? 2.1 : 9.5 * grip;
  sideSpeed *= Math.exp(-sideGrip * dt);

  const newForwardX = Math.cos(kart.heading);
  const newForwardY = Math.sin(kart.heading);
  kart.velocityX = newForwardX * forwardSpeed - newForwardY * sideSpeed;
  kart.velocityY = newForwardY * forwardSpeed + newForwardX * sideSpeed;
  kart.x += kart.velocityX * dt;
  kart.y += kart.velocityY * dt;
  kart.speed = forwardSpeed;
  kart.wheelSpin += forwardSpeed * dt * 0.09;
  if (kart.shieldTimer > 0) kart.shieldTimer -= dt;

  updateProgress(kart);
}

/** Track lap progress from the nearest centreline sample, unwrapped. */
export function updateProgress(kart) {
  const near = nearestSample(kart.x, kart.y);
  const delta = progressDelta(kart.progressIndex, near.index);
  // Ignore wild jumps (e.g. being spun across the infield) unless the kart
  // is genuinely near the road it rejoins.
  if (Math.abs(delta) < 130 || near.distance < 70) {
    kart.totalProgress += delta;
  }
  kart.progressIndex = near.index;
  kart.lateral = near.lateral;
  kart.distanceFromCentre = near.distance;
  const lapsDone = Math.floor((kart.totalProgress - START_PROGRESS) / SAMPLES.length);
  kart.lap = Math.max(1, lapsDone + 1);
}

/** Spin a kart out exactly once, unless its shield bubble eats the hit. */
export function hitKart(kart, events) {
  if (kart.shieldTimer > 0) {
    kart.shieldTimer = 0;
    events.push({ type: 'shieldBlock', kart });
    return false;
  }
  if (kart.spinTimer > 0 || kart.finished) return false;
  kart.spinTimer = 1.15;
  kart.boostTimer = 0;
  events.push({ type: 'spin', kart });
  return true;
}

/** Soft kart-to-kart bumps so the pack jostles instead of overlapping. */
export function separateKarts(karts) {
  for (let i = 0; i < karts.length; i++) {
    for (let j = i + 1; j < karts.length; j++) {
      const a = karts[i];
      const b = karts[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const distance = Math.hypot(dx, dy);
      const minimum = 44;
      if (distance > 0.01 && distance < minimum) {
        const push = ((minimum - distance) / distance) * 0.5;
        a.x -= dx * push;
        a.y -= dy * push;
        b.x += dx * push;
        b.y += dy * push;
        const exchange = 0.22;
        const avx = a.velocityX;
        const avy = a.velocityY;
        a.velocityX += (b.velocityX - avx) * exchange;
        a.velocityY += (b.velocityY - avy) * exchange;
        b.velocityX += (avx - b.velocityX) * exchange;
        b.velocityY += (avy - b.velocityY) * exchange;
      }
    }
  }
}
