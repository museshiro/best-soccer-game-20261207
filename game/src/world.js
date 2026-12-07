// world.js — the match itself: players, ball physics, AI, goals, kickoff.
// One clear job: simulate the game. Rendering lives in render.js.
import {
  PITCH, GOAL_H, GOAL_DEPTH, MATCH_SECONDS, PLAYER_R, BALL_R,
  TEAMS, SQUAD, NAMES, SPEEDS, STAMINA, BALL, KICK_RANGE, SHOOT_ZONE,
} from './config.js';

// Hold-to-charge: 0.9 s from empty to a full-power shot. A tap (< 0.2
// power) is a pass instead, so the old click-to-pass still works.
const CHARGE_SECONDS = 0.9;
const TAP_POWER = 0.2;
const SHOT_POPUP_SECONDS = 1.0;

export function goalCenterY() {
  return PITCH.y + PITCH.h / 2;
}

export function goalMouth() {
  const cy = goalCenterY();
  return { top: cy - GOAL_H / 2, bottom: cy + GOAL_H / 2 };
}

function makePlayer(team, spec, side, name) {
  return {
    team: team.key,
    role: spec.role,
    num: spec.num,
    name,
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    homeX: 0,
    homeY: 0,
    stamina: STAMINA.max,
    speed: spec.role === 'GK' ? SPEEDS.gk : SPEEDS.walk,
    face: team.attackDir,
    kickCooldown: 0,
    dive: 0,
  };
}

function placeSquad(state, teamKey) {
  const team = TEAMS[teamKey];
  const dir = team.attackDir;
  const players = SQUAD.map((spec, i) => {
    const p = makePlayer(team, spec, dir, NAMES[teamKey][i]);
    // ax runs from the team's own goal (0) toward the enemy goal (1).
    const fx = dir === 1 ? spec.ax : 1 - spec.ax;
    p.homeX = PITCH.x + fx * PITCH.w;
    p.homeY = PITCH.y + spec.lane * PITCH.h;
    p.x = p.homeX;
    p.y = p.homeY;
    return p;
  });
  return players;
}

export function createMatch(seed = 1) {
  const state = {
    seed,
    mode: 'title', // title | playing | goal | paused | fulltime
    score: { home: 0, away: 0 },
    clock: MATCH_SECONDS,
    elapsed: 0,
    players: [...placeSquad(null, 'home'), ...placeSquad(null, 'away')],
    ball: { x: 640, y: 374, z: 0, vz: 0, vx: 0, vy: 0, owner: null, lastTouch: 'home' },
    controlled: null,
    goalBanner: 0,
    goalScorer: null,
    shake: 0,
    particles: [],
    crowdExcite: 0,
    message: '',
    messageT: 0,
    lastEvent: '',
    stats: { shots: 0, passes: 0, goals: 0 },
    kickoffTeam: 'home',
    // Aim line + charged shot (set every frame by updateControlled).
    aimX: 640,
    aimY: 360,
    aimActive: false,
    shotPower: 0,
    charging: false,
    shotPopup: 0,
    shotLabel: '',
    shotPopupX: 640,
    shotPopupY: 300,
    shotMode: false, // true for the deterministic ?shot= screenshots
  };
  // Fix squad placement: placeSquad ignores the first arg; teams are right.
  state.players = [...placeSquad(state, 'home'), ...placeSquad(state, 'away')];
  state.controlled = state.players.find((p) => p.team === 'home' && p.role === 'FW');
  resetKickoff(state, 'home');
  return state;
}

