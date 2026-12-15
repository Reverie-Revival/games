# Ideas

Ideas we've talked about but not built. When one starts, move it into a game folder and remove it from here.

## New games

- **Hiccup Hero:** you hiccup-jump on a beat and can only steer.
- **Lost Sock:** escape a spinning washing machine.
- **Cloud Shepherd:** herd little clouds to water thirsty fields.
- **Fridge Night:** the food in the fridge comes alive at night.
- **Pack the Rocket:** fit oddly shaped cargo into a rocket before launch.
- **Campaign strategy game:** a turn-based map with provinces, cities, armies and economy (Solar Conquest is a head
  start for territories, borders, turns and computer players). Build in playable layers: map and moving armies,
  then economy, then computer factions, then generals and spies, with battles worked out from stats.
- **A board game for online play,** inspired by economic board-game genres, not a copy.

## Hero Brawl (a Smash-style fighting mode for the Thunder Hero heroes)

Designed by a kid. Written down 2026-12-14. **Free Fight built 2026-12-14** (`thunder-hero/brawl.js`): 5 arenas, orbs, gold-orb finisher, 1-3 computer fighters with 3 difficulties, solo only. Still to do: teams, Play Together fights, Tournament, per-hero attack tuning with the kids. His list, tidied:

- **Menus:** "Tournament" or "Free Fight", then one of 5 arenas, then your hero. (Tournament rules: to be decided.)
- **Who fights:** with Play Together, people fight each other with their heroes. Alone, you choose the computer's
  hero(es), the difficulty and how many.
- **Teams:** a team option. (The list said up to 4 teams of 10; decided 2026-12-14 to keep it light like Smash: at most 4 fighters in a match, so teams would be 2 v 2 or 2 v 1 v 1.)
- **Attacks:** different attacks and damage for each hero. Buttons to be decided.
- **Health and lives:** a health bar per fighter across the top, everyone starts at 1,000. At 0 you restart with a
  full bar and one life fewer. 3 lives; when you're out you wait for the next round.
- **Power-ups:** an orb falls from the sky about once a minute, alternating between +50 health and +5% damage on
  every attack for 1.5 minutes. Each orb has 50 hidden health, so you must break it to collect it.
- **Gold orb:** now and then a gold orb drifts slowly down (also 50 health). Break it to use your hero's finisher.
- **Arenas (flat, a little wider than the screen so you can fall off either end and lose a life):**
  1. Easy: plain grass. 2. Moderate: one hole in the middle. 3. Medium: three holes. 4. Hard: three wider holes and
  closer edges. 5. Extra hard: no real ground, hopping between blocks in the sky.

Open questions: where it lives (a new mode in Thunder Hero reusing its heroes, finishers and drawing), whether hits
knock fighters back (so the edges matter, like Smash), friendly fire in teams, how many fighters a light laptop or
iPad can draw at once, and whether computers can join a Play Together match.

## Existing games

- **Gloop Patrol:** a "look and play better" pass after the first Play Together playtest.
- **Play Together:** bring more games in (good fits: Lily Pad Leap racing, Thunder Hero co-op, Solar Conquest
  online turns).
- **Solar Conquest:** Medium, Hard and Brutal computer players, a rules page, tablet support (undo button, tap for
  names), neutral armies for 2 players.
- **Santa's Christmas Deliveries:** sound, a rules page, more towns, a Christmas-morning ending; decide whether the
  reindeer upgrades stay.
- **Moonshot Garage:** a reset button (back to the starter rocket and 0 coins).
- **Homepage:** an "Add to Home Screen" tip for a full-screen app feel on iPads.

## Bigger steps, later

- Better art: a curated free art pack, a hired artist, or kids' own drawings (anything downloaded needs a named yes).
- Releasing a finished game on itch.io (free or pay-what-you-want).
- App stores: start with a 2D game; needs a wrapper such as Capacitor and developer accounts.
