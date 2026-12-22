// main.js — Ember Coast Grand Prix race orchestration.
// States: menu (live grid behind the title) → countdown → racing → results.
// A demo mode (?demo=grid|race|item|finish, or D on the menu) lets the AI
// drive the player's kart so the game can show itself off unattended.

import {
  BOOST_PADS, SAMPLES, START_PROGRESS, cratePositions, gridSlot, pointAt, sceneryPositions,
} from './track.js';
import { RACER_DEFS, createKart, driveKart, separateKarts } from './kart.js';
import { createItemWorld, updateCrates, updateHazards, useItem } from './items.js';
import { rivalControls, rivalWantsItem } from './ai.js';
import { createInput, playerControls, consumeButtons } from './input.js';
import { createAudio } from './audio.js';
import { VIEW_HEIGHT, VIEW_WIDTH, createParticles, drawWorld, spawnParticles } from './render.js';
import { drawCountdown, drawHud, drawMenu, drawPaused, drawResults, ordinal } from './hud.js';

const TOTAL_LAPS = 5;
const canvas = document.getElementById('game-canvas');
const ctx = canvas.getContext('2d');
const input = createInput(canvas);
const audio = createAudio();
document.getElementById('fallback').remove();

const state = {
  phase: 'menu',
  time: 0,
  raceTime: 0,
  countdown: 0,
  countdownBeep: 4,
  karts: [],
  player: null,
  world: null,
  scenery: sceneryPositions(),
  boostPads: BOOST_PADS,
  particles: createParticles(),
  camera: { x: 0, y: 0 },
  message: '',
  messageTimer: 0,
  bestLapTime: 0,
  lapStartTime: 0,
  playerLapSeen: 1,
  demo: false,
  paused: false,
  totalLaps: TOTAL_LAPS,
};

function shuffledSlots() {
  // Player starts mid-grid so the opening laps are a fight through the pack.
  return [3, 0, 1, 2, 4, 5, 6, 7];
}

function resetRace() {
  const slots = shuffledSlots();
  state.karts = RACER_DEFS.map((definition, i) => {
    const slot = slots[i];
    const kart = createKart(definition, slot, gridSlot(slot), i === 0);
    kart.baseSkill = i === 0 ? 1 : 0.9 + ((i * 37) % 10) * 0.011;
    kart.aiSkill = kart.baseSkill;
    kart.aiLane = (slot % 2 === 0 ? -34 : 34);
    kart.aiItemTimer = 2 + i;
    return kart;
  });
  state.player = state.karts[0];
  state.world = createItemWorld(cratePositions());
  state.particles = createParticles();
  state.raceTime = 0;
  state.bestLapTime = 0;
  state.lapStartTime = 0;
  state.playerLapSeen = 1;
  state.message = '';
  state.messageTimer = 0;
  state.paused = false;
  updatePositions();
  snapCameraToPlayer();
}

function snapCameraToPlayer() {
  state.camera.x = state.player.x + 90;
  state.camera.y = state.player.y - 40;
}

function startCountdown() {
  resetRace();
  state.phase = 'countdown';
  state.countdown = 3.35;
  state.countdownBeep = 4;
  audio.unlock();
}

function showMessage(text, seconds = 2.2) {
  state.message = text;
  state.messageTimer = seconds;
}

function updatePositions() {
  const ordered = [...state.karts].sort((a, b) => {
    if (a.finished && b.finished) return a.finishTime - b.finishTime;
    if (a.finished) return -1;
    if (b.finished) return 1;
    return b.totalProgress - a.totalProgress;
  });
  ordered.forEach((kart, i) => {
    kart.racePosition = i + 1;
  });
}

function handleEvents(events) {
  for (const event of events) {
    const kart = event.kart;
    if (event.type === 'cratePickup') {
      spawnParticles(state.particles, event.x, event.y, { colour: '#ffd166', count: 14, speed: 120, size: 6 });
      if (kart.isPlayer) audio.pickup();
    } else if (event.type === 'itemReady' && kart.isPlayer) {
      audio.itemReady();
    } else if (event.type === 'turbo' || event.type === 'driftBoost') {
      spawnParticles(state.particles, kart.x, kart.y, { colour: '#ffb02e', count: 16, speed: 90, size: 8, grow: 14 });
      if (kart.isPlayer) audio.turbo();
    } else if (event.type === 'orbLaunch') {
      if (kart.isPlayer) audio.launch();
    } else if (event.type === 'spin' || event.type === 'orbHit' || event.type === 'oilHit') {
      spawnParticles(state.particles, kart.x, kart.y, { colour: '#ffe9d2', count: 18, speed: 150, size: 6 });
      if (kart.isPlayer) {
        audio.hit();
        showMessage('SPUN OUT!', 1.4);
      } else if (event.type === 'orbHit') {
        showMessage(`${kart.name} GOT HIT!`, 1.4);
      }
    } else if (event.type === 'shieldUp' || event.type === 'shieldBlock') {
      spawnParticles(state.particles, kart.x, kart.y, { colour: '#4dd8ff', count: 14, speed: 110, size: 6 });
      if (kart.isPlayer) audio.shield();
    }
  }
}

