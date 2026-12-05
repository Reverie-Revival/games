// LILY PAD LEAP — Steps 1 to 6
// Help Pip the frog hop from the bottom meadow all the way up to Lily Lagoon.
// Dodge the traffic on the roads, ride logs and lily pads across the rivers,
// and flick your tongue (Space) to snap up bugs for bonus points:
//   fly = 10, dragonfly = 25, golden firefly = 100 (it only shows up sometimes).
//
// Step 1: hopping, roads, rivers, the tongue and bugs, 5 hearts.
// Step 2: the up and down arrows TURN Pip first if Pip faces sideways (see
//   TURN_FIRST). Plus the Top Frogs lists with your names.
// Step 3: STAGES. Each stage has 5 levels, and level 5 is a BOSS. Every
//   level starts with a card that says what's new. Every level has a timer,
//   so no sitting around eating flies all day! Plus 6 pick-ups that float by
//   on the lily pads. (The rules page, rules.html, explains them all.)
//   Stage 1 is Sunny Meadow, and its boss is Bullfrog Boris.
// Step 4: Stage 2, Busy Farm Road: motorbikes, geese that honk you back,
//   rolling hay bales, hay wagons, and the boss Gertie the Giant Goose.
// Step 5: Stage 3, Beaver Creek: beavers that tail-slap you off logs, logs
//   that get chewed shorter, logs that dive under the water, and the boss
//   Chief Chomper, whose dam you take apart with your tongue.
// Step 6: Stages 4 to 7, the rest of the game!
//   4. Windy Day: gusts push Pip sideways and shove the rafts around;
//      tumbleweeds. Boss: Whirly the Whirlwind and the one golden lily pad.
//   5. Night Pond: it's dark (see by Pip's glow, headlights and fireflies);
//      bats. Boss: Professor Hoot's spotlight eyes and the lantern.
//   6. Crow Country: crows swoop (shadow first!) and strafe along rows.
//      Boss: Big Beak, who dives at you and likes his tail tickled.
//   7. Stormy Lagoon: rain, lightning strikes and roads that flood into
//      rivers. Boss: The Great Flood, rising row by row.
//   Plus "Pick a Level": play any level you've reached. Levels unlock as
//   you beat them. (Grown-ups testing the game: on the Pick a Level
//   screen, type the letters T E S T to unlock every level for now.
//   Test games don't go on the Top Frogs list.)
//
// How the code is organized:
//   1. Settings               6. Sounds
//   2. Stages and levels      7. Drawing the world
//   3. The frog               8. Drawing the frog, bugs and pick-ups
//   3b. Top Frogs list        9. Screens and the scoreboard
//   4. Bugs and the tongue   10. The game loop
//   4b. Pick-ups
//   4c. Boss 1: Bullfrog Boris
//   4d. Geese, and Boss 2: Gertie the Giant Goose
//   4f. Beavers, chewed and diving logs, and Boss 3: Chief Chomper
//   4g. Wind, floods, night, crows, lightning, and Bosses 4 to 7
//   5. Input

"use strict";

// ---------------------------------------------------------------------------
// 1. SETTINGS
// ---------------------------------------------------------------------------
// Change these numbers to make the game feel different. Try it!
const WIDTH = 800;
const HEIGHT = 600;
const TILE = 50;                 // one hop is one tile (50 pixels)
const ROWS = HEIGHT / TILE;      // 12 rows from top to bottom
const START_LIVES = 5;
const MAX_LIVES = 7;             // hearts can't go higher than this
const HOP_TIME = 0.13;           // seconds one hop takes
const TONGUE_REACH = 110;        // how far the tongue stretches (about 2 hops)
const TONGUE_TIME = 0.26;        // seconds for the tongue to go out and back
const CATCH_RADIUS = 20;         // how close a bug must be to the tongue
const BUG_COUNT = 5;             // flies and dragonflies buzzing at once
const DRAGONFLY_CHANCE = 0.3;    // 3 in 10 new bugs are dragonflies
const GOLDEN_EVERY = 18;         // seconds between golden fireflies
const OOPS_TIME = 1.0;           // seconds of BONK or SPLASH before you try again
const CROSS_TIME = 1.8;          // seconds of cheering when you finish a level
const STAGE_CLEAR_TIME = 3.5;    // seconds of cheering when you beat a boss
const CARD_AUTO_GO = 8;          // the level card starts the level by itself after this
const TIME_BONUS = 2;            // points for every second left on the timer
const STAGE_BONUS = 500;         // points for beating a boss
const MIN_GAP = 70;              // smallest gap between two cars or two logs
const LEVELS_PER_STAGE = 5;
const SOUND_VOLUME = 0.12;
const SCORES_KEY = "lily-pad-leap-top-frogs";
const NAME_KEY = "lily-pad-leap-last-name";
const PROGRESS_KEY = "lily-pad-leap-progress";
// Stages that aren't built yet, shown as "coming soon" on Pick a Level.
// Take a name off this list when its stage gets built.
const COMING_SOON = [];   // every stage is built now!
const TOP_LIST_SIZE = 5;         // how many names on each Top Frogs list

// If an arrow is true here, pressing it while Pip faces another way only
// turns Pip around. Press it again to hop. Make all four true to turn first
// in every direction, or all false to always hop right away.
const TURN_FIRST = { up: true, down: true, left: false, right: false };

// The bugs Pip loves to eat. `contest` is how much each one counts in
// Bullfrog Boris's bug-eating contest.
const BUGS = {
  fly:       { points: 10,  speed: 45,  contest: 1 },            // slow and buzzy
  dragonfly: { points: 25,  speed: 120, contest: 1 },            // zips around fast
  firefly:   { points: 100, speed: 60,  contest: 3, life: 8 },   // golden! gone in 8 seconds
};

// Pick-ups float by on the lily pads. Hop onto that pad to grab one.
// `chance` is how often each kind shows up compared to the others.
// `time` is how many seconds it lasts (if it wears off).
const PICKUP_EVERY = 10;    // seconds between pick-ups
const PICKUP_STAYS = 14;    // seconds before a pick-up sinks away
const PICKUPS = {
  lotus:  { name: "Golden Lotus", says: "+50 points!", chance: 30 },
  heart:  { name: "Heart", says: "An extra heart!", chance: 8 },
  bubble: { name: "Bubble", says: "It saves you from one bonk or splash", chance: 20 },
  tongue: { name: "Super Tongue", says: "Your tongue reaches twice as far!", chance: 18, time: 10 },
  snail:  { name: "Snail Shell", says: "Everything slows down!", chance: 12, time: 5 },
  honey:  { name: "Honey Drop", says: "Bugs fly over to you!", chance: 12, time: 8 },
};
const SNAIL_SLOW = 0.4;     // with the Snail Shell, things move at 40% speed

// Bullfrog Boris, the Stage 1 boss (section 4c).
const BORIS_CONTEST = 8;      // eat this many bugs before Boris does
const BORIS_EATS_EVERY = 4;   // Boris tries to grab a bug about this often (seconds)
const BORIS_REACH = 230;      // how far Boris's tongue reaches
const BORIS_TONGUE_TIME = 0.5;
const BOSS_BUG_COUNT = 8;     // more bugs buzz around during the contest

// Geese waddle back and forth on the grass in Stage 2. Bump one and HONK!
// Pip gets pushed back one row (which might be into the road...).
const GOOSE_HIT = 24;         // how close Pip can get before the goose notices

// Gertie the Giant Goose, the Stage 2 boss (section 4d).
const GERTIE_ROW = 6;         // the meadow she guards (it must be a meadow!)
const GERTIE_SPEED = 45;      // how fast she waddles
const GERTIE_CORN = 3;        // feed her this many golden corn cobs
const GERTIE_HIT = 40;        // bump into her closer than this and BONK
const SPIT_SPEED = 520;       // how fast spat-out corn flies
const SPIT_RANGE = 340;       // how far Pip can spit it

// Stage 3: beavers sit on some logs. They raise their tail (that's your
// warning!), then SLAP the water. Standing near the beaver when it slaps
// sends you into the creek.
const BEAVER_CYCLE = 3.6;     // seconds for one idle-warn-slap-rest cycle
const BEAVER_REACH = 46;      // how close to the beaver the slap reaches (pixels)
const CHEW_MAX = 0.55;        // a chewed log loses up to this much of its length
// Diving logs: they shiver for a moment, then sink out of sight, then pop back up.
const DIVE_CYCLE = 5;         // seconds for one up-shiver-sunk cycle

// Chief Chomper, the Stage 3 boss (section 4f): his dam fills one row.
const DAM_ROW = 1;            // the row the dam is on (it must be a dam() lane)
const CHOMPER_SPEED = 38;     // how fast he waddles along his dam
const CHOMPER_GUARD = 55;     // a stick this close to him can't be pulled
const STICKS_TO_PULL = 3;     // pull this many loose sticks to break the dam
const STICK_CATCH = 28;       // how close the tongue must be to a stick

// Stage 4: wind. Leaves blow for a moment (your warning), then the gust
// pushes Pip one square sideways.
const WIND_WARN = 1.3;        // seconds of blowing leaves before a gust
const WHIRLY_SPEED = 85;      // how fast Whirly the Whirlwind roams
const WHIRLY_HIT = 36;        // how close she has to get to spin you back

// Stage 5: night. Boss: Professor Hoot's spotlight eyes.
const HOOT_BEAM = 52;         // how big each spotlight is (pixels from its middle)
const FIREFLIES_FOR_LANTERN = 5;   // catch this many golden fireflies to light the lantern

// Stage 6: crows. A shadow grows on the ground, then the crow lands on it.
const CROW_WARN = 1.3;        // seconds from shadow to swoop
const CROW_HIT = 36;          // standing this close to the shadow's middle gets you pecked
const STRAFE_WARN = 1.1;      // seconds of red stripe before a crow flies along a row
const STRAFE_SPEED = 720;     // how fast the strafing crow flies
const BEAK_WARN = 1.5;        // Big Beak's shadow shows this long before he lands
const BEAK_HIT = 46;          // how close to his landing spot gets you pecked
const BEAK_REST = 4.5;        // seconds he rests on the ground (tickle his tail!)
const BEAK_TAIL = 52;         // how far behind his middle his tail feathers are
const TICKLES_NEEDED = 3;

// Stage 7: storms. Roads flood (warning first), and lightning strikes.
const FLOOD_WARN = 2;         // seconds the water creeps in before it floods
const FLOOD_DRAIN = 1.6;      // seconds of draining before the road comes back
const BOLT_WARN = 1.3;        // seconds from yellow ring to lightning bolt
const BOLT_HIT = 40;          // standing this close to the ring's middle gets you zapped

// Things that drive along the roads. `tiles` is how long each one is.
const VEHICLES = {
  scooter: { tiles: 1,   colors: ["#ff6b6b", "#4dabf7", "#ffd43b"] },
  car:     { tiles: 1.6, colors: ["#e63946", "#3a86ff", "#ffb703", "#8e5bd6"] },
  tractor: { tiles: 1.8, colors: ["#d62828"] },
  truck:   { tiles: 2.6, colors: ["#fdf6ec"] },   // the ice cream truck
  motorbike: { tiles: 1.2, colors: ["#212529", "#c92a2a", "#1864ab"] },   // super fast!
  hay:       { tiles: 1,   colors: ["#f2c94c"] },   // a round hay bale, rolling down a dirt track
  haywagon:  { tiles: 3.4, colors: ["#2b8a3e"] },   // a tractor pulling a big wagon of hay
  tumbleweed: { tiles: 1,  colors: ["#b08d57"] },   // a rolling bush of dry twigs
  bat:        { tiles: 0.9, colors: ["#2b2b3a"] },   // flits along the dark grass
};

const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");
canvas.width = WIDTH;
canvas.height = HEIGHT;

function clamp(value, low, high) {
  return Math.max(low, Math.min(high, value));
}

function randomInt(n) {
  return Math.floor(Math.random() * n);   // 0, 1, 2 ... up to n - 1
}

