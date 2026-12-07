// config.js — all tunable constants for Tarkam Cup: pitch, teams, rules.
// One clear job: numbers and names. Nothing here draws or moves.
export const VIEW_W = 1280;
export const VIEW_H = 720;

export const HUD_H = 64;
export const PITCH = { x: 48, y: 100, w: 1184, h: 548 };
export const GOAL_H = 150; // goal-mouth height in px
export const GOAL_DEPTH = 26;

export const MATCH_SECONDS = 120; // 2-minute match
export const PLAYER_R = 15;
export const BALL_R = 9;

export const TEAMS = {
  home: {
    key: 'home',
    name: 'ELANG TARKAM',
    short: 'ELG',
    shirt: '#d92626',
    shorts: '#ffffff',
    socks: '#d92626',
    trim: '#ffffff',
    attackDir: 1, // attacks the right-hand goal
  },
  away: {
    key: 'away',
    name: 'KOMODO RIMBA',
    short: 'KMR',
    shirt: '#0d7a3d',
    shorts: '#101418',
    socks: '#0d7a3d',
    trim: '#ffe14d',
    attackDir: -1, // attacks the left-hand goal
  },
};

// Squad: role, home-formation anchor (0..1 across the pitch, 0 = own goal),
// lane (0..1 down the pitch), shirt number. Names differ per team (fictional).
export const SQUAD = [
  { role: 'GK', ax: 0.04, lane: 0.5, num: 1 },
  { role: 'DF', ax: 0.24, lane: 0.24, num: 2 },
  { role: 'DF', ax: 0.24, lane: 0.76, num: 4 },
  { role: 'MF', ax: 0.48, lane: 0.5, num: 8 },
  { role: 'FW', ax: 0.68, lane: 0.5, num: 10 },
];

export const NAMES = {
  home: ['Bimo', 'Agus', 'Rizky', 'Dedi', 'Joko'],
  away: ['Raka', 'Bara', 'Saka', 'Gilang', 'Fajar'],
};

export const SPEEDS = {
  walk: 205,
  sprint: 305,
  aiChase: 232,
  aiReturn: 178,
  gk: 265,
};

export const STAMINA = { max: 100, drain: 34, regen: 17 };
export const BALL = { friction: 0.985, maxSpeed: 940, passSpeed: 560, shootSpeed: 820 };
export const KICK_RANGE = 34;
export const SHOOT_ZONE = 0.62; // fraction of pitch length past which Space shoots
