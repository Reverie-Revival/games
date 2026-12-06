"use strict";
// ============================================================================
// Santa's Christmas Deliveries
// Designed by a kid. You fly Santa's sleigh over a sleeping town
// (seen from above), land gently on rooftops and drop presents down the
// chimneys, without waking anybody up. Between towns you fix the sleigh,
// feed the reindeer and buy upgrades.
//
// HOW THIS FILE IS ORGANISED (top to bottom):
//   1. Knobs        - numbers you can change to make the game easier/harder
//   2. Data         - the reindeer, the towns, the upgrades
//   3. Saving       - remembers coins and upgrades in the browser
//   4. Building a town
//   5. Flying       - the physics: gravity, lift, landing, noise
//   6. Drawing
//   7. Screens      - title, workshop, town card, results
//   8. Main loop
// ============================================================================

// ---------- 1. KNOBS --------------------------------------------------------
const W = 800, H = 600;          // the canvas size (it scales to fit the window)
const ROOF_H = 36;               // how high a rooftop is above the ground
const MAX_ALT = 130;             // the highest the sleigh can fly
const CLIMB_SPEED = 65;          // how fast Up lifts the sleigh
const DIVE_START = 25;           // how fast Down starts to sink you...
const DIVE_RAMP = 40;            // ...and how much faster each second you keep holding it
const MAX_DIVE = 100;            // the fastest sinking speed
const MAX_SPEED = 220;           // forward speed at full power
const CRUISE = 0.35;             // the sleigh flies forward by itself at this power
// A touchdown "score" below SOFT = smooth landing, below BUMPY = bumpy, above = CRASH.
// Each town sets its own limits (the first town is the most forgiving).
const SLEIGH_SCREEN_Y = 440;     // where the sleigh sits on screen
const SAVE_KEY = "santasChristmasDeliveries";

// ---------- 2. DATA ---------------------------------------------------------
// Each reindeer has a job. A happy reindeer does its job well; a grumpy one
// does it badly (and wanders off in its own direction when it is REALLY cross).
const REINDEER = [
  { name: "Dasher",  job: "Top speed",      drift:  1.0, color: "#a0642d",
    mood: "Zippy. Can't sit still!" },
  { name: "Dancer",  job: "Steering",       drift: -1.0, color: "#b9783a",
    mood: "Graceful and a little dramatic." },
  { name: "Prancer", job: "Quiet landings", drift:  0.6, color: "#8c5524",
    mood: "Proud. Hates making a racket." },
  { name: "Blitzen", job: "Lifting power",  drift: -0.6, color: "#7a4a20",
    mood: "Big, strong and sleepy." },
];

// The two mini-games get harder in every town.
//  chimney: speed = how fast Santa falls, depth = how long the chimney is, gap = space between
//           bricks, wide = brick width range, hits = bumps before Santa is stuck, movers = share
//           of bricks that slide in and out.
//  room:    watchers = who is awake, time = seconds before the family wakes up, spot = how fast
//           the "Spotted!" meter fills when you MOVE in a flashlight beam, range/half = how far
//           and how wide the beams reach, dadSpeed = how fast Dad walks.
const MINI = [
  { chimney: { speed: 120, depth: 1300, gap: 150, wide: [70, 125],   hits: 4, movers: 0 },
    room: { watchers: ["dad"],               time: 50, spot: 70,  range: 210, half: 0.50, dadSpeed: 38 } },
  { chimney: { speed: 145, depth: 1500, gap: 130, wide: [80, 132],  hits: 3, movers: 0.3 },
    room: { watchers: ["dad", "kid"],        time: 42, spot: 90,  range: 230, half: 0.55, dadSpeed: 48 } },
  { chimney: { speed: 170, depth: 1700, gap: 118, wide: [90, 140],  hits: 3, movers: 0.5 },
    room: { watchers: ["dad", "kid", "dog"], time: 38, spot: 110, range: 250, half: 0.60, dadSpeed: 58 } },
];

// Each town adds something new, and every town is harder than the one before.
const TOWNS = [
  { name: "Cozy Hollow", seed: 11, houses: 6, gap: 330, houseW: 140, trees: 5,
    lamps: false, sleepy: 1.0, quota: 4, maxWakes: 3, wind: false, mini: MINI[0], soft: 55, bumpy: 105,
    isNew: ["A quiet little town with roomy rooftops.",
            "The sleigh flies forward by itself. Steer over a ★ roof, then TAP the down arrow.",
            "After you land: dodge the bricks down the chimney, then sneak to the tree!"] },
  { name: "Pine Ridge", seed: 23, houses: 8, gap: 290, houseW: 108, trees: 16,
    lamps: true, sleepy: 1.3, quota: 6, maxWakes: 3, wind: false, mini: MINI[1], soft: 48, bumpy: 92,
    isNew: ["NEW: tall pine trees and lamp posts. Fly over them or around!",
            "NEW: light sleepers. Families wake up faster here.",
            "Houses are closer together, so you need to be quicker."] },
  { name: "Frosty Heights", seed: 37, houses: 9, gap: 265, houseW: 94, trees: 20,
    lamps: true, sleepy: 1.5, quota: 7, maxWakes: 3, wind: true, mini: MINI[2], soft: 42, bumpy: 82,
    isNew: ["NEW: icy wind gusts shove the sleigh sideways. Watch for the warning!",
            "NEW: small roofs. You have to land right in the middle.",
            "Very light sleepers up here. Be gentle!"] },
];

// Upgrades you can buy in the workshop. Each can reach level 3.
const UPGRADES = [
  { key: "runners", name: "Runners", costs: [50, 100, 160],
    text: "Softer landings (each level cuts the thump by 12%)" },
  { key: "bell",    name: "Silent Bell", costs: [50, 100, 160],
    text: "Less noise from everything (15% quieter per level)" },
  { key: "stable",  name: "Cozy Stable", costs: [60, 110, 170],
    text: "Reindeer get cranky slower and rest better between towns" },
];
const CARROT_COST = 8;

// ---------- 3. SAVING -------------------------------------------------------
const G = {
  state: "title",          // title | shop | intro | fly | result
  coins: 30, carrots: 4, health: 100,
  up: { runners: 0, bell: 0, stable: 0 },
  unlocked: 1,             // how many towns can be picked
  stars: [0, 0, 0],        // best stars per town
  moods: [70, 70, 70, 70], // reindeer happiness 0..100
  town: 0,
  cursor: 6,               // the highlighted row in the workshop
  shopMsg: "",
  result: null,
  paused: false,
};

function save() {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify({
      coins: G.coins, carrots: G.carrots, health: G.health,
      up: G.up, unlocked: G.unlocked, stars: G.stars,
    }));
  } catch (e) { /* saving is optional; the game still works without it */ }
}
function load() {
  try {
    const s = JSON.parse(localStorage.getItem(SAVE_KEY) || "null");
    if (!s) return;
    G.coins = s.coins | 0; G.carrots = s.carrots | 0;
    G.health = Math.max(1, Math.min(100, s.health | 0));
    Object.assign(G.up, s.up || {});
    G.unlocked = Math.max(1, Math.min(TOWNS.length, s.unlocked | 0));
    if (Array.isArray(s.stars)) G.stars = s.stars.slice(0, 3);
  } catch (e) { /* ignore a broken save */ }
}

// ---------- 4. BUILDING A TOWN ---------------------------------------------
// A tiny seeded random-number maker, so a town looks the same every time.
function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const ROOF_COLORS = ["#b8453c", "#3f6fb0", "#6a8f3c", "#8b5aa8", "#c98a2b", "#3a8f8a"];

// World coordinates: x goes 0..800 across. y gets SMALLER as you fly "up the
// screen" (the sleigh starts at y = 60 and flies toward negative y).
let L = null; // the current level: { houses, trees, lamps, finishY, town }

function buildTown(index) {
  const t = TOWNS[index];
  const rng = mulberry32(t.seed);
  const houses = [], trees = [], lamps = [];

  for (let i = 0; i < t.houses; i++) {
    let side = i % 2;
    if (rng() < 0.25) side = 1 - side;               // mix it up a little
    const x = side === 0 ? 150 + rng() * 110 : 540 + rng() * 110;
    houses.push({
      x, y: -520 - i * t.gap, w: t.houseW, h: 100, side,
      color: ROOF_COLORS[i % ROOF_COLORS.length],
      sleep: 0, state: "wait",       // wait | delivered | woke
    });
  }
  const finishY = -520 - (t.houses - 1) * t.gap - 380;

  // One tree guarding the road side of each house in the harder towns.
  if (t.trees > 10) {
    for (const h of houses) {
      const gx = h.side === 0 ? h.x + h.w / 2 + 45 + rng() * 30
                              : h.x - h.w / 2 - 45 - rng() * 30;
      trees.push({ x: gx, y: h.y + (rng() - 0.5) * 140, r: 22, h: 70 });
    }
  }
  // Random trees in the yards, never on the road or on top of a house.
  let tries = 0;
  while (trees.length < t.trees + (t.trees > 10 ? t.houses : 0) && tries++ < 400) {
    const x = 30 + rng() * 740, y = -100 - rng() * (-finishY - 200);
    if (x > 310 && x < 490) continue;
    let ok = true;
    for (const h of houses) {
      if (Math.abs(x - h.x) < h.w / 2 + 40 && Math.abs(y - h.y) < h.h / 2 + 40) ok = false;
    }
    for (const o of trees) if (Math.hypot(o.x - x, o.y - y) < 60) ok = false;
    if (ok) trees.push({ x, y, r: 22, h: 60 + rng() * 15 });
  }
  if (t.lamps) {
    let n = 0;
    for (let y = -220; y > finishY; y -= 240, n++) {
      lamps.push({ x: n % 2 ? 322 : 478, y, r: 7, h: 48 });
    }
  }
  L = { houses, trees, lamps, finishY, town: t, index };
}

// ---------- 5. FLYING -------------------------------------------------------
const keys = {};          // which keys are held down right now
let F = null;             // the flight state for the current night (see startNight)
let floaters = [];        // little pop-up words ("Smooth!", "Bonk!")
let banner = null;        // the big message near the top
let timeNow = 0;

function say(text, color) { banner = { text, color: color || "#fff", t: 2.2 }; }
function pop(text, x, y, color) { floaters.push({ text, x, y, color: color || "#fff", t: 1.5 }); }

// How happy is reindeer i, as a multiplier from 0.6 (grumpy) to 1.0 (thrilled)?
function cheer(i) { return 0.6 + 0.4 * G.moods[i] / 100; }

