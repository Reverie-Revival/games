// MOONSHOT GARAGE — Steps 1 to 4
// Step 1: the Rocket Garage. Pick a thruster, a body, a fuel tank and fins.
//         Every part has stats, shown as bars from 0 to 10.
// Step 2: LAUNCH! The computer uses those stats (plus a few secret quirks) to
//         decide if the rocket reaches the moon. If it does, you watch it fly
//         and land. If not... KA-BOOM, and those parts are broken until you
//         earn coins to fix them.
// Step 3: the tiny moon course. Hop around, grab coins, reach the flag.
// Step 4: the trip home. Fire your thrusters to slow down before you
//         splash into the ocean. Parts that aren't tough enough break.
//
// How the code is organized:
//   1. Settings and parts      5. Drawing helpers        9. The flight
//   2. Your rocket + saving    6. Drawing the rocket    10. The explosion
//   3. The flight rules        7. Sky, space and moon   11. The moon course
//   4. Input                   8. The garage screen     12. The trip home
//                                                       13. Game loop

"use strict";

// ---------------------------------------------------------------------------
// 1. SETTINGS AND PARTS
// ---------------------------------------------------------------------------
const WIDTH = 800;
const HEIGHT = 600;
const SAVE_KEY = "moonshot-garage-save";

// The flight rules (section 3) use these numbers. Change them to make the
// moon easier or harder to reach.
const LIFT_PER_POWER = 2.5;  // each point of Power can lift 2.5 points of Weight
const MIN_STEERING = 3;      // a rocket needs this much Steering to fly straight
const TRIP_POWER = 200;      // bigger number = less fuel needed to reach the moon
const FIX_COST = 5;          // coins to fix one broken part

// The four kinds of parts, in the order they're listed on screen.
// `spare` is the part you always have lots of, so it never stays broken.
const SLOTS = [
  { key: "engine", label: "Thrusters", spare: "spark" },
  { key: "body",   label: "Body",      spare: "tin" },
  { key: "tank",   label: "Fuel Tank", spare: "keg" },
  { key: "fins",   label: "Fins",      spare: "wood" },
  { key: "chute",  label: "Parachute", spare: "nochute" },
];

// Every part. The stats are 0 to 10:
//   power = how hard it pushes     weight = how heavy it is
//   fuel  = how much fuel it holds steer  = how straight it flies
//   tough = how hard it is to break
//   slow  = how much a parachute slows your fall on the way home
// `nothing: true` marks the "no part here" choices (No Fins, No Parachute).
// SECRET quirks the garage never shows (section 3 uses them):
//   needsAir:   the engine stops in space, where there is no air
//   leaky:      the tank loses half its fuel on the way
//   efficiency: how far the engine goes on its fuel (1 is normal)
//   soggy:      it always breaks when it splashes into water (step 4)
const PARTS = [
  // Thrusters
  { id: "spark",  slot: "engine", name: "Spark Engine",  power: 6,  weight: 3, tough: 5, blurb: "Old, reliable and a little noisy." },
  { id: "jet",    slot: "engine", name: "Jet Turbine",   power: 9,  weight: 4, tough: 6, needsAir: true, blurb: "From a real airplane. SO much power!" },
  { id: "bottle", slot: "engine", name: "Pop Bottle",    power: 2,  weight: 1, tough: 2, efficiency: 0.5, blurb: "Shake it up and let it squirt." },
  { id: "twin",   slot: "engine", name: "Twin Blaster",  power: 10, weight: 5, tough: 6, efficiency: 0.8, blurb: "Two engines in one. Very thirsty." },
  // Bodies
  { id: "tin",       slot: "body", name: "Tin Can",        weight: 3, tough: 4, blurb: "A giant soup can. Mmm, tomato." },
  { id: "cardboard", slot: "body", name: "Cardboard Tube", weight: 1, tough: 1, soggy: true, blurb: "Super light. Hope it never gets wet..." },
  { id: "barrel",    slot: "body", name: "Steel Barrel",   weight: 6, tough: 9, blurb: "Nearly unbreakable. Also very heavy." },
  // Fuel tanks
  { id: "juice",   slot: "tank", name: "Juice Box",       fuel: 2, weight: 1, tough: 2, blurb: "Comes with a bendy straw." },
  { id: "keg",     slot: "tank", name: "Soda Keg",        fuel: 5, weight: 2, tough: 4, blurb: "Fizzy rocket fuel. Not for drinking!" },
  { id: "bigblue", slot: "tank", name: "Big Blue Tank",   fuel: 8, weight: 4, tough: 6, blurb: "Big, blue and full to the top." },
  { id: "patched", slot: "tank", name: "Patched-Up Tank", fuel: 8, weight: 2, tough: 2, leaky: true, blurb: "Holds lots of fuel. Ignore the tape." },
  // Fins
  { id: "nofins", slot: "fins", name: "No Fins",     nothing: true, blurb: "Nothing here. Lighter, at least." },
  { id: "wood",   slot: "fins", name: "Wooden Fins", steer: 3, weight: 1, tough: 3, blurb: "Cut from an old fence." },
  { id: "metal",  slot: "fins", name: "Metal Fins",  steer: 6, weight: 2, tough: 7, blurb: "Strong fins that hold a straight line." },
  // Parachutes (they pop open on the way home and slow your fall)
  { id: "nochute",  slot: "chute", name: "No Parachute",    nothing: true, blurb: "Who needs one? (You might!)" },
  { id: "umbrella", slot: "chute", name: "Umbrella",        slow: 2, weight: 0, tough: 1, blurb: "Keeps the rain off. Probably." },
  { id: "parachute", slot: "chute", name: "Parachute",      slow: 5, weight: 1, tough: 5, blurb: "A real parachute. Slows you way down." },
  { id: "giant",    slot: "chute", name: "Giant Parachute", slow: 8, weight: 2, tough: 6, blurb: "So big it could cover a house. Heavy, too." },
];

// Fill in 0 for any stat a part didn't list (and 1 for efficiency), so the
// math never sees "undefined".
for (const p of PARTS) {
  for (const stat of ["power", "weight", "fuel", "steer", "tough", "slow"]) p[stat] = p[stat] || 0;
  if (p.efficiency === undefined) p.efficiency = 1;
}

// Which stats to show for each kind of part.
const SLOT_STATS = {
  engine: ["power", "weight", "tough"],
  body:   ["weight", "tough"],
  tank:   ["fuel", "weight", "tough"],
  fins:   ["steer", "weight", "tough"],
  chute:  ["slow", "weight", "tough"],
};
const STAT_INFO = {
  power:  { label: "Power",     color: "#ff6b35" },
  weight: { label: "Weight",    color: "#b0a8c8" },
  fuel:   { label: "Fuel",      color: "#3ddc84" },
  steer:  { label: "Steering",  color: "#4cc9f0" },
  tough:  { label: "Toughness", color: "#ffd166" },
  slow:   { label: "Slowing",   color: "#c77dff" },
};

// ---------------------------------------------------------------------------
// 2. YOUR ROCKET + SAVING
// ---------------------------------------------------------------------------
// The rocket is just "which part id is in each slot".
// `broken` is a list of part ids you can't use until they're fixed.
const DEFAULT_ROCKET = { engine: "jet", body: "cardboard", tank: "patched", fins: "nofins", chute: "nochute" };

function partsFor(slotKey) { return PARTS.filter(p => p.slot === slotKey); }
function partById(id) { return PARTS.find(p => p.id === id); }
function isSpare(part) { return part.nothing || SLOTS.some(s => s.spare === part.id); }
function isBroken(part) { return broken.includes(part.id); }

let rocket = { ...DEFAULT_ROCKET };
let broken = [];
let coins = 0;

function load() {
  // try/catch: some browsers block saving (private windows). Then we just
  // start fresh instead of crashing.
  try {
    const saved = JSON.parse(localStorage.getItem(SAVE_KEY));
    if (saved && saved.rocket) {
      for (const s of SLOTS) {
        const p = partById(saved.rocket[s.key]);
        if (p && p.slot === s.key) rocket[s.key] = p.id;
      }
    }
    if (saved && Array.isArray(saved.broken)) broken = saved.broken.filter(id => partById(id));
    if (saved && Number.isFinite(saved.coins)) coins = saved.coins;
  } catch (e) { /* no save yet, or saving is blocked */ }
  swapOutBrokenParts();
}
function save() {
  try { localStorage.setItem(SAVE_KEY, JSON.stringify({ rocket, broken, coins })); } catch (e) { /* ignore */ }
}

// If a part in the rocket is broken, put the spare part in its place.
function swapOutBrokenParts() {
  for (const s of SLOTS) {
    if (broken.includes(rocket[s.key])) rocket[s.key] = s.spare;
  }
}

