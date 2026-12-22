// render.js — draws the Ember Coast world: sea, island, circuit, karts, effects.
// Pure canvas 2D with a following camera; no image assets anywhere.

import { SAMPLES, SHORTCUT_POINTS, TRACK_WIDTH, START_PROGRESS, sampleAt } from './track.js';

export const VIEW_WIDTH = 1280;
export const VIEW_HEIGHT = 720;

function traceCentreline(ctx, close = true) {
  ctx.beginPath();
  ctx.moveTo(SAMPLES[0].x, SAMPLES[0].y);
  for (let i = 1; i < SAMPLES.length; i++) ctx.lineTo(SAMPLES[i].x, SAMPLES[i].y);
  if (close) ctx.closePath();
}

function strokeRoad(ctx, width, style, dash = null) {
  ctx.save();
  ctx.lineWidth = width;
  ctx.strokeStyle = style;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  if (dash) ctx.setLineDash(dash);
  traceCentreline(ctx);
  ctx.stroke();
  ctx.restore();
}

function drawSeaAndIsland(ctx, camera, time) {
  const gradient = ctx.createLinearGradient(
    camera.x - VIEW_WIDTH / 2, camera.y - VIEW_HEIGHT / 2,
    camera.x + VIEW_WIDTH / 2, camera.y + VIEW_HEIGHT / 2,
  );
  gradient.addColorStop(0, '#3d8fa8');
  gradient.addColorStop(0.55, '#2b6f8e');
  gradient.addColorStop(1, '#1d4e6e');
  ctx.fillStyle = gradient;
  ctx.fillRect(camera.x - VIEW_WIDTH, camera.y - VIEW_HEIGHT, VIEW_WIDTH * 2, VIEW_HEIGHT * 2);

  // Slow sunset sparkle on the water.
  ctx.save();
  ctx.strokeStyle = 'rgba(255, 190, 120, 0.20)';
  ctx.lineWidth = 3;
  for (let i = 0; i < 26; i++) {
    const wx = camera.x - 760 + ((i * 173 + Math.sin(time * 0.7 + i) * 26) % 1520);
    const wy = camera.y - 430 + ((i * 211) % 860);
    ctx.beginPath();
    ctx.moveTo(wx, wy);
    ctx.lineTo(wx + 34 + (i % 4) * 12, wy);
    ctx.stroke();
  }
  ctx.restore();

  // The island: sand rim, then grass, both as fat strokes under the road so
  // the coast follows the circuit's shape.
  strokeRoad(ctx, TRACK_WIDTH + 430, '#e8c98f');
  strokeRoad(ctx, TRACK_WIDTH + 330, '#d9b978');
  strokeRoad(ctx, TRACK_WIDTH + 268, '#69a854');
  strokeRoad(ctx, TRACK_WIDTH + 190, '#5d9c4a');

  // Infield meadow patches.
  ctx.save();
  ctx.fillStyle = 'rgba(255, 240, 180, 0.13)';
  for (const [x, y, r] of [[-260, 60, 240], [280, -40, 210], [-40, 250, 180], [60, -190, 150]]) {
    ctx.beginPath();
    ctx.ellipse(x, y, r, r * 0.62, 0.4, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawShortcut(ctx) {
  ctx.save();
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(SHORTCUT_POINTS[0][0], SHORTCUT_POINTS[0][1]);
  for (const [x, y] of SHORTCUT_POINTS.slice(1)) ctx.lineTo(x, y);
  ctx.lineWidth = 128;
  ctx.strokeStyle = '#a97c50';
  ctx.stroke();
  ctx.lineWidth = 108;
  ctx.strokeStyle = '#bd8f5e';
  ctx.stroke();
  ctx.lineWidth = 6;
  ctx.strokeStyle = 'rgba(90, 58, 30, 0.55)';
  ctx.setLineDash([16, 22]);
  ctx.stroke();
  ctx.restore();
}

function drawCircuit(ctx) {
  // Kerbs first: white base, then red dashes over it.
  strokeRoad(ctx, TRACK_WIDTH + 26, '#f4f1e8');
  strokeRoad(ctx, TRACK_WIDTH + 26, '#d64541', [46, 46]);
  // Asphalt with a slightly lighter racing surface.
  strokeRoad(ctx, TRACK_WIDTH, '#3c414d');
  strokeRoad(ctx, TRACK_WIDTH - 26, '#474d5c');
  // Edge lines and a dashed centre guide.
  strokeRoad(ctx, TRACK_WIDTH - 8, 'rgba(255,255,255,0.0)');
  ctx.save();
  ctx.lineWidth = 5;
  ctx.strokeStyle = 'rgba(255, 235, 190, 0.5)';
  ctx.setLineDash([30, 42]);
  traceCentreline(ctx);
  ctx.stroke();
  ctx.restore();
}

function drawStartLine(ctx) {
  const s = sampleAt(START_PROGRESS);
  ctx.save();
  ctx.translate(s.x, s.y);
  ctx.rotate(Math.atan2(s.ty, s.tx));
  const half = TRACK_WIDTH / 2;
  const rows = 3;
  const cols = 10;
  const cellW = 15;
  const cellH = (half * 2) / cols;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      ctx.fillStyle = (r + c) % 2 === 0 ? '#15161c' : '#f7f5ee';
      ctx.fillRect(-cellW * rows / 2 + r * cellW, -half + c * cellH, cellW, cellH);
    }
  }
  // Gantry posts and banner over the line.
  ctx.fillStyle = '#5b3a6e';
  ctx.fillRect(-9, -half - 34, 18, 40);
  ctx.fillRect(-9, half - 6, 18, 40);
  ctx.fillStyle = '#ff8c42';
  ctx.fillRect(-13, -half - 40, 26, (half + 40) * 2);
  ctx.fillStyle = '#fff3d6';
  ctx.font = 'bold 25px "Trebuchet MS", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.save();
  ctx.rotate(Math.PI / 2);
  ctx.fillText('EMBER COAST GP', 0, 0);
  ctx.restore();
  ctx.restore();
}

function drawBoostPads(ctx, pads, time) {
  for (const pad of pads) {
    ctx.save();
    ctx.translate(pad.x, pad.y);
    ctx.rotate(pad.heading);
    const pulse = 0.75 + Math.sin(time * 6 + pad.progress) * 0.25;
    ctx.fillStyle = `rgba(255, 150, 40, ${0.55 + pulse * 0.3})`;
    ctx.strokeStyle = '#ffd166';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(-34, -52, 68, 104, 12);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#fff3d6';
    for (const offset of [-16, 8]) {
      ctx.beginPath();
      ctx.moveTo(offset - 12, -30);
      ctx.lineTo(offset + 14, 0);
      ctx.lineTo(offset - 12, 30);
      ctx.lineTo(offset - 2, 0);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }
}

function drawScenery(ctx, scenery) {
  for (const item of scenery) {
    ctx.save();
    ctx.translate(item.x, item.y);
    ctx.scale(item.scale, item.scale);
    // Soft shadow to the south-east, like late sun.
    ctx.fillStyle = 'rgba(40, 30, 60, 0.20)';
    ctx.beginPath();
    ctx.ellipse(14, 16, 30, 13, 0.5, 0, Math.PI * 2);
    ctx.fill();
    if (item.kind === 'pine') {
      ctx.fillStyle = '#6b4632';
      ctx.fillRect(-4, 2, 8, 18);
      const greens = ['#2e6b3e', '#35794a', '#3f8a54'];
      for (let layer = 0; layer < 3; layer++) {
        ctx.fillStyle = greens[layer];
        ctx.beginPath();
        ctx.moveTo(0, -52 + layer * 20);
        ctx.lineTo(30 - layer * 6, 8 + layer * 8);
        ctx.lineTo(-30 + layer * 6, 8 + layer * 8);
        ctx.closePath();
        ctx.fill();
      }
    } else if (item.kind === 'rock') {
      ctx.fillStyle = item.tint > 0.5 ? '#8d8fa3' : '#767a90';
      ctx.beginPath();
      ctx.moveTo(-26, 12);
      ctx.lineTo(-12, -18);
      ctx.lineTo(10, -26);
      ctx.lineTo(28, 4);
      ctx.lineTo(18, 16);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.25)';
      ctx.beginPath();
      ctx.moveTo(-12, -18);
      ctx.lineTo(10, -26);
      ctx.lineTo(4, -4);
      ctx.lineTo(-8, 0);
      ctx.closePath();
      ctx.fill();
    } else if (item.kind === 'tent') {
      ctx.fillStyle = item.tint > 0.5 ? '#e76f51' : '#2a9d8f';
      ctx.beginPath();
      ctx.moveTo(0, -30);
      ctx.lineTo(34, 16);
      ctx.lineTo(-34, 16);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = 'rgba(0,0,0,0.28)';
      ctx.beginPath();
      ctx.moveTo(0, -30);
      ctx.lineTo(34, 16);
      ctx.lineTo(0, 16);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#3a2c4a';
      ctx.beginPath();
      ctx.moveTo(0, -8);
      ctx.lineTo(11, 16);
      ctx.lineTo(-11, 16);
      ctx.closePath();
      ctx.fill();
    } else {
      ctx.strokeStyle = '#e8e2d4';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(0, 18);
      ctx.lineTo(0, -38);
      ctx.stroke();
      ctx.fillStyle = item.tint > 0.5 ? '#ffb02e' : '#4dd8ff';
      ctx.beginPath();
      ctx.moveTo(0, -38);
      ctx.lineTo(30, -29);
      ctx.lineTo(0, -19);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }
}

function drawCrates(ctx, crates, time) {
  for (const crate of crates) {
    if (!crate.active) continue;
    const bob = Math.sin(time * 3.2 + crate.bobSeed) * 4;
    ctx.save();
    ctx.translate(crate.x, crate.y + bob);
    ctx.rotate(Math.sin(time * 2 + crate.bobSeed) * 0.14);
    ctx.shadowColor = 'rgba(255, 190, 80, 0.85)';
    ctx.shadowBlur = 18;
    const gradient = ctx.createLinearGradient(-20, -20, 20, 20);
    gradient.addColorStop(0, '#ffe29a');
    gradient.addColorStop(0.5, '#ffb02e');
    gradient.addColorStop(1, '#ff7b39');
    ctx.fillStyle = gradient;
    ctx.strokeStyle = '#fff3d6';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(-20, -20, 40, 40, 9);
    ctx.fill();
    ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#7a3c10';
    ctx.font = 'bold 27px "Trebuchet MS", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('?', 0, 2);
    ctx.restore();
  }
}

function drawSlicks(ctx, slicks) {
  for (const slick of slicks) {
    ctx.save();
    ctx.translate(slick.x, slick.y);
    ctx.fillStyle = 'rgba(28, 22, 44, 0.88)';
    ctx.beginPath();
    ctx.ellipse(0, 0, 34, 24, slick.age, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(150, 110, 220, 0.5)';
    ctx.beginPath();
    ctx.ellipse(-8, -6, 16, 8, 0.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

function drawOrbs(ctx, projectiles, time) {
  for (const orb of projectiles) {
    ctx.save();
    ctx.translate(orb.x, orb.y);
    ctx.shadowColor = '#ff5a3c';
    ctx.shadowBlur = 24;
    const gradient = ctx.createRadialGradient(-4, -4, 2, 0, 0, 18);
    gradient.addColorStop(0, '#fff3d6');
    gradient.addColorStop(0.45, '#ffb02e');
    gradient.addColorStop(1, '#e5482d');
    ctx.fillStyle = gradient;
    ctx.beginPath();
    ctx.arc(0, 0, 15 + Math.sin(time * 14) * 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

export function drawKart(ctx, kart, time) {
  ctx.save();
  ctx.translate(kart.x, kart.y);
  // Ground shadow.
  ctx.fillStyle = 'rgba(30, 22, 48, 0.32)';
  ctx.beginPath();
  ctx.ellipse(5, 9, 30, 19, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.rotate(kart.heading);

  // Boost flames behind the kart.
  if (kart.boostTimer > 0) {
    const flicker = 26 + Math.sin(time * 42 + kart.slot * 3) * 9;
    for (const side of [-9, 9]) {
      const flame = ctx.createLinearGradient(-24, side, -24 - flicker, side);
      flame.addColorStop(0, '#fff3d6');
      flame.addColorStop(0.4, '#ffb02e');
      flame.addColorStop(1, 'rgba(229, 72, 45, 0)');
      ctx.fillStyle = flame;
      ctx.beginPath();
      ctx.moveTo(-22, side - 6);
      ctx.lineTo(-24 - flicker, side);
      ctx.lineTo(-22, side + 6);
      ctx.closePath();
      ctx.fill();
    }
  }

  // Wheels: rears bigger, fronts turn with the steering.
  ctx.fillStyle = '#1b1c24';
  for (const [wx, wy, w, h, steered] of [
    [15, -17, 15, 9, true], [15, 17, 15, 9, true],
    [-16, -18, 17, 11, false], [-16, 18, 17, 11, false],
  ]) {
    ctx.save();
    ctx.translate(wx, wy);
    if (steered) ctx.rotate(kart.steerVisual * 0.42);
    ctx.beginPath();
    ctx.roundRect(-w / 2, -h / 2, w, h, 3);
    ctx.fill();
    ctx.fillStyle = '#c9ccd6';
    ctx.beginPath();
    ctx.arc(0, 0, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#1b1c24';
    ctx.restore();
  }

  // Body: nose cone, side pods, seat and rear wing in team colours.
  ctx.fillStyle = kart.bodyColour;
  ctx.strokeStyle = 'rgba(20, 16, 36, 0.45)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(30, 0);
  ctx.quadraticCurveTo(28, -11, 12, -13);
  ctx.lineTo(-8, -16);
  ctx.quadraticCurveTo(-24, -15, -24, 0);
  ctx.quadraticCurveTo(-24, 15, -8, 16);
  ctx.lineTo(12, 13);
  ctx.quadraticCurveTo(28, 11, 30, 0);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = kart.trimColour;
  ctx.beginPath();
  ctx.roundRect(8, -7, 17, 14, 5);
  ctx.fill();
  ctx.beginPath();
  ctx.roundRect(-27, -19, 9, 38, 3);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.font = 'bold 13px "Trebuchet MS", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.save();
  ctx.translate(-22, 0);
  ctx.rotate(Math.PI / 2);
  ctx.fillText(String(kart.slot + 1), 0, 0);
  ctx.restore();

  // Driver: suit, helmet with visor stripe.
  ctx.fillStyle = kart.trimColour;
  ctx.beginPath();
  ctx.arc(-4, 0, 10, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = kart.helmetColour;
  ctx.beginPath();
  ctx.arc(-2, 0, 8.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(20, 16, 36, 0.35)';
  ctx.stroke();
  ctx.fillStyle = kart.bodyColour;
  ctx.fillRect(-9, -2.4, 15, 4.8);
  ctx.fillStyle = '#26304a';
  ctx.beginPath();
  ctx.roundRect(2, -6, 6, 12, 3);
  ctx.fill();

  ctx.restore();

  // Shield bubble and name tag float above the kart, unrotated.
  if (kart.shieldTimer > 0) {
    ctx.save();
    ctx.translate(kart.x, kart.y);
    ctx.strokeStyle = `rgba(77, 216, 255, ${0.65 + Math.sin(time * 7) * 0.25})`;
    ctx.fillStyle = 'rgba(77, 216, 255, 0.14)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, 38, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
  ctx.save();
  ctx.font = kart.isPlayer ? 'bold 15px "Trebuchet MS", sans-serif' : 'bold 12px "Trebuchet MS", sans-serif';
  ctx.textAlign = 'center';
  const label = kart.isPlayer ? '▼ YOU' : kart.name;
  const width = ctx.measureText(label).width + 14;
  ctx.fillStyle = kart.isPlayer ? 'rgba(255, 207, 63, 0.92)' : 'rgba(22, 16, 38, 0.62)';
  ctx.beginPath();
  ctx.roundRect(kart.x - width / 2, kart.y - 58, width, 20, 9);
  ctx.fill();
  ctx.fillStyle = kart.isPlayer ? '#4a2c08' : '#fff3d6';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, kart.x, kart.y - 47);
  ctx.restore();
}

/** Spawn-and-fade particle pool for drift smoke, sparks and pickups. */
export function createParticles() {
  return { list: [] };
}

export function spawnParticles(pool, x, y, options) {
  const count = options.count ?? 8;
  for (let i = 0; i < count; i++) {
    const angle = Math.random() * Math.PI * 2;
    const speed = (options.speed ?? 70) * (0.35 + Math.random() * 0.85);
    pool.list.push({
      x, y,
      vx: Math.cos(angle) * speed + (options.vx ?? 0),
      vy: Math.sin(angle) * speed + (options.vy ?? 0),
      life: 0,
      maxLife: (options.life ?? 0.7) * (0.6 + Math.random() * 0.8),
      size: (options.size ?? 7) * (0.6 + Math.random() * 0.9),
      colour: options.colour ?? 'rgba(255,255,255,0.8)',
      grow: options.grow ?? 0,
    });
  }
}

export function updateAndDrawParticles(ctx, pool, deltaSeconds) {
  pool.list = pool.list.filter((p) => p.life < p.maxLife);
  for (const p of pool.list) {
    p.life += deltaSeconds;
    p.x += p.vx * deltaSeconds;
    p.y += p.vy * deltaSeconds;
    p.vx *= Math.exp(-2.4 * deltaSeconds);
    p.vy *= Math.exp(-2.4 * deltaSeconds);
    const fade = 1 - p.life / p.maxLife;
    ctx.save();
    ctx.globalAlpha = Math.max(0, fade);
    ctx.fillStyle = p.colour;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size + p.grow * p.life, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

/** Whole world frame: camera transform, scenery, road, hazards, karts. */
export function drawWorld(ctx, state, deltaSeconds) {
  const { camera, karts, world, scenery, boostPads, particles, time } = state;
  ctx.save();
  ctx.translate(VIEW_WIDTH / 2 - camera.x, VIEW_HEIGHT / 2 - camera.y);
  drawSeaAndIsland(ctx, camera, time);
  drawShortcut(ctx);
  drawCircuit(ctx);
  drawStartLine(ctx);
  drawBoostPads(ctx, boostPads, time);
  drawScenery(ctx, scenery);
  drawSlicks(ctx, world.slicks);
  drawCrates(ctx, world.crates, time);
  const sorted = [...karts].sort((a, b) => a.y - b.y);
  for (const kart of sorted) drawKart(ctx, kart, time);
  drawOrbs(ctx, world.projectiles, time);
  updateAndDrawParticles(ctx, particles, deltaSeconds);
  ctx.restore();

  // Warm sunset vignette over the whole frame.
  const vignette = ctx.createRadialGradient(
    VIEW_WIDTH / 2, VIEW_HEIGHT / 2, VIEW_HEIGHT * 0.42,
    VIEW_WIDTH / 2, VIEW_HEIGHT / 2, VIEW_HEIGHT * 0.95,
  );
  vignette.addColorStop(0, 'rgba(255, 150, 80, 0)');
  vignette.addColorStop(1, 'rgba(58, 24, 74, 0.34)');
  ctx.fillStyle = vignette;
  ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
}
