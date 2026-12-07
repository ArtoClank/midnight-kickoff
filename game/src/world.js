// Midnight Kickoff — world.js
// The match itself: state machine, rules, possession, tackles, shots,
// passes, throw-ins, goal kicks, the clock, and the crowd's mood. The
// rules live here; drawing lives in render.js and decisions in ai.js.

import { BALL, MATCH, PASS, PITCH, PLAYER, SHOOT } from './config.js';
import { applyFriction, bounceOffPosts, circlesTouch, clamp, distance, length, separateCircles } from './physics.js';
import { attackGoalX, carrierDecision, defenderTarget, keeperDrive, pickPassTarget, supportPosition } from './ai.js';
import { integratePlayer, makeTeam, resetPlayer, steerDirection, steerToward } from './players.js';
import { makeRandom } from './random.js';
import { playCheer, playKick, playPost, playWhistle } from './audio.js';

const GOAL_Y = PITCH.y + PITCH.height / 2;
const MOUTH_TOP = PITCH.y + (PITCH.height - PITCH.goalMouth) / 2;
const MOUTH_BOTTOM = PITCH.y + (PITCH.height + PITCH.goalMouth) / 2;

export const SCREEN_TITLE = 'title';
export const SCREEN_COUNTDOWN = 'countdown';
export const SCREEN_PLAY = 'play';
export const SCREEN_GOAL = 'goal';
export const SCREEN_DEADBALL = 'deadball';
export const SCREEN_FULLTIME = 'fulltime';

/** A fresh match, ready for the title screen's demo. */
export function createWorld(seed) {
  const world = {
    seed,
    random: makeRandom(seed),
    screen: SCREEN_TITLE,
    screenTimer: 0,
    home: makeTeam('home'),
    away: makeTeam('away'),
    ball: { x: PITCH.x + PITCH.width / 2, y: GOAL_Y, vx: 0, vy: 0, z: 0, air: 0, noTrap: 0 },
    carrier: null,
    lastTouch: 'home',
    controlled: null,
    clock: MATCH.lengthSeconds,
    score: { home: 0, away: 0 },
    banner: null,
    crowd: 0,
    particles: [],
    shotCharge: 0,
    charging: false,
    lastGoalTeam: null,
    deadBall: null, // { kind: 'throwin'|'goalkick', x, y, team }
    autopilot: true, // title screen plays itself until a human kicks off
    goalFlash: 0,
    stats: { shots: 0, passes: 0, saves: 0, posts: 0, wide: 0 },
  };
  world.controlled = nearestOutfield(world.home, world.ball.x, world.ball.y);
  return world;
}

export function otherTeam(teamKey) {
  return teamKey === 'home' ? 'away' : 'home';
}

function teamPlayers(world, teamKey) {
  return teamKey === 'home' ? world.home : world.away;
}

function nearestOutfield(players, x, y) {
  let best = null;
  let bestDist = Infinity;
  for (const p of players) {
    if (p.role === 'gk') continue;
    const d = distance(p.x, p.y, x, y);
    if (d < bestDist) {
      bestDist = d;
      best = p;
    }
  }
  return best;
}

function nearestPlayer(players, x, y) {
  let best = null;
  let bestDist = Infinity;
  for (const p of players) {
    const d = distance(p.x, p.y, x, y);
    if (d < bestDist) {
      bestDist = d;
      best = p;
    }
  }
  return best;
}

/** Put everyone in formation and the ball at the centre for a kickoff. */
export function resetKickoff(world, kickoffTeam) {
  for (const p of [...world.home, ...world.away]) resetPlayer(p);
  world.ball.x = PITCH.x + PITCH.width / 2;
  world.ball.y = GOAL_Y;
  world.ball.vx = 0;
  world.ball.vy = 0;
  world.ball.z = 0;
  world.ball.air = 0;
  world.ball.noTrap = 0;
  const kickers = teamPlayers(world, kickoffTeam);
  const forward = kickers.find((p) => p.role === 'fw');
  world.carrier = forward;
  world.lastTouch = kickoffTeam;
  world.controlled = kickoffTeam === 'home' ? forward : nearestOutfield(world.home, world.ball.x, world.ball.y);
  world.shotCharge = 0;
  world.charging = false;
}