function startNight() {
  buildTown(G.town);
  // Reindeer rest between towns: a good Cozy Stable helps them recover more.
  G.moods = G.moods.map(m => Math.min(100, m + 40 + 10 * G.up.stable));
  F = {
    x: 400, y: 60, alt: 100, vz: 0, vx: 0, speed: 0, power: CRUISE, downHeld: 0,
    landed: null,            // the house we are sitting on, if any
    mode: "sky",             // sky | chimney | room  (which part of the night we are in)
    mini: null,              // the state of the mini-game that is running, if any
    enterT: 0,               // countdown after landing, then Santa goes down the chimney
    chimClean: true,
    delivered: 0, wakes: 0, earned: 0,
    invuln: 2, shake: 0,
    windT: 5, windPhase: "calm", windDir: 1, windLeft: 0,
    prevAlt: 100,
  };
  floaters = []; banner = null; G.paused = false;
  G.state = "fly";
  if (G.town === 0) say("Fly over a ★ roof, then TAP the down arrow gently!", "#ffe08a");
}

// Noise wakes people up. Houses close to the noise hear it more.
function addNoise(amount, x, y, mainHouse) {
  const mult = L.town.sleepy
    * (1 + (1 - cheer(2)) * 1.0)          // grumpy Prancer = louder
    * (1 - 0.15 * G.up.bell);             // Silent Bell = quieter
  for (const h of L.houses) {
    if (h.state !== "wait") continue;
    const d = Math.hypot(h.x - x, h.y - y);
    const fall = h === mainHouse ? 1 : Math.max(0, 1 - d / 280);
    if (fall <= 0) continue;
    h.sleep += amount * mult * fall;
    if (h.sleep >= 100) wakeUp(h);
  }
}

function wakeUp(h) {
  h.state = "woke"; h.sleep = 100;
  F.wakes++;
  pop("The family woke up!", h.x, h.y - 60, "#ff6b6b");
  say("A family woke up! (" + F.wakes + " of " + L.town.maxWakes + ")", "#ff9d9d");
  if (F.wakes >= L.town.maxWakes) endNight(false, "Too many families woke up!");
}

function damage(n) {
  G.health -= n;
  if (G.health <= 0) { G.health = 0; endNight(false, "The sleigh fell apart!"); }
}

function bump(label) {
  if (F.invuln > 0) return;
  F.invuln = 0.7; F.shake = 0.3;
  damage(10);
  F.speed = 0; F.power = Math.min(F.power, 0.1);
  if (!F.landed) F.vz = Math.max(F.vz, 25);
  addNoise(30, F.x, F.y, null);
  pop(label || "Bonk!", F.x, F.y - 50, "#ffb347");
}

// How hard would we land if we touched down right now? Shown on the gauge.
function touchdownScore() {
  const vertical = Math.max(0, -F.vz);
  return (vertical + Math.abs(F.speed) * 0.6) * (1 - 0.12 * G.up.runners);
}

function touchdown(h) {
  const impact = touchdownScore();
  let noise, text, color;
  if (impact <= L.town.soft)       { noise = 4;  text = "Smooth landing!"; color = "#7dff9b"; }
  else if (impact <= L.town.bumpy) { noise = 35; text = "Bumpy!"; color = "#ffd166"; damage(6); F.shake = 0.2; }
  else                            { noise = 80; text = "CRASH!"; color = "#ff6b6b"; damage(22); F.shake = 0.5; }
  F.landed = h; F.alt = ROOF_H; F.vz = 0; F.speed = 0; F.vx = 0; F.power = 0;
  F.enterT = 1.2;
  pop(text, F.x, F.y - 60, color);
  addNoise(noise, F.x, F.y, h);
}

function groundHit() {
  const impact = touchdownScore();
  if (impact > L.town.soft) {
    damage(impact > L.town.bumpy ? 14 : 6);
    addNoise(impact > L.town.bumpy ? 50 : 30, F.x, F.y, null);
    F.shake = 0.3;
    pop("Missed the roof!", F.x, F.y - 50, "#ffb347");
  }
  F.vz = 0;
}

function inside(h, x, y) {
  return x > h.x - h.w / 2 && x < h.x + h.w / 2 && y > h.y - h.h / 2 && y < h.y + h.h / 2;
}

function updateFly(dt) {
  const t = L.town;
  F.prevAlt = F.alt;
  if (F.invuln > 0) F.invuln -= dt;
  if (F.shake > 0) F.shake -= dt;

  // Reindeer get tired, faster when you push the power up and with no stable.
  const decay = (0.25 + 0.5 * Math.max(0, F.power)) * (1 - 0.2 * G.up.stable);
  for (let i = 0; i < 4; i++) {
    const was = G.moods[i];
    G.moods[i] = Math.max(0, G.moods[i] - decay * dt);
    if (was >= 25 && G.moods[i] < 25) pop(REINDEER[i].name + " is getting cranky!", F.x, F.y - 120, "#ffb347");
  }

  // --- sitting on a roof ---
  if (F.landed) {
    F.speed = 0; F.vx = 0; F.vz = 0; F.alt = ROOF_H; F.power = 0;
    if (F.landed.state === "wait") {
      // Landed on a house that is still waiting: after a moment, Santa goes down the chimney.
      F.enterT -= dt;
      if (F.enterT <= 0) startChimney(F.landed);
    } else if (keys.ArrowUp) {
      F.landed = null; F.vz = 25; F.alt = ROOF_H + 1; F.power = CRUISE; F.downHeld = 0;
    }
    updateWorldBits(dt);
    return;
  }

  // --- forward speed ---
  // The sleigh flies forward by itself. W = faster, S = slower (even backwards).
  // Near a rooftop it brakes by itself, so you have time to line up and land.
  if (keys.KeyW) F.power = Math.min(1, F.power + 0.9 * dt);
  else if (keys.KeyS) F.power = Math.max(-0.3, F.power - 0.9 * dt);
  let target = F.power * MAX_SPEED * cheer(0);
  if (!keys.KeyW && !keys.KeyS && (F.alt < ROOF_H + 50 || keys.ArrowDown)) {
    for (const h of L.houses) {
      if (h.state !== "wait" || Math.abs(F.x - h.x) > h.w / 2 + 30) continue;
      const dy = F.y - h.y;                       // positive = the house is still ahead of us
      if (dy > 6 && dy < 130) target = Math.max(14, target * Math.min(1, dy / 130));   // ease in
      else if (dy <= 6 && dy > -50) target = Math.abs(dy) < 6 ? 0 : -14;                // park in the middle
    }
  }
  F.speed += (target - F.speed) * Math.min(1, 2.5 * dt);

  // --- steering ---
  let want = 0;
  if (keys.ArrowLeft || keys.KeyA) want -= 1;
  if (keys.ArrowRight || keys.KeyD) want += 1;
  F.vx += (want * 190 * cheer(1) - F.vx) * Math.min(1, 5 * dt);

  // Very cranky reindeer pull the sleigh their own way.
  let drift = 0;
  for (let i = 0; i < 4; i++) {
    if (G.moods[i] < 25) drift += REINDEER[i].drift * 40 * (25 - G.moods[i]) / 25;
  }
  // Wind (Frosty Heights): warn first, then push.
  let wind = 0;
  if (t.wind) {
    F.windT -= dt;
    if (F.windPhase === "calm" && F.windT <= 0) {
      F.windPhase = "warn"; F.windT = 1.3; F.windDir = Math.random() < 0.5 ? -1 : 1;
      say("Wind coming " + (F.windDir > 0 ? "from the left →" : "from the right ←"), "#bfe3ff");
    } else if (F.windPhase === "warn" && F.windT <= 0) {
      F.windPhase = "gust"; F.windT = 3;
    } else if (F.windPhase === "gust") {
      wind = F.windDir * 80;
      if (F.windT <= 0) { F.windPhase = "calm"; F.windT = 5 + Math.random() * 4; }
    }
  }

  // --- going up and down ---
  // Let go of both arrows and the sleigh just hovers. Up climbs. Down sinks, and the
  // longer you HOLD it the faster you sink, so tap it for a soft landing.
  let wantVz = 0;
  if (keys.ArrowUp) { wantVz = CLIMB_SPEED * cheer(3); F.downHeld = 0; }
  else if (keys.ArrowDown) { F.downHeld += dt; wantVz = -Math.min(MAX_DIVE, DIVE_START + F.downHeld * DIVE_RAMP); }
  else F.downHeld = 0;
  F.vz += (wantVz - F.vz) * Math.min(1, 6 * dt);
  F.alt += F.vz * dt;
  if (F.alt > MAX_ALT) { F.alt = MAX_ALT; F.vz = Math.min(F.vz, 0); }

  // --- move ---
  const oldX = F.x, oldY = F.y;
  F.x += (F.vx + drift + wind) * dt;
  F.y -= F.speed * dt;
  F.x = Math.max(30, Math.min(770, F.x));
  F.y = Math.min(60, F.y);

  // --- houses: land on them, or bonk into their walls ---
  let onHouse = false;
  for (const h of L.houses) {
    if (!inside(h, F.x, F.y)) continue;
    onHouse = true;
    if (F.prevAlt >= ROOF_H - 1) {          // we came from above the roof
      if (F.alt <= ROOF_H) touchdown(h);
    } else {                                // we flew into the side of the house
      F.x = oldX; F.y = oldY; bump("Bonk! Wall!");
    }
    if (F.landed) break;
  }

  // --- trees and lamp posts ---
  if (!F.landed) {
    for (const o of L.trees.concat(L.lamps)) {
      if (F.alt >= o.h) continue;
      const dx = F.x - o.x, dy = F.y - o.y, d = Math.hypot(dx, dy) || 1;
      if (d < o.r + 12) {
        F.x += dx / d * 22; F.y += dy / d * 22;
        F.x = Math.max(30, Math.min(770, F.x));
        bump("Bonk! Tree!");
      }
    }
  }

  // --- the ground ---
  if (!F.landed && !onHouse && F.alt <= 0) {
    F.alt = 0;
    if (F.vz < 0) groundHit();
    if (Math.abs(F.speed) > 25) {            // scraping along the snow
      damage(4 * dt);
      addNoise(18 * dt, F.x, F.y, null);
      F.shake = Math.max(F.shake, 0.05);
    }
  }

  updateWorldBits(dt);

  // --- the end of the street ---
  if (G.state === "fly" && F.y < L.finishY) {
    endNight(F.delivered >= t.quota, F.delivered >= t.quota ? "" : "Not enough presents delivered.");
  }
}

// Things that tick whether or not we are flying: sleepers settle, pop-ups fade.
function updateWorldBits(dt) {
  for (const h of L.houses) {
    if (h.state === "wait" && h.sleep > 0) h.sleep = Math.max(0, h.sleep - 1.5 * dt);
  }
}

function camY() { return F.y - SLEIGH_SCREEN_Y; }

