// render.js — everything the eye sees: pitch, crowd, players, ball, HUD,
// title / pause / goal / full-time screens. One clear job: draw the state.
import { VIEW_W, VIEW_H, PITCH, GOAL_H, GOAL_DEPTH, HUD_H, TEAMS, PLAYER_R, BALL_R } from './config.js';
import { formatClock, matchResult, goalCenterY, goalMouth } from './world.js';
import { mulberry32 } from './random.js';

// Deterministic crowd: same dots every frame, seeded once per match.
let crowdDots = null;
function buildCrowd(seed) {
  const rng = mulberry32(seed * 7919 + 13);
  const palette = ['#e8e8e8', '#ffd23e', '#ff5a5a', '#5ab8ff', '#37e08a', '#ff9d2e', '#c77dff', '#222831', '#ff8fb3', '#7ef0e0', '#ffe9a8', '#8aff5a'];
  const dots = [];
  for (let row = 0; row < 2; row++) {
    for (let i = 0; i < 300; i++) {
      dots.push({
        x: 20 + rng() * (VIEW_W - 40),
        y: row === 0 ? 70 + rng() * 20 : 658 + rng() * 24,
        c: palette[Math.floor(rng() * palette.length)],
        r: 2.2 + rng() * 2.4,
        ph: rng() * Math.PI * 2,
        arm: rng() < 0.22, // this fan throws both arms up when the crowd erupts
        sway: 0.6 + rng() * 1.4,
      });
    }
  }
  return dots;
}

