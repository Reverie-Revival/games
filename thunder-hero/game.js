// THUNDER HERO
// A side-scrolling platformer. Run right, jump over rocks, barrels, trees and
// spikes, smash boxes for coins, and slide down the pole at the end.
//
// Like every game, it is one big loop (section 13):
//   1. update() moves everything a tiny bit and applies the rules.
//   2. draw()   paints everything where it is now.

"use strict";

// ---------------------------------------------------------------------------
// 1. SETTINGS: numbers you can safely change to make the game feel different.
// ---------------------------------------------------------------------------
const WIDTH = 800;
const HEIGHT = 450;
const GROUND = 370;              // y of the grass top; everything stands on it
const LEVEL_WIDTH = 37200;       // how long the level is, in pixels
const POLE_X = 36700;            // where the end pole stands
const ARENA_WIDTH = 800;         // how wide a boss arena is (one screen)
const REVIVE_SECONDS = 2;        // how long a teammate stands at your grave to bring you back
const BOSS_COINS = 20;           // coins a defeated boss drops

// How much damage each attack does to a boss. Bosses have between 4 and 8 health.
// Change these numbers to make a weapon stronger or weaker!
const DAMAGE = {
  stomp: 1,                      // landing on a boss's head
  slam: 2,                       // landing with a hammer slam (down in the air)
  hammer1: 1, hammer2: 1,        // the first two hits of the hammer combo
  hammer3: 2,                    // the finisher (third hit)
  dashStrike: 2,                 // dash, then swing = Thunder Dash
  axe: 2,                        // the Storm Axe
  spear: 3,                      // the Thunder Spear (hits hardest, but you only get a few)
  spark: 0.5,                    // the Spark Blaster (weak but fast)
  repulsor: 1,                   // the Nano Suit's repulsor beam (hold V)
  sword: 4,                      // the Sword of Doom's slash (hits hardest of all)
  doomWave: 2,                   // the dark wave the Sword of Doom sends out
  shield: 2,                     // Star Shield's throw (it can hit twice)
  shieldCharge: 1,               // Star Shield's dash: ram a boss with the shield up
  fists: 2,                      // Big Smash's punch
  quake: 1,                      // Big Smash's slam shakes the ground and hurts a nearby boss
  web: 0.5,                      // Web Runner's webs (they also slow the boss down)
  // FINISHERS (hold Z to charge, then press Z). Bosses have 4 to 10 health.
  finThunder: 12,                // Thunder Storm
  finStar: 14,                   // Star Strike
  finIron: 20,                   // Iron Barrage: kills even the toughest boss twice over!
  finWeb: 6,                     // Web Spin (also traps the boss in webs for a few seconds)
  finSmash: 12,                  // Mega Smash
};

// How many seconds you must hold Z to charge each hero's finisher is in FINISHERS below.
// Want to test quickly? Make this smaller: 0.1 means a 20-second charge takes 2 seconds.
const CHARGE_TIME_SCALE = 1;
const DASH_SPEED = 700;
const DASH_TIME = 0.18;          // how long a dash lasts, in seconds
const DASH_COOLDOWN = 0.8;       // wait this long before dashing again

// FLYING (Thunder Hero and Iron Spark): double-tap Up (or Jump) to take off, hold Up/Down to climb or dive,
// double-tap again, or touch the ground, to land. Fuel runs out after a while and refills on the ground.
const FLY_SECONDS = 10;          // seconds of flight in a full tank
const FLY_SPEED = 250;           // how fast you climb or dive
const FLY_TAP_TIME = 0.3;        // two taps this close together count as a double-tap
const FLY_REFILL = 3;            // fuel comes back this many times faster than it drains, standing on something
// WEB SLINGING (Web Runner): hold F (the Sling button) to shoot a web up and ahead, swing, let go to fly.
const SLING_REACH = 330;         // how far a web can reach, in pixels
const SLING_PULL = 700;          // how hard you can steer left and right while swinging

// ---------------------------------------------------------------------------
// THE HEROES. Each one has a signature weapon in hotbar slot 1, a few stats, and a
// look. To make a new hero, copy one of these blocks and change it!
//   hearts: how many hearts   speed/jump: 1 = normal   airJumps: extra jumps in the air
//   dashCD: 1 = normal wait between dashes (smaller = dash more often)
//   dashSpeed / dashTime: 1 = normal dash (bigger = faster / longer)   shieldCharge: a dash that rams bosses
//   fly: double-tap Up to fly   sling: hold F to web-sling   climb: hold toward a wall to cling and climb it
//   start: extra things in the hotbar at the start   look: the colors used to draw them
// ---------------------------------------------------------------------------
const HEROES = {
  thunder: {
    name: "Thunder Hero", signature: "Thunder Hammer", weapon: "hammer",
    blurb: ["Swings a big hammer.", "3-hit combo and", "Thunder Dash.", "Double-tap UP to FLY!"],
    hotbarInfo: "damage " + DAMAGE.hammer1 + "-" + DAMAGE.hammer3 + "  ·  tap X 3 times for a combo",
    hearts: 3, speed: 1, jump: 1, airJumps: 1, dashCD: 1, start: {}, fly: true,
    look: { cape: "#d63a3a", legs: "#33384d", body: "#3b6fd1", chest: "plate", chestColor: "#c9d2dc", belt: "#ffd23f", skin: "#f2c9a0", head: "hair", hair: "#f4c542", wide: 1 },
  },
  star: {
    name: "Star Shield", signature: "Star Shield", weapon: "shield",
    blurb: ["Throws a round shield", "that bounces back.", "Faster, with a long", "Shield Charge dash."],
    hotbarInfo: "damage " + DAMAGE.shield + " (hits again on the way back)  ·  boomerang",
    hearts: 3, speed: 1.1, jump: 1, airJumps: 1, dashCD: 0.55, start: { shield: 2 },
    dashSpeed: 1.25, dashTime: 1.45, shieldCharge: true,
    look: { cape: null, legs: "#1f3d8f", body: "#2a5bd7", chest: "star", chestColor: "#ffffff", belt: "#d33a3a", skin: "#f2c9a0", head: "helmet", hair: "#2a5bd7", wide: 1 },
  },
  iron: {
    name: "Iron Spark", signature: "Repulsor Gauntlet", weapon: "repulsor",
    blurb: ["Hold X to fire", "repulsor beams.", "Starts with a Nano", "Suit. Double-tap UP to FLY!"],
    hotbarInfo: "damage " + DAMAGE.repulsor + " per beam  ·  hold X to keep firing",
    hearts: 3, speed: 1, jump: 1, airJumps: 1, dashCD: 1, start: { nano: 1 }, fly: true,
    look: { cape: null, legs: "#c9382f", body: "#c9382f", chest: "reactor", chestColor: "#ffd23f", belt: "#ffd23f", skin: "#f2c9a0", head: "faceplate", hair: null, wide: 1 },
  },
  web: {
    name: "Web Runner", signature: "Web Shooters", weapon: "web",
    blurb: ["Hold X to shoot webs.", "Hold F to WEB-SLING.", "Hold toward a wall", "to CLIMB it!"],
    hotbarInfo: "damage " + DAMAGE.web + " and slows the boss  ·  hold X",
    hearts: 3, speed: 1.15, jump: 1, airJumps: 2, dashCD: 0.6, start: {}, sling: true, climb: true,
    look: { cape: null, legs: "#1f4fb8", body: "#d12b2b", chest: "web", chestColor: "#4a0c0c", belt: "#1f4fb8", skin: "#f2c9a0", head: "mask", hair: null, wide: 1 },
  },
  smash: {
    name: "Big Smash", signature: "Giant Fists", weapon: "fists",
    blurb: ["Heavy punches break", "cracked blocks open.", "4 hearts, jumps high,", "slam shakes the ground."],
    hotbarInfo: "damage " + DAMAGE.fists + "  ·  big, slow punch",
    hearts: 4, speed: 0.92, jump: 1.1, airJumps: 0, dashCD: 1, start: {},
    look: { cape: null, legs: "#6b4a2a", body: "#4fae5a", chest: "muscle", chestColor: "#3f9a4a", belt: "#6b4a2a", skin: "#4fae5a", head: "messy", hair: "#1d1d1d", wide: 1.2 },
  },
};
const HERO_IDS = ["thunder", "star", "iron", "web", "smash"];

// Each hero's finisher: its name, how many seconds to charge it, a color, and its damage.
const FINISHERS = {
  thunder: { name: "THUNDER STORM", type: "storm",   charge: 15, color: "#ffe45e", damage: DAMAGE.finThunder },
  star:    { name: "STAR STRIKE",   type: "acrobat", charge: 15, color: "#6fa8ff", damage: DAMAGE.finStar },
  iron:    { name: "IRON BARRAGE",  type: "barrage", charge: 20, color: "#7fe3ff", damage: DAMAGE.finIron },
  web:     { name: "WEB SPIN",      type: "webspin", charge: 10, color: "#ffffff", damage: DAMAGE.finWeb },
  smash:   { name: "MEGA SMASH",    type: "smash",   charge: 15, color: "#8dff7a", damage: DAMAGE.finSmash },
};

const STARTING_LIVES = 3;
const RUN_SPEED = 270;           // pixels per second
const JUMP_POWER = 640;          // bigger = higher jump
const GRAVITY = 1800;
const SHORT_HOP = 260;           // how fast you rise if you let go of jump early
const SLAM_SPEED = 850;          // how fast the hammer slam drops you
const INVINCIBLE_SECONDS = 1.6;  // safe time after being hit
const COIN_POINTS = 10;
const BOX_COINS = 8;             // coins that burst out of a smashed box
const COIN_BONUS_EVERY = 100;    // every 100 coins the whole team earns a heart container
const MAX_HEARTS = 6;            // the most hearts anyone can have
const GEM_POINTS = 500;          // each hidden gem (one per stage, on a platform above the path)

// LITTLE ENEMIES along the course. Change a number to make one easier or harder!
//   hp: hits to beat it   speed: pixels per second   range: how far it patrols from where it starts
//   spiky: can't be stomped (use a weapon, or a slam)   fly: floats in the air   shoots: fires zaps
const ENEMY_TYPES = {
  grumbler:  { name: "Grumbler",  w: 34, h: 30, hp: 1, speed: 55, range: 120, points: 100, coins: 2 },
  buzzbot:   { name: "Buzzbot",   w: 34, h: 26, hp: 1, speed: 70, range: 170, points: 150, coins: 3, fly: true },
  spikeback: { name: "Spikeback", w: 40, h: 32, hp: 2, speed: 45, range: 110, points: 200, coins: 3, spiky: true },
  zapper:    { name: "Zap Turret", w: 36, h: 46, hp: 2, speed: 0, range: 0, points: 250, coins: 4, shoots: true },
};
const ENEMY_KINDS = Object.keys(ENEMY_TYPES);
const ENEMY_SHOT_SPEED = 230;
const STAGE_RAMP = 0.06;         // every stage, enemies move this much faster (and turrets fire a bit sooner)

// ---------------------------------------------------------------------------
// 2. THE LEVEL: a list of things, in order from left to right.
//    ["thing", x] puts it on the ground at x. Add or move things to change
//    the level! Boxes with "float" hang in the air for you to jump onto.
// ---------------------------------------------------------------------------
const SIZES = {                  // width and height of each kind of thing
  rock:   { w: 50, h: 40, hurts: false, solid: true },
  barrel: { w: 40, h: 52, hurts: false, solid: true },
  tree:   { w: 36, h: 92, hurts: false, solid: true },
  spike:  { w: 44, h: 22, hurts: true,  solid: false },
  spikes: { w: 92, h: 22, hurts: true,  solid: false },
  box:    { w: 40, h: 40, hurts: false, solid: true },
  float:  { w: 40, h: 40, hurts: false, solid: true },
  plat:   { w: 100, h: 14, hurts: false, solid: true },   // boss arena platforms
  wall:   { w: 52, h: 170, hurts: false, solid: true },   // a tall stone wall: Web Runner can climb it
  crack:  { w: 46, h: 80, hurts: false, solid: true },    // a cracked block: a strong hit breaks it open
};

const LAYOUT = [
  // --- Part 1 ---
  ["rock", 600],
  ["coins", 780, 6, 70],
  ["item", 1100, "axe"],         // ["item", x, which power-up]: axe, shield, boots or heart         // ["coins", x, how many, arc height]
  ["float", 950],
  ["rock", 1250],
  ["coins", 1180, 7, 100],
  ["spike", 1550],
  ["barrel", 1850],
  ["item", 2000, "shield"],
  ["item", 2200, "blaster"],
  ["boss", 2400, "spikeshell"],  // ["boss", where its arena starts, which boss]
  // --- Part 2 ---
  ["float", 3700], ["float", 3740],
  ["coins", 3900, 5, 60],
  ["tree", 4050],
  ["spikes", 4350],
  ["coins", 4310, 7, 110],
  ["box", 4650],
  ["tree", 4850],
  ["item", 3550, "boots"],
  ["item", 4560, "blaster"],
  ["item", 5050, "heart"],
  ["boss", 5300, "gearhead"],
  // --- Part 3 ---
  ["rock", 6500], ["barrel", 6640],
  ["spike", 6950],
  ["float", 7150], ["float", 7190], ["float", 7230],
  ["coins", 7400, 6, 80],
  ["barrel", 7550],
  ["item", 6300, "shield"],
  ["item", 6800, "boots"],
  ["item", 7350, "spear"],
  ["item", 7750, "heart"],
  ["boss", 8000, "titan"],
  // --- Part 4 ---
  ["tree", 9200],
  ["spikes", 9500],
  ["coins", 9460, 7, 100],
  ["rock", 9850],
  ["box", 10050],
  ["barrel", 10250],
  ["item", 9000, "shield"],
  ["item", 9700, "spear"],
  ["item", 10450, "heart"],
  ["boss", 10700, "tinker"],
  // --- Part 4b ---
  ["item", 11700, "shield"],
  ["spike", 11900],
  ["rock", 12150],
  ["float", 12350], ["float", 12390],
  ["coins", 12500, 5, 60],
  ["item", 12800, "heart"],
  ["boss", 13000, "octopus"],
  // --- Part 5 ---
  ["spike", 14200],
  ["float", 14400], ["float", 14440],
  ["tree", 14750],
  ["coins", 14900, 5, 60],
  ["spikes", 15050],
  ["rock", 15250],
  ["item", 14000, "boots"],
  ["item", 14100, "blaster"],
  ["item", 14600, "shield"],
  ["item", 15450, "heart"],
  ["boss", 15700, "toxin"],
  // --- Part 6 ---
  ["barrel", 16800],
  ["rock", 17000],
  ["spike", 17250],
  ["float", 17450],
  ["coins", 17600, 6, 80],
  ["box", 17800],
  ["item", 16600, "shield"],
  ["item", 16700, "spear"],
  ["item", 18000, "heart"],
  ["boss", 18200, "trickster"],
  // --- Part 7 ---
  ["item", 19250, "shield"],
  ["tree", 19300],
  ["coins", 19550, 7, 100],
  ["spikes", 19600],
  ["item", 19800, "boots"],
  ["rock", 19950],
  ["barrel", 20100],
  ["float", 20250], ["float", 20290],
  ["box", 20450],
  ["item", 20600, "heart"],
  ["item", 20750, "nano"],       // the Nano Suit! You get it right before the Green Hood
  ["boss", 21000, "greenhood"],
  // --- Part 8 ---
  ["item", 22050, "shield"],
  ["spike", 22200],
  ["rock", 22400],
  ["float", 22550], ["float", 22590],
  ["coins", 22700, 5, 60],
  ["item", 22950, "heart"],
  ["boss", 23100, "poison"],
  // --- Part 9 ---
  ["item", 24200, "shield"],
  ["spike", 24350],
  ["rock", 24550],
  ["float", 24750], ["float", 24790],
  ["coins", 24900, 5, 60],
  ["tree", 25100],
  ["item", 25300, "heart"],
  ["boss", 25500, "redmenace"],
  // --- Part 10 ---
  ["item", 26600, "spear"],
  ["barrel", 26700],
  ["coins", 26950, 7, 100],
  ["spikes", 27000],
  ["rock", 27250],
  ["item", 27400, "heart"],
  // --- Part 10b ---
  ["item", 27700, "shield"],
  ["spikes", 27900],
  ["rock", 28150],
  ["float", 28350], ["float", 28390],
  ["coins", 28500, 5, 60],
  ["item", 28800, "heart"],
  ["boss", 29000, "wormhole"],
  ["item", 30000, "shield"],
  ["item", 30200, "heart"],
  ["boss", 30400, "necro"],      // beat the Necro Master to win the Sword of Doom!
  // --- Part 11 ---
  ["item", 31500, "shield"],
  ["rock", 31700],
  ["spike", 31950],
  ["float", 32150], ["float", 32190],
  ["coins", 32300, 5, 60],
  ["box", 32500],
  ["item", 32700, "heart"],
  ["boss", 33000, "chrono"],
  // --- Part 12: the last stretch ---
  ["item", 34000, "shield"],
  ["spike", 34100],
  ["rock", 34300],
  ["float", 34500], ["float", 34540],
  ["coins", 34650, 5, 60],
  ["item", 35000, "heart"],
  ["item", 35150, "spear"],
  ["item", 35300, "nano"],
  ["boss", 35600, "tenebrax"],   // the final boss!
];

// ---------------------------------------------------------------------------
// 3. SET UP THE SCREEN AND THE KEYBOARD
// ---------------------------------------------------------------------------
const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");

// Draw sharply on big or high-resolution screens, but always think in 800x450.
function fitCanvas() {
  const scale = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = WIDTH * scale;
  canvas.height = HEIGHT * scale;
  ctx.setTransform(scale, 0, 0, scale, 0, 0);
}
fitCanvas();

// Who is playing, and how. "solo" is one player on one device. With Play Together the
// host's device is "host" and every other device is a "client" (see section 12).
const net = {
  role: window.GameLink ? GameLink.role() : "solo",
  myId: "solo",
  events: [],          // sounds and sparks the host passes on to the other devices
  sendTimer: 0,
  gotSnapshot: false,
};
const together = net.role !== "solo";

// The keys one hero uses. The same list is checked again on the host, so another device
// can only ever press these.
const HERO_KEYS = ["arrowleft", "arrowright", "arrowup", "arrowdown", " ", "w", "a", "s", "d", "shift", "c", "x", "z", "v",
  "q", "e", "n", "t", "enter", "p", "f", "1", "2", "3", "4", "5", "6", "7", "8", "9"];

// EVERY HERO HAS THEIR OWN "personal" values: hearts, hotbar, finisher charge, held keys...
// The rules below were written for one hero, using the plain names `player`, `lives`, `bag`
// and so on. To let several heroes share the same rules, asHero(hero, function) loads that
// hero's values into those names, runs the function, and saves them back. (See HERO_FIELDS.)
let heroes = [];                 // everyone playing (a team of one when playing alone)
let cur = null;                  // the hero whose values are loaded right now

let keys = {};                   // keys[name] is true while a key is held down
let jumpPressed = false;         // true for one frame when jump is first pressed
let slamPressed = false;         // true for one frame when down is first pressed
let attackPressed = false;       // true for one frame when X (attack / use item) is pressed
let dashPressed = false;         // true for one frame when Shift or C (dash) is pressed
let finisherPressed = false;     // true for one frame when Z is pressed

function makeHero(id, name, color) {
  return {
    id, name, color,
    player: null, keys: {}, jumpPressed: false, slamPressed: false, attackPressed: false, dashPressed: false,
    finisherPressed: false, lives: 0, maxLives: 0, charge: 0, bag: null, selected: 0, heroId: "thunder",
    shots: [], axes: [], toast: null, heroIndex: 0,
    ready: false,                // picked a hero and pressed Enter on the select screen
    down: false, grave: null, reviveT: 0,   // out of hearts: a teammate standing at the grave brings you back
  };
}
function loadHero(h) {
  cur = h; player = h.player; keys = h.keys;
  jumpPressed = h.jumpPressed; slamPressed = h.slamPressed; attackPressed = h.attackPressed;
  dashPressed = h.dashPressed; finisherPressed = h.finisherPressed;
  lives = h.lives; maxLives = h.maxLives; charge = h.charge; bag = h.bag; selected = h.selected;
  heroId = h.heroId; shots = h.shots; axes = h.axes; toast = h.toast; heroIndex = h.heroIndex;
}
function storeHero(h) {
  h.player = player; h.keys = keys;
  h.jumpPressed = jumpPressed; h.slamPressed = slamPressed; h.attackPressed = attackPressed;
  h.dashPressed = dashPressed; h.finisherPressed = finisherPressed;
  h.lives = lives; h.maxLives = maxLives; h.charge = charge; h.bag = bag; h.selected = selected;
  h.heroId = heroId; h.shots = shots; h.axes = axes; h.toast = toast; h.heroIndex = heroIndex;
}
function asHero(h, fn) {
  const before = cur;
  if (before) storeHero(before);
  loadHero(h);
  try { return fn(); }
  finally { storeHero(h); if (before) loadHero(before); }
}
function unreadyAll() { for (const o of heroes) o.ready = false; }
function me() { return heroes.find((h) => h.id === net.myId) || heroes[0]; }
function isHost() { return net.role !== "client"; }

// Key presses for ONE hero. On the host these come from the keyboard (hero = me) or from
// another device's message. Clients don't call these: they pass the key on to the host.
function heroKeyDown(h, name) {
  asHero(h, () => {
    const brawlScreen = window.Brawl && Brawl.owns(state);      // Free Fight (brawl.js) has its own screens
    keys[name] = true;
    if (name === " " || name === "arrowup" || name === "w") jumpPressed = true;
    if (name === "arrowdown" || name === "s") slamPressed = true;
    if (name === "shift" || name === "c") dashPressed = true;
    if (name === "x") attackPressed = true;
    if (name === "z") finisherPressed = true;
    const host = h === me() && isHost();
    if (name === "enter" || name === " ") {
      if ((state === "title" || state === "win") && host) {
        state = state === "title" && window.Brawl ? "mode" : "select";   // choose a mode (Adventure, Free Fight...), or pick a hero
        unreadyAll();
      } else if (state === "select") {
        cur.ready = true;                                          // locked in
        if (heroes.every((o) => o.ready)) startGame(false);        // everyone ready: start
      } else if (state === "over" && host) startGame(true);        // continue from the last boss
    }
    if (name === "n" && state === "over" && host) {                // start over (pick a hero again)
      state = "select";
      unreadyAll();
    }
    if (state === "select") {                                      // choose a hero
      const before = heroIndex;
      if (name === "arrowleft" || name === "a") heroIndex = (heroIndex + HERO_IDS.length - 1) % HERO_IDS.length;
      if (name === "arrowright" || name === "d") heroIndex = (heroIndex + 1) % HERO_IDS.length;
      if (/^[1-5]$/.test(name)) heroIndex = Number(name) - 1;
      if (heroIndex !== before) cur.ready = false;
    }
    if (state === "play") {         // pick a hotbar slot, like in Minecraft
      if (/^[1-9]$/.test(name)) selected = Number(name) - 1;
      if (name === "q") selected = (selected + HOTBAR.length - 1) % HOTBAR.length;
      if (name === "e") selected = (selected + 1) % HOTBAR.length;
    }
    if (name === "p" && host && (state === "play" || state === "paused")) {
      state = state === "play" ? "paused" : "play";
    }
    if (brawlScreen) Brawl.key(name, h);
  });
}
function heroKeyUp(h, name) { h.keys[name] = false; if (h === cur) keys = h.keys; }

window.addEventListener("keydown", (e) => {
  const name = e.key.toLowerCase();
  if (["arrowleft", "arrowright", "arrowup", "arrowdown", " "].includes(name)) {
    e.preventDefault();          // stop the page from scrolling
  }
  if (e.repeat) return;
  startSound();
  if (name === "m") { muted = !muted; return; }                    // sound is each device's own choice
  if (net.role === "client") {
    if (HERO_KEYS.includes(name)) GameLink.send({ t: "k", k: name, d: 1 });
    return;
  }
  if (HERO_KEYS.includes(name)) heroKeyDown(me(), name);
});
window.addEventListener("keyup", (e) => {
  const name = e.key.toLowerCase();
  if (net.role === "client") {
    if (HERO_KEYS.includes(name)) GameLink.send({ t: "k", k: name, d: 0 });
    return;
  }
  heroKeyUp(me(), name);
});
// The mouse wheel also switches hotbar slots.
canvas.addEventListener("wheel", (e) => {
  e.preventDefault();
  if (state !== "play") return;
  const dir = e.deltaY > 0 ? "e" : "q";
  if (net.role === "client") GameLink.send({ t: "k", k: dir, d: 1 });
  else heroKeyDown(me(), dir);
}, { passive: false });
// If the window loses focus, let go of all keys so the hero doesn't run away.
window.addEventListener("blur", () => {
  for (const k in me().keys) heroKeyUp(me(), k);
  if (net.role === "client") GameLink.send({ t: "release" });
});

// ---------------------------------------------------------------------------
// 4. SOUND: tiny beeps made with code, so no sound files are needed.
// ---------------------------------------------------------------------------
let audio = null;
let muted = false;

function startSound() {
  if (audio) return;
  try { audio = new (window.AudioContext || window.webkitAudioContext)(); }
  catch (err) { audio = null; }
}

function beep(freq, seconds, type = "square", volume = 0.06, slideTo = null) {
  if (!audio || muted) return;
  const osc = audio.createOscillator();
  const gain = audio.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, audio.currentTime);
  if (slideTo) osc.frequency.linearRampToValueAtTime(slideTo, audio.currentTime + seconds);
  gain.gain.setValueAtTime(volume, audio.currentTime);
  gain.gain.linearRampToValueAtTime(0, audio.currentTime + seconds);
  osc.connect(gain).connect(audio.destination);
  osc.start();
  osc.stop(audio.currentTime + seconds);
}

const sounds = {
  jump: () => beep(300, 0.15, "square", 0.05, 600),
  coin: () => { beep(880, 0.07, "square", 0.05); setTimeout(() => beep(1320, 0.1, "square", 0.05), 60); },
  hurt: () => beep(300, 0.35, "sawtooth", 0.08, 80),
  slam: () => beep(120, 0.3, "sawtooth", 0.1, 40),
  smash: () => beep(200, 0.25, "triangle", 0.1, 60),
  win: () => [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => beep(f, 0.2, "square", 0.06), i * 140)),
  over: () => beep(400, 0.8, "sawtooth", 0.07, 80),
  power: () => [660, 880, 1320].forEach((f, i) => setTimeout(() => beep(f, 0.12, "triangle", 0.07), i * 70)),
  axe: () => beep(500, 0.2, "sawtooth", 0.05, 900),
  swing: (step) => beep(180 + step * 50, 0.14, "sawtooth", 0.06, 90),
  dash: () => beep(250, 0.16, "square", 0.05, 800),
  spear: () => beep(300, 0.2, "sawtooth", 0.07, 1000),
  spark: () => beep(1000, 0.05, "square", 0.03, 1500),
  repulsor: () => beep(700, 0.12, "square", 0.05, 300),
  finBoom: () => beep(90, 0.6, "sawtooth", 0.12, 30),
  finBolt: () => beep(1300, 0.15, "square", 0.07, 200),
};
// On the host, every sound is also noted down so the other devices can play it too (section 12).
const SOUND_NAMES = Object.keys(sounds);
for (const name of SOUND_NAMES) {
  const original = sounds[name];
  sounds[name] = (arg) => {
    if (net.role === "host" && net.events.length < 40) net.events.push(["s", name, typeof arg === "number" ? arg : 0]);
    original(arg);
  };
}

// ---------------------------------------------------------------------------
// 5. GAME STATE: everything that changes while you play lives here.
// ---------------------------------------------------------------------------
let state = "title";             // "title", "select", "play", "paused", "slide", "win" or "over"
let player = null;
let solids = [], hazards = [], coins = [], particles = [], rings = [];   // empty lists until the game starts
let boss = null;                 // the boss you're fighting right now (or null)
let arenas = [];                 // all the boss arenas in the level
let currentArena = null;         // the arena the camera is locked onto, if any
let projectiles = [], blasts = [];   // boss shots and bomb explosions
let items = [], axes = [];       // power-up orbs lying around, and axes in flight
let enemies = [], enemyShots = [], gems = [];   // little enemies, the zaps they fire, and the hidden gems
let gemCount = 0, totalGems = 0; // gems collected so far, and how many the level has
let bonusAt = COIN_BONUS_EVERY;  // the coin count that earns the next heart container
let shots = [];                  // spears and sparks you have fired
let heroIndex = 0;               // which hero is highlighted on the select screen
let heroId = "thunder";          // the hero you are playing
let maxLives = STARTING_LIVES;   // how many hearts this hero can have
let charge = 0;                  // finisher charge, from 0 (empty) to 1 (ready)
let finFlash = 0;                // white screen flash during finishers
let bag = newBag();              // what is in your hotbar
let selected = 0;                // which hotbar slot is selected (0 is the first slot)
let toast = null;                // a short message at the top, like "SHIELD!"
let checkpoint = { x: 80, boss: 0, score: 0, coins: 0, gems: 0 };   // where you restart after losing
let camera = 0;                  // how far the world has scrolled
let shake = 0;                   // screen-shake time left
let lives, score, coinCount, totalCoins, poleBonus, stateTime, clock = 0;
let gen = 0;                     // goes up each time a game starts, so other devices know to rebuild the level
let levelFrom = 0;               // where the level was built from (a restart skips what you already beat)

// The team. Playing alone, it is one hero. With Play Together, setTeam() (section 12) fills it in.
heroes = [makeHero("solo", "You", "#ffe45e")];
loadHero(heroes[0]);

