// Screenshot scenes: each one plays the real rules forward from a fresh world
// with a fixed seed, steered by a small autopilot, so the frame is what a real
// game looks like and the same seed always gives the same frame.
// ?shot=start|bite|catch|log (with &seed=N).
import { STEP } from './config.js';

const CAST_POWER = { start: 0.55, bite: 0.7, catch: 0.7, log: 0.65 };
const ANGLER_X = 200;

/** The autopilot's controls for one step, from the world as it stands. */
function pilot(world, wantPower) {
  const s = world.state;
  const held = { move: 0, castHeld: false, reelHeld: false, pointerX: ANGLER_X, pointerY: 300 };
  let actions = 0;
  let click = null;
  if (s.screen === 'title') { actions = 1; return { held, actions, click }; }
  if (s.screen !== 'play') return { held, actions, click };
  if (s.shopOpen) return { held, actions, click };
  if (s.phase === 'idle') {
    if (s.power < wantPower) held.castHeld = true; // keep charging
    // releasing the hold casts: the world casts on the release edge.
  } else if (s.phase === 'waiting') {
    if (s.waitingT > 10) click = { x: 640, y: 360 }; // reel in, cast again
  } else if (s.phase === 'bite') {
    actions = 1; // hook it now
  } else if (s.phase === 'fight') {
    held.reelHeld = s.tension < 0.62; // read, don't mash
  }
  return { held, actions, click };
}

function stepPilot(world, steps, wantPower) {
  for (let i = 0; i < steps; i += 1) {
    const c = pilot(world, wantPower);
    world.step(STEP, c.held, c.actions, c.click);
  }
}

/** Run the pilot until `done(state)` or the step budget runs out. */
function until(world, wantPower, done, maxSeconds) {
  const max = Math.floor(maxSeconds / STEP);
  for (let i = 0; i < max; i += 1) {
    const c = pilot(world, wantPower);
    world.step(STEP, c.held, c.actions, c.click);
    if (done(world.state)) return true;
  }
  return false;
}

/**
 * Set `world` to the named scene and return the screen to draw.
 * start: a cast sitting in the water, fish nearby.
 * bite: mid-fight, a fish on the end of the line, tension in the green.
 * catch: the catch card, fresh, with the day's first fish counted.
 * log: dusk, the day log and the tackle shop with the day's worth.
 */
export function stageShot(name, world) {
  const s = world.state;
  const power = CAST_POWER[name] ?? 0.6;
  world.resetDay();
  if (name === 'log') return stageLog(world, power);
  // Start the day, then cast.
  stepPilot(world, 3, power);
  if (name === 'start') {
    until(world, power, (st) => st.phase === 'waiting', 12);
    stepPilot(world, 120, power); // let a fish swim in close
    return { screen: s.screen };
  }
  // bite / catch: fish until a fight starts, then fight it.
  for (let attempt = 0; attempt < 4; attempt += 1) {
    const fought = until(world, power, (st) => st.phase === 'fight', 30);
    if (!fought) continue;
    if (name === 'bite') {
      stepPilot(world, 150, power); // 2.5 s into the fight
      if (s.phase === 'fight') return { screen: s.screen };
      continue; // lost it: cast again
    }
    const caught = until(world, power, (st) => st.phase === 'caught', 40);
    if (caught) return { screen: s.screen };
  }
  return { screen: s.screen };
}

function stageLog(world, power) {
  const s = world.state;
  stepPilot(world, 3, power);
  // Fish the day through: after every catch, jump the clock two hours on.
  const max = Math.floor(300 / STEP);
  let lastCatches = 0;
  for (let i = 0; i < max; i += 1) {
    const c = pilot(world, power);
    world.step(STEP, c.held, c.actions, c.click);
    if (s.creel.length > lastCatches) {
      lastCatches = s.creel.length;
      world.advanceClock(90);
    }
    if (s.screen === 'over') return { screen: s.screen };
  }
  // The day did not end on its own: close it at dusk with what was caught.
  world.advanceClock(720);
  stepPilot(world, 30, power);
  return { screen: s.screen };
}
