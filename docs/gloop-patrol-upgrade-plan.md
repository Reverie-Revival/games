# Gloop Patrol: the big upgrade plan

Written 2026-12-07 from a design advisor's review of the game. Nothing here is built yet. Build one phase at a
time, balance-test and playtest after each, and retune `TEAM_SCALING` after phases 2, 3 and 4.

## Vision
A run-based arcade shooter. Every three levels you fly into a new **sector** with its own look, hazard and rock
layout. Each level teaches one fresh enemy rule, bosses are readable puzzles, chaining kills builds a combo, and
teams earn bonuses for playing together. A level stays equally fair for 1 to 4 players.

## New enemies (one row in `GLOOP_TYPES`, a letter in `LETTER_TO_GLOOP`, a small draw case, a short `rule` string)
| Name | Behavior | First level | Counterplay |
|---|---|---|---|
| Blinker | Invisible and unhittable for 1.5s every 4s | 10 | Wait for it to flash back |
| Shielder | Gloops below it take no damage until it pops | 11 | Kill it first |
| Mender | Heals a neighbour 1 every 3s | 12 | Kill menders first (pierce reaches them) |
| Mimic | Looks like a rock, reveals and fires a 3-shot fan | 13 | Watch for the eye blink |
| Zigzagger | Dives in a sine weave, never aims | 14 | Predictable, wait for the pass |
| Sticky | Its shots slow your ship 1.5s | 15 | Dodge or use a bubble |
| Magnet | Bends your shots sideways (confusing: cut first if needed) | 16 | Shoot from directly under |
| Splitlet | Pops into two weak diving gloops | 17 | Shoot early |
| Rockeater | Dives and eats rocks | 18 | Kill it before your cover goes |

## New bosses (same state-machine style, windup of 0.7s or more, new names added to `BOSS_STATES`)
Existing: Big Gloop 3, Splitter 6, Watcher 9. New: **Drillbit 12** (plunges down a telegraphed column), **Jelly Twins 15**
(two bosses, one health bar, alternating shots), **Conductor 18** (rhythm waves, 4-beat tick), **Rock Hog 21** (eats rocks
and grows), **Storm Cloud 24** (lightning marks a lane, then strikes), **Gloop King 27** (earlier attacks plus a crown
laser). The list repeats tougher after 27.

## Special weapons (one "special" slot per player; works with rapid/double/pierce; about a quarter of the ~7% drops)
Spread Pop (level 4), Homing Bubbles (7), Boomerang (10), Freeze Ray (13), Lightning Chain (16), Rock Painter (19),
Mega Beam (22). Specials give utility, not extra damage, so balance holds.

## Level variety
- **THEMES table**, one per sector (`Math.floor((level - 1) / 3) % themes`): Sparkle Space (now), Candy Nebula, Ice Belt,
  Lava Moon, Ghost Ship, Gloop Garden. Each has colours, star style, rock colour and at most one hazard.
- **ROCK_LAYOUTS table** (`[x, y, width, height, health]` lists): Three Rocks (now), Wall of Eight, Two Fortresses,
  Zigzag, Gap in the Middle, Scattered Pebbles, No Rocks (rare). A wave can name one; otherwise it rotates.

## The "100x" ideas, best first
1. Combo multiplier (S): kills within 2s build x1 to x8, a hit resets it; one shared team combo.
2. Juice pass (S): screen shake, tiny hit-stop, bigger sparks, floating "+score", capped particles, a shake toggle.
3. Between-level choice (M): pick the next sector (harder = more score); team votes.
4. Ship classes (M): Ranger, Tank, Sprinter, Medic.
5. Run modifiers and co-op synergies (M): modifier cards; crossfire bonus damage; team shield when close together.
Later: daily challenge, unlockables from Top Scores stats.

## Build order
1. **Phase 1 (built 2026-12-07, awaiting playtest):** juice (shake, hit-freeze, floating scores; V toggles shake), team combo up to x8, 7 rock layouts, 6 colour themes.
2. **Phase 2:** Blinker, Shielder, Mender, Zigzagger; Spread Pop, Homing Bubbles, Boomerang; Drillbit.
3. **Phase 3:** remaining enemies and weapons, theme hazards one at a time, Jelly Twins, Conductor.
4. **Phase 4:** between-level choice, ship classes, Rock Hog, Storm Cloud, Gloop King.
5. **Phase 5:** run modifiers, co-op synergies, daily challenge, unlockables.

## Risks
Snapshot size (keep one flag number per gloop; test the 4-player worst case under 15,000 characters), balance drift
(teach the balance bot each new rule or play by hand), `game.js` growing past 2,300 lines (consider moving data tables
to `data.js`), the light laptop (cache theme backgrounds, cap particles), and unreadable levels (never introduce a new
enemy, hazard and boss at once). Cut first: daily challenge, Mega Beam, Rock Painter, Storm Cloud, Magnet, Medic.
