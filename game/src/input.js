// Keyboard and mouse input: WASD/arrows move, mouse aims, hold-release shoots,
// A/D aftertouch bends a shot in flight. Edge presses are reported once per tick.
export function createInput(canvas) {
  const keys = new Set();
  const input = {
    moveX: 0, moveY: 0, sprint: false, aimX: 980, aimY: 385,
    passPressed: false, throughPressed: false, tacklePressed: false,
    slidePressed: false, switchPressed: false, shootHeld: false,
    shootReleased: false, aftertouch: 0, pausePressed: false, mutePressed: false,
    clicked: null, mouseDown: false,
  };
  const pressed = new Set();
  let shootWasHeld = false;

  function toGameCoords(event) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: (event.clientX - rect.left) / rect.width * 1280,
      y: (event.clientY - rect.top) / rect.height * 720,
    };
  }
  window.addEventListener('keydown', (event) => {
    const key = event.key.toLowerCase();
    if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(key)) event.preventDefault();
    if (!keys.has(key)) pressed.add(key);
    keys.add(key);
  });
  window.addEventListener('keyup', (event) => keys.delete(event.key.toLowerCase()));
  canvas.addEventListener('mousemove', (event) => {
    const pos = toGameCoords(event);
    input.aimX = pos.x; input.aimY = pos.y;
  });
  canvas.addEventListener('mousedown', (event) => {
    const pos = toGameCoords(event);
    input.aimX = pos.x; input.aimY = pos.y;
    if (event.button === 0) { input.mouseDown = true; input.clicked = pos; }
    if (event.button === 2) pressed.add('mouse-pass');
  });
  window.addEventListener('mouseup', (event) => {
    if (event.button === 0) input.mouseDown = false;
  });
  canvas.addEventListener('contextmenu', (event) => event.preventDefault());

  /** Snapshot for one simulation tick; call once per frame after stepping. */
  input.poll = () => {
    const left = keys.has('a') || keys.has('arrowleft');
    const right = keys.has('d') || keys.has('arrowright');
    const up = keys.has('w') || keys.has('arrowup');
    const down = keys.has('s') || keys.has('arrowdown');
    input.moveX = (right ? 1 : 0) - (left ? 1 : 0);
    input.moveY = (down ? 1 : 0) - (up ? 1 : 0);
    input.sprint = keys.has('shift');
    input.passPressed = pressed.has('j') || pressed.has('z') || pressed.has('mouse-pass');
    input.throughPressed = pressed.has('e') || pressed.has('l') || pressed.has('c');
    input.tacklePressed = pressed.has('j') || pressed.has('z');
    input.slidePressed = pressed.has('k') || pressed.has('x');
    input.switchPressed = pressed.has(' ') || pressed.has('tab');
    input.pausePressed = pressed.has('p') || pressed.has('escape');
    input.mutePressed = pressed.has('m');
    const shootHeld = input.mouseDown || keys.has('k') || keys.has('x');
    input.shootReleased = shootWasHeld && !shootHeld;
    input.shootHeld = shootHeld;
    shootWasHeld = shootHeld;
    // Aftertouch shares A/D with movement: harmless, since the carrier has already shot.
    input.aftertouch = ((right || keys.has('e')) ? 1 : 0) - ((left || keys.has('q')) ? 1 : 0);
    pressed.clear();
    return input;
  };
  input.takeClick = () => {
    const click = input.clicked;
    input.clicked = null;
    return click;
  };
  return input;
}
