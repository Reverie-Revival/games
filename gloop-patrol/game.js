// GLOOP PATROL
// Read this file from top to bottom. The big idea of almost every video game:
//
//   Many times per second, the "game loop" (section 14) does two things:
//     1. update() moves everything a tiny bit and applies the rules.
//     2. draw()   erases the screen and paints everything where it is now.
//
// Motion is an illusion, just like a flip book.
//
// PLAY TOGETHER (section 13): up to 4 players on different devices. One device, the HOST,
// runs the real game and sends a "snapshot" of everything 20 times a second. The other
// devices just draw the snapshots and send back their button presses. Playing alone is
// simply a team of one, so the same rules run either way.

"use strict";

// ---------------------------------------------------------------------------
// 1. SETTINGS: numbers you can safely change to make the game feel different.
// ---------------------------------------------------------------------------
const WIDTH = 800;
const HEIGHT = 600;

const STARTING_LIVES = 3;
const MAX_LIVES = 5;
const PLAYER_SPEED = 340;        // starting speed, in pixels per second
const MAX_PLAYER_SPEED = 500;
const PLAYER_FIRE_DELAY = 0.2;   // starting seconds between shots
const SMALLEST_FIRE_DELAY = 0.13;
const PLAYER_SHOT_SPEED = 480;
const BONUS_POINTS = 500;

const GLOOP_WIDTH = 44;
const GLOOP_HEIGHT = 32;
const COLUMN_GAP = 64;           // distance between gloops side to side
const ROW_GAP = 50;              // distance between gloops top to bottom
const GLOOP_DROP = 22;           // how far the swarm falls when it hits a wall
const ROW_COLORS = ["#ff7ab8", "#ffb454", "#7ee081", "#69c9ff"];
const ROW_POINTS = [40, 30, 20, 10];

const POWER_UP_CHANCE = 0.07;    // 0.07 means 7% of popped gloops drop one (about 1 in 14)
const POWER_UP_SECONDS = 7;      // seconds added each time you catch a timed power-up
const POWER_UP_MAX_SECONDS = 18; // the most time one power-up can hold
const POWER_UP_STEP_SECONDS = 5; // when time runs out, the power-up drops ONE tier and gets this long
const MAX_CAPSULES_ON_SCREEN = 2; // no more drops while this many are still falling
const CAPSULE_FALL_SPEED = 130;
const CAPSULE_SIZE = 34;
const COMBO_SECONDS = 2.0;       // pop another gloop within this long to keep the combo going
const COMBO_KILLS_PER_STEP = 4;  // kills per player to climb one step of the multiplier (a team climbs together)
const MAX_COMBO = 8;             // the biggest score multiplier
const MAX_FLOATERS = 24;         // most "+score" pop-ups on screen at once (keeps the game light)
const MAX_SHIELDS = 3;
const MAX_BOMBS = 3;

const BIG_GLOOP_HEALTH = 70;
const WATCHER_HEALTH = 240;
const SPLITTER_HEALTH = [0, 9, 18, 30]; // for pieces of size 1, 2 and 3

// TEAM SCALING: how much tougher the gloops get with more players. The row number is
// the number of players. 1 player is the normal game; each extra player adds more.
// Tuned 2026-12-07 with tools/tests/gloop-balance.js so each player gets hit about as often as when playing
// alone and a wave lasts about as long. Re-run it after changing anything here.
//   extraRows: rows of gloops added to the top of each wave
//   fireRate, diveRate: how much more often gloops shoot and swoop (2 = twice as often)
//   gloopHealth: how much more health each ordinary gloop has (rounded up)
//   bossHealth: how much more health each boss has
//   bossFire: how much more often bosses shoot
const TEAM_SCALING = [
  null,
  { extraRows: 0, fireRate: 1.0, diveRate: 1.0, gloopHealth: 1.0, bossHealth: 1.0, bossFire: 1.0 },
  { extraRows: 1, fireRate: 2.0, diveRate: 2.0, gloopHealth: 1.7, bossHealth: 2.2, bossFire: 1.6 },
  { extraRows: 1, fireRate: 2.6, diveRate: 2.6, gloopHealth: 2.3, bossHealth: 3.2, bossFire: 2.1 },
  { extraRows: 2, fireRate: 3.4, diveRate: 3.4, gloopHealth: 3.0, bossHealth: 4.6, bossFire: 2.8 },
];
const CHOOSING_SECONDS = 30;     // with a team, upgrades are picked automatically after this
const SOLO_SHIP_COLOR = "#dfe6ff";

// ---------------------------------------------------------------------------
// 2. GAME DATA: lists that describe the game's content. To add a level, gloop
//    type or upgrade, you mostly edit these lists instead of the rules below.
// ---------------------------------------------------------------------------

// Each kind of gloop shares the same code, but these numbers make it different.
const GLOOP_TYPES = {
  normal: { health: 1, bonusPoints: 0 },
  armored: { health: 2, bonusPoints: 30 },
  diver: { health: 1, bonusPoints: 40 },
  bomber: { health: 1, bonusPoints: 40 },
};
const LETTER_TO_GLOOP = { N: "normal", A: "armored", D: "diver", B: "bomber" };

// A level is either a little map of gloops or a boss. In the maps, each letter
// is one gloop (see LETTER_TO_GLOOP above) and a dot is an empty space.
const WAVES = [
  { rows: ["NNNNNNNNN", "NNNNNNNNN", "NNNNNNNNN", "NNNNNNNNN"] },
  {
    intro: "New: Armored gloops take two hits!",
    rows: ["AAAAAAAAA", "N.N.N.N.N", ".N.N.N.N.", "N.N.N.N.N"],
  },
  { boss: "bigGloop", intro: "Boss: Big Gloop! Look for gaps in its fans." },
  {
    intro: "New: Diver gloops swoop right at you!",
    rows: ["D.......D", "AN.....NA", ".NN...NN.", "..NN.NN..", "...NDN..."],
  },
  {
    intro: "New: Bomber gloops blast big holes in rocks!",
    rows: ["BNN...NNB", "ANN...NNA", "NNN...NNN", "NND...DNN"],
  },
  { boss: "splitter", intro: "Boss: The Splitter! Watch out when it breaks apart." },
  { intro: "Everybody at once!", rows: [".B.B.B.B.", "AAAAAAAAA", "DN.N.N.ND", "NNNNNNNNN"] },
  { intro: "Diamond formation!", rows: ["....A....", "...DBD...", "..NNANN..", ".NNNANNN.", "..NNNNN.."] },
  { boss: "watcher", intro: "Boss: The Watcher! Move when its eye glows red." },
];

// Capsules. Timed power-ups have tiers: catching one you already have makes it
// stronger. "weight" is how common it is compared with the others.
// "icon" names the picture drawn on the falling item (see drawPowerUpIcon, section 12).
//   rapid, double and pierce BUILD: catching more raises their tier and adds time, and when time runs
//   out they step down one tier instead of vanishing. They also all work together.
const POWER_UPS = {
  rapid: { icon: "bolt", color: "#ffd84d", weight: 3 },
  double: { icon: "bullets", color: "#ff8f5c", weight: 3 },
  pierce: { icon: "arrow", color: "#d18cff", weight: 2 },
  shield: { icon: "bubble", color: "#69c9ff", weight: 2 },
  bomb: { icon: "star", color: "#ffffff", weight: 1 },
};

const TIER_NUMERALS = ["", "I", "II", "III"];
const RAPID_DELAY_MULTIPLIER = [1, 0.7, 0.55, 0.45]; // indexed by tier
const PIERCE_HITS = [1, 2, 3, 99];                  // enemies one shot can hit
const SHOT_NAMES = ["", "Double Shot", "Triple Shot", "Wide Shot"];

// The shots fired per tier: where each starts, and how fast it moves sideways.
const SHOT_PATTERNS = [
  [{ offset: 0, speedX: 0 }],
  [{ offset: -12, speedX: 0 }, { offset: 12, speedX: 0 }],
  [{ offset: -16, speedX: -40 }, { offset: 0, speedX: 0 }, { offset: 16, speedX: 40 }],
  [
    { offset: -24, speedX: -130 },
    { offset: -12, speedX: -60 },
    { offset: 0, speedX: 0 },
    { offset: 12, speedX: 60 },
    { offset: 24, speedX: 130 },
  ],
];

// ROCK LAYOUTS: where the protective space rocks start. Each rock is [x, y, width, height, health].
// The game is 800 wide, and the ships live along y = 540, so rocks sit between y = 400 and 480.
const ROCK_LAYOUTS = {
  threeRocks: [[130, 430, 110, 58, 8], [345, 430, 110, 58, 8], [560, 430, 110, 58, 8]],
  wallOfEight: [0, 1, 2, 3, 4, 5, 6, 7].map((i) => [50 + i * 92, 440, 70, 36, 4]),
  twoFortresses: [[110, 415, 170, 72, 14], [520, 415, 170, 72, 14]],
  zigzag: [0, 1, 2, 3, 4].map((i) => [60 + i * 155, i % 2 === 0 ? 410 : 455, 90, 44, 6]),
  gapInTheMiddle: [[90, 435, 100, 50, 7], [230, 435, 100, 50, 7], [470, 435, 100, 50, 7], [610, 435, 100, 50, 7]],
  pebbles: [
    [40, 420, 44, 26, 3], [130, 465, 44, 26, 3], [215, 430, 44, 26, 3], [300, 470, 44, 26, 3],
    [385, 415, 44, 26, 3], [470, 460, 44, 26, 3], [555, 425, 44, 26, 3], [640, 470, 44, 26, 3], [720, 430, 44, 26, 3],
    [260, 400, 44, 26, 3], [510, 400, 44, 26, 3], [90, 400, 44, 26, 3],
  ],
  noRocks: [],
};
// Levels go through these in order (level 1 is the familiar three rocks). Every 10th level has no cover at all.
const LAYOUT_ORDER = ["threeRocks", "wallOfEight", "twoFortresses", "zigzag", "gapInTheMiddle", "pebbles"];
const NO_ROCKS_EVERY = 10;

// THEMES: how each "sector" (3 levels in a row) looks. Colours only for now.
//   top, bottom: the background fades from one to the other;  starNear, starFar: the two star colours;  rock: asteroid colour
const THEMES = [
  { name: "Sparkle Space", top: "#070920", bottom: "#070920", starNear: "#c8d0ff", starFar: "#6a72a8", rock: "#6f6a8f" },
  { name: "Candy Nebula", top: "#240838", bottom: "#5a1a55", starNear: "#ffd0ee", starFar: "#b07ac4", rock: "#b0709a" },
  { name: "Ice Belt", top: "#05182e", bottom: "#134a70", starNear: "#e8f7ff", starFar: "#7fb4d4", rock: "#8fb3c9" },
  { name: "Lava Moon", top: "#1c0505", bottom: "#5c1a08", starNear: "#ffd8a8", starFar: "#a8604a", rock: "#8a5a48" },
  { name: "Ghost Ship", top: "#031518", bottom: "#0e3d42", starNear: "#ccfff0", starFar: "#5fa89e", rock: "#648a8a" },
  { name: "Gloop Garden", top: "#061c0d", bottom: "#14502a", starNear: "#dcffb4", starFar: "#6aa86a", rock: "#76874f" },
];
const LEVELS_PER_SECTOR = 3;

// The rewards offered after each level. Each player picks their own. canTake()
// hides maxed-out upgrades. "p" is the player who is choosing.
const UPGRADES = [
  {
    name: "Faster Ship",
    description: "Move side to side faster",
    canTake: (p) => p.speed < MAX_PLAYER_SPEED,
    apply: (p) => { p.speed += 40; },
  },
  {
    name: "Extra Life",
    description: "Add one more ship",
    canTake: (p) => p.lives < MAX_LIVES,
    apply: (p) => { p.lives += 1; },
  },
  {
    name: "Quicker Shots",
    description: "Less wait between shots",
    canTake: (p) => p.fireDelay > SMALLEST_FIRE_DELAY,
    apply: (p) => { p.fireDelay -= 0.02; },
  },
  {
    name: "Power Shots",
    description: "Each shot does more damage",
    canTake: (p) => p.shotDamage < 2,
    apply: (p) => { p.shotDamage += 1; },
  },
  {
    name: "Longer Power-ups",
    description: "Power-ups last 2s longer",
    canTake: (p) => p.extraPowerUpSeconds < 6,
    apply: (p) => { p.extraPowerUpSeconds += 2; },
  },
  {
    name: "Lucky Drops",
    description: "More items from gloops",
    canTake: (p) => p.dropChance < 0.15,
    apply: (p) => { p.dropChance += 0.02; },
  },
  {
    name: "Capsule Magnet",
    description: "Capsules drift toward you",
    canTake: (p) => p.magnetRange < 300,
    apply: (p) => { p.magnetRange += 150; },
  },
  {
    name: "Spare Star Bomb",
    description: "Add one Star Bomb",
    canTake: (p) => p.bombs < MAX_BOMBS,
    apply: (p) => { p.bombs += 1; },
  },
  {
    name: "Extra Bubble",
    description: "Add one Bubble Shield",
    canTake: (p) => p.shields < MAX_SHIELDS,
    apply: (p) => { p.shields += 1; },
  },
];
const BONUS_CHOICE = -1; // offered when every upgrade is maxed out