function feedReindeer(i) {
  if (G.state !== "fly" || G.paused || F.mode !== "sky") return;
  if (G.carrots <= 0) { say("No carrots left!", "#ffb347"); return; }
  if (G.moods[i] >= 100) { say(REINDEER[i].name + " is already thrilled!", "#bfe3ff"); return; }
  G.carrots--;
  G.moods[i] = Math.min(100, G.moods[i] + 35);
  pop("Yum! " + REINDEER[i].name + " feels better", F.x, F.y - 90, "#ffd166");
  save();
}

function endNight(pass, reason) {
  if (G.state !== "fly") return;
  const t = L.town;
  let stars = 0;
  if (pass) {
    stars = 1;
    if (F.delivered === t.houses) stars = 2;
    if (F.delivered === t.houses && F.wakes === 0) stars = 3;
    G.unlocked = Math.min(TOWNS.length, Math.max(G.unlocked, L.index + 2));
    G.stars[L.index] = Math.max(G.stars[L.index] || 0, stars);
  }
  if (G.health < 30 && !pass) G.health = 30;       // the elves patch you up a bit
  G.result = { pass, reason, stars, delivered: F.delivered, total: t.houses,
               quota: t.quota, wakes: F.wakes, earned: F.earned, town: L.index };
  G.state = "result";
  save();
}

// ---------- 5b. THE TWO MINI-GAMES ------------------------------------------
// After Santa lands, the screen changes. Mini-game 1 (chimney): fall down the chimney and
// dodge the bricks. If that works, mini-game 2 (living room): sneak the presents to the tree
// without the family spotting you. Both run while G.state is still "fly"; F.mode says
// which one we are in and F.mini holds its details.
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

function updateMini(dt) {
  if (F.mode === "chimney") updateChimney(dt); else updateRoom(dt);
}

// ----- mini-game 1: down the chimney -----
const SHAFT_L = 270, SHAFT_R = 530, CHIM_SANTA_Y = 230;

function startChimney(h) {
  const c = L.town.mini.chimney;
  const rng = mulberry32(L.town.seed * 131 + L.houses.indexOf(h) * 17 + 5);
  const bricks = [];
  let y = 330, side = rng() < 0.5 ? 0 : 1;
  while (y < c.depth - 220) {
    bricks.push({ side, y, w: c.wide[0] + rng() * (c.wide[1] - c.wide[0]), h: 26,
                  mover: rng() < c.movers, ph: rng() * 6.28 });
    if (rng() < 0.65) side = 1 - side;                 // usually switch sides
    y += c.gap + rng() * 60;
  }
  F.mode = "chimney";
  F.mini = { phase: "card", t: 0, tt: 0, h, c, bricks, x: 400, vx: 0, sy: 0,
             hits: 0, invuln: 0, ok: false, why: "" };
}

function brickRect(b, tt) {
  const off = b.mover ? Math.sin(tt * 1.6 + b.ph) * 20 : 0;
  return b.side === 0 ? { x0: SHAFT_L, x1: SHAFT_L + b.w + off }
                      : { x0: SHAFT_R - b.w - off, x1: SHAFT_R };
}

function updateChimney(dt) {
  const m = F.mini, c = m.c, h = m.h;
  m.tt += dt;
  if (m.phase === "card") return;                       // waiting for Space
  if (m.phase === "end") { m.t -= dt; if (m.t <= 0) finishChimney(); return; }

  let want = 0;
  if (keys.ArrowLeft || keys.KeyA) want -= 1;
  if (keys.ArrowRight || keys.KeyD) want += 1;
  m.vx += (want * 230 - m.vx) * Math.min(1, 8 * dt);
  m.x = clamp(m.x + m.vx * dt, SHAFT_L + 17, SHAFT_R - 17);
  m.sy += c.speed * (m.invuln > 0 ? 0.5 : 1) * dt;     // slows down a little after a bump
  if (m.invuln > 0) m.invuln -= dt;

  if (m.invuln <= 0) {
    for (const b of m.bricks) {
      if (Math.abs(b.y - m.sy) > b.h / 2 + 15) continue;
      const r = brickRect(b, m.tt);
      if (m.x + 15 > r.x0 && m.x - 15 < r.x1) {          // BUMP
        m.hits++; m.invuln = 1.0; m.vx = 0;
        m.x = clamp(b.side === 0 ? r.x1 + 18 : r.x0 - 18, SHAFT_L + 17, SHAFT_R - 17);
        addNoise(14, h.x, h.y, h);                       // each bump is noise in the house
        if (h.state === "woke") { m.ok = false; m.why = "The noise woke the family!"; m.phase = "end"; m.t = 1.6; }
        else if (m.hits >= c.hits) { m.ok = false; m.why = "Santa is stuck in the chimney!"; m.phase = "end"; m.t = 1.6; }
        break;
      }
    }
  }
  if (m.phase === "play" && m.sy >= c.depth) { m.ok = true; m.why = "Whoosh! Into the living room!"; m.phase = "end"; m.t = 1.2; }
}

function finishChimney() {
  const m = F.mini, h = m.h;
  F.mini = null; F.mode = "sky";
  if (m.ok) { F.chimClean = m.hits === 0; startRoom(h); return; }
  if (h.state === "wait") { h.state = "missed"; pop("Stuck! No present here.", h.x, h.y - 60, "#ffb347"); }
}

// ----- mini-game 2: sneak to the tree -----
// Room layouts (800 x 600 screen). "tall" furniture blocks the flashlight beams, so you can
// hide behind a couch. Each layout also gets a mirrored twin, so there are 4 rooms.
const ROOM_BASE = [
  { fire: { x: 110, y: 530 }, tree: { x: 650, y: 195 }, rug: { x: 250, y: 215, w: 290, h: 170 },
    furn: [ { x: 270, y: 360, w: 230, h: 64, tall: true,  kind: "couch" },
            { x: 520, y: 290, w: 110, h: 70, tall: false, kind: "table" },
            { x: 150, y: 215, w: 76,  h: 76, tall: true,  kind: "chair" } ],
    dad: { pts: [[330, 470], [650, 470]] }, kid: { x: 430, y: 190, face: 1.6 },
    dog: { pts: [[200, 430], [200, 320]] } },
  { fire: { x: 400, y: 530 }, tree: { x: 130, y: 190 }, rug: { x: 300, y: 250, w: 260, h: 160 },
    furn: [ { x: 470, y: 190, w: 230, h: 64, tall: true,  kind: "couch" },
            { x: 300, y: 330, w: 120, h: 70, tall: false, kind: "table" },
            { x: 590, y: 420, w: 150, h: 50, tall: true,  kind: "shelf" },
            { x: 190, y: 400, w: 76,  h: 76, tall: true,  kind: "chair" } ],
    dad: { pts: [[440, 262], [440, 480]] }, kid: { x: 650, y: 320, face: Math.PI },
    dog: { pts: [[110, 320], [250, 320]] } },
];
function mirrorRoom(r) {
  const mx = (p) => [800 - p[0], p[1]];
  return {
    fire: { x: 800 - r.fire.x, y: r.fire.y }, tree: { x: 800 - r.tree.x, y: r.tree.y },
    rug: { x: 800 - r.rug.x - r.rug.w, y: r.rug.y, w: r.rug.w, h: r.rug.h },
    furn: r.furn.map(f => Object.assign({}, f, { x: 800 - f.x - f.w })),
    dad: { pts: r.dad.pts.map(mx) },
    kid: { x: 800 - r.kid.x, y: r.kid.y, face: Math.PI - r.kid.face },
    dog: { pts: r.dog.pts.map(mx) },
  };
}
const ROOMS = [ROOM_BASE[0], mirrorRoom(ROOM_BASE[0]), ROOM_BASE[1], mirrorRoom(ROOM_BASE[1])];
const FLOOR = { x0: 52, x1: 748, y0: 112, y1: 558 };
const TREE_ZONE = 70;

function startRoom(h) {
  const R = L.town.mini.room;
  const lay = ROOMS[(L.houses.indexOf(h) + L.index) % ROOMS.length];
  const watchers = [];
  for (const kind of R.watchers) {
    if (kind === "dad") {
      const p = lay.dad.pts;
      watchers.push({ kind, x: p[0][0], y: p[0][1], pts: p, pi: 1, wait: 0, pause: 1.5, speed: R.dadSpeed,
                      range: R.range, half: R.half, ph: 0,
                      baseFace: Math.atan2(p[1][1] - p[0][1], p[1][0] - p[0][0]) });
    } else if (kind === "kid") {
      watchers.push({ kind, x: lay.kid.x, y: lay.kid.y, baseFace: lay.kid.face, sweep: 0.8, amp: 1.0, ph: 1.7,
                      range: R.range * 0.9, half: R.half + 0.1 });
    } else {
      const p = lay.dog.pts;
      watchers.push({ kind, x: p[0][0], y: p[0][1], pts: p, pi: 1, wait: 0, pause: 0.8, speed: 62,
                      range: 135, half: 0.75, ph: 3,
                      baseFace: Math.atan2(p[1][1] - p[0][1], p[1][0] - p[0][0]) });
    }
  }
  for (const w of watchers) w.face = w.baseFace;
  F.mode = "room";
  F.mini = { phase: "card", t: 0, tt: 0, h, R, lay, watchers,
             x: lay.fire.x, y: lay.fire.y - 38, left: R.time, susp: 0, moving: false, seen: false,
             place: 0, ghost: true, ok: false, why: "" };
}

function angDiff(a, b) {
  let d = (a - b) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return d;
}

function updateWatcher(w, dt, tt) {
  let target = w.baseFace;
  if (w.pts) {
    if (w.wait > 0) {                                    // stopped: look around
      w.wait -= dt;
      target = w.baseFace + Math.sin(tt * 1.3 + w.ph) * 0.9;
    } else {
      const p = w.pts[w.pi], dx = p[0] - w.x, dy = p[1] - w.y, d = Math.hypot(dx, dy);
      if (d < 3) {
        w.pi = (w.pi + 1) % w.pts.length; w.wait = w.pause;
        const q = w.pts[w.pi];
        w.baseFace = Math.atan2(q[1] - w.y, q[0] - w.x);
      } else {
        w.x += dx / d * w.speed * dt; w.y += dy / d * w.speed * dt;
        w.baseFace = Math.atan2(dy, dx); target = w.baseFace;
      }
    }
  } else {
    target = w.baseFace + Math.sin(tt * w.sweep + w.ph) * w.amp;   // sitting still, looking around
  }
  w.face += angDiff(target, w.face) * Math.min(1, 4 * dt);
}

