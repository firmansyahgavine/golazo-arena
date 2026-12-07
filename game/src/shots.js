// Deterministic scenes for the entry's screenshots. Each scene is staged by
// driving the real simulation at a fixed step with the autopilot on, so a
// screenshot is an honest frame of the game's own rules — the same code a
// player gets — never a mock-up. Open game/index.html?shot=play&seed=1.

import { createWorld, placeKickoff, startMatch, stepWorld, teamPlayers } from './world.js';
import { MATCH_SECONDS, TEAM_AZURE, TEAM_CRIMSON, GOAL_MOUTH } from './config.js';

const NEUTRAL = {
  dir: { x: 0, y: 0 },
  sprint: false,
  shootHeld: false,
  pointerDown: false,
  pointerWorld: null,
  edges: { pass: false, switchPlayer: false, confirm: false, restart: false, pause: false },
};

const DT = 1 / 60;

function stepN(world, n) {
  for (let i = 0; i < n; i++) stepWorld(world, NEUTRAL, DT);
}

// The kickoff frame under the title banner: both teams on their marks.
function stageStart(world) {
  world.score = [0, 0];
  world.clock = MATCH_SECONDS;
  placeKickoff(world, TEAM_AZURE);
  world.state = 'title';
  world.stateT = 0;
}

// Thirteen seconds of autopilot from the kickoff, then keep playing until a
// pass or a shot is travelling through open midfield: the frame catches the
// ball in flight between the lines, which is the game at its most alive.
function stagePlay(world) {
  startMatch(world);
  world.state = 'play';
  world.stateT = 0;
  world.clock = 143;
  stepN(world, 60 * 13);
  let guard = 0;
  while (guard < 60 * 16) {
    stepWorld(world, NEUTRAL, DT);
    guard++;
    const ball = world.ball;
    if (world.state !== 'play' || ball.owner) continue;
    const speed = Math.hypot(ball.vx, ball.vy);
    if (speed < 250 || speed > 620) continue;
    if (Math.abs(ball.x) > 320 || Math.abs(ball.y) > 240) continue;
    let nearest = Infinity;
    for (const p of world.players) nearest = Math.min(nearest, Math.hypot(p.x - ball.x, p.y - ball.y));
    if (nearest > 42) break;
  }
  stepN(world, 4);
}

// A staged strike: the Azure striker is put through on the right, shoots
// across the keeper, and the scene freezes inside the celebration.
function stageGoal(world) {
  startMatch(world);
  placeKickoff(world, TEAM_AZURE);
  world.state = 'play';
  world.stateT = 0;
  world.clock = 97;
  const azure = teamPlayers(world, TEAM_AZURE);
  const crimson = teamPlayers(world, TEAM_CRIMSON);
  const striker = azure.find((p) => p.role === 'FW');
  const keeper = crimson.find((p) => p.role === 'GK');
  // The keeper starts on the wrong side of his goal; the shot goes far corner.
  keeper.x = 484;
  keeper.y = 56;
  for (const p of crimson) {
    if (p.role === 'DF') {
      p.x = 296;
      p.y = p.home.y > 0 ? 124 : -152;
    }
  }
  striker.x = 316;
  striker.y = -58;
  striker.face = 0;
  const ball = world.ball;
  ball.owner = null;
  ball.x = 330;
  ball.y = -56;
  ball.z = 6;
  ball.vz = 215;
  const tx = 512;
  const ty = -GOAL_MOUTH / 2 + 13;
  const dx = tx - ball.x;
  const dy = ty - ball.y;
  const dist = Math.hypot(dx, dy);
  ball.vx = (dx / dist) * 655;
  ball.vy = (dy / dist) * 655;
  ball.lastTouch = TEAM_AZURE;
  world.shots[TEAM_AZURE] = 4;
  world.shots[TEAM_CRIMSON] = 2;
  // Run until the goal registers, then a breath into the celebration.
  let guard = 0;
  while (world.state !== 'goal' && guard < 120) {
    stepWorld(world, NEUTRAL, DT);
    guard++;
  }
  stepN(world, 26);
}

// The whistle has gone: a 2–1 win on the board and the teams on their marks.
function stageEnd(world) {
  world.score = [2, 1];
  world.shots = [7, 5];
  world.clock = 0;
  world.lastScorer = TEAM_AZURE;
  placeKickoff(world, TEAM_CRIMSON);
  world.state = 'fulltime';
  world.stateT = 0;
}

export function stageShot(world, name) {
  world.autopilot = true;
  if (name === 'play') stagePlay(world);
  else if (name === 'goal') stageGoal(world);
  else if (name === 'end') stageEnd(world);
  else stageStart(world);
}

export { createWorld };
