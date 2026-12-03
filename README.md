# Word Cascade — Letters Rain, Words Save You

[![make.fun · u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01?utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)
[![rank](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/4Quaranz/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/rank.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)
[![reward](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/4Quaranz/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/reward.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01?utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)

A complete, original word game that plays offline in a desktop browser from its own files — no network request, keyboard and mouse. Built for make.fun's **u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01** bounty ($100, top 10 share the prize).

Letters rain from the sky into your 7-slot rack. Type real words from the rack to clear letters before it overflows — and spot the hidden 7-letter word your opening rack is built from: use all 7 letters in one word for a **CASCADE, +500 points**. Three overflows end the game, and the clock gives you 120 seconds. Longer words score more (length² × 10), quick words in a row build a combo multiplier up to ×3, and every 5 words the rain falls faster.

## Play it

Serve `game/` with any static server and open it in desktop Chrome:

```sh
node serve.ts
# open http://localhost:8080
```

## How to play

- **Build a word:** type letters on the keyboard (only letters sitting in the rack count) or click rack tiles. The word bar above the rack shows what you have so far
- **Submit:** Enter, or click the SUBMIT button. A real word (3–7 letters, from the built-in dictionary of 2,305 words) scores and clears its letters; a word that is not in the dictionary shakes the screen, scores nothing, and breaks your combo
- **Undo:** Backspace drops the last letter back into the rack; Delete (or CLEAR) empties the word bar
- **CASCADE:** use all 7 rack letters in a single word for +500 points and a fresh rain timer — your opening rack always hides one 7-letter word, scrambled
- **Overflow:** a letter that arrives while the rack is full is a strike. Three strikes end the game, as does the clock hitting 0:00
- **Combo:** submit words within 10 seconds of each other to grow the multiplier (up to ×3); a miss or an overflow resets it
- **Level:** every 5 words found, the rain falls faster
- **Pause:** Esc · **Restart after game over:** Space or click

## How it works

A small original 2D canvas game written for this entry, split by job across files — `config.js` (tuning: rack, rain, scoring, colours), `random.js` (seeded RNG so `?seed=` replays the same game), `words.js` (the 2,305-word dictionary and the 7-letter target words), `world.js` (state, rack, falling letters, submit/score/combo/strikes/levels/clock), `input.js` (keyboard + mouse), `render.js` (sky, falling tiles, rack, word bar, HUD, title / pause / game-over screens), `shots.js` (deterministic staged scenes), `main.js` (fixed-timestep loop, state machine, self-test). The screenshots are real renders of the game's own code in a headless browser: the title screen with the rules, a round in progress, a high-score round with a combo running, and the game-over screen. Run `?selftest=1` in the browser for the built-in 10-check play-test.

## Layout

- `main.ts` — the hand-in program: copies `game/` and `screenshots/` to `/output` and writes `dossier.json` with the vendored make.fun library.
- `game/` — the playable game as static files (`index.html` + `src/*.js`).
- `screenshots/` — 4 real renders of the game's own code in a browser (cover first).
- `vendor/makefun-game.ts` — the kit's library, unchanged.
- `shots.json` — which `?shot=` scene each screenshot was taken from.

## License

MIT — see [LICENSE](LICENSE).
