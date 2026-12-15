# Thunder Hero: a bigger, richer course (plan, nothing built yet)

**Proposed 2026-12-14.** The kids want Thunder Hero to feel like a full platformer (Mario-like, without Mario's special
parts): more to do in the course, a reason to collect things, every hero's moves mattering, worlds that look like the
boss you are heading for, and difficulty that climbs. Built in slices so each can be played and approved before the next.

## Slice 1: little enemies, and a purpose for coins and collectibles  (BUILT 2026-12-14, awaiting playtest)
- 3 to 4 small enemy kinds scattered along the course: a walker (stomp it or hit it), a flyer (swoops, needs a ranged
  hit or a stomp), a shooter (turret that fires on a timer), and a spiky one (can't be stomped, must be hit or dodged).
  Heroes' own weapons kill them (hammer, shield throw, repulsor, webs, fists).
- Coins buy something: every 100 coins = an extra heart, and a **shop checkpoint** before each boss where coins buy
  hearts, a power-up for the hotbar, or a finisher head start.
- One hidden collectible per stage (three "stars" tucked in secret spots). Collecting them unlocks a bonus (to be agreed).

## Slice 2: each hero's moves matter in the level  (BUILT 2026-12-14, awaiting playtest; shield switches left for later)
- Web Runner: climbs walls (cling and climb tall brick walls) and slings from anchors; high ledges and secret rooms.
- Thunder Hero / Iron Spark: flyers reach sky routes (coin trails, high collectibles, shortcuts over pits).
- Big Smash: smashes cracked walls and heavy blocks. Star Shield: throws to hit far switches and bounce around corners.
- Gaps and obstacles that **need** a specific hero get a second route for everyone else, so no hero is ever stuck.

## Slice 3: themed worlds and a difficulty ramp  (BUILT 2026-12-14, awaiting playtest)
- The 15 or so bosses are grouped into stages; each stage's sky, ground, background, hazards and small enemies match
  its boss (city rooftops, lab, castle, toxic swamp, dark dimension and so on). Original designs only: no real
  characters, logos or trademarks, just the comic-book feel.
- Difficulty: enemy count, speed and gaps scale up stage by stage; early stages stay easy.

## Notes
- The level is one long list (`LAYOUT`) of obstacles; slices add entries and new kinds, so existing saves and Play
  Together keep working. Every new thing must also travel in the Play Together snapshot (size limit about 15,500 chars).
- Each slice gets tests in `tools/tests/` and goes through `tools/check.sh` like the rest.

## What slice 1 became
- Four enemies (`ENEMY_TYPES`, section 1): Grumbler (stomp it), Buzzbot (flies), Spikeback (can't be stomped), Zap Turret
  (fires at you). About 55 along the course, placed by `placeEnemies` from a fixed seed, never near boss arenas, more
  frequent and with tougher kinds later. Every attack goes through `strikeBoss`, which now calls `hitEnemies` first.
- 100 coins = a heart container for the whole team (max 6, kept when you continue). The shop idea was left out for now.
- 13 hidden gems (one per stage) on a small platform above the path; HUD shows gems found; end screens list them.
- Tests: `tools/tests/thunder-hero-enemies.js` (check.sh step 9).

## What slice 2 became
- One feature in each stage (`placeFeatures`): a **tower** (stairs up to a 170-tall wall, with a high ledge of coins and
  sometimes a heart), a **sky ledge** (coins and a power-up, reached by flying, web-slinging, or a friend's head plus a
  double jump), or **cracked blocks** (coins and a power-up inside; any hit of 2+ damage breaks them: Big Smash's punches,
  the hammer's 3-hit finisher, the shield, axe and spear; Big Smash's slam also cracks nearby blocks).
- **Web Runner climbs walls:** hold toward a wall, Up and Down to climb, Jump to kick off, Up at the top to pull up.
- Everyone can still get over every wall by the stairs. Not built: Star Shield switches. Tests: `thunder-hero-course.js`.

## What slice 3 became
- 14 worlds (`THEMES`, `THEME_OF_BOSS`): each stage looks like the boss at its end (meadow, gear works, titan peaks, lab,
  harbor, toxic swamp, carnival night, deep forest, spore jungle, volcano, orbit station, graveyard, clock tower, dark gate).
  A theme is colors plus named shapes (`drawFarLayer`, `drawMidLayer`, `drawAmbient`); sky and ground colors fade across
  each stage border, and a "WORLD n OF 14" banner slides in. All original shapes, no real characters or logos.
- Difficulty: `STAGE_RAMP` makes enemies 6% faster per stage and turrets fire sooner and faster; the tougher kinds and
  pairs already appear later (slice 1). Bosses were already ordered easy to hard.
- Also fixed: the ground is drawn across the whole screen (it was drawn in the scrolled world, so it only showed near the
  start in a screenshot test).