/** Start a match from the title screen. */
export function startMatch(world) {
  world.score.home = 0;
  world.score.away = 0;
  world.clock = MATCH.lengthSeconds;
  world.lastGoalTeam = null;
  world.particles = [];
  world.crowd = 0;
  resetKickoff(world, 'home');
  world.screen = SCREEN_COUNTDOWN;
  world.screenTimer = MATCH.kickoffSeconds;
  world.banner = { text: 'KICK OFF', sub: 'Ember FC vs Azure FC', timer: MATCH.kickoffSeconds, color: '#ffffff' };
  playWhistle(1);
}

/** Confetti burst in the scoring team's colours. */
function burstConfetti(world, x, y, colors, count) {
  const random = world.random;
  for (let i = 0; i < count; i += 1) {
    const angle = random.next() * Math.PI * 2;
    const speed = 60 + random.next() * 260;
    world.particles.push({
      x, y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - 120,
      life: 1 + random.next() * 0.8,
      maxLife: 1.8,
      color: colors[i % colors.length],
      size: 3 + random.next() * 4,
      gravity: 320,
    });
  }
}

function burstDust(world, x, y, count) {
  const random = world.random;
  for (let i = 0; i < count; i += 1) {
    const angle = random.next() * Math.PI * 2;
    const speed = 20 + random.next() * 70;
    world.particles.push({
      x, y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      life: 0.35 + random.next() * 0.25,
      maxLife: 0.6,
      color: 'rgba(255,255,255,0.7)',
      size: 2 + random.next() * 2,
      gravity: 0,
    });
  }
}

/** A goal has been scored by `teamKey`. */
function onGoal(world, teamKey) {
  world.score[teamKey] += 1;
  world.lastGoalTeam = teamKey;
  world.carrier = null;
  world.ball.vx = 0;
  world.ball.vy = 0;
  world.screen = SCREEN_GOAL;
  world.screenTimer = MATCH.goalPauseSeconds;
  world.banner = {
    text: 'GOAL!',
    sub: `${teamKey === 'home' ? 'Ember FC' : 'Azure FC'} scores — ${world.score.home} : ${world.score.away}`,
    timer: MATCH.goalPauseSeconds,
    color: teamKey === 'home' ? '#ff5a3c' : '#2f7bff',
  };
  world.crowd = 1;
  world.goalFlash = 1;
  const gx = teamKey === 'home' ? PITCH.x + PITCH.width : PITCH.x;
  burstConfetti(world, gx, GOAL_Y, ['#ffd166', '#ffffff', teamKey === 'home' ? '#ff5a3c' : '#2f7bff'], 130);
  playCheer();
}

/** The ball left the pitch: decide throw-in or goal kick. */
function onOutOfBounds(world) {
  const ball = world.ball;
  const outLeft = ball.x < PITCH.x;
  const outRight = ball.x > PITCH.x + PITCH.width;
  const outTop = ball.y < PITCH.y;
  const outBottom = ball.y > PITCH.y + PITCH.height;
  if (!outLeft && !outRight && !outTop && !outBottom) return false;
  const defending = outLeft ? 'home' : outRight ? 'away' : null;
  if (defending) {
    // Crossed the goal line outside the mouth: goal kick for the defence.
    const gx = defending === 'home' ? PITCH.x + 70 : PITCH.x + PITCH.width - 70;
    world.deadBall = { kind: 'goalkick', x: gx, y: GOAL_Y, team: defending };
    world.stats.wide += 1;
  } else {
    // Crossed a sideline: throw-in for the team that did NOT touch it last.
    const team = otherTeam(world.lastTouch);
    world.deadBall = {
      kind: 'throwin',
      x: clamp(ball.x, PITCH.x + 30, PITCH.x + PITCH.width - 30),
      y: outTop ? PITCH.y + 4 : PITCH.y + PITCH.height - 4,
      team,
    };
  }
  world.carrier = null;
  ball.vx = 0;
  ball.vy = 0;
  ball.x = world.deadBall.x;
  ball.y = world.deadBall.y;
  world.screen = SCREEN_DEADBALL;
  world.screenTimer = MATCH.deadBallSeconds;
  world.banner = {
    text: world.deadBall.kind === 'throwin' ? 'THROW-IN' : 'GOAL KICK',
    sub: world.deadBall.team === 'home' ? 'Ember FC ball' : 'Azure FC ball',
    timer: MATCH.deadBallSeconds,
    color: '#ffffff',
  };
  return true;
}

