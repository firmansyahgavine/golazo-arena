// Golazo Arena — every pixel. The renderer only reads the world: stands and
// a crowd that bounces when the ball crosses the line, a striped pitch with
// two netted goals, the two teams, the ball (with a shadow that betrays its
// height), the scoreboard with the match clock, and the big centre banners
// for kick-off, goals and full time.

import {
  PITCH_W, PITCH_H, GOAL_MOUTH, GOAL_DEPTH, BOX_W, BOX_H, SIX_W, SIX_H,
  PLAYER_R, BALL_R, TEAMS, TEAM_AZURE,
} from './config.js';

const HALF_W = PITCH_W / 2;
const HALF_H = PITCH_H / 2;

// Fit the pitch (plus a rim of apron) into the canvas.
export function computeView(w, h) {
  const scale = Math.min(w / (PITCH_W + 190), h / (PITCH_H + 120));
  return { scale, ox: w / 2, oy: h / 2, w, h };
}

export function toWorld(view, sx, sy) {
  return { x: (sx - view.ox) / view.scale, y: (sy - view.oy) / view.scale };
}

function X(view, x) {
  return view.ox + x * view.scale;
}
function Y(view, y) {
  return view.oy + y * view.scale;
}
function S(view, v) {
  return v * view.scale;
}

// A stable pseudo-random per grid cell, so the crowd never flickers.
function cellRand(i, j, salt) {
  let n = (i * 374761393 + j * 668265263 + salt * 974634211) | 0;
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}

const CROWD_COLORS = ['#d9d4c5', '#8fa3c7', '#c78f8f', '#9dc78f', '#c7b78f', '#7f8ea3', '#e0e6ef', '#b58fc7'];

