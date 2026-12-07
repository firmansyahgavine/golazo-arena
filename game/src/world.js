// Golazo Arena — the match itself: players, the ball, the rules and the two
// brains (the human's hands arrive as a control snapshot; everyone else is
// driven by the AI in this file). The world is plain data plus stepWorld,
// so the screenshot scenes can stage it and the renderer can read it.

import {
  PITCH_W, PITCH_H, GOAL_MOUTH, GOAL_DEPTH, PLAYER_R, BALL_R,
  PLAYER_SPEED, SPRINT_SPEED, PLAYER_ACCEL, BALL_FRICTION, TRAP_RADIUS,
  TACKLE_RADIUS, MATCH_SECONDS, KICKOFF_PAUSE, GOAL_PAUSE, DEADBALL_PAUSE,
  TEAM_AZURE, TEAM_CRIMSON, FORMATION,
} from './config.js';
import { range } from './random.js';

const HALF_W = PITCH_W / 2;
const HALF_H = PITCH_H / 2;

function makePlayer(team, slot) {
  const f = FORMATION[slot];
  const mirror = team === TEAM_CRIMSON ? -1 : 1;
  return {
    team,
    slot,
    role: f.role,
    home: { x: f.x * mirror, y: f.y },
    x: f.x * mirror,
    y: f.y,
    vx: 0,
    vy: 0,
    face: team === TEAM_CRIMSON ? Math.PI : 0,
    aimY: 0,
    tackleCd: 0,
    shield: 0,
    holdT: 0, // how long a keeper has held the ball
    celebrate: 0,
  };
}

function makeBall() {
  return { x: 0, y: 0, vx: 0, vy: 0, z: 0, vz: 0, owner: null, lastTouch: TEAM_AZURE, trail: [] };
}

export function createWorld(rng) {
  const players = [];
  for (let team = 0; team < 2; team++) {
    for (let slot = 0; slot < FORMATION.length; slot++) players.push(makePlayer(team, slot));
  }
  const world = {
    rng,
    players,
    ball: makeBall(),
    state: 'title', // title | kickoff | play | deadball | goal | fulltime
    stateT: 0,
    clock: MATCH_SECONDS,
    score: [0, 0],
    shots: [0, 0],
    controlled: 3, // index into the Azure players (the midfielder starts)
    charge: 0,
    crowdExcite: 0.15,
    particles: [],
    events: [],
    autopilot: false,
    lastScorer: null,
    deadball: null,
    kickoffTeam: TEAM_AZURE,
  };
  placeKickoff(world, TEAM_AZURE);
  return world;
}

export function azurePlayers(world) {
  return world.players.filter((p) => p.team === TEAM_AZURE);
}

export function teamPlayers(world, team) {
  return world.players.filter((p) => p.team === team);
}

export function attackDir(team) {
  return team === TEAM_AZURE ? 1 : -1;
}

// Put everyone on their formation marks and hand the ball to the kicking
// team's midfielder on the centre spot.
export function placeKickoff(world, team) {
  for (const p of world.players) {
    p.x = p.home.x;
    p.y = p.home.y;
    p.vx = 0;
    p.vy = 0;
    p.face = p.team === TEAM_CRIMSON ? Math.PI : 0;
    p.tackleCd = 0;
    p.shield = 0;
    p.holdT = 0;
  }
  const taker = teamPlayers(world, team).find((p) => p.role === 'MF');
  const ball = world.ball;
  ball.x = 0;
  ball.y = 0;
  ball.vx = 0;
  ball.vy = 0;
  ball.z = 0;
  ball.vz = 0;
  ball.trail.length = 0;
  ball.owner = taker;
  taker.x = -attackDir(team) * 16;
  taker.y = 0;
  world.kickoffTeam = team;
}

export function startMatch(world) {
  world.score = [0, 0];
  world.shots = [0, 0];
  world.clock = MATCH_SECONDS;
  world.lastScorer = null;
  placeKickoff(world, TEAM_AZURE);
  world.state = 'kickoff';
  world.stateT = 0;
  world.events.push('whistle');
}