/** Kick the ball: sets velocity, height and the no-trap window. */
function kickBall(world, fromX, fromY, angle, speed, rise) {
  const ball = world.ball;
  ball.vx = Math.cos(angle) * speed;
  ball.vy = Math.sin(angle) * speed;
  ball.air = rise;
  ball.noTrap = 0.12;
  world.carrier = null;
}

/** Shoot toward a target angle with a charge from 0 to 1. */
export function shootBall(world, player, angle, charge) {
  const speed = SHOOT.minSpeed + (SHOOT.maxSpeed - SHOOT.minSpeed) * charge;
  kickBall(world, player.x, player.y, angle, speed, SHOOT.riseSeconds * charge);
  world.lastTouch = player.team;
  world.stats.shots += 1;
  player.kickFlash = 0.25;
  burstDust(world, player.x + Math.cos(angle) * 16, player.y + Math.sin(angle) * 16, 6);
  playKick(0.4 + 0.6 * charge);
}

/** Pass to a teammate, leading them by their motion. */
export function passBall(world, player, target) {
  const leadX = target.x + target.vx * PASS.leadSeconds;
  const leadY = target.y + target.vy * PASS.leadSeconds;
  const angle = Math.atan2(leadY - player.y, leadX - player.x);
  const dist = distance(player.x, player.y, leadX, leadY);
  const speed = Math.min(PASS.speed + dist * 0.35, 620);
  kickBall(world, player.x, player.y, angle, speed, 0);
  world.lastTouch = player.team;
  world.stats.passes += 1;
  player.kickFlash = 0.2;
  burstDust(world, player.x + Math.cos(angle) * 16, player.y + Math.sin(angle) * 16, 4);
  playKick(0.35);
}

/** Try to steal the ball from the carrier by contact. Returns true on a steal. */
function tryTackle(world, defender, carrier, dt) {
  if (defender.tackleReady > 0) return false;
  if (!circlesTouch(defender, PLAYER.radius, carrier, PLAYER.radius + 4)) {
    defender.tackleTimer = Math.max(0, defender.tackleTimer - dt * 2);
    return false;
  }
  defender.tackleTimer += dt;
  if (defender.tackleTimer < PLAYER.tackleWindow) return false;
  // Won it: the tackler takes the ball cleanly.
  defender.tackleTimer = 0;
  defender.tackleReady = PLAYER.tackleCooldown;
  world.carrier = defender;
  world.lastTouch = defender.team;
  world.ball.vx = defender.vx;
  world.ball.vy = defender.vy;
  world.ball.noTrap = 0.05;
  burstDust(world, defender.x, defender.y, 5);
  playKick(0.25);
  return true;
}

/** A keeper smothers a fast shot: deflect it away from goal. */
function tryKeeperSave(world, keeper, dt) {
  const ball = world.ball;
  if (world.carrier) return false;
  if (keeper.tackleReady > 0) return false;
  const speed = length(ball.vx, ball.vy);
  if (speed < 300) return false;
  if (!circlesTouch(keeper, PLAYER.radius + 2, ball, BALL.radius)) return false;
  const goalX = keeper.team === 'home' ? PITCH.x : PITCH.x + PITCH.width;
  const away = keeper.team === 'home' ? 1 : -1;
  const random = world.random;
  ball.vx = away * (220 + random.next() * 160);
  ball.vy = (random.next() - 0.5) * 420 + (ball.y < GOAL_Y ? 120 : -120);
  ball.air = 0.25;
  ball.noTrap = 0.15;
  keeper.tackleReady = 0.8;
  keeper.kickFlash = 0.25;
  world.stats.saves += 1;
  burstDust(world, keeper.x, keeper.y, 8);
  playKick(0.5);
  return true;
}

