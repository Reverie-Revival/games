// CHRISTMAS SEARCH AND RESCUE — Steps 1 to 4 (the whole game!)
// Santa's sleigh hit a bump, and his presents fell into the Peppermint Forest!
// Pick an elf (Ruby or Elfred) and jump from candy cane to candy cane to
// find the 16 lost presents. 8 keys are hidden in the forest: find 5 of them
// to unlock the GOLDEN PRESENT at the very end.
//
// Step 1: the two elves, running, the triple jump, candy canes,
//   presents, keys, the Golden Present, 5 lives, pause and Jingle Bells.
// Step 2: hover magic (hold Space for up to 5 seconds) and the up-arrow
//   boost. Both refill when you land. The gaps got wider to make up for it.
// Step 3: gingerbread house barricades you can't walk through (some have a
//   present trapped inside!) and the northern light blast (X) that knocks
//   them down. The blast needs 3 seconds to recharge.
// Step 4: grumpy snowmen and sneaky penguins. They can't hurt you, but they
//   try to PUSH you off the candy canes. More of them pop out of the
//   gingerbread houses. Blast them to send them flying!
// Step 5: a longer course (70 candy canes, 16 presents) and the ending:
//   Santa lands his sleigh, the presents pile into the back, your elf hops
//   in and they fly away past the moon. Then Santa says goodbye.
//
// How the code is organized:
//   1. Settings              7. Drawing the elves
//   2. Building the level    8. Drawing presents and keys
//   3. The player            9. The screens and the scoreboard
//   3b. Houses, blast and    10. The game loop
//       bad guys            11. Drawing houses, the blast and bad guys
//   4. Input
//   5. Music
//   6. Drawing the forest and candy canes
//  12. The ending: Santa and his sleigh

"use strict";

// ---------------------------------------------------------------------------
// 1. SETTINGS
// ---------------------------------------------------------------------------
// Change these numbers to make the game feel different. Try it!
const WIDTH = 800;
const HEIGHT = 600;

const GRAVITY = 1800;        // how fast you fall (bigger = heavier elf)
const RUN_SPEED = 270;       // how fast you run left and right
const JUMP_SPEED = 640;      // how hard your first jump pushes you up
const AIR_JUMP_SPEED = 580;  // how hard jumps 2 and 3 push you (in the air)
const MAX_JUMPS = 3;         // triple jump!
const MAX_FALL_SPEED = 900;
const START_LIVES = 5;       // fall off 5 times and the game is over
const PRESENTS_TO_FIND = 16;
const KEYS_NEEDED = 5;       // 8 keys are hidden, but you only need 5
const MUSIC_VOLUME = 0.05;   // quiet!
const HOVER_TIME = 5;        // seconds of hover magic you get each time you land
const HOVER_SPEED = 200;     // how fast you float left and right while hovering
const BOOST_SPEED = 720;     // how hard the up-arrow boost pushes you up
const BLAST_RECHARGE = 3;    // seconds before you can blast again
const BLAST_SPEED = 650;     // how fast the northern light flies
const BLAST_RANGE = 450;     // how far it goes before it fades
const HOUSE_W = 60;          // gingerbread house size
const HOUSE_H = 76;
const SPAWN_TIME = 4;        // seconds between bad guys popping out of a house
const MAX_BAD_GUYS = 16;     // never more than this many at once

// The two kinds of bad guys. `push` is how hard they shove you.
const BAD_GUYS = {
  penguin: { w: 26, h: 30, speed: 95, push: 420 },  // fast and sneaky
  snowman: { w: 32, h: 46, speed: 45, push: 560 },  // slow but strong
};

const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");
canvas.width = WIDTH;
canvas.height = HEIGHT;

// The two elves you can pick. Each one is just a list of colors that the
// drawing code in section 7 uses.
const ELVES = {
  ruby: {
    name: "Ruby",
    outfit: "#d62839",   // red top and skirt
    hat: "#2e9e5b",
    legs: "#2e9e5b",
    shoes: "#1f6e3f",
    hair: "#a0461f",
    pom: "#ffd166",      // a little gold bell on her hat
  },
  elfred: {
    name: "Elfred",
    outfit: "#2e9e5b",   // green button-down shirt
    hat: "#d62839",
    legs: "#7a4b2a",     // brown pants
    shoes: "#5a3418",
    hair: "#6b3e1f",
    pom: "#ffffff",
  },
};
const ELF_ORDER = ["ruby", "elfred"];

// ---------------------------------------------------------------------------
// 2. BUILDING THE LEVEL
// ---------------------------------------------------------------------------
// The forest is made by a "random" number maker that always starts from the
// same seed number, so the level is the same every time you play. Change
// LEVEL_SEED to get a whole new forest!
const LEVEL_SEED = 1225;
const CANE_COUNT = 70;      // the course got longer after the first playtest

// Which candy canes the presents and keys go on (counting from 0).
const PRESENT_CANES = [3, 7, 11, 15, 19, 23, 27, 31, 36, 41, 46, 50, 54, 58, 62, 66];
// "high" keys float way up (you need your triple jump).
// "low" keys hide down in a gap between two canes. Careful!
const KEY_SPOTS = [
  { cane: 5, kind: "high" },
  { cane: 13, kind: "low" },
  { cane: 21, kind: "high" },
  { cane: 29, kind: "high" },
  { cane: 37, kind: "low" },
  { cane: 45, kind: "high" },
  { cane: 53, kind: "high" },
  { cane: 61, kind: "low" },
];
const PRESENT_COLORS = ["#e63946", "#2a9d8f", "#8e5bd6", "#3a86ff", "#f4a261"];

