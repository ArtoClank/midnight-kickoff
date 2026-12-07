// Midnight Kickoff — render.js
// Everything the eye sees, drawn on one canvas: the floodlit pitch with
// its markings, the goals and nets, the crowd, the players and the ball,
// the particles, and the HUD (scoreboard, clock, banners, screens).
// Nothing here changes the match; it only paints world state.

import { BALL, COLORS, PITCH, PLAYER, TEAMS, VIEW } from './config.js';
import { SCREEN_COUNTDOWN, SCREEN_FULLTIME, SCREEN_GOAL, SCREEN_TITLE, clockText, resultLine } from './world.js';

const GOAL_Y = PITCH.y + PITCH.height / 2;
const MOUTH_TOP = PITCH.y + (PITCH.height - PITCH.goalMouth) / 2;
const MOUTH_BOTTOM = PITCH.y + (PITCH.height + PITCH.goalMouth) / 2;

/** Crowd dots in the stands, placed once per render call from a fixed grid. */
function drawCrowd(ctx, world, time) {
  ctx.fillStyle = COLORS.stand;
  ctx.fillRect(0, VIEW.hudHeight, VIEW.width, 16);
  ctx.fillRect(0, PITCH.y + PITCH.height, VIEW.width, VIEW.height - (PITCH.y + PITCH.height));
  const jump = world.crowd;
  const colors = ['#ffd166', '#ff8fa3', '#9fd8ff', '#ffffff', '#c8b6ff', '#ffb703'];
  for (let row = 0; row < 2; row += 1) {
    for (let i = 0; i < 64; i += 1) {
      const x = 14 + i * 14.6;
      const baseY = row === 0 ? VIEW.hudHeight + 8 : PITCH.y + PITCH.height + 8;
      const phase = (i * 0.7 + row * 1.3) % (Math.PI * 2);
      const wave = Math.sin(time * 1.4 + phase) * 1.2;
      const bounce = jump > 0 ? -Math.abs(Math.sin(time * 9 + phase)) * 7 * jump : 0;
      ctx.fillStyle = colors[(i + row * 3) % colors.length];
      ctx.beginPath();
      ctx.arc(x, baseY + wave + bounce, 3.1, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

/** The pitch: mowing stripes, touchlines, halfway line, circle, boxes, arcs, spots. */
function drawPitch(ctx) {
  // Mowing stripes.
  const stripes = 8;
  for (let i = 0; i < stripes; i += 1) {
    ctx.fillStyle = i % 2 === 0 ? COLORS.pitchA : COLORS.pitchB;
    ctx.fillRect(PITCH.x + (i * PITCH.width) / stripes, PITCH.y, PITCH.width / stripes, PITCH.height);
  }
  ctx.strokeStyle = COLORS.line;
  ctx.lineWidth = 2;
  ctx.strokeRect(PITCH.x, PITCH.y, PITCH.width, PITCH.height);
  // Halfway line and centre circle.
  ctx.beginPath();
  ctx.moveTo(PITCH.x + PITCH.width / 2, PITCH.y);
  ctx.lineTo(PITCH.x + PITCH.width / 2, PITCH.y + PITCH.height);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(PITCH.x + PITCH.width / 2, GOAL_Y, 62, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = COLORS.line;
  ctx.beginPath();
  ctx.arc(PITCH.x + PITCH.width / 2, GOAL_Y, 3, 0, Math.PI * 2);
  ctx.fill();
  // Penalty boxes and arcs, both ends.
  for (const side of [0, 1]) {
    const x0 = side === 0 ? PITCH.x : PITCH.x + PITCH.width;
    const dir = side === 0 ? 1 : -1;
    ctx.strokeRect(Math.min(x0, x0 + dir * 110), PITCH.y + 96, 110, PITCH.height - 192);
    ctx.strokeRect(Math.min(x0, x0 + dir * 46), PITCH.y + 168, 46, PITCH.height - 336);
    ctx.beginPath();
    ctx.arc(x0 + dir * 110, GOAL_Y, 52, side === 0 ? -Math.PI / 3 : Math.PI - Math.PI / 3, side === 0 ? Math.PI / 3 : Math.PI + Math.PI / 3);
    ctx.stroke();
    // Penalty spot.
    ctx.beginPath();
    ctx.arc(x0 + dir * 78, GOAL_Y, 3, 0, Math.PI * 2);
    ctx.fill();
    // Corner arcs.
    for (const cy of [PITCH.y, PITCH.y + PITCH.height]) {
      ctx.beginPath();
      ctx.arc(x0, cy, 14, side === 0 ? 0 : Math.PI / 2, side === 0 ? Math.PI / 2 : Math.PI);
      ctx.stroke();
    }
  }
}

/** A goal: white posts and a net that sags back. */
function drawGoal(ctx, side) {
  const x0 = side === 0 ? PITCH.x : PITCH.x + PITCH.width;
  const dir = side === 0 ? -1 : 1;
  const depth = PITCH.goalDepth;
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 1;
  // Net: horizontal and vertical threads.
  for (let i = 1; i < 5; i += 1) {
    ctx.beginPath();
    ctx.moveTo(x0 + dir * ((depth * i) / 5), MOUTH_TOP);
    ctx.lineTo(x0 + dir * ((depth * i) / 5), MOUTH_BOTTOM);
    ctx.stroke();
  }
  for (let i = 1; i < 7; i += 1) {
    const y = MOUTH_TOP + ((MOUTH_BOTTOM - MOUTH_TOP) * i) / 7;
    ctx.beginPath();
    ctx.moveTo(x0, y);
    ctx.lineTo(x0 + dir * depth, y);
    ctx.stroke();
  }
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(x0, MOUTH_TOP);
  ctx.lineTo(x0, MOUTH_BOTTOM);
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(x0, MOUTH_TOP, 5, 0, Math.PI * 2);
  ctx.arc(x0, MOUTH_BOTTOM, 5, 0, Math.PI * 2);
  ctx.fill();
}

/** One player: shadow, shirt circle, trim ring, number, stamina arc when low. */
function drawPlayer(ctx, player, controlled, time) {
  const team = TEAMS[player.team];
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.beginPath();
  ctx.ellipse(player.x + 2, player.y + PLAYER.radius - 2, PLAYER.radius * 0.95, PLAYER.radius * 0.45, 0, 0, Math.PI * 2);
  ctx.fill();
  // Ring for the controlled player.
  if (controlled === player) {
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(player.x, player.y, PLAYER.radius + 5 + Math.sin(time * 6) * 1.2, 0, Math.PI * 2);
    ctx.stroke();
  }
  // Kick flash ring.
  if (player.kickFlash > 0) {
    ctx.strokeStyle = `rgba(255,255,255,${player.kickFlash * 2.4})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(player.x, player.y, PLAYER.radius + 8, 0, Math.PI * 2);
    ctx.stroke();
  }
  // Shirt.
  ctx.fillStyle = team.shirt;
  ctx.beginPath();
  ctx.arc(player.x, player.y, PLAYER.radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = team.trim;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(player.x, player.y, PLAYER.radius - 1.5, 0, Math.PI * 2);
  ctx.stroke();
  // Direction tick.
  ctx.strokeStyle = team.trim;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(player.x, player.y);
  ctx.lineTo(player.x + Math.cos(player.facing) * (PLAYER.radius + 3), player.y + Math.sin(player.facing) * (PLAYER.radius + 3));
  ctx.stroke();
  // Number.
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(player.number), player.x, player.y + 0.5);
  // Stamina arc when the controlled player is gassed.
  if (controlled === player && player.stamina < 45) {
    ctx.strokeStyle = player.stamina < 20 ? '#ff4747' : '#ffd166';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(player.x, player.y, PLAYER.radius + 9, -Math.PI / 2, -Math.PI / 2 + (player.stamina / 100) * Math.PI * 2);
    ctx.stroke();
  }
}

/** The ball: shadow on the grass, then the ball itself, higher when rising. */
function drawBall(ctx, ball) {
  const lift = ball.z || 0;
  const scale = 1 + lift / 60;
  // Shadow stays on the grass and shrinks as the ball rises.
  ctx.fillStyle = `rgba(0,0,0,${0.32 - lift * 0.008})`;
  ctx.beginPath();
  ctx.ellipse(ball.x + 2, ball.y + BALL.radius - 1, BALL.radius * (1.05 - lift * 0.01), BALL.radius * 0.5, 0, 0, Math.PI * 2);
  ctx.fill();
  const bx = ball.x;
  const by = ball.y - lift;
  ctx.fillStyle = '#f8fafc';
  ctx.beginPath();
  ctx.arc(bx, by, BALL.radius * scale, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#1f2937';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.arc(bx, by, BALL.radius * scale, 0, Math.PI * 2);
  ctx.stroke();
  // Pentagon dot and seam, so the ball reads at speed.
  ctx.fillStyle = '#1f2937';
  ctx.beginPath();
  ctx.arc(bx, by, BALL.radius * 0.32 * scale, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(31,41,55,0.55)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(bx, by - BALL.radius * scale);
  ctx.lineTo(bx, by - BALL.radius * 0.32 * scale);
  ctx.moveTo(bx - BALL.radius * 0.85 * scale, by + BALL.radius * 0.4 * scale);
  ctx.lineTo(bx - BALL.radius * 0.3 * scale, by + BALL.radius * 0.1 * scale);
  ctx.moveTo(bx + BALL.radius * 0.85 * scale, by + BALL.radius * 0.4 * scale);
  ctx.lineTo(bx + BALL.radius * 0.3 * scale, by + BALL.radius * 0.1 * scale);
  ctx.stroke();
}

/** Confetti and kick dust. */
function drawParticles(ctx, world) {
  for (const p of world.particles) {
    ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
    ctx.fillStyle = p.color;
    ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
  }
  ctx.globalAlpha = 1;
}

/** Shot-charge bar floating over the carrier while Space is held. */
function drawChargeBar(ctx, world) {
  if (!world.charging || !world.carrier) return;
  const p = world.carrier;
  const width = 44;
  const x = p.x - width / 2;
  const y = p.y - PLAYER.radius - 16;
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.fillRect(x - 1, y - 1, width + 2, 8);
  ctx.fillStyle = world.shotCharge > 0.75 ? '#ff4747' : '#ffd166';
  ctx.fillRect(x, y, width * world.shotCharge, 6);
}

/** Top strip: team names, score, clock, and the match title. */
function drawHud(ctx, world) {
  ctx.fillStyle = COLORS.hudBg;
  ctx.fillRect(0, 0, VIEW.width, VIEW.hudHeight);
  ctx.fillStyle = 'rgba(255,255,255,0.08)';
  ctx.fillRect(0, VIEW.hudHeight - 2, VIEW.width, 2);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  // Home side.
  ctx.fillStyle = TEAMS.home.shirt;
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.fillText('EMBER FC', 190, 26);
  ctx.fillStyle = TEAMS.away.shirt;
  ctx.fillText('AZURE FC', VIEW.width - 190, 26);
  // Score in the middle.
  ctx.fillStyle = COLORS.hudText;
  ctx.font = 'bold 30px system-ui, sans-serif';
  ctx.fillText(`${world.score.home}  -  ${world.score.away}`, VIEW.width / 2, 28);
  // Clock under the score.
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.fillStyle = world.clock <= 15 && world.screen !== SCREEN_FULLTIME ? '#ff6b6b' : '#c9d6cc';
  ctx.fillText(clockText(world), VIEW.width / 2, 54);
  // Small labels.
  ctx.font = '11px system-ui, sans-serif';
  ctx.fillStyle = '#8fa89a';
  ctx.textAlign = 'left';
  ctx.fillText('MIDNIGHT KICKOFF', 24, 26);
  ctx.textAlign = 'right';
  ctx.fillText(world.screen === SCREEN_FULLTIME ? 'FULL TIME' : '2:00 MATCH', VIEW.width - 24, 26);
  ctx.textAlign = 'center';
}

/** A big centre banner (GOAL!, KICK OFF, THROW-IN...). */
function drawBanner(ctx, world) {
  const banner = world.banner;
  if (!banner || banner.timer <= 0) return;
  const alpha = Math.min(1, banner.timer * 2);
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 54px system-ui, sans-serif';
  ctx.lineWidth = 8;
  ctx.strokeStyle = 'rgba(0,0,0,0.65)';
  ctx.strokeText(banner.text, VIEW.width / 2, VIEW.height / 2 - 10);
  ctx.fillStyle = banner.color;
  ctx.fillText(banner.text, VIEW.width / 2, VIEW.height / 2 - 10);
  if (banner.sub) {
    ctx.font = 'bold 18px system-ui, sans-serif';
    ctx.lineWidth = 5;
    ctx.strokeText(banner.sub, VIEW.width / 2, VIEW.height / 2 + 34);
    ctx.fillStyle = '#ffffff';
    ctx.fillText(banner.sub, VIEW.width / 2, VIEW.height / 2 + 34);
  }
  ctx.restore();
}

/** Title screen over the live demo match. */
function drawTitle(ctx, world) {
  ctx.fillStyle = 'rgba(6,12,8,0.72)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffd166';
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.fillText('M A K E . F U N   P R E S E N T S', VIEW.width / 2, 138);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 64px system-ui, sans-serif';
  ctx.fillText('MIDNIGHT', VIEW.width / 2, 196);
  ctx.fillStyle = '#ff5a3c';
  ctx.fillText('KICKOFF', VIEW.width / 2, 258);
  ctx.fillStyle = '#c9d6cc';
  ctx.font = '20px system-ui, sans-serif';
  ctx.fillText('Five-a-side under the floodlights. Two minutes. One winner.', VIEW.width / 2, 308);
  ctx.font = 'bold 17px system-ui, sans-serif';
  ctx.fillStyle = '#ffffff';
  ctx.fillText('EMBER FC  vs  AZURE FC', VIEW.width / 2, 352);
  ctx.font = '15px system-ui, sans-serif';
  ctx.fillStyle = '#9fb8a9';
  ctx.fillText('Move  WASD / Arrows      Sprint  Shift      Pass  X      Shoot  Space (hold to charge)', VIEW.width / 2, 402);
  ctx.fillText('Click the pitch to shoot at the cursor. Tackles happen on contact.', VIEW.width / 2, 426);
  ctx.fillStyle = '#ffd166';
  ctx.font = 'bold 19px system-ui, sans-serif';
  ctx.fillText('Press ENTER to kick off', VIEW.width / 2, 478);
}

/** Full-time screen over the frozen pitch. */
function drawFullTime(ctx, world) {
  ctx.fillStyle = 'rgba(6,12,8,0.78)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 52px system-ui, sans-serif';
  ctx.fillText('FULL TIME', VIEW.width / 2, 220);
  ctx.font = 'bold 34px system-ui, sans-serif';
  ctx.fillText(`Ember FC  ${world.score.home} — ${world.score.away}  Azure FC`, VIEW.width / 2, 282);
  ctx.fillStyle = '#ffd166';
  ctx.font = '20px system-ui, sans-serif';
  ctx.fillText(resultLine(world), VIEW.width / 2, 330);
  ctx.fillStyle = '#9fb8a9';
  ctx.font = '15px system-ui, sans-serif';
  ctx.fillText(`Shots ${world.stats.shots}   Passes ${world.stats.passes}`, VIEW.width / 2, 368);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 18px system-ui, sans-serif';
  ctx.fillText('Press R to play again', VIEW.width / 2, 420);
}

/** Paint one frame. `time` is seconds since load, for crowd waves. */
export function drawWorld(ctx, world, time) {
  // Night backdrop and floodlight glow.
  ctx.fillStyle = COLORS.night;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  const glow = ctx.createRadialGradient(VIEW.width / 2, PITCH.y + PITCH.height / 2, 80, VIEW.width / 2, PITCH.y + PITCH.height / 2, 620);
  glow.addColorStop(0, 'rgba(190,255,210,0.10)');
  glow.addColorStop(1, 'rgba(190,255,210,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);

  drawCrowd(ctx, world, time);
  drawPitch(ctx);
  drawGoal(ctx, 0);
  drawGoal(ctx, 1);

  // Players, sorted so lower ones draw over higher ones.
  const players = [...world.home, ...world.away].sort((a, b) => a.y - b.y);
  for (const p of players) drawPlayer(ctx, p, world.controlled, time);
  drawBall(ctx, world.ball);
  drawParticles(ctx, world);
  drawChargeBar(ctx, world);
  drawHud(ctx, world);

  if (world.screen === SCREEN_TITLE) drawTitle(ctx, world);
  else if (world.screen === SCREEN_FULLTIME) drawFullTime(ctx, world);
  else drawBanner(ctx, world);

  // Goal flash: a white blink on the frame a goal lands.
  if (world.goalFlash > 0) {
    ctx.fillStyle = `rgba(255,255,255,${world.goalFlash * 0.25})`;
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  }
}