function inRect(x, y, f) { return x >= f.x && x <= f.x + f.w && y >= f.y && y <= f.y + f.h; }
function lightBlocked(x1, y1, x2, y2, furn) {
  const n = Math.ceil(Math.hypot(x2 - x1, y2 - y1) / 8);
  for (let i = 1; i < n; i++) {
    const x = x1 + (x2 - x1) * i / n, y = y1 + (y2 - y1) * i / n;
    for (const f of furn) if (f.tall && inRect(x, y, f)) return true;
  }
  return false;
}
function canSee(w, x, y, furn) {
  const dx = x - w.x, dy = y - w.y;
  if (dx * dx + dy * dy > w.range * w.range) return false;
  if (Math.abs(angDiff(Math.atan2(dy, dx), w.face)) > w.half) return false;
  return !lightBlocked(w.x, w.y, x, y, furn);
}
function walkable(x, y, furn) {
  if (x < FLOOR.x0 || x > FLOOR.x1 || y < FLOOR.y0 || y > FLOOR.y1) return false;
  for (const f of furn) if (x > f.x - 12 && x < f.x + f.w + 12 && y > f.y - 12 && y < f.y + f.h + 12) return false;
  return true;
}

function updateRoom(dt) {
  const m = F.mini, R = m.R, lay = m.lay;
  m.tt += dt;
  if (m.phase === "card") return;                       // waiting for Space
  if (m.phase === "end") { m.t -= dt; if (m.t <= 0) finishRoom(); return; }

  // walk with the arrows (or WASD)
  let dx = 0, dy = 0;
  if (keys.ArrowLeft || keys.KeyA) dx -= 1;
  if (keys.ArrowRight || keys.KeyD) dx += 1;
  if (keys.ArrowUp || keys.KeyW) dy -= 1;
  if (keys.ArrowDown || keys.KeyS) dy += 1;
  m.moving = dx !== 0 || dy !== 0;
  if (m.moving) {
    const len = Math.hypot(dx, dy), sp = 130 * dt;
    if (walkable(m.x + dx / len * sp, m.y, lay.furn)) m.x += dx / len * sp;
    if (walkable(m.x, m.y + dy / len * sp, lay.furn)) m.y += dy / len * sp;
  }

  // the family
  for (const w of m.watchers) updateWatcher(w, dt, m.tt);
  m.seen = m.watchers.some(w => canSee(w, m.x, m.y, lay.furn));
  if (m.seen && m.moving) { m.susp += R.spot * dt; m.ghost = false; }
  else if (!m.seen) m.susp = Math.max(0, m.susp - 20 * dt);       // standing still in a beam is safe
  m.left -= dt;

  // placing the presents under the tree: stand close and HOLD Space
  const nearTree = Math.hypot(m.x - lay.tree.x, m.y - lay.tree.y) < TREE_ZONE;
  if (nearTree && keys.Space && !m.moving) m.place += dt / 1.3; else m.place = Math.max(0, m.place - dt);

  if (m.place >= 1) { m.ok = true; m.why = "Merry Christmas!"; m.phase = "end"; m.t = 1.6; }
  else if (m.susp >= 100) { m.ok = false; m.why = "Spotted! The family woke up!"; m.phase = "end"; m.t = 1.6; }
  else if (m.left <= 0) { m.ok = false; m.why = "Out of time! The family is waking up!"; m.phase = "end"; m.t = 1.6; }
}

function finishRoom() {
  const m = F.mini, h = m.h;
  F.mini = null; F.mode = "sky";
  if (!m.ok) { if (h.state === "wait") wakeUp(h); return; }
  h.state = "delivered";
  F.delivered++;
  const coins = 10 + (F.chimClean ? 3 : 0) + (m.ghost ? 5 : 0) + (h.sleep < 25 ? 5 : 0);
  G.coins += coins; F.earned += coins;
  pop("Present delivered!  +" + coins + " coins", h.x, h.y - 60, "#7dff9b");
  say("Present delivered! (" + F.delivered + " / " + L.town.houses + ")", "#7dff9b");
  save();
}

// ---------- 6. DRAWING ------------------------------------------------------
const canvas = document.getElementById("game");
canvas.width = W; canvas.height = H;
const ctx = canvas.getContext("2d");

function rrect(x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
function txt(s, x, y, size, color, align, bold) {
  ctx.font = (bold === false ? "" : "bold ") + size + "px system-ui, sans-serif";
  ctx.fillStyle = color || "#fff";
  ctx.textAlign = align || "left";
  ctx.textBaseline = "middle";
  ctx.fillText(s, x, y);
}
function bar(x, y, w, h, frac, color, back) {
  ctx.fillStyle = back || "rgba(0,0,0,0.35)";
  rrect(x, y, w, h, h / 2); ctx.fill();
  if (frac > 0) {
    ctx.fillStyle = color;
    rrect(x, y, Math.max(h, w * Math.min(1, frac)), h, h / 2); ctx.fill();
  }
}
function moodColor(m) { return m > 60 ? "#6fdc7a" : m > 25 ? "#ffd166" : "#ff6b6b"; }

function drawTree(o, cy) {
  const y = o.y - cy;
  if (y < -60 || y > H + 60) return;
  ctx.fillStyle = "rgba(0,0,20,0.35)";
  ctx.beginPath(); ctx.ellipse(o.x + o.h * 0.2, y + o.h * 0.2, o.r, o.r * 0.9, 0, 0, 7); ctx.fill();
  ctx.fillStyle = "#0f3a2a";
  ctx.beginPath(); ctx.arc(o.x, y, o.r, 0, 7); ctx.fill();
  ctx.fillStyle = "#1b5a3d";
  ctx.beginPath(); ctx.arc(o.x, y, o.r * 0.68, 0, 7); ctx.fill();
  ctx.fillStyle = "#cfe0ff";                         // snow on top
  ctx.beginPath(); ctx.arc(o.x - 3, y - 3, o.r * 0.28, 0, 7); ctx.fill();
  // a few tiny Christmas lights
  const cols = ["#ff5a5a", "#ffd35a", "#6ab8ff"];
  for (let i = 0; i < 3; i++) {
    ctx.fillStyle = cols[i];
    ctx.beginPath(); ctx.arc(o.x + Math.cos(i * 2.1 + 1) * o.r * 0.6, y + Math.sin(i * 2.1 + 1) * o.r * 0.6, 2.2, 0, 7); ctx.fill();
  }
}

function drawLamp(o, cy) {
  const y = o.y - cy;
  if (y < -60 || y > H + 60) return;
  glow(o.x, y, 36, "255,225,140", 0.35);
  ctx.fillStyle = "#3b4560";
  ctx.beginPath(); ctx.arc(o.x, y, o.r, 0, 7); ctx.fill();
  ctx.fillStyle = "#ffe9a8";
  ctx.beginPath(); ctx.arc(o.x, y, 3.5, 0, 7); ctx.fill();
}

// A soft round glow (used for lamps, windows, the sleigh lantern).
function glow(x, y, r, rgb, a) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, "rgba(" + rgb + "," + a + ")");
  g.addColorStop(1, "rgba(" + rgb + ",0)");
  ctx.fillStyle = g;
  ctx.fillRect(x - r, y - r, r * 2, r * 2);
}

function drawHouse(h, cy) {
  const y = h.y - cy, x0 = h.x - h.w / 2, y0 = y - h.h / 2;
  if (y < -100 || y > H + 100) return;
  const pulse = 0.5 + 0.5 * Math.sin(timeNow * 4);
  // warm window light spilling out around the house
  glow(h.x, y, h.w * 0.95, h.state === "woke" ? "255,90,90" : h.state === "delivered" ? "110,230,140" : "255,200,110",
       h.state === "wait" ? 0.22 : 0.35);
  ctx.fillStyle = "rgba(0,0,20,0.4)";
  rrect(x0 + 8, y0 + 8, h.w, h.h, 8); ctx.fill();
  ctx.fillStyle = "#2a2f4a";                       // walls peeking out
  rrect(x0 - 4, y0 - 4, h.w + 8, h.h + 8, 8); ctx.fill();
  ctx.fillStyle = h.state === "delivered" ? "#2f7a4a" : h.state === "woke" ? "#a8403d" : h.state === "missed" ? "#5a5f73" : h.color;
  rrect(x0, y0, h.w, h.h, 6); ctx.fill();
  ctx.strokeStyle = "rgba(255,255,255,0.18)"; ctx.lineWidth = 2;   // roof tile lines
  for (let k = 1; k < 5; k++) { ctx.beginPath(); ctx.moveTo(x0 + 4, y0 + k * h.h / 5); ctx.lineTo(x0 + h.w - 4, y0 + k * h.h / 5); ctx.stroke(); }
  ctx.fillStyle = "rgba(225,238,255,0.9)";         // snow on the roof
  rrect(x0 + 6, y0 + 6, h.w - 12, 14, 6); ctx.fill();
  ctx.fillStyle = "#4a3f45";                       // the chimney
  ctx.fillRect(x0 + h.w * 0.68, y0 + h.h * 0.35, 18, 18);
  ctx.fillStyle = "#15100f";
  ctx.fillRect(x0 + h.w * 0.68 + 4, y0 + h.h * 0.35 + 4, 10, 10);
  if (h.state === "wait") {                        // landing target
    ctx.strokeStyle = "rgba(255,215,90," + (0.6 + 0.4 * pulse) + ")"; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(h.x - h.w * 0.12, y + 8, 14 + pulse * 3, 0, 7); ctx.stroke();
    txt("★", h.x - h.w * 0.12, y + 9, 16, "#ffd35a", "center");
  } else if (h.state === "delivered") {
    txt("🎁", h.x, y + 6, 28, "#fff", "center");
  } else if (h.state === "missed") {
    txt("✖", h.x, y + 6, 28, "#ddd", "center");
  } else {
    txt("!", h.x, y + 6, 34, "#fff", "center");
  }
  // sleep meter above waiting houses
  if (h.state === "wait" && (h.sleep > 1 || Math.abs(F.y - h.y) < 350)) {
    txt("Zzz", x0 + 2, y0 - 16, 12, "#cfe0ff", "left");
    bar(x0 + 28, y0 - 21, h.w - 28, 9, h.sleep / 100, h.sleep < 50 ? "#6fdc7a" : h.sleep < 80 ? "#ffd166" : "#ff6b6b");
  }
}

function drawReindeer(cx, cy, s, i, wob) {
  const r = REINDEER[i];
  const grumpy = G.moods[i] < 25;
  ctx.save();
  ctx.translate(cx, cy + Math.sin(wob + i) * 1.5 * s);
  ctx.scale(s, s);
  ctx.fillStyle = r.color;                          // body
  ctx.beginPath(); ctx.ellipse(0, 6, 9, 14, 0, 0, 7); ctx.fill();
  ctx.beginPath(); ctx.arc(0, -10, 7, 0, 7); ctx.fill();      // head
  ctx.strokeStyle = "#d9c19a"; ctx.lineWidth = 2;              // antlers
  ctx.beginPath();
  ctx.moveTo(-4, -15); ctx.lineTo(-10, -24); ctx.moveTo(-8, -20); ctx.lineTo(-13, -19);
  ctx.moveTo(4, -15);  ctx.lineTo(10, -24);  ctx.moveTo(8, -20);  ctx.lineTo(13, -19);
  ctx.stroke();
  ctx.fillStyle = (i === 0 || grumpy) ? "#ff3b3b" : "#2b1a10";  // nose
  ctx.beginPath(); ctx.arc(0, -16, 2.6, 0, 7); ctx.fill();
  ctx.restore();
  if (grumpy) txt("💢", cx + 16 * s, cy - 18 * s, 14, "#fff", "center");
}

