// Midnight Kickoff — input.js
// Keyboard and mouse state, polled once per frame. The game reads this
// module instead of listening to events itself, so the autopilot used by
// screenshots can drive the same interface.

const keysDown = new Set();
const pressed = new Set();
let mouseX = 0;
let mouseY = 0;
let mouseClicked = false;
let mouseMovedAt = 0;
let lastGestureAt = 0;

const MOVE_KEYS = {
  ArrowUp: 'up', KeyW: 'up',
  ArrowDown: 'down', KeyS: 'down',
  ArrowLeft: 'left', KeyA: 'left',
  ArrowRight: 'right', KeyD: 'right',
};

export function bindInput(canvas) {
  window.addEventListener('keydown', (event) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(event.code)) {
      event.preventDefault();
    }
    if (!event.repeat) pressed.add(event.code);
    keysDown.add(event.code);
    lastGestureAt = performance.now();
  });
  window.addEventListener('keyup', (event) => {
    keysDown.delete(event.code);
  });
  window.addEventListener('blur', () => {
    keysDown.clear();
  });
  canvas.addEventListener('mousemove', (event) => {
    const rect = canvas.getBoundingClientRect();
    mouseX = ((event.clientX - rect.left) / rect.width) * canvas.width;
    mouseY = ((event.clientY - rect.top) / rect.height) * canvas.height;
    mouseMovedAt = performance.now();
    lastGestureAt = performance.now();
  });
  canvas.addEventListener('mousedown', (event) => {
    const rect = canvas.getBoundingClientRect();
    mouseX = ((event.clientX - rect.left) / rect.width) * canvas.width;
    mouseY = ((event.clientY - rect.top) / rect.height) * canvas.height;
    mouseClicked = true;
    lastGestureAt = performance.now();
    event.preventDefault();
  });
}

/** Movement vector from the held keys, normalised. */
export function moveVector() {
  let x = 0;
  let y = 0;
  if (keysDown.has('ArrowLeft') || keysDown.has('KeyA')) x -= 1;
  if (keysDown.has('ArrowRight') || keysDown.has('KeyD')) x += 1;
  if (keysDown.has('ArrowUp') || keysDown.has('KeyW')) y -= 1;
  if (keysDown.has('ArrowDown') || keysDown.has('KeyS')) y += 1;
  if (x === 0 && y === 0) return { x: 0, y: 0 };
  const len = Math.hypot(x, y);
  return { x: x / len, y: y / len };
}

export function isSprinting() {
  return keysDown.has('ShiftLeft') || keysDown.has('ShiftRight');
}

export function shootHeld() {
  return keysDown.has('Space');
}

export function passPressed() {
  return pressed.has('KeyX') || pressed.has('KeyJ');
}

export function shootPressed() {
  return pressed.has('Space');
}

export function confirmPressed() {
  return pressed.has('Enter') || pressed.has('Space');
}

export function restartPressed() {
  return pressed.has('KeyR');
}

export function anyKeyPressed() {
  return pressed.size > 0 || mouseClicked;
}

/** Where the mouse is, in canvas pixels, and whether it moved recently. */
export function mousePosition() {
  return { x: mouseX, y: mouseY, fresh: performance.now() - mouseMovedAt < 2500 };
}

export function mouseClick() {
  return mouseClicked;
}

export function lastGesture() {
  return lastGestureAt;
}

/** Call at the end of each frame: edge-triggered presses fire once. */
export function endFrame() {
  pressed.clear();
  mouseClicked = false;
}