export function resetKickoff(state, teamKey) {
  const team = TEAMS[teamKey];
  state.players.forEach((p) => {
    p.x = p.homeX;
    p.y = p.homeY;
    p.vx = 0;
    p.vy = 0;
    p.kickCooldown = 0;
  });
  // The kickoff taker stands over the ball at the centre spot.
  const taker = state.players.find(
    (p) => p.team === teamKey && p.role === 'FW',
  );
  const cx = PITCH.x + PITCH.w / 2;
  const cy = goalCenterY();
  state.ball.x = cx;
  state.ball.y = cy;
  state.ball.z = 0;
  state.ball.vx = 0;
  state.ball.vy = 0;
  state.ball.owner = taker;
  state.ball.lastTouch = teamKey;
  if (taker) {
    taker.x = cx - team.attackDir * 26;
    taker.y = cy;
  }
  state.kickoffTeam = teamKey;
  state.controlled = state.players.find((p) => p.team === 'home' && p.role === 'FW');
  state.shotPower = 0;
  state.charging = false;
  state.shotPopup = 0;
  state.aimActive = false;
}

function clampToPitch(p, margin = 14) {
  p.x = Math.max(PITCH.x + margin, Math.min(PITCH.x + PITCH.w - margin, p.x));
  p.y = Math.max(PITCH.y + margin, Math.min(PITCH.y + PITCH.h - margin, p.y));
}

function nearestToBall(players, ball) {
  let best = null;
  let bd = Infinity;
  for (const p of players) {
    const d = Math.hypot(p.x - ball.x, p.y - ball.y);
    if (d < bd) {
      bd = d;
      best = p;
    }
  }
  return best;
}

export function ballOwner(state) {
  return state.ball.owner;
}

// Pass to the teammate best placed ahead of the passer, in the direction
// of (tx, ty) when given, else in the passer's facing direction.
export function passBall(state, passer, tx = null, ty = null) {
  const mates = state.players.filter(
    (p) => p.team === passer.team && p !== passer && p.role !== 'GK',
  );
  if (!mates.length) return false;
  let dirX = passer.face;
  let dirY = 0;
  if (tx !== null) {
    const dx = tx - passer.x;
    const dy = ty - passer.y;
    const len = Math.hypot(dx, dy) || 1;
    dirX = dx / len;
    dirY = dy / len;
  }
  let best = null;
  let bestScore = -Infinity;
  for (const m of mates) {
    const dx = m.x - passer.x;
    const dy = m.y - passer.y;
    const dist = Math.hypot(dx, dy) || 1;
    const align = (dx * dirX + dy * dirY) / dist;
    const forward = m.x * TEAMS[passer.team].attackDir;
    const score = align * 2.2 - dist / 480 + forward / 1400;
    if (score > bestScore) {
      bestScore = score;
      best = m;
    }
  }
  if (!best) return false;
  const dx = best.x - passer.x;
  const dy = best.y - passer.y;
  const dist = Math.hypot(dx, dy) || 1;
  const speed = Math.min(BALL.passSpeed, 380 + dist * 0.55);
  state.ball.vx = (dx / dist) * speed;
  state.ball.vy = (dy / dist) * speed;
  state.ball.z = 0;
  state.ball.vz = 0;
  state.ball.owner = null;
  state.ball.lastTouch = passer.team;
  state.stats.passes += 1;
  return true;
}

export function shootBall(state, shooter, tx, ty, power = 1) {
  const dx = tx - shooter.x;
  const dy = ty - shooter.y;
  const dist = Math.hypot(dx, dy) || 1;
  const speed = BALL.shootSpeed * (0.75 + 0.25 * power);
  state.ball.vx = (dx / dist) * speed;
  state.ball.vy = (dy / dist) * speed;
  state.ball.z = 6;
  state.ball.vz = 170 * power;
  state.ball.owner = null;
  state.ball.lastTouch = shooter.team;
  state.stats.shots += 1;
}

function aimAtGoal(state, shooter) {
  const team = TEAMS[shooter.team];
  const gx = team.attackDir === 1 ? PITCH.x + PITCH.w + GOAL_DEPTH : PITCH.x - GOAL_DEPTH;
  const mouth = goalMouth();
  // Aim at the far corner from the shooter for a harder save.
  const gy = shooter.y < goalCenterY() ? mouth.bottom - 18 : mouth.top + 18;
  return { x: gx, y: gy };
}