function drawSleigh(cx, cy, alt) {
  const s = 1 + alt / 250;
  const wob = timeNow * 9;
  glow(cx, cy - 20, 110 * s, "255,225,150", 0.28);        // the sleigh lantern lights up the snow
  // shadow on the ground (further away the higher we fly)
  ctx.fillStyle = "rgba(0,0,20," + (0.4 - alt / 500) + ")";
  ctx.beginPath(); ctx.ellipse(cx + alt * 0.28, cy + alt * 0.28, 22, 30, 0, 0, 7); ctx.fill();
  // reins
  ctx.strokeStyle = "#7a5a3a"; ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(cx - 6, cy - 20 * s); ctx.lineTo(cx - 14 * s, cy - 70 * s);
  ctx.moveTo(cx + 6, cy - 20 * s); ctx.lineTo(cx + 14 * s, cy - 70 * s);
  ctx.moveTo(cx - 14 * s, cy - 70 * s); ctx.lineTo(cx - 14 * s, cy - 110 * s);
  ctx.moveTo(cx + 14 * s, cy - 70 * s); ctx.lineTo(cx + 14 * s, cy - 110 * s);
  ctx.stroke();
  drawReindeer(cx - 14 * s, cy - 110 * s, s * 0.8, 0, wob);
  drawReindeer(cx + 14 * s, cy - 110 * s, s * 0.8, 1, wob);
  drawReindeer(cx - 14 * s, cy - 70 * s, s * 0.8, 2, wob);
  drawReindeer(cx + 14 * s, cy - 70 * s, s * 0.8, 3, wob);
  ctx.save();
  ctx.translate(cx, cy); ctx.scale(s, s);
  ctx.strokeStyle = "#d9b24a"; ctx.lineWidth = 3;               // runners
  ctx.beginPath(); ctx.moveTo(-14, -22); ctx.lineTo(-14, 26); ctx.moveTo(14, -22); ctx.lineTo(14, 26); ctx.stroke();
  ctx.fillStyle = "#c0392b";
  rrect(-17, -20, 34, 46, 10); ctx.fill();
  ctx.fillStyle = "#f4d03f";
  ctx.fillRect(-17, 4, 34, 3);
  ctx.fillStyle = "#7a1f1a";                                    // sack of presents
  ctx.beginPath(); ctx.arc(0, 16, 10, 0, 7); ctx.fill();
  ctx.fillStyle = "#c0392b";                                    // Santa from above
  ctx.beginPath(); ctx.arc(0, -4, 9, 0, 7); ctx.fill();
  ctx.fillStyle = "#fff";
  ctx.beginPath(); ctx.arc(0, -4, 4, 0, 7); ctx.fill();
  ctx.beginPath(); ctx.arc(0, -13, 3.5, 0, 7); ctx.fill();      // hat pom-pom
  ctx.restore();
}

// Background city blocks: made up from a hash of the grid cell, so they look the same
// every time. They are "far below" (they scroll a bit slower), so they never collide.
function cellRand(i, j, k) {
  let n = (i * 73856093) ^ (j * 19349663) ^ (k * 83492791);
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}
const CITY_PAR = 0.8, CELL_H = 130;
const SIDE_CELLS = [5, 115, 225, 495, 605, 715];
const SIDE_ROOFS = ["#26304f", "#2d3858", "#322b4c", "#24384a", "#33304d"];

function drawCity(cy) {
  const pc = cy * CITY_PAR;
  const j0 = Math.floor(pc / CELL_H) - 1, j1 = j0 + Math.ceil(H / CELL_H) + 2;
  for (let j = j0; j <= j1; j++) {
    for (let i = 0; i < SIDE_CELLS.length; i++) {
      if (cellRand(i, j, 1) < 0.25) continue;                 // an empty lot or park
      const w = 70 + cellRand(i, j, 2) * 20, h = 80 + cellRand(i, j, 3) * 30;
      const x = SIDE_CELLS[i] + 6, y = j * CELL_H + 8 - pc;
      ctx.fillStyle = "rgba(0,0,20,0.3)"; rrect(x + 5, y + 5, w, h, 5); ctx.fill();
      ctx.fillStyle = SIDE_ROOFS[Math.floor(cellRand(i, j, 4) * SIDE_ROOFS.length)];
      rrect(x, y, w, h, 5); ctx.fill();
      ctx.fillStyle = "rgba(210,225,255,0.55)"; rrect(x + 4, y + 4, w - 8, 8, 4); ctx.fill();   // snow
      for (let k = 0; k < 3; k++) {                           // lit rooftop windows & skylights
        if (cellRand(i, j, 10 + k) < 0.55) {
          ctx.fillStyle = "rgba(255,214,130,0.85)";
          ctx.fillRect(x + 10 + k * 22, y + 24 + cellRand(i, j, 20 + k) * 40, 9, 9);
        }
      }
    }
  }
}

let clouds = null;
function drawClouds() {
  if (!clouds) { clouds = []; for (let i = 0; i < 6; i++) clouds.push({ x: i * 150, y: i * 110, r: 70 + (i % 3) * 25 }); }
  for (const c of clouds) {
    const y = ((c.y + timeNow * 22) % (H + 240)) - 120;
    const x = (c.x + Math.sin(timeNow * 0.2 + c.r) * 40 + W) % W;
    ctx.fillStyle = "rgba(180,200,235,0.10)";
    for (let k = 0; k < 4; k++) { ctx.beginPath(); ctx.arc(x + k * 38 - 60, y + (k % 2) * 14, c.r * 0.5, 0, 7); ctx.fill(); }
  }
}

function drawWorld() {
  const cy = camY();
  // the dark night ground far below
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, "#0a1230"); g.addColorStop(1, "#16224a");
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  // cross streets every 420 units, and the big avenue down the middle
  const pc = cy * CITY_PAR;
  ctx.fillStyle = "#101a38";
  for (let j = Math.floor(pc / 390) - 1; j < Math.floor(pc / 390) + Math.ceil(H / 390) + 2; j++) {
    ctx.fillRect(0, j * 390 + 130 - pc, W, 28);
  }
  ctx.fillStyle = "#18244a"; ctx.fillRect(310, 0, 180, H);        // the avenue
  ctx.fillStyle = "rgba(255,240,190,0.35)";
  const off = ((cy % 60) + 60) % 60;
  for (let y = -60 + off; y < H; y += 60) ctx.fillRect(398, y, 4, 28);
  drawCity(cy);
  for (const h of L.houses) drawHouse(h, cy);
  for (const o of L.lamps) drawLamp(o, cy);
  for (const o of L.trees) drawTree(o, cy);
  // a line of street lights down both sides of the avenue
  for (let y = -(((cy % 120) + 120) % 120); y < H + 120; y += 120) {
    glow(318, y, 30, "255,225,150", 0.25); glow(482, y + 60, 30, "255,225,150", 0.25);
  }
}

function drawHUD() {
  const t = L.town;
  // top-left: sleigh health + carrots
  ctx.fillStyle = "rgba(10,20,50,0.7)"; rrect(8, 8, 220, 62, 10); ctx.fill();
  txt("SLEIGH", 18, 24, 12, "#bcd");
  bar(76, 18, 140, 12, G.health / 100, G.health > 50 ? "#6fdc7a" : G.health > 25 ? "#ffd166" : "#ff6b6b");
  txt("🥕 Carrots: " + G.carrots, 18, 52, 14, "#ffd9a0");
  // top-right: presents + wakes
  ctx.fillStyle = "rgba(10,20,50,0.7)"; rrect(W - 228, 8, 220, 62, 10); ctx.fill();
  txt("🎁 " + F.delivered + " / " + t.quota + " needed", W - 218, 24, 14, "#fff");
  txt("Wake-ups: " + F.wakes + " / " + t.maxWakes, W - 218, 50, 14, F.wakes ? "#ff9d9d" : "#cfe0ff");

  // right side: height + descent gauges (the two things you need for landing)
  ctx.fillStyle = "rgba(10,20,50,0.75)"; rrect(W - 118, 90, 110, 250, 10); ctx.fill();
  txt("HEIGHT", W - 63, 106, 11, "#bcd", "center");
  const aTop = 120, aH = 120, ax = W - 100;
  ctx.fillStyle = "rgba(0,0,0,0.4)"; ctx.fillRect(ax + 8, aTop, 14, aH);
  const af = Math.min(1, F.alt / MAX_ALT);
  ctx.fillStyle = "#ffffff"; ctx.fillRect(ax + 8, aTop + aH * (1 - af), 14, aH * af);
  const roofY = aTop + aH * (1 - ROOF_H / MAX_ALT);
  ctx.fillStyle = "#ffd35a"; ctx.fillRect(ax + 2, roofY, 26, 2);
  txt("roof", ax + 34, roofY, 11, "#ffd35a", "left");
  if (!F.landed) {
    const sc = touchdownScore();
    const label = sc <= t.soft ? "GENTLE" : sc <= t.bumpy ? "FAST" : "TOO FAST";
    const col = sc <= t.soft ? "#6fdc7a" : sc <= t.bumpy ? "#ffd166" : "#ff6b6b";
    txt("Landing speed", W - 63, 268, 11, "#bcd", "center");
    bar(W - 108, 280, 90, 12, sc / (t.bumpy * 1.2), col);
    txt(label, W - 63, 308, 16, col, "center");
    txt("tap ↓ to go gently", W - 63, 328, 10, "#9fb0d8", "center", false);
  } else {
    txt("Landed!", W - 63, 290, 16, "#6fdc7a", "center");
  }

  // bottom: the reindeer
  for (let i = 0; i < 4; i++) {
    const x = 8 + i * 168, y = 524, m = G.moods[i];
    ctx.fillStyle = "rgba(10,20,50,0.75)"; rrect(x, y, 160, 68, 10); ctx.fill();
    txt(String(i + 1), x + 12, y + 14, 14, "#ffd166", "center");
    txt(REINDEER[i].name, x + 26, y + 14, 14, "#fff");
    txt(REINDEER[i].job, x + 8, y + 34, 11, "#bcd");
    bar(x + 8, y + 48, 144, 10, m / 100, moodColor(m));
  }
}