function makeRandom(seed) {
  // A tiny random number maker. The same seed always gives the same numbers,
  // so the grass and flowers look the same every time you play.
  return function () {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---------------------------------------------------------------------------
// 2. STAGES AND LEVELS
// ---------------------------------------------------------------------------
// Every level is a list of 12 lanes, one per row, from the TOP of the screen
// (row 0) to the BOTTOM (row 11). These little helpers make lanes:
//   goal()   Lily Lagoon, where Pip wants to go (always row 0)
//   meadow() safe grass to rest on
//   meadow(geese, speed)  grass with geese waddling on it. Not so safe!
//   start()  where Pip begins (always row 11)
//   road(what, how many, speed, direction)   cars drive by. Don't get bonked!
//   logs(size, how many, speed, direction)   ride the logs, or SPLASH!
//       Stage 4 to 7 levels can also have extras, written next to `lanes:`:
//         wind:   { every: 7, lanes: true, double: true }   gusts every ~7 seconds
//         night:  { dark: 0.8, pip: 90, car: 40, logs: 0.4 } darkness (0 to 1), and
//                 how far Pip's, the cars' and the logs' lights shine
//         crows:  { every: 6, pairs: true, strafe: 8 }       swooping crows
//         storm:  { strikes: 8 }                             rain, plus lightning every ~8s
//         fireflyEvery: 7                                    seconds between golden fireflies
//       logs() can take one more thing, in curly braces, for Stage 3 tricks:
//         { beavers: true }  beavers sit on some of the logs and tail-slap you
//         { chew: true }     the logs get chewed shorter as they float along
//         { dive: true }     the logs shiver, then sink for a moment, then pop back up
//         (you can use more than one, like { chew: true, dive: true })
//   pads(size, how many, speed, direction)   ride the lily pads, or SPLASH!
// `direction` is 1 for moving right, -1 for moving left. Speed is pixels per
// second. `size` is how many tiles long each log or group of lily pads is.
// A good rule: never put a river right next to a road. It's too hard to
// wait for a log while standing in traffic! (Maybe in a later stage...)
// Another rule: every level should be at least as hard as the one before
// it, even from the last level of one stage to the first of the next.
// Rolling hay bales use road("hay", ...), and get a dirt track instead of a road.
function goal()   { return { type: "goal" }; }
function meadow(geese, gooseSpeed) { return { type: "meadow", geese: geese || 0, gooseSpeed: gooseSpeed || 45 }; }
// A dam fills a whole row in Stage 3's boss level. It's grass once the dam breaks.
function dam() { return { type: "meadow", geese: 0, gooseSpeed: 45, dam: true }; }

// Stage 7 floods. Wrap any lane in one of these, and it turns into a river
// of logs for a while:
//   floodCycle(lane, river, offset, dry)  floods again and again. `dry` is how
//       many seconds it stays a normal lane; `offset` makes lanes flood at
//       different times. `river` is { size, count, speed, dir } for the logs.
//   floodOnce(lane, river, at)  floods ONCE, `at` seconds into the level, and
//       stays flooded (that's the boss level, The Great Flood).
function floodCycle(lane, river, offset, dry) {
  lane.flood = { mode: "cycle", river, offset: offset || 0, dry: dry || 8, wet: 6, phase: "dry", pt: 0 };
  return lane;
}
function floodOnce(lane, river, at) {
  lane.flood = { mode: "once", river, at, phase: "dry", pt: 0 };
  return lane;
}
// Which kind of floor a road is painted with: dusty paths and grass for
// some of the new things that drive or fly along a "road".
const VEHICLE_LOOK = { hay: "dirt", tumbleweed: "dirt", bat: "grass" };
function lookOf(lane) {
  return lane.type === "road" ? VEHICLE_LOOK[lane.vehicle] || "asphalt" : null;
}
function start()  { return { type: "start" }; }
function road(vehicle, count, speed, dir)  { return { type: "road", vehicle, count, speed, dir }; }
function logs(size, count, speed, dir, extra) { return Object.assign({ type: "river", ride: "log", size, count, speed, dir }, extra); }
function pads(size, count, speed, dir, extra) { return Object.assign({ type: "river", ride: "lilypads", size, count, speed, dir }, extra); }

// Each stage has 5 levels. For each level:
//   title    its name, shown on the card at the start
//   news     what's new, shown on the card (so you know what's coming!)
//   time     seconds on the timer. It gets shorter as the levels go up.
//   pickups  true if pick-ups float by on this level's lily pads
//   boss     which boss is waiting (only on level 5)
//   lanes    the 12 lanes, top to bottom
const STAGES = [
  {
    name: "Sunny Meadow",
    levels: [
      {
        title: "Hop to It!",
        news: ["Hop across the roads. Ride the logs and lily pads.", "Catch bugs with your tongue for bonus points!", "Get home before the timer runs out!"],
        time: 60,
        pickups: false,
        lanes: () => [
          goal(),
          pads(3, 3, 45, 1),
          logs(3, 3, 35, -1),
          meadow(),
          road("car", 3, 85, 1),
          road("tractor", 2, 40, -1),
          meadow(),
          logs(3, 3, 50, 1),
          pads(2, 4, 40, -1),
          meadow(),
          road("truck", 2, 55, -1),
          start(),
        ],
      },
      {
        title: "Scooter Street",
        news: ["NEW: zippy scooters!", "NEW: pick-ups float by on the lily pads. Hop on to grab them!"],
        time: 55,
        pickups: true,
        lanes: () => [
          goal(),
          pads(3, 3, 50, 1),
          logs(3, 3, 40, -1),
          meadow(),
          road("scooter", 3, 120, 1),
          road("car", 3, 90, -1),
          meadow(),
          logs(3, 3, 55, 1),
          pads(2, 4, 45, -1),
          meadow(),
          road("tractor", 2, 50, 1),
          start(),
        ],
      },
      {
        title: "Three Rivers",
        news: ["NEW: three rivers in a row, with smaller lily pads!", "NEW: three roads in a row!"],
        time: 50,
        pickups: true,
        lanes: () => [
          goal(),
          pads(2, 4, 55, 1),
          logs(3, 3, 45, -1),
          pads(2, 4, 60, 1),
          meadow(),
          road("car", 3, 100, -1),
          road("scooter", 3, 125, 1),
          road("tractor", 2, 55, -1),
          meadow(),
          logs(3, 3, 55, 1),
          pads(2, 4, 50, -1),
          start(),
        ],
      },
      {
        title: "Rush Hour",
        news: ["NEW: rush hour! More cars, and everything is faster.", "NEW: short logs. Watch your step!"],
        time: 45,
        pickups: true,
        lanes: () => [
          goal(),
          logs(3, 3, 60, 1),
          pads(2, 4, 50, -1),
          logs(2, 4, 55, 1),
          meadow(),
          road("car", 4, 115, 1),
          road("truck", 2, 75, -1),
          road("scooter", 4, 140, 1),
          meadow(),
          pads(2, 4, 55, 1),
          logs(2, 4, 50, -1),
          start(),
        ],
      },
      {
        title: "Bullfrog Boris",
        boss: "boris",
        news: ["Grumpy Bullfrog Boris is hogging Lily Lagoon!", "Eat " + BORIS_CONTEST + " bugs before he does, and he'll hop away.", "(Golden fireflies count as 3.) Then hop home!"],
        time: 90,
        pickups: true,
        lanes: () => [
          goal(),
          pads(3, 3, 45, 1),
          logs(3, 3, 40, -1),
          meadow(),
          road("car", 3, 90, 1),
          road("tractor", 2, 45, -1),
          meadow(),
          logs(3, 3, 50, 1),
          pads(2, 4, 45, -1),
          meadow(),
          road("truck", 2, 60, -1),
          start(),
        ],
      },
    ],
  },
  {
    // Stage 2 starts a little harder than Stage 1 Level 4 (Rush Hour), so
    // it's harder than anything in Stage 1, and keeps going up from there.
    name: "Busy Farm Road",
    levels: [
      {
        title: "Motorbike Mile",
        news: ["NEW: super-fast motorbikes!", "NEW: four roads in a row!", "Short logs and small lily pads from here on."],
        time: 44,
        pickups: true,
        lanes: () => [
          goal(),
          pads(2, 4, 60, 1),
          logs(2, 4, 55, -1),
          pads(2, 4, 65, 1),
          meadow(),
          road("car", 4, 120, -1),
          road("motorbike", 3, 175, 1),
          road("truck", 2, 80, -1),
          road("scooter", 4, 145, 1),
          meadow(),
          logs(2, 4, 55, 1),
          start(),
        ],
      },
      {
        title: "Goose Crossing",
        news: ["NEW: geese waddle on the grass!", "Bump one and HONK! You get pushed back a row.", "NEW: three rivers in a row, and they're faster."],
        time: 42,
        pickups: true,
        lanes: () => [
          goal(),
          logs(2, 4, 60, -1),
          pads(2, 4, 65, 1),
          meadow(1, 45),
          road("motorbike", 3, 180, -1),
          road("car", 4, 125, 1),
          meadow(1, 50),
          pads(2, 4, 60, -1),
          logs(2, 4, 62, 1),
          pads(2, 4, 66, -1),
          meadow(1, 40),
          start(),
        ],
      },
      {
        title: "Hay Day",
        news: ["NEW: hay bales rolling down the dirt farm tracks!", "NEW: long hay wagons. Wait for the gap!"],
        time: 40,
        pickups: true,
        lanes: () => [
          goal(),
          pads(2, 4, 65, 1),
          logs(2, 4, 60, -1),
          meadow(1, 50),
          road("hay", 4, 90, 1),
          road("haywagon", 2, 70, -1),
          road("motorbike", 3, 185, 1),
          meadow(1, 55),
          pads(2, 4, 65, -1),
          logs(2, 4, 65, 1),
          pads(2, 4, 70, -1),
          start(),
        ],
      },
      {
        title: "Harvest Rush",
        news: ["NEW: two geese on every patch of grass!", "NEW: four busy roads AND three rivers.", "It's harvest time, so everything is faster!"],
        time: 38,
        pickups: true,
        lanes: () => [
          goal(),
          logs(2, 4, 70, 1),
          pads(2, 4, 65, -1),
          logs(2, 4, 75, 1),
          meadow(2, 55),
          road("hay", 5, 105, -1),
          road("motorbike", 4, 190, 1),
          road("haywagon", 2, 80, -1),
          road("car", 4, 130, 1),
          meadow(2, 60),
          pads(2, 4, 70, -1),
          start(),
        ],
      },
      {
        title: "Gertie the Giant Goose",
        boss: "gertie",
        news: ["Gertie the Giant Goose is in a TERRIBLE mood!", "Don't touch her, or you lose a heart!", "Grab golden corn, get on Gertie's row and press", "Space to spit it to her. Feed her " + GERTIE_CORN + " cobs to win."],
        time: 120,
        pickups: true,
        lanes: () => [
          goal(),
          pads(3, 3, 50, 1),
          logs(3, 3, 50, -1),
          meadow(),
          road("motorbike", 2, 150, 1),
          road("hay", 3, 85, -1),
          meadow(),                  // row 6: Gertie's meadow
          road("car", 3, 100, 1),
          road("haywagon", 2, 65, -1),
          meadow(),
          logs(3, 3, 50, 1),
          start(),
        ],
      },
    ],
  },
  {
    // Stage 3 is a creek: more rivers and fewer roads. Level 1 is harder than
    // Stage 2's Harvest Rush: faster water, a shorter timer, AND beavers.
    name: "Beaver Creek",
    levels: [
      {
        title: "Beaver Bend",
        news: ["NEW: beavers sit on some logs!", "Watch for the tail going UP. A moment later it SLAPS,", "and anyone standing near that beaver goes splash!", "Faster rivers, too."],
        time: 36,
        pickups: true,
        lanes: () => [
          goal(),
          logs(3, 3, 72, 1, { beavers: true }),
          pads(2, 4, 70, -1),
          logs(3, 3, 76, 1, { beavers: true }),
          meadow(),
          road("car", 4, 125, -1),
          road("motorbike", 3, 185, 1),
          road("haywagon", 2, 75, -1),
          meadow(),
          pads(2, 4, 72, 1),
          logs(3, 3, 70, -1),
          start(),
        ],
      },
      {
        title: "Chew Chew Creek",
        news: ["NEW: chewed logs! They get shorter and shorter", "as they float across. Stay near the front end!", "Beavers are still slapping, and everything is faster."],
        time: 35,
        pickups: true,
        lanes: () => [
          goal(),
          logs(3, 3, 76, -1, { chew: true }),
          pads(2, 4, 72, 1),
          logs(3, 3, 80, -1, { beavers: true, chew: true }),
          meadow(),
          road("car", 4, 130, 1),
          road("motorbike", 3, 190, -1),
          road("haywagon", 2, 78, 1),
          meadow(),
          logs(3, 3, 76, 1, { chew: true }),
          pads(2, 4, 74, -1),
          start(),
        ],
      },
      {
        title: "Soggy Bottom",
        news: ["NEW: diving logs! They shiver and bubble,", "then sink out of sight. Hop off before they go!", "Beavers and chewed logs are still here."],
        time: 33,
        pickups: true,
        lanes: () => [
          goal(),
          logs(3, 3, 78, 1, { dive: true }),
          pads(2, 4, 76, -1),
          logs(3, 3, 82, 1, { beavers: true, dive: true }),
          meadow(),
          road("car", 4, 135, -1),
          road("motorbike", 4, 195, 1),
          road("haywagon", 2, 82, -1),
          meadow(),
          logs(3, 3, 80, -1, { chew: true }),
          pads(2, 4, 78, 1),
          start(),
        ],
      },
      {
        title: "Dam Rush",
        news: ["NEW: logs that dive AND get chewed AND have beavers!", "Three rivers in a row at the top.", "Everything you've met so far, as fast as it gets."],
        time: 31,
        pickups: true,
        lanes: () => [
          goal(),
          logs(3, 3, 84, -1, { beavers: true, dive: true }),
          logs(3, 3, 80, 1, { chew: true }),
          logs(3, 3, 86, -1, { beavers: true, chew: true }),
          meadow(),
          road("motorbike", 4, 200, 1),
          road("car", 5, 140, -1),
          road("truck", 2, 95, 1),
          meadow(),
          logs(3, 3, 82, 1, { dive: true, chew: true }),
          pads(2, 4, 80, -1),
          start(),
        ],
      },
      {
        title: "Chief Chomper's Dam",
        boss: "chomper",
        news: ["Chief Chomper's dam blocks the way to the lagoon!", "Pull " + STICKS_TO_PULL + " of the GLOWING sticks out of the dam with your tongue.", "Aim up from the two rows of water just below it.", "Chomper guards the sticks he stands near. Wait for him to waddle off!"],
        time: 130,
        pickups: true,
        lanes: () => [
          goal(),
          dam(),                     // row 1: the dam (DAM_ROW)
          pads(3, 3, 48, 1),
          logs(3, 3, 52, -1, { beavers: true }),
          meadow(),
          road("car", 3, 95, 1),
          road("truck", 2, 60, -1),
          meadow(),
          logs(3, 3, 55, 1),
          pads(2, 4, 50, -1),
          meadow(),
          start(),
        ],
      },
    ],
  },
  {
    // Stage 4 starts harder than anything before it: faster water and
    // traffic than Dam Rush, a shorter timer, and a brand new danger.
    name: "Windy Day",
    levels: [
      {
        title: "Breezy Start",
        news: ["NEW: wind gusts! Leaves blow first, then the gust pushes", "you one square sideways. Watch the water and the road", "while you wait. Sideways pushes can drop you in the creek!"],
        time: 30,
        pickups: true,
        wind: { every: 8 },
        lanes: () => [
          goal(),
          logs(3, 3, 82, 1),
          pads(2, 4, 86, -1),
          logs(3, 3, 84, 1),
          meadow(),
          road("car", 4, 142, -1),
          road("motorbike", 3, 205, 1),
          road("haywagon", 2, 92, -1),
          meadow(),
          pads(2, 4, 86, 1),
          logs(3, 3, 82, -1),
          start(),
        ],
      },
      {
        title: "Gusty Rivers",
        news: ["NEW: gusts shove the logs and lily pads, too!", "Rafts going with the wind zoom ahead. Rafts going", "against it slow down. Gusts come more often."],
        time: 29,
        pickups: true,
        wind: { every: 6.5, lanes: true },
        lanes: () => [
          goal(),
          pads(2, 4, 88, -1),
          logs(3, 3, 86, 1),
          pads(2, 4, 90, -1),
          meadow(),
          road("motorbike", 4, 210, 1),
          road("car", 5, 145, -1),
          road("truck", 2, 100, 1),
          meadow(),
          logs(3, 3, 86, -1),
          pads(2, 4, 88, 1),
          start(),
        ],
      },
      {
        title: "Tumbleweed Trail",
        news: ["NEW: tumbleweeds! They roll fast down the dusty trails.", "Two dusty trails to cross. The wind is stronger, too."],
        time: 28,
        pickups: true,
        wind: { every: 6, lanes: true },
        lanes: () => [
          goal(),
          logs(3, 3, 88, 1),
          pads(2, 4, 90, -1),
          logs(3, 3, 90, 1),
          meadow(),
          road("tumbleweed", 3, 190, -1),
          road("car", 4, 150, 1),
          road("tumbleweed", 3, 170, 1),
          meadow(),
          pads(2, 4, 90, -1),
          logs(3, 3, 88, 1),
          start(),
        ],
      },
      {
        title: "Gale Force",
        news: ["NEW: double gusts! Two pushes in a row.", "Tumbleweeds, motorbikes and fast water, all at once.", "Hold on to your lily pad!"],
        time: 27,
        pickups: true,
        wind: { every: 5, lanes: true, double: true },
        lanes: () => [
          goal(),
          pads(2, 4, 92, 1),
          logs(3, 3, 92, -1),
          pads(2, 4, 94, 1),
          meadow(),
          road("motorbike", 4, 220, -1),
          road("tumbleweed", 3, 190, 1),
          road("car", 5, 155, -1),
          meadow(),
          logs(3, 3, 92, 1),
          pads(2, 4, 94, -1),
          start(),
        ],
      },
      {
        title: "Whirly the Whirlwind",
        boss: "whirly",
        news: ["Whirly the Whirlwind blew the lagoon away!", "Only ONE golden lily pad drifts across the top.", "Hop onto it, then up to the shore. If Whirly catches", "you, she spins you back two rows. Watch for gusts!"],
        time: 100,
        pickups: true,
        wind: { every: 8, lanes: true },
        lanes: () => [
          goal(),
          pads(1, 1, 70, 1, { golden: true }),   // row 1: the one golden pad
          meadow(),
          logs(3, 3, 56, -1),
          pads(3, 3, 52, 1),
          meadow(),
          road("car", 3, 100, 1),
          road("truck", 2, 65, -1),
          meadow(),
          logs(3, 3, 56, 1),
          pads(3, 3, 52, -1),
          start(),
        ],
      },
    ],
  },
  {
    // Stage 5 is dark. Level 1 is just as fast as Gale Force and shorter on
    // time, and then the darkness itself gets worse every level.
    name: "Night Pond",
    levels: [
      {
        title: "Dusk",
        news: ["NEW: it's getting dark! You can only see near Pip,", "near headlights and near fireflies.", "The traffic is faster, too."],
        time: 27,
        pickups: true,
        night: { dark: 0.6, pip: 120, car: 52, logs: 0.6 },
        lanes: () => [
          goal(),
          logs(3, 3, 94, 1),
          pads(2, 4, 96, -1),
          logs(3, 3, 96, 1),
          meadow(),
          road("car", 5, 165, -1),
          road("motorbike", 4, 240, 1),
          road("tumbleweed", 3, 200, -1),
          meadow(),
          pads(2, 4, 96, 1),
          logs(3, 3, 94, -1),
          start(),
        ],
      },
      {
        title: "Bat Alley",
        news: ["NEW: bats! They flit along the dark grass. Look for", "their red eyes. It's darker now, and the cars' lights are smaller."],
        time: 26,
        pickups: true,
        night: { dark: 0.7, pip: 105, car: 44, logs: 0.5 },
        lanes: () => [
          goal(),
          pads(2, 4, 97, -1),
          logs(3, 3, 97, 1),
          pads(2, 4, 99, -1),
          meadow(),
          road("bat", 3, 215, 1),
          road("car", 5, 175, -1),
          road("bat", 3, 225, -1),
          meadow(),
          logs(3, 3, 97, 1),
          pads(2, 4, 99, -1),
          start(),
        ],
      },
      {
        title: "Pitch Black",
        news: ["NEW: pitch black! Only a small light around Pip.", "Golden fireflies come out more often. They light up the pond!", "Diving logs are back. Careful!"],
        time: 26,
        pickups: true,
        night: { dark: 0.82, pip: 90, car: 38, logs: 0.35 },
        fireflyEvery: 7,
        lanes: () => [
          goal(),
          logs(3, 3, 99, 1, { dive: true }),
          pads(2, 4, 101, -1),
          logs(3, 3, 101, 1, { dive: true }),
          meadow(),
          road("motorbike", 4, 235, -1),
          road("car", 5, 170, 1),
          road("bat", 3, 220, -1),
          meadow(),
          logs(3, 3, 99, -1),
          pads(2, 4, 101, 1),
          start(),
        ],
      },
      {
        title: "Midnight Rush",
        news: ["NEW: Pip's light is tiny now!", "Beavers, bats and diving logs, all in the dark.", "Use the fireflies to see!"],
        time: 25,
        pickups: true,
        night: { dark: 0.9, pip: 72, car: 34, logs: 0.25 },
        fireflyEvery: 7,
        lanes: () => [
          goal(),
          logs(3, 3, 102, -1, { dive: true }),
          logs(3, 3, 101, 1, { beavers: true }),
          pads(2, 4, 103, -1),
          meadow(),
          road("bat", 4, 225, 1),
          road("motorbike", 4, 245, -1),
          road("car", 5, 175, 1),
          meadow(),
          logs(3, 3, 102, 1, { dive: true }),
          pads(2, 4, 103, -1),
          start(),
        ],
      },
      {
        title: "Professor Hoot's Lantern",
        boss: "hoot",
        news: ["Professor Hoot's lantern has gone out!", "Catch " + FIREFLIES_FOR_LANTERN + " golden fireflies with your tongue to light it.", "Hoot sweeps his spotlight eyes across the pond.", "If a spotlight catches you, you go back to the start!"],
        time: 110,
        pickups: true,
        night: { dark: 0.78, pip: 88, car: 40, logs: 0.5 },
        fireflyEvery: 4,
        lanes: () => [
          goal(),
          meadow(),
          pads(3, 3, 56, 1),
          logs(3, 3, 58, -1),
          meadow(),
          road("car", 3, 100, 1),
          road("bat", 2, 120, -1),
          meadow(),
          logs(3, 3, 60, 1),
          pads(3, 3, 56, -1),
          meadow(),
          start(),
        ],
      },
    ],
  },
  {
    // Stage 6: daylight again, but the sky is full of crows. Level 1 has
    // faster traffic and water than Midnight Rush, plus crows.
    name: "Crow Country",
    levels: [
      {
        title: "Scarecrow Field",
        news: ["NEW: crows! A dark shadow grows where one will swoop.", "Hop out of the shadow before it lands, or PECK!", "Crows steal bugs, too."],
        time: 25,
        pickups: true,
        crows: { every: 6 },
        lanes: () => [
          goal(),
          pads(2, 4, 104, 1),
          logs(3, 3, 103, -1),
          pads(2, 4, 105, 1),
          meadow(),
          road("car", 5, 175, -1),
          road("motorbike", 4, 255, 1),
          road("tumbleweed", 3, 220, -1),
          meadow(),
          logs(3, 3, 104, 1),
          pads(2, 4, 105, -1),
          start(),
        ],
      },
      {
        title: "Murder of Crows",
        news: ["NEW: two crows at a time!", "They swoop more often, and everything is faster again."],
        time: 25,
        pickups: true,
        crows: { every: 5, pairs: true },
        lanes: () => [
          goal(),
          logs(3, 3, 106, -1),
          pads(2, 4, 107, 1),
          logs(3, 3, 107, -1),
          meadow(),
          road("motorbike", 4, 258, 1),
          road("car", 5, 185, -1),
          road("tumbleweed", 4, 230, 1),
          meadow(),
          pads(2, 4, 107, -1),
          logs(3, 3, 106, 1),
          start(),
        ],
      },
      {
        title: "Strafing Run",
        news: ["NEW: strafing crows! A red stripe across a row means", "a crow will fly along that WHOLE row. Hop off it!", "Beavers and chewed logs are back, too."],
        time: 24,
        pickups: true,
        crows: { every: 5, pairs: true, strafe: 7 },
        lanes: () => [
          goal(),
          pads(2, 4, 109, 1),
          logs(3, 3, 109, -1, { beavers: true }),
          pads(2, 4, 110, 1),
          meadow(),
          road("motorbike", 4, 262, -1),
          road("car", 5, 192, 1),
          road("tumbleweed", 4, 238, -1),
          meadow(),
          logs(3, 3, 109, 1, { chew: true }),
          pads(2, 4, 110, -1),
          start(),
        ],
      },
      {
        title: "The Big Flock",
        news: ["NEW: the whole flock! Swoops and strafing runs come", "more often. Plus diving logs, beavers, chewed logs and tumbleweeds."],
        time: 24,
        pickups: true,
        crows: { every: 4, pairs: true, strafe: 5.5 },
        lanes: () => [
          goal(),
          logs(3, 3, 112, 1, { dive: true }),
          logs(3, 3, 111, -1, { beavers: true }),
          pads(2, 4, 112, 1),
          meadow(),
          road("motorbike", 4, 266, 1),
          road("car", 5, 200, -1),
          road("tumbleweed", 4, 246, 1),
          meadow(),
          logs(3, 3, 112, -1, { chew: true }),
          pads(2, 4, 113, 1),
          start(),
        ],
      },
      {
        title: "Big Beak",
        boss: "beak",
        news: ["Big Beak the giant crow dives at wherever you stand!", "His shadow shows where he'll land. Dodge it!", "When he lands to rest, tickle his tail feathers with your", "tongue " + TICKLES_NEEDED + " times. He can't stand it!"],
        time: 120,
        pickups: true,
        lanes: () => [
          goal(),
          meadow(),
          pads(3, 3, 60, -1),
          logs(3, 3, 62, 1),
          meadow(),
          road("car", 3, 105, -1),
          road("motorbike", 2, 150, 1),
          meadow(),
          logs(3, 3, 62, -1),
          pads(3, 3, 60, 1),
          meadow(),
          start(),
        ],
      },
    ],
  },
  {
    // Stage 7 is the hardest: a storm. Level 1 is as fast as the crows
    // and has less time, then rain, lightning and floods pile on.
    name: "Stormy Lagoon",
    levels: [
      {
        title: "Drizzle",
        news: ["NEW: a thunderstorm! Rain, thunder and lightning flashes.", "NEW: the road floods! Water creeps in for a moment,", "then the road is a river. Ride the logs! Later it drains."],
        time: 24,
        pickups: true,
        storm: { strikes: 0 },
        lanes: () => [
          goal(),
          logs(3, 3, 115, 1),
          pads(2, 4, 115, -1),
          logs(3, 3, 116, 1),
          meadow(),
          floodCycle(road("car", 5, 205, -1), { size: 3, count: 3, speed: 70, dir: 1 }, 0, 8),
          road("motorbike", 4, 268, 1),
          road("tumbleweed", 4, 252, -1),
          meadow(),
          pads(2, 4, 116, 1),
          logs(3, 3, 115, -1),
          start(),
        ],
      },
      {
        title: "Thunder Road",
        news: ["NEW: lightning strikes! A yellow ring shows where one", "will hit. Hop out of it! Two roads flood now."],
        time: 24,
        pickups: true,
        storm: { strikes: 8 },
        lanes: () => [
          goal(),
          pads(2, 4, 118, -1),
          logs(3, 3, 118, 1),
          pads(2, 4, 119, -1),
          meadow(),
          floodCycle(road("motorbike", 4, 272, 1), { size: 3, count: 3, speed: 72, dir: -1 }, 4, 8),
          road("car", 5, 210, -1),
          floodCycle(road("tumbleweed", 4, 258, 1), { size: 3, count: 3, speed: 70, dir: 1 }, 9, 8),
          meadow(),
          logs(3, 3, 118, 1, { chew: true }),
          pads(2, 4, 119, -1),
          start(),
        ],
      },
      {
        title: "Flash Flood",
        news: ["NEW: flash floods! Three roads flood, and much more often.", "Diving logs, beavers and lightning strikes, all at once."],
        time: 23,
        pickups: true,
        storm: { strikes: 6.5 },
        lanes: () => [
          goal(),
          logs(3, 3, 121, -1, { dive: true }),
          pads(2, 4, 121, 1),
          logs(3, 3, 122, -1, { beavers: true }),
          meadow(),
          floodCycle(road("car", 5, 215, 1), { size: 3, count: 3, speed: 75, dir: -1 }, 0, 5),
          floodCycle(road("motorbike", 4, 276, -1), { size: 3, count: 3, speed: 78, dir: 1 }, 6, 5),
          floodCycle(road("tumbleweed", 4, 264, 1), { size: 3, count: 3, speed: 75, dir: -1 }, 12, 5),
          meadow(),
          logs(3, 3, 121, 1, { chew: true }),
          pads(2, 4, 122, -1),
          start(),
        ],
      },
      {
        title: "Hurricane",
        news: ["NEW: a hurricane! Wind gusts join the storm.", "Floods, lightning, beavers, chewed and diving logs.", "This is the hardest level yet!"],
        time: 22,
        pickups: true,
        storm: { strikes: 5 },
        wind: { every: 5, lanes: true, double: true },
        lanes: () => [
          goal(),
          logs(3, 3, 126, 1, { beavers: true, dive: true }),
          pads(2, 4, 125, -1),
          logs(3, 3, 127, 1, { chew: true, dive: true }),
          meadow(),
          floodCycle(road("motorbike", 4, 280, -1), { size: 3, count: 3, speed: 80, dir: 1 }, 0, 5),
          floodCycle(road("car", 5, 220, 1), { size: 3, count: 3, speed: 78, dir: -1 }, 6, 5),
          floodCycle(road("tumbleweed", 4, 272, -1), { size: 3, count: 3, speed: 80, dir: 1 }, 12, 5),
          meadow(),
          logs(3, 3, 126, -1, { beavers: true }),
          pads(2, 4, 125, 1),
          start(),
        ],
      },
      {
        title: "The Great Flood",
        boss: "flood",
        news: ["The Great Flood is here! The water rises from the bottom!", "Every few seconds another row floods and turns to river.", "Race up to the lagoon before the water catches you!", "Lightning is striking, too."],
        time: 100,
        pickups: true,
        storm: { strikes: 9 },
        lanes: () => [
          goal(),
          logs(3, 3, 60, 1),
          pads(3, 3, 58, -1),
          floodOnce(meadow(), { size: 3, count: 3, speed: 55, dir: 1 }, 44),
          floodOnce(road("car", 3, 100, 1), { size: 3, count: 3, speed: 58, dir: -1 }, 39.5),
          floodOnce(road("truck", 2, 65, -1), { size: 3, count: 3, speed: 55, dir: 1 }, 35),
          floodOnce(meadow(), { size: 3, count: 3, speed: 58, dir: -1 }, 30.5),
          logs(3, 3, 60, 1),
          pads(3, 3, 58, -1),
          floodOnce(meadow(), { size: 3, count: 3, speed: 55, dir: 1 }, 17),
          floodOnce(road("car", 3, 95, -1), { size: 3, count: 3, speed: 58, dir: -1 }, 12.5),
          floodOnce(start(), { size: 3, count: 3, speed: 55, dir: 1 }, 8),
        ],
      },
    ],
  },
];

let lanes = [];        // the lanes of the level you're playing right now
let stageIndex = 0;    // 0 = Stage 1
let levelIndex = 0;    // 0 = Level 1

function currentLevel() {
  return STAGES[stageIndex].levels[levelIndex];
}

// One number for how far you got: Stage 1 Level 1 is 1, Stage 2 Level 1 is 6.
function progressNumber() {
  return stageIndex * LEVELS_PER_STAGE + levelIndex + 1;
}

function progressLabel(n) {
  const stage = Math.floor((n - 1) / LEVELS_PER_STAGE) + 1;
  const level = ((n - 1) % LEVELS_PER_STAGE) + 1;
  return "Stage " + stage + "-" + level;
}

// Work out the spacing for everything that moves. Each lane is like a loop
// of track a bit wider than the screen: things slide along it, and when one
// goes off one side it comes back around on the other side.
function setupLanes() {
  lanes.forEach((lane, row) => {
    lane.row = row;
    if (lane.type === "meadow" && lane.geese > 0) {
      // Spread the geese out, walking opposite ways.
      lane.flock = [];
      for (let i = 0; i < lane.geese; i++) {
        lane.flock.push({ x: (WIDTH / (lane.geese + 1)) * (i + 1), dir: i % 2 ? -1 : 1, pause: 0, turn: 2 + Math.random() * 3 });
      }
    }
    // A lane that can flood remembers what it normally is, to go back to.
    if (lane.flood) {
      lane.flood.home = { type: lane.type, vehicle: lane.vehicle, count: lane.count || 0, speed: lane.speed, dir: lane.dir };
    }
    if (configureLane(lane)) lane.dist = row * 137;   // start each lane at a different spot
  });
  updateLanes(0);
}

// Work out how long the things in a lane are, and how far apart. Returns
// false for lanes where nothing moves (grass).
function configureLane(lane) {
  lane.items = [];
  if (lane.type === "road") lane.w = VEHICLES[lane.vehicle].tiles * TILE;
  else if (lane.type === "river") lane.w = lane.size * TILE;
  else {
    lane.count = 0;
    return false;
  }
  lane.loop = Math.max(WIDTH + lane.w + TILE, lane.count * (lane.w + MIN_GAP));
  lane.spacing = lane.loop / lane.count;
  return true;
}

// How fast everything moves this crossing.
function laneVelocity(lane) {
  const slow = powers.snail > 0 ? SNAIL_SLOW : 1;
  return lane.speed * lane.dir * slow * windFactor(lane);
}

function updateLanes(dt) {
  updateGeese(dt);
  for (const lane of lanes) {
    if (!lane.count) continue;
    lane.dist += laneVelocity(lane) * dt;
    lane.items = [];
    for (let i = 0; i < lane.count; i++) {
      // The % ("remainder") wraps the position around the loop.
      let pos = (lane.spacing * i + lane.dist) % lane.loop;
      if (pos < 0) pos += lane.loop;
      lane.items.push({ x: pos - lane.w, w: lane.w, i });
    }
    if (lane.ride === "log") shapeLogs(lane);
  }
}

// Stage 3 log tricks. Every frame, work out each log's chewed length,
// whether it's diving, and what its beaver is doing.
function shapeLogs(lane) {
  for (const item of lane.items) {
    if (lane.chew) {
      // The nearer a log gets to the far side of the screen, the more it's
      // been chewed. It's chewed off its back end, so the front stays put.
      let progress = clamp((item.x + item.w / 2) / WIDTH, 0, 1);
      if (lane.dir < 0) progress = 1 - progress;
      item.chew = item.w * CHEW_MAX * progress;
      if (lane.dir > 0) item.x += item.chew;   // moving right: the back end is the left end
      item.w -= item.chew;
    }
    if (lane.dive) {
      const t = (time + item.i * 1.7 + lane.row * 0.9) % DIVE_CYCLE;
      item.dive = t < 3 ? "up" : t < 3.9 ? "warn" : "sunk";
      item.sunk = item.dive === "sunk";
    }
    if (lane.beavers && item.i % 2 === 0) {
      const t = (time + item.i * 1.1 + lane.row * 0.7) % BEAVER_CYCLE;
      item.beaver = {
        x: lane.dir > 0 ? item.x + 30 : item.x + item.w - 30,   // sits on the back end
        phase: t < 2.4 ? "idle" : t < 3.1 ? "warn" : t < 3.4 ? "slap" : "rest",
      };
    }
  }
}

// Is there a log or lily pad under this spot? A tiny bit of extra room on
// each end makes it fair.
function platformUnder(lane, x) {
  return lane.items.find((item) => !item.sunk && x >= item.x - 6 && x <= item.x + item.w + 6);
}

function rowY(row) {
  return row * TILE + TILE / 2;   // the middle of that row
}

// ---------------------------------------------------------------------------
// 3. THE FROG
// ---------------------------------------------------------------------------
const FROG_HALF = 14;   // half of Pip's width, for bumping into cars

// Which way each direction moves, and how much to turn Pip's picture.
const FACING = {
  up:    { dx: 0,  dy: -1, angle: 0 },
  right: { dx: 1,  dy: 0,  angle: Math.PI / 2 },
  down:  { dx: 0,  dy: 1,  angle: Math.PI },
  left:  { dx: -1, dy: 0,  angle: -Math.PI / 2 },
};

const frog = {
  x: 0, y: 0,        // where Pip is, in pixels (the middle of Pip)
  row: 0,            // which lane Pip is in
  facing: "up",
  angle: 0,          // which way Pip's picture points right now (turns smoothly)
  hop: null,         // while hopping: where from, where to, how far along
  oops: null,        // while BONKed or SPLASHed: what happened and when
  bestRow: 0,        // the highest row reached this try (for points)
  lastSafeRow: 0,    // the last grass Pip stood on (the Bubble takes you back there)
  nextMove: null,    // a hop pressed while still in the air
};

// What's happening right now:
//   "title"      the start screen          "over"    out of hearts (or you won!)
//   "card"       the level's intro card    "name"    typing your name for Top Frogs
//   "play"       hopping!                  "scores"  showing the Top Frogs list
//   "crossed"    cheering at the lagoon
//   "stageclear" cheering after a boss
let state = "title";
let paused = false;
let score = 0;
let lives = START_LIVES;
let won = false;        // true if you beat every stage there is
let timeLeft = 0;       // seconds left on the level timer
let lastTick = 0;       // for the tick-tock warning sound
let crossTimer = 0;
let stageTimer = 0;
let cardTimer = 0;
let overTimer = 0;
let time = 0;           // seconds since the page opened, for wiggly animations
let blockedPopupAt = -10;

// Power-ups that wear off: seconds left on each (0 = not on).
const powers = { tongue: 0, snail: 0, honey: 0 };
let hasBubble = false;

function placeFrogAtStart() {
  frog.row = ROWS - 1;
  frog.x = 7 * TILE + TILE / 2;
  frog.y = rowY(frog.row);
  frog.facing = "up";
  frog.angle = 0;
  frog.hop = null;
  frog.oops = null;
  frog.bestRow = frog.row;
  frog.lastSafeRow = frog.row;
  frog.nextMove = null;
  timeLeft = currentLevel().time;   // a fresh timer every time you start over
  lastTick = 0;
  resetFloods();    // floods, wind, crows and lightning start over, too
  resetHazards();
}

function tryHop(dir) {
  if (state !== "play" || paused || frog.oops) return;
  if (frog.hop) {
    frog.nextMove = dir;   // remember it and hop as soon as Pip lands
    return;
  }
  if (TURN_FIRST[dir] && frog.facing !== dir) {
    frog.facing = dir;     // just turn around this time, no hop
    sound("turn");
    return;
  }
  const f = FACING[dir];
  frog.facing = dir;       // turn even if we can't hop (handy for aiming)
  const newRow = frog.row + f.dy;
  if (newRow < 0 || newRow > ROWS - 1) return;
  if ((lanes[newRow].type === "goal" || lanes[newRow].dam) && boss && !boss.beaten) {
    // The boss won't let you into the lagoon until you beat them.
    if (time - blockedPopupAt > 1.5) {
      const why = { boris: "Win the bug contest first!", gertie: "Feed Gertie " + GERTIE_CORN + " corn first!", chomper: "Break the dam first!", hoot: "Light the lantern first!", beak: "Tickle Big Beak first!" };
      addPopup(frog.x, frog.y - 24, why[boss.kind], "#ffe066", 18);
      blockedPopupAt = time;
    }
    sound("blocked");
    return;
  }
  const newX = clamp(frog.x + f.dx * TILE, TILE / 2, WIDTH - TILE / 2);
  frog.hop = { fromX: frog.x, fromY: frog.y, toX: newX, toY: rowY(newRow), toRow: newRow, t: 0 };
  sound("hop");
}

// HONK! A goose pushes Pip back (down) one row, like a hop you didn't choose.
function goosePush(goose) {
  frog.nextMove = null;
  const newRow = Math.min(frog.row + 1, ROWS - 1);
  frog.hop = { fromX: frog.x, fromY: frog.y, toX: frog.x, toY: rowY(newRow), toRow: newRow, t: 0 };
  goose.pause = 0.8;   // the goose stops to flap its wings at you
  addPopup(frog.x, frog.y - 24, "HONK!", "#ffffff", 24);
  sound("honk");
}

// Turn Pip's picture a little bit toward the way Pip is facing, every frame,
// so turns look smooth instead of snapping.
function turnFrogPicture(dt) {
  let diff = FACING[frog.facing].angle - frog.angle;
  // Always turn the short way around (never more than half a circle).
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  frog.angle += diff * Math.min(1, dt * 25);
}

function updateFrog(dt) {
  turnFrogPicture(dt);
  if (frog.oops) {
    frog.oops.t += dt;
    if (frog.oops.t >= OOPS_TIME) afterOops();
    return;
  }

  // The level timer. Run out and you lose a heart.
  timeLeft -= dt;
  if (timeLeft <= 5 && Math.ceil(timeLeft) !== lastTick && timeLeft > 0) {
    lastTick = Math.ceil(timeLeft);
    sound("tick");
  }
  if (timeLeft <= 0) {
    timeLeft = 0;
    oops("timeup");
    return;
  }

  if (frog.hop) {
    const h = frog.hop;
    h.t += dt / HOP_TIME;
    if (h.t < 1) {
      // Slide smoothly from the old spot to the new one.
      frog.x = h.fromX + (h.toX - h.fromX) * h.t;
      frog.y = h.fromY + (h.toY - h.fromY) * h.t;
      return;
    }
    frog.x = h.toX;
    frog.y = h.toY;
    frog.row = h.toRow;
    frog.hop = null;
    land();
    return;
  }

  // Standing still. If Pip is on a log or lily pad, ride along with it.
  const lane = lanes[frog.row];
  if (lane.type === "river") {
    frog.x += laneVelocity(lane) * dt;
    if (frog.x < 0 || frog.x > WIDTH) {
      oops("splash");   // carried right off the edge of the screen
      return;
    }
  }
  checkDanger();
}

// Is Pip in trouble right now? Returns true if something went wrong.
function checkDanger() {
  const lane = lanes[frog.row];
  if (lane.type === "river") {
    const platform = platformUnder(lane, frog.x);
    if (!platform) {
      oops("splash");
      return true;
    }
    // A beaver's tail slap sends you flying off the log.
    if (platform.beaver && platform.beaver.phase === "slap" && Math.abs(frog.x - platform.beaver.x) < BEAVER_REACH) {
      oops("slap");
      return true;
    }
  }
  if (lane.type === "road" && !(lane.quiet > 0)) {
    for (const v of lane.items) {
      if (frog.x + FROG_HALF > v.x + 4 && frog.x - FROG_HALF < v.x + v.w - 4) {
        oops("bonk");
        return true;
      }
    }
  }
  if (lane.flock) {
    for (const g of lane.flock) {
      if (Math.abs(frog.x - g.x) < GOOSE_HIT) {
        goosePush(g);
        return true;
      }
    }
  }
  return false;
}

function land() {
  // 10 points for every new row you reach on the way up.
  if (frog.row < frog.bestRow) {
    score += 10 * (frog.bestRow - frog.row);
    frog.bestRow = frog.row;
  }
  const type = lanes[frog.row].type;
  if (type === "goal") {
    levelComplete();
    return;
  }
  if (type === "meadow" || type === "start") frog.lastSafeRow = frog.row;
  if (checkDanger()) return;
  if (frog.nextMove) {
    const move = frog.nextMove;
    frog.nextMove = null;
    tryHop(move);
  }
}

const OOPS_WORDS = {
  bonk:   { text: "BONK!", color: "#ffd43b" },
  splash: { text: "SPLASH!", color: "#d0ebff" },
  slap:   { text: "SLAP!", color: "#ffd8a8" },
  peck:   { text: "PECK!", color: "#ffc9c9" },
  zap:    { text: "ZAP!", color: "#fff3a0" },
  timeup: { text: "TIME'S UP!", color: "#ff8787" },
};

function oops(kind) {
  finishTongue();   // you still get any bug that was on your tongue
  frog.hop = null;
  frog.nextMove = null;

  // A Bubble saves you (but not from the timer): POP! Back to the last grass.
  if (hasBubble && kind !== "timeup") {
    hasBubble = false;
    frog.row = frog.lastSafeRow;
    frog.y = rowY(frog.row);
    frog.x = clamp(frog.x, TILE / 2, WIDTH - TILE / 2);
    rescueUnderPip();
    addPopup(frog.x, frog.y - 24, "POP! The bubble saved you!", "#d0ebff", 18);
    sound("pop");
    return;
  }

  dropCorn();
  frog.oops = { kind, t: 0 };
  lives -= 1;
  sound(kind === "timeup" ? "bonk" : kind);
  addPopup(frog.x, frog.y - 20, OOPS_WORDS[kind].text, OOPS_WORDS[kind].color);
}

function afterOops() {
  if (lives <= 0) {
    won = false;
    state = "over";
    overTimer = 0;
    sound("gameover");
  } else {
    placeFrogAtStart();
  }
}

function levelComplete() {
  finishTongue();
  saveProgress(progressNumber());
  const bonus = Math.ceil(timeLeft) * TIME_BONUS;
  score += 100 + bonus;
  addPopup(frog.x, frog.y + 30, "+100", "#ffffff");
  if (bonus > 0) addPopup(frog.x, frog.y + 56, "Time bonus +" + bonus, "#ffe066", 18);
  state = "crossed";
  crossTimer = 0;
  sound("cheer");
}

// After the cheering: on to the next level, or the stage is cleared.
function afterLevel() {
  if (currentLevel().boss) {
    state = "stageclear";
    stageTimer = 0;
    score += STAGE_BONUS;
    lives = Math.min(lives + 1, MAX_LIVES);
    sound("fanfare");
    return;
  }
  levelIndex += 1;
  loadLevel();
}

function afterStageClear() {
  if (stageIndex + 1 < STAGES.length) {
    stageIndex += 1;
    levelIndex = 0;
    loadLevel();
  } else {
    won = true;        // you beat every stage built so far!
    state = "over";
    overTimer = 0;
  }
}

// Set up a level: its lanes, its bugs, its boss, then show its card.
function loadLevel() {
  const level = currentLevel();
  lanes = level.lanes();
  setupLanes();
  paintBackground();
  fillBugs(level.boss ? BOSS_BUG_COUNT : BUG_COUNT);
  pickup = null;
  pickupTimer = PICKUP_EVERY / 2;
  powers.tongue = powers.snail = powers.honey = 0;   // the Bubble stays with you
  boss = level.boss ? makeBoss(level.boss) : null;
  popups.length = 0;
  tongue.t = -1;
  tongue.caught = [];
  placeFrogAtStart();
  state = "card";
  cardTimer = 0;
}

function beginLevel() {
  state = "play";
  timeLeft = currentLevel().time;
  sound("go");
}

function startGame() {
  startAt(0, 0);
}

// Start a new game at any stage and level (Pick a Level uses this).
function startAt(stage, level) {
  score = 0;
  lives = START_LIVES;
  stageIndex = stage;
  levelIndex = level;
  hasBubble = false;
  won = false;
  paused = false;
  loadLevel();
}

// After the game-over screen: type your name if you made a Top Frogs list,
// otherwise go straight to the lists.
function afterGameOver() {
  if (!testMode && makesTheList(score, progressNumber())) showNameEntry();
  else showScores(null);
}

// ---------------------------------------------------------------------------
// 3b. TOP FROGS LIST
// ---------------------------------------------------------------------------
// Every game you save is one "entry": { name, score, level, id }. `level` is
// how far you got, counting every level (Stage 2 Level 1 is level 6). There
// are two lists made from the same entries, sorted two different ways:
//   Most Points    = the biggest scores
//   Furthest Level = the furthest anyone got
// They're saved in the browser with localStorage, so they're still there
// tomorrow. (Each browser keeps its own list: the tablet has a separate one.)
let topFrogs = loadTopFrogs();
let lastName = loadLastName();
let highlightId = null;   // the entry you just saved, shown in yellow
let scoresTimer = 0;

function loadTopFrogs() {
  try {
    const list = JSON.parse(localStorage.getItem(SCORES_KEY));
    return Array.isArray(list) ? list.filter((e) => e && typeof e.name === "string") : [];
  } catch (e) {
    return [];
  }
}

function loadLastName() {
  try { return localStorage.getItem(NAME_KEY) || ""; } catch (e) { return ""; }
}

// .sort() puts things in order. `b.score - a.score` means bigger scores
// first. If two are tied, the next rule after || breaks the tie, and the
// older entry (smaller id) wins a complete tie.
function byPoints(list) {
  return list.slice().sort((a, b) => b.score - a.score || b.level - a.level || a.id - b.id).slice(0, TOP_LIST_SIZE);
}

function byLevel(list) {
  return list.slice().sort((a, b) => b.level - a.level || b.score - a.score || a.id - b.id).slice(0, TOP_LIST_SIZE);
}

function bestScore() {
  const top = byPoints(topFrogs)[0];
  return top ? top.score : 0;
}

// Would this game get onto either list? We pretend to add it and check.
function makesTheList(newScore, level) {
  if (newScore <= 0) return false;
  const test = { name: "", score: newScore, level, id: Infinity };
  const list = topFrogs.concat([test]);
  return byPoints(list).includes(test) || byLevel(list).includes(test);
}

function addTopFrog(name) {
  const entry = { name, score, level: progressNumber(), id: Date.now() };
  topFrogs.push(entry);
  // Only keep entries that are still on at least one of the two lists.
  const keep = byPoints(topFrogs).concat(byLevel(topFrogs));
  topFrogs = topFrogs.filter((e) => keep.includes(e));
  try {
    localStorage.setItem(SCORES_KEY, JSON.stringify(topFrogs));
    localStorage.setItem(NAME_KEY, name);
  } catch (e) { /* ignore */ }
  return entry.id;
}

// The name box is a real text box from index.html, laid over the game, so
// tablets pop up their keyboard for it.
const nameBox = document.getElementById("name-entry");
const nameInput = document.getElementById("name-input");
const nameSave = document.getElementById("name-save");

function showNameEntry() {
  state = "name";
  nameBox.hidden = false;
  nameInput.value = lastName;   // remember the last name typed, to save time
  nameInput.focus();
  nameInput.select();
}

function saveName() {
  if (state !== "name") return;
  const name = nameInput.value.trim().slice(0, 10).trim() || "Pip";
  lastName = name;
  nameBox.hidden = true;
  nameInput.blur();
  showScores(addTopFrog(name));
  sound("cheer");
}

function showScores(id) {
  highlightId = id;
  scoresTimer = 0;
  state = "scores";
}

nameInput.addEventListener("keydown", (e) => {
  e.stopPropagation();   // letters typed here are for your name, not for Pip
  if (e.key === "Enter") {
    e.preventDefault();
    saveName();
  }
});
nameSave.addEventListener("click", saveName);

// ---------------------------------------------------------------------------
// 4. BUGS AND THE TONGUE
// ---------------------------------------------------------------------------
let bugs = [];
let bugTarget = BUG_COUNT;   // how many bugs this level keeps buzzing
let respawnTimers = [];      // countdowns until a new bug buzzes in
let goldenTimer = 0;

function makeBug(kind) {
  return {
    kind,
    x: 40 + Math.random() * (WIDTH - 80),
    y: TILE * 1.5 + Math.random() * TILE * 9,
    heading: Math.random() * Math.PI * 2,   // which way it's flying
    turn: 0,        // countdown until it changes direction
    age: 0,         // how long it's been around
    stuck: false,   // true once it's on the end of a tongue
  };
}

function randomBugKind() {
  return Math.random() < DRAGONFLY_CHANCE ? "dragonfly" : "fly";
}

function fillBugs(count) {
  bugTarget = count;
  bugs = [];
  respawnTimers = [];
  goldenTimer = 0;
  for (let i = 0; i < count; i++) bugs.push(makeBug(randomBugKind()));
}

// A bug got eaten (by Pip or by Boris): send in a new one soon.
function bugEaten(b) {
  if (b.kind !== "firefly") respawnTimers.push(boss ? 0.8 : 1.5);
}

function updateBugs(dt) {
  for (const b of bugs) {
    b.age += dt;
    if (b.stuck) continue;   // a tongue is carrying this one
    b.turn -= dt;
    const toPip = Math.hypot(frog.x - b.x, frog.y - b.y);
    if (powers.honey > 0 && toPip > 45 && state === "play") {
      // Honey! Every bug heads toward Pip, with a little wiggle.
      b.heading = Math.atan2(frog.y - b.y, frog.x - b.x) + (Math.random() - 0.5) * 0.8;
    } else if (b.turn <= 0) {
      // Time to wiggle a new way. Flies turn a little, often (buzz buzz).
      // Dragonflies turn a lot, but less often (zip... zip!).
      if (b.kind === "dragonfly") {
        b.heading += (Math.random() - 0.5) * 3;
        b.turn = 0.6 + Math.random() * 0.8;
      } else {
        b.heading += (Math.random() - 0.5) * 1.6;
        b.turn = 0.15 + Math.random() * 0.35;
      }
    }
    const speed = BUGS[b.kind].speed;
    b.x += Math.cos(b.heading) * speed * dt;
    b.y += Math.sin(b.heading) * speed * dt;
    if (wind.state !== "calm" && currentLevel().wind) b.x += wind.dir * (wind.state === "gust" ? 150 : 45) * dt;   // blown by the wind
    // Bounce off the edges of the flying area, like a ball off a wall.
    if (b.x < 30 || b.x > WIDTH - 30) {
      b.x = clamp(b.x, 30, WIDTH - 30);
      b.heading = Math.PI - b.heading;
    }
    if (b.y < TILE * 1.2 || b.y > TILE * 10.8) {
      b.y = clamp(b.y, TILE * 1.2, TILE * 10.8);
      b.heading = -b.heading;
    }
  }

  // Golden fireflies only stay for a little while.
  bugs = bugs.filter((b) => b.stuck || b.kind !== "firefly" || b.age < BUGS.firefly.life);

  // Bring in new bugs to replace the ones that got eaten.
  for (let i = respawnTimers.length - 1; i >= 0; i--) {
    respawnTimers[i] -= dt;
    if (respawnTimers[i] <= 0) {
      respawnTimers.splice(i, 1);
      bugs.push(makeBug(randomBugKind()));
    }
  }

  goldenTimer += dt;
  if (goldenTimer >= (currentLevel().fireflyEvery || GOLDEN_EVERY)) {
    goldenTimer = 0;
    bugs.push(makeBug("firefly"));
    if (state === "play") sound("sparkle");
  }
}

// The tongue. t is how long it's been out; -1 means it's tucked in.
const tongue = { t: -1, dir: "up", reach: TONGUE_REACH, caught: [] };

function flickTongue() {
  if (state !== "play" || paused || frog.oops || tongue.t >= 0) return;
  if (canSpit()) {   // carrying Gertie's corn on her row: Space spits it
    spitCorn();
    return;
  }
  tongue.t = 0;
  tongue.dir = frog.facing;
  tongue.reach = TONGUE_REACH * (powers.tongue > 0 ? 2 : 1);   // Super Tongue!
  tongue.caught = [];
  sound("thwip");
}

// The tongue shoots out and comes back: its length follows half a
// "sine wave", which goes smoothly from 0 up to 1 and back down to 0.
function tongueLength() {
  return tongue.reach * Math.sin(Math.PI * clamp(tongue.t / TONGUE_TIME, 0, 1));
}

function mouthSpot() {
  const f = FACING[tongue.dir];
  return { x: frog.x + f.dx * 15, y: frog.y + f.dy * 15 };
}

function tongueTip() {
  const f = FACING[tongue.dir];
  const m = mouthSpot();
  const len = tongueLength();
  return { x: m.x + f.dx * len, y: m.y + f.dy * len };
}

function updateTongue(dt) {
  if (tongue.t < 0) return;
  tongue.t += dt;
  if (tongue.t >= TONGUE_TIME) {
    finishTongue();
    return;
  }
  const m = mouthSpot();
  const tip = tongueTip();
  for (const b of bugs) {
    if (b.stuck) continue;
    if (distanceToLine(b.x, b.y, m.x, m.y, tip.x, tip.y) < CATCH_RADIUS) {
      b.stuck = true;
      tongue.caught.push(b);
    }
  }
  if (boss && boss.kind === "chomper" && !boss.beaten) tryPullSticks(m, tip);
  if (boss && boss.kind === "beak" && !boss.beaten) tryTickle(m, tip);
  // Gertie's golden corn can be caught with the tongue too.
  if (boss && boss.kind === "gertie" && boss.corn && !boss.carrying &&
      distanceToLine(boss.corn.x, boss.corn.y, m.x, m.y, tip.x, tip.y) < 24) {
    grabCorn();
  }
  // Caught bugs ride on the tip of the tongue back to Pip's mouth.
  for (const b of tongue.caught) {
    b.x = tip.x;
    b.y = tip.y;
  }
}

// The tongue is back in: GULP! Add up the points for everything caught.
function finishTongue() {
  if (tongue.t < 0) return;
  tongue.t = -1;
  if (tongue.caught.length === 0) return;
  let points = 0;
  let contest = 0;
  for (const b of tongue.caught) {
    points += BUGS[b.kind].points;
    contest += BUGS[b.kind].contest;
    bugEaten(b);
  }
  const eaten = tongue.caught;
  bugs = bugs.filter((b) => !eaten.includes(b));
  tongue.caught = [];
  score += points;
  const wow = points >= 100 ? "  WOW!" : "";
  addPopup(frog.x, frog.y - 24, "+" + points + wow, points >= 100 ? "#ffd43b" : "#ffffff");
  sound("gulp");
  if (boss && boss.kind === "boris" && !boss.beaten) pipScoresInContest(contest);
  if (boss && boss.kind === "hoot" && !boss.beaten) {
    const flies = eaten.filter((b) => b.kind === "firefly").length;
    if (flies > 0) lightLantern(flies);
  }
}

// How far is the point (px, py) from the line between (ax, ay) and (bx, by)?
function distanceToLine(px, py, ax, ay, bx, by) {
  const dx = bx - ax;
  const dy = by - ay;
  const lengthSquared = dx * dx + dy * dy;
  let t = lengthSquared === 0 ? 0 : ((px - ax) * dx + (py - ay) * dy) / lengthSquared;
  t = clamp(t, 0, 1);
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
}

// Little floating words like "+10" and "BONK!".
const popups = [];

function addPopup(x, y, text, color, size) {
  popups.push({ x, y, text, color, size: size || 22, t: 0 });
}

function updatePopups(dt) {
  for (const p of popups) {
    p.t += dt;
    p.y -= 30 * dt;
  }
  for (let i = popups.length - 1; i >= 0; i--) {
    if (popups[i].t > 1.6) popups.splice(i, 1);
  }
}

// ---------------------------------------------------------------------------
// 4b. PICK-UPS
// ---------------------------------------------------------------------------
// Only one pick-up floats around at a time. It sits on one lily pad and
// rides along with it. Hop onto that pad to grab it.
let pickup = null;     // { kind, row, item, pad, age }
let pickupTimer = 0;   // countdown until the next one

function randomPickupKind() {
  // Pick one at random, but kinds with a bigger `chance` come up more.
  // (No hearts if you already have the most hearts you can.)
  const kinds = Object.keys(PICKUPS).filter((k) => k !== "heart" || lives < MAX_LIVES);
  let total = 0;
  for (const k of kinds) total += PICKUPS[k].chance;
  let roll = Math.random() * total;
  for (const k of kinds) {
    roll -= PICKUPS[k].chance;
    if (roll < 0) return k;
  }
  return kinds[0];
}

function spawnPickup() {
  const padLanes = lanes.filter((l) => l.type === "river" && l.ride === "lilypads" && !l.golden);
  if (padLanes.length === 0) return;
  const lane = padLanes[randomInt(padLanes.length)];
  pickup = { kind: randomPickupKind(), row: lane.row, item: randomInt(lane.count), pad: randomInt(lane.size), age: 0 };
}

function pickupSpot() {
  const item = lanes[pickup.row].items[pickup.item];
  return { x: item.x + TILE * (pickup.pad + 0.5), y: rowY(pickup.row) };
}

function updatePickups(dt) {
  if (!currentLevel().pickups) return;
  if (!pickup) {
    pickupTimer -= dt;
    if (pickupTimer <= 0) {
      spawnPickup();
      pickupTimer = PICKUP_EVERY;
    }
    return;
  }
  pickup.age += dt;
  if (pickup.age > PICKUP_STAYS) {
    pickup = null;   // it sank away
    return;
  }
  if (!frog.hop && !frog.oops && frog.row === pickup.row && Math.abs(frog.x - pickupSpot().x) < 24) {
    grabPickup();
  }
}

function grabPickup() {
  const kind = pickup.kind;
  const info = PICKUPS[kind];
  pickup = null;
  if (kind === "lotus") score += 50;
  else if (kind === "heart") lives = Math.min(lives + 1, MAX_LIVES);
  else if (kind === "bubble") hasBubble = true;
  else powers[kind] = info.time;   // Super Tongue, Snail Shell or Honey Drop
  addPopup(frog.x, frog.y - 34, info.name + "!", "#ffe066", 24);
  addPopup(frog.x, frog.y - 10, info.says, "#ffffff", 16);
  sound("power");
}

function updatePowers(dt) {
  for (const k in powers) powers[k] = Math.max(0, powers[k] - dt);
}

// ---------------------------------------------------------------------------
// 4c. BOSS 1: BULLFROG BORIS
// ---------------------------------------------------------------------------
// Boris sits in Lily Lagoon and won't let Pip in. It's a bug-eating contest!
// Every few seconds Boris shoots his long tongue at the closest bug he can
// reach. Whoever eats BORIS_CONTEST bugs first wins. If Boris wins, the
// contest just starts over (no heart lost). If Pip wins, Boris hops away
// and the lagoon is open.
let boss = null;

function makeBoss(kind) {
  if (kind === "gertie") return makeGertie();
  if (kind === "chomper") return makeChomper();
  if (kind === "whirly") return makeWhirly();
  if (kind === "hoot") return makeHoot();
  if (kind === "beak") return makeBeak();
  if (kind === "flood") return { kind: "flood", beaten: true };   // the lanes do all the work
  return makeBoris();
}

function updateBoss(dt) {
  if (!boss) return;
  if (boss.kind === "gertie") updateGertie(dt);
  else if (boss.kind === "chomper") updateChomper(dt);
  else if (boss.kind === "whirly") updateWhirly(dt);
  else if (boss.kind === "hoot") updateHoot(dt);
  else if (boss.kind === "beak") updateBeak(dt);
  else updateBoris(dt);
}

function makeBoris() {
  return {
    kind: "boris",
    x: WIDTH / 2,
    y: rowY(0) + 4,
    pip: 0,            // Pip's bugs in the contest
    them: 0,           // Boris's bugs
    wait: BORIS_EATS_EVERY,
    tongue: null,
    beaten: false,
    leave: 0,          // how long Boris has been hopping away
    laugh: 0,          // > 0 while Boris is laughing
  };
}

function borisMouth() {
  return { x: boss.x, y: boss.y + 26 };
}

function updateBoris(dt) {
  if (boss.beaten) {
    boss.leave += dt;
    return;
  }
  boss.laugh = Math.max(0, boss.laugh - dt);

  if (!boss.tongue) {
    boss.wait -= dt;
    if (boss.wait > 0) return;
    // Find the closest bug Boris can reach (below him, and not already caught).
    const m = borisMouth();
    let target = null;
    let closest = BORIS_REACH;
    for (const b of bugs) {
      const d = Math.hypot(b.x - m.x, b.y - m.y);
      if (!b.stuck && b.y > m.y && d < closest) {
        closest = d;
        target = b;
      }
    }
    if (!target) {
      boss.wait = 0.3;   // nothing close; look again in a moment
      return;
    }
    boss.tongue = { t: 0, target, bug: null, dx: 0, dy: 1, dist: closest };
    sound("thwip");
    return;
  }

  const t = boss.tongue;
  t.t += dt;
  const k = t.t / BORIS_TONGUE_TIME;
  const m = borisMouth();
  const targetOk = t.target && bugs.includes(t.target) && !t.target.stuck;
  if (k < 0.5 && targetOk) {
    // Going out: keep aiming at the bug, even as it flies around.
    const d = Math.hypot(t.target.x - m.x, t.target.y - m.y) || 1;
    t.dx = (t.target.x - m.x) / d;
    t.dy = (t.target.y - m.y) / d;
    t.dist = d;
  }
  const len = t.dist * Math.sin(Math.PI * clamp(k, 0, 1));
  t.tipX = m.x + t.dx * len;
  t.tipY = m.y + t.dy * len;
  if (!t.bug && k >= 0.5) {
    if (targetOk) {
      t.bug = t.target;
      t.bug.stuck = true;
    }
    t.target = null;   // got it, or Pip got it first
  }
  if (t.bug) {
    t.bug.x = t.tipX;
    t.bug.y = t.tipY;
  }
  if (k >= 1) {
    if (t.bug) {
      bugs = bugs.filter((b) => b !== t.bug);
      bugEaten(t.bug);
      boss.them += BUGS[t.bug.kind].contest;
      addPopup(boss.x + 60, boss.y + 20, "Boris " + Math.min(boss.them, BORIS_CONTEST) + "!", "#c0eb75", 18);
      sound("croak");
      if (boss.them >= BORIS_CONTEST) borisWinsRound();
    }
    boss.tongue = null;
    boss.wait = BORIS_EATS_EVERY * (0.8 + Math.random() * 0.4);
  }
}

function pipScoresInContest(amount) {
  boss.pip += amount;
  if (boss.pip >= BORIS_CONTEST) {
    boss.beaten = true;
    if (boss.tongue && boss.tongue.bug) boss.tongue.bug.stuck = false;   // he drops it
    boss.tongue = null;
    score += 300;
    addPopup(WIDTH / 2, rowY(2), "You win! Boris hops away. +300", "#ffe066", 26);
    sound("fanfare");
  }
}

function borisWinsRound() {
  boss.pip = 0;
  boss.them = 0;
  boss.laugh = 1.5;
  addPopup(WIDTH / 2, rowY(2), "HA! Boris wins this round. Try again!", "#c0eb75", 22);
  sound("blocked");
}

// ---------------------------------------------------------------------------
// 4d. GEESE, AND BOSS 2: GERTIE THE GIANT GOOSE
// ---------------------------------------------------------------------------
// Little geese waddle back and forth on some meadows. Now and then they
// stop to peck at the grass, or turn around.
function updateGeese(dt) {
  const slow = powers.snail > 0 ? SNAIL_SLOW : 1;
  for (const lane of lanes) {
    if (!lane.flock) continue;
    for (const g of lane.flock) {
      if (g.pause > 0) {
        g.pause -= dt;
        continue;
      }
      g.x += g.dir * lane.gooseSpeed * slow * dt;
      g.turn -= dt;
      if (g.x < 30 || g.x > WIDTH - 30 || g.turn <= 0) {
        g.x = clamp(g.x, 30, WIDTH - 30);
        if (g.turn <= 0 && Math.random() < 0.5) g.pause = 0.6 + Math.random();   // peck peck
        g.dir = -g.dir;
        g.turn = 2 + Math.random() * 4;
      }
    }
  }
}

// Gertie waddles back and forth along her meadow (row GERTIE_ROW). If Pip
// bumps into her, BONK! (Only on her own row: she can't hurt you above or
// below.) To calm her down, catch a golden corn cob, get on her row, and
// press Space: Pip SPITS the corn toward her. When she eats it, it counts.
function makeGertie() {
  return {
    kind: "gertie",
    x: WIDTH / 2,
    y: rowY(GERTIE_ROW),
    dir: 1,            // 1 = facing right, -1 = facing left
    mode: "walk",      // "walk" or "eat"
    modeTime: 0,
    turn: 3,           // countdown until she might turn around
    fed: 0,            // corn cobs eaten so far
    corn: null,        // where the golden corn is: { x, y }
    carrying: false,   // true while Pip has the corn in its mouth
    spit: null,        // corn flying through the air: { x, y, dir, dist }
    cornWait: 1,       // countdown until a new corn cob appears
    grace: 0,          // a moment she can't hurt Pip (after a Bubble pops)
    beaten: false,
    leave: 0,          // how long she's been flying away
  };
}

function placeCorn() {
  // Corn only shows up on safe grass (and the start), never on Gertie's row.
  const rows = [];
  lanes.forEach((l, r) => {
    if ((l.type === "meadow" || l.type === "start") && r !== GERTIE_ROW) rows.push(r);
  });
  const row = rows[randomInt(rows.length)];
  boss.corn = { x: 60 + Math.random() * (WIDTH - 120), y: rowY(row) };
  sound("sparkle");
}

function grabCorn() {
  boss.corn = null;
  boss.carrying = true;
  addPopup(frog.x, frog.y - 30, "Got it! Get on Gertie's row and press Space.", "#ffe066", 18);
  sound("power");
}

// Pip drops the corn when bonked or splashed. A new one shows up soon.
function dropCorn() {
  if (!boss || boss.kind !== "gertie" || !boss.carrying) return;
  boss.carrying = false;
  boss.cornWait = 1.5;
  addPopup(frog.x, frog.y + 10, "Oops, dropped the corn!", "#ffffff", 16);
}

// Pip spits the corn toward Gertie, along her row.
function canSpit() {
  return boss && boss.kind === "gertie" && boss.carrying && !boss.beaten && !boss.spit &&
    boss.mode !== "eat" && frog.row === GERTIE_ROW && !frog.hop;
}

function spitCorn() {
  const dir = boss.x >= frog.x ? 1 : -1;
  frog.facing = dir > 0 ? "right" : "left";
  boss.carrying = false;
  boss.spit = { x: frog.x + dir * 20, y: frog.y, dir, dist: 0 };
  sound("spit");
}

function updateGertie(dt) {
  if (boss.beaten) {
    boss.leave += dt;
    return;
  }
  boss.grace = Math.max(0, boss.grace - dt);

  // A new corn cob, if there isn't one anywhere.
  if (!boss.corn && !boss.carrying && !boss.spit) {
    boss.cornWait -= dt;
    if (boss.cornWait <= 0) placeCorn();
  }
  // Pip can also just hop onto the corn.
  if (boss.corn && !frog.hop && !frog.oops && Math.hypot(frog.x - boss.corn.x, frog.y - boss.corn.y) < 26) grabCorn();

  boss.modeTime += dt;
  const slow = powers.snail > 0 ? SNAIL_SLOW : 1;
  if (boss.mode === "walk") {
    boss.x += boss.dir * GERTIE_SPEED * slow * dt;
    boss.turn -= dt;
    if (boss.x < 70 || boss.x > WIDTH - 70 || boss.turn <= 0) {
      boss.x = clamp(boss.x, 70, WIDTH - 70);
      if (boss.x <= 70) boss.dir = 1;
      else if (boss.x >= WIDTH - 70) boss.dir = -1;
      else if (Math.random() < 0.4) boss.dir = -boss.dir;
      boss.turn = 2 + Math.random() * 3;
    }
  } else if (boss.mode === "eat" && boss.modeTime >= 1.0) {
    setGertieMode("walk");
  }

  // Corn flying through the air.
  if (boss.spit) {
    const sp = boss.spit;
    const step = SPIT_SPEED * dt;
    sp.x += sp.dir * step;
    sp.dist += step;
    if (Math.abs(sp.x - boss.x) < GERTIE_HIT) {
      boss.spit = null;
      feedGertie();
    } else if (sp.dist > SPIT_RANGE || sp.x < 0 || sp.x > WIDTH) {
      boss.spit = null;
      boss.cornWait = 1;
      addPopup(Math.min(Math.max(sp.x, 60), WIDTH - 60), sp.y - 20, "Missed! Get closer.", "#ffffff", 18);
      sound("blocked");
    }
  }

  // Bumping into Gertie (only on her own row) loses a heart. She's too busy
  // eating to notice you for a moment after she eats.
  if (boss.mode !== "eat" && boss.grace <= 0 && !frog.hop && !frog.oops &&
      frog.row === GERTIE_ROW && Math.abs(frog.x - boss.x) < GERTIE_HIT) {
    if (hasBubble) boss.grace = 1.2;   // the Bubble pops, then Pip gets a moment to hop away
    oops("bonk");
  }
}

function setGertieMode(mode) {
  boss.mode = mode;
  boss.modeTime = 0;
}

function feedGertie() {
  boss.fed += 1;
  setGertieMode("eat");
  sound("gulp");
  if (boss.fed >= GERTIE_CORN) {
    boss.beaten = true;
    score += 300;
    addPopup(WIDTH / 2, rowY(GERTIE_ROW - 2), "Gertie is happy! She flies away. +300", "#ffe066", 24);
    sound("fanfare");
  } else {
    boss.cornWait = 1;
    addPopup(boss.x, boss.y - 40, "Yum! " + boss.fed + " of " + GERTIE_CORN, "#ffffff", 22);
  }
}

// ---------------------------------------------------------------------------
// 4f. BOSS 3: CHIEF CHOMPER
// ---------------------------------------------------------------------------
// Chief Chomper's dam fills one row (DAM_ROW) and blocks the way to the
// lagoon. It's made of sticks, but only a few are LOOSE (they glow). Stand
// on a log or lily pad in the water just below, aim up, and flick your tongue
// at a loose stick to pull it out. Chomper waddles back and forth along the
// dam, and any stick he's standing near is guarded. Pull STICKS_TO_PULL loose
// sticks and the dam breaks!
let chompBlockAt = -10;

function makeChomper() {
  // Seven sticks along the dam; pick three of them at random to be loose.
  const loose = [];
  while (loose.length < STICKS_TO_PULL) {
    const i = randomInt(7);
    if (!loose.includes(i)) loose.push(i);
  }
  const sticks = [];
  for (let i = 0; i < 7; i++) sticks.push({ x: 100 + i * 100, loose: loose.includes(i), pulled: false, pullT: 0 });
  return { kind: "chomper", x: WIDTH / 2, y: rowY(DAM_ROW), dir: 1, turn: 3, sticks, pulled: 0, beaten: false, leave: 0 };
}

function updateChomper(dt) {
  if (boss.beaten) {
    boss.leave += dt;
    return;
  }
  const slow = powers.snail > 0 ? SNAIL_SLOW : 1;
  boss.x += boss.dir * CHOMPER_SPEED * slow * dt;
  boss.turn -= dt;
  if (boss.x < 80 || boss.x > WIDTH - 80 || boss.turn <= 0) {
    boss.x = clamp(boss.x, 80, WIDTH - 80);
    if (boss.x <= 80) boss.dir = 1;
    else if (boss.x >= WIDTH - 80) boss.dir = -1;
    else if (Math.random() < 0.5) boss.dir = -boss.dir;
    boss.turn = 2 + Math.random() * 3;
  }
  for (const st of boss.sticks) if (st.pulled) st.pullT += dt;
}

// Called while the tongue is out (from updateTongue).
function tryPullSticks(mouth, tip) {
  for (const st of boss.sticks) {
    if (st.pulled) continue;
    if (distanceToLine(st.x, rowY(DAM_ROW), mouth.x, mouth.y, tip.x, tip.y) >= STICK_CATCH) continue;
    if (!st.loose || Math.abs(st.x - boss.x) < CHOMPER_GUARD) {
      // Too tight, or Chomper is guarding it: the tongue bounces back.
      tongue.t = Math.max(tongue.t, TONGUE_TIME * 0.5);
      if (time - chompBlockAt > 1) {
        addPopup(st.x, rowY(DAM_ROW) + 36, st.loose ? "Chomper is guarding it!" : "That one's stuck tight!", "#ffffff", 16);
        chompBlockAt = time;
      }
      sound("blocked");
      return;
    }
    st.pulled = true;
    boss.pulled += 1;
    score += 100;
    addPopup(st.x, rowY(DAM_ROW) + 36, "POP! " + boss.pulled + " of " + STICKS_TO_PULL + "  +100", "#ffe066", 20);
    sound("pop");
    if (boss.pulled >= STICKS_TO_PULL) {
      boss.beaten = true;
      score += 300;
      addPopup(WIDTH / 2, rowY(3), "The dam breaks! +300", "#ffe066", 26);
      sound("fanfare");
    }
    return;
  }
}

// ---------------------------------------------------------------------------
// 4g. WIND, FLOODS, NIGHT, CROWS, LIGHTNING, AND BOSSES 4 TO 7
// ---------------------------------------------------------------------------
// ----- Wind (Stage 4) -----
// A gust has three steps: calm, then "warn" (leaves blow, that's your
// warning), then "gust" (the push). With wind.double there are two pushes.
const wind = { state: "calm", t: 0, dir: 1, next: 99, pushes: 0 };
const leaves = [];

// With `wind: { lanes: true }`, rafts floating WITH the wind go faster and
// rafts floating against it go slower, but only during the gust.
function windFactor(lane) {
  const cfg = currentLevel().wind;
  if (!cfg || !cfg.lanes || wind.state !== "gust" || lane.type !== "river") return 1;
  return lane.dir === wind.dir ? 1.6 : 0.5;
}

function updateWind(dt) {
  const cfg = currentLevel().wind;
  if (!cfg) return;
  wind.t += dt;
  if (wind.state === "calm") {
    wind.next -= dt;
    if (wind.next <= 0) {
      wind.dir = Math.random() < 0.5 ? -1 : 1;
      wind.state = "warn";
      wind.t = 0;
      sound("wind");
    }
  } else if (wind.state === "warn") {
    if (wind.t >= WIND_WARN) {
      wind.state = "gust";
      wind.t = 0;
      wind.pushes = 0;
    }
  } else {
    const pushes = cfg.double ? 2 : 1;
    if (wind.pushes < pushes && wind.t >= wind.pushes * 0.7) {
      wind.pushes += 1;
      blowPip();
    }
    if (wind.t >= (pushes - 1) * 0.7 + 0.6) {
      wind.state = "calm";
      wind.next = cfg.every * (0.8 + Math.random() * 0.4);
    }
  }
}

// The push: Pip slides one square with the wind, like a hop you didn't choose.
function blowPip() {
  if (frog.oops) return;
  sound("whoosh");
  if (frog.hop) {
    frog.hop.toX = clamp(frog.hop.toX + wind.dir * TILE, TILE / 2, WIDTH - TILE / 2);
    return;
  }
  const newX = clamp(frog.x + wind.dir * TILE, TILE / 2, WIDTH - TILE / 2);
  if (newX === frog.x) return;
  frog.nextMove = null;
  frog.hop = { fromX: frog.x, fromY: frog.y, toX: newX, toY: frog.y, toRow: frog.row, t: 0 };
}

function updateLeaves(dt) {
  if (wind.state !== "calm" && Math.random() < dt * 45) {
    const colors = ["#e8590c", "#f08c00", "#c92a2a", "#a9a928", "#74b816"];
    leaves.push({
      x: wind.dir > 0 ? -20 : WIDTH + 20,
      y: 45 + Math.random() * 550,
      vx: wind.dir * (wind.state === "gust" ? 900 : 380) * (0.7 + Math.random() * 0.6),
      vy: (Math.random() - 0.5) * 90,
      turn: Math.random() * 6,
      color: colors[randomInt(colors.length)],
    });
  }
  for (const l of leaves) {
    l.x += l.vx * dt;
    l.y += l.vy * dt + Math.sin(time * 6 + l.turn) * 0.6;
    l.turn += dt * 8;
  }
  for (let i = leaves.length - 1; i >= 0; i--) {
    if (leaves[i].x < -40 || leaves[i].x > WIDTH + 40) leaves.splice(i, 1);
  }
}

// ----- Floods (Stage 7) -----
// A flood lane goes dry (a normal road), warn (water creeps in), wet (it's
// a river of logs) and drain (the water goes back down) over and over.
let levelClock = 0;   // seconds since the level started (only counts while you play)

function floodPhase(f) {
  if (f.mode === "once") {
    if (levelClock >= f.at) return "wet";
    return levelClock >= f.at - FLOOD_WARN ? "warn" : "dry";
  }
  const cycle = f.dry + FLOOD_WARN + f.wet + FLOOD_DRAIN;
  const t = (levelClock + f.offset) % cycle;
  if (t < f.dry) return "dry";
  if (t < f.dry + FLOOD_WARN) return "warn";
  if (t < f.dry + FLOOD_WARN + f.wet) return "wet";
  return "drain";
}

function updateFloods(dt) {
  levelClock += dt;
  for (const lane of lanes) {
    if (lane.quiet > 0) lane.quiet -= dt;
    const f = lane.flood;
    if (!f) continue;
    f.pt += dt;
    const phase = floodPhase(f);
    if (phase !== f.phase) {
      f.phase = phase;
      f.pt = 0;
      if (phase === "warn") sound("rumble");
    }
    // Make sure the lane matches the phase (this also fixes things up if time ever jumps).
    if ((phase === "wet" || phase === "drain") && lane.type !== "river") floodLane(lane);
    else if ((phase === "dry" || phase === "warn") && lane.type === "river" && f.home.type !== "river") drainLane(lane, true);
  }
}

// The road becomes a river. If Pip is standing there, a log appears under
// Pip, so the flood never drops you in without a chance.
function floodLane(lane) {
  const r = lane.flood.river;
  lane.type = "river";
  lane.ride = "log";
  lane.size = r.size;
  lane.count = r.count;
  lane.speed = r.speed;
  lane.dir = r.dir;
  delete lane.vehicle;
  configureLane(lane);
  lane.dist = Math.random() * lane.loop;
  if (frog.row === lane.row || (frog.hop && frog.hop.toRow === lane.row)) lane.dist = frog.x + lane.w / 2;
  updateLanes(0);
}

// The water goes back down. Cars are "quiet" (harmless) for a moment.
function drainLane(lane, quiet) {
  const h = lane.flood.home;
  lane.type = h.type;
  lane.vehicle = h.vehicle;
  lane.count = h.count;
  lane.speed = h.speed;
  lane.dir = h.dir;
  delete lane.ride;
  delete lane.size;
  configureLane(lane);
  lane.dist = Math.random() * (lane.loop || 1);
  lane.quiet = quiet ? 1.3 : 0;
  updateLanes(0);
}

function resetFloods() {
  levelClock = 0;
  for (const lane of lanes) {
    const f = lane.flood;
    if (!f) continue;
    if (lane.type !== f.home.type) drainLane(lane, false);
    f.phase = "dry";
    f.pt = 0;
    lane.quiet = 0;
  }
}

// If Pip is standing in a river with nothing under their feet (after a
// Bubble pops, say), slide a log under Pip.
function rescueUnderPip() {
  const lane = lanes[frog.row];
  if (lane.type === "river" && !platformUnder(lane, frog.x)) {
    lane.dist = frog.x + lane.w / 2;
    updateLanes(0);
  }
}

// ----- Storm (Stage 7): rain, lightning flashes, and lightning STRIKES -----
let flash = 0;        // how bright the lightning flash is right now (0 to 1)
let nextFlash = 5;

function updateStorm(dt) {
  flash = Math.max(0, flash - dt * 2.5);
  const cfg = currentLevel().storm;
  if (!cfg || state !== "play") return;
  nextFlash -= dt;
  if (nextFlash <= 0) {
    nextFlash = 5 + Math.random() * 7;
    flash = 0.9;
    sound("thunder");
  }
}

// ----- Crows and lightning strikes (Stages 6 and 7) -----
// A strike is a warning on the ground, then a hit. For the first part of the
// warning it follows its target (Pip, or a bug), then it LOCKS, so you have
// a moment to hop away.
const strikes = [];
const strafes = [];
let crowTimer = 4;
let strafeTimer = 6;
let boltTimer = 99;

function resetHazards() {
  const lv = currentLevel();
  wind.state = "calm";
  wind.t = 0;
  wind.next = lv.wind ? lv.wind.every : 99;
  leaves.length = 0;
  strikes.length = 0;
  strafes.length = 0;
  crowTimer = 4;
  strafeTimer = lv.crows && lv.crows.strafe ? lv.crows.strafe : 99;
  boltTimer = lv.storm && lv.storm.strikes ? lv.storm.strikes : 99;
  nextFlash = 3 + Math.random() * 3;
  flash = 0;
  if (boss && boss.kind === "beak") resetBeak();
}

function newStrike(kind, bug, delay) {
  strikes.push({ kind, bug: bug || null, t: -(delay || 0), warn: kind === "bolt" ? BOLT_WARN : CROW_WARN, x: frog.x, y: frog.y, hit: false });
}

function updateStrikes(dt) {
  const lv = currentLevel();
  if (state === "play" && lv.crows) {
    crowTimer -= dt;
    if (crowTimer <= 0) {
      crowTimer = lv.crows.every * (0.8 + Math.random() * 0.4);
      const count = lv.crows.pairs ? 2 : 1;
      for (let i = 0; i < count; i++) {
        // Some crows go for a bug instead of Pip. Nobody goes for Pip on the start grass.
        const bugsAround = bugs.filter((b) => !b.stuck && b.kind !== "firefly");
        const wantBug = bugsAround.length > 0 && (i === 1 || Math.random() < 0.35 || frog.row === ROWS - 1);
        if (wantBug) newStrike("crow", bugsAround[randomInt(bugsAround.length)], i * 0.5);
        else if (frog.row !== ROWS - 1) newStrike("crow", null, i * 0.5);
      }
      sound("caw");
    }
    if (lv.crows.strafe) {
      strafeTimer -= dt;
      if (strafeTimer <= 0) {
        strafeTimer = lv.crows.strafe * (0.8 + Math.random() * 0.4);
        // The crow flies along the row Pip is on right now (if that's not the start or the goal).
        if (frog.row > 0 && frog.row < ROWS - 1) strafes.push({ row: frog.row, dir: Math.random() < 0.5 ? -1 : 1, t: 0, x: 0 });
      }
    }
  }
  if (state === "play" && lv.storm && lv.storm.strikes) {
    boltTimer -= dt;
    if (boltTimer <= 0) {
      boltTimer = lv.storm.strikes * (0.8 + Math.random() * 0.4);
      if (frog.row !== ROWS - 1) newStrike("bolt");
    }
  }

  for (const s of strikes) {
    s.t += dt;
    if (s.t < 0) continue;
    if (s.t < s.warn * 0.55) {
      // Still following its target.
      if (s.bug) {
        if (bugs.includes(s.bug) && !s.bug.stuck) { s.x = s.bug.x; s.y = s.bug.y; }
      } else {
        s.x = frog.x;
        s.y = frog.y;
      }
    }
    if (!s.hit && s.t >= s.warn) {
      s.hit = true;
      if (s.kind === "bolt") {
        flash = 1;
        sound("thunder");
      }
      if (s.bug) {
        if (bugs.includes(s.bug) && !s.bug.stuck && Math.hypot(s.bug.x - s.x, s.bug.y - s.y) < 44) {
          bugs = bugs.filter((b) => b !== s.bug);
          bugEaten(s.bug);
          addPopup(s.x, s.y - 12, "A crow stole a bug!", "#ffc9c9", 16);
        }
      } else if (state === "play" && !frog.oops && Math.hypot(frog.x - s.x, frog.y - s.y) < (s.kind === "bolt" ? BOLT_HIT : CROW_HIT)) {
        oops(s.kind === "bolt" ? "zap" : "peck");
      }
    }
  }
  for (let i = strikes.length - 1; i >= 0; i--) {
    if (strikes[i].t > strikes[i].warn + 0.7) strikes.splice(i, 1);
  }

  for (const s of strafes) {
    s.t += dt;
    if (s.t >= STRAFE_WARN) {
      const run = (s.t - STRAFE_WARN) * STRAFE_SPEED;
      s.x = s.dir > 0 ? -60 + run : WIDTH + 60 - run;
      const pipRow = frog.hop ? frog.hop.toRow : frog.row;
      if (state === "play" && !frog.oops && pipRow === s.row && Math.abs(frog.x - s.x) < 34) oops("peck");
    }
  }
  for (let i = strafes.length - 1; i >= 0; i--) {
    if (strafes[i].t > STRAFE_WARN + (WIDTH + 140) / STRAFE_SPEED) strafes.splice(i, 1);
  }
}

// ----- Boss 4: Whirly the Whirlwind (Stage 4) -----
// The lagoon blew away! Only one golden lily pad floats across the top.
// Whirly roams the middle of the screen. If she touches Pip, she spins
// Pip back two rows (to safe ground). There's nothing to "beat": just get
// to the golden pad and up to the shore.
function makeWhirly() {
  return { kind: "whirly", beaten: true, x: WIDTH / 2, y: rowY(6), tx: WIDTH / 2, ty: rowY(6), grace: 0, spin: 0 };
}

function updateWhirly(dt) {
  boss.spin += dt;
  boss.grace = Math.max(0, boss.grace - dt);
  const slow = powers.snail > 0 ? SNAIL_SLOW : 1;
  const d = Math.hypot(boss.tx - boss.x, boss.ty - boss.y);
  if (d < 8) {
    // Pick somewhere new to go. Half the time, toward Pip!
    if (Math.random() < 0.5 && frog.row > 1 && frog.row < ROWS - 1) {
      boss.tx = frog.x;
      boss.ty = frog.y;
    } else {
      boss.tx = 60 + Math.random() * (WIDTH - 120);
      boss.ty = rowY(3 + randomInt(7));
    }
  } else {
    boss.x += ((boss.tx - boss.x) / d) * WHIRLY_SPEED * slow * dt;
    boss.y += ((boss.ty - boss.y) / d) * WHIRLY_SPEED * slow * dt;
  }
  if (boss.grace <= 0 && state === "play" && !frog.oops && !frog.hop && Math.hypot(frog.x - boss.x, frog.y - boss.y) < WHIRLY_HIT) {
    // WHOOSH! Spin Pip back two rows, to the next safe grass.
    let row = Math.min(frog.row + 2, ROWS - 1);
    while (row < ROWS - 1 && lanes[row].type !== "meadow" && lanes[row].type !== "start") row += 1;
    finishTongue();
    frog.row = row;
    frog.y = rowY(row);
    frog.hop = null;
    frog.nextMove = null;
    frog.facing = "up";
    frog.lastSafeRow = row;
    boss.grace = 1.5;
    addPopup(frog.x, frog.y - 24, "WHOOSH! Spun back!", "#ffffff", 24);
    sound("whoosh");
  }
}

// ----- Boss 5: Professor Hoot (Stage 5) -----
// Hoot's two spotlight eyes sweep across the pond. If one catches Pip, Pip
// goes back to the start (no heart lost, but the timer keeps going). Catch
// FIREFLIES_FOR_LANTERN golden fireflies with your tongue to light the
// lantern, and the way to the lagoon opens.
function makeHoot() {
  return { kind: "hoot", beaten: false, lit: 0, grace: 0, clock: 0 };
}

function hootBeam(i) {
  const c = boss.clock;
  return { x: WIDTH / 2 + 330 * Math.sin(c * 0.62 + i * 2.7), y: rowY(5.5) + 215 * Math.sin(c * 0.41 + i * 1.9) };
}

function updateHoot(dt) {
  if (boss.beaten) return;
  boss.clock += dt * (1 + 0.12 * boss.lit);   // he sweeps a bit faster as the lantern fills up
  boss.grace = Math.max(0, boss.grace - dt);
  if (boss.grace > 0 || state !== "play" || frog.oops || frog.row === ROWS - 1) return;
  for (let i = 0; i < 2; i++) {
    const b = hootBeam(i);
    if (Math.hypot(frog.x - b.x, frog.y - b.y) < HOOT_BEAM) {
      boss.grace = 1.5;
      sendToStart("Hoot spotted you!");
      return;
    }
  }
}

function lightLantern(n) {
  boss.lit = Math.min(FIREFLIES_FOR_LANTERN, boss.lit + n);
  addPopup(WIDTH - 120, rowY(2), "Lantern " + boss.lit + " of " + FIREFLIES_FOR_LANTERN, "#ffe066", 20);
  if (boss.lit >= FIREFLIES_FOR_LANTERN) {
    boss.beaten = true;
    score += 300;
    addPopup(WIDTH / 2, rowY(3), "The lantern is lit! +300", "#ffe066", 26);
    sound("fanfare");
  }
}

// Back to the start, no heart lost. (Used by Hoot's spotlights.)
function sendToStart(message) {
  finishTongue();
  dropCorn();
  addPopup(frog.x, frog.y - 24, message, "#ffffff", 22);
  frog.row = ROWS - 1;
  frog.y = rowY(frog.row);
  frog.hop = null;
  frog.nextMove = null;
  frog.facing = "up";
  frog.lastSafeRow = frog.row;
  sound("blocked");
}

// ----- Boss 6: Big Beak (Stage 6) -----
// Big Beak circles overhead (you see his shadow). Every few seconds he picks
// where Pip is standing and dives. His shadow follows Pip for a moment, then
// locks. After he lands he rests for a few seconds, and that's when you
// tickle his tail feathers with your tongue. 3 tickles and he flies off giggling.
function makeBeak() {
  return { kind: "beak", beaten: false, mode: "circle", modeTime: 0, wait: 3, x: 0, y: 0, dir: 1, row: 5, tickles: 0, cool: 0, leave: 0 };
}

function resetBeak() {
  boss.mode = "circle";
  boss.modeTime = 0;
  boss.wait = 3;
}

function setBeakMode(mode) {
  boss.mode = mode;
  boss.modeTime = 0;
}

function updateBeak(dt) {
  boss.modeTime += dt;
  boss.cool = Math.max(0, boss.cool - dt);
  if (boss.beaten) {
    boss.leave += dt;
    return;
  }
  if (boss.mode === "circle") {
    boss.wait -= dt;
    if (boss.wait <= 0 && state === "play") {
      boss.x = frog.x;
      boss.y = frog.y;
      setBeakMode("warn");
      sound("caw");
    }
  } else if (boss.mode === "warn") {
    if (boss.modeTime < BEAK_WARN * 0.55) {
      boss.x = frog.x;
      boss.y = frog.y;
    }
    if (boss.modeTime >= BEAK_WARN) {
      // He lands!
      boss.row = clamp(Math.floor(boss.y / TILE), 0, ROWS - 1);
      boss.dir = Math.random() < 0.5 ? -1 : 1;
      if (state === "play" && !frog.oops && Math.hypot(frog.x - boss.x, frog.y - boss.y) < BEAK_HIT) oops("peck");
      setBeakMode("rest");
      sound("bonk");
    }
  } else if (boss.mode === "rest") {
    const lane = lanes[boss.row];
    if (lane.type === "river") boss.x += laneVelocity(lane) * dt;   // resting on a log: he rides along
    if (boss.modeTime >= BEAK_REST || boss.x < -30 || boss.x > WIDTH + 30) setBeakMode("leave");
  } else if (boss.mode === "leave") {
    if (boss.modeTime >= 1) {
      setBeakMode("circle");
      boss.wait = 2.5;
    }
  }
}

function beakTail() {
  return { x: boss.x - boss.dir * BEAK_TAIL, y: boss.y };
}

function tryTickle(mouth, tip) {
  if (boss.mode !== "rest" || boss.cool > 0) return;
  const tail = beakTail();
  if (distanceToLine(tail.x, tail.y, mouth.x, mouth.y, tip.x, tip.y) >= 30) return;
  boss.tickles += 1;
  boss.cool = 0.8;
  sound("giggle");
  if (boss.tickles >= TICKLES_NEEDED) {
    boss.beaten = true;
    boss.leave = 0;
    score += 300;
    addPopup(WIDTH / 2, rowY(3), "Big Beak flies off giggling! +300", "#ffe066", 24);
    sound("fanfare");
  } else {
    addPopup(tail.x, tail.y - 30, "Tee-hee! " + boss.tickles + " of " + TICKLES_NEEDED, "#ffffff", 20);
  }
}

// ---------------------------------------------------------------------------
// 4e. UNLOCKED LEVELS
// ---------------------------------------------------------------------------
// The game remembers the furthest level you've finished (as one number:
// Stage 2 Level 1 is 6). On "Pick a Level" you can play any level up to
// one past that.
let completed = loadProgress();
let testMode = false;   // TEST unlocks everything (see the top of the file)

function loadProgress() {
  try { return Number(localStorage.getItem(PROGRESS_KEY)) || 0; } catch (e) { return 0; }
}

function saveProgress(n) {
  if (testMode || n <= completed) return;   // test games don't unlock anything
  completed = n;
  try { localStorage.setItem(PROGRESS_KEY, String(completed)); } catch (e) { /* ignore */ }
}

function isUnlocked(stage, level) {
  return testMode || stage * LEVELS_PER_STAGE + level + 1 <= completed + 1;
}

// ---------------------------------------------------------------------------
// 5. INPUT
// ---------------------------------------------------------------------------
const KEY_DIRS = {
  ArrowUp: "up", KeyW: "up",
  ArrowDown: "down", KeyS: "down",
  ArrowLeft: "left", KeyA: "left",
  ArrowRight: "right", KeyD: "right",
};

window.addEventListener("keydown", (e) => {
  startAudio();
  if (KEY_DIRS[e.code] || e.code === "Space") e.preventDefault();   // don't scroll the page
  if (e.repeat) return;   // one hop per key press, even if you hold it down
  if (e.code === "KeyM") { muted = !muted; return; }
  if (e.code === "KeyP") { togglePause(); return; }
  if (state === "name") return;
  if (state === "select") { selectKey(e.code); return; }
  if (state === "title" && e.code === "KeyL") { openSelect(); return; }
  if (state === "title" || state === "over" || state === "scores" || state === "card") {
    if (e.code === "Space" || e.code === "Enter") pressStart();
    return;
  }
  if (KEY_DIRS[e.code]) tryHop(KEY_DIRS[e.code]);
  else if (e.code === "Space") flickTongue();
});

function togglePause() {
  if (state === "play" || state === "crossed") paused = !paused;
}

function pressStart() {
  // The waits stop a frantic key press from skipping past things.
  if (state === "card") {
    if (cardTimer > 0.5) beginLevel();
    return;
  }
  if (state === "over") {
    if (overTimer > 0.8) afterGameOver();
    return;
  }
  if (state === "scores") {
    if (scoresTimer > 0.6) state = "title";   // back to Play / Pick a Level
    return;
  }
  startGame();
}

// ----- Pick a Level -----
// The grid has one row per stage and one box per level. Arrow keys move the
// yellow box, Space plays it. Locked levels show a padlock.
let pick = { stage: 0, level: 0 };
let testLetters = "";
let selectTimer = 0;

function openSelect() {
  // Start on the newest level you can play.
  const next = Math.min(completed, STAGES.length * LEVELS_PER_STAGE - 1);
  pick = { stage: Math.floor(next / LEVELS_PER_STAGE), level: next % LEVELS_PER_STAGE };
  testLetters = "";
  selectTimer = 0;
  state = "select";
}

function selectKey(code) {
  if (code === "Escape" || code === "Backspace") { state = "title"; return; }
  if (code === "ArrowLeft") pick.level = Math.max(0, pick.level - 1);
  if (code === "ArrowRight") pick.level = Math.min(LEVELS_PER_STAGE - 1, pick.level + 1);
  if (code === "ArrowUp") pick.stage = Math.max(0, pick.stage - 1);
  if (code === "ArrowDown") pick.stage = Math.min(STAGES.length - 1, pick.stage + 1);
  if (code === "Space" || code === "Enter") playPicked();
  // The secret grown-up test code: T E S T.
  if (code.startsWith("Key")) {
    testLetters = (testLetters + code.slice(3)).slice(-4);
    if (testLetters === "TEST" && !testMode) {
      testMode = true;
      sound("fanfare");
    }
  }
}

function playPicked() {
  if (!isUnlocked(pick.stage, pick.level)) {
    sound("blocked");
    return;
  }
  startAt(pick.stage, pick.level);
}

// Where each box is on the screen (used for drawing AND for taps).
const GRID = { left: 330, top: 96, boxW: 78, boxH: 46, gapX: 14, gapY: 58 };

function gridBox(stage, level) {
  return { x: GRID.left + level * (GRID.boxW + GRID.gapX), y: GRID.top + stage * GRID.gapY, w: GRID.boxW, h: GRID.boxH };
}

// The two buttons on the title screen, and the Back button on Pick a Level.
const PLAY_BUTTON = { x: 175, y: 430, w: 210, h: 52 };
const PICK_BUTTON = { x: 415, y: 430, w: 210, h: 52 };
const BACK_BUTTON = { x: 20, y: 18, w: 100, h: 38 };

function inBox(p, b) {
  return p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h;
}

// The canvas is stretched to fit the window, so turn a tap's spot on the
// page into a spot in the game's own 800 x 600 world.
function canvasPoint(e) {
  const r = canvas.getBoundingClientRect();
  return { x: ((e.clientX - r.left) / r.width) * WIDTH, y: ((e.clientY - r.top) / r.height) * HEIGHT };
}

// Tablets: swipe to hop, tap to stick out your tongue.
let swipeStart = null;

canvas.addEventListener("pointerdown", (e) => {
  startAudio();
  swipeStart = { x: e.clientX, y: e.clientY };
  e.preventDefault();
});

canvas.addEventListener("pointerup", (e) => {
  if (!swipeStart) return;
  const dx = e.clientX - swipeStart.x;
  const dy = e.clientY - swipeStart.y;
  swipeStart = null;
  if (state === "name") return;
  const p = canvasPoint(e);
  if (state === "title") {
    if (inBox(p, PICK_BUTTON)) openSelect();
    else if (inBox(p, PLAY_BUTTON)) pressStart();
    return;
  }
  if (state === "select") {
    if (inBox(p, BACK_BUTTON)) { state = "title"; return; }
    for (let st = 0; st < STAGES.length; st++) {
      for (let lv = 0; lv < LEVELS_PER_STAGE; lv++) {
        if (inBox(p, gridBox(st, lv))) {
          pick = { stage: st, level: lv };
          playPicked();
        }
      }
    }
    return;
  }
  if (state === "over" || state === "scores" || state === "card") {
    pressStart();
    return;
  }
  if (Math.hypot(dx, dy) < 25) {
    flickTongue();   // a tap
  } else if (Math.abs(dx) > Math.abs(dy)) {
    tryHop(dx > 0 ? "right" : "left");
  } else {
    tryHop(dy > 0 ? "down" : "up");
  }
});

// ---------------------------------------------------------------------------
// 6. SOUNDS
// ---------------------------------------------------------------------------
// Every sound is made by the computer from simple beeps, so there are no
// sound files to download. Browsers only allow sound after you press a key
// or tap, so startAudio() runs then.
let audio = null;
let muted = false;

function startAudio() {
  if (!audio) {
    try { audio = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return; }
  }
  if (audio.state === "suspended") audio.resume();
}

// One beep that slides from one pitch (startFreq) to another (endFreq).
function tone(startFreq, endFreq, length, type, volume, delay) {
  if (!audio || muted) return;
  const t0 = audio.currentTime + (delay || 0);
  const osc = audio.createOscillator();
  const gain = audio.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(startFreq, t0);
  osc.frequency.exponentialRampToValueAtTime(endFreq, t0 + length);
  gain.gain.setValueAtTime(SOUND_VOLUME * volume, t0);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + length);
  osc.connect(gain).connect(audio.destination);
  osc.start(t0);
  osc.stop(t0 + length + 0.02);
}

// A whooshy "shhh" sound made of random noise, for splashes.
function noise(length, volume) {
  if (!audio || muted) return;
  const buffer = audio.createBuffer(1, Math.floor(audio.sampleRate * length), audio.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
  const source = audio.createBufferSource();
  source.buffer = buffer;
  const filter = audio.createBiquadFilter();
  filter.type = "lowpass";
  filter.frequency.value = 1200;
  const gain = audio.createGain();
  gain.gain.value = SOUND_VOLUME * volume;
  source.connect(filter).connect(gain).connect(audio.destination);
  source.start();
}

const SOUNDS = {
  hop:      () => tone(260, 520, 0.07, "square", 0.4),
  turn:     () => tone(500, 650, 0.04, "sine", 0.35),
  thwip:    () => tone(700, 1600, 0.08, "sine", 0.7),
  gulp:     () => tone(420, 140, 0.15, "sine", 1),
  croak:    () => { tone(180, 90, 0.18, "sawtooth", 0.5); tone(150, 80, 0.18, "sawtooth", 0.5, 0.2); },
  bonk:     () => { tone(240, 70, 0.3, "triangle", 1.3); tone(900, 600, 0.1, "square", 0.3, 0.05); },
  splash:   () => { noise(0.45, 1.6); tone(500, 150, 0.25, "sine", 0.6); },
  pop:      () => { tone(900, 1800, 0.06, "sine", 0.9); noise(0.1, 0.8); },
  blocked:  () => tone(200, 160, 0.15, "square", 0.4),
  tick:     () => tone(1200, 1200, 0.04, "square", 0.35),
  slap:     () => { tone(160, 50, 0.22, "triangle", 1.5); noise(0.35, 1.2); },
  wind:     () => { noise(1.0, 0.9); tone(180, 380, 0.9, "sine", 0.25); },
  whoosh:   () => { noise(0.3, 1.2); tone(700, 200, 0.25, "sine", 0.4); },
  rumble:   () => { tone(70, 45, 0.7, "sawtooth", 0.5); noise(0.5, 0.5); },
  thunder:  () => { noise(0.9, 1.6); tone(90, 40, 0.9, "sawtooth", 0.8); },
  caw:      () => { tone(520, 300, 0.14, "sawtooth", 0.5); tone(480, 280, 0.16, "sawtooth", 0.5, 0.18); },
  giggle:   () => [700, 900, 760, 980].forEach((f, i) => tone(f, f * 1.1, 0.07, "square", 0.4, i * 0.08)),
  peck:     () => { tone(700, 250, 0.12, "square", 0.9); tone(240, 70, 0.25, "triangle", 1.1, 0.05); },
  zap:      () => { tone(1200, 100, 0.3, "sawtooth", 1.0); noise(0.25, 1.0); },
  honk:     () => { tone(420, 330, 0.12, "sawtooth", 0.6); tone(400, 320, 0.14, "sawtooth", 0.6, 0.14); },
  spit:     () => { tone(300, 900, 0.1, "square", 0.6); noise(0.08, 0.5); },
  power:    () => [659, 880, 1175].forEach((f, i) => tone(f, f * 1.05, 0.12, "triangle", 0.8, i * 0.07)),
  go:       () => [523, 784].forEach((f, i) => tone(f, f, 0.12, "triangle", 0.8, i * 0.1)),
  cheer:    () => [523, 659, 784, 1047].forEach((f, i) => tone(f, f, 0.16, "triangle", 0.9, i * 0.1)),
  fanfare:  () => [523, 659, 784, 659, 784, 1047].forEach((f, i) => tone(f, f, 0.2, "triangle", 1, i * 0.13)),
  sparkle:  () => [1319, 1568, 1976, 2637].forEach((f, i) => tone(f, f, 0.1, "sine", 0.35, i * 0.07)),
  gameover: () => [392, 330, 262].forEach((f, i) => tone(f, f * 0.98, 0.3, "triangle", 0.9, i * 0.22)),
};

function sound(name) {
  SOUNDS[name]();
}

// ---------------------------------------------------------------------------
// 7. DRAWING THE WORLD
// ---------------------------------------------------------------------------
// The grass, roads and water never change during a level, so we paint them
// ONCE onto a hidden canvas, then copy that picture onto the screen every
// frame. That's much less work for the computer than drawing every blade of
// grass 60 times a second. Each new level paints a new one.
const background = document.createElement("canvas");
background.width = WIDTH;
background.height = HEIGHT;

function paintBackground() {
  const g = background.getContext("2d");
  const rand = makeRandom(42);
  lanes.forEach((lane, row) => {
    const y = row * TILE;
    if (lane.type === "road" && lookOf(lane) === "dirt") {
      // A bumpy dirt farm track, with two muddy wheel ruts.
      g.fillStyle = "#a47148";
      g.fillRect(0, y, WIDTH, TILE);
      g.fillStyle = "#8a5a35";
      g.fillRect(0, y + 13, WIDTH, 5);
      g.fillRect(0, y + 32, WIDTH, 5);
      g.fillStyle = "rgba(255,255,255,0.1)";
      for (let i = 0; i < 40; i++) g.fillRect(rand() * WIDTH, y + rand() * TILE, 3, 2);
    } else if (lane.type === "road" && lookOf(lane) === "asphalt") {
      g.fillStyle = "#596170";
      g.fillRect(0, y, WIDTH, TILE);
      g.fillStyle = "rgba(255,255,255,0.08)";   // little bits of gravel
      for (let i = 0; i < 50; i++) g.fillRect(rand() * WIDTH, y + rand() * TILE, 2, 2);
      // A light edge where the road meets something else.
      g.fillStyle = "#9aa3b0";
      if (lanes[row - 1].type !== "road") g.fillRect(0, y, WIDTH, 3);
      if (lanes[row + 1].type !== "road") g.fillRect(0, y + TILE - 3, WIDTH, 3);
      // Yellow dashes between two road lanes.
      if (lanes[row + 1].type === "road" && lookOf(lanes[row + 1]) === "asphalt") {
        g.fillStyle = "#ffd43b";
        for (let x = 10; x < WIDTH; x += 50) g.fillRect(x, y + TILE - 2, 26, 4);
      }
    } else if (lane.type === "river") {
      g.fillStyle = "#3b8fd9";
      g.fillRect(0, y, WIDTH, TILE);
      g.fillStyle = "rgba(20,60,120,0.18)";
      g.fillRect(0, y + TILE * 0.55, WIDTH, TILE * 0.45);
    } else {
      // Grass. The lagoon bank at the top is a deeper green.
      g.fillStyle = lane.type === "goal" ? "#4f9e3f" : "#74c44f";
      g.fillRect(0, y, WIDTH, TILE);
      g.strokeStyle = lane.type === "goal" ? "#3d8030" : "#5ea83c";
      g.lineWidth = 2;
      for (let i = 0; i < 30; i++) {
        const tx = rand() * WIDTH;
        const ty = y + 8 + rand() * (TILE - 14);
        g.beginPath();
        g.moveTo(tx - 3, ty - 5);
        g.lineTo(tx, ty);
        g.lineTo(tx + 3, ty - 5);
        g.stroke();
      }
      // A few little flowers.
      for (let i = 0; i < 8; i++) {
        const fx = rand() * WIDTH;
        const fy = y + 8 + rand() * (TILE - 16);
        g.fillStyle = rand() < 0.5 ? "#ffffff" : "#ffe066";
        for (let p = 0; p < 5; p++) {
          const a = (p / 5) * Math.PI * 2;
          g.beginPath();
          g.arc(fx + Math.cos(a) * 3, fy + Math.sin(a) * 3, 2.2, 0, Math.PI * 2);
          g.fill();
        }
        g.fillStyle = "#f08c00";
        g.beginPath();
        g.arc(fx, fy, 1.8, 0, Math.PI * 2);
        g.fill();
      }
      // Cattails along the lagoon bank.
      if (lane.type === "goal") {
        for (let x = 20; x < WIDTH; x += 45 + rand() * 30) {
          g.strokeStyle = "#3d7a2a";
          g.lineWidth = 2;
          g.beginPath();
          g.moveTo(x, y + TILE);
          g.lineTo(x + 2, y + 18);
          g.stroke();
          g.fillStyle = "#7a4b2a";
          roundRectOn(g, x - 1, y + 16, 6, 14, 3);
          g.fill();
        }
      }
    }
  });
}

// Draw a rectangle with rounded corners (on any canvas).
function roundRectOn(g, x, y, w, h, r) {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}

function fillRoundRect(x, y, w, h, r, color) {
  roundRectOn(ctx, x, y, w, h, r);
  ctx.fillStyle = color;
  ctx.fill();
}

function circle(x, y, r, color) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fillStyle = color;
  ctx.fill();
}

function oval(x, y, rx, ry, color) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fillStyle = color;
  ctx.fill();
}

