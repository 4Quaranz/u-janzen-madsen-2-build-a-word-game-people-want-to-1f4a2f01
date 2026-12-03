// Boot and the one loop: input is read every frame, the world advances in fixed 1/60 s
// steps (several in a slow frame, none in a fast one), and the renderer paints what is
// there. The game moves between four screens: title, play, paused and game over.
//
// ?seed=N fixes the rain and the opening rack. ?shot=start|play|score|end (with &seed=N)
// stages that scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot. ?selftest=1 runs the built-in rule checks and
// writes them to window.__selftest.
import { BEST_KEY, GAME_SECONDS, STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld, EVENT_OVER } from './world.js';
import { isWord } from './words.js';
import {
  ACTION_BACKSPACE, ACTION_CLEAR, ACTION_CONFIRM, ACTION_PAUSE, ACTION_SUBMIT,
  createInput,
} from './input.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const selftest = params.get('selftest') === '1';
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best score then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, scene.best);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

/** The built-in rule checks (?selftest=1): each names what it proves and passes or fails. */
function runSelftest() {
  const checks = [];
  function check(name, ok) {
    checks.push({ name, ok: !!ok });
  }

  const target = world.state.target;
  const rackSorted = [...world.state.rack].sort().join('');
  check('opening rack is the target word shuffled', rackSorted === [...target].sort().join(''));
  check('dictionary accepts CAT and RAINBOW', isWord('CAT') && isWord('RAINBOW'));
  check('dictionary rejects ZZZ and 2-letter CA', !isWord('ZZZ') && !isWord('CA'));

  for (const letter of target) world.takeLetter(letter);
  const cascade = world.submitWord();
  check('submitting all 7 rack letters is a CASCADE worth 500+',
    (cascade & 8) !== 0 && world.state.score >= 500 && world.state.cascades === 1);
  check('rack is empty after a CASCADE', world.state.rack.every((slot) => slot === null));

  // A nonsense word: the target word spelled backwards is never a word.
  const probe = createWorld(createRandom(42));
  for (const letter of [...probe.state.target].reverse()) probe.takeLetter(letter);
  const invalid = probe.submitWord();
  check('a nonsense word is invalid and resets the combo',
    (invalid & 2) !== 0 && probe.state.combo === 0 && probe.state.score === 0);

  for (const letter of [...probe.state.target].reverse().slice(0, 2)) probe.takeLetter(letter);
  const short = probe.submitWord();
  check('a 2-letter word is too short', (short & 2) !== 0);

  const twin = createWorld(createRandom(99));
  const twin2 = createWorld(createRandom(99));
  for (let index = 0; index < 600; index += 1) twin.step(STEP);
  for (let index = 0; index < 600; index += 1) twin2.step(STEP);
  check('same seed gives the same world after 10 seconds',
    twin.state.target === twin2.state.target
    && twin.state.rack.join('') === twin2.state.rack.join('')
    && twin.state.score === twin2.state.score);

  const slow = createWorld(createRandom(7));
  let over = false;
  for (let index = 0; index < 36000; index += 1) {
    if (slow.step(STEP) & EVENT_OVER) { over = true; break; }
  }
  check('never submitting ends the game by overflow', over && slow.state.overReason === 'overflow');

  const timed = createWorld(createRandom(11));
  timed.state.elapsed = GAME_SECONDS - 0.005;
  timed.step(STEP);
  check('the clock ending the game reports time', timed.state.over && timed.state.overReason === 'time');

  // Two quick words build a combo: try a few seeds until one rack yields two words
  // in a row inside the combo window (a CASCADE on the first word empties the rack,
  // so not every seed can do it).
  let comboOk = false;
  for (let seedTry = 5; seedTry < 20 && !comboOk; seedTry += 1) {
    const combo = createWorld(createRandom(seedTry));
    const first = combo.findWordInRack();
    if (first === null) continue;
    for (const letter of first) combo.takeLetter(letter);
    const firstEvents = combo.submitWord();
    if ((firstEvents & 1) === 0 || combo.state.combo !== 1) continue;
    let second = combo.findWordInRack();
    for (let index = 0; index < 300 && second === null; index += 1) {
      combo.step(STEP);
      second = combo.findWordInRack();
    }
    if (second === null) continue;
    const before = combo.state.score;
    for (const letter of second) combo.takeLetter(letter);
    combo.submitWord();
    comboOk = combo.state.combo === 2 && combo.state.score > before;
  }
  check('two quick words build a combo', comboOk);

  const passed = checks.filter((item) => item.ok).length;
  window.__selftest = { passed, failed: checks.length - passed, checks };
  document.title = `selftest ${passed}/${checks.length}`;
}

function runGame() {
  const input = createInput(canvas, (x, y) => renderer.toField(x, y));
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();

  // Screen readers (and anyone watching the page's text) hear the screen changes and each word.
  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    world.reset();
    accumulator = 0;
    screen = SCREEN_PLAY;
    announce(`Playing. ${GAME_SECONDS} seconds. Type words from the rack.`);
  }

  function endGame() {
    screen = SCREEN_OVER;
    if (world.state.score > best) {
      best = world.state.score;
      saveBest(best);
    }
    announce(`Game over. Score ${world.state.score}. Best ${best}.`);
  }

  function handleLetters() {
    for (const item of input.takeLetters()) {
      if (typeof item === 'string') {
        if (!world.takeLetter(item)) announce(`No ${item} in the rack.`);
      } else if (!world.takeSlot(item.slot)) {
        announce('That tile is empty or already used.');
      }
    }
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_CONFIRM && (screen === SCREEN_TITLE || screen === SCREEN_OVER)) startGame();
    else if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    } else if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      announce('Playing.');
    }
    if (screen !== SCREEN_PLAY) return;
    if (actions & ACTION_BACKSPACE) world.dropLast();
    if (actions & ACTION_CLEAR) world.clearWord();
    if (actions & ACTION_SUBMIT) {
      const events = world.submitWord();
      if (events & 1) announce(`${world.state.lastWord}: +${world.state.lastPoints}. Score ${world.state.score}.`);
      else announce(world.state.feedback);
    }
  }

  function step() {
    if (screen === SCREEN_TITLE) {
      world.step(STEP, true);
      return;
    }
    const events = world.step(STEP);
    if (events & EVENT_OVER) endGame();
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleLetters();
    handleActions();
    if (screen === SCREEN_TITLE || screen === SCREEN_PLAY) {
      while (accumulator >= STEP && (screen === SCREEN_TITLE || screen === SCREEN_PLAY)) {
        step();
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(world.state, screen, best);
  }

  // Leaving the tab pauses a running game rather than letting letters fall unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  // The play-test hook: the live game state, for the headless checks only.
  window.__game = {
    world,
    screen: () => screen,
    best: () => best,
  };

  announce('Word Cascade. Press Space or click to start.');
  requestAnimationFrame(frame);
}

if (selftest) runSelftest();
else if (shot) runShot(shot);
else runGame();
