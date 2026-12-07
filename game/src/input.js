// Keyboard and mouse state for the human player. The world reads a plain
// snapshot each step: a movement direction, whether sprint is held, and the
// one-shot actions (pass, shoot charge/release, switch player) as edges.

export function createInput() {
  const keys = new Set();
  const edges = { pass: false, switchPlayer: false, confirm: false, restart: false, pause: false };
  const input = {
    keys,
    edges,
    shootHeld: false,
    pointer: { x: 0, y: 0, down: false, clicked: false, inside: false },
    attach(target) {
      target.addEventListener('keydown', (ev) => {
        if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(ev.code)) ev.preventDefault();
        if (!ev.repeat) {
          if (ev.code === 'KeyX' || ev.code === 'KeyK') edges.pass = true;
          if (ev.code === 'KeyQ' || ev.code === 'Tab') edges.switchPlayer = true;
          if (ev.code === 'Enter') edges.confirm = true;
          if (ev.code === 'KeyR') edges.restart = true;
          if (ev.code === 'KeyP' || ev.code === 'Escape') edges.pause = true;
          if (ev.code === 'Space') input.shootHeld = true;
        }
        keys.add(ev.code);
      });
      target.addEventListener('keyup', (ev) => {
        keys.delete(ev.code);
        if (ev.code === 'Space') input.shootHeld = false;
      });
      target.addEventListener('pointermove', (ev) => {
        input.pointer.x = ev.clientX;
        input.pointer.y = ev.clientY;
        input.pointer.inside = true;
      });
      target.addEventListener('pointerdown', (ev) => {
        input.pointer.down = true;
        input.pointer.clicked = true;
        edges.confirm = true;
      });
      target.addEventListener('pointerup', () => {
        input.pointer.down = false;
      });
      target.addEventListener('blur', () => {
        keys.clear();
        input.shootHeld = false;
      });
    },
    // Movement direction from the keys currently held, normalised.
    moveDir() {
      let x = 0;
      let y = 0;
      if (keys.has('KeyA') || keys.has('ArrowLeft')) x -= 1;
      if (keys.has('KeyD') || keys.has('ArrowRight')) x += 1;
      if (keys.has('KeyW') || keys.has('ArrowUp')) y -= 1;
      if (keys.has('KeyS') || keys.has('ArrowDown')) y += 1;
      if (x === 0 && y === 0) return { x: 0, y: 0 };
      const len = Math.hypot(x, y);
      return { x: x / len, y: y / len };
    },
    sprint() {
      return keys.has('ShiftLeft') || keys.has('ShiftRight');
    },
    // Called by the game loop after each step so one-shot actions fire once.
    consumeEdges() {
      const out = { ...edges };
      edges.pass = false;
      edges.switchPlayer = false;
      edges.confirm = false;
      edges.restart = false;
      edges.pause = false;
      input.pointer.clicked = false;
      return out;
    },
  };
  return input;
}
