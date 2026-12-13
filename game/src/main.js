// Boot and the one loop: input is read every frame, the world advances in fixed
// 1/60 s steps (several in a slow frame, none in a fast one), and the renderer
// paints what is there. The game moves between four screens: title, play,
// paused and day over (log + shop).
//
// ?seed=N fixes the day's fish. ?shot=start|bite|catch|log (with &seed=N)
// stages that scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot.
import { BEST_KEY, STEP } from './config.js';
import { createRandom } from './random.js';
import {
  EVENT_BITE, EVENT_CAST, EVENT_CAUGHT, EVENT_DAYOVER, EVENT_HOOKED,
  EVENT_SNAPPED, createWorld,
} from './world.js';
import { ACTION_MUTE, createInput } from './input.js';
import { createRenderer } from './render.js';
import { createAudio } from './audio.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall is dropped. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const audio = createAudio();
const world = createWorld(createRandom(seed), { best: readBest() });
const renderer = createRenderer(canvas);
// Playtests read the live world through this handle.
window.__world = world;

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off: the best then lasts this visit only.
  }
}

function soundFor(events) {
  if (events & EVENT_CAST) audio.plip();
  if (events & EVENT_BITE) audio.bite();
  if (events & EVENT_HOOKED) audio.bite();
  if (events & EVENT_SNAPPED) audio.snap();
  if (events & EVENT_CAUGHT) audio.catch();
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas, () => audio.unlock());
  let screen = world.state.screen;
  let accumulator = 0;
  let last = performance.now();

  function announce(message) {
    status.textContent = message;
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    const actions = input.takeActions();
    if (actions & ACTION_MUTE) {
      const muted = audio.toggleMute();
      announce(muted ? 'Muted.' : 'Sound on.');
    }
    const held = input.held();
    const click = input.takeClick();
    // One-shot actions and clicks go to the first step only; held keys
    // persist across the catch-up steps of the same frame.
    let first = true;
    while (accumulator >= STEP) {
      const events = world.step(STEP, held, first ? actions : 0, first ? click : null);
      first = false;
      soundFor(events);
      if (events & EVENT_DAYOVER) {
        if (world.state.dayValue > readBest()) saveBest(world.state.dayValue);
        announce(`Dusk. The day was worth $${world.state.dayValue}.`);
      }
      accumulator -= STEP;
    }
    if (world.state.screen !== screen) {
      screen = world.state.screen;
      if (screen === 'play') announce('Playing. Cast where the water is dark.');
      else if (screen === 'paused') announce('Paused.');
    }
    renderer.draw(world.state);
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && world.state.screen === 'play') {
      world.state.screen = 'paused';
      announce('Paused.');
    }
  });

  announce('Golden Hour Fishing. Press Space or click to cast off.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
