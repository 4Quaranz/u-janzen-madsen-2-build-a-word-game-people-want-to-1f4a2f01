// Keyboard and pointer input. Typed letters are queued and taken once by the loop, so a
// keypress between two frames is never lost and never counted twice. Clicks on rack tiles
// feed letters into the word in progress; clicks on the SUBMIT and CLEAR buttons act like
// Enter and Backspace. The loop hands in `toField`, which turns a pointer's client
// position into playfield coordinates (the renderer owns the scale and offset).

import { BUTTON_CLEAR, BUTTON_SUBMIT, RACK_GAP, RACK_SLOT, RACK_X0, RACK_Y } from './config.js';

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_SUBMIT = 4;
export const ACTION_CLEAR = 8;
export const ACTION_BACKSPACE = 16;

function inside(point, rect) {
  return point.x >= rect.x && point.x < rect.x + rect.w
    && point.y >= rect.y && point.y < rect.y + rect.h;
}

export function createInput(target, toField) {
  let actions = 0;
  const letters = [];

  window.addEventListener('keydown', (event) => {
    if (event.code === 'Space' || event.code === 'Enter') {
      if (!event.repeat) {
        actions |= event.code === 'Enter' ? ACTION_SUBMIT : ACTION_CONFIRM;
      }
    } else if (event.code === 'Escape') {
      // Escape alone pauses: P is a game letter (PENGUIN, APPLE, …) and must type.
      if (!event.repeat) actions |= ACTION_PAUSE;
    } else if (event.code === 'Backspace') {
      if (!event.repeat) actions |= ACTION_BACKSPACE;
    } else if (event.code === 'Delete') {
      if (!event.repeat) actions |= ACTION_CLEAR;
    } else if (/^Key[A-Z]$/.test(event.code)) {
      if (!event.repeat) letters.push(event.code.slice(3));
    } else {
      return;
    }
    event.preventDefault();
  });

  target.addEventListener('pointerdown', (event) => {
    const point = toField(event.clientX, event.clientY);
    if (inside(point, BUTTON_SUBMIT)) {
      actions |= ACTION_SUBMIT;
      return;
    }
    if (inside(point, BUTTON_CLEAR)) {
      actions |= ACTION_CLEAR;
      return;
    }
    if (point.y >= RACK_Y && point.y < RACK_Y + RACK_SLOT) {
      const slot = Math.floor((point.x - RACK_X0) / (RACK_SLOT + RACK_GAP));
      if (slot >= 0 && slot < 7 && point.x - RACK_X0 - slot * (RACK_SLOT + RACK_GAP) < RACK_SLOT) {
        letters.push({ slot });
        return;
      }
    }
    actions |= ACTION_CONFIRM;
  });

  return {
    /** The one-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
    /** Typed letters (and clicked rack slots) since the last call, in order. */
    takeLetters() {
      const taken = letters.splice(0, letters.length);
      return taken;
    },
  };
}
