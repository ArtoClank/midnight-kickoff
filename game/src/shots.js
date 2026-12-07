// Midnight Kickoff — shots.js
// The screenshot scenes behind ?shot=start|play|goal|end. Each one plays
// the real rules forward from a fresh world for a fixed number of steps,
// both teams driven by the same AI that plays the game, so the frame is
// what a short game really looks like and the same seed always gives the
// same frame. No screenshot is posed by hand: the engine plays, we watch.

import { MATCH, PITCH } from './config.js';
import { SCREEN_FULLTIME, SCREEN_GOAL, SCREEN_PLAY, SCREEN_TITLE, startMatch, updateWorld } from './world.js';

const STEP = 1 / 60;
const START_SECONDS = 5; // title demo runs this long behind the title
const PLAY_SECONDS = 26; // mid-match frame, about a quarter into the game
const GOAL_HUNT_SECONDS = 60; // autopilot gets this long to score by itself
const END_LIMIT_SECONDS = 400; // a whole match, plus its goal pauses

/**
 * Step the world forward, at most `limitSeconds`, stopping early when
 * `stopWhen(world)` is true. Returns how many seconds were stepped.
 */
function stepUntil(world, limitSeconds, stopWhen) {
  let stepped = 0;
  const steps = Math.floor(limitSeconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    updateWorld(world, null, STEP, world.random);
    stepped += STEP;
    if (stopWhen && stopWhen(world)) break;
  }
  return stepped;
}

/** A breakaway when the autopilot will not score by itself: a forward
 * 200px out, ball at his feet, shooting at the goal. The rules still
 * play it out — the keeper may save it, and then we try once more. */
function stageBreakaway(world) {
  const shooter = world.away.find((p) => p.role === 'fw');
  const keeper = world.home.find((p) => p.role === 'gk');
  shooter.x = PITCH.x + PITCH.width - 260;
  shooter.y = PITCH.y + PITCH.height / 2 - 40;
  shooter.vx = 0;
  shooter.vy = 0;
  world.ball.x = shooter.x + 16;
  world.ball.y = shooter.y;
  world.ball.vx = 0;
  world.ball.vy = 0;
  world.carrier = shooter;
  world.lastTouch = 'away';
  keeper.x = PITCH.x + 30;
  keeper.y = PITCH.y + PITCH.height / 2 + 60;
}

/**
 * Set `world` to the named scene and return the screen to draw over it.
 * Any unknown name is the title scene.
 */
export function stageShot(name, world) {
  if (name === 'play') {
    world.autopilot = true;
    startMatch(world);
    stepUntil(world, PLAY_SECONDS, null);
    return { screen: SCREEN_PLAY };
  }
  if (name === 'goal') {
    world.autopilot = true;
    startMatch(world);
    // First, let the autopilot score by itself.
    stepUntil(world, GOAL_HUNT_SECONDS, (w) => w.screen === SCREEN_GOAL);
    if (world.screen !== SCREEN_GOAL) {
      // No goal yet: set up a breakaway and let the rules play it out.
      for (let attempt = 0; attempt < 3 && world.screen !== SCREEN_GOAL; attempt += 1) {
        stageBreakaway(world);
        stepUntil(world, 6, (w) => w.screen === SCREEN_GOAL);
        if (world.screen === SCREEN_GOAL) break;
        // The keeper saved it or the ball went out: kick off again.
        if (world.screen === SCREEN_PLAY) continue;
        stepUntil(world, 6, (w) => w.screen === SCREEN_PLAY);
      }
    }
    // A half second into the celebration: banner up, confetti flying.
    stepUntil(world, 0.5, null);
    return { screen: world.screen === SCREEN_GOAL ? SCREEN_GOAL : SCREEN_PLAY };
  }
  if (name === 'end') {
    world.autopilot = true;
    startMatch(world);
    stepUntil(world, END_LIMIT_SECONDS, (w) => w.screen === SCREEN_FULLTIME);
    return { screen: SCREEN_FULLTIME };
  }
  // Title: the demo match plays behind the title card.
  world.autopilot = true;
  stepUntil(world, START_SECONDS, null);
  return { screen: SCREEN_TITLE };
}

/** Read ?shot= and &seed= from the page URL. */
export function shotFromUrl() {
  const params = new URLSearchParams(window.location.search);
  return {
    name: params.get('shot') || '',
    seed: Number.parseInt(params.get('seed') || '1', 10) || 1,
  };
}
