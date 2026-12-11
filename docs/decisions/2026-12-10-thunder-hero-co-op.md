# Thunder Hero co-op (2 to 4 players) with Play Together

**Decided 2026-12-10.** Co-op first (everyone runs the same level together). A versus mode is planned next.

## How it works
- Thunder Hero was written for one hero (a global `player`, `lives`, `bag`, `charge`...). Rewriting 4,000 lines was
  risky, so each hero is a **hero record** and `asHero(hero, function)` loads that hero's personal values into those
  same names, runs the function, and saves them back. The rules stay as they were; a solo game is a team of one.
- Same host/client pattern as Gloop Patrol: the host runs the game and sends a snapshot about 20 times a second
  (`buildSnapshot`, section 12 of `game.js`). Clients only draw, and send which keys they hold; the host treats those
  as that hero's keyboard (checked against `HERO_KEYS`).
- Everyone picks their own hero on the select screen and presses Enter; the game starts when all are ready.
- Camera follows whoever is furthest ahead; nobody can be left off-screen on the left. Boss arenas pull everyone in.
- Boss attacks that cover an area hurt every hero in it (`hurtHeroes`); the boss aims at the nearest hero.
- A hero with no hearts is **down**: a grave marks the spot and a teammate standing there for 2 seconds revives them
  with one heart. Beating a boss revives everyone and gives each a heart. All down = game over, host continues.
- Each hero slides down the pole; the level is won when everyone still up has finished.

- If the team scrolls past a grave, the fallen hero rejoins at the screen edge with one heart (no one gets stuck).

## Known limits
- Clients have no "predict my own hero" step yet, so on a slow connection jumps feel a little delayed (Gloop Patrol
  steers its own ship locally; a platformer needs a bigger change to do the same).
- Slam rings and a few small effects are not passed on to other devices.
- Heroes can walk through each other (no pushing).

## Testing
`tools/tests/thunder-hero.js` (part of `tools/check.sh`): solo run to the pole, out-of-hearts and continue, and a team
of 3 with a real second device: ready-up, boss, knock-out, revive, win, snapshot size.

`tools/tests/thunder-hero-adversarial.js` (check.sh step 7) holds the attack tests: hostile messages and snapshots, joining and
leaving mid-fight, frozen shots, floating graves, worst-case snapshot size.
