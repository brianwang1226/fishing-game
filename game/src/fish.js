// Fish: which species feed now, where they swim, how they move and look.
// A fish is plain data; the world owns the list, this file owns the rules.
import { SPECIES, WATER_DEPTH, WATER_Y } from './config.js';

const MIN_X = 360;
const MAX_X = 1240;

/** Species that feed at this hour of the day (hour is 6..18). */
export function feedingSpecies(hour) {
  return SPECIES.filter((s) => hour >= s.fromHour && hour < s.toHour);
}

/** Pick one species, weighted by its rarity weight. */
export function pickSpecies(rng, hour) {
  const pool = feedingSpecies(hour);
  let total = 0;
  for (const s of pool) total += s.weight;
  let roll = rng.next() * total;
  for (const s of pool) {
    roll -= s.weight;
    if (roll <= 0) return s;
  }
  return pool[pool.length - 1];
}

/** A new fish at a random spot in its species' depth band. */
export function spawnFish(rng, hour, x) {
  const species = pickSpecies(rng, hour);
  const depth = rng.range(species.minDepth, species.maxDepth);
  return {
    species,
    x: x ?? rng.range(MIN_X, MAX_X),
    y: WATER_Y + depth,
    depth,
    dir: rng.next() < 0.5 ? -1 : 1,
    speed: species.swim * rng.range(0.7, 1.3),
    wiggle: rng.range(0, Math.PI * 2),
    state: 'swim', // swim | curious | nibble | hooked | gone
    nibbleT: 0,
    sizeJitter: rng.range(0.9, 1.15),
  };
}

/** How far a fish's centre sits from the hook, in px. */
export function distanceTo(fish, x, y) {
  return Math.hypot(fish.x - x, fish.y - y);
}

/**
 * Move one fish for dt. A curious fish swims at the hook; a nibbling fish holds
 * still and trembles; a hooked fish is pulled by the fight, not by this.
 */
export function stepFish(fish, dt, hook, time) {
  fish.wiggle += dt * 6;
  if (fish.state === 'swim') {
    fish.x += fish.dir * fish.speed * dt;
    fish.y += Math.sin(time * 1.7 + fish.wiggle) * 6 * dt;
    if (fish.x < MIN_X - 40) { fish.x = MIN_X - 40; fish.dir = 1; }
    if (fish.x > MAX_X + 40) { fish.x = MAX_X + 40; fish.dir = -1; }
  } else if (fish.state === 'curious' && hook) {
    const dx = hook.x - fish.x;
    const dy = hook.y - fish.y;
    const d = Math.hypot(dx, dy) || 1;
    const speed = fish.speed * 3.0;
    fish.x += (dx / d) * speed * dt;
    fish.y += (dy / d) * speed * dt;
    fish.dir = dx >= 0 ? 1 : -1;
  } else if (fish.state === 'nibble') {
    fish.x += Math.sin(time * 22) * 2 * dt;
  }
}

/** Draw one fish: an ellipse body, a tail, a fin, an eye, species markings. */
export function drawFish(ctx, fish, time) {
  const s = fish.species;
  const len = 46 * s.size * fish.sizeJitter;
  const h = len * 0.42;
  const wig = Math.sin(fish.wiggle) * 0.12;
  ctx.save();
  ctx.translate(fish.x, fish.y);
  ctx.scale(fish.dir, 1);
  ctx.rotate(wig * 0.4);
  // Tail.
  ctx.fillStyle = s.fin;
  ctx.beginPath();
  ctx.moveTo(-len * 0.42, 0);
  ctx.lineTo(-len * 0.62, -h * 0.75 + Math.sin(time * 9 + fish.wiggle) * 3);
  ctx.lineTo(-len * 0.62, h * 0.75 + Math.sin(time * 9 + fish.wiggle) * 3);
  ctx.closePath();
  ctx.fill();
  // Body.
  ctx.fillStyle = s.body;
  ctx.beginPath();
  ctx.ellipse(0, 0, len * 0.5, h * 0.5, 0, 0, Math.PI * 2);
  ctx.fill();
  // Belly.
  ctx.fillStyle = s.belly;
  ctx.beginPath();
  ctx.ellipse(len * 0.05, h * 0.18, len * 0.38, h * 0.28, 0, 0, Math.PI * 2);
  ctx.fill();
  // Markings.
  ctx.fillStyle = s.fin;
  if (s.mark === 'bars') {
    for (let i = -1; i <= 1; i += 1) {
      ctx.fillRect(len * 0.14 * i - 2, -h * 0.42, 4, h * 0.84);
    }
  } else if (s.mark === 'spots') {
    for (let i = 0; i < 5; i += 1) {
      ctx.beginPath();
      ctx.arc(-len * 0.3 + i * len * 0.15, -h * 0.12 + (i % 2) * h * 0.2, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // Dorsal fin.
  ctx.beginPath();
  ctx.moveTo(-len * 0.1, -h * 0.42);
  ctx.lineTo(len * 0.08, -h * 0.78);
  ctx.lineTo(len * 0.22, -h * 0.4);
  ctx.closePath();
  ctx.fill();
  // Eye.
  ctx.fillStyle = '#101418';
  ctx.beginPath();
  ctx.arc(len * 0.32, -h * 0.1, 2.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(len * 0.32 + 1, -h * 0.1 - 1, 1, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export { WATER_DEPTH };
