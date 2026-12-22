// ai.js — rival drivers: follow the racing line, brake for bends, use items.

import { pointAt, sampleAt } from './track.js';

function angleDifference(a, b) {
  let diff = a - b;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  return diff;
}

/** Curvature ahead of a progress index, used to pick a braking point. */
export function bendAhead(progressIndex) {
  const here = sampleAt(progressIndex + 6);
  const ahead = sampleAt(progressIndex + 34);
  const turn = Math.abs(angleDifference(
    Math.atan2(ahead.ty, ahead.tx),
    Math.atan2(here.ty, here.tx),
  ));
  return turn;
}

/**
 * Controls for one rival. Each has a preferred lane that wanders slowly,
 * a skill factor for top speed, and mild rubber-banding toward the player
 * so the pack stays in the fight without ever feeling scripted.
 */
export function rivalControls(kart, player, raceTime, deltaSeconds) {
  const lookAhead = 26 + Math.abs(kart.speed) * 0.055;
  kart.aiLane += Math.sin(raceTime * 0.35 + kart.slot * 2.1) * deltaSeconds * 14;
  kart.aiLane = Math.max(-58, Math.min(58, kart.aiLane));
  const target = pointAt(kart.progressIndex + lookAhead, kart.aiLane);
  const wantedHeading = Math.atan2(target.y - kart.y, target.x - kart.x);
  const steerError = angleDifference(wantedHeading, kart.heading);
  const steer = Math.max(-1, Math.min(1, steerError * 2.4));

  const bend = bendAhead(kart.progressIndex);
  const cornerSpeed = 430 - Math.min(215, bend * 300);
  let throttle = 1;
  let brake = 0;
  if (kart.speed > cornerSpeed + 26) {
    throttle = 0.15;
    brake = 0.55;
  } else if (kart.speed > cornerSpeed) {
    throttle = 0.45;
  }
  if (Math.abs(steerError) > 1.15 && kart.speed > 150) {
    throttle = 0;
    brake = 0.8;
  }

  // Gentle catch-up: far behind the player they find a little pace,
  // far ahead they ease off a touch. Capped so skill still decides.
  const gapToPlayer = player.totalProgress - kart.totalProgress;
  const rubberBand = Math.max(-0.045, Math.min(0.07, gapToPlayer * 0.00035));
  kart.aiSkill = kart.baseSkill + rubberBand;

  const drift = bend > 0.62 && kart.speed > 265 && Math.abs(steer) > 0.55;
  return { throttle, brake, steer, drift };
}

/** Rivals fire items on a loose timer once they hold one. */
export function rivalWantsItem(kart, deltaSeconds, random = Math.random) {
  if (!kart.item || kart.finished || kart.spinTimer > 0) return false;
  kart.aiItemTimer -= deltaSeconds;
  if (kart.aiItemTimer > 0) return false;
  kart.aiItemTimer = 1.2 + random() * 2.4;
  return random() < 0.72;
}