/** Drive one AI player for this frame. `controlled` is skipped (human). */
function driveAI(world, player, dt, random) {
  const ball = world.ball;
  const mates = teamPlayers(world, player.team);
  const foes = teamPlayers(world, otherTeam(player.team));
  const hasBall = world.carrier && world.carrier.team === player.team;
  const attacking = hasBall && (player.team === 'home' ? ball.x > PITCH.x + PITCH.width / 2 : ball.x < PITCH.x + PITCH.width / 2);

  if (player.role === 'gk') {
    const drive = keeperDrive(player, ball);
    const top = drive.dive ? 190 : 115;
    steerToward(player, drive.x, drive.y, top, dt);
    return;
  }

  // Loose ball: the nearest outfield player on each team hunts it down,
  // or the match stalls with everyone waiting for a carrier that is gone.
  if (!world.carrier) {
    let nearest = null;
    let nearestDist = Infinity;
    for (const mate of mates) {
      if (mate.role === 'gk') continue;
      const d = distance(mate.x, mate.y, ball.x, ball.y);
      if (d < nearestDist) {
        nearestDist = d;
        nearest = mate;
      }
    }
    if (player === nearest) {
      steerToward(player, ball.x, ball.y, PLAYER.sprintSpeed, dt);
      return;
    }
    const spot = supportPosition(player, ball, mates, false);
    steerToward(player, spot.x, spot.y, PLAYER.walkSpeed, dt);
    return;
  }

  if (world.carrier === player) {
    // Our carrier: decide, then act.
    const decision = carrierDecision(player, mates, foes, ball, random);
    if (decision.type === 'shoot') {
      const goalX = attackGoalX(player.team);
      // Aim at a corner, not the keeper's chest: pick a spot near a post.
      const corner = GOAL_Y + (random.next() < 0.5 ? -1 : 1) * (PITCH.goalMouth / 2 - 14);
      const aim = Math.atan2(corner - player.y, goalX - player.x) + (random.next() - 0.5) * 0.08;
      shootBall(world, player, aim, decision.power);
    } else if (decision.type === 'pass') {
      passBall(world, player, decision.target);
    } else {
      const dist = distance(player.x, player.y, decision.x, decision.y);
      steerDirection(player, (decision.x - player.x) / Math.max(1, dist), (decision.y - player.y) / Math.max(1, dist), dist > 120, dt);
    }
    return;
  }

  if (hasBall) {
    const spot = supportPosition(player, ball, mates, attacking);
    steerToward(player, spot.x, spot.y, PLAYER.walkSpeed, dt);
    return;
  }

  // Defending: nearest outfield chases, next cuts the lane, rest hold.
  const outfield = mates.filter((p) => p.role !== 'gk');
  const sorted = [...outfield].sort((a, b) => distance(a.x, a.y, ball.x, ball.y) - distance(b.x, b.y, ball.x, ball.y));
  const role = sorted[0] === player ? 'chase' : sorted[1] === player ? 'lane' : 'hold';
  const target = defenderTarget(player, ball, world.carrier, role);
  const top = role === 'chase' ? PLAYER.sprintSpeed * 0.85 : PLAYER.walkSpeed;
  steerToward(player, target.x, target.y, top, dt);
}

/** Drive the human's controlled player from keyboard/mouse. */
function driveHuman(world, player, input, dt) {
  const move = input.moveVector();
  const sprint = input.isSprinting();
  steerDirection(player, move.x, move.y, sprint, dt);

  if (world.carrier === player) {
    // Charging a shot: hold Space, release to fire.
    if (input.shootHeld()) {
      world.charging = true;
      world.shotCharge = Math.min(1, world.shotCharge + dt / SHOOT.chargeSeconds);
    } else if (world.charging) {
      const mouse = input.mousePosition();
      let angle;
      if (mouse.fresh) angle = Math.atan2(mouse.y - player.y, mouse.x - player.x);
      else angle = Math.atan2(GOAL_Y - player.y, attackGoalX(player.team) - player.x);
      shootBall(world, player, angle, Math.max(0.25, world.shotCharge));
      world.charging = false;
      world.shotCharge = 0;
    }
    if (input.passPressed()) {
      const mates = teamPlayers(world, player.team);
      const foes = teamPlayers(world, otherTeam(player.team));
      const target = pickPassTarget(player, mates, foes);
      if (target) {
        passBall(world, player, target);
        world.charging = false;
        world.shotCharge = 0;
      }
    }
    if (input.mouseClick()) {
      const mouse = input.mousePosition();
      const angle = Math.atan2(mouse.y - player.y, mouse.x - player.x);
      shootBall(world, player, angle, 0.7);
      world.charging = false;
      world.shotCharge = 0;
    }
  }
}