// Turn the ids into the actual part objects: { engine: {...}, body: {...}, ... }
function currentParts() {
  const out = {};
  for (const s of SLOTS) out[s.key] = partById(rocket[s.key]);
  return out;
}

// The whole rocket's stats, added up from its parts.
// Toughness is the LOWEST part's toughness: a rocket is only as tough as its
// weakest piece.
function rocketStats() {
  const parts = currentParts();
  const all = Object.values(parts);
  return {
    power:  parts.engine.power,
    weight: all.reduce((total, p) => total + p.weight, 0),
    fuel:   parts.tank.fuel,
    steer:  parts.fins.steer,
    slow:   parts.chute.slow,
    tough:  Math.min(...all.filter(p => !p.nothing).map(p => p.tough)),
  };
}

// Pressing an arrow moves to the next (or previous) part in that slot,
// skipping broken parts.
function cyclePart(slotKey, direction) {
  const list = partsFor(slotKey).filter(p => !isBroken(p));
  const index = list.findIndex(p => p.id === rocket[slotKey]);
  const next = list[(index + direction + list.length) % list.length];
  rocket[slotKey] = next.id;
  save();
}

// Spend coins to fix a broken part, so you can use it again.
function fixPart(id) {
  if (coins < FIX_COST) return;
  coins -= FIX_COST;
  broken = broken.filter(b => b !== id);
  save();
}

// ---------------------------------------------------------------------------
// 3. THE FLIGHT RULES
// ---------------------------------------------------------------------------
// The computer checks the rocket in the same order it would fly:
//   1. Lift off:  can the thrusters push more than the rocket weighs?
//   2. The sky:   does it have enough Steering to fly straight?
//   3. Space:     does the engine need air? (Secret! Space has no air.)
//   4. The trip:  is there enough fuel to get all the way there?
// The first rule it breaks is where it explodes.
function checkFlight(parts) {
  const stats = rocketStats();
  const lift = parts.engine.power * LIFT_PER_POWER;
  if (lift <= stats.weight) {
    return { ok: false, kind: "heavy", title: "Too heavy!",
      hint: `The ${parts.engine.name} pushed and pushed, but this rocket was too heavy to lift off.` };
  }
  if (stats.steer < MIN_STEERING) {
    return { ok: false, kind: "steer", title: "Spun out of control!",
      hint: "The rocket spun like a top. It couldn't fly in a straight line." };
  }
  if (parts.engine.needsAir) {
    return { ok: false, kind: "air", title: "The engine stopped in space!",
      hint: `The ${parts.engine.name} needs air to breathe, and there is no air in space.` };
  }
  // How far the fuel can carry it, as a percent of the way to the moon.
  // A leaky tank only delivers half its fuel. A heavy rocket burns more.
  const realFuel = parts.tank.fuel * (parts.tank.leaky ? 0.5 : 1);
  const reach = realFuel * parts.engine.efficiency * TRIP_POWER / stats.weight;
  if (reach < 100) {
    const hint = parts.tank.leaky
      ? `Drip, drip... the ${parts.tank.name} leaked! It ran dry ${Math.floor(reach)}% of the way there.`
      : `The fuel ran out ${Math.floor(reach)}% of the way to the moon.`;
    return { ok: false, kind: "fuel", reach, title: "Out of fuel!", hint };
  }
  return { ok: true, reach };
}

// ---------------------------------------------------------------------------
// 4. INPUT (clicks and taps)
// ---------------------------------------------------------------------------
// Buttons work like this: every frame, drawing a button also adds it to the
// `buttons` list. When you click, we check which button is under the pointer.
const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");
canvas.width = WIDTH;
canvas.height = HEIGHT;

let buttons = [];
let mouse = null;

// The canvas is shown bigger or smaller than 800x600, so convert the click
// position back into game pixels.
function toGame(e) {
  const r = canvas.getBoundingClientRect();
  return { x: (e.clientX - r.left) * WIDTH / r.width, y: (e.clientY - r.top) * HEIGHT / r.height };
}
function inside(p, b) { return p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h; }

// Fingers (or mouse buttons) held down that didn't press a button. The moon
// course uses these for its on-screen walk and jump buttons on a tablet.
const pointers = new Map();
let usedTouch = false;

canvas.addEventListener("pointerdown", e => {
  e.preventDefault();
  if (e.pointerType === "touch") usedTouch = true;
  const p = toGame(e);
  const hit = buttons.find(b => inside(p, b));
  if (hit) { hit.onClick(); return; }
  pointers.set(e.pointerId, p);
});
canvas.addEventListener("pointermove", e => {
  mouse = toGame(e);
  if (pointers.has(e.pointerId)) pointers.set(e.pointerId, mouse);
  canvas.style.cursor = buttons.some(b => inside(mouse, b)) ? "pointer" : "default";
});
window.addEventListener("pointerup", e => pointers.delete(e.pointerId));
window.addEventListener("pointercancel", e => pointers.delete(e.pointerId));