function drawSky() {
  ctx.save();
  if (F.shake > 0) ctx.translate((Math.random() - 0.5) * 8, (Math.random() - 0.5) * 8);
  drawWorld();
  // blink while briefly invulnerable
  if (!(F.invuln > 0 && Math.floor(timeNow * 14) % 2)) drawSleigh(F.x, SLEIGH_SCREEN_Y, F.alt);
  // wind streaks
  if (L.town.wind && F.windPhase !== "calm") {
    ctx.strokeStyle = "rgba(255,255,255," + (F.windPhase === "gust" ? 0.8 : 0.4) + ")"; ctx.lineWidth = 2;
    for (let i = 0; i < 12; i++) {
      const y = (i * 53 + timeNow * 400) % H, x = ((i * 131 + timeNow * 600 * F.windDir) % W + W) % W;
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + 40 * F.windDir, y); ctx.stroke();
    }
  }
  drawClouds();
  // coaching hint when you are above a roof you can land on
  if (!F.landed) {
    for (const h of L.houses) {
      if (h.state === "wait" && inside(h, F.x, F.y) && F.alt > ROOF_H) {
        txt("Over the roof! TAP ↓ gently  (hold W to fly on)", F.x, SLEIGH_SCREEN_Y + 70, 16, "#ffe08a", "center");
      }
    }
    if (F.y < L.finishY + 260) txt("Almost to the end of town!", W / 2, 130, 18, "#bfe3ff", "center");
  }
  for (const f of floaters) {
    ctx.globalAlpha = Math.min(1, f.t);
    txt(f.text, f.x, f.y - camY() - (1.5 - f.t) * 40, 18, f.color, "center");
  }
  ctx.globalAlpha = 1;
  ctx.restore();
  drawHUD();
  if (banner) {
    ctx.globalAlpha = Math.min(1, banner.t);
    txt(banner.text, W / 2, 100, 22, banner.color, "center");
    ctx.globalAlpha = 1;
  }
  if (F.landed && F.landed.state === "wait") drawDeliveryPrompt();
  if (F.landed && F.landed.state !== "wait") txt("Press ↑ to take off", W / 2, 520 - 40, 18, "#fff", "center");
}

function drawFly() {
  if (F.mode === "chimney") drawChimney();
  else if (F.mode === "room") drawRoom();
  else drawSky();
  if (G.paused) {
    ctx.fillStyle = "rgba(0,0,30,0.6)"; ctx.fillRect(0, 0, W, H);
    txt("Paused", W / 2, H / 2 - 10, 40, "#fff", "center");
    txt("Press P to keep flying", W / 2, H / 2 + 30, 18, "#cfe0ff", "center");
  }
}

function drawDeliveryPrompt() {
  ctx.fillStyle = "rgba(10,20,50,0.85)"; rrect(170, 400, 460, 70, 12); ctx.fill();
  txt("Landed! Santa is going down the chimney...", W / 2, 435, 20, "#fff", "center");
  const a = clamp((0.5 - F.enterT) / 0.5, 0, 1);        // fade to black just before the scene changes
  if (a > 0) { ctx.fillStyle = "rgba(0,0,0," + a + ")"; ctx.fillRect(0, 0, W, H); }
}

// ----- drawing the two mini-games -----
function drawCard(title, lines) {
  ctx.fillStyle = "rgba(5,10,30,0.82)"; rrect(90, 130, 620, 330, 16); ctx.fill();
  txt(title, W / 2, 180, 38, "#ffd166", "center");
  for (let i = 0; i < lines.length; i++) txt(lines[i], W / 2, 245 + i * 34, 19, "#e8f0ff", "center", false);
  if (Math.floor(timeNow * 2) % 2) txt("Press SPACE to go!", W / 2, 425, 24, "#7dff9b", "center");
}

function drawSantaFront(x, y, blink) {
  if (blink && Math.floor(timeNow * 14) % 2) return;
  ctx.fillStyle = "#7a1f1a"; ctx.beginPath(); ctx.arc(x + 14, y + 8, 14, 0, 7); ctx.fill();   // sack on his back
  ctx.fillStyle = "#c0392b"; rrect(x - 17, y - 8, 34, 36, 10); ctx.fill();                      // coat
  ctx.fillStyle = "#fff"; ctx.fillRect(x - 17, y + 22, 34, 6);                                  // fur trim
  ctx.fillStyle = "#222"; ctx.fillRect(x - 17, y + 10, 34, 5);                                  // belt
  ctx.fillStyle = "#f4d03f"; ctx.fillRect(x - 4, y + 9, 8, 7);
  ctx.fillStyle = "#c0392b"; ctx.fillRect(x - 24, y - 4, 8, 20); ctx.fillRect(x + 16, y - 4, 8, 20);   // arms
  ctx.fillStyle = "#f2c9a0"; ctx.beginPath(); ctx.arc(x, y - 14, 10, 0, 7); ctx.fill();         // face
  ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.arc(x, y - 8, 8, 0, 3.14); ctx.fill();           // beard
  ctx.fillStyle = "#c0392b"; ctx.beginPath(); ctx.moveTo(x - 11, y - 18); ctx.lineTo(x, y - 36); ctx.lineTo(x + 11, y - 18); ctx.fill();   // hat
  ctx.fillStyle = "#fff"; ctx.fillRect(x - 11, y - 20, 22, 4);
  ctx.beginPath(); ctx.arc(x, y - 36, 4, 0, 7); ctx.fill();
}

function drawChimney() {
  const m = F.mini, c = m.c, oy = CHIM_SANTA_Y - m.sy;     // add oy to a "chimney y" to get a screen y
  // brick walls on both sides
  ctx.fillStyle = "#5a2e28"; ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = "rgba(0,0,0,0.28)"; ctx.lineWidth = 2;
  const rowH = 30, off0 = ((oy % rowH) + rowH) % rowH;
  for (let y = off0 - rowH; y < H; y += rowH) {
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke();
    const shift = (Math.round((y - oy) / rowH) & 1) ? 0 : 30;
    for (let x = -60 + shift; x < W; x += 60) { ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y + rowH); ctx.stroke(); }
  }
  // the dark, sooty shaft
  const sg = ctx.createLinearGradient(SHAFT_L, 0, SHAFT_R, 0);
  sg.addColorStop(0, "#241716"); sg.addColorStop(0.15, "#0f0a09"); sg.addColorStop(0.85, "#0f0a09"); sg.addColorStop(1, "#241716");
  ctx.fillStyle = sg; ctx.fillRect(SHAFT_L, 0, SHAFT_R - SHAFT_L, H);
  // the top: night sky and the snowy roof
  if (oy > 0) {
    ctx.fillStyle = "#0f1738"; ctx.fillRect(0, 0, W, oy);
    ctx.fillStyle = "#fff";
    for (let i = 0; i < 30; i++) ctx.fillRect((i * 97) % W, (i * 53) % Math.max(1, oy), 2, 2);
    ctx.fillStyle = "#dfeaff"; ctx.fillRect(0, oy - 6, W, 22);
    ctx.fillStyle = "#6b3a32"; ctx.fillRect(SHAFT_L - 14, oy - 16, SHAFT_R - SHAFT_L + 28, 16);
    ctx.fillStyle = "#0f0a09"; ctx.fillRect(SHAFT_L, oy - 12, SHAFT_R - SHAFT_L, 12);
  }
  // the fireplace at the bottom
  const by = c.depth + oy;
  if (by < H + 100) {
    glow(400, by, 260, "255,150,60", 0.75);
    ctx.fillStyle = "#3b2a22"; ctx.fillRect(0, by, W, H - by + 100);
    ctx.fillStyle = "#6b3a1a"; ctx.beginPath(); ctx.ellipse(380, by + 14, 46, 10, 0.15, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.ellipse(425, by + 20, 46, 10, -0.2, 0, 7); ctx.fill();
    ctx.fillStyle = "rgba(255,140,40,0.9)";
    for (let i = 0; i < 5; i++) {
      const fx = 360 + i * 20, fh = 20 + 12 * Math.sin(timeNow * 8 + i * 2);
      ctx.beginPath(); ctx.moveTo(fx - 9, by + 14); ctx.lineTo(fx, by - fh + 10); ctx.lineTo(fx + 9, by + 14); ctx.fill();
    }
  }
  // the bricks that stick out
  for (const b of m.bricks) {
    const y = b.y + oy;
    if (y < -40 || y > H + 40) continue;
    const r = brickRect(b, m.tt);
    ctx.fillStyle = "rgba(0,0,0,0.35)"; rrect(r.x0 + 3, y - b.h / 2 + 4, r.x1 - r.x0, b.h, 4); ctx.fill();
    ctx.fillStyle = "#b5573f"; rrect(r.x0, y - b.h / 2, r.x1 - r.x0, b.h, 4); ctx.fill();
    ctx.fillStyle = "rgba(255,255,255,0.18)"; ctx.fillRect(r.x0 + 4, y - b.h / 2 + 3, r.x1 - r.x0 - 8, 4);
  }
  drawSantaFront(m.x, CHIM_SANTA_Y, m.invuln > 0);
  // the info bar
  ctx.fillStyle = "rgba(10,20,50,0.75)"; rrect(8, 8, 250, 62, 10); ctx.fill();
  txt("Bumps", 20, 26, 14, "#bcd");
  for (let i = 0; i < c.hits; i++) txt(i < m.hits ? "●" : "○", 78 + i * 22, 26, 18, i < m.hits ? "#ff6b6b" : "#9fb0d8");
  txt("Noise in the house", 20, 52, 12, "#bcd");
  bar(150, 46, 100, 10, m.h.sleep / 100, m.h.sleep < 50 ? "#6fdc7a" : m.h.sleep < 80 ? "#ffd166" : "#ff6b6b");
  ctx.fillStyle = "rgba(10,20,50,0.75)"; rrect(W - 40, 80, 24, 300, 8); ctx.fill();           // how far down
  bar(W - 34, 88, 12, 284, clamp(m.sy / c.depth, 0, 1), "#7dff9b");
  txt("← → steer Santa. Don't touch the bricks!", W / 2, 560, 18, "#ffe08a", "center");
  if (m.phase === "card") drawCard("DOWN THE CHIMNEY!", [
    "Santa slides down the chimney all by himself.",
    "Steer him with  ← →  and dodge the bricks.",
    "Every bump makes noise in the house!",
    "Too many bumps and Santa gets stuck (no present here)."]);
  if (m.phase === "end") {
    ctx.fillStyle = "rgba(5,10,30,0.7)"; rrect(120, 240, 560, 90, 14); ctx.fill();
    txt(m.why, W / 2, 285, 28, m.ok ? "#7dff9b" : "#ff9d9d", "center");
  }
}