// Little white ripples drifting along the rivers.
function drawRipples() {
  ctx.strokeStyle = "rgba(255,255,255,0.3)";
  ctx.lineWidth = 2;
  for (const lane of lanes) {
    if (lane.type !== "river") continue;
    const y = rowY(lane.row);
    for (let k = 0; k < 6; k++) {
      let x = (k * 150 + time * 18 * lane.dir) % (WIDTH + 60);
      if (x < 0) x += WIDTH + 60;
      x -= 30;
      const ry = y + (k % 2 ? -12 : 12);
      ctx.beginPath();
      ctx.arc(x, ry, 8, Math.PI * 1.15, Math.PI * 1.85);
      ctx.stroke();
    }
  }
}

function drawLog(x, y, w) {
  const h = 34;
  const top = y - h / 2;
  fillRoundRect(x + 2, top, w - 4, h, 14, "#8b5a2b");
  fillRoundRect(x + 6, top + 4, w - 12, 8, 4, "#a8703a");   // shiny top
  // Bark lines.
  ctx.strokeStyle = "#6e4420";
  ctx.lineWidth = 2;
  for (let bx = x + 22; bx < x + w - 20; bx += 26) {
    ctx.beginPath();
    ctx.moveTo(bx, top + 16);
    ctx.lineTo(bx + 12, top + 16);
    ctx.stroke();
  }
  // The cut end, with tree rings.
  oval(x + w - 10, y, 9, 16, "#d9a86c");
  ctx.strokeStyle = "#b07d45";
  ctx.beginPath();
  ctx.ellipse(x + w - 10, y, 5, 9, 0, 0, Math.PI * 2);
  ctx.stroke();
}

