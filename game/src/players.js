// Midnight Kickoff — players.js
// A player on the pitch: position, velocity, stamina, role, and the
// small state a tackle or a dribble needs. Movement and stamina live
// here; decisions live in ai.js and the match rules in world.js.

import { FORMATION, PLAYER, PITCH, TEAMS } from './config.js';
import { clamp, length } from './physics.js';

let nextId = 1;

/** Build one player of a team, placed at its formation anchor. */
export function makePlayer(teamKey, index, flip) {
  const anchor = FORMATION[index];
  const home = teamKey === 'home';
  // Home attacks to the right, away attacks to the left: away's anchors
  // mirror horizontally so both teams line up facing the other's goal.
  const ax = home ? anchor.x : 1 - anchor.x;
  const x = PITCH.x + ax * PITCH.width;
  const y = PITCH.y + anchor.y * PITCH.height;
  return {
    id: nextId,
    team: teamKey,
    index,
    role: anchor.role,
    x,
    y,
    vx: 0,
    vy: 0,
    facing: home ? 0 : Math.PI, // radians: home faces right, away left
    stamina: PLAYER.staminaMax,
    sprinting: false,
    tackleTimer: 0, // counts contact time with the ball carrier
    tackleReady: 0, // cooldown after a steal attempt
    kickFlash: 0, // brief ring shown after a kick
    number: index + 1,
  };
}

/** A whole team of five, in formation. */
export function makeTeam(teamKey) {
  const players = [];
  for (let index = 0; index < FORMATION.length; index += 1) {
    players.push(makePlayer(teamKey, index, teamKey === 'away'));
  }
  return players;
}

/** Where a player stands when play resets (kickoff formation). */
export function homePosition(player, flip) {
  const anchor = FORMATION[player.index];
  const home = player.team === 'home';
  const ax = home ? anchor.x : 1 - anchor.x;
  return {
    x: PITCH.x + ax * PITCH.width,
    y: PITCH.y + anchor.y * PITCH.height,
  };
}

export function teamOf(player) {
  return TEAMS[player.team];
}

/** Current speed of a player, for stamina and animation. */
export function speedOf(player) {
  return length(player.vx, player.vy);
}

/**
 * Move a player toward a target point at a given top speed, accelerating
 * smoothly. Returns nothing; the caller reads player.vx/vy afterwards.
 */
export function steerToward(player, tx, ty, topSpeed, dt) {
  const dx = tx - player.x;
  const dy = ty - player.y;
  const dist = Math.hypot(dx, dy);
  if (dist < 2) {
    player.vx *= Math.exp(-8 * dt);
    player.vy *= Math.exp(-8 * dt);
    return;
  }
  const wantX = (dx / dist) * topSpeed;
  const wantY = (dy / dist) * topSpeed;
  const ax = clamp(wantX - player.vx, -PLAYER.accel * dt, PLAYER.accel * dt);
  const ay = clamp(wantY - player.vy, -PLAYER.accel * dt, PLAYER.accel * dt);
  player.vx += ax;
  player.vy += ay;
  if (dist > 4) player.facing = Math.atan2(dy, dx);
}

/**
 * Move a player in a raw direction (from keys or AI) at a top speed.
 * Sprinting costs stamina and is slower when the tank is empty.
 */
export function steerDirection(player, dirX, dirY, wantSprint, dt) {
  const canSprint = wantSprint && player.stamina > 1;
  const top = canSprint ? PLAYER.sprintSpeed : PLAYER.walkSpeed;
  const tired = 1 - (1 - PLAYER.staminaFloor) * (1 - player.stamina / PLAYER.staminaMax);
  const speed = top * (canSprint ? tired : 1);
  player.sprinting = canSprint && (dirX !== 0 || dirY !== 0);
  if (player.sprinting) {
    player.stamina = Math.max(0, player.stamina - PLAYER.staminaDrain * dt);
  } else {
    player.stamina = Math.min(PLAYER.staminaMax, player.stamina + PLAYER.staminaRegen * dt);
  }
  const wantX = dirX * speed;
  const wantY = dirY * speed;
  const ax = clamp(wantX - player.vx, -PLAYER.accel * dt, PLAYER.accel * dt);
  const ay = clamp(wantY - player.vy, -PLAYER.accel * dt, PLAYER.accel * dt);
  player.vx += ax;
  player.vy += ay;
  if (dirX !== 0 || dirY !== 0) player.facing = Math.atan2(dirY, dirX);
}

/** Integrate position and keep the player inside the pitch. */
export function integratePlayer(player, dt) {
  player.x += player.vx * dt;
  player.y += player.vy * dt;
  player.x = clamp(player.x, PITCH.x + PLAYER.radius, PITCH.x + PITCH.width - PLAYER.radius);
  player.y = clamp(player.y, PITCH.y + PLAYER.radius, PITCH.y + PITCH.height - PLAYER.radius);
  if (player.tackleReady > 0) player.tackleReady -= dt;
  if (player.kickFlash > 0) player.kickFlash -= dt;
}

/** Reset a player to its formation spot, standing still, full stamina. */
export function resetPlayer(player) {
  const spot = homePosition(player);
  player.x = spot.x;
  player.y = spot.y;
  player.vx = 0;
  player.vy = 0;
  player.stamina = PLAYER.staminaMax;
  player.tackleTimer = 0;
  player.tackleReady = 0;
  player.facing = player.team === 'home' ? 0 : Math.PI;
}