function drawPerson(w) {
  ctx.save(); ctx.translate(w.x, w.y); ctx.rotate(w.face);
  if (w.kind === "dog") {
    ctx.fillStyle = "#a9733f"; ctx.beginPath(); ctx.ellipse(0, 0, 16, 9, 0, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.arc(14, 0, 7, 0, 7); ctx.fill();
    ctx.fillStyle = "#6e4520"; ctx.beginPath(); ctx.arc(12, -6, 3, 0, 7); ctx.arc(12, 6, 3, 0, 7); ctx.fill();
  } else {
    const s = w.kind === "kid" ? 0.75 : 1;
    ctx.fillStyle = w.kind === "kid" ? "#e87ea0" : "#5b7fc7";
    ctx.beginPath(); ctx.ellipse(0, 0, 8 * s, 16 * s, 0, 0, 7); ctx.fill();              // shoulders
    ctx.fillStyle = "#f2c9a0"; ctx.beginPath(); ctx.arc(2 * s, 0, 8 * s, 0, 7); ctx.fill();  // head
    ctx.fillStyle = "#fff6a0"; ctx.beginPath(); ctx.arc(12 * s, 11 * s, 3, 0, 7); ctx.fill(); // flashlight
  }
  ctx.restore();
}

function drawRoom() {
  const m = F.mini, lay = m.lay;
  // wall and floor
  ctx.fillStyle = "#4a2a3a"; ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = "#6b4a32"; ctx.fillRect(FLOOR.x0 - 12, FLOOR.y0 - 12, FLOOR.x1 - FLOOR.x0 + 24, FLOOR.y1 - FLOOR.y0 + 24);
  ctx.strokeStyle = "rgba(0,0,0,0.18)"; ctx.lineWidth = 2;
  for (let x = FLOOR.x0 - 12; x < FLOOR.x1 + 12; x += 58) { ctx.beginPath(); ctx.moveTo(x, FLOOR.y0 - 12); ctx.lineTo(x, FLOOR.y1 + 12); ctx.stroke(); }
  ctx.fillStyle = "#8f2f3c"; rrect(lay.rug.x, lay.rug.y, lay.rug.w, lay.rug.h, 18); ctx.fill();      // the rug
  ctx.strokeStyle = "#e8c36a"; ctx.lineWidth = 3; rrect(lay.rug.x + 8, lay.rug.y + 8, lay.rug.w - 16, lay.rug.h - 16, 14); ctx.stroke();
  // fireplace (where Santa came in)
  glow(lay.fire.x, lay.fire.y, 120, "255,150,60", 0.55);
  ctx.fillStyle = "#7a4a3a"; rrect(lay.fire.x - 50, lay.fire.y - 18, 100, 62, 8); ctx.fill();
  ctx.fillStyle = "#1a0f0c"; rrect(lay.fire.x - 34, lay.fire.y - 8, 68, 46, 6); ctx.fill();
  ctx.fillStyle = "rgba(255,150,50,0.95)";
  for (let i = 0; i < 3; i++) { const fh = 14 + 6 * Math.sin(timeNow * 9 + i * 2); ctx.beginPath(); ctx.moveTo(lay.fire.x - 22 + i * 22 - 8, lay.fire.y + 36); ctx.lineTo(lay.fire.x - 22 + i * 22, lay.fire.y + 36 - fh - 8); ctx.lineTo(lay.fire.x - 22 + i * 22 + 8, lay.fire.y + 36); ctx.fill(); }
  // furniture
  for (const f of lay.furn) {
    ctx.fillStyle = "rgba(0,0,0,0.3)"; rrect(f.x + 5, f.y + 6, f.w, f.h, 10); ctx.fill();
    ctx.fillStyle = f.kind === "couch" ? "#3f6fb0" : f.kind === "chair" ? "#6a8f3c" : f.kind === "shelf" ? "#7a5a3a" : "#a9784a";
    rrect(f.x, f.y, f.w, f.h, 10); ctx.fill();
    ctx.fillStyle = "rgba(255,255,255,0.14)"; rrect(f.x + 6, f.y + 6, f.w - 12, f.h * 0.35, 8); ctx.fill();
    if (f.kind === "couch") { ctx.strokeStyle = "rgba(0,0,0,0.25)"; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(f.x + f.w / 2, f.y + 8); ctx.lineTo(f.x + f.w / 2, f.y + f.h - 4); ctx.stroke(); }
  }
  // the tree, from above, with presents around it and a glowing drop zone
  const T = lay.tree, pulse = 0.5 + 0.5 * Math.sin(m.tt * 4);
  ctx.strokeStyle = "rgba(255,215,90," + (0.4 + 0.4 * pulse) + ")"; ctx.lineWidth = 3; ctx.setLineDash([10, 8]);
  ctx.beginPath(); ctx.arc(T.x, T.y, TREE_ZONE, 0, 7); ctx.stroke(); ctx.setLineDash([]);
  ctx.fillStyle = "#0f3a2a"; ctx.beginPath(); ctx.arc(T.x, T.y, 38, 0, 7); ctx.fill();
  ctx.fillStyle = "#1b5a3d"; ctx.beginPath(); ctx.arc(T.x, T.y, 27, 0, 7); ctx.fill();
  ctx.fillStyle = "#2c7a50"; ctx.beginPath(); ctx.arc(T.x, T.y, 16, 0, 7); ctx.fill();
  ctx.fillStyle = "#ffd35a"; ctx.beginPath(); ctx.arc(T.x, T.y, 6, 0, 7); ctx.fill();
  const cols = ["#ff5a5a", "#ffd35a", "#6ab8ff", "#ff9bd0"];
  for (let i = 0; i < 8; i++) { ctx.fillStyle = cols[i % 4]; ctx.beginPath(); ctx.arc(T.x + Math.cos(i * 0.785 + m.tt * 0.5) * 30, T.y + Math.sin(i * 0.785 + m.tt * 0.5) * 30, 3, 0, 7); ctx.fill(); }
  const presents = Math.floor(m.place * 4);            // presents pop out as you hold Space
  for (let i = 0; i < presents; i++) {
    ctx.fillStyle = cols[i]; ctx.fillRect(T.x - 50 + i * 26, T.y + 42, 20, 16);
    ctx.fillStyle = "#fff"; ctx.fillRect(T.x - 42 + i * 26, T.y + 42, 4, 16);
  }
  // flashlight beams (they stop at tall furniture), then the people
  for (const w of m.watchers) {
    ctx.beginPath(); ctx.moveTo(w.x, w.y);
    const N = 22;
    for (let i = 0; i <= N; i++) {
      const a = w.face - w.half + (2 * w.half) * i / N;
      let d = 0;
      while (d < w.range) {
        const px = w.x + Math.cos(a) * (d + 8), py = w.y + Math.sin(a) * (d + 8);
        if (px < FLOOR.x0 || px > FLOOR.x1 || py < FLOOR.y0 || py > FLOOR.y1) break;
        if (lay.furn.some(f => f.tall && inRect(px, py, f))) break;
        d += 8;
      }
      ctx.lineTo(w.x + Math.cos(a) * d, w.y + Math.sin(a) * d);
    }
    ctx.closePath();
    ctx.fillStyle = "rgba(255,240,150,0.24)"; ctx.fill();
    ctx.strokeStyle = "rgba(255,240,150,0.5)"; ctx.lineWidth = 1.5; ctx.stroke();
  }
  for (const w of m.watchers) drawPerson(w);
  // Santa, seen from above
  ctx.fillStyle = "rgba(0,0,0,0.3)"; ctx.beginPath(); ctx.ellipse(m.x + 3, m.y + 5, 13, 10, 0, 0, 7); ctx.fill();
  ctx.fillStyle = "#7a1f1a"; ctx.beginPath(); ctx.arc(m.x - 8, m.y + 6, 9, 0, 7); ctx.fill();           // sack
  ctx.fillStyle = "#c0392b"; ctx.beginPath(); ctx.arc(m.x, m.y, 12, 0, 7); ctx.fill();
  ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.arc(m.x, m.y, 5, 0, 7); ctx.fill();
  if (m.seen && m.moving) { ctx.strokeStyle = "#ff4d4d"; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(m.x, m.y, 18, 0, 7); ctx.stroke(); }
  // hold-Space ring at the tree
  if (m.place > 0) { ctx.strokeStyle = "#7dff9b"; ctx.lineWidth = 5; ctx.beginPath(); ctx.arc(m.x, m.y, 22, -1.57, -1.57 + 6.28 * m.place); ctx.stroke(); }

  // top info bar
  ctx.fillStyle = "rgba(10,20,50,0.8)"; rrect(8, 8, W - 16, 64, 10); ctx.fill();
  txt("Spotted!", 24, 26, 14, "#bcd");
  bar(100, 20, 200, 12, m.susp / 100, m.susp < 50 ? "#ffd166" : "#ff6b6b");
  txt("Time", 24, 52, 14, "#bcd");
  bar(100, 46, 200, 12, m.left / m.R.time, m.left > 12 ? "#6fdc7a" : "#ff6b6b");
  let hint = "Sneak to the glowing tree.  Arrow keys walk.", hc = "#e8f0ff";
  if (m.seen && m.moving) { hint = "FREEZE! Let go of the arrow keys!"; hc = Math.floor(timeNow * 6) % 2 ? "#ff6b6b" : "#fff"; }
  else if (m.seen) { hint = "Good, hold still until the light moves on."; hc = "#7dff9b"; }
  else if (Math.hypot(m.x - lay.tree.x, m.y - lay.tree.y) < TREE_ZONE) { hint = "HOLD SPACE (and stand still) to place the presents!"; hc = "#ffe08a"; }
  txt(hint, 560, 40, 20, hc, "center");
  if (m.phase === "card") drawCard("SNEAK TO THE TREE!", [
    "Walk with the arrow keys to the glowing tree.",
    "When a flashlight beam is on you: FREEZE (let go of the keys).",
    "Hide behind the couch, chair and shelf. They block the light.",
    "At the tree, HOLD SPACE to place the presents."]);
  if (m.phase === "end") {
    ctx.fillStyle = "rgba(5,10,30,0.7)"; rrect(120, 250, 560, 90, 14); ctx.fill();
    txt(m.why, W / 2, 295, 28, m.ok ? "#7dff9b" : "#ff9d9d", "center");
  }
}

// ---------- 7. SCREENS ------------------------------------------------------
function backdrop() {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, "#0f1738"); g.addColorStop(1, "#2b3a75");
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = "#fff";
  for (let i = 0; i < 60; i++) {
    const x = (i * 137) % W, y = ((i * 71) + timeNow * (10 + (i % 5) * 6)) % H;
    ctx.fillRect(x, y, 2 + (i % 3), 2 + (i % 3));
  }
}

