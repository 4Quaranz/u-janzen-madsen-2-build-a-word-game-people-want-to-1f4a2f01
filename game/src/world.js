// The game's rules and state, with no drawing and no browser in it: the rack, the falling
// letters, the word in progress, scoring, combos, strikes, levels and the clock. step()
// advances one fixed step and returns what happened as bit flags, so the caller can react
// without the world knowing about screens or sound. Nothing here allocates after
// createWorld returns, except the small feedback strings the renderer reads.

import {
  CASCADE_BONUS, COMBO_MAX, COMBO_STEP, COMBO_WINDOW, GAME_SECONDS,
  MAX_LEVEL, MAX_STRIKES, MIN_WORD, RACK_SLOTS, RACK_Y, RAIN, SLOT_SPEED,
  WORD_BASE, WORDS_PER_LEVEL,
} from './config.js';
import { LETTER_WEIGHTS, TARGET_WORDS, WORDS, isWord } from './words.js';

export const EVENT_WORD = 1;
export const EVENT_INVALID = 2;
export const EVENT_STRIKE = 4;
export const EVENT_CASCADE = 8;
export const EVENT_LEVEL = 16;
export const EVENT_OVER = 32;

const WEIGHT_TOTAL = Object.values(LETTER_WEIGHTS).reduce((sum, w) => sum + w, 0);
const WEIGHT_LETTERS = Object.keys(LETTER_WEIGHTS);
const FALL_POOL = 24;

/** A falling letter, drawn from the weighted letter bag. */
function drawLetter(random) {
  let roll = random() * WEIGHT_TOTAL;
  for (const letter of WEIGHT_LETTERS) {
    roll -= LETTER_WEIGHTS[letter];
    if (roll <= 0) return letter;
  }
  return 'E';
}

/** Pick a word from the list whose letters fit the rack; null when none fits. */
function findWordInRack(rack, random) {
  const letters = rack.filter((slot) => slot !== null);
  const counts = {};
  for (const letter of letters) counts[letter] = (counts[letter] ?? 0) + 1;
  const pool = [];
  for (const word of WORDS) {
    if (word.length < MIN_WORD) continue;
    const left = { ...counts };
    let fits = true;
    for (const letter of word) {
      if (!left[letter]) { fits = false; break; }
      left[letter] -= 1;
    }
    if (fits) pool.push(word);
  }
  if (pool.length === 0) return null;
  return pool[Math.floor(random() * pool.length)];
}

