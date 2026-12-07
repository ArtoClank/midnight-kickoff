// Midnight Kickoff — main.js
// Bootstrap: size the canvas, wire input, run the fixed-step loop, and
// stage a screenshot scene when the URL asks for one (?shot=...&seed=N).
// The loop never depends on frame rate: the match always advances in
// 1/60s steps, so a fast machine and a slow one play the same game.

import { VIEW } from './config.js';
import * as input from './input.js';
import { bindInput, confirmPressed, endFrame, lastGesture, mouseClick, restartPressed } from './input.js';
import { unlockAudio } from './audio.js';
import { drawWorld } from './render.js';
import { SCREEN_COUNTDOWN, SCREEN_FULLTIME, SCREEN_PLAY, SCREEN_TITLE, createWorld, startMatch, updateWorld } from './world.js';
import { shotFromUrl, stageShot } from './shots.js';

const STEP = 1 / 60;
// A staged screenshot holds one frozen frame: the crowd waves on a fixed
// clock so the same seed always renders the same pixels.
const STAGED_TIME = 3.0;

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

function fitCanvas() {
  const scale = Math.min(window.innerWidth / VIEW.width, window.innerHeight / VIEW.height);
  canvas.width = VIEW.width;
  canvas.height = VIEW.height;
  canvas.style.width = `${Math.floor(VIEW.width * scale)}px`;
  canvas.style.height = `${Math.floor(VIEW.height * scale)}px`;
}

window.addEventListener('resize', fitCanvas);
fitCanvas();
bindInput(canvas);

const shot = shotFromUrl();
const world = createWorld(shot.seed);
let staged = null;
if (shot.name) {
  // A staged screenshot: play the scene forward now, then hold the frame.
  staged = stageShot(shot.name, world);
  world.autopilot = true;
} else {
  world.autopilot = true; // title screen plays its demo until kick-off
}

let accumulator = 0;
let lastTime = performance.now();
let elapsed = 0;

function frame(now) {
  const frameDt = Math.min(0.1, (now - lastTime) / 1000);
  lastTime = now;
  elapsed += frameDt;

  if (staged) {
    drawWorld(ctx, world, STAGED_TIME);
    requestAnimationFrame(frame);
    return;
  }

  // Menu keys, handled outside the world step.
  if (world.screen === SCREEN_TITLE) {
    if (confirmPressed() || mouseClick()) {
      unlockAudio();
      world.autopilot = false;
      startMatch(world);
    }
  } else if (world.screen === SCREEN_FULLTIME) {
    if (restartPressed() || confirmPressed()) {
      unlockAudio();
      world.autopilot = false;
      startMatch(world);
    }
  } else if (world.screen === SCREEN_PLAY || world.screen === SCREEN_COUNTDOWN) {
    if (lastGesture() > 0) unlockAudio();
  }

  // Fixed-step simulation, capped so a backgrounded tab cannot spiral.
  accumulator += frameDt;
  let steps = 0;
  while (accumulator >= STEP && steps < 5) {
    updateWorld(world, input, STEP, world.random);
    accumulator -= STEP;
    steps += 1;
  }
  if (steps === 5) accumulator = 0;

  drawWorld(ctx, world, elapsed);
  endFrame();
  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