// Keys held down right now, like keys.ArrowLeft or keys.Space.
const keys = {};
window.addEventListener("keydown", e => {
  // Stop the arrow keys and space bar from scrolling the page.
  if (["Space", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(e.code)) e.preventDefault();
  keys[e.code] = true;
});
window.addEventListener("keyup", e => { keys[e.code] = false; });
// If the window loses focus, let go of everything (so you don't keep walking).
window.addEventListener("blur", () => {
  for (const k in keys) keys[k] = false;
  pointers.clear();
});

// ---------------------------------------------------------------------------
// 5. DRAWING HELPERS
// ---------------------------------------------------------------------------
function roundRect(x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
function shape(points) {
  ctx.beginPath();
  ctx.moveTo(points[0][0], points[0][1]);
  for (const [x, y] of points.slice(1)) ctx.lineTo(x, y);
  ctx.closePath();
  ctx.fill();
}
function circle(x, y, r, color) {
  ctx.fillStyle = color;
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
}
function drawCoin(x, y, r) {
  circle(x, y, r, "#f4b400");
  circle(x, y, r * 0.7, "#ffd166");
  ctx.fillStyle = "#f4b400";
  ctx.fillRect(x - r * 0.15, y - r * 0.45, r * 0.3, r * 0.9);
}
function text(str, x, y, size, color, align = "left", bold = true) {
  ctx.font = `${bold ? "bold " : ""}${size}px system-ui, -apple-system, sans-serif`;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.fillText(str, x, y);
}
// Text that wraps onto new lines when it gets wider than maxWidth.
function wrapText(str, x, y, maxWidth, size, color, lineHeight = size * 1.35) {
  ctx.font = `${size}px system-ui, -apple-system, sans-serif`;
  const words = str.split(" ");
  let line = "";
  for (const word of words) {
    const test = line ? line + " " + word : word;
    if (ctx.measureText(test).width > maxWidth && line) {
      text(line, x, y, size, color, "center", false);
      line = word;
      y += lineHeight;
    } else {
      line = test;
    }
  }
  text(line, x, y, size, color, "center", false);
  return y + lineHeight;
}
function button(label, x, y, w, h, onClick, color = "#4a5694", size = 18) {
  const hover = mouse && inside(mouse, { x, y, w, h });
  ctx.fillStyle = color;
  roundRect(x, y, w, h, 10);
  ctx.fill();
  if (hover) { ctx.fillStyle = "rgba(255,255,255,0.18)"; ctx.fill(); }
  text(label, x + w / 2, y + h / 2 + size * 0.36, size, "#fff", "center");
  buttons.push({ x, y, w, h, onClick });
}
// One stat bar: label on the left, a bar filled out of `max`, the number on the right.
function statBar(stat, value, x, y, w, max = 10) {
  const info = STAT_INFO[stat];
  text(info.label, x, y, 12, "#c3cbf5", "left", false);
  const barX = x + 72, barW = w - 100;
  ctx.fillStyle = "#151a33";
  roundRect(barX, y - 10, barW, 11, 5);
  ctx.fill();
  if (value > 0) {
    ctx.fillStyle = info.color;
    roundRect(barX, y - 10, Math.max(8, barW * Math.min(1, value / max)), 11, 5);
    ctx.fill();
  }
  text(String(value), x + w, y, 13, "#fff", "right");
}
function lerp(a, b, k) { return a + (b - a) * k; }
function clamp01(k) { return Math.max(0, Math.min(1, k)); }
function easeOut(k) { return 1 - (1 - k) * (1 - k); }
// Mix two colors given as [r, g, b].
function mixColor(c1, c2, k) {
  return `rgb(${c1.map((v, i) => Math.round(lerp(v, c2[i], k))).join(",")})`;
}

// ---------------------------------------------------------------------------
// 6. DRAWING THE ROCKET
// ---------------------------------------------------------------------------
// The rocket is drawn around (0, 0) at the bottom middle, with "up" being
// negative y. From top to bottom: nose (always the same red cone), body,
// fuel tank, thrusters. Fins stick out on the sides.
//   nose -205..-160   body -160..-90   tank -90..-50   thrusters -50..-20
// Options: flame (0 = off, 1 = full blast) and angle (to tip or spin it).
function drawRocket(parts, cx, baseY, scale, opts = {}) {
  ctx.save();
  ctx.translate(cx, baseY);
  ctx.scale(scale, scale);
  if (opts.angle) {               // spin around the middle of the rocket
    ctx.translate(0, -100);
    ctx.rotate(opts.angle);
    ctx.translate(0, 100);
  }
  if (opts.flame) drawFlame(parts.engine.id, opts.flame);
  drawEngine(parts.engine.id);
  drawTank(parts.tank.id);
  drawBody(parts.body.id);
  drawFins(parts.fins.id);
  drawChute(parts.chute.id, opts.chuteOpen || 0);
  // The nose cone
  ctx.fillStyle = "#e63946";
  ctx.beginPath();
  ctx.moveTo(-25, -160);
  ctx.quadraticCurveTo(-22, -192, 0, -205);
  ctx.quadraticCurveTo(22, -192, 25, -160);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

// Fire out of the bottom. It flickers by changing length a little each frame.
function drawFlame(engineId, power) {
  const flicker = 0.85 + Math.random() * 0.3;
  const length = (30 + 55 * power) * flicker;
  const nozzles = engineId === "twin" ? [-13, 13] : [0];
  const halfWidth = engineId === "twin" ? 9 : 15;
  const colors = engineId === "bottle" ? ["#d8fff0", "#ffffff"] : ["#ff7b00", "#ffe066"];
  for (const nx of nozzles) {
    for (const [color, size] of [[colors[0], 1], [colors[1], 0.55]]) {
      const w = halfWidth * size, len = length * size;
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(nx - w, -20);
      ctx.quadraticCurveTo(nx - w * 0.6, -20 + len * 0.6, nx, -20 + len);
      ctx.quadraticCurveTo(nx + w * 0.6, -20 + len * 0.6, nx + w, -20);
      ctx.closePath();
      ctx.fill();
    }
  }
}

function drawEngine(id) {
  if (id === "spark") {
    ctx.fillStyle = "#8a94a6";
    shape([[-14, -50], [14, -50], [20, -20], [-20, -20]]);
    ctx.fillStyle = "#5b6475";
    ctx.fillRect(-16, -40, 32, 5);
  } else if (id === "jet") {
    ctx.fillStyle = "#cfd6de";
    roundRect(-20, -50, 40, 30, 5); ctx.fill();
    ctx.fillStyle = "#e63946";
    ctx.fillRect(-20, -42, 40, 4);
    ctx.fillStyle = "#333a48";
    ctx.beginPath(); ctx.ellipse(0, -20, 17, 5, 0, 0, Math.PI * 2); ctx.fill();
  } else if (id === "bottle") {
    ctx.fillStyle = "rgba(80, 200, 120, 0.9)";
    roundRect(-14, -50, 28, 18, 4); ctx.fill();
    shape([[-14, -32], [14, -32], [6, -25], [-6, -25]]);
    ctx.fillStyle = "#e63946";
    ctx.fillRect(-6, -25, 12, 5);
  } else if (id === "twin") {
    ctx.fillStyle = "#5b6475";
    ctx.fillRect(-22, -50, 44, 6);
    ctx.fillStyle = "#8a94a6";
    shape([[-21, -44], [-5, -44], [-3, -20], [-24, -20]]);
    shape([[5, -44], [21, -44], [24, -20], [3, -20]]);
  }
}

function drawTank(id) {
  const looks = {
    juice:   { w: 40, color: "#ff9f1c", label: "JUICE" },
    keg:     { w: 46, color: "#b8c2cc", label: "FIZZ" },
    bigblue: { w: 52, color: "#2f6fde", label: "BIG" },
    patched: { w: 46, color: "#6aa84f", label: "" },
  };
  const t = looks[id];
  ctx.fillStyle = t.color;
  roundRect(-t.w / 2, -90, t.w, 40, 6); ctx.fill();
  ctx.fillStyle = "rgba(0,0,0,0.18)";
  ctx.fillRect(-t.w / 2, -84, t.w, 4);
  ctx.fillRect(-t.w / 2, -58, t.w, 4);
  if (t.label) text(t.label, 0, -65, 10, id === "keg" ? "#2f6fde" : "#fff", "center");
  if (id === "juice") {             // the bendy straw
    ctx.strokeStyle = "#ff5d8f"; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(18, -80); ctx.lineTo(30, -92); ctx.lineTo(30, -100); ctx.stroke();
  }
  if (id === "patched") {           // tape patches and a drip (a hint!)
    ctx.fillStyle = "#c9c9c9";
    ctx.save(); ctx.translate(-8, -70); ctx.rotate(0.6); ctx.fillRect(-12, -3, 24, 6); ctx.rotate(-1.2); ctx.fillRect(-12, -3, 24, 6); ctx.restore();
    circle(14, -44, 3, "#7fd3ff");
  }
}

function drawBody(id) {
  const looks = {
    tin:       { w: 50, color: "#c9d1dc" },
    cardboard: { w: 50, color: "#c99a62" },
    barrel:    { w: 56, color: "#5c6672" },
  };
  const b = looks[id];
  ctx.fillStyle = b.color;
  roundRect(-b.w / 2, -160, b.w, 70, 6); ctx.fill();
  if (id === "tin") {               // a soup label
    ctx.fillStyle = "#e63946";
    ctx.fillRect(-25, -112, 50, 14);
    text("SOUP", 0, -101, 10, "#fff", "center");
  } else if (id === "cardboard") {  // packing tape
    ctx.fillStyle = "rgba(255, 240, 200, 0.6)";
    ctx.fillRect(-25, -108, 50, 7);
  } else if (id === "barrel") {     // metal bands
    ctx.fillStyle = "#3d454f";
    ctx.fillRect(-28, -152, 56, 6);
    ctx.fillRect(-28, -104, 56, 6);
  }
  // The round window everyone gets
  circle(0, -134, 11, "#9fe3ff");
  ctx.strokeStyle = "#3b4252"; ctx.lineWidth = 3; ctx.stroke();
  circle(-4, -138, 3, "#fff");
}

// The parachute. Packed, it's a little bundle on the nose. Open (0 to 1, so
// it can grow as it pops out), it's a big canopy with strings.
const CHUTE_LOOKS = {
  umbrella:  { size: 45, colors: ["#ff5d8f", "#ff5d8f"] },
  parachute: { size: 70, colors: ["#e63946", "#ffffff"] },
  giant:     { size: 95, colors: ["#ff9f1c", "#ffffff"] },
};
function drawChute(id, open) {
  const look = CHUTE_LOOKS[id];
  if (!look) return;
  if (open <= 0) {                               // packed up on the nose
    if (id === "umbrella") {
      ctx.strokeStyle = "#ff5d8f"; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(0, -200); ctx.lineTo(0, -232); ctx.stroke();
      ctx.beginPath(); ctx.arc(-5, -232, 5, 0, Math.PI, true); ctx.stroke();
    } else {
      ctx.fillStyle = look.colors[0];
      roundRect(-9, -222, 18, 18, 4); ctx.fill();
    }
    return;
  }
  const r = look.size * open, top = -205 - 70 * open;
  ctx.strokeStyle = "rgba(255,255,255,0.8)"; ctx.lineWidth = 1.5;
  ctx.beginPath();
  for (const x of [-r, -r / 2, r / 2, r]) { ctx.moveTo(x, top); ctx.lineTo(x * 0.15, -195); }
  ctx.stroke();
  // The canopy: a half-circle with stripes
  ctx.save();
  ctx.beginPath(); ctx.ellipse(0, top, r, r * 0.6, 0, Math.PI, 0); ctx.closePath(); ctx.clip();
  for (let i = 0; i < 6; i++) {
    ctx.fillStyle = look.colors[i % 2];
    ctx.fillRect(-r + i * r / 3, top - r, r / 3, r);
  }
  ctx.restore();
  if (id === "umbrella") {                       // polka dots and a handle
    for (const [dx, dy] of [[-0.5, -0.25], [0.1, -0.45], [0.55, -0.2]]) circle(dx * r, top + dy * r, 4, "#ffffff");
  }
}

function drawFins(id) {
  if (id === "nofins") return;
  ctx.fillStyle = id === "wood" ? "#a0522d" : "#9aa3b2";
  for (const side of [-1, 1]) {    // draw the right fin, then flip for the left
    shape([[side * 24, -100], [side * 46, -46], [side * 46, -28], [side * 24, -50]]);
  }
}

// ---------------------------------------------------------------------------
// 7. SKY, SPACE AND MOON
// ---------------------------------------------------------------------------
// Stars are picked at random once, then drawn in the same places every frame.
const STARS = Array.from({ length: 120 }, () => ({
  x: Math.random() * WIDTH, y: Math.random() * HEIGHT, r: Math.random() * 1.4 + 0.4,
}));
function drawStars(alpha, scroll = 0) {
  ctx.fillStyle = `rgba(255,255,255,${alpha})`;
  for (const s of STARS) {
    const y = (s.y + scroll * s.r) % HEIGHT;   // bigger stars move faster
    ctx.fillRect(s.x, y, s.r, s.r);
  }
}
function drawEarth(x, y, r) {
  circle(x, y, r * 1.06, "rgba(120,190,255,0.25)");   // glowy air around it
  circle(x, y, r, "#2f7ed8");
  ctx.save();
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.clip();
  circle(x - r * 0.35, y - r * 0.2, r * 0.4, "#3fae5a");
  circle(x + r * 0.4, y + r * 0.3, r * 0.3, "#3fae5a");
  circle(x + r * 0.1, y - r * 0.6, r * 0.18, "#ffffff");
  ctx.restore();
}
function drawMoonBall(x, y, r) {
  circle(x, y, r, "#cfd2d8");
  circle(x - r * 0.3, y - r * 0.25, r * 0.18, "#aeb2ba");
  circle(x + r * 0.35, y + r * 0.1, r * 0.25, "#aeb2ba");
  circle(x - r * 0.1, y + r * 0.45, r * 0.12, "#aeb2ba");
}

// The sky during takeoff. `alt` goes from 0 (on the ground) to 1 (space).
// `camY` is how far the camera has followed the rocket up.
const CLOUDS = [
  { x: 130, h: 300 }, { x: 620, h: 480 }, { x: 320, h: 700 },
  { x: 680, h: 950 }, { x: 160, h: 1150 },
];
function drawSky(alt, camY) {
  const sky = ctx.createLinearGradient(0, 0, 0, HEIGHT);
  sky.addColorStop(0, mixColor([110, 190, 255], [5, 7, 25], alt));
  sky.addColorStop(1, mixColor([200, 235, 255], [16, 22, 55], alt));
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);
  drawStars(clamp01((alt - 0.4) / 0.6));

  for (const c of CLOUDS) {
    const y = 470 - c.h + camY;
    if (y < -60 || y > HEIGHT + 60) continue;
    for (const [dx, dy, r] of [[0, 0, 28], [30, 6, 22], [-30, 6, 22], [12, -14, 20]]) {
      circle(c.x + dx, y + dy, r, "rgba(255,255,255,0.9)");
    }
  }

  // The ground, the launch pad and the tower (they slide down as we go up)
  const groundY = 470 + camY;
  if (groundY < HEIGHT) {
    ctx.fillStyle = "#4caf50";
    ctx.fillRect(0, groundY, WIDTH, HEIGHT);
    ctx.fillStyle = "#59607f";
    ctx.fillRect(340, groundY, 120, 14);
    ctx.strokeStyle = "#c0392b"; ctx.lineWidth = 4;
    ctx.strokeRect(480, groundY - 230, 22, 230);
    for (let y = groundY - 230; y < groundY; y += 23) {
      ctx.beginPath(); ctx.moveTo(480, y); ctx.lineTo(502, y + 23); ctx.stroke();
    }
  }
}

// Space between the Earth and the moon. `k` goes from 0 (just left) to 1 (arrived).
function drawSpace(k) {
  ctx.fillStyle = "#05071a";
  ctx.fillRect(0, 0, WIDTH, HEIGHT);
  drawStars(1, now * 60);
  drawEarth(400, 680 + k * 260, 240 - k * 180);    // Earth shrinks behind us
  drawMoonBall(400, 40 + k * 20, 20 + k * 150);    // the moon grows ahead
}

// The moon's surface, with the Earth far away in the sky.
function drawMoonSurface() {
  ctx.fillStyle = "#05071a";
  ctx.fillRect(0, 0, WIDTH, HEIGHT);
  drawStars(1);
  drawEarth(650, 110, 45);
  ctx.fillStyle = "#b9bdc6";
  ctx.beginPath();
  ctx.moveTo(0, 470);
  for (let x = 0; x <= WIDTH; x += 40) ctx.lineTo(x, 470 + Math.sin(x * 0.03) * 6);
  ctx.lineTo(WIDTH, HEIGHT); ctx.lineTo(0, HEIGHT);
  ctx.closePath(); ctx.fill();
  for (const [x, y, r] of [[120, 520, 30], [610, 540, 40], [300, 560, 18], [720, 500, 14]]) {
    ctx.fillStyle = "#9da2ad";
    ctx.beginPath(); ctx.ellipse(x, y, r, r * 0.35, 0, 0, Math.PI * 2); ctx.fill();
  }
}

// ---------------------------------------------------------------------------
// 8. THE GARAGE SCREEN
// ---------------------------------------------------------------------------
function drawGarage() {
  // Background wall and floor
  const wall = ctx.createLinearGradient(0, 0, 0, HEIGHT);
  wall.addColorStop(0, "#1d2340");
  wall.addColorStop(1, "#2b3358");
  ctx.fillStyle = wall;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);
  ctx.fillStyle = "#3a4166";
  ctx.fillRect(420, 470, 380, 130);

  text("Moonshot Garage", 24, 44, 30, "#ffd166");
  text("Pick your parts. Will your rocket reach the moon?", 24, 68, 14, "#c3cbf5", "left", false);
  drawCoin(722, 36, 13);
  text(String(coins), 742, 44, 24, "#ffd166", "left");

  // Left side: one card per kind of part, with arrows to switch parts.
  const parts = currentParts();
  SLOTS.forEach((slot, i) => {
    const y = 84 + i * 84;
    const part = parts[slot.key];
    ctx.fillStyle = "#262d52";
    roundRect(20, y, 380, 80, 12); ctx.fill();

    button("◀", 28, y + 6, 34, 34, () => cyclePart(slot.key, -1), "#4a5694", 16);
    button("▶", 358, y + 6, 34, 34, () => cyclePart(slot.key, 1), "#4a5694", 16);
    text(slot.label.toUpperCase(), 210, y + 17, 11, "#9aa6e0", "center");
    text(part.name, 210, y + 36, 17, "#fff", "center");

    // This part's own stat bars, side by side.
    const stats = SLOT_STATS[slot.key];
    stats.forEach((stat, j) => statBar(stat, part[stat], 32 + j * 124, y + 57, 116));
    text(part.blurb, 210, y + 74, 11, "#9aa6e0", "center", false);
  });

  // Middle: the rocket on its launch pad.
  ctx.fillStyle = "#59607f";
  ctx.fillRect(445, 470, 120, 12);
  drawRocket(parts, 505, 470, 1.45);

  // Right side: the whole rocket's stats.
  ctx.fillStyle = "#262d52";
  roundRect(600, 84, 182, 296, 12); ctx.fill();
  text("YOUR ROCKET", 691, 110, 14, "#ffd166", "center");
  const total = rocketStats();
  statBar("power",  total.power,  612, 142, 160);
  statBar("weight", total.weight, 612, 176, 160, 20);   // weight can go up to 20
  statBar("fuel",   total.fuel,   612, 210, 160);
  statBar("steer",  total.steer,  612, 244, 160);
  statBar("slow",   total.slow,   612, 278, 160);
  statBar("tough",  total.tough,  612, 312, 160);
  text("Weight is all parts added.", 691, 346, 11, "#9aa6e0", "center", false);
  text("Toughness = weakest part.", 691, 362, 11, "#9aa6e0", "center", false);

  // Broken parts you can't use right now, each with a Fix button.
  if (broken.length) {
    text(`BROKEN PARTS (fix: ${FIX_COST} coins)`, 691, 402, 11, "#ff8a80", "center");
    broken.slice(0, 4).forEach((id, i) => {
      const y = 410 + i * 21;
      text(partById(id).name, 604, y + 14, 12, "#ffb4ab", "left", false);
      if (coins >= FIX_COST) button("Fix", 740, y, 42, 18, () => fixPart(id), "#2e7d4f", 11);
    });
    if (broken.length > 4) text(`+ ${broken.length - 4} more (fix these first)`, 691, 498, 11, "#ffb4ab", "center", false);
  }

  button("LAUNCH!", 600, 500, 182, 56, startFlight, "#ef6c00", 24);
}

// ---------------------------------------------------------------------------
// 9. THE FLIGHT
// ---------------------------------------------------------------------------
// The flight is a timeline. `flight.t` counts seconds since you pressed
// LAUNCH, and rocketPose() works out where the rocket is at that moment:
//   0 - 1.5 s   countdown on the pad
//   1.5 - 5 s   climbing through the sky
//   5 - 9 s     flying through space
//   9 - 12 s    landing on the moon
// A rocket that fails stops at its failTime and explodes there instead.
let scene = "garage";   // "garage", "flight", "moon" or "home"
let flight = null;

function startFlight() {
  const parts = currentParts();
  const result = checkFlight(parts);
  let failTime = null;
  if (!result.ok) {
    if (result.kind === "heavy") failTime = 3.5;
    if (result.kind === "steer") failTime = 3.6;
    if (result.kind === "air")   failTime = 6.3;
    if (result.kind === "fuel")  failTime = 5 + 4 * result.reach / 100 + 0.8;
  }
  flight = { parts, result, failTime, t: 0, exploded: false, pieces: [], boomPose: null, newlyBroken: [] };
  scene = "flight";
}

function rocketPose(t) {
  const f = flight;
  const kind = f.result.ok ? null : f.result.kind;

  // Countdown, and the "too heavy" rocket that never leaves the pad.
  if (t < 1.5 || kind === "heavy") {
    const straining = kind === "heavy" && t >= 1.5;
    return {
      scene: "sky", alt: 0, camY: 0, scale: 0.9,
      x: 400 + (straining ? (Math.random() - 0.5) * 5 : 0), y: 470,
      flame: straining ? 0.35 : (t > 1.2 ? 0.3 : 0), angle: 0,
    };
  }
  // Climbing through the sky. The rocket rises up the screen, then the
  // camera follows it (camY) so the ground slides away below.
  if (t < 5) {
    const alt = (t - 1.5) / 3.5;
    const height = alt * 1400;
    const pose = {
      scene: "sky", alt, camY: Math.max(0, height - 220), scale: 0.9,
      x: 400, y: 470 - Math.min(height, 220), flame: 1, angle: 0,
    };
    if (kind === "steer" && t > 2.6) {           // wobble, then spin
      const s = t - 2.6;
      pose.angle = s * s * 4;
      pose.x += s * 40;
    }
    return pose;
  }
  // Flying through space. (A rocket that runs out of fuel stays in space.)
  if (t < 9 || kind === "fuel") {
    const k = (t - 5) / 4;
    const pose = { scene: "space", k, scale: 0.8, x: 400, y: 440, flame: 1, angle: 0 };
    if (kind === "air" && t > 5.4) {             // the engine coughs and stops
      pose.flame = t < 5.7 && Math.random() < 0.5 ? 0.6 : 0;
      pose.y += (t - 5.4) * 50;
      pose.angle = (t - 5.4) * 0.6;
    }
    if (kind === "fuel" && t > f.failTime - 0.8) { // out of fuel: drifting
      const s = t - (f.failTime - 0.8);
      pose.k = (f.failTime - 0.8 - 5) / 4;       // the moon stops getting closer
      pose.flame = 0;
      pose.y += s * 50;
      pose.angle = s * 0.6;
    }
    return pose;
  }
  // Landing on the moon: drop in fast, slow down, touch down gently.
  const k = clamp01((t - 9) / 3);
  return {
    scene: "moon", scale: 0.8, x: 400,
    y: lerp(60, 470, easeOut(k)), flame: k < 1 ? 0.5 : 0, angle: 0,
  };
}

function updateFlight(dt) {
  const f = flight;
  f.t += dt;

  // The moment it fails: KA-BOOM, and the parts break.
  if (f.failTime !== null && !f.exploded && f.t >= f.failTime) {
    f.exploded = true;
    f.boomPose = rocketPose(f.failTime);
    breakParts();
    f.pieces = makeExplosionPieces();
  }
  movePieces(f.pieces, dt);
}

function drawFlight() {
  const f = flight;
  const pose = f.exploded ? f.boomPose : rocketPose(f.t);

  if (pose.scene === "sky") drawSky(pose.alt, pose.camY);
  else if (pose.scene === "space") drawSpace(pose.k);
  else drawMoonSurface();

  if (!f.exploded) {
    drawRocket(f.parts, pose.x, pose.y, pose.scale, { flame: pose.flame, angle: pose.angle });
  } else {
    drawExplosion(pose.x, pose.y - 100 * pose.scale, f.t - f.failTime, f.pieces, "KA-BOOM!");
  }

  // Countdown numbers
  if (f.t < 1.5) {
    const n = 3 - Math.floor(f.t / 0.5);
    text(String(n), 400, 200, 90, "#ffffff", "center");
  } else if (f.t < 2.2 && !(f.result.kind === "heavy")) {
    text("LIFTOFF!", 400, 200, 60, "#ffd166", "center");
  }

  // How far along the trip we are (a bar at the top during space).
  if (pose.scene === "space" && !f.exploded) {
    text("TRIP TO THE MOON", 400, 30, 13, "#c3cbf5", "center");
    ctx.fillStyle = "#151a33"; roundRect(250, 38, 300, 12, 6); ctx.fill();
    ctx.fillStyle = "#3ddc84"; roundRect(250, 38, Math.max(10, 300 * pose.k), 12, 6); ctx.fill();
  }

  // The end of the flight: a panel with what happened.
  if (f.result.ok && f.t >= 12.5) drawSuccessPanel();
  if (f.exploded && f.t >= f.failTime + 1.8) drawFailPanel();
}

function drawSuccessPanel() {
  ctx.fillStyle = "rgba(10, 14, 40, 0.88)";
  roundRect(170, 130, 460, 210, 16); ctx.fill();
  text("You made it to the Moon!", 400, 180, 30, "#ffd166", "center");
  wrapText("Perfect landing! Now hop around the moon and grab as many coins as you can.",
    400, 218, 400, 16, "#e3e8ff");
  button("Explore the Moon!", 290, 276, 220, 46, () => startCourse(flight.parts), "#ef6c00");
}

function drawFailPanel() {
  const f = flight;
  ctx.fillStyle = "rgba(10, 14, 40, 0.9)";
  roundRect(150, 90, 500, 420, 16); ctx.fill();
  text("KA-BOOM!", 400, 140, 40, "#ff7b00", "center");
  text(f.result.title, 400, 175, 20, "#ffd166", "center");
  let y = wrapText(f.result.hint, 400, 205, 430, 15, "#e3e8ff");

  y += 8;
  if (f.newlyBroken.length) {
    text("These parts broke:", 400, y, 15, "#ff8a80", "center");
    y += 22;
    for (const part of f.newlyBroken) { text(part.name, 400, y, 15, "#ffb4ab", "center", false); y += 20; }
    y = wrapText("You can't use them until you fix them with coins. Reach the moon to collect coins!", 400, y + 4, 430, 13, "#c3cbf5");
  } else {
    y = wrapText("Good news: these were all spare parts. You have lots of those!", 400, y, 430, 14, "#c3cbf5");
  }
  wrapText("Don't worry, the astronaut parachuted out safely!", 400, y + 4, 430, 13, "#9fe3ff");
  button("Back to Garage", 300, 446, 200, 46, goToGarage, "#3d6df2");
}

function goToGarage() {
  scene = "garage";
  flight = null;
}

// ---------------------------------------------------------------------------
// 10. THE EXPLOSION
// ---------------------------------------------------------------------------
// Every part in the rocket breaks, except spare parts (you always have more).
function breakParts() {
  const f = flight;
  for (const part of Object.values(f.parts)) {
    if (!isSpare(part) && !isBroken(part)) {
      broken.push(part.id);
      f.newlyBroken.push(part);
    }
  }
  swapOutBrokenParts();   // put spares in the garage rocket
  save();
}

// Bits of rocket that fly out in every direction.
function makeExplosionPieces() {
  const pieces = [];
  const colors = ["#e63946", "#8a94a6", "#ffd166", "#c9d1dc", "#ff7b00", "#2f6fde"];
  for (let i = 0; i < 26; i++) {
    const angle = Math.random() * Math.PI * 2;
    const speed = 120 + Math.random() * 260;
    pieces.push({
      x: 0, y: 0, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed - 80,
      size: 6 + Math.random() * 10, color: colors[i % colors.length],
      spin: 0, vSpin: (Math.random() - 0.5) * 12,
    });
  }
  return pieces;
}
function movePieces(pieces, dt) {
  for (const p of pieces) {
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += 220 * dt;                // pieces fall after flying out
    p.spin += p.vSpin * dt;
  }
}

// Draws a boom centered on (cx, cy). `age` is seconds since it went off.
function drawExplosion(cx, cy, age, pieces, word) {
  // A big puffy fireball that grows, then fades away.
  const grow = easeOut(clamp01(age / 0.5));
  const fade = 1 - clamp01((age - 0.6) / 1.2);
  if (fade > 0) {
    ctx.globalAlpha = fade;
    circle(cx, cy, 120 * grow, "#ff7b00");
    circle(cx, cy, 85 * grow, "#ffd166");
    circle(cx, cy, 45 * grow, "#ffffff");
    for (let i = 0; i < 8; i++) {                       // puffs around the edge
      const a = i * Math.PI / 4;
      circle(cx + Math.cos(a) * 110 * grow, cy + Math.sin(a) * 110 * grow, 30 * grow, "#ff9f1c");
    }
    ctx.globalAlpha = 1;
  }

  // The flying pieces.
  for (const p of pieces) {
    ctx.save();
    ctx.translate(cx + p.x, cy + p.y);
    ctx.rotate(p.spin);
    ctx.fillStyle = p.color;
    ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size);
    ctx.restore();
  }

  // The astronaut floating down on a little parachute.
  if (age > 0.6) {
    const ax = cx - 140 + age * 15, ay = cy - 60 + age * 30;
    ctx.fillStyle = "#ff5d8f";
    ctx.beginPath(); ctx.arc(ax, ay - 30, 22, Math.PI, 0); ctx.fill();
    ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(ax - 22, ay - 30); ctx.lineTo(ax, ay);
    ctx.moveTo(ax + 22, ay - 30); ctx.lineTo(ax, ay);
    ctx.stroke();
    circle(ax, ay + 4, 8, "#ffffff");                   // helmet
    circle(ax + 2, ay + 4, 4, "#4cc9f0");               // visor
  }

  if (age < 1.8) text(word, cx, cy - 130, 44, "#ffffff", "center");
}

