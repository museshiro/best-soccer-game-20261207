// shots.js — deterministic staged scenes for ?shot=start|play|end&seed=N.
// One clear job: pose the match so each screenshot reads at a glance.
import { PITCH, GOAL_H } from './config.js';
import { resetKickoff, goalCenterY, goalMouth } from './world.js';
import { mulberry32 } from './random.js';

function jitter(rng, n) {
  return (rng() - 0.5) * n;
}

export function applyShot(state, shot, seed) {
  const rng = mulberry32(seed * 2654435761 + 7);
  const cy = goalCenterY();
  const mouth = goalMouth();
  if (shot === 'start') {
    state.mode = 'title';
    resetKickoff(state, 'home');
    return;
  }
  if (shot === 'play') {
    state.mode = 'playing';
    state.score = { home: 1, away: 0 };
    state.elapsed = 37;
    state.clock = 83;
    // Build-up near the Komodo goal: Joko (No. 10) has the ball on the edge
    // of the box, a defender closing in, the keeper set, a winger free.
    const home = state.players.filter((p) => p.team === 'home');
    const away = state.players.filter((p) => p.team === 'away');
    const joko = home.find((p) => p.role === 'FW');
    const dedi = home.find((p) => p.role === 'MF');
    const agus = home.find((p) => p.num === 2);
    const rizky = home.find((p) => p.num === 4);
    const gkHome = home.find((p) => p.role === 'GK');
    const gkAway = away.find((p) => p.role === 'GK');
    const df1 = away.find((p) => p.num === 2);
    const df2 = away.find((p) => p.num === 4);
    const mfAway = away.find((p) => p.role === 'MF');
    const fwAway = away.find((p) => p.role === 'FW');
    joko.x = PITCH.x + PITCH.w - 300 + jitter(rng, 20);
    joko.y = cy - 60 + jitter(rng, 24);
    joko.face = 1;
    state.ball.owner = joko;
    state.ball.x = joko.x + 20;
    state.ball.y = joko.y + 14;
    state.controlled = joko;
    dedi.x = PITCH.x + PITCH.w - 470;
    dedi.y = cy + 130;
    agus.x = PITCH.x + PITCH.w * 0.55;
    agus.y = PITCH.y + 120;
    rizky.x = PITCH.x + PITCH.w * 0.5;
    rizky.y = PITCH.y + PITCH.h - 110;
    gkHome.x = PITCH.x + 40;
    gkHome.y = cy;
    gkAway.x = PITCH.x + PITCH.w - 34;
    gkAway.y = cy - 26;
    df1.x = joko.x + 52;
    df1.y = joko.y - 46;
    df2.x = joko.x + 96;
    df2.y = joko.y + 78;
    mfAway.x = PITCH.x + PITCH.w - 560;
    mfAway.y = cy - 150;
    fwAway.x = PITCH.x + PITCH.w * 0.42;
    fwAway.y = cy + 60;
    state.lastEvent = 'Joko menusuk ke kotak penalti…';
    return;
  }
  if (shot === 'end') {
    state.mode = 'fulltime';
    state.score = { home: 2, away: 1 };
    state.clock = 0;
    state.elapsed = 120;
    state.stats = { shots: 9, passes: 21, goals: 3 };
    resetKickoff(state, 'home');
    // Celebrating cluster near the centre circle for the backdrop.
    const home = state.players.filter((p) => p.team === 'home');
    home.forEach((p, i) => {
      p.x = PITCH.x + PITCH.w / 2 - 90 + i * 46 + jitter(rng, 10);
      p.y = cy - 40 + (i % 2) * 80 + jitter(rng, 10);
    });
    const away = state.players.filter((p) => p.team === 'away');
    away.forEach((p, i) => {
      p.x = PITCH.x + PITCH.w / 2 + 130 + i * 40;
      p.y = cy - 90 + i * 55;
    });
    return;
  }
}