function overlap(a, b) {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

// Build the level from the LAYOUT list above. When you continue after losing,
// everything before `fromX` is skipped, because you already beat it.
function buildLevel(fromX) {
  levelFrom = fromX;
  solids = [];                   // things you can stand on or bump into
  hazards = [];                  // spikes: they hurt but aren't solid
  coins = [];
  items = [];
  arenas = [];
  enemies = [];
  gems = [];
  let boxCount = 0, coinTotal = 0;
  for (const item of LAYOUT) {
    const [kind, x] = item;
    const skip = x < fromX;
    if (kind === "boss") {
      arenas.push({ index: arenas.length, kind: item[2], left: x, right: x + ARENA_WIDTH, done: skip });
      if (!skip) {               // two platforms in each arena, for reaching high bosses
        for (const px of [x + 170, x + 530]) {
          solids.push({ kind: "plat", x: px, y: GROUND - 90, w: SIZES.plat.w, h: SIZES.plat.h, hurts: false });
        }
      }
      continue;
    }
    if (kind === "item") {
      if (!skip) items.push({ kind: item[2], x, y: GROUND - 42, free: false, vx: 0, vy: 0 });
      continue;
    }
    if (kind === "coins") {
      const [, , count, height] = item;
      coinTotal += count;
      if (skip) continue;
      for (let i = 0; i < count; i++) {
        const t = count > 1 ? i / (count - 1) : 0;
        coins.push({
          x: x + i * 34,
          y: GROUND - 28 - height * Math.sin(Math.PI * t),
          free: false, vx: 0, vy: 0,
        });
      }
      continue;
    }
    if (kind === "box" || kind === "float") boxCount++;
    if (skip) continue;
    const size = SIZES[kind];
    const thing = {
      kind, x, w: size.w, h: size.h, hurts: size.hurts,
      y: kind === "float" ? GROUND - 90 : GROUND - size.h,
    };
    (size.solid ? solids : hazards).push(thing);
  }
  totalCoins = coinTotal + boxCount * BOX_COINS + arenas.length * BOSS_COINS;
  placeFeatures(fromX);
  placeEnemies(fromX);
  placeGems(fromX);
}

// Special spots along the course that reward each hero's moves. A feature that something is in the way of is
// simply skipped (never moved), so every device builds the same course.
//   tower: stairs up to a tall wall, and a high ledge with coins (Web Runner climbs; flyers and web-slingers fly up)
//   sky:   a ledge high above the path (flying, slinging, or a friend's head plus a double jump)
//   cracks: cracked blocks that hold coins and a power-up (Big Smash punches them open; anyone's strong hits work)
function placeFeatures(fromX) {
  const rand = seededRandom(31415);
  arenas.forEach((arena, stage) => {            // one feature in each stage, in the stretch before its boss
    const start = stage === 0 ? 1200 : arenas[stage - 1].right + 300;
    const end = arena.left - 500;
    const planned = start + (end - start) * (0.2 + 0.5 * rand());
    const roll = rand();
    if (end - start < 700) return;
    // The course is busy: try this stage's feature, then the other kinds, in the first clear stretch of ground
    // (nearest the planned spot first).
    const spots = [];
    for (let at = start + 200; at <= end - 320; at += 40) spots.push(at);
    spots.sort((p, q) => Math.abs(p - planned) - Math.abs(q - planned));
    let type = -1, x = 0;
    for (let k = 0; k < 3 && type < 0; k++) {
      const t = (stage + k) % 3, width = t === 0 ? 280 : t === 1 ? 230 : 160;
      for (const at of spots) {
        const zone = { x: (t === 0 ? at - 200 : at) - 20, y: GROUND - 60, w: width + 40, h: 60 };
        // A tower may replace a rock, barrel, tree or spikes that is in its way (boxes hold coins: leave those).
        const stuck = (o) => !o.dead && o.y + o.h >= GROUND - 1 && overlap(zone, o);
        if (!solids.some((o) => stuck(o) && (t !== 0 || o.kind === "box")) && (t === 0 || !hazards.some((o) => overlap(zone, o)))) {
          if (t === 0) {
            solids = solids.filter((o) => !stuck(o));
            hazards = hazards.filter((o) => !overlap(zone, o));
          }
          type = t; x = at; break;
        }
      }
    }
    if (type < 0 || x < fromX) return;
    if (type === 0) {                                              // the tower
      solids.push({ kind: "rock", x: x - 190, y: GROUND - SIZES.rock.h, w: SIZES.rock.w, h: SIZES.rock.h, hurts: false });
      solids.push({ kind: "plat", x: x - 125, y: GROUND - 85, w: 100, h: 14, hurts: false });
      solids.push({ kind: "wall", x, y: GROUND - SIZES.wall.h, w: SIZES.wall.w, h: SIZES.wall.h, hurts: false });
      solids.push({ kind: "plat", x: x + 70, y: GROUND - 285, w: 170, h: 14, hurts: false });
      for (let i = 0; i < 7; i++) coins.push({ x: x + 90 + i * 24, y: GROUND - 285 - 24, free: false, vx: 0, vy: 0 });
      if (roll > 0.5) items.push({ kind: "heart", x: x + 155, y: GROUND - 330, free: false, vx: 0, vy: 0 });
      totalCoins += 7;
    } else if (type === 1) {                                       // a ledge in the sky
      solids.push({ kind: "plat", x, y: GROUND - 235, w: 150, h: 14, hurts: false });
      for (let i = 0; i < 6; i++) coins.push({ x: x + 22 + i * 21, y: GROUND - 235 - 24, free: false, vx: 0, vy: 0 });
      if (roll > 0.4) items.push({ kind: ["shield", "boots", "spear", "heart"][Math.floor(roll * 4) % 4], x: x + 75, y: GROUND - 285, free: false, vx: 0, vy: 0 });
      totalCoins += 6;
    } else {                                                       // cracked blocks
      solids.push({ kind: "crack", x, y: GROUND - SIZES.crack.h, w: SIZES.crack.w, h: SIZES.crack.h, hurts: false });
      if (roll > 0.5) solids.push({ kind: "crack", x: x + 70, y: GROUND - SIZES.crack.h, w: SIZES.crack.w, h: SIZES.crack.h, hurts: false });
      totalCoins += roll > 0.5 ? 20 : 10;
    }
  });
}

// A small random-number maker that gives the same numbers every time, so every device builds the same level.
function seededRandom(seed) {
  return function () {
    seed = (seed + 0x6D2B79F5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Is there a rock, barrel, tree, box or spike in the way along the ground here?
function groundBlocked(x, w) {
  const zone = { x, y: GROUND - 60, w, h: 60 };
  for (const o of solids) if (!o.dead && o.y + o.h >= GROUND - 1 && overlap(zone, o)) return true;
  for (const o of hazards) if (overlap(zone, o)) return true;
  return false;
}

// Scatter little enemies along the whole course. They get closer together and tougher kinds show up the
// further you go (progress 0 at the start, 1 at the pole). Nothing spawns near a boss arena.
function placeEnemies(fromX) {
  const rand = seededRandom(20261214);
  let x = 760;
  while (x < POLE_X - 500) {
    const t = x / POLE_X;
    const roll = rand(), spacing = rand(), pair = rand();
    const arena = arenas.find((a) => x > a.left - 340 && x < a.right + 160);
    if (arena) { x = arena.right + 200; continue; }
    // Which kinds can show up grows with progress: easy Grumblers first, then Buzzbots, Zap Turrets, Spikebacks.
    const pool = ["grumbler", "grumbler", "buzzbot"];
    if (t > 0.18) pool.push("zapper");
    if (t > 0.32) pool.push("spikeback", "buzzbot");
    if (t > 0.55) pool.push("zapper", "spikeback");
    const kind = pool[Math.min(pool.length - 1, Math.floor(roll * pool.length))];
    const T = ENEMY_TYPES[kind];
    const count = pair > 0.8 && t > 0.2 ? 2 : 1;     // sometimes a pair, a little later on
    for (let i = 0; i < count; i++) {
      const ex = x + i * 90;
      if (ex >= fromX && (T.fly || !groundBlocked(ex - 14, T.w + 28))) {
        enemies.push({
          kind, x: ex, y: T.fly ? GROUND - 105 - (i % 2) * 30 : GROUND - T.h, w: T.w, h: T.h, hp: T.hp,
          dir: i % 2 ? 1 : -1, home: ex, baseY: T.fly ? GROUND - 105 - (i % 2) * 30 : GROUND - T.h,
          t: roll * 10 + i, inv: 0, cd: 1.2 + spacing, flash: 0, dead: false,
          stage: arenas.filter((a) => a.right <= ex).length,    // how far along the course: tougher later
        });
      }
    }
    x += (430 - 200 * t) * (0.8 + 0.4 * spacing);   // from every ~430px early to every ~230px late
  }
}

// One hidden gem in each stage: it floats high above a small platform, a little off the path. Every hero
// can reach it with a jump from the platform (and flyers and web-slingers can get there in other ways).
function placeGems(fromX) {
  const rand = seededRandom(777);
  totalGems = 0;
  arenas.forEach((arena, i) => {
    const start = i === 0 ? 500 : arenas[i - 1].right + 220;
    const end = arena.left - 340;
    if (end - start < 300) return;
    let gx = start + (end - start) * (0.3 + 0.4 * rand());
    for (let tries = 0; tries < 6; tries++) {         // slide over if something is in the way
      if (!solids.some((o) => !o.dead && overlap({ x: gx - 70, y: GROUND - 260, w: 140, h: 260 }, o)) && !groundBlocked(gx - 70, 140)) break;
      gx += 110;
    }
    if (gx > end) return;
    totalGems++;
    if (gx < fromX) return;
    solids.push({ kind: "plat", x: gx - 50, y: GROUND - 80, w: SIZES.plat.w, h: SIZES.plat.h, hurts: false });
    gems.push({ x: gx, y: GROUND - 212 });
  });
}

// keepProgress = true means "continue from the last boss you beat".
function startGame(keepProgress) {
  if (!keepProgress) checkpoint = { x: 80, boss: 0, score: 0, coins: 0, gems: 0, heroes: {} };
  gen++;
  finFlash = 0;
  buildLevel(checkpoint.x);
  heroes.forEach((h, index) => asHero(h, () => {
    if (!keepProgress) heroId = HERO_IDS[heroIndex];   // a fresh game uses the hero you picked
    const saved = keepProgress && checkpoint.heroes && checkpoint.heroes[h.id];
    maxLives = saved && saved.maxLives ? saved.maxLives : HEROES[heroId].hearts;   // heart containers are kept
    charge = saved ? (saved.charge || 0) : 0;           // continuing keeps your finisher charge
    player = makePlayer(checkpoint.x + index * 30);
    // Continuing keeps what was in your hotbar when you beat the last boss.
    bag = saved ? { ...saved.bag } : newBag();
    selected = 0;
    shots = [];
    axes = [];
    toast = null;
    lives = maxLives;
    h.down = false;
    h.ready = false;
    h.grave = null;
    h.reviveT = 0;
    jumpPressed = false;       // don't count the key that started the game as a jump
    slamPressed = false;
    attackPressed = false;
    dashPressed = false;
    finisherPressed = false;
  }));
  particles = [];
  rings = [];
  projectiles = [];
  blasts = [];
  boss = null;
  currentArena = null;
  score = checkpoint.score;
  coinCount = checkpoint.coins;
  gemCount = checkpoint.gems || 0;
  bonusAt = (Math.floor(coinCount / COIN_BONUS_EVERY) + 1) * COIN_BONUS_EVERY;
  enemyShots = [];
  poleBonus = 0;
  camera = Math.max(0, checkpoint.x - 260);
  shake = 0;
  stateTime = 0;
  state = "play";
}

function makePlayer(x) {
  return {
    x, y: GROUND - 44, w: 26, h: 44,
    vx: 0, vy: 0, face: 1,
    onGround: true, standing: null,
    coyote: 0, jumpBuffer: 0,    // little grace periods that make jumping forgiving
    inv: 0, knockTime: 0, knockSpeed: 0,
    slamming: false,
    shield: false, boots: 0,     // power-ups that are running right now
    dashT: 0, dashCD: 0, dashDir: 1, sinceDash: 9, dashHit: false,
    cling: 0,                                    // clinging to a wall (Web Runner): -1 left, 1 right, 0 not
    flying: false, fuel: FLY_SECONDS, tapT: 9,   // flying (Thunder Hero, Iron Spark): fuel left, time since last jump tap
    web: null, webCD: 0,                         // web-slinging (Web Runner): the web's anchor {ax, ay, len}
    dx: 0, rideOn: null,                         // how far I moved this frame; the hero I'm standing on, if any
    airJumps: HEROES[heroId].airJumps,   // how many extra jumps you have in the air
    atkCD: 0, swing: null, combo: 0, comboT: 0,
    suit: 0, suitTime: 0, rCD: 0,   // the Nano Suit: armor points, seconds left, repulsor cooldown
    fin: null, rot: 0,              // fin = the finisher playing right now (or null); rot = spinning
    sliding: false, slideT: 0, finished: false,   // sliding down the pole at the end
  };
}

// ---------------------------------------------------------------------------
// 6. EFFECTS: sparks and rings that make hits and smashes feel good
// ---------------------------------------------------------------------------
function sparks(x, y, count, colors, speed = 260) {
  if (net.role === "host" && net.events.length < 40) net.events.push(["k", Math.round(x), Math.round(y), Math.min(count, 16), colors, speed]);
  for (let i = 0; i < count; i++) {
    const angle = Math.random() * Math.PI * 2;
    const v = speed * (0.3 + Math.random() * 0.7);
    particles.push({
      x, y, vx: Math.cos(angle) * v, vy: Math.sin(angle) * v - 120,
      life: 0.5 + Math.random() * 0.4, size: 3 + Math.random() * 4,
      color: colors[Math.floor(Math.random() * colors.length)],
    });
  }
}

// ---------------------------------------------------------------------------
// 6b. LITTLE ENEMIES, GEMS AND THE COIN BONUS
// ---------------------------------------------------------------------------
// Every attack in the game already calls strikeBoss(rect, damage). It now also calls hitEnemies, so hammers,
// shields, beams, webs, fists, dashes and finishers all work on little enemies too.
function hitEnemies(rect, dmg) {
  let hit = false;
  for (const e of enemies) {
    if (e.dead || e.inv > 0 || !overlap(rect, e)) continue;
    damageEnemy(e, dmg);
    hit = true;
  }
  if (dmg >= 2) {                                // a strong hit breaks a cracked block open
    for (const c of solids) if (c.kind === "crack" && !c.dead && overlap(rect, c)) { breakCrack(c); hit = true; }
  }
  const before = enemyShots.length;
  enemyShots = enemyShots.filter((z) => !overlap(rect, { x: z.x - 7, y: z.y - 7, w: 14, h: 14 }));   // swat zaps away
  return hit || enemyShots.length < before;
}

// A cracked block bursts into coins, and always holds a power-up.
function breakCrack(c) {
  if (c.dead) return;
  c.dead = true;
  const cx = c.x + c.w / 2, cy = c.y + c.h / 2;
  for (let i = 0; i < 10; i++) {
    coins.push({ x: cx, y: cy, free: true, vx: (Math.random() - 0.5) * 360, vy: -300 - Math.random() * 260 });
  }
  const kinds = ["heart", "shield", "boots", "spear", "blaster"];
  items.push({ kind: kinds[Math.floor(Math.random() * kinds.length)], x: cx, y: cy, free: true, vx: (Math.random() - 0.5) * 100, vy: -420 });
  sparks(cx, cy, 20, ["#b8b2a6", "#ffffff", "#ffd36b"], 280);
  rings.push({ x: cx, y: cy, r: 12, life: 0.4, color: "#ffe45e" });
  shake = 0.25;
  sounds.smash();
}

// The solid thing right beside the hero in this direction (a wall to cling to), if any.
function wallBeside(dir) {
  if (!dir) return null;
  const p = player;
  const probe = { x: dir > 0 ? p.x + p.w : p.x - 4, y: p.y + 4, w: 4, h: p.h - 8 };
  for (const o of solids) {
    if (o.dead || o.h < 30 || o.kind === "plat") continue;
    if (overlap(probe, o)) return o;
  }
  return null;
}

function damageEnemy(e, dmg) {
  if (e.dead) return;
  e.hp -= dmg;
  e.inv = 0.22;
  e.flash = 0.15;
  const T = ENEMY_TYPES[e.kind];
  if (e.hp > 0) { sounds.smash(); sparks(e.x + e.w / 2, e.y + e.h / 2, 6, ["#ffffff", "#ffe45e"], 160); return; }
  e.dead = true;
  score += T.points;
  sounds.smash();
  sparks(e.x + e.w / 2, e.y + e.h / 2, 14, ["#ffffff", "#ffe45e", "#ff9f43"], 240);
  rings.push({ x: e.x + e.w / 2, y: e.y + e.h / 2, r: 8, life: 0.3, color: "#ffffff" });
  for (let i = 0; i < T.coins; i++) {            // a burst of coins
    coins.push({ x: e.x + e.w / 2, y: e.y + e.h / 2, free: true, vx: (Math.random() - 0.5) * 260, vy: -260 - Math.random() * 160 });
  }
  if (Math.random() < 0.08) items.push({ kind: "heart", x: e.x + e.w / 2, y: e.y, free: true, vx: 0, vy: -380 });
}

function enemyBlocked(e) {
  const zone = { x: e.x, y: e.y, w: e.w, h: e.h };
  for (const o of solids) if (!o.dead && o.y + o.h >= GROUND - 1 && overlap(zone, o)) return true;
  for (const o of hazards) if (overlap(zone, o)) return true;
  return false;
}

function nearestHeroTo(x) {
  let best = null;
  for (const h of heroes) {
    if (h.down || !h.player) continue;
    if (!best || Math.abs(h.player.x - x) < Math.abs(best.x - x)) best = h.player;
  }
  return best;
}

function updateEnemies(dt) {
  const lo = camera - 300, hi = camera + WIDTH + 300;
  for (const e of enemies) {
    if (e.dead || e.x < lo || e.x > hi) continue;
    const T = ENEMY_TYPES[e.kind];
    e.t += dt;
    if (e.inv > 0) e.inv -= dt;
    if (e.flash > 0) e.flash -= dt;
    if (T.shoots) {                              // the Zap Turret turns toward you and fires now and then
      const target = nearestHeroTo(e.x);
      if (target) e.dir = target.x + target.w / 2 < e.x + e.w / 2 ? -1 : 1;
      e.cd -= dt;
      if (target && e.cd <= 0 && Math.abs(target.x - e.x) < 460 && e.x > camera && e.x < camera + WIDTH) {
        e.cd = Math.max(1.2, 2.6 - 0.12 * (e.stage || 0));      // turrets fire sooner in later worlds
        const sx = e.x + e.w / 2 + e.dir * 18, sy = e.y + 14;
        const dx = target.x + target.w / 2 - sx, dy = target.y + 20 - sy;
        const len = Math.max(1, Math.hypot(dx, dy));
        const fast = ENEMY_SHOT_SPEED * (1 + 0.03 * (e.stage || 0));
        if (enemyShots.length < 16) enemyShots.push({ x: sx, y: sy, vx: (dx / len) * fast, vy: (dy / len) * fast * 0.6, life: 3 });
        sounds.dash();
      }
      continue;
    }
    const oldX = e.x;
    e.x += e.dir * T.speed * (1 + STAGE_RAMP * (e.stage || 0)) * dt;
    if (T.fly) e.y = e.baseY + Math.sin(e.t * 3) * 28;
    if (Math.abs(e.x - e.home) > T.range || (!T.fly && enemyBlocked(e))) {
      e.x = oldX;
      e.dir = -e.dir;
    }
  }
  enemies = enemies.filter((e) => !e.dead);

  for (const z of enemyShots) {                  // zaps fly straight, hurt the first hero they touch, and fizzle
    z.x += z.vx * dt;
    z.y += z.vy * dt;
    z.life -= dt;
    for (const h of heroes) {
      if (h.down || !h.player || z.life <= 0) continue;
      if (overlap(h.player, { x: z.x - 6, y: z.y - 6, w: 12, h: 12 })) {
        asHero(h, hurtPlayer);
        z.life = 0;
      }
    }
    if (z.y > GROUND) z.life = 0;
  }
  enemyShots = enemyShots.filter((z) => z.life > 0 && z.x > camera - 80 && z.x < camera + WIDTH + 80);
}

// A hero touching an enemy: land on its head to squash it, or get hurt from the side.
function checkEnemyContact(oldBottom) {
  const p = player;
  for (const e of enemies) {
    if (e.dead || !overlap(p, e)) continue;
    const T = ENEMY_TYPES[e.kind];
    if (p.dashT > 0 || p.fin) { damageEnemy(e, 2); continue; }       // dashing and finishers plow right through
    const above = p.vy > 0 && oldBottom <= e.y + 18;
    if (above && (!T.spiky || p.slamming)) {
      damageEnemy(e, p.slamming ? 2 : 1);
      p.y = e.y - p.h;
      p.vy = (keys[" "] || keys["arrowup"] || keys["w"]) ? -640 : -470;   // bounce! hold jump to bounce higher
      p.onGround = false;
      p.slamming = false;
      p.airJumps = Math.max(p.airJumps, 1);
      continue;
    }
    if (e.inv <= 0) hurtPlayer();
  }
}

// Every 100 coins, everyone on the team earns a heart container (up to 6) and a heart.
function updateCoinBonus() {
  while (coinCount >= bonusAt) {
    bonusAt += COIN_BONUS_EVERY;
    for (const h of heroes) {
      asHero(h, () => {
        if (maxLives < MAX_HEARTS) maxLives++;
        if (!h.down) lives = Math.min(maxLives, lives + 1);
        showToast(COIN_BONUS_EVERY + " COINS!  +1 HEART");
      });
    }
    sounds.power();
  }
}

// ---------------------------------------------------------------------------
// 7. HURTING AND BREAKING
// ---------------------------------------------------------------------------
function hurtPlayer() {
  if (player.inv > 0 || player.dashT > 0 || player.fin || player.sliding || cur.down || state !== "play") return;
  if (player.suit > 0) {         // the Nano Suit's armor takes the hit instead of you
    player.suit--;
    player.inv = 1.0;
    shake = 0.2;
    sounds.smash();
    sparks(player.x + player.w / 2, player.y + player.h / 2, 16, ["#e8453c", "#ffd23f", "#ffffff"]);
    if (player.suit === 0) { player.suitTime = 0; showToast("Nano Suit destroyed!"); }
    else showToast("Armor hit!  " + player.suit + " left");
    return;
  }
  if (player.shield) {           // the shield soaks up the hit and breaks
    player.shield = false;
    player.inv = 1.0;
    shake = 0.15;
    sounds.smash();
    sparks(player.x + player.w / 2, player.y + player.h / 2, 16, ["#7aa8ff", "#ffffff"]);
    showToast("Shield broke!");
    return;
  }
  lives--;
  player.web = null;
  player.inv = INVINCIBLE_SECONDS;
  player.vy = -380;
  player.knockTime = 0.25;
  player.knockSpeed = -player.face * 220;   // bounce backwards
  player.slamming = false;
  shake = 0.25;
  sparks(player.x + player.w / 2, player.y + player.h / 2, 14, ["#ff5d5d", "#ffd36b"]);
  if (lives <= 0) {
    knockOut(cur);
  } else {
    sounds.hurt();
  }
}

// A hero is out of hearts. They stay down (a grave marks the spot) until a teammate stands
// there for a moment, or a boss is beaten. If every hero is down, the game is over.
function knockOut(h) {
  h.down = true;
  h.reviveT = 0;
  h.grave = { x: player.x + player.w / 2, y: groundUnder(player) };
  shots = [];                    // nothing should stay frozen in the air
  axes = [];
  player.fin = null;
  player.swing = null;
  player.slamming = false;
  if (heroes.every((o) => o.down)) {
    state = "over";
    stateTime = 0;
    sounds.over();
  } else {
    sounds.hurt();
  }
}

// The height of whatever is under a hero (a platform top, or the grass).
function groundUnder(p) {
  let y = GROUND;
  for (const s of solids) {
    if (!s.dead && s.y >= p.y + p.h - 4 && s.y < y && p.x < s.x + s.w && p.x + p.w > s.x) y = s.y;
  }
  return y;
}

// Bring a downed hero back with one heart, at their grave (or at `atX`, if given).
function reviveHero(h, atX) {
  asHero(h, () => {
    h.down = false;
    h.reviveT = 0;
    lives = 1;
    player.x = (atX === undefined ? h.grave.x : atX) - player.w / 2;
    player.y = h.grave.y - player.h;
    player.vx = 0;
    player.vy = 0;
    player.knockTime = 0;
    player.inv = 1.5;
    sparks(player.x + player.w / 2, player.y + player.h / 2, 18, ["#7dff9a", "#ffffff"]);
    rings.push({ x: player.x + player.w / 2, y: player.y + player.h, r: 10, life: 0.5, color: "#7dff9a" });
    showToast("You're back!");
    sounds.power();
  });
}

function updateRevives(dt) {
  for (const h of heroes) {
    if (!h.down || !h.grave) continue;
    const near = heroes.some((o) => !o.down && Math.abs(o.player.x + o.player.w / 2 - h.grave.x) < 55 &&
      Math.abs(o.player.y + o.player.h - h.grave.y) < 90);
    h.reviveT = near ? h.reviveT + dt : Math.max(0, h.reviveT - dt);
    if (h.reviveT >= REVIVE_SECONDS) reviveHero(h);
    else if (!currentArena && h.grave.x < camera + 10) reviveHero(h, camera + 40);   // the team moved on: rejoin at the screen edge
  }
}

// Smash a box: it disappears and coins burst out of it.
function breakBox(box) {
  if (box.dead) return;
  box.dead = true;
  const cx = box.x + box.w / 2;
  const cy = box.y + box.h / 2;
  for (let i = 0; i < BOX_COINS; i++) {
    coins.push({
      x: cx, y: cy, free: true,
      vx: (Math.random() - 0.5) * 320,
      vy: -300 - Math.random() * 250,
    });
  }
  dropItemFromBox(cx, cy);
  sparks(cx, cy, 16, ["#c98a3c", "#ffd36b", "#8a5a22"]);
  rings.push({ x: cx, y: cy, r: 10, life: 0.35, color: "#ffe45e" });
  shake = 0.2;
  sounds.smash();
}

// ---------------------------------------------------------------------------
// 8. UPDATE: the rules of the game, run many times per second
// ---------------------------------------------------------------------------
function update(dt) {
  clock += dt;
  stateTime += dt;

  if (state === "play") {
    for (const h of heroes) {
      if (h.down) continue;      // a downed hero just waits at their grave
      asHero(h, () => { updatePlayer(dt); updateAxes(dt); updateShots(dt); });
    }
    updateRevives(dt);
    updateEnemies(dt);
    updateCoinBonus();
    updateBoss(dt);
    // Everyone still up has slid down the pole: the level is won.
    const up = heroes.filter((h) => !h.down);
    if (up.length > 0 && up.every((h) => h.player.finished)) {
      state = "win";
      stateTime = 0;
    }
  }
  if (toast) toast.time -= dt;
  for (const h of heroes) if (h !== cur && h.toast) h.toast.time -= dt;
  if (state === "play" || state === "over" || state === "win") {
    updateCoins(dt);
    updateEffects(dt);
  }

  // The camera follows the hero who is furthest ahead, but never shows past the ends of the level.
  // During a boss fight the camera locks onto the arena instead.
  const ahead = heroes.filter((h) => !h.down && h.player);
  const lead = (ahead.length ? ahead : heroes.filter((h) => h.player)).reduce((m, h) => Math.max(m, h.player.x), -1);
  const target = currentArena ? currentArena.left
    : Math.max(0, Math.min(LEVEL_WIDTH - WIDTH, lead >= 0 ? lead - 260 : 0));
  camera += (target - camera) * Math.min(1, dt * 8);
  if (shake > 0) shake -= dt;
  storeHero(cur);                // button presses only count for one frame: clear them for everyone
  for (const h of heroes) h.jumpPressed = h.slamPressed = h.attackPressed = h.dashPressed = h.finisherPressed = false;
  loadHero(cur);
}

function updatePlayer(dt) {
  const p = player;
  const startX = p.x;
  const ride = p.rideOn;         // the teammate I was standing on last frame
  p.rideOn = null;
  p.dx = 0;
  if (p.sliding) {               // grabbed the pole: slide down it
    updateSlide(dt);
    jumpPressed = slamPressed = attackPressed = dashPressed = finisherPressed = false;
    return;
  }
  if (p.inv > 0) p.inv -= dt;
  if (p.boots > 0) p.boots -= dt;
  if (p.dashCD > 0) p.dashCD -= dt;
  if (p.suit > 0) {              // the Nano Suit powers down after a while
    p.suitTime -= dt;
    if (p.suitTime <= 0) { p.suit = 0; showToast("Nano Suit powered down"); }
  }
  if (p.comboT > 0) p.comboT -= dt;
  p.tapT += dt;
  if (p.webCD > 0) p.webCD -= dt;
  if (ride && p.onGround) p.x += ride.dx || 0;     // standing on a teammate's head: ride along with them

  // --- Finisher: hold Z to charge, press Z when it is ready ---
  if (p.fin) {                   // a finisher is playing: it moves the hero, nothing else happens
    updateFinisher(dt);
    jumpPressed = false;
    slamPressed = false;
    attackPressed = false;
    dashPressed = false;
    finisherPressed = false;
    return;
  }
  updateCharge(dt);

  // --- Attacking or using the item in the selected hotbar slot (press X) ---
  handleAttack(dt);

  // --- Running left and right ---
  const direction = (keys["arrowright"] || keys["d"] ? 1 : 0) - (keys["arrowleft"] || keys["a"] ? 1 : 0);
  if (direction !== 0) p.face = direction;
  tryDash(direction);            // Shift or C
  if (p.knockTime > 0) {
    p.knockTime -= dt;
    p.vx = p.knockSpeed;         // being bounced backwards: no steering
  } else if (p.web && !p.onGround) {
    p.vx += direction * SLING_PULL * dt;        // swinging: steer a little, but keep the swing's speed
  } else {
    const speed = RUN_SPEED * HEROES[heroId].speed * (p.boots > 0 ? BOOTS_SPEED : 1);
    p.vx += (direction * speed - p.vx) * Math.min(1, dt * 14);
  }
  if (p.dashT > 0) {             // dashing: super fast, and nothing can hurt you
    p.dashT -= dt;
    p.vx = p.dashDir * DASH_SPEED * (HEROES[heroId].dashSpeed || 1);
    p.sinceDash = 0;
    sparks(p.x + p.w / 2 - p.dashDir * 10, p.y + 22, 1, ["#9ad7ff", "#ffffff"], 60);
  } else {
    p.sinceDash += dt;
  }

  // --- Flying: double-tap Up (or Jump) to take off, again to land ---
  if (jumpPressed && HEROES[heroId].fly && p.knockTime <= 0) {
    if (p.flying) {              // a quick second tap lands; a lone tap in the air is just "climb"
      if (p.tapT < FLY_TAP_TIME) p.flying = false;
      jumpPressed = false;
    } else if (p.tapT < FLY_TAP_TIME && p.fuel > 0.5) {
      p.flying = true; p.vy = Math.min(p.vy, 0); p.jumpBuffer = 0; p.slamming = false; p.onGround = false; p.coyote = 0;
      jumpPressed = false;                       // this tap is the takeoff, not another jump
      sounds.dash();
      rings.push({ x: p.x + p.w / 2, y: p.y + p.h, r: 8, life: 0.35, color: heroId === "iron" ? "#ffb347" : "#ffe45e" });
    }
    p.tapT = 0;
  } else if (jumpPressed) p.tapT = 0;
  if (p.flying) {
    p.fuel -= dt;
    if (p.fuel <= 0) { p.fuel = 0; p.flying = false; showToast("Out of fuel! Land to refill"); }
  } else if (p.onGround) p.fuel = Math.min(FLY_SECONDS, p.fuel + dt * FLY_REFILL);
  if (HEROES[heroId].sling) updateSling(dt);

  // --- Jumping (with a little forgiveness: coyote time and jump buffer) ---
  p.coyote = p.onGround ? 0.1 : p.coyote - dt;
  p.jumpBuffer = jumpPressed ? 0.12 : p.jumpBuffer - dt;
  if (p.flying) {
    p.jumpBuffer = 0;            // flying: Up climbs instead of jumping
  } else if (p.jumpBuffer > 0 && p.coyote > 0 && p.knockTime <= 0) {
    p.vy = -JUMP_POWER * HEROES[heroId].jump;
    p.jumpBuffer = 0;
    p.coyote = 0;
    p.onGround = false;
    sounds.jump();
  } else if (jumpPressed && !p.onGround && p.coyote <= 0 && p.airJumps > 0 && p.knockTime <= 0) {
    p.vy = -JUMP_POWER * 0.88 * HEROES[heroId].jump;   // a second jump in mid-air!
    p.airJumps--;
    p.jumpBuffer = 0;
    p.slamming = false;
    sounds.jump();
    rings.push({ x: p.x + p.w / 2, y: p.y + p.h, r: 8, life: 0.3, color: "#ffffff" });
    sparks(p.x + p.w / 2, p.y + p.h, 6, ["#ffffff", "#9ad7ff"], 120);
  }
  // Let go of jump early = short hop. Hold it = full jump.
  const jumpHeld = keys[" "] || keys["arrowup"] || keys["w"];
  if (!jumpHeld && p.vy < -SHORT_HOP && !p.slamming) p.vy = -SHORT_HOP;

  // --- Hammer slam (press down) ---
  if (slamPressed && !p.flying) {
    const box = p.standing;
    if (p.onGround && box && !box.dead && (box.kind === "box" || box.kind === "float")) {
      breakBox(box);             // standing on a box? smash it!
      p.vy = -150;
      p.onGround = false;
    } else if (!p.onGround) {
      p.slamming = true;
      p.vy = Math.max(p.vy, SLAM_SPEED);
    }
  }

  // --- Move sideways, then fix any bumps ---
  p.x += p.vx * dt;
  if (p.x < 0) p.x = 0;
  if (heroes.length > 1 && !currentArena) p.x = Math.max(p.x, camera + 2);   // a team can't leave anyone behind off-screen
  if (currentArena) {            // invisible walls keep you inside the boss arena
    p.x = Math.max(currentArena.left, Math.min(p.x, currentArena.right - p.w));
  }
  for (const s of solids) {
    if (s.dead || !overlap(p, s)) continue;
    if (s.hurts) hurtPlayer();
    // push the hero back out of the side of the thing
    if (p.vx > 0 || (p.vx === 0 && p.x < s.x)) p.x = s.x - p.w;
    else p.x = s.x + s.w;
    p.vx = 0;
  }

  // --- Fall (or rise), then land on things ---
  const wall = HEROES[heroId].climb && !p.flying && !p.web && p.knockTime <= 0 && p.dashT <= 0 ? wallBeside(direction) : null;
  const upKey = keys["arrowup"] || keys["w"], downKey = keys["arrowdown"] || keys["s"];
  if (wall && (!p.onGround || upKey)) {          // Web Runner: hold toward a wall to cling, Up/Down to climb
    if (jumpPressed) {                           // jump to kick off the wall
      p.cling = 0; p.vx = -direction * 340; p.vy = -600; p.face = -direction;
      p.knockTime = 0.15; p.knockSpeed = p.vx;        // a short push away, even if you keep holding toward the wall
      p.airJumps = Math.max(p.airJumps, 1); p.onGround = false; jumpPressed = false; p.jumpBuffer = 0;
      sounds.jump();
    } else {
      p.cling = direction; p.face = direction; p.slamming = false; p.airJumps = Math.max(p.airJumps, 1);
      p.vx = 0;
      p.vy += (((downKey ? 1 : 0) - (upKey ? 1 : 0)) * 150 - p.vy) * Math.min(1, dt * 12);
      if (upKey && p.y + p.h <= wall.y + 14) {   // reached the top: pull up onto it
        p.y = wall.y - p.h;
        p.x = direction > 0 ? wall.x + 3 : wall.x + wall.w - p.w - 3;
        p.vy = 0; p.cling = 0; p.onGround = true; p.standing = wall;
      }
    }
  } else p.cling = 0;
  if (p.cling) {
    // clinging: no gravity (the speed was set above)
  } else if (p.flying) {                // flying: Up climbs, Down dives, otherwise hover
    const up = keys["arrowup"] || keys[" "] || keys["w"] ? 1 : 0;
    const down = keys["arrowdown"] || keys["s"] ? 1 : 0;
    p.vy += ((down - up) * FLY_SPEED - p.vy) * Math.min(1, dt * 10);
    if (p.dashT > 0) p.vy = 0;
  } else {
    p.vy = p.dashT > 0 ? 0 : Math.min(p.vy + GRAVITY * dt, 1100);   // no falling while dashing
  }
  const oldBottom = p.y + p.h;   // where the feet were, to tell a stomp from a bump
  p.y += p.vy * dt;
  if (p.y < 0) { p.y = 0; if (p.vy < 0) p.vy = 0; }                  // the top of the screen is the sky's limit
  p.onGround = false;
  p.standing = null;
  for (const s of solids) {
    if (s.dead || !overlap(p, s)) continue;
    if (p.vy >= 0) {             // coming down: land on top
      p.y = s.y - p.h;
      land(s);
      p.standing = s;
    } else {                     // going up: bonk head on the bottom
      p.y = s.y + s.h;
      p.vy = 0;
    }
  }
  if (p.y + p.h >= GROUND) {
    p.y = GROUND - p.h;
    land(null);
  }
  // Teammates are platforms too: land on a friend's head and ride on their shoulders.
  if (p.vy >= 0 && !p.onGround) {
    for (const o of heroes) {
      const q = o.player;
      if (o === cur || o.down || !q || q.sliding || q.finished || q.fin) continue;
      const tolerance = 14 + Math.max(0, -q.vy) * dt;                // a rising friend still counts
      if (overlap(p, q) && oldBottom <= q.y + tolerance) {
        p.y = q.y - p.h;
        land(null);
        p.rideOn = q;
        break;
      }
    }
  }
  if (p.web) applyRope();        // a taut web pulls a swinging hero back

  if (p.onGround) p.airJumps = HEROES[heroId].airJumps;  // landing gives your air jump back
  updateSwing(dt);

  // --- Spikes ---
  for (const h of hazards) {
    // The danger zone is a bit smaller than the picture, to be fair.
    const zone = { x: h.x + 6, y: h.y + 6, w: h.w - 12, h: h.h - 6 };
    if (overlap(p, zone)) hurtPlayer();
  }

  // --- Bosses ---
  checkBossContact(oldBottom);
  checkEnemyContact(oldBottom);
  checkArenaTrigger();

  // --- Coins ---
  const cx = p.x + p.w / 2, cy = p.y + p.h / 2;
  coins = coins.filter((c) => {
    if (Math.abs(c.x - cx) < 24 && Math.abs(c.y - cy) < 30) {
      coinCount++;
      score += COIN_POINTS;
      sounds.coin();
      sparks(c.x, c.y, 4, ["#ffe45e", "#fff"], 120);
      return false;
    }
    return true;
  });

  // --- Hidden gems ---
  gems = gems.filter((g) => {
    if (Math.abs(g.x - cx) < 28 && Math.abs(g.y - cy) < 36) {
      gemCount++;
      score += GEM_POINTS;
      sounds.power();
      sparks(g.x, g.y, 18, ["#7fe3ff", "#ffffff", "#c58bff"], 260);
      rings.push({ x: g.x, y: g.y, r: 10, life: 0.5, color: "#7fe3ff" });
      showToast("GEM " + gemCount + " of " + totalGems + "!  +" + GEM_POINTS);
      return false;
    }
    return true;
  });

  // --- Power-up orbs ---
  items = items.filter((it) => {
    if (Math.abs(it.x - cx) < 26 && Math.abs(it.y - cy) < 34) { applyItem(it.kind); return false; }
    return true;
  });

  // --- The pole at the end ---
  if (p.x + p.w > POLE_X && p.x < POLE_X + 12) {
    p.sliding = true;
    p.slideT = 0;
    p.x = POLE_X - p.w + 2;
    p.vx = 0;
    p.vy = 0;
    p.slamming = false;
    const bonus = Math.max(1, Math.round((GROUND - (p.y + p.h)) / 25)) * 100;
    poleBonus += bonus;
    score += bonus;
    sounds.win();
  }

  p.dx = p.x - startX;
  jumpPressed = false;
  slamPressed = false;
  attackPressed = false;
  dashPressed = false;
  finisherPressed = false;
}

// ---- Web-slinging (Web Runner). Hold F: a web shoots up and ahead, sticks, and you swing on it. ----
function updateSling(dt) {
  const p = player;
  if (p.web) {
    // A web from the ground is too long to swing freely (the floor is in the way), so it reels in to a swingable
    // length: a quick zip up toward the anchor, then the swing.
    if (p.web.len > p.web.target) p.web.len = Math.max(p.web.target, p.web.len - 520 * dt);
    if (!keys["f"] || jumpPressed || p.knockTime > 0 || p.sliding) {   // let go (F up, or Jump): keep all the speed and fly!
      p.web = null;
      p.webCD = 0.12;
      if (!p.onGround) p.airJumps = Math.max(p.airJumps, 1);   // a web release gives you a jump to follow it with
    }
    return;
  }
  if (!keys["f"] || p.webCD > 0 || p.knockTime > 0 || p.dashT > 0 || p.flying) return;
  // Shoot toward up and ahead; stick to the first thing it touches, or to the sky.
  const dir = p.face || 1;
  const ox = p.x + p.w / 2, oy = p.y + 12;
  const vx = dir * 0.72, vy = -0.69;
  let hit = null;
  for (let d = 70; d <= SLING_REACH && !hit; d += 10) {
    const x = ox + vx * d, y = oy + vy * d;
    if (y < 30) break;
    for (const sd of solids) {
      if (!sd.dead && x > sd.x && x < sd.x + sd.w && y > sd.y && y < sd.y + sd.h) { hit = { ax: x, ay: y }; break; }
    }
    if (!hit && boss && !boss.dead && x > boss.x && x < boss.x + boss.w && y > boss.y && y < boss.y + boss.h) hit = { ax: x, ay: y };
  }
  const reach = Math.min(SLING_REACH, Math.max(150, hit ? Math.hypot(hit.ax - ox, hit.ay - oy) : 260));
  const ax = hit ? hit.ax : ox + vx * reach;
  const ay = Math.max(40, hit ? hit.ay : oy + vy * reach);
  const length = Math.max(90, Math.hypot(ax - ox, ay - oy));
  p.web = { ax, ay, len: length, target: Math.max(90, Math.min(length, GROUND - 40 - ay)) };
  p.vx += dir * 160;             // thwip! a little pull to get the swing going
  p.vy = Math.min(p.vy, 0) - 170;
  p.onGround = false;
  p.slamming = false;
  sounds.jump();
  sparks(ox, oy, 5, ["#ffffff", "#cfe6ff"], 140);
}

// A web is a rope: it can't stretch, but it can go slack. Pull the hero back to the rope's length and
// cancel the part of their speed that points away from the anchor. That is what makes it swing.
function applyRope() {
  const p = player, w = p.web;
  const cx = p.x + p.w / 2, cy = p.y + 12;
  const dist = Math.hypot(cx - w.ax, cy - w.ay);
  if (dist <= w.len || dist === 0) return;
  const nx = (cx - w.ax) / dist, ny = (cy - w.ay) / dist;
  p.x -= nx * (dist - w.len);
  p.y -= ny * (dist - w.len);
  const away = p.vx * nx + p.vy * ny;
  if (away > 0) { p.vx -= nx * away; p.vy -= ny * away; }
}

// Called when the hero touches down on something (or the ground when s is null).
function land(s) {
  const p = player;
  const wasSlamming = p.slamming;
  p.vy = 0;
  p.onGround = true;
  p.flying = false;              // touching down ends a flight
  if (wasSlamming) {
    p.slamming = false;
    shake = 0.3;
    sounds.slam();
    rings.push({ x: p.x + p.w / 2, y: p.y + p.h, r: 10, life: 0.4, color: "#9ad7ff" });
    sparks(p.x + p.w / 2, p.y + p.h, 10, ["#9ad7ff", "#ffffff", "#ffe45e"]);
    if (s && (s.kind === "box" || s.kind === "float")) breakBox(s);
    if (HEROES[heroId].weapon === "fists") {     // Big Smash: the slam shakes the ground and hurts a nearby boss
      strikeBoss({ x: p.x + p.w / 2 - 130, y: p.y + p.h - 50, w: 260, h: 50 }, DAMAGE.quake, 0.7);
      rings.push({ x: p.x + p.w / 2, y: p.y + p.h, r: 30, life: 0.5, color: "#8dff7a" });
      for (const c of solids) {                  // the quake cracks open nearby blocks
        if (c.kind === "crack" && !c.dead && Math.abs(c.x + c.w / 2 - (p.x + p.w / 2)) < 150 && Math.abs(c.y + c.h - (p.y + p.h)) < 6) breakCrack(c);
      }
    }
    // The shockwave also smashes boxes right next to you.
    for (const b of solids) {
      if ((b.kind === "box" || b.kind === "float") && !b.dead &&
          Math.abs(b.x + b.w / 2 - (p.x + p.w / 2)) < 70 && Math.abs(b.y + b.h - (p.y + p.h)) < 4) {
        breakBox(b);
      }
    }
  }
}

function updateSlide(dt) {
  const p = player;
  p.slideT += dt;
  p.y += 170 * dt;               // slide down the pole
  if (p.y + p.h >= GROUND) {
    p.y = GROUND - p.h;
    if (p.slideT > 0.6) p.finished = true;
  }
}

function updateCoins(dt) {
  for (const c of [...coins, ...items]) {      // loose coins and loose power-ups fall the same way
    if (!c.free) continue;
    c.vy += GRAVITY * 0.7 * dt;
    const oldY = c.y;
    c.x += c.vx * dt;
    c.y += c.vy * dt;
    c.vx *= 1 - Math.min(1, dt * 1.5);
    // land on the ground or on top of solid things
    if (c.vy > 0) {
      let floor = GROUND - 12;
      for (const s of solids) {
        if (!s.dead && c.x > s.x && c.x < s.x + s.w && oldY + 12 <= s.y + 2) floor = Math.min(floor, s.y - 12);
      }
      if (c.y >= floor) { c.y = floor; c.vy = 0; c.vx = 0; c.free = false; }
    }
  }
}

function updateEffects(dt) {
  if (finFlash > 0) finFlash -= dt * 2.5;
  for (const f of particles) {
    f.x += f.vx * dt;
    f.y += f.vy * dt;
    f.vy += 700 * dt;
    f.life -= dt;
  }
  particles = particles.filter((f) => f.life > 0);
  for (const r of rings) { r.r += 260 * dt; r.life -= dt; }
  rings = rings.filter((r) => r.life > 0);
}

// ---------------------------------------------------------------------------
// 8A. THE HOTBAR, WEAPONS, MOVES AND POWER-UPS
//
//   HOTBAR (like Minecraft): 7 slots. Press 1-7, Q/E or the mouse wheel to pick
//   a slot, then press X to use whatever is in it.
//     1 Thunder Hammer  swing it! Tap X three times for a combo
//     2 Storm Axe       throw it: it flies out and comes back like a boomerang
//     3 Thunder Spear   a fast, hard-hitting throw. Limited number of spears
//     4 Spark Blaster   hold X to fire tiny sparks. Weak, but quick
//     5 Shield          use one to block the next hit
//     6 Speed Boots     use one to run faster for a while
//     7 Heart Potion    use one to get a heart back
//
//   MOVES: Space twice = double jump. Shift = dash. Dash then X = Thunder Dash.
//   How much damage each thing does is in the DAMAGE list at the top of the file.
// ---------------------------------------------------------------------------
const HOTBAR = ["hammer", "axe", "spear", "blaster", "shield", "boots", "heart", "nano", "sword"];

function newBag() {
  return { hammer: 1, axe: 0, spear: 0, blaster: 0, shield: 0, boots: 0, heart: 0, nano: 0, sword: 0, ...HEROES[heroId].start };
}
const ITEM_NAMES = {
  hammer: "Thunder Hammer", axe: "Storm Axe", spear: "Thunder Spear", blaster: "Spark Blaster",
  shield: "Shield", boots: "Speed Boots", heart: "Heart Potion",
  nano: "Nano Suit", sword: "Sword of Doom",
};
const ITEM_COLORS = {
  hammer: "#aab4c4", axe: "#6fd3ff", spear: "#ffd23f", blaster: "#c58bff",
  shield: "#7aa8ff", boots: "#ffb347", heart: "#ff5d7a",
  nano: "#e8453c", sword: "#a55bff",
};
// How many you get from one orb
const PICKUP_AMOUNT = { axe: 1, spear: 3, blaster: 30, shield: 1, boots: 1, heart: 1, nano: 1, sword: 1 };

const BOOTS_SECONDS = 12;
const BOOTS_SPEED = 1.4;         // 1.4 = 40% faster
const AXE_RANGE_TIME = 0.42;     // how long the axe flies outward before turning back
const AXE_SPEED = 540;

// The hammer combo: tap X again before the combo timer runs out for the next hit.
const COMBO = [
  null,
  { dur: 0.20, reach: 48, dmg: DAMAGE.hammer1 },
  { dur: 0.20, reach: 54, dmg: DAMAGE.hammer2 },
  { dur: 0.32, reach: 72, dmg: DAMAGE.hammer3 },        // the big finisher
  { dur: 0.30, reach: 92, dmg: DAMAGE.dashStrike },     // Thunder Dash
];

function showToast(text, seconds = 2.6) { toast = { text, time: seconds }; }

function takeCoin(c) {
  coinCount++;
  score += COIN_POINTS;
  sounds.coin();
  sparks(c.x, c.y, 4, ["#ffe45e", "#fff"], 120);
}

// ---- Picking things up: they go into the hotbar ----
function applyItem(kind) {
  const p = player;
  sounds.power();
  sparks(p.x + p.w / 2, p.y + p.h / 2, 14, [ITEM_COLORS[kind], "#ffffff"]);
  if (kind === "axe" && bag.axe > 0) {
    score += 200;
    showToast("You already have the Storm Axe!  +200 points");
    return;
  }
  const firstTime = bag[kind] === 0;
  bag[kind] += PICKUP_AMOUNT[kind];
  if (firstTime && (kind === "axe" || kind === "spear" || kind === "blaster")) {
    selected = HOTBAR.indexOf(kind);           // switch to your new weapon
  }
  const more = PICKUP_AMOUNT[kind] > 1 ? " x" + PICKUP_AMOUNT[kind] : "";
  showToast("Got " + ITEM_NAMES[kind].toUpperCase() + more + "!  Slot " + (HOTBAR.indexOf(kind) + 1));
}

// A smashed box sometimes pops out a power-up along with its coins.
function dropItemFromBox(cx, cy) {
  if (Math.random() > 0.35) return;
  const kinds = ["shield", "boots", "heart", "spear", "blaster"];
  if (bag.axe === 0) kinds.push("axe");
  const kind = kinds[Math.floor(Math.random() * kinds.length)];
  items.push({ kind, x: cx, y: cy, free: true, vx: (Math.random() - 0.5) * 120, vy: -420 });
}

// ---- Using the item in the selected slot (press X) ----
function handleAttack(dt) {
  const p = player;
  if (p.atkCD > 0) p.atkCD -= dt;
  if (p.rCD > 0) p.rCD -= dt;
  if (p.suit > 0 && keys["v"] && p.rCD <= 0) fireRepulsor();   // wearing the Nano Suit: hold V
  const kind = HOTBAR[selected];
  const held = keys["x"];

  if (kind === "hammer" && (HEROES[heroId].weapon === "repulsor" || HEROES[heroId].weapon === "web")) {
    if (held && p.rCD <= 0) {                  // Iron Spark and Web Runner: hold X to keep firing
      if (HEROES[heroId].weapon === "repulsor") fireRepulsor(0.28);
      else fireWeb();
    }
    return;
  }
  if (kind === "blaster") {                    // hold X to keep firing
    if (held && p.atkCD <= 0 && bag.blaster > 0) fireShot("spark");
    else if (attackPressed && bag.blaster <= 0) showToast("No sparks! Find a Spark Blaster orb");
    return;
  }
  if (!attackPressed) return;

  if (kind === "hammer") useSignature();
  else if (kind === "sword") {
    if (bag.sword <= 0) showToast("Beat the Necro Master to win the Sword of Doom!");
    else startSwing("sword");
  } else if (kind === "axe") {
    if (bag.axe <= 0) showToast("Find the Storm Axe first!");
    else if (axes.length === 0) throwAxe();
  } else if (kind === "spear") {
    if (bag.spear <= 0) showToast("No spears left!");
    else if (p.atkCD <= 0) fireShot("spear");
  } else {
    useConsumable(kind);
  }
}

// Slot 1 is different for each hero.
function useSignature() {
  const w = HEROES[heroId].weapon;
  if (w === "hammer") startSwing();
  else if (w === "fists") startSwing("fists");
  else if (w === "shield" && axes.length === 0) throwAxe("shield");
  // the repulsor and webs fire while X is held (see handleAttack)
}

function fireWeb() {
  const p = player;
  p.rCD = 0.22;
  shots.push({ kind: "web", x: p.x + p.w / 2 + p.face * 16, y: p.y + 20, vx: p.face * 760, dmg: DAMAGE.web, stun: 0.12, life: 0.55 });
  sounds.spark();
}

function useConsumable(kind) {
  const p = player;
  if (bag[kind] <= 0) { showToast("You don't have any " + ITEM_NAMES[kind] + " yet"); return; }
  if (kind === "shield") {
    if (p.shield) { showToast("Your shield is already up!"); return; }
    p.shield = true;
    showToast("SHIELD UP!  It blocks one hit");
  } else if (kind === "nano") {
    if (p.suit > 0) { showToast("You're already wearing the Nano Suit!"); return; }
    p.suit = 3;
    p.suitTime = 40;
    showToast("NANO SUIT ON!  Armor blocks 3 hits  ·  hold V for the repulsor", 4);
  } else if (kind === "boots") {
    if (p.boots > 0) { showToast("Already running fast!"); return; }
    p.boots = BOOTS_SECONDS;
    showToast("SPEED BOOTS!  " + BOOTS_SECONDS + " seconds");
  } else if (kind === "heart") {
    if (lives >= maxLives) { showToast("Your hearts are already full!"); return; }
    lives++;
    showToast("+1 HEART");
  }
  bag[kind]--;
  sounds.power();
  sparks(p.x + p.w / 2, p.y + p.h / 2, 12, [ITEM_COLORS[kind], "#ffffff"]);
}

// ---- Hitting a boss with a weapon ----
// `stun` is how long the boss can't be hurt again (and can't hurt you by touching).
function strikeBoss(rect, dmg, stun) {
  const enemyHit = hitEnemies(rect, dmg);              // little enemies take the hit first
  if (!boss || boss.dead || boss.intro > 0 || boss.ghost) return enemyHit;
  for (const d of boss.decoys.slice()) {               // fake copies just pop
    if (overlap(rect, { x: d.x, y: d.y, w: boss.w, h: boss.h })) {
      sparks(d.x + boss.w / 2, d.y + boss.h / 2, 12, ["#3fe08a", "#ffffff"]);
      boss.decoys = boss.decoys.filter((x) => x !== d);
    }
  }
  if (!overlap(rect, boss)) return enemyHit;
  if (boss.inv <= 0) damageBoss(dmg, stun);
  return true;
}

// Knock the boss's round shots out of the air (but not the ground shockwaves).
function deflectShots(rect) {
  projectiles = projectiles.filter((s) => {
    if (s.kind === "wave") return true;
    if (s.x > rect.x - 8 && s.x < rect.x + rect.w + 8 && s.y > rect.y - 8 && s.y < rect.y + rect.h + 8) {
      sparks(s.x, s.y, 8, ["#ffffff", "#6fd3ff"], 180);
      return false;
    }
    return true;
  });
}

// ---- The hammer swing and combo ----
function startSwing(weapon) {
  const p = player;
  if (p.slamming || p.atkCD > 0) return;
  if (p.swing && p.swing.t < p.swing.dur * 0.7) return;     // can't interrupt too early
  if (weapon === "sword") {                                 // the Sword of Doom: one huge slash + a dark wave
    p.swing = { step: 5, weapon: "sword", dur: 0.34, reach: 112, dmg: DAMAGE.sword, t: 0, hit: false, dir: p.face };
    p.combo = 0;
    p.comboT = 0;
    p.vx = p.face * 160;
    p.atkCD = 0.55;
    shots.push({ kind: "doom", x: p.x + p.w / 2 + p.face * 30, y: p.y + 22, vx: p.face * 520, dmg: DAMAGE.doomWave, stun: 0.5, life: 0.5 });
    sounds.swing(5);
    return;
  }
  if (weapon === "fists") {                                 // Big Smash: a heavy punch
    p.swing = { step: 6, weapon: "fists", dur: 0.3, reach: 66, dmg: DAMAGE.fists, t: 0, hit: false, dir: p.face };
    p.combo = 0;
    p.comboT = 0;
    p.vx = p.face * 140;
    p.atkCD = 0.45;
    sounds.swing(2);
    return;
  }
  let step;
  if (p.dashT > 0 || p.sinceDash < 0.35) {                  // dash, then swing = Thunder Dash!
    step = 4;
    p.combo = 0;
    p.dashT = 0.25;                                         // keep dashing forward while striking
    p.dashDir = p.face;
    showToast("THUNDER DASH!");
  } else {
    p.combo = p.comboT > 0 ? (p.combo % 3) + 1 : 1;         // 1, 2, 3, then back to 1
    step = p.combo;
  }
  const c = COMBO[step];
  p.swing = { step, dur: c.dur, reach: c.reach, dmg: c.dmg, t: 0, hit: false, dir: p.face };
  p.comboT = c.dur + 0.4;                                   // time left to press X for the next hit
  if (step < 4) p.vx = p.face * (step === 3 ? 260 : 130);   // a little lunge forward
  sounds.swing(step);
}

function updateSwing(dt) {
  const p = player, s = p.swing;
  if (!s) return;
  s.t += dt;
  if (s.t >= s.dur * 0.25 && s.t <= s.dur) {                // the hit lands in the middle of the swing
    const rect = { x: s.dir > 0 ? p.x + p.w : p.x - s.reach, y: p.y - 8, w: s.reach, h: p.h + 16 };
    if (!s.hit && strikeBoss(rect, s.dmg, 0.45)) {
      s.hit = true;
      shake = s.step >= 3 ? 0.25 : 0.12;
      sparks(rect.x + (s.dir > 0 ? rect.w : 0), p.y + 20, 10, ["#ffffff", "#ffe45e", "#9ad7ff"]);
      sounds.smash();
    }
    for (const b of solids) {
      if (!b.dead && (b.kind === "box" || b.kind === "float") && overlap(rect, b)) breakBox(b);
    }
    deflectShots(rect);
  }
  if (s.t >= s.dur) {
    if (s.step >= 3) { p.combo = 0; p.comboT = 0; p.atkCD = 0.25; }   // finisher needs a short rest
    p.swing = null;
  }
}

// ---- Spears and sparks: shots you fire ----
function fireShot(kind) {
  const p = player;
  const spear = kind === "spear";
  if (spear) { bag.spear--; p.atkCD = 0.5; sounds.spear(); }
  else { bag.blaster--; p.atkCD = 0.16; sounds.spark(); }
  shots.push({
    kind, x: p.x + p.w / 2 + p.face * 16, y: p.y + 20,
    vx: p.face * (spear ? 820 : 760),
    dmg: spear ? DAMAGE.spear : DAMAGE.spark,
    stun: spear ? 0.7 : 0.15,
    life: spear ? 0.8 : 0.6,
  });
}

function fireRepulsor(cd = 0.35) {
  const p = player;
  p.rCD = cd;
  shots.push({ kind: "repulsor", x: p.x + p.w / 2 + p.face * 16, y: p.y + 18, vx: p.face * 880, dmg: DAMAGE.repulsor, stun: 0.3, life: 0.6 });
  sounds.repulsor();
}

function updateShots(dt) {
  const keep = [];
  for (const s of shots) {
    s.x += s.vx * dt;
    s.life -= dt;
    if (s.life <= 0 || s.x < camera - 60 || s.x > camera + WIDTH + 60) continue;
    const dims = { spear: [40, 10], doom: [26, 46], repulsor: [24, 12], web: [16, 16] }[s.kind] || [14, 14];
    const w = dims[0], h = dims[1];
    const rect = { x: s.x - w / 2, y: s.y - h / 2, w, h };

    if (strikeBoss(rect, s.dmg, s.stun)) {                  // hit the boss: the shot is used up
      if (s.kind === "web" && boss && overlap(rect, boss)) boss.slow = 1.6;        // webs slow the boss down
      sparks(s.x, s.y, 8, ["#ffffff", { spear: "#ffd23f", doom: "#a55bff", repulsor: "#7fe3ff", web: "#ffffff" }[s.kind] || "#c58bff"], 200);
      sounds.smash();
      continue;
    }
    for (const b of solids) {
      if (!b.dead && (b.kind === "box" || b.kind === "float") && overlap(rect, b)) breakBox(b);
    }
    const before = projectiles.length;
    deflectShots(rect);
    if ((s.kind === "spark" || s.kind === "repulsor" || s.kind === "web") && projectiles.length < before) continue;   // pops on a shot
    keep.push(s);
  }
  shots = keep;
}

// ---- The Storm Axe (boomerang) ----
function throwAxe(kind = "axe") {
  const p = player;
  axes.push({ kind, x: p.x + p.w / 2, y: p.y + 18, dir: p.face, phase: "out", t: 0, spin: 0, hit: false });
  sounds.axe();
}

function updateAxes(dt) {
  const p = player;
  const keep = [];
  for (const a of axes) {
    a.t += dt;
    a.spin += dt * 20;
    if (a.phase === "out") {
      a.x += a.dir * AXE_SPEED * dt;
      if (a.t > AXE_RANGE_TIME) { a.phase = "back"; if (a.kind === "shield") a.hit = false; }
    } else {                       // fly back to the hero, like a boomerang
      const dx = p.x + p.w / 2 - a.x, dy = p.y + 22 - a.y;
      const dist = Math.hypot(dx, dy);
      if (dist < 24) {             // caught it!
        sparks(a.x, a.y, 6, ["#6fd3ff", "#ffffff"], 160);
        continue;
      }
      a.x += (dx / dist) * (AXE_SPEED + 60) * dt;
      a.y += (dy / dist) * (AXE_SPEED + 60) * dt;
    }
    if (a.t > 3) continue;         // safety: never let it fly forever

    const box = { x: a.x - 16, y: a.y - 16, w: 32, h: 32 };
    if (!a.hit && a.t >= (a.cool || 0) && strikeBoss(box, a.kind === "shield" ? DAMAGE.shield : DAMAGE.axe, 0.5)) {
      a.phase = "back";
      sounds.smash();
      if (a.kind === "shield" && !a.bounced) { a.bounced = true; a.cool = a.t + 0.55; }   // the shield can hit again on the way back
      else a.hit = true;                                                                 // otherwise one hit per throw
    }
    for (const s of solids) {
      if (!s.dead && (s.kind === "box" || s.kind === "float") && overlap(box, s)) breakBox(s);
    }
    coins = coins.filter((c) => {                          // the axe grabs coins
      if (Math.abs(c.x - a.x) < 26 && Math.abs(c.y - a.y) < 26) { takeCoin(c); return false; }
      return true;
    });
    deflectShots(box);
    keep.push(a);
  }
  axes = keep;
}

// ---- Dashing ----
function tryDash(direction) {
  const p = player;
  if (!dashPressed || p.dashCD > 0 || p.knockTime > 0) return;
  p.dashT = DASH_TIME * (HEROES[heroId].dashTime || 1);
  p.dashHit = false;
  p.web = null;
  p.dashCD = DASH_COOLDOWN * HEROES[heroId].dashCD;
  p.dashDir = direction || p.face;
  p.face = p.dashDir;
  p.slamming = false;
  sounds.dash();
}

// ---- Drawing the icons, the hotbar, the axe and the shots ----
function drawAxeShape() {
  // The axe points up when it isn't spinning. Handle first, then the blade.
  ctx.fillStyle = "#3a3f52";
  ctx.fillRect(-2.5, -14, 5, 28);
  ctx.fillStyle = "#6fd3ff";                  // glowing runes down the handle
  for (let y = -10; y < 12; y += 6) ctx.fillRect(-1, y, 2, 3);
  ctx.fillStyle = "#cfdcee";                  // curved steel blade
  ctx.beginPath();
  ctx.moveTo(2, -15);
  ctx.quadraticCurveTo(26, -16, 22, 4);
  ctx.quadraticCurveTo(12, -4, 2, -3);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = "#6fd3ff";
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = "#cfdcee";                  // smaller spike on the other side
  ctx.beginPath();
  ctx.moveTo(-2, -12); ctx.lineTo(-11, -8); ctx.lineTo(-2, -4);
  ctx.fill();
  ctx.fillStyle = "#6fd3ff";                  // glowing gem
  ctx.beginPath(); ctx.arc(0, 15, 3, 0, Math.PI * 2); ctx.fill();
}

function drawAxeThrown(a) {
  ctx.save();
  ctx.translate(a.x, a.y);
  const tick = Math.floor(clock * 20);
  drawBolt(tick * 0.9, 18, tick, 1.5);        // lightning crackles around it
  drawBolt(tick * 0.9 + 3.1, 18, tick + 5, 1.5);
  ctx.rotate(a.spin * a.dir);
  ctx.scale(1.15, 1.15);
  if (a.kind === "shield") drawRoundShield(15);
  else drawAxeShape();
  ctx.restore();
}

// A little picture of each item, centered on (0,0), about 24 pixels big.
function drawIcon(kind) {
  const color = ITEM_COLORS[kind];
  ctx.fillStyle = color;
  if (kind === "hammer" && HEROES[heroId].weapon !== "hammer") {
    drawSignatureIcon(HEROES[heroId].weapon);
  } else if (kind === "hammer") {
    ctx.strokeStyle = "#6b4a2a"; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(-8, 9); ctx.lineTo(5, -4); ctx.stroke();
    ctx.save(); ctx.translate(5, -5); ctx.rotate(-0.78);
    ctx.fillStyle = "#cfd8e6"; ctx.fillRect(-9, -5, 18, 10);
    ctx.fillStyle = "#6fa8dc"; ctx.fillRect(-3, -2, 6, 4);
    ctx.restore();
  } else if (kind === "axe") {
    ctx.save(); ctx.rotate(0.5); ctx.scale(0.6, 0.6); drawAxeShape(); ctx.restore();
  } else if (kind === "spear") {
    ctx.strokeStyle = "#cfd8e6"; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.moveTo(-10, 10); ctx.lineTo(6, -6); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(11, -11); ctx.lineTo(3, -7); ctx.lineTo(7, -3); ctx.closePath(); ctx.fill();
  } else if (kind === "blaster") {
    ctx.beginPath(); ctx.arc(0, 0, 6, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#ffffff";
    ctx.beginPath(); ctx.arc(0, 0, 2.5, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = color; ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-11, 0); ctx.lineTo(-8, 0); ctx.moveTo(8, 0); ctx.lineTo(11, 0);
    ctx.moveTo(0, -11); ctx.lineTo(0, -8); ctx.moveTo(0, 8); ctx.lineTo(0, 11);
    ctx.stroke();
  } else if (kind === "nano") {                 // a red and gold helmet
    ctx.fillStyle = "#c9382f";
    ctx.beginPath(); ctx.arc(0, -1, 10, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#ffd23f"; ctx.fillRect(-6, -2, 12, 9);
    ctx.fillStyle = "#7fe3ff"; ctx.fillRect(-5, 0, 4, 2); ctx.fillRect(1, 0, 4, 2);
  } else if (kind === "sword") {
    ctx.save(); ctx.translate(-9, 9); ctx.rotate(-0.78); ctx.scale(0.42, 0.42); drawDoomSword(56); ctx.restore();
  } else if (kind === "shield") {
    ctx.beginPath();
    ctx.moveTo(-8, -8); ctx.lineTo(8, -8); ctx.lineTo(8, 1); ctx.lineTo(0, 10); ctx.lineTo(-8, 1);
    ctx.closePath(); ctx.fill();
  } else if (kind === "boots") {
    ctx.font = "bold 22px system-ui"; ctx.textAlign = "center";
    ctx.fillText("»", 0, 7);
  } else {
    ctx.font = "bold 22px system-ui"; ctx.textAlign = "center";
    ctx.fillText("♥", 0, 8);
  }
}

function drawItem(it) {
  const bob = it.free ? 0 : Math.sin(clock * 3 + it.x * 0.01) * 4;
  const color = ITEM_COLORS[it.kind];
  ctx.save();
  ctx.translate(it.x, it.y + bob);
  ctx.fillStyle = color;                       // soft glow
  ctx.globalAlpha = 0.25 + 0.12 * Math.sin(clock * 6);
  ctx.beginPath(); ctx.arc(0, 0, 22, 0, Math.PI * 2); ctx.fill();
  ctx.globalAlpha = 1;
  ctx.fillStyle = "#1c2147";                   // the orb
  ctx.beginPath(); ctx.arc(0, 0, 15, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = color;
  ctx.lineWidth = 3;
  ctx.stroke();
  drawIcon(it.kind);
  ctx.restore();
}

function drawShot(s) {
  if (s.kind === "doom") {                      // dark purple crescent
    ctx.save();
    ctx.translate(s.x, s.y);
    ctx.scale(Math.sign(s.vx), 1);
    ctx.strokeStyle = "rgba(165, 91, 255, 0.9)"; ctx.lineWidth = 9;
    ctx.beginPath(); ctx.arc(-14, 0, 28, -1.0, 1.0); ctx.stroke();
    ctx.strokeStyle = "#1d1528"; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(-14, 0, 28, -1.0, 1.0); ctx.stroke();
    ctx.restore();
    return;
  }
  if (s.kind === "web") {                       // a white web ball
    ctx.strokeStyle = "rgba(255, 255, 255, 0.9)"; ctx.lineWidth = 1.5;
    ctx.beginPath();
    for (let i = 0; i < 6; i++) { const a = (i * Math.PI) / 3; ctx.moveTo(s.x, s.y); ctx.lineTo(s.x + Math.cos(a) * 9, s.y + Math.sin(a) * 9); }
    ctx.stroke();
    ctx.beginPath(); ctx.arc(s.x, s.y, 5, 0, Math.PI * 2); ctx.stroke();
    return;
  }
  if (s.kind === "repulsor") {                  // bright cyan beam
    ctx.fillStyle = "rgba(127, 227, 255, 0.45)";
    ctx.fillRect(s.x - 14, s.y - 6, 28, 12);
    ctx.fillStyle = "#e8fbff";
    ctx.fillRect(s.x - 10, s.y - 3, 20, 6);
    return;
  }
  if (s.kind === "spear") {
    ctx.strokeStyle = "#cfd8e6"; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(s.x - 20, s.y); ctx.lineTo(s.x + 14, s.y); ctx.stroke();
    ctx.fillStyle = "#ffd23f";
    const d = Math.sign(s.vx);
    ctx.beginPath(); ctx.moveTo(s.x + 24 * d, s.y); ctx.lineTo(s.x + 10 * d, s.y - 6); ctx.lineTo(s.x + 10 * d, s.y + 6); ctx.fill();
    ctx.save(); ctx.translate(s.x, s.y); drawBolt(Math.PI * (s.vx > 0 ? 1 : 0), 18, Math.floor(clock * 25), 1.5); ctx.restore();
  } else {
    ctx.fillStyle = "rgba(197, 139, 255, 0.5)";
    ctx.beginPath(); ctx.arc(s.x, s.y, 9, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#ffffff";
    ctx.beginPath(); ctx.arc(s.x, s.y, 4, 0, Math.PI * 2); ctx.fill();
  }
}

// What the hero holds in their hand. (The hammer swing draws the hammer.)
function drawHeld(p) {
  const kind = HOTBAR[selected];
  const w = HEROES[heroId].weapon;
  if (p.preview) { drawSignature(w, false); return; }
  if (p.fin) { drawSignature(w, p.slamming); return; }
  if (p.swing && p.swing.weapon === "sword") { drawDoomSword(56); return; }
  if (p.swing || p.slamming) { drawSignature(w, p.slamming); return; }
  if (kind === "sword" && bag.sword > 0) { drawDoomSword(56); return; }
  if (kind === "axe" && bag.axe > 0) {
    if (axes.some((a) => a.kind === "axe")) return;   // the axe is out flying
    ctx.save(); ctx.translate(14, 0); ctx.rotate(Math.PI / 2); drawAxeShape(); ctx.restore();
  } else if (kind === "spear" && bag.spear > 0) {
    ctx.strokeStyle = "#cfd8e6"; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(-4, 0); ctx.lineTo(40, 0); ctx.stroke();
    ctx.fillStyle = "#ffd23f";
    ctx.beginPath(); ctx.moveTo(48, 0); ctx.lineTo(38, -5); ctx.lineTo(38, 5); ctx.fill();
  } else if (kind === "blaster" && bag.blaster > 0) {
    ctx.fillStyle = "rgba(197, 139, 255, 0.5)";
    ctx.beginPath(); ctx.arc(16, 0, 10 + Math.sin(clock * 20) * 2, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#ffffff";
    ctx.beginPath(); ctx.arc(16, 0, 4, 0, Math.PI * 2); ctx.fill();
  } else {
    drawSignature(w, false);                          // your hero's own weapon
  }
}

// The Sword of Doom (and the Necro Master's sword): a long dark blade, pointing right.
function drawDoomSword(len) {
  ctx.fillStyle = "#2a2036";                    // handle
  ctx.fillRect(-8, -2, 10, 4);
  ctx.fillStyle = "#6b3fb0";                    // crossguard
  ctx.fillRect(1, -8, 4, 16);
  ctx.fillStyle = "#1d1528";                    // jagged blade
  ctx.beginPath();
  ctx.moveTo(5, -4); ctx.lineTo(len * 0.4, -6); ctx.lineTo(len * 0.55, -10); ctx.lineTo(len * 0.7, -5);
  ctx.lineTo(len, 0);
  ctx.lineTo(len * 0.7, 5); ctx.lineTo(len * 0.55, 9); ctx.lineTo(len * 0.4, 5); ctx.lineTo(5, 4);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = "#a55bff";                  // glowing purple edge and rune line
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.beginPath(); ctx.moveTo(9, 0); ctx.lineTo(len * 0.85, 0); ctx.stroke();
}

// A crescent slash that follows each hammer swing.
function drawSwingSlash(p) {
  const s = p.swing;
  if (!s || s.t < s.dur * 0.2) return;
  const u = Math.min(1, s.t / s.dur);
  ctx.save();
  ctx.translate(p.x + p.w / 2, p.y + 22);
  ctx.scale(s.dir, 1);
  ctx.globalAlpha = 1 - u * 0.8;
  ctx.strokeStyle = s.step === 6 ? "#8dff7a" : s.step === 5 ? "#b36bff" : s.step >= 3 ? "#ffe45e" : "#cfe9ff";
  ctx.lineWidth = s.step >= 5 ? 11 : s.step >= 3 ? 8 : 5;
  ctx.beginPath();
  ctx.arc(0, 0, s.reach * (0.55 + 0.4 * u), -1.2, 1.2);
  ctx.stroke();
  if (s.step >= 3 && s.step !== 6) drawBolt(0.3, s.reach * 0.8, Math.floor(clock * 25), 2);
  ctx.restore();
}

// The 7-slot hotbar at the bottom of the screen.
function drawHotbar() {
  const n = HOTBAR.length, size = 46, gap = 6;
  const total = n * size + (n - 1) * gap;
  const x0 = (WIDTH - total) / 2, y0 = HEIGHT - size - 8;

  for (let i = 0; i < n; i++) {
    const kind = HOTBAR[i];
    const x = x0 + i * (size + gap);
    const have = kind === "hammer" ? true : bag[kind] > 0;
    ctx.fillStyle = "rgba(10, 14, 40, 0.7)";
    ctx.beginPath(); ctx.roundRect(x, y0, size, size, 6); ctx.fill();
    ctx.strokeStyle = i === selected ? "#ffe45e" : "rgba(255,255,255,0.3)";
    ctx.lineWidth = i === selected ? 4 : 2;
    ctx.stroke();

    ctx.save();
    ctx.translate(x + size / 2, y0 + size / 2);
    ctx.globalAlpha = have ? 1 : 0.22;            // empty slots are dim
    drawIcon(kind);
    ctx.restore();

    ctx.font = "bold 11px system-ui";
    ctx.textAlign = "left";
    ctx.fillStyle = "#ffffff";
    ctx.fillText(String(i + 1), x + 4, y0 + 12);
    if (kind !== "hammer" && kind !== "axe" && kind !== "sword" && bag[kind] > 0) {   // how many you have
      ctx.textAlign = "right";
      ctx.font = "bold 13px system-ui";
      ctx.fillText(String(bag[kind]), x + size - 4, y0 + size - 5);
    }
  }

  // The name and stats of the selected slot
  const kind = HOTBAR[selected];
  const have = kind === "hammer" ? true : bag[kind] > 0;
  const stats = {
    hammer: HEROES[heroId].hotbarInfo,
    axe: "damage " + DAMAGE.axe + "  ·  boomerang",
    spear: "damage " + DAMAGE.spear + "  ·  " + bag.spear + " left",
    blaster: "damage " + DAMAGE.spark + "  ·  hold X  ·  " + bag.blaster + " left",
    shield: "press X to block the next hit",
    boots: "press X to run faster",
    heart: "press X to get a heart back",
    nano: "press X to put it on  ·  blocks 3 hits  ·  hold V = repulsor",
    sword: "damage " + DAMAGE.sword + "  ·  big slash + dark wave",
  }[kind];
  ctx.textAlign = "center";
  ctx.font = "bold 14px system-ui";
  ctx.fillStyle = "rgba(0,0,0,0.5)";
  ctx.fillRect(WIDTH / 2 - 200, y0 - 26, 400, 20);
  ctx.fillStyle = have ? "#ffffff" : "#aab0d8";
  ctx.fillText(slotName(kind) + (have ? "  ·  " + stats : "  ·  not found yet"), WIDTH / 2, y0 - 11);
}

// Tags for effects that are running now, and the message at the top.
function drawPowerHud() {
  const p = player;
  let y = 84;
  const chip = (text, color) => {
    ctx.font = "bold 13px system-ui";
    ctx.textAlign = "left";
    const w = ctx.measureText(text).width + 16;
    ctx.fillStyle = "rgba(0,0,0,0.45)";
    ctx.fillRect(14, y, w, 22);
    ctx.fillStyle = color;
    ctx.fillRect(14, y, 4, 22);
    ctx.fillStyle = "#ffffff";
    ctx.fillText(text, 24, y + 16);
    y += 26;
  };
  if (p.suit > 0) chip("NANO SUIT  armor " + p.suit + "  " + Math.ceil(p.suitTime) + "s  ·  hold V", ITEM_COLORS.nano);
  if (p.shield) chip("SHIELD UP", ITEM_COLORS.shield);
  if (p.boots > 0) chip("BOOTS  " + Math.ceil(p.boots) + "s", ITEM_COLORS.boots);

  if (toast && toast.time > 0) {
    ctx.globalAlpha = Math.min(1, toast.time);
    ctx.textAlign = "center";
    ctx.font = "bold 20px system-ui";
    const w = Math.max(260, ctx.measureText(toast.text).width + 40);
    ctx.fillStyle = "rgba(0,0,0,0.5)";
    ctx.fillRect(WIDTH / 2 - w / 2, 72, w, 34);
    ctx.fillStyle = "#ffe45e";
    ctx.fillText(toast.text, WIDTH / 2, 95);
    ctx.globalAlpha = 1;
  }
}

// ---------------------------------------------------------------------------
// 8C. HEROES: how each hero looks, and the weapon in their hand (slot 1)
// ---------------------------------------------------------------------------
function slotName(kind) {
  return kind === "hammer" ? HEROES[heroId].signature : ITEM_NAMES[kind];
}

// A round shield with red and white rings and a star in the middle.
function drawRoundShield(r) {
  ctx.fillStyle = "#d33a3a"; ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#f4f4f4"; ctx.beginPath(); ctx.arc(0, 0, r * 0.78, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#d33a3a"; ctx.beginPath(); ctx.arc(0, 0, r * 0.56, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#2a5bd7"; ctx.beginPath(); ctx.arc(0, 0, r * 0.38, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#ffffff";
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {                         // a 5-point star
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const rad = i % 2 ? r * 0.15 : r * 0.34;
    ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
  }
  ctx.closePath();
  ctx.fill();
}

// The weapon in the hero's hand, pointing right from (0,0).
function drawSignature(weapon, slamming) {
  if (weapon === "hammer") { drawHammer(slamming); return; }
  if (weapon === "shield") {
    if (axes.some((a) => a.kind === "shield")) return;   // the shield is out flying
    ctx.save(); ctx.translate(12, 0); drawRoundShield(15); ctx.restore();
  } else if (weapon === "repulsor") {                    // armored gauntlet with a glowing palm
    if (artReady(heroId)) return;                         // the hero's picture already has its own arm
    ctx.fillStyle = "#c9382f"; ctx.fillRect(0, -5, 15, 10);
    ctx.fillStyle = "#ffd23f"; ctx.fillRect(11, -6, 4, 12);
    ctx.fillStyle = "rgba(127, 227, 255, 0.45)";
    ctx.beginPath(); ctx.arc(19, 0, 8 + Math.sin(clock * 12) * 1.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#e8fbff";
    ctx.beginPath(); ctx.arc(19, 0, 4, 0, Math.PI * 2); ctx.fill();
  } else if (weapon === "web") {                         // wrist shooter with a web strand
    ctx.fillStyle = "#1f4fb8"; ctx.fillRect(0, -4, 12, 8);
    ctx.fillStyle = "#d12b2b"; ctx.fillRect(9, -5, 3, 10);
    ctx.strokeStyle = "rgba(255,255,255,0.9)"; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(14, 0); ctx.lineTo(22, -3); ctx.moveTo(14, 0); ctx.lineTo(22, 3); ctx.moveTo(14, 0); ctx.lineTo(24, 0); ctx.stroke();
  } else if (weapon === "fists") {                       // one giant green fist
    ctx.fillStyle = "#4fae5a";
    ctx.beginPath(); ctx.roundRect(2, -11, 24, 22, 7); ctx.fill();
    ctx.strokeStyle = "#2f7f3a"; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(16, -9); ctx.lineTo(16, 9); ctx.moveTo(21, -9); ctx.lineTo(21, 9); ctx.stroke();
  }
}

// A small picture of the hero's slot-1 weapon, for the hotbar.
function drawSignatureIcon(weapon) {
  if (weapon === "shield") drawRoundShield(11);
  else if (weapon === "repulsor") {
    ctx.fillStyle = "#c9382f"; ctx.fillRect(-9, -4, 12, 8);
    ctx.fillStyle = "#ffd23f"; ctx.fillRect(1, -5, 3, 10);
    ctx.fillStyle = "#7fe3ff"; ctx.beginPath(); ctx.arc(8, 0, 5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#ffffff"; ctx.beginPath(); ctx.arc(8, 0, 2, 0, Math.PI * 2); ctx.fill();
  } else if (weapon === "web") {
    ctx.strokeStyle = "#e8f6ff"; ctx.lineWidth = 1.5;
    ctx.beginPath();
    for (let i = 0; i < 6; i++) { const a = (i * Math.PI) / 3; ctx.moveTo(0, 0); ctx.lineTo(Math.cos(a) * 11, Math.sin(a) * 11); }
    ctx.stroke();
    ctx.beginPath(); ctx.arc(0, 0, 5, 0, Math.PI * 2); ctx.arc(0, 0, 9, 0, Math.PI * 2); ctx.stroke();
  } else if (weapon === "fists") {
    ctx.fillStyle = "#4fae5a";
    ctx.beginPath(); ctx.roundRect(-10, -9, 20, 18, 6); ctx.fill();
    ctx.strokeStyle = "#2f7f3a"; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(-3, -7); ctx.lineTo(-3, 7); ctx.moveTo(3, -7); ctx.lineTo(3, 7); ctx.stroke();
  }
}

// The hero's body: legs, body, head. Colors come from the hero's "look" in HEROES.
function drawHeroBody(p, L, moving, step) {
  // Cape (only some heroes have one)
  if (L.cape) {
    const flap = p.onGround ? (moving ? Math.sin(clock * 14) * 4 : 0) : -6;
    ctx.fillStyle = L.cape;
    ctx.beginPath();
    ctx.moveTo(-6, 12); ctx.lineTo(-22, 36 + flap); ctx.lineTo(-4, 40); ctx.lineTo(4, 14);
    ctx.fill();
  }
  // The Storm Axe rests on the hero's back once you have it.
  if (!p.preview && bag.axe > 0 && HOTBAR[selected] !== "axe" && axes.length === 0) {
    ctx.save(); ctx.translate(-5, 14); ctx.rotate(-0.6); ctx.scale(0.7, 0.7); drawAxeShape(); ctx.restore();
  }

  // Legs
  ctx.fillStyle = p.suit > 0 ? "#c9382f" : p.boots > 0 ? "#ffb347" : L.legs;
  ctx.fillRect(-8 + step, 30, 7, 14);
  ctx.fillRect(1 - step, 30, 7, 14);

  // Body (some heroes are wider)
  ctx.save();
  ctx.scale(L.wide, 1);
  ctx.fillStyle = p.suit > 0 ? "#c9382f" : L.body;
  ctx.fillRect(-9, 12, 18, 20);
  if (p.suit > 0) {
    ctx.fillStyle = "#ffd23f"; ctx.fillRect(-5, 15, 10, 8);
  } else if (L.chest === "plate") {
    ctx.fillStyle = L.chestColor; ctx.fillRect(-5, 15, 10, 8);
  } else if (L.chest === "star") {                       // white star on the chest
    ctx.fillStyle = L.chestColor;
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI / 2 + (i * Math.PI) / 5, rad = i % 2 ? 2.5 : 6;
      ctx.lineTo(Math.cos(a) * rad, 19 + Math.sin(a) * rad);
    }
    ctx.closePath(); ctx.fill();
  } else if (L.chest === "reactor") {                    // gold plate and a glowing chest light
    ctx.fillStyle = L.chestColor; ctx.fillRect(-6, 14, 12, 10);
    ctx.fillStyle = "#7fe3ff"; ctx.beginPath(); ctx.arc(0, 19, 3.5, 0, Math.PI * 2); ctx.fill();
  } else if (L.chest === "web") {                        // web lines across the suit
    ctx.strokeStyle = L.chestColor; ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(-9, 16); ctx.lineTo(9, 16); ctx.moveTo(-9, 22); ctx.lineTo(9, 22); ctx.moveTo(-9, 28); ctx.lineTo(9, 28);
    ctx.moveTo(0, 12); ctx.lineTo(0, 32); ctx.moveTo(-5, 12); ctx.lineTo(-5, 32); ctx.moveTo(5, 12); ctx.lineTo(5, 32);
    ctx.stroke();
  } else if (L.chest === "muscle") {                     // big chest muscles
    ctx.fillStyle = L.chestColor;
    ctx.beginPath(); ctx.ellipse(-4, 18, 5, 5, 0, 0, Math.PI * 2); ctx.ellipse(4, 18, 5, 5, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillRect(-3, 24, 6, 5);
  }
  ctx.fillStyle = p.suit > 0 ? "#ffd23f" : L.belt;
  ctx.fillRect(-9, 28, 18, 3);
  ctx.restore();

  // Head
  if (L.head === "hair") {                               // face with hair
    ctx.fillStyle = L.skin; ctx.fillRect(-7, 0, 14, 13);
    ctx.fillStyle = L.hair; ctx.fillRect(-8, -3, 16, 6); ctx.fillRect(-9, 0, 4, 10);
    ctx.fillStyle = "#222"; ctx.fillRect(2, 5, 3, 3);
  } else if (L.head === "helmet") {                      // blue helmet with a white star
    ctx.fillStyle = L.skin; ctx.fillRect(-7, 3, 14, 10);
    ctx.fillStyle = L.hair; ctx.fillRect(-8, -3, 16, 9); ctx.fillRect(-8, 3, 3, 10);
    ctx.fillStyle = "#ffffff"; ctx.fillRect(0, -1, 4, 1.5); ctx.fillRect(1.2, -2.2, 1.5, 4);
    ctx.fillStyle = "#222"; ctx.fillRect(2, 6, 3, 3);
  } else if (L.head === "faceplate") {                   // red helmet, gold face plate
    ctx.fillStyle = "#c9382f"; ctx.fillRect(-8, -4, 16, 17);
    ctx.fillStyle = "#ffd23f"; ctx.fillRect(-5, 3, 12, 8);
    ctx.fillStyle = "#7fe3ff"; ctx.fillRect(1, 5, 5, 2);
  } else if (L.head === "mask") {                        // full mask with big white eyes and web lines
    ctx.fillStyle = L.body; ctx.fillRect(-8, -3, 16, 16);
    ctx.fillStyle = "#ffffff";
    ctx.beginPath(); ctx.moveTo(0, 4); ctx.lineTo(6, 3); ctx.lineTo(6, 8); ctx.lineTo(1, 8); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = L.chestColor; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(-8, 0); ctx.lineTo(8, 0); ctx.moveTo(-8, 11); ctx.lineTo(8, 11); ctx.moveTo(-3, -3); ctx.lineTo(-3, 13); ctx.moveTo(3, -3); ctx.lineTo(3, 13); ctx.stroke();
  } else if (L.head === "messy") {                       // green face, wild dark hair, angry eyes
    ctx.fillStyle = L.skin; ctx.fillRect(-7, 0, 14, 13);
    ctx.fillStyle = L.hair;
    ctx.fillRect(-8, -4, 16, 6); ctx.fillRect(-9, 0, 4, 9);
    ctx.beginPath(); ctx.moveTo(-6, -4); ctx.lineTo(-3, -9); ctx.lineTo(0, -4); ctx.lineTo(4, -9); ctx.lineTo(7, -4); ctx.fill();
    ctx.fillStyle = "#ffffff"; ctx.fillRect(1, 5, 5, 3);
    ctx.fillStyle = "#111"; ctx.fillRect(3, 5, 2, 3);
    ctx.strokeStyle = "#111"; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(0, 3); ctx.lineTo(7, 5); ctx.stroke();
  }

  if (p.suit > 0 && L.head !== "faceplate") {            // Nano Suit helmet for everybody else
    ctx.fillStyle = "#c9382f"; ctx.fillRect(-8, -4, 16, 17);
    ctx.fillStyle = "#ffd23f"; ctx.fillRect(-5, 3, 12, 8);
    ctx.fillStyle = "#7fe3ff"; ctx.fillRect(1, 5, 5, 2);
  }
  if (p.suit > 0) {
    ctx.fillStyle = "#7fe3ff"; ctx.beginPath(); ctx.arc(0, 19, 3, 0, Math.PI * 2); ctx.fill();
  }
}

// The hero-select screen: five cards, pick with the arrow keys or 1-5.
function drawSelect() {
  ctx.fillStyle = "rgba(10, 14, 40, 0.9)";
  ctx.fillRect(0, 0, WIDTH, HEIGHT);
  ctx.textAlign = "center";
  ctx.fillStyle = "#ffe45e";
  ctx.font = "bold 38px system-ui";
  ctx.fillText("CHOOSE YOUR HERO", WIDTH / 2, 50);

  const n = HERO_IDS.length, cw = 144, gap = 10;
  const x0 = (WIDTH - (n * cw + (n - 1) * gap)) / 2;
  const saved = heroId;
  for (let i = 0; i < n; i++) {
    const id = HERO_IDS[i], h = HEROES[id];
    const x = x0 + i * (cw + gap), y = 72, ch = 316;
    const sel = i === heroIndex;
    ctx.fillStyle = sel ? "#2a3168" : "#161a3a";
    ctx.beginPath(); ctx.roundRect(x, y, cw, ch, 12); ctx.fill();
    ctx.strokeStyle = sel ? "#ffe45e" : "rgba(255,255,255,0.2)";
    ctx.lineWidth = sel ? 4 : 2;
    ctx.stroke();

    // a little preview of the hero (the same drawing code the game uses)
    if (!((id in ART_HEROES) && drawHeroPick(id, x, y, cw, sel))) {
      heroId = id;
      const dummy = { x: -13, y: -44, w: 26, h: 44, face: 1, vx: 0, vy: 0, onGround: true, inv: 0,
                      swing: null, slamming: false, boots: 0, suit: 0, shield: false, preview: true };
      ctx.save();
      ctx.translate(x + cw / 2, y + 138 + (sel ? Math.sin(clock * 4) * 3 : 0));
      ctx.scale(2.3, 2.3);
      drawHero(dummy);
      ctx.restore();
      heroId = saved;
    }

    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 16px system-ui";
    ctx.fillText(h.name, x + cw / 2, y + 182);
    ctx.fillStyle = "#ffd23f";
    ctx.font = "bold 12px system-ui";
    ctx.fillText(h.signature, x + cw / 2, y + 200);
    ctx.fillStyle = "#cfd4f5";
    ctx.font = "12px system-ui";
    h.blurb.forEach((line, k) => ctx.fillText(line, x + cw / 2, y + 224 + k * 17));
    ctx.fillStyle = FINISHERS[id].color;
    ctx.font = "bold 11px system-ui";
    ctx.fillText(FINISHERS[id].name + " (" + FINISHERS[id].charge + "s)", x + cw / 2, y + 298);
    ctx.fillStyle = "rgba(255,255,255,0.55)";
    ctx.font = "bold 12px system-ui";
    ctx.fillText(String(i + 1), x + 12, y + 18);
  }
  ctx.fillStyle = "#eef0ff";
  ctx.font = "18px system-ui";
  if (heroes.length === 1) {
    ctx.fillText("← →  or  1-5  to choose        Enter  to start", WIDTH / 2, 422);
  } else {                         // a team: everyone picks, then presses Enter; the game starts when all are ready
    ctx.fillText("← →  or  1-5  to choose        Enter  when you're ready", WIDTH / 2, 414);
    ctx.font = "bold 14px system-ui";
    const total = heroes.reduce((w, h) => w + ctx.measureText(h.name + (h.ready ? " ✓" : " ...")).width + 24, 0);
    let x = WIDTH / 2 - total / 2;
    for (const h of heroes) {
      const text = h.name + (h.ready ? " ✓" : " ...");
      ctx.textAlign = "left";
      ctx.fillStyle = h.color;
      ctx.fillText(text, x, 436);
      x += ctx.measureText(text).width + 24;
    }
  }
}

// ---------------------------------------------------------------------------
// 8D. FINISHERS
//   Hold Z to charge your finisher. The charge is kept when you let go, so you can
//   stop and fight, and keep charging later. When the bar is full ("READY!"), press Z
//   again to unleash it. Each hero has a different finisher (see FINISHERS up top).
//   While it plays, time stops for the boss and you can't be hurt.
// ---------------------------------------------------------------------------
const FINISHER_LENGTH = { storm: 2.5, barrage: 3.1, acrobat: 2.5, webspin: 2.3, smash: 2.1 };
const FIN_EASE = (u) => u * u * (3 - 2 * u);
const FIN_LERP = (a, b, u) => a + (b - a) * u;
const FIN_CLAMP = (u) => Math.max(0, Math.min(1, u));

function chargeSeconds() { return FINISHERS[heroId].charge * CHARGE_TIME_SCALE; }

// Finishers only work during a boss fight. The one exception is the long walk toward the
// final boss (Tenebrax): you can start charging before his arena, because his fight is so big.
const FINAL_APPROACH = 1700;     // how many pixels before the final arena you may start charging

function finisherAllowed() {
  if (boss && !boss.dead && boss.intro <= 0) return true;                   // in a boss fight
  const last = arenas[arenas.length - 1];                                   // the final boss's arena
  return !!(last && !last.done && player.x > last.left - FINAL_APPROACH && player.x < last.right);
}

function updateCharge(dt) {
  if (!finisherAllowed()) {
    if (finisherPressed) {
      showToast(charge >= 1 ? "Save your finisher for a boss fight!" : "Finishers charge up during boss fights!");
    }
    return;
  }
  if (charge < 1) {
    if (keys["z"]) {                           // holding Z fills the bar
      charge = Math.min(1, charge + dt / chargeSeconds());
      if (charge >= 1) { showToast(FINISHERS[heroId].name + " READY!  Press Z!", 4); sounds.power(); }
    }
  } else if (finisherPressed) {                // full bar + a fresh press of Z = unleash it
    startFinisher();
  }
}

function startFinisher() {
  const p = player, F = FINISHERS[heroId];
  charge = 0;
  const hasBoss = !!(boss && !boss.dead && boss.intro <= 0);
  const tx = hasBoss ? boss.x + boss.w / 2 : p.x + p.w / 2 + p.face * 240;
  const ty = hasBoss ? boss.y + boss.h / 2 : GROUND - 40;
  p.face = tx >= p.x + p.w / 2 ? 1 : -1;
  p.fin = {
    type: F.type, t: 0, dur: FINISHER_LENGTH[F.type], sx: p.x, sy: p.y, tx, ty, hasBoss,
    bolts: [], missiles: [], strikes: [], webs: [], did: {},
  };
  p.slamming = false;
  p.swing = null;
  p.vx = 0;
  p.vy = 0;
  p.dashT = 0;
  p.knockTime = 0;
  shake = 0.3;
  finFlash = 0.5;
  sounds.finBoom();
}

// Damage that goes through a boss's force field.
function finisherDamage(amount) {
  if (!boss || boss.dead || boss.intro > 0) return false;
  boss.guard = false;
  boss.inv = 0;
  damageBoss(amount, 0.2);
  return true;
}

function clearShots() { projectiles = []; blasts = []; }

function smashBoxesNear(x, radius) {
  for (const b of solids) {
    if (!b.dead && (b.kind === "box" || b.kind === "float") && Math.abs(b.x + b.w / 2 - x) < radius) breakBox(b);
  }
}

function updateFinisher(dt) {
  const p = player, f = p.fin, F = FINISHERS[heroId];
  f.t += dt;
  hitEnemies({ x: p.x - 280, y: 0, w: 560 + p.w, h: HEIGHT }, 3);      // a finisher clears the little enemies nearby
  const t = f.t;

  if (f.type === "smash") {                    // BIG SMASH: a huge jump, then SMASH!
    const targetX = f.tx - p.w / 2;
    if (t < 0.7) {                             // up, up, up
      const u = FIN_EASE(FIN_CLAMP(t / 0.7));
      p.x = FIN_LERP(f.sx, targetX, u);
      p.y = FIN_LERP(f.sy, 24, u);
    } else if (t < 0.95) {                     // hang at the top
      p.x = targetX;
      p.y = 24 + Math.sin((t - 0.7) * 40) * 2;
      sparks(p.x + p.w / 2, p.y + 40, 1, ["#8dff7a", "#ffffff"], 80);
    } else if (t < 1.2) {                      // and down
      const u = FIN_CLAMP((t - 0.95) / 0.25);
      p.x = targetX;
      p.y = FIN_LERP(24, GROUND - p.h, u * u);
      p.slamming = true;
    } else {
      p.x = targetX;
      p.y = GROUND - p.h;
      p.slamming = false;
      if (!f.did.hit) {                        // IMPACT
        f.did.hit = true;
        finisherDamage(F.damage);
        clearShots();
        smashBoxesNear(f.tx, 420);
        shake = 0.8;
        finFlash = 0.8;
        for (let i = 0; i < 3; i++) rings.push({ x: f.tx, y: GROUND, r: 20 + i * 25, life: 0.5 + i * 0.12, color: "#8dff7a" });
        sparks(f.tx, GROUND - 10, 50, ["#8dff7a", "#ffffff", "#ffe45e"], 420);
        sounds.finBoom();
      }
    }
  } else if (f.type === "storm") {             // THUNDER STORM: six lightning strikes
    p.x = f.sx;
    p.y = f.sy;
    if (t < 0.9) sparks(p.x + p.w / 2 + 6, p.y - 6, 1, ["#ffe45e", "#ffffff"], 120);
    f.did.n = f.did.n || 0;
    while (f.did.n < 6 && t >= 0.9 + f.did.n * 0.18) {
      const x = f.tx + (f.did.n - 2.5) * 45;
      f.bolts.push({ x, t: f.t });
      if (f.hasBoss) finisherDamage(F.damage / 6);
      if (f.did.n === 0) clearShots();
      smashBoxesNear(x, 70);
      shake = 0.25;
      finFlash = 0.45;
      sparks(x, GROUND - 6, 16, ["#ffe45e", "#ffffff", "#9ad7ff"], 300);
      rings.push({ x, y: GROUND, r: 10, life: 0.35, color: "#ffe45e" });
      sounds.finBolt();
      f.did.n++;
    }
  } else if (f.type === "barrage") {           // IRON BARRAGE: rails unfold, ten missile volleys
    p.x = f.sx;
    p.y = f.sy - FIN_EASE(FIN_CLAMP(t / 0.6)) * 34;
    f.did.v = f.did.v || 0;
    while (f.did.v < 10 && t >= 0.6 + f.did.v * 0.18) {
      const ang = [Math.PI + 0.5, Math.PI + 0.18, Math.PI - 0.18, Math.PI - 0.5][f.did.v % 4];
      f.missiles.push({
        x0: p.x + p.w / 2 + p.face * (-7 + Math.cos(ang) * 38),
        y0: p.y + 18 + Math.sin(ang) * 38,
        tx: f.tx + (Math.random() - 0.5) * 40,
        ty: f.ty + (Math.random() - 0.5) * 30,
        t0: f.t, done: false,
      });
      sounds.spark();
      f.did.v++;
    }
    for (const m of f.missiles) {
      if (!m.done && t >= m.t0 + 0.3) {        // a missile lands
        m.done = true;
        if (f.hasBoss) finisherDamage(F.damage / 10);
        sparks(m.tx, m.ty, 14, ["#ffb347", "#ffe45e", "#ffffff"], 260);
        rings.push({ x: m.tx, y: m.ty, r: 8, life: 0.3, color: "#ffb347" });
        shake = 0.15;
        sounds.finBolt();
      }
    }
    if (t >= 2.5 && !f.did.blast) {            // the big final blast
      f.did.blast = true;
      clearShots();
      smashBoxesNear(f.tx, 300);
      shake = 0.7;
      finFlash = 0.8;
      for (let i = 0; i < 3; i++) rings.push({ x: f.tx, y: f.ty, r: 15 + i * 25, life: 0.5 + i * 0.1, color: "#7fe3ff" });
      sparks(f.tx, f.ty, 50, ["#7fe3ff", "#ffffff", "#ffb347"], 420);
      sounds.finBoom();
    }
  } else if (f.type === "acrobat") {           // STAR STRIKE: flips around the boss, shield bouncing off it
    const pts = [
      { x: f.sx, y: f.sy },
      { x: f.tx - 130, y: GROUND - 130 },
      { x: f.tx + 110, y: GROUND - 170 },
      { x: f.tx - 40, y: GROUND - 220 },
      { x: f.tx + 100, y: GROUND - 90 },
      { x: f.tx - 110, y: GROUND - p.h },
    ];
    const times = [0, 0.5, 0.95, 1.4, 1.85, 2.5];
    let i = 0;
    while (i < 4 && t >= times[i + 1]) i++;
    const u = FIN_EASE(FIN_CLAMP((t - times[i]) / (times[i + 1] - times[i])));
    p.x = FIN_LERP(pts[i].x, pts[i + 1].x, u);
    p.y = FIN_LERP(pts[i].y, pts[i + 1].y, u) - Math.sin(Math.PI * u) * 35;
    p.rot = (p.rot || 0) + dt * 16 * p.face;
    f.did.n = f.did.n || 0;
    while (f.did.n < 4 && t >= times[f.did.n + 1]) {
      f.strikes.push({ t: f.t });
      if (f.hasBoss) finisherDamage(F.damage / 4);
      if (f.did.n === 0) clearShots();
      shake = 0.25;
      finFlash = 0.35;
      sparks(f.tx, f.ty, 16, ["#6fa8ff", "#ffffff", "#d33a3a"], 300);
      rings.push({ x: f.tx, y: f.ty, r: 10, life: 0.35, color: "#6fa8ff" });
      sounds.finBolt();
      f.did.n++;
    }
  } else if (f.type === "webspin") {           // WEB SPIN: jump, spin, webs fly everywhere
    const reachX = f.hasBoss ? f.tx - p.face * 170 - p.w / 2 : f.sx;
    if (t < 0.6) {
      const u = FIN_EASE(FIN_CLAMP(t / 0.6));
      p.x = FIN_LERP(f.sx, reachX, u);
      p.y = FIN_LERP(f.sy, GROUND - 150, u);
    } else if (t < 1.8) {
      p.x = reachX;
      p.y = GROUND - 150 + Math.sin(t * 10) * 3;
      p.rot = (p.rot || 0) + dt * 22 * p.face;
      f.did.s = f.did.s || 0;
      while (0.6 + f.did.s * 0.05 <= t) {      // a new web spoke every 0.05 seconds
        f.webs.push({ a: f.did.s * 0.55, t0: 0.6 + f.did.s * 0.05 });
        f.did.s++;
      }
      if (!f.did.stick && t >= 0.8) {          // the webs reach the boss: it's stuck solid!
        f.did.stick = true;
        clearShots();
        if (f.hasBoss) {
          boss.frozen = 4.5;
          finisherDamage(F.damage);
        }
        finFlash = 0.5;
        shake = 0.4;
        sparks(f.tx, f.ty, 40, ["#ffffff", "#cfe9ff"], 340);
        sounds.finBoom();
      }
    } else {
      const u = FIN_EASE(FIN_CLAMP((t - 1.8) / 0.5));
      p.rot = 0;
      p.x = reachX;
      p.y = FIN_LERP(GROUND - 150, GROUND - p.h, u);
    }
  }

  if (currentArena) p.x = Math.max(currentArena.left, Math.min(p.x, currentArena.right - p.w));
  p.vx = 0;
  p.vy = 0;
  if (t >= f.dur) finishFinisher();
}

function finishFinisher() {
  const p = player, f = p.fin;
  p.fin = null;
  p.rot = 0;
  p.slamming = false;
  if (f.type === "smash") p.x = f.tx - p.w / 2 + (f.sx < f.tx ? -1 : 1) * 90;   // step away from the boss
  if (currentArena) p.x = Math.max(currentArena.left, Math.min(p.x, currentArena.right - p.w));
  p.y = Math.min(p.y, GROUND - p.h);
  p.vx = 0;
  p.vy = 0;
  p.onGround = false;
  p.inv = 0.8;                                 // a moment of safety afterwards
}

// ---- Drawing ----

// The four rails that unfold from Iron Spark's back (drawn behind the body, hero's local space).
function drawFinisherGear(p) {
  const f = p.fin;
  const ext = 38 * Math.min(1, f.t / 0.6);
  const angs = [Math.PI + 0.5, Math.PI + 0.18, Math.PI - 0.18, Math.PI - 0.5];
  ctx.lineCap = "round";
  for (const a of angs) {
    const x1 = -7 + Math.cos(a) * ext, y1 = 18 + Math.sin(a) * ext;
    ctx.strokeStyle = "#6e7789"; ctx.lineWidth = 6;
    ctx.beginPath(); ctx.moveTo(-7, 18); ctx.lineTo(x1, y1); ctx.stroke();
    ctx.strokeStyle = "#e8453c"; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(-7 + Math.cos(a) * ext * 0.6, 18 + Math.sin(a) * ext * 0.6); ctx.lineTo(x1, y1); ctx.stroke();
    if (f.t >= 0.6 && f.t < 2.5) {             // muzzle glow while firing
      ctx.fillStyle = "rgba(127, 227, 255, 0.85)";
      ctx.beginPath(); ctx.arc(x1, y1, 4 + Math.random() * 3, 0, Math.PI * 2); ctx.fill();
    }
  }
  ctx.lineCap = "butt";
}

// Things the finisher draws in the world: lightning, missiles, shield streaks, webs.
function drawFinisherFx(p) {
  const f = p.fin, F = FINISHERS[heroId];
  const cx = p.x + p.w / 2, cy = p.y + 22;
  if (f.type === "storm") {
    for (const b of f.bolts) {
      const age = f.t - b.t;
      if (age > 0.3) continue;
      ctx.save();
      ctx.globalAlpha = 1 - age / 0.3;
      ctx.translate(b.x, 0);
      drawBolt(Math.PI / 2, GROUND, Math.floor(b.t * 100), 6);
      ctx.fillStyle = "rgba(255, 240, 150, 0.6)";
      ctx.beginPath(); ctx.ellipse(0, GROUND - 4, 40, 10, 0, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
    if (f.t < 0.9) {                           // crackling around the raised hammer
      ctx.save(); ctx.translate(cx + p.face * 8, p.y - 8);
      drawBolt(-1.2, 40, Math.floor(clock * 25), 2); drawBolt(-1.9, 40, Math.floor(clock * 25) + 3, 2);
      ctx.restore();
    }
  } else if (f.type === "barrage") {
    for (const m of f.missiles) {
      const u = (f.t - m.t0) / 0.3;
      if (u < 0 || u > 1) continue;
      const mx = m.x0 + (m.tx - m.x0) * u, my = m.y0 + (m.ty - m.y0) * u - Math.sin(Math.PI * u) * 60;
      const bx = m.x0 + (m.tx - m.x0) * (u - 0.12), by = m.y0 + (m.ty - m.y0) * (u - 0.12) - Math.sin(Math.PI * Math.max(0, u - 0.12)) * 60;
      ctx.strokeStyle = "rgba(255, 200, 120, 0.8)"; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(mx, my); ctx.stroke();
      ctx.fillStyle = "#e8453c"; ctx.beginPath(); ctx.arc(mx, my, 4, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#ffffff"; ctx.beginPath(); ctx.arc(mx, my, 2, 0, Math.PI * 2); ctx.fill();
    }
    if (f.t >= 2.5) {                          // the final blast
      const r = (f.t - 2.5) * 520;
      ctx.globalAlpha = Math.max(0, 1 - (f.t - 2.5) / 0.6);
      ctx.fillStyle = "rgba(127, 227, 255, 0.45)";
      ctx.beginPath(); ctx.arc(f.tx, f.ty, r, 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = 1;
    }
  } else if (f.type === "acrobat") {
    for (const s of f.strikes) {
      const age = f.t - s.t;
      if (age > 0.35) continue;
      ctx.save();
      ctx.globalAlpha = 1 - age / 0.35;
      ctx.strokeStyle = "rgba(255,255,255,0.8)"; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(f.tx, f.ty); ctx.stroke();
      ctx.translate(f.tx, f.ty);
      ctx.rotate(age * 30);
      drawRoundShield(24 + age * 40);
      ctx.restore();
    }
  } else if (f.type === "webspin") {
    for (const w of f.webs) {
      const age = f.t - w.t0;
      if (age < 0 || age > 0.5) continue;
      const r = Math.min(380, age * 2000);
      ctx.save();
      ctx.globalAlpha = Math.max(0, 1 - age / 0.5);
      ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + Math.cos(w.a) * r, cy + Math.sin(w.a) * r); ctx.stroke();
      ctx.restore();
    }
    if (f.t > 0.7 && f.t < 1.9) {              // web rings
      ctx.strokeStyle = "rgba(255,255,255,0.6)"; ctx.lineWidth = 2;
      for (const rr of [90, 190, 290]) { ctx.beginPath(); ctx.arc(cx, cy, rr * Math.min(1, (f.t - 0.7) * 3), 0, Math.PI * 2); ctx.stroke(); }
    }
  } else if (f.type === "smash") {
    if (f.t < 1.2) {                           // a shadow on the floor shows where it will land
      const g = Math.min(1, f.t / 1.0);
      ctx.fillStyle = "rgba(0,0,0,0.35)";
      ctx.beginPath(); ctx.ellipse(f.tx, GROUND - 3, 20 + g * 50, 6 + g * 6, 0, 0, Math.PI * 2); ctx.fill();
    }
  }
  // a glow around the hero while the move plays
  ctx.globalAlpha = 0.35;
  ctx.fillStyle = F.color;
  ctx.beginPath(); ctx.arc(cx, cy, 34 + Math.sin(f.t * 20) * 4, 0, Math.PI * 2); ctx.fill();
  ctx.globalAlpha = 1;
}

// A glowing ring around the hero while charging, and a golden pulse when ready.
function drawChargeAura(p) {
  if (p.preview || p.fin || charge <= 0.02) return;
  const ready = charge >= 1;
  if (!ready && (!keys["z"] || !finisherAllowed())) return;
  const F = FINISHERS[heroId];
  const cx = p.x + p.w / 2, cy = p.y + 24;
  const r = 24 + charge * 10 + (ready ? Math.sin(clock * 10) * 4 : 0);
  ctx.globalAlpha = ready ? 0.9 : 0.25 + 0.5 * charge;
  ctx.strokeStyle = ready ? "#ffe45e" : F.color;
  ctx.lineWidth = ready ? 4 : 2 + charge * 2;
  ctx.beginPath(); ctx.ellipse(cx, cy, r * 0.8, r * 1.15, 0, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = ready ? "#ffe45e" : F.color;
  for (let i = 0; i < 4; i++) {                // little sparks orbit the hero
    const a = clock * 5 + (i * Math.PI) / 2;
    ctx.beginPath(); ctx.arc(cx + Math.cos(a) * r * 0.9, cy + Math.sin(a) * r * 1.2, 3, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
}

// Movie-style black bars, the move's name, and screen flashes (drawn on the screen, not the world).
function drawFinisherScreenFx() {
  if (player && player.fin) {
    const f = player.fin, F = FINISHERS[heroId];
    const slide = Math.min(1, f.t / 0.25) * Math.min(1, Math.max(0, (f.dur - f.t) / 0.25));
    const bar = 30 * slide;
    ctx.fillStyle = f.type === "storm" ? "rgba(0,0,0,0.35)" : "rgba(0,0,0,0.18)";
    ctx.fillRect(0, 0, WIDTH, HEIGHT);
    ctx.fillStyle = "#000";
    ctx.fillRect(0, 0, WIDTH, bar);
    ctx.fillRect(0, HEIGHT - bar, WIDTH, bar);
    ctx.textAlign = "center";
    ctx.globalAlpha = slide;
    ctx.font = "bold 34px system-ui";
    ctx.fillStyle = "#000";
    ctx.fillText(F.name + "!", WIDTH / 2 + 2, bar + 44);
    ctx.fillStyle = F.color;
    ctx.fillText(F.name + "!", WIDTH / 2, bar + 42);
    ctx.globalAlpha = 1;
  }
  if (finFlash > 0) {
    ctx.fillStyle = "rgba(255, 255, 255, " + Math.min(1, finFlash) * 0.75 + ")";
    ctx.fillRect(0, 0, WIDTH, HEIGHT);
  }
}

// The charge bar at the bottom left.
function drawFinisherHud() {
  const F = FINISHERS[heroId];
  const x = 14, w = 140, h = 14, y = HEIGHT - 40;
  const ready = charge >= 1;
  ctx.textAlign = "left";
  ctx.font = "bold 11px system-ui";
  ctx.fillStyle = "#ffffff";
  const left = Math.ceil((1 - charge) * chargeSeconds());
  const ok = finisherAllowed();
  ctx.fillText(ready ? (ok ? F.name + "  -  press Z!" : F.name + " READY - save it for a boss!")
    : ok ? "FINISHER  (hold Z)  " + left + "s" : "FINISHER  (charges in boss fights)", x, y - 5);
  ctx.fillStyle = "rgba(0,0,0,0.55)";
  ctx.fillRect(x, y, w, h);
  ctx.globalAlpha = ok || ready ? 1 : 0.45;
  ctx.fillStyle = ready ? (Math.floor(clock * 6) % 2 ? "#ffe45e" : "#ffffff") : F.color;
  ctx.fillRect(x, y, w * charge, h);
  ctx.globalAlpha = 1;
  ctx.strokeStyle = "#ffffff";
  ctx.lineWidth = 2;
  ctx.strokeRect(x, y, w, h);
}

// ---------------------------------------------------------------------------
// 8B. BOSSES: six villains, each with their own moves.
//     Stomp a boss from above to hurt it (a hammer slam does double damage).
//     Touching a boss from the side or below, or getting hit by its shots,
//     costs a heart. After a boss is hit it is "stunned" for a moment and is
//     harmless, so you get a safe second to get away.
// ---------------------------------------------------------------------------
const BOSS_TYPES = {
  spikeshell: { name: "KING SPIKESHELL", hp: 4, w: 78, h: 80, hover: false, phase: "walk", timer: 2 },
  gearhead:   { name: "GEARHEAD 9",      hp: 5, w: 60, h: 64, hover: true,  phase: "fly",  timer: 2 },
  titan:      { name: "T THE TITAN", hp: 6, w: 84, h: 84, hover: false, phase: "walk", timer: 2.5 },
  tinker:     { name: "DOCTOR TINKER",   hp: 5, w: 72, h: 50, hover: true,  phase: "walk", timer: 3 },
  trickster:  { name: "SLY HORNS",       hp: 4, w: 40, h: 64, hover: false, phase: "walk", timer: 1 },
  toxin:      { name: "GREEN TOXIN",     hp: 6, w: 64, h: 56, hover: true,  phase: "fly",  timer: 4 },
  poison:     { name: "POISON",          hp: 7, w: 80, h: 76, hover: false, phase: "stalk", timer: 1.5 },
  wormhole:   { name: "WORMHOLE",       hp: 7, w: 44, h: 76, hover: false, phase: "walk", timer: 1.5 },
  tenebrax:   { name: "TENEBRAX",       hp: 200, w: 200, h: 170, hover: false, phase: "idle", timer: 2.5, intro: 3.4, fromRight: 10, top: GROUND - 190 },
  octopus:    { name: "METAL OCTOPUS",  hp: 8, w: 56, h: 80, hover: false, phase: "walk", timer: 2 },
  greenhood:  { name: "THE GREEN HOOD", hp: 8, w: 56, h: 84, hover: false, phase: "walk", timer: 2.5 },
  redmenace:  { name: "RED MENACE",     hp: 7, w: 66, h: 74, hover: false, phase: "stalk", timer: 1.2 },
  necro:      { name: "NECRO MASTER",   hp: 10, w: 58, h: 92, hover: false, phase: "walk", timer: 2 },
  chrono:     { name: "LORD CHRONO",     hp: 8, w: 50, h: 72, hover: false, phase: "ready", timer: 1.5 },
};

// Start the fight when the hero walks into an arena.
function checkArenaTrigger() {
  if (currentArena) return;
  for (const a of arenas) {
    if (!a.done && player.x > a.left + 120) {
      currentArena = a;            // this locks the camera and the walls
      boss = makeBoss(a);
      if (a.kind === "tenebrax") { finFlash = 0.9; shake = 0.6; sounds.finBoom(); }   // into the Dark Dimension!
      projectiles = [];
      blasts = [];
      return;
    }
  }
}

function makeBoss(arena) {
  const t = BOSS_TYPES[arena.kind];
  return {
    kind: arena.kind, name: t.name, arena,
    w: t.w, h: t.h, hp: t.hp, max: t.hp,
    x: arena.right - t.w - (t.fromRight === undefined ? 80 : t.fromRight),
    y: t.top !== undefined ? t.top : t.hover ? GROUND - 150 : GROUND - t.h,
    dir: -1, t: 0, phase: t.phase, timer: t.timer,
    inv: 0,                      // seconds of "stunned" time after being hit
    intro: t.intro || 2.2,       // seconds of name banner before the fight starts
    dead: false, deathT: 0, decoys: [],
  };
}

function shoot(shot) { projectiles.push(shot); }

// Fire a shot from the boss straight at the hero.
function aimedShot(b, speed, extra) {
  const cx = b.x + b.w / 2, cy = b.y + b.h / 2;
  const dx = player.x + player.w / 2 - cx, dy = player.y + player.h / 2 - cy;
  const len = Math.hypot(dx, dy) || 1;
  shoot({ x: cx, y: cy, vx: (dx / len) * speed, vy: (dy / len) * speed, ...extra });
}

// What each boss does, one function per boss. They all get b (the boss) and dt.
const BOSS_AI = {
  // Walks toward you and spits fireballs along the ground. Jump over them!
  spikeshell(b, dt) {
    const heroX = player.x + player.w / 2;
    b.timer -= dt;
    if (b.phase === "walk") {
      b.dir = heroX < b.x + b.w / 2 ? -1 : 1;
      b.x += b.dir * 55 * dt;
      if (b.timer <= 0) { b.phase = "breathe"; b.timer = 1.0; b.fired = false; }
    } else {
      if (b.timer < 0.5 && !b.fired) {
        b.fired = true;
        shoot({ kind: "fire", x: b.x + b.w / 2 + b.dir * b.w / 2, y: GROUND - 32, vx: b.dir * 240, vy: 0, r: 13 });
      }
      if (b.timer <= 0) { b.phase = "walk"; b.timer = 2.6; }
    }
  },

  // Flies back and forth up high and shoots red lasers at you. Use the platforms to reach it!
  gearhead(b, dt) {
    b.x = b.arena.left + ARENA_WIDTH / 2 - b.w / 2 + Math.sin(b.t * 0.9) * 270;
    b.y = GROUND - 150 + Math.sin(b.t * 2.2) * 14;
    b.dir = player.x < b.x ? -1 : 1;
    b.timer -= dt;
    if (b.timer <= 0) {
      b.timer = 2.0;
      aimedShot(b, 260, { kind: "laser", r: 8 });
    }
  },

  // Slow and huge. Slams the ground and sends shockwaves along the floor. Jump them!
  titan(b, dt) {
    const heroX = player.x + player.w / 2;
    b.timer -= dt;
    if (b.phase === "walk") {
      b.dir = heroX < b.x + b.w / 2 ? -1 : 1;
      b.x += b.dir * 38 * dt;
      if (b.timer <= 0) { b.phase = "windup"; b.timer = 0.7; }
    } else if (b.timer <= 0) {       // the fists come down!
      const cx = b.x + b.w / 2;
      shoot({ kind: "wave", x: cx, y: GROUND - 22, w: 30, h: 22, vx: 250, vy: 0 });
      shoot({ kind: "wave", x: cx, y: GROUND - 22, w: 30, h: 22, vx: -250, vy: 0 });
      shake = 0.35;
      sounds.slam();
      b.phase = "walk";
      b.timer = 3.2;
    }
  },

  // Hovers and drops bombs, then swoops down low to ram you. Stomp it when it swoops!
  tinker(b, dt) {
    const heroX = player.x + player.w / 2;
    const high = GROUND - 150, low = GROUND - b.h;
    b.timer -= dt;
    if (b.phase === "walk") {
      b.x = b.arena.left + ARENA_WIDTH / 2 - b.w / 2 + Math.sin(b.t * 1.1) * 270;
      b.y += (high - b.y) * Math.min(1, dt * 4);
      b.dir = heroX < b.x + b.w / 2 ? -1 : 1;
      b.bomb = (b.bomb || 0) - dt;
      if (b.bomb <= 0) {
        b.bomb = 1.2;
        shoot({ kind: "bomb", x: b.x + b.w / 2, y: b.y + b.h, vx: 0, vy: 40, r: 10, grav: true });
      }
      if (b.timer <= 0) { b.phase = "swoop"; b.timer = 2.6; }
    } else {
      b.dir = heroX < b.x + b.w / 2 ? -1 : 1;
      if (b.timer > 1.9) {
        b.y += (low - b.y) * Math.min(1, dt * 6);               // dive
      } else if (b.timer > 0.7) {
        b.y += (low - b.y) * Math.min(1, dt * 6);
        b.x += b.dir * 190 * dt;                                // ram toward you
      } else {
        b.y += (high - b.y) * Math.min(1, dt * 5);              // fly back up
      }
      if (b.timer <= 0) { b.phase = "walk"; b.timer = 4.5; }
    }
  },

  // Teleports around with two fake copies and throws daggers.
  // The fakes flicker. The real one is solid!
  trickster(b, dt) {
    const heroX = player.x + player.w / 2;
    b.timer -= dt;
    b.dir = heroX < b.x + b.w / 2 ? -1 : 1;
    if (b.timer <= 0) {
      sparks(b.x + b.w / 2, b.y + b.h / 2, 10, ["#3fe08a", "#ffe45e"]);
      const slots = [50, 230, 410, 600].map((o) => b.arena.left + o);
      slots.sort(() => Math.random() - 0.5);        // shuffle
      b.x = slots[0];
      b.decoys = [{ x: slots[1], y: b.y }, { x: slots[2], y: b.y }];
      for (const s of slots.slice(0, 3)) sparks(s + b.w / 2, b.y + b.h / 2, 8, ["#3fe08a", "#ffe45e"]);
      b.timer = 2.4;
      b.throwIn = 0.5;
    }
    if (b.throwIn > 0) {
      b.throwIn -= dt;
      if (b.throwIn <= 0) {
        shoot({ kind: "dagger", x: b.x + b.w / 2, y: b.y + 30, vx: b.dir * 330, vy: 0, r: 7 });
      }
    }
  },

  // A lanky white figure covered in black portals (spots). He opens portals and punches
  // through them, vanishes into a spot and pops up somewhere else, and drops spots from above.
  wormhole(b, dt) {
    const heroX = player.x + player.w / 2;
    const cx = b.x + b.w / 2;
    const left = b.arena.left, right = b.arena.right;
    b.timer -= dt;
    if (b.phase === "walk") {
      b.ghost = false;
      b.guard = false;
      b.dir = heroX < cx ? -1 : 1;
      b.x += b.dir * 60 * dt;
      if (b.timer <= 0) {
        b.n = ((b.n || 0) + 1) % 3;
        b.phase = ["punch", "hop", "rain"][b.n];
        b.timer = { punch: 1.4, hop: 1.0, rain: 1.2 }[b.phase];
        b.did = false;
        b.px = null;
      }
    } else if (b.phase === "punch") {              // a portal opens beside you...
      if (b.px == null) {
        b.side = Math.random() < 0.5 ? -1 : 1;
        b.px = Math.max(left + 24, Math.min(right - 24, heroX + b.side * 190));
        b.py = player.y + 22;
      }
      if (b.timer < 0.6 && !b.did) {               // ...and a big fist shoots out of it
        b.did = true;
        shoot({ kind: "wave", fist: true, x: b.px, y: b.py - 12, w: 34, h: 24, vx: -b.side * 520, vy: 0 });
        sounds.slam();
      }
      if (b.timer <= 0) { b.phase = "walk"; b.timer = 1.8; b.px = null; }
    } else if (b.phase === "hop") {                // sinks into a spot, pops up somewhere else
      if (b.timer > 0.5) {
        b.ghost = true;
        b.guard = true;                            // can't be hurt while he is gone
      } else if (!b.did) {
        b.did = true;
        b.x = left + 60 + Math.random() * (ARENA_WIDTH - 120 - b.w);
        sparks(b.x + b.w / 2, b.y + b.h / 2, 14, ["#ffffff", "#9a5cff"], 200);
      }
      if (b.timer <= 0) { b.ghost = false; b.guard = false; b.phase = "walk"; b.timer = 1.2; }
    } else {                                       // spots rain down
      if (!b.did) {
        b.did = true;
        for (let i = 0; i < 6; i++) {
          const x = left + 60 + ((ARENA_WIDTH - 120) * (i + Math.random() * 0.6)) / 6;
          shoot({ kind: "spot", x, y: -20 - i * 25, vx: 0, vy: 120, r: 14, grav: true });
        }
      }
      if (b.timer <= 0) { b.phase = "walk"; b.timer = 1.8; }
    }
  },

  // THE FINAL BOSS. A giant face of swirling dark energy from the Dark Dimension.
  // He does not move. He has 200 health and gets angrier at 2/3 and 1/3 health:
  //   stage 1: dark orbs and floor ripples      stage 2: adds giant hands and eye beams
  //   stage 3: adds an exploding ring of orbs, and attacks faster
  tenebrax(b, dt) {
    const heroX = player.x + player.w / 2;
    const cx = b.x + b.w / 2;
    const left = b.arena.left;
    const r = b.hp / b.max;
    const stage = r > 0.66 ? 1 : r > 0.33 ? 2 : 3;
    if (b.stage !== stage) {
      if (b.stage) { clearShots(); shake = 0.7; sounds.finBoom(); showToast("TENEBRAX IS FURIOUS!", 3); }
      b.stage = stage;
      b.phase = "idle";
      b.timer = 1.5;
    }
    b.dir = -1;
    b.timer -= dt;
    if (b.phase === "idle") {
      if (b.timer <= 0) {
        const pool = stage === 1 ? ["orbs", "ripple"]
          : stage === 2 ? ["orbs", "ripple", "hands", "beam"]
          : ["orbs", "ripple", "hands", "beam", "burst"];
        b.attack = pool[Math.floor(Math.random() * pool.length)];
        b.phase = "attack";
        b.timer = { orbs: 0.9, ripple: 1.3, hands: 1.6, beam: 1.6, burst: 1.3 }[b.attack];
        b.did = 0;
        b.slamT = 0;
        b.beamOn = false;
        if (b.attack === "hands") {
          b.targets = [heroX, heroX - 140, heroX + 140].map((t) => Math.max(left + 40, Math.min(b.x - 30, t)));
        }
        if (b.attack === "beam") b.high = Math.random() < 0.5;
      }
    } else {
      const a = b.attack, tl = b.timer;
      if (a === "orbs") {                          // five dark orbs in a fan
        if (tl < 0.5 && !b.did) {
          b.did = 1;
          const sx = cx - 60, sy = b.y + 80;
          const base = Math.atan2(player.y + 20 - sy, heroX - sx);
          for (let i = -2; i <= 2; i++) {
            shoot({ kind: "darkorb", x: sx, y: sy, vx: Math.cos(base + i * 0.22) * 250, vy: Math.sin(base + i * 0.22) * 250, r: 11 });
          }
        }
      } else if (a === "ripple") {                 // two ripples roll along the floor (jump them!)
        if (tl < 0.9 && b.did < 1) { b.did = 1; shoot({ kind: "wave", dark: true, x: b.x - 10, y: GROUND - 30, w: 34, h: 30, vx: -270, vy: 0 }); sounds.slam(); }
        if (tl < 0.4 && b.did < 2) { b.did = 2; shoot({ kind: "wave", dark: true, x: b.x - 10, y: GROUND - 30, w: 34, h: 30, vx: -270, vy: 0 }); sounds.slam(); }
      } else if (a === "hands") {                  // giant hands crash down where the red circles were
        if (tl < 0.6 && !b.did) { b.did = 1; b.slamT = 0.35; shake = 0.4; sounds.slam(); }
        if (b.slamT > 0) {
          b.slamT -= dt;
          for (const t of b.targets) {
            hurtHeroes({ x: t - 32, y: 0, w: 64, h: GROUND });
          }
        }
      } else if (a === "beam") {                   // an eye beam across the arena: low (jump it) or high (stay down)
        b.beamOn = tl < 0.5;
        if (b.beamOn) {
          const rect = b.high ? { x: left, y: GROUND - 125, w: b.x - left, h: 44 }
                              : { x: left, y: GROUND - 34, w: b.x - left, h: 14 };
          hurtHeroes(rect);
        }
      } else if (a === "burst") {                  // a ring of orbs explodes outward
        if (tl < 0.6 && !b.did) {
          b.did = 1;
          for (let i = 0; i < 12; i++) {
            const ang = (i * Math.PI * 2) / 12;
            shoot({ kind: "darkorb", x: cx, y: b.y + 85, vx: Math.cos(ang) * 190, vy: Math.sin(ang) * 190, r: 11 });
          }
          shake = 0.4;
          sounds.slam();
        }
      }
      if (tl <= 0) {
        b.phase = "idle";
        b.timer = stage === 1 ? 2.2 : stage === 2 ? 1.7 : 1.3;
        b.beamOn = false;
        b.slamT = 0;
        b.targets = [];
      }
    }
  },

  // A scientist with four metal arms strapped to his back. He walks toward you, then
  // either slams three arms down from above (red circles warn you where) or sweeps
  // one arm along the floor (jump it!). Stomp the scientist himself.
  octopus(b, dt) {
    const heroX = player.x + player.w / 2;
    const cx = b.x + b.w / 2;
    b.timer -= dt;
    if (b.phase === "walk") {
      b.dir = heroX < cx ? -1 : 1;
      b.x += b.dir * 40 * dt;
      if (b.timer <= 0) {
        b.n = ((b.n || 0) + 1) % 2;
        if (b.n === 1) {
          b.phase = "slam";
          b.timer = 1.4;
          b.struck = false;
          const lo = b.arena.left + 30, hi = b.arena.right - 30;
          b.targets = [heroX, heroX - 120, heroX + 120].map((t) => Math.max(lo, Math.min(hi, t)));
        } else {
          b.phase = "sweep";
          b.timer = 1.1;
          b.sweepLen = 0;
        }
      }
    } else if (b.phase === "slam") {               // red circles first, then the arms crash down
      if (b.timer < 0.5 && !b.struck) { b.struck = true; b.slamT = 0.3; shake = 0.3; sounds.slam(); }
      if (b.slamT > 0) {
        b.slamT -= dt;
        for (const t of b.targets) {
          hurtHeroes({ x: t - 18, y: GROUND - 150, w: 36, h: 150 });
        }
      }
      if (b.timer <= 0) { b.phase = "walk"; b.timer = 1.8; b.targets = []; b.slamT = 0; }
    } else {                                       // sweep along the floor
      b.sweepLen = b.timer > 0.4 ? 0 : 280 * Math.min(1, (0.4 - b.timer) / 0.1);
      if (b.sweepLen > 0) {
        const x1 = b.dir > 0 ? cx + 20 : cx - 20 - b.sweepLen;
        hurtHeroes({ x: x1, y: GROUND - 34, w: b.sweepLen, h: 14 });
      }
      if (b.timer <= 0) { b.sweepLen = 0; b.phase = "walk"; b.timer = 1.8; }
    }
  },

  // A proud armored sorcerer-scientist in a green hood and an iron mask.
  // He walks toward you, fires three green bolts at once, and now and then
  // puts up a force field that blocks ALL damage. Wait for it to drop!
  greenhood(b, dt) {
    const heroX = player.x + player.w / 2;
    const cx = b.x + b.w / 2;
    b.timer -= dt;
    if (b.phase === "walk") {
      b.guard = false;
      b.dir = heroX < cx ? -1 : 1;
      b.x += b.dir * 45 * dt;
      if (b.timer <= 0) {
        b.cycle = !b.cycle;                        // bolts, force field, bolts, force field...
        b.phase = b.cycle ? "cast" : "guard";
        b.timer = b.cycle ? 0.9 : 2.2;
        b.fired = false;
      }
    } else if (b.phase === "cast") {
      if (b.timer < 0.4 && !b.fired) {
        b.fired = true;
        const sy = b.y + 34;
        const base = Math.atan2(player.y + 20 - sy, heroX - cx);
        for (const off of [-0.3, 0, 0.3]) {        // three bolts in a fan
          shoot({ kind: "doombolt", x: cx, y: sy, vx: Math.cos(base + off) * 300, vy: Math.sin(base + off) * 300, r: 8 });
        }
      }
      if (b.timer <= 0) { b.phase = "walk"; b.timer = 2.2; }
    } else {                                       // force field is up
      b.guard = true;
      if (b.timer <= 0) { b.guard = false; b.phase = "walk"; b.timer = 2.4; }
    }
  },

  // A wild red goo creature. It lashes out with tendrils (a low one you jump, or a
  // high one you must NOT jump into!) and goes on a three-hop frenzy.
  redmenace(b, dt) {
    const heroX = player.x + player.w / 2;
    const cx = b.x + b.w / 2;
    const floor = GROUND - b.h;
    b.timer -= dt;
    if (b.phase === "stalk") {
      b.dir = heroX < cx ? -1 : 1;
      b.x += b.dir * 110 * dt;
      if (b.timer <= 0) {
        b.cycle = (b.cycle || 0) + 1;
        if (b.cycle % 2) { b.phase = "tendril"; b.timer = 1.1; b.high = Math.random() < 0.5; b.tendril = 0; }
        else { b.phase = "crouch"; b.timer = 0.3; b.hops = 3; }
      }
    } else if (b.phase === "tendril") {            // a warning line first, then it lashes out
      b.tendril = b.timer > 0.4 ? 0 : 300 * Math.min(1, (0.4 - b.timer) / 0.1);
      if (b.tendril > 0 && b.inv <= 0) {
        const x1 = b.dir > 0 ? cx + 24 : cx - 24 - b.tendril;
        const rect = b.high ? { x: x1, y: GROUND - 130, w: b.tendril, h: 50 }
                            : { x: x1, y: GROUND - 36, w: b.tendril, h: 14 };
        hurtHeroes(rect);
      }
      if (b.timer <= 0) { b.tendril = 0; b.phase = "stalk"; b.timer = 1.0; }
    } else if (b.phase === "crouch") {
      b.dir = heroX < cx ? -1 : 1;
      if (b.timer <= 0) {
        b.phase = "air";
        b.vx = Math.max(-420, Math.min(420, (heroX - cx) / 0.7));
        b.vy = -560;
      }
    } else if (b.phase === "air") {
      b.x += b.vx * dt;
      b.vy += 1800 * dt;
      b.y += b.vy * dt;
      if (b.y >= floor && b.vy > 0) {
        b.y = floor;
        shake = 0.15;
        sounds.slam();
        b.hops--;
        if (b.hops > 0) { b.phase = "crouch"; b.timer = 0.25; }
        else { b.phase = "rest"; b.timer = 1.0; }  // worn out: a good time to stomp it
      }
    } else if (b.timer <= 0) {
      b.phase = "stalk";
      b.timer = 1.2;
    }
  },

  // A tall, pale dark-sword wielder. He walks, then does one of three things in turn:
  // calls shadows that chase you, slashes twice with the sword, or sends a dark
  // crescent along the floor. (Dashing makes you untouchable for a moment!)
  necro(b, dt) {
    const heroX = player.x + player.w / 2;
    const cx = b.x + b.w / 2;
    b.timer -= dt;
    if (b.phase === "walk") {
      b.dir = heroX < cx ? -1 : 1;
      b.x += b.dir * 50 * dt;
      if (b.timer <= 0) {
        b.n = ((b.n || 0) + 1) % 3;
        b.phase = ["shades", "slash", "beam"][b.n];
        b.timer = { shades: 1.0, slash: 1.7, beam: 0.9 }[b.phase];
        b.s1 = b.s2 = b.fired = false;
      }
    } else if (b.phase === "shades") {
      if (b.timer < 0.5 && !b.fired) {
        b.fired = true;
        for (let i = 0; i < 3; i++) {
          shoot({ kind: "shade", x: cx + (i - 1) * 30, y: b.y + 10, vx: (i - 1) * 80, vy: -120, r: 11, life: 4.5 });
        }
      }
      if (b.timer <= 0) { b.phase = "walk"; b.timer = 1.8; }
    } else if (b.phase === "slash") {
      if (b.timer < 1.0 && !b.s1) { b.s1 = true; b.slashT = 0.22; shake = 0.12; sounds.slam(); }
      if (b.timer < 0.4 && !b.s2) { b.s2 = true; b.slashT = 0.22; shake = 0.12; sounds.slam(); }
      if (b.slashT > 0) {
        b.slashT -= dt;
        const x1 = b.dir > 0 ? cx + 8 : cx - 8 - 110;
        if (b.inv <= 0) hurtHeroes({ x: x1, y: GROUND - 70, w: 110, h: 70 });
      }
      if (b.timer <= 0) { b.phase = "walk"; b.timer = 2.0; }
    } else {                                       // beam
      if (b.timer < 0.3 && !b.fired) {
        b.fired = true;
        shoot({ kind: "wave", crescent: true, x: cx + b.dir * 40, y: GROUND - 56, w: 30, h: 56, vx: b.dir * 310, vy: 0 });
        sounds.slam();
      }
      if (b.timer <= 0) { b.phase = "walk"; b.timer = 2.0; }
    }
  },

  // Rides a glider high up and lobs toxic flasks that leave green puddles on the floor.
  // Now and then it flashes red, then dives low across the arena. Stomp it then!
  toxin(b, dt) {
    const heroX = player.x + player.w / 2;
    const cx = b.x + b.w / 2;
    const high = GROUND - 150, low = GROUND - b.h;
    const left = b.arena.left, right = b.arena.right;
    b.timer -= dt;
    if (b.phase === "fly") {
      const target = left + ARENA_WIDTH / 2 - b.w / 2 + Math.sin(b.t * 1.0) * 270;
      b.x += (target - b.x) * Math.min(1, dt * 3);
      b.y += (high + Math.sin(b.t * 3) * 10 - b.y) * Math.min(1, dt * 4);
      b.dir = heroX < cx ? -1 : 1;
      b.flask = (b.flask || 0) - dt;
      if (b.flask <= 0) {
        b.flask = 1.6;
        const vx = Math.max(-300, Math.min(300, (heroX - cx) * 0.75));
        shoot({ kind: "flask", x: cx, y: b.y + b.h / 2, vx, vy: -260, r: 10, grav: true });
      }
      if (b.timer <= 0) { b.phase = "warn"; b.timer = 0.7; b.diveDir = heroX < cx ? -1 : 1; }
    } else if (b.phase === "warn") {               // shakes and glows red
      b.x += (Math.random() - 0.5) * 6;
      if (b.timer <= 0) { b.phase = "dive"; b.timer = 1.6; b.dir = b.diveDir; }
    } else if (b.phase === "dive") {
      b.y += (low - b.y) * Math.min(1, dt * 8);
      b.x += b.dir * 400 * dt;
      if (b.x <= left + 10 || b.x >= right - b.w - 10 || b.timer <= 0) { b.phase = "rise"; b.timer = 0.8; }
    } else {                                       // rise
      b.y += (high - b.y) * Math.min(1, dt * 4);
      if (b.timer <= 0) { b.phase = "fly"; b.timer = 5; }
    }
  },

  // A gooey black monster. It stalks you, then either leaps and slams down
  // (sending goo rolling along the floor) or lashes out with a long tongue.
  poison(b, dt) {
    const heroX = player.x + player.w / 2;
    const cx = b.x + b.w / 2;
    const floor = GROUND - b.h;
    b.timer -= dt;
    if (b.phase === "stalk") {
      b.dir = heroX < cx ? -1 : 1;
      b.x += b.dir * 70 * dt;
      if (b.timer <= 0) {
        b.cycle = !b.cycle;                        // leap, tongue, leap, tongue...
        b.phase = b.cycle ? "crouch" : "tongue";
        b.timer = b.cycle ? 0.5 : 1.0;
      }
    } else if (b.phase === "crouch") {
      b.dir = heroX < cx ? -1 : 1;
      if (b.timer <= 0) {
        b.phase = "air";
        b.vx = Math.max(-330, Math.min(330, (heroX - cx) / 0.9));
        b.vy = -680;
      }
    } else if (b.phase === "air") {
      b.x += b.vx * dt;
      b.vy += 1800 * dt;
      b.y += b.vy * dt;
      if (b.y >= floor && b.vy > 0) {              // SLAM!
        b.y = floor;
        const mid = b.x + b.w / 2;
        shoot({ kind: "wave", goo: true, x: mid, y: GROUND - 20, w: 26, h: 20, vx: 210, vy: 0 });
        shoot({ kind: "wave", goo: true, x: mid, y: GROUND - 20, w: 26, h: 20, vx: -210, vy: 0 });
        shake = 0.3;
        sounds.slam();
        b.phase = "stalk";
        b.timer = 1.0;
      }
    } else {                                       // tongue: a warning, then it shoots out
      b.tongue = b.timer > 0.4 ? 0 : 240 * Math.min(1, (0.4 - b.timer) / 0.12);
      if (b.tongue > 0 && b.inv <= 0) {
        const x1 = b.dir > 0 ? cx + 30 : cx - 30 - b.tongue;
        hurtHeroes({ x: x1, y: GROUND - 36, w: b.tongue, h: 14 });
      }
      if (b.timer <= 0) { b.tongue = 0; b.phase = "stalk"; b.timer = 1.2; }
    }
  },

  // Flashes, then dashes across the arena. Jump over it! Then it throws energy orbs.
  chrono(b, dt) {
    const heroX = player.x + player.w / 2;
    b.timer -= dt;
    if (b.phase === "ready") {
      b.dir = heroX < b.x + b.w / 2 ? -1 : 1;
      if (b.timer <= 0) { b.phase = "dash"; b.dashDir = b.dir; sounds.slam(); }
    } else if (b.phase === "dash") {
      b.x += b.dashDir * 560 * dt;
      if (b.x <= b.arena.left + 10 || b.x >= b.arena.right - b.w - 10) {
        b.phase = "fire"; b.timer = 2.0; b.shots = 0;
      }
    } else {
      b.dir = heroX < b.x + b.w / 2 ? -1 : 1;
      if (b.shots < 3 && b.timer < 1.6 - b.shots * 0.5) {
        b.shots++;
        const dx = heroX - (b.x + b.w / 2);
        shoot({ kind: "orb", x: b.x + b.w / 2, y: b.y + 10, vx: Math.max(-340, Math.min(340, dx * 0.9)), vy: -420, r: 11, grav: true });
      }
      if (b.timer <= 0) { b.phase = "ready"; b.timer = 1.3; }
    }
  },
};

// The hero the boss is aiming at: the closest one who is still up.
function targetHero(b) {
  const bx = b.x + b.w / 2;
  let best = null;
  for (const h of heroes) {
    if (h.down) continue;
    if (!best || Math.abs(h.player.x - bx) < Math.abs(best.player.x - bx)) best = h;
  }
  return best || heroes[0];
}

// A boss attack that covers this area hurts every hero standing in it.
function hurtHeroes(rect) {
  for (const h of heroes) {
    if (!h.down && overlap(h.player, rect)) asHero(h, hurtPlayer);
  }
}

function updateBoss(dt) {
  if (!boss) return;
  const b = boss;
  b.t += dt;
  if (b.inv > 0) b.inv -= dt;

  if (b.dead) {                  // falling apart
    b.deathT += dt;
    if (Math.random() < 0.6) {
      sparks(b.x + Math.random() * b.w, b.y + Math.random() * b.h, 3, ["#ffe45e", "#ff8a3d", "#ffffff"], 180);
    }
    if (b.deathT > 1.4) {
      b.arena.done = true;
      if (b.arena.kind === "necro") {              // the prize for beating the Necro Master!
        for (const h of heroes) {                  // the whole team shares the prize
          asHero(h, () => {
            bag.sword = 1;
            selected = HOTBAR.indexOf("sword");
            showToast("YOU WON THE SWORD OF DOOM!", 5);
            sparks(player.x + player.w / 2, player.y + 20, 30, ["#a55bff", "#1d1528", "#ffffff"], 320);
          });
        }
        sounds.power();
      }
      checkpoint = { x: b.arena.right + 60, boss: b.arena.index + 1, score, coins: coinCount, gems: gemCount, heroes: {} };
      for (const h of heroes) {
        if (h.down) reviveHero(h);               // a downed hero comes back when the boss falls
        asHero(h, () => {
          checkpoint.heroes[h.id] = { bag: { ...bag }, charge, maxLives };
          lives = Math.min(maxLives, lives + 1);   // a heart back for beating a boss
        });
      }
      currentArena = null;
      boss = null;
    }
    return;
  }
  if (b.intro > 0) { b.intro -= dt; return; }
  if (heroes.some((h) => h.player && h.player.fin)) return;   // time stops for the boss during a finisher
  if (b.frozen > 0) {            // stuck in webs: can't move or attack
    b.frozen -= dt;
    updateProjectiles(dt);
    return;
  }

  let bossDt = dt;               // webbed bosses move at half speed
  if (b.slow > 0) { b.slow -= dt; bossDt = dt * 0.5; }
  asHero(targetHero(b), () => BOSS_AI[b.kind](b, bossDt));   // the boss goes after one hero at a time
  b.x = Math.max(b.arena.left + 10, Math.min(b.x, b.arena.right - b.w - 10));
  updateProjectiles(dt);
}

function damageBoss(amount, stun = 0.9) {
  const b = boss;
  if (b.guard) {                 // a force field blocks everything
    sparks(b.x + b.w / 2, b.y + b.h / 2, 10, ["#8cff6a", "#ffffff"]);
    sounds.coin();
    return;
  }
  b.hp -= amount;
  b.inv = stun;
  shake = 0.25;
  sounds.smash();
  sparks(b.x + b.w / 2, b.y + b.h / 2, 18, ["#ffffff", "#ffe45e", "#ff8a3d"]);
  if (b.hp <= 0) {
    b.dead = true;
    b.deathT = 0;
    projectiles = [];
    blasts = [];
    b.decoys = [];
    score += 500;
    sounds.win();
    for (let i = 0; i < BOSS_COINS; i++) {   // the boss drops a pile of coins
      coins.push({
        x: b.x + b.w / 2, y: b.y + b.h / 2, free: true,
        vx: (Math.random() - 0.5) * 420, vy: -300 - Math.random() * 350,
      });
    }
  }
}

// Is the hero landing on the boss's head (a stomp) or running into it?
function checkBossContact(oldBottom) {
  if (!boss || boss.dead || boss.intro > 0 || boss.ghost) return;
  const p = player, b = boss;

  // Fake copies: stomp one and it pops. Touching them from the side is harmless.
  for (const d of b.decoys) {
    const box = { x: d.x, y: d.y, w: b.w, h: b.h };
    if (overlap(p, box) && p.vy > 0 && oldBottom <= d.y + 26) {
      sparks(d.x + b.w / 2, d.y + b.h / 2, 12, ["#3fe08a", "#ffffff"]);
      b.decoys = b.decoys.filter((x) => x !== d);
      p.vy = -480;
      sounds.coin();
    }
  }

  if (!overlap(p, b)) return;
  if (p.dashT > 0 && HEROES[heroId].shieldCharge) {   // Star Shield's dash rams the boss with the shield up
    if (!p.dashHit && b.inv <= 0) {
      p.dashHit = true;
      damageBoss(DAMAGE.shieldCharge, 0.9);
      sounds.smash();
      sparks(b.x + b.w / 2, b.y + b.h / 2, 12, ["#6fa8ff", "#ffffff"]);
    }
    return;
  }
  if (p.vy > 0 && oldBottom <= b.y + 26) {          // a stomp!
    p.y = b.y - p.h;
    p.vy = -560;
    p.onGround = false;
    if (b.inv <= 0) damageBoss(p.slamming ? DAMAGE.slam : DAMAGE.stomp);
    if (p.slamming) {
      rings.push({ x: p.x + p.w / 2, y: p.y + p.h, r: 10, life: 0.4, color: "#9ad7ff" });
    }
    p.slamming = false;
  } else if (b.inv <= 0 && !(b.frozen > 0)) {
    hurtPlayer();
  }
}

function updateProjectiles(dt) {
  const a = currentArena;
  projectiles = projectiles.filter((s) => {
    s.x += s.vx * dt;
    s.y += s.vy * dt;
    if (s.grav) s.vy += 900 * dt;
    if (s.kind === "shade") {                          // shadows chase the nearest hero, slowly, then fade
      const p = heroes.reduce((best, h) => (h.down ? best : !best || Math.abs(h.player.x - s.x) < Math.abs(best.x - s.x) ? h.player : best), null) || player;
      const tx = p.x + p.w / 2 - s.x, ty = p.y + 20 - s.y, len = Math.hypot(tx, ty) || 1;
      s.vx += ((tx / len) * 150 - s.vx) * Math.min(1, dt * 2);
      s.vy += ((ty / len) * 150 - s.vy) * Math.min(1, dt * 2);
      s.life -= dt;
      if (s.life <= 0) { sparks(s.x, s.y, 6, ["#3a2f5c", "#9ff6ff"], 120); return false; }
    }

    if (s.kind === "bomb" && s.y >= GROUND - 10) {   // bombs explode on the ground
      blasts.push({ x: s.x, r: 46, life: 0.45, age: 0 });
      sounds.slam();
      shake = 0.15;
      return false;
    }
    if (s.kind === "flask" && s.y >= GROUND - 10) {     // flasks smash into a toxic puddle
      blasts.push({ kind: "puddle", x: s.x, r: 34, h: 14, life: 3.2, age: 0 });
      sparks(s.x, GROUND - 10, 8, ["#7dff5c", "#ffffff"], 150);
      return false;
    }
    if (s.kind === "spot" && s.y >= GROUND - 10) {      // falling spots splat on the floor
      sparks(s.x, GROUND - 10, 6, ["#9a5cff", "#ffffff"], 140);
      return false;
    }
    if (s.kind === "orb" && s.y >= GROUND - 10) {
      sparks(s.x, GROUND - 10, 6, ["#9be7ff", "#ffffff"], 150);
      return false;
    }
    if (!a || s.x < a.left - 60 || s.x > a.right + 60 || s.y < -100 || s.y > GROUND + 40) return false;

    let hit = false;
    for (const h of heroes) {
      if (h.down) continue;
      const p = h.player;
      let touching;
      if (s.kind === "wave") {
        touching = overlap(p, { x: s.x - s.w / 2, y: s.y, w: s.w, h: s.h });
      } else {                                        // round shots
        const nx = Math.max(p.x, Math.min(s.x, p.x + p.w));
        const ny = Math.max(p.y, Math.min(s.y, p.y + p.h));
        touching = Math.hypot(s.x - nx, s.y - ny) < s.r;
      }
      if (touching) { hit = true; asHero(h, hurtPlayer); }
    }
    if (hit) {
      if (s.kind === "wave") return true;             // waves keep going
      sparks(s.x, s.y, 6, ["#ffffff", "#ffb347"], 160);
      return false;
    }
    return true;
  });

  for (const bl of blasts) {
    bl.age += dt;
    bl.life -= dt;
    if (bl.life > 0 && bl.age > 0.08) hurtHeroes({ x: bl.x - bl.r, y: GROUND - (bl.h || 60), w: bl.r * 2, h: bl.h || 60 });
  }
  blasts = blasts.filter((bl) => bl.life > 0);
}

// ---- Drawing the bosses. Each one is drawn around (0,0) = bottom middle of the boss,
//      facing right. The code flips it when the boss faces left.
const BOSS_DRAW = {
  spikeshell(b) {
    ctx.fillStyle = "#8a5a22";                         // feet
    ctx.beginPath(); ctx.ellipse(-18, -4, 14, 7, 0, 0, Math.PI * 2); ctx.ellipse(16, -4, 14, 7, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#2f7a3a";                         // shell
    ctx.beginPath(); ctx.ellipse(-10, -40, 34, 32, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#f4f0e0";                         // shell spikes
    for (let i = 0; i < 5; i++) {
      const a = Math.PI + 0.3 + i * 0.52;
      const bx = -10 + Math.cos(a) * 32, by = -40 + Math.sin(a) * 30;
      ctx.beginPath();
      ctx.moveTo(bx - Math.sin(a) * 7, by + Math.cos(a) * 7);
      ctx.lineTo(-10 + Math.cos(a) * 50, -40 + Math.sin(a) * 47);
      ctx.lineTo(bx + Math.sin(a) * 7, by - Math.cos(a) * 7);
      ctx.fill();
    }
    ctx.fillStyle = "#f0b24a";                         // belly
    ctx.beginPath(); ctx.ellipse(8, -32, 24, 28, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#e8c14a";                         // head
    ctx.beginPath(); ctx.arc(26, -62, 19, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#f0d27a";
    ctx.beginPath(); ctx.ellipse(40, -57, 12, 9, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#d4af37";                         // little crown
    ctx.beginPath(); ctx.moveTo(14, -78); ctx.lineTo(16, -92); ctx.lineTo(22, -82); ctx.lineTo(27, -94); ctx.lineTo(32, -82); ctx.lineTo(38, -90); ctx.lineTo(38, -78); ctx.fill();
    ctx.fillStyle = "#fff";                            // angry eye
    ctx.beginPath(); ctx.arc(31, -68, 5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#111";
    ctx.beginPath(); ctx.arc(33, -68, 2.5, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = "#5a2d00"; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(24, -76); ctx.lineTo(37, -71); ctx.stroke();
    if (b.phase === "breathe") {                       // mouth glows before the fireball
      ctx.fillStyle = "#ff7a1a";
      ctx.beginPath(); ctx.arc(50, -56, 6 + (1 - b.timer) * 6, 0, Math.PI * 2); ctx.fill();
    }
  },

  gearhead(b) {
    ctx.fillStyle = "#ffb347";                         // jet flame
    ctx.beginPath(); ctx.ellipse(0, 2, 12, 9 + Math.sin(b.t * 30) * 3, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#6e7789";                         // arms
    ctx.fillRect(-36, -50, 10, 28); ctx.fillRect(26, -50, 10, 28);
    ctx.fillStyle = "#8d96a8";                         // body
    ctx.fillRect(-24, -48, 48, 40);
    ctx.fillStyle = "#3b4252";
    ctx.fillRect(-14, -40, 28, 16);
    ctx.fillStyle = "#ff4d4d";
    ctx.fillRect(-8, -36, 16, 4);
    ctx.fillStyle = "#aab3c2";                         // head
    ctx.fillRect(-18, -66, 36, 20);
    ctx.fillStyle = b.timer < 0.4 ? "#ffffff" : "#ff2d2d";   // eyes flash white before a shot
    ctx.fillRect(-12, -58, 9, 6); ctx.fillRect(3, -58, 9, 6);
    ctx.strokeStyle = "#6e7789"; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(0, -66); ctx.lineTo(0, -76); ctx.stroke();
    ctx.fillStyle = "#ff2d2d";
    ctx.beginPath(); ctx.arc(0, -78, 4, 0, Math.PI * 2); ctx.fill();
  },

  titan(b) {
    const up = b.phase === "windup";
    ctx.fillStyle = "#4a2a6e";                         // legs
    ctx.fillRect(-28, -22, 22, 22); ctx.fillRect(6, -22, 22, 22);
    ctx.fillStyle = "#7b3fb0";                         // body
    ctx.fillRect(-36, -64, 72, 44);
    ctx.fillStyle = "#c9a227";
    ctx.fillRect(-36, -38, 72, 6);
    ctx.fillStyle = "#7fe3ff";                         // glowing gem
    ctx.beginPath(); ctx.arc(0, -50, 7, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#5a2d86";                         // shoulders and fists
    ctx.beginPath(); ctx.arc(-40, -56, 14, 0, Math.PI * 2); ctx.arc(40, -56, 14, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#9a5bd0";
    if (up) { ctx.fillRect(-52, -96, 16, 40); ctx.fillRect(36, -96, 16, 40); }
    else { ctx.fillRect(-52, -50, 16, 36); ctx.fillRect(36, -50, 16, 36); }
    ctx.fillStyle = "#9a5bd0";                         // helmet
    ctx.fillRect(-16, -86, 32, 24);
    ctx.fillStyle = "#c9a227";
    ctx.beginPath(); ctx.moveTo(-16, -86); ctx.lineTo(-10, -100); ctx.lineTo(0, -88); ctx.lineTo(10, -100); ctx.lineTo(16, -86); ctx.fill();
    ctx.fillStyle = up ? "#ff5d5d" : "#ffe45e";
    ctx.fillRect(-11, -76, 8, 4); ctx.fillRect(3, -76, 8, 4);
  },

  tinker(b) {
    ctx.fillStyle = "#ffb347";                         // hover flame
    ctx.beginPath(); ctx.ellipse(0, 6, 14, 8 + Math.sin(b.t * 30) * 3, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#e8453c";                         // egg-shaped pod
    ctx.beginPath(); ctx.ellipse(0, -22, 36, 22, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#f6c8a0";
    ctx.beginPath(); ctx.ellipse(0, -12, 28, 8, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#f2c9a0";                         // the doctor
    ctx.beginPath(); ctx.arc(0, -40, 9, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#6b3b17";                         // big mustache
    ctx.beginPath(); ctx.ellipse(-6, -36, 7, 3, -0.2, 0, Math.PI * 2); ctx.ellipse(6, -36, 7, 3, 0.2, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#9ad7ff";                         // goggles
    ctx.beginPath(); ctx.arc(-4, -43, 3.5, 0, Math.PI * 2); ctx.arc(4, -43, 3.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "rgba(160, 220, 255, 0.35)";       // glass dome
    ctx.beginPath(); ctx.ellipse(0, -36, 18, 18, 0, Math.PI, 0); ctx.fill();
  },

  trickster(b) {
    ctx.fillStyle = "#1f7a4d";                         // green cloak
    ctx.beginPath(); ctx.moveTo(-18, 0); ctx.lineTo(-12, -48); ctx.lineTo(12, -48); ctx.lineTo(18, 0); ctx.fill();
    ctx.fillStyle = "#12392a";
    ctx.beginPath(); ctx.moveTo(-6, 0); ctx.lineTo(-4, -46); ctx.lineTo(4, -46); ctx.lineTo(6, 0); ctx.fill();
    ctx.fillStyle = "#d4af37";                         // belt
    ctx.fillRect(-12, -26, 24, 4);
    ctx.fillStyle = "#e8e0d0";                         // face
    ctx.beginPath(); ctx.arc(0, -56, 9, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = "#d4af37"; ctx.lineWidth = 3;    // curvy golden horns
    ctx.beginPath();
    ctx.moveTo(-7, -62); ctx.quadraticCurveTo(-16, -70, -12, -86);
    ctx.moveTo(7, -62); ctx.quadraticCurveTo(16, -70, 12, -86);
    ctx.stroke();
    ctx.fillStyle = "#12392a";                         // sly eyes and grin
    ctx.fillRect(1, -58, 4, 2);
    ctx.strokeStyle = "#12392a"; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.arc(2, -53, 4, 0.2, Math.PI - 0.5); ctx.stroke();
  },

  wormhole(b) {
    ctx.fillStyle = "#f2f3f7";                         // tall, thin, white
    ctx.fillRect(-10, -30, 8, 30); ctx.fillRect(2, -30, 8, 30);
    ctx.fillRect(-14, -64, 28, 36);
    ctx.fillRect(-24, -62, 8, 32); ctx.fillRect(16, -62, 8, 32);
    ctx.beginPath(); ctx.ellipse(0, -76, 13, 15, 0, 0, Math.PI * 2); ctx.fill();
    drawPortalSpot(-6, -50, 6, b.t); drawPortalSpot(7, -40, 5, b.t + 1);   // black portal spots all over
    drawPortalSpot(-4, -20, 5, b.t + 2); drawPortalSpot(-20, -48, 4, b.t + 3);
    drawPortalSpot(20, -44, 4, b.t + 4); drawPortalSpot(6, -83, 3, b.t + 5);
    ctx.fillStyle = "#111";                            // big black eyes and a wide grin
    ctx.beginPath(); ctx.ellipse(-5, -77, 4, 6, 0, 0, Math.PI * 2); ctx.ellipse(5, -77, 4, 6, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#fff";
    ctx.fillRect(-5, -80, 2, 2); ctx.fillRect(5, -80, 2, 2);
    ctx.strokeStyle = "#111"; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(0, -72, 7, 0.2, Math.PI - 0.2); ctx.stroke();
  },

  tenebrax(b) {
    const t = b.t, st = b.stage || 1;
    const col = st === 1 ? "180, 90, 255" : st === 2 ? "255, 90, 200" : "255, 235, 255";
    for (let i = 0; i < 10; i++) {                     // swirling dark energy all around
      ctx.strokeStyle = "rgba(" + col + ", " + (0.22 + 0.1 * Math.sin(t * 2 + i)) + ")";
      ctx.lineWidth = 6;
      ctx.beginPath(); ctx.arc(0, -85, 74 + i * 9, t * 0.8 + i, t * 0.8 + i + 2.2); ctx.stroke();
    }
    ctx.strokeStyle = "rgba(" + col + ", 0.5)"; ctx.lineWidth = 4;   // tendrils curling up from the top
    for (let i = 0; i < 7; i++) {
      const x = -90 + i * 30, sw = Math.sin(t * 2 + i) * 14;
      ctx.beginPath(); ctx.moveTo(x, -150); ctx.quadraticCurveTo(x + sw, -190, x - sw, -215); ctx.stroke();
    }
    ctx.fillStyle = "#0b0318";                         // the great dark face
    ctx.beginPath(); ctx.ellipse(0, -85, 98, 86, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = "rgba(" + col + ", 0.35)"; ctx.lineWidth = 2;
    for (let i = 0; i < 5; i++) {                      // swirls inside the face
      ctx.beginPath(); ctx.arc(0, -85, 20 + i * 15, -t * 1.2 + i, -t * 1.2 + i + 1.6); ctx.stroke();
    }
    const charging = b.phase === "attack" && b.attack === "beam" && b.timer > 0.5;
    ctx.fillStyle = "rgba(" + col + ", 0.35)";         // glow around the eyes
    ctx.beginPath(); ctx.ellipse(-45, -100, 36, 20, -0.35, 0, Math.PI * 2); ctx.ellipse(45, -100, 36, 20, 0.35, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = charging ? "#ffffff" : "#f2e6ff";  // eyes
    ctx.beginPath(); ctx.ellipse(-45, -100, 28, 12, -0.35, 0, Math.PI * 2); ctx.ellipse(45, -100, 28, 12, 0.35, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#1a0830";
    ctx.beginPath(); ctx.ellipse(-50, -100, 5, 11, 0, 0, Math.PI * 2); ctx.ellipse(40, -100, 5, 11, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#000";                            // a dark void for a nose and mouth
    ctx.beginPath(); ctx.moveTo(0, -85); ctx.lineTo(-10, -66); ctx.lineTo(10, -66); ctx.fill();
    ctx.beginPath(); ctx.ellipse(0, -45, 56, 18, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = "rgba(" + col + ", 0.9)"; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.ellipse(0, -45, 56, 18, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath();                                   // jagged glowing teeth
    for (let i = 0; i <= 10; i++) ctx.lineTo(-50 + i * 10, -50 + (i % 2 ? 9 : 0));
    ctx.stroke();
    if (st === 3) {                                    // cracks of white light when he is furious
      ctx.strokeStyle = "rgba(255,255,255,0.85)"; ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-45, -88); ctx.lineTo(-62, -60); ctx.lineTo(-52, -38);
      ctx.moveTo(45, -88); ctx.lineTo(64, -62); ctx.lineTo(50, -36);
      ctx.moveTo(0, -140); ctx.lineTo(8, -118); ctx.lineTo(-4, -104);
      ctx.stroke();
    }
  },

  octopus(b) {
    const t = b.t;
    ctx.strokeStyle = "#8d98a0"; ctx.lineCap = "round";   // four metal arms waving behind
    for (let i = 0; i < 4; i++) {
      const side = i < 2 ? -1 : 1, hi = i % 2 ? 1 : 0;
      const wob = Math.sin(t * 3 + i * 1.7) * 10;
      const sx = side * 6, sy = -52;
      const mx = side * (30 + hi * 14), my = -70 - hi * 10 + wob;
      const ex = side * (50 + hi * 12), ey = -34 + hi * 20 - wob * 0.5;
      ctx.lineWidth = 7;
      ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(mx, my); ctx.lineTo(ex, ey); ctx.stroke();
      ctx.strokeStyle = "#ffd23f"; ctx.lineWidth = 2;     // glowing joints
      ctx.beginPath(); ctx.arc(mx, my, 3, 0, Math.PI * 2); ctx.stroke();
      ctx.strokeStyle = "#8d98a0";
      ctx.lineWidth = 3;                                  // claw at the tip
      ctx.beginPath(); ctx.moveTo(ex, ey); ctx.lineTo(ex + side * 7, ey - 5); ctx.moveTo(ex, ey); ctx.lineTo(ex + side * 7, ey + 5); ctx.stroke();
    }
    ctx.lineCap = "butt";
    ctx.fillStyle = "#4a3b2a";                            // legs
    ctx.fillRect(-12, -22, 10, 22); ctx.fillRect(2, -22, 10, 22);
    ctx.fillStyle = "#6b5a3a";                            // long coat
    ctx.beginPath(); ctx.moveTo(-18, -18); ctx.lineTo(-14, -60); ctx.lineTo(14, -60); ctx.lineTo(18, -18); ctx.fill();
    ctx.fillStyle = "#5d6b66";                            // metal harness on the back
    ctx.fillRect(-12, -58, 24, 10);
    ctx.fillStyle = "#ffd23f"; ctx.fillRect(-3, -56, 6, 6);
    ctx.fillStyle = "#f2c9a0";                            // bald head
    ctx.beginPath(); ctx.arc(0, -70, 11, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#222";                               // round dark goggles
    ctx.beginPath(); ctx.arc(-4, -71, 4, 0, Math.PI * 2); ctx.arc(5, -71, 4, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#ff7a3a";
    ctx.fillRect(-5, -72, 2, 2); ctx.fillRect(4, -72, 2, 2);
    ctx.strokeStyle = "#7a4b2a"; ctx.lineWidth = 1.5;     // grumpy mouth
    ctx.beginPath(); ctx.moveTo(-3, -62); ctx.lineTo(4, -63); ctx.stroke();
  },

  greenhood(b) {
    ctx.fillStyle = "#1f4d2a";                         // long cape behind him
    ctx.beginPath(); ctx.moveTo(-8, -62); ctx.lineTo(-32, -2); ctx.lineTo(-4, -4); ctx.fill();
    ctx.fillStyle = "#4d5a56";                         // iron boots
    ctx.fillRect(-14, -22, 12, 22); ctx.fillRect(2, -22, 12, 22);
    ctx.fillStyle = "#2f7a3a";                         // green tunic
    ctx.beginPath(); ctx.moveTo(-18, -22); ctx.lineTo(-16, -62); ctx.lineTo(16, -62); ctx.lineTo(18, -22); ctx.fill();
    ctx.fillStyle = "#d4af37";                         // gold sash
    ctx.fillRect(-17, -36, 34, 5);
    ctx.fillStyle = "#8d98a0";                         // iron chest plate and shoulders
    ctx.fillRect(-12, -60, 24, 16);
    ctx.beginPath(); ctx.arc(-18, -60, 8, 0, Math.PI * 2); ctx.arc(18, -60, 8, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#2f7a3a";                         // arms
    ctx.fillRect(-26, -58, 8, 26);
    if (b.phase === "cast") {                          // arm raised, green magic gathering
      ctx.fillRect(16, -82, 8, 26);
      ctx.fillStyle = "rgba(140, 255, 106, 0.8)";
      ctx.beginPath(); ctx.arc(20, -88, 5 + (1 - b.timer / 0.9) * 8, 0, Math.PI * 2); ctx.fill();
    } else {
      ctx.fillRect(18, -58, 8, 26);
    }
    ctx.fillStyle = "#256b30";                         // the big green hood
    ctx.beginPath();
    ctx.moveTo(-13, -60); ctx.quadraticCurveTo(-16, -86, 0, -92); ctx.quadraticCurveTo(16, -86, 13, -60);
    ctx.fill();
    ctx.fillStyle = "#c0c7cc";                         // iron mask
    ctx.fillRect(-8, -80, 16, 20);
    ctx.fillStyle = "#8cff6a";                         // glowing eye slits
    ctx.fillRect(-5, -73, 4, 2); ctx.fillRect(1, -73, 4, 2);
    ctx.fillStyle = "#8d98a0";
    ctx.fillRect(-1, -70, 2, 8);
    if (b.guard) {                                     // the force field
      ctx.fillStyle = "rgba(100, 255, 120, 0.22)";
      ctx.strokeStyle = "rgba(160, 255, 160, 0.9)";
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(0, -44, 58, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    }
  },

  redmenace(b) {
    ctx.save();
    if (b.phase === "crouch") ctx.scale(1.12, 0.8);    // squashes before a hop
    ctx.strokeStyle = "#a1121a"; ctx.lineWidth = 6; ctx.lineCap = "round";
    for (let i = 0; i < 4; i++) {                      // wriggling tendrils
      const a = -2.6 + i * 0.5, w = Math.sin(b.t * 6 + i) * 8;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * 24, -34 + Math.sin(a) * 24);
      ctx.quadraticCurveTo(Math.cos(a) * 44 + w, -34 + Math.sin(a) * 44, Math.cos(a) * 54, -34 + Math.sin(a) * 52 + w);
      ctx.stroke();
    }
    ctx.lineCap = "butt";
    ctx.fillStyle = "#b3151f";                         // red body
    ctx.beginPath(); ctx.ellipse(0, -34, 34, 34, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#8f0f18";
    ctx.beginPath(); ctx.ellipse(8, -28, 24, 26, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#b3151f";
    ctx.beginPath(); ctx.ellipse(-32, -30, 12, 22, 0.3, 0, Math.PI * 2); ctx.ellipse(32, -30, 12, 22, -0.3, 0, Math.PI * 2); ctx.fill();
    for (let i = -2; i <= 2; i++) {                    // drips
      ctx.beginPath(); ctx.ellipse(i * 14, -3 + Math.sin(b.t * 6 + i) * 2, 8, 6, 0, 0, Math.PI * 2); ctx.fill();
    }
    ctx.beginPath(); ctx.ellipse(8, -62, 24, 20, 0, 0, Math.PI * 2); ctx.fill();   // head
    ctx.fillStyle = "#e03a3a";                         // shine
    ctx.beginPath(); ctx.ellipse(-10, -50, 10, 5, -0.4, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#ffffff";                         // narrow, angry eye
    ctx.beginPath(); ctx.moveTo(0, -70); ctx.lineTo(22, -74); ctx.lineTo(24, -64); ctx.lineTo(6, -62); ctx.closePath(); ctx.fill();
    ctx.fillStyle = "#111";
    ctx.fillRect(14, -70, 3, 6);
    ctx.fillStyle = "#2a0509";                         // grinning mouth
    ctx.beginPath(); ctx.ellipse(16, -52, 16, 7, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#ffffff";
    for (let i = 0; i < 5; i++) {
      ctx.beginPath(); ctx.moveTo(4 + i * 6, -58); ctx.lineTo(7 + i * 6, -52); ctx.lineTo(10 + i * 6, -58); ctx.fill();
    }
    if (b.phase === "tendril") {
      const y = b.high ? -105 : -29;
      if (b.tendril === 0) {                           // warning line
        ctx.strokeStyle = "rgba(255, 60, 60, 0.55)"; ctx.lineWidth = 3;
        ctx.setLineDash([10, 8]);
        ctx.beginPath(); ctx.moveTo(24, y); ctx.lineTo(324, y); ctx.stroke();
        ctx.setLineDash([]);
      } else {                                         // the tendril lashes out
        ctx.strokeStyle = "#a1121a"; ctx.lineWidth = b.high ? 18 : 12; ctx.lineCap = "round";
        ctx.beginPath(); ctx.moveTo(24, b.high ? -60 : -34); ctx.quadraticCurveTo(24 + b.tendril * 0.5, y - 8, 24 + b.tendril, y); ctx.stroke();
        ctx.lineCap = "butt";
      }
    }
    ctx.restore();
  },

  necro(b) {
    const swinging = b.slashT > 0;
    const raised = b.phase === "slash" && !swinging;
    ctx.fillStyle = "#14121a";                         // tattered black robes
    ctx.beginPath();
    ctx.moveTo(-24, 0); ctx.lineTo(-16, -62); ctx.lineTo(16, -62); ctx.lineTo(26, 0);
    for (let i = 0; i < 6; i++) { ctx.lineTo(22 - i * 8, i % 2 ? -6 : 4); }
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = "#3a2f5c"; ctx.lineWidth = 2;    // dark veins
    ctx.beginPath(); ctx.moveTo(-8, -10); ctx.lineTo(-4, -40); ctx.lineTo(-10, -58); ctx.moveTo(10, -8); ctx.lineTo(6, -34); ctx.stroke();
    ctx.fillStyle = "#2c2a38";                         // armor with shoulder spikes
    ctx.fillRect(-14, -72, 28, 22);
    ctx.beginPath(); ctx.moveTo(-14, -72); ctx.lineTo(-28, -90); ctx.lineTo(-8, -66); ctx.moveTo(14, -72); ctx.lineTo(28, -90); ctx.lineTo(8, -66); ctx.fill();
    ctx.fillStyle = "#cfd6dc";                         // pale, gaunt face
    ctx.beginPath(); ctx.ellipse(2, -82, 10, 12, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#9ff6ff";                         // hollow glowing eyes
    ctx.fillRect(-2, -86, 4, 3); ctx.fillRect(5, -86, 4, 3);
    ctx.fillStyle = "#14121a";                         // jagged horned crown
    ctx.beginPath();
    ctx.moveTo(-8, -90); ctx.lineTo(-12, -106); ctx.lineTo(-3, -94); ctx.lineTo(2, -110); ctx.lineTo(7, -94); ctx.lineTo(14, -106); ctx.lineTo(12, -90);
    ctx.fill();
    ctx.save();                                        // the dark sword
    ctx.translate(18, -54);
    ctx.rotate(raised ? -2.3 : swinging ? 0.5 : -0.4);
    ctx.scale(1.2, 1.2);
    drawDoomSword(50);
    ctx.restore();
    if (swinging) {                                    // slash trail
      ctx.strokeStyle = "rgba(165, 91, 255, 0.8)"; ctx.lineWidth = 10;
      ctx.beginPath(); ctx.arc(8, -40, 90, -0.9, 0.5); ctx.stroke();
    }
  },

  toxin(b) {
    if (b.phase === "warn") {                          // red glow before the dive
      ctx.fillStyle = "rgba(255, 70, 70, 0.35)";
      ctx.beginPath(); ctx.arc(0, -26, 48, 0, Math.PI * 2); ctx.fill();
    }
    ctx.fillStyle = "#ffb347";                         // glider jet flame
    ctx.beginPath(); ctx.ellipse(-44, -8, 12 + Math.sin(b.t * 35) * 3, 5, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#2f8a3a";                         // the glider
    ctx.beginPath();
    ctx.moveTo(-38, -4); ctx.lineTo(-20, -14); ctx.lineTo(30, -10); ctx.lineTo(46, -4); ctx.lineTo(26, 2); ctx.lineTo(-30, 4);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = "#9be34a"; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(-28, -2); ctx.lineTo(36, -5); ctx.stroke();
    ctx.fillStyle = "#4b1f6b";                         // boots
    ctx.fillRect(-10, -16, 7, 12); ctx.fillRect(4, -16, 7, 12);
    ctx.fillStyle = "#6a2c91";                         // tunic
    ctx.beginPath(); ctx.moveTo(-14, -16); ctx.lineTo(-10, -42); ctx.lineTo(12, -42); ctx.lineTo(16, -16); ctx.fill();
    ctx.fillStyle = "#e6a02e";
    ctx.fillRect(-13, -26, 28, 4);
    ctx.fillStyle = "#5cc75a";                         // green face with big pointy ears
    ctx.beginPath(); ctx.arc(2, -52, 11, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.moveTo(-8, -54); ctx.lineTo(-22, -62); ctx.lineTo(-8, -48); ctx.fill();
    ctx.beginPath(); ctx.moveTo(12, -54); ctx.lineTo(26, -62); ctx.lineTo(12, -48); ctx.fill();
    ctx.fillStyle = "#ffe45e";                         // glowing eyes
    ctx.fillRect(-3, -56, 4, 3); ctx.fillRect(5, -56, 4, 3);
    ctx.fillStyle = "#ffffff";                         // toothy grin
    ctx.beginPath(); ctx.moveTo(-4, -49); ctx.lineTo(9, -49); ctx.lineTo(2, -44); ctx.fill();
    ctx.fillStyle = "#2a0e3a";                         // pointy hat
    ctx.beginPath(); ctx.moveTo(-9, -60); ctx.lineTo(2, -80); ctx.lineTo(13, -60); ctx.fill();
    ctx.fillStyle = "#7dff5c";                         // toxic flask in hand
    ctx.beginPath(); ctx.arc(22, -38, 5 + (b.phase === "fly" && b.flask < 0.4 ? 2 : 0), 0, Math.PI * 2); ctx.fill();
  },

  poison(b) {
    ctx.save();
    if (b.phase === "crouch") ctx.scale(1.12, 0.8);    // squashes down before a leap
    ctx.fillStyle = "#15101f";                         // black, gooey body
    ctx.beginPath(); ctx.ellipse(0, -34, 36, 34, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath();                                   // huge arms
    ctx.ellipse(-32, -30, 13, 22, 0.3, 0, Math.PI * 2);
    ctx.ellipse(32, -30, 13, 22, -0.3, 0, Math.PI * 2);
    ctx.fill();
    for (let i = -2; i <= 2; i++) {                    // goo dripping at the bottom
      ctx.beginPath(); ctx.ellipse(i * 14, -3 + Math.sin(b.t * 5 + i) * 1.5, 9, 6, 0, 0, Math.PI * 2); ctx.fill();
    }
    ctx.fillStyle = "#2c2144";                         // glossy shine
    ctx.beginPath(); ctx.ellipse(-12, -50, 12, 6, -0.4, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#15101f";                         // head
    ctx.beginPath(); ctx.ellipse(10, -62, 28, 22, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#ffffff";                         // claws
    for (let i = 0; i < 3; i++) {
      ctx.beginPath(); ctx.moveTo(40 + i * 6, -10); ctx.lineTo(44 + i * 6, 0); ctx.lineTo(48 + i * 6, -10); ctx.fill();
    }
    ctx.beginPath();                                   // big angry white eye
    ctx.moveTo(2, -72); ctx.lineTo(24, -77); ctx.lineTo(27, -65); ctx.lineTo(8, -62);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = "#5a0f2a";                         // mouth full of teeth
    ctx.beginPath(); ctx.ellipse(18, -50, 17, 8, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#ffffff";
    for (let i = 0; i < 5; i++) {
      ctx.beginPath(); ctx.moveTo(5 + i * 7, -57); ctx.lineTo(8 + i * 7, -50); ctx.lineTo(11 + i * 7, -57); ctx.fill();
      ctx.beginPath(); ctx.moveTo(5 + i * 7, -43); ctx.lineTo(8 + i * 7, -49); ctx.lineTo(11 + i * 7, -43); ctx.fill();
    }
    const len = b.tongue > 0 ? b.tongue : (b.phase === "tongue" ? 18 : 0);
    if (len > 0) {                                     // the long tongue lashes along the floor
      ctx.strokeStyle = "#c0396b"; ctx.lineWidth = 8; ctx.lineCap = "round";
      ctx.beginPath(); ctx.moveTo(30, -50); ctx.quadraticCurveTo(30 + len * 0.4, -44, 30 + len, -29); ctx.stroke();
      ctx.lineCap = "butt";
    }
    ctx.restore();
  },

  chrono(b) {
    if (b.phase === "ready" && b.timer < 0.8) {        // glows before it dashes
      ctx.fillStyle = "rgba(120, 220, 255, 0.35)";
      ctx.beginPath(); ctx.arc(0, -38, 44 + Math.sin(b.t * 40) * 4, 0, Math.PI * 2); ctx.fill();
    }
    ctx.fillStyle = "#1c2f73";                         // flowing cape
    ctx.beginPath(); ctx.moveTo(-8, -60); ctx.lineTo(-34, -6); ctx.lineTo(-6, -14); ctx.fill();
    ctx.fillStyle = "#2a3d8a";                         // legs
    ctx.fillRect(-14, -24, 11, 24); ctx.fillRect(3, -24, 11, 24);
    ctx.fillStyle = "#3558b8";                         // armor
    ctx.fillRect(-18, -62, 36, 40);
    ctx.fillStyle = "#d4af37";
    ctx.fillRect(-18, -62, 36, 4); ctx.fillRect(-18, -26, 36, 4);
    ctx.fillStyle = "#ffffff";                         // clock on the chest
    ctx.beginPath(); ctx.arc(0, -42, 9, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = "#d4af37"; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(0, -42); ctx.lineTo(0, -48); ctx.moveTo(0, -42); ctx.lineTo(5, -40); ctx.stroke();
    ctx.fillStyle = "#d4af37";                         // helmet with a glowing visor
    ctx.fillRect(-13, -80, 26, 20);
    ctx.fillStyle = "#7fe3ff";
    ctx.fillRect(-9, -73, 18, 5);
    ctx.fillStyle = "#d4af37";
    ctx.beginPath(); ctx.moveTo(-13, -80); ctx.lineTo(0, -92); ctx.lineTo(13, -80); ctx.fill();
  },
};

function drawBossFigure(b, x, y, alpha) {
  ctx.save();
  ctx.translate(x + b.w / 2, y + b.h);
  ctx.scale(b.dir, 1);
  ctx.globalAlpha = alpha;
  BOSS_DRAW[b.kind](b);
  ctx.restore();
}

function drawBossStuff() {
  for (const bl of blasts) {
    if (bl.kind === "puddle") { drawPuddle(bl); continue; }   // toxic puddles; bomb explosions are below
    const grow = 1 - bl.life / 0.45;
    ctx.fillStyle = "rgba(255, 150, 40, 0.85)";
    ctx.beginPath(); ctx.ellipse(bl.x, GROUND - 6, bl.r * (0.5 + grow), 30 * (0.6 + grow), 0, Math.PI, 0); ctx.fill();
    ctx.fillStyle = "rgba(255, 240, 160, 0.9)";
    ctx.beginPath(); ctx.ellipse(bl.x, GROUND - 6, bl.r * 0.5 * (0.5 + grow), 16 * (0.6 + grow), 0, Math.PI, 0); ctx.fill();
  }

  if (boss) {
    const b = boss;
    for (const d of b.decoys) {                        // the flickering fakes
      drawBossFigure(b, d.x, d.y, 0.35 + 0.25 * Math.sin(clock * 18 + d.x));
    }
    let alpha = 1;
    let x = b.x, y = b.y;
    if (b.inv > 0 && Math.floor(b.t * 20) % 2 === 0) alpha = 0.5;   // blink when hit
    if (b.ghost) alpha = 0;                            // Wormhole is inside a spot
    if (b.dead) {                                      // shake and fade away
      x += (Math.random() - 0.5) * 8;
      alpha = Math.max(0, 1 - b.deathT / 1.4);
    }
    drawBossFigure(b, x, y, alpha);
    if (b.kind === "octopus") drawOctopusArms(b);
    if (b.kind === "wormhole") drawWormholePortals(b);
    if (b.kind === "tenebrax") drawTenebraxFx(b);
    if (b.frozen > 0) {                                // a solid white web cocoon!
      const wx = b.x + b.w / 2, wy = b.y + b.h / 2;
      ctx.fillStyle = "rgba(245, 250, 255, 0.7)";
      ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.ellipse(wx, wy, b.w / 2 + 22, b.h / 2 + 18, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = "rgba(150, 170, 190, 0.8)"; ctx.lineWidth = 1.5;
      ctx.beginPath();
      for (let i = 0; i < 8; i++) { const a = (i * Math.PI) / 4; ctx.moveTo(wx, wy); ctx.lineTo(wx + Math.cos(a) * (b.w / 2 + 22), wy + Math.sin(a) * (b.h / 2 + 18)); }
      ctx.stroke();
      ctx.beginPath(); ctx.ellipse(wx, wy, (b.w / 2 + 22) * 0.55, (b.h / 2 + 18) * 0.55, 0, 0, Math.PI * 2); ctx.stroke();
    }
    if (b.slow > 0) {                                  // webbed: a white web over the boss
      ctx.strokeStyle = "rgba(255, 255, 255, 0.85)"; ctx.lineWidth = 1.5;
      const wx = b.x + b.w / 2, wy = b.y + b.h / 2;
      ctx.beginPath();
      for (let i = 0; i < 8; i++) { const a = (i * Math.PI) / 4; ctx.moveTo(wx, wy); ctx.lineTo(wx + Math.cos(a) * 46, wy + Math.sin(a) * 46); }
      ctx.stroke();
      ctx.beginPath(); ctx.arc(wx, wy, 22, 0, Math.PI * 2); ctx.arc(wx, wy, 40, 0, Math.PI * 2); ctx.stroke();
    }
  }

  for (const s of projectiles) {
    if (s.kind === "fire") {
      ctx.fillStyle = "#ff7a1a"; ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#ffe45e"; ctx.beginPath(); ctx.arc(s.x, s.y, s.r * 0.5, 0, Math.PI * 2); ctx.fill();
    } else if (s.kind === "laser") {
      ctx.fillStyle = "#ff2d2d"; ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#ffffff"; ctx.beginPath(); ctx.arc(s.x, s.y, s.r * 0.45, 0, Math.PI * 2); ctx.fill();
    } else if (s.kind === "doombolt") {
      ctx.fillStyle = "rgba(140, 255, 106, 0.4)"; ctx.beginPath(); ctx.arc(s.x, s.y, s.r + 5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#8cff6a"; ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#ffffff"; ctx.beginPath(); ctx.arc(s.x, s.y, s.r * 0.4, 0, Math.PI * 2); ctx.fill();
    } else if (s.kind === "shade") {
      ctx.fillStyle = "#14121a"; ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#9ff6ff"; ctx.fillRect(s.x - 5, s.y - 3, 3, 3); ctx.fillRect(s.x + 2, s.y - 3, 3, 3);
    } else if (s.kind === "flask") {
      ctx.fillStyle = "rgba(125, 255, 92, 0.4)"; ctx.beginPath(); ctx.arc(s.x, s.y, s.r + 5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#7dff5c"; ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#6b4a2a"; ctx.fillRect(s.x - 3, s.y - s.r - 4, 6, 5);
    } else if (s.kind === "darkorb") {
      ctx.fillStyle = "rgba(180, 90, 255, 0.45)"; ctx.beginPath(); ctx.arc(s.x, s.y, s.r + 6, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#2a0a4f"; ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#f2e6ff"; ctx.beginPath(); ctx.arc(s.x, s.y, s.r * 0.4, 0, Math.PI * 2); ctx.fill();
    } else if (s.kind === "spot") {
      drawPortalSpot(s.x, s.y, s.r, clock);
    } else if (s.kind === "wave" && s.fist) {
      ctx.fillStyle = "#f2f3f7";
      ctx.beginPath(); ctx.roundRect(s.x - s.w / 2, s.y, s.w, s.h, 8); ctx.fill();
      drawPortalSpot(s.x, s.y + s.h / 2, 5, clock);
      ctx.fillStyle = "rgba(255,255,255,0.5)";
      ctx.fillRect(s.x - Math.sign(s.vx) * 36 - 12, s.y + 6, 24, 4);
    } else if (s.kind === "wave" && s.dark) {
      ctx.fillStyle = "#1c0838";
      ctx.beginPath(); ctx.moveTo(s.x - s.w / 2, s.y + s.h); ctx.lineTo(s.x - s.w / 4, s.y + 4); ctx.lineTo(s.x, s.y + s.h * 0.5); ctx.lineTo(s.x + s.w / 4, s.y); ctx.lineTo(s.x + s.w / 2, s.y + s.h); ctx.fill();
      ctx.strokeStyle = "#b45aff"; ctx.lineWidth = 2; ctx.stroke();
    } else if (s.kind === "wave" && s.crescent) {
      ctx.save();
      ctx.translate(s.x, s.y + s.h / 2);
      ctx.scale(Math.sign(s.vx), 1);
      ctx.strokeStyle = "rgba(165, 91, 255, 0.9)"; ctx.lineWidth = 10;
      ctx.beginPath(); ctx.arc(-14, 0, 28, -1.1, 1.1); ctx.stroke();
      ctx.strokeStyle = "#14121a"; ctx.lineWidth = 5;
      ctx.beginPath(); ctx.arc(-14, 0, 28, -1.1, 1.1); ctx.stroke();
      ctx.restore();
    } else if (s.kind === "wave" && s.goo) {
      ctx.fillStyle = "#15101f";
      ctx.beginPath(); ctx.ellipse(s.x, s.y + s.h / 2, s.w / 2 + 3, s.h / 2, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#4a3a6e";
      ctx.beginPath(); ctx.ellipse(s.x - 4, s.y + s.h / 2 - 4, 5, 3, 0, 0, Math.PI * 2); ctx.fill();
    } else if (s.kind === "wave") {
      ctx.fillStyle = "#c58bff";
      ctx.beginPath(); ctx.moveTo(s.x - s.w / 2, s.y + s.h); ctx.lineTo(s.x, s.y); ctx.lineTo(s.x + s.w / 2, s.y + s.h); ctx.fill();
    } else if (s.kind === "bomb") {
      ctx.fillStyle = "#222"; ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#ff4d4d"; ctx.fillRect(s.x - 2, s.y - s.r - 4, 4, 5);
    } else if (s.kind === "dagger") {
      ctx.fillStyle = "#3fe08a";
      ctx.beginPath();
      ctx.moveTo(s.x + Math.sign(s.vx) * 14, s.y); ctx.lineTo(s.x - Math.sign(s.vx) * 8, s.y - 5); ctx.lineTo(s.x - Math.sign(s.vx) * 8, s.y + 5);
      ctx.fill();
    } else if (s.kind === "orb") {
      ctx.fillStyle = "rgba(120, 220, 255, 0.6)"; ctx.beginPath(); ctx.arc(s.x, s.y, s.r + 4, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#e8fbff"; ctx.beginPath(); ctx.arc(s.x, s.y, s.r * 0.7, 0, Math.PI * 2); ctx.fill();
    }
  }
}

// The boss's name and health bar (drawn on the screen, not in the world).
function drawBossBar() {
  if (!boss) return;
  const b = boss;
  ctx.textAlign = "center";
  if (b.intro > 0) {
    ctx.globalAlpha = Math.min(1, b.intro);
    ctx.fillStyle = "#ff7a7a";
    ctx.font = "bold 26px system-ui";
    ctx.fillText("BOSS FIGHT!", WIDTH / 2, 150);
    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 44px system-ui";
    ctx.fillText(b.name, WIDTH / 2, 200);
    ctx.globalAlpha = 1;
  }
  const w = 300, x = (WIDTH - w) / 2;
  ctx.fillStyle = "#ffffff";
  ctx.font = "bold 14px system-ui";
  ctx.fillText(b.name, WIDTH / 2, 20);
  ctx.fillStyle = "rgba(0,0,0,0.5)";
  ctx.fillRect(x, 26, w, 12);
  ctx.fillStyle = "#ff4d4d";
  ctx.fillRect(x, 26, w * Math.max(0, b.hp / b.max), 12);
  ctx.strokeStyle = "#ffffff";
  ctx.lineWidth = 2;
  ctx.strokeRect(x, 26, w, 12);
}

// The Metal Octopus's arms that reach down from above or sweep along the floor (drawn in the world).
function drawOctopusArms(b) {
  if (b.phase === "slam") {
    for (const t of b.targets) {
      if (!b.struck) {                                 // red warning circle
        ctx.fillStyle = "rgba(255, 60, 60, 0.35)";
        ctx.strokeStyle = "rgba(255, 90, 90, 0.9)"; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.ellipse(t, GROUND - 3, 26 * (1 + Math.sin(clock * 20) * 0.1), 8, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      } else if (b.slamT > 0) {                        // a metal arm crashing down
        ctx.fillStyle = "#8d98a0"; ctx.fillRect(t - 10, -20, 20, GROUND + 4);
        ctx.fillStyle = "#ffd23f"; ctx.fillRect(t - 10, GROUND - 100, 20, 4); ctx.fillRect(t - 10, GROUND - 200, 20, 4);
        ctx.fillStyle = "#6e7789";
        ctx.beginPath(); ctx.moveTo(t - 16, GROUND); ctx.lineTo(t - 10, GROUND - 20); ctx.lineTo(t - 4, GROUND); ctx.moveTo(t + 4, GROUND); ctx.lineTo(t + 10, GROUND - 20); ctx.lineTo(t + 16, GROUND); ctx.fill();
      }
    }
  } else if (b.phase === "sweep") {
    const cx = b.x + b.w / 2;
    if (b.sweepLen === 0) {                            // warning line along the floor
      ctx.strokeStyle = "rgba(255, 90, 90, 0.7)"; ctx.lineWidth = 3;
      ctx.setLineDash([10, 8]);
      ctx.beginPath(); ctx.moveTo(cx + b.dir * 20, GROUND - 27); ctx.lineTo(cx + b.dir * 300, GROUND - 27); ctx.stroke();
      ctx.setLineDash([]);
    } else {
      const x1 = cx + b.dir * 20, x2 = x1 + b.dir * b.sweepLen;
      ctx.strokeStyle = "#8d98a0"; ctx.lineWidth = 14; ctx.lineCap = "round";
      ctx.beginPath(); ctx.moveTo(x1, GROUND - 27); ctx.lineTo(x2, GROUND - 27); ctx.stroke();
      ctx.strokeStyle = "#ffd23f"; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(x1 + b.dir * 60, GROUND - 27); ctx.lineTo(x1 + b.dir * 66, GROUND - 27); ctx.stroke();
      ctx.lineCap = "butt";
    }
  }
}

// A black portal "spot" with a glowing purple rim.
function drawPortalSpot(x, y, r, t) {
  ctx.fillStyle = "#050509";
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = "#9a5cff"; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.arc(x, y, r * 0.5, t * 4, t * 4 + 3.5); ctx.stroke();
}

// Wormhole's big portals (drawn in the world).
function drawWormholePortals(b) {
  if (b.phase === "punch" && b.px != null) {           // the portal that the fist comes out of
    ctx.save();
    ctx.translate(b.px, b.py);
    ctx.fillStyle = "rgba(154, 92, 255, 0.35)";
    ctx.beginPath(); ctx.arc(0, 0, 36, 0, Math.PI * 2); ctx.fill();
    drawPortalSpot(0, 0, 26, b.t);
    ctx.restore();
    if (!b.did) {                                      // a dashed line shows where the fist will fly
      ctx.strokeStyle = "rgba(255, 255, 255, 0.5)"; ctx.lineWidth = 3;
      ctx.setLineDash([8, 8]);
      ctx.beginPath(); ctx.moveTo(b.px, b.py); ctx.lineTo(b.px - b.side * 300, b.py); ctx.stroke();
      ctx.setLineDash([]);
    }
  }
  if (b.ghost) {                                       // the hole he sank into
    drawPortalSpot(b.x + b.w / 2, GROUND - 8, 16, b.t);
  }
}

// Tenebrax's giant hands and eye beams (drawn in the world).
function drawTenebraxFx(b) {
  if (b.phase !== "attack") return;
  if (b.attack === "hands") {
    for (const t of b.targets) {
      if (!b.did) {                                    // red warning circle on the floor
        ctx.fillStyle = "rgba(255, 60, 60, 0.35)";
        ctx.strokeStyle = "rgba(255, 90, 90, 0.9)"; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.ellipse(t, GROUND - 3, 36 * (1 + Math.sin(clock * 20) * 0.1), 9, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      } else if (b.slamT > 0) {                        // the hand crashes down
        ctx.fillStyle = "#15052a"; ctx.fillRect(t - 22, -20, 44, GROUND + 4);
        ctx.fillStyle = "rgba(180, 90, 255, 0.6)"; ctx.fillRect(t - 22, -20, 6, GROUND + 4); ctx.fillRect(t + 16, -20, 6, GROUND + 4);
        ctx.fillStyle = "#1c0838";
        ctx.beginPath(); ctx.roundRect(t - 34, GROUND - 56, 68, 56, 10); ctx.fill();
        ctx.strokeStyle = "#b45aff"; ctx.lineWidth = 3;
        for (let i = -1; i <= 1; i++) { ctx.beginPath(); ctx.moveTo(t + i * 20, GROUND - 56); ctx.lineTo(t + i * 20, GROUND - 14); ctx.stroke(); }
      }
    }
  } else if (b.attack === "beam") {
    const y = b.high ? GROUND - 103 : GROUND - 27;
    const x1 = b.arena.left, x2 = b.x + 10;
    if (!b.beamOn) {                                   // warning line
      ctx.strokeStyle = "rgba(255, 120, 255, 0.6)"; ctx.lineWidth = 3;
      ctx.setLineDash([10, 8]);
      ctx.beginPath(); ctx.moveTo(x2, y); ctx.lineTo(x1, y); ctx.stroke();
      ctx.setLineDash([]);
    } else {                                           // the beam
      const th = b.high ? 44 : 14;
      ctx.fillStyle = "rgba(200, 120, 255, 0.45)"; ctx.fillRect(x1, y - th / 2 - 6, x2 - x1, th + 12);
      ctx.fillStyle = "#f6e9ff"; ctx.fillRect(x1, y - th / 2, x2 - x1, th);
    }
  }
}

// The swirling kaleidoscope of the Dark Dimension (the background of the final fight).
function drawDarkDimension() {
  const g = ctx.createLinearGradient(0, 0, 0, HEIGHT);
  g.addColorStop(0, "#0a0018");
  g.addColorStop(1, "#2b0a4f");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);
  const cx = 560, cy = 170;
  const colors = ["rgba(122, 47, 208, 0.28)", "rgba(192, 63, 208, 0.22)", "rgba(42, 26, 110, 0.35)"];
  for (let ring = 0; ring < 5; ring++) {
    const rad = 60 + ring * 70, dir = ring % 2 ? 1 : -1;
    for (let i = 0; i < 12; i++) {                     // mirrored wedges that slowly turn
      const a = (i * Math.PI) / 6 + clock * 0.25 * dir;
      ctx.fillStyle = colors[(i + ring) % 3];
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * rad, cy + Math.sin(a) * rad);
      ctx.lineTo(cx + Math.cos(a + 0.3) * (rad + 70), cy + Math.sin(a + 0.3) * (rad + 70));
      ctx.lineTo(cx + Math.cos(a - 0.3) * (rad + 70), cy + Math.sin(a - 0.3) * (rad + 70));
      ctx.closePath();
      ctx.fill();
    }
  }
  ctx.strokeStyle = "rgba(220, 160, 255, 0.35)"; ctx.lineWidth = 2;   // floating glass shards
  for (let i = 0; i < 9; i++) {
    const x = (i * 97 + clock * 14) % (WIDTH + 80) - 40, y = 40 + ((i * 53) % 280);
    ctx.save(); ctx.translate(x, y); ctx.rotate(clock * 0.4 + i);
    ctx.strokeRect(-14, -9, 28, 18);
    ctx.restore();
  }
}

function drawPuddle(bl) {
  ctx.globalAlpha = Math.min(1, bl.life / 0.6);        // fades away at the end
  ctx.fillStyle = "#4fd13a";
  ctx.beginPath(); ctx.ellipse(bl.x, GROUND - 4, bl.r, 9, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#9bff7a";
  ctx.beginPath(); ctx.ellipse(bl.x - bl.r * 0.3, GROUND - 6, bl.r * 0.35, 4, 0, 0, Math.PI * 2); ctx.fill();
  for (let i = 0; i < 3; i++) {                        // little bubbles
    ctx.beginPath();
    ctx.arc(bl.x + (i - 1) * bl.r * 0.5, GROUND - 8 - ((clock * 18 + i * 7) % 12), 2.5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawWall(s) {                 // a tall brick wall (Web Runner can climb it)
  ctx.fillStyle = "#7d6f66";
  ctx.fillRect(s.x, s.y, s.w, s.h);
  ctx.strokeStyle = "#5a4e47";
  ctx.lineWidth = 2;
  for (let y = s.y + 18, row = 0; y < s.y + s.h; y += 18, row++) {
    ctx.beginPath(); ctx.moveTo(s.x, y); ctx.lineTo(s.x + s.w, y); ctx.stroke();
    for (let x = s.x + (row % 2 ? 13 : 26); x < s.x + s.w; x += 26) { ctx.beginPath(); ctx.moveTo(x, y - 18); ctx.lineTo(x, y); ctx.stroke(); }
  }
  ctx.fillStyle = "#9b8c82";
  ctx.fillRect(s.x - 3, s.y - 5, s.w + 6, 8);
  ctx.fillStyle = "#4a8f3a";                                              // ivy: a hint to climb
  ctx.fillRect(s.x + 6, s.y + 8, 5, s.h - 30); ctx.fillRect(s.x + s.w - 12, s.y + 30, 5, s.h - 50);
}
function drawCrack(s) {                // a cracked stone block: hit it hard!
  ctx.fillStyle = "#a8a39a";
  ctx.fillRect(s.x, s.y, s.w, s.h);
  ctx.fillStyle = "#c4bfb5";
  ctx.fillRect(s.x, s.y, s.w, 6);
  ctx.strokeStyle = "#3d3a35";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(s.x + s.w * 0.5, s.y); ctx.lineTo(s.x + s.w * 0.4, s.y + s.h * 0.3); ctx.lineTo(s.x + s.w * 0.62, s.y + s.h * 0.5);
  ctx.lineTo(s.x + s.w * 0.45, s.y + s.h * 0.75); ctx.lineTo(s.x + s.w * 0.55, s.y + s.h);
  ctx.moveTo(s.x + s.w * 0.4, s.y + s.h * 0.3); ctx.lineTo(s.x + 4, s.y + s.h * 0.4);
  ctx.stroke();
  ctx.fillStyle = "rgba(255,228,94,0.55)";                                // a glint of treasure inside
  ctx.fillRect(s.x + s.w * 0.62, s.y + s.h * 0.45 + Math.sin(clock * 4) * 2, 4, 4);
}
function drawPlat(s) {
  ctx.fillStyle = "#6b6f7a";
  ctx.fillRect(s.x, s.y, s.w, s.h);
  ctx.fillStyle = "#9aa0ad";
  ctx.fillRect(s.x, s.y, s.w, 4);
  ctx.fillStyle = "#4b4f57";
  ctx.fillRect(s.x + 8, s.y + s.h, 6, 6); ctx.fillRect(s.x + s.w - 14, s.y + s.h, 6, 6);
}

// ---------------------------------------------------------------------------
// 9. DRAWING THE WORLD
// ---------------------------------------------------------------------------
// ---------------------------------------------------------------------------
// WORLDS: each stage of the course looks like the boss waiting at its end. A theme is a few colors and a few
// shapes: the sky, a sun/moon/planet, far-away scenery, nearer scenery, the ground, and floating bits in the air.
//   sky: [top, bottom]   orb: [kind, color]   far: [shape, color, accent]   mid: [shape, color, accent]
//   ground: [grass, grass2, dirt, dirt2]   amb: [kind, color]   cloud: color
// Add a theme by copying one, and point a boss at it in THEME_OF_BOSS.
// ---------------------------------------------------------------------------
const THEMES = {
  meadow:   { name: "Sunny Meadow",      sky: ["#3a7bd5", "#a9dcff"], orb: ["sun", "#fff6b0"],    far: ["mountains", "#7a9fd1"],          mid: ["trees", "#4d8a4a", "#3f7a3f"],   ground: ["#58b947", "#6ccf58", "#8a5a2b", "#74481f"], amb: ["none"],                     cloud: "rgba(255,255,255,0.85)" },
  gears:    { name: "Gear Works",        sky: ["#7a6a5a", "#e0b27a"], orb: ["sun", "#ffd9a0"],    far: ["factory", "#6b5b4e"],            mid: ["pipes", "#4a4038", "#d98b2b"],   ground: ["#8a8f98", "#a5aab3", "#4d4f57", "#3b3d44"], amb: ["smoke", "rgba(60,55,50,0.35)"], cloud: "rgba(200,190,180,0.6)" },
  peaks:    { name: "Titan Peaks",       sky: ["#5a4a9a", "#c9b8ff"], orb: ["sun", "#ffe9c9"],    far: ["jagged", "#6d5cae", "#ffffff"],  mid: ["rocks", "#3a3f6b", "#2c3157"],   ground: ["#9aa7c7", "#b9c4de", "#6d6a85", "#57546d"], amb: ["snow", "#ffffff"],          cloud: "rgba(255,255,255,0.7)" },
  lab:      { name: "Tinker Lab",        sky: ["#0f3d4a", "#2fa7a0"], orb: ["none"],             far: ["skyline", "#14566a", "#7ff3ff"], mid: ["pipes", "#0d3440", "#3ad6d0"],   ground: ["#3b5b66", "#4d7280", "#1f3a44", "#162d36"], amb: ["sparks", "#7ff3ff"],         cloud: "rgba(127,243,255,0.15)" },
  harbor:   { name: "Harbor Docks",      sky: ["#1b2a5a", "#f4a261"], orb: ["sun", "#ffcf8a"],    far: ["cranes", "#223a6b"],             mid: ["posts", "#3b2a1f", "#6b4a2a"],   ground: ["#7a5a3a", "#8e6b46", "#4b3522", "#3a281a"], amb: ["bubbles", "rgba(255,255,255,0.5)"], cloud: "rgba(255,220,190,0.5)" },
  swamp:    { name: "Toxic Swamp",       sky: ["#2f4a1e", "#a8d84a"], orb: ["moon", "#e9ffb0"],   far: ["dunes", "#3f6b2a"],              mid: ["deadtrees", "#2a3d1a", "#1f2e12"], ground: ["#5d7a2a", "#7a9a33", "#4a3a22", "#382c19"], amb: ["bubbles", "rgba(190,255,90,0.6)"], cloud: "rgba(180,220,90,0.35)" },
  carnival: { name: "Carnival Night",    sky: ["#1a1040", "#6a2c8a"], orb: ["moon", "#fff3c4"],   far: ["tents", "#3a1f66", "#ff5d8f"],   mid: ["lamps", "#ffd23f", "#2a1a50"],   ground: ["#7a3fb0", "#9a5fd0", "#3a2060", "#2c184b"], amb: ["stars", "#ffffff"],         cloud: "rgba(200,160,255,0.25)" },
  forest:   { name: "Deep Forest",       sky: ["#0f3a1e", "#7fc76a"], orb: ["sun", "#e7ffb8"],    far: ["pines", "#1c5a2b"],              mid: ["trunks", "#2a1d10", "#1c4a24"],  ground: ["#2f7a34", "#46a04a", "#4a3220", "#382416"], amb: ["leaves", "#9be36a"],         cloud: "rgba(220,255,200,0.3)" },
  jungle:   { name: "Spore Jungle",      sky: ["#3a0f4a", "#6ae0a0"], orb: ["moon", "#d8ffef"],   far: ["mushrooms", "#5a2a7a", "#ff6ad0"], mid: ["vines", "#1f5a3a", "#7dffb0"], ground: ["#3aa86a", "#5be08a", "#3a2050", "#2c1840"], amb: ["spores", "#b8ffd8"],         cloud: "rgba(255,170,230,0.25)" },
  volcano:  { name: "Volcano Ridge",     sky: ["#3a0d0d", "#ff7a3a"], orb: ["sun", "#ffcf5a"],    far: ["jagged", "#5a1a14", "#ff6a2a"],  mid: ["rocks", "#2a0f0c", "#7a2a1a"],   ground: ["#6b4a3a", "#8a5a44", "#3a1a14", "#2c120e"], amb: ["embers", "#ffb347"],         cloud: "rgba(80,40,30,0.45)" },
  orbit:    { name: "Orbit Station",     sky: ["#050514", "#1d1d5a"], orb: ["planet", "#6a8cff"], far: ["planets", "#2a2a7a", "#ff8ad0"],  mid: ["pylons", "#2a3a6a", "#7fe3ff"],  ground: ["#4a5a8a", "#6a7aaa", "#222a50", "#181e3c"], amb: ["stars", "#ffffff"],         cloud: "rgba(0,0,0,0)" },
  graves:   { name: "Haunted Graveyard", sky: ["#1a1030", "#5a4a7a"], orb: ["moon", "#f2eaff"],   far: ["spires", "#2a1e45"],             mid: ["tombs", "#241a38", "#6a5a8a"],   ground: ["#4a3a66", "#5e4a80", "#2a2038", "#1e1628"], amb: ["mist", "rgba(200,190,230,0.25)"], cloud: "rgba(150,130,190,0.35)" },
  clock:    { name: "Clock Tower",       sky: ["#6a3a1a", "#ffd27a"], orb: ["sun", "#fff1c4"],    far: ["clocks", "#8a5a2a", "#ffe9a8"],  mid: ["cogs", "#5a3a1a", "#e0a43a"],    ground: ["#b88a3a", "#d4a64a", "#6a4a22", "#52381a"], amb: ["sparks", "#ffe9a8"],         cloud: "rgba(255,230,170,0.4)" },
  gate:     { name: "The Dark Gate",     sky: ["#05020c", "#2a0f4a"], orb: ["none"],             far: ["spires", "#14082a"],             mid: ["crystals", "#1a0a33", "#a55bff"], ground: ["#2a1a3a", "#3e2a56", "#150c22", "#0f0818"], amb: ["embers", "#c58bff"],         cloud: "rgba(0,0,0,0)" },
};
// Which world each boss's stage uses (a stage is the stretch of course leading up to that boss).
const THEME_OF_BOSS = {
  spikeshell: "meadow", gearhead: "gears", titan: "peaks", tinker: "lab", octopus: "harbor", toxin: "swamp",
  trickster: "carnival", greenhood: "forest", poison: "jungle", redmenace: "volcano", wormhole: "orbit",
  necro: "graves", chrono: "clock", tenebrax: "gate",
};

// Which stage is this spot of the course in? (0 = before the first boss.) Stage n ends where boss n's arena ends.
function stageAt(x) {
  let n = 0;
  for (const a of arenas) if (x >= a.right) n++;
  return Math.min(n, Math.max(0, arenas.length - 1));
}
function themeOfStage(n) {
  const arena = arenas[Math.min(n, arenas.length - 1)];
  return THEMES[arena ? THEME_OF_BOSS[arena.kind] : "meadow"] || THEMES.meadow;
}
function mixColor(a, b, t) {                    // blend two "#rrggbb" colors
  const pa = parseInt(a.slice(1), 16), pb = parseInt(b.slice(1), 16);
  const ch = (shift) => Math.round(((pa >> shift) & 255) * (1 - t) + ((pb >> shift) & 255) * t);
  return "rgb(" + ch(16) + "," + ch(8) + "," + ch(0) + ")";
}
// The theme to draw now. Near the border between two stages the sky and ground colors fade from one to the next.
function currentTheme() {
  const cx = camera + WIDTH / 2;
  const n = stageAt(cx), theme = themeOfStage(n);
  const next = n + 1 < arenas.length ? themeOfStage(n + 1) : theme;
  const border = n + 1 < arenas.length ? arenas[n].right : Infinity;
  const t = Math.max(0, Math.min(1, (cx - (border - 260)) / 260));
  if (theme === next || t <= 0) return { theme, sky: theme.sky, ground: theme.ground, stage: n };
  const sky = [mixColor(theme.sky[0], next.sky[0], t), mixColor(theme.sky[1], next.sky[1], t)];
  const ground = theme.ground.map((c, i) => mixColor(c, next.ground[i], t));
  return { theme: t > 0.5 ? next : theme, sky, ground, stage: t > 0.5 ? n + 1 : n };
}

const hashOf = (i) => Math.abs((i * 2654435761) >>> 0) % 1000 / 1000;     // the same "random" number for the same i

function drawFarLayer(kind, c1, c2) {
  const step = 260, off = (camera * 0.2) % step;
  for (let i = -1; i < 5; i++) {
    const idx = i + Math.floor(camera * 0.2 / step), x = i * step - off, r = hashOf(idx);
    ctx.fillStyle = c1;
    if (kind === "mountains" || kind === "jagged") {
      const h = (kind === "jagged" ? 190 : 150) + r * 40;
      ctx.beginPath(); ctx.moveTo(x, GROUND); ctx.lineTo(x + step * 0.45, GROUND - h);
      if (kind === "jagged") { ctx.lineTo(x + step * 0.55, GROUND - h * 0.8); ctx.lineTo(x + step * 0.7, GROUND - h * 0.95); }
      ctx.lineTo(x + step, GROUND); ctx.fill();
      if (c2) { ctx.fillStyle = c2; ctx.beginPath(); ctx.moveTo(x + step * 0.45 - 14, GROUND - h + 22); ctx.lineTo(x + step * 0.45, GROUND - h); ctx.lineTo(x + step * 0.45 + 16, GROUND - h + 26); ctx.fill(); }
    } else if (kind === "skyline" || kind === "factory") {
      for (let k = 0; k < 3; k++) {
        const bw = 56 + hashOf(idx * 3 + k) * 30, bh = 90 + hashOf(idx * 5 + k) * 110, bx = x + k * 86;
        ctx.fillStyle = c1; ctx.fillRect(bx, GROUND - bh, bw, bh);
        if (kind === "factory") { ctx.fillRect(bx + bw - 16, GROUND - bh - 40, 12, 40); }
        else if (c2) { ctx.fillStyle = c2; for (let wy = GROUND - bh + 10; wy < GROUND - 10; wy += 16) for (let wx = bx + 8; wx < bx + bw - 8; wx += 14) if (hashOf(wx * 7 + wy) > 0.45) ctx.fillRect(wx, wy, 6, 8); }
      }
    } else if (kind === "cranes") {
      ctx.fillRect(x + 40, GROUND - 190, 10, 190); ctx.fillRect(x + 40, GROUND - 190, 150, 8); ctx.fillRect(x + 176, GROUND - 190, 4, 70);
    } else if (kind === "dunes") {
      ctx.beginPath(); ctx.arc(x + 130, GROUND + 60, 150 + r * 40, Math.PI, 0); ctx.fill();
    } else if (kind === "tents") {
      ctx.beginPath(); ctx.moveTo(x + 20, GROUND); ctx.lineTo(x + 120, GROUND - 110 - r * 40); ctx.lineTo(x + 220, GROUND); ctx.fill();
      ctx.fillStyle = c2; ctx.fillRect(x + 118, GROUND - 150 - r * 40, 3, 40); ctx.beginPath(); ctx.moveTo(x + 121, GROUND - 150 - r * 40); ctx.lineTo(x + 145, GROUND - 142 - r * 40); ctx.lineTo(x + 121, GROUND - 134 - r * 40); ctx.fill();
    } else if (kind === "pines") {
      for (let k = 0; k < 3; k++) { const px = x + k * 80, ph = 100 + hashOf(idx * 7 + k) * 80;
        ctx.beginPath(); ctx.moveTo(px, GROUND); ctx.lineTo(px + 34, GROUND - ph); ctx.lineTo(px + 68, GROUND); ctx.fill(); }
    } else if (kind === "mushrooms") {
      ctx.fillRect(x + 120, GROUND - 90, 24, 90); ctx.fillStyle = c2 || c1;
      ctx.beginPath(); ctx.ellipse(x + 132, GROUND - 90, 66, 34, 0, Math.PI, 0); ctx.fill();
    } else if (kind === "planets") {
      ctx.fillStyle = c1; ctx.beginPath(); ctx.arc(x + 130, GROUND - 140 - r * 60, 30 + r * 40, 0, 7); ctx.fill();
      ctx.strokeStyle = c2; ctx.lineWidth = 3; ctx.beginPath(); ctx.ellipse(x + 130, GROUND - 140 - r * 60, 56 + r * 40, 12, -0.3, 0, 7); ctx.stroke();
    } else if (kind === "spires") {
      for (let k = 0; k < 2; k++) { const sx = x + 30 + k * 120, sh = 150 + hashOf(idx * 11 + k) * 90;
        ctx.fillRect(sx, GROUND - sh, 22, sh); ctx.beginPath(); ctx.moveTo(sx - 5, GROUND - sh); ctx.lineTo(sx + 11, GROUND - sh - 46); ctx.lineTo(sx + 27, GROUND - sh); ctx.fill(); }
    } else if (kind === "clocks") {
      const cy = GROUND - 150 - r * 50;
      ctx.beginPath(); ctx.arc(x + 130, cy, 62, 0, 7); ctx.fill();
      ctx.strokeStyle = c2; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(x + 130, cy, 52, 0, 7); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(x + 130, cy); ctx.lineTo(x + 130, cy - 38); ctx.moveTo(x + 130, cy); ctx.lineTo(x + 130 + 26, cy + 8); ctx.stroke();
    }
  }
}

function drawMidLayer(kind, c1, c2) {
  const step = 170, off = (camera * 0.55) % step;
  for (let i = -1; i < 7; i++) {
    const idx = i + Math.floor(camera * 0.55 / step), x = i * step - off, r = hashOf(idx + 50);
    ctx.fillStyle = c1;
    if (kind === "trees") {
      ctx.fillRect(x + 14, GROUND - 40, 8, 40); ctx.fillStyle = c2; ctx.beginPath(); ctx.arc(x + 18, GROUND - 52, 24, 0, 7); ctx.fill();
    } else if (kind === "pipes") {
      ctx.fillRect(x + 20, GROUND - 60 - r * 40, 14, 60 + r * 40); ctx.fillStyle = c2; ctx.fillRect(x + 17, GROUND - 40, 20, 6); ctx.fillRect(x + 17, GROUND - 20, 20, 6);
    } else if (kind === "posts") {
      ctx.fillRect(x + 20, GROUND - 46, 9, 46); ctx.fillStyle = c2; ctx.beginPath(); ctx.arc(x + 24, GROUND - 48, 8, 0, 7); ctx.fill();
    } else if (kind === "deadtrees") {
      ctx.fillRect(x + 22, GROUND - 64, 7, 64); ctx.beginPath(); ctx.moveTo(x + 26, GROUND - 44); ctx.lineTo(x + 6, GROUND - 66); ctx.lineTo(x + 10, GROUND - 68); ctx.lineTo(x + 28, GROUND - 52); ctx.fill();
      ctx.beginPath(); ctx.moveTo(x + 26, GROUND - 52); ctx.lineTo(x + 46, GROUND - 76); ctx.lineTo(x + 42, GROUND - 78); ctx.lineTo(x + 24, GROUND - 58); ctx.fill();
    } else if (kind === "lamps") {
      ctx.fillStyle = c2; ctx.fillRect(x + 22, GROUND - 70, 5, 70); ctx.fillStyle = c1;
      ctx.beginPath(); ctx.arc(x + 24, GROUND - 74, 9, 0, 7); ctx.fill(); ctx.fillStyle = "rgba(255,210,63,0.18)"; ctx.beginPath(); ctx.arc(x + 24, GROUND - 74, 24, 0, 7); ctx.fill();
    } else if (kind === "trunks") {
      ctx.fillRect(x + 10, GROUND - 120 - r * 70, 18, 120 + r * 70); ctx.fillStyle = c2; ctx.beginPath(); ctx.arc(x + 19, GROUND - 120 - r * 70, 26, 0, 7); ctx.fill();
    } else if (kind === "vines") {
      ctx.strokeStyle = c1; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(x + 24, GROUND); ctx.quadraticCurveTo(x + 4, GROUND - 40, x + 30, GROUND - 70 - r * 20); ctx.stroke();
      ctx.fillStyle = c2; ctx.beginPath(); ctx.arc(x + 30, GROUND - 72 - r * 20, 7, 0, 7); ctx.fill();
    } else if (kind === "rocks") {
      ctx.beginPath(); ctx.ellipse(x + 30, GROUND - 4, 34 + r * 16, 24 + r * 12, 0, Math.PI, 0); ctx.fill(); ctx.fillStyle = c2; ctx.beginPath(); ctx.ellipse(x + 40, GROUND - 4, 18, 12, 0, Math.PI, 0); ctx.fill();
    } else if (kind === "pylons") {
      ctx.fillRect(x + 22, GROUND - 90 - r * 40, 6, 90 + r * 40); ctx.fillStyle = c2; ctx.beginPath(); ctx.arc(x + 25, GROUND - 92 - r * 40, 5, 0, 7); ctx.fill();
    } else if (kind === "tombs") {
      ctx.beginPath(); ctx.moveTo(x + 14, GROUND); ctx.lineTo(x + 14, GROUND - 34); ctx.arc(x + 26, GROUND - 34, 12, Math.PI, 0); ctx.lineTo(x + 38, GROUND); ctx.fill();
      ctx.fillStyle = c2; ctx.fillRect(x + 25, GROUND - 40, 2, 14); ctx.fillRect(x + 20, GROUND - 35, 12, 2);
    } else if (kind === "cogs") {
      ctx.beginPath(); ctx.arc(x + 30, GROUND + 4, 30, Math.PI, 0); ctx.fill(); ctx.strokeStyle = c2; ctx.lineWidth = 4;
      for (let k = 0; k < 7; k++) { const a = Math.PI + k * 0.52; ctx.beginPath(); ctx.moveTo(x + 30 + Math.cos(a) * 26, GROUND + 4 + Math.sin(a) * 26); ctx.lineTo(x + 30 + Math.cos(a) * 36, GROUND + 4 + Math.sin(a) * 36); ctx.stroke(); }
    } else if (kind === "crystals") {
      ctx.beginPath(); ctx.moveTo(x + 14, GROUND); ctx.lineTo(x + 24, GROUND - 56 - r * 30); ctx.lineTo(x + 36, GROUND); ctx.fill();
      ctx.fillStyle = c2; ctx.globalAlpha = 0.5 + 0.2 * Math.sin(clock * 3 + idx); ctx.beginPath(); ctx.moveTo(x + 24, GROUND - 56 - r * 30); ctx.lineTo(x + 30, GROUND - 20); ctx.lineTo(x + 22, GROUND - 6); ctx.fill(); ctx.globalAlpha = 1;
    }
  }
}

// Little things drifting through the air (drawn from the clock, so nothing needs saving).
function drawAmbient(kind, color) {
  if (kind === "none") return;
  const count = kind === "stars" ? 40 : 22;
  ctx.fillStyle = color;
  for (let i = 0; i < count; i++) {
    const r1 = hashOf(i + 3), r2 = hashOf(i + 99), r3 = hashOf(i + 400);
    let x = (r1 * WIDTH * 1.2 - camera * (0.1 + r3 * 0.3)) % (WIDTH * 1.2); if (x < 0) x += WIDTH * 1.2;
    let y = r2 * GROUND;
    if (kind === "stars") { ctx.globalAlpha = 0.4 + 0.6 * Math.abs(Math.sin(clock * 2 + i)); ctx.fillRect(x, y * 0.8, 2, 2); ctx.globalAlpha = 1; continue; }
    const t = clock * (20 + r3 * 40);
    if (kind === "embers" || kind === "sparks" || kind === "spores" || kind === "bubbles") y = (GROUND - ((t + r2 * GROUND) % GROUND));
    if (kind === "snow" || kind === "leaves") y = (t + r2 * GROUND) % GROUND;
    if (kind === "smoke" || kind === "mist") { ctx.beginPath(); ctx.arc(x, GROUND - 20 - r2 * 40, 30 + r3 * 30, 0, 7); ctx.fill(); continue; }
    x += Math.sin(clock + i) * 12;
    ctx.fillRect(x, y, kind === "snow" ? 3 : 2.5, kind === "snow" ? 3 : 2.5);
  }
}

function drawBackground() {
  if (currentArena && currentArena.kind === "tenebrax") { drawDarkDimension(); return; }   // the final fight
  const T = currentTheme(), th = T.theme;
  const sky = ctx.createLinearGradient(0, 0, 0, GROUND);
  sky.addColorStop(0, T.sky[0]);
  sky.addColorStop(1, T.sky[1]);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);

  const orb = th.orb;                              // sun, moon or planet
  if (orb[0] !== "none") {
    ctx.fillStyle = orb[1];
    ctx.beginPath(); ctx.arc(660, 70, orb[0] === "planet" ? 54 : 36, 0, Math.PI * 2); ctx.fill();
    if (orb[0] === "moon") { ctx.fillStyle = "rgba(0,0,0,0.12)"; ctx.beginPath(); ctx.arc(648, 62, 9, 0, 7); ctx.arc(670, 82, 6, 0, 7); ctx.fill(); }
    if (orb[0] === "planet") { ctx.strokeStyle = "rgba(255,255,255,0.5)"; ctx.lineWidth = 4; ctx.beginPath(); ctx.ellipse(660, 70, 86, 16, -0.3, 0, 7); ctx.stroke(); }
  }
  if (th.amb[0] === "stars") drawAmbient("stars", th.amb[1]);

  drawFarLayer(th.far[0], th.far[1], th.far[2]);

  ctx.fillStyle = th.cloud;                        // clouds drift a bit faster than the far scenery
  for (let i = -1; i < 6; i++) {
    const x = i * 220 - (camera * 0.4) % 220 + 40;
    const y = 50 + (i * 37 % 70);
    ctx.beginPath();
    ctx.arc(x, y, 18, 0, Math.PI * 2);
    ctx.arc(x + 22, y - 8, 22, 0, Math.PI * 2);
    ctx.arc(x + 46, y, 17, 0, Math.PI * 2);
    ctx.fill();
  }

  drawMidLayer(th.mid[0], th.mid[1], th.mid[2]);   // scenery you can't touch
  if (th.amb[0] !== "stars") drawAmbient(th.amb[0], th.amb[1]);
}

// "WORLD 3: TITAN PEAKS" slides in when you cross into a new stage.
let shownStage = -1, bannerAt = -99;
function drawWorldBanner() {
  const n = stageAt(camera + WIDTH / 2);
  if (state !== "play") { shownStage = -1; return; }
  if (n !== shownStage) { shownStage = n; bannerAt = clock; }
  const age = clock - bannerAt;
  if (age > 3.2) return;
  const alpha = Math.min(1, age * 3, (3.2 - age) * 2);
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.textAlign = "center";
  ctx.fillStyle = "rgba(0,0,0,0.45)";
  ctx.fillRect(WIDTH / 2 - 190, 96, 380, 54);
  ctx.fillStyle = "#ffe45e";
  ctx.font = "bold 13px system-ui";
  ctx.fillText("WORLD " + (n + 1) + " OF " + arenas.length, WIDTH / 2, 116);
  ctx.fillStyle = "#ffffff";
  ctx.font = "bold 24px system-ui";
  ctx.fillText(themeOfStage(n).name.toUpperCase(), WIDTH / 2, 142);
  ctx.restore();
}

function drawGround() {
  const g = currentTheme().ground;
  ctx.fillStyle = g[0];
  ctx.fillRect(0, GROUND, WIDTH, 14);
  ctx.fillStyle = g[2];
  ctx.fillRect(0, GROUND + 14, WIDTH, HEIGHT - GROUND);
  ctx.fillStyle = g[3];
  for (let i = -1; i < 20; i++) {
    const x = i * 60 - camera % 60;
    ctx.fillRect(x + 10, GROUND + 34, 18, 8);
    ctx.fillRect(x + 36, GROUND + 56, 14, 7);
  }
  ctx.fillStyle = g[1];
  for (let i = -1; i < 40; i++) {
    const x = i * 30 - camera % 30;
    ctx.fillRect(x + 4, GROUND - 3, 4, 3);
  }
}

function drawThings() {
  for (const h of hazards) drawSpikes(h);
  for (const s of solids) {
    if (s.dead) continue;
    if (s.kind === "rock") drawRock(s);
    else if (s.kind === "barrel") drawBarrel(s);
    else if (s.kind === "tree") drawTreeTrunk(s);
    else if (s.kind === "plat") drawPlat(s);
    else if (s.kind === "wall") drawWall(s);
    else if (s.kind === "crack") drawCrack(s);
    else drawBox(s);
  }
}

function drawSpikes(h) {
  ctx.fillStyle = "#c9d2dc";
  ctx.strokeStyle = "#5b6672";
  ctx.lineWidth = 2;
  const count = Math.round(h.w / 22);
  for (let i = 0; i < count; i++) {
    const x = h.x + i * (h.w / count);
    ctx.beginPath();
    ctx.moveTo(x, h.y + h.h);
    ctx.lineTo(x + h.w / count / 2, h.y);
    ctx.lineTo(x + h.w / count, h.y + h.h);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
}

function drawRock(s) {
  ctx.fillStyle = "#8c8f98";
  ctx.beginPath();
  ctx.moveTo(s.x, s.y + s.h);
  ctx.lineTo(s.x + 6, s.y + 12);
  ctx.lineTo(s.x + 20, s.y);
  ctx.lineTo(s.x + 38, s.y + 6);
  ctx.lineTo(s.x + s.w, s.y + s.h);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "#a9acb5";
  ctx.beginPath();
  ctx.moveTo(s.x + 10, s.y + 14);
  ctx.lineTo(s.x + 20, s.y + 4);
  ctx.lineTo(s.x + 30, s.y + 10);
  ctx.lineTo(s.x + 18, s.y + 20);
  ctx.fill();
}

function drawBarrel(s) {
  ctx.fillStyle = "#a8662f";
  ctx.beginPath();
  ctx.roundRect(s.x, s.y, s.w, s.h, 8);
  ctx.fill();
  ctx.fillStyle = "#4b4f57";
  ctx.fillRect(s.x, s.y + 10, s.w, 5);
  ctx.fillRect(s.x, s.y + s.h - 15, s.w, 5);
  ctx.fillStyle = "rgba(255,255,255,0.15)";
  ctx.fillRect(s.x + 8, s.y + 2, 4, s.h - 4);
}

function drawTreeTrunk(s) {
  ctx.fillStyle = "#7a4a22";
  ctx.fillRect(s.x, s.y, s.w, s.h);
  ctx.fillStyle = "#5e3716";
  ctx.fillRect(s.x + 8, s.y + 10, 4, s.h - 14);
  ctx.fillRect(s.x + 24, s.y + 20, 4, s.h - 26);
  // The leaves are drawn on top so the hero can pass in front of them.
  ctx.fillStyle = "#2f9a3f";
  ctx.beginPath();
  ctx.arc(s.x + s.w / 2, s.y - 8, 34, 0, Math.PI * 2);
  ctx.arc(s.x - 8, s.y + 10, 24, 0, Math.PI * 2);
  ctx.arc(s.x + s.w + 8, s.y + 10, 24, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#3fbf52";
  ctx.beginPath();
  ctx.arc(s.x + s.w / 2 - 8, s.y - 18, 14, 0, Math.PI * 2);
  ctx.fill();
}

function drawBox(s) {
  ctx.fillStyle = "#e2a24a";
  ctx.fillRect(s.x, s.y, s.w, s.h);
  ctx.strokeStyle = "#8a5a22";
  ctx.lineWidth = 3;
  ctx.strokeRect(s.x + 1.5, s.y + 1.5, s.w - 3, s.h - 3);
  ctx.beginPath();
  ctx.moveTo(s.x + 4, s.y + 4);
  ctx.lineTo(s.x + s.w - 4, s.y + s.h - 4);
  ctx.moveTo(s.x + s.w - 4, s.y + 4);
  ctx.lineTo(s.x + 4, s.y + s.h - 4);
  ctx.stroke();
  // A little "!" tells you something good is inside.
  ctx.fillStyle = "#fff3c2";
  ctx.font = "bold 18px system-ui";
  ctx.textAlign = "center";
  ctx.fillText("!", s.x + s.w / 2, s.y + 26);
}

function drawCoin(c) {
  // The coin spins by squashing its width back and forth.
  const squash = Math.abs(Math.cos(clock * 5 + c.x * 0.05));
  ctx.fillStyle = "#ffcc1f";
  ctx.beginPath();
  ctx.ellipse(c.x, c.y, 11 * Math.max(0.2, squash), 11, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#b8860b";
  ctx.lineWidth = 2;
  ctx.stroke();
}

function drawPole() {
  ctx.fillStyle = "#e8eef5";
  ctx.fillRect(POLE_X + 2, GROUND - 260, 8, 260);
  ctx.fillStyle = "#ffd23f";
  ctx.beginPath();
  ctx.arc(POLE_X + 6, GROUND - 266, 9, 0, Math.PI * 2);
  ctx.fill();
  // Flag
  ctx.fillStyle = "#e5483f";
  ctx.beginPath();
  ctx.moveTo(POLE_X + 10, GROUND - 252);
  ctx.lineTo(POLE_X + 58, GROUND - 236);
  ctx.lineTo(POLE_X + 10, GROUND - 220);
  ctx.fill();
  // Castle
  ctx.fillStyle = "#9a9fb0";
  ctx.fillRect(POLE_X + 140, GROUND - 110, 120, 110);
  ctx.fillRect(POLE_X + 130, GROUND - 130, 30, 30);
  ctx.fillRect(POLE_X + 240, GROUND - 130, 30, 30);
  ctx.fillStyle = "#4b3a2a";
  ctx.beginPath();
  ctx.arc(POLE_X + 200, GROUND - 30, 26, Math.PI, 0);
  ctx.fillRect(POLE_X + 174, GROUND - 30, 52, 30);
  ctx.fill();
}

// A jagged lightning bolt from (0,0) going out `length` pixels at `angle`.
// `seed` changes the zigzag shape; we change it ~20 times a second so it crackles.
function drawBolt(angle, length, seed, width) {
  const rand = (n) => { const s = Math.sin(n * 127.1 + seed * 311.7) * 43758.5453; return s - Math.floor(s); };
  const pieces = 4;
  ctx.save();
  ctx.rotate(angle);
  ctx.beginPath();
  ctx.moveTo(0, 0);
  for (let i = 1; i <= pieces; i++) {
    ctx.lineTo((length * i) / pieces, (rand(i) - 0.5) * length * 0.7);
  }
  ctx.strokeStyle = "rgba(120, 190, 255, 0.5)";   // soft blue glow underneath
  ctx.lineWidth = width + 3;
  ctx.stroke();
  ctx.strokeStyle = "#ffffff";                     // bright white-yellow core
  ctx.lineWidth = width;
  ctx.stroke();
  ctx.restore();
}

// The hammer, drawn pointing right from the hero's hand (0,0).
// It has a steel head with beveled edges, a leather-wrapped handle and a strap loop,
// with lightning crackling around it.
function drawHammer(slamming) {
  // Strap loop at the end of the handle
  ctx.strokeStyle = "#4a3320";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(-3, 0, 4, 0, Math.PI * 2);
  ctx.stroke();

  // Handle: dark leather with wrapped bands
  ctx.fillStyle = "#5a3d24";
  ctx.fillRect(-1, -2.5, 25, 5);
  ctx.fillStyle = "#3a2615";
  for (let x = 2; x < 22; x += 4) ctx.fillRect(x, -2.5, 1.5, 5);

  // Head: steel with a shiny top, a darker bottom and beveled corners
  const steel = ctx.createLinearGradient(0, -10, 0, 10);
  steel.addColorStop(0, "#f2f6fb");
  steel.addColorStop(0.35, "#aab4c4");
  steel.addColorStop(1, "#4d5668");
  ctx.fillStyle = steel;
  ctx.beginPath();
  ctx.moveTo(20, -7);
  ctx.lineTo(43, -9);
  ctx.lineTo(46, -6);
  ctx.lineTo(46, 6);
  ctx.lineTo(43, 9);
  ctx.lineTo(20, 7);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = "#2e3442";
  ctx.lineWidth = 1.2;
  ctx.stroke();

  // Darker end caps and engraved lines (the carved pattern on the head)
  ctx.fillStyle = "#6a7488";
  ctx.fillRect(20, -7, 3, 14);
  ctx.fillRect(41, -8, 3, 16);
  ctx.strokeStyle = "#3b4356";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(26, -3); ctx.lineTo(38, -3);
  ctx.moveTo(26, 3); ctx.lineTo(38, 3);
  ctx.moveTo(32, -5); ctx.lineTo(32, 5);
  ctx.stroke();

  // Lightning crackles around the head. It re-rolls its shape ~20 times a second.
  const tick = Math.floor(clock * 20);
  const strength = slamming ? 1.6 : 1;
  ctx.save();
  ctx.translate(33, 0);
  drawBolt(-1.9 + Math.sin(tick) * 0.4, 16 * strength, tick, 1.5);
  drawBolt(1.9 + Math.cos(tick * 1.3) * 0.4, 16 * strength, tick + 7, 1.5);
  drawBolt(0.2 + Math.sin(tick * 0.7) * 0.5, 14 * strength, tick + 13, 1.2);
  if (slamming) drawBolt(-0.4, 20, tick + 21, 2);
  ctx.restore();

  // Twinkling sparkles (little 4-point stars) that blink at different times
  for (let i = 0; i < 5; i++) {
    const twinkle = Math.sin(clock * 12 + i * 2.1);
    if (twinkle < 0.1) continue;                      // off part of the time
    const sx = 22 + ((i * 11 + tick * 3) % 28);
    const sy = Math.sin(i * 5 + tick) * 13;
    const r = 1.5 + twinkle * 2.5;
    ctx.fillStyle = i % 2 ? "#ffffff" : "#ffe97a";
    ctx.beginPath();
    ctx.moveTo(sx, sy - r); ctx.lineTo(sx + r * 0.3, sy - r * 0.3);
    ctx.lineTo(sx + r, sy); ctx.lineTo(sx + r * 0.3, sy + r * 0.3);
    ctx.lineTo(sx, sy + r); ctx.lineTo(sx - r * 0.3, sy + r * 0.3);
    ctx.lineTo(sx - r, sy); ctx.lineTo(sx - r * 0.3, sy - r * 0.3);
    ctx.closePath();
    ctx.fill();
  }
}

// The hero: a thunder-powered warrior with a cape and a big hammer.
// The web a swinging hero hangs from, and the flames or sparks of a flying hero.
function drawWebAndFlight(p) {
  if (p.web) {
    const hx = p.x + p.w / 2, hy = p.y + 12;
    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(hx, hy);
    ctx.lineTo(p.web.ax, p.web.ay);
    ctx.stroke();
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.arc(p.web.ax, p.web.ay, 4, 0, Math.PI * 2);
    ctx.fill();
  }
  if (p.flying) {
    const fx = p.x + p.w / 2, fy = p.y + p.h;
    const flick = 0.7 + 0.3 * Math.sin(clock * 40);
    if (heroId === "iron") {           // boots and palms blaze
      for (const dxf of [-7, 7]) {
        ctx.fillStyle = "#ffb347";
        ctx.beginPath(); ctx.moveTo(fx + dxf - 5, fy); ctx.lineTo(fx + dxf + 5, fy); ctx.lineTo(fx + dxf, fy + 22 * flick); ctx.fill();
        ctx.fillStyle = "#fff3b0";
        ctx.beginPath(); ctx.moveTo(fx + dxf - 2.5, fy); ctx.lineTo(fx + dxf + 2.5, fy); ctx.lineTo(fx + dxf, fy + 12 * flick); ctx.fill();
      }
    } else {                           // Thunder Hero rides crackling lightning
      ctx.strokeStyle = "#ffe45e";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(fx - 4, fy);
      ctx.lineTo(fx + 3, fy + 8 * flick);
      ctx.lineTo(fx - 3, fy + 12 * flick);
      ctx.lineTo(fx + 4, fy + 22 * flick);
      ctx.stroke();
    }
  }
  if (HEROES[heroId].fly && p.fuel < FLY_SECONDS - 0.05) {   // fuel gauge above the head
    const bw = 30, bx = p.x + p.w / 2 - bw / 2, by = p.y - 12;
    ctx.fillStyle = "rgba(0,0,0,0.5)";
    ctx.fillRect(bx - 1, by - 1, bw + 2, 6);
    ctx.fillStyle = p.fuel < 2 ? "#ff5a4a" : "#7fe3ff";
    ctx.fillRect(bx, by, bw * Math.max(0, p.fuel) / FLY_SECONDS, 4);
  }
}

// ---- Drawing the little enemies, their zaps and the gems ----
function drawEnemy(e) {
  if (e.dead) return;
  const T = ENEMY_TYPES[e.kind];
  const wob = Math.sin(e.t * 12);
  ctx.save();
  ctx.translate(e.x + e.w / 2, e.y + e.h);        // origin at the enemy's feet
  ctx.scale(e.dir || 1, 1);
  const white = e.flash > 0;
  const body = (c) => (white ? "#ffffff" : c);
  if (e.kind === "grumbler") {                    // a grumpy purple blob with stubby feet
    ctx.fillStyle = body("#8b5cf6");
    ctx.beginPath(); ctx.ellipse(0, -15 + wob * 1.2, 17, 15 - wob * 0.8, 0, Math.PI, 0); ctx.lineTo(17, -4); ctx.lineTo(-17, -4); ctx.fill();
    ctx.fillStyle = body("#6d3fd6");
    ctx.fillRect(-14, -6, 9, 6 + (wob > 0 ? 1 : 0)); ctx.fillRect(5, -6, 9, 6 + (wob > 0 ? 0 : 1));
    ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.arc(-5, -18, 5, 0, 7); ctx.arc(7, -18, 5, 0, 7); ctx.fill();
    ctx.fillStyle = "#1a1030"; ctx.beginPath(); ctx.arc(-3.5, -17, 2.4, 0, 7); ctx.arc(8.5, -17, 2.4, 0, 7); ctx.fill();
    ctx.strokeStyle = "#1a1030"; ctx.lineWidth = 2;                                  // angry eyebrows
    ctx.beginPath(); ctx.moveTo(-10, -25); ctx.lineTo(-1, -21); ctx.moveTo(13, -25); ctx.lineTo(4, -21); ctx.stroke();
  } else if (e.kind === "buzzbot") {              // a little flying robot with flapping wings
    const flap = Math.sin(e.t * 30) * 7;
    ctx.fillStyle = white ? "#fff" : "rgba(190,230,255,0.85)";
    ctx.beginPath(); ctx.ellipse(-8, -22, 11, 4 + Math.abs(flap) * 0.5, -0.4, 0, 7); ctx.ellipse(8, -22, 11, 4 + Math.abs(flap) * 0.5, 0.4, 0, 7); ctx.fill();
    ctx.fillStyle = body("#f97316");
    ctx.beginPath(); ctx.arc(0, -12, 13, 0, 7); ctx.fill();
    ctx.fillStyle = body("#9a3f08"); ctx.fillRect(-13, -9, 26, 4);
    ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.arc(4, -14, 5.5, 0, 7); ctx.fill();
    ctx.fillStyle = "#c01a1a"; ctx.beginPath(); ctx.arc(5.5, -14, 2.8, 0, 7); ctx.fill();
    ctx.fillStyle = body("#9a3f08"); ctx.fillRect(-2, -1, 4, 4);                     // little stinger
  } else if (e.kind === "spikeback") {            // a shelled critter with spikes: no stomping!
    ctx.fillStyle = body("#e8742a");
    ctx.beginPath(); ctx.ellipse(0, -14, 19, 14, 0, Math.PI, 0); ctx.lineTo(19, -3); ctx.lineTo(-19, -3); ctx.fill();
    ctx.fillStyle = body("#f2f2f2");
    for (let i = -2; i <= 2; i++) {
      ctx.beginPath(); ctx.moveTo(i * 8 - 5, -20 + Math.abs(i) * 3); ctx.lineTo(i * 8, -34 + Math.abs(i) * 4); ctx.lineTo(i * 8 + 5, -20 + Math.abs(i) * 3); ctx.fill();
    }
    ctx.fillStyle = body("#7a3a12");
    ctx.fillRect(-15, -5, 8, 5 + (wob > 0 ? 1 : 0)); ctx.fillRect(7, -5, 8, 5 + (wob > 0 ? 0 : 1));
    ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.arc(13, -9, 4.5, 0, 7); ctx.fill();
    ctx.fillStyle = "#1a1030"; ctx.beginPath(); ctx.arc(14.5, -9, 2, 0, 7); ctx.fill();
  } else if (e.kind === "zapper") {               // a turret that watches you and fires zaps
    ctx.fillStyle = body("#4b5563"); ctx.fillRect(-16, -12, 32, 12);
    ctx.fillStyle = body("#6b7280"); ctx.fillRect(-11, -30, 22, 20);
    ctx.fillStyle = body("#374151"); ctx.fillRect(4, -26, 20, 8);                      // barrel toward you
    const charging = e.cd < 0.5;
    ctx.fillStyle = charging ? "#ffe45e" : "#ef4444";
    ctx.beginPath(); ctx.arc(-1, -22, 6, 0, 7); ctx.fill();
    if (charging) { ctx.fillStyle = "rgba(255,228,94,0.5)"; ctx.beginPath(); ctx.arc(24, -22, 6 + Math.sin(e.t * 40) * 2, 0, 7); ctx.fill(); }
    ctx.fillStyle = body("#6b7280"); ctx.fillRect(-2, -44, 4, 14);                    // antenna
    ctx.fillStyle = "#ef4444"; ctx.beginPath(); ctx.arc(0, -46, 3, 0, 7); ctx.fill();
  }
  ctx.restore();
}

function drawZap(z) {
  ctx.fillStyle = "rgba(255,228,94,0.35)";
  ctx.beginPath(); ctx.arc(z.x, z.y, 10, 0, 7); ctx.fill();
  ctx.fillStyle = "#ffe45e";
  ctx.beginPath(); ctx.arc(z.x, z.y, 5.5, 0, 7); ctx.fill();
  ctx.fillStyle = "#ffffff";
  ctx.beginPath(); ctx.arc(z.x, z.y, 2.5, 0, 7); ctx.fill();
}

function drawGem(g) {
  const bob = Math.sin(clock * 3 + g.x) * 4;
  ctx.save();
  ctx.translate(g.x, g.y + bob);
  ctx.fillStyle = "rgba(127,227,255,0.25)";                                    // glow
  ctx.beginPath(); ctx.arc(0, 0, 22 + Math.sin(clock * 5) * 2, 0, 7); ctx.fill();
  ctx.fillStyle = "#7fe3ff";
  ctx.beginPath(); ctx.moveTo(0, -15); ctx.lineTo(13, -4); ctx.lineTo(8, 14); ctx.lineTo(-8, 14); ctx.lineTo(-13, -4); ctx.closePath(); ctx.fill();
  ctx.fillStyle = "#c9f4ff";
  ctx.beginPath(); ctx.moveTo(0, -15); ctx.lineTo(-13, -4); ctx.lineTo(0, 0); ctx.closePath(); ctx.fill();
  ctx.fillStyle = "#4bb8e0";
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(13, -4); ctx.lineTo(8, 14); ctx.lineTo(-8, 14); ctx.closePath(); ctx.fill();
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(-6 + (clock * 40) % 12, -8, 3, 3);                              // a little sparkle
  ctx.restore();
}

// HERO PICTURES: each hero can have a set of pictures made in Blender (3D model rendered from many poses).
// Names: stand, walk0-5, jump, fly (each also with "fire" = arm out), front (pick screen), face (close-up).
// A hero listed here uses its pictures; heroes not listed (or pictures not loaded yet) use the drawn body,
// so nothing ever goes missing. To add a hero: render the pictures into art/<id>/ and add the id below.
const ART_HEROES = { iron: true, thunder: true, star: false, web: false, smash: false };   // value: does this hero have fly pictures?
const ART_SCALE = 0.25;                      // pictures are 240x280; drawn 60x70 game pixels
const ART = {};
function artNames(id) {
  const n = ["stand", "standfire", "jump", "jumpfire", "front", "face"];
  if (ART_HEROES[id]) n.push("fly", "flyfire");
  for (let i = 0; i < 6; i++) n.push("walk" + i, "walkfire" + i);
  return n;
}
if (typeof Image !== "undefined") {          // (the terminal test runs have no pictures)
  for (const id in ART_HEROES) {
    ART[id] = {};
    for (const n of artNames(id)) { ART[id][n] = new Image(); ART[id][n].src = "art/" + id + "/" + n + ".png"; }
  }
}
function artImg(id, n) { const i = ART[id] && ART[id][n]; return i && i.complete && i.naturalWidth ? i : null; }
function artReady(id) { return !!artImg(id, "stand"); }

function drawHeroArt(p) {
  let n;
  const fire = (p.rCD > 0 || p.swing || p.atkCD > 0.1) && !p.preview ? "fire" : "";
  if (p.flying && ART_HEROES[heroId]) n = "fly" + fire;
  else if (!p.onGround) n = "jump" + fire;
  else if (Math.abs(p.vx) > 40) n = "walk" + (Math.floor(clock * 16 / (Math.PI * 2) * 6) % 6) + fire;
  else n = "stand" + fire;
  const img = artImg(heroId, n);
  if (!img) return false;
  const k = ART_SCALE;
  const top = p.flying ? -11.4 : -22.3;      // where the picture's top edge sits so the feet land on the ground
  ctx.drawImage(img, -120 * k, top, 240 * k, 280 * k);
  return true;
}

// The pick-screen card: the full front view, and a close-up of the face when this card is chosen.
function drawHeroPick(id, x, y, cw, sel) {
  const img = artImg(id, sel ? "face" : "front");
  if (!img) return false;
  if (sel) {
    const bob = Math.sin(clock * 4) * 3;
    ctx.drawImage(img, x + cw / 2 - 66, y + 14 + bob, 132, 132);
  } else {
    ctx.drawImage(img, x + cw / 2 - 60, y + 8, 120, 140);
  }
  return true;
}

function drawHero(p = player) {
  drawWebAndFlight(p);
  if (p.inv > 0 && Math.floor(p.inv * 12) % 2 === 0) return;   // blink when hurt
  const f = p.face;
  const x = p.x + p.w / 2;       // middle of the hero
  const y = p.y;
  const moving = Math.abs(p.vx) > 40 && p.onGround;
  const step = moving ? Math.sin(clock * 16) * 5 : 0;

  ctx.save();
  ctx.translate(x, y);
  ctx.scale(f, 1);               // flip left/right
  if (p.rot) { ctx.translate(0, 22); ctx.rotate(p.rot); ctx.translate(0, -22); }   // flips and spins

  if (p.fin && p.fin.type === "barrage") drawFinisherGear(p);   // Iron Spark's rails unfold
  const hasArt = (heroId in ART_HEROES) && drawHeroArt(p);
  if (!hasArt) drawHeroBody(p, HEROES[heroId].look, moving, step);

  // Hammer: held up high while slamming, otherwise held out in front.
  ctx.save();
  if (p.swing) {                          // swinging: sweeps from behind to the front
    const u = Math.min(1, p.swing.t / p.swing.dur);
    ctx.translate(6, 16);
    ctx.rotate(-2.4 + u * 3.6);
  } else if (p.fin && p.fin.type === "storm") {   // hammer raised high for Thunder Storm
    ctx.translate(6, 12);
    ctx.rotate(-1.4);
  } else if (p.slamming) {
    ctx.translate(6, 14);
    ctx.rotate(Math.PI / 2 + 0.2);        // pointing straight down
  } else {
    ctx.translate(6, 20);
    ctx.rotate(-0.9 + (moving ? Math.sin(clock * 16) * 0.2 : 0));
  }
  drawHeld(p);                            // the hammer, or whatever weapon is selected
  ctx.restore();

  ctx.restore();

  if (p.shield) {                // shield bubble
    ctx.fillStyle = "rgba(122, 168, 255, 0.25)";
    ctx.strokeStyle = "rgba(170, 200, 255, 0.9)";
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(x, y + 24, 26, 32, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  }

  // Lightning crackles around the hero during a slam.
  if (p.slamming) {
    ctx.strokeStyle = "#ffe45e";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(x - 20, y - 6);
    ctx.lineTo(x - 10, y + 14);
    ctx.lineTo(x - 18, y + 14);
    ctx.lineTo(x - 8, y + 40);
    ctx.moveTo(x + 20, y - 6);
    ctx.lineTo(x + 10, y + 14);
    ctx.lineTo(x + 18, y + 14);
    ctx.lineTo(x + 8, y + 40);
    ctx.stroke();
  }

  drawChargeAura(p);
}

// A small name over each hero when there is a team, so everyone can find themselves.
function drawNameTag(h) {
  const p = h.player;
  const x = p.x + p.w / 2, y = p.y - 14;
  ctx.textAlign = "center";
  ctx.font = "bold 13px system-ui";
  const w = ctx.measureText(h.name).width + 12;
  ctx.fillStyle = "rgba(0,0,0,0.5)";
  ctx.fillRect(x - w / 2, y - 13, w, 17);
  ctx.fillStyle = h.color;
  ctx.fillText(h.name, x, y);
  ctx.beginPath();
  ctx.moveTo(x - 5, y + 6); ctx.lineTo(x + 5, y + 6); ctx.lineTo(x, y + 12);
  ctx.fill();
}

// The spot where a hero went down. A teammate who stands here for a moment brings them back.
function drawGrave(h) {
  const g = h.grave;
  const u = Math.min(1, h.reviveT / REVIVE_SECONDS);
  ctx.save();
  ctx.translate(g.x, g.y);
  ctx.globalAlpha = 0.85;
  ctx.fillStyle = "#cfd4f5";
  ctx.beginPath(); ctx.roundRect(-11, -34, 22, 34, [11, 11, 2, 2]); ctx.fill();
  ctx.fillStyle = "#3b4056";
  ctx.fillRect(-1.5, -26, 3, 14); ctx.fillRect(-6, -22, 12, 3);
  ctx.globalAlpha = 1;
  ctx.strokeStyle = "#7dff9a"; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.arc(0, -17, 22, -Math.PI / 2, -Math.PI / 2 + u * Math.PI * 2); ctx.stroke();
  ctx.restore();
  ctx.textAlign = "center";
  ctx.font = "bold 13px system-ui";
  ctx.fillStyle = h.color;
  ctx.fillText(h.name, g.x, g.y - 46 + Math.sin(clock * 3) * 3);
}

function drawEffects() {
  for (const r of rings) {
    ctx.globalAlpha = Math.max(0, r.life / 0.4);
    ctx.strokeStyle = r.color;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.ellipse(r.x, r.y, r.r, r.r * 0.4, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  for (const f of particles) {
    ctx.globalAlpha = Math.max(0, Math.min(1, f.life * 2));
    ctx.fillStyle = f.color;
    ctx.fillRect(f.x - f.size / 2, f.y - f.size / 2, f.size, f.size);
  }
  ctx.globalAlpha = 1;
}

// ---------------------------------------------------------------------------
// 10. DRAWING THE SCREEN OVERLAYS (hearts, coins, menus)
// ---------------------------------------------------------------------------
function drawHud() {
  ctx.textAlign = "left";
  ctx.font = "bold 26px system-ui";
  for (let i = 0; i < maxLives; i++) {
    ctx.fillStyle = i < lives ? "#ff4d6d" : "rgba(0,0,0,0.3)";
    ctx.fillText("♥", 14 + i * 30, 36);
  }
  ctx.fillStyle = "#ffcc1f";
  ctx.beginPath();
  ctx.arc(26, 62, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#fff";
  ctx.font = "bold 20px system-ui";
  ctx.fillText("× " + coinCount + "   (" + (bonusAt - coinCount) + " to a heart)", 42, 69);
  if (totalGems > 0) {                          // the gems found so far
    ctx.fillStyle = "#7fe3ff";
    ctx.beginPath(); ctx.moveTo(26, 82); ctx.lineTo(34, 89); ctx.lineTo(30, 100); ctx.lineTo(22, 100); ctx.lineTo(18, 89); ctx.closePath(); ctx.fill();
    ctx.fillStyle = "#fff";
    ctx.fillText("× " + gemCount + " / " + totalGems, 42, 99);
  }

  ctx.textAlign = "right";
  ctx.fillText("Score " + score, WIDTH - 14, 32);

  // A progress bar shows how far you are along the level (the hero furthest ahead).
  const ahead = heroes.reduce((m, h) => (h.player ? Math.max(m, h.player.x) : m), 0);
  const progress = Math.min(1, ahead / POLE_X);
  ctx.fillStyle = "rgba(0,0,0,0.3)";
  ctx.fillRect(WIDTH - 214, 44, 200, 8);
  ctx.fillStyle = "#ffe45e";
  ctx.fillRect(WIDTH - 214, 44, 200 * progress, 8);

  if (heroes.length > 1) {         // the team: each hero's name and hearts
    ctx.font = "bold 13px system-ui";
    heroes.forEach((h, i) => {
      const y = 70 + i * 18;
      ctx.textAlign = "right";
      ctx.fillStyle = h.color;
      const hearts = h.down ? "down" : "♥".repeat(Math.max(0, h.lives));
      ctx.fillText(h.name.slice(0, 10) + (h === me() ? " (you)" : "") + "  " + hearts, WIDTH - 14, y);
    });
  }
  if (cur.down) {
    ctx.textAlign = "center";
    ctx.font = "bold 22px system-ui";
    ctx.fillStyle = "rgba(0,0,0,0.5)";
    ctx.fillRect(WIDTH / 2 - 230, 110, 460, 36);
    ctx.fillStyle = "#ff9aa8";
    ctx.fillText("You're down! A teammate can revive you at the grave", WIDTH / 2, 135);
  }
}

function banner(title, lines, color = "#ffe45e", gap = 32) {
  ctx.fillStyle = "rgba(10, 14, 40, 0.72)";
  ctx.fillRect(0, 0, WIDTH, HEIGHT);
  ctx.textAlign = "center";
  ctx.fillStyle = color;
  ctx.font = "bold 54px system-ui";
  ctx.fillText(title, WIDTH / 2, 140);
  ctx.fillStyle = "#eef0ff";
  ctx.font = "20px system-ui";
  lines.forEach((line, i) => ctx.fillText(line, WIDTH / 2, 195 + i * gap));
}

function drawOverlays() {
  if (state === "title") {
    banner("THUNDER HERO", [
      "Run, jump and slam your way to the pole!",
      "← → run  ·  Space / ↑ jump (press again in the air = double jump)",
      "Shift or C = dash   ·   ↓ in the air = hammer slam",
      "X = attack with the selected hotbar slot  (keys 1-9, Q / E, or mouse wheel)",
      "Hold Z to charge your FINISHER, then press Z again to unleash it!",
      "Grab glowing orbs to fill your hotbar with weapons and power-ups.",
      "Stomp bosses from above. Spikes and bosses hurt!",
      "",
      isHost() ? "Press Enter or Space to choose your hero" : "Waiting for the host to start...",
    ], "#ffe45e", 27);
  } else if (state === "select") {
    drawSelect();
  } else if (state === "paused") {
    banner("PAUSED", [isHost() ? "Press P to keep playing" : "The host paused the game"]);
  } else if (state === "over") {
    banner("OUT OF HEARTS", [
      "You collected " + coinCount + " of " + totalCoins + " coins and " + gemCount + " of " + totalGems + " gems.",
      "Score: " + score,
      "",
      isHost() ? "Press Enter to continue from your last boss" : "Waiting for the host...",
      isHost() ? "Press N to pick a hero and start over" : "",
    ], "#ff7a7a");
  } else if (state === "win") {
    banner("YOU DID IT!", [
      "Pole bonus: " + poleBonus + "   (grab it higher for more!)",
      "Coins: " + coinCount + " of " + totalCoins + "      Gems: " + gemCount + " of " + totalGems,
      "Hearts left: " + lives,
      "Score: " + score,
      "",
      isHost() ? "Press Enter to play again" : "Waiting for the host...",
    ]);
  }
}

// ---------------------------------------------------------------------------
// 11. DRAW: paint one whole picture of the game
// ---------------------------------------------------------------------------
function draw() {
  if (window.Brawl && Brawl.owns(state)) { Brawl.draw(); return; }
  storeHero(cur);                // keep the saved copy of the hero on this screen fresh
  ctx.save();
  ctx.clearRect(0, 0, WIDTH, HEIGHT);
  drawBackground();
  drawGround();                  // the ground is drawn across the whole screen (it works out its own scrolling)

  // Shift the world left by the camera, plus a little shake after a hit.
  const sx = shake > 0 ? (Math.random() - 0.5) * 8 : 0;
  const sy = shake > 0 ? (Math.random() - 0.5) * 8 : 0;
  ctx.save();
  ctx.translate(-Math.round(camera) + sx, sy);
  drawPole();
  drawThings();
  for (const e of enemies) drawEnemy(e);
  for (const z of enemyShots) drawZap(z);
  for (const g of gems) drawGem(g);
  drawBossStuff();
  for (const c of coins) drawCoin(c);
  for (const it of items) drawItem(it);
  for (const h of heroes) {      // everyone's flying axes and shots
    for (const a of h.axes) drawAxeThrown(a);
    for (const s of h.shots) drawShot(s);
  }
  for (const h of heroes) if (h.down && h.grave) drawGrave(h);
  for (const h of heroes) {
    if (!h.player || h.down || state === "title" || state === "select") continue;
    asHero(h, () => { drawHero(); drawSwingSlash(player); if (player.fin) drawFinisherFx(player); });
    if (heroes.length > 1) drawNameTag(h);
  }
  drawEffects();
  ctx.restore();

  drawFinisherScreenFx();

  if (arenas.length) drawWorldBanner();
  if (player && state !== "title" && state !== "select") { drawHud(); drawBossBar(); drawPowerHud(); drawHotbar(); drawFinisherHud(); }
  drawOverlays();
  ctx.restore();
}

// ---------------------------------------------------------------------------
// 12. PLAY TOGETHER: keeping several devices in step.
//
//    The HOST runs everything above, exactly like a one-player game, just with more
//    heroes. 20 times a second it packs the game into a "snapshot" (plain numbers and
//    short lists, to keep it small) and sends it to everyone.
//
//    Every other device is a CLIENT. It doesn't run the rules at all: it unpacks each
//    snapshot into the same names draw() already uses, and sends back which keys its
//    player is holding. The host treats those like that hero's own keyboard.
// ---------------------------------------------------------------------------
const SNAPSHOTS_PER_SECOND = 20;
const STATES = ["title", "select", "play", "paused", "win", "over", "mode", "bsetup", "bpick", "brawl", "bover"];   // the last five belong to Free Fight (brawl.js)
// Every list in a snapshot is capped, so the worst case (4 heroes, a boss and lots of shots) is about 12,500
// characters. The room refuses anything over about 15,500; tools/tests/thunder-hero-adversarial.js checks this.

// The list of people in the room changed (someone joined or left).
function setTeam(list) {
  if (!Array.isArray(list) || list.length === 0) return;
  storeHero(cur);
  const before = heroes;
  const lead = before.filter((h) => h.player && !h.down).reduce((best, h) => (!best || h.player.x > best.player.x ? h : best), null);
  heroes = list.map((info) => {
    const existing = before.find((h) => h.id === info.id);
    if (existing) {
      existing.name = info.name;
      existing.color = info.color;
      return existing;
    }
    const h = makeHero(info.id, info.name, info.color);
    asHero(h, () => {            // a ready-to-play hero (they join the next game, or this one if it's running)
      maxLives = HEROES[heroId].hearts;
      lives = maxLives;
      player = makePlayer(lead ? lead.player.x : checkpoint.x);
      bag = newBag();
    });
    return h;
  });
  loadHero(me());
  if (isHost() && state === "select" && heroes.every((h) => h.ready)) startGame(false);
  if (window.Brawl) Brawl.teamChanged();
}

// Host: a message from one of the other devices.
function onMessageFromPlayer(fromId, data) {
  const h = heroes.find((other) => other.id === fromId);
  if (!h || !data || typeof data !== "object") return;
  if (data.t === "k" && typeof data.k === "string" && HERO_KEYS.includes(data.k)) {
    if (data.d === 1) heroKeyDown(h, data.k);
    else heroKeyUp(h, data.k);
  }
  if (data.t === "release") for (const k in h.keys) heroKeyUp(h, k);
}

const r1 = (v) => Math.round(v * 10) / 10;

// Copy a value for the snapshot: numbers rounded, no functions, nothing too deep or too long.
function compact(value, depth = 0) {
  if (typeof value === "number") return Number.isFinite(value) ? r1(value) : 0;
  if (typeof value === "string" || typeof value === "boolean" || value === null) return value;
  if (depth > 3 || typeof value !== "object") return undefined;
  if (Array.isArray(value)) return value.slice(0, 24).map((v) => compact(v, depth + 1));
  const out = {};
  for (const key of Object.keys(value)) {
    if (key === "arena" || key === "did" || key === "standing") continue;
    const v = compact(value[key], depth + 1);
    if (v !== undefined) out[key] = v;
  }
  return out;
}

const PLAYER_FIELDS = ["x", "y", "w", "h", "vx", "face", "onGround", "inv", "slamming", "shield", "boots", "suit", "suitTime",
  "swing", "fin", "rot", "dashT", "sliding", "finished", "flying", "fuel", "web", "cling"];

function heroSnap(h) {
  const p = h.player;
  const small = {};
  for (const key of PLAYER_FIELDS) small[key] = p[key];
  return {
    i: h.id, d: h.down ? 1 : 0, rv: r1(h.reviveT), g: h.grave ? [Math.round(h.grave.x), Math.round(h.grave.y)] : 0,
    hi: h.heroId, ix: h.heroIndex, rd: h.ready ? 1 : 0, L: h.lives, M: h.maxLives, C: Math.round(h.charge * 100) / 100, s: h.selected,
    bag: HOTBAR.map((k) => (h.bag ? h.bag[k] || 0 : 0)),
    tt: h.toast && h.toast.time > 0 ? [String(h.toast.text).slice(0, 80), r1(h.toast.time)] : 0,
    p: compact(small),
    sh: h.shots.slice(0, 24).map((x) => compact(x)),
    ax: h.axes.slice(0, 4).map((x) => compact(x)),
  };
}

function buildSnapshot() {
  if (window.Brawl && Brawl.owns(state)) return Brawl.snapshot(STATES.indexOf(state));   // Free Fight sends its own
  storeHero(cur);
  const lo = camera - 120, hi = camera + WIDTH + 120;
  const dead = [];
  solids.forEach((o, index) => { if (o.dead && dead.length < 150) dead.push(index); });
  const snap = {
    t: "snap", s: STATES.indexOf(state), gen: gen, fx: levelFrom,
    sc: score, cc: coinCount, tc: totalCoins, pb: poleBonus, cam: Math.round(camera), sk: shake > 0 ? 1 : 0, ff: Math.round(finFlash * 100) / 100,
    ca: currentArena ? currentArena.index : -1,
    h: heroes.map(heroSnap),
    dd: dead,
    co: coins.filter((c) => c.x > lo && c.x < hi).slice(0, 70).map((c) => [Math.round(c.x), Math.round(c.y)]),
    gc: gemCount, tg: totalGems, ba: bonusAt,
    en: enemies.filter((e) => !e.dead && e.x > lo && e.x < hi).slice(0, 24).map((e) => [ENEMY_KINDS.indexOf(e.kind), Math.round(e.x), Math.round(e.y), e.dir > 0 ? 1 : 0, e.hp, e.flash > 0 ? 1 : 0, Math.round(e.cd * 10) / 10]),
    es: enemyShots.slice(0, 16).map((z) => [Math.round(z.x), Math.round(z.y)]),
    gm: gems.filter((g) => g.x > lo && g.x < hi).slice(0, 4).map((g) => [Math.round(g.x), Math.round(g.y)]),
    it: items.slice(0, 12).map((it) => [HOTBAR.indexOf(it.kind), Math.round(it.x), Math.round(it.y)]),
    bo: boss ? compact(boss) : 0,
    pr: projectiles.slice(0, 40).map((x) => compact(x)),
    bl: blasts.slice(0, 16).map((x) => compact(x)),
    rg: rings.slice(0, 8).map((r) => [Math.round(r.x), Math.round(r.y), Math.round(r.r), Math.round(r.life * 100) / 100, r.color]),
    ev: net.events.splice(0),
  };
  return snap;
}

// Client: turn a snapshot back into the names that draw() uses.
function applySnapshot(m) {
  const num = (v) => (Number.isFinite(v) ? v : 0);
  const list = (v) => (Array.isArray(v) ? v : []);
  const obj = (v) => (v && typeof v === "object" && !Array.isArray(v) ? v : {});
  if (!Number.isInteger(m.s) || !STATES[m.s]) return;
  state = STATES[m.s];
  if (window.Brawl && Brawl.owns(state)) { Brawl.apply(m); return; }   // Free Fight unpacks its own
  if (m.gen !== gen && state !== "title" && state !== "select") {   // a new game started: build the same level
    gen = num(m.gen);
    buildLevel(num(m.fx));
    particles = [];
    rings = [];
  }
  score = num(m.sc);
  coinCount = num(m.cc);
  totalCoins = num(m.tc);
  poleBonus = num(m.pb);
  netCamera = num(m.cam);
  shake = m.sk ? 0.1 : 0;
  finFlash = num(m.ff);
  currentArena = arenas[m.ca] || null;

  gemCount = num(m.gc);
  totalGems = num(m.tg);
  bonusAt = num(m.ba) || COIN_BONUS_EVERY;
  enemies = list(m.en).filter((a) => Array.isArray(a) && ENEMY_KINDS[a[0]]).map((a) => {
    const T = ENEMY_TYPES[ENEMY_KINDS[a[0]]];
    return { kind: ENEMY_KINDS[a[0]], x: num(a[1]), y: num(a[2]), w: T.w, h: T.h, dir: a[3] ? 1 : -1, hp: num(a[4]), flash: a[5] ? 0.1 : 0, cd: num(a[6]), t: clock, dead: false };
  });
  enemyShots = list(m.es).filter((a) => Array.isArray(a)).map((a) => ({ x: num(a[0]), y: num(a[1]) }));
  gems = list(m.gm).filter((a) => Array.isArray(a)).map((a) => ({ x: num(a[0]), y: num(a[1]) }));
  const dead = new Set(list(m.dd));
  solids.forEach((o, index) => { o.dead = dead.has(index); });
  coins = list(m.co).map((c) => ({ x: num(c[0]), y: num(c[1]), free: false, vx: 0, vy: 0 }));
  items = list(m.it).filter((a) => HOTBAR[a[0]]).map((a) => ({ kind: HOTBAR[a[0]], x: num(a[1]), y: num(a[2]), free: false, vx: 0, vy: 0 }));
  projectiles = list(m.pr).map((x) => obj(x));
  blasts = list(m.bl).map((x) => obj(x));
  rings = list(m.rg).map((a) => ({ x: num(a[0]), y: num(a[1]), r: num(a[2]), life: num(a[3]), color: /^#[0-9a-f]{3,8}$/i.test(a[4]) ? a[4] : "#ffffff" }));

  if (m.bo && typeof m.bo === "object" && BOSS_TYPES[m.bo.kind] && typeof BOSS_DRAW[m.bo.kind] === "function") {
    const old = boss;
    boss = obj(m.bo);
    boss.arena = arenas[m.ca] || arenas[0];
    boss.decoys = list(boss.decoys);
    boss.tx = num(boss.x);
    boss.ty = num(boss.y);
    if (old && old.kind === boss.kind) { boss.x = old.x; boss.y = old.y; }   // glide from where it was drawn
  } else {
    boss = null;
  }

  for (const a of list(m.h)) {
    const h = obj(a);
    const hero = heroes.find((o) => o.id === h.i);
    if (!hero) continue;
    const p = obj(h.p);
    const mine = hero.player || makePlayer(num(p.x));
    const ox = mine.x, oy = mine.y;                 // where it is drawn now, before copying the host's numbers
    for (const key of PLAYER_FIELDS) {
      const v = p[key];
      if (key === "swing" || key === "fin" || key === "web") mine[key] = v && typeof v === "object" && !Array.isArray(v) ? v : null;
      else if (typeof mine[key] === "boolean") mine[key] = v === true;
      else mine[key] = num(v);
    }
    mine.tx = mine.x;
    mine.ty = mine.y;
    if (Math.abs(mine.tx - ox) > 250) { mine.x = mine.tx; mine.y = mine.ty; }   // far away: jump there
    else { mine.x = ox; mine.y = oy; }                                           // close: glide (updateClient)
    hero.player = mine;
    hero.heroId = HERO_IDS.includes(h.hi) ? h.hi : "thunder";
    hero.heroIndex = Math.max(0, Math.min(HERO_IDS.length - 1, num(h.ix)));
    hero.ready = h.rd === 1;
    hero.down = h.d === 1;
    hero.reviveT = num(h.rv);
    hero.grave = Array.isArray(h.g) ? { x: num(h.g[0]), y: num(h.g[1]) } : null;
    hero.lives = num(h.L);
    hero.maxLives = num(h.M);
    hero.charge = num(h.C);
    hero.selected = Math.max(0, Math.min(HOTBAR.length - 1, num(h.s)));
    hero.bag = {};
    HOTBAR.forEach((k, i) => { hero.bag[k] = num(list(h.bag)[i]); });
    hero.toast = Array.isArray(h.tt) ? { text: String(h.tt[0]).slice(0, 80), time: num(h.tt[1]) } : null;
    hero.shots = list(h.sh).map((x) => obj(x));
    hero.axes = list(h.ax).map((x) => obj(x));
  }
  loadHero(me());

  replayEvents(m.ev);
  net.gotSnapshot = true;
}

// Replay the host's sounds and sparks here (Free Fight also sends floating numbers: "t").
function replayEvents(events) {
  const num = (v) => (Number.isFinite(v) ? v : 0);
  for (const e of (Array.isArray(events) ? events : []).slice(0, 40)) {
    if (!Array.isArray(e)) continue;
    if (e[0] === "s" && SOUND_NAMES.includes(e[1])) sounds[e[1]](num(e[2]));
    if (e[0] === "k" && Array.isArray(e[4])) {
      const colors = e[4].filter((c) => typeof c === "string" && /^#[0-9a-f]{3,8}$/i.test(c)).slice(0, 4);
      if (colors.length) sparks(num(e[1]), num(e[2]), Math.min(num(e[3]), 16), colors, Math.min(num(e[5]) || 260, 400));
    }
    if (e[0] === "t" && window.Brawl) Brawl.event(e);
  }
}

// Client: between snapshots, glide everything smoothly toward where the host says it is.
let netCamera = 0;
function updateClient(dt) {
  clock += dt;
  if (window.Brawl && Brawl.owns(state)) { Brawl.updateClient(dt); return; }
  if (!net.gotSnapshot) return;
  const ease = Math.min(1, dt * 16);
  for (const h of heroes) {
    const p = h.player;
    if (!p || p.tx === undefined) continue;
    p.x += (p.tx - p.x) * ease;
    p.y += (p.ty - p.y) * ease;
    for (const s of h.shots) if (typeof s.vx === "number" && typeof s.x === "number") s.x += s.vx * dt;
  }
  if (boss && boss.tx !== undefined) {
    boss.x += (boss.tx - boss.x) * ease;
    boss.y += (boss.ty - boss.y) * ease;
  }
  for (const s of projectiles) {
    if (typeof s.x === "number" && typeof s.vx === "number") s.x += s.vx * dt;
    if (typeof s.y === "number" && typeof s.vy === "number") s.y += s.vy * dt;
  }
  camera += (netCamera - camera) * Math.min(1, dt * 12);
  if (shake > 0) shake -= dt;
  updateEffects(dt);
}

function startTogether() {
  GameLink.start({
    onInit(info) {
      net.myId = info.myId;
      setTeam(info.players);
    },
    onPlayers(list) {
      setTeam(list);
    },
    onMessage(fromId, data) {
      if (net.role === "host") onMessageFromPlayer(fromId, data);
      else if (data && data.t === "snap") applySnapshot(data);
    },
  });
}

// ---------------------------------------------------------------------------
// 13. THE GAME LOOP
// ---------------------------------------------------------------------------
let lastTime = 0;
function frame(time) {
  // dt = seconds since the last frame; capped so a slow moment can't cause a jump.
  const dt = Math.min((time - lastTime) / 1000, 0.033);
  lastTime = time;
  requestAnimationFrame(frame);  // ask for the next frame first, so one error can't stop the game
  if (net.role === "client") {
    updateClient(dt);
  } else {
    if (window.Brawl && Brawl.owns(state)) Brawl.update(dt);
    else if (state !== "paused" && state !== "title" && state !== "select") update(dt);
    else clock += dt;
    if (net.role === "host") {
      net.sendTimer -= dt;
      if (net.sendTimer <= 0) {
        net.sendTimer = 1 / SNAPSHOTS_PER_SECOND;
        GameLink.send(buildSnapshot(), "all");
      }
    }
  }
  draw();
  document.body.dataset.state = state;   // lets the touch controls know which screen we're on
  document.body.dataset.hero = me().heroId;   // ...and which hero this device is playing (for the Sling button)
}
if (together) startTogether();
requestAnimationFrame((time) => { lastTime = time; requestAnimationFrame(frame); });