function drawLilyPads(x, y, size, groupIndex, golden) {
  for (let i = 0; i < size; i++) {
    const cx = x + TILE * (i + 0.5);
    const turn = (groupIndex * 1.7 + i * 2.3) % (Math.PI * 2);   // each pad points a different way
    // A lily pad is a circle with a slice cut out of it.
    ctx.beginPath();
    ctx.moveTo(cx, y);
    ctx.arc(cx, y, 21, turn + 0.35, turn + Math.PI * 2 - 0.35);
    ctx.closePath();
    ctx.fillStyle = golden ? "#ffd43b" : "#3fa34d";
    ctx.fill();
    ctx.strokeStyle = golden ? "#e0a800" : "#2b7d38";
    ctx.lineWidth = 1.5;
    if (golden) {
      // The golden pad glows and has sparkles around it.
      const glow = ctx.createRadialGradient(cx, y, 0, cx, y, 40);
      glow.addColorStop(0, "rgba(255,230,90,0.55)");
      glow.addColorStop(1, "rgba(255,230,90,0)");
      ctx.fillStyle = glow;
      ctx.fillRect(cx - 40, y - 40, 80, 80);
      for (let k = 0; k < 4; k++) {
        const a = time * 2 + k * 1.57;
        drawStar(cx + Math.cos(a) * 30, y + Math.sin(a) * 22, 4, "#fff3bf");
      }
    }
    for (let v = 1; v < 6; v++) {
      const a = turn + v * 1.05;
      ctx.beginPath();
      ctx.moveTo(cx, y);
      ctx.lineTo(cx + Math.cos(a) * 17, y + Math.sin(a) * 17);
      ctx.stroke();
    }
    // Every few pads has a pink flower.
    if (!golden && (groupIndex + i) % 3 === 0) {
      for (let p = 0; p < 6; p++) {
        const a = (p / 6) * Math.PI * 2 + time * 0.3;
        oval(cx + 6 + Math.cos(a) * 5, y - 4 + Math.sin(a) * 5, 4, 4, "#ff8fab");
      }
      circle(cx + 6, y - 4, 3, "#ffe066");
    }
  }
}