function checkBoostPads(kart, events) {
  for (const pad of BOOST_PADS) {
    const dx = kart.x - pad.x;
    const dy = kart.y - pad.y;
    if (dx * dx + dy * dy < 58 * 58 && kart.boostTimer < 0.4) {
      kart.boostTimer = 1.15;
      events.push({ type: 'turbo', kart });
    }
  }
}

function checkFinish(kart) {
  const finishProgress = START_PROGRESS + SAMPLES.length * TOTAL_LAPS;
  if (!kart.finished && kart.totalProgress >= finishProgress) {
    kart.finished = true;
    kart.finishTime = state.raceTime;
    if (kart.isPlayer) {
      state.phase = 'results';
      state.messageTimer = 0;
      audio.finish();
    } else if (state.phase === 'racing') {
      showMessage(`${kart.name} FINISHED ${ordinal(kart.racePosition)}`, 2);
    }
  }
}

function trackPlayerLap() {
  const player = state.player;
  if (player.lap > state.playerLapSeen && player.lap <= TOTAL_LAPS) {
    const lapTime = state.raceTime - state.lapStartTime;
    if (state.playerLapSeen >= 1 && lapTime > 5) {
      if (!state.bestLapTime || lapTime < state.bestLapTime) state.bestLapTime = lapTime;
    }
    state.lapStartTime = state.raceTime;
    state.playerLapSeen = player.lap;
    audio.lap();
    showMessage(player.lap === TOTAL_LAPS ? 'FINAL LAP!' : `LAP ${player.lap}`, 2.2);
  }
}

function stepRace(deltaSeconds) {
  state.raceTime += deltaSeconds;
  const events = [];
  const buttons = state.buttons;

  for (const kart of state.karts) {
    let controls;
    if (kart.isPlayer && !state.demo) {
      controls = playerControls(input);
      if (buttons.item) useItem(state.world, kart, state.karts, events);
    } else {
      controls = rivalControls(kart, state.player, state.raceTime, deltaSeconds);
      if (rivalWantsItem(kart, deltaSeconds)) useItem(state.world, kart, state.karts, events);
    }
    if (kart.finished) controls = { throttle: 0.35, brake: 0, steer: controls.steer, drift: false };
    driveKart(kart, controls, deltaSeconds, events);
    checkBoostPads(kart, events);
    if (kart.drifting && Math.abs(kart.speed) > 180) {
      spawnParticles(state.particles, kart.x, kart.y, {
        colour: kart.driftCharge > 0.55 ? 'rgba(255,176,46,0.75)' : 'rgba(240,240,255,0.6)',
        count: 2, speed: 36, size: 7, grow: 22, life: 0.55,
      });
    }
    if (kart.surface === 'rough' && Math.abs(kart.speed) > 120) {
      spawnParticles(state.particles, kart.x, kart.y, {
        colour: 'rgba(160,130,80,0.65)', count: 1, speed: 44, size: 8, grow: 16, life: 0.5,
      });
    }
  }
  separateKarts(state.karts);
  updateCrates(state.world, state.karts, deltaSeconds, events);
  updateHazards(state.world, state.karts, deltaSeconds, events);
  handleEvents(events);
  updatePositions();
  for (const kart of state.karts) checkFinish(kart);
  trackPlayerLap();
  audio.engine(Math.min(1, Math.abs(state.player.speed) / 560), state.player.boostTimer > 0);
}

function followCamera(deltaSeconds) {
  const player = state.player;
  const lookX = player.x + Math.cos(player.heading) * 110 + player.velocityX * 0.22;
  const lookY = player.y + Math.sin(player.heading) * 70 + player.velocityY * 0.22;
  const ease = 1 - Math.exp(-4.2 * deltaSeconds);
  state.camera.x += (lookX - state.camera.x) * ease;
  state.camera.y += (lookY - state.camera.y) * ease;
}

// --- Demo scenes: stage a real race state, then let the AI drive it. -------
function placeKart(kart, progress, lateral, speed) {
  const pose = pointAt(progress, lateral);
  kart.x = pose.x;
  kart.y = pose.y;
  kart.heading = pose.heading;
  kart.velocityX = Math.cos(pose.heading) * speed;
  kart.velocityY = Math.sin(pose.heading) * speed;
  kart.speed = speed;
  kart.progressIndex = ((Math.round(progress) % SAMPLES.length) + SAMPLES.length) % SAMPLES.length;
  kart.totalProgress = progress;
  kart.lap = Math.max(1, Math.floor((progress - START_PROGRESS) / SAMPLES.length) + 1);
}

