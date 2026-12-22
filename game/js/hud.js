// hud.js — race HUD, minimap, countdown, menu and results screens.

import { SAMPLES, START_PROGRESS } from './track.js';
import { ITEM_DEFS } from './items.js';
import { VIEW_WIDTH, VIEW_HEIGHT } from './render.js';

const ORDINALS = ['1st', '2nd', '3rd', '4th', '5th', '6th', '7th', '8th'];

export function ordinal(position) {
  return ORDINALS[position - 1] ?? `${position}th`;
}

export function formatTime(seconds) {
  if (!Number.isFinite(seconds) || seconds <= 0) return '0:00.0';
  const minutes = Math.floor(seconds / 60);
  const rest = seconds - minutes * 60;
  return `${minutes}:${rest.toFixed(1).padStart(4, '0')}`;
}

function panel(ctx, x, y, width, height, radius = 14) {
  ctx.save();
  ctx.fillStyle = 'rgba(24, 16, 42, 0.72)';
  ctx.strokeStyle = 'rgba(255, 190, 120, 0.45)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(x, y, width, height, radius);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function drawMinimap(ctx, karts, player) {
  const x = VIEW_WIDTH - 252;
  const y = 18;
  const width = 234;
  const height = 158;
  panel(ctx, x, y, width, height);
  ctx.save();
  ctx.translate(x + width / 2, y + height / 2 + 4);
  const scale = 0.105;
  ctx.beginPath();
  ctx.moveTo(SAMPLES[0].x * scale, SAMPLES[0].y * scale);
  for (let i = 4; i < SAMPLES.length; i += 4) {
    ctx.lineTo(SAMPLES[i].x * scale, SAMPLES[i].y * scale);
  }
  ctx.closePath();
  ctx.strokeStyle = 'rgba(255, 243, 214, 0.9)';
  ctx.lineWidth = 7;
  ctx.lineJoin = 'round';
  ctx.stroke();
  ctx.strokeStyle = '#474d5c';
  ctx.lineWidth = 4;
  ctx.stroke();
  const start = SAMPLES[START_PROGRESS];
  ctx.fillStyle = '#ffd166';
  ctx.fillRect(start.x * scale - 3, start.y * scale - 7, 6, 14);
  for (const kart of karts) {
    ctx.fillStyle = kart.bodyColour;
    ctx.strokeStyle = kart === player ? '#ffffff' : 'rgba(20,16,36,0.7)';
    ctx.lineWidth = kart === player ? 3 : 1.5;
    ctx.beginPath();
    ctx.arc(kart.x * scale, kart.y * scale, kart === player ? 7 : 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
  ctx.save();
  ctx.fillStyle = '#ffe9d2';
  ctx.font = 'bold 12px "Trebuchet MS", sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('EMBER COAST', x + 14, y + 22);
  ctx.restore();
}

function drawItemSlot(ctx, player, time) {
  const x = VIEW_WIDTH - 138;
  const y = VIEW_HEIGHT - 138;
  panel(ctx, x, y, 120, 120, 18);
  ctx.save();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffe9d2';
  ctx.font = 'bold 13px "Trebuchet MS", sans-serif';
  ctx.fillText('ITEM  [E]', x + 60, y + 24);
  if (player.itemRouletteTimer > 0) {
    const icons = Object.values(ITEM_DEFS);
    const shown = icons[Math.floor(time * 14) % icons.length];
    ctx.fillStyle = shown.colour;
    ctx.font = 'bold 54px "Trebuchet MS", sans-serif';
    ctx.fillText(shown.icon, x + 60, y + 82);
  } else if (player.item) {
    const def = ITEM_DEFS[player.item];
    ctx.shadowColor = def.colour;
    ctx.shadowBlur = 16;
    ctx.fillStyle = def.colour;
    ctx.font = 'bold 54px "Trebuchet MS", sans-serif';
    ctx.fillText(def.icon, x + 60, y + 80);
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#fff3d6';
    ctx.font = 'bold 14px "Trebuchet MS", sans-serif';
    ctx.fillText(def.label, x + 60, y + 106);
  } else {
    ctx.fillStyle = 'rgba(255, 233, 210, 0.4)';
    ctx.font = 'bold 40px "Trebuchet MS", sans-serif';
    ctx.fillText('?', x + 60, y + 80);
    ctx.font = '12px "Trebuchet MS", sans-serif';
    ctx.fillText('grab a crate', x + 60, y + 104);
  }
  ctx.restore();
}

function drawSpeedAndDrift(ctx, player) {
  const x = 18;
  const y = VIEW_HEIGHT - 128;
  panel(ctx, x, y, 212, 110, 18);
  ctx.save();
  const kmh = Math.round(Math.abs(player.speed) * 0.36);
  ctx.fillStyle = player.boostTimer > 0 ? '#ffb02e' : '#fff3d6';
  ctx.font = 'bold 52px "Trebuchet MS", sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(String(kmh), x + 18, y + 60);
  ctx.font = 'bold 16px "Trebuchet MS", sans-serif';
  ctx.fillStyle = '#ffe9d2';
  ctx.fillText('km/h', x + 112, y + 60);
  // Drift charge bar: fills blue, then gold when the mini-boost is ready.
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  ctx.beginPath();
  ctx.roundRect(x + 18, y + 76, 176, 14, 7);
  ctx.fill();
  const charge = Math.min(1, player.driftCharge / 0.9);
  if (charge > 0) {
    ctx.fillStyle = player.driftCharge > 0.55 ? '#ffb02e' : '#4dd8ff';
    ctx.beginPath();
    ctx.roundRect(x + 18, y + 76, 176 * charge, 14, 7);
    ctx.fill();
  }
  ctx.fillStyle = '#ffe9d2';
  ctx.font = 'bold 11px "Trebuchet MS", sans-serif';
  ctx.fillText(player.drifting ? 'DRIFT — release for boost!' : 'SHIFT / SPACE to drift', x + 18, y + 104);
  ctx.restore();
}

function drawStandings(ctx, karts) {
  const x = 18;
  const y = 118;
  panel(ctx, x, y, 158, 8 * 24 + 16);
  ctx.save();
  ctx.font = 'bold 15px "Trebuchet MS", sans-serif';
  const ordered = [...karts].sort((a, b) => a.racePosition - b.racePosition);
  ordered.forEach((kart, i) => {
    const rowY = y + 28 + i * 24;
    ctx.fillStyle = kart.bodyColour;
    ctx.beginPath();
    ctx.roundRect(x + 12, rowY - 12, 16, 16, 4);
    ctx.fill();
    ctx.fillStyle = kart.isPlayer ? '#ffd166' : '#fff3d6';
    ctx.textAlign = 'left';
    ctx.fillText(`${i + 1}  ${kart.name}`, x + 38, rowY + 2);
    if (kart.item) {
      ctx.fillStyle = ITEM_DEFS[kart.item].colour;
      ctx.textAlign = 'right';
      ctx.fillText(ITEM_DEFS[kart.item].icon, x + 146, rowY + 2);
    }
  });
  ctx.restore();
}

/** In-race HUD: lap, position, clock, standings, minimap, item, speed. */
export function drawHud(ctx, state) {
  const { player, karts, raceTime, totalLaps, message, messageTimer, time } = state;
  panel(ctx, 18, 18, 300, 86, 16);
  ctx.save();
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffd166';
  ctx.font = 'bold 40px "Trebuchet MS", sans-serif';
  ctx.fillText(`LAP ${Math.min(player.lap, totalLaps)}/${totalLaps}`, 36, 66);
  ctx.fillStyle = '#fff3d6';
  ctx.font = 'bold 30px "Trebuchet MS", sans-serif';
  ctx.fillText(ordinal(player.racePosition), 218, 66);
  ctx.font = 'bold 15px "Trebuchet MS", sans-serif';
  ctx.fillStyle = '#ffe9d2';
  ctx.fillText(`TIME ${formatTime(raceTime)}   BEST ${formatTime(state.bestLapTime)}`, 36, 92);
  ctx.restore();

  drawStandings(ctx, karts);
  drawMinimap(ctx, karts, player);
  drawItemSlot(ctx, player, time);
  drawSpeedAndDrift(ctx, player);

  if (messageTimer > 0 && message) {
    ctx.save();
    ctx.globalAlpha = Math.min(1, messageTimer);
    ctx.textAlign = 'center';
    ctx.font = 'bold 54px "Trebuchet MS", sans-serif';
    ctx.lineWidth = 8;
    ctx.strokeStyle = 'rgba(36, 20, 54, 0.85)';
    ctx.strokeText(message, VIEW_WIDTH / 2, 150);
    ctx.fillStyle = '#ffd166';
    ctx.fillText(message, VIEW_WIDTH / 2, 150);
    ctx.restore();
  }
  if (player.surface === 'rough' && !player.finished) {
    ctx.save();
    ctx.textAlign = 'center';
    ctx.font = 'bold 20px "Trebuchet MS", sans-serif';
    ctx.fillStyle = '#ffb02e';
    ctx.fillText('OFF TRACK — back to the asphalt!', VIEW_WIDTH / 2, VIEW_HEIGHT - 34);
    ctx.restore();
  }
}

/** Big centre countdown number, or GO. */
export function drawCountdown(ctx, countdown) {
  ctx.save();
  ctx.textAlign = 'center';
  const label = countdown > 0.35 ? String(Math.ceil(countdown - 0.35)) : 'GO!';
  ctx.font = 'bold 118px "Trebuchet MS", sans-serif';
  ctx.lineWidth = 14;
  ctx.strokeStyle = 'rgba(36, 20, 54, 0.9)';
  ctx.strokeText(label, VIEW_WIDTH / 2, 212);
  ctx.fillStyle = label === 'GO!' ? '#7be382' : '#ffd166';
  ctx.fillText(label, VIEW_WIDTH / 2, 212);
  ctx.font = 'bold 24px "Trebuchet MS", sans-serif';
  ctx.fillStyle = '#fff3d6';
  ctx.lineWidth = 6;
  ctx.strokeText('Hold W to launch — first to cross after 5 laps wins', VIEW_WIDTH / 2, 258);
  ctx.fillText('Hold W to launch — first to cross after 5 laps wins', VIEW_WIDTH / 2, 258);
  ctx.restore();
}

/** Title menu over the live grid scene. */
export function drawMenu(ctx, time) {
  ctx.save();
  const shade = ctx.createLinearGradient(0, 0, 0, VIEW_HEIGHT);
  shade.addColorStop(0, 'rgba(36, 20, 54, 0.42)');
  shade.addColorStop(0.55, 'rgba(36, 20, 54, 0.08)');
  shade.addColorStop(1, 'rgba(36, 20, 54, 0.55)');
  ctx.fillStyle = shade;
  ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
  ctx.textAlign = 'center';
  ctx.font = 'bold 86px "Trebuchet MS", sans-serif';
  ctx.lineWidth = 14;
  ctx.strokeStyle = 'rgba(36, 20, 54, 0.92)';
  ctx.strokeText('EMBER COAST', VIEW_WIDTH / 2, 138);
  ctx.fillStyle = '#ffd166';
  ctx.fillText('EMBER COAST', VIEW_WIDTH / 2, 138);
  ctx.font = 'bold 44px "Trebuchet MS", sans-serif';
  ctx.strokeText('GRAND PRIX', VIEW_WIDTH / 2, 192);
  ctx.fillStyle = '#ff8c42';
  ctx.fillText('GRAND PRIX', VIEW_WIDTH / 2, 192);
  ctx.font = 'bold 23px "Trebuchet MS", sans-serif';
  ctx.fillStyle = '#fff3d6';
  ctx.fillText('8 karts · 5 laps · items, drift boosts and a dirt shortcut', VIEW_WIDTH / 2, 238);

  panel(ctx, VIEW_WIDTH / 2 - 330, VIEW_HEIGHT - 196, 660, 158, 18);
  ctx.fillStyle = '#fff3d6';
  ctx.font = 'bold 21px "Trebuchet MS", sans-serif';
  const pulse = 0.72 + Math.sin(time * 4) * 0.28;
  ctx.globalAlpha = pulse;
  ctx.fillText('▶  CLICK or press ENTER to race', VIEW_WIDTH / 2, VIEW_HEIGHT - 148);
  ctx.globalAlpha = 1;
  ctx.font = '17px "Trebuchet MS", sans-serif';
  ctx.fillStyle = '#ffe9d2';
  ctx.fillText('WASD / arrows drive · SHIFT or SPACE drift · E or right-click use item', VIEW_WIDTH / 2, VIEW_HEIGHT - 112);
  ctx.fillText('Mouse: hold to accelerate, pointer side steers · P pause · R restart · M mute', VIEW_WIDTH / 2, VIEW_HEIGHT - 84);
  ctx.fillText('Grab ? crates for Turbo, Ember Orbs, Oil and Shields. Drift, then release for boost!', VIEW_WIDTH / 2, VIEW_HEIGHT - 56);
  ctx.restore();
}

/** Final results table once the player crosses the finish. */
export function drawResults(ctx, state) {
  const { karts, player } = state;
  ctx.save();
  ctx.fillStyle = 'rgba(28, 17, 46, 0.62)';
  ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
  ctx.textAlign = 'center';
  ctx.font = 'bold 72px "Trebuchet MS", sans-serif';
  ctx.lineWidth = 12;
  ctx.strokeStyle = 'rgba(36, 20, 54, 0.92)';
  const headline = player.racePosition === 1 ? '🏆 YOU WIN!' : `FINISHED ${ordinal(player.racePosition)}`;
  ctx.strokeText(headline, VIEW_WIDTH / 2, 128);
  ctx.fillStyle = '#ffd166';
  ctx.fillText(headline, VIEW_WIDTH / 2, 128);

  const ordered = [...karts].sort((a, b) => a.racePosition - b.racePosition);
  panel(ctx, VIEW_WIDTH / 2 - 280, 168, 560, ordered.length * 46 + 34, 20);
  ctx.font = 'bold 26px "Trebuchet MS", sans-serif';
  ordered.forEach((kart, i) => {
    const rowY = 168 + 52 + i * 46;
    ctx.fillStyle = kart.bodyColour;
    ctx.beginPath();
    ctx.roundRect(VIEW_WIDTH / 2 - 240, rowY - 24, 30, 30, 7);
    ctx.fill();
    ctx.fillStyle = kart.isPlayer ? '#ffd166' : '#fff3d6';
    ctx.textAlign = 'left';
    ctx.fillText(`${ordinal(i + 1)}   ${kart.name}`, VIEW_WIDTH / 2 - 190, rowY);
    ctx.textAlign = 'right';
    ctx.fillText(kart.finished ? formatTime(kart.finishTime) : 'racing…', VIEW_WIDTH / 2 + 240, rowY);
  });
  ctx.textAlign = 'center';
  ctx.font = 'bold 23px "Trebuchet MS", sans-serif';
  ctx.fillStyle = '#fff3d6';
  ctx.fillText('Press R or ENTER to race again', VIEW_WIDTH / 2, VIEW_HEIGHT - 58);
  ctx.restore();
}

/** Pause overlay. */
export function drawPaused(ctx) {
  ctx.save();
  ctx.fillStyle = 'rgba(28, 17, 46, 0.55)';
  ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
  ctx.textAlign = 'center';
  ctx.font = 'bold 64px "Trebuchet MS", sans-serif';
  ctx.fillStyle = '#ffd166';
  ctx.fillText('PAUSED', VIEW_WIDTH / 2, VIEW_HEIGHT / 2);
  ctx.font = 'bold 22px "Trebuchet MS", sans-serif';
  ctx.fillStyle = '#fff3d6';
  ctx.fillText('P or ESC to resume · R to restart', VIEW_WIDTH / 2, VIEW_HEIGHT / 2 + 52);
  ctx.restore();
}