function drawCrowd(ctx, view, world, time) {
  ctx.fillStyle = '#23262b';
  ctx.fillRect(0, 0, view.w, view.h);
  const px0 = X(view, -HALF_W - 26);
  const px1 = X(view, HALF_W + 26);
  const py0 = Y(view, -HALF_H - 26);
  const py1 = Y(view, HALF_H + 26);
  const step = Math.max(9, S(view, 17));
  const excite = world.crowdExcite;
  const cols = Math.ceil(view.w / step);
  const rows = Math.ceil(view.h / step);
  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < cols; i++) {
      const cx = i * step + step / 2;
      const cy = j * step + step / 2;
      if (cx > px0 - 6 && cx < px1 + 6 && cy > py0 - 6 && cy < py1 + 6) continue;
      const r = cellRand(i, j, 3);
      // Sections of home blue and away red among the neutrals.
      let color = CROWD_COLORS[Math.floor(r * CROWD_COLORS.length)];
      if (cx < px0 && r < 0.30) color = '#3f74d6';
      if (cx > px1 && r < 0.30) color = '#d64a4a';
      const wave = Math.sin(time * 2.1 + i * 0.55 + j * 0.3) * (0.6 + excite * 1.4);
      const bounce = excite > 0.4 ? Math.abs(Math.sin(time * 9 + r * 17)) * (excite - 0.35) * 7 : 0;
      ctx.fillStyle = color;
      ctx.globalAlpha = 0.5 + r * 0.5;
      ctx.beginPath();
      ctx.arc(cx, cy + wave - bounce, step * 0.30, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
}

function drawPitch(ctx, view) {
  const x0 = X(view, -HALF_W);
  const y0 = Y(view, -HALF_H);
  const w = S(view, PITCH_W);
  const h = S(view, PITCH_H);
  // Apron.
  ctx.fillStyle = '#2c7a3a';
  ctx.fillRect(X(view, -HALF_W - 26), Y(view, -HALF_H - 26), S(view, PITCH_W + 52), S(view, PITCH_H + 52));
  // Mowing bands.
  const bands = 10;
  for (let i = 0; i < bands; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#3d9c4c' : '#359347';
    ctx.fillRect(x0 + (w / bands) * i, y0, w / bands + 1, h);
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.92)';
  ctx.lineWidth = Math.max(1.4, S(view, 2.6));
  ctx.strokeRect(x0, y0, w, h);
  // Halfway line and centre circle.
  ctx.beginPath();
  ctx.moveTo(X(view, 0), y0);
  ctx.lineTo(X(view, 0), y0 + h);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(X(view, 0), Y(view, 0), S(view, 92), 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.92)';
  ctx.beginPath();
  ctx.arc(X(view, 0), Y(view, 0), Math.max(2, S(view, 4)), 0, Math.PI * 2);
  ctx.fill();
  // Boxes at both ends.
  for (const s of [-1, 1]) {
    const gx = X(view, s * HALF_W);
    const inward = -s;
    ctx.strokeRect(
      Math.min(gx, gx + inward * S(view, BOX_W)),
      Y(view, -BOX_H / 2),
      S(view, BOX_W),
      S(view, BOX_H),
    );
    ctx.strokeRect(
      Math.min(gx, gx + inward * S(view, SIX_W)),
      Y(view, -SIX_H / 2),
      S(view, SIX_W),
      S(view, SIX_H),
    );
    ctx.beginPath();
    ctx.arc(X(view, s * (HALF_W - 104)), Y(view, 0), Math.max(1.8, S(view, 3.6)), 0, Math.PI * 2);
    ctx.fill();
    // Penalty arc.
    ctx.beginPath();
    const cx = X(view, s * (HALF_W - 104));
    const cy = Y(view, 0);
    const r = S(view, 62);
    if (s > 0) ctx.arc(cx, cy, r, Math.PI * 0.62, Math.PI * 1.38);
    else ctx.arc(cx, cy, r, -Math.PI * 0.38, Math.PI * 0.38);
    ctx.stroke();
    // Corner arcs.
    for (const cySign of [-1, 1]) {
      ctx.beginPath();
      ctx.arc(X(view, s * HALF_W), Y(view, cySign * HALF_H), S(view, 12), 0, Math.PI * 2);
      ctx.stroke();
    }
  }
}

function drawGoals(ctx, view, world) {
  for (const s of [-1, 1]) {
    const gx = X(view, s * HALF_W);
    const gx2 = X(view, s * (HALF_W + GOAL_DEPTH));
    const gy0 = Y(view, -GOAL_MOUTH / 2);
    const gy1 = Y(view, GOAL_MOUTH / 2);
    // Net: a pale box with a mesh.
    ctx.fillStyle = 'rgba(240,244,248,0.30)';
    ctx.fillRect(Math.min(gx, gx2), gy0, Math.abs(gx2 - gx), gy1 - gy0);
    ctx.strokeStyle = 'rgba(255,255,255,0.45)';
    ctx.lineWidth = 1;
    const mesh = S(view, 9);
    for (let x = Math.min(gx, gx2); x <= Math.max(gx, gx2); x += mesh) {
      ctx.beginPath();
      ctx.moveTo(x, gy0);
      ctx.lineTo(x, gy1);
      ctx.stroke();
    }
    for (let y = gy0; y <= gy1; y += mesh) {
      ctx.beginPath();
      ctx.moveTo(Math.min(gx, gx2), y);
      ctx.lineTo(Math.max(gx, gx2), y);
      ctx.stroke();
    }
    // Frame and posts.
    ctx.strokeStyle = '#f4f6f8';
    ctx.lineWidth = Math.max(2, S(view, 3.4));
    ctx.strokeRect(Math.min(gx, gx2), gy0, Math.abs(gx2 - gx), gy1 - gy0);
    for (const py of [gy0, gy1]) {
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(gx, py, Math.max(2.4, S(view, 4.4)), 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#9aa3ab';
      ctx.lineWidth = 1;
      ctx.stroke();
    }
  }
}

function drawBall(ctx, view, world) {
  const ball = world.ball;
  for (const t of ball.trail) {
    ctx.fillStyle = 'rgba(255,255,255,0.20)';
    ctx.beginPath();
    ctx.arc(X(view, t.x), Y(view, t.y) - S(view, t.z * 0.55), S(view, BALL_R) * (0.5 + t.life), 0, Math.PI * 2);
    ctx.fill();
  }
  // Shadow stays on the grass; the ball itself rises away from it.
  ctx.fillStyle = 'rgba(0,0,0,0.30)';
  ctx.beginPath();
  ctx.ellipse(X(view, ball.x), Y(view, ball.y) + S(view, 3), S(view, BALL_R + 1.5), S(view, BALL_R * 0.55), 0, 0, Math.PI * 2);
  ctx.fill();
  const r = S(view, BALL_R) * (1 + ball.z * 0.004);
  const bx = X(view, ball.x);
  const by = Y(view, ball.y) - S(view, ball.z * 0.55);
  ctx.fillStyle = '#fdfdfd';
  ctx.beginPath();
  ctx.arc(bx, by, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#22252a';
  for (const [dx, dy] of [[0, 0], [-0.5, -0.42], [0.52, -0.3], [-0.3, 0.5], [0.42, 0.46]]) {
    ctx.beginPath();
    ctx.arc(bx + dx * r, by + dy * r, r * 0.26, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.strokeStyle = 'rgba(0,0,0,0.35)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(bx, by, r, 0, Math.PI * 2);
  ctx.stroke();
}

function drawPlayers(ctx, view, world, time) {
  const az = world.players.filter((p) => p.team === TEAM_AZURE);
  const controlled = !world.autopilot ? az[world.controlled] : null;
  const ordered = [...world.players].sort((a, b) => a.y - b.y);
  for (const p of ordered) {
    const team = TEAMS[p.team];
    const isGK = p.role === 'GK';
    const kit = isGK ? '#f2b63d' : team.kit;
    const kitDark = isGK ? '#c78f1d' : team.kitDark;
    const px = X(view, p.x);
    const jump = p.celebrate > 0 ? Math.abs(Math.sin(time * 10 + p.slot)) * S(view, 7) : 0;
    const py = Y(view, p.y) - jump;
    // Shadow.
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.beginPath();
    ctx.ellipse(px, Y(view, p.y) + S(view, 9), S(view, PLAYER_R + 1), S(view, PLAYER_R * 0.5), 0, 0, Math.PI * 2);
    ctx.fill();
    if (p === controlled && (world.state === 'play' || world.state === 'deadball')) {
      const pulse = 1 + Math.sin(time * 5) * 0.08;
      ctx.strokeStyle = '#ffd94d';
      ctx.lineWidth = Math.max(1.6, S(view, 2.6));
      ctx.beginPath();
      ctx.arc(px, py, S(view, PLAYER_R + 5) * pulse, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#ffd94d';
      ctx.beginPath();
      ctx.moveTo(px, py - S(view, PLAYER_R + 15));
      ctx.lineTo(px - S(view, 6), py - S(view, PLAYER_R + 24));
      ctx.lineTo(px + S(view, 6), py - S(view, PLAYER_R + 24));
      ctx.closePath();
      ctx.fill();
    }
    // Body.
    ctx.fillStyle = kitDark;
    ctx.beginPath();
    ctx.arc(px, py, S(view, PLAYER_R), 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = kit;
    ctx.beginPath();
    ctx.arc(px, py, S(view, PLAYER_R - 2.4), 0, Math.PI * 2);
    ctx.fill();
    // Facing tick.
    ctx.strokeStyle = team.trim;
    ctx.lineWidth = Math.max(1.4, S(view, 2.4));
    ctx.beginPath();
    ctx.moveTo(px, py);
    ctx.lineTo(px + Math.cos(p.face) * S(view, PLAYER_R - 1), py + Math.sin(p.face) * S(view, PLAYER_R - 1));
    ctx.stroke();
    // Number.
    ctx.fillStyle = '#ffffff';
    ctx.font = `700 ${Math.max(8, S(view, 12))}px Arial, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(p.slot + 1), px, py + 0.5);
  }
}

function drawParticles(ctx, view, world) {
  for (const pt of world.particles) {
    ctx.save();
    ctx.translate(X(view, pt.x), Y(view, pt.y));
    ctx.rotate(pt.rot);
    ctx.globalAlpha = Math.min(1, pt.life);
    ctx.fillStyle = pt.color;
    const s = S(view, 5);
    ctx.fillRect(-s / 2, -s / 4, s, s / 2);
    ctx.restore();
  }
  ctx.globalAlpha = 1;
}

function formatClock(seconds) {
  const s = Math.max(0, Math.ceil(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

export function drawScoreboard(ctx, view, world) {
  const w = Math.min(520, view.w * 0.62);
  const h = 44;
  const x = (view.w - w) / 2;
  const y = 10;
  ctx.fillStyle = 'rgba(12,14,18,0.88)';
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.lineWidth = 1;
  ctx.stroke();
  const cy = y + h / 2;
  ctx.textBaseline = 'middle';
  // Azure side.
  ctx.fillStyle = TEAMS[0].kit;
  ctx.beginPath();
  ctx.roundRect(x + 12, cy - 9, 18, 18, 4);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.font = '700 15px Arial, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(TEAMS[0].name, x + 38, cy + 1);
  // Crimson side.
  ctx.fillStyle = TEAMS[1].kit;
  ctx.beginPath();
  ctx.roundRect(x + w - 30, cy - 9, 18, 18, 4);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.textAlign = 'right';
  ctx.fillText(TEAMS[1].name, x + w - 38, cy + 1);
  // Score and clock in the middle.
  ctx.textAlign = 'center';
  ctx.font = '800 21px Arial, sans-serif';
  ctx.fillText(`${world.score[0]} – ${world.score[1]}`, view.w / 2 - 34, cy + 1);
  ctx.font = '700 16px "Courier New", monospace';
  ctx.fillStyle = world.clock <= 15 && world.state === 'play' ? '#ff6b6b' : '#ffd94d';
  ctx.fillText(formatClock(world.clock), view.w / 2 + 44, cy + 1);
}

function panel(ctx, view, w, h) {
  ctx.fillStyle = 'rgba(10,12,16,0.64)';
  ctx.beginPath();
  ctx.roundRect((view.w - w) / 2, (view.h - h) / 2, w, h, 16);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.28)';
  ctx.lineWidth = 1.2;
  ctx.stroke();
}

function drawBanners(ctx, view, world, time) {
  const cx = view.w / 2;
  if (world.state === 'title') {
    panel(ctx, view, Math.min(620, view.w * 0.8), 218);
    const cy = view.h / 2;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#ffd94d';
    ctx.font = `900 ${Math.min(54, view.w * 0.055)}px "Arial Black", Arial, sans-serif`;
    ctx.fillText('GOLAZO ARENA', cx, cy - 62);
    ctx.fillStyle = '#ffffff';
    ctx.font = '600 16px Arial, sans-serif';
    ctx.fillText('Five-a-side. Three minutes. Winner takes the night.', cx, cy - 18);
    ctx.font = '400 13.5px Arial, sans-serif';
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.fillText('Move  WASD / Arrows  ·  Sprint  Shift  ·  Pass  X  ·  Shoot  hold & release Space', cx, cy + 16);
    ctx.fillText('Switch player  Q  ·  Mouse: hold to run to the pointer  ·  Pause  P', cx, cy + 40);
    const pulse = 0.65 + Math.sin(time * 4) * 0.35;
    ctx.globalAlpha = pulse;
    ctx.fillStyle = '#ffd94d';
    ctx.font = '800 17px Arial, sans-serif';
    ctx.fillText('PRESS ENTER OR CLICK TO KICK OFF', cx, cy + 76);
    ctx.globalAlpha = 1;
    return;
  }
  if (world.state === 'goal') {
    const team = TEAMS[world.lastScorer];
    const grow = Math.min(1, world.stateT * 3.2);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = team.kit;
    ctx.font = `900 ${Math.floor(84 * grow) + 10}px "Arial Black", Arial, sans-serif`;
    ctx.globalAlpha = 0.95;
    ctx.fillText('GOAL!', cx, view.h / 2 - 26);
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 21px Arial, sans-serif';
    ctx.fillText(`${team.name}  ·  ${world.score[0]} – ${world.score[1]}`, cx, view.h / 2 + 34);
    return;
  }
  if (world.state === 'kickoff' && world.stateT < KICKOFF_LABEL_T) {
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    ctx.font = '800 20px Arial, sans-serif';
    ctx.fillText('KICK OFF', cx, 74);
    return;
  }
  if (world.state === 'deadball' && world.deadball) {
    const label = { throw: 'THROW-IN', corner: 'CORNER', goalkick: 'GOAL KICK' }[world.deadball.kind];
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    ctx.font = '800 17px Arial, sans-serif';
    ctx.fillText(label, cx, 74);
    return;
  }
  if (world.state === 'fulltime') {
    panel(ctx, view, Math.min(520, view.w * 0.76), 196);
    const cy = view.h / 2;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#ffd94d';
    ctx.font = '900 34px "Arial Black", Arial, sans-serif';
    ctx.fillText('FULL TIME', cx, cy - 62);
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 30px Arial, sans-serif';
    ctx.fillText(`${TEAMS[0].short}  ${world.score[0]} – ${world.score[1]}  ${TEAMS[1].short}`, cx, cy - 16);
    ctx.font = '600 15px Arial, sans-serif';
    const verdict =
      world.score[0] === world.score[1]
        ? 'Honours even — a draw under the lights.'
        : `${TEAMS[world.score[0] > world.score[1] ? 0 : 1].name} take it.`;
    ctx.fillText(verdict, cx, cy + 18);
    ctx.fillStyle = 'rgba(255,255,255,0.8)';
    ctx.font = '400 13.5px Arial, sans-serif';
    ctx.fillText(`Shots: Azure ${world.shots[0]} · Crimson ${world.shots[1]}`, cx, cy + 46);
    ctx.fillStyle = '#ffd94d';
    ctx.font = '800 15px Arial, sans-serif';
    ctx.fillText('PRESS R TO PLAY AGAIN', cx, cy + 74);
  }
}

const KICKOFF_LABEL_T = 1.15;

function drawCharge(ctx, view, world) {
  if (world.charge <= 0.02 || !world.ball.owner) return;
  const o = world.ball.owner;
  if (o.team !== TEAM_AZURE) return;
  const w = S(view, 54);
  const h = S(view, 8);
  const x = X(view, o.x) - w / 2;
  const y = Y(view, o.y) - S(view, PLAYER_R + 34);
  ctx.fillStyle = 'rgba(10,12,16,0.75)';
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, h / 2);
  ctx.fill();
  const grad = ctx.createLinearGradient(x, y, x + w, y);
  grad.addColorStop(0, '#7ddc5f');
  grad.addColorStop(0.6, '#ffd94d');
  grad.addColorStop(1, '#ff5252');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.roundRect(x + 1.5, y + 1.5, (w - 3) * world.charge, h - 3, (h - 3) / 2);
  ctx.fill();
}

export function drawWorld(ctx, view, world, time, paused) {
  drawCrowd(ctx, view, world, time);
  drawPitch(ctx, view);
  drawGoals(ctx, view, world);
  drawBall(ctx, view, world);
  drawPlayers(ctx, view, world, time);
  drawParticles(ctx, view, world);
  drawCharge(ctx, view, world);
  drawScoreboard(ctx, view, world);
  drawBanners(ctx, view, world, time);
  if (paused) {
    ctx.fillStyle = 'rgba(8,10,14,0.55)';
    ctx.fillRect(0, 0, view.w, view.h);
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '900 40px "Arial Black", Arial, sans-serif';
    ctx.fillText('PAUSED', view.w / 2, view.h / 2);
  }
}