/** Keep the ball glued to its carrier's feet while dribbling. */
function dribbleBall(world, dt) {
  const carrier = world.carrier;
  if (!carrier) return;
  const ball = world.ball;
  const tx = carrier.x + Math.cos(carrier.facing) * BALL.dribbleOffset;
  const ty = carrier.y + Math.sin(carrier.facing) * BALL.dribbleOffset;
  ball.x += (tx - ball.x) * Math.min(1, 18 * dt);
  ball.y += (ty - ball.y) * Math.min(1, 18 * dt);
  ball.vx = carrier.vx;
  ball.vy = carrier.vy;
}

/** A loose ball can be trapped by the first player who reaches it. */
function tryTraps(world) {
  const ball = world.ball;
  if (world.carrier || ball.noTrap > 0) return;
  if (ball.air > 0.25) return; // a rising shot sails over heads
  const speed = length(ball.vx, ball.vy);
  if (speed > 300) return;
  let best = null;
  let bestDist = Infinity;
  for (const p of [...world.home, ...world.away]) {
    const d = distance(p.x, p.y, ball.x, ball.y);
    if (d < BALL.controlRadius + 4 && d < bestDist) {
      bestDist = d;
      best = p;
    }
  }
  if (best) {
    world.carrier = best;
    world.lastTouch = best.team;
    ball.vx = best.vx;
    ball.vy = best.vy;
  }
}

/** Separate overlapping players so the pitch never clumps. */
function separatePlayers(world) {
  const all = [...world.home, ...world.away];
  for (let i = 0; i < all.length; i += 1) {
    for (let j = i + 1; j < all.length; j += 1) {
      separateCircles(all[i], PLAYER.radius, all[j], PLAYER.radius);
    }
  }
}

/** Advance particles and the crowd's excitement. */
function updateEffects(world, dt) {
  for (const p of world.particles) {
    p.life -= dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += (p.gravity || 0) * dt;
    p.vx *= Math.exp(-1.2 * dt);
  }
  world.particles = world.particles.filter((p) => p.life > 0);
  world.crowd = Math.max(0, world.crowd - dt * 0.25);
  if (world.goalFlash > 0) world.goalFlash = Math.max(0, world.goalFlash - dt * 0.5);
  if (world.banner && world.banner.timer > 0) world.banner.timer -= dt;
}

/** One fixed step of the match. `input` is the human input module (or null for autopilot). */
export function updateWorld(world, input, dt, random) {
  updateEffects(world, dt);
  const ball = world.ball;
  if (ball.noTrap > 0) ball.noTrap -= dt;
  if (ball.air > 0) {
    ball.air -= dt;
    ball.z = Math.max(0, Math.sin((1 - Math.max(0, ball.air) / SHOOT.riseSeconds) * Math.PI)) * 14;
    if (ball.air <= 0) ball.z = 0;
  }

  if (world.screen === SCREEN_TITLE) {
    // Attract mode: both teams play themselves behind the title. The demo
    // is a backdrop, so it never leaves the title screen: a goal or a dead
    // ball just restarts from a fresh kickoff, banner-free.
    const before = world.score.home + world.score.away;
    playFrame(world, null, dt, random, true);
    if (world.screen !== SCREEN_TITLE || world.score.home + world.score.away !== before) {
      resetKickoff(world, world.lastGoalTeam ? otherTeam(world.lastGoalTeam) : 'home');
    }
    world.screen = SCREEN_TITLE;
    world.banner = null;
    return;
  }

  if (world.screen === SCREEN_COUNTDOWN) {
    world.screenTimer -= dt;
    if (world.screenTimer <= 0) {
      world.screen = SCREEN_PLAY;
      world.banner = null;
    }
    return;
  }

  if (world.screen === SCREEN_GOAL) {
    world.screenTimer -= dt;
    // Players slow to a stop during the celebration.
    for (const p of [...world.home, ...world.away]) {
      p.vx *= Math.exp(-4 * dt);
      p.vy *= Math.exp(-4 * dt);
      integratePlayer(p, dt);
    }
    if (world.screenTimer <= 0) {
      resetKickoff(world, otherTeam(world.lastGoalTeam));
      world.screen = SCREEN_COUNTDOWN;
      world.screenTimer = MATCH.kickoffSeconds;
      world.banner = { text: 'KICK OFF', sub: '', timer: MATCH.kickoffSeconds, color: '#ffffff' };
    }
    return;
  }

  if (world.screen === SCREEN_DEADBALL) {
    world.screenTimer -= dt;
    if (world.screenTimer <= 0) {
      const dead = world.deadBall;
      const takers = teamPlayers(world, dead.team);
      const receiver = dead.kind === 'goalkick'
        ? takers.find((p) => p.role === 'gk')
        : nearestOutfield(takers, dead.x, dead.y);
      world.carrier = receiver;
      world.lastTouch = dead.team;
      world.deadBall = null;
      world.screen = SCREEN_PLAY;
      world.banner = null;
      if (dead.team === 'home') world.controlled = receiver.role === 'gk' ? nearestOutfield(world.home, ball.x, ball.y) : receiver;
    }
    return;
  }

  if (world.screen === SCREEN_FULLTIME) {
    return;
  }

  // SCREEN_PLAY
  world.clock -= dt;
  if (world.clock <= 0) {
    world.clock = 0;
    world.screen = SCREEN_FULLTIME;
    world.banner = { text: 'FULL TIME', sub: resultLine(world), timer: 999, color: '#ffffff' };
    playWhistle(3);
    return;
  }
  // In autopilot (title demo, screenshot staging) both teams play
  // themselves; otherwise the human drives the controlled player.
  playFrame(world, input, dt, random, world.autopilot);
}

