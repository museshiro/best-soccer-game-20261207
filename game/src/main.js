// main.js — wiring: game loop, screen flow, keyboard shortcuts, ?shot= scenes.
// One clear job: run the match. Simulation lives in world.js, drawing in render.js.
import { MATCH_SECONDS } from './config.js';
import { createMatch, resetKickoff, updateMatch } from './world.js';
import { drawGame } from './render.js';
import { createInput } from './input.js';
import { createAudio } from './audio.js';
import { applyShot } from './shots.js';
import { hashSeed } from './random.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const audio = createAudio();
const input = createInput(canvas);

const params = new URLSearchParams(window.location.search);
const seedParam = parseInt(params.get('seed') || '1', 10);
const seed = Number.isFinite(seedParam) ? seedParam : 1;
const shot = params.get('shot');

const state = createMatch(seed);
let showHelp = false;
let prevMode = 'title';
let last = performance.now();
let time = 0;

function startMatch() {
  state.score = { home: 0, away: 0 };
  state.elapsed = 0;
  state.clock = MATCH_SECONDS;
  state.stats = { shots: 0, passes: 0, goals: 0 };
  state.particles = [];
  input.clearMouse();
  resetKickoff(state, 'home');
  state.mode = 'playing';
  audio.unlock();
  audio.whistle(false);
}

function togglePause() {
  if (state.mode === 'playing') {
    prevMode = 'playing';
    state.mode = 'paused';
  } else if (state.mode === 'paused') {
    state.mode = 'playing';
  }
}

function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  time += dt;

  // Global shortcuts (work from any screen).
  if (input.consumeKey('m') || input.consumeKey('M')) {
    const on = audio.toggle();
    state.message = on ? 'Suara: ON' : 'Suara: OFF';
    state.messageT = 1.5;
  }
  if (input.consumeKey('h') || input.consumeKey('H')) {
    showHelp = !showHelp;
    audio.click();
  }
  if (input.consumeKey('p') || input.consumeKey('P') || input.consumeKey('Escape')) {
    togglePause();
    audio.click();
  }
  if (input.consumeKey('r') || input.consumeKey('R')) {
    if (state.mode === 'fulltime' || state.mode === 'paused') startMatch();
  }
  // Enter / Space starts (or restarts) only from the title / full-time
  // screens. During play Space belongs to the player (pass / shoot),
  // so it must NOT be consumed here.
  if (state.mode === 'title' || state.mode === 'fulltime') {
    if (input.consumeKey('Enter') || input.consumeKey(' ')) {
      startMatch();
    }
  }
  // Click to start from the title / full-time screens.
  if (state.mode === 'title' || state.mode === 'fulltime') {
    if (input.consumeClick()) {
      audio.unlock();
      startMatch();
    }
  }
  if (state.mode === 'title' && input.anyKeyPressed()) {
    audio.unlock();
  }

  updateMatch(state, input, dt, audio);
  drawGame(ctx, state, time, showHelp);
  requestAnimationFrame(frame);
}

if (shot) {
  // Deterministic screenshot scenes: hide the interactive aim line and
  // freeze the crowd bob so the shot does not depend on wall time.
  state.shotMode = true;
  applyShot(state, shot, seed);
} else {
  state.mode = 'title';
}
void hashSeed;
requestAnimationFrame(frame);
