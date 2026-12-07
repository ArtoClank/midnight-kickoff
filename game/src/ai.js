// Midnight Kickoff — ai.js
// The brains of both teams. One function per job: the ball carrier
// decides, teammates find space, defenders press and mark, and the
// keeper tracks the ball and dives at shots. The human's controlled
// player is skipped here and driven by input instead.

import { PITCH } from './config.js';
import { angleTo, clamp, distance } from './physics.js';
import { homePosition } from './players.js';

const GOAL_Y = PITCH.y + PITCH.height / 2;

/** The goal a team attacks: home shoots right, away shoots left. */
export function attackGoalX(teamKey) {
  return teamKey === 'home' ? PITCH.x + PITCH.width : PITCH.x;
}

/** The goal a team defends. */
export function defendGoalX(teamKey) {
  return teamKey === 'home' ? PITCH.x : PITCH.x + PITCH.width;
}

/** Is the ball on the attacking half for this team? */
function attackingHalf(ball, teamKey) {
  const mid = PITCH.x + PITCH.width / 2;
  return teamKey === 'home' ? ball.x > mid : ball.x < mid;
}

/** Nearest opponent to a point, and how far away they are. */
function nearestOpponent(players, x, y) {
  let best = null;
  let bestDist = Infinity;
  for (const p of players) {
    const d = distance(p.x, p.y, x, y);
    if (d < bestDist) {
      bestDist = d;
      best = p;
    }
  }
  return { player: best, dist: bestDist };
}

/** How open a teammate is: more space around them is better. */
function openness(player, opponents) {
  const { dist } = nearestOpponent(opponents, player.x, player.y);
  return dist;
}

/**
 * Pick the best pass target for a carrier: the teammate most aligned with
 * the carrier's facing who is also open. Returns null when nobody fits.
 */
export function pickPassTarget(carrier, teammates, opponents) {
  let best = null;
  let bestScore = -Infinity;
  for (const mate of teammates) {
    if (mate === carrier) continue;
    const dx = mate.x - carrier.x;
    const dy = mate.y - carrier.y;
    const dist = Math.hypot(dx, dy);
    if (dist < 30 || dist > 620) continue;
    const ang = Math.atan2(dy, dx);
    let diff = Math.abs(ang - carrier.facing);
    if (diff > Math.PI) diff = 2 * Math.PI - diff;
    const align = Math.cos(diff); // 1 = straight ahead, -1 = behind
    const open = Math.min(1, openness(mate, opponents) / 160);
    const forward = carrier.team === 'home'
      ? (mate.x - carrier.x) / 620
      : (carrier.x - mate.x) / 620;
    const score = align * 1.4 + open * 1.2 + forward * 0.8;
    if (score > bestScore) {
      bestScore = score;
      best = mate;
    }
  }
  return bestScore > 0.2 ? best : null;
}

/**
 * Drive the ball carrier: shoot when close with a lane, pass when pressed,
 * otherwise dribble toward goal around the nearest defender.
 * Returns an action: { type: 'shoot', power } | { type: 'pass', target } | { type: 'dribble', x, y }.
 */
export function carrierDecision(carrier, teammates, opponents, ball, random) {
  const goalX = attackGoalX(carrier.team);
  const distGoal = distance(carrier.x, carrier.y, goalX, GOAL_Y);
  const press = nearestOpponent(opponents, carrier.x, carrier.y);
  const angle = angleTo(carrier.x, carrier.y, goalX, GOAL_Y);
  const inRange = distGoal < 320;
  const laneClear = press.dist > 70 || distGoal < 170;
  if (inRange && laneClear && random.chance(0.7)) {
    return { type: 'shoot', power: clamp(1 - distGoal / 420, 0.45, 1), angle };
  }
  if (press.dist < 55) {
    const target = pickPassTarget(carrier, teammates, opponents);
    if (target) return { type: 'pass', target };
  }
  // Dribble: aim at the goal, steering around the nearest defender.
  let tx = goalX;
  let ty = GOAL_Y + (carrier.y < GOAL_Y ? -60 : 60) * (random.next() < 0.5 ? 1 : -1);
  if (press.player && press.dist < 90) {
    const away = angleTo(press.player.x, press.player.y, carrier.x, carrier.y);
    tx = carrier.x + Math.cos(away) * 120 + (goalX - carrier.x) * 0.4;
    ty = carrier.y + Math.sin(away) * 120;
  }
  return { type: 'dribble', x: clamp(tx, PITCH.x + 20, PITCH.x + PITCH.width - 20), y: clamp(ty, PITCH.y + 20, PITCH.y + PITCH.height - 20) };
}