// ---------------------------------------------------------------- movement

function steer(p, tx, ty, dt, speed = PLAYER_SPEED) {
  const dx = tx - p.x;
  const dy = ty - p.y;
  const dist = Math.hypot(dx, dy);
  let dvx = 0;
  let dvy = 0;
  if (dist > 2) {
    const sp = Math.min(speed, dist * 7 + 30);
    dvx = (dx / dist) * sp;
    dvy = (dy / dist) * sp;
  }
  const blend = Math.min(1, (PLAYER_ACCEL / Math.max(speed, 1)) * dt * 2.4);
  p.vx += (dvx - p.vx) * blend;
  p.vy += (dvy - p.vy) * blend;
  p.x += p.vx * dt;
  p.y += p.vy * dt;
  if (Math.abs(p.vx) + Math.abs(p.vy) > 12) p.face = Math.atan2(p.vy, p.vx);
}

function clampToPitch(p, isKeeper) {
  const m = PLAYER_R + 2;
  p.x = Math.max(-HALF_W - (isKeeper ? 14 : 6), Math.min(HALF_W + (isKeeper ? 14 : 6), p.x));
  p.y = Math.max(-HALF_H + m, Math.min(HALF_H - m, p.y));
}

function separate(world, dt) {
  const ps = world.players;
  for (let i = 0; i < ps.length; i++) {
    for (let j = i + 1; j < ps.length; j++) {
      const a = ps[i];
      const b = ps[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const d2 = dx * dx + dy * dy;
      const min = PLAYER_R * 2 - 2;
      if (d2 > 0.01 && d2 < min * min) {
        const d = Math.sqrt(d2);
        const push = ((min - d) / d) * 26 * dt;
        a.x -= dx * push;
        a.y -= dy * push;
        b.x += dx * push;
        b.y += dy * push;
      }
    }
  }
}

// ------------------------------------------------------------------- plays

function gainPossession(world, p) {
  world.ball.owner = p;
  world.ball.lastTouch = p.team;
  world.ball.vx = 0;
  world.ball.vy = 0;
  world.ball.vz = 0;
  world.ball.z = 0;
  p.shield = 0.35;
  if (p.team === TEAM_AZURE && !world.autopilot) {
    world.controlled = azurePlayers(world).indexOf(p);
  }
}

function looseBall(world, vx, vy, vz = 0) {
  const ball = world.ball;
  ball.owner = null;
  ball.vx = vx;
  ball.vy = vy;
  ball.vz = vz;
}

function passBall(world, from, target) {
  const lead = 0.34;
  const tx = target.x + target.vx * lead;
  const ty = target.y + target.vy * lead;
  const dx = tx - world.ball.x;
  const dy = ty - world.ball.y;
  const dist = Math.max(24, Math.hypot(dx, dy));
  const speed = Math.min(560, 240 + dist * 1.55);
  looseBall(world, (dx / dist) * speed, (dy / dist) * speed);
  world.ball.lastTouch = from.team;
  world.events.push('kick-soft');
}

function shootBall(world, p, power) {
  const dir = attackDir(p.team);
  const gx = dir * (HALF_W + 6);
  const aimY = Math.max(-GOAL_MOUTH / 2 + 10, Math.min(GOAL_MOUTH / 2 - 10, world.ball.y * 0.25 + p.aimY));
  const dx = gx - world.ball.x;
  const dy = aimY - world.ball.y;
  const dist = Math.hypot(dx, dy);
  const speed = 430 + power * 330;
  looseBall(world, (dx / dist) * speed, (dy / dist) * speed, 120 + power * 300);
  world.ball.lastTouch = p.team;
  world.shots[p.team] += 1;
  world.crowdExcite = Math.max(world.crowdExcite, 0.5);
  world.events.push('kick');
}

function puntBall(world, keeper) {
  const dir = attackDir(keeper.team);
  const mates = teamPlayers(world, keeper.team).filter((q) => q.role === 'MF' || q.role === 'FW');
  const target = mates[Math.floor(world.rng() * mates.length)];
  const tx = target.x + dir * 60;
  const ty = target.y;
  const dx = tx - world.ball.x;
  const dy = ty - world.ball.y;
  const dist = Math.hypot(dx, dy);
  looseBall(world, (dx / dist) * 520, (dy / dist) * 520, 330);
  world.ball.lastTouch = keeper.team;
  keeper.holdT = 0;
  world.events.push('kick');
}

// --------------------------------------------------------------------- AI

function bestPassTarget(world, p) {
  const dir = attackDir(p.team);
  let best = null;
  let bs = -Infinity;
  for (const q of world.players) {
    if (q === p || q.team !== p.team || q.role === 'GK') continue;
    const forward = (q.x - p.x) * dir;
    const dist = Math.hypot(q.x - p.x, q.y - p.y);
    let nearestFoe = Infinity;
    for (const f of world.players) {
      if (f.team === p.team) continue;
      nearestFoe = Math.min(nearestFoe, Math.hypot(f.x - q.x, f.y - q.y));
    }
    const score = forward * 0.9 + nearestFoe * 0.7 - dist * 0.25;
    if (score > bs) {
      bs = score;
      best = q;
    }
  }
  return best;
}

function aiDrive(world, p, dt) {
  const ball = world.ball;
  const dir = attackDir(p.team);
  const myGoalX = -dir * HALF_W;
  const foeGoalX = dir * HALF_W;

  if (p.role === 'GK') {
    aiKeeper(world, p, dt);
    return;
  }

  if (ball.owner === p) {
    // Carrier: run at the goal, dodge the nearest shirt, share it when closed down.
    const distGoal = Math.abs(foeGoalX - p.x);
    let foe = null;
    let fd = Infinity;
    for (const f of world.players) {
      if (f.team === p.team) continue;
      const d = Math.hypot(f.x - p.x, f.y - p.y);
      if (d < fd) {
        fd = d;
        foe = f;
      }
    }
    p.aimY = range(world.rng, -GOAL_MOUTH / 2 + 14, GOAL_MOUTH / 2 - 14);
    if (distGoal < 285 && Math.abs(p.y) < 210) {
      shootBall(world, p, Math.min(1, 0.45 + (285 - distGoal) / 260));
      return;
    }
    if (foe && fd < 52 && world.rng() < 0.06 + (52 - fd) / 400) {
      const target = bestPassTarget(world, p);
      if (target) {
        passBall(world, p, target);
        return;
      }
    }
    let tx = foeGoalX;
    let ty = p.y * 0.82;
    if (foe && fd < 90) ty += (p.y <= foe.y ? -1 : 1) * 120;
    steer(p, tx, ty, dt, PLAYER_SPEED + 6);
    return;
  }

  if (ball.owner && ball.owner.team === p.team) {
    // Off the ball for the team in possession: stretch the pitch, offer a lane.
    const spread = p.slot % 2 === 0 ? -1 : 1;
    const tx = p.home.x + (ball.x - p.home.x) * 0.42 + dir * 36;
    const ty = p.home.y + (ball.y - p.home.y) * 0.3 + spread * 14;
    steer(p, tx, ty, dt, PLAYER_SPEED - 26);
    return;
  }

  if (ball.owner && ball.owner.team !== p.team) {
    // Defending: the closest presses, the next screens the goal, the rest hold shape.
    const mates = teamPlayers(world, p.team).filter((q) => q.role !== 'GK');
    const sorted = [...mates].sort(
      (a, b) => Math.hypot(a.x - ball.x, a.y - ball.y) - Math.hypot(b.x - ball.x, b.y - ball.y),
    );
    if (sorted[0] === p) {
      steer(p, ball.owner.x, ball.owner.y, dt, SPRINT_SPEED - 22);
      tryTackle(world, p, ball.owner);
    } else if (sorted[1] === p) {
      steer(p, (ball.x + myGoalX) / 2, ball.y * 0.7, dt, PLAYER_SPEED);
    } else {
      steer(p, p.home.x + (ball.x - p.home.x) * 0.3, p.home.y + (ball.y - p.home.y) * 0.22, dt, PLAYER_SPEED - 30);
    }
    return;
  }

  // Loose ball: the closest two chase it, everyone else keeps shape.
  const mates = teamPlayers(world, p.team).filter((q) => q.role !== 'GK');
  const sorted = [...mates].sort(
    (a, b) => Math.hypot(a.x - ball.x, a.y - ball.y) - Math.hypot(b.x - ball.x, b.y - ball.y),
  );
  if (sorted[0] === p || sorted[1] === p) {
    steer(p, ball.x + ball.vx * 0.12, ball.y + ball.vy * 0.12, dt, SPRINT_SPEED - 30);
  } else {
    steer(p, p.home.x + (ball.x - p.home.x) * 0.26, p.home.y, dt, PLAYER_SPEED - 34);
  }
}

function aiKeeper(world, p, dt) {
  const ball = world.ball;
  const dir = attackDir(p.team);
  const lineX = -dir * (HALF_W - 16);
  if (ball.owner === p) {
    p.holdT += dt;
    steer(p, lineX, 0, dt, PLAYER_SPEED - 60);
    if (p.holdT > 0.75) puntBall(world, p);
    return;
  }
  const rushing =
    !ball.owner &&
    Math.abs(ball.x - p.x) < 120 &&
    Math.abs(ball.y - p.y) < 90 &&
    Math.sign(ball.x - lineX) === dir;
  if (rushing) {
    steer(p, ball.x, ball.y, dt, SPRINT_SPEED - 10);
    return;
  }
  // Track the ball's line; if a shot is coming in, meet its height at the line.
  let ty = Math.max(-GOAL_MOUTH / 2 - 8, Math.min(GOAL_MOUTH / 2 + 8, ball.y * 0.62));
  if (!ball.owner && ball.vx * dir < -260) {
    const t = (lineX - ball.x) / ball.vx;
    if (t > 0 && t < 1.2) ty = Math.max(-GOAL_MOUTH / 2 - 16, Math.min(GOAL_MOUTH / 2 + 16, ball.y + ball.vy * t));
  }
  steer(p, lineX, ty, dt, SPRINT_SPEED - 36);
}

function tryTackle(world, defender, owner) {
  if (!owner || owner.team === defender.team) return;
  if (defender.tackleCd > 0 || owner.shield > 0) return;
  const d = Math.hypot(defender.x - owner.x, defender.y - owner.y);
  if (d > TACKLE_RADIUS + 3) return;
  defender.tackleCd = 0.85;
  if (world.rng() < 0.58) {
    // The ball squirts loose toward the tackler's run.
    looseBall(world, defender.vx * 0.6 + Math.cos(defender.face) * 130, defender.vy * 0.6 + Math.sin(defender.face) * 130);
    world.events.push('bounce');
  }
}

// -------------------------------------------------------------- human play

function humanDrive(world, p, control, dt) {
  const ball = world.ball;
  const edges = control.edges;

  if (edges.switchPlayer) {
    const az = azurePlayers(world);
    let bi = 0;
    let bd = Infinity;
    az.forEach((q, i) => {
      const d = Math.hypot(q.x - ball.x, q.y - ball.y);
      if (d < bd) {
        bd = d;
        bi = i;
      }
    });
    world.controlled = bi;
    p = az[bi];
  }

  let tx = p.x;
  let ty = p.y;
  const dir = control.dir;
  const hasDir = dir.x !== 0 || dir.y !== 0;
  if (hasDir) {
    tx = p.x + dir.x * 60;
    ty = p.y + dir.y * 60;
  } else if (control.pointerDown && control.pointerWorld) {
    tx = control.pointerWorld.x;
    ty = control.pointerWorld.y;
  }
  const speed = control.sprint ? SPRINT_SPEED : PLAYER_SPEED;
  if (hasDir || control.pointerDown) steer(p, tx, ty, dt, speed);
  else steer(p, p.x, p.y, dt, speed);

  if (ball.owner && ball.owner.team !== TEAM_AZURE) {
    tryTackle(world, p, ball.owner);
  }

  if (ball.owner === p) {
    if (hasDir) p.aimY = dir.y * (GOAL_MOUTH / 2 - 8);
    else p.aimY = 0;
    if (edges.pass) {
      const target = bestPassTarget(world, p);
      if (target) passBall(world, p, target);
      world.charge = 0;
    } else if (control.shootHeld) {
      world.charge = Math.min(1, world.charge + dt * 1.35);
    } else if (world.charge > 0.04) {
      shootBall(world, p, 0.25 + world.charge * 0.75);
      world.charge = 0;
    }
  } else {
    world.charge = 0;
  }
  return p;
}

// ------------------------------------------------------------------- ball

function updateBall(world, dt) {
  const ball = world.ball;
  if (ball.owner) {
    const o = ball.owner;
    const ahead = PLAYER_R + BALL_R + 1;
    ball.x = o.x + Math.cos(o.face) * ahead;
    ball.y = o.y + Math.sin(o.face) * ahead;
    ball.z = 0;
    ball.trail.length = 0;
    return;
  }
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  const damp = Math.exp(-BALL_FRICTION * dt);
  ball.vx *= damp;
  ball.vy *= damp;
  if (ball.z > 0 || ball.vz > 0) {
    ball.vz -= 980 * dt;
    ball.z += ball.vz * dt;
    if (ball.z <= 0) {
      ball.z = 0;
      ball.vz = Math.abs(ball.vz) > 90 ? -ball.vz * 0.42 : 0;
      if (ball.vz !== 0) world.events.push('bounce');
    }
  }
  // A short fading trail behind a driven ball.
  const speed = Math.hypot(ball.vx, ball.vy);
  if (speed > 330) {
    ball.trail.push({ x: ball.x, y: ball.y, z: ball.z, life: 0.16 });
    if (ball.trail.length > 14) ball.trail.shift();
  }
  for (const t of ball.trail) t.life -= dt;
  ball.trail = ball.trail.filter((t) => t.life > 0);

  checkBoundaries(world);
  tryTrap(world);
}

function checkBoundaries(world) {
  const ball = world.ball;
  const inMouth = Math.abs(ball.y) < GOAL_MOUTH / 2;
  // Posts: two small circles at each mouth's ends.
  for (const sx of [-1, 1]) {
    for (const sy of [-1, 1]) {
      const px = sx * HALF_W;
      const py = sy * (GOAL_MOUTH / 2);
      const d = Math.hypot(ball.x - px, ball.y - py);
      if (d < BALL_R + 3.4 && ball.z < 30) {
        const nx = (ball.x - px) / (d || 1);
        const ny = (ball.y - py) / (d || 1);
        const dot = ball.vx * nx + ball.vy * ny;
        if (dot < 0) {
          ball.vx -= 2 * dot * nx;
          ball.vy -= 2 * dot * ny;
          ball.vx *= 0.72;
          ball.vy *= 0.72;
          if (Math.abs(dot) > 190) world.events.push('post');
          world.crowdExcite = Math.max(world.crowdExcite, 0.6);
        }
      }
    }
  }
  // Goals.
  if (ball.x > HALF_W + GOAL_DEPTH * 0.45 && inMouth && ball.z < 62) return onGoal(world, TEAM_AZURE);
  if (ball.x < -HALF_W - GOAL_DEPTH * 0.45 && inMouth && ball.z < 62) return onGoal(world, TEAM_CRIMSON);
  // Anything else past an end line is a corner or a goal kick.
  if (Math.abs(ball.x) > HALF_W + GOAL_DEPTH + 8 || (Math.abs(ball.x) > HALF_W && !inMouth)) {
    return onEndLine(world, Math.sign(ball.x));
  }
  // Side lines: throw-in to the other team.
  if (Math.abs(ball.y) > HALF_H) {
    const other = ball.lastTouch === TEAM_AZURE ? TEAM_CRIMSON : TEAM_AZURE;
    startDeadball(world, 'throw', other, ball.x, Math.sign(ball.y) * (HALF_H - 8));
  }
}

function onEndLine(world, sideSign) {
  const ball = world.ball;
  const attackedTeam = sideSign > 0 ? TEAM_CRIMSON : TEAM_AZURE; // whose goal line it is
  if (ball.lastTouch === attackedTeam) {
    // Off a defender: corner to the attackers.
    const attackers = attackedTeam === TEAM_AZURE ? TEAM_CRIMSON : TEAM_AZURE;
    const cy = Math.sign(ball.y || 1) * (HALF_H - 10);
    startDeadball(world, 'corner', attackers, sideSign * (HALF_W - 10), cy);
  } else {
    startDeadball(world, 'goalkick', attackedTeam, sideSign * (HALF_W - 66), 0);
  }
}

function startDeadball(world, kind, team, x, y) {
  let taker = null;
  let bd = Infinity;
  for (const q of world.players) {
    if (q.team !== team || q.role === 'GK') continue;
    const d = Math.hypot(q.x - x, q.y - y);
    if (d < bd) {
      bd = d;
      taker = q;
    }
  }
  const ball = world.ball;
  ball.owner = null;
  ball.vx = 0;
  ball.vy = 0;
  ball.vz = 0;
  ball.z = 0;
  ball.x = Math.max(-HALF_W + 8, Math.min(HALF_W - 8, x));
  ball.y = Math.max(-HALF_H + 8, Math.min(HALF_H - 8, y));
  if (taker) {
    taker.x = ball.x - attackDir(team) * 4;
    taker.y = ball.y;
    taker.vx = 0;
    taker.vy = 0;
  }
  world.deadball = { kind, team, taker };
  world.state = 'deadball';
  world.stateT = 0;
}

function onGoal(world, team) {
  world.score[team] += 1;
  world.state = 'goal';
  world.stateT = 0;
  world.lastScorer = team;
  world.crowdExcite = 1;
  world.events.push('goal');
  for (let i = 0; i < 150; i++) {
    const fromTop = i % 2 === 0;
    world.particles.push({
      x: range(world.rng, -HALF_W, HALF_W),
      y: fromTop ? range(world.rng, -HALF_H - 60, -HALF_H + 30) : range(world.rng, HALF_H - 30, HALF_H + 60),
      vx: range(world.rng, -24, 24),
      vy: fromTop ? range(world.rng, 24, 96) : range(world.rng, -96, -24),
      rot: range(world.rng, 0, Math.PI * 2),
      vr: range(world.rng, -4, 4),
      color: world.rng() < 0.6 ? (team === TEAM_AZURE ? '#5b8cff' : '#ff6b6b') : '#ffd94d',
      life: range(world.rng, 1.1, 2.4),
    });
  }
  for (const p of world.players) if (p.team === team) p.celebrate = GOAL_PAUSE;
}

function tryTrap(world) {
  const ball = world.ball;
  if (ball.owner || world.state !== 'play') return;
  const speed = Math.hypot(ball.vx, ball.vy);
  let best = null;
  let bd = Infinity;
  for (const p of world.players) {
    const reach = p.role === 'GK' ? TRAP_RADIUS + 7 : TRAP_RADIUS;
    const zOk = p.role === 'GK' ? ball.z < 48 : ball.z < 26;
    if (!zOk) continue;
    const d = Math.hypot(p.x - ball.x, p.y - ball.y);
    if (d < reach && d < bd) {
      bd = d;
      best = p;
    }
  }
  if (!best) return;
  const catchable = best.role === 'GK' ? 580 : 470;
  if (speed > catchable) {
    // Too hot to handle: it ricochets off the player.
    const nx = (ball.x - best.x) / (bd || 1);
    const ny = (ball.y - best.y) / (bd || 1);
    ball.vx = nx * speed * 0.34;
    ball.vy = ny * speed * 0.34;
    ball.x += nx * 4;
    ball.y += ny * 4;
    world.events.push('bounce');
    return;
  }
  gainPossession(world, best);
}

// -------------------------------------------------------------------- step

export function stepWorld(world, control, dt) {
  world.stateT += dt;
  world.crowdExcite = Math.max(0.15, world.crowdExcite - dt * 0.32);
  for (const pt of world.particles) {
    pt.x += pt.vx * dt;
    pt.y += pt.vy * dt;
    pt.rot += pt.vr * dt;
    pt.life -= dt;
  }
  world.particles = world.particles.filter((pt) => pt.life > 0);
  for (const p of world.players) {
    p.tackleCd = Math.max(0, p.tackleCd - dt);
    p.shield = Math.max(0, p.shield - dt);
    p.celebrate = Math.max(0, p.celebrate - dt);
  }

  const st = world.state;
  if (st === 'title' || st === 'fulltime') {
    // Gentle idle: everyone holds their mark, the ball sits on the spot.
    for (const p of world.players) steer(p, p.home.x, p.home.y, dt, 60);
    if (control.edges.confirm) startMatch(world);
    return;
  }

  if (st === 'kickoff') {
    for (const p of world.players) {
      if (world.ball.owner !== p) steer(p, p.home.x, p.home.y, dt, 120);
    }
    if (world.stateT >= KICKOFF_PAUSE) {
      world.state = 'play';
      world.stateT = 0;
      world.events.push('whistle');
    }
    return;
  }

  if (st === 'deadball') {
    if (world.stateT >= DEADBALL_PAUSE) {
      if (world.deadball && world.deadball.taker) gainPossession(world, world.deadball.taker);
      world.deadball = null;
      world.state = 'play';
      world.stateT = 0;
    }
    return;
  }

  if (st === 'goal') {
    // The scorers drift together to celebrate; the ball rests in the net.
    const gx = attackDir(world.lastScorer) * HALF_W;
    for (const p of world.players) {
      if (p.team === world.lastScorer && p.role !== 'GK') steer(p, gx * 0.72, p.y * 0.5, dt, 130);
    }
    const ball = world.ball;
    ball.vx *= Math.exp(-3.2 * dt);
    ball.vy *= Math.exp(-3.2 * dt);
    ball.x += ball.vx * dt;
    ball.y += ball.vy * dt;
    if (world.stateT >= GOAL_PAUSE) {
      placeKickoff(world, world.lastScorer === TEAM_AZURE ? TEAM_CRIMSON : TEAM_AZURE);
      world.state = 'kickoff';
      world.stateT = 0;
    }
    return;
  }

  // state === 'play'
  world.clock = Math.max(0, world.clock - dt);
  if (world.clock <= 0) {
    world.state = 'fulltime';
    world.stateT = 0;
    world.events.push('fulltime');
    return;
  }

  const az = azurePlayers(world);
  let human = az[world.controlled] || az[0];
  if (world.ball.owner && world.ball.owner.team === TEAM_AZURE && !world.autopilot) {
    human = world.ball.owner;
    world.controlled = az.indexOf(human);
  }

  let droveHuman = false;
  for (const p of world.players) {
    if (!world.autopilot && !droveHuman && p === human) {
      human = humanDrive(world, p, control, dt) || p;
      droveHuman = true;
    } else {
      aiDrive(world, p, dt);
    }
  }
  separate(world, dt);
  for (const p of world.players) clampToPitch(p, p.role === 'GK');
  updateBall(world, dt);
}
