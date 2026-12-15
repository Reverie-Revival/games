# Game standards

How we build games for the Game Shelf. Follow these for every new game, and nudge older games toward them when
you're working on them anyway. They come from what worked across the first ten games.

## 1. The idea comes first

1. Say the idea in one sentence: who you are, what you do, what makes it fun.
2. Have a short design chat: the player, the goal, the obstacles, how it should feel, and what makes it get harder.
3. Then pick the tool. Almost always a 2D browser game (this repo). 3D ideas go to Godot projects outside this repo.
4. Build the smallest playable version, playtest it, then add one thing at a time.
5. Keep it original: genres and mechanics are fine to share, but never copy a game's name, characters, art or levels.
   Check the web for a close copy of the name before building.

## 2. Files and folders

```
<game-name>/          lowercase-with-dashes, also the web address
  index.html          the page: a <canvas>, the help line, the scripts
  style.css           how the page looks
  game.js             the whole game, top to bottom, with comments
  rules.html          (optional) how to play, for games with lots of pick-ups or rules
thumbs/<game-name>/   1, 2 or 4 screenshots (1.jpg ...) for the homepage cabinet
```

- Plain HTML, CSS and JavaScript. No build step, no frameworks, no packages.
- Shared code lives in `shared/`. Every `<script src>` and stylesheet in a page carries a `?v=` tag that
  `tools/stamp-versions.sh` fills in from the file's contents. After editing any script or style file, run it (and
  commit the result): `tools/check.sh` fails if it was skipped. That is what makes a push reach the iPads: the page
  asks for a new address, and `shared/app-update.js` (in every page) reloads the Home Screen app once when it sees one.
  A new page just needs `src="x.js"` written plainly; the script adds the tag.
- Anything from outside (a library, an image, a sound, a font) needs a named yes before it's downloaded, and a review
  like the one in `shared/vendor/peerjs/README.md`. It goes in `shared/vendor/<name>/` with its license, unchanged.

## 3. How game.js is laid out

Read like a book, top to bottom, in numbered sections:

1. **Settings:** every number worth tuning (speeds, lives, timers, difficulty) as a named constant at the top.
2. **Game data:** levels, enemy types, power-ups and upgrades as lists and tables, so new content is a new line.
3. **Canvas setup:** a fixed game size (for example 800 × 600) scaled sharply with `devicePixelRatio`.
4. **Game state:** one place listing everything that changes, including `screen` ("title", "playing", "paused",
   "gameOver" ...).
5. **Input:** keyboard by `event.code`, held keys in a `Set`, one-press actions handled separately.
6. **Update:** the rules, using `dt` (seconds since the last frame, capped at 0.05) so speed is the same on any computer.
7. **Draw:** paint everything, background first, text last.
8. **Helpers**, then **the game loop** with `requestAnimationFrame`, writing `document.body.dataset.state = screen`
   every frame so the touch controller knows which screen is showing.

Comments explain *why*, in plain words, for someone learning. Name things in full words (`enemyFireTimer`, not `eft`).

## 4. Difficulty and levels

- Every level must be harder than the one before, including from one stage's boss into the next stage.
- Harder means something **new** (a new enemy, obstacle or rule), not just more speed. Each level opens with a short
  card saying what's new.
- Stages of about 5 levels with a creative boss on the last one. Bosses are simple and fair: a clear warning before
  each attack, and they only hurt where they visibly are.
- Keep the knobs in a table at the top so tuning after a playtest is a one-number change.

## 5. Screens, saving and sound