// ---------------------------------------------------------------------------
// 11. THE MOON COURSE
// ---------------------------------------------------------------------------
// A tiny side-scrolling course. The moon has low gravity, so jumps are big
// and floaty. Fall in a crater and you pop back to where you last stood.
const WALK_SPEED = 220;
const JUMP_SPEED = 480;
const COURSE_GRAVITY = 900;  // lower = floatier jumps
const BOUNCE_SPEED = 720;    // how high the bounce pad throws you

// The course is 1600 pixels wide (two screens). Every solid thing is a
// rectangle: x and y are its top-left corner, w and h its size.
// The ground is at y = 500. The gaps between ground pieces are craters.
const COURSE = {
  width: 1600,
  solids: [
    { x: 0,    y: 500, w: 460, h: 100 },   // ground 1
    { x: 560,  y: 500, w: 420, h: 100 },   // ground 2 (after crater 1)
    { x: 700,  y: 455, w: 56,  h: 45 },    // a moon boulder to hop over
    { x: 1020, y: 410, w: 80,  h: 16 },    // a floating rock over crater 2
    { x: 1140, y: 500, w: 460, h: 100 },   // ground 3
    { x: 1320, y: 320, w: 110, h: 16 },    // a high ledge (use the bounce pad!)
  ],
  bouncePad: { x: 1220, y: 488, w: 50, h: 12 },
  coins: [
    [180, 465], [220, 465], [260, 465],     // easy ones to start
    [490, 420], [510, 400], [530, 420],     // over crater 1
    [650, 465], [728, 415], [830, 465],     // around the boulder
    [1060, 375],                            // on the floating rock
    [1245, 330], [1245, 270],               // above the bounce pad
    [1350, 290], [1400, 290],               // on the high ledge
    [1500, 465],                            // by the flag
  ],
  flagX: 1540,
};