function drawTitle() {
  backdrop();
  txt("Santa's", W / 2, 120, 44, "#ffd166", "center");
  txt("Christmas Deliveries", W / 2, 175, 54, "#fff", "center");
  drawSleigh(W / 2, 380, 20 + Math.sin(timeNow * 2) * 15);
  txt("Fly the sleigh over sleeping towns. Land softly on rooftops, then slide down the chimney.", W / 2, 470, 18, "#cfe0ff", "center", false);
  txt("Sneak the presents under the tree. Look after the sleigh and the reindeer!", W / 2, 498, 18, "#cfe0ff", "center", false);
  if (Math.floor(timeNow * 2) % 2) txt("Press ENTER or SPACE to start", W / 2, 548, 24, "#ffd166", "center");
}

function shopRows() {
  const missing = 100 - G.health;
  const repairCost = Math.ceil(missing / 2);
  const rows = [
    { label: "Town:  ◀  " + TOWNS[G.town].name + "  ▶" +
        (G.stars[G.town] ? "   " + "★".repeat(G.stars[G.town]) : ""),
      note: "Left / Right to choose. Beat a town to unlock the next." },
    { label: "Repair the sleigh  (" + Math.round(G.health) + " / 100)",
      note: missing > 0 ? "Cost: " + repairCost + " coins to fix everything" : "Already perfect!" },
    { label: "Buy a carrot  (you have " + G.carrots + ")",
      note: "Cost: " + CARROT_COST + " coins. Carrots cheer up a cranky reindeer." },
  ];
  for (const u of UPGRADES) {
    const lv = G.up[u.key];
    rows.push({
      label: u.name + "  " + "●".repeat(lv) + "○".repeat(3 - lv),
      note: lv >= 3 ? "Fully upgraded! " + u.text : u.text + "  -  Cost: " + u.costs[lv] + " coins",
    });
  }
  rows.push({ label: "▶  START THE NIGHT", note: "Load up the presents and go!" });
  return rows;
}

function shopAction(dir) {
  const row = G.cursor;
  G.shopMsg = "";
  if (row === 0) {
    if (dir) G.town = Math.max(0, Math.min(G.unlocked - 1, G.town + dir));
    return;
  }
  if (dir) return;
  if (row === 1) {
    const cost = Math.ceil((100 - G.health) / 2);
    if (cost === 0) { G.shopMsg = "The sleigh is already in perfect shape."; return; }
    if (G.coins >= cost) { G.coins -= cost; G.health = 100; G.shopMsg = "All fixed up! Good as new."; }
    else {
      const hp = Math.floor(G.coins * 2);
      if (hp <= 0) { G.shopMsg = "Not enough coins to fix anything yet."; return; }
      G.health = Math.min(100, G.health + hp); G.coins = 0;
      G.shopMsg = "Spent every coin on a partial repair.";
    }
  } else if (row === 2) {
    if (G.carrots >= 9) { G.shopMsg = "The carrot bag is full."; return; }
    if (G.coins < CARROT_COST) { G.shopMsg = "Not enough coins for a carrot."; return; }
    G.coins -= CARROT_COST; G.carrots++; G.shopMsg = "Crunchy! One more carrot.";
  } else if (row >= 3 && row <= 5) {
    const u = UPGRADES[row - 3], lv = G.up[u.key];
    if (lv >= 3) { G.shopMsg = u.name + " is already at the top level."; return; }
    if (G.coins < u.costs[lv]) { G.shopMsg = "Not enough coins for " + u.name + "."; return; }
    G.coins -= u.costs[lv]; G.up[u.key]++; G.shopMsg = u.name + " upgraded!";
  } else if (row === 6) {
    G.state = "intro";
  }
  save();
}

function drawShop() {
  backdrop();
  txt("The Workshop", W / 2, 40, 36, "#ffd166", "center");
  txt("🪙 " + G.coins + " coins", W - 20, 40, 22, "#ffe08a", "right");
  const rows = shopRows();
  for (let i = 0; i < rows.length; i++) {
    const y = 80 + i * 46, sel = i === G.cursor;
    ctx.fillStyle = sel ? "rgba(255,209,102,0.25)" : "rgba(255,255,255,0.08)";
    rrect(40, y, 720, 40, 10); ctx.fill();
    if (sel) { ctx.strokeStyle = "#ffd166"; ctx.lineWidth = 2; rrect(40, y, 720, 40, 10); ctx.stroke(); }
    txt(rows[i].label, 58, y + 20, 19, sel ? "#fff" : "#cfe0ff");
  }
  const sel = rows[G.cursor];
  txt(sel.note, W / 2, 420, 16, "#bcd", "center", false);
  if (G.shopMsg) txt(G.shopMsg, W / 2, 448, 18, "#7dff9b", "center");
  // reindeer cards
  for (let i = 0; i < 4; i++) {
    const x = 20 + i * 192, y = 478;
    ctx.fillStyle = "rgba(255,255,255,0.1)"; rrect(x, y, 184, 108, 10); ctx.fill();
    txt(REINDEER[i].name, x + 10, y + 16, 16, "#fff");
    txt(REINDEER[i].job, x + 10, y + 36, 12, "#ffd166");
    txt(REINDEER[i].mood, x + 10, y + 56, 11, "#bcd", "left", false);
    txt("Mood", x + 10, y + 78, 11, "#bcd");
    bar(x + 48, y + 72, 126, 10, G.moods[i] / 100, moodColor(G.moods[i]));
  }
  txt("↑ ↓ choose  ·  Enter buy  ·  ← → change town  ·  SPACE = start the night!", W / 2, 586, 13, "#ffd166", "center", false);
}

function drawIntro() {
  backdrop();
  const t = TOWNS[G.town];
  txt("Town " + (G.town + 1), W / 2, 90, 24, "#bcd", "center");
  txt(t.name, W / 2, 140, 52, "#ffd166", "center");
  txt("Deliver at least " + t.quota + " of " + t.houses + " presents", W / 2, 200, 22, "#fff", "center");
  txt("Wake up " + t.maxWakes + " families and the night is over!", W / 2, 232, 18, "#ff9d9d", "center", false);
  for (let i = 0; i < t.isNew.length; i++) txt("•  " + t.isNew[i], 90, 300 + i * 38, 18, "#e8f0ff", "left", false);
  if (G.town === 0) {
    ctx.fillStyle = "rgba(255,255,255,0.08)"; rrect(80, 420, 640, 90, 12); ctx.fill();
    txt("← →  steer          ↑  fly higher          ↓  TAP to sink gently", W / 2, 445, 18, "#fff", "center");
    txt("The sleigh flies forward by itself and slows down over a roof.", W / 2, 475, 15, "#cfe0ff", "center", false);
    txt("Land on a roof: dodge bricks down the chimney, then sneak to the tree!   1-4 = carrot", W / 2, 497, 15, "#cfe0ff", "center", false);
  }
  if (Math.floor(timeNow * 2) % 2) txt("Press SPACE to take off", W / 2, 540, 24, "#ffd166", "center");
}

function drawResult() {
  backdrop();
  const r = G.result, t = TOWNS[r.town];
  txt(r.pass ? "Town saved for Christmas!" : "The night didn't go well...", W / 2, 90, 40, r.pass ? "#7dff9b" : "#ff9d9d", "center");
  txt(t.name, W / 2, 140, 26, "#ffd166", "center");
  if (r.reason) txt(r.reason, W / 2, 180, 20, "#ffb3b3", "center", false);
  if (r.pass) txt("★".repeat(r.stars) + "☆".repeat(3 - r.stars), W / 2, 230, 48, "#ffd35a", "center");
  txt("Presents delivered: " + r.delivered + " / " + r.total + "   (needed " + r.quota + ")", W / 2, 300, 22, "#fff", "center");
  txt("Families woken up: " + r.wakes, W / 2, 335, 22, r.wakes ? "#ff9d9d" : "#7dff9b", "center");
  txt("Coins earned tonight: " + r.earned, W / 2, 370, 22, "#ffe08a", "center");
  if (r.pass) {
    txt("★★★ needs every house, with nobody woken up.", W / 2, 410, 15, "#bcd", "center", false);
    if (r.town === TOWNS.length - 1) txt("You've finished every town so far. More are coming!", W / 2, 440, 18, "#ffd166", "center");
    else txt("The next town is unlocked!", W / 2, 440, 18, "#ffd166", "center");
  } else {
    txt("Visit the workshop, fix up the sleigh and try again.", W / 2, 420, 18, "#cfe0ff", "center", false);
  }
  if (Math.floor(timeNow * 2) % 2) txt("Press ENTER for the workshop", W / 2, 530, 24, "#ffd166", "center");
}

// ---------- 8. MAIN LOOP & INPUT -------------------------------------------
window.addEventListener("keydown", (e) => {
  keys[e.code] = true;
  if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space"].includes(e.code)) e.preventDefault();
  if (e.repeat) return;
  if (G.state === "title" && (e.code === "Enter" || e.code === "Space")) G.state = "shop";
  else if (G.state === "shop") {
    const rows = shopRows().length;
    if (e.code === "ArrowDown") G.cursor = (G.cursor + 1) % rows;
    else if (e.code === "ArrowUp") G.cursor = (G.cursor + rows - 1) % rows;
    else if (e.code === "ArrowLeft") shopAction(-1);
    else if (e.code === "ArrowRight") shopAction(1);
    else if (e.code === "Space") { G.shopMsg = ""; G.state = "intro"; }
    else if (e.code === "Enter") shopAction(0);
  } else if (G.state === "intro" && (e.code === "Space" || e.code === "Enter")) startNight();
  else if (G.state === "result" && (e.code === "Enter" || e.code === "Space")) { G.state = "shop"; G.cursor = 6; G.shopMsg = ""; }
  else if (G.state === "fly") {
    if (e.code === "KeyP") G.paused = !G.paused;
    else if (!G.paused) {
      if (e.code === "Space") { if (F.mode !== "sky" && F.mini.phase === "card") F.mini.phase = "play"; }
      else if (F.mode === "sky" && e.code >= "Digit1" && e.code <= "Digit4") feedReindeer(+e.code.slice(5) - 1);
    }
  }
});
window.addEventListener("keyup", (e) => { keys[e.code] = false; });
window.addEventListener("blur", () => { for (const k in keys) keys[k] = false; });

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now; timeNow = now / 1000;
  if (G.state === "fly" && !G.paused) {
    if (F.mode === "sky") updateFly(dt); else updateMini(dt);
    if (banner) { banner.t -= dt; if (banner.t <= 0) banner = null; }
    for (const f of floaters) f.t -= dt;
    floaters = floaters.filter(f => f.t > 0);
  }
  if (G.state === "title") drawTitle();
  else if (G.state === "shop") drawShop();
  else if (G.state === "intro") drawIntro();
  else if (G.state === "fly") drawFly();
  else if (G.state === "result") drawResult();
  // lets the touch controls know which screen we're on ("mini" = chimney or living room)
  document.body.dataset.state = G.state === "fly" && F.mode !== "sky" ? "mini" : G.state;
  requestAnimationFrame(frame);
}
load();
requestAnimationFrame(frame);