function makeRandom(seed) {
  // A tiny random number maker (called "mulberry32"). Same seed = same numbers.
  return function () {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function clamp(value, low, high) {
  return Math.max(low, Math.min(high, value));
}

function buildLevel() {
  const rand = makeRandom(LEVEL_SEED);

  // Candy canes. Each one is { x, y, w }: where its left end is, how high its
  // top is, and how wide it is. The first one is extra wide so you can start.
  const canes = [{ x: 40, y: 440, w: 340, hookLeft: true }];
  let x = 380;
  let y = 440;
  for (let i = 1; i <= CANE_COUNT; i++) {
    const hard = i / CANE_COUNT;                       // 0 at the start, 1 at the end
    // Step 2 made these harder, because hover magic makes gaps easier to cross.
    const gap = 110 + rand() * (110 + hard * 160);     // gaps get wider...
    const w = Math.max(70, 200 - hard * 110 - rand() * 60); // ...and canes get shorter
    let newY = y + (rand() - 0.5) * 240;
    newY = clamp(newY, y - 120, y + 150);  // never more than 120 higher than the last one
    newY = clamp(newY, 250, 500);          // stay on the screen
    x += gap;
    canes.push({ x: Math.round(x), y: Math.round(newY), w: Math.round(w), hookLeft: rand() < 0.5 });
    x += w;
    y = newY;
  }
  // The last, big candy cane holds the Golden Present.
  x += 150;
  const lastCane = { x: Math.round(x), y: 400, w: 380, hookLeft: false };
  canes.push(lastCane);

  // Presents. Every third one floats high, so you'll need to jump for it.
  const presents = PRESENT_CANES.map((caneIndex, n) => {
    const cane = canes[caneIndex];
    const high = n % 3 === 2;
    return {
      x: cane.x + cane.w / 2,
      y: cane.y - (high ? 150 : 22),
      color: PRESENT_COLORS[n % PRESENT_COLORS.length],
      found: false,
    };
  });

  // Keys.
  const keys = KEY_SPOTS.map((spot, n) => {
    const cane = canes[spot.cane];
    const next = canes[spot.cane + 1];
    if (spot.kind === "high") {
      return { x: cane.x + cane.w * 0.7, y: Math.max(60, cane.y - 250), found: false, spin: n };
    }
    // Low: in the middle of the gap, a little below both canes.
    return {
      x: (cane.x + cane.w + next.x) / 2,
      y: Math.max(cane.y, next.y) + 20,
      found: false,
      spin: n,
    };
  });

  const golden = { x: lastCane.x + lastCane.w / 2 + 60, y: lastCane.y - 30, taken: false };

  // Gingerbread houses (Step 3). They sit at the right end of wide-enough
  // candy canes. If a present was sitting on that cane, it gets trapped
  // inside the house until you blast it down.
  const houses = [];
  for (let i = 3; i < canes.length - 1; i += 3) {
    const cane = canes[i];
    if (cane.w < 95) continue; // too narrow for a house
    if (i === 3 && cane.w < 160) continue; // keep the first one easy to reach
    const house = {
      x: cane.x + cane.w - HOUSE_W - 8,
      y: cane.y - HOUSE_H,
      w: HOUSE_W,
      h: HOUSE_H,
      cane,
      down: false,
      spawnTimer: 1 + (i % 3),
    };
    cane.house = house;
    houses.push(house);
  }
  for (const present of presents) {
    for (const house of houses) {
      const sameCane = Math.abs(present.y - (house.cane.y - 22)) < 1 &&
        present.x > house.cane.x && present.x < house.cane.x + house.cane.w;
      if (sameCane) {
        present.house = house;          // trapped!
        present.x = house.x + house.w / 2;
        present.y = house.y + house.h - 20;
      }
    }
  }

  // Where the bad guys start (Step 4): one on every other candy cane after
  // the first few, as long as there's room for them to walk.
  const badGuyStarts = [];
  for (let i = 3; i < canes.length - 1; i += 2) {
    const cane = canes[i];
    const room = (cane.house ? cane.house.x : cane.x + cane.w) - cane.x;
    if (room < 70) continue;
    badGuyStarts.push({ cane, kind: rand() < 0.5 ? "penguin" : "snowman" });
  }

  return { canes, presents, keys, golden, houses, badGuyStarts, width: lastCane.x + lastCane.w + 80 };
}

// ---------------------------------------------------------------------------
// 3. THE PLAYER
// ---------------------------------------------------------------------------
// `game` holds everything about the game you're playing right now.
const game = {
  state: "select",     // "select" (pick your elf), "play", "over" or "win"
  choice: "ruby",      // which elf is picked
  paused: false,
  level: null,
  lives: START_LIVES,
  presentsFound: 0,
  keysFound: 0,
  time: 0,             // seconds since the page opened (for wiggles and sparkles)
  camX: 0,             // how far right the camera has scrolled
  particles: [],       // sparkles
  toasts: [],          // messages that pop up at the top of the screen
  lockedTimer: 0,      // so the "it's locked" message doesn't repeat every frame
  badGuys: [],         // snowmen and penguins (Step 4)
  blasts: [],          // northern light blasts flying through the air (Step 3)
  blastCooldown: 0,    // seconds until you can blast again
};

// The player is a box. x and y are its top-left corner. The elf is drawn
// standing on the bottom of the box.
const player = {
  x: 0, y: 0, w: 26, h: 44,
  vx: 0, vy: 0,        // speed: how far it moves each second
  facing: 1,           // 1 = looking right, -1 = looking left
  onGround: false,
  jumps: 0,            // jumps used since you last stood on a candy cane
  coyote: 0,           // a tiny moment after running off a cane when you can still jump
  lastCane: null,      // where you come back after a fall
  blink: 0,            // blinks after you come back
  runPhase: 0,         // for swinging legs
  hoverLeft: HOVER_TIME, // seconds of hover magic left
  hovering: false,
  boostReady: true,    // the up-arrow boost, once per landing
  knock: 0,            // seconds left of being shoved by a bad guy
  knockVx: 0,          // how fast the shove is pushing you sideways
};

function startGame() {
  game.level = buildLevel();
  game.state = "play";
  game.paused = false;
  game.lives = START_LIVES;
  game.presentsFound = 0;
  game.keysFound = 0;
  game.particles = [];
  game.toasts = [];
  game.camX = 0;
  game.blasts = [];
  game.blastCooldown = 0;
  game.badGuys = game.level.badGuyStarts.map((start) =>
    makeBadGuy(start.kind, start.cane, start.cane.x + 10, 1));
  player.facing = 1;
  respawn(game.level.canes[0]);
  player.x = 80;               // start near the left end of the first cane
  player.blink = 0;
  toast("Find Santa's " + PRESENTS_TO_FIND + " lost presents!");
  toast("Psst... keys hide up high AND down low!");
}

// Put the elf back on a candy cane (at the start, or after a fall).
function respawn(cane) {
  player.x = cane.x + cane.w / 2 - player.w / 2;
  player.y = cane.y - player.h;
  if (cane.house && !cane.house.down) {
    // A gingerbread house is in the way, so come back on its roof.
    player.x = cane.house.x + cane.house.w / 2 - player.w / 2;
    player.y = cane.house.y - player.h;
  }
  player.knock = 0;
  player.vx = 0;
  player.vy = 0;
  player.onGround = true;
  player.jumps = 0;
  player.coyote = 0;
  player.lastCane = cane;
  player.blink = 1.2;
  refillMagic();
}

// Landing on a candy cane gives you back your hover magic and your boost.
function refillMagic() {
  player.hoverLeft = HOVER_TIME;
  player.hovering = false;
  player.boostReady = true;
}

// The up-arrow boost: one big push straight up. You get one per landing.
function boost() {
  const p = player;
  if (!p.boostReady) return;
  p.boostReady = false;
  p.vy = -BOOST_SPEED;
  p.onGround = false;
  p.coyote = 0;
  if (p.jumps === 0) p.jumps = 1; // boosting off a cane uses up your first jump
  sparkleBurst(p.x + p.w / 2, p.y + p.h, 24);
}

function jump() {
  const p = player;
  if (p.onGround || p.coyote > 0) {
    p.vy = -JUMP_SPEED;
    p.jumps = 1;
    p.onGround = false;
    p.coyote = 0;
  } else if (p.jumps < MAX_JUMPS) {
    // Jumps 2 and 3 happen in the air, with a puff of Christmas magic.
    p.vy = -AIR_JUMP_SPEED;
    p.jumps++;
    sparkleBurst(p.x + p.w / 2, p.y + p.h, 14);
  }
}

// Move a number toward a target number, but only by `step` at a time.
function approach(value, target, step) {
  if (value < target) return Math.min(value + step, target);
  return Math.max(value - step, target);
}

function updatePlayer(dt) {
  const p = player;
  const level = game.level;

  // Running. You speed up quickly on a cane and a bit slower in the air.
  let dir = 0;
  if (input.left) dir -= 1;
  if (input.right) dir += 1;
  if (dir !== 0) p.facing = dir;
  const speed = p.hovering ? HOVER_SPEED : RUN_SPEED;
  if (p.knock > 0) {
    // A bad guy shoved you! For a moment the arrow keys can't stop the push.
    p.knock -= dt;
    p.vx = p.knockVx;
  } else {
    p.vx = approach(p.vx, dir * speed, (p.onGround ? 2600 : 1700) * dt);
  }
  p.runPhase += Math.abs(p.vx) * dt * 0.06;

  // HOVER MAGIC. If you're holding Space in the air, and you've stopped going
  // up (you're at the top of a jump, or falling), you float! You can't go up
  // or down, only left and right, until you let go or the magic runs out.
  p.hovering = input.jump && !p.onGround && p.vy >= 0 && p.hoverLeft > 0;
  if (p.hovering) {
    p.hoverLeft = Math.max(0, p.hoverLeft - dt);
    p.vy = 0;
    magicTrail(p.x + p.w / 2, p.y + p.h);
  } else {
    // Gravity pulls you down a little more every moment.
    p.vy = Math.min(p.vy + GRAVITY * dt, MAX_FALL_SPEED);
  }

  // Move sideways, but not past the edges of the forest.
  p.x = clamp(p.x + p.vx * dt, 0, level.width - p.w);

  // Gingerbread houses are solid walls: if we walked into one, step back out.
  for (const house of level.houses) {
    if (house.down) continue;
    const overlaps = p.x + p.w > house.x && p.x < house.x + house.w &&
                     p.y + p.h > house.y + 2 && p.y < house.y + house.h;
    if (overlaps) {
      if (p.x + p.w / 2 < house.x + house.w / 2) p.x = house.x - p.w;
      else p.x = house.x + house.w;
      p.vx = 0;
    }
  }

  // Move up or down, then check if we landed on a candy cane.
  // Candy canes are "one-way": you can jump up through them from below
  // and land on top of them.
  const oldBottom = p.y + p.h;
  p.y += p.vy * dt;
  const wasOnGround = p.onGround;
  p.onGround = false;
  if (p.vy >= 0) {
    // You can stand on a gingerbread house roof, too.
    for (const house of level.houses) {
      if (house.down) continue;
      const overlapsSideways = p.x + p.w > house.x + 4 && p.x < house.x + house.w - 4;
      const crossedTop = oldBottom <= house.y + 1 && p.y + p.h >= house.y;
      if (overlapsSideways && crossedTop) {
        p.y = house.y - p.h;
        p.vy = 0;
        p.onGround = true;
        p.jumps = 0;
        p.lastCane = house.cane;
        refillMagic();
        break;
      }
    }
  }
  if (p.vy >= 0 && !p.onGround) {
    for (const cane of level.canes) {
      const overlapsSideways = p.x + p.w > cane.x + 4 && p.x < cane.x + cane.w - 4;
      const crossedTop = oldBottom <= cane.y + 1 && p.y + p.h >= cane.y;
      if (overlapsSideways && crossedTop) {
        p.y = cane.y - p.h;
        p.vy = 0;
        p.onGround = true;
        p.jumps = 0;
        p.lastCane = cane;
        refillMagic();
        break;
      }
    }
  }

  // Ran off the end of a cane without jumping? You get a split second to
  // still jump (game makers call this "coyote time"), and it counts as jump 1.
  if (wasOnGround && !p.onGround && p.jumps === 0) {
    p.coyote = 0.1;
    p.jumps = 1;
  }
  p.coyote = Math.max(0, p.coyote - dt);
  p.blink = Math.max(0, p.blink - dt);

  // Fell into the snowy fog at the bottom!
  if (p.y > HEIGHT + 60) loseLife();
}

function loseLife() {
  game.lives--;
  if (game.lives <= 0) {
    game.state = "over";
    return;
  }
  respawn(player.lastCane);
  toast(game.lives === 1 ? "Whoops! Last life, be careful!" : "Whoops! " + game.lives + " lives left");
}

// Do two boxes touch? Items are circles, but a box check is close enough.
function touches(item, radius) {
  const p = player;
  return item.x + radius > p.x && item.x - radius < p.x + p.w &&
         item.y + radius > p.y && item.y - radius < p.y + p.h;
}

function checkPickups(dt) {
  const level = game.level;

  for (const present of level.presents) {
    const trapped = present.house && !present.house.down;
    if (!present.found && !trapped && touches(present, 14)) {
      present.found = true;
      game.presentsFound++;
      sparkleBurst(present.x, present.y, 20);
      if (game.presentsFound === PRESENTS_TO_FIND) {
        toast(level.golden.taken ? "" : "All " + PRESENTS_TO_FIND + " presents! Now the Golden Present!");
      } else {
        toast("Present found! " + game.presentsFound + " of " + PRESENTS_TO_FIND);
      }
      checkWin();
    }
  }

  for (const key of level.keys) {
    if (!key.found && touches(key, 12)) {
      key.found = true;
      game.keysFound++;
      sparkleBurst(key.x, key.y, 20);
      if (game.keysFound === KEYS_NEEDED) toast("5 keys! The Golden Present is unlocked!");
      else if (game.keysFound < KEYS_NEEDED) toast("Key found! " + game.keysFound + " of " + KEYS_NEEDED);
      else toast("A bonus key! You only needed 5.");
    }
  }

  const golden = level.golden;
  game.lockedTimer = Math.max(0, game.lockedTimer - dt);
  if (!golden.taken && touches(golden, 24)) {
    if (game.keysFound >= KEYS_NEEDED) {
      golden.taken = true;
      sparkleBurst(golden.x, golden.y, 40);
      if (game.presentsFound < PRESENTS_TO_FIND) {
        toast("GOLDEN PRESENT! Now find the rest of the " + PRESENTS_TO_FIND + " presents.");
      }
      checkWin();
    } else if (game.lockedTimer === 0) {
      toast("Locked! You need 5 keys. You have " + game.keysFound + ".");
      game.lockedTimer = 3;
    }
  }
}

function checkWin() {
  if (game.presentsFound >= PRESENTS_TO_FIND && game.level.golden.taken) {
    game.state = "win";
    game.winTime = game.time;
    game.particles = [];
    game.toasts = [];
  }
}

// ---------------------------------------------------------------------------
// 3b. HOUSES, THE BLAST AND THE BAD GUYS (Steps 3 and 4)
// ---------------------------------------------------------------------------
function makeBadGuy(kind, cane, x, dir) {
  const type = BAD_GUYS[kind];
  return {
    kind, cane, x, dir,
    y: cane.y - type.h,
    w: type.w,
    h: type.h,
    speed: type.speed * (0.85 + Math.random() * 0.3), // each one a bit different
    push: type.push,
    flying: false,     // true after a blast sends it flying
    vx: 0, vy: 0, spin: 0,
    wobble: Math.random() * 6,
    home: null,        // the house it came out of, if any
  };
}

// How far right a bad guy can walk on its cane. A house gets in the way.
function walkLimit(cane) {
  return cane.house && !cane.house.down ? cane.house.x : cane.x + cane.w;
}

// X fires a wave of northern lights the way you're facing.
function fireBlast() {
  if (game.blastCooldown > 0) return; // still recharging
  game.blastCooldown = BLAST_RECHARGE;
  const p = player;
  game.blasts.push({ x: p.x + p.w / 2 + p.facing * 10, y: p.y + p.h / 2, dir: p.facing, traveled: 0 });
}

// Do two boxes overlap? (left, top, right, bottom of box A, then box B)
function boxesTouch(l1, t1, r1, b1, l2, t2, r2, b2) {
  return r1 > l2 && l1 < r2 && b1 > t2 && t1 < b2;
}

function updateBlasts(dt) {
  game.blastCooldown = Math.max(0, game.blastCooldown - dt);
  for (const b of game.blasts) {
    const move = BLAST_SPEED * dt;
    b.x += b.dir * move;
    b.traveled += move;
    // The blast is a tall band of light, 40 wide and 90 tall. It goes right
    // through things, so one blast can smash a house AND a snowman.
    const l = b.x - 20, r = b.x + 20, t = b.y - 45, bot = b.y + 45;

    for (const house of game.level.houses) {
      if (!house.down && boxesTouch(l, t, r, bot, house.x, house.y, house.x + house.w, house.y + house.h)) {
        house.down = true;
        crumbleBurst(house);
        const freed = game.level.presents.some((pr) => pr.house === house && !pr.found);
        toast(freed ? "House smashed! A present was trapped inside!" : "Gingerbread house smashed!");
      }
    }
    for (const guy of game.badGuys) {
      if (!guy.flying && boxesTouch(l, t, r, bot, guy.x, guy.y, guy.x + guy.w, guy.y + guy.h)) {
        guy.flying = true;          // WHOOSH! Off it goes.
        guy.vx = b.dir * 380;
        guy.vy = -480;
        sparkleBurst(guy.x + guy.w / 2, guy.y + guy.h / 2, 10);
      }
    }
  }
  game.blasts = game.blasts.filter((b) => b.traveled < BLAST_RANGE);
}

// Gingerbread crumbs and candy bits fly everywhere.
function crumbleBurst(house) {
  const colors = ["#b5651d", "#8a4a14", "#ffffff", "#ff4d6d", "#4ade80"];
  for (let i = 0; i < 30; i++) {
    game.particles.push({
      x: house.x + Math.random() * house.w,
      y: house.y + Math.random() * house.h,
      vx: (Math.random() - 0.5) * 300,
      vy: -100 - Math.random() * 250,
      life: 0.8 + Math.random() * 0.5,
      color: colors[i % colors.length],
    });
  }
}

// Houses near you keep sending out bad guys until you knock them down.
function updateHouses(dt) {
  for (const house of game.level.houses) {
    if (house.down) continue;
    if (Math.abs(house.x - player.x) > 700) continue; // only houses near you
    house.spawnTimer -= dt;
    if (house.spawnTimer > 0) continue;
    house.spawnTimer = SPAWN_TIME;
    const kind = Math.random() < 0.5 ? "penguin" : "snowman";
    const room = house.x - house.cane.x;
    const fromHere = game.badGuys.filter((g) => g.home === house && !g.flying).length;
    if (fromHere < 2 && game.badGuys.length < MAX_BAD_GUYS && room >= BAD_GUYS[kind].w) {
      const guy = makeBadGuy(kind, house.cane, house.x - BAD_GUYS[kind].w, -1);
      guy.home = house;
      game.badGuys.push(guy);
    }
  }
}

function updateBadGuys(dt) {
  const p = player;
  for (const g of game.badGuys) {
    if (g.flying) {
      // Flying away after a blast, spinning, until it falls off the screen.
      g.x += g.vx * dt;
      g.vy += GRAVITY * dt;
      g.y += g.vy * dt;
      g.spin += dt * 10 * Math.sign(g.vx);
      continue;
    }
    if (Math.abs(g.x - p.x) > 1100) continue; // too far away to bother moving

    // Walk back and forth, turning around at the ends of the candy cane.
    g.wobble += dt * 8;
    g.x += g.dir * g.speed * dt;
    const minX = g.cane.x;
    const maxX = walkLimit(g.cane) - g.w;
    if (g.x < minX) { g.x = minX; g.dir = 1; }
    if (g.x > maxX) { g.x = maxX; g.dir = -1; }

    // Sneaky: if you're standing on their candy cane, they come after you.
    const onTheirCane = p.onGround && Math.abs(p.y + p.h - g.cane.y) < 2 &&
                        p.x + p.w > g.cane.x && p.x < g.cane.x + g.cane.w;
    if (onTheirCane) g.dir = p.x + p.w / 2 < g.x + g.w / 2 ? -1 : 1;

    // PUSH! They can't hurt you, but they can shove you off the cane.
    const touching = boxesTouch(p.x, p.y, p.x + p.w, p.y + p.h, g.x, g.y + 4, g.x + g.w, g.y + g.h);
    if (touching && p.knock <= 0 && p.blink <= 0) {
      const away = p.x + p.w / 2 < g.x + g.w / 2 ? -1 : 1;
      p.knock = 0.3;
      p.knockVx = away * g.push;
      p.vy = Math.min(p.vy, -260);  // a little hop as you get shoved
      p.onGround = false;
      p.jumps = Math.max(p.jumps, 1);
      g.dir = -away;                 // they bounce back a bit too
      g.x -= away * 6;
    }
  }
  game.badGuys = game.badGuys.filter((g) => !(g.flying && g.y > HEIGHT + 100));
}

// The camera follows the elf, smoothly, keeping it a bit left of center.
function updateCamera(dt) {
  const target = clamp(player.x - WIDTH * 0.4, 0, game.level.width - WIDTH);
  game.camX += (target - game.camX) * Math.min(1, dt * 6);
}

// Sparkles: little red, green and purple dots of Christmas magic.
const MAGIC_COLORS = ["#ff4d6d", "#4ade80", "#b77cff", "#ffffff"];
function sparkleBurst(x, y, count) {
  for (let i = 0; i < count; i++) {
    const angle = Math.random() * Math.PI * 2;
    const speed = 60 + Math.random() * 140;
    game.particles.push({
      x, y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      life: 0.6 + Math.random() * 0.4,
      color: MAGIC_COLORS[i % MAGIC_COLORS.length],
    });
  }
}

// While you hover, red, green and purple magic drips from your feet.
function magicTrail(x, y) {
  if (Math.random() < 0.4) return; // not every frame, so it's not too busy
  game.particles.push({
    x: x + (Math.random() - 0.5) * 16,
    y,
    vx: (Math.random() - 0.5) * 30,
    vy: 40 + Math.random() * 50,
    life: 0.5,
    color: MAGIC_COLORS[Math.floor(Math.random() * 3)],
  });
}

function updateParticles(dt) {
  for (const s of game.particles) {
    s.x += s.vx * dt;
    s.y += s.vy * dt;
    s.vy += 200 * dt;
    s.life -= dt;
  }
  game.particles = game.particles.filter((s) => s.life > 0);
}

// Messages wait in a line and show one at a time.
function toast(text) {
  if (text) game.toasts.push({ text, time: 2.4 });
}

function updateToasts(dt) {
  if (game.toasts.length > 0) {
    game.toasts[0].time -= dt;
    if (game.toasts[0].time <= 0) game.toasts.shift();
  }
}

// ---------------------------------------------------------------------------
// 4. INPUT
// ---------------------------------------------------------------------------
// `jump` is true for as long as Space is held down (that's how hover works).
const input = { left: false, right: false, jump: false };

window.addEventListener("keydown", (e) => {
  const k = e.key;
  // Stop the arrow keys and Space from scrolling the page.
  if (k === " " || k.startsWith("Arrow")) e.preventDefault();
  music.start(); // browsers only allow sound after you press something

  if (k === "ArrowLeft" || k === "a" || k === "A") input.left = true;
  if (k === "ArrowRight" || k === "d" || k === "D") input.right = true;
  if (k === "m" || k === "M") music.toggleMute();

  if (game.state === "select") {
    if (k === "ArrowLeft" || k === "ArrowRight") {
      game.choice = game.choice === "ruby" ? "elfred" : "ruby";
    }
    if ((k === " " || k === "Enter") && !e.repeat) startGame();
  } else if (game.state === "play") {
    if (k === "p" || k === "P") togglePause();
    if (k === " ") input.jump = true;
    if (k === " " && !e.repeat && !game.paused) jump();
    if (k === "ArrowUp" && !e.repeat && !game.paused) boost(); // Up is NOT jump!
    if ((k === "x" || k === "X") && !e.repeat && !game.paused) fireBlast();
  } else if (game.state === "over" || endingDone()) {
    if (k === " " && !e.repeat) startGame();
    if (k === "Enter") game.state = "select";
  }
});

window.addEventListener("keyup", (e) => {
  const k = e.key;
  if (k === "ArrowLeft" || k === "a" || k === "A") input.left = false;
  if (k === "ArrowRight" || k === "d" || k === "D") input.right = false;
  if (k === " ") input.jump = false;
});

// If you click away from the game window, it pauses by itself.
window.addEventListener("blur", () => {
  input.left = false;
  input.right = false;
  input.jump = false;
  if (game.state === "play" && !game.paused) togglePause();
});

// Clicking works on the menus too: click an elf to pick it.
canvas.addEventListener("pointerdown", (e) => {
  music.start();
  const rect = canvas.getBoundingClientRect();
  const x = ((e.clientX - rect.left) / rect.width) * WIDTH;
  if (game.state === "select") {
    game.choice = x < WIDTH / 2 ? "ruby" : "elfred";
    startGame();
  } else if (game.state === "over" || endingDone()) {
    startGame();
  }
});

function togglePause() {
  game.paused = !game.paused;
  if (game.paused) music.pause();
  else music.resume();
}

// ---------------------------------------------------------------------------
// 5. MUSIC
// ---------------------------------------------------------------------------
// Jingle Bells, played quietly by the computer itself, one note at a time.
// The song is over 150 years old, so anyone can use the tune.
// Each note is [note number, how many beats]. 72 is middle-high C,
// 74 is D, 76 is E, 77 is F and 79 is G.
const C = 72, D = 74, E = 76, F = 77, G = 79;
const SONG = [
  [E, 1], [E, 1], [E, 2],
  [E, 1], [E, 1], [E, 2],
  [E, 1], [G, 1], [C, 1.5], [D, 0.5],
  [E, 4],
  [F, 1], [F, 1], [F, 1.5], [F, 0.5],
  [F, 1], [E, 1], [E, 1], [E, 0.5], [E, 0.5],
  [E, 1], [D, 1], [D, 1], [E, 1],
  [D, 2], [G, 2],
  [E, 1], [E, 1], [E, 2],
  [E, 1], [E, 1], [E, 2],
  [E, 1], [G, 1], [C, 1.5], [D, 0.5],
  [E, 4],
  [F, 1], [F, 1], [F, 1.5], [F, 0.5],
  [F, 1], [E, 1], [E, 1], [E, 0.5], [E, 0.5],
  [G, 1], [G, 1], [F, 1], [D, 1],
  [C, 4],
];
const BEAT = 0.38; // seconds per beat

const music = {
  audio: null,
  master: null,
  nextTime: 0,
  index: 0,
  muted: false,

  start() {
    if (this.audio) return;
    const AudioMaker = window.AudioContext || window.webkitAudioContext;
    if (!AudioMaker) return;
    this.audio = new AudioMaker();
    this.master = this.audio.createGain();
    this.master.gain.value = this.muted ? 0 : MUSIC_VOLUME;
    this.master.connect(this.audio.destination);
    this.nextTime = this.audio.currentTime + 0.1;
  },

  // Called every frame: line up the next few notes so they play on time.
  update() {
    if (!this.audio || this.audio.state !== "running") return;
    const now = this.audio.currentTime;
    if (this.nextTime < now) this.nextTime = now + 0.05; // we fell behind; catch up
    while (this.nextTime < now + 0.3) {
      const [note, beats] = SONG[this.index];
      this.playNote(note, this.nextTime, beats * BEAT);
      this.nextTime += beats * BEAT;
      this.index = (this.index + 1) % SONG.length;
      if (this.index === 0) this.nextTime += BEAT * 2; // a little rest before it repeats
    }
  },

  playNote(note, when, length) {
    const osc = this.audio.createOscillator();
    const volume = this.audio.createGain();
    osc.type = "triangle"; // a soft, flute-like sound
    osc.frequency.value = 440 * Math.pow(2, (note - 69) / 12);
    volume.gain.setValueAtTime(0, when);
    volume.gain.linearRampToValueAtTime(1, when + 0.02);
    volume.gain.exponentialRampToValueAtTime(0.001, when + length * 0.95);
    osc.connect(volume);
    volume.connect(this.master);
    osc.start(when);
    osc.stop(when + length);
  },

  pause() { if (this.audio) this.audio.suspend(); },
  resume() { if (this.audio) this.audio.resume(); },
  toggleMute() {
    this.muted = !this.muted;
    if (this.master) this.master.gain.value = this.muted ? 0 : MUSIC_VOLUME;
  },
};

// ---------------------------------------------------------------------------
// 6. DRAWING THE FOREST AND CANDY CANES
// ---------------------------------------------------------------------------
// hash(n) turns any number into a "random-looking" number from 0 to 1 that
// is always the same for the same n. We use it so trees don't jump around.
function hash(n) {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
}

function roundRect(x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

// Snowflakes stay in screen space and just drift down forever.
const snowflakes = [];
for (let i = 0; i < 90; i++) {
  snowflakes.push({
    x: Math.random() * WIDTH,
    y: Math.random() * HEIGHT,
    r: 1 + Math.random() * 2.2,
    speed: 25 + Math.random() * 45,
    wobble: Math.random() * 6,
  });
}

function updateSnow(dt) {
  for (const f of snowflakes) {
    f.y += f.speed * dt;
    f.x += Math.sin(game.time + f.wobble) * 12 * dt;
    if (f.y > HEIGHT + 5) { f.y = -5; f.x = Math.random() * WIDTH; }
  }
}

function drawSnow() {
  ctx.fillStyle = "rgba(255,255,255,0.85)";
  for (const f of snowflakes) {
    ctx.beginPath();
    ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
    ctx.fill();
  }
}

// A round peppermint candy: white with red swirly wedges.
function drawPeppermint(x, y, r, spin) {
  ctx.fillStyle = "#ffffff";
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#e63946";
  for (let k = 0; k < 4; k++) {
    const a = spin + (k * Math.PI) / 2;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.arc(x, y, r * 0.9, a, a + Math.PI / 4);
    ctx.closePath();
    ctx.fill();
  }
}

// A peppermint tree: a red-and-white striped trunk and snowy branches.
function drawTree(x, baseY, size, far) {
  ctx.save();
  ctx.translate(x, baseY);
  ctx.scale(size, size);

  // Trunk
  ctx.fillStyle = far ? "#c9d3ef" : "#ffffff";
  ctx.fillRect(-6, -40, 12, 40);
  if (!far) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(-6, -40, 12, 40);
    ctx.clip();
    ctx.strokeStyle = "#e63946";
    ctx.lineWidth = 4;
    for (let k = -40; k < 10; k += 10) {
      ctx.beginPath();
      ctx.moveTo(-6, k);
      ctx.lineTo(6, k + 10);
      ctx.stroke();
    }
    ctx.restore();
  }

  // Three layers of branches, each with snow on top.
  const leaf = far ? "#8197c9" : "#2f8f5b";
  const layers = [[-35, 48], [-75, 40], [-110, 30]];
  for (const [top, half] of layers) {
    ctx.fillStyle = leaf;
    ctx.beginPath();
    ctx.moveTo(0, top - 45);
    ctx.lineTo(-half, top + 5);
    ctx.lineTo(half, top + 5);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = far ? "#e3e9fb" : "#ffffff";
    ctx.beginPath();
    ctx.moveTo(0, top - 45);
    ctx.lineTo(-half * 0.45, top - 22);
    ctx.lineTo(half * 0.45, top - 22);
    ctx.closePath();
    ctx.fill();
  }

  // Peppermint ornaments on the close trees.
  if (!far) {
    drawPeppermint(-18, -40, 6, 0.3);
    drawPeppermint(16, -78, 5, 1.1);
    drawPeppermint(-8, -112, 4, 2);
  }
  ctx.restore();
}

// Rolling snowy hills. `move` is how much they scroll with the camera
// (small = far away, which makes the forest look deep: "parallax").
function drawHills(move, baseY, height, color) {
  const shift = game.camX * move;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(0, HEIGHT);
  for (let x = 0; x <= WIDTH; x += 20) {
    const wx = x + shift;
    ctx.lineTo(x, baseY + Math.sin(wx * 0.006) * height + Math.sin(wx * 0.013) * height * 0.5);
  }
  ctx.lineTo(WIDTH, HEIGHT);
  ctx.closePath();
  ctx.fill();
}

function drawTreeRow(move, baseY, size, spacing, far) {
  const shift = game.camX * move;
  const first = Math.floor(shift / spacing) - 1;
  const last = first + Math.ceil(WIDTH / spacing) + 2;
  for (let i = first; i <= last; i++) {
    const jitter = (hash(i * 3 + spacing) - 0.5) * spacing * 0.6;
    const x = i * spacing - shift + jitter;
    drawTree(x, baseY, size * (0.8 + hash(i + spacing) * 0.4), far);
  }
}

function drawBackground() {
  // Twilight sky
  const sky = ctx.createLinearGradient(0, 0, 0, HEIGHT);
  sky.addColorStop(0, "#1f2a5c");
  sky.addColorStop(0.55, "#5b6cb8");
  sky.addColorStop(1, "#c9d6f7");
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);

  // Twinkling stars
  for (let i = 0; i < 40; i++) {
    const x = ((hash(i) * WIDTH * 2 - game.camX * 0.03) % WIDTH + WIDTH) % WIDTH;
    const y = hash(i + 100) * 220;
    ctx.globalAlpha = 0.4 + 0.4 * Math.sin(game.time * 2 + i);
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(x, y, 2, 2);
  }
  ctx.globalAlpha = 1;

  drawHills(0.1, 420, 40, "#b9c7ee");
  drawTreeRow(0.25, 470, 0.7, 120, true);
  drawHills(0.35, 500, 30, "#e6ecfb");
  drawTreeRow(0.5, 545, 1.1, 210, false);
}

// The snowy fog at the bottom. Fall into it and you lose a life!
function drawFog() {
  const fog = ctx.createLinearGradient(0, 500, 0, HEIGHT);
  fog.addColorStop(0, "rgba(240,245,255,0)");
  fog.addColorStop(1, "rgba(240,245,255,0.95)");
  ctx.fillStyle = fog;
  ctx.fillRect(0, 500, WIDTH, HEIGHT - 500);
}

// A candy cane lying on its side, with its hook hanging down at one end.
const CANE_THICK = 16;
function drawCane(cane) {
  const x = cane.x - game.camX;
  if (x > WIDTH + 60 || x + cane.w < -60) return; // off screen: skip it
  const y = cane.y;
  const t = CANE_THICK;

  // Hook: a white curve with red dashes on it for stripes.
  const hookX = cane.hookLeft ? x : x + cane.w;
  ctx.lineWidth = t;
  ctx.lineCap = "butt";
  ctx.beginPath();
  ctx.arc(hookX, y + t / 2 + 20, 20, -Math.PI / 2, Math.PI / 2, cane.hookLeft);
  ctx.strokeStyle = "#ffffff";
  ctx.stroke();
  ctx.setLineDash([8, 8]);
  ctx.strokeStyle = "#e63946";
  ctx.stroke();
  ctx.setLineDash([]);

  // Soft shadow under the cane
  ctx.fillStyle = "rgba(20,30,70,0.25)";
  roundRect(x + 4, y + 6, cane.w, t, t / 2);
  ctx.fill();

  // The straight part, with diagonal red stripes.
  ctx.save();
  roundRect(x, y, cane.w, t, t / 2);
  ctx.fillStyle = "#ffffff";
  ctx.fill();
  ctx.clip();
  ctx.strokeStyle = "#e63946";
  ctx.lineWidth = 6;
  for (let k = -t; k < cane.w + t; k += 18) {
    ctx.beginPath();
    ctx.moveTo(x + k, y + t);
    ctx.lineTo(x + k + t, y);
    ctx.stroke();
  }
  // A shiny line on top makes it look like candy.
  ctx.fillStyle = "rgba(255,255,255,0.5)";
  ctx.fillRect(x, y + 3, cane.w, 2);
  ctx.restore();
}

// ---------------------------------------------------------------------------
// 7. DRAWING THE ELVES
// ---------------------------------------------------------------------------
// (x, y) is the middle of the elf's feet. Everything is drawn facing right,
// and ctx.scale(-1, 1) flips it like a mirror when the elf faces left.
function drawElf(who, x, y, facing, runPhase, inAir, size) {
  const elf = ELVES[who];
  const skin = "#f5c9a0";
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(facing * size, size);

  // Legs and curly elf shoes. They swing when you run.
  const swing = inAir ? 0 : Math.sin(runPhase);
  for (const side of [-1, 1]) {
    const off = inAir ? side * 3 : swing * side * 5;
    ctx.fillStyle = elf.legs;
    ctx.fillRect(-4 + side * 3 + off - 2, -15, 5, 13);
    ctx.fillStyle = elf.shoes;
    ctx.beginPath();
    ctx.ellipse(-1 + side * 3 + off + 1, -2, 5, 2.6, 0, 0, Math.PI * 2);
    ctx.fill();
    // the curly toe
    ctx.beginPath();
    ctx.arc(-1 + side * 3 + off + 6, -4, 2, 0, Math.PI * 2);
    ctx.fill();
  }

  // Arms swing the opposite way from the legs (or go up when you jump).
  ctx.strokeStyle = elf.outfit;
  ctx.lineWidth = 4;
  ctx.lineCap = "round";
  for (const side of [-1, 1]) {
    const handX = inAir ? side * 11 : -swing * side * 6;
    const handY = inAir ? -40 : -18;
    ctx.beginPath();
    ctx.moveTo(side * 5, -29);
    ctx.lineTo(handX, handY);
    ctx.stroke();
    ctx.fillStyle = skin;
    ctx.beginPath();
    ctx.arc(handX, handY, 2.5, 0, Math.PI * 2);
    ctx.fill();
  }

  // Body
  ctx.fillStyle = elf.outfit;
  if (who === "ruby") {
    // Red top and a skirt that flares out, with white fluffy trim.
    ctx.fillRect(-7, -32, 14, 12);
    ctx.beginPath();
    ctx.moveTo(-7, -22);
    ctx.lineTo(7, -22);
    ctx.lineTo(11, -11);
    ctx.lineTo(-11, -11);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(-11, -12.5, 22, 2.5);
    ctx.fillRect(-7, -32, 14, 2.5);
  } else {
    // Green button-down shirt with tiny black buttons.
    ctx.fillRect(-8, -32, 16, 19);
    ctx.fillStyle = "#ffffff";
    ctx.beginPath(); // collar
    ctx.moveTo(-5, -32);
    ctx.lineTo(0, -28);
    ctx.lineTo(5, -32);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "#111111";
    for (const by of [-26, -21, -16]) {
      ctx.beginPath();
      ctx.arc(1.5, by, 1.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Head, pointy ears and hair
  ctx.fillStyle = skin;
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(side * 7, -43);
    ctx.lineTo(side * 15, -47);
    ctx.lineTo(side * 7, -38);
    ctx.closePath();
    ctx.fill();
  }
  ctx.beginPath();
  ctx.arc(0, -41, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = elf.hair;
  if (who === "ruby") {
    // Pigtails
    ctx.beginPath(); ctx.arc(-9, -36, 3.5, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(9, -36, 3.5, 0, Math.PI * 2); ctx.fill();
  }
  ctx.fillRect(-9, -47, 18, 4); // bangs under the hat

  // Face: two eyes and a smile, a little toward the way the elf is facing.
  ctx.fillStyle = "#222222";
  ctx.beginPath(); ctx.arc(1, -41, 1.4, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(5.5, -41, 1.4, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = "#b5523b";
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.arc(3.5, -38, 2.5, 0.2, Math.PI - 0.2);
  ctx.stroke();

  // Pointy hat that flops backward, with a fluffy band and a pom or bell.
  ctx.fillStyle = elf.hat;
  ctx.beginPath();
  ctx.moveTo(-10, -47);
  ctx.quadraticCurveTo(-4, -64, -16, -66);
  ctx.quadraticCurveTo(4, -62, 10, -47);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "#ffffff";
  roundRect(-11, -50, 22, 5, 2.5);
  ctx.fill();
  ctx.fillStyle = elf.pom;
  ctx.beginPath();
  ctx.arc(-16, -66, 3.5, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

function drawPlayer() {
  const p = player;
  // Blink after coming back from a fall.
  if (p.blink > 0 && Math.floor(p.blink * 10) % 2 === 0) return;
  drawElf(game.choice, p.x + p.w / 2 - game.camX, p.y + p.h, p.facing, p.runPhase, !p.onGround, 1);

  // If you jump above the top of the screen, a little arrow shows where you are.
  if (p.y + p.h < 0) {
    const ax = p.x + p.w / 2 - game.camX;
    ctx.fillStyle = "#ffd166";
    ctx.beginPath();
    ctx.moveTo(ax, 6);
    ctx.lineTo(ax - 8, 20);
    ctx.lineTo(ax + 8, 20);
    ctx.closePath();
    ctx.fill();
  }
}

// ---------------------------------------------------------------------------
// 8. DRAWING PRESENTS AND KEYS
// ---------------------------------------------------------------------------
function drawPresent(x, y, size, color) {
  const h = size / 2;
  ctx.fillStyle = color;
  ctx.fillRect(x - h, y - h, size, size);
  ctx.fillStyle = "rgba(0,0,0,0.15)";       // the lid
  ctx.fillRect(x - h, y - h, size, size * 0.25);
  ctx.fillStyle = "#ffd166";                // ribbon
  ctx.fillRect(x - size * 0.09, y - h, size * 0.18, size);
  ctx.fillRect(x - h, y - size * 0.09, size, size * 0.18);
  ctx.beginPath();                          // bow
  ctx.ellipse(x - size * 0.18, y - h - 3, size * 0.18, size * 0.12, -0.5, 0, Math.PI * 2);
  ctx.ellipse(x + size * 0.18, y - h - 3, size * 0.18, size * 0.12, 0.5, 0, Math.PI * 2);
  ctx.fill();
}

function drawGlow(x, y, radius, color) {
  const glow = ctx.createRadialGradient(x, y, 0, x, y, radius);
  glow.addColorStop(0, color);
  glow.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = glow;
  ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
}

function drawKey(x, y, spin) {
  ctx.save();
  ctx.translate(x, y);
  // Squish sideways back and forth, so it looks like it's spinning.
  const turn = Math.cos(spin);
  ctx.scale(Math.abs(turn) < 0.15 ? 0.15 : Math.abs(turn), 1);
  ctx.rotate(-Math.PI / 4);
  ctx.strokeStyle = "#ffd166";
  ctx.fillStyle = "#ffd166";
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.arc(-6, 0, 5.5, 0, Math.PI * 2);   // the round handle
  ctx.stroke();
  ctx.fillRect(-1, -1.8, 15, 3.6);       // the shaft
  ctx.fillRect(9, 1, 3, 5);              // the teeth
  ctx.fillRect(4, 1, 3, 4);
  ctx.restore();
}

function drawItems() {
  const level = game.level;
  const t = game.time;

  level.presents.forEach((present, n) => {
    if (present.found) return;
    if (present.house && !present.house.down) return; // trapped: drawn in the house window
    const x = present.x - game.camX;
    if (x < -40 || x > WIDTH + 40) return;
    const bob = Math.sin(t * 2.5 + n) * 3;
    drawPresent(x, present.y + bob, 26, present.color);
  });

  level.keys.forEach((key) => {
    if (key.found) return;
    const x = key.x - game.camX;
    if (x < -40 || x > WIDTH + 40) return;
    const bob = Math.sin(t * 3 + key.spin) * 4;
    drawGlow(x, key.y + bob, 26, "rgba(255,230,140,0.55)");
    drawKey(x, key.y + bob, t * 3 + key.spin);
  });

  const golden = level.golden;
  if (!golden.taken) {
    const x = golden.x - game.camX;
    if (x > -80 && x < WIDTH + 80) {
      const bob = Math.sin(t * 2) * 3;
      const gy = golden.y + bob;
      drawGlow(x, gy, 70, "rgba(255,215,90,0.6)");
      drawPresent(x, gy, 44, "#e9b630");
      if (game.keysFound < KEYS_NEEDED) {
        // Locked: magic bars and a padlock.
        ctx.strokeStyle = "rgba(255,255,255,0.8)";
        ctx.lineWidth = 3;
        for (let bx = -24; bx <= 24; bx += 12) {
          ctx.beginPath();
          ctx.moveTo(x + bx, gy - 34);
          ctx.lineTo(x + bx, gy + 24);
          ctx.stroke();
        }
        ctx.fillStyle = "#5b6370";
        ctx.fillRect(x - 8, gy - 2, 16, 13);
        ctx.strokeStyle = "#5b6370";
        ctx.beginPath();
        ctx.arc(x, gy - 2, 5.5, Math.PI, 0);
        ctx.stroke();
        ctx.fillStyle = "#ffffff";
        ctx.font = "bold 14px system-ui, sans-serif";
        ctx.textAlign = "center";
        ctx.fillText(game.keysFound + " / " + KEYS_NEEDED + " keys", x, gy - 44);
      }
    }
  }
}

function drawParticles() {
  for (const s of game.particles) {
    ctx.globalAlpha = Math.min(1, s.life * 2);
    ctx.fillStyle = s.color;
    ctx.fillRect(s.x - game.camX - 2, s.y - 2, 4, 4);
  }
  ctx.globalAlpha = 1;
}

// ---------------------------------------------------------------------------
// 9. THE SCREENS AND THE SCOREBOARD
// ---------------------------------------------------------------------------
function drawHeart(x, y, s, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x, y + s * 0.3);
  ctx.bezierCurveTo(x, y, x - s * 0.5, y, x - s * 0.5, y + s * 0.3);
  ctx.bezierCurveTo(x - s * 0.5, y + s * 0.6, x, y + s * 0.8, x, y + s);
  ctx.bezierCurveTo(x, y + s * 0.8, x + s * 0.5, y + s * 0.6, x + s * 0.5, y + s * 0.3);
  ctx.bezierCurveTo(x + s * 0.5, y, x, y, x, y + s * 0.3);
  ctx.fill();
}

function text(words, x, y, size, color, align) {
  ctx.font = "bold " + size + "px system-ui, sans-serif";
  ctx.textAlign = align || "center";
  ctx.fillStyle = "rgba(0,0,0,0.35)";
  ctx.fillText(words, x + 2, y + 2);
  ctx.fillStyle = color;
  ctx.fillText(words, x, y);
}

function drawHud() {
  // A dark strip at the top so the numbers are easy to read.
  ctx.fillStyle = "rgba(10,15,40,0.45)";
  ctx.fillRect(0, 0, WIDTH, 44);

  for (let i = 0; i < START_LIVES; i++) {
    drawHeart(22 + i * 24, 12, 18, i < game.lives ? "#ff4d6d" : "rgba(255,255,255,0.25)");
  }
  drawPresent(162, 23, 18, "#e63946");
  text(game.presentsFound + " / " + PRESENTS_TO_FIND, 178, 30, 18, "#ffffff", "left");
  drawKey(258, 23, 0);
  text(Math.min(game.keysFound, KEYS_NEEDED) + " / " + KEYS_NEEDED, 274, 30, 18, "#ffffff", "left");
  // Hover magic meter: a red-green-purple bar that empties as you hover.
  // It flashes when you're almost out.
  const left = player.hoverLeft / HOVER_TIME;
  const flash = player.hovering && player.hoverLeft < 1 && Math.floor(game.time * 8) % 2 === 0;
  ctx.fillStyle = "rgba(255,255,255,0.2)";
  roundRect(330, 16, 80, 14, 7);
  ctx.fill();
  if (left > 0 && !flash) {
    const bar = ctx.createLinearGradient(330, 0, 410, 0);
    bar.addColorStop(0, "#ff4d6d");
    bar.addColorStop(0.5, "#4ade80");
    bar.addColorStop(1, "#b77cff");
    ctx.fillStyle = bar;
    roundRect(330, 16, Math.max(14, 80 * left), 14, 7);
    ctx.fill();
  }

  // Boost arrow: bright when you can use it, faded when it's used up.
  ctx.fillStyle = player.boostReady ? "#4ade80" : "rgba(255,255,255,0.25)";
  ctx.beginPath();
  ctx.moveTo(428, 10);
  ctx.lineTo(419, 23);
  ctx.lineTo(425, 23);
  ctx.lineTo(425, 34);
  ctx.lineTo(431, 34);
  ctx.lineTo(431, 23);
  ctx.lineTo(437, 23);
  ctx.closePath();
  ctx.fill();

  // Northern light blast: a circle that fills up as it recharges.
  const ready = 1 - game.blastCooldown / BLAST_RECHARGE;
  ctx.fillStyle = "rgba(255,255,255,0.2)";
  ctx.beginPath();
  ctx.arc(463, 23, 11, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = ready >= 1 ? "#5ef2c0" : "rgba(94,242,192,0.6)";
  ctx.beginPath();
  ctx.moveTo(463, 23);
  ctx.arc(463, 23, 11, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * ready);
  ctx.closePath();
  ctx.fill();
  if (ready >= 1) text("X", 463, 29, 14, "#14325a");

  if (game.level.golden.taken) drawPresent(494, 23, 18, "#e9b630");

  // The forest map: where you are, and which presents and keys are still out there.
  const mapX = 516, mapW = 264, mapY = 22;
  const toMap = (wx) => mapX + (wx / game.level.width) * mapW;
  ctx.fillStyle = "rgba(255,255,255,0.3)";
  ctx.fillRect(mapX, mapY - 2, mapW, 4);
  for (const present of game.level.presents) {
    if (!present.found) { ctx.fillStyle = "#ff4d6d"; ctx.fillRect(toMap(present.x) - 3, mapY - 3, 6, 6); }
  }
  for (const key of game.level.keys) {
    if (!key.found) { ctx.fillStyle = "#ffd166"; ctx.fillRect(toMap(key.x) - 2, mapY - 8, 4, 4); }
  }
  if (!game.level.golden.taken) {
    ctx.fillStyle = "#e9b630";
    ctx.fillRect(toMap(game.level.golden.x) - 5, mapY - 5, 10, 10);
  }
  ctx.fillStyle = ELVES[game.choice].outfit;
  ctx.beginPath();
  ctx.arc(toMap(player.x), mapY, 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#ffffff";
  ctx.lineWidth = 2;
  ctx.stroke();

  // The newest message
  if (game.toasts.length > 0) {
    const t = game.toasts[0];
    ctx.globalAlpha = Math.min(1, t.time * 3);
    text(t.text, WIDTH / 2, 82, 22, "#ffffff");
    ctx.globalAlpha = 1;
  }
}

function dim() {
  ctx.fillStyle = "rgba(10,15,40,0.6)";
  ctx.fillRect(0, 0, WIDTH, HEIGHT);
}

function drawSelectScreen() {
  drawBackground();
  drawSnow();
  dim();
  text("Christmas Search and Rescue", WIDTH / 2, 90, 40, "#ffffff");
  text("Santa's presents fell out of the sleigh! Choose your elf:", WIDTH / 2, 135, 20, "#dfe5ff");

  ELF_ORDER.forEach((who, i) => {
    const cx = WIDTH / 2 + (i === 0 ? -150 : 150);
    const picked = game.choice === who;
    ctx.fillStyle = picked ? "rgba(255,209,102,0.25)" : "rgba(255,255,255,0.08)";
    roundRect(cx - 105, 170, 210, 250, 18);
    ctx.fill();
    if (picked) {
      ctx.strokeStyle = "#ffd166";
      ctx.lineWidth = 4;
      ctx.stroke();
    }
    const hop = picked ? Math.abs(Math.sin(game.time * 4)) * 10 : 0;
    drawElf(who, cx, 370 - hop, 1, game.time * 6, false, 2.8);
    text(ELVES[who].name, cx, 405, 26, picked ? "#ffd166" : "#ffffff");
  });

  text("← → to choose   ·   Space to start (or click an elf)", WIDTH / 2, 470, 20, "#ffffff");
  text("← → run  ·  Space jump x3, hold to hover  ·  ↑ boost  ·  X blast  ·  P pause", WIDTH / 2, 510, 17, "#c9d3ef");
  text("Find " + PRESENTS_TO_FIND + " presents and 5 keys to unlock the GOLDEN PRESENT!", WIDTH / 2, 545, 17, "#ffd166");
}

function drawGame() {
  drawBackground();
  for (const cane of game.level.canes) drawCane(cane);
  for (const house of game.level.houses) drawHouse(house);
  drawItems();
  for (const guy of game.badGuys) drawBadGuy(guy);
  drawParticles();
  drawPlayer();
  for (const blast of game.blasts) drawBlast(blast);
  drawFog();
  drawSnow();
  drawHud();

  if (game.paused) {
    dim();
    text("Paused", WIDTH / 2, HEIGHT / 2 - 10, 48, "#ffffff");
    text("Press P to keep playing", WIDTH / 2, HEIGHT / 2 + 35, 20, "#dfe5ff");
  }
}

function drawOverScreen() {
  drawGame();
  dim();
  text("Oh no! You fell off 5 times.", WIDTH / 2, 230, 38, "#ffffff");
  text("Presents found: " + game.presentsFound + " of " + PRESENTS_TO_FIND +
       "   ·   Keys: " + game.keysFound, WIDTH / 2, 285, 22, "#ffd166");
  text("Space: try again   ·   Enter: pick a different elf", WIDTH / 2, 350, 20, "#dfe5ff");
}

// ---------------------------------------------------------------------------
// 10. THE GAME LOOP
// ---------------------------------------------------------------------------
// About 60 times a second: move everything a tiny bit, then draw it all.
let lastTime = performance.now();

function frame(now) {
  // dt = how many seconds since the last frame (capped, so a slow frame
  // doesn't make the elf teleport).
  const dt = Math.min((now - lastTime) / 1000, 1 / 30);
  lastTime = now;

  if (!game.paused) {
    game.time += dt;
    updateSnow(dt);
    if (game.state === "play") {
      updatePlayer(dt);
      if (game.state === "play") checkPickups(dt);
      updateBlasts(dt);
      updateHouses(dt);
      updateBadGuys(dt);
      updateCamera(dt);
      updateParticles(dt);
      updateToasts(dt);
    } else if (game.state === "win") {
      updateEnding(dt);
    }
  }

  if (game.state === "select") drawSelectScreen();
  else if (game.state === "play") drawGame();
  else if (game.state === "over") drawOverScreen();
  else if (game.state === "win") drawEnding();

  music.update();
  document.body.dataset.state = game.state;   // lets the touch controls know which screen we're on
  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);

// ---------------------------------------------------------------------------
// 11. DRAWING HOUSES, THE BLAST AND BAD GUYS (Steps 3 and 4)
// ---------------------------------------------------------------------------
// (These functions are down here, but JavaScript lets the game loop use them
// anyway: function names are known before the code runs. That's "hoisting".)

function drawHouse(h) {
  const x = h.x - game.camX;
  if (x > WIDTH + 40 || x + h.w < -40) return;
  const y = h.y;

  if (h.down) {
    // A little pile of gingerbread crumbs is all that's left.
    ctx.fillStyle = "#8a4a14";
    for (let k = 0; k < 5; k++) {
      roundRect(x + 2 + k * 11, y + h.h - 10 - (k % 2) * 5, 13, 10, 3);
      ctx.fill();
    }
    return;
  }

  // Walls
  ctx.fillStyle = "#b5651d";
  ctx.fillRect(x, y + 30, h.w, h.h - 30);

  // Roof, with thick white icing along the edges
  ctx.fillStyle = "#8a4a14";
  ctx.beginPath();
  ctx.moveTo(x - 6, y + 34);
  ctx.lineTo(x + h.w / 2, y);
  ctx.lineTo(x + h.w + 6, y + 34);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = "#ffffff";
  ctx.lineWidth = 4;
  ctx.lineJoin = "round";
  ctx.stroke();

  // Icing drips under the roof
  ctx.fillStyle = "#ffffff";
  for (let k = 4; k < h.w; k += 10) {
    ctx.beginPath();
    ctx.arc(x + k, y + 34, 3, 0, Math.PI * 2);
    ctx.fill();
  }

  // Gumdrops on the roof
  const gumdrops = [["#ff4d6d", 0.3, 22], ["#4ade80", 0.5, 12], ["#b77cff", 0.7, 22]];
  for (const [color, along, down] of gumdrops) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(x + h.w * along, y + down, 4, Math.PI, 0);
    ctx.fill();
  }

  // Door on the left: that's where the bad guys come out!
  ctx.fillStyle = "#5a2e0c";
  roundRect(x + 7, y + h.h - 30, 17, 30, 8);
  ctx.fill();
  ctx.fillStyle = "#ffd166";
  ctx.beginPath();
  ctx.arc(x + 20, y + h.h - 14, 1.6, 0, Math.PI * 2);
  ctx.fill();

  // Glowing window. If a present is trapped inside, you can see it!
  ctx.fillStyle = "#ffe08a";
  ctx.fillRect(x + 32, y + 42, 20, 17);
  const trapped = game.level.presents.find((pr) => pr.house === h && !pr.found);
  if (trapped) drawPresent(x + 42, y + 52, 11, trapped.color);
  ctx.strokeStyle = "#ffffff";
  ctx.lineWidth = 2;
  ctx.strokeRect(x + 32, y + 42, 20, 17);
  ctx.beginPath();
  ctx.moveTo(x + 42, y + 42);
  ctx.lineTo(x + 42, y + 59);
  ctx.stroke();
}

// The northern light blast: green, teal and purple ribbons that wave
// behind a bright glowing tip.
function drawBlast(b) {
  const x = b.x - game.camX;
  const fade = 1 - (b.traveled / BLAST_RANGE) * 0.6;
  const trail = Math.min(b.traveled, 160);
  const colors = ["rgba(94,242,192,", "rgba(80,200,255,", "rgba(183,124,255,"];
  ctx.lineCap = "round";
  colors.forEach((color, k) => {
    ctx.strokeStyle = color + (0.6 * fade) + ")";
    ctx.lineWidth = 14 - k * 3;
    ctx.beginPath();
    for (let s = 0; s <= trail; s += 10) {
      const px = x - b.dir * s;
      const py = b.y + (k - 1) * 18 + Math.sin(s * 0.05 + game.time * 12 + k) * 8;
      if (s === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();
  });
  drawGlow(x, b.y, 48, "rgba(170,255,220," + (0.7 * fade) + ")");
}

function drawBadGuy(g) {
  const x = g.x + g.w / 2 - game.camX;
  if (x < -60 || x > WIDTH + 60) return;
  ctx.save();
  // Spin around the middle when flying, or waddle side to side when walking.
  ctx.translate(x, g.y + g.h / 2);
  ctx.rotate(g.flying ? g.spin : Math.sin(g.wobble) * 0.12);
  ctx.translate(0, g.h / 2); // now (0, 0) is at its feet
  ctx.scale(g.dir, 1);       // face the way it's walking
  if (g.kind === "penguin") drawPenguin();
  else drawSnowman();
  ctx.restore();
}

// Grumpy eyebrows that slant down toward the middle.
function angryBrows(x1, x2, y) {
  ctx.strokeStyle = "#111111";
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(x1 - 3, y - 2);
  ctx.lineTo(x1 + 2, y);
  ctx.moveTo(x2 + 3, y - 2);
  ctx.lineTo(x2 - 2, y);
  ctx.stroke();
}

function drawPenguin() {
  // Orange feet
  ctx.fillStyle = "#f4a261";
  ctx.beginPath(); ctx.ellipse(-5, -1, 5, 2.5, 0, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(5, -1, 5, 2.5, 0, 0, Math.PI * 2); ctx.fill();
  // Black body and a flipper
  ctx.fillStyle = "#1b1f2e";
  ctx.beginPath(); ctx.ellipse(0, -15, 12, 15, 0, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(-10, -13, 3.5, 8, 0.4, 0, Math.PI * 2); ctx.fill();
  // White belly and face
  ctx.fillStyle = "#ffffff";
  ctx.beginPath(); ctx.ellipse(2, -13, 8, 11, 0, 0, Math.PI * 2); ctx.fill();
  // Eyes
  ctx.beginPath(); ctx.arc(1, -21, 2.6, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(7, -21, 2.6, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#111111";
  ctx.beginPath(); ctx.arc(1.8, -20.5, 1.2, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(7.8, -20.5, 1.2, 0, Math.PI * 2); ctx.fill();
  angryBrows(1, 7, -23.5);
  // Beak
  ctx.fillStyle = "#f4a261";
  ctx.beginPath();
  ctx.moveTo(9, -18);
  ctx.lineTo(16, -16.5);
  ctx.lineTo(9, -15);
  ctx.closePath();
  ctx.fill();
  // Red scarf
  ctx.fillStyle = "#d62839";
  ctx.fillRect(-10, -12, 20, 3.5);
  ctx.fillRect(-11, -12, 4, 9);
}

function drawSnowman() {
  // Stick arms
  ctx.strokeStyle = "#6b3e1f";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-8, -24); ctx.lineTo(-18, -31);
  ctx.moveTo(8, -24); ctx.lineTo(18, -31);
  ctx.stroke();
  // Two snowballs
  ctx.fillStyle = "#ffffff";
  ctx.strokeStyle = "#b9c7ee";
  ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.arc(0, -12, 12, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.arc(0, -32, 9, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  // Coal buttons
  ctx.fillStyle = "#222222";
  ctx.beginPath(); ctx.arc(1, -16, 1.6, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(1, -9, 1.6, 0, Math.PI * 2); ctx.fill();
  // Coal eyes, grumpy brows and a frown
  ctx.beginPath(); ctx.arc(0, -34, 1.6, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(5, -34, 1.6, 0, Math.PI * 2); ctx.fill();
  angryBrows(0, 5, -37);
  ctx.strokeStyle = "#222222";
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.arc(3, -26, 3, Math.PI + 0.4, -0.4);
  ctx.stroke();
  // Carrot nose
  ctx.fillStyle = "#f4a261";
  ctx.beginPath();
  ctx.moveTo(5, -32);
  ctx.lineTo(14, -31);
  ctx.lineTo(5, -30);
  ctx.closePath();
  ctx.fill();
  // Top hat
  ctx.fillStyle = "#1b1f2e";
  ctx.fillRect(-7, -49, 14, 9);
  ctx.fillRect(-10, -41, 20, 2.5);
  ctx.fillStyle = "#d62839";
  ctx.fillRect(-7, -43, 14, 2);
}

// ---------------------------------------------------------------------------
// 12. THE ENDING: SANTA AND HIS SLEIGH (Step 5)
// ---------------------------------------------------------------------------
// The ending is like a tiny movie. `t` counts the seconds since you won, and
// each part of the movie happens during its own stretch of time:
//   0 to 3 s     Santa's sleigh flies in and lands on the last candy cane
//   3 to 6 s     "Ho ho ho!" and all the presents pop into the back
//   5 to 6 s     your elf hops into the sleigh
//   6.5 to 11 s  up, up and away! It flies off, and the sky turns to night
//   9.5 s on     the sleigh crosses the moon, and Santa's message appears
const LAND_TIME = 3;
const HOP_START = 5;
const TAKEOFF = 6.5;
const MESSAGE_TIME = 9.5;
const ENDING_DONE = 12.5;  // after this, Space plays again

const SANTA_MESSAGE = [
  "Nice work! You found all the missing presents for me!",
  "I knew you could do it!",
  "Up, up, and away!",
  "A merry Christmas to all,",
  "and to all a good night!",
  "Ho ho ho!",
];

function endingTime() {
  return game.time - game.winTime;
}

function endingDone() {
  return game.state === "win" && endingTime() > ENDING_DONE;
}

// Smooth start-and-stop movement, instead of a jerky straight line.
function ease(k) {
  k = clamp(k, 0, 1);
  return k * k * (3 - 2 * k);
}

// Where the sleigh is at time t (in screen pixels). (x, y) = bottom of the runners.
function sleighSpot(t, land) {
  if (t < LAND_TIME) {
    const k = ease(t / LAND_TIME);
    return { x: -260 + (land.x + 260) * k, y: 70 + (land.y - 70) * k };
  }
  if (t < TAKEOFF) return land;
  const s = t - TAKEOFF;
  return { x: land.x + s * 170 + s * s * 25, y: land.y - s * 30 - s * s * 30 };
}

function updateEnding(dt) {
  updateParticles(dt);
  const t = endingTime();
  const flying = t < LAND_TIME || (t > TAKEOFF && t < MESSAGE_TIME + 1);
  if (!flying) return;
  // A trail of red, green and purple magic behind the sleigh.
  const spot = sleighSpot(t, endingLandSpot());
  if (Math.random() < 0.7) {
    game.particles.push({
      x: spot.x - 60 + game.camX,
      y: spot.y - 10 + (Math.random() - 0.5) * 20,
      vx: -40 - Math.random() * 40,
      vy: 20 + Math.random() * 30,
      life: 0.9,
      color: MAGIC_COLORS[Math.floor(Math.random() * MAGIC_COLORS.length)],
    });
  }
}

// The scene happens on the last, big candy cane.
function endingLandSpot() {
  const cane = game.level.canes[game.level.canes.length - 1];
  return { x: cane.x - game.camX + 175, y: cane.y };
}

function drawEnding() {
  const t = endingTime();
  const level = game.level;
  game.camX = level.width - WIDTH;  // camera parked at the very end
  const cane = level.canes[level.canes.length - 1];
  const caneX = cane.x - game.camX;
  const land = endingLandSpot();

  drawBackground();
  // The sky slowly turns into a dark night as the sleigh takes off.
  const night = clamp((t - TAKEOFF) / 3, 0, 1);
  ctx.fillStyle = "rgba(5,8,30," + (0.6 * night) + ")";
  ctx.fillRect(0, 0, WIDTH, HEIGHT);

  // A big moon comes out.
  if (night > 0) {
    ctx.globalAlpha = night;
    drawGlow(630, 140, 120, "rgba(255,250,220,0.35)");
    ctx.fillStyle = "#fff8dc";
    ctx.beginPath();
    ctx.arc(630, 140, 62, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  }

  for (const c of level.canes) drawCane(c);
  for (const house of level.houses) drawHouse(house);

  // How many presents have popped into the sleigh so far (+1 for the golden one).
  const total = PRESENTS_TO_FIND + 1;
  const loaded = t < 3.5 ? 0 : Math.min(total, Math.floor(((t - 3.5) / 1.5) * total) + 1);

  // The elf: hops for joy, then jumps into the sleigh.
  const elfHome = { x: caneX + 55, y: cane.y };
  const spot = sleighSpot(t, land);
  const seat = { x: spot.x - 4, y: spot.y - 26 };
  let elfInSleigh = false;
  if (t < HOP_START) {
    const joy = t > LAND_TIME ? Math.abs(Math.sin(t * 6)) * 12 : 0;
    drawElf(game.choice, elfHome.x, elfHome.y - joy, 1, 0, joy > 0, 1);
  } else if (t < HOP_START + 1) {
    // Jump in an arc from where the elf stands into the sleigh seat.
    const k = t - HOP_START;
    const x = elfHome.x + (seat.x - elfHome.x) * k;
    const y = elfHome.y + (seat.y - elfHome.y) * k - Math.sin(k * Math.PI) * 70;
    drawElf(game.choice, x, y, 1, 0, true, 1);
  } else {
    elfInSleigh = true;
  }

  // The sleigh on its way out, or a tiny sleigh crossing the moon.
  if (t < MESSAGE_TIME + 1) {
    drawSleigh(spot.x, spot.y, 1, loaded, elfInSleigh, t);
  }
  if (t > MESSAGE_TIME) {
    const k = ((t - MESSAGE_TIME) % 7) / 7;
    drawSleigh(520 + k * 260, 170 - Math.sin(k * Math.PI) * 50, 0.32, total, true, t);
  }

  drawParticles();
  drawSnow();

  // "Ho ho ho!" speech bubble while the sleigh is parked.
  if (t > LAND_TIME && t < TAKEOFF) {
    const bx = spot.x + 30, by = spot.y - 125;
    ctx.fillStyle = "#ffffff";
    roundRect(bx - 110, by - 26, 220, 44, 14);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(bx - 10, by + 17);
    ctx.lineTo(bx + 4, by + 34);
    ctx.lineTo(bx + 12, by + 17);
    ctx.closePath();
    ctx.fill();
    ctx.font = "bold 18px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.fillStyle = "#d62839";
    ctx.fillText("Ho ho ho! You did it!", bx, by + 2);
  }

  // Santa's message fades in, one line after another.
  if (t > MESSAGE_TIME) {
    ctx.globalAlpha = clamp((t - MESSAGE_TIME) * 1.5, 0, 1);
    ctx.fillStyle = "rgba(10,15,40,0.7)";
    roundRect(40, 250, 560, 290, 20);
    ctx.fill();
    ctx.strokeStyle = "#ffd166";
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.globalAlpha = 1;
    SANTA_MESSAGE.forEach((line, i) => {
      const show = clamp((t - MESSAGE_TIME - 0.3 - i * 0.4) * 2, 0, 1);
      if (show <= 0) return;
      ctx.globalAlpha = show;
      const big = i === SANTA_MESSAGE.length - 1;
      text(line, 320, 295 + i * 36, big ? 30 : 21, big ? "#ff4d6d" : "#ffffff");
    });
    ctx.globalAlpha = clamp((t - MESSAGE_TIME - 3) * 2, 0, 1);
    text("~ Santa", 520, 520, 18, "#ffd166");
    ctx.globalAlpha = 1;
  }

  if (t > ENDING_DONE) {
    const name = ELVES[game.choice].name;
    text(name + " saved Christmas!", WIDTH / 2, 40, 26, "#ffd166");
    text("Space: play again   ·   Enter: pick a different elf", WIDTH / 2, 580, 18, "#dfe5ff");
  }
}

// Santa's sleigh, pulled by two reindeer. (x, y) is the bottom of the
// runners, under the middle of the sleigh. `loaded` is how many presents
// are in the back. The last one is the Golden Present, on top.
function drawSleigh(x, y, size, loaded, withElf, t) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size, size);
  const flying = t < LAND_TIME || t > TAKEOFF;

  // Reindeer out in front, then the reins from Santa's hands to them.
  drawReindeer(175, -6, flying, t + 0.5);
  drawReindeer(105, -6, flying, t);
  ctx.strokeStyle = "#8a4a14";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(36, -54); ctx.lineTo(118, -44);
  ctx.moveTo(36, -54); ctx.lineTo(188, -44);
  ctx.stroke();

  // The pile of presents in the back
  const total = PRESENTS_TO_FIND + 1;
  for (let i = 0; i < Math.min(loaded, total - 1); i++) {
    const col = i % 5, row = Math.floor(i / 5);
    drawPresent(-54 + col * 10 + (row % 2) * 5, -44 - row * 12, 12, PRESENT_COLORS[i % PRESENT_COLORS.length]);
  }
  if (loaded >= total) {
    const rows = Math.ceil((total - 1) / 5);
    drawGlow(-34, -48 - rows * 12, 26, "rgba(255,215,90,0.6)");
    drawPresent(-34, -48 - rows * 12, 18, "#e9b630");
  }

  // Your elf, riding along!
  if (withElf) drawElf(game.choice, -6, -22, 1, 0, false, 0.85);

  // Santa
  drawSanta(24, -26);

  // The sleigh itself: red with gold trim and a curly front.
  ctx.fillStyle = "#c1121f";
  ctx.beginPath();
  ctx.moveTo(-64, -46);
  ctx.lineTo(-62, -18);
  ctx.quadraticCurveTo(-60, -10, -48, -10);
  ctx.lineTo(34, -10);
  ctx.quadraticCurveTo(52, -12, 52, -34);
  ctx.quadraticCurveTo(54, -58, 40, -58);
  ctx.quadraticCurveTo(30, -56, 34, -44);
  ctx.lineTo(12, -32);
  ctx.lineTo(-64, -46);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = "#ffd166";
  ctx.lineWidth = 3;
  ctx.stroke();

  // Gold runners
  ctx.strokeStyle = "#ffd166";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-40, -10); ctx.lineTo(-40, -2);
  ctx.moveTo(20, -10); ctx.lineTo(20, -2);
  ctx.moveTo(-60, -2);
  ctx.lineTo(50, -2);
  ctx.quadraticCurveTo(66, -2, 62, -14);
  ctx.stroke();

  ctx.restore();
}

function drawSanta(x, y) {
  ctx.save();
  ctx.translate(x, y);
  // Red coat with a black belt and gold buckle
  ctx.fillStyle = "#d62839";
  ctx.beginPath();
  ctx.ellipse(0, -16, 15, 18, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#1b1f2e";
  ctx.fillRect(-15, -12, 30, 5);
  ctx.fillStyle = "#ffd166";
  ctx.fillRect(-3, -13, 6, 7);
  // Arm holding the reins
  ctx.strokeStyle = "#d62839";
  ctx.lineWidth = 6;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(6, -24);
  ctx.lineTo(13, -28);
  ctx.stroke();
  ctx.fillStyle = "#1b1f2e";
  ctx.beginPath(); ctx.arc(13, -28, 3.5, 0, Math.PI * 2); ctx.fill();
  // Face, rosy cheeks and a big white beard
  ctx.fillStyle = "#f5c9a0";
  ctx.beginPath(); ctx.arc(2, -42, 9, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#ffffff";
  ctx.beginPath(); ctx.ellipse(3, -33, 11, 10, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#f4978e";
  ctx.beginPath(); ctx.arc(7, -40, 2.5, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#222222";
  ctx.beginPath(); ctx.arc(5, -44, 1.4, 0, Math.PI * 2); ctx.fill();
  // Hat with a fluffy band and pom
  ctx.fillStyle = "#d62839";
  ctx.beginPath();
  ctx.moveTo(-8, -48);
  ctx.quadraticCurveTo(-4, -64, -16, -62);
  ctx.quadraticCurveTo(4, -62, 11, -48);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "#ffffff";
  roundRect(-10, -51, 22, 5, 2.5);
  ctx.fill();
  ctx.beginPath(); ctx.arc(-16, -62, 4, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

// A reindeer. When flying, its legs gallop through the air.
function drawReindeer(x, y, flying, t) {
  ctx.save();
  ctx.translate(x, y);
  const gallop = flying ? Math.sin(t * 12) * 0.5 : 0;
  // Legs
  ctx.strokeStyle = "#6b3e1f";
  ctx.lineWidth = 3;
  ctx.lineCap = "round";
  ctx.beginPath();
  for (const [hipX, swing] of [[-14, gallop], [-8, -gallop], [10, -gallop], [16, gallop]]) {
    ctx.moveTo(hipX, -22);
    ctx.lineTo(hipX + Math.sin(swing) * 12 - (flying ? 6 : 0), -22 + Math.cos(swing) * 20);
  }
  ctx.stroke();
  // Body and tail
  ctx.fillStyle = "#9c6b3c";
  ctx.beginPath(); ctx.ellipse(0, -28, 22, 10, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#ffffff";
  ctx.beginPath(); ctx.arc(-22, -32, 3.5, 0, Math.PI * 2); ctx.fill();
  // Neck and head
  ctx.fillStyle = "#9c6b3c";
  ctx.beginPath();
  ctx.moveTo(14, -34); ctx.lineTo(24, -48); ctx.lineTo(30, -44); ctx.lineTo(22, -28);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath(); ctx.ellipse(29, -48, 8, 6, 0.2, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#3b2414";
  ctx.beginPath(); ctx.arc(36, -46, 2.2, 0, Math.PI * 2); ctx.fill(); // nose
  ctx.fillStyle = "#111111";
  ctx.beginPath(); ctx.arc(30, -50, 1.3, 0, Math.PI * 2); ctx.fill(); // eye
  // Antlers
  ctx.strokeStyle = "#d9b98a";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(26, -53); ctx.lineTo(22, -66); ctx.lineTo(16, -70);
  ctx.moveTo(23, -62); ctx.lineTo(28, -68);
  ctx.moveTo(29, -54); ctx.lineTo(32, -66); ctx.lineTo(38, -70);
  ctx.stroke();
  // Red harness with a gold bell
  ctx.fillStyle = "#d62839";
  ctx.fillRect(10, -38, 4, 18);
  ctx.fillStyle = "#ffd166";
  ctx.beginPath(); ctx.arc(12, -20, 3, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}