let course = null;

// On-screen buttons for tablets, in screen pixels.
const TOUCH_ZONES = {
  left:  { x: 20,  y: 510, w: 76, h: 70 },
  right: { x: 106, y: 510, w: 76, h: 70 },
  jump:  { x: 704, y: 510, w: 76, h: 70 },
};
function touchHeld(name) {
  for (const p of pointers.values()) if (inside(p, TOUCH_ZONES[name])) return true;
  return false;
}

function startCourse(parts) {
  course = {
    parts,                                   // so we can draw your rocket
    x: 110, y: 462, w: 24, h: 38,            // the astronaut's box
    vx: 0, vy: 0, onGround: false, face: 1, walkT: 0,
    safeX: 110, safeY: 462,                  // the last place you stood
    coins: COURSE.coins.map(([x, y]) => ({ x, y, got: false })),
    collected: 0, camX: 0, done: false, note: null, padSquish: 0, t: 0,
  };
  flight = null;
  scene = "moon";
}

// Do two rectangles overlap?
function overlaps(a, b) {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

function updateCourse(dt) {
  const p = course;
  p.t += dt;
  p.padSquish = Math.max(0, p.padSquish - dt);
  if (p.note) { p.note.timeLeft -= dt; if (p.note.timeLeft <= 0) p.note = null; }
  if (p.done) return;

  // Walking left and right
  let dir = 0;
  if (keys.ArrowLeft || keys.KeyA || touchHeld("left")) dir -= 1;
  if (keys.ArrowRight || keys.KeyD || touchHeld("right")) dir += 1;
  p.vx = dir * WALK_SPEED;
  if (dir) p.face = dir;
  if (dir && p.onGround) p.walkT += dt;

  // Jumping (only when your feet are on something)
  if ((keys.Space || keys.ArrowUp || keys.KeyW || touchHeld("jump")) && p.onGround) {
    p.vy = -JUMP_SPEED;
    p.onGround = false;
  }
  p.vy = Math.min(p.vy + COURSE_GRAVITY * dt, 900);

  // Move sideways first, and if we walked into something, step back out.
  p.x += p.vx * dt;
  for (const s of COURSE.solids) {
    if (!overlaps(p, s)) continue;
    if (p.vx > 0) p.x = s.x - p.w;
    else if (p.vx < 0) p.x = s.x + s.w;
  }
  p.x = Math.max(0, Math.min(COURSE.width - p.w, p.x));

  // Then move up or down, and land on (or bonk our head on) things.
  p.y += p.vy * dt;
  p.onGround = false;
  for (const s of COURSE.solids) {
    if (!overlaps(p, s)) continue;
    if (p.vy > 0) {
      p.y = s.y - p.h; p.vy = 0; p.onGround = true;
      // Remember this spot, but a step away from the edge, so falling in
      // a crater never puts you back right at the edge again.
      const minX = s.x + 20, maxX = s.x + s.w - p.w - 20;
      p.safeX = minX <= maxX ? Math.max(minX, Math.min(maxX, p.x)) : s.x + (s.w - p.w) / 2;
      p.safeY = p.y;
    } else if (p.vy < 0) {
      p.y = s.y + s.h; p.vy = 0;
    }
  }

  // The bounce pad throws you way up high.
  if (p.vy >= 0 && overlaps(p, COURSE.bouncePad)) {
    p.vy = -BOUNCE_SPEED;
    p.onGround = false;
    p.padSquish = 0.25;
  }

  // Grab any coin you touch.
  for (const c of p.coins) {
    if (!c.got && overlaps(p, { x: c.x - 10, y: c.y - 10, w: 20, h: 20 })) {
      c.got = true;
      p.collected++;
    }
  }

  // Fell into a crater? Pop back to the last place you stood. No harm done.
  if (p.y > 650) {
    p.x = p.safeX; p.y = p.safeY; p.vy = 0;
    p.note = { text: "Whoops! Back you go.", timeLeft: 1.5 };
  }

  // Touch the flag to finish. Your coins are added and saved.
  if (p.x + p.w >= COURSE.flagX) {
    p.done = true;
    coins += p.collected;
    save();
  }

  // The camera follows you, but stops at the ends of the course.
  p.camX = Math.max(0, Math.min(COURSE.width - WIDTH, p.x - 300));
}

function drawCourse() {
  const p = course;

  // The sky: black, with stars and the far-away Earth (it moves a little
  // as you walk, which makes it feel very far away).
  ctx.fillStyle = "#05071a";
  ctx.fillRect(0, 0, WIDTH, HEIGHT);
  drawStars(1);
  drawEarth(640 - p.camX * 0.05, 110, 45);

  // Everything in the course moves with the camera.
  ctx.save();
  ctx.translate(-p.camX, 0);

  for (const s of COURSE.solids) {
    if (s.y === 500) {                       // ground
      ctx.fillStyle = "#b9bdc6";
      ctx.fillRect(s.x, s.y, s.w, s.h);
      ctx.fillStyle = "#d5d8de";
      ctx.fillRect(s.x, s.y, s.w, 6);
      ctx.fillStyle = "#9da2ad";               // little craters for looks
      for (let x = s.x + 60; x < s.x + s.w - 30; x += 140) {
        ctx.beginPath(); ctx.ellipse(x, s.y + 40, 22, 7, 0, 0, Math.PI * 2); ctx.fill();
      }
    } else {                                 // rocks and ledges
      ctx.fillStyle = "#8f949e";
      roundRect(s.x, s.y, s.w, s.h, 8); ctx.fill();
      ctx.fillStyle = "#a9aeb8";
      roundRect(s.x + 4, s.y + 2, s.w - 8, 5, 3); ctx.fill();
    }
  }

  // The bounce pad (it squishes when you use it)
  const pad = COURSE.bouncePad;
  const squish = p.padSquish > 0 ? 5 : 0;
  ctx.fillStyle = "#9b5de5";
  roundRect(pad.x, pad.y + squish, pad.w, pad.h - squish, 5); ctx.fill();
  text("BOING", pad.x + pad.w / 2, pad.y - 6, 10, "#c9a7ff", "center");

  // Your rocket, parked where you landed
  drawRocket(p.parts, 60, 500, 0.55);

  // The finish flag
  ctx.fillStyle = "#dfe3ea";
  ctx.fillRect(COURSE.flagX + 10, 380, 4, 120);
  ctx.fillStyle = "#ffd166";
  shape([[COURSE.flagX + 14, 382], [COURSE.flagX + 54, 397], [COURSE.flagX + 14, 412]]);

  // Coins bob up and down a little
  for (const c of p.coins) {
    if (!c.got) drawCoin(c.x, c.y + Math.sin(now * 3 + c.x) * 3, 9);
  }

  drawAstronaut(p);
  ctx.restore();

  // Coin counter, help text, tablet buttons and messages
  drawCoin(30, 30, 12);
  text(`${p.collected} / ${COURSE.coins.length}`, 50, 38, 22, "#ffd166");
  if (p.t < 6) text("← → to walk, Space to jump. Reach the flag!", 400, 36, 16, "#c3cbf5", "center", false);
  if (usedTouch) {
    for (const [name, z] of Object.entries(TOUCH_ZONES)) {
      ctx.fillStyle = touchHeld(name) ? "rgba(255,255,255,0.35)" : "rgba(255,255,255,0.15)";
      roundRect(z.x, z.y, z.w, z.h, 14); ctx.fill();
      text({ left: "◀", right: "▶", jump: "JUMP" }[name], z.x + z.w / 2, z.y + 43, name === "jump" ? 16 : 26, "#fff", "center");
    }
  }
  if (p.note) text(p.note.text, 400, 200, 24, "#ffffff", "center");

  if (p.done) {
    ctx.fillStyle = "rgba(10, 14, 40, 0.9)";
    roundRect(190, 150, 420, 240, 16); ctx.fill();
    text("Course complete!", 400, 200, 30, "#ffd166", "center");
    text(`You found ${p.collected} of ${COURSE.coins.length} coins.`, 400, 238, 18, "#e3e8ff", "center", false);
    drawCoin(372, 270, 11);
    text(`You have ${coins}`, 390, 277, 18, "#ffd166", "left");
    text("Now fly home and splash down in the ocean!", 400, 310, 14, "#c3cbf5", "center", false);
    button("Fly Home", 300, 326, 200, 46, () => startHome(p.parts), "#3d6df2");
  }
}

// The astronaut: a white suit, a round helmet with a blue visor, a backpack,
// and legs that swing while walking.
function drawAstronaut(p) {
  const cx = p.x + p.w / 2;
  const swing = p.onGround && p.vx !== 0 ? Math.sin(p.walkT * 14) * 4 : 0;
  ctx.fillStyle = "#c9cfdb";
  ctx.fillRect(cx - 8 + swing, p.y + 28, 6, 10);        // legs
  ctx.fillRect(cx + 2 - swing, p.y + 28, 6, 10);
  ctx.fillStyle = "#8a94a6";
  ctx.fillRect(cx - p.face * 12 - 4, p.y + 12, 8, 16);  // backpack
  ctx.fillStyle = "#eef1f7";
  roundRect(cx - 10, p.y + 12, 20, 19, 5); ctx.fill();  // body
  circle(cx, p.y + 10, 11, "#eef1f7");                  // helmet
  ctx.fillStyle = "#4cc9f0";
  ctx.beginPath(); ctx.ellipse(cx + p.face * 4, p.y + 10, 6, 5, 0, 0, Math.PI * 2); ctx.fill();
}

// ---------------------------------------------------------------------------
// 12. THE TRIP HOME
// ---------------------------------------------------------------------------
// Three parts: blast off from the moon, coast through space, then fall
// toward the ocean. Near the ocean you fire your thrusters to slow down.
// How hard you hit the water is the "Splash Power" (0 to 10). Every part with
// a Toughness LOWER than the Splash Power breaks.
// How your parts matter on the way down:
//   Weight: heavier rockets fall faster (air can't slow them as much)
//   Power:  stronger thrusters slow you down faster
//   Fuel:   more fuel lets you fire for longer
//   Slowing: a parachute pops open high up and makes you fall slower
const FIRE_ZONE = 400;        // thrusters work once you're this low
const SPLASH_BOOM = 7;        // Splash Power this big or bigger = KA-SPLOOSH!
const GENTLE_SPLASH = 2;      // this gentle or gentler earns bonus coins
const GENTLE_BONUS = 3;
const CHUTE_OPENS = 700;      // the parachute pops open at this height
const CHUTE_SLOWING = 18;     // each point of Slowing takes this much off top speed

let home = null;

function startHome(parts) {
  const weight = Object.values(parts).reduce((total, p) => total + p.weight, 0);
  const fuel = parts.tank.fuel * (parts.tank.leaky ? 0.5 : 1) * 0.6;  // seconds of firing
  home = {
    parts, weight, t: 0, stage: "blastoff",
    alt: 1000, speed: 100, fuel, maxFuel: fuel, firing: false,
    splash: 0, big: false, report: [], pieces: [], bonus: 0, chuteOpenT: -1,
  };
  course = null;
  scene = "home";
}

function updateHome(dt) {
  const h = home;
  h.t += dt;
  if (h.stage === "blastoff" && h.t >= 2) { h.stage = "space"; h.t = 0; }
  else if (h.stage === "space" && h.t >= 3) { h.stage = "fall"; h.t = 0; }
  else if (h.stage === "fall") {
    const wantsToFire = keys.Space || keys.ArrowUp || keys.KeyW || pointers.size > 0;
    h.firing = wantsToFire && h.alt <= FIRE_ZONE && h.fuel > 0;
    if (h.firing) {
      h.fuel -= dt;
      h.speed -= h.parts.engine.power * 20 * dt;          // thrusters slow you down
    }
    // The parachute pops open once you're low enough.
    const hasChute = !h.parts.chute.nothing;
    if (hasChute && h.chuteOpenT < 0 && h.alt <= CHUTE_OPENS) h.chuteOpenT = 0;
    if (h.chuteOpenT >= 0) h.chuteOpenT += dt;
    if (!h.firing) {
      // Heavy rockets fall faster. An open parachute lowers the top speed,
      // and pulls you down to it quickly.
      const open = h.chuteOpenT >= 0;
      const topSpeed = 150 + h.weight * 12 - (open ? h.parts.chute.slow * CHUTE_SLOWING : 0);
      h.speed += (topSpeed - h.speed) * (open ? 1.2 : 0.6) * dt;
    }
    h.speed = Math.max(30, h.speed);
    h.alt -= h.speed * dt;
    if (h.alt <= 0) splashDown();
  } else if (h.stage === "splash") {
    movePieces(h.pieces, dt);
  }
}

// Splash Power is your speed turned into a 0-to-10 number.
function splashPower(speed) { return Math.min(10, Math.round(speed / 30 * 10) / 10); }

function splashDown() {
  const h = home;
  h.alt = 0;
  h.stage = "splash";
  h.t = 0;
  h.firing = false;
  h.splash = splashPower(h.speed);
  h.big = h.splash >= SPLASH_BOOM;

  // Check every part: is it tough enough for this splash?
  for (const s of SLOTS) {
    const part = h.parts[s.key];
    if (part.nothing) continue;
    let result = "safe";
    if (part.soggy) result = "soggy";                     // secret quirk!
    else if (part.tough < h.splash) result = "broken";
    if (result !== "safe" && !isSpare(part) && !isBroken(part)) broken.push(part.id);
    h.report.push({ part, result });
  }
  if (h.splash <= GENTLE_SPLASH) { h.bonus = GENTLE_BONUS; coins += GENTLE_BONUS; }
  swapOutBrokenParts();
  save();
  if (h.big) h.pieces = makeExplosionPieces();
}

function drawHome() {
  const h = home;
  if (h.stage === "blastoff") {
    drawMoonSurface();
    drawRocket(h.parts, 400, 470 - h.t * h.t * 90, 0.8, { flame: 1 });
    text("Blast off for home!", 400, 80, 28, "#ffd166", "center");
    return;
  }
  if (h.stage === "space") {
    drawSpace(1 - h.t / 3);                               // the moon shrinks, Earth grows
    const angle = Math.PI * Math.min(1, h.t / 0.6);       // flip to face Earth
    drawRocket(h.parts, 400, 330, 0.8, { angle });
    text("Heading home to Earth...", 400, 40, 22, "#c3cbf5", "center");
    return;
  }

  // Falling toward the ocean, then the splash.
  drawOceanSky(h.alt);
  const oceanY = 440 + h.alt * 0.35;
  if (h.stage === "fall") {
    const angle = h.t < 0.6 ? Math.PI + Math.PI * h.t / 0.6 : 0;   // flip upright
    const chuteOpen = h.chuteOpenT >= 0 ? Math.min(1, h.chuteOpenT / 0.4) : 0;
    drawRocket(h.parts, 400, 440, 0.8, { flame: h.firing ? 1 : 0, angle, chuteOpen });
    if (h.chuteOpenT >= 0 && h.chuteOpenT < 1) text("POP!", 470, 170, 30, "#ffffff", "center");
  } else if (!h.big) {
    drawRocket(h.parts, 400, 470 + Math.sin(h.t * 3) * 4, 0.8, { angle: 0.3, chuteOpen: h.parts.chute.nothing ? 0 : 0.6 });  // bobbing
  }
  drawOcean(oceanY);
  if (h.stage === "splash") drawSplashWater(h.t, h.splash);
  if (h.stage === "splash" && h.big) drawExplosion(400, 380, h.t, h.pieces, "KA-SPLOOSH!");

  if (h.stage === "fall") drawFallHud();
  if (h.stage === "splash" && h.t >= 1.8) drawHomePanel();
}

function drawOceanSky(alt) {
  const sky = ctx.createLinearGradient(0, 0, 0, HEIGHT);
  sky.addColorStop(0, "#6ec3ff");
  sky.addColorStop(1, "#d5f0ff");
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);
  for (const c of CLOUDS) {                    // clouds rush upward as you fall
    const y = c.h * 0.5 + alt * 0.6 - 400;
    if (y < -60 || y > HEIGHT + 60) continue;
    for (const [dx, dy, r] of [[0, 0, 28], [30, 6, 22], [-30, 6, 22], [12, -14, 20]]) {
      circle(c.x + dx, y + dy, r, "rgba(255,255,255,0.9)");
    }
  }
}

