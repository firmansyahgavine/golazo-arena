// Golazo Arena — boot and the game loop. A fixed-step simulation (120 steps
// a second of game time, in two half-steps per 60fps frame) feeds the
// renderer; input is snapshotted once per frame; the world's sound events
// are drained into the synth. With ?shot=<scene>&seed=<n> the game stages a
// deterministic screenshot scene instead of waiting for a player.

import { createInput } from './input.js';
import { createAudio } from './audio.js';
import { computeView, toWorld, drawWorld } from './render.js';
import { createWorld, startMatch, stepWorld } from './world.js';
import { mulberry32 } from './random.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(location.search);
const shotName = params.get('shot');
const seedParam = Number(params.get('seed') || '1');

let viewW = 0;
let viewH = 0;
function resize() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  viewW = window.innerWidth;
  viewH = window.innerHeight;
  canvas.width = Math.round(viewW * dpr);
  canvas.height = Math.round(viewH * dpr);
  canvas.style.width = `${viewW}px`;
  canvas.style.height = `${viewH}px`;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
window.addEventListener('resize', resize);
resize();

const input = createInput();
input.attach(window);
const audio = createAudio();
window.addEventListener('pointerdown', () => audio.unlock(), { passive: true });
window.addEventListener('keydown', () => audio.unlock());

const seed = shotName ? seedParam : (Date.now() % 2147483646) + 1;
const world = createWorld(mulberry32(seed));
if (shotName) stageShot(world, shotName);

let paused = false;
let simTime = 0;
let last = performance.now();
let accumulator = 0;
const STEP = 1 / 120;

function playEvents() {
  for (const ev of world.events) {
    if (ev === 'whistle') audio.whistle(1);
    else if (ev === 'fulltime') audio.whistle(3);
    else if (ev === 'goal') {
      audio.cheer(true);
      audio.whistle(1);
    } else if (ev === 'kick') audio.kick(0.8);
    else if (ev === 'kick-soft') audio.kick(0.3);
    else if (ev === 'bounce') audio.bounce();
    else if (ev === 'post') audio.post();
  }
  world.events.length = 0;
}

function frame(now) {
  requestAnimationFrame(frame);
  let dt = (now - last) / 1000;
  last = now;
  if (dt > 0.06) dt = 0.06;
  const view = computeView(viewW, viewH);
  const edges = input.consumeEdges();

  if (edges.pause && !shotName) paused = !paused;
  if (edges.restart && world.state === 'fulltime') startMatch(world);

  if (!paused) {
    accumulator += dt;
    let first = true;
    while (accumulator >= STEP) {
      const control = {
        dir: input.moveDir(),
        sprint: input.sprint(),
        shootHeld: input.shootHeld,
        pointerDown: input.pointer.down,
        pointerWorld: input.pointer.inside ? toWorld(view, input.pointer.x, input.pointer.y) : null,
        edges: first
          ? edges
          : { pass: false, switchPlayer: false, confirm: false, restart: false, pause: false },
      };
      stepWorld(world, control, STEP);
      first = false;
      accumulator -= STEP;
      simTime += STEP;
      if (shotName && simTime > 6) {
        accumulator = 0;
        break;
      }
    }
  }
  playEvents();
  drawWorld(ctx, view, world, simTime, paused);
}
requestAnimationFrame(frame);