// ---------------------------------------------------------------------------
// 3. CANVAS SETUP: get the surface we draw on, and keep it sharp on any screen.
// ---------------------------------------------------------------------------
const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d"); // ctx is our "paintbrush"
const pixelRatio = window.devicePixelRatio || 1;
canvas.width = WIDTH * pixelRatio;
canvas.height = HEIGHT * pixelRatio;
ctx.scale(pixelRatio, pixelRatio);

// ---------------------------------------------------------------------------
// 4. GAME STATE: everything that changes while playing. A game's "state" is a
//    complete description of this moment. update() changes it; draw() shows it.
// ---------------------------------------------------------------------------

// Who is playing, and how. "solo" is one player on one device. With Play Together,
// the host device is "host" and everyone else's is "client" (see section 13).
const net = {
  role: window.GameLink ? GameLink.role() : "solo",
  myId: "solo",
  events: [],          // sounds and sparks the host passes on to the other devices
  sendTimer: 0,
  gotSnapshot: false,
};
const together = net.role !== "solo";

// "title", "playing", "paused", "waveClear", "choosing" or "gameOver"
// ("connecting" is used only while a Play Together device waits for the host)
let screen = net.role === "client" ? "connecting" : "title";
let screenTimer = 0;  // a short wait on some screens, so key mashing can't skip them
let score = 0;        // the whole team's score
let level = 1;
// A team's best score is kept separately from playing alone.
const GAME_ID = "gloop-patrol"; // the name this game's records are filed under on the Top Scores page
const HIGH_SCORE_KEY = together ? "gloop-patrol-team-high-score" : "gloop-patrol-high-score";
let highScore = loadHighScore();
let pausedBy = "";
let choosingTimer = 0;
let team = TEAM_SCALING[1]; // set at the start of each wave from the number of players

// Stats for the run, shown on the game-over screen and saved to the Top Scores page.
let runSeconds = 0;      // time actually playing (not paused, not choosing upgrades)
let bossesBeaten = 0;
let result = null;       // the finished run, built when the game ends
let resultMode = "1P";   // which Top Scores list it belongs to: 1P, 2P, 3P or 4P
let savedEntryId = 0;    // the Top Scores entry just saved (0 if it didn't make a list), to highlight it
let askingName = false;  // true while the "type your name" box is showing (solo only)

// Each player is one ship. startGame() and resetPlayer() set the rest.
let players = [makePlayer("solo", "You", SOLO_SHIP_COLOR)];

// Lists of things on screen. Each item is an object with x, y, width, height.
let gloops = [];
let bosses = [];
let playerShots = [];
let enemyShots = [];
let rocks = [];
let sparks = [];
let capsules = [];
const stars = makeStars();

let swarmDirection = 1;  // 1 means moving right, -1 means moving left
let swarmOffsetX = 0;    // how far the whole formation has moved from its start
let swarmOffsetY = 0;
let swarmStartCount = 0; // gloops at the start of the wave
let enemyFireTimer = 0;  // countdown to the next gloop shot
let diveTimer = 0;       // countdown to the next diver swooping out

let bossName = "";
let bossHealthLeft = 0;
let bossHealthTotal = 0;

let bannerText = "";     // a short message shown during play
let bannerTime = 0;
let flashTime = 0;       // the white flash when a Star Bomb goes off
let combo = { count: 0, timer: 0 }; // the team's kill chain: count kills, timer counts down to zero
let bestCombo = 1;       // the biggest multiplier reached this run
let shakeTime = 0;       // screen shake: how long is left, how strong, and how long it started with
let shakeAmount = 0;
let shakeTotal = 0;
let hitStop = 0;         // a tiny freeze on big hits, so they feel heavy
let floaters = [];       // the "+score" pop-ups that rise and fade
let shakeOn = GameKit.save.load("gloop-patrol-shake", true) !== false; // V turns shake off for anyone it bothers
let clock = 0;           // total seconds passed, used for wobble animations

function makePlayer(id, name, color) {
  return {
    id: id, name: name, color: color,
    x: (WIDTH - 48) / 2, y: 540, width: 48, height: 32,
    lives: STARTING_LIVES, score: 0,
    speed: PLAYER_SPEED, fireDelay: PLAYER_FIRE_DELAY, shotDamage: 1,
    extraPowerUpSeconds: 0, dropChance: POWER_UP_CHANCE, magnetRange: 0,
    cooldown: 0, safeTime: 0,
    rapid: { tier: 0, time: 0 },  // tier 0 means the power-up is off
    double: { tier: 0, time: 0 },
    pierce: { tier: 0, time: 0 },
    shields: 0, bombs: 0,
    choices: [], selected: 0, picked: false,
    banner: "", bannerTime: 0,    // messages just for this player, like "Rapid Fire II!"
    // Numbers for the Top Scores page. hitShots = shots that hit something (for accuracy).
    stats: { shots: 0, hitShots: 0, pops: 0, items: 0, shipsLost: 0, bombsUsed: 0 },
    netX: null, netFire: false,   // what a far-away player's device last told the host
  };
}

// The player using THIS device: their power-ups and upgrade cards are the ones shown.
function me() {
  return players.find((p) => p.id === net.myId) || players[0];
}

function isOut(p) {
  return p.lives <= 0;
}

function livingPlayers() {
  return players.filter((p) => !isOut(p));
}

