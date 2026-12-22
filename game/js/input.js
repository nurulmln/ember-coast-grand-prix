// input.js — keyboard and mouse driving: WASD/arrows, Shift drift, E/click item.
// Holding the mouse button accelerates and the pointer's side steers.

export function createInput(canvas) {
  const keys = new Set();
  const input = {
    keys,
    mouseDown: false,
    mouseX: 0.5,
    itemPressed: false,
    confirmPressed: false,
    restartPressed: false,
    pausePressed: false,
    mutePressed: false,
    demoPressed: false,
  };

  window.addEventListener('keydown', (event) => {
    const key = event.key.toLowerCase();
    if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(key)) {
      event.preventDefault();
    }
    if (event.repeat) return;
    keys.add(key);
    if (key === 'e' || key === 'f') input.itemPressed = true;
    if (key === 'enter') input.confirmPressed = true;
    if (key === 'r') input.restartPressed = true;
    if (key === 'p' || key === 'escape') input.pausePressed = true;
    if (key === 'm') input.mutePressed = true;
    if (key === 'd') input.demoPressed = true;
  });
  window.addEventListener('keyup', (event) => {
    keys.delete(event.key.toLowerCase());
  });
  window.addEventListener('blur', () => {
    keys.clear();
    input.mouseDown = false;
  });

  canvas.addEventListener('pointermove', (event) => {
    const rect = canvas.getBoundingClientRect();
    input.mouseX = (event.clientX - rect.left) / rect.width;
  });
  canvas.addEventListener('pointerdown', (event) => {
    const rect = canvas.getBoundingClientRect();
    input.mouseX = (event.clientX - rect.left) / rect.width;
    if (event.button === 0) {
      input.mouseDown = true;
      input.confirmPressed = true;
    }
    if (event.button === 2) input.itemPressed = true;
  });
  window.addEventListener('pointerup', () => {
    input.mouseDown = false;
  });
  canvas.addEventListener('contextmenu', (event) => event.preventDefault());
  canvas.addEventListener('dblclick', () => {
    input.itemPressed = true;
  });

  return input;
}

/** Fold the raw input into one frame of driving controls for the player. */
export function playerControls(input) {
  const keys = input.keys;
  let steer = 0;
  if (keys.has('a') || keys.has('arrowleft')) steer -= 1;
  if (keys.has('d') || keys.has('arrowright')) steer += 1;
  let throttle = 0;
  let brake = 0;
  if (keys.has('w') || keys.has('arrowup')) throttle = 1;
  if (keys.has('s') || keys.has('arrowdown')) brake = 1;
  if (input.mouseDown) {
    throttle = 1;
    const mouseSteer = Math.max(-1, Math.min(1, (input.mouseX - 0.5) * 3.2));
    if (steer === 0) steer = mouseSteer;
  }
  const drift = keys.has('shift') || keys.has(' ');
  return { throttle, brake, steer, drift };
}

/** Clear one-shot button flags after the game loop has read them. */
export function consumeButtons(input) {
  const pressed = {
    item: input.itemPressed,
    confirm: input.confirmPressed,
    restart: input.restartPressed,
    pause: input.pausePressed,
    mute: input.mutePressed,
    demo: input.demoPressed,
  };
  input.itemPressed = false;
  input.confirmPressed = false;
  input.restartPressed = false;
  input.pausePressed = false;
  input.mutePressed = false;
  input.demoPressed = false;
  return pressed;
}
