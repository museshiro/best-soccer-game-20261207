// input.js — keyboard + mouse state, in canvas coordinates.
// One clear job: read the player's controls and hand them to the game.
export function createInput(canvas) {
  const keys = new Set();
  const mouse = { x: 640, y: 360, clicked: false, clickX: 0, clickY: 0, down: false, moved: false };
  let anyKey = false;
  let released = false;

  function keyName(e) {
    return e.key.length === 1 ? e.key.toLowerCase() : e.key;
  }

  window.addEventListener('keydown', (e) => {
    const k = keyName(e);
    if ([' ', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key)) {
      e.preventDefault();
    }
    keys.add(k);
    anyKey = true;
  });
  window.addEventListener('keyup', (e) => keys.delete(keyName(e)));
  window.addEventListener('blur', () => {
    keys.clear();
    mouse.down = false;
  });

  function toCanvas(e) {
    const r = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - r.left) / r.width) * canvas.width,
      y: ((e.clientY - r.top) / r.height) * canvas.height,
    };
  }

  canvas.addEventListener('mousemove', (e) => {
    const p = toCanvas(e);
    mouse.x = p.x;
    mouse.y = p.y;
    mouse.moved = true;
  });
  canvas.addEventListener('mousedown', (e) => {
    const p = toCanvas(e);
    mouse.x = p.x;
    mouse.y = p.y;
    mouse.moved = true;
    mouse.down = true;
    mouse.clicked = true;
    mouse.clickX = p.x;
    mouse.clickY = p.y;
  });
  // mouseup on window: releasing outside the canvas still ends a charge.
  window.addEventListener('mouseup', () => {
    if (mouse.down) released = true;
    mouse.down = false;
  });

  return {
    keys,
    mouse,
    consumeClick() {
      const c = mouse.clicked;
      mouse.clicked = false;
      return c;
    },
    // True once when the mouse button was released since the last call.
    consumeRelease() {
      const r = released;
      released = false;
      return r;
    },
    mouseMoved() {
      return mouse.moved;
    },
    // Drop any pending click / hold so a click that started the match
    // cannot leak into play as a charged shot.
    clearMouse() {
      mouse.clicked = false;
      mouse.down = false;
      released = false;
    },
    // Movement vector from WASD or arrow keys, normalized.
    moveVector() {
      let x = 0;
      let y = 0;
      if (keys.has('a') || keys.has('ArrowLeft')) x -= 1;
      if (keys.has('d') || keys.has('ArrowRight')) x += 1;
      if (keys.has('w') || keys.has('ArrowUp')) y -= 1;
      if (keys.has('s') || keys.has('ArrowDown')) y += 1;
      const len = Math.hypot(x, y);
      if (len > 0) {
        x /= len;
        y /= len;
      }
      return { x, y };
    },
    sprinting() {
      return keys.has('Shift');
    },
    pressed(name) {
      return keys.has(name);
    },
    consumeKey(name) {
      if (keys.has(name)) {
        keys.delete(name);
        return true;
      }
      return false;
    },
    anyKeyPressed() {
      const v = anyKey;
      anyKey = false;
      return v;
    },
  };
}