// The controlled player acts: Space = smart pass / shoot, click = aim.
export function playerAction(state, player, mode, tx = null, ty = null) {
  if (!player || player.kickCooldown > 0) return;
  if (state.ball.owner !== player) return;
  player.kickCooldown = 0.32;
  const team = TEAMS[player.team];
  if (mode === 'click' && tx !== null) {
    // Click toward the enemy goal = shoot; click elsewhere = pass that way.
    const towardGoal = (tx - player.x) * team.attackDir > 60;
    const inRange = Math.abs(tx - (team.attackDir === 1 ? PITCH.x + PITCH.w : PITCH.x)) < 260;
    if (towardGoal && inRange) {
      const aim = aimAtGoal(state, player);
      shootBall(state, player, aim.x, aim.y, 1);
    } else {
      passBall(state, player, tx, ty);
    }
    return;
  }
  // Space: shoot when deep in the attacking third, else pass forward.
  const progress = team.attackDir === 1
    ? (player.x - PITCH.x) / PITCH.w
    : (PITCH.x + PITCH.w - player.x) / PITCH.w;
  if (progress > SHOOT_ZONE) {
    const aim = aimAtGoal(state, player);
    shootBall(state, player, aim.x, aim.y, 1);
  } else {
    passBall(state, player);
  }
}

function moveToward(p, tx, ty, speed, dt) {
  const dx = tx - p.x;
  const dy = ty - p.y;
  const d = Math.hypot(dx, dy);
  if (d < 4) {
    p.vx = 0;
    p.vy = 0;
    return;
  }
  p.vx = (dx / d) * speed;
  p.vy = (dy / d) * speed;
  p.x += p.vx * dt;
  p.y += p.vy * dt;
  p.face = Math.abs(dx) > 8 ? Math.sign(dx) : p.face;
}

function updateAI(state, dt) {
  const ball = state.ball;
  const bx = ball.x;
  const by = ball.y;
  for (const p of state.players) {
    if (p === state.controlled) continue;
    if (p.kickCooldown > 0) p.kickCooldown -= dt;
    const team = TEAMS[p.team];
    const isGk = p.role === 'GK';
    // Goalkeeper: hold the line, track the ball, rush a close shot.
    if (isGk) {
      const lineX = team.attackDir === 1
        ? PITCH.x + 34
        : PITCH.x + PITCH.w - 34;
      const shotComing =
        ball.owner === null && Math.hypot(ball.vx, ball.vy) > 420 &&
        Math.sign(ball.vx) === -team.attackDir;
      if (shotComing) {
        moveToward(p, bx, by, SPEEDS.gk * 1.25, dt);
      } else {
        const tx = lineX;
        const ty = goalCenterY() + (by - goalCenterY()) * 0.42;
        moveToward(p, tx, ty, SPEEDS.gk, dt);
      }
      continue;
    }
    const ownBall = ball.owner && ball.owner.team === p.team;
    const distBall = Math.hypot(p.x - bx, p.y - by);
    if (!ball.owner) {
      // Loose ball: nearest two of each team chase it.
      const mates = state.players.filter((q) => q.team === p.team && q.role !== 'GK');
      const sorted = [...mates].sort(
        (a, b) => Math.hypot(a.x - bx, a.y - by) - Math.hypot(b.x - bx, b.y - by),
      );
      if (sorted[0] === p || sorted[1] === p) {
        moveToward(p, bx, by, SPEEDS.aiChase, dt);
        continue;
      }
    } else if (ball.owner.team !== p.team && distBall < 260) {
      // Press the ball carrier.
      moveToward(p, bx, by, SPEEDS.aiChase, dt);
      continue;
    } else if (ownBall) {
      // Support run: push up the pitch ahead of the carrier.
      const tx = p.homeX + team.attackDir * 90 + (bx - p.homeX) * 0.25;
      const ty = p.homeY + (by - p.homeY) * 0.3;
      moveToward(p, tx, ty, SPEEDS.aiReturn, dt);
      continue;
    }
    // Hold formation, shifted toward the ball.
    const tx = p.homeX + (bx - (PITCH.x + PITCH.w / 2)) * 0.22;
    const ty = p.homeY + (by - goalCenterY()) * 0.18;
    moveToward(p, tx, ty, SPEEDS.aiReturn, dt);
  }
  // AI ball carrier: dribble toward goal, shoot when close, pass if pressed.
  const owner = ball.owner;
  if (owner && owner.team === 'away') {
    const team = TEAMS.away;
    const gx = PITCH.x;
    const distGoal = Math.abs(owner.x - gx);
    const progress = (PITCH.x + PITCH.w - owner.x) / PITCH.w;
    const nearestFoe = Math.min(
      ...state.players
        .filter((p) => p.team === 'home')
        .map((p) => Math.hypot(p.x - owner.x, p.y - owner.y)),
    );
    if (progress > SHOOT_ZONE && distGoal < 330) {
      const aim = aimAtGoal(state, owner);
      shootBall(state, owner, aim.x, aim.y, 0.95);
    } else if (nearestFoe < 46 && owner.kickCooldown <= 0) {
      owner.kickCooldown = 0.32;
      passBall(state, owner);
    } else {
      moveToward(owner, gx, goalCenterY() + (owner.y - goalCenterY()) * 0.4, SPEEDS.aiChase * 0.92, dt);
    }
  }
}

