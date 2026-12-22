// items.js — pickup crates, the item roulette, projectiles and oil slicks.
// Items are comeback tools: leaders mostly draw defence, trailers draw speed.

import { hitKart } from './kart.js';

export const ITEM_DEFS = {
  turbo: { label: 'TURBO', icon: '»', colour: '#ffb02e' },
  orb: { label: 'EMBER ORB', icon: '●', colour: '#ff5a3c' },
  oil: { label: 'OIL SLICK', icon: '◆', colour: '#8e6cc8' },
  shield: { label: 'SHIELD', icon: '◎', colour: '#4dd8ff' },
};

/** Weighted draw: position 1 defends, the back of the pack gets the speed. */
export function drawItem(racePosition, random = Math.random) {
  const roll = random();
  if (racePosition <= 2) {
    if (roll < 0.34) return 'oil';
    if (roll < 0.62) return 'shield';
    if (roll < 0.86) return 'orb';
    return 'turbo';
  }
  if (racePosition <= 5) {
    if (roll < 0.3) return 'turbo';
    if (roll < 0.58) return 'orb';
    if (roll < 0.8) return 'shield';
    return 'oil';
  }
  if (roll < 0.48) return 'turbo';
  if (roll < 0.78) return 'orb';
  if (roll < 0.92) return 'shield';
  return 'oil';
}

export function createItemWorld(crates) {
  return { crates, projectiles: [], slicks: [] };
}

/** Crates bob, respawn, and hand a roulette item to any kart that touches one. */
export function updateCrates(world, karts, deltaSeconds, events) {
  for (const crate of world.crates) {
    if (!crate.active) {
      crate.respawnTimer -= deltaSeconds;
      if (crate.respawnTimer <= 0) crate.active = true;
      continue;
    }
    for (const kart of karts) {
      if (kart.finished || kart.item || kart.itemRouletteTimer > 0) continue;
      const dx = kart.x - crate.x;
      const dy = kart.y - crate.y;
      if (dx * dx + dy * dy < 42 * 42) {
        crate.active = false;
        crate.respawnTimer = 6;
        kart.itemRouletteTimer = 0.85;
        kart.pendingItem = drawItem(kart.racePosition);
        events.push({ type: 'cratePickup', kart, x: crate.x, y: crate.y });
        break;
      }
    }
  }
  for (const kart of karts) {
    if (kart.itemRouletteTimer > 0) {
      kart.itemRouletteTimer -= deltaSeconds;
      if (kart.itemRouletteTimer <= 0 && kart.pendingItem) {
        kart.item = kart.pendingItem;
        kart.pendingItem = null;
        events.push({ type: 'itemReady', kart });
      }
    }
  }
}

/** Fire the kart's held item: boost, homing orb, dropped oil or a shield. */
export function useItem(world, kart, karts, events) {
  if (!kart.item || kart.spinTimer > 0 || kart.finished) return false;
  const item = kart.item;
  kart.item = null;
  if (item === 'turbo') {
    kart.boostTimer = Math.max(kart.boostTimer, 1.7);
    events.push({ type: 'turbo', kart });
  } else if (item === 'shield') {
    kart.shieldTimer = 9;
    events.push({ type: 'shieldUp', kart });
  } else if (item === 'oil') {
    world.slicks.push({
      x: kart.x - Math.cos(kart.heading) * 42,
      y: kart.y - Math.sin(kart.heading) * 42,
      owner: kart,
      age: 0,
      life: 22,
    });
    events.push({ type: 'oilDrop', kart });
  } else if (item === 'orb') {
    // The orb hunts the nearest rival ahead on progress, then homes in.
    let target = null;
    let bestGap = Infinity;
    for (const rival of karts) {
      if (rival === kart || rival.finished) continue;
      const gap = rival.totalProgress - kart.totalProgress;
      if (gap > -6 && gap < bestGap) {
        bestGap = gap;
        target = rival;
      }
    }
    world.projectiles.push({
      x: kart.x + Math.cos(kart.heading) * 40,
      y: kart.y + Math.sin(kart.heading) * 40,
      heading: kart.heading,
      speed: 620,
      owner: kart,
      target,
      age: 0,
      life: 6,
    });
    events.push({ type: 'orbLaunch', kart });
  }
  return true;
}

/** Homing orbs steer toward their target; slicks wait for a victim. */
export function updateHazards(world, karts, deltaSeconds, events) {
  for (const orb of world.projectiles) {
    orb.age += deltaSeconds;
    if (orb.target && !orb.target.finished) {
      const wanted = Math.atan2(orb.target.y - orb.y, orb.target.x - orb.x);
      let turn = wanted - orb.heading;
      while (turn > Math.PI) turn -= Math.PI * 2;
      while (turn < -Math.PI) turn += Math.PI * 2;
      orb.heading += Math.max(-3.4 * deltaSeconds, Math.min(3.4 * deltaSeconds, turn));
    }
    orb.x += Math.cos(orb.heading) * orb.speed * deltaSeconds;
    orb.y += Math.sin(orb.heading) * orb.speed * deltaSeconds;
    for (const kart of karts) {
      if (kart === orb.owner || orb.age < 0.25 || kart.finished) continue;
      const dx = kart.x - orb.x;
      const dy = kart.y - orb.y;
      if (dx * dx + dy * dy < 36 * 36) {
        hitKart(kart, events);
        orb.life = 0;
        events.push({ type: 'orbHit', kart, x: orb.x, y: orb.y });
        break;
      }
    }
  }
  world.projectiles = world.projectiles.filter((orb) => orb.age < orb.life);

  for (const slick of world.slicks) {
    slick.age += deltaSeconds;
    for (const kart of karts) {
      if (kart === slick.owner && slick.age < 2.5) continue;
      if (kart.finished) continue;
      const dx = kart.x - slick.x;
      const dy = kart.y - slick.y;
      if (dx * dx + dy * dy < 34 * 34) {
        if (hitKart(kart, events)) slick.life = 0;
        events.push({ type: 'oilHit', kart, x: slick.x, y: slick.y });
        break;
      }
    }
  }
  world.slicks = world.slicks.filter((slick) => slick.age < slick.life);
}
