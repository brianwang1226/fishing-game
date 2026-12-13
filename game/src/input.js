// Keyboard + mouse, read every frame. One-shot presses (cast, hook, confirm,
// pause, shop) are edges: the world takes them once, then they clear.
export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_SHOP = 4;
export const ACTION_MUTE = 8;

export function createInput(canvas, onFirstGesture) {
  const keys = new Set();
  let pointerX = 640;
  let pointerY = 360;
  let pointerDown = false;
  let clicked = false;
  let clickX = 0;
  let clickY = 0;
  let actions = 0;

  function press(action) {
    actions |= action;
    if (onFirstGesture) onFirstGesture();
  }

  window.addEventListener('keydown', (e) => {
    if (e.repeat) return;
    keys.add(e.code);
    if (e.code === 'Space' || e.code === 'Enter') {
      press(ACTION_CONFIRM);
      e.preventDefault();
    }
    if (e.code === 'KeyP' || e.code === 'Escape') press(ACTION_PAUSE);
    if (e.code === 'KeyB') press(ACTION_SHOP);
    if (e.code === 'KeyM') press(ACTION_MUTE); // mute flag, read by main
  });
  window.addEventListener('keyup', (e) => keys.delete(e.code));
  window.addEventListener('blur', () => keys.clear());

  function pointerPos(e) {
    const r = canvas.getBoundingClientRect();
    pointerX = ((e.clientX - r.left) / r.width) * canvas.width;
    pointerY = ((e.clientY - r.top) / r.height) * canvas.height;
  }
  canvas.addEventListener('pointermove', pointerPos);
  canvas.addEventListener('pointerdown', (e) => {
    pointerPos(e);
    pointerDown = true;
    clicked = true;
    clickX = pointerX;
    clickY = pointerY;
    // No ACTION_CONFIRM here: a mouse click is a click, not a keyboard
    // confirm, so clicking the day log never skips to the next day.
    if (onFirstGesture) onFirstGesture();
  });
  window.addEventListener('pointerup', () => { pointerDown = false; });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());

  return {
    // Held state, read every frame.
    held() {
      const left = keys.has('ArrowLeft') || keys.has('KeyA');
      const right = keys.has('ArrowRight') || keys.has('KeyD');
      return {
        move: (right ? 1 : 0) - (left ? 1 : 0),
        castHeld: keys.has('Space') || pointerDown,
        reelHeld: keys.has('Space') || pointerDown,
        pointerX,
        pointerY,
      };
    },
    // One-shot actions since the last take, then cleared.
    takeActions() {
      const a = actions;
      actions = 0;
      return a;
    },
    // A click (pointerdown edge) since the last take, then cleared.
    takeClick() {
      if (!clicked) return null;
      clicked = false;
      return { x: clickX, y: clickY };
    },
  };
}