function updateBall(state, dt, audio) {
  const ball = state.ball;
  if (ball.owner) {
    const o = ball.owner;
    ball.x = o.x + o.face * 20;
    ball.y = o.y + 14;
    ball.z = 0;
    return;
  }
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  ball.z += ball.vz * dt;
  if (ball.z > 0) ball.vz -= 520 * dt;
  if (ball.z <= 0) {
    ball.z = 0;
    ball.vz = 0;
  }
  ball.vx *= Math.pow(BALL.friction, dt * 60);
  ball.vy *= Math.pow(BALL.friction, dt * 60);
  if (Math.hypot(ball.vx, ball.vy) < 12) {
    ball.vx = 0;
    ball.vy = 0;
  }
  // Arcade walls: the ball bounces off the touchlines, never leaves play.
  const mouth = goalMouth();
  const inMouth = ball.y > mouth.top && ball.y < mouth.bottom;
  if (ball.x < PITCH.x + BALL_R && !inMouth) {
    ball.x = PITCH.x + BALL_R;
    ball.vx = Math.abs(ball.vx) * 0.6;
    if (audio && Math.abs(ball.vx) > 60) audio.bounce();
  }
  if (ball.x > PITCH.x + PITCH.w - BALL_R && !inMouth) {
    ball.x = PITCH.x + PITCH.w - BALL_R;
    ball.vx = -Math.abs(ball.vx) * 0.6;
    if (audio && Math.abs(ball.vx) > 60) audio.bounce();
  }
  if (ball.y < PITCH.y + BALL_R) {
    ball.y = PITCH.y + BALL_R;
    ball.vy = Math.abs(ball.vy) * 0.6;
  }
  if (ball.y > PITCH.y + PITCH.h - BALL_R) {
    ball.y = PITCH.y + PITCH.h - BALL_R;
    ball.vy = -Math.abs(ball.vy) * 0.6;
  }
  // Goal! Ball crossed the line inside the mouth.
  if (inMouth && ball.x < PITCH.x - 4) {
    onGoal(state, 'away', audio);
  } else if (inMouth && ball.x > PITCH.x + PITCH.w + 4) {
    onGoal(state, 'home', audio);
  }
}

function onGoal(state, teamKey, audio) {
  state.score[teamKey] += 1;
  state.stats.goals += 1;
  state.mode = 'goal';
  state.goalBanner = 2.6;
  state.goalScorer = teamKey;
  state.shake = 14;
  state.crowdExcite = 1;
  state.lastEvent = `GOAL! ${TEAMS[teamKey].name} ${state.score.home} - ${state.score.away}`;
  state.ball.vx = 0;
  state.ball.vy = 0;
  spawnConfetti(state, teamKey);
  if (audio) {
    audio.goalCheer();
    audio.whistle(false);
  }
}

