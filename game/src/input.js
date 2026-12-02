// Bramblewick Garden — input.js
// Keyboard and pointer input. Held keys steer the gardener; the pointer aims
// the tool; one-shot presses (confirm, sleep, shop, pause, mute, tool picks)
// are queued as bit flags and taken once by the loop, so a press between two
// frames is never lost and never counted twice.

export const ACTION_CONFIRM = 1;
export const ACTION_SLEEP = 2;
export const ACTION_PAUSE = 4;
export const ACTION_MUTE = 8;
export const ACTION_SHOP = 16;
export const ACTION_CYCLE_TOOL = 32;

const LEFT = new Set(['ArrowLeft', 'KeyA']);
const RIGHT = new Set(['ArrowRight', 'KeyD']);
const UP = new Set(['ArrowUp', 'KeyW']);
const DOWN = new Set(['ArrowDown', 'KeyS']);
const CONFIRM = new Set(['Enter', 'Space']);
const SLEEP = new Set(['KeyE']);
const PAUSE = new Set(['KeyP', 'Escape']);
const MUTE = new Set(['KeyM']);
const SHOP = new Set(['KeyB']);
const CYCLE = new Set(['KeyQ', 'Tab']);
const TOOL_KEYS = ['Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5', 'Digit6'];

export function createInput(target) {
  let left = false;
  let right = false;
  let up = false;
  let down = false;
  let useHeld = false;
  let actions = 0;
  /** A tool index picked by a number key, or -1 when none was picked. */
  let toolPick = -1;
  /** Pointer position in CSS pixels relative to the canvas. */
  const pointer = { x: 0, y: 0, seen: false };

  window.addEventListener('keydown', (event) => {
    if (LEFT.has(event.code)) left = true;
    else if (RIGHT.has(event.code)) right = true;
    else if (UP.has(event.code)) up = true;
    else if (DOWN.has(event.code)) down = true;
    else if (CONFIRM.has(event.code)) {
      if (!event.repeat) actions |= ACTION_CONFIRM;
      useHeld = true;
    } else if (SLEEP.has(event.code)) {
      if (!event.repeat) actions |= ACTION_SLEEP;
    } else if (PAUSE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_PAUSE;
    } else if (MUTE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_MUTE;
    } else if (SHOP.has(event.code)) {
      if (!event.repeat) actions |= ACTION_SHOP;
    } else if (CYCLE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_CYCLE_TOOL;
    } else if (TOOL_KEYS.includes(event.code)) {
      if (!event.repeat) toolPick = TOOL_KEYS.indexOf(event.code);
    } else return;
    event.preventDefault();
  });
  window.addEventListener('keyup', (event) => {
    if (LEFT.has(event.code)) left = false;
    else if (RIGHT.has(event.code)) right = false;
    else if (UP.has(event.code)) up = false;
    else if (DOWN.has(event.code)) down = false;
    else if (CONFIRM.has(event.code)) useHeld = false;
  });
  // A key released while the tab is hidden never sends keyup: let go of everything on blur.
  window.addEventListener('blur', () => {
    left = false;
    right = false;
    up = false;
    down = false;
    useHeld = false;
  });
  target.addEventListener('pointermove', (event) => {
    const rect = target.getBoundingClientRect();
    pointer.x = event.clientX - rect.left;
    pointer.y = event.clientY - rect.top;
    pointer.seen = true;
  });
  target.addEventListener('pointerdown', (event) => {
    const rect = target.getBoundingClientRect();
    pointer.x = event.clientX - rect.left;
    pointer.y = event.clientY - rect.top;
    pointer.seen = true;
    useHeld = true;
    actions |= ACTION_CONFIRM;
  });
  window.addEventListener('pointerup', () => {
    useHeld = false;
  });

  return {
    /** Steering as a unit-ish vector: { x: -1..1, y: -1..1 }. */
    steer() {
      const x = (right ? 1 : 0) - (left ? 1 : 0);
      const y = (down ? 1 : 0) - (up ? 1 : 0);
      if (x !== 0 && y !== 0) {
        const inv = 1 / Math.SQRT2;
        return { x: x * inv, y: y * inv };
      }
      return { x, y };
    },
    /** Whether the tool is held down right now (mouse button or Space). */
    useHeld() {
      return useHeld;
    },
    /** The pointer's last position on the canvas, or null before it has moved. */
    pointer() {
      return pointer.seen ? pointer : null;
    },
    /** The one-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
    /** A tool index picked by a number key since the last call, or -1. */
    takeToolPick() {
      const picked = toolPick;
      toolPick = -1;
      return picked;
    },
  };
}
