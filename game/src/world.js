// Golden Hour Fishing — the world: one day on the pier, from first cast to dusk.
// Screens: title, play, paused, over (day log + shop). Phases inside play:
// idle, flying, sinking, waiting, bite, fight, caught.
// step(dt, held, actions, click) advances everything; it returns an event bitmask.
import {
  BAITS, BITE_WINDOW_S, DAY_END_MIN, DAY_RATE_MIN_PER_SEC, DAY_START_MIN,
  LOG_BUTTONS, PIER_END_X, RODS, SLACK_TENSION, SLACK_TIME_S, SNAP_TENSION,
  SNAP_TIME_S, STEP, WATER_Y,
} from './config.js';
import { distanceTo, spawnFish, stepFish } from './fish.js';

export const EVENT_BITE = 1;
export const EVENT_HOOKED = 2;
export const EVENT_CAUGHT = 4;
export const EVENT_ESCAPED = 8;
export const EVENT_SNAPPED = 16;
export const EVENT_DAYOVER = 32;
export const EVENT_CAST = 64;
export const EVENT_BOUGHT = 128;

const FISH_COUNT = 7;
const ANGLER_SPEED = 280;
const SINK_SPEED = 130;
const FLY_TIME = 0.45;

export function createWorld(rng, opts = {}) {
  const state = {
    screen: 'title',
    shopOpen: false,
    clockMin: DAY_START_MIN,
    day: 1,
    time: 0,
    anglerX: 190,
    anglerTargetX: 190,
    power: 0,
    charging: false,
    phase: 'idle',
    hook: { x: 0, y: 0, targetDepth: 0, targetX: 0 },
    flyT: 0,
    flyFrom: { x: 0, y: 0 },
    waitingT: 0,
    curiousT: 0,
    fishes: [],
    biteT: 0,
    bitingFish: null,
    hooked: null,
    tension: 0,
    distance: 0,
    stamina: 1,
    snapT: 0,
    slackT: 0,
    fightT: 0,
    creel: [],
    coins: 0,
    dayValue: 0,
    dayWeight: 0,
    lifetimeValue: 0,
    lifetimeCatches: 0,
    days: [],
    gear: { rod: 0, bait: 0 },
    catchCard: null,
    cardT: 0,
    message: 'Press Space or click to cast off.',
    messageT: 0,
    best: opts.best || 0,
    stats: { casts: 0, bites: 0, catches: 0, snaps: 0, escapes: 0 },
  };

  function hour() { return state.clockMin / 60; }
  function rod() { return RODS[state.gear.rod]; }
  function bait() { return BAITS[state.gear.bait]; }
  function snapThreshold() { return Math.min(0.97, SNAP_TENSION * rod().line); }

  function say(text, seconds = 3) {
    state.message = text;
    state.messageT = seconds;
  }

  function resetDay() {
    state.clockMin = DAY_START_MIN;
    state.phase = 'idle';
    state.hook = { x: 0, y: 0, targetDepth: 0, targetX: 0 };
    state.power = 0;
    state.charging = false;
    state.fishes = [];
    for (let i = 0; i < FISH_COUNT; i += 1) state.fishes.push(spawnFish(rng, hour()));
    state.creel = [];
    state.dayValue = 0;
    state.dayWeight = 0;
    state.catchCard = null;
    state.bitingFish = null;
    state.hooked = null;
    state.shopOpen = false;
  }

  function startGame() {
    resetDay();
    state.screen = 'play';
    say('Dawn on the pier. Cast where the water is dark.');
  }

  function archiveDay() {
    state.days.push({
      day: state.day, value: state.dayValue,
      weight: state.dayWeight, catches: state.creel.length,
    });
    state.lifetimeValue += state.dayValue;
    state.lifetimeCatches += state.creel.length;
    if (state.dayValue > state.best) state.best = state.dayValue;
  }

  function endDay() {
    archiveDay();
    state.screen = 'over';
    state.shopOpen = false;
    state.phase = 'idle';
    say(`Dusk. The day was worth $${state.dayValue}.`);
    return EVENT_DAYOVER;
  }

  function nextDay() {
    state.day += 1;
    resetDay();
    state.screen = 'play';
    say(`Day ${state.day}. The water is waiting.`);
  }

  function buy(kind) {
    const list = kind === 'rod' ? RODS : BAITS;
    const owned = kind === 'rod' ? state.gear.rod : state.gear.bait;
    const next = list[owned + 1];
    if (!next) { say(`You already own the best ${kind}.`); return 0; }
    if (state.coins < next.price) {
      say(`Not enough coins for the ${next.name} ($${next.price}).`);
      return 0;
    }
    state.coins -= next.price;
    if (kind === 'rod') state.gear.rod += 1;
    else state.gear.bait += 1;
    say(`Bought the ${next.name}. ${next.blurb}`);
    return EVENT_BOUGHT;
  }

  function inside(rect, x, y) {
    return x >= rect.x && x <= rect.x + rect.w && y >= rect.y && y <= rect.y + rect.h;
  }

  function cast() {
    const targetX = Math.min(1180, state.anglerX + 60 + state.power * (200 + rod().castBonus));
    const targetDepth = 70 + state.power * (300 + rod().castBonus * 0.5);
    state.hook.targetX = targetX;
    state.hook.targetDepth = targetDepth;
    state.flyFrom = { x: state.anglerX + 34, y: 208 };
    state.flyT = 0;
    state.phase = 'flying';
    state.stats.casts += 1;
    say('');
    return EVENT_CAST;
  }

  function setHook() {
    const fish = state.bitingFish;
    state.bitingFish = null;
    state.hooked = fish;
    fish.state = 'hooked';
    state.phase = 'fight';
    state.fightT = 0;
    state.stamina = 1;
    state.tension = 0.35;
    // Metres of line out: a farther cast means a longer fight.
    state.distance = 40 + Math.max(0, state.hook.x - PIER_END_X) * 0.8;
    state.snapT = 0;
    state.slackT = 0;
    state.stats.bites += 1;
    say(`Hooked a ${fish.species.name}! Keep the tension green.`);
    return EVENT_HOOKED;
  }

  function landCatch() {
    const fish = state.hooked;
    const weight = Math.round(fish.species.size * fish.sizeJitter * rng.range(0.8, 1.4) * 10) / 10;
    const value = Math.max(1, Math.round(fish.species.value * (0.7 + weight / fish.species.size)));
    const entry = { species: fish.species.name, weight, value, hour: hour() };
    state.creel.push(entry);
    state.coins += value;
    state.dayValue += value;
    state.dayWeight = Math.round((state.dayWeight + weight) * 10) / 10;
    state.catchCard = entry;
    state.cardT = 2.8;
    state.phase = 'caught';
    state.hooked = null;
    state.stats.catches += 1;
    state.fishes = state.fishes.filter((f) => f !== fish);
    state.fishes.push(spawnFish(rng, hour()));
    say(`Caught a ${entry.species}, ${weight} kg, worth $${value}!`);
    return EVENT_CAUGHT;
  }

  function loseFish(kind) {
    const fish = state.hooked;
    if (fish) {
      fish.state = 'gone';
      state.fishes = state.fishes.filter((f) => f !== fish);
      state.fishes.push(spawnFish(rng, hour()));
    }
    state.hooked = null;
    state.phase = 'idle';
    if (kind === 'snap') {
      state.stats.snaps += 1;
      say('The line snapped! Ease off when the tension runs red.');
      return EVENT_SNAPPED;
    }
    state.stats.escapes += 1;
    say('It slipped off the hook. Keep some tension on the line.');
    return EVENT_ESCAPED;
  }

  /** Step the fish and the clock; used on every screen so the water stays alive. */
  function ambient(dt) {
    state.time += dt;
    // No hook in the water: curious and nibbling fish go back to swimming.
    if (state.phase !== 'waiting' && state.phase !== 'bite') {
      for (const fish of state.fishes) {
        if (fish.state === 'curious' || fish.state === 'nibble') fish.state = 'swim';
      }
    }
    for (const fish of state.fishes) stepFish(fish, dt, state.phase === 'waiting' ? state.hook : null, state.time);
    if (state.messageT > 0) state.messageT -= dt;
  }

  function stepPlay(dt, held, actions, click) {
    let events = 0;
    // The clock only runs while actually fishing.
    if (!state.shopOpen) state.clockMin += dt * DAY_RATE_MIN_PER_SEC;

    // The angler walks toward the pointer; arrow keys nudge the same target.
    state.anglerTargetX = Math.max(60, Math.min(PIER_END_X - 30, held.pointerX));
    if (held.move !== 0) state.anglerTargetX = Math.max(60, Math.min(PIER_END_X - 30, state.anglerTargetX + held.move * ANGLER_SPEED * dt * 2));
    const dx = state.anglerTargetX - state.anglerX;
    if (Math.abs(dx) > 2) state.anglerX += Math.sign(dx) * Math.min(Math.abs(dx), ANGLER_SPEED * dt);

    if (state.shopOpen) {
      if (click) {
        if (inside(LOG_BUTTONS.rod, click.x, click.y)) events |= buy('rod');
        else if (inside(LOG_BUTTONS.bait, click.x, click.y)) events |= buy('bait');
      }
      if (actions & 4) state.shopOpen = false; // B closes
      ambient(dt);
      return events;
    }

    switch (state.phase) {
      case 'idle': {
        if (held.castHeld) {
          state.charging = true;
          state.power = Math.min(1, state.power + dt * 1.3);
        } else if (state.charging) {
          state.charging = false;
          events |= cast();
          state.power = 0;
        }
        break;
      }
      case 'flying': {
        state.flyT += dt;
        const t = Math.min(1, state.flyT / FLY_TIME);
        state.hook.x = state.flyFrom.x + (state.hook.targetX - state.flyFrom.x) * t;
        state.hook.y = state.flyFrom.y + (WATER_Y - state.flyFrom.y) * t - Math.sin(t * Math.PI) * 60;
        if (t >= 1) {
          state.phase = 'sinking';
          state.waitingT = 0;
          state.curiousT = 0;
        }
        break;
      }
      case 'sinking': {
        state.hook.y += SINK_SPEED * dt;
        if (state.hook.y >= WATER_Y + state.hook.targetDepth) {
          state.hook.y = WATER_Y + state.hook.targetDepth;
          state.phase = 'waiting';
          state.waitingT = 0;
          // The plip draws close fish in, whatever their depth.
          for (const fish of state.fishes) {
            if (fish.state === 'swim' && distanceTo(fish, state.hook.x, state.hook.y) < 160) {
              fish.state = 'curious';
            }
          }
        }
        break;
      }
      case 'waiting': {
        state.waitingT += dt;
        // A nearby fish gets curious and swims to the hook — but only one
        // whose depth band matches the hook's depth, so a deeper cast
        // finds deeper fish.
        state.curiousT += dt;
        if (state.curiousT > 0.8) {
          state.curiousT = 0;
          let nearest = null;
          let nearestD = 1e9;
          const hookDepth = state.hook.y - WATER_Y;
          for (const fish of state.fishes) {
            if (fish.state !== 'swim') continue;
            if (Math.abs(fish.depth - hookDepth) > 140) continue;
            const d = distanceTo(fish, state.hook.x, state.hook.y);
            if (d < nearestD) { nearestD = d; nearest = fish; }
          }
          if (nearest && nearestD < 600) nearest.state = 'curious';
        }
        for (const fish of state.fishes) {
          if (fish.state === 'curious' && distanceTo(fish, state.hook.x, state.hook.y) < 30) {
            fish.state = 'nibble';
            fish.nibbleT = 0.4 + rng.next() * 0.8;
          } else if (fish.state === 'nibble') {
            fish.nibbleT -= dt;
            if (fish.nibbleT <= 0) {
              state.bitingFish = fish;
              state.phase = 'bite';
              state.biteT = BITE_WINDOW_S;
              say('BITE! Press Space or click NOW!');
              events |= EVENT_BITE;
            }
          }
        }
        // Reel in an empty hook and cast again.
        if (actions & 1 || click) {
          state.phase = 'idle';
          say('Reeled in. Cast again where the fish are.');
        }
        break;
      }
      case 'bite': {
        state.biteT -= dt;
        if (actions & 1 || click) {
          events |= setHook();
        } else if (state.biteT <= 0) {
          const fish = state.bitingFish;
          state.bitingFish = null;
          if (fish) {
            fish.state = 'gone';
            state.fishes = state.fishes.filter((f) => f !== fish);
            state.fishes.push(spawnFish(rng, hour()));
          }
          state.phase = 'waiting';
          state.waitingT = 0;
          say('Too slow — it took the bait and left.');
        }
        break;
      }
      case 'fight': {
        state.fightT += dt;
        const fish = state.hooked;
        const pull = fish.species.pull
          * (0.55 + 0.45 * Math.sin(state.fightT * 1.9 + fish.wiggle))
          * (state.stamina > 0.25 ? 1 : 0.45);
        if (held.reelHeld) {
          state.tension += (0.3 + pull * 0.55) * dt;
          state.distance -= (30 - pull * 12) * dt;
          state.stamina = Math.max(0, state.stamina - 0.08 * dt);
        } else {
          state.tension -= 0.55 * dt;
          state.distance += (8 + pull * 14) * dt;
        }
        state.tension = Math.max(0, Math.min(1, state.tension));
        // The fish thrashes around the hook.
        fish.x = state.hook.x + Math.sin(state.fightT * 5) * 26;
        fish.y = state.hook.y + Math.sin(state.fightT * 3.1) * 18;
        fish.dir = state.distance > 40 ? -1 : 1;
        if (state.tension > snapThreshold()) {
          state.snapT += dt;
          if (state.snapT > SNAP_TIME_S) { events |= loseFish('snap'); break; }
        } else {
          state.snapT = Math.max(0, state.snapT - dt * 2);
        }
        if (state.tension < SLACK_TENSION) {
          state.slackT += dt;
          if (state.slackT > SLACK_TIME_S) { events |= loseFish('escape'); break; }
        } else {
          state.slackT = Math.max(0, state.slackT - dt * 2);
        }
        if (state.distance <= 0) { events |= landCatch(); break; }
        if (state.distance > 260) { events |= loseFish('escape'); break; }
        break;
      }
      case 'caught': {
        state.cardT -= dt;
        if (state.cardT <= 0 || (actions & 1)) {
          state.phase = 'idle';
          state.catchCard = null;
        }
        break;
      }
      default:
        break;
    }

    ambient(dt);
    if (state.clockMin >= DAY_END_MIN) events |= endDay();
    return events;
  }

  function step(dt, held, actions, click) {
    if (state.screen === 'title') {
      ambient(dt);
      if (actions & 1 || click) startGame();
      return 0;
    }
    if (state.screen === 'paused') {
      ambient(dt);
      if (actions & 2 || (actions & 1) || click) state.screen = 'play';
      if (actions & 4) state.shopOpen = true;
      return 0;
    }
    if (state.screen === 'over') {
      ambient(dt);
      if (click) {
        if (inside(LOG_BUTTONS.nextDay, click.x, click.y)) { nextDay(); return 0; }
        if (inside(LOG_BUTTONS.rod, click.x, click.y)) return buy('rod');
        if (inside(LOG_BUTTONS.bait, click.x, click.y)) return buy('bait');
      }
      if (actions & 1) { nextDay(); return 0; }
      return 0;
    }
    // screen === 'play'
    if (actions & 2) {
      state.screen = 'paused';
      state.charging = false;
      return 0;
    }
    if (actions & 4) {
      state.shopOpen = !state.shopOpen;
      state.charging = false;
      return 0;
    }
    return stepPlay(dt, held, actions, click);
  }

  resetDay();

  return {
    state,
    step,
    hour,
    rod,
    bait,
    snapThreshold,
    resetDay,
    startGame,
    nextDay,
    buy,
    /** Staging helper: jump the clock forward (screenshots only). */
    advanceClock(min) { state.clockMin = Math.min(DAY_END_MIN, state.clockMin + min); },
  };
}

export { STEP };