function spawnConfetti(state, teamKey) {
  const gx = teamKey === 'home' ? PITCH.x + PITCH.w : PITCH.x;
  const cy = goalCenterY();
  const colors = ['#ffd23e', '#ffffff', TEAMS[teamKey].shirt, '#37e08a', '#ff7a1a'];
  for (let i = 0; i < 90; i++) {
    const a = Math.random() * Math.PI * 2;
    const sp = 90 + Math.random() * 320;
    state.particles.push({
      x: gx,
      y: cy,
      vx: Math.cos(a) * sp,
      vy: Math.sin(a) * sp - 120,
      life: 0.9 + Math.random() * 0.9,
      max: 1.8,
      color: colors[i % colors.length],
      size: 3 + Math.random() * 5,
    });
  }
}

// Short white/gold burst at the shooter's feet when a charged shot is hit.
function spawnShotBurst(state, x, y, power) {
  const n = Math.round(14 + power * 18);
  const colors = ['#ffffff', '#ffd23e', '#ff9d2e'];
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2;
    const sp = 120 + Math.random() * 320 * (0.5 + power);
    state.particles.push({
      x,
      y,
      vx: Math.cos(a) * sp,
      vy: Math.sin(a) * sp - 60,
      life: 0.35 + Math.random() * 0.35,
      max: 0.7,
      color: colors[i % colors.length],
      size: 2 + Math.random() * 3,
    });
  }
}

function updateParticles(state, dt) {
  for (const pt of state.particles) {
    pt.x += pt.vx * dt;
    pt.y += pt.vy * dt;
    pt.vy += 300 * dt;
    pt.life -= dt;
  }
  state.particles = state.particles.filter((pt) => pt.life > 0);
}

function tryTakeBall(state) {
  const ball = state.ball;
  if (ball.owner) return;
  if (Math.hypot(ball.vx, ball.vy) > 620) return; // too hot to trap
  let best = null;
  let bd = Infinity;
  for (const p of state.players) {
    const d = Math.hypot(p.x - ball.x, p.y - ball.y);
    if (d < bd) {
      bd = d;
      best = p;
    }
  }
  if (best && bd < KICK_RANGE) {
    ball.owner = best;
    ball.lastTouch = best.team;
    ball.vx = 0;
    ball.vy = 0;
    // Switch control to the nearest home outfield player when we win it.
    if (best.team === 'home' && best.role !== 'GK') {
      state.controlled = best;
    }
  }
}