function drawPlatforms() {
  for (const lane of lanes) {
    if (lane.type !== "river") continue;
    const y = rowY(lane.row);
    for (const item of lane.items) {
      if (item.x > WIDTH || item.x + item.w < 0) continue;   // off screen
      if (lane.ride === "log") drawLogItem(lane, item, y);
      else drawLilyPads(item.x, y, lane.size, item.i, lane.golden);
    }
  }
}

// Vehicles are drawn from above, pointing RIGHT. If the lane goes left, we
// flip the picture like a mirror with ctx.scale(-1, 1).
function drawVehicles() {
  for (const lane of lanes) {
    if (lane.type !== "road") continue;
    const kind = VEHICLES[lane.vehicle];
    ctx.globalAlpha = lane.quiet > 0 ? 0.4 : 1;   // cars fade in after a flood drains
    for (const item of lane.items) {
      if (item.x > WIDTH || item.x + item.w < 0) continue;
      ctx.save();
      ctx.translate(item.x + item.w / 2, rowY(lane.row));
      if (lane.dir < 0) ctx.scale(-1, 1);
      const color = kind.colors[item.i % kind.colors.length];
      if (lane.vehicle === "car") drawCar(item.w, color);
      else if (lane.vehicle === "scooter") drawScooter(item.w, color);
      else if (lane.vehicle === "tractor") drawTractor(item.w, color);
      else if (lane.vehicle === "motorbike") drawMotorbike(item.w, color);
      else if (lane.vehicle === "hay") drawHayBale(item.w, lane.speed);
      else if (lane.vehicle === "haywagon") drawHayWagon(item.w, color);
      else if (lane.vehicle === "tumbleweed") drawTumbleweed(lane.speed * lane.dir);
      else if (lane.vehicle === "bat") drawBat();
      else drawIceCreamTruck(item.w, color);
      ctx.restore();
    }
    ctx.globalAlpha = 1;
  }
}