function drawOcean(y) {
  if (y > HEIGHT) return;
  ctx.fillStyle = "#1e6fb8";
  ctx.beginPath();
  ctx.moveTo(0, y);
  for (let x = 0; x <= WIDTH; x += 20) ctx.lineTo(x, y + Math.sin(x * 0.04 + now * 2) * 4);
  ctx.lineTo(WIDTH, HEIGHT); ctx.lineTo(0, HEIGHT);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = "rgba(255,255,255,0.25)";
  ctx.fillRect(0, y + 14, WIDTH, 3);
}

// White water shooting up. Bigger splashes shoot higher.
function drawSplashWater(t, power) {
  if (t > 1.6) return;
  const height = 60 + power * 25;
  for (let i = 0; i < 12; i++) {
    const side = (i - 5.5) / 5.5;              // -1 (left) to 1 (right)
    const k = t / 1.6;
    const x = 400 + side * (40 + k * 140);
    const y = 440 - Math.sin(k * Math.PI) * height * (1 - Math.abs(side) * 0.5);
    circle(x, y, 9 - k * 5, "rgba(255,255,255,0.9)");
  }
}

// The meters while you fall: height (with the yellow fire zone), Splash
// Power and fuel, plus what to do right now.
function drawFallHud() {
  const h = home;
  // Height meter on the right
  const top = 100, bottom = 460, mx = 730;
  ctx.fillStyle = "rgba(10,14,40,0.6)"; roundRect(mx, top, 30, bottom - top, 8); ctx.fill();
  const zoneTop = bottom - (FIRE_ZONE / 1000) * (bottom - top);
  ctx.fillStyle = "rgba(255,209,102,0.8)"; roundRect(mx, zoneTop, 30, bottom - zoneTop, 8); ctx.fill();
  const markY = bottom - (h.alt / 1000) * (bottom - top);
  ctx.fillStyle = "#e63946"; shape([[mx - 14, markY - 7], [mx - 2, markY], [mx - 14, markY + 7]]);
  text("HEIGHT", mx + 15, top - 10, 12, "#0b1a3a", "center");

  // Splash Power and fuel on the left
  ctx.fillStyle = "rgba(10,14,40,0.75)"; roundRect(20, 20, 250, 96, 12); ctx.fill();
  const power = splashPower(h.speed);
  const color = power <= 3 ? "#3ddc84" : power <= 6 ? "#ffd166" : "#ff6b6b";
  text("SPLASH POWER", 34, 44, 13, "#c3cbf5");
  text(power.toFixed(1), 256, 44, 18, color, "right");
  ctx.fillStyle = "#151a33"; roundRect(34, 52, 222, 12, 6); ctx.fill();
  ctx.fillStyle = color; roundRect(34, 52, Math.max(10, 222 * power / 10), 12, 6); ctx.fill();
  text("FUEL", 34, 88, 13, "#c3cbf5");
  ctx.fillStyle = "#151a33"; roundRect(80, 78, 176, 12, 6); ctx.fill();
  if (h.fuel > 0) { ctx.fillStyle = "#3ddc84"; roundRect(80, 78, Math.max(10, 176 * h.fuel / h.maxFuel), 12, 6); ctx.fill(); }
  text("Parts weaker than this will break!", 34, 108, 11, "#9aa6e0", "left", false);

  // What to do now
  let tip;
  if (h.alt > FIRE_ZONE) tip = "Get ready... fire when you reach the yellow zone!";
  else if (h.fuel > 0) tip = "FIRE! Hold SPACE (or press and hold) to slow down!";
  else tip = "Out of fuel! Hold on tight!";
  ctx.fillStyle = "rgba(10,14,40,0.75)"; roundRect(150, 520, 500, 44, 12); ctx.fill();
  text(tip, 400, 548, 17, h.alt <= FIRE_ZONE && h.fuel > 0 ? "#ffd166" : "#ffffff", "center");
}