function updateControlled(state, input, dt, audio) {
  const p = state.controlled;
  if (!p) return;
  if (p.kickCooldown > 0) p.kickCooldown -= dt;
  const mv = input.moveVector();
  const sprinting = input.sprinting() && (mv.x !== 0 || mv.y !== 0) && p.stamina > 1;
  const speed = sprinting ? SPEEDS.sprint : SPEEDS.walk;
  if (sprinting) p.stamina = Math.max(0, p.stamina - STAMINA.drain * dt);
  else p.stamina = Math.min(STAMINA.max, p.stamina + STAMINA.regen * dt);
  p.x += mv.x * speed * dt;
  p.y += mv.y * speed * dt;
  if (mv.x !== 0) p.face = Math.sign(mv.x);
  p.vx = mv.x * speed;
  p.vy = mv.y * speed;
  clampToPitch(p);
  // Auto-switch control to the home player closest to a loose ball.
  if (!state.ball.owner) {
    const home = state.players.filter((q) => q.team === 'home' && q.role !== 'GK');
    const near = nearestToBall(home, state.ball);
    if (near && Math.hypot(near.x - state.ball.x, near.y - state.ball.y) < 130) {
      state.controlled = near;
    }
  }
  if (input.consumeKey(' ') || input.consumeKey('Spacebar')) {
    playerAction(state, p, 'space');
    if (audio && state.ball.owner !== p) audio.kick(1);
  }
  // Aim line target: the cursor once it has moved, else facing direction.
  const hasBall = state.ball.owner === p;
  if (hasBall && p.kickCooldown <= 0) {
    state.aimActive = true;
    if (input.mouseMoved()) {
      state.aimX = input.mouse.x;
      state.aimY = input.mouse.y;
    } else {
      state.aimX = p.x + p.face * 220;
      state.aimY = p.y;
    }
  } else {
    state.aimActive = false;
  }
  // Hold the mouse to charge a shot; release to fire at the aim line.
  // A quick tap stays a pass toward the cursor (the old click behaviour).
  // consumeClick is drained here so a play-time click never leaks into
  // the title / full-time "click to start" handler as a stale click.
  input.consumeClick();
  if (hasBall && input.mouse.down && p.kickCooldown <= 0) {
    state.charging = true;
    state.shotPower = Math.min(1, state.shotPower + dt / CHARGE_SECONDS);
  } else {
    const released = input.consumeRelease();
    if (state.charging) {
      state.charging = false;
      const power = state.shotPower;
      state.shotPower = 0;
      if (released && hasBall && p.kickCooldown <= 0) {
        if (power >= TAP_POWER) {
          p.kickCooldown = 0.32;
          shootBall(state, p, state.aimX, state.aimY, power);
          state.shotLabel = power >= 0.75 ? 'TENDANGAN KERAS!' : 'SHOT!';
          state.shotPopup = SHOT_POPUP_SECONDS;
          state.shotPopupX = p.x;
          state.shotPopupY = p.y - 64;
          spawnShotBurst(state, p.x, p.y, power);
          if (audio) audio.kick(0.6 + power * 0.6);
        } else {
          playerAction(state, p, 'click', input.mouse.x, input.mouse.y);
          if (audio && state.ball.owner !== p) audio.kick(1);
        }
      }
    } else {
      state.shotPower = 0;
    }
  }
}

export function updateMatch(state, input, dt, audio) {
  if (state.mode === 'goal') {
    state.goalBanner -= dt;
    updateParticles(state, dt);
    updateBall(state, dt, null);
    if (state.shake > 0) state.shake = Math.max(0, state.shake - dt * 22);
    if (state.goalBanner <= 0) {
      state.mode = 'playing';
      resetKickoff(state, state.goalScorer === 'home' ? 'away' : 'home');
    }
    return;
  }
  if (state.mode !== 'playing') return;
  state.elapsed += dt;
  state.clock = Math.max(0, MATCH_SECONDS - state.elapsed);
  if (state.crowdExcite > 0) state.crowdExcite = Math.max(0, state.crowdExcite - dt * 0.4);
  if (state.shake > 0) state.shake = Math.max(0, state.shake - dt * 22);
  if (state.messageT > 0) state.messageT -= dt;
  if (state.shotPopup > 0) state.shotPopup = Math.max(0, state.shotPopup - dt);
  updateControlled(state, input, dt, audio);
  updateAI(state, dt);
  for (const p of state.players) {
    if (p !== state.controlled) clampToPitch(p);
    if (p.kickCooldown > 0 && p !== state.controlled) p.kickCooldown -= dt;
  }
  updateBall(state, dt, audio);
  tryTakeBall(state);
  updateParticles(state, dt);
  if (state.clock <= 0) {
    state.mode = 'fulltime';
    state.ball.vx = 0;
    state.ball.vy = 0;
    if (audio) audio.whistle(true);
  }
}

export function formatClock(seconds) {
  const s = Math.max(0, Math.ceil(seconds));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
}

export function matchResult(state) {
  if (state.score.home > state.score.away) return 'ELANG TARKAM MENANG!';
  if (state.score.away > state.score.home) return 'KOMODO RIMBA MENANG!';
  return 'HASIL IMBANG!';
}
