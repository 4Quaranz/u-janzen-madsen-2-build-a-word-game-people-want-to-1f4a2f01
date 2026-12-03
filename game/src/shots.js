// The screenshot scenes behind ?shot=start|play|score|end. Each one plays the real rules
// forward from a fresh world for a fixed number of steps, steered by a simple autopilot
// (look for any word the rack can spell, take its letters, submit it), so the frame is
// what a short game really looks like and the same seed always gives the same frame.

import { STEP } from './config.js';
import { EVENT_OVER } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 6;
const PLAY_SECONDS = 24;
const SCORE_SECONDS = 52;
const END_LIMIT_SECONDS = 600;
const TRY_EVERY_STEPS = 30;

/** Submit one word from the rack when the rack can spell one; false when it cannot. */
function autopilotSubmit(world) {
  const found = world.findWordInRack();
  if (found === null) return false;
  for (const letter of found) {
    if (!world.takeLetter(letter)) return false;
  }
  world.submitWord();
  return true;
}

/**
 * Set `world` to the named scene (start, play, score or end; any other name is start) and
 * return the screen to draw over it and the best score to show.
 */
export function stageShot(name, world) {
  world.reset();
  if (name !== 'play' && name !== 'score' && name !== 'end') {
    for (let index = 0; index < START_SECONDS / STEP; index += 1) world.step(STEP, true);
    return { screen: SCREEN_TITLE, best: 0 };
  }
  if (name === 'end') {
    // Score a few words first, then stop playing and let the rack overflow, so the
    // game-over panel shows a real final score instead of a never-played zero.
    for (let index = 0; index < 15 / STEP; index += 1) {
      world.step(STEP);
      if (index % TRY_EVERY_STEPS === 0) autopilotSubmit(world);
      if (world.state.over) break;
    }
    for (let index = 0; index < END_LIMIT_SECONDS / STEP; index += 1) {
      if (world.step(STEP) & EVENT_OVER) break;
    }
    return { screen: SCREEN_OVER, best: world.state.score };
  }
  const seconds = name === 'score' ? SCORE_SECONDS : PLAY_SECONDS;
  for (let index = 0; index < seconds / STEP; index += 1) {
    world.step(STEP);
    if (index % TRY_EVERY_STEPS === 0) autopilotSubmit(world);
    if (world.state.over) break;
  }
  // The autopilot can lose (three overflows) before the scene ends: show that honestly.
  if (world.state.over) return { screen: SCREEN_OVER, best: world.state.score };
  return { screen: SCREEN_PLAY, best: world.state.score };
}
