// Keyboard and pointer input for EMBERGARDEN.
// Pointer clicks are queued with their logical (1280x720) coordinates and
// taken once by the loop, so a click between two frames is never lost and
// never counted twice. Keys are one-shot presses the same way.
import { FIELD } from './config.js';

export function createInput(canvas) {
  const mouse = { x: FIELD.width / 2, y: FIELD.height / 2, down: false };
  let click = null;
  const pressed = new Set();

  function toLogical(event) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * FIELD.width,
      y: ((event.clientY - rect.top) / rect.height) * FIELD.height,
    };
  }

  canvas.addEventListener('pointermove', (event) => {
    const p = toLogical(event);
    mouse.x = p.x;
    mouse.y = p.y;
  });
  canvas.addEventListener('pointerdown', (event) => {
    const p = toLogical(event);
    mouse.x = p.x;
    mouse.y = p.y;
    mouse.down = true;
    click = p;
  });
  window.addEventListener('pointerup', () => {
    mouse.down = false;
  });
  window.addEventListener('keydown', (event) => {
    if (event.repeat) return;
    pressed.add(event.code);
    if (['Space', 'ArrowUp', 'ArrowDown'].includes(event.code)) event.preventDefault();
  });
  window.addEventListener('blur', () => {
    mouse.down = false;
    pressed.clear();
  });

  return {
    mouse,
    /** The click since the last call, or null. */
    takeClick() {
      const taken = click;
      click = null;
      return taken;
    },
    /** The key codes pressed since the last call. */
    takePresses() {
      const taken = [...pressed];
      pressed.clear();
      return taken;
    },
  };
}
