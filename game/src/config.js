// Harbour Cup — shared constants: pitch, teams, formations and tuning.
// One job: every number the rest of the game agrees on lives here.

export const CANVAS_W = 960;
export const CANVAS_H = 640;

// The pitch sits between two crowd strips; the scoreboard bar is on top.
export const PITCH = { x0: 48, y0: 64, x1: 912, y1: 576 };
export const PITCH_CX = (PITCH.x0 + PITCH.x1) / 2;
export const PITCH_CY = (PITCH.y0 + PITCH.y1) / 2;

// Goal mouths on the left and right lines; the net box sticks out past each line.
export const GOAL_HALF = 75;
export const GOAL_DEPTH = 26;
export const GOAL_TOP = PITCH_CY - GOAL_HALF;
export const GOAL_BOTTOM = PITCH_CY + GOAL_HALF;
// A shot must be below this height to count: higher balls sail over the bar.
export const CROSSBAR_Z = 16;

export const MATCH_SECONDS = 180;
export const GOAL_CELEBRATION_SECONDS = 2.6;
export const COUNTDOWN_SECONDS = 3;

export const PLAYER_R = 13;
export const BALL_R = 7;

export const SPEEDS = {
  run: 172, // base outfield speed, px per second
  sprint: 242, // Shift: faster, drains stamina
  keeper: 188, // keepers get a speed edge covering the mouth
  dribble: 0.82, // ball carriers move a little slower
  ai: 158, // AI outfield cruise speed
};

export const STAMINA = {
  max: 100,
  drainPerSecond: 32,
  regenPerSecond: 15,
  sprintFloor: 15, // below this, sprint is locked out
  sprintRestore: 32, // sprint unlocks again above this
};

export const SHOOT = {
  aiRange: 230, // AI only shoots inside this distance to goal
  aiChancePerTick: 0.014, // per frame while in range: keeps goals rare, not absent
  humanPower: 620,
  aiPower: 560,
  lift: 190, // shots rise off the turf and fall back under gravity
};

export const PASS = {
  speed: 390,
  throughSpeed: 430,
};

export const BALL = {
  friction: 0.62, // exponential damping per second on the turf
  bounceKeep: 0.55, // velocity kept when the ball bounces off a wall
  gravity: 980, // px/s^2 pulling a lifted ball back to the turf
  groundBounce: 0.52,
  trapRadius: 19, // a slow ball this close to a player is trapped
  trapMaxSpeed: 540,
  parryMinSpeed: 400, // only fast balls get parried
  parryRadius: 26,
  keeperParryRadius: 30,
};

export const TEAMS = {
  home: {
    key: 'home',
    name: 'Amber Foxes',
    short: 'FOX',
    shirt: '#f59e0b',
    trim: '#92400e',
    shorts: '#451a03',
    attackX: PITCH.x1, // home attacks right
    goalX: PITCH.x0,
  },
  away: {
    key: 'away',
    name: 'Teal Sharks',
    short: 'SHK',
    shirt: '#14b8a6',
    trim: '#0f766e',
    shorts: '#042f2e',
    attackX: PITCH.x0, // away attacks left
    goalX: PITCH.x1,
  },
};

// 5-a-side shapes: goalkeeper, two defenders, midfielder, forward.
// Kickoff spots put the forward beside the centre spot.
export const FORMATIONS = {
  home: [
    { role: 'GK', x: 96, y: PITCH_CY },
    { role: 'DF', x: 258, y: 196 },
    { role: 'DF', x: 258, y: 444 },
    { role: 'MF', x: 436, y: PITCH_CY },
    { role: 'FW', x: 612, y: PITCH_CY },
  ],
  away: [
    { role: 'GK', x: 864, y: PITCH_CY },
    { role: 'DF', x: 702, y: 196 },
    { role: 'DF', x: 702, y: 444 },
    { role: 'MF', x: 524, y: PITCH_CY },
    { role: 'FW', x: 348, y: PITCH_CY },
  ],
};

export const KICKOFF_SPOTS = {
  home: { x: PITCH_CX - 26, y: PITCH_CY },
  away: { x: PITCH_CX + 26, y: PITCH_CY },
};

// Deterministic random source for the ?shot= scenes and the attract mode.
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

export function dist(ax, ay, bx, by) {
  return Math.hypot(bx - ax, by - ay);
}

export function angleTo(ax, ay, bx, by) {
  return Math.atan2(by - ay, bx - ax);
}
