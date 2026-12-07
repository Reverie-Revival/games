# Game Shelf

Small, original browser games made by a family, free to play with no installs, ads or accounts. Several were
designed by kids. They run on a computer with a keyboard or on an iPad or phone with an on-screen controller, and
Gloop Patrol can be played by up to 4 people on different devices with Play Together.

**Play online:** https://reverie-revival.github.io/games/
**Play from this folder:** double-click `index.html` and pick a game.

| Game | Folder | What it is |
| --- | --- | --- |
| Gloop Patrol | `gloop-patrol/` | Fight wobbly gloops and three bosses, collect power-ups and build your ship your way. 1 player, or 2 to 4 on different devices with Play Together |
| Sizzle Street | `sizzle-street/` | Cook and serve burgers, hot dogs, fries and sodas; works with taps or clicks |
| Thunder Hero | `thunder-hero/` | Side-scrolling platformer: dodge rocks, barrels, trees and spikes, smash boxes for coins, slide down the pole |
| Moonshot Garage | `moonshot-garage/` | Build a rocket from thrusters, bodies, fuel tanks, fins and parachutes and launch it: reach the moon or go KA-BOOM, grab coins on a tiny moon course, then splash down at home without breaking parts |
| Christmas Search and Rescue | `christmas-search-and-rescue/` | Platformer: pick Ruby or Elfred, triple-jump, hover and boost across candy canes in a peppermint forest, blast gingerbread houses with northern lights, dodge pushy snowmen and penguins, find 16 presents and 5 of 8 hidden keys to unlock the Golden Present, then fly home with Santa |
| Lily Pad Leap | `lily-pad-leap/` | Hop Pip the frog across roads and rivers to Lily Lagoon. 7 stages of 5 timed levels, with a boss on every level 5: Bullfrog Boris's bug-eating contest, Gertie the Giant Goose, Chief Chomper's dam, Whirly the Whirlwind, Professor Hoot's lantern, Big Beak, and The Great Flood. Wind, night, crows, storms and floods, 6 lily-pad pick-ups, Pick a Level that unlocks as you go, and a Top Frogs list. Rules are in `lily-pad-leap/rules.html` |
| Santa's Christmas Deliveries | `santas-christmas-deliveries/` | Night-time flight over a glowing city: the sleigh flies itself, you steer and tap down to land softly on rooftops and drop presents down chimneys without waking families. Look after the sleigh and four reindeer with their own personalities, then spend coins on upgrades in the workshop. 3 towns so far |
| Big Swing Baseball | `big-swing-baseball/` | Pick one of six teams and the computer's, then bat: aim the bat, time your swing, and hit singles, doubles, triples and homers, then pitch to the computer by aiming at the corners and mixing up your pitches (fielding comes next) |
| Solar Conquest | `solar-conquest/` | Strategy war in the solar system: 42 territories (moons, asteroids and landmarks like Olympus Mons) across 10 planets and belts, with detailed planet surfaces. Place ships, attack with dice, fortify, earn and trade cards, own whole planets for bonus ships. 2 to 6 players, any mix of humans (one screen) and Easy computer players |

## How the project is laid out

| Path | What it is |
| --- | --- |
| `index.html` | The Game Shelf homepage (one arcade cabinet per game) |
| `<game>/` | One folder per game: `index.html`, `style.css`, `game.js` (some add a rules page or extra files) |
| `thumbs/<game>/` | Screenshots for the homepage cabinets |
| `play-together/` | The multiplayer room (see below) |
| `shared/` | Code every game can use: the touch controller, the game kit (sound and saving), multiplayer and the game link |
| `docs/` | Standards for making games, decision records and ideas |
| `tools/` | `check.sh` (run before every push) and scripted game tests |
| `icons/`, `manifest.webmanifest` | The app icon and settings for "Add to Home Screen" on iPads and phones |

There is no build step and nothing to install: every file is plain HTML, CSS and JavaScript, written to be read and
learned from. To make a new game, start with [`docs/game-standards.md`](docs/game-standards.md).

## Publishing

GitHub Pages serves the `main` branch, so pushing to `main` updates the live site within a minute or two.
Run `tools/check.sh` first.
Check something changed on the live site before telling anyone it's up.

## Play Together (multiplayer on different devices)

`play-together/index.html` is the room where everyone meets. One person hosts and gets a 5-letter code, everyone else
joins with the code, the host lets each person in, then picks a game and it opens on every device.

- `shared/multiplayer.js`: rooms, codes, letting people in, and all the safety rules
- `shared/game-link.js`: lets a game inside the room talk to the other devices
- `shared/vendor/peerjs/`: our frozen, checked copy of PeerJS, which introduces the devices (see its README)

To make another game work with Play Together, add it to the `GAMES` list at the top of `play-together/lobby.js` and
give it a game link like Gloop Patrol's (section 13 of `gloop-patrol/game.js`). It needs the internet, and the host's
game window should stay on screen while playing.
