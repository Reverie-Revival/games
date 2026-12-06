// GLOOP PATROL
// Read this file from top to bottom. The big idea of almost every video game:
//
//   Many times per second, the "game loop" (section 13) does two things:
//     1. update() moves everything a tiny bit and applies the rules.
//     2. draw()   erases the screen and paints everything where it is now.
//
// Motion is an illusion, just like a flip book.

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

const POWER_UP_CHANCE = 0.15;    // 0.15 means 15% of popped gloops drop one
const POWER_UP_SECONDS = 8;      // how long a tier 1 timed power-up lasts
const CAPSULE_FALL_SPEED = 130;
const CAPSULE_SIZE = 28;
const MAX_SHIELDS = 3;
const MAX_BOMBS = 3;

const BIG_GLOOP_HEALTH = 70;
const WATCHER_HEALTH = 240;
const SPLITTER_HEALTH = [0, 9, 18, 30]; // for pieces of size 1, 2 and 3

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
const POWER_UPS = {
  rapid: { letter: "R", color: "#ffd84d", weight: 3 },
  double: { letter: "D", color: "#ff8f5c", weight: 3 },
  pierce: { letter: "P", color: "#d18cff", weight: 2 },
  shield: { letter: "S", color: "#69c9ff", weight: 2 },
  bomb: { letter: "B", color: "#ffffff", weight: 1 },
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

// The rewards offered after each level. canTake() hides maxed-out upgrades.
const UPGRADES = [
  {
    name: "Faster Ship",
    description: "Move side to side faster",
    canTake: () => player.speed < MAX_PLAYER_SPEED,
    apply: () => { player.speed += 40; },
  },
  {
    name: "Extra Life",
    description: "Add one more ship",
    canTake: () => lives < MAX_LIVES,
    apply: () => { lives += 1; },
  },
  {
    name: "Quicker Shots",
    description: "Less wait between shots",
    canTake: () => player.fireDelay > SMALLEST_FIRE_DELAY,
    apply: () => { player.fireDelay -= 0.02; },
  },
  {
    name: "Power Shots",
    description: "Each shot does more damage",
    canTake: () => player.shotDamage < 2,
    apply: () => { player.shotDamage += 1; },
  },
  {
    name: "Longer Power-ups",
    description: "Power-ups last 2s longer",
    canTake: () => player.extraPowerUpSeconds < 6,
    apply: () => { player.extraPowerUpSeconds += 2; },
  },
  {
    name: "Lucky Drops",
    description: "More capsules from gloops",
    canTake: () => player.dropChance < 0.3,
    apply: () => { player.dropChance += 0.05; },
  },
  {
    name: "Capsule Magnet",
    description: "Capsules drift toward you",
    canTake: () => player.magnetRange < 300,
    apply: () => { player.magnetRange += 150; },
  },
  {
    name: "Spare Star Bomb",
    description: "Add one Star Bomb",
    canTake: () => player.bombs < MAX_BOMBS,
    apply: () => { player.bombs += 1; },
  },
  {
    name: "Extra Bubble",
    description: "Add one Bubble Shield",
    canTake: () => player.shields < MAX_SHIELDS,
    apply: () => { player.shields += 1; },
  },
];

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
let screen = "title"; // "title", "playing", "paused", "waveClear", "choosing" or "gameOver"
let screenTimer = 0;  // a short wait on some screens, so key mashing can't skip them
let score = 0;
let level = 1;
let lives = STARTING_LIVES;
let highScore = loadHighScore();

const player = { x: 0, y: 540, width: 48, height: 32 }; // startGame() sets the rest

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

let upgradeChoices = [];
let selectedChoice = 0;
let bannerText = "";     // a short message shown during play
let bannerTime = 0;
let flashTime = 0;       // the white flash when a Star Bomb goes off
let clock = 0;           // total seconds passed, used for wobble animations

// ---------------------------------------------------------------------------
// 5. KEYBOARD: remember which keys are held down. update() checks this later.
// ---------------------------------------------------------------------------
const keysDown = new Set();
const GAME_KEYS = ["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "Space"];

window.addEventListener("keydown", (event) => {
  if (GAME_KEYS.includes(event.code)) event.preventDefault(); // stop page scroll
  keysDown.add(event.code);
  startSound(); // browsers only allow sound after the player presses something
  if (!event.repeat) handleKeyPress(event.code);
});

window.addEventListener("keyup", (event) => keysDown.delete(event.code));

// If the player clicks away from the window, pause so they don't lose a life.
window.addEventListener("blur", () => {
  keysDown.clear();
  if (screen === "playing") screen = "paused";
});

// Keys that do one thing per press, instead of acting for as long as held.
function handleKeyPress(code) {
  if (code === "KeyM") soundOn = !soundOn;

  if (screen === "choosing") {
    handleChoiceKey(code);
    return;
  }

  if (code === "KeyB" && screen === "playing") useStarBomb();

  if (code === "KeyP") {
    if (screen === "playing") screen = "paused";
    else if (screen === "paused") screen = "playing";
  }

  const startKey = code === "Space" || code === "Enter";
  if (startKey && screen === "title") startGame();
  if (startKey && screen === "paused") screen = "playing";
  if (startKey && screen === "gameOver" && screenTimer <= 0) startGame();
}

function handleChoiceKey(code) {
  const count = upgradeChoices.length;
  if (code === "ArrowLeft") selectedChoice = (selectedChoice + count - 1) % count;
  if (code === "ArrowRight") selectedChoice = (selectedChoice + 1) % count;
  if (code === "Digit1") chooseUpgrade(0);
  if (code === "Digit2") chooseUpgrade(1);
  if (code === "Digit3") chooseUpgrade(2);
  if (code === "Space" || code === "Enter") chooseUpgrade(selectedChoice);
}

// ---------------------------------------------------------------------------
// 6. SETTING UP A GAME AND A WAVE
// ---------------------------------------------------------------------------
function startGame() {
  score = 0;
  level = 1;
  lives = STARTING_LIVES;
  capsules = [];
  player.x = (WIDTH - player.width) / 2;
  player.speed = PLAYER_SPEED;
  player.fireDelay = PLAYER_FIRE_DELAY;
  player.shotDamage = 1;
  player.extraPowerUpSeconds = 0;
  player.dropChance = POWER_UP_CHANCE;
  player.magnetRange = 0;
  player.cooldown = 0;
  player.safeTime = 0;
  player.rapid = { tier: 0, time: 0 };  // tier 0 means the power-up is off
  player.double = { tier: 0, time: 0 };
  player.pierce = { tier: 0, time: 0 };
  player.shields = 0;
  player.bombs = 0;
  keysDown.delete("Space"); // the key that started the game shouldn't also fire
  startWave();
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
  enemyFireTimer = 1.5;
  diveTimer = 3;
  screen = "playing";

  const wave = waveForLevel(level);
  if (wave.intro) showBanner(wave.intro, 3);
  if (wave.boss) spawnBoss(wave.boss);
  else buildFormation(wave.rows);
  swarmStartCount = gloops.length;

  // Three space rocks to hide behind. Both sides' shots chip away at them.
  rocks = [130, 345, 560].map((x) => ({ x: x, y: 430, width: 110, height: 58, health: 8 }));
}

// Turn a wave's map of letters into actual gloops. Two loops inside each other
// visit every row and, within it, every letter.
function buildFormation(rows) {
  const startX = (WIDTH - (9 * COLUMN_GAP - 20)) / 2;
  const startY = 70 + Math.min(level - 1, 4) * 15; // later waves start lower

  for (let row = 0; row < rows.length; row++) {
    for (let column = 0; column < rows[row].length; column++) {
      const letter = rows[row][column];
      if (letter === ".") continue; // an empty space in the map

      const type = LETTER_TO_GLOOP[letter];
      const homeX = startX + column * COLUMN_GAP;
      const homeY = startY + row * ROW_GAP;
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
        health: GLOOP_TYPES[type].health + timesThroughLevels(),
        state: "formation", // "formation", "swooping" or "returning"
        flash: 0,
      });
    }
  }
}