function drawHomePanel() {
  const h = home;
  ctx.fillStyle = "rgba(10, 14, 40, 0.9)";
  roundRect(170, 70, 460, 460, 16); ctx.fill();
  text(h.big ? "KA-SPLOOSH!" : "Splashdown!", 400, 120, 36, h.big ? "#ff7b00" : "#4cc9f0", "center");
  text(`Splash Power: ${h.splash.toFixed(1)}`, 400, 150, 17, "#e3e8ff", "center", false);

  let y = 190;
  for (const r of h.report) {
    text(r.part.name, 200, y, 16, "#ffffff", "left", false);
    const label = { safe: "✓ Safe", broken: "✗ Broken", soggy: "✗ Soggy!" }[r.result];
    text(label, 470, y, 16, r.result === "safe" ? "#3ddc84" : "#ff6b6b", "left");
    if (r.result !== "safe" && isSpare(r.part)) text("(spare: you have more)", 600, y + 15, 11, "#9aa6e0", "right", false);
    else text(`Toughness ${r.part.tough}`, 600, y + 15, 11, "#9aa6e0", "right", false);
    y += 36;
  }
  y += 6;
  if (h.bonus) { text(`+${h.bonus} bonus coins for a gentle splash!`, 400, y, 15, "#ffd166", "center"); y += 24; }
  drawCoin(372, y - 5, 10);
  text(`You have ${coins}`, 388, y + 1, 16, "#ffd166", "left");
  y += 26;
  if (h.report.some(r => r.result !== "safe" && !isSpare(r.part))) {
    text("Fix broken parts in the garage with your coins.", 400, y, 13, "#c3cbf5", "center", false);
  }
  button("Back to Garage", 300, 466, 200, 46, () => { scene = "garage"; home = null; }, "#3d6df2");
}

// ---------------------------------------------------------------------------
// 13. GAME LOOP
// ---------------------------------------------------------------------------
// About 60 times a second: move time forward, then redraw the screen.
let now = 0;              // seconds since the game started (for animations)
let lastTime = performance.now();

function loop(time) {
  const dt = Math.min(0.05, (time - lastTime) / 1000);
  lastTime = time;
  now += dt;

  buttons = [];           // buttons are re-added as they're drawn
  if (scene === "garage") {
    drawGarage();
  } else if (scene === "flight") {
    updateFlight(dt);
    drawFlight();
  } else if (scene === "moon") {
    updateCourse(dt);
    drawCourse();
  } else if (scene === "home") {
    updateHome(dt);
    drawHome();
  }
  requestAnimationFrame(loop);
}

load();
requestAnimationFrame(loop);