/** The live football: drive players, move the ball, apply the rules. */
function playFrame(world, input, dt, random, demo) {
  const ball = world.ball;
  const all = [...world.home, ...world.away];

  // Pick who the human controls: the carrier, or the nearest outfield player.
  if (!demo) {
    world.controlled = world.carrier && world.carrier.team === 'home' && world.carrier.role !== 'gk'
      ? world.carrier
      : nearestOutfield(world.home, ball.x, ball.y);
  }

  for (const p of all) {
    if (!demo && p === world.controlled) {
      driveHuman(world, p, input, dt);
    } else {
      driveAI(world, p, dt, random);
    }
  }

  // Tackles: any defender touching the carrier can win it.
  if (world.carrier) {
    const carrier = world.carrier;
    for (const p of all) {
      if (p.team === carrier.team || p === carrier) continue;
      if (tryTackle(world, p, carrier, dt)) break;
    }
  }

  // Keeper saves on fast balls.
  for (const p of all) {
    if (p.role === 'gk') tryKeeperSave(world, p, dt);
  }

  // Integrate players, then the ball.
  for (const p of all) integratePlayer(p, dt);
  separatePlayers(world);

  if (world.carrier) {
    dribbleBall(world, dt);
  } else {
    ball.x += ball.vx * dt;
    ball.y += ball.vy * dt;
    applyFriction(ball, dt);
    if (bounceOffPosts(ball)) {
      world.stats.posts += 1;
      playPost();
    }
    tryTraps(world);
  }

  // Goal? The ball crossed the line inside the mouth.
  const inMouth = ball.y > MOUTH_TOP && ball.y < MOUTH_BOTTOM;
  if (inMouth && ball.x < PITCH.x - 2) {
    onGoal(world, 'away');
    return;
  }
  if (inMouth && ball.x > PITCH.x + PITCH.width + 2) {
    onGoal(world, 'home');
    return;
  }
  // Out of bounds otherwise.
  if (onOutOfBounds(world)) return;

  // The crowd wakes up when the ball nears a goal.
  const nearGoal = Math.min(ball.x - PITCH.x, PITCH.x + PITCH.width - ball.x) < 180;
  if (nearGoal && world.crowd < 0.35) world.crowd = 0.35;
}

/** "Ember FC win 2-1" / "Draw 1-1" for the full-time screen. */
export function resultLine(world) {
  const { home, away } = world.score;
  if (home > away) return `Ember FC win ${home}-${away}`;
  if (away > home) return `Azure FC win ${away}-${home}`;
  return `Draw ${home}-${away}`;
}

/** Clock as M:SS for the scoreboard. */
export function clockText(world) {
  const total = Math.max(0, Math.ceil(world.clock));
  const minutes = Math.floor(total / 60);
  const seconds = total % 60;
  return `${minutes}:${String(seconds).padStart(2, '0')}`;
}