// ---------------------------------------------------------------------------
// 5. KEYBOARD: remember which keys are held down. update() checks this later.
// ---------------------------------------------------------------------------
const keysDown = new Set();
const GAME_KEYS = ["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "Space"];
// Keys a Play Together device passes on to the host, one press at a time.
const SHARED_KEYS = ["ArrowLeft", "ArrowRight", "Space", "Enter", "KeyB", "KeyP", "KeyQ", "Escape", "Digit1", "Digit2", "Digit3"];

window.addEventListener("keydown", (event) => {
  // Typing a name for Top Scores: the keys belong to the text box, except Enter, which saves.
  if (event.target && event.target.tagName === "INPUT") {
    if (event.code === "Enter") saveName();
    return;
  }
  if (GAME_KEYS.includes(event.code)) event.preventDefault(); // stop page scroll
  keysDown.add(event.code);
  if (event.repeat) return;

  if (event.code === "KeyV") {
    shakeOn = !shakeOn; // screen shake on/off, remembered on this device
    GameKit.save.store("gloop-patrol-shake", shakeOn);
    return;
  }
  if (event.code === "KeyM") {
    GameKit.sound.toggle(); // remembered on this device, for every game
    return;
  }
  if (net.role === "client") {
    if (SHARED_KEYS.includes(event.code)) GameLink.send({ t: "key", c: event.code });
    return;
  }
  handleKeyPress(event.code, me());
});

window.addEventListener("keyup", (event) => keysDown.delete(event.code));

// If the player clicks away from the window, pause so they don't lose a life.
// (Not with a team: one person switching apps shouldn't stop everyone.)
window.addEventListener("blur", () => {
  keysDown.clear();
  if (!together && screen === "playing") screen = "paused";
});

// Keys that do one thing per press, instead of acting for as long as held.
// "p" is the player who pressed it (on this device or another one).
function handleKeyPress(code, p) {
  if (askingName) return; // the name box is open: Space must not restart the game
  if (screen === "choosing") {
    handleChoiceKey(code, p);
    return;
  }

  if (code === "KeyB" && screen === "playing" && !isOut(p)) useStarBomb(p);

  if (code === "KeyP") {
    if (screen === "playing") {
      screen = "paused";
      pausedBy = p.name;
    } else if (screen === "paused") {
      screen = "playing";
    }
  }

  const startKey = code === "Space" || code === "Enter";
  if (startKey && screen === "title") startGame();
  if (startKey && screen === "paused") screen = "playing";
  if (startKey && screen === "gameOver" && screenTimer <= 0) startGame();

  // Only the host can take everyone back to the Play Together room.
  const leaveKey = code === "KeyQ" || code === "Escape";
  if (leaveKey && screen === "gameOver" && net.role === "host" && p === me()) GameLink.backToRoom();
}

function handleChoiceKey(code, p) {
  if (p.picked) return;
  const count = p.choices.length;
  if (code === "ArrowLeft") p.selected = (p.selected + count - 1) % count;
  if (code === "ArrowRight") p.selected = (p.selected + 1) % count;
  if (code === "Digit1") chooseUpgrade(p, 0);
  if (code === "Digit2") chooseUpgrade(p, 1);
  if (code === "Digit3") chooseUpgrade(p, 2);
  if (code === "Space" || code === "Enter") chooseUpgrade(p, p.selected);
}

// ---------------------------------------------------------------------------
// 6. SETTING UP A GAME AND A WAVE
// ---------------------------------------------------------------------------
function startGame() {
  score = 0;
  level = 1;
  capsules = [];
  runSeconds = 0;
  bossesBeaten = 0;
  combo = { count: 0, timer: 0 };
  bestCombo = 1;
  hitStop = 0;
  floaters = [];
  result = null;
  savedEntryId = 0;
  askingName = false;
  hideNameBox();
  players.forEach((p, index) => resetPlayer(p, index, players.length));
  keysDown.delete("Space"); // the key that started the game shouldn't also fire
  startWave();
}

// Back to a fresh ship. With a team, the ships start spread out along the bottom.
function resetPlayer(p, index, count) {
  const fresh = makePlayer(p.id, p.name, p.color);
  Object.assign(p, fresh);
  p.x = (WIDTH / (count + 1)) * (index + 1) - p.width / 2;
  p.safeTime = count > 1 ? 1.5 : 0;
}

// After level 9, the levels repeat from the start, but enemies get tougher.
function waveForLevel(whichLevel) {
  return WAVES[(whichLevel - 1) % WAVES.length];
}

// How many times the player has been all the way through the levels: 0 at first.
function timesThroughLevels() {
  return Math.floor((level - 1) / WAVES.length);
}

function startWave() {
  playerShots = [];
  enemyShots = [];
  gloops = [];
  bosses = [];
  bossName = "";
  swarmDirection = 1;
  swarmOffsetX = 0;
  swarmOffsetY = 0;
  team = TEAM_SCALING[clamp(players.length, 1, 4)];
  enemyFireTimer = 1.5;
  diveTimer = 3;
  screen = "playing";

  // With a team, anyone knocked out comes back for the new wave with one ship.
  for (const p of players) {
    if (isOut(p)) {
      p.lives = 1;
      p.safeTime = 2;
      showPlayerBanner(p, "You're back in!", 2);
    }
  }

  const wave = waveForLevel(level);
  const sectorStart = level > 1 && (level - 1) % LEVELS_PER_SECTOR === 0;
  if (wave.intro) showBanner(wave.intro, 3);
  else if (sectorStart) showBanner("New sector: " + themeFor(level).name, 3);
  if (wave.boss) spawnBoss(wave.boss);
  else buildFormation(wave.rows);
  swarmStartCount = gloops.length;

  // Space rocks to hide behind (the layout changes from level to level). Both sides' shots chip away at them.
  rocks = ROCK_LAYOUTS[rockLayoutFor(level)].map(([x, y, width, height, health]) => ({
    x: x, y: y, width: width, height: height, health: health,
    maxHealth: health, fullWidth: width, fullHeight: height, // so a rock wears away by the same share per hit
  }));
}

function rockLayoutFor(whichLevel) {
  if (whichLevel % NO_ROCKS_EVERY === 0) return "noRocks";
  return LAYOUT_ORDER[(whichLevel - 1) % LAYOUT_ORDER.length];
}

// Which look this level has: a new theme every few levels, going round again after the last.
function themeFor(whichLevel) {
  return THEMES[Math.floor((Math.max(whichLevel, 1) - 1) / LEVELS_PER_SECTOR) % THEMES.length];
}

// Turn a wave's map of letters into actual gloops. Two loops inside each other
// visit every row and, within it, every letter.
function buildFormation(waveRows) {
  // A bigger team gets extra rows of normal gloops on top, in the same shape.
  const extraRow = waveRows[0].split("").map((_, column) =>
    waveRows.some((row) => row[column] !== ".") ? "N" : ".").join("");
  const rows = [];
  for (let i = 0; i < team.extraRows; i++) rows.push(extraRow);
  rows.push(...waveRows);

  // Squeeze the rows closer together if there are lots, so they don't start too low.
  const rowGap = rows.length > 5 ? Math.floor(200 / (rows.length - 1)) : ROW_GAP;
  const startX = (WIDTH - (9 * COLUMN_GAP - 20)) / 2;
  const startY = Math.min(70 + Math.min(level - 1, 4) * 15, 330 - (rows.length - 1) * rowGap); // later waves start lower

  for (let row = 0; row < rows.length; row++) {
    for (let column = 0; column < rows[row].length; column++) {
      const letter = rows[row][column];
      if (letter === ".") continue; // an empty space in the map

      const type = LETTER_TO_GLOOP[letter];
      const homeX = startX + column * COLUMN_GAP;
      const homeY = startY + row * rowGap;
      gloops.push({
        x: homeX,
        y: homeY,
        homeX: homeX, // its seat in the formation
        homeY: homeY,
        width: GLOOP_WIDTH,
        height: GLOOP_HEIGHT,
        row: row,
        column: column,
        type: type,
        health: Math.ceil((GLOOP_TYPES[type].health + timesThroughLevels()) * team.gloopHealth),
        state: "formation", // "formation", "swooping" or "returning"
        flash: 0,
      });
    }
  }
}

// Each trip through the levels adds the boss's full health again, and a bigger
// team multiplies it (team.bossHealth).
function spawnBoss(kind) {
  const toughness = (1 + timesThroughLevels()) * team.bossHealth;
  const health = (base) => Math.round(base * toughness);

  if (kind === "bigGloop") {
    bossName = "Big Gloop";
    bosses.push(makeBoss(kind, 325, -110, 150, 100, health(BIG_GLOOP_HEALTH), "enter"));
    bossHealthTotal = health(BIG_GLOOP_HEALTH);
  }
  if (kind === "splitter") {
    bossName = "The Splitter";
    const big = makeBoss(kind, 335, 70, 130, 90, health(SPLITTER_HEALTH[3]), "drift");
    big.size = 3;
    big.toughness = toughness;
    big.speedX = 70;
    big.speedY = 40;
    bosses.push(big);
    // One big piece, two medium pieces and four small pieces, added together.
    bossHealthTotal = health(SPLITTER_HEALTH[3]) + 2 * health(SPLITTER_HEALTH[2]) + 4 * health(SPLITTER_HEALTH[1]);
  }
  if (kind === "watcher") {
    bossName = "The Watcher";
    bosses.push(makeBoss(kind, 340, -100, 120, 90, health(WATCHER_HEALTH), "enter"));
    bossHealthTotal = health(WATCHER_HEALTH);
  }
  bossHealthLeft = bossHealthTotal;
}

function makeBoss(kind, x, y, width, height, health, state) {
  return {
    kind: kind,
    x: x,
    y: y,
    width: width,
    height: height,
    health: health,
    maxHealth: health,
    state: state,
    stateTimer: 0,
    shotTimer: 1,
    direction: 1,
    volleysLeft: 0,
    volleyShift: false,
    flash: 0,
    targetId: null, // which ship The Watcher is chasing
  };
}

// ---------------------------------------------------------------------------
// 7. UPDATE: the rules of the game, run many times per second.
//
//    dt ("delta time") is the seconds since the last update, usually about
//    0.016. Moving by speed * dt keeps the game the same speed on any computer.
// ---------------------------------------------------------------------------
function update(dt) {
  if (screen === "paused") return; // nothing moves, not even the stars

  clock += dt;
  screenTimer -= dt;
  flashTime -= dt;
  updateBackground(dt);

  if (screen === "waveClear" && screenTimer <= 0) openUpgradeChoice();
  if (screen === "choosing" && together) {
    choosingTimer -= dt;
    if (choosingTimer <= 0) {
      for (const p of players) if (!p.picked) chooseUpgrade(p, p.selected, true);
    }
  }
  if (hitStop > 0) {   // a tiny freeze on big hits
    hitStop -= dt;
    return;
  }
  if (screen !== "playing") return;

  bannerTime -= dt;
  runSeconds += dt;
  if (combo.timer > 0) {
    combo.timer -= dt;
    if (combo.timer <= 0) combo.count = 0; // too slow: the chain ends
  }
  players.forEach((p) => updatePlayer(p, dt));
  updateSwarm(dt);
  updateBosses(dt);
  updateShots(dt);
  updateCapsules(dt);
  handleCollisions();
  removeDeadThings();

  // Check the screen too: losing your last life at the same instant as hitting
  // the last enemy must still end the game.
  if (screen === "playing" && gloops.length === 0 && bosses.length === 0) {
    screen = "waveClear";
    screenTimer = 1.2;
    playSound(660, 0.4, "triangle");
  }
}

function updateBackground(dt) {
  for (const star of stars) {
    star.y += star.speed * dt;
    if (star.y > HEIGHT) star.y = 0; // wrap back around to the top
  }
  for (const spark of sparks) {
    spark.x += spark.speedX * dt;
    spark.y += spark.speedY * dt;
    spark.life -= dt;
  }
  sparks = sparks.filter((spark) => spark.life > 0);
  shakeTime -= dt;
  for (const floater of floaters) {
    floater.y -= 45 * dt;
    floater.life -= dt;
  }
  floaters = floaters.filter((floater) => floater.life > 0);
}

function updatePlayer(p, dt) {
  p.bannerTime -= dt;
  if (isOut(p)) return;

  // The ship on this device follows the keyboard. A far-away player's device
  // tells us where their ship is and whether they're firing.
  let firing;
  if (p === me()) {
    if (keysDown.has("ArrowLeft")) p.x -= p.speed * dt;
    if (keysDown.has("ArrowRight")) p.x += p.speed * dt;
    firing = keysDown.has("Space");
  } else {
    if (p.netX !== null) p.x = p.netX;
    firing = p.netFire;
  }
  p.x = clamp(p.x, 10, WIDTH - p.width - 10); // stay on screen

  // Each timer counts down. An effect is active while its timer is above zero.
  p.cooldown -= dt;
  p.safeTime -= dt;
  for (const effect of [p.rapid, p.double, p.pierce]) {
    if (effect.tier === 0) continue;
    effect.time -= dt;
    if (effect.time <= 0) {
      // Ran out: step down ONE tier and keep going, so what you built fades gradually.
      effect.tier -= 1;
      effect.time = effect.tier > 0 ? POWER_UP_STEP_SECONDS + p.extraPowerUpSeconds : 0;
    }
  }

  if (firing && p.cooldown <= 0) {
    p.cooldown = p.fireDelay * RAPID_DELAY_MULTIPLIER[p.rapid.tier];
    fireShots(p);
    playSound(880, 0.08, "square", p.id);
  }
}

// One press can fire several shots. The Double Shot tier picks the pattern.
function fireShots(p) {
  const shipMiddle = p.x + p.width / 2;
  for (const shot of SHOT_PATTERNS[p.double.tier]) {
    p.stats.shots += 1;
    playerShots.push({
      x: shipMiddle + shot.offset - 3,
      y: p.y - 14,
      width: 6,
      height: 16,
      speedX: shot.speedX,
      speedY: -PLAYER_SHOT_SPEED, // y gets smaller going up the screen
      damage: p.shotDamage,
      hitsLeft: PIERCE_HITS[p.pierce.tier],
      piercing: p.pierce.tier > 0,
      owner: p,
      counted: false,        // set once this shot has hit something, for accuracy
      alreadyHit: new Set(), // so a piercing shot can't hit one enemy repeatedly
    });
  }
}

function updateShots(dt) {
  for (const shot of [...playerShots, ...enemyShots]) {
    shot.x += shot.speedX * dt;
    shot.y += shot.speedY * dt;
    const offScreen = shot.y + shot.height < 0 || shot.y > HEIGHT ||
      shot.x + shot.width < 0 || shot.x > WIDTH;
    if (offScreen) shot.dead = true;
  }
}

function updateCapsules(dt) {
  for (const capsule of capsules) {
    capsule.y += CAPSULE_FALL_SPEED * dt;
    if (capsule.y > HEIGHT) capsule.dead = true;

    // The Capsule Magnet upgrade pulls nearby capsules sideways toward a ship.
    for (const p of livingPlayers()) {
      const toShip = p.x + p.width / 2 - (capsule.x + capsule.width / 2);
      if (Math.abs(toShip) < p.magnetRange) {
        capsule.x += Math.sign(toShip) * 200 * dt;
        break; // one magnet at a time
      }
    }
  }
}

// ---------------------------------------------------------------------------
// 8. THE SWARM: the formation, and each gloop's own small "state".
//
//    Every gloop has a seat (homeX, homeY). The whole formation moves by
//    changing one shared offset, so a diver can leave and later fly back to
//    wherever its seat has moved to.
// ---------------------------------------------------------------------------
function updateSwarm(dt) {
  if (gloops.length === 0) return;

  for (const gloop of gloops) gloop.flash -= dt;

  moveFormation(dt);
  updateDivers(dt);
  fireFromSwarm(dt);

  // If the formation gets all the way down to the ships, the game is over.
  const reachedShips = gloops.some((gloop) =>
    gloop.state === "formation" && gloop.y + gloop.height >= players[0].y);
  if (reachedShips) endGame();
}

function moveFormation(dt) {
  const seated = gloops.filter((gloop) => gloop.state === "formation");
  if (seated.length === 0) return;

  // The swarm speeds up as it shrinks, so the last few gloops are the hardest.
  const fractionGone = 1 - gloops.length / swarmStartCount;
  const speed = 35 + Math.min(level, 12) * 8 + fractionGone * 110;
  swarmOffsetX += speed * swarmDirection * dt;

  // If any gloop has hit a side wall, the whole swarm turns around and drops.
  const hitRightWall = swarmDirection === 1 &&
    seated.some((gloop) => gloop.homeX + swarmOffsetX + gloop.width > WIDTH - 20);
  const hitLeftWall = swarmDirection === -1 &&
    seated.some((gloop) => gloop.homeX + swarmOffsetX < 20);
  if (hitRightWall || hitLeftWall) {
    swarmDirection *= -1;
    swarmOffsetY += GLOOP_DROP;
  }

  for (const gloop of seated) {
    gloop.x = gloop.homeX + swarmOffsetX;
    gloop.y = gloop.homeY + swarmOffsetY;
  }
}

function updateDivers(dt) {
  // Every few seconds, one seated diver leaves the formation.
  diveTimer -= dt;
  if (diveTimer <= 0) {
    diveTimer = Math.max(1.4, 3 - level * 0.1) / team.diveRate;
    const ready = gloops.filter((gloop) => gloop.type === "diver" && gloop.state === "formation");
    const targets = livingPlayers();
    if (ready.length > 0 && targets.length > 0) {
      const diver = randomFrom(ready);
      diver.state = "swooping";
      diver.targetX = randomFrom(targets).x; // aim at where a ship is right now
    }
  }

  for (const gloop of gloops) {
    if (gloop.state === "swooping") {
      gloop.y += 280 * dt;
      gloop.x += (gloop.targetX - gloop.x) * 2 * dt + Math.sin(clock * 6) * 60 * dt;
      if (gloop.y > HEIGHT) {
        gloop.state = "returning";
        gloop.y = -40; // loop around and come back in from the top
      }
    }
    if (gloop.state === "returning") {
      const toSeatX = gloop.homeX + swarmOffsetX - gloop.x;
      const toSeatY = gloop.homeY + swarmOffsetY - gloop.y;
      const distance = Math.hypot(toSeatX, toSeatY);
      if (distance < 8) {
        gloop.state = "formation";
      } else {
        gloop.x += (toSeatX / distance) * 240 * dt;
        gloop.y += (toSeatY / distance) * 240 * dt;
      }
    }
  }
}

function fireFromSwarm(dt) {
  enemyFireTimer -= dt;
  if (enemyFireTimer > 0) return;
  enemyFireTimer = Math.max(0.5, 1.4 - level * 0.08) / team.fireRate;

  // Normal gloops need a clear shot. Bombers drop bombs from anywhere.
  const shooters = gloops.filter((gloop) => gloop.state === "formation" &&
    (gloop.type === "bomber" || !hasGloopBelow(gloop)));
  if (shooters.length === 0) return;

  const shooter = randomFrom(shooters);
  const middleX = shooter.x + shooter.width / 2;
  const bottom = shooter.y + shooter.height;
  if (shooter.type === "bomber") addEnemyBomb(middleX, bottom);
  else addEnemyShot(middleX, bottom, 0, 220 + Math.min(level, 12) * 15);
}

function hasGloopBelow(gloop) {
  return gloops.some((other) => other.state === "formation" &&
    other.column === gloop.column && other.row > gloop.row);
}

function addEnemyShot(middleX, y, speedX, speedY) {
  enemyShots.push({
    x: middleX - 5, y: y, width: 10, height: 14,
    speedX: speedX, speedY: speedY, rockDamage: 1, isBomb: false,
  });
}

function addEnemyBomb(middleX, y) {
  enemyShots.push({
    x: middleX - 11, y: y, width: 22, height: 22,
    speedX: 0, speedY: 140, rockDamage: 4, isBomb: true,
  });
}

// ---------------------------------------------------------------------------
// 9. BOSSES: each boss is a "state machine". It is always in exactly one state
//    (such as "sweep" or "warn"), and each state has its own short set of rules.
//    When a state's timer runs out, the boss switches to a different state.
// ---------------------------------------------------------------------------
function updateBosses(dt) {
  for (const boss of bosses) {
    boss.flash -= dt;
    boss.stateTimer -= dt;
    boss.shotTimer -= dt;
    if (boss.kind === "bigGloop") updateBigGloop(boss, dt);
    if (boss.kind === "splitter") updateSplitter(boss, dt);
    if (boss.kind === "watcher") updateWatcher(boss, dt);
  }
}

function setBossState(boss, state, seconds) {
  boss.state = state;
  boss.stateTimer = seconds;
}

// Below half health, a boss gets angry and moves faster.
function isAngry(boss) {
  return boss.health < boss.maxHealth / 2;
}

// BIG GLOOP: enter -> sweep -> windup -> fan -> back to sweep
function updateBigGloop(boss, dt) {
  const middleX = boss.x + boss.width / 2;
  const bottom = boss.y + boss.height;

  switch (boss.state) {
    case "enter":
      boss.y += 90 * dt;
      if (boss.y >= 70) {
        boss.y = 70;
        setBossState(boss, "sweep", 3);
      }
      break;

    case "sweep":
      boss.x += boss.direction * (isAngry(boss) ? 210 : 150) * dt;
      bounceOffWalls(boss);
      if (boss.shotTimer <= 0) {
        boss.shotTimer = 0.9 / team.bossFire;
        addEnemyShot(middleX, bottom, 0, 260);
      }
      if (boss.stateTimer <= 0) setBossState(boss, "windup", 0.7);
      break;

    case "windup": // a warning: it stops and glows before firing
      if (boss.stateTimer <= 0) {
        boss.volleysLeft = 3;
        setBossState(boss, "fan", 0);
      }
      break;

    case "fan":
      if (boss.stateTimer <= 0) {
        if (boss.volleysLeft > 0) {
          fireFan(boss);
          boss.volleysLeft -= 1;
          boss.stateTimer = 0.55;
        } else {
          setBossState(boss, "sweep", 3);
        }
      }
      break;
  }
}

// Shoot droplets in a fan. Each volley is shifted so the safe gaps move.
function fireFan(boss) {
  const count = isAngry(boss) ? 9 : 7;
  const widestAngle = Math.PI / 4; // 45 degrees either side of straight down
  const step = (widestAngle * 2) / (count - 1);
  const shift = boss.volleyShift ? step / 2 : 0;
  boss.volleyShift = !boss.volleyShift;

  for (let i = 0; i < count; i++) {
    const angle = -widestAngle + i * step + shift;
    addEnemyShot(boss.x + boss.width / 2, boss.y + boss.height,
      Math.sin(angle) * 220, Math.cos(angle) * 220);
  }
  playSound(300, 0.15, "triangle");
}

// THE SPLITTER: it only drifts and shoots. The real challenge is in killBoss(),
// where it breaks into two smaller, faster pieces that each do the same.
function updateSplitter(boss, dt) {
  boss.x += boss.speedX * dt;
  boss.y += boss.speedY * dt;

  if (boss.x < 20) boss.speedX = Math.abs(boss.speedX);
  if (boss.x + boss.width > WIDTH - 20) boss.speedX = -Math.abs(boss.speedX);
  if (boss.y < 60) boss.speedY = Math.abs(boss.speedY);
  if (boss.y + boss.height > 330) boss.speedY = -Math.abs(boss.speedY);

  if (boss.shotTimer <= 0) {
    // Smaller pieces shoot less often, since there are more of them.
    boss.shotTimer = (boss.size === 3 ? 1.2 : boss.size === 2 ? 1.8 : 2.4) / team.bossFire;
    addEnemyShot(boss.x + boss.width / 2, boss.y + boss.height, 0, 240);
  }
}

// THE WATCHER: enter -> track -> warn -> beam -> back to track
// With a team, it picks one ship to chase each time it starts tracking.
function updateWatcher(boss, dt) {
  const target = watcherTarget(boss);
  const shipMiddle = target.x + target.width / 2;
  const middleX = boss.x + boss.width / 2;
  const bottom = boss.y + boss.height;

  switch (boss.state) {
    case "enter":
      boss.y += 90 * dt;
      if (boss.y >= 70) {
        boss.y = 70;
        setBossState(boss, "track", 2.5);
        pickWatcherTarget(boss);
      }
      break;

    case "track": { // slide over the ship and fire aimed shots
      const speed = isAngry(boss) ? 180 : 130;
      boss.x += clamp(shipMiddle - middleX, -speed * dt, speed * dt);
      if (boss.shotTimer <= 0) {
        boss.shotTimer = 0.9 / team.bossFire;
        // Aiming: find the direction to the ship, then scale it to a set speed.
        const toShipX = shipMiddle - middleX;
        const toShipY = target.y - bottom;
        const distance = Math.hypot(toShipX, toShipY);
        addEnemyShot(middleX, bottom, (toShipX / distance) * 240, (toShipY / distance) * 240);
      }
      if (boss.stateTimer <= 0) setBossState(boss, "warn", isAngry(boss) ? 0.8 : 1);
      break;
    }

    case "warn": // it stops and glows, giving the player time to move away
      if (boss.stateTimer <= 0) {
        setBossState(boss, "beam", 0.8);
        playSound(150, 0.8, "sawtooth");
      }
      break;

    case "beam": {
      const beam = beamArea(boss);
      for (const p of livingPlayers()) {
        if (p.safeTime <= 0 && touching(beam, p)) hitPlayer(p);
      }
      for (const rock of rocks) {
        if (touching(beam, rock)) rock.dead = true; // the beam melts rocks
      }
      if (boss.stateTimer <= 0) {
        setBossState(boss, "track", 2.5);
        pickWatcherTarget(boss);
      }
      break;
    }
  }
}

function pickWatcherTarget(boss) {
  const choices = livingPlayers();
  boss.targetId = choices.length > 0 ? randomFrom(choices).id : null;
}

function watcherTarget(boss) {
  return livingPlayers().find((p) => p.id === boss.targetId) || livingPlayers()[0] || players[0];
}

function beamArea(boss) {
  const bottom = boss.y + boss.height;
  return { x: boss.x + boss.width / 2 - 45, y: bottom, width: 90, height: HEIGHT - bottom };
}

function bounceOffWalls(boss) {
  if (boss.x < 20) boss.direction = 1;
  if (boss.x + boss.width > WIDTH - 20) boss.direction = -1;
}

// ---------------------------------------------------------------------------
// 10. COLLISIONS AND DAMAGE: two rectangles touch unless one is entirely to the
//     side of, above, or below the other. This one test powers the whole game.
// ---------------------------------------------------------------------------
function touching(a, b) {
  return a.x < b.x + b.width && a.x + a.width > b.x &&
         a.y < b.y + b.height && a.y + a.height > b.y;
}

function handleCollisions() {
  // Player shots against gloops and bosses
  for (const shot of playerShots) {
    for (const gloop of gloops) {
      if (shotLands(shot, gloop)) damageGloop(gloop, shot.damage, shot.owner, true);
    }
    for (const boss of bosses) {
      if (shotLands(shot, boss)) damageBoss(boss, shot.damage, shot.owner);
    }
  }

  // Capsules are caught by flying into them. They fall straight through rocks.
  for (const capsule of capsules) {
    for (const p of livingPlayers()) {
      if (!capsule.dead && touching(capsule, p)) {
        capsule.dead = true;
        catchPowerUp(p, capsule.type);
      }
    }
  }

  // Shots against rocks. Piercing shots pass through without chipping them.
  for (const shot of playerShots) {
    for (const rock of rocks) {
      if (!shot.dead && !rock.dead && !shot.piercing && touching(shot, rock)) {
        shot.dead = true;
        damageRock(rock, 1);
      }
    }
  }
  for (const shot of enemyShots) {
    for (const rock of rocks) {
      if (!shot.dead && !rock.dead && touching(shot, rock)) {
        shot.dead = true;
        damageRock(rock, shot.rockDamage);
      }
    }
  }

  for (const gloop of gloops) {
    if (gloop.dead) continue;

    // Seated gloops plow straight through any rock they reach. Divers fly over.
    if (gloop.state === "formation") {
      for (const rock of rocks) {
        if (touching(gloop, rock)) rock.dead = true;
      }
    }

    // A swooping diver that hits a ship is destroyed, and it costs that ship too.
    if (gloop.state === "swooping") {
      for (const p of livingPlayers()) {
        if (!gloop.dead && p.safeTime <= 0 && touching(gloop, p)) {
          damageGloop(gloop, gloop.health, p, false);
          hitPlayer(p);
        }
      }
    }
  }

  // Enemy shots against the ships. Skip a ship just after it's hit, so one
  // unlucky moment can't take several lives at once.
  for (const shot of enemyShots) {
    for (const p of livingPlayers()) {
      if (!shot.dead && p.safeTime <= 0 && touching(shot, p)) {
        shot.dead = true;
        hitPlayer(p);
      }
    }
  }
}

// Does this shot hit this target? If so, use up one of the shot's hits.
function shotLands(shot, target) {
  if (shot.dead || target.dead || shot.alreadyHit.has(target)) return false;
  if (!touching(shot, target)) return false;

  shot.alreadyHit.add(target);
  if (!shot.counted && shot.owner) {
    shot.counted = true;
    shot.owner.stats.hitShots += 1;
  }
  shot.hitsLeft -= 1;
  if (shot.hitsLeft <= 0) shot.dead = true;
  return true;
}

// "byPlayer" is whoever popped it: they get the points, and their Lucky Drops count.
function damageGloop(gloop, amount, byPlayer, canDropCapsule) {
  if (gloop.dead) return;
  gloop.health -= amount;
  gloop.flash = 0.08;

  if (gloop.health > 0) {
    playSound(520, 0.06, "square"); // a clank: it was armored and survived
    return;
  }

  gloop.dead = true;
  if (byPlayer) byPlayer.stats.pops += 1;
  const points = (ROW_POINTS[Math.min(gloop.row, 3)] + GLOOP_TYPES[gloop.type].bonusPoints) * comboMultiplier();
  addScore(points, byPlayer);
  floatText(gloop.x + gloop.width / 2, gloop.y, "+" + points, comboMultiplier() > 1 ? "#ffd84d" : "#ffffff");
  bumpCombo();
  makeSparks(gloop, gloopColor(gloop), 14);
  playSound(220 + Math.min(gloop.row, 3) * 60, 0.12, "triangle");
  const dropChance = byPlayer ? byPlayer.dropChance : POWER_UP_CHANCE;
  if (canDropCapsule && capsules.length < MAX_CAPSULES_ON_SCREEN && Math.random() < dropChance) dropCapsule(gloop);
}

function damageBoss(boss, amount, byPlayer) {
  if (boss.dead) return;
  bossHealthLeft -= Math.min(amount, boss.health); // for the health bar
  boss.health -= amount;
  boss.flash = 0.08;
  if (boss.health <= 0) killBoss(boss, byPlayer);
}

function killBoss(boss, byPlayer) {
  boss.dead = true;
  makeSparks(boss, "#ffffff", 60);
  playSound(180, 0.4, "sawtooth");

  if (boss.kind === "splitter") {
    addScore(boss.size * 60 * comboMultiplier(), byPlayer);
    if (boss.size > 1) {
      splitBoss(boss);
      return; // the fight isn't over yet
    }
    if (bosses.some((other) => !other.dead)) return; // pieces still remain
  } else {
    addScore((boss.kind === "watcher" ? 1000 : 500) * comboMultiplier(), byPlayer);
  }

  // The last piece of the boss is gone: a guaranteed reward!
  bossesBeaten += 1;
  shake(12, 0.5);
  hitStop = 0.12;
  bossHealthLeft = 0;
  dropCapsule(boss);
}

// Replace a Splitter piece with two smaller, faster pieces flying apart.
function splitBoss(parent) {
  const newSize = parent.size - 1;
  const width = newSize === 2 ? 90 : 56;
  const height = newSize === 2 ? 62 : 40;
  const health = Math.round(SPLITTER_HEALTH[newSize] * parent.toughness);

  for (const side of [-1, 1]) {
    const piece = makeBoss("splitter", parent.x + parent.width / 2 - width / 2,
      parent.y, width, height, health, "drift");
    piece.size = newSize;
    piece.toughness = parent.toughness;
    piece.speedX = side * (newSize === 2 ? 120 : 170);
    piece.speedY = newSize === 2 ? 60 : 85;
    piece.shotTimer = 0.5 + Math.random();
    bosses.push(piece);
  }
}

function damageRock(rock, amount) {
  rock.health -= amount;
  // Shrink around the rock's center so it visibly wears away: it loses 44% of its size over its whole health.
  const share = (0.44 * amount) / rock.maxHealth;
  rock.x += rock.fullWidth * share / 2;
  rock.width -= rock.fullWidth * share;
  rock.y += rock.fullHeight * share / 2;
  rock.height -= rock.fullHeight * share;
  if (rock.health <= 0) rock.dead = true;
}

function hitPlayer(p) {
  // A Bubble Shield takes the hit instead of the ship, then pops.
  if (p.shields > 0) {
    p.shields -= 1;
    p.safeTime = 1;
    shake(3, 0.15);
    makeSparks(p, POWER_UPS.shield.color, 14);
    playSound(520, 0.2, "triangle");
    return;
  }

  p.lives -= 1;
  p.stats.shipsLost += 1;
  p.safeTime = 2;
  breakCombo(); // a hit anywhere on the team ends the chain
  shake(7, 0.3);
  hitStop = 0.07;
  makeSparks(p, "#ffffff", 14);
  playSound(120, 0.35, "sawtooth");
  if (isOut(p) && together) showPlayerBanner(p, "Out! You'll be back next wave.", 3);

  // The game ends when every ship is out.
  if (players.every(isOut)) endGame();
}

function endGame() {
  if (screen === "gameOver") return;
  screen = "gameOver";
  screenTimer = 1; // a moment's wait, so a held fire key can't restart instantly
  saveHighScore();
  playSound(90, 0.6, "sawtooth");
  if (net.role !== "client") finishRun();
}

// We mark things "dead" during the loops above, then clear them out here all
// at once. Removing items from a list while looping over it causes bugs.
function removeDeadThings() {
  gloops = gloops.filter((gloop) => !gloop.dead);
  bosses = bosses.filter((boss) => !boss.dead);
  playerShots = playerShots.filter((shot) => !shot.dead);
  enemyShots = enemyShots.filter((shot) => !shot.dead);
  rocks = rocks.filter((rock) => !rock.dead);
  capsules = capsules.filter((capsule) => !capsule.dead);
}

// ---------------------------------------------------------------------------
// 11. POWER-UPS AND UPGRADES
// ---------------------------------------------------------------------------

// Leave behind a random capsule. Each type goes in the bag "weight" times, so
// types with a bigger weight get picked more often.
function dropCapsule(source) {
  const bag = [];
  for (const type of Object.keys(POWER_UPS)) {
    for (let i = 0; i < POWER_UPS[type].weight; i++) bag.push(type);
  }
  capsules.push({
    x: source.x + (source.width - CAPSULE_SIZE) / 2,
    y: source.y + source.height / 2,
    width: CAPSULE_SIZE,
    height: CAPSULE_SIZE,
    type: randomFrom(bag),
  });
}

function catchPowerUp(p, type) {
  p.stats.items += 1;
  if (type === "rapid") strengthen(p, p.rapid, "Rapid Fire");
  if (type === "double") {
    strengthen(p, p.double, "");
    showPlayerBanner(p, SHOT_NAMES[p.double.tier] + "!", 1.5);
  }
  if (type === "pierce") strengthen(p, p.pierce, "Piercing Shot");
  if (type === "shield") {
    p.shields = Math.min(p.shields + 1, MAX_SHIELDS);
    showPlayerBanner(p, "Bubble Shield!", 1.5);
  }
  if (type === "bomb") {
    p.bombs = Math.min(p.bombs + 1, MAX_BOMBS);
    showPlayerBanner(p, "Star Bomb! Press B to use it.", 2);
  }
  playSound(990, 0.2, "triangle", p.id);
}

// Catching a power-up you already have BUILDS it: the tier goes up by one and the time left is added
// to, never reset. Later levels also start you on a higher tier: 1 on levels 1-3, 2 on levels 4-6,
// and 3 from level 7.
function strengthen(p, effect, name) {
  const levelTier = 1 + Math.floor((level - 1) / 3);
  const nextTier = effect.tier > 0 ? effect.tier + 1 : 1;
  effect.tier = Math.min(Math.max(nextTier, levelTier), 3);
  effect.time = Math.min(Math.max(effect.time, 0) + POWER_UP_SECONDS + p.extraPowerUpSeconds,
    POWER_UP_MAX_SECONDS + p.extraPowerUpSeconds);
  if (name) showPlayerBanner(p, name + " " + TIER_NUMERALS[effect.tier] + "!", 1.5);
}

function useStarBomb(p) {
  if (p.bombs <= 0) return;
  p.bombs -= 1;
  p.stats.bombsUsed += 1;
  shake(10, 0.4);
  flashTime = 0.25;
  enemyShots = [];
  for (const gloop of gloops) damageGloop(gloop, 3, p, false);
  for (const boss of [...bosses]) damageBoss(boss, 12, p); // [...] copies the list
  playSound(70, 0.7, "sawtooth");
}

// Every player gets their own three cards to pick from.
function openUpgradeChoice() {
  for (const p of players) {
    const available = [];
    UPGRADES.forEach((upgrade, index) => { if (upgrade.canTake(p)) available.push(index); });
    const shuffled = available.sort(() => Math.random() - 0.5);
    p.choices = shuffled.slice(0, 3); // the first three of the shuffled list

    // If absolutely everything is maxed out, offer points instead.
    if (p.choices.length === 0) p.choices = [BONUS_CHOICE];

    p.selected = Math.floor(p.choices.length / 2); // start in the middle
    p.picked = false;
  }
  screen = "choosing";
  screenTimer = 0.5; // so someone still mashing fire can't pick by accident
  choosingTimer = CHOOSING_SECONDS;
}

function upgradeFor(choice) {
  if (choice === BONUS_CHOICE) {
    return { name: "Bonus Points", description: BONUS_POINTS + " points", apply: (p) => addScore(BONUS_POINTS, p) };
  }
  return UPGRADES[choice];
}

function chooseUpgrade(p, index, timeUp) {
  if ((screenTimer > 0 && !timeUp) || p.picked || p.choices[index] === undefined) return;
  upgradeFor(p.choices[index]).apply(p);
  p.picked = true;
  playSound(780, 0.25, "triangle", p.id);

  // When everyone has picked, on to the next level.
  if (players.every((other) => other.picked)) {
    level += 1;
    startWave();
  }
}

// ---------------------------------------------------------------------------
// 12. DRAW: paint the current state. Later drawings cover earlier ones, like
//     layers of paint, so the background goes first and the text goes last.
// ---------------------------------------------------------------------------
// The background fade is built once per theme and reused, not rebuilt every frame.
let backgroundCache = { theme: null, fill: "#070920" };
function backgroundFor(theme) {
  if (backgroundCache.theme !== theme) {
    const fade = ctx.createLinearGradient(0, 0, 0, HEIGHT);
    fade.addColorStop(0, theme.top);
    fade.addColorStop(1, theme.bottom);
    backgroundCache = { theme: theme, fill: fade };
  }
  return backgroundCache.fill;
}

function draw() {
  const theme = themeFor(screen === "title" || screen === "connecting" ? 1 : level);
  ctx.fillStyle = backgroundFor(theme);
  ctx.fillRect(0, 0, WIDTH, HEIGHT);

  // Screen shake: slide everything a little, less and less as the shake dies away.
  ctx.save();
  if (shakeTime > 0 && shakeOn) {
    const strength = shakeAmount * (shakeTime / shakeTotal);
    ctx.translate((Math.random() - 0.5) * 2 * strength, (Math.random() - 0.5) * 2 * strength);
  }

  drawStars(theme);
  if (screen !== "title" && screen !== "connecting") {
    rocks.forEach(drawRock);
    bosses.forEach(drawBoss);
    gloops.forEach(drawGloop);
    capsules.forEach(drawCapsule);
    drawShots();
    players.forEach(drawPlayer);
    drawHud();
    drawBanner();
  }
  drawSparks();
  drawFloaters();
  ctx.restore();

  if (flashTime > 0) {
    ctx.fillStyle = "rgba(255, 255, 255, " + (flashTime / 0.25) * 0.7 + ")";
    ctx.fillRect(0, 0, WIDTH, HEIGHT);
  }

  if (screen === "choosing") drawUpgradeChoice();
  drawScreenMessage();
}

function drawStars(theme) {
  for (const star of stars) {
    ctx.fillStyle = star.near ? theme.starNear : theme.starFar;
    ctx.fillRect(star.x, star.y, star.size, star.size);
  }
}

function fillEllipse(middleX, middleY, radiusX, radiusY) {
  ctx.beginPath();
  ctx.ellipse(middleX, middleY, Math.max(radiusX, 1), Math.max(radiusY, 1), 0, 0, Math.PI * 2);
  ctx.fill();
}

function gloopColor(gloop) {
  if (gloop.type === "armored") return "#a9bbcf";
  if (gloop.type === "diver") return "#ff5d73";
  if (gloop.type === "bomber") return "#a66bff";
  return ROW_COLORS[gloop.row % ROW_COLORS.length];
}

function drawGloop(gloop) {
  const middleX = gloop.x + gloop.width / 2;
  const middleY = gloop.y + gloop.height / 2;
  const wobble = Math.sin(clock * 5 + gloop.column + gloop.row) * 2; // -2 to 2
  const color = gloop.flash > 0 ? "#ffffff" : gloopColor(gloop);

  if (gloop.type === "diver") {
    ctx.fillStyle = color; // little wings
    ctx.beginPath();
    ctx.moveTo(gloop.x - 8, middleY - 8);
    ctx.lineTo(middleX, middleY + 4);
    ctx.lineTo(gloop.x + gloop.width + 8, middleY - 8);
    ctx.closePath();
    ctx.fill();
  }

  // Squishy body: it gets wider as it gets shorter.
  ctx.fillStyle = color;
  fillEllipse(middleX, middleY, gloop.width / 2 + wobble, gloop.height / 2 - wobble);

  if (gloop.type === "bomber") {
    ctx.fillStyle = "#ffd84d"; // a lit fuse on top
    fillEllipse(middleX, gloop.y - 2, 4, 4);
  }
  if (gloop.type === "armored") {
    ctx.strokeStyle = "#51627a";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(gloop.x + 8, gloop.y + 6);
    ctx.lineTo(gloop.x + gloop.width - 8, gloop.y + 6);
    if (gloop.health === 1) { // cracked: only one more hit needed
      ctx.moveTo(middleX + 8, middleY + 12);
      ctx.lineTo(middleX + 3, middleY + 6);
      ctx.lineTo(middleX + 9, middleY + 2);
    }
    ctx.stroke();
  }

  drawEye(middleX - 9, middleY - 3, 6, middleX);
  drawEye(middleX + 9, middleY - 3, 6, middleX);
}

// The eyes follow YOUR ship: on each device, the gloops watch that device's player.
function drawEye(eyeX, eyeY, radius, ownerMiddleX) {
  const watched = isOut(me()) ? livingPlayers()[0] || me() : me();
  const lookX = clamp((watched.x + watched.width / 2 - ownerMiddleX) / 150, -1, 1) * radius * 0.4;
  ctx.fillStyle = "#ffffff";
  fillEllipse(eyeX, eyeY, radius, radius);
  ctx.fillStyle = "#1b1b35";
  fillEllipse(eyeX + lookX, eyeY + radius * 0.3, radius / 2, radius / 2);
}

function drawBoss(boss) {
  const middleX = boss.x + boss.width / 2;
  const middleY = boss.y + boss.height / 2;
  const wobble = Math.sin(clock * 4) * 4;
  const flashing = boss.flash > 0;

  if (boss.kind === "bigGloop") {
    // A pulsing glow warns that a fan of shots is coming.
    if (boss.state === "windup" || boss.state === "fan") {
      ctx.fillStyle = "rgba(255, 216, 77, 0.35)";
      fillEllipse(middleX, middleY, boss.width / 2 + 16, boss.height / 2 + 16);
    }
    ctx.fillStyle = flashing ? "#ffffff" : isAngry(boss) ? "#c8e65a" : "#7ee081";
    fillEllipse(middleX, middleY, boss.width / 2 + wobble, boss.height / 2 - wobble);
    drawEye(middleX - 30, middleY - 14, 16, middleX);
    drawEye(middleX + 30, middleY - 14, 16, middleX);
    ctx.strokeStyle = "#1b1b35"; // a wide mouth
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(middleX, middleY + 10, 26, 0.2, Math.PI - 0.2);
    ctx.stroke();
  }

  if (boss.kind === "splitter") {
    ctx.fillStyle = flashing ? "#ffffff" : "#ffb454";
    fillEllipse(middleX, middleY, boss.width / 2 + wobble / 2, boss.height / 2 - wobble / 2);
    ctx.strokeStyle = "#a35a14"; // a zigzag line showing where it will split
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(middleX, boss.y + 3);
    ctx.lineTo(middleX - 6, boss.y + boss.height * 0.35);
    ctx.lineTo(middleX + 6, boss.y + boss.height * 0.65);
    ctx.lineTo(middleX, boss.y + boss.height - 3);
    ctx.stroke();
    const eyeSize = boss.width * 0.1;
    drawEye(middleX - boss.width * 0.22, middleY - 4, eyeSize, middleX);
    drawEye(middleX + boss.width * 0.22, middleY - 4, eyeSize, middleX);
  }

  if (boss.kind === "watcher") {
    drawWatcherBeam(boss);
    ctx.fillStyle = flashing ? "#ffffff" : "#6b4bd1";
    fillEllipse(middleX, middleY, boss.width / 2 + wobble / 2, boss.height / 2 - wobble / 2);

    // One huge eye. It turns red as a warning before the beam.
    const warning = boss.state === "warn" || boss.state === "beam";
    ctx.fillStyle = warning ? "#ff5d5d" : "#ffffff";
    fillEllipse(middleX, middleY, 28, 28);
    const target = watcherTarget(boss);
    const lookX = clamp((target.x + target.width / 2 - middleX) / 40, -12, 12);
    ctx.fillStyle = "#1b1b35";
    fillEllipse(middleX + lookX, middleY + 10, 11, 11);
  }
}

function drawWatcherBeam(boss) {
  const beam = beamArea(boss);
  if (boss.state === "warn") {
    // See-through, and pulsing, so it reads as "get out of here" and not as harm.
    ctx.fillStyle = "rgba(255, 93, 93, " + (0.15 + Math.abs(Math.sin(clock * 14)) * 0.2) + ")";
    ctx.fillRect(beam.x, beam.y, beam.width, beam.height);
  }
  if (boss.state === "beam") {
    ctx.fillStyle = "#ffb3c1";
    ctx.fillRect(beam.x, beam.y, beam.width, beam.height);
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(beam.x + 25, beam.y, beam.width - 50, beam.height);
  }
}

function drawRock(rock) {
  ctx.fillStyle = themeFor(level).rock;
  fillEllipse(rock.x + rock.width / 2, rock.y + rock.height / 2, rock.width / 2, rock.height / 2);
}

function drawShots() {
  for (const shot of playerShots) {
    // With a team, each player's shots are tinted their own colour.
    ctx.fillStyle = shot.piercing ? POWER_UPS.pierce.color
      : together && shot.owner ? shot.owner.color : "#fff27a";
    ctx.fillRect(shot.x, shot.y, shot.width, shot.height);
  }

  for (const shot of enemyShots) {
    const middleX = shot.x + shot.width / 2;
    const middleY = shot.y + shot.height / 2;
    ctx.fillStyle = shot.isBomb ? "#d18cff" : "#b6ff5c";
    fillEllipse(middleX, middleY, shot.width / 2, shot.height / 2);
    if (shot.isBomb) {
      ctx.fillStyle = "#3a1f66";
      fillEllipse(middleX, middleY, shot.width / 4, shot.height / 4);
    }
  }
}

function drawCapsule(capsule) {
  const powerUp = POWER_UPS[capsule.type];
  const middleX = capsule.x + capsule.width / 2;
  const middleY = capsule.y + capsule.height / 2;

  // A dark disc with a glowing ring in the item's colour, so it stands out against the gloops.
  const pulse = 1 + Math.sin(clock * 6) * 0.06;
  ctx.fillStyle = powerUp.color + "44"; // "44" makes the colour see-through
  fillEllipse(middleX, middleY, capsule.width / 2 * 1.25 * pulse, capsule.height / 2 * 1.25 * pulse);
  ctx.fillStyle = "#1b1b35";
  fillEllipse(middleX, middleY, capsule.width / 2, capsule.height / 2);
  ctx.strokeStyle = powerUp.color;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(middleX, middleY, capsule.width / 2 - 1, 0, Math.PI * 2);
  ctx.stroke();
  drawPowerUpIcon(capsule.type, middleX, middleY, 12);
}

// The picture for each power-up. "r" is the icon's radius in pixels, so it works at any size.
function drawPowerUpIcon(type, x, y, r) {
  const powerUp = POWER_UPS[type];
  ctx.fillStyle = powerUp.color;
  ctx.strokeStyle = powerUp.color;
  ctx.lineWidth = Math.max(1.5, r / 5);
  ctx.beginPath();
  if (powerUp.icon === "bolt") {              // lightning bolt = Rapid Fire
    ctx.moveTo(x + r * 0.2, y - r);
    ctx.lineTo(x - r * 0.6, y + r * 0.1);
    ctx.lineTo(x - r * 0.05, y + r * 0.1);
    ctx.lineTo(x - r * 0.3, y + r);
    ctx.lineTo(x + r * 0.65, y - r * 0.2);
    ctx.lineTo(x + r * 0.1, y - r * 0.2);
    ctx.closePath();
    ctx.fill();
  } else if (powerUp.icon === "bullets") {    // two bullets side by side = Double Shot
    for (const side of [-1, 1]) {
      const bx = x + side * r * 0.45;
      ctx.moveTo(bx - r * 0.28, y + r * 0.9);
      ctx.lineTo(bx - r * 0.28, y - r * 0.3);
      ctx.lineTo(bx, y - r);
      ctx.lineTo(bx + r * 0.28, y - r * 0.3);
      ctx.lineTo(bx + r * 0.28, y + r * 0.9);
      ctx.closePath();
    }
    ctx.fill();
  } else if (powerUp.icon === "arrow") {      // arrow flying through a ring = Piercing Shot
    ctx.moveTo(x, y - r);
    ctx.lineTo(x - r * 0.55, y - r * 0.2);
    ctx.lineTo(x - r * 0.18, y - r * 0.2);
    ctx.lineTo(x - r * 0.18, y + r);
    ctx.lineTo(x + r * 0.18, y + r);
    ctx.lineTo(x + r * 0.18, y - r * 0.2);
    ctx.lineTo(x + r * 0.55, y - r * 0.2);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(x, y + r * 0.35, r * 0.8, r * 0.28, 0, 0, Math.PI * 2);
    ctx.stroke();
  } else if (powerUp.icon === "bubble") {     // a bubble = Bubble Shield
    ctx.arc(x, y, r * 0.85, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = powerUp.color + "55";
    ctx.fill();
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.arc(x - r * 0.35, y - r * 0.35, r * 0.2, 0, Math.PI * 2);
    ctx.fill();
  } else {                                    // a star = Star Bomb
    for (let i = 0; i < 10; i++) {
      const radius = i % 2 === 0 ? r : r * 0.45;
      const angle = -Math.PI / 2 + (i * Math.PI) / 5;
      ctx.lineTo(x + Math.cos(angle) * radius, y + Math.sin(angle) * radius);
    }
    ctx.closePath();
    ctx.fill();
  }
}

function drawPlayer(p) {
  if (isOut(p)) return;

  // Blink after being hit, to show that the ship is safe for a moment.
  const blinkedOff = p.safeTime > 0 && Math.floor(clock * 10) % 2 === 0;
  if (!blinkedOff) drawShip(p.x, p.y, p.width, p.height, p.color);

  // The bubble gets thicker with each shield you hold.
  if (p.shields > 0) {
    ctx.strokeStyle = POWER_UPS.shield.color;
    ctx.lineWidth = p.shields * 2;
    ctx.beginPath();
    ctx.arc(p.x + p.width / 2, p.y + p.height / 2, 31, 0, Math.PI * 2);
    ctx.stroke();
  }

  // With a team, a name tag above each ship ("You" for your own).
  if (together) {
    ctx.fillStyle = p.color;
    ctx.font = "bold 12px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(p === me() ? "You" : p.name, p.x + p.width / 2, p.y - 10);
  }
}

function drawShip(x, y, width, height, color) {
  ctx.fillStyle = color || SOLO_SHIP_COLOR;
  ctx.beginPath();
  ctx.moveTo(x + width / 2, y);           // nose
  ctx.lineTo(x + width, y + height);      // right wing
  ctx.lineTo(x + width / 2, y + height * 0.75); // notch in the tail
  ctx.lineTo(x, y + height);              // left wing
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = color && color !== SOLO_SHIP_COLOR ? "#1b1b35" : "#69c9ff"; // cockpit window
  fillEllipse(x + width / 2, y + height * 0.5, width * 0.1, width * 0.1);
}

function drawSparks() {
  for (const spark of sparks) {
    ctx.fillStyle = spark.color;
    ctx.globalAlpha = Math.max(spark.life / 0.5, 0); // fade out as life runs down
    ctx.fillRect(spark.x, spark.y, 4, 4);
  }
  ctx.globalAlpha = 1;
}

function drawHud() {
  const mine = me();
  ctx.fillStyle = "#eef0ff";
  ctx.font = "20px system-ui, sans-serif";
  ctx.textAlign = "left";
  ctx.fillText((together ? "Team " : "Score ") + score, 20, 32);
  ctx.textAlign = "center";
  ctx.fillText("Level " + level + "  ·  " + themeFor(level).name + "  ·  Best " + highScore, WIDTH / 2, 32);
  for (let i = 0; i < mine.lives; i++) drawShip(WIDTH - 40 - i * 34, 14, 26, 20, mine.color);
  if (!GameKit.sound.on) {
    ctx.textAlign = "left";
    ctx.font = "14px system-ui, sans-serif";
    ctx.fillText("Sound off", 20, together ? 72 : 52);
  }
  if (together) drawTeam();
  drawCombo();
  drawBossHealthBar();
  drawActivePowerUps();
}

// The combo meter, top right under the lives: the multiplier and a bar that drains as time runs out.
function drawCombo() {
  if (combo.count <= 0) return;
  const mult = comboMultiplier();
  const right = WIDTH - 20;
  ctx.textAlign = "right";
  ctx.fillStyle = mult >= 5 ? "#ff7ab8" : mult >= 3 ? "#ffb454" : "#ffd84d";
  ctx.font = "bold 28px system-ui, sans-serif";
  ctx.fillText("×" + mult, right, 66);
  ctx.fillStyle = "#c7cdf5";
  ctx.font = "13px system-ui, sans-serif";
  ctx.fillText("COMBO " + combo.count, right - 50, 64);
  ctx.fillStyle = "#2a2f5c";
  ctx.fillRect(right - 120, 72, 120, 6);
  ctx.fillStyle = "#ffd84d";
  ctx.fillRect(right - 120, 72, 120 * clamp(combo.timer / COMBO_SECONDS, 0, 1), 6);
}

// The "+score" pop-ups that float up from popped gloops.
function drawFloaters() {
  ctx.textAlign = "center";
  ctx.font = "bold 16px system-ui, sans-serif";
  for (const floater of floaters) {
    ctx.globalAlpha = clamp(floater.life / 0.5, 0, 1);
    ctx.fillStyle = floater.color;
    ctx.fillText(floater.text, floater.x, floater.y);
  }
  ctx.globalAlpha = 1;
}

// With a team: everyone's name, in their colour, with ships left.
function drawTeam() {
  ctx.font = "bold 13px system-ui, sans-serif";
  ctx.textAlign = "left";
  let x = 20;
  for (const p of players) {
    const text = p.name + (isOut(p) ? " out" : " ×" + p.lives);
    ctx.fillStyle = isOut(p) ? "#6a72a8" : p.color;
    drawShip(x, 41, 13, 10, ctx.fillStyle);
    ctx.fillStyle = isOut(p) ? "#6a72a8" : p.color;
    ctx.fillText(text, x + 17, 51);
    x += ctx.measureText(text).width + 32;
  }
}

function drawBossHealthBar() {
  if (!bossName || bossHealthLeft <= 0) return;
  const barWidth = 360;
  const barX = (WIDTH - barWidth) / 2;
  const barY = together ? 62 : 42; // lower with a team, under the names

  ctx.fillStyle = "#2a2f5c";
  ctx.fillRect(barX, barY, barWidth, 10);
  ctx.fillStyle = "#ff7ab8";
  ctx.fillRect(barX, barY, barWidth * (bossHealthLeft / bossHealthTotal), 10);

  ctx.fillStyle = "#eef0ff";
  ctx.font = "13px system-ui, sans-serif";
  ctx.textAlign = "right";
  ctx.fillText(bossName, barX - 10, barY + 10);
}

// A row along the bottom: a little picture and a name for each power-up that is on right now (yours).
function drawActivePowerUps() {
  const p = me();
  const active = [];
  if (p.rapid.tier > 0) {
    active.push(["rapid", "Rapid Fire " + TIER_NUMERALS[p.rapid.tier] + " " + Math.ceil(p.rapid.time) + "s"]);
  }
  if (p.double.tier > 0) {
    active.push(["double", SHOT_NAMES[p.double.tier] + " " + Math.ceil(p.double.time) + "s"]);
  }
  if (p.pierce.tier > 0) {
    active.push(["pierce", "Piercing " + TIER_NUMERALS[p.pierce.tier] + " " + Math.ceil(p.pierce.time) + "s"]);
  }
  if (p.shields > 0) active.push(["shield", "Shields " + p.shields]);
  if (p.bombs > 0) active.push(["bomb", "Star Bombs " + p.bombs + " (press B)"]);

  ctx.fillStyle = "#eef0ff";
  ctx.font = "14px system-ui, sans-serif";
  ctx.textAlign = "left";
  let x = 20;
  for (const [type, text] of active) {
    drawPowerUpIcon(type, x + 8, 590, 8);
    ctx.fillStyle = "#eef0ff";
    ctx.fillText(text, x + 22, 595);
    x += 22 + ctx.measureText(text).width + 22;
  }
}

function showBanner(text, seconds) {
  bannerText = text;
  bannerTime = seconds;
}

// A message for one player only. Playing alone, it's just a normal banner.
function showPlayerBanner(p, text, seconds) {
  if (!together) {
    showBanner(text, seconds);
    return;
  }
  p.banner = text;
  p.bannerTime = seconds;
}

function drawBanner() {
  if (screen !== "playing") return;
  ctx.font = "bold 22px system-ui, sans-serif";
  ctx.textAlign = "center";
  if (bannerTime > 0) {
    ctx.fillStyle = "#ffffff";
    ctx.fillText(bannerText, WIDTH / 2, 405);
  }
  const mine = me();
  if (together && mine.bannerTime > 0) {
    ctx.fillStyle = mine.color;
    ctx.fillText(mine.banner, WIDTH / 2, bannerTime > 0 ? 378 : 405);
  }
}

function drawUpgradeChoice() {
  const p = me();
  ctx.fillStyle = "rgba(7, 9, 32, 0.88)";
  ctx.fillRect(0, 0, WIDTH, HEIGHT);

  ctx.textAlign = "center";
  ctx.fillStyle = "#ffffff";
  ctx.font = "bold 38px system-ui, sans-serif";
  ctx.fillText("Choose your upgrade", WIDTH / 2, 170);

  const cardWidth = 230;
  const gap = 20;
  const count = p.choices.length;
  const firstX = (WIDTH - (count * cardWidth + (count - 1) * gap)) / 2;

  p.choices.forEach((choice, index) => {
    const upgrade = upgradeFor(choice);
    if (!upgrade) return;
    const x = firstX + index * (cardWidth + gap);
    const selected = index === p.selected;
    ctx.globalAlpha = p.picked && !selected ? 0.35 : 1;
    ctx.fillStyle = selected ? "#343c80" : "#1c2147";
    ctx.fillRect(x, 220, cardWidth, 130);
    if (selected) {
      ctx.strokeStyle = "#ffd84d";
      ctx.lineWidth = 3;
      ctx.strokeRect(x, 220, cardWidth, 130);
    }

    const middle = x + cardWidth / 2;
    ctx.fillStyle = "#aab0d8";
    ctx.font = "14px system-ui, sans-serif";
    ctx.fillText(p.picked && selected ? "Picked!" : "Press " + (index + 1), middle, 246);
    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 21px system-ui, sans-serif";
    ctx.fillText(upgrade.name, middle, 285);
    ctx.fillStyle = "#c7cdf5";
    ctx.font = "14px system-ui, sans-serif";
    ctx.fillText(upgrade.description, middle, 318);
  });
  ctx.globalAlpha = 1;

  ctx.fillStyle = "#c7cdf5";
  ctx.font = "16px system-ui, sans-serif";
  if (!p.picked) {
    ctx.fillText("← → to pick, then Space. Or press 1, 2 or 3.", WIDTH / 2, 395);
  }
  if (together) {
    const waiting = players.filter((other) => !other.picked).map((other) => other.name);
    if (p.picked && waiting.length > 0) ctx.fillText("Waiting for " + waiting.join(", ") + "...", WIDTH / 2, 395);
    ctx.fillStyle = "#6a72a8";
    ctx.fillText("Picked for you in " + Math.max(0, Math.ceil(choosingTimer)) + "s", WIDTH / 2, 425);
  }
}

function drawScreenMessage() {
  if (screen === "connecting") showMessage("GLOOP PATROL", "Joining the game...");
  if (screen === "title") {
    showMessage("GLOOP PATROL", together ? "Everyone here? Press Space to start!" : "Press Space to start");
    if (together) drawTitleTeam();
  }
  if (screen === "paused") {
    showMessage("Paused", together && pausedBy ? "Paused by " + pausedBy + " · press P to keep playing" : "Press P to keep playing");
  }
  if (screen === "waveClear") {
    const beatBoss = waveForLevel(level).boss;
    showMessage(beatBoss ? "Boss defeated!" : "Wave cleared!", "Get ready to choose an upgrade");
  }
  if (screen === "gameOver") drawGameOver();
}

// On the title screen with a team: who's here.
function drawTitleTeam() {
  ctx.font = "bold 20px system-ui, sans-serif";
  ctx.textAlign = "center";
  const spacing = WIDTH / (players.length + 1);
  players.forEach((p, index) => {
    const x = spacing * (index + 1);
    drawShip(x - 24, 400, 48, 32, p.color);
    ctx.fillStyle = p.color;
    ctx.fillText(p === me() ? p.name + " (you)" : p.name, x, 460);
  });
}

// ---------------------------------------------------------------------------
// 12b. THE GAME-OVER SCREEN: this run's numbers on the left, the Top Scores for the
//      same number of players on the right. The numbers come from "result" (section 15).
// ---------------------------------------------------------------------------
function formatTime(seconds) {
  const whole = Math.max(0, Math.round(seconds));
  return Math.floor(whole / 60) + ":" + String(whole % 60).padStart(2, "0");
}

function accuracyPercent(stats) {
  return stats.shots > 0 ? Math.min(100, Math.round((100 * stats.hitShots) / stats.shots)) : 0;
}

function drawGameOver() {
  // A dark panel over the playfield, so the numbers are easy to read.
  ctx.fillStyle = "rgba(7, 9, 32, 0.92)";
  ctx.fillRect(0, 0, WIDTH, HEIGHT);
  ctx.textAlign = "center";
  ctx.fillStyle = "#ffffff";
  ctx.font = "bold 52px system-ui, sans-serif";
  ctx.fillText("Game over", WIDTH / 2, 78);
  ctx.fillStyle = "#c7cdf5";
  ctx.font = "24px system-ui, sans-serif";
  ctx.fillText((together ? "Team score " : "Score ") + score + (together ? "  ·  " + players.length + " players" : ""), WIDTH / 2, 114);

  if (result) {
    drawRunStats(70, 150);
    drawTopScores(430, 150);
    if (together) drawTeamTable(418);
  }

  ctx.textAlign = "center";
  ctx.fillStyle = "#aab0d8";
  ctx.font = "18px system-ui, sans-serif";
  if (askingName) {
    ctx.fillText("Type your name, then press Enter", WIDTH / 2, HEIGHT - 28);
    return;
  }
  ctx.fillText(together ? "Space: play again" : "Press Space to play again", WIDTH / 2, HEIGHT - 50);
  if (together) {
    ctx.fillText(net.role === "host" ? "Q: back to the room" : "The host can take everyone back to the room", WIDTH / 2, HEIGHT - 24);
  }
}

// The left column: this run's numbers (the whole team's, added up).
function drawRunStats(x, y) {
  const s = result.stats;
  const rows = [
    ["Level reached", result.level],
    ["Time", formatTime(s.seconds)],
    ["Gloops popped", s.pops],
    ["Accuracy", accuracyPercent(s) + "%"],
    ["Bosses beaten", s.bosses],
    ["Items caught", s.items],
    ["Ships lost", s.shipsLost],
    ["Best combo", "×" + Math.max(s.bestCombo, 1)],
  ];
  ctx.textAlign = "left";
  ctx.fillStyle = "#8fd3ff";
  ctx.font = "bold 20px system-ui, sans-serif";
  ctx.fillText("This run", x, y);
  rows.forEach(([label, value], index) => {
    const rowY = y + 32 + index * 28;
    ctx.font = "18px system-ui, sans-serif";
    ctx.fillStyle = "#aab0d8";
    ctx.textAlign = "left";
    ctx.fillText(label, x, rowY);
    ctx.fillStyle = "#ffffff";
    ctx.textAlign = "right";
    ctx.fillText(String(value), x + 260, rowY);
  });
}

// What to call a Top Scores entry: a team shows everyone's names.
function entryLabel(entry) {
  const names = entry.players && entry.players.length > 1 ? entry.players.map((p) => p.name).join(", ") : entry.name;
  return names.length > 16 ? names.slice(0, 15) + "…" : names || "Player";
}

// The right column: the best 5 scores for this many players.
function drawTopScores(x, y) {
  ctx.textAlign = "left";
  ctx.fillStyle = "#ffd84d";
  ctx.font = "bold 20px system-ui, sans-serif";
  ctx.fillText("Top Scores · " + resultMode, x, y);
  if (askingName) {
    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 26px system-ui, sans-serif";
    ctx.fillText("A new Top Score!", x, y + 50);
    ctx.fillStyle = "#c7cdf5";
    ctx.font = "18px system-ui, sans-serif";
    ctx.fillText("Add your name to the list.", x, y + 80);
    return;
  }
  const list = GameKit.scores.top(GAME_ID, resultMode).slice(0, 5);
  if (list.length === 0) {
    ctx.fillStyle = "#aab0d8";
    ctx.font = "18px system-ui, sans-serif";
    ctx.fillText("No scores yet", x, y + 36);
  }
  list.forEach((entry, index) => {
    const rowY = y + 32 + index * 30;
    ctx.fillStyle = entry.id === savedEntryId ? "#ffd84d" : "#eef0ff";
    ctx.font = "18px system-ui, sans-serif";
    ctx.textAlign = "left";
    ctx.fillText((index + 1) + ".  " + entryLabel(entry), x, rowY);
    ctx.textAlign = "right";
    ctx.fillText(String(entry.score), x + 290, rowY);
  });
  if (savedEntryId === 0 && result && !together) {
    ctx.textAlign = "left";
    ctx.fillStyle = "#aab0d8";
    ctx.font = "16px system-ui, sans-serif";
    ctx.fillText("Not quite on the list this time.", x, y + 32 + Math.max(list.length, 1) * 30 + 10);
  }
}

// With a team: each player's own points, pops and accuracy, best first.
function drawTeamTable(y) {
  const ranked = [...result.players].sort((a, b) => b.score - a.score);
  ctx.font = "bold 16px system-ui, sans-serif";
  ctx.fillStyle = "#8fd3ff";
  ctx.textAlign = "left";
  ctx.fillText("Player", 130, y);
  ctx.textAlign = "right";
  ctx.fillText("Score", 400, y);
  ctx.fillText("Popped", 510, y);
  ctx.fillText("Accuracy", 620, y);
  ranked.forEach((p, index) => {
    const info = players.find((other) => other.name === p.name);
    ctx.fillStyle = info ? info.color : "#eef0ff";
    ctx.font = "bold 18px system-ui, sans-serif";
    ctx.textAlign = "left";
    ctx.fillText(p.name, 130, y + 28 + index * 26);
    ctx.textAlign = "right";
    ctx.fillText(String(p.score), 400, y + 28 + index * 26);
    ctx.fillText(String(p.stats.pops), 510, y + 28 + index * 26);
    ctx.fillText(accuracyPercent(p.stats) + "%", 620, y + 28 + index * 26);
  });
}

function showMessage(big, small) {
  ctx.textAlign = "center";
  ctx.fillStyle = "#ffffff";
  ctx.font = "bold 56px system-ui, sans-serif";
  ctx.fillText(big, WIDTH / 2, HEIGHT / 2 - 20);
  ctx.fillStyle = "#c7cdf5";
  ctx.font = "24px system-ui, sans-serif";
  ctx.fillText(small, WIDTH / 2, HEIGHT / 2 + 28);
}

// ---------------------------------------------------------------------------
// HELPERS: small tools used all over, for numbers, sparks, stars, sound & saving.
// ---------------------------------------------------------------------------
function clamp(value, smallest, largest) {
  return Math.min(Math.max(value, smallest), largest);
}

function randomFrom(list) {
  return list[Math.floor(Math.random() * list.length)];
}

// The combo: popping gloops in quick succession raises a score multiplier. The whole team shares one chain, and
// the bigger the team the more kills a step takes (a team pops faster), so it's equally hard to build at any size.
function comboMultiplier() {
  return clamp(1 + Math.floor(combo.count / (COMBO_KILLS_PER_STEP * Math.max(players.length, 1))), 1, MAX_COMBO);
}

function bumpCombo() {
  combo.count += 1;
  combo.timer = COMBO_SECONDS;
  bestCombo = Math.max(bestCombo, comboMultiplier());
}

function breakCombo() {
  combo.count = 0;
  combo.timer = 0;
}

// Screen shake and "+score" pop-ups are "juice": small touches that make hits feel good. The host passes
// them on to the other devices (as events), so everyone feels the same boom.
function shake(amount, seconds) {
  if (net.role === "host") net.events.push(["h", amount, seconds]);
  if (!shakeOn) return;
  shakeAmount = amount;
  shakeTime = seconds;
  shakeTotal = seconds;
}

function floatText(x, y, text, color) {
  if (net.role === "host") net.events.push(["f", Math.round(x), Math.round(y), text, color]);
  if (floaters.length >= MAX_FLOATERS) return;
  floaters.push({ x: x, y: y, text: text, color: color, life: 0.8 });
}

// Points go to the team score, and to the player who earned them.
function addScore(points, byPlayer) {
  score += points;
  if (byPlayer) byPlayer.score += points;
  highScore = Math.max(highScore, score);
}

function makeSparks(thing, color, count) {
  makeSparksAt(thing.x + thing.width / 2, thing.y + thing.height / 2, color, count);
  if (net.role === "host") net.events.push(["k", Math.round(thing.x + thing.width / 2), Math.round(thing.y + thing.height / 2), color, count]);
}

function makeSparksAt(x, y, color, count) {
  if (sparks.length > 250) return; // too many at once could slow the game down
  for (let i = 0; i < count; i++) {
    sparks.push({
      x: x,
      y: y,
      speedX: (Math.random() - 0.5) * 260,
      speedY: (Math.random() - 0.5) * 260,
      life: 0.5,
      color: color,
    });
  }
}

function makeStars() {
  const list = [];
  for (let i = 0; i < 90; i++) {
    const near = Math.random() < 0.3; // near stars look bigger and move faster
    list.push({
      x: Math.random() * WIDTH,
      y: Math.random() * HEIGHT,
      size: near ? 2 : 1,
      speed: near ? 28 : 12,
      near: near,
    });
  }
  return list;
}

// Sound and saving come from the shared game kit (shared/game-kit.js), so every game on
// the shelf makes sounds the same way and remembers the same sound on/off setting.

// "onlyFor" (optional): a player id. Shot and power-up sounds play only on that
// player's own device, so four people firing don't make a racket on every screen.
function playSound(pitch, seconds, waveShape, onlyFor) {
  if (net.role === "host") net.events.push(["s", pitch, seconds, waveShape, onlyFor || ""]);
  if (onlyFor && onlyFor !== me().id) return;
  playSoundHere(pitch, seconds, waveShape);
}

function playSoundHere(pitch, seconds, waveShape) {
  GameKit.sound.tone(pitch, seconds, waveShape);
}

function loadHighScore() {
  return Number(GameKit.save.load(HIGH_SCORE_KEY, 0)) || 0;
}

function saveHighScore() {
  if (net.role === "client") return; // the host keeps the team's best score
  GameKit.save.store(HIGH_SCORE_KEY, highScore);
}

// ---------------------------------------------------------------------------
// 12c. TOP SCORES: when a run ends, bundle up its numbers and hand them to GameKit, which keeps
//      them in this browser for the shelf's Top Scores page (records/index.html).
// ---------------------------------------------------------------------------
const nameBox = document.getElementById("name-entry");
const nameInput = document.getElementById("name-input");
const nameSave = document.getElementById("name-save");
if (nameSave && nameSave.addEventListener) nameSave.addEventListener("click", saveName);

// The run's numbers. "stats" adds up the whole team; "players" keeps each person's own.
function buildResult() {
  const total = { seconds: runSeconds, bosses: bossesBeaten, bestCombo: bestCombo, pops: 0, shots: 0, hitShots: 0, items: 0, shipsLost: 0, bombsUsed: 0 };
  for (const p of players) {
    for (const key of ["pops", "shots", "hitShots", "items", "shipsLost", "bombsUsed"]) total[key] += p.stats[key];
  }
  return {
    mode: clamp(players.length, 1, 4) + "P",
    score: score,
    level: level,
    stats: total,
    players: players.map((p) => ({ name: p.name, score: p.score, stats: Object.assign({}, p.stats) })),
  };
}

// Called on the device that runs the game (solo, or the host) when the game ends.
function finishRun() {
  result = GameKit.scores.clean(buildResult());
  resultMode = result.mode;
  savedEntryId = 0;
  if (together) {
    // A team's names are already known from the room, so nobody has to type. Every device keeps the record.
    result.name = players.map((p) => p.name).join(", ");
    savedEntryId = GameKit.scores.add(GAME_ID, result);
    GameLink.send({ t: "result", r: result }, "all");
  } else if (GameKit.scores.qualifies(GAME_ID, resultMode, result.score, result.level)) {
    askingName = true;
    showNameBox();
  } else {
    GameKit.scores.add(GAME_ID, result); // not on a list, but it still counts in the totals
  }
}

// A client device: the host sent the finished run. It is checked and cleaned before it's kept.
function receiveResult(raw) {
  if (net.role !== "client" || result) return; // (the snapshot that says "game over" arrives just after this)
  result = GameKit.scores.clean(raw);
  resultMode = result.mode;
  result.name = result.players.map((p) => p.name).join(", ");
  savedEntryId = GameKit.scores.add(GAME_ID, result);
}

function showNameBox() {
  if (!nameBox) return;
  nameBox.hidden = false;
  nameInput.value = GameKit.scores.lastName();
  nameInput.focus();
  nameInput.select();
}

function hideNameBox() {
  if (!nameBox) return;
  nameBox.hidden = true;
  if (nameInput.blur) nameInput.blur();
}

function saveName() {
  if (!askingName || !result) return;
  const name = GameKit.scores.cleanName(nameInput ? nameInput.value : "") || "Player";
  GameKit.scores.rememberName(name);
  result.name = name;
  savedEntryId = GameKit.scores.add(GAME_ID, result);
  askingName = false;
  hideNameBox();
  screenTimer = Math.max(screenTimer, 0.4); // a moment before Space can restart
}

// ---------------------------------------------------------------------------
// 13. PLAY TOGETHER: keeping several devices in step.
//
//    The HOST runs everything above, exactly like a one-player game, just with
//    more ships. 20 times a second it packs the whole game into a "snapshot"
//    (lists of plain numbers, to keep it small) and sends it to everyone.
//
//    Every other device is a CLIENT. It doesn't run the rules at all: it unpacks
//    each snapshot into the same lists draw() already uses, and sends back where
//    its own ship is and which buttons were pressed. Its own ship moves on its own
//    screen straight away, so steering never feels laggy.
// ---------------------------------------------------------------------------
const SNAPSHOTS_PER_SECOND = 20;
const INPUTS_PER_SECOND = 30;
const SCREENS = ["title", "playing", "paused", "waveClear", "choosing", "gameOver"];
const GLOOP_KINDS = Object.keys(GLOOP_TYPES);
const BOSS_KINDS = ["bigGloop", "splitter", "watcher"];
const BOSS_STATES = ["enter", "sweep", "windup", "fan", "drift", "track", "warn", "beam"];
const CAPSULE_KINDS = Object.keys(POWER_UPS);

// The list of people in the room changed (someone joined or left).
function setTeam(list) {
  if (!Array.isArray(list) || list.length === 0) return;
  const before = players;
  players = list.map((info, index) => {
    const existing = before.find((p) => p.id === info.id);
    if (existing) {
      existing.name = info.name;
      existing.color = info.color;
      return existing;
    }
    const p = makePlayer(info.id, info.name, info.color);
    p.x = (WIDTH / (list.length + 1)) * (index + 1) - p.width / 2;
    p.safeTime = 2;
    if (screen === "choosing") p.picked = true; // they'll choose next time
    return p;
  });
}

// Host: a message from one of the other devices.
function onMessageFromPlayer(fromId, data) {
  const p = players.find((other) => other.id === fromId);
  if (!p || !data || typeof data !== "object") return;
  if (data.t === "in") {
    const x = Number(data.x);
    if (Number.isFinite(x)) p.netX = clamp(x, 10, WIDTH - p.width - 10);
    p.netFire = data.f === 1;
  }
  if (data.t === "key" && SHARED_KEYS.includes(data.c)) handleKeyPress(data.c, p);
}

function round1(value) {
  return Math.round(value * 10) / 10;
}

function buildSnapshot() {
  const r = Math.round;
  return {
    t: "snap",
    s: screen, st: round1(screenTimer), lv: level, sc: score, hs: highScore, pb: pausedBy, ct: round1(choosingTimer),
    bn: bossName, bh: bossHealthLeft, bH: bossHealthTotal,
    ban: bannerTime > 0 ? [bannerText, round1(bannerTime)] : 0,
    fl: flashTime > 0 ? Math.round(flashTime * 100) / 100 : 0,
    cb: [combo.count, round1(combo.timer)],
    g: gloops.map((g) => [r(g.x), r(g.y), GLOOP_KINDS.indexOf(g.type), g.row, g.column, g.health, g.flash > 0 ? 1 : 0]),
    b: bosses.map((b) => [BOSS_KINDS.indexOf(b.kind), r(b.x), r(b.y), b.width, b.height,
      BOSS_STATES.indexOf(b.state), b.flash > 0 ? 1 : 0, b.health, b.maxHealth, b.targetId || ""]),
    ps: playerShots.slice(0, 200).map((s) => [r(s.x), r(s.y), r(s.speedX), players.indexOf(s.owner), s.piercing ? 1 : 0]),
    es: enemyShots.slice(0, 150).map((s) => [r(s.x), r(s.y), r(s.speedX), r(s.speedY), s.isBomb ? 1 : 0]),
    r: rocks.map((k) => [r(k.x), r(k.y), r(k.width), r(k.height)]),
    c: capsules.map((c) => [r(c.x), r(c.y), CAPSULE_KINDS.indexOf(c.type)]),
    p: players.map((p) => [p.id, r(p.x), p.lives, round1(p.safeTime), p.shields, p.bombs,
      p.rapid.tier, round1(p.rapid.time), p.double.tier, round1(p.double.time), p.pierce.tier, round1(p.pierce.time),
      p.score, p.speed, p.choices, p.selected, p.picked ? 1 : 0, p.bannerTime > 0 ? p.banner : "", round1(p.bannerTime)]),
    ev: net.events.splice(0), // sounds and sparks since the last snapshot
  };
}

// Client: turn a snapshot back into the lists that draw() uses.
function applySnapshot(s) {
  const num = (value) => (Number.isFinite(value) ? value : 0);
  const list = (value) => (Array.isArray(value) ? value : []);

  screen = SCREENS.includes(s.s) ? s.s : screen;
  if (screen !== "gameOver") result = null; // a new game: forget the last run's numbers
  screenTimer = num(s.st);
  level = num(s.lv);
  score = num(s.sc);
  highScore = num(s.hs);
  pausedBy = typeof s.pb === "string" ? s.pb : "";
  choosingTimer = num(s.ct);
  bossName = typeof s.bn === "string" ? s.bn : "";
  bossHealthLeft = num(s.bh);
  bossHealthTotal = num(s.bH) || 1;
  bannerText = Array.isArray(s.ban) ? String(s.ban[0]) : "";
  bannerTime = Array.isArray(s.ban) ? num(s.ban[1]) : 0;
  flashTime = num(s.fl);
  combo = { count: Array.isArray(s.cb) ? num(s.cb[0]) : 0, timer: Array.isArray(s.cb) ? num(s.cb[1]) : 0 };

  gloops = list(s.g).map((a) => ({
    x: num(a[0]), y: num(a[1]), width: GLOOP_WIDTH, height: GLOOP_HEIGHT,
    type: GLOOP_KINDS[a[2]] || "normal", row: num(a[3]), column: num(a[4]), health: num(a[5]), flash: a[6] ? 1 : 0,
  }));
  bosses = list(s.b).map((a) => ({
    kind: BOSS_KINDS[a[0]] || "bigGloop", x: num(a[1]), y: num(a[2]), width: num(a[3]), height: num(a[4]),
    state: BOSS_STATES[a[5]] || "drift", flash: a[6] ? 1 : 0, health: num(a[7]), maxHealth: num(a[8]) || 1,
    targetId: a[9],
  }));
  playerShots = list(s.ps).map((a) => ({
    x: num(a[0]), y: num(a[1]), width: 6, height: 16, speedX: num(a[2]), speedY: -PLAYER_SHOT_SPEED,
    owner: players[a[3]] || null, piercing: a[4] === 1,
  }));
  enemyShots = list(s.es).map((a) => {
    const isBomb = a[4] === 1;
    return { x: num(a[0]), y: num(a[1]), width: isBomb ? 22 : 10, height: isBomb ? 22 : 14,
      speedX: num(a[2]), speedY: num(a[3]), isBomb: isBomb };
  });
  rocks = list(s.r).map((a) => ({ x: num(a[0]), y: num(a[1]), width: num(a[2]), height: num(a[3]) }));
  capsules = list(s.c).map((a) => ({
    x: num(a[0]), y: num(a[1]), width: CAPSULE_SIZE, height: CAPSULE_SIZE, type: CAPSULE_KINDS[a[2]] || "rapid",
  }));

  for (const a of list(s.p)) {
    const p = players.find((other) => other.id === a[0]);
    if (!p) continue;
    const wasOut = isOut(p);
    p.lives = num(a[2]);
    // Our own ship stays where we steered it, unless it has just come back in.
    if (p !== me() || !net.gotSnapshot || wasOut || screen !== "playing") p.x = num(a[1]);
    p.safeTime = num(a[3]);
    p.shields = num(a[4]);
    p.bombs = num(a[5]);
    p.rapid = { tier: num(a[6]), time: num(a[7]) };
    p.double = { tier: num(a[8]), time: num(a[9]) };
    p.pierce = { tier: num(a[10]), time: num(a[11]) };
    p.score = num(a[12]);
    p.speed = num(a[13]) || PLAYER_SPEED;
    p.choices = list(a[14]).filter((c) => c === BONUS_CHOICE || (Number.isInteger(c) && UPGRADES[c]));
    p.selected = clamp(num(a[15]), 0, Math.max(0, p.choices.length - 1));
    p.picked = a[16] === 1;
    p.banner = typeof a[17] === "string" ? a[17] : "";
    p.bannerTime = num(a[18]);
  }

  // Replay the host's sounds and sparks here.
  for (const e of list(s.ev).slice(0, 80)) {
    if (e[0] === "s" && (!e[4] || e[4] === net.myId)) playSoundHere(num(e[1]), num(e[2]) || 0.1, String(e[3]));
    if (e[0] === "h") shake(clamp(num(e[1]), 0, 14), clamp(num(e[2]), 0, 1));
    if (e[0] === "f") floatText(num(e[1]), num(e[2]), String(e[3]).slice(0, 8), /^#[0-9a-f]{6}$/i.test(e[4]) ? e[4] : "#ffffff");
    if (e[0] === "k") makeSparksAt(num(e[1]), num(e[2]), String(e[3]), Math.min(num(e[4]), 40));
  }
  net.gotSnapshot = true;
}

// Client: between snapshots, keep things moving smoothly and steer our own ship.
function updateClient(dt) {
  clock += dt;
  flashTime -= dt;
  combo.timer -= dt;
  updateBackground(dt);
  if (screen !== "playing") return;

  for (const shot of [...playerShots, ...enemyShots]) {
    shot.x += shot.speedX * dt;
    shot.y += shot.speedY * dt;
  }
  for (const capsule of capsules) capsule.y += CAPSULE_FALL_SPEED * dt;

  const p = me();
  if (!isOut(p)) {
    if (keysDown.has("ArrowLeft")) p.x -= p.speed * dt;
    if (keysDown.has("ArrowRight")) p.x += p.speed * dt;
    p.x = clamp(p.x, 10, WIDTH - p.width - 10);
  }
  p.safeTime -= dt;
  p.bannerTime -= dt;
  bannerTime -= dt;

  net.sendTimer -= dt;
  if (net.sendTimer <= 0) {
    net.sendTimer = 1 / INPUTS_PER_SECOND;
    GameLink.send({ t: "in", x: Math.round(p.x), f: keysDown.has("Space") ? 1 : 0 });
  }
}

function startTogether() {
  GameLink.start({
    onInit(info) {
      net.myId = info.myId;
      setTeam(info.players); // the title screen waits until someone presses Space
    },
    onPlayers(list) {
      setTeam(list);
    },
    onMessage(fromId, data) {
      if (net.role === "host") onMessageFromPlayer(fromId, data);
      else if (data && data.t === "snap") applySnapshot(data);
      else if (data && data.t === "result") receiveResult(data.r);
    },
  });
}

// ---------------------------------------------------------------------------
// 14. THE GAME LOOP: the heartbeat. requestAnimationFrame asks the browser to
//     call us again just before it next refreshes the screen.
// ---------------------------------------------------------------------------
let lastFrameTime = performance.now();

function gameLoop(now) {
  // Cap dt so that returning from another tab doesn't make everything jump.
  const dt = Math.min((now - lastFrameTime) / 1000, 0.05);
  lastFrameTime = now;

  if (net.role === "client") {
    updateClient(dt);
  } else {
    update(dt);
    if (net.role === "host") {
      net.sendTimer -= dt;
      if (net.sendTimer <= 0) {
        net.sendTimer = 1 / SNAPSHOTS_PER_SECOND;
        GameLink.send(buildSnapshot(), "all");
      }
    }
  }
  draw();
  document.body.dataset.state = askingName ? "naming" : screen;   // lets the touch controls know which screen we're on
  requestAnimationFrame(gameLoop);
}

if (together) startTogether();
requestAnimationFrame(gameLoop);