function applyDemoScene(scene) {
  state.demo = true;
  startCountdown();
  if (scene === 'grid') {
    state.phase = 'countdown';
    state.countdown = 2.35;
    snapCameraToPlayer();
    return;
  }
  state.phase = 'racing';
  state.countdown = 0;
  if (scene === 'race') {
    // Mid-pack on lap 3, boost pad ahead and the dirt shortcut in frame.
    const base = START_PROGRESS + SAMPLES.length * 2 + 452;
    state.raceTime = 36.4;
    state.bestLapTime = 15.8;
    state.playerLapSeen = 3;
    state.lapStartTime = 31.6;
    placeKart(state.player, base, -18, 395);
    state.player.item = 'turbo';
    state.karts.slice(1).forEach((kart, i) => {
      placeKart(kart, base + [26, 12, -14, -30, 44, -48, 60][i], [-40, 38, 44, -44, 6, 20, -8][i], 380);
    });
  } else if (scene === 'item') {
    // Final lap: the player fires an Ember Orb at the leader.
    const base = START_PROGRESS + SAMPLES.length * 4 + 250;
    state.raceTime = 66.2;
    state.bestLapTime = 14.9;
    state.playerLapSeen = 5;
    state.lapStartTime = 59.8;
    placeKart(state.player, base, 10, 410);
    state.player.item = 'orb';
    state.karts.slice(1).forEach((kart, i) => {
      placeKart(kart, base + [34, 16, -18, -36, 52, -54, 70][i], [-30, 42, 40, -42, 4, 16, -14][i], 395);
    });
    const events = [];
    useItem(state.world, state.player, state.karts, events);
    state.player.item = 'shield';
    showMessage('FINAL LAP!', 3);
  } else if (scene === 'finish') {
    // Crossing the line first at the end of the final lap.
    const base = START_PROGRESS + SAMPLES.length * TOTAL_LAPS - 26;
    state.raceTime = 73.8;
    state.bestLapTime = 14.9;
    state.playerLapSeen = TOTAL_LAPS;
    state.lapStartTime = 59.8;
    placeKart(state.player, base, -12, 455);
    state.player.boostTimer = 1.2;
    state.karts.slice(1).forEach((kart, i) => {
      placeKart(kart, base - [22, 40, 58, 76, 96, 118, 140][i], [36, -40, 44, -30, 12, -16, 30][i], 400);
    });
    showMessage('FINISH!', 3);
  }
  updatePositions();
  snapCameraToPlayer();
  state.camera.x = state.player.x + Math.cos(state.player.heading) * 110;
  state.camera.y = state.player.y + Math.sin(state.player.heading) * 70;
}

function frame(now) {
  requestAnimationFrame(frame);
  if (!frame.last) frame.last = now;
  const deltaSeconds = Math.min(0.05, (now - frame.last) / 1000);
  frame.last = now;
  state.time += deltaSeconds;
  state.buttons = consumeButtons(input);
  if (state.messageTimer > 0) state.messageTimer -= deltaSeconds;

  if (state.buttons.mute) audio.toggleMute();
  if (state.buttons.pause && (state.phase === 'racing' || state.phase === 'countdown')) {
    state.paused = !state.paused;
  }

  if (!state.paused) {
    if (state.phase === 'menu') {
      if (state.buttons.confirm) {
        state.demo = false;
        startCountdown();
      } else if (state.buttons.demo) {
        applyDemoScene('race');
      }
      // Slow pan across the grid behind the title.
      state.camera.x = state.player.x + 150 + Math.sin(state.time * 0.24) * 120;
      state.camera.y = state.player.y - 30 + Math.cos(state.time * 0.19) * 40;
    } else if (state.phase === 'countdown') {
      if (state.buttons.restart) startCountdown();
      state.countdown -= deltaSeconds;
      const beep = Math.ceil(state.countdown - 0.35);
      if (beep !== state.countdownBeep && beep >= 0 && beep <= 3) {
        state.countdownBeep = beep;
        audio.countdown(beep === 0);
      }
      if (state.countdown <= 0) {
        state.phase = 'racing';
        state.lapStartTime = 0;
        showMessage('GO!', 1.1);
      }
      followCamera(deltaSeconds);
    } else if (state.phase === 'racing') {
      if (state.buttons.restart && !state.demo) startCountdown();
      else stepRace(deltaSeconds);
      followCamera(deltaSeconds);
    } else if (state.phase === 'results') {
      // Rivals keep circulating behind the results table.
      stepRace(deltaSeconds);
      followCamera(deltaSeconds);
      if (state.buttons.restart || state.buttons.confirm) {
        state.demo = false;
        startCountdown();
      }
    }
  }

  ctx.clearRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
  drawWorld(ctx, state, state.paused ? 0 : deltaSeconds);
  if (state.phase === 'menu') {
    drawMenu(ctx, state.time);
  } else {
    drawHud(ctx, state);
    if (state.phase === 'countdown') drawCountdown(ctx, state.countdown);
    if (state.phase === 'results') drawResults(ctx, state);
  }
  if (state.paused) drawPaused(ctx);
}

resetRace();
const demoScene = new URLSearchParams(window.location.search).get('demo');
if (demoScene) applyDemoScene(demoScene);
requestAnimationFrame(frame);

// Exposed for local verification scripts; harmless in normal play.
window.__emberCoast = { state, startCountdown, applyDemoScene };
