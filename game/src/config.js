// Midnight Kickoff — config.js
// Every tuning number for the game lives here, so the rest of the code
// reads like rules instead of magic numbers.

export const VIEW = {
  width: 960,
  height: 640,
  hudHeight: 64,
};

// The pitch sits below the HUD strip. Goals sit on the left/right edges.
export const PITCH = {
  x: 24,
  y: VIEW.hudHeight + 16,
  width: 912,
  height: 528,
  goalMouth: 132, // height of the goal opening, centred vertically
  goalDepth: 26, // how far the net sticks out past the goal line
};

export const MATCH = {
  lengthSeconds: 120, // a 2-minute match
  goalPauseSeconds: 2.4, // banner + confetti time after a goal
  deadBallSeconds: 1.0, // pause for throw-ins and goal kicks
  kickoffSeconds: 0.9, // "KICK OFF" banner before play resumes
};

export const BALL = {
  radius: 7,
  friction: 0.55, // exponential damp per second while rolling
  stopSpeed: 6, // below this the ball is treated as stopped
  maxSpeed: 940,
  dribbleOffset: 15, // ball sits this far ahead of its carrier
  controlRadius: 20, // carrier keeps the ball inside this range
};

export const PLAYER = {
  radius: 11,
  walkSpeed: 195,
  sprintSpeed: 265,
  accel: 1500, // how fast a player reaches top speed
  tackleCooldown: 0.9, // seconds between steal attempts on contact
  tackleWindow: 0.5, // how long contact must last to win the ball
  staminaMax: 100,
  staminaDrain: 30, // per second while sprinting
  staminaRegen: 20, // per second while not sprinting
  staminaFloor: 0.55, // slowest a gassed player still moves (fraction)
};

export const SHOOT = {
  chargeSeconds: 0.6, // hold Space this long for a full-power shot
  minSpeed: 460,
  maxSpeed: 920,
  riseSeconds: 0.45, // a hard shot stays "in the air" this long
};

export const PASS = {
  speed: 500,
  leadSeconds: 0.35, // pass leads the receiver by this much of their motion
  trapRadius: 30, // receiver traps a pass inside this range
};

export const TEAMS = {
  home: {
    key: 'home',
    name: 'EMBER FC',
    short: 'EMB',
    shirt: '#ff5a3c',
    trim: '#ffd166',
    shorts: '#7a1f0d',
  },
  away: {
    key: 'away',
    name: 'AZURE FC',
    short: 'AZU',
    shirt: '#2f7bff',
    trim: '#9fd8ff',
    shorts: '#0d2a6b',
  },
};

// 5v5 formation anchors, as fractions of the pitch (x from own goal).
// Keeper, two defenders, two forwards.
export const FORMATION = [
  { role: 'gk', x: 0.05, y: 0.5 },
  { role: 'df', x: 0.3, y: 0.25 },
  { role: 'df', x: 0.3, y: 0.75 },
  { role: 'fw', x: 0.62, y: 0.3 },
  { role: 'fw', x: 0.62, y: 0.7 },
];

export const COLORS = {
  pitchA: '#2e9e4f',
  pitchB: '#2a9148',
  line: 'rgba(255,255,255,0.85)',
  hudBg: '#0d1b12',
  hudText: '#f5f7f2',
  stand: '#14261a',
  night: '#0a0f0c',
};