// Each trip through the levels adds the boss's full health again.
function spawnBoss(kind) {
  const toughness = 1 + timesThroughLevels();

  if (kind === "bigGloop") {
    bossName = "Big Gloop";
    bosses.push(makeBoss(kind, 325, -110, 150, 100, BIG_GLOOP_HEALTH * toughness, "enter"));
    bossHealthTotal = BIG_GLOOP_HEALTH * toughness;
  }
  if (kind === "splitter") {
    bossName = "The Splitter";
    const big = makeBoss(kind, 335, 70, 130, 90, SPLITTER_HEALTH[3] * toughness, "drift");
    big.size = 3;
    big.toughness = toughness;
    big.speedX = 70;
    big.speedY = 40;
    bosses.push(big);
    // One big piece, two medium pieces and four small pieces, added together.
    bossHealthTotal = (SPLITTER_HEALTH[3] + 2 * SPLITTER_HEALTH[2] + 4 * SPLITTER_HEALTH[1]) * toughness;
  }
  if (kind === "watcher") {
    bossName = "The Watcher";
    bosses.push(makeBoss(kind, 340, -100, 120, 90, WATCHER_HEALTH * toughness, "enter"));
    bossHealthTotal = WATCHER_HEALTH * toughness;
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
  if (screen !== "playing") return;

  bannerTime -= dt;
  updatePlayer(dt);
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
}

function updatePlayer(dt) {
  if (keysDown.has("ArrowLeft")) player.x -= player.speed * dt;
  if (keysDown.has("ArrowRight")) player.x += player.speed * dt;
  player.x = clamp(player.x, 10, WIDTH - player.width - 10); // stay on screen

  // Each timer counts down. An effect is active while its timer is above zero.
  player.cooldown -= dt;
  player.safeTime -= dt;
  for (const effect of [player.rapid, player.double, player.pierce]) {
    effect.time -= dt;
    if (effect.time <= 0) effect.tier = 0; // ran out, so back to normal
  }

  if (keysDown.has("Space") && player.cooldown <= 0) {
    player.cooldown = player.fireDelay * RAPID_DELAY_MULTIPLIER[player.rapid.tier];
    fireShots();
    playSound(880, 0.08, "square");
  }
}

// One press can fire several shots. The Double Shot tier picks the pattern.
function fireShots() {
  const shipMiddle = player.x + player.width / 2;
  for (const shot of SHOT_PATTERNS[player.double.tier]) {
    playerShots.push({
      x: shipMiddle + shot.offset - 3,
      y: player.y - 14,
      width: 6,
      height: 16,
      speedX: shot.speedX,
      speedY: -PLAYER_SHOT_SPEED, // y gets smaller going up the screen
      damage: player.shotDamage,
      hitsLeft: PIERCE_HITS[player.pierce.tier],
      piercing: player.pierce.tier > 0,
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

    // The Capsule Magnet upgrade pulls nearby capsules sideways toward the ship.
    const toShip = player.x + player.width / 2 - (capsule.x + capsule.width / 2);
    if (Math.abs(toShip) < player.magnetRange) {
      capsule.x += Math.sign(toShip) * 200 * dt;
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

  // If the formation gets all the way down to the ship, the game is over.
  const reachedShip = gloops.some((gloop) =>
    gloop.state === "formation" && gloop.y + gloop.height >= player.y);
  if (reachedShip) endGame();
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
    diveTimer = Math.max(1.4, 3 - level * 0.1);
    const ready = gloops.filter((gloop) => gloop.type === "diver" && gloop.state === "formation");
    if (ready.length > 0) {
      const diver = randomFrom(ready);
      diver.state = "swooping";
      diver.targetX = player.x; // aim at where the ship is right now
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
  enemyFireTimer = Math.max(0.5, 1.4 - level * 0.08);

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
        boss.shotTimer = 0.9;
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
    boss.shotTimer = boss.size === 3 ? 1.2 : boss.size === 2 ? 1.8 : 2.4;
    addEnemyShot(boss.x + boss.width / 2, boss.y + boss.height, 0, 240);
  }
}

// THE WATCHER: enter -> track -> warn -> beam -> back to track
function updateWatcher(boss, dt) {
  const shipMiddle = player.x + player.width / 2;
  const middleX = boss.x + boss.width / 2;
  const bottom = boss.y + boss.height;

  switch (boss.state) {
    case "enter":
      boss.y += 90 * dt;
      if (boss.y >= 70) {
        boss.y = 70;
        setBossState(boss, "track", 2.5);
      }
      break;

    case "track": { // slide over the ship and fire aimed shots
      const speed = isAngry(boss) ? 180 : 130;
      boss.x += clamp(shipMiddle - middleX, -speed * dt, speed * dt);
      if (boss.shotTimer <= 0) {
        boss.shotTimer = 0.9;
        // Aiming: find the direction to the ship, then scale it to a set speed.
        const toShipX = shipMiddle - middleX;
        const toShipY = player.y - bottom;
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
      if (player.safeTime <= 0 && touching(beam, player)) hitPlayer();
      for (const rock of rocks) {
        if (touching(beam, rock)) rock.dead = true; // the beam melts rocks
      }
      if (boss.stateTimer <= 0) setBossState(boss, "track", 2.5);
      break;
    }
  }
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
      if (shotLands(shot, gloop)) damageGloop(gloop, shot.damage, true);
    }
    for (const boss of bosses) {
      if (shotLands(shot, boss)) damageBoss(boss, shot.damage);
    }
  }

  // Capsules are caught by flying into them. They fall straight through rocks.
  for (const capsule of capsules) {
    if (!capsule.dead && touching(capsule, player)) {
      capsule.dead = true;
      catchPowerUp(capsule.type);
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

    // A swooping diver that hits the ship is destroyed, and it costs you too.
    if (gloop.state === "swooping" && player.safeTime <= 0 && touching(gloop, player)) {
      damageGloop(gloop, gloop.health, false);
      hitPlayer();
    }
  }

  // Enemy shots against the player. Skip this just after being hit, so one
  // unlucky moment can't take several lives at once.
  for (const shot of enemyShots) {
    if (!shot.dead && player.safeTime <= 0 && touching(shot, player)) {
      shot.dead = true;
      hitPlayer();
    }
  }
}

// Does this shot hit this target? If so, use up one of the shot's hits.
function shotLands(shot, target) {
  if (shot.dead || target.dead || shot.alreadyHit.has(target)) return false;
  if (!touching(shot, target)) return false;

  shot.alreadyHit.add(target);
  shot.hitsLeft -= 1;
  if (shot.hitsLeft <= 0) shot.dead = true;
  return true;
}

function damageGloop(gloop, amount, canDropCapsule) {
  if (gloop.dead) return;
  gloop.health -= amount;
  gloop.flash = 0.08;

  if (gloop.health > 0) {
    playSound(520, 0.06, "square"); // a clank: it was armored and survived
    return;
  }

  gloop.dead = true;
  addScore(ROW_POINTS[Math.min(gloop.row, 3)] + GLOOP_TYPES[gloop.type].bonusPoints);
  makeSparks(gloop, gloopColor(gloop), 14);
  playSound(220 + Math.min(gloop.row, 3) * 60, 0.12, "triangle");
  if (canDropCapsule && Math.random() < player.dropChance) dropCapsule(gloop);
}

function damageBoss(boss, amount) {
  if (boss.dead) return;
  bossHealthLeft -= Math.min(amount, boss.health); // for the health bar
  boss.health -= amount;
  boss.flash = 0.08;
  if (boss.health <= 0) killBoss(boss);
}

function killBoss(boss) {
  boss.dead = true;
  makeSparks(boss, "#ffffff", 40);
  playSound(180, 0.4, "sawtooth");

  if (boss.kind === "splitter") {
    addScore(boss.size * 60);
    if (boss.size > 1) {
      splitBoss(boss);
      return; // the fight isn't over yet
    }
    if (bosses.some((other) => !other.dead)) return; // pieces still remain
  } else {
    addScore(boss.kind === "watcher" ? 1000 : 500);
  }

  // The last piece of the boss is gone: a guaranteed reward!
  bossHealthLeft = 0;
  dropCapsule(boss);
}

// Replace a Splitter piece with two smaller, faster pieces flying apart.
function splitBoss(parent) {
  const newSize = parent.size - 1;
  const width = newSize === 2 ? 90 : 56;
  const height = newSize === 2 ? 62 : 40;
  const health = SPLITTER_HEALTH[newSize] * parent.toughness;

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
  // Shrink around the rock's center so it visibly wears away.
  rock.x += 3 * amount;
  rock.width -= 6 * amount;
  rock.y += 1.5 * amount;
  rock.height -= 3 * amount;
  if (rock.health <= 0) rock.dead = true;
}

function hitPlayer() {
  // A Bubble Shield takes the hit instead of the ship, then pops.
  if (player.shields > 0) {
    player.shields -= 1;
    player.safeTime = 1;
    makeSparks(player, POWER_UPS.shield.color, 14);
    playSound(520, 0.2, "triangle");
    return;
  }

  lives -= 1;
  player.safeTime = 2;
  makeSparks(player, "#ffffff", 14);
  playSound(120, 0.35, "sawtooth");
  if (lives <= 0) endGame();
}

function endGame() {
  if (screen === "gameOver") return;
  screen = "gameOver";
  screenTimer = 1; // a moment's wait, so a held fire key can't restart instantly
  saveHighScore();
  playSound(90, 0.6, "sawtooth");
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

function catchPowerUp(type) {
  if (type === "rapid") strengthen(player.rapid, "Rapid Fire");
  if (type === "double") {
    strengthen(player.double, "");
    showBanner(SHOT_NAMES[player.double.tier] + "!", 1.5);
  }
  if (type === "pierce") strengthen(player.pierce, "Piercing Shot");
  if (type === "shield") {
    player.shields = Math.min(player.shields + 1, MAX_SHIELDS);
    showBanner("Bubble Shield!", 1.5);
  }
  if (type === "bomb") {
    player.bombs = Math.min(player.bombs + 1, MAX_BOMBS);
    showBanner("Star Bomb! Press B to use it.", 2);
  }
  playSound(990, 0.2, "triangle");
}

// Catching a power-up you already have raises its tier. Later levels also start
// you on a higher tier: 1 on levels 1-3, 2 on levels 4-6, and 3 from level 7.
function strengthen(effect, name) {
  const levelTier = 1 + Math.floor((level - 1) / 3);
  const nextTier = effect.time > 0 ? effect.tier + 1 : 1;
  effect.tier = Math.min(Math.max(nextTier, levelTier), 3);
  effect.time = POWER_UP_SECONDS + (effect.tier - 1) * 2 + player.extraPowerUpSeconds;
  if (name) showBanner(name + " " + TIER_NUMERALS[effect.tier] + "!", 1.5);
}

function useStarBomb() {
  if (player.bombs <= 0) return;
  player.bombs -= 1;
  flashTime = 0.25;
  enemyShots = [];
  for (const gloop of gloops) damageGloop(gloop, 3, false);
  for (const boss of [...bosses]) damageBoss(boss, 12); // [...] copies the list
  playSound(70, 0.7, "sawtooth");
}

function openUpgradeChoice() {
  const available = UPGRADES.filter((upgrade) => upgrade.canTake());
  const shuffled = available.sort(() => Math.random() - 0.5);
  upgradeChoices = shuffled.slice(0, 3); // the first three of the shuffled list

  // If absolutely everything is maxed out, offer points instead.
  if (upgradeChoices.length === 0) {
    upgradeChoices = [{
      name: "Bonus Points",
      description: BONUS_POINTS + " points",
      apply: () => addScore(BONUS_POINTS),
    }];
  }

  selectedChoice = Math.floor(upgradeChoices.length / 2); // start in the middle
  screen = "choosing";
  screenTimer = 0.5; // so someone still mashing fire can't pick by accident
}

function chooseUpgrade(index) {
  if (screenTimer > 0 || !upgradeChoices[index]) return;
  upgradeChoices[index].apply();
  playSound(780, 0.25, "triangle");
  level += 1;
  startWave();
}

// ---------------------------------------------------------------------------
// 12. DRAW: paint the current state. Later drawings cover earlier ones, like
//     layers of paint, so the background goes first and the text goes last.
// ---------------------------------------------------------------------------
function draw() {
  ctx.fillStyle = "#070920";
  ctx.fillRect(0, 0, WIDTH, HEIGHT);

  drawStars();
  if (screen !== "title") {
    rocks.forEach(drawRock);
    bosses.forEach(drawBoss);
    gloops.forEach(drawGloop);
    capsules.forEach(drawCapsule);
    drawShots();
    drawPlayer();
    drawHud();
    drawBanner();
  }
  drawSparks();

  if (flashTime > 0) {
    ctx.fillStyle = "rgba(255, 255, 255, " + (flashTime / 0.25) * 0.7 + ")";
    ctx.fillRect(0, 0, WIDTH, HEIGHT);
  }

  if (screen === "choosing") drawUpgradeChoice();
  drawScreenMessage();
}

function drawStars() {
  for (const star of stars) {
    ctx.fillStyle = star.color;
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

// The eyes follow the player's ship.
function drawEye(eyeX, eyeY, radius, ownerMiddleX) {
  const lookX = clamp((player.x + player.width / 2 - ownerMiddleX) / 150, -1, 1) * radius * 0.4;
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
    const lookX = clamp((player.x + player.width / 2 - middleX) / 40, -12, 12);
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
  ctx.fillStyle = "#6f6a8f";
  fillEllipse(rock.x + rock.width / 2, rock.y + rock.height / 2, rock.width / 2, rock.height / 2);
}

function drawShots() {
  for (const shot of playerShots) {
    ctx.fillStyle = shot.piercing ? POWER_UPS.pierce.color : "#fff27a";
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

  ctx.fillStyle = powerUp.color;
  fillEllipse(middleX, middleY, capsule.width / 2, capsule.height / 2);

  ctx.fillStyle = "#1b1b35";
  ctx.font = "bold 18px system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(powerUp.letter, middleX, middleY + 1);
  ctx.textBaseline = "alphabetic"; // put this back for all other text
}

function drawPlayer() {
  if (lives <= 0) return;

  // Blink after being hit, to show that the ship is safe for a moment.
  const blinkedOff = player.safeTime > 0 && Math.floor(clock * 10) % 2 === 0;
  if (!blinkedOff) drawShip(player.x, player.y, player.width, player.height);

  // The bubble gets thicker with each shield you hold.
  if (player.shields > 0) {
    ctx.strokeStyle = POWER_UPS.shield.color;
    ctx.lineWidth = player.shields * 2;
    ctx.beginPath();
    ctx.arc(player.x + player.width / 2, player.y + player.height / 2, 31, 0, Math.PI * 2);
    ctx.stroke();
  }
}

function drawShip(x, y, width, height) {
  ctx.fillStyle = "#dfe6ff";
  ctx.beginPath();
  ctx.moveTo(x + width / 2, y);           // nose
  ctx.lineTo(x + width, y + height);      // right wing
  ctx.lineTo(x + width / 2, y + height * 0.75); // notch in the tail
  ctx.lineTo(x, y + height);              // left wing
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = "#69c9ff"; // cockpit window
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
  ctx.fillStyle = "#eef0ff";
  ctx.font = "20px system-ui, sans-serif";
  ctx.textAlign = "left";
  ctx.fillText("Score " + score, 20, 32);
  ctx.textAlign = "center";
  ctx.fillText("Level " + level + "   ·   Best " + highScore, WIDTH / 2, 32);
  for (let i = 0; i < lives; i++) drawShip(WIDTH - 40 - i * 34, 14, 26, 20);
  if (!soundOn) {
    ctx.textAlign = "left";
    ctx.font = "14px system-ui, sans-serif";
    ctx.fillText("Sound off", 20, 52);
  }
  drawBossHealthBar();
  drawActivePowerUps();
}

function drawBossHealthBar() {
  if (!bossName || bossHealthLeft <= 0) return;
  const barWidth = 360;
  const barX = (WIDTH - barWidth) / 2;

  ctx.fillStyle = "#2a2f5c";
  ctx.fillRect(barX, 42, barWidth, 10);
  ctx.fillStyle = "#ff7ab8";
  ctx.fillRect(barX, 42, barWidth * (bossHealthLeft / bossHealthTotal), 10);

  ctx.fillStyle = "#eef0ff";
  ctx.font = "13px system-ui, sans-serif";
  ctx.textAlign = "right";
  ctx.fillText(bossName, barX - 10, 52);
}

// A line along the bottom naming each power-up that is on right now.
function drawActivePowerUps() {
  const active = [];
  if (player.rapid.tier > 0) {
    active.push("Rapid Fire " + TIER_NUMERALS[player.rapid.tier] + " " + Math.ceil(player.rapid.time) + "s");
  }
  if (player.double.tier > 0) {
    active.push(SHOT_NAMES[player.double.tier] + " " + Math.ceil(player.double.time) + "s");
  }
  if (player.pierce.tier > 0) {
    active.push("Piercing " + TIER_NUMERALS[player.pierce.tier] + " " + Math.ceil(player.pierce.time) + "s");
  }
  if (player.shields > 0) active.push("Shields " + player.shields);
  if (player.bombs > 0) active.push("Star Bombs " + player.bombs + " (press B)");

  ctx.fillStyle = "#eef0ff";
  ctx.font = "14px system-ui, sans-serif";
  ctx.textAlign = "left";
  ctx.fillText(active.join("   ·   "), 20, 595);
}

function showBanner(text, seconds) {
  bannerText = text;
  bannerTime = seconds;
}

function drawBanner() {
  if (bannerTime <= 0 || screen !== "playing") return;
  ctx.fillStyle = "#ffffff";
  ctx.font = "bold 22px system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText(bannerText, WIDTH / 2, 405);
}

function drawUpgradeChoice() {
  ctx.fillStyle = "rgba(7, 9, 32, 0.88)";
  ctx.fillRect(0, 0, WIDTH, HEIGHT);

  ctx.textAlign = "center";
  ctx.fillStyle = "#ffffff";
  ctx.font = "bold 38px system-ui, sans-serif";
  ctx.fillText("Choose your upgrade", WIDTH / 2, 170);

  const cardWidth = 230;
  const gap = 20;
  const count = upgradeChoices.length;
  const firstX = (WIDTH - (count * cardWidth + (count - 1) * gap)) / 2;

  upgradeChoices.forEach((upgrade, index) => {
    const x = firstX + index * (cardWidth + gap);
    const selected = index === selectedChoice;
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
    ctx.fillText("Press " + (index + 1), middle, 246);
    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 21px system-ui, sans-serif";
    ctx.fillText(upgrade.name, middle, 285);
    ctx.fillStyle = "#c7cdf5";
    ctx.font = "14px system-ui, sans-serif";
    ctx.fillText(upgrade.description, middle, 318);
  });

  ctx.fillStyle = "#c7cdf5";
  ctx.font = "16px system-ui, sans-serif";
  ctx.fillText("← → to pick, then Space. Or press 1, 2 or 3.", WIDTH / 2, 395);
}

function drawScreenMessage() {
  if (screen === "title") showMessage("GLOOP PATROL", "Press Space to start");
  if (screen === "paused") showMessage("Paused", "Press P to keep playing");
  if (screen === "waveClear") {
    const beatBoss = waveForLevel(level).boss;
    showMessage(beatBoss ? "Boss defeated!" : "Wave cleared!", "Get ready to choose an upgrade");
  }
  if (screen === "gameOver") {
    showMessage("Game over", "Score " + score + "  ·  Press Space to play again");
  }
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

function addScore(points) {
  score += points;
  highScore = Math.max(highScore, score);
}

function makeSparks(thing, color, count) {
  if (sparks.length > 250) return; // too many at once could slow the game down
  for (let i = 0; i < count; i++) {
    sparks.push({
      x: thing.x + thing.width / 2,
      y: thing.y + thing.height / 2,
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
      color: near ? "#c8d0ff" : "#6a72a8",
    });
  }
  return list;
}

// Every sound is generated on the spot, so there are no audio files at all.
let audio = null;
let soundOn = true;

function startSound() {
  const AudioEngine = window.AudioContext || window.webkitAudioContext;
  if (!audio && AudioEngine) audio = new AudioEngine();
  if (audio && audio.state === "suspended") audio.resume();
}

function playSound(pitch, seconds, waveShape) {
  if (!audio || !soundOn) return;
  const tone = audio.createOscillator();
  const volume = audio.createGain();
  tone.type = waveShape;
  tone.frequency.value = pitch;
  volume.gain.setValueAtTime(0.05, audio.currentTime);
  volume.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + seconds); // fade out
  tone.connect(volume);
  volume.connect(audio.destination);
  tone.start();
  tone.stop(audio.currentTime + seconds);
}

// Browsers can refuse saved data (in private windows, say). "try" means the
// game keeps working anyway; it just won't remember the high score.
function loadHighScore() {
  try {
    return Number(localStorage.getItem("gloop-patrol-high-score")) || 0;
  } catch {
    return 0;
  }
}

function saveHighScore() {
  try {
    localStorage.setItem("gloop-patrol-high-score", String(highScore));
  } catch {
    // Nothing to do. See the note above.
  }
}

// ---------------------------------------------------------------------------
// 13. THE GAME LOOP: the heartbeat. requestAnimationFrame asks the browser to
//     call us again just before it next refreshes the screen.
// ---------------------------------------------------------------------------
let lastFrameTime = performance.now();

function gameLoop(now) {
  // Cap dt so that returning from another tab doesn't make everything jump.
  const dt = Math.min((now - lastFrameTime) / 1000, 0.05);
  lastFrameTime = now;

  update(dt);
  draw();
  document.body.dataset.state = screen;   // lets the touch controls know which screen we're on
  requestAnimationFrame(gameLoop);
}

requestAnimationFrame(gameLoop);