function drawPitch(ctx, time) {
  // Surround: dark green apron, then the striped pitch.
  ctx.fillStyle = '#0b5d2e';
  ctx.fillRect(0, HUD_H, VIEW_W, VIEW_H - HUD_H);
  const stripes = 10;
  for (let i = 0; i < stripes; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#2f9e4f' : '#2a8f47';
    ctx.fillRect(PITCH.x + (i * PITCH.w) / stripes, PITCH.y, PITCH.w / stripes, PITCH.h);
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.92)';
  ctx.lineWidth = 3;
  ctx.strokeRect(PITCH.x, PITCH.y, PITCH.w, PITCH.h);
  // Halfway line + centre circle + spot.
  ctx.beginPath();
  ctx.moveTo(PITCH.x + PITCH.w / 2, PITCH.y);
  ctx.lineTo(PITCH.x + PITCH.w / 2, PITCH.y + PITCH.h);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(PITCH.x + PITCH.w / 2, PITCH.y + PITCH.h / 2, 78, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(PITCH.x + PITCH.w / 2, PITCH.y + PITCH.h / 2, 5, 0, Math.PI * 2);
  ctx.fill();
  // Penalty boxes + six-yard boxes + penalty spots + arcs.
  for (const dir of [1, -1]) {
    const bx = dir === 1 ? PITCH.x : PITCH.x + PITCH.w;
    const boxW = 150;
    const boxH = 330;
    const sx = dir === 1 ? bx : bx - boxW;
    ctx.strokeRect(sx, PITCH.y + PITCH.h / 2 - boxH / 2, boxW, boxH);
    const sixW = 62;
    const sixH = 200;
    const gx = dir === 1 ? bx : bx - sixW;
    ctx.strokeRect(gx, PITCH.y + PITCH.h / 2 - sixH / 2, sixW, sixH);
    const spotX = dir === 1 ? bx + 108 : bx - 108;
    ctx.beginPath();
    ctx.arc(spotX, PITCH.y + PITCH.h / 2, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(spotX, PITCH.y + PITCH.h / 2, 62, dir === 1 ? -0.9 : Math.PI - 0.9, dir === 1 ? 0.9 : Math.PI + 0.9);
    ctx.stroke();
  }
  // Corner arcs.
  for (const [cx, cy, a0] of [
    [PITCH.x, PITCH.y, 0],
    [PITCH.x + PITCH.w, PITCH.y, Math.PI / 2],
    [PITCH.x + PITCH.w, PITCH.y + PITCH.h, Math.PI],
    [PITCH.x, PITCH.y + PITCH.h, -Math.PI / 2],
  ]) {
    ctx.beginPath();
    ctx.arc(cx, cy, 18, a0, a0 + Math.PI / 2);
    ctx.stroke();
  }
  // Subtle mowing shimmer so the grass feels alive.
  const shimmer = 0.03 + 0.015 * Math.sin(time * 0.7);
  ctx.fillStyle = `rgba(255,255,255,${shimmer})`;
  ctx.fillRect(PITCH.x, PITCH.y, PITCH.w, 26);
}

function drawGoals(ctx) {
  const mouth = goalMouth();
  const cy = goalCenterY();
  for (const dir of [1, -1]) {
    const gx = dir === 1 ? PITCH.x : PITCH.x + PITCH.w;
    const nx = dir === 1 ? gx + GOAL_DEPTH : gx - GOAL_DEPTH;
    // Net: translucent white with a mesh.
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.fillRect(Math.min(gx, nx), mouth.top, GOAL_DEPTH, GOAL_H);
    ctx.strokeStyle = 'rgba(255,255,255,0.55)';
    ctx.lineWidth = 1;
    for (let i = 1; i < 5; i++) {
      const y = mouth.top + (i * GOAL_H) / 5;
      ctx.beginPath();
      ctx.moveTo(Math.min(gx, nx), y);
      ctx.lineTo(Math.max(gx, nx), y);
      ctx.stroke();
    }
    for (let i = 1; i < 3; i++) {
      const x = Math.min(gx, nx) + (i * GOAL_DEPTH) / 3;
      ctx.beginPath();
      ctx.moveTo(x, mouth.top);
      ctx.lineTo(x, mouth.bottom);
      ctx.stroke();
    }
    // Posts + crossbar.
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(gx, mouth.top);
    ctx.lineTo(nx, mouth.top);
    ctx.lineTo(nx, mouth.bottom);
    ctx.lineTo(gx, mouth.bottom);
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(gx, mouth.top, 4, 0, Math.PI * 2);
    ctx.arc(gx, mouth.bottom, 4, 0, Math.PI * 2);
    ctx.fill();
  }
  void cy;
}

function drawCrowd(ctx, state, time) {
  if (!crowdDots) crowdDots = buildCrowd(state.seed);
  // In shot mode the crowd is frozen so screenshots stay deterministic.
  const tt = state.shotMode ? 0 : time;
  const jump = state.crowdExcite > 0 ? Math.sin(tt * 14) * 4 * state.crowdExcite : 0;
  for (const d of crowdDots) {
    // Gentle idle sway so the stands feel alive even between goals.
    const sway = Math.sin(tt * 2 * d.sway + d.ph) * 1.1;
    const bob = jump * (0.5 + 0.5 * Math.sin(d.ph + tt * 6));
    const y = d.y - Math.max(0, bob) + sway * 0.3;
    // Raised arms when the crowd erupts after a goal.
    if (d.arm && state.crowdExcite > 0.35) {
      ctx.strokeStyle = d.c;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(d.x - 3, y - 1);
      ctx.lineTo(d.x - 5, y - 9 - bob);
      ctx.moveTo(d.x + 3, y - 1);
      ctx.lineTo(d.x + 5, y - 9 - bob);
      ctx.stroke();
    }
    ctx.fillStyle = d.c;
    ctx.beginPath();
    ctx.arc(d.x, y, d.r, 0, Math.PI * 2);
    ctx.fill();
  }
  // Advertising boards between crowd and pitch.
  ctx.fillStyle = '#101418';
  ctx.fillRect(0, PITCH.y - 14, VIEW_W, 12);
  ctx.fillRect(0, PITCH.y + PITCH.h + 2, VIEW_W, 12);
  ctx.fillStyle = '#ffd23e';
  ctx.font = 'bold 9px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('TARKAM CUP  •  STADION KAMPUNG NUSANTARA', 16, PITCH.y - 5);
  ctx.textAlign = 'right';
  ctx.fillText('SEPAK BOLA KAMPUNG  •  5 v 5  •  TANPA WASIT, PENUH GENGSI', VIEW_W - 16, PITCH.y + PITCH.h + 11);
  ctx.textAlign = 'left';
}

function drawPlayer(ctx, p, state, time) {
  const team = TEAMS[p.team];
  const isControlled = state.controlled === p;
  const bob = Math.hypot(p.vx, p.vy) > 30 ? Math.sin(time * 14 + p.num * 2) * 1.6 : 0;
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.beginPath();
  ctx.ellipse(p.x, p.y + PLAYER_R + 3, PLAYER_R * 0.95, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  // Control ring + arrow for the player you drive.
  if (isControlled && state.mode === 'playing') {
    ctx.strokeStyle = '#ffd23e';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(p.x, p.y + bob, PLAYER_R + 6, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#ffd23e';
    ctx.beginPath();
    ctx.moveTo(p.x, p.y - PLAYER_R - 18);
    ctx.lineTo(p.x - 7, p.y - PLAYER_R - 7);
    ctx.lineTo(p.x + 7, p.y - PLAYER_R - 7);
    ctx.closePath();
    ctx.fill();
  }
  // Legs (two little strides) then body.
  ctx.strokeStyle = '#101418';
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  const stride = Math.hypot(p.vx, p.vy) > 30 ? Math.sin(time * 14 + p.num) * 5 : 0;
  ctx.beginPath();
  ctx.moveTo(p.x - 4, p.y + 6);
  ctx.lineTo(p.x - 4 + stride, p.y + PLAYER_R + 2);
  ctx.moveTo(p.x + 4, p.y + 6);
  ctx.lineTo(p.x + 4 - stride, p.y + PLAYER_R + 2);
  ctx.stroke();
  // Shirt.
  ctx.fillStyle = team.shirt;
  ctx.beginPath();
  ctx.arc(p.x, p.y + bob, PLAYER_R, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = team.trim;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(p.x, p.y + bob, PLAYER_R, 0, Math.PI * 2);
  ctx.stroke();
  // Head.
  ctx.fillStyle = '#f2c79b';
  ctx.beginPath();
  ctx.arc(p.x, p.y + bob - PLAYER_R - 4, 7.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#1c1c1c';
  ctx.beginPath();
  ctx.arc(p.x, p.y + bob - PLAYER_R - 8, 7.5, Math.PI, Math.PI * 2);
  ctx.fill();
  // Shirt number.
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(p.num), p.x, p.y + bob + 1);
  // Name tag for the controlled player and the keeper.
  if (isControlled || p.role === 'GK') {
    ctx.fillStyle = 'rgba(0,0,0,0.65)';
    const label = `${p.name} • ${p.role}`;
    const w = ctx.measureText(label).width + 12;
    ctx.fillRect(p.x - w / 2, p.y - PLAYER_R - 34, w, 15);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 10px system-ui, sans-serif';
    ctx.fillText(label, p.x, p.y - PLAYER_R - 26);
  }
  // Stamina bar under the controlled player.
  if (isControlled && state.mode === 'playing') {
    const w = 44;
    ctx.fillStyle = 'rgba(0,0,0,0.6)';
    ctx.fillRect(p.x - w / 2, p.y + PLAYER_R + 9, w, 6);
    ctx.fillStyle = p.stamina > 35 ? '#37e08a' : '#ff5a3c';
    ctx.fillRect(p.x - w / 2 + 1, p.y + PLAYER_R + 10, (w - 2) * (p.stamina / 100), 4);
  }
  // Shot-power meter above the carrier while a shot is being charged.
  if (isControlled && state.charging && state.mode === 'playing') {
    const w = 64;
    const h = 9;
    const bx = p.x - w / 2;
    const by = p.y - PLAYER_R - 58;
    ctx.fillStyle = 'rgba(0,0,0,0.7)';
    ctx.fillRect(bx - 2, by - 2, w + 4, h + 4);
    ctx.fillStyle = '#222831';
    ctx.fillRect(bx, by, w, h);
    const f = state.shotPower;
    ctx.fillStyle = f < 0.5 ? '#37e08a' : f < 0.8 ? '#ffd23e' : '#ff5a3c';
    ctx.fillRect(bx, by, w * f, h);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 10px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('POWER', p.x, by - 6);
  }
}

function drawBall(ctx, state, time) {
  const b = state.ball;
  const lift = b.z * 0.55;
  const scale = 1 + b.z / 260;
  // Shadow on the grass (stays put while the ball rises).
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.ellipse(b.x, b.y + BALL_R + 2, BALL_R * 0.9, 4, 0, 0, Math.PI * 2);
  ctx.fill();
  // Ball with classic pentagon patches.
  ctx.save();
  ctx.translate(b.x, b.y - lift);
  ctx.rotate(time * 0.4 + b.x / 90);
  ctx.scale(scale, scale);
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(0, 0, BALL_R, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#1c1c1c';
  ctx.lineWidth = 1.4;
  ctx.stroke();
  ctx.fillStyle = '#1c1c1c';
  ctx.beginPath();
  ctx.arc(0, 0, 3.4, 0, Math.PI * 2);
  ctx.fill();
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    ctx.beginPath();
    ctx.arc(Math.cos(a) * 7, Math.sin(a) * 7, 2.2, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
  // Kick trail when the ball flies.
  const speed = Math.hypot(b.vx, b.vy);
  if (!b.owner && speed > 380) {
    ctx.strokeStyle = 'rgba(255,255,255,0.5)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(b.x - (b.vx / speed) * 34, b.y - (b.vy / speed) * 34);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
  }
}

function drawAimLine(ctx, state) {
  // Dashed aim line from the ball carrier toward the cursor (or the
  // facing direction when the mouse never moved). Interactive only:
  // never drawn in the deterministic ?shot= scenes.
  if (state.mode !== 'playing' || state.shotMode || !state.aimActive) return;
  const p = state.controlled;
  if (!p || state.ball.owner !== p) return;
  const dx = state.aimX - p.x;
  const dy = state.aimY - p.y;
  const len = Math.hypot(dx, dy) || 1;
  const reach = Math.min(len, 300);
  const ex = p.x + (dx / len) * reach;
  const ey = p.y + (dy / len) * reach;
  ctx.save();
  ctx.setLineDash([10, 8]);
  ctx.strokeStyle = state.charging ? '#ffd23e' : 'rgba(255,255,255,0.85)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(p.x, p.y);
  ctx.lineTo(ex, ey);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = '#ffd23e';
  ctx.beginPath();
  ctx.arc(ex, ey, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(16,20,24,0.7)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.restore();
}

function drawShotPopup(ctx, state) {
  // Short "SHOT! / TENDANGAN KERAS!" pop where the shot was released.
  if (state.mode !== 'playing' || !state.shotPopup || state.shotPopup <= 0) return;
  const progress = 1 - state.shotPopup / 1.0;
  const alpha = state.shotPopup < 0.35 ? state.shotPopup / 0.35 : 1;
  const scale = 1.25 - 0.25 * Math.min(1, progress * 3);
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(state.shotPopupX, state.shotPopupY - progress * 26);
  ctx.scale(scale, scale);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 30px system-ui, sans-serif';
  ctx.lineWidth = 6;
  ctx.strokeStyle = 'rgba(16,20,24,0.85)';
  ctx.strokeText(state.shotLabel, 0, 0);
  ctx.fillStyle = '#ffd23e';
  ctx.fillText(state.shotLabel, 0, 0);
  ctx.restore();
}

function drawParticles(ctx, state) {
  for (const pt of state.particles) {
    ctx.globalAlpha = Math.max(0, pt.life / pt.max);
    ctx.fillStyle = pt.color;
    ctx.fillRect(pt.x - pt.size / 2, pt.y - pt.size / 2, pt.size, pt.size);
  }
  ctx.globalAlpha = 1;
}

function drawHUD(ctx, state) {
  // Top bar.
  ctx.fillStyle = '#101418';
  ctx.fillRect(0, 0, VIEW_W, HUD_H);
  ctx.fillStyle = '#ffd23e';
  ctx.fillRect(0, HUD_H - 3, VIEW_W, 3);
  // Title left.
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('⚽ TARKAM CUP', 20, 24);
  ctx.fillStyle = '#9aa4ad';
  ctx.font = '12px system-ui, sans-serif';
  ctx.fillText('Final • Stadion Kampung Nusantara', 20, 47);
  // Scoreboard centre: [ELANG] [score] [KOMODO] [clock chip].
  const cx = VIEW_W / 2;
  ctx.fillStyle = '#1d232a';
  roundRect(ctx, cx - 250, 8, 500, 48, 8);
  ctx.fill();
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillStyle = '#ff6b6b';
  ctx.fillText('ELANG', cx - 100, 32);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#37e08a';
  ctx.fillText('KOMODO', cx + 72, 32);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 30px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`${state.score.home} - ${state.score.away}`, cx - 12, 32);
  // Clock chip on the right end of the scoreboard.
  ctx.fillStyle = '#ffd23e';
  roundRect(ctx, cx + 172, 15, 66, 34, 6);
  ctx.fill();
  ctx.fillStyle = '#101418';
  ctx.font = 'bold 16px system-ui, sans-serif';
  ctx.fillText(formatClock(state.clock), cx + 205, 32);
  // Right: mode + stamina legend.
  ctx.textAlign = 'right';
  ctx.fillStyle = '#9aa4ad';
  ctx.font = '12px system-ui, sans-serif';
  ctx.fillText(state.mode === 'playing' ? 'BABAK BERJALAN' : state.mode.toUpperCase(), VIEW_W - 20, 24);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.fillText(`Tembakan ${state.stats.shots}  •  Umpan ${state.stats.passes}`, VIEW_W - 20, 45);
  // Bottom hint bar.
  ctx.fillStyle = 'rgba(16,20,24,0.85)';
  ctx.fillRect(0, VIEW_H - 26, VIEW_W, 26);
  ctx.fillStyle = '#dfe6ea';
  ctx.font = '13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(
    'WASD / Panah: gerak   •   Shift: sprint (stamina)   •   Spasi: umpan cepat   •   Tahan klik mouse: isi power, lepas untuk menembak   •   P: jeda   •   H: bantuan   •   M: suara',
    VIEW_W / 2,
    VIEW_H - 8,
  );
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = 'rgba(10,14,18,0.88)';
  roundRect(ctx, x, y, w, h, 14);
  ctx.fill();
  ctx.strokeStyle = '#ffd23e';
  ctx.lineWidth = 2;
  ctx.stroke();
}

function drawTitle(ctx, state) {
  ctx.fillStyle = 'rgba(8,12,8,0.55)';
  ctx.fillRect(0, HUD_H, VIEW_W, VIEW_H - HUD_H);
  panel(ctx, 290, 150, 700, 400);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd23e';
  ctx.font = 'bold 54px system-ui, sans-serif';
  ctx.fillText('⚽ TARKAM CUP', 640, 225);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.fillText('Sepak Bola Kampung  •  5 lawan 5  •  Final 2 Menit', 640, 268);
  ctx.fillStyle = '#ff6b6b';
  ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.fillText('ELANG TARKAM', 490, 322);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.fillText('VS', 640, 322);
  ctx.fillStyle = '#37e08a';
  ctx.fillText('KOMODO RIMBA', 790, 322);
  ctx.fillStyle = '#dfe6ea';
  ctx.font = '15px system-ui, sans-serif';
  ctx.fillText('Kamu kapten Elang (No. 10, Joko). Rebut bola, atur serangan,', 640, 372);
  ctx.fillText('dan bawa pulang piala kampung sebelum peluit panjang.', 640, 396);
  ctx.fillStyle = '#ffd23e';
  ctx.font = 'bold 18px system-ui, sans-serif';
  ctx.fillText('Tekan ENTER atau KLIK untuk kick-off', 640, 448);
  ctx.fillStyle = '#9aa4ad';
  ctx.font = '13px system-ui, sans-serif';
  ctx.fillText('WASD gerak • Shift sprint • Spasi umpan • Tahan klik isi power & tembak • P jeda • H bantuan', 640, 500);
}

function drawHelp(ctx) {
  panel(ctx, 340, 170, 600, 360);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd23e';
  ctx.font = 'bold 28px system-ui, sans-serif';
  ctx.fillText('CARA MAIN', 640, 215);
  const lines = [
    ['WASD / Panah', 'Gerakkan kaptenmu (lingkar kuning).'],
    ['Shift', 'Sprint — menguras stamina, isi lagi saat jalan.'],
    ['Spasi', 'Umpan cepat ke depan; otomatis jadi TEMBAKAN di sepertiga akhir.'],
    ['Tahan klik mouse', 'Garis bidik muncul; tahan untuk isi meter POWER, lepas = TEMBAK ke kursor. Ketuk cepat = umpan ke kursor.'],
    ['Ganti pemain', 'Otomatis: pemain Elang terdekat bola yang kamu kendalikan.'],
    ['Aturan', 'Bola memantul di garis (arcade). Gol dihitung saat melewati garis gawang.'],
    ['P / Esc', 'Jeda.   R — main lagi setelah full-time.   M — suara on/off.'],
  ];
  ctx.font = '15px system-ui, sans-serif';
  let y = 258;
  for (const [k, v] of lines) {
    ctx.fillStyle = '#ffd23e';
    ctx.textAlign = 'left';
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.fillText(k, 380, y);
    ctx.fillStyle = '#ffffff';
    ctx.font = '15px system-ui, sans-serif';
    ctx.fillText(v, 540, y);
    y += 32;
  }
  ctx.textAlign = 'center';
  ctx.fillStyle = '#9aa4ad';
  ctx.font = '13px system-ui, sans-serif';
  ctx.fillText('Tekan H atau klik untuk kembali.', 640, 500);
}

function drawPause(ctx) {
  ctx.fillStyle = 'rgba(8,12,8,0.6)';
  ctx.fillRect(0, HUD_H, VIEW_W, VIEW_H - HUD_H);
  panel(ctx, 440, 260, 400, 170);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 34px system-ui, sans-serif';
  ctx.fillText('JEDA', 640, 320);
  ctx.fillStyle = '#dfe6ea';
  ctx.font = '15px system-ui, sans-serif';
  ctx.fillText('Tekan P atau Esc untuk lanjut main.', 640, 362);
  ctx.fillText('H — bantuan   •   M — suara', 640, 390);
}

function drawGoalBanner(ctx, state) {
  const t = 1 - state.goalBanner / 2.6;
  const scale = t < 0.12 ? 0.6 + (t / 0.12) * 0.4 : 1;
  ctx.save();
  ctx.translate(640, 300);
  ctx.scale(scale, scale);
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(10,14,18,0.85)';
  roundRect(ctx, -260, -58, 520, 116, 16);
  ctx.fill();
  ctx.strokeStyle = '#ffd23e';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.fillStyle = '#ffd23e';
  ctx.font = 'bold 52px system-ui, sans-serif';
  ctx.fillText('GOOOL!', 0, 6);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.fillText(`${TEAMS[state.goalScorer].name}  •  ${state.score.home} - ${state.score.away}`, 0, 42);
  ctx.restore();
}

function drawFullTime(ctx, state) {
  ctx.fillStyle = 'rgba(8,12,8,0.62)';
  ctx.fillRect(0, HUD_H, VIEW_W, VIEW_H - HUD_H);
  panel(ctx, 330, 150, 620, 400);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd23e';
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.fillText('PELUIT PANJANG  •  FULL-TIME', 640, 200);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 46px system-ui, sans-serif';
  ctx.fillText(`${state.score.home}  -  ${state.score.away}`, 640, 268);
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.fillStyle = '#ff6b6b';
  ctx.textAlign = 'right';
  ctx.fillText('ELANG', 560, 268);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#37e08a';
  ctx.fillText('KOMODO', 720, 268);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd23e';
  ctx.font = 'bold 30px system-ui, sans-serif';
  ctx.fillText(matchResult(state), 640, 330);
  ctx.fillStyle = '#dfe6ea';
  ctx.font = '15px system-ui, sans-serif';
  ctx.fillText(`Tembakan ${state.stats.shots}  •  Umpan ${state.stats.passes}  •  Gol ${state.stats.goals}`, 640, 372);
  ctx.fillText('Penonton kampung pulang dengan cerita — dan satu tim pulang dengan piala.', 640, 400);
  ctx.fillStyle = '#ffd23e';
  ctx.font = 'bold 18px system-ui, sans-serif';
  ctx.fillText('Tekan R atau KLIK untuk main lagi', 640, 462);
  ctx.fillStyle = '#9aa4ad';
  ctx.font = '13px system-ui, sans-serif';
  ctx.fillText('TARKAM CUP — dibuat dari nol dengan canvas & WebAudio, tanpa aset unduhan.', 640, 500);
}

export function drawGame(ctx, state, time, showHelp) {
  ctx.clearRect(0, 0, VIEW_W, VIEW_H);
  ctx.save();
  if (state.shake > 0) {
    ctx.translate((Math.random() - 0.5) * state.shake, (Math.random() - 0.5) * state.shake);
  }
  drawPitch(ctx, time);
  drawCrowd(ctx, state, time);
  drawGoals(ctx);
  // Draw order: away team, home team, then the ball on top.
  const sorted = [...state.players].sort((a, b) => a.y - b.y);
  for (const p of sorted) drawPlayer(ctx, p, state, time);
  drawAimLine(ctx, state);
  drawBall(ctx, state, time);
  drawParticles(ctx, state);
  drawShotPopup(ctx, state);
  ctx.restore();
  drawHUD(ctx, state);
  if (state.mode === 'title') drawTitle(ctx, state);
  if (state.mode === 'goal') drawGoalBanner(ctx, state);
  if (state.mode === 'fulltime') drawFullTime(ctx, state);
  if (state.mode === 'paused') drawPause(ctx);
  if (showHelp && (state.mode === 'playing' || state.mode === 'paused')) drawHelp(ctx);
}
