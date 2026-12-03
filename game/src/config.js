// Every tuning number and colour in one place. The playfield is a fixed 1280x720 logical
// area; the renderer scales it to the window, so no rule below depends on the screen size.

export const FIELD = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** Seconds on the clock when a game starts. */
export const GAME_SECONDS = 120;

/** How many letter tiles the rack holds. */
export const RACK_SLOTS = 7;

/** Shortest word the game accepts. */
export const MIN_WORD = 3;

/** Strikes (a letter arriving with a full rack) before the game ends. */
export const MAX_STRIKES = 3;

/** Bonus for using every rack letter in one word. */
export const CASCADE_BONUS = 500;

/** Points for a word of length L, before the combo multiplier: L * L * 10. */
export const WORD_BASE = 10;

/** Combo multiplier grows 0.25 per word in a row, capped here. */
export const COMBO_STEP = 0.25;
export const COMBO_MAX = 3;

/** A word chain stays alive this long (seconds) between valid words; then the combo resets. */
export const COMBO_WINDOW = 10;

/** Words found before the rain speeds up one level. */
export const WORDS_PER_LEVEL = 5;
export const MAX_LEVEL = 10;

export const RAIN = {
  /** Seconds between falling letters at level 1; each level multiplies by this. */
  interval: 3.2,
  intervalScale: 0.9,
  minInterval: 1.1,
  /** Pixels per second a letter falls at level 1; each level adds this. */
  fallSpeed: 110,
  fallSpeedPerLevel: 12,
};

/** Pixels per second a caught letter slides into its rack slot. */
export const SLOT_SPEED = 900;

/** The rack's top edge: a falling letter that reaches it tries to slot in. */
export const RACK_Y = 560;
export const RACK_X0 = 316;
export const RACK_SLOT = 84;
export const RACK_GAP = 10;

/** On-screen buttons beside the rack, in field coordinates (shared by input and render). */
export const BUTTON_SUBMIT = { x: 990, y: 556, w: 170, h: 40 };
export const BUTTON_CLEAR = { x: 990, y: 606, w: 170, h: 40 };

export const PALETTE = {
  backdrop: '#14101f',
  sky: '#1d1830',
  skyBand: '#221c3a',
  ground: '#241d3d',
  rack: '#2c2450',
  slotEmpty: '#3a2f63',
  tile: '#f2c94c',
  tileText: '#241a05',
  tileUsed: '#6b5a2e',
  falling: '#7fe3f0',
  fallingText: '#08222a',
  wordBar: '#332a5c',
  text: '#f4f0ff',
  muted: '#a89fd0',
  good: '#7ee787',
  bad: '#ff7b72',
  accent: '#f2c94c',
  panel: '#262038',
  panelEdge: '#4a3f7d',
  button: '#f2c94c',
  buttonText: '#241a05',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'word-cascade.best';