function wheels(spots, w, h) {
  for (const [x, y] of spots) fillRoundRect(x - w / 2, y - h / 2, w, h, 2, "#222");
}

function drawCar(w, color) {
  const h = 30;
  wheels([[-w * 0.28, -h / 2], [-w * 0.28, h / 2], [w * 0.26, -h / 2], [w * 0.26, h / 2]], 13, 7);
  fillRoundRect(-w / 2, -h / 2, w, h, 9, color);
  fillRoundRect(-w * 0.24, -h / 2 + 5, w * 0.4, h - 10, 5, "rgba(0,0,0,0.18)");   // roof
  fillRoundRect(w * 0.14, -h / 2 + 5, w * 0.12, h - 10, 3, "#bfe4ff");            // windshield
  fillRoundRect(-w * 0.32, -h / 2 + 6, w * 0.07, h - 12, 2, "#bfe4ff");           // back window
  ctx.fillStyle = "#fff3a0";                                                     // headlights
  ctx.fillRect(w / 2 - 4, -h / 2 + 3, 3, 6);
  ctx.fillRect(w / 2 - 4, h / 2 - 9, 3, 6);
}

function drawScooter(w, color) {
  wheels([[-w * 0.32, 0], [w * 0.32, 0]], 10, 6);
  oval(0, 0, w * 0.36, 7, color);
  ctx.strokeStyle = "#444";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(w * 0.24, -10);
  ctx.lineTo(w * 0.24, 10);
  ctx.stroke();
  circle(-2, 0, 9, "#ffffff");    // the rider's helmet
  circle(-2, 0, 6, color);
}

function drawTractor(w, color) {
  const h = 28;
  wheels([[-w * 0.24, -h / 2 - 2], [-w * 0.24, h / 2 + 2]], 26, 11);   // big back wheels
  wheels([[w * 0.3, -h / 2 + 1], [w * 0.3, h / 2 - 1]], 13, 6);        // small front wheels
  fillRoundRect(-w * 0.42, -h / 2, w * 0.5, h, 5, color);              // cab
  fillRoundRect(w * 0.04, -h / 2 + 5, w * 0.42, h - 10, 4, color);     // hood
  ctx.fillStyle = "#333";
  ctx.fillRect(w * 0.12, -h / 2 + 7, w * 0.26, 2);                     // hood stripes
  ctx.fillRect(w * 0.12, h / 2 - 9, w * 0.26, 2);
  circle(w * 0.3, -6, 3, "#444");                                      // smoke pipe
  circle(-w * 0.18, 0, 10, "#e9c46a");                                 // the farmer's straw hat
  circle(-w * 0.18, 0, 5, "#d4a73c");
}

function drawMotorbike(w, color) {
  // Speed lines behind it.
  ctx.strokeStyle = "rgba(255,255,255,0.35)";
  ctx.lineWidth = 2;
  for (const y of [-6, 0, 6]) {
    ctx.beginPath();
    ctx.moveTo(-w / 2 - 22, y);
    ctx.lineTo(-w / 2 - 6, y);
    ctx.stroke();
  }
  oval(-w * 0.34, 0, 9, 5, "#111");   // back wheel
  oval(w * 0.36, 0, 8, 4.5, "#111");  // front wheel
  fillRoundRect(-w * 0.3, -6, w * 0.62, 12, 6, color);
  ctx.strokeStyle = "#adb5bd";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(w * 0.26, -12);
  ctx.lineTo(w * 0.26, 12);
  ctx.stroke();
  circle(0, 0, 9, "#212529");          // the rider's helmet
  fillRoundRect(3, -5, 5, 10, 2, "#74c0fc");   // the visor
}

// A round hay bale rolling along. Seen from above it looks like a block of
// hay, with lines that slide by as it rolls.
function drawHayBale(w, speed) {
  const h = 34;
  fillRoundRect(-w / 2 + 3, -h / 2, w - 6, h, 6, "#f2c94c");
  ctx.save();
  roundRectOn(ctx, -w / 2 + 3, -h / 2, w - 6, h, 6);
  ctx.clip();
  ctx.strokeStyle = "#c9a227";
  ctx.lineWidth = 2;
  const roll = (time * speed) % 9;
  for (let x = -w / 2 - 9 + roll; x < w / 2 + 9; x += 9) {
    ctx.beginPath();
    ctx.moveTo(x, -h / 2);
    ctx.lineTo(x, h / 2);
    ctx.stroke();
  }
  ctx.restore();
  ctx.fillStyle = "#b5651d";              // the string tying it up
  ctx.fillRect(-w / 2 + 3, -6, w - 6, 2);
  ctx.fillRect(-w / 2 + 3, 5, w - 6, 2);
}

// A tumbleweed: a round bush of dry twigs, rolling along. (It's drawn facing
// RIGHT like everything else, but the vehicle code flips it for lanes going left.)
function drawTumbleweed(velocity) {
  ctx.save();
  ctx.rotate(time * velocity * 0.03 * (velocity < 0 ? -1 : 1) * 0.5);
  circle(0, 0, 16, "rgba(176,141,87,0.3)");
  ctx.strokeStyle = "#a0783c";
  ctx.lineWidth = 2;
  for (let k = 0; k < 9; k++) {
    const a = k * 0.7;
    ctx.beginPath();
    ctx.arc(Math.cos(a) * 4, Math.sin(a) * 4, 10 + (k % 3) * 2, a, a + 2.4);
    ctx.stroke();
  }
  ctx.restore();
}

// A bat from above, wings flapping. Its eyes glow red, so you can spot it in the dark.
function drawBat() {
  const f = Math.sin(time * 22);
  ctx.fillStyle = "#2b2b3a";
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(0, side * 3);
    ctx.lineTo(-8, side * (14 + f * 5));
    ctx.lineTo(4, side * (11 + f * 4));
    ctx.lineTo(10, side * (15 + f * 5));
    ctx.lineTo(8, side * 3);
    ctx.closePath();
    ctx.fill();
  }
  oval(0, 0, 9, 5, "#3a3a4d");
  circle(7, -2.5, 1.8, "#ff3b3b");
  circle(7, 2.5, 1.8, "#ff3b3b");
}

function drawHayWagon(w, color) {
  const tractorLength = TILE * 1.6;
  ctx.save();
  ctx.translate(w / 2 - tractorLength / 2, 0);
  drawTractor(tractorLength, color);
  ctx.restore();
  const wagonW = w - tractorLength - 8;
  const left = -w / 2;
  ctx.fillStyle = "#555";
  ctx.fillRect(left + wagonW - 2, -2, 12, 4);   // the hitch
  wheels([[left + 14, -17], [left + 14, 17], [left + wagonW - 14, -17], [left + wagonW - 14, 17]], 14, 6);
  fillRoundRect(left, -16, wagonW, 32, 4, "#8b5a2b");
  fillRoundRect(left + 4, -12, wagonW - 8, 24, 8, "#f2c94c");
  ctx.strokeStyle = "#c9a227";
  ctx.lineWidth = 1.5;
  for (let i = 0; i < 7; i++) {
    const x = left + 10 + i * ((wagonW - 20) / 6);
    ctx.beginPath();
    ctx.moveTo(x, -8);
    ctx.lineTo(x + 5, 8);
    ctx.stroke();
  }
}

function drawIceCreamTruck(w, color) {
  const h = 34;
  wheels([[-w * 0.32, -h / 2], [-w * 0.32, h / 2], [w * 0.3, -h / 2], [w * 0.3, h / 2]], 14, 7);
  fillRoundRect(-w / 2, -h / 2, w, h, 8, color);
  fillRoundRect(w * 0.22, -h / 2, w * 0.28, h, 8, "#ff8fab");          // pink cab
  fillRoundRect(w * 0.36, -h / 2 + 5, w * 0.08, h - 10, 3, "#bfe4ff"); // windshield
  ctx.fillStyle = "#ff8fab";                                           // stripes down the sides
  ctx.fillRect(-w / 2 + 6, -h / 2 + 3, w * 0.66, 3);
  ctx.fillRect(-w / 2 + 6, h / 2 - 6, w * 0.66, 3);
  // A giant ice cream scoop on the roof, with a cherry on top.
  ctx.beginPath();
  ctx.moveTo(-w * 0.32, -8);
  ctx.lineTo(-w * 0.04, 0);
  ctx.lineTo(-w * 0.32, 8);
  ctx.closePath();
  ctx.fillStyle = "#e0a96d";
  ctx.fill();
  circle(-w * 0.07, 0, 11, "#c8f7c5");   // mint scoop
  circle(-w * 0.07 + 5, -4, 3, "#e63946");
}

// ---------------------------------------------------------------------------
// 8. DRAWING THE FROG, BUGS AND PICK-UPS
// ---------------------------------------------------------------------------
// Pip is drawn from above, pointing UP. ctx.rotate() turns the picture to
// face the right way. `stretch` (0 to 1) stretches the back legs mid-hop.
// `look` changes the colors: Boris uses the same drawing in grumpier colors.
const PIP_LOOK = { dark: "#2f8f3a", body: "#5cc94a", spots: "#4aa83c", grumpy: false };
const BORIS_LOOK = { dark: "#4d5a22", body: "#8a9a3b", spots: "#6d7d30", grumpy: true };

function drawFrog(x, y, angle, scale, stretch, look) {
  look = look || PIP_LOOK;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.scale(scale, scale);
  // Back legs and feet.
  oval(-13, 9 + stretch * 8, 6, 9 + stretch * 5, look.dark);
  oval(13, 9 + stretch * 8, 6, 9 + stretch * 5, look.dark);
  oval(-16, 18 + stretch * 13, 6, 4, look.dark);
  oval(16, 18 + stretch * 13, 6, 4, look.dark);
  // Front legs.
  oval(-14, -6, 4, 7, look.dark);
  oval(14, -6, 4, 7, look.dark);
  // Body, belly spots and cheeks.
  oval(0, 2, 15, 17, look.body);
  circle(-5, 6, 3, look.spots);
  circle(6, 10, 2.5, look.spots);
  circle(2, 1, 2, look.spots);
  if (!look.grumpy) {
    circle(-10, -6, 3, "rgba(255,120,150,0.55)");
    circle(10, -6, 3, "rgba(255,120,150,0.55)");
  }
  // Big eyes on top of the head.
  circle(-8, -12, 6.5, look.body);
  circle(8, -12, 6.5, look.body);
  circle(-8, -13, 4.6, "#ffffff");
  circle(8, -13, 4.6, "#ffffff");
  circle(-8, -14, 2.4, "#1b1b1b");
  circle(8, -14, 2.4, "#1b1b1b");
  circle(-7.2, -15, 0.9, "#ffffff");
  circle(8.8, -15, 0.9, "#ffffff");
  if (look.grumpy) {
    // Grumpy eyebrows, slanting down toward the middle.
    ctx.strokeStyle = "#2b3312";
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(-13, -19);
    ctx.lineTo(-4, -16);
    ctx.moveTo(13, -19);
    ctx.lineTo(4, -16);
    ctx.stroke();
  }
  ctx.restore();
}

function drawPlayerFrog() {
  if (frog.oops && (frog.oops.kind === "splash" || frog.oops.kind === "slap")) {
    drawSplash(frog.x, frog.y, frog.oops.t);
    return;
  }
  const angle = frog.angle;
  let scale = 1;
  let stretch = 0;
  if (frog.hop) {
    // Mid-hop Pip looks a bit bigger, as if closer to us, with a shadow below.
    const lift = Math.sin(Math.PI * clamp(frog.hop.t, 0, 1));
    scale = 1 + 0.18 * lift;
    stretch = lift;
    oval(frog.x, frog.y + 6, 14, 8, "rgba(0,0,0,0.2)");
  }
  if (state === "crossed") scale = 1 + 0.12 * Math.abs(Math.sin(crossTimer * 10));   // happy bouncing
  if (frog.oops) {
    // BONK (or time's up)! Pip wobbles with stars spinning around.
    const wobble = Math.sin(frog.oops.t * 30) * 0.3 * (1 - frog.oops.t / OOPS_TIME);
    drawFrog(frog.x, frog.y, angle + wobble, 1, 0);
    for (let i = 0; i < 3; i++) {
      const a = frog.oops.t * 6 + (i * Math.PI * 2) / 3;
      drawStar(frog.x + Math.cos(a) * 20, frog.y - 18 + Math.sin(a) * 7, 5, "#ffd43b");
    }
    return;
  }
  drawFrog(frog.x, frog.y, angle, scale, stretch);
  if (boss && boss.kind === "gertie" && boss.carrying) {
    // Pip carries the corn cob in its mouth.
    const f = FACING[frog.facing];
    drawCorn(frog.x + f.dx * 16, frog.y + f.dy * 16);
  }
  if (hasBubble) {
    // The Bubble floats around Pip until it pops.
    ctx.strokeStyle = "rgba(200,235,255,0.85)";
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(frog.x, frog.y, 27 + Math.sin(time * 4) * 1.5, 0, Math.PI * 2);
    ctx.stroke();
    circle(frog.x - 11, frog.y - 14, 4, "rgba(255,255,255,0.7)");
  }
}

function drawSplash(x, y, t) {
  const fade = 1 - t / OOPS_TIME;
  ctx.strokeStyle = "rgba(255,255,255," + fade.toFixed(2) + ")";
  ctx.lineWidth = 3;
  for (let i = 0; i < 3; i++) {
    const r = 6 + t * 40 + i * 9;
    ctx.beginPath();
    ctx.ellipse(x, y, r, r * 0.6, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  // Water drops flying up and falling back down.
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const up = Math.sin(Math.PI * clamp(t * 1.6, 0, 1)) * 18;
    circle(x + Math.cos(a) * (10 + t * 30), y + Math.sin(a) * 6 - up, 3 * fade + 0.5, "#d0ebff");
  }
}

function drawStar(x, y, r, color) {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2 - Math.PI / 2;
    const rr = i % 2 === 0 ? r : r * 0.45;
    ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
  }
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
}

function drawTongueLine(fromX, fromY, toX, toY, width) {
  ctx.strokeStyle = "#ff5d8f";
  ctx.lineWidth = width;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(fromX, fromY);
  ctx.lineTo(toX, toY);
  ctx.stroke();
  ctx.lineCap = "butt";
  circle(toX, toY, width + 1, "#ff2e6e");   // the sticky tip
}

function drawTongue() {
  if (tongue.t < 0) return;
  const m = mouthSpot();
  const tip = tongueTip();
  drawTongueLine(m.x, m.y, tip.x, tip.y, powers.tongue > 0 ? 6 : 5);
}

function drawBoss() {
  if (!boss) return;
  if (boss.kind === "gertie") {
    drawGertie();
    return;
  }
  if (boss.kind === "chomper") {
    drawChomper();
    return;
  }
  if (boss.kind === "whirly") {
    drawWhirly();
    return;
  }
  if (boss.kind === "hoot") {
    drawHootOwl();
    return;
  }
  if (boss.kind === "beak") {
    drawBeakBoss();
    return;
  }
  if (boss.beaten) {
    // Boris hops away to the right, grumbling.
    const x = boss.x + boss.leave * 230;
    if (x > WIDTH + 60) return;
    const bounce = Math.abs(Math.sin(boss.leave * 8)) * 16;
    drawFrog(x, boss.y - bounce, Math.PI / 2, 1.7, bounce / 16, BORIS_LOOK);
    return;
  }
  if (boss.tongue) {
    const m = borisMouth();
    drawTongueLine(m.x, m.y, boss.tongue.tipX || m.x, boss.tongue.tipY || m.y, 7);
  }
  const wobble = boss.laugh > 0 ? Math.sin(time * 30) * 0.15 : 0;
  drawFrog(boss.x, boss.y, Math.PI + wobble, 1.7, 0, BORIS_LOOK);
}

// A goose seen from above, pointing RIGHT (flipped for left). Gertie is a
// big one with a pink bow. `puff` makes her swell up, `flap` spreads her
// wings, `peck` dips her head down to eat.
function drawGoose(x, y, dir, scale, opts) {
  opts = opts || {};
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(dir * scale * (1 + (opts.puff || 0) * 0.18), scale * (1 + (opts.puff || 0) * 0.18));
  oval(-30, 0, 9, 7, "#adb5bd");                 // tail feathers
  if (opts.flap) {
    const spread = 10 + Math.abs(Math.sin(time * 18)) * 14;
    oval(-4, -spread, 22, 8, "#e9ecef");
    oval(-4, spread, 22, 8, "#e9ecef");
  }
  oval(0, 0, 30, 19, "#f8f9fa");                 // body
  oval(-6, -9, 20, 7, "#dee2e6");                // folded wings
  oval(-6, 9, 20, 7, "#dee2e6");
  const neck = opts.peck ? 30 : 40;
  ctx.strokeStyle = "#f8f9fa";
  ctx.lineWidth = 10;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(18, 0);
  ctx.lineTo(neck, 0);
  ctx.stroke();
  ctx.lineCap = "butt";
  circle(neck + 4, 0, 9, "#ffffff");             // head
  ctx.beginPath();                               // orange beak
  ctx.moveTo(neck + 10, -4);
  ctx.lineTo(neck + 22, 0);
  ctx.lineTo(neck + 10, 4);
  ctx.closePath();
  ctx.fillStyle = "#fd7e14";
  ctx.fill();
  circle(neck + 6, -5, 1.8, "#111");             // eyes
  circle(neck + 6, 5, 1.8, "#111");
  if (opts.bow) {
    ctx.fillStyle = "#f783ac";
    ctx.beginPath();
    ctx.moveTo(neck, 0);
    ctx.lineTo(neck - 9, -8);
    ctx.lineTo(neck - 9, 8);
    ctx.closePath();
    ctx.fill();
    circle(neck - 1, 0, 3, "#e64980");
  }
  ctx.restore();
}

function drawGeese() {
  for (const lane of lanes) {
    if (!lane.flock) continue;
    for (const g of lane.flock) {
      drawGoose(g.x, rowY(lane.row), g.dir, 0.55, { flap: g.pause > 0 && g.pause > 0.3, peck: g.pause > 0 && g.pause <= 0.3 });
    }
  }
}

function drawCorn(x, y) {
  const glow = ctx.createRadialGradient(x, y, 0, x, y, 26);
  glow.addColorStop(0, "rgba(255,236,120,0.7)");
  glow.addColorStop(1, "rgba(255,236,120,0)");
  ctx.fillStyle = glow;
  ctx.fillRect(x - 26, y - 26, 52, 52);
  ctx.save();
  ctx.translate(x, y + Math.sin(time * 4) * 2);
  ctx.rotate(-0.5);
  oval(-4, 6, 5, 12, "#69db7c");    // green leaves
  oval(4, 6, 5, 12, "#40c057");
  oval(0, -3, 6, 13, "#ffd43b");    // the cob
  ctx.fillStyle = "#f59f00";        // little kernels
  for (let ky = -12; ky <= 6; ky += 4) {
    for (const kx of [-2.5, 2.5]) ctx.fillRect(kx - 1, ky, 2, 2);
  }
  ctx.restore();
}

function drawGertie() {
  if (boss.corn) drawCorn(boss.corn.x, boss.corn.y);
  if (boss.beaten) {
    // Gertie flies away, up and off the top of the screen.
    const x = boss.x + boss.dir * boss.leave * 120;
    const y = boss.y - boss.leave * 200;
    if (y < -60) return;
    drawGoose(x, y, boss.dir, 1.1, { flap: true, bow: true });
    return;
  }
  if (boss.spit) drawCorn(boss.spit.x, boss.spit.y);
  drawGoose(boss.x, boss.y, boss.dir, 1.1, { bow: true, peck: boss.mode === "eat" });
}

// A beaver, drawn from the side-top, facing RIGHT (flipped for left). The
// tail sticks out behind. opts.tail: "down" (resting), "up" (warning!) or
// "slap" (smack!). opts.grumpy gives Chief Chomper his eyebrows and headband.
function drawBeaver(x, y, dir, scale, opts) {
  opts = opts || {};
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(dir * scale, scale);
  const tail = opts.tail || "down";
  // The flat tail, with a criss-cross pattern.
  ctx.save();
  if (tail === "up") ctx.translate(-4, -16);
  if (tail === "slap") ctx.translate(-2, 8);
  oval(-30, 0, tail === "up" ? 9 : 16, tail === "up" ? 17 : 9, "#4a2e16");
  ctx.strokeStyle = "#6e4a2a";
  ctx.lineWidth = 1.5;
  for (let k = -1; k <= 1; k++) {
    ctx.beginPath();
    ctx.moveTo(-40, k * 4);
    ctx.lineTo(-22, k * 4 + 3);
    ctx.stroke();
  }
  ctx.restore();
  oval(0, 0, 24, 16, "#8b5a2b");                 // body
  oval(3, 4, 16, 9, "#b07d45");                  // lighter belly
  circle(22, -2, 11, "#8b5a2b");                 // head
  circle(17, -12, 4, "#6e4420");                 // ears
  circle(26, -11, 4, "#6e4420");
  oval(29, 3, 7, 5, "#d9a86c");                  // snout
  circle(33, 1, 3, "#222");                      // nose
  ctx.fillStyle = "#ffffff";                     // two big front teeth
  ctx.fillRect(28, 5, 3.5, 7);
  ctx.fillRect(32, 5, 3.5, 7);
  ctx.fillStyle = "#adb5bd";
  ctx.fillRect(28, 11, 7.5, 1);
  circle(26, -5, 2.4, "#111");                   // eye
  if (opts.grumpy) {
    ctx.strokeStyle = "#2b1a0a";
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(20, -12);
    ctx.lineTo(30, -7);
    ctx.stroke();
    // A feather headband: he's the Chief.
    ctx.fillStyle = "#e03131";
    ctx.fillRect(12, -14, 20, 3);
    for (const [fx, fc] of [[16, "#f59f00"], [22, "#ffffff"], [28, "#2f9e44"]]) {
      oval(fx, -21, 2.6, 8, fc);
    }
  }
  ctx.restore();
}

