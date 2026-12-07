// Midnight Kickoff — physics.js
// Small helpers and the ball's motion. No game rules live here, only
// numbers moving: positions, velocities, friction, and bounces.

import { BALL, PITCH } from './config.js';

export function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

export function length(x, y) {
  return Math.hypot(x, y);
}

export function distance(ax, ay, bx, by) {
  return Math.hypot(bx - ax, by - ay);
}

export function angleTo(ax, ay, bx, by) {
  return Math.atan2(by - ay, bx - ax);
}

export function normalize(x, y) {
  const len = Math.hypot(x, y);
  if (len < 0.0001) return { x: 0, y: 0 };
  return { x: x / len, y: y / len };
}

/** Move a point by a velocity for dt seconds. */
export function stepPosition(body, dt) {
  body.x += body.vx * dt;
  body.y += body.vy * dt;
}

/** Exponential friction: the ball rolls to a stop instead of sliding forever. */
export function applyFriction(ball, dt) {
  const damp = Math.exp(-BALL.friction * dt);
  ball.vx *= damp;
  ball.vy *= damp;
  const speed = length(ball.vx, ball.vy);
  if (speed < BALL.stopSpeed) {
    ball.vx = 0;
    ball.vy = 0;
  } else if (speed > BALL.maxSpeed) {
    ball.vx = (ball.vx / speed) * BALL.maxSpeed;
    ball.vy = (ball.vy / speed) * BALL.maxSpeed;
  }
}

/** Are two circles touching? Used for tackles, traps and dribbles. */
export function circlesTouch(a, aRadius, b, bRadius) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const r = aRadius + bRadius;
  return dx * dx + dy * dy < r * r;
}

/**
 * Push a circle out of another circle (players never overlap). Returns
 * true when they were touching.
 */
export function separateCircles(a, aRadius, b, bRadius) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const dist = Math.hypot(dx, dy);
  const min = aRadius + bRadius;
  if (dist >= min || dist < 0.0001) return false;
  const push = (min - dist) / 2;
  const nx = dx / dist;
  const ny = dy / dist;
  a.x -= nx * push;
  a.y -= ny * push;
  b.x += nx * push;
  b.y += ny * push;
  return true;
}

const POST_RADIUS = 5;

/**
 * Bounce the ball off the four goal posts. Returns true when a post was
 * hit (the caller plays the tick sound). The goal mouth itself stays open.
 */
export function bounceOffPosts(ball) {
  const top = PITCH.y + (PITCH.height - PITCH.goalMouth) / 2;
  const bottom = PITCH.y + (PITCH.height + PITCH.goalMouth) / 2;
  const posts = [
    { x: PITCH.x, y: top },
    { x: PITCH.x, y: bottom },
    { x: PITCH.x + PITCH.width, y: top },
    { x: PITCH.x + PITCH.width, y: bottom },
  ];
  let hit = false;
  for (const post of posts) {
    const dx = ball.x - post.x;
    const dy = ball.y - post.y;
    const dist = Math.hypot(dx, dy);
    const min = BALL.radius + POST_RADIUS;
    if (dist < min && dist > 0.0001) {
      const nx = dx / dist;
      const ny = dy / dist;
      ball.x = post.x + nx * min;
      ball.y = post.y + ny * min;
      const dot = ball.vx * nx + ball.vy * ny;
      if (dot < 0) {
        ball.vx -= 2 * dot * nx;
        ball.vy -= 2 * dot * ny;
        ball.vx *= 0.82;
        ball.vy *= 0.82;
      }
      hit = true;
    }
  }
  return hit;
}
