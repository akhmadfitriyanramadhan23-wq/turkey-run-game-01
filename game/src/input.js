// Keyboard + mouse input. Keys are tracked as a live set; clicks on the
// playfield become a "throw kernel" target (screen coords -> world coords).
// The game polls this module once per frame — no callbacks into game logic.

export const keys = new Set();
export let clickTarget = null; // {x, y} in playfield coords, consumed by main
export let anyKeyPressed = false;
let clickHandler = null;

const PREVENT = new Set(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' ']);

export function initInput(canvas, onFirstGesture) {
  window.addEventListener('keydown', (e) => {
    if (PREVENT.has(e.key)) e.preventDefault();
    if (!e.repeat) {
      keys.add(e.key.length === 1 ? e.key.toLowerCase() : e.key);
      anyKeyPressed = true;
      if (onFirstGesture) onFirstGesture();
    }
  });
  window.addEventListener('keyup', (e) => {
    keys.delete(e.key.length === 1 ? e.key.toLowerCase() : e.key);
  });
  window.addEventListener('blur', () => keys.clear());
  canvas.addEventListener('mousedown', (e) => {
    const rect = canvas.getBoundingClientRect();
    const sx = (e.clientX - rect.left) * (canvas.width / rect.width);
    const sy = (e.clientY - rect.top) * (canvas.height / rect.height);
    clickTarget = { x: sx, y: sy };
    if (onFirstGesture) onFirstGesture();
    if (clickHandler) clickHandler(sx, sy);
  });
}

export function onCanvasClick(fn) { clickHandler = fn; }
export function consumeClick() { const c = clickTarget; clickTarget = null; return c; }

export function axis() {
  let x = 0, y = 0;
  if (keys.has('a') || keys.has('ArrowLeft')) x -= 1;
  if (keys.has('d') || keys.has('ArrowRight')) x += 1;
  if (keys.has('w') || keys.has('ArrowUp')) y -= 1;
  if (keys.has('s') || keys.has('ArrowDown')) y += 1;
  if (x && y) { x *= Math.SQRT1_2; y *= Math.SQRT1_2; }
  return { x, y };
}

export function isSprinting() { return keys.has('Shift'); }
export function isCrouching() { return keys.has('c'); }
export function pressed(key) {
  if (keys.has(key)) { keys.delete(key); return true; }
  return false;
}