// Draw one log, with all its Stage 3 tricks: bite marks, bubbles, a beaver.
function drawLogItem(lane, item, y) {
  const shiver = item.dive === "warn" ? Math.sin(time * 40) * 1.6 : 0;
  ctx.globalAlpha = item.sunk ? 0.22 : 1;
  drawLog(item.x, y + shiver, item.w);
  ctx.globalAlpha = 1;
  if (item.dive === "warn" || item.sunk) {
    // Bubbles rising up from a log that's about to dive (or has dived).
    for (let k = 0; k < 5; k++) {
      const rise = (time * 28 + k * 13) % 22;
      circle(item.x + item.w * (0.12 + k * 0.19), y + 6 - rise, 2.5 + (k % 2), "rgba(255,255,255,0.75)");
    }
  }
  if (lane.chew && item.chew > 3) {
    // Little bite marks taken out of the back end.
    const edge = lane.dir > 0 ? item.x : item.x + item.w;
    const out = lane.dir > 0 ? 1 : -1;
    ctx.fillStyle = "#3b8fd9";
    for (let k = 0; k < 3; k++) {
      ctx.beginPath();
      ctx.moveTo(edge - out * 2, y - 16 + k * 11);
      ctx.lineTo(edge + out * 9, y - 10 + k * 11);
      ctx.lineTo(edge - out * 2, y - 4 + k * 11);
      ctx.fill();
    }
  }
  if (item.beaver && !item.sunk) {
    const b = item.beaver;
    if (b.phase === "warn") {
      // Show where the slap will land, so it's fair.
      circle(b.x, y, BEAVER_REACH, "rgba(255,90,90," + (0.18 + 0.12 * Math.sin(time * 20)).toFixed(2) + ")");
    }
    drawBeaver(b.x, y - 2, lane.dir, 0.62, { tail: b.phase === "warn" ? "up" : b.phase === "slap" ? "slap" : "down" });
    if (b.phase === "warn") {
      ctx.lineWidth = 4;
      ctx.strokeStyle = "#ffffff";
      ctx.font = "bold 24px system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.strokeText("!", b.x, y - 20);
      text("!", b.x, y - 20, 24, "#e03131");
    } else if (b.phase === "slap") {
      ctx.strokeStyle = "rgba(255,255,255,0.85)";
      ctx.lineWidth = 3;
      for (let k = 0; k < 2; k++) {
        ctx.beginPath();
        ctx.ellipse(b.x - lane.dir * 20, y + 8, 14 + k * 12, 7 + k * 5, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
  }
}

// Chief Chomper and his dam of sticks.
function drawChomper() {
  const y = rowY(DAM_ROW);
  if (!boss.beaten) {
    // The dam: a wall of criss-crossed sticks across the whole row.
    ctx.fillStyle = "#6b4423";
    ctx.fillRect(0, y - 24, WIDTH, 48);
    ctx.lineWidth = 4;
    for (let i = 0; i < 42; i++) {
      ctx.strokeStyle = i % 3 === 0 ? "#8b5a2b" : i % 3 === 1 ? "#5a3719" : "#a8703a";
      ctx.beginPath();
      ctx.moveTo(i * 20 - 6, y - 22 + (i % 4) * 4);
      ctx.lineTo(i * 20 + 26, y + 18 - (i % 3) * 3);
      ctx.stroke();
    }
    // Water trickling through the bottom.
    ctx.fillStyle = "rgba(60,143,217,0.55)";
    ctx.fillRect(0, y + 20, WIDTH, 4);
  }
  for (const st of boss.sticks) {
    if (st.pulled) {
      // A hole where the stick was, with water spurting out.
      circle(st.x, y, 9, "#3b8fd9");
      if (st.pullT < 1) {
        for (let k = 0; k < 5; k++) {
          const a = -Math.PI / 2 + (k - 2) * 0.45;
          const d = st.pullT * 55;
          circle(st.x + Math.cos(a) * d, y + Math.sin(a) * d + st.pullT * st.pullT * 40, 3, "rgba(208,235,255," + (1 - st.pullT).toFixed(2) + ")");
        }
      }
      continue;
    }
    if (boss.beaten) continue;
    ctx.save();
    ctx.translate(st.x, y);
    if (st.loose) {
      // A loose stick glows gold and wiggles, so you know it's the one!
      const glow = ctx.createRadialGradient(0, 0, 0, 0, 0, 30);
      glow.addColorStop(0, "rgba(255,230,90," + (0.55 + 0.25 * Math.sin(time * 6 + st.x)).toFixed(2) + ")");
      glow.addColorStop(1, "rgba(255,230,90,0)");
      ctx.fillStyle = glow;
      ctx.fillRect(-30, -30, 60, 60);
      ctx.rotate(Math.sin(time * 7 + st.x) * 0.12);
    }
    ctx.rotate(0.5);
    fillRoundRect(-5, -26, 10, 52, 4, st.loose ? "#ffd43b" : "#a8703a");
    fillRoundRect(-5, -26, 10, 8, 4, st.loose ? "#fff3bf" : "#c18c52");
    ctx.restore();
  }
  if (boss.beaten) {
    // Chomper floats away down the creek, a bit dazed.
    const x = boss.x + boss.leave * 170;
    if (x < WIDTH + 80) drawBeaver(x, y + Math.sin(boss.leave * 6) * 4, 1, 1.4, { grumpy: true, tail: "slap" });
    return;
  }
  drawBeaver(boss.x, y, boss.dir, 1.4, { grumpy: true });
}

// ----- Weather and sky -----
// Which screens show the level's weather (not the title or the menus).
function envOn() {
  return state === "play" || state === "card" || state === "crossed" || state === "stageclear" || state === "over";
}

function drawWind() {
  if (!envOn()) return;
  for (const l of leaves) {
    ctx.save();
    ctx.translate(l.x, l.y);
    ctx.rotate(l.turn);
    oval(0, 0, 8, 4, l.color);
    ctx.strokeStyle = "rgba(0,0,0,0.25)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(-8, 0);
    ctx.lineTo(8, 0);
    ctx.stroke();
    ctx.restore();
  }
  if (wind.state === "calm" || !currentLevel().wind) return;
  const arrows = wind.dir > 0 ? "WIND  >>>" : "<<<  WIND";
  const warn = wind.state === "warn";
  if (!warn || Math.sin(time * 18) > -0.2) outlinedText(arrows, WIDTH / 2, 70, warn ? 26 : 34, warn ? "#ffffff" : "#ffe066");
}

// Rain and a gloomy tint for stormy levels.
function drawStormLook() {
  if (!envOn() || !currentLevel().storm) return;
  ctx.fillStyle = "rgba(12,24,48,0.28)";
  ctx.fillRect(0, 0, WIDTH, HEIGHT);
  ctx.strokeStyle = "rgba(190,210,255,0.45)";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  for (let i = 0; i < 110; i++) {
    const x = ((i * 73 + time * 140) % (WIDTH + 60)) - 30;
    const y = ((i * 131 + time * 820) % (HEIGHT + 40)) - 20;
    ctx.moveTo(x, y);
    ctx.lineTo(x - 7, y + 20);
  }
  ctx.stroke();
}

function drawLightningFlash() {
  if (flash <= 0 || !envOn()) return;
  ctx.fillStyle = "rgba(255,255,255," + (flash * 0.7).toFixed(2) + ")";
  ctx.fillRect(0, 0, WIDTH, HEIGHT);
}

// A flooding road: water creeps in from both sides while it warns, then it
// is a river, then the water drains away (blinking) before the road returns.
function drawFloodWater() {
  if (!envOn()) return;
  for (const lane of lanes) {
    const f = lane.flood;
    if (!f) continue;
    const y = lane.row * TILE;
    if (lane.type === "river") {
      ctx.globalAlpha = f.phase === "drain" ? 0.7 + 0.25 * Math.sin(time * 14) : 1;
      ctx.fillStyle = "#3b8fd9";
      ctx.fillRect(0, y, WIDTH, TILE);
      ctx.fillStyle = "rgba(20,60,120,0.18)";
      ctx.fillRect(0, y + TILE * 0.55, WIDTH, TILE * 0.45);
      ctx.globalAlpha = 1;
    } else if (f.phase === "warn") {
      const p = clamp(f.pt / FLOOD_WARN, 0, 1);
      ctx.fillStyle = "rgba(59,143,217,0.8)";
      ctx.fillRect(0, y + 6, WIDTH * 0.5 * p, TILE - 12);
      ctx.fillRect(WIDTH - WIDTH * 0.5 * p, y + 6, WIDTH * 0.5 * p, TILE - 12);
      for (let k = 0; k < 6; k++) oval(WIDTH / 2 + (k - 2.5) * 110, y + TILE / 2, 40 * p, 11 * p, "rgba(59,143,217,0.7)");
      if (Math.sin(time * 16) > 0) text("FLOOD!", WIDTH / 2, y + TILE / 2 + 7, 20, "#ffffff");
    }
  }
}

// Shadows and warning rings on the ground (before the crow or the bolt arrives).
function drawStrikeGround() {
  if (!envOn()) return;
  for (const s of strikes) {
    if (s.t < 0 || s.t > s.warn + 0.3) continue;
    const p = clamp(s.t / s.warn, 0, 1);
    if (s.kind === "crow") {
      const rx = 12 + 26 * p;
      oval(s.x, s.y + 6, rx, rx * 0.55, "rgba(0,0,0," + (0.2 + 0.3 * p).toFixed(2) + ")");
      if (p > 0.55 && !s.hit) {
        // Locked on: the ring shows exactly where it will land.
        ctx.strokeStyle = "rgba(255,90,90,0.85)";
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.ellipse(s.x, s.y + 6, CROW_HIT, CROW_HIT * 0.7, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
    } else if (!s.hit) {
      ctx.strokeStyle = "rgba(255,230,90," + (0.5 + 0.4 * Math.sin(time * 25)).toFixed(2) + ")";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(s.x, s.y, BOLT_HIT, 0, Math.PI * 2);
      ctx.stroke();
      circle(s.x, s.y, BOLT_HIT * p, "rgba(255,230,90,0.2)");
    }
  }
  for (const s of strafes) {
    if (s.t >= STRAFE_WARN) continue;
    const y = s.row * TILE;
    ctx.fillStyle = "rgba(255,60,60," + (0.14 + 0.1 * Math.sin(time * 20)).toFixed(2) + ")";
    ctx.fillRect(0, y, WIDTH, TILE);
    text("!", s.dir > 0 ? 26 : WIDTH - 26, y + TILE / 2 + 12, 34, "#ff3b3b");
  }
}

// A crow seen from above (pointing UP). `flap` is a number from -1 to 1.
function drawCrow(x, y, angle, scale, flap) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.scale(scale, scale);
  oval(0, 17, 6, 7, "#15151f");                  // tail feathers
  for (const side of [-1, 1]) {
    ctx.save();
    ctx.rotate(side * (0.45 + Math.abs(flap) * 0.5));
    oval(side * 18, 0, 18, 6, "#262633");        // wings
    ctx.restore();
  }
  oval(0, 0, 9, 15, "#1d1d29");                  // body
  circle(0, -16, 6, "#1d1d29");                  // head
  ctx.beginPath();                               // beak
  ctx.moveTo(-3, -20);
  ctx.lineTo(0, -29);
  ctx.lineTo(3, -20);
  ctx.closePath();
  ctx.fillStyle = "#f59f00";
  ctx.fill();
  circle(-2.5, -17, 1.2, "#ffffff");
  circle(2.5, -17, 1.2, "#ffffff");
  ctx.restore();
}

// The crows themselves, and lightning bolts, drawn on top of everything.
function drawStrikeSky() {
  if (!envOn()) return;
  for (const s of strikes) {
    if (s.t < 0) continue;
    if (s.kind === "crow") {
      if (s.t >= s.warn - 0.3 && s.t < s.warn) {
        drawCrow(s.x, s.y - (1 - (s.t - (s.warn - 0.3)) / 0.3) * 200, Math.PI, 1.1, Math.sin(time * 30));   // swooping down
      } else if (s.t >= s.warn && s.t < s.warn + 0.6) {
        drawCrow(s.x, s.y - (s.t - s.warn) * 320, 0, 1.1, Math.sin(time * 30));                           // flying back up
      }
    } else if (s.t >= s.warn && s.t < s.warn + 0.3) {
      ctx.strokeStyle = "#fffbe0";
      ctx.shadowColor = "#ffe066";
      ctx.shadowBlur = 18;
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(s.x + 34, -10);
      for (let k = 1; k <= 6; k++) ctx.lineTo(s.x + 34 * (1 - k / 6) + ((k * 37) % 17) - 8, (s.y + 10) * (k / 6));
      ctx.stroke();
      ctx.shadowBlur = 0;
      circle(s.x, s.y, 26, "rgba(255,240,150,0.55)");
    }
  }
  for (const s of strafes) {
    if (s.t < STRAFE_WARN) continue;
    drawCrow(s.x, rowY(s.row), s.dir > 0 ? Math.PI / 2 : -Math.PI / 2, 1.3, Math.sin(time * 30));
  }
}

// ----- Night -----
// Darkness is a second hidden canvas, painted dark all over. Then we "cut
// holes" in it wherever there's light (destination-out), and draw it over
// the game. The lights are Pip's glow, headlights, fireflies, and so on.
const nightCanvas = document.createElement("canvas");
nightCanvas.width = WIDTH;
nightCanvas.height = HEIGHT;

function lightAt(g, x, y, r, strength) {
  const grad = g.createRadialGradient(x, y, 0, x, y, r);
  grad.addColorStop(0, "rgba(0,0,0," + strength.toFixed(2) + ")");
  grad.addColorStop(0.55, "rgba(0,0,0," + (strength * 0.75).toFixed(2) + ")");
  grad.addColorStop(1, "rgba(0,0,0,0)");
  g.fillStyle = grad;
  g.fillRect(x - r, y - r, r * 2, r * 2);
}

function drawNight() {
  const cfg = currentLevel().night;
  if (!cfg || !envOn()) return;
  const g = nightCanvas.getContext("2d");
  g.globalCompositeOperation = "source-over";
  g.clearRect(0, 0, WIDTH, HEIGHT);
  g.fillStyle = "rgba(4,8,30," + cfg.dark + ")";
  g.fillRect(0, 0, WIDTH, HEIGHT);
  g.globalCompositeOperation = "destination-out";

  if (state !== "card") lightAt(g, frog.x, frog.y, cfg.pip, 1);
  for (const b of bugs) if (b.kind === "firefly") lightAt(g, b.x, b.y, 58, 0.95);
  for (const lane of lanes) {
    const y = rowY(lane.row);
    for (const item of lane.items) {
      if (item.x > WIDTH || item.x + item.w < 0) continue;
      const cx = item.x + item.w / 2;
      if (lane.type === "road") {
        if (lookOf(lane) === "grass") {
          lightAt(g, cx, y, 24, 0.9);   // a bat: just its glowing eyes
        } else {
          lightAt(g, cx, y, cfg.car, 0.75);
          lightAt(g, cx + lane.dir * (item.w / 2 + 34), y, cfg.car * 0.9, 0.85);   // headlights
        }
      } else if (lane.type === "river" && cfg.logs > 0) {
        lightAt(g, cx, y, Math.max(38, item.w / 2 + 14), cfg.logs);
      }
    }
  }
  if (pickup) {
    const spot = pickupSpot();
    lightAt(g, spot.x, spot.y, 44, 0.9);
  }
  if (boss && boss.kind === "hoot") {
    lightAt(g, 70, rowY(1), 64, 1);
    lightAt(g, WIDTH - 70, rowY(1), 50 + boss.lit * 14, 1);
    if (!boss.beaten) for (let i = 0; i < 2; i++) { const b = hootBeam(i); lightAt(g, b.x, b.y, HOOT_BEAM + 18, 1); }
  }
  g.globalCompositeOperation = "source-over";
  ctx.drawImage(nightCanvas, 0, 0);
}

// ----- Boss drawings -----
function drawWhirly() {
  const x = boss.x;
  const y = boss.y;
  ctx.globalAlpha = boss.grace > 0 ? 0.5 : 1;
  oval(x, y + 36, 26, 8, "rgba(0,0,0,0.2)");
  // A funnel of swirly rings, wide at the top.
  for (let k = 0; k < 7; k++) {
    const w = 10 + k * 5;
    const yy = y + 30 - k * 9;
    const sway = Math.sin(time * 9 + k * 0.8) * (3 + k);
    oval(x + sway, yy, w, 5.5, k % 2 ? "#adb5bd" : "#ced4da");
  }
  // Her face.
  circle(x - 9, y - 22, 5, "#ffffff");
  circle(x + 9, y - 22, 5, "#ffffff");
  circle(x - 9, y - 22, 2.2, "#1b1b1b");
  circle(x + 9, y - 22, 2.2, "#1b1b1b");
  oval(x, y - 12, 5, 3.5, "#495057");
  // Flying bits: leaves and dust going around.
  for (let k = 0; k < 6; k++) {
    const a = time * 5 + k * 1.05;
    oval(x + Math.cos(a) * (24 + (k % 3) * 6), y - 10 + Math.sin(a) * 9 + (k % 3) * 10, 4, 2, k % 2 ? "#e8590c" : "#74b816");
  }
  ctx.globalAlpha = 1;
}

function drawHootOwl() {
  const ox = 70;
  const oy = rowY(1);
  const lx = WIDTH - 70;
  const ly = rowY(1);
  // The lantern on a post. Little bulbs show how many fireflies you've caught.
  ctx.strokeStyle = "#5a3719";
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(lx, ly + 26);
  ctx.lineTo(lx, ly - 8);
  ctx.stroke();
  fillRoundRect(lx - 15, ly - 34, 30, 34, 7, "#3b3b4f");
  fillRoundRect(lx - 10, ly - 28, 20, 22, 5, boss.lit > 0 ? "#ffd43b" : "#868e96");
  if (boss.lit > 0) {
    const glow = ctx.createRadialGradient(lx, ly - 17, 0, lx, ly - 17, 24 + boss.lit * 8);
    glow.addColorStop(0, "rgba(255,230,90,0.6)");
    glow.addColorStop(1, "rgba(255,230,90,0)");
    ctx.fillStyle = glow;
    ctx.fillRect(lx - 60, ly - 70, 120, 120);
  }
  for (let i = 0; i < FIREFLIES_FOR_LANTERN; i++) circle(lx - 24 + i * 12, ly + 38, 4.5, i < boss.lit ? "#ffd43b" : "#495057");

  // Professor Hoot himself, on a branch, in a little graduation cap.
  ctx.save();
  ctx.translate(ox, oy);
  ctx.scale(1.15, 1.15);
  oval(0, 8, 22, 28, "#7a5a3a");
  oval(0, 14, 14, 18, "#d9c2a0");
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(side * 12, -14);
    ctx.lineTo(side * 20, -26);
    ctx.lineTo(side * 5, -20);
    ctx.fillStyle = "#5c4329";
    ctx.fill();
  }
  const happy = boss.beaten;
  for (const side of [-1, 1]) {
    circle(side * 10, -8, 11, happy ? "#fff3bf" : "#fff9db");
    circle(side * 10, -8, 7, "#f59f00");
    if (happy) {
      ctx.strokeStyle = "#2b2b2b";
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(side * 10, -8, 6, Math.PI * 1.1, Math.PI * 1.9);
      ctx.stroke();
    } else {
      // The pupils look toward the spotlights.
      const b = hootBeam(side < 0 ? 0 : 1);
      const a = Math.atan2(b.y - oy, b.x - ox);
      circle(side * 10 + Math.cos(a) * 3, -8 + Math.sin(a) * 3, 3.2, "#1b1b1b");
    }
    ctx.strokeStyle = "#343a40";
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(side * 10, -8, 12, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.moveTo(-3, -1);
  ctx.lineTo(0, 7);
  ctx.lineTo(3, -1);
  ctx.fillStyle = "#f08c00";
  ctx.fill();
  ctx.fillStyle = "#212529";                      // the graduation cap
  ctx.beginPath();
  ctx.moveTo(-18, -22);
  ctx.lineTo(0, -29);
  ctx.lineTo(18, -22);
  ctx.lineTo(0, -16);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = "#f59f00";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(14, -23);
  ctx.lineTo(18, -10);
  ctx.stroke();
  ctx.restore();
  if (happy) text("Hoo-ray!", ox, oy + 62, 18, "#ffe066");
}

// The two spotlights, drawn on top of the darkness so they're nice and bright.
function drawHootBeams() {
  if (!envOn() || !boss || boss.kind !== "hoot" || boss.beaten) return;
  for (let i = 0; i < 2; i++) {
    const b = hootBeam(i);
    ctx.fillStyle = "rgba(255,246,190,0.08)";
    ctx.beginPath();                              // the cone of light from Hoot's eye
    ctx.moveTo(70 + (i ? 10 : -10), rowY(1) - 8);
    ctx.lineTo(b.x - HOOT_BEAM, b.y);
    ctx.lineTo(b.x + HOOT_BEAM, b.y);
    ctx.closePath();
    ctx.fill();
    const glow = ctx.createRadialGradient(b.x, b.y, 0, b.x, b.y, HOOT_BEAM + 8);
    glow.addColorStop(0, "rgba(255,246,190,0.5)");
    glow.addColorStop(0.8, "rgba(255,246,190,0.3)");
    glow.addColorStop(1, "rgba(255,246,190,0)");
    ctx.fillStyle = glow;
    ctx.fillRect(b.x - HOOT_BEAM - 8, b.y - HOOT_BEAM - 8, (HOOT_BEAM + 8) * 2, (HOOT_BEAM + 8) * 2);
    ctx.strokeStyle = "rgba(255,255,255,0.85)";
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(b.x, b.y, HOOT_BEAM, 0, Math.PI * 2);
    ctx.stroke();
  }
}

function drawBeakBoss() {
  if (boss.beaten) {
    // He flies off, giggling.
    const y = boss.y - boss.leave * 260;
    if (y > -80) drawCrow(boss.x + boss.leave * 60, y, boss.dir > 0 ? 0.5 : -0.5, 2.2, Math.sin(time * 25));
    return;
  }
  if (boss.mode === "circle") {
    // His big shadow drifts across the ground, round and round.
    const sx = WIDTH / 2 + 300 * Math.cos(time * 0.9);
    const sy = 300 + 170 * Math.sin(time * 1.3);
    oval(sx, sy, 80, 36, "rgba(0,0,0,0.2)");
    oval(sx, sy, 44, 16, "rgba(0,0,0,0.12)");
  } else if (boss.mode === "warn") {
    const p = clamp(boss.modeTime / BEAK_WARN, 0, 1);
    const rx = 22 + 52 * p;
    oval(boss.x, boss.y + 6, rx, rx * 0.55, "rgba(0,0,0," + (0.2 + 0.3 * p).toFixed(2) + ")");
    if (p > 0.55) {
      ctx.strokeStyle = "rgba(255,90,90,0.9)";
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.ellipse(boss.x, boss.y + 6, BEAK_HIT, BEAK_HIT * 0.7, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    if (boss.modeTime > BEAK_WARN - 0.3) drawCrow(boss.x, boss.y - (1 - (boss.modeTime - (BEAK_WARN - 0.3)) / 0.3) * 240, Math.PI, 2.3, Math.sin(time * 30));
  } else if (boss.mode === "rest") {
    const shake = boss.cool > 0 ? Math.sin(time * 50) * 3 : 0;
    drawCrow(boss.x + shake, boss.y, boss.dir > 0 ? Math.PI / 2 : -Math.PI / 2, 2.3, 0);
    // The tail feathers glow, so you know where to aim your tongue.
    const tail = beakTail();
    ctx.strokeStyle = "rgba(255,230,90," + (0.5 + 0.4 * Math.sin(time * 9)).toFixed(2) + ")";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(tail.x + shake, tail.y, 26, 0, Math.PI * 2);
    ctx.stroke();
    if (boss.cool <= 0) text("TICKLE!", tail.x, tail.y - 34, 16, "#ffe066");
  } else if (boss.mode === "leave") {
    drawCrow(boss.x, boss.y - boss.modeTime * 300, boss.dir > 0 ? 0.3 : -0.3, 2.2, Math.sin(time * 25));
  }
}

function drawBug(b) {
  const flap = Math.abs(Math.sin(time * 40 + b.x));   // wings flap super fast
  if (b.kind === "fly") {
    ctx.globalAlpha = 0.75;
    oval(b.x - 4, b.y - 3, 4, 2 + flap * 3, "#e9f5ff");
    oval(b.x + 4, b.y - 3, 4, 2 + flap * 3, "#e9f5ff");
    ctx.globalAlpha = 1;
    oval(b.x, b.y, 4, 3.5, "#2b2b2b");
    circle(b.x - 2, b.y - 2, 1.4, "#d9480f");
    circle(b.x + 2, b.y - 2, 1.4, "#d9480f");
  } else if (b.kind === "dragonfly") {
    ctx.save();
    ctx.translate(b.x, b.y);
    ctx.rotate(b.heading);
    ctx.globalAlpha = 0.6;
    for (const side of [-1, 1]) {
      ctx.save();
      ctx.rotate(side * (0.25 + flap * 0.15));
      oval(1, side * 8, 3, 8, "#d0f4ff");
      ctx.restore();
      oval(-4, side * 7, 2.5, 7, "#d0f4ff");
    }
    ctx.globalAlpha = 1;
    fillRoundRect(-14, -1.5, 16, 3, 1.5, "#1098ad");   // long tail
    circle(3, 0, 3, "#15aabf");
    circle(6, 0, 2.5, "#0b7285");
    ctx.restore();
  } else {
    // The golden firefly glows and blinks. It blinks faster when it's about to go.
    const left = BUGS.firefly.life - b.age;
    const blink = left < 2 ? (Math.sin(time * 25) > 0 ? 1 : 0.3) : 1;
    const glow = ctx.createRadialGradient(b.x, b.y, 0, b.x, b.y, 22);
    glow.addColorStop(0, "rgba(255,230,90," + (0.8 * blink).toFixed(2) + ")");
    glow.addColorStop(1, "rgba(255,230,90,0)");
    ctx.fillStyle = glow;
    ctx.fillRect(b.x - 22, b.y - 22, 44, 44);
    ctx.globalAlpha = 0.7;
    oval(b.x - 4, b.y - 3, 4, 2 + flap * 3, "#ffffff");
    oval(b.x + 4, b.y - 3, 4, 2 + flap * 3, "#ffffff");
    ctx.globalAlpha = 1;
    oval(b.x, b.y, 4.5, 4, "#f59f00");
    circle(b.x, b.y + 1.5, 2.5, "#fff3bf");
  }
}

function drawBugs() {
  for (const b of bugs) drawBug(b);
}

// A little picture for each pick-up, centered on (x, y). `s` is its size.
function drawPickupIcon(kind, x, y, s) {
  if (kind === "lotus") {
    for (let p = 0; p < 8; p++) {
      const a = (p / 8) * Math.PI * 2;
      ctx.beginPath();
      ctx.ellipse(x + Math.cos(a) * s * 0.45, y + Math.sin(a) * s * 0.45, s * 0.42, s * 0.2, a, 0, Math.PI * 2);
      ctx.fillStyle = "#ffd43b";
      ctx.fill();
    }
    circle(x, y, s * 0.3, "#f08c00");
  } else if (kind === "heart") {
    drawHeart(x, y - s * 0.5, s, "#ff4d6d");
  } else if (kind === "bubble") {
    circle(x, y, s * 0.55, "rgba(200,235,255,0.45)");
    ctx.strokeStyle = "#e7f5ff";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(x, y, s * 0.55, 0, Math.PI * 2);
    ctx.stroke();
    circle(x - s * 0.2, y - s * 0.2, s * 0.12, "#ffffff");
  } else if (kind === "tongue") {
    // A curly pink tongue.
    ctx.strokeStyle = "#ff5d8f";
    ctx.lineWidth = s * 0.22;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(x - s * 0.5, y + s * 0.3);
    ctx.quadraticCurveTo(x, y - s * 0.6, x + s * 0.4, y);
    ctx.stroke();
    ctx.lineCap = "butt";
    circle(x + s * 0.4, y, s * 0.2, "#ff2e6e");
  } else if (kind === "snail") {
    oval(x + s * 0.1, y + s * 0.35, s * 0.55, s * 0.15, "#c9a27e");   // the snail's body
    circle(x, y, s * 0.42, "#b5651d");                                // its shell
    ctx.strokeStyle = "#ffe8cc";
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let a = 0; a < Math.PI * 4; a += 0.3) {
      const r = s * 0.06 + a * s * 0.027;
      ctx.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
    }
    ctx.stroke();
  } else if (kind === "honey") {
    // A drop of honey: a circle with a point on top.
    ctx.beginPath();
    ctx.moveTo(x, y - s * 0.6);
    ctx.quadraticCurveTo(x + s * 0.45, y, x + s * 0.4, y + s * 0.15);
    ctx.arc(x, y + s * 0.15, s * 0.4, 0, Math.PI);
    ctx.quadraticCurveTo(x - s * 0.45, y, x, y - s * 0.6);
    ctx.fillStyle = "#f59f00";
    ctx.fill();
    circle(x - s * 0.12, y + s * 0.05, s * 0.1, "#fff3bf");
  }
}

function drawPickup() {
  if (!pickup) return;
  const spot = pickupSpot();
  if (spot.x < -30 || spot.x > WIDTH + 30) return;
  // Blink when it's about to sink away.
  if (PICKUP_STAYS - pickup.age < 3 && Math.sin(time * 20) < 0) return;
  const bob = Math.sin(time * 4) * 2;
  const glow = ctx.createRadialGradient(spot.x, spot.y, 0, spot.x, spot.y, 26);
  glow.addColorStop(0, "rgba(255,255,255,0.55)");
  glow.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = glow;
  ctx.fillRect(spot.x - 26, spot.y - 26, 52, 52);
  drawPickupIcon(pickup.kind, spot.x, spot.y + bob, 26);
}

function drawPopups() {
  ctx.textAlign = "center";
  ctx.lineWidth = 4;
  ctx.strokeStyle = "rgba(0,0,0,0.5)";
  for (const p of popups) {
    ctx.font = "bold " + p.size + "px system-ui, sans-serif";
    // Keep long words from hanging off the side of the screen.
    const half = ctx.measureText(p.text).width / 2 + 6;
    const x = clamp(p.x, half, WIDTH - half);
    ctx.globalAlpha = clamp(1.9 - p.t, 0, 1);
    ctx.strokeText(p.text, x, p.y);
    ctx.fillStyle = p.color;
    ctx.fillText(p.text, x, p.y);
  }
  ctx.globalAlpha = 1;
}

// ---------------------------------------------------------------------------
// 9. SCREENS AND THE SCOREBOARD
// ---------------------------------------------------------------------------
function text(words, x, y, size, color, align) {
  ctx.font = "bold " + size + "px system-ui, sans-serif";
  ctx.textAlign = align || "center";
  ctx.fillStyle = color;
  ctx.fillText(words, x, y);
}

function outlinedText(words, x, y, size, color) {
  ctx.lineWidth = Math.max(4, size / 8);
  ctx.strokeStyle = "#1f5c2b";
  ctx.font = "bold " + size + "px system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.strokeText(words, x, y);
  text(words, x, y, size, color);
}

function drawHeart(x, y, s, color) {
  ctx.beginPath();
  ctx.moveTo(x, y + s * 0.35);
  ctx.bezierCurveTo(x, y, x - s * 0.5, y, x - s * 0.5, y + s * 0.35);
  ctx.bezierCurveTo(x - s * 0.5, y + s * 0.65, x, y + s * 0.8, x, y + s);
  ctx.bezierCurveTo(x, y + s * 0.8, x + s * 0.5, y + s * 0.65, x + s * 0.5, y + s * 0.35);
  ctx.bezierCurveTo(x + s * 0.5, y, x, y, x, y + s * 0.35);
  ctx.fillStyle = color;
  ctx.fill();
}

function drawHud() {
  ctx.fillStyle = "rgba(0,0,0,0.4)";
  ctx.fillRect(0, 0, WIDTH, 32);
  text("Score " + score, 12, 23, 18, "#ffffff", "left");
  text("Best " + Math.max(score, bestScore()), 140, 23, 18, "#ffe066", "left");

  if (boss && !boss.beaten && state !== "card" && boss.kind === "boris") {
    text("Bug contest:  Pip " + boss.pip + "  vs  Boris " + boss.them + "   (first to " + BORIS_CONTEST + ")", WIDTH / 2 + 30, 23, 16, "#c0eb75");
  } else if (boss && state !== "card" && boss.kind === "whirly") {
    text("Hop onto the golden lily pad, then up to the shore!", WIDTH / 2 + 30, 23, 16, "#ffe066");
  } else if (boss && state !== "card" && boss.kind === "flood") {
    let nextAt = Infinity;
    for (const lane of lanes) if (lane.flood && lane.flood.at > levelClock) nextAt = Math.min(nextAt, lane.flood.at);
    text(nextAt < Infinity ? "Water rising! The next row floods in " + Math.ceil(nextAt - levelClock) + "s" : "It's all flooded! Keep climbing!", WIDTH / 2 + 30, 23, 16, "#a5d8ff");
  } else if (boss && !boss.beaten && state !== "card" && boss.kind === "hoot") {
    text("Lantern: " + boss.lit + " of " + FIREFLIES_FOR_LANTERN + " fireflies caught", WIDTH / 2 + 30, 23, 16, "#ffe066");
  } else if (boss && !boss.beaten && state !== "card" && boss.kind === "beak") {
    text("Tail tickles: " + boss.tickles + " of " + TICKLES_NEEDED + (boss.mode === "rest" ? "   · He's resting: TICKLE his tail!" : ""), WIDTH / 2 + 30, 23, 16, "#ffe066");
  } else if (boss && !boss.beaten && state !== "card" && boss.kind === "chomper") {
    text("Dam sticks pulled: " + boss.pulled + " of " + STICKS_TO_PULL + "   (pull the glowing ones)", WIDTH / 2 + 30, 23, 16, "#ffe066");
  } else if (boss && !boss.beaten && state !== "card" && boss.kind === "gertie") {
    text("Corn fed to Gertie: " + boss.fed + " of " + GERTIE_CORN + (boss.carrying ? "  · Get on her row, press Space!" : ""), WIDTH / 2 + 30, 23, 16, "#ffe066");
  } else {
    text("Stage " + (stageIndex + 1) + "  ·  Level " + (levelIndex + 1), WIDTH / 2 + 10, 23, 18, "#ffffff");
  }

  // Hearts, from the right edge.
  const heartCount = Math.max(lives, START_LIVES);
  for (let i = 0; i < heartCount; i++) {
    drawHeart(WIDTH - 20 - i * 22, 8, 16, i < lives ? "#ff4d6d" : "rgba(255,255,255,0.25)");
  }

  // The timer bar, just under the top bar. It turns red near the end.
  const total = currentLevel().time;
  const part = clamp(timeLeft / total, 0, 1);
  const low = timeLeft <= 10;
  ctx.fillStyle = "rgba(0,0,0,0.35)";
  ctx.fillRect(0, 32, WIDTH, 7);
  ctx.fillStyle = low ? (Math.sin(time * 12) > 0 ? "#ff6b6b" : "#ffa8a8") : "#8ce99a";
  ctx.fillRect(0, 32, WIDTH * part, 7);
  if (state === "play" || state === "crossed") {
    const words = "Time " + Math.ceil(timeLeft);
    ctx.font = "bold 15px system-ui, sans-serif";
    ctx.textAlign = "left";
    ctx.lineWidth = 3;
    ctx.strokeStyle = "rgba(0,0,0,0.6)";
    ctx.strokeText(words, 10, 56);
    ctx.fillStyle = low ? "#ff8787" : "#ffffff";
    ctx.fillText(words, 10, 56);
  }

  // Power-ups you have right now, in little bubbles at the bottom left.
  const active = [];
  if (hasBubble) active.push({ kind: "bubble", label: "" });
  for (const k of ["tongue", "snail", "honey"]) {
    if (powers[k] > 0) active.push({ kind: k, label: String(Math.ceil(powers[k])) });
  }
  active.forEach((a, i) => {
    const x = 12 + i * 64;
    fillRoundRect(x, HEIGHT - 36, 58, 28, 14, "rgba(0,0,0,0.45)");
    drawPickupIcon(a.kind, x + 17, HEIGHT - 22, 18);
    if (a.label) text(a.label, x + 44, HEIGHT - 16, 16, "#ffffff");
  });

  if (muted) text("sound off", WIDTH - 12, HEIGHT - 14, 14, "#eeeeee", "right");
  if (testMode) text("TEST MODE", WIDTH - 12, HEIGHT - 32, 14, "#ffa8a8", "right");
}

function dim(amount) {
  ctx.fillStyle = "rgba(10,30,20," + amount + ")";
  ctx.fillRect(0, 0, WIDTH, HEIGHT);
}

// The title screen takes turns: 6 seconds of how-to-play, then 6 seconds
// of the Top Frogs list (once there's anyone on it), like an arcade game.
function drawTitle() {
  if (topFrogs.length > 0 && Math.floor(time / 6) % 2 === 1) {
    drawTopFrogs(null);
    drawTitleButtons();
    return;
  }
  dim(0.55);
  outlinedText("Lily Pad Leap", WIDTH / 2, 120, 64, "#b8f28c");
  drawFrog(WIDTH / 2, 205, 0, 2.2, Math.abs(Math.sin(time * 3)) * 0.6);
  text("Help Pip the frog hop all the way home to Lily Lagoon!", WIDTH / 2, 290, 22, "#ffffff");
  text("Arrow keys hop · Space sticks out your tongue to catch bugs", WIDTH / 2, 322, 18, "#d3f9d8");
  text("Every stage has 5 levels, with a boss at the end. Beat the clock!", WIDTH / 2, 348, 18, "#d3f9d8");

  // A little menu of tasty bugs.
  const menu = [
    { kind: "fly", label: "Fly  10" },
    { kind: "dragonfly", label: "Dragonfly  25" },
    { kind: "firefly", label: "Golden firefly  100" },
  ];
  menu.forEach((m, i) => {
    const x = 170 + i * 230;
    drawBug({ kind: m.kind, x: x - 70, y: 400, heading: 0, age: 0 });
    text(m.label, x + 10, 407, 18, "#ffe066");
  });

  drawTitleButtons();
  text("Rules and pick-ups: see the link under the game", WIDTH / 2, 520, 16, "#a9e8a0");
  if (bestScore() > 0) text("Best score: " + bestScore(), WIDTH / 2, 552, 18, "#ffe066");
}

function drawButton(b, label, hint, color) {
  fillRoundRect(b.x, b.y, b.w, b.h, 14, color);
  text(label, b.x + b.w / 2, b.y + (hint ? 26 : 34), 22, "#ffffff");
  if (hint) text(hint, b.x + b.w / 2, b.y + 44, 13, "rgba(255,255,255,0.85)");
}

function drawTitleButtons() {
  drawButton(PLAY_BUTTON, "Play", "Space · start at Stage 1", "#2f9e44");
  drawButton(PICK_BUTTON, "Pick a Level", "L · any level you've reached", "#1971c2");
}

function drawSelect() {
  dim(0.85);
  outlinedText("Pick a Level", WIDTH / 2, 62, 40, "#b8f28c");
  drawButton(BACK_BUTTON, "Back", "", "#495057");

  const allNames = STAGES.map((st) => st.name).concat(COMING_SOON);
  allNames.forEach((name, st) => {
    const built = st < STAGES.length;
    const y = GRID.top + st * GRID.gapY;
    text(st + 1 + ". " + name, GRID.left - 18, y + 30, 19, built ? "#ffffff" : "#6c757d", "right");
    if (!built) {
      text("coming soon", GRID.left + 8, y + 30, 17, "#6c757d", "left");
      return;
    }
    for (let lv = 0; lv < LEVELS_PER_STAGE; lv++) {
      const b = gridBox(st, lv);
      const open = isUnlocked(st, lv);
      const done = st * LEVELS_PER_STAGE + lv + 1 <= completed;
      const chosen = pick.stage === st && pick.level === lv;
      fillRoundRect(b.x, b.y, b.w, b.h, 10, open ? (done ? "#2f9e44" : "#1971c2") : "#343a40");
      if (chosen) {
        ctx.strokeStyle = "#ffe066";
        ctx.lineWidth = 4;
        roundRectOn(ctx, b.x - 2, b.y - 2, b.w + 4, b.h + 4, 12);
        ctx.stroke();
      }
      const cx = b.x + b.w / 2;
      const cy = b.y + b.h / 2;
      if (!open) drawPadlock(cx, cy);
      else if (lv === LEVELS_PER_STAGE - 1) {
        drawStar(cx, cy - 2, 13, "#ffe066");
        text("BOSS", cx, cy + 19, 11, "#ffffff");
      } else text(String(lv + 1), cx, cy + 9, 24, "#ffffff");
      if (done) text("✓", b.x + b.w - 10, b.y + 16, 14, "#d3f9d8");
    }
  });

  // What the yellow box is on.
  const level = STAGES[pick.stage].levels[pick.level];
  const open = isUnlocked(pick.stage, pick.level);
  text("Stage " + (pick.stage + 1) + " Level " + (pick.level + 1) + ": " + level.title, WIDTH / 2, 528, 22, open ? "#ffe066" : "#adb5bd");
  text(open ? "Space or tap to play  ·  arrows to choose  ·  Esc to go back" : "Locked! Beat the level before it to open this one.", WIDTH / 2, 562, 16, "#d3f9d8");
  if (testMode) text("TEST MODE: every level is open. Scores won't be saved.", WIDTH / 2, 588, 14, "#ffa8a8");
}

function drawPadlock(x, y) {
  ctx.strokeStyle = "#adb5bd";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(x, y - 4, 7, Math.PI, 0);
  ctx.stroke();
  fillRoundRect(x - 10, y - 4, 20, 15, 3, "#adb5bd");
  circle(x, y + 3, 2.5, "#343a40");
}

// The card at the start of each level: what stage and level this is, and
// what's new, so nothing sneaks up on you.
function drawCard() {
  dim(0.75);
  const stage = STAGES[stageIndex];
  const level = currentLevel();
  text("Stage " + (stageIndex + 1) + ": " + stage.name, WIDTH / 2, 105, 28, "#b8f28c");

  if (level.boss) {
    fillRoundRect(WIDTH / 2 - 95, 128, 190, 40, 12, "#e03131");
    text("BOSS LEVEL", WIDTH / 2, 157, 26, "#ffffff");
  } else {
    text("Level " + (levelIndex + 1) + " of " + LEVELS_PER_STAGE, WIDTH / 2, 155, 24, "#ffffff");
  }
  outlinedText(level.title, WIDTH / 2, 225, 46, "#ffe066");

  level.news.forEach((line, i) => {
    const isNew = line.startsWith("NEW");
    text(line, WIDTH / 2, 285 + i * 34, 21, isNew ? "#ffd43b" : "#ffffff");
  });
  text("Timer: " + level.time + " seconds", WIDTH / 2, 285 + level.news.length * 34 + 8, 19, "#8ce99a");

  // A row of dots showing where you are in the stage. The boss is a star.
  for (let i = 0; i < LEVELS_PER_STAGE; i++) {
    const x = WIDTH / 2 + (i - 2) * 44;
    const y = 450;
    const color = i < levelIndex ? "#8ce99a" : i === levelIndex ? "#ffe066" : "rgba(255,255,255,0.3)";
    if (i === LEVELS_PER_STAGE - 1) drawStar(x, y, 14, color);
    else circle(x, y, 9, color);
  }

  if (Math.sin(time * 4) > -0.3) text("Press Space or tap to go!", WIDTH / 2, 515, 26, "#ffffff");
}

function drawCrossed() {
  outlinedText("Level complete!", WIDTH / 2, 270, 44, "#ffffff");
}

function drawStageClear() {
  dim(0.55);
  const bounce = Math.abs(Math.sin(stageTimer * 6)) * 20;
  drawFrog(WIDTH / 2, 190 - bounce, 0, 2.4, bounce / 20);
  outlinedText("Stage " + (stageIndex + 1) + " cleared!", WIDTH / 2, 300, 52, "#ffe066");
  text("You beat " + STAGES[stageIndex].name + "!", WIDTH / 2, 345, 24, "#ffffff");
  text("+" + STAGE_BONUS + " points  ·  +1 heart", WIDTH / 2, 385, 22, "#8ce99a");
}

// The two Top Frogs lists, side by side.
function drawTopFrogs(prompt) {
  dim(0.7);
  outlinedText("Top Frogs", WIDTH / 2, 92, 52, "#b8f28c");
  drawFrog(WIDTH / 2 - 175, 76, -0.3, 0.9, 0);
  drawFrog(WIDTH / 2 + 175, 76, 0.3, 0.9, 0);

  const columns = [
    { title: "Most Points", x: 205, list: byPoints(topFrogs), value: (e) => e.score },
    { title: "Furthest Level", x: 595, list: byLevel(topFrogs), value: (e) => progressLabel(e.level) },
  ];
  for (const col of columns) {
    text(col.title, col.x, 160, 26, "#ffe066");
    for (let i = 0; i < TOP_LIST_SIZE; i++) {
      const y = 210 + i * 44;
      const entry = col.list[i];
      const mine = entry && entry.id === highlightId;
      if (mine) fillRoundRect(col.x - 172, y - 28, 344, 38, 10, "rgba(255,224,102,0.22)");
      const color = mine ? "#ffe066" : "#ffffff";
      text(i + 1 + ".", col.x - 140, y, 22, "#a9e8a0", "right");
      text(entry ? entry.name : "---", col.x - 125, y, 22, color, "left");
      if (entry) text(String(col.value(entry)), col.x + 160, y, 22, color, "right");
    }
  }
  if (prompt && Math.sin(time * 4) > -0.3) text(prompt, WIDTH / 2, 470, 26, "#ffffff");
}

function drawNameEntry() {
  dim(0.7);
  drawFrog(WIDTH / 2, 120, 0, 2, Math.abs(Math.sin(time * 6)) * 0.7);
  text("You made Top Frogs!", WIDTH / 2, 215, 44, "#ffe066");
  text("Score " + score + "  ·  " + progressLabel(progressNumber()), WIDTH / 2, 255, 24, "#ffffff");
  text("Type your name, then press Enter", WIDTH / 2, 300, 20, "#d3f9d8");
}

function drawGameOver() {
  dim(0.6);
  if (won) {
    const bounce = Math.abs(Math.sin(overTimer * 6)) * 20;
    drawFrog(WIDTH / 2, 180 - bounce, 0, 2.2, bounce / 20);
    outlinedText("You beat every stage!", WIDTH / 2, 280, 46, "#ffe066");
    text("Pip is home at Lily Lagoon. You're the Lily Pad Leap champion!", WIDTH / 2, 325, 20, "#ffffff");
    if (testMode) text("(Test mode: this score isn't saved.)", WIDTH / 2, 410, 18, "#ffa8a8");
    text("Score: " + score, WIDTH / 2, 370, 28, "#ffffff");
    return;
  }
  drawFrog(WIDTH / 2, 190, 0, 2, 0);
  text("Pip needs a rest!", WIDTH / 2, 280, 48, "#ffffff");
  text("Score: " + score, WIDTH / 2, 330, 28, "#ffffff");
  text("You reached " + progressLabel(progressNumber()), WIDTH / 2, 368, 22, "#d3f9d8");
  if (testMode) text("(Test mode: this score isn't saved.)", WIDTH / 2, 410, 18, "#ffa8a8");
}

function drawPaused() {
  dim(0.45);
  text("Paused", WIDTH / 2, 290, 48, "#ffffff");
  text("Press P to keep hopping", WIDTH / 2, 330, 20, "#d3f9d8");
}

// ---------------------------------------------------------------------------
// 10. THE GAME LOOP
// ---------------------------------------------------------------------------
// About 60 times a second: move everything a tiny bit (update), then draw
// the whole picture again (draw). `dt` is how many seconds passed since last
// time, usually about 0.016.
function update(dt) {
  time += dt;
  updateLanes(dt);
  updateBugs(dt);
  updatePopups(dt);
  updateLeaves(dt);
  flash = Math.max(0, flash - dt * 2.5);
  if (state === "play") {
    updatePowers(dt);
    updateFloods(dt);
    updateWind(dt);
    updateFrog(dt);
    updateStrikes(dt);
    updateStorm(dt);
    if (state === "play") updateTongue(dt);
    if (state === "play") updatePickups(dt);
    updateBoss(dt);
  } else if (state === "card") {
    cardTimer += dt;
    if (cardTimer >= CARD_AUTO_GO) beginLevel();
  } else if (state === "crossed") {
    crossTimer += dt;
    updateBoss(dt);   // let Boris finish hopping away
    if (crossTimer >= CROSS_TIME) afterLevel();
  } else if (state === "stageclear") {
    stageTimer += dt;
    if (stageTimer >= STAGE_CLEAR_TIME) afterStageClear();
  } else if (state === "over") {
    overTimer += dt;
    if (overTimer >= (won ? 5 : 2.5)) afterGameOver();
  } else if (state === "scores") {
    scoresTimer += dt;
  }
}

function draw() {
  ctx.drawImage(background, 0, 0);
  drawFloodWater();
  drawRipples();
  drawPlatforms();
  drawPickup();
  drawStrikeGround();
  drawVehicles();
  drawGeese();
  if (state !== "title" && state !== "select") {
    drawBoss();
    drawTongue();
    drawPlayerFrog();
  }
  drawBugs();
  drawStrikeSky();
  drawWind();
  drawStormLook();
  drawNight();
  drawHootBeams();
  drawPopups();
  drawLightningFlash();
  if (state !== "title" && state !== "select") drawHud();
  if (state === "title") drawTitle();
  else if (state === "select") drawSelect();
  else if (state === "card") drawCard();
  else if (state === "crossed") drawCrossed();
  else if (state === "stageclear") drawStageClear();
  else if (state === "over") drawGameOver();
  else if (state === "name") drawNameEntry();
  else if (state === "scores") drawTopFrogs("Press Space or tap to continue");
  if (paused) drawPaused();
}

let lastTime = performance.now();

function frame(now) {
  const dt = Math.min((now - lastTime) / 1000, 0.05);   // never jump too far
  lastTime = now;
  if (!paused) update(dt);
  draw();
  requestAnimationFrame(frame);
}

// Get the first level ready behind the title screen, then start the loop.
lanes = STAGES[0].levels[0].lanes();
setupLanes();
paintBackground();
fillBugs(BUG_COUNT);
placeFrogAtStart();
requestAnimationFrame(frame);