export function createWorld(random) {
  const rack = new Array(RACK_SLOTS).fill(null);
  const falling = [];
  for (let index = 0; index < FALL_POOL; index += 1) {
    falling.push({ active: false, letter: 'A', x: 0, y: 0, speed: 0, slot: -1, sliding: false });
  }
  const word = [];
  const state = {
    rack, falling, word,
    score: 0, combo: 0, bestCombo: 0, comboTimer: 0,
    strikes: 0, level: 1, wordsFound: 0, cascades: 0,
    timeLeft: GAME_SECONDS, elapsed: 0, rainTimer: RAIN.interval,
    target: '', targetFound: false, over: false, overReason: '',
    feedback: '', feedbackKind: '', feedbackUntil: 0,
    lastWord: '', lastPoints: 0, bestWord: '',
  };

  function freeTile() {
    for (let index = 0; index < falling.length; index += 1) {
      if (!falling[index].active) return falling[index];
    }
    return null;
  }

  function emptySlot() {
    for (let index = 0; index < RACK_SLOTS; index += 1) {
      if (rack[index] === null) return index;
    }
    return -1;
  }

  function seedRack() {
    const target = TARGET_WORDS[Math.floor(random() * TARGET_WORDS.length)];
    const letters = target.split('');
    for (let index = letters.length - 1; index > 0; index -= 1) {
      const swap = Math.floor(random() * (index + 1));
      [letters[index], letters[swap]] = [letters[swap], letters[index]];
    }
    for (let index = 0; index < RACK_SLOTS; index += 1) rack[index] = letters[index];
    state.target = target;
    state.targetFound = false;
  }

  function reset() {
    for (let index = 0; index < RACK_SLOTS; index += 1) rack[index] = null;
    for (const tile of falling) { tile.active = false; tile.sliding = false; tile.slot = -1; }
    word.length = 0;
    state.score = 0;
    state.combo = 0;
    state.bestCombo = 0;
    state.comboTimer = 0;
    state.strikes = 0;
    state.level = 1;
    state.wordsFound = 0;
    state.cascades = 0;
    state.timeLeft = GAME_SECONDS;
    state.elapsed = 0;
    state.rainTimer = RAIN.interval;
    state.over = false;
    state.overReason = '';
    state.feedback = '';
    state.feedbackKind = '';
    state.feedbackUntil = 0;
    state.lastWord = '';
    state.lastPoints = 0;
    state.bestWord = '';
    seedRack();
  }

  function rainInterval() {
    return Math.max(RAIN.minInterval, RAIN.interval * (RAIN.intervalScale ** (state.level - 1)));
  }

  function fallSpeed() {
    return RAIN.fallSpeed + RAIN.fallSpeedPerLevel * (state.level - 1);
  }

  function spawnLetter() {
    const tile = freeTile();
    if (tile === null) return;
    tile.active = true;
    tile.sliding = false;
    tile.slot = -1;
    tile.letter = drawLetter(random);
    tile.x = 60 + random() * 1160;
    tile.y = -50;
    tile.speed = fallSpeed() * (0.9 + random() * 0.2);
  }

  function say(text, kind, seconds) {
    state.feedback = text;
    state.feedbackKind = kind;
    state.feedbackUntil = state.elapsed + seconds;
  }

  /** Take the letter sitting in rack `slot` into the word; false when empty or used. */
  function takeSlot(slot) {
    if (slot < 0 || slot >= RACK_SLOTS || rack[slot] === null) return false;
    if (word.some((held) => held.slot === slot)) return false;
    word.push({ letter: rack[slot], slot });
    return true;
  }

  /** Take a rack letter into the word in progress; returns false when it is not there. */
  function takeLetter(letter) {
    for (let index = 0; index < RACK_SLOTS; index += 1) {
      if (rack[index] === letter && !word.some((held) => held.slot === index)) {
        word.push({ letter, slot: index });
        return true;
      }
    }
    return false;
  }

  /** Drop the last letter of the word in progress back into the rack. */
  function dropLast() {
    word.pop();
  }

  /** Clear the word in progress, returning its letters to the rack. */
  function clearWord() {
    word.length = 0;
  }

  function wordText() {
    return word.map((held) => held.letter).join('');
  }

  /**
   * Submit the word in progress. A real word scores, clears its letters and grows the
   * combo; using every rack letter is a CASCADE. Anything else is invalid and resets
   * the combo. Returns the event flags.
   */
  function submitWord() {
    const text = wordText();
    if (text.length < MIN_WORD) {
      say(`Too short — words need ${MIN_WORD}+ letters`, 'bad', 1.6);
      word.length = 0;
      return EVENT_INVALID;
    }
    if (!isWord(text)) {
      say(`"${text}" is not in the dictionary`, 'bad', 1.6);
      state.combo = 0;
      state.comboTimer = 0;
      word.length = 0;
      return EVENT_INVALID;
    }
    const usedAll = word.length === RACK_SLOTS;
    const multiplier = Math.min(COMBO_MAX, 1 + COMBO_STEP * state.combo);
    const points = Math.round(text.length * text.length * WORD_BASE * multiplier)
      + (usedAll ? CASCADE_BONUS : 0);
    state.score += points;
    state.lastWord = text;
    state.lastPoints = points;
    if (state.bestWord === '' || text.length > state.bestWord.length) state.bestWord = text;
    state.wordsFound += 1;
    state.combo += 1;
    state.bestCombo = Math.max(state.bestCombo, state.combo);
    state.comboTimer = COMBO_WINDOW;
    for (const held of word) rack[held.slot] = null;
    word.length = 0;
    if (text === state.target) state.targetFound = true;
    let events = EVENT_WORD;
    if (usedAll) {
      state.cascades += 1;
      state.rainTimer = rainInterval();
      say(`CASCADE! ${text} — all 7 letters! +${points}`, 'good', 2.2);
      events |= EVENT_CASCADE;
    } else {
      say(`+${points}  ${text}${state.combo > 1 ? `  ·  combo x${multiplier.toFixed(2)}` : ''}`, 'good', 1.6);
    }
    const nextLevel = Math.min(MAX_LEVEL, 1 + Math.floor(state.wordsFound / WORDS_PER_LEVEL));
    if (nextLevel > state.level) {
      state.level = nextLevel;
      say(`Level ${state.level} — the rain falls faster!`, 'good', 2);
      events |= EVENT_LEVEL;
    }
    return events;
  }

  /**
   * One fixed step. Falling letters slide into the first empty rack slot; one that
   * arrives with a full rack is a strike. The clock runs out or the third strike
   * ends the game. With `harmless` set (the title screen's backdrop) letters still
   * fall and slot in, but a full rack costs no strike and the clock does not run.
   */
  function step(dt, harmless = false) {
    let events = 0;
    if (state.over) return events;
    state.elapsed += dt;
    state.timeLeft = harmless ? GAME_SECONDS : Math.max(0, GAME_SECONDS - state.elapsed);
    if (state.comboTimer > 0) {
      state.comboTimer -= dt;
      if (state.comboTimer <= 0) state.combo = 0;
    }

    state.rainTimer -= dt;
    if (state.rainTimer <= 0) {
      spawnLetter();
      state.rainTimer += rainInterval();
    }

    for (const tile of falling) {
      if (!tile.active) continue;
      if (tile.sliding) {
        const slotX = 316 + tile.slot * (84 + 10);
        const dx = slotX - tile.x;
        const move = SLOT_SPEED * dt;
        if (Math.abs(dx) <= move) {
          tile.x = slotX;
          tile.y = RACK_Y;
          tile.active = false;
          tile.sliding = false;
          rack[tile.slot] = tile.letter;
        } else {
          tile.x += Math.sign(dx) * move;
          tile.y += (RACK_Y - tile.y) * Math.min(1, dt * 8);
        }
        continue;
      }
      tile.y += tile.speed * dt;
      if (tile.y < RACK_Y) continue;
      const slot = emptySlot();
      if (slot === -1) {
        tile.active = false;
        if (harmless) continue;
        state.strikes += 1;
        state.combo = 0;
        state.comboTimer = 0;
        say(`OVERFLOW! The rack was full — strike ${state.strikes} of ${MAX_STRIKES}`, 'bad', 2);
        events |= EVENT_STRIKE;
        if (state.strikes >= MAX_STRIKES) {
          state.over = true;
          state.overReason = 'overflow';
          events |= EVENT_OVER;
        }
      } else {
        tile.sliding = true;
        tile.slot = slot;
      }
    }

    if (state.timeLeft <= 0 && !state.over && !harmless) {
      state.over = true;
      state.overReason = 'time';
      events |= EVENT_OVER;
    }
    return events;
  }

  reset();
  return {
    state, reset, step, takeLetter, takeSlot, dropLast, clearWord, wordText, submitWord,
    findWordInRack: () => findWordInRack(rack, random),
  };
}