- Always have: a title screen ("Press Space to start"), pause (**P**), sound on/off (**M**) and a game-over screen.
- Pause automatically when the window loses focus (single player only).
- Use `shared/game-kit.js` for both (load it before `game.js`):
  - **Saving:** `GameKit.save.load(key, fallback)` and `GameKit.save.store(key, value)`. Start every key with the
    game's folder name (`gloop-patrol-high-score`) so games never overwrite each other's saves.
  - **Sound:** `GameKit.sound.tone(pitch, seconds, shape)` makes beeps in code (no sound files);
    `GameKit.sound.toggle()` on **M**, remembered across the whole shelf. The kit wakes the sound engine on the first
    key press or tap.
  - Older games still carry their own copies; move them to the kit when you're working on that game anyway.
- **Top Scores and stats are shelf-wide.** Save every finished run with `GameKit.scores.add("<game-folder>", { mode, name,
  score, level, stats, players })`, and ask for a name at game over only when `GameKit.scores.qualifies(...)` says the run
  makes a list (a text box over the canvas, like Gloop Patrol's). Then add the game to `GAMES` in `records/records.js`
  (its columns and all-time totals) and link to `../records/index.html?game=<folder>` from the game's help line. Records
  stay in the browser (no accounts or internet); one board per mode, such as 1P to 4P. Team games take names from the
  room, so nobody types.
- Offer a hidden grown-up test unlock for level pickers.

## 6. Touch screens (iPad and phone)

- Use `shared/touch-controls.js`: list the buttons in the game's `index.html`, each sending the same key the
  keyboard would. Use `fullScreen: true`, `opacity: 0.6` and the canvas `aspect`. Movement on the left, actions on
  the right, small pills along the top, and `when: [...]` to show buttons only on some screens.
- Games played by tapping or dragging (like Sizzle Street) can handle pointer events directly instead.
- Test the layout with `?touch=1` at phone and iPad sizes. Phones play sideways.

## 7. Play Together (multiplayer)

For games where several people could play at once:

- Load `../shared/game-link.js` before `game.js`. `GameLink.role()` is "solo", "host" or "client".
- One set of rules for any number of players: keep a `players` list instead of one `player` (playing alone is a team
  of one).
- The **host** runs the game and sends a compact snapshot (plain numbers, well under 15,000 characters) about 20 times
  a second. **Clients** only draw snapshots, move their own ship or character straight away for snappy controls, and
  send their position and button presses back.
- Check every message from another device (type, shape, number ranges, allowed keys). Show names as text only.
- Scale difficulty with a table by team size (see `TEAM_SCALING` in `gloop-patrol/game.js`).
- A game written for one hero can use the "hero record" trick instead of a rewrite: see
  `docs/decisions/2026-12-10-thunder-hero-co-op.md`.
- Add the game to the `GAMES` list in `play-together/lobby.js`. The page address comes from that list only.
- No chat, accounts or stored personal data, ever.

## 8. The homepage

Add a cabinet to `index.html` (copy an existing one): folder link, accent colour, marquee title, tagline, control
chips, and 1, 2 or 4 screenshots in `thumbs/<game-name>/` with the matching `n1`, `n2` or `n4` class. Add a row to
the table in `README.md`.

## 9. Checking our work

This is a light laptop, so checks stay small:

- **Run `tools/check.sh` before every push.** It syntax-checks every JavaScript file, confirms the PeerJS copy is
  unchanged, checks every game has its files, cabinet and screenshots, looks for personal details, and plays the
  scripted game tests. It uses macOS's built-in `jsc`, so nothing needs installing.
- For rules-heavy games, add a scripted test run in `tools/tests/` (see `gloop-patrol.js` and `fake-browser.js`):
  fake screen and keys, no browser, through several levels. Make sure a new test fails on the bug it guards against.
- A few screenshots in hidden Chrome for layout, including `?touch=1` at phone and iPad sizes.
- Then the real test: a family playtest. Say plainly what wasn't tested by hand.

## 10. Kid-friendly and safe

- Friendly characters, no gore, nothing scary beyond cartoon danger.
- No real people, no ads, no links out except back to the Game Shelf.
- No family names, ages or other personal details in any file: this repo is public. Credit a designer as
  "Designed by a kid".