/**
 * Where an off-ball teammate should stand: its formation anchor, shifted
 * toward the ball and spread away from the nearest teammate, plus a run
 * toward goal when the team is attacking.
 */
export function supportPosition(player, ball, teammates, attacking) {
  const home = player.team === 'home';
  const anchor = homePosition(player);
  const shift = attacking ? 0.22 : 0.1;
  const dir = home ? 1 : -1;
  let x = anchor.x + dir * (ball.x - (PITCH.x + PITCH.width / 2)) * shift;
  let y = anchor.y + (ball.y - (PITCH.y + PITCH.height / 2)) * 0.18;
  if (attacking && player.role === 'fw') {
    // One forward makes a run behind the defence.
    x += dir * 110;
    y = PITCH.y + PITCH.height / 2 + (player.index % 2 === 0 ? -90 : 90);
  }
  // Spread: keep some distance from the nearest teammate.
  for (const mate of teammates) {
    if (mate === player) continue;
    const d = distance(x, y, mate.x, mate.y);
    if (d < 70 && d > 0.01) {
      const push = (70 - d) / 2;
      x += ((x - mate.x) / d) * push;
      y += ((y - mate.y) / d) * push;
    }
  }
  return {
    x: clamp(x, PITCH.x + 24, PITCH.x + PITCH.width - 24),
    y: clamp(y, PITCH.y + 24, PITCH.y + PITCH.height - 24),
  };
}

/**
 * Where a defender should run, by role: the chaser hunts the carrier (aiming
 * slightly ahead of them), the lane-cutter stands between ball and goal,
 * and the rest hold goal-side of the ball near their anchor.
 * world.js picks the roles each frame; this only turns a role into a point.
 */
export function defenderTarget(player, ball, carrier, role) {
  const goalX = defendGoalX(player.team);
  if (role === 'chase' && carrier) {
    return {
      x: clamp(carrier.x + carrier.vx * 0.12, PITCH.x + 20, PITCH.x + PITCH.width - 20),
      y: clamp(carrier.y + carrier.vy * 0.12, PITCH.y + 20, PITCH.y + PITCH.height - 20),
    };
  }
  if (role === 'lane') {
    const t = 0.35;
    return {
      x: clamp(goalX + (ball.x - goalX) * t, PITCH.x + 20, PITCH.x + PITCH.width - 20),
      y: clamp(GOAL_Y + (ball.y - GOAL_Y) * t, PITCH.y + 20, PITCH.y + PITCH.height - 20),
    };
  }
  const anchor = homePosition(player);
  return {
    x: clamp(anchor.x + (ball.x - anchor.x) * 0.25, PITCH.x + 20, PITCH.x + PITCH.width - 20),
    y: clamp(anchor.y + (ball.y - anchor.y) * 0.25, PITCH.y + 20, PITCH.y + PITCH.height - 20),
  };
}

/**
 * Drive the keeper: stay on the line between the ball and the goal centre,
 * shuffle sideways to track the ball, and dive at a fast ball heading for
 * the goal. Returns the point to steer toward and a dive speed multiplier.
 */
export function keeperDrive(keeper, ball) {
  const goalX = defendGoalX(keeper.team);
  const mouthTop = PITCH.y + (PITCH.height - PITCH.goalMouth) / 2;
  const mouthBottom = PITCH.y + (PITCH.height + PITCH.goalMouth) / 2;
  // Stand a step off the line, tracking the ball's height — but slowly,
  // so a quick shot to the far corner beats the shuffle.
  const tx = goalX + (keeper.team === 'home' ? 16 : -16);
  const ty = clamp(ball.y, mouthTop - 30, mouthBottom + 30);
  // Dive only at a fast ball already close to the goal: from distance the
  // keeper holds his line and a well-placed shot finds the corner.
  const distGoal = Math.abs(ball.x - goalX);
  const towardGoal = keeper.team === 'home' ? ball.vx < -260 : ball.vx > 260;
  const speed = Math.hypot(ball.vx, ball.vy);
  if (towardGoal && speed > 300 && distGoal < 380) {
    const time = Math.abs((goalX - ball.x) / ball.vx);
    const interceptY = clamp(ball.y + ball.vy * time, mouthTop - 10, mouthBottom + 10);
    return { x: tx, y: interceptY, dive: true };
  }
  return { x: tx, y: ty, dive: false };
}
