// SIZZLE STREET
// A cooking game: customers order burgers, hot dogs, fries and sodas. Cook the
// food, put it together and serve it before their patience runs out.
//
// Like Gloop Patrol, it runs on a game loop (section 13): update() moves time
// forward, draw() paints the picture. The difference is the controls. Instead
// of holding keys, the player taps things, and handleTap() (section 7) decides
// what each tap means.
//
// Sections 10 to 12 are all about looks. Nothing there changes the rules; it
// only makes things shaded, bouncy and alive.

"use strict";

// ---------------------------------------------------------------------------
// 1. SETTINGS: numbers you can change to make the game easier or harder.
// ---------------------------------------------------------------------------
const WIDTH = 800;
const HEIGHT = 600;

const PATTY_COOK_SECONDS = 6;
const SAUSAGE_COOK_SECONDS = 5;
const BURN_SECONDS = 7;      // how long cooked meat can wait before it burns
const FRY_SECONDS = 4;
const SODA_SECONDS = 2;
const MAX_TIP = 5;           // the tip for serving someone with full patience
const PRICES = { burger: 6, hotdog: 5, topping: 1, fries: 3, soda: 2 };

const PLATE_COUNT = 4;
const GRILL_SLOTS = 3;
const ROLLER_SLOTS = 3;
const CUP_SLOTS = 3;
const CUSTOMER_SPOTS = [110, 290, 470, 650]; // where customers stand (x)

// The name progress is saved under. It has to be defined up here, before the
// game loads your progress in section 5. Things are set up from top to bottom.
const SAVE_KEY = "sizzle-street-save";

// ---------------------------------------------------------------------------
// 2. GAME DATA: the days, the toppings and the upgrades.
// ---------------------------------------------------------------------------

// Each day adds something new to the menu. "burger" and "hotdog" list the
// toppings customers may ask for; false means it's not on the menu yet.
const DAYS = [
  {
    customers: 5, patience: 45,
    menu: { burger: ["ketchup"], hotdog: false, fries: false, soda: true },
    intro: "Tap the raw patties to grill one. Then tap a bun, then the cooked patty!",
  },
  {
    customers: 6, patience: 42,
    menu: { burger: ["ketchup", "mustard"], hotdog: false, fries: true, soda: true },
    intro: "New: fries! Tap the fryer, then tap a carton or drag it to a customer.",
  },
  {
    customers: 7, patience: 40,
    menu: { burger: ["ketchup", "mustard", "lettuce", "tomato"], hotdog: false, fries: true, soda: true },
    intro: "New: lettuce and tomato! Tap a plate to choose it, or drag toppings onto it.",
  },
  {
    customers: 7, patience: 40,
    menu: { burger: ["ketchup", "mustard", "lettuce", "tomato"], hotdog: ["ketchup", "mustard"], fries: true, soda: true },
    intro: "New: hot dogs! Grill a sausage and put it in a hot dog bun.",
  },
  {
    customers: 8, patience: 38,
    menu: { burger: ["ketchup", "mustard", "lettuce", "tomato", "onion"], hotdog: ["ketchup", "mustard", "onion"], fries: true, soda: true },
    intro: "New: onions! Now you have the whole menu.",
  },
  { customers: 9, patience: 35, intro: "It's getting busy!" },
  { customers: 10, patience: 33, intro: "The lunch rush is here!" },
  { customers: 10, patience: 31, intro: "Customers are in a hurry today." },
  { customers: 11, patience: 29, intro: "Almost famous!" },
  { customers: 12, patience: 27, intro: "The busiest day of all. Good luck!" },
];
// Days 6 to 10 serve the full menu from day 5.
for (const day of DAYS) day.menu = day.menu || DAYS[4].menu;

const TOPPING_ORDER = ["lettuce", "tomato", "onion", "ketchup", "mustard"];
const TOPPING_COLORS = {
  lettuce: "#5fbf4a",
  tomato: "#e5483b",
  onion: "#efe3f5",
  ketchup: "#d0241c",
  mustard: "#f2c026",
};

// Each upgrade has two levels. "effect" holds the multiplier for levels 0, 1, 2.
const UPGRADES = [
  { id: "grill", name: "Hot Grill", description: "Meat cooks faster", costs: [40, 90], effect: [1, 0.75, 0.55] },
  { id: "timer", name: "Kitchen Timer", description: "Food takes longer to burn", costs: [40, 90], effect: [1, 1.5, 2] },
  { id: "fryer", name: "Big Fryer", description: "More fries in each batch", costs: [50, 100], effect: [3, 4, 5] },
  { id: "soda", name: "Speedy Soda", description: "Cups fill faster", costs: [30, 70], effect: [1, 0.65, 0.4] },
  { id: "music", name: "Happy Music", description: "Customers wait longer", costs: [60, 120], effect: [1, 1.2, 1.4] },
];

function upgradeEffect(id) {
  const upgrade = UPGRADES.find((item) => item.id === id);
  return upgrade.effect[progress.upgrades[id]];
}

// ---------------------------------------------------------------------------
// 3. KITCHEN LAYOUT: where every station sits. Drawing and tapping both use
//    these same rectangles, so what you see is exactly what you can tap.
// ---------------------------------------------------------------------------
const GRILL = { x: 20, y: 318, width: 190, height: 92 };
const ROLLER = { x: 20, y: 418, width: 190, height: 80 };
const PATTY_BIN = { x: 20, y: 506, width: 92, height: 82 };
const SAUSAGE_BIN = { x: 118, y: 506, width: 92, height: 82 };
const BURGER_BUN_BIN = { x: 225, y: 418, width: 159, height: 80 };
const HOTDOG_BUN_BIN = { x: 392, y: 418, width: 159, height: 80 };
const FRYER = { x: 565, y: 318, width: 120, height: 92 };
const TRASH = { x: 695, y: 318, width: 85, height: 92 };
const FRIES_TRAY = { x: 565, y: 418, width: 215, height: 80 };
const SODA_MACHINE = { x: 565, y: 506, width: 80, height: 82 };
const COIN_TARGET = { x: WIDTH - 92, y: 20 }; // where flying coins land in the top bar

const PLATE_SPOTS = [0, 1, 2, 3].map((i) => ({ x: 225 + i * 82, y: 318, width: 74, height: 92 }));
const TOPPING_BINS = TOPPING_ORDER.map((name, i) => ({ name: name, x: 225 + i * 66, y: 506, width: 60, height: 82 }));
const GRILL_SPOTS = [0, 1, 2].map((i) => ({ x: 30 + i * 60, y: 336, width: 52, height: 64 }));
const ROLLER_SPOTS = [0, 1, 2].map((i) => ({ x: 30 + i * 60, y: 436, width: 52, height: 50 }));
const CUP_SPOTS = [0, 1, 2].map((i) => ({ x: 655 + i * 42, y: 506, width: 38, height: 82 }));

// ---------------------------------------------------------------------------
// 4. CANVAS SETUP
// ---------------------------------------------------------------------------
const canvas = document.getElementById("game");
const screenCtx = canvas.getContext("2d");
const pixelRatio = window.devicePixelRatio || 1;
canvas.width = WIDTH * pixelRatio;
canvas.height = HEIGHT * pixelRatio;
screenCtx.scale(pixelRatio, pixelRatio);

// "ctx" is the paintbrush every drawing function uses. It normally paints on
// the screen, but buildBackground() briefly points it at a hidden canvas.
let ctx = screenCtx;

// ---------------------------------------------------------------------------
// 5. GAME STATE
// ---------------------------------------------------------------------------

// "progress" is saved between visits: which day you're on, coins and upgrades.
const progress = loadProgress();

let screen = "title"; // "title", "playing", "paused" or "dayEnd"
let screenTime = 0;   // seconds since the screen last changed, for animations
let dayNumber = 1;    // the day being played right now
let dayEarnings = 0;
let bestPossible = 0; // what a perfect day would earn, used to award stars
let starsEarned = 0;
let starsShown = 0;   // stars that have popped in on the end-of-day screen

let customers = [];
let waitingLine = []; // orders for customers who haven't arrived yet
let spawnTimer = 0;

// Every station holds a list of slots. Each slot is an object, or null if empty.
let grill = [];       // patties: { state: "cooking" | "cooked" | "burnt", time }
let roller = [];      // sausages, the same way
let plates = [];      // food being put together: { kind, meat, toppings }
let cups = [];        // { state: "filling" | "full", time }
let fryer = null;     // { time } while frying, otherwise null
let friesReady = 0;   // cartons of fries waiting to be served

let selectedPlate = -1; // which plate toppings go on (-1 means none chosen)
let trashMode = false;  // true after tapping the trash can
let hintText = "";
let hintTime = 0;
let clock = 0;

// Purely for looks:
let popups = [];        // floating "+$9" messages
let particles = [];     // steam, smoke and sparkles
let flyingCoins = [];   // coins flying from a customer up to your total
let tapRings = [];      // a little ripple wherever you tap
let shownCoins = progress.coins; // the coin total on screen counts up smoothly
let coinPulse = 0;      // makes the coin icon bulge when a coin lands

// Dragging: "press" is a finger or mouse that went down on something that can
// be picked up. It becomes a "drag" once it moves far enough not to be a tap.
let press = null;
let drag = null;

function setScreen(name) {
  screen = name;
  screenTime = 0;
}

// ---------------------------------------------------------------------------
// 6. STARTING A DAY
// ---------------------------------------------------------------------------
function startDay(number) {
  dayNumber = number;
  const day = DAYS[dayNumber - 1];
  dayEarnings = 0;
  customers = [];
  grill = new Array(GRILL_SLOTS).fill(null);
  roller = new Array(ROLLER_SLOTS).fill(null);
  plates = new Array(PLATE_COUNT).fill(null);
  cups = new Array(CUP_SLOTS).fill(null);
  fryer = null;
  friesReady = 0;
  selectedPlate = -1;
  trashMode = false;
  popups = [];
  particles = [];
  flyingCoins = [];
  tapRings = [];
  shownCoins = progress.coins;
  spawnTimer = 1;

  // Decide every order for the day in advance, and add up the best possible
  // earnings, so we know how many stars each total deserves.
  waitingLine = [];
  bestPossible = 0;
  for (let i = 0; i < day.customers; i++) {
    const order = makeOrder(day.menu);
    waitingLine.push(order);
    bestPossible += orderPrice(order) + MAX_TIP;
  }

  showHint(day.intro, 7);
  setScreen("playing");
}

// Build one random order from what's on today's menu.
function makeOrder(menu) {
  const items = [];
  const mains = [];
  if (menu.burger) mains.push("burger");
  if (menu.hotdog) mains.push("hotdog");

  if (Math.random() < 0.85) {
    const kind = randomFrom(mains);
    items.push({ kind: kind, toppings: pickToppings(menu[kind]) });
  }
  if (menu.fries && Math.random() < 0.45) items.push({ kind: "fries" });
  if (menu.soda && Math.random() < 0.45) items.push({ kind: "soda" });

  // Nobody walks in and orders nothing.
  if (items.length === 0) {
    const kind = randomFrom(mains);
    items.push({ kind: kind, toppings: pickToppings(menu[kind]) });
  }
  for (const item of items) item.served = false;
  return items;
}

function pickToppings(allowed) {
  const chosen = allowed.filter(() => Math.random() < 0.45).slice(0, 3);
  return sortToppings(chosen);
}

// Toppings are kept in one fixed order so two lists are easy to compare.
function sortToppings(list) {
  return TOPPING_ORDER.filter((name) => list.includes(name));
}

function itemPrice(item) {
  if (item.kind === "burger" || item.kind === "hotdog") {
    return PRICES[item.kind] + item.toppings.length * PRICES.topping;
  }
  return PRICES[item.kind];
}

function orderPrice(order) {
  return order.reduce((total, item) => total + itemPrice(item), 0);
}

function spawnCustomer() {
  const takenSpots = customers.filter((c) => c.state !== "leaving").map((c) => c.spot);
  const freeSpot = CUSTOMER_SPOTS.findIndex((x, index) => !takenSpots.includes(index));
  if (freeSpot === -1 || waitingLine.length === 0) return;

  const patience = DAYS[dayNumber - 1].patience * upgradeEffect("music");
  customers.push({
    spot: freeSpot,
    x: WIDTH + 60,       // start off the right edge, then walk in
    state: "arriving",   // "arriving", "waiting" or "leaving"
    order: waitingLine.shift(),
    patience: patience,
    maxPatience: patience,
    happy: true,
    look: makeLook(),
    // These four are only for animation:
    phase: Math.random() * 6,             // so customers don't all bob in step
    blinkTimer: 1 + Math.random() * 3,    // seconds until the next blink
    bounce: 0,                            // a happy hop after being served
    bubbleAge: 0,                         // how long the order bubble has shown
    shake: 0,                             // a head shake for the wrong food
  });
}

// A random cartoon look, so every customer seems a little different.
function makeLook() {
  return {
    skin: randomFrom(["#ffdbb8", "#f1c27d", "#d9a066", "#a8703f", "#7b4a2a"]),
    hair: randomFrom(["#2e1d10", "#6b3e1e", "#e6be5a", "#c0392b", "#1c1c1c", "#9b59b6", "#bdbdbd"]),
    shirt: randomFrom(["#3a86ff", "#ff006e", "#8338ec", "#06d6a0", "#fb5607", "#118ab2"]),
    hairStyle: randomFrom(["short", "puffy", "cap", "bald"]),
  };
}

// ---------------------------------------------------------------------------
// 7. TAPS: turn a tap into an action. Pointer events cover mouse and touch.
// ---------------------------------------------------------------------------
// Convert from screen pixels to game pixels, since the canvas is resized.
function gamePoint(event) {
  const box = canvas.getBoundingClientRect();
  return {
    x: (event.clientX - box.left) * (WIDTH / box.width),
    y: (event.clientY - box.top) * (HEIGHT / box.height),
  };
}

// A press on something that can be picked up waits to see whether it's a tap
// or a drag. A press on anything else counts as a tap straight away.
canvas.addEventListener("pointerdown", (event) => {
  event.preventDefault();
  startSound();
  const point = gamePoint(event);
  const source = screen === "playing" && !trashMode ? findDragSource(point.x, point.y) : null;
  if (!source) {
    handleTap(point.x, point.y);
    return;
  }
  press = { x: point.x, y: point.y, source: source };
  if (canvas.setPointerCapture) canvas.setPointerCapture(event.pointerId); // keep tracking the finger
});

canvas.addEventListener("pointermove", (event) => {
  if (!press) return;
  const point = gamePoint(event);
  // Moving more than 8 pixels turns a press into a drag.
  if (!drag && Math.hypot(point.x - press.x, point.y - press.y) > 8) {
    drag = { source: press.source, x: point.x, y: point.y };
  }
  if (drag) {
    drag.x = point.x;
    drag.y = point.y;
  }
});

canvas.addEventListener("pointerup", (event) => {
  if (!press) return;
  const point = gamePoint(event);
  if (drag) dropOn(point.x, point.y);
  else handleTap(press.x, press.y); // it never moved, so it was a tap
  cancelDrag();
});

canvas.addEventListener("pointercancel", cancelDrag);

window.addEventListener("blur", () => {
  cancelDrag();
  if (screen === "playing") setScreen("paused");
});

function cancelDrag() {
  press = null;
  drag = null;
}

function inside(x, y, area) {
  return x >= area.x && x <= area.x + area.width && y >= area.y && y <= area.y + area.height;
}

function handleTap(x, y) {
  if (screen === "paused") {
    setScreen("playing");
    return;
  }
  if (screen !== "playing") {
    // On the other screens, only buttons can be tapped.
    const button = currentButtons().find((b) => inside(x, y, b));
    if (button && !button.disabled) button.action();
    return;
  }

  tapRings.push({ x: x, y: y, life: 0.35 });

  if (inside(x, y, TRASH)) {
    trashMode = !trashMode;
    if (trashMode) showHint("Tap the food you want to throw away.", 3);
    return;
  }
  if (trashMode) {
    trashMode = false;
    throwAway(x, y);
    return;
  }

  const menu = DAYS[dayNumber - 1].menu;
  const plateIndex = PLATE_SPOTS.findIndex((area) => inside(x, y, area));
  const grillIndex = GRILL_SPOTS.findIndex((area) => inside(x, y, area));
  const rollerIndex = ROLLER_SPOTS.findIndex((area) => inside(x, y, area));
  const cupIndex = CUP_SPOTS.findIndex((area) => inside(x, y, area));
  const toppingBin = TOPPING_BINS.find((area) => inside(x, y, area));

  if (plateIndex !== -1) tapPlate(plateIndex);
  else if (grillIndex !== -1 && menu.burger) tapMeat(grill, grillIndex, "burger");
  else if (rollerIndex !== -1 && menu.hotdog) tapMeat(roller, rollerIndex, "hotdog");
  else if (inside(x, y, PATTY_BIN) && menu.burger) startCooking(grill, "grill");
  else if (inside(x, y, SAUSAGE_BIN) && menu.hotdog) startCooking(roller, "hot dog roller");
  else if (inside(x, y, BURGER_BUN_BIN) && menu.burger) addBun("burger");
  else if (inside(x, y, HOTDOG_BUN_BIN) && menu.hotdog) addBun("hotdog");
  else if (toppingBin && isToppingUnlocked(toppingBin.name)) addTopping(toppingBin.name);
  else if (inside(x, y, FRYER) && menu.fries) startFrying();
  else if (inside(x, y, FRIES_TRAY) && friesReady > 0) serveSide("fries");
  else if (inside(x, y, SODA_MACHINE) && menu.soda) startSoda();
  else if (cupIndex !== -1) serveCup(cupIndex);
}

function isToppingUnlocked(name) {
  const menu = DAYS[dayNumber - 1].menu;
  return (menu.burger && menu.burger.includes(name)) || (menu.hotdog && menu.hotdog.includes(name));
}

function throwAway(x, y) {
  const plateIndex = PLATE_SPOTS.findIndex((area) => inside(x, y, area));
  const grillIndex = GRILL_SPOTS.findIndex((area) => inside(x, y, area));
  const rollerIndex = ROLLER_SPOTS.findIndex((area) => inside(x, y, area));
  const cupIndex = CUP_SPOTS.findIndex((area) => inside(x, y, area));

  if (plateIndex !== -1 && plates[plateIndex]) {
    plates[plateIndex] = null;
    if (selectedPlate === plateIndex) selectedPlate = -1;
  } else if (grillIndex !== -1 && grill[grillIndex]) {
    grill[grillIndex] = null;
  } else if (rollerIndex !== -1 && roller[rollerIndex]) {
    roller[rollerIndex] = null;
  } else if (cupIndex !== -1 && cups[cupIndex]) {
    cups[cupIndex] = null;
  } else {
    return; // nothing there to throw away
  }
  playSound(160, 0.15, "square");
}

// ---- Dragging ----

// What's under this point that can be picked up? Returns null for nothing.
function findDragSource(x, y) {
  const menu = DAYS[dayNumber - 1].menu;
  const plateIndex = PLATE_SPOTS.findIndex((area) => inside(x, y, area));
  const grillIndex = GRILL_SPOTS.findIndex((area) => inside(x, y, area));
  const rollerIndex = ROLLER_SPOTS.findIndex((area) => inside(x, y, area));
  const cupIndex = CUP_SPOTS.findIndex((area) => inside(x, y, area));
  const toppingBin = TOPPING_BINS.find((area) => inside(x, y, area));
  const ready = (meat) => meat && meat.state !== "cooking";

  if (plateIndex !== -1 && plates[plateIndex]) return { type: "plate", index: plateIndex };
  if (grillIndex !== -1 && menu.burger && ready(grill[grillIndex])) {
    return { type: "meat", slots: grill, index: grillIndex, kind: "burger" };
  }
  if (rollerIndex !== -1 && menu.hotdog && ready(roller[rollerIndex])) {
    return { type: "meat", slots: roller, index: rollerIndex, kind: "hotdog" };
  }
  if (toppingBin && isToppingUnlocked(toppingBin.name)) return { type: "topping", name: toppingBin.name };
  if (inside(x, y, BURGER_BUN_BIN) && menu.burger) return { type: "bun", kind: "burger" };
  if (inside(x, y, HOTDOG_BUN_BIN) && menu.hotdog) return { type: "bun", kind: "hotdog" };
  if (inside(x, y, FRIES_TRAY) && friesReady > 0) return { type: "fries" };
  if (cupIndex !== -1 && cups[cupIndex] && cups[cupIndex].state === "full") return { type: "cup", index: cupIndex };
  return null;
}

// Let go of a dragged item. If it lands somewhere that doesn't make sense,
// nothing changes, so the item is simply back where it started.
function dropOn(x, y) {
  if (screen !== "playing") return;
  const source = drag.source;
  if (inside(x, y, TRASH)) {
    throwAwaySource(source);
    return;
  }
  const customer = customerAt(x, y);
  if (customer) {
    handToCustomer(source, customer);
    return;
  }
  const plateIndex = PLATE_SPOTS.findIndex((area) => inside(x, y, area));
  if (plateIndex !== -1) dropOnPlate(source, plateIndex);
}

// The waiting customer at this point, counting their order bubble and body.
function customerAt(x, y) {
  return customers.find((c) => c.state === "waiting" && Math.abs(x - c.x) < 62 && y > 64 && y < 290);
}

function handToCustomer(source, customer) {
  if (source.type === "plate") servePlate(source.index, customer);
  else if (source.type === "fries") serveSide("fries", customer);
  else if (source.type === "cup") serveCup(source.index, customer);
  else showHint("Put that on a plate first!", 2);
}

function dropOnPlate(source, plateIndex) {
  if (source.type === "meat") moveMeatToPlate(source.slots, source.index, source.kind, plateIndex);
  if (source.type === "topping") addTopping(source.name, plateIndex);
  if (source.type === "bun") addBun(source.kind, plateIndex);
  if (source.type === "plate" && !plates[plateIndex] && plates[source.index]) {
    // Slide a plate over to an empty spot.
    plates[plateIndex] = plates[source.index];
    plates[source.index] = null;
    if (selectedPlate === source.index) selectedPlate = plateIndex;
  }
}

function throwAwaySource(source) {
  if (source.type === "plate") {
    plates[source.index] = null;
    if (selectedPlate === source.index) selectedPlate = -1;
  } else if (source.type === "meat") {
    source.slots[source.index] = null;
  } else if (source.type === "cup") {
    cups[source.index] = null;
  } else if (source.type === "fries") {
    friesReady = Math.max(0, friesReady - 1);
  } else {
    return; // a topping or bun simply goes back in its bin
  }
  playSound(160, 0.15, "square");
}

// ---- Cooking and serving ----

// Put a raw patty or sausage in the first empty slot.
function startCooking(slots, stationName) {
  const empty = slots.indexOf(null);
  if (empty === -1) {
    showHint("The " + stationName + " is full!", 2);
    return;
  }
  slots[empty] = { state: "cooking", time: 0, bounce: 0.25 };
  playSound(300, 0.1, "triangle");
}

// Tapping cooked meat moves it onto a matching bun. Burnt meat goes in the bin.
function tapMeat(slots, index, kind) {
  const meat = slots[index];
  if (!meat) return;
  if (meat.state === "cooking") {
    showHint("Still cooking. Wait until it turns brown!", 2);
    return;
  }
  if (meat.state === "burnt") {
    slots[index] = null;
    showHint("Oops, burnt! It went in the trash.", 2);
    playSound(160, 0.15, "square");
    return;
  }

  moveMeatToPlate(slots, index, kind, choosePlate((plate) => plate.kind === kind && !plate.meat));
}

// Put cooked meat on a bun. "target" is a plate number, or -1 if none fits.
function moveMeatToPlate(slots, index, kind, target) {
  const meat = slots[index];
  if (!meat) return;
  if (meat.state === "burnt") {
    showHint("That's burnt! Drag it to the trash.", 2);
    return;
  }
  const plate = plates[target];
  if (!plate || plate.kind !== kind || plate.meat) {
    const bunName = kind === "burger" ? "burger bun" : "hot dog bun";
    showHint(plate && plate.meat ? "That one already has its meat!" : "That needs a " + bunName + " first!", 2.5);
    return;
  }
  plate.meat = true;
  plate.bounce = 0.25;
  slots[index] = null;
  playSound(500, 0.08, "triangle");
}

// Use the chosen plate if it fits, otherwise the leftmost plate that fits.
function choosePlate(fits) {
  if (selectedPlate !== -1 && plates[selectedPlate] && fits(plates[selectedPlate])) {
    return selectedPlate;
  }
  return plates.findIndex((plate) => plate !== null && fits(plate));
}

// "chosen" is a plate number when a bun is dragged onto a particular plate.
function addBun(kind, chosen) {
  let target = selectedPlate !== -1 && plates[selectedPlate] === null ? selectedPlate : plates.indexOf(null);
  if (chosen !== undefined) target = plates[chosen] === null ? chosen : -1;
  if (target === -1) {
    showHint(chosen !== undefined ? "That plate is already in use." : "All the plates are full. Serve something first!", 2.5);
    return;
  }
  plates[target] = { kind: kind, meat: false, toppings: [], bounce: 0.25 };
  selectedPlate = target; // toppings tapped next will go here
  playSound(420, 0.08, "triangle");
}

// "chosen" is a plate number when a topping is dragged onto a particular plate.
function addTopping(name, chosen) {
  const fits = (plate) => !plate.toppings.includes(name) &&
    (plate.kind === "burger" || ["ketchup", "mustard", "onion"].includes(name));
  let target = choosePlate(fits);
  if (chosen !== undefined) {
    const plate = plates[chosen];
    if (!plate) return showHint("Put a bun on that plate first!", 2);
    if (!fits(plate)) {
      return showHint(plate.toppings.includes(name) ? "It already has that!" : "That doesn't go on a hot dog!", 2);
    }
    target = chosen;
    selectedPlate = chosen;
  }
  if (target === -1) {
    showHint("Put a bun on a plate first!", 2);
    return;
  }
  plates[target].toppings = sortToppings([...plates[target].toppings, name]);
  plates[target].bounce = 0.25;
  playSound(620, 0.06, "triangle");
}

// Tap a plate to choose it. Tap a finished one to serve it.
function tapPlate(index) {
  selectedPlate = index;
  if (plates[index] && plates[index].meat) servePlate(index);
}

// Serve a finished plate: to "customer" if one was chosen by dragging,
// otherwise to whoever needs it most.
function servePlate(index, customer) {
  const plate = plates[index];
  if (!plate || !plate.meat) {
    showHint("That's not finished yet!", 2);
    return;
  }
  const served = serveTo((item) => item.kind === plate.kind &&
    item.toppings.join() === plate.toppings.join(), customer);
  if (served) {
    plates[index] = null;
    if (selectedPlate === index) selectedPlate = -1;
  } else if (!customer) {
    showHint("Nobody ordered that one. Check the orders, or use the trash.", 3);
  }
}

function startFrying() {
  if (fryer) return showHint("The fries are already cooking!", 2);
  if (friesReady > 0) return showHint("Serve the fries you have first!", 2);
  fryer = { time: 0 };
  playSound(250, 0.15, "sawtooth");
}

function startSoda() {
  const empty = cups.indexOf(null);
  if (empty === -1) return showHint("All the cups are full!", 2);
  cups[empty] = { state: "filling", time: 0, bounce: 0.25 };
  playSound(700, 0.08, "sine");
}

function serveSide(kind, customer) {
  const served = serveTo((item) => item.kind === kind, customer);
  if (!served) {
    if (!customer) showHint("Nobody is waiting for " + (kind === "fries" ? "fries" : "a soda") + " right now.", 2);
    return false;
  }
  if (kind === "fries") friesReady -= 1;
  return true;
}

function serveCup(index, customer) {
  if (cups[index] && cups[index].state === "full" && serveSide("soda", customer)) cups[index] = null;
}

// Give food to whoever needs it most: the customer with the least patience
// left who still needs an item like this one. If "chosen" is given (because
// the food was dragged to someone), only that customer can get it.
function serveTo(matches, chosen) {
  const waiting = customers
    .filter((c) => c.state === "waiting" && (!chosen || c === chosen))
    .sort((a, b) => a.patience - b.patience);

  for (const customer of waiting) {
    const item = customer.order.find((orderItem) => !orderItem.served && matches(orderItem));
    if (item) {
      item.served = true;
      playSound(880, 0.1, "triangle");
      if (customer.order.every((orderItem) => orderItem.served)) customerPays(customer);
      return true;
    }
  }
  if (chosen) {
    chosen.shake = 0.5; // a "no thanks" head shake
    showHint("They didn't order that!", 2);
    playSound(200, 0.15, "square");
  }
  return false;
}

function customerPays(customer) {
  const tip = Math.round(MAX_TIP * (customer.patience / customer.maxPatience));
  const total = orderPrice(customer.order) + tip;
  const spotX = CUSTOMER_SPOTS[customer.spot];
  dayEarnings += total;
  progress.coins += total;
  customer.state = "leaving";
  customer.bounce = 0.6;
  addPopup("+$" + total, spotX, 190, "#1f9d55");
  burstSparkles(spotX, 110, 16, false);
  launchCoins(spotX, 200, total);
  playSound(1040, 0.25, "triangle");
}

// ---------------------------------------------------------------------------
// 8. UPDATE: move time forward. Every timer is "add dt, then check it".
// ---------------------------------------------------------------------------
function update(dt) {
  clock += dt;
  screenTime += dt;
  updateEffects(dt);
  if (screen === "dayEnd") popInStars();
  if (screen === "title" && Math.random() < dt * 3) {
    burstSparkles(150 + Math.random() * 500, 110 + Math.random() * 180, 3, true);
  }
  if (screen !== "playing") return;

  hintTime -= dt;
  cookMeat(grill, PATTY_COOK_SECONDS, dt);
  cookMeat(roller, SAUSAGE_COOK_SECONDS, dt);

  if (fryer) {
    fryer.time += dt;
    if (fryer.time >= FRY_SECONDS) {
      fryer = null;
      friesReady = upgradeEffect("fryer");
      playSound(660, 0.15, "triangle");
    }
  }

  for (const cup of cups) {
    if (cup && cup.state === "filling") {
      cup.time += dt;
      if (cup.time >= SODA_SECONDS * upgradeEffect("soda")) {
        cup.state = "full";
        cup.bounce = 0.25;
      }
    }
  }

  // Squash-and-stretch timers count down to zero after something changes.
  for (const thing of [...plates, ...grill, ...roller, ...cups]) {
    if (thing && thing.bounce > 0) thing.bounce -= dt;
  }

  emitKitchenSteam(dt);
  updateCustomers(dt);

  spawnTimer -= dt;
  if (spawnTimer <= 0 && waitingLine.length > 0) {
    spawnCustomer();
    spawnTimer = 2.5 + Math.random() * 3;
  }

  // The day ends once everyone has come and gone.
  if (waitingLine.length === 0 && customers.length === 0) finishDay();
}

// Meat goes from cooking, to cooked, to burnt if it's left too long.
function cookMeat(slots, cookSeconds, dt) {
  const readyAt = cookSeconds * upgradeEffect("grill");
  const burnsAt = readyAt + BURN_SECONDS * upgradeEffect("timer");
  for (const meat of slots) {
    if (!meat) continue;
    meat.time += dt;
    if (meat.state === "cooking" && meat.time >= readyAt) {
      meat.state = "cooked";
      meat.bounce = 0.25;
      playSound(560, 0.08, "sine");
    }
    if (meat.state === "cooked" && meat.time >= burnsAt) meat.state = "burnt";
  }
}

function updateCustomers(dt) {
  for (const customer of customers) {
    const spotX = CUSTOMER_SPOTS[customer.spot];
    customer.bounce -= dt;
    customer.shake -= dt;
    customer.blinkTimer -= dt;
    if (customer.blinkTimer < -0.13) customer.blinkTimer = 2 + Math.random() * 3;

    if (customer.state === "arriving") {
      customer.x = Math.max(spotX, customer.x - 300 * dt);
      if (customer.x === spotX) customer.state = "waiting";
    }

    if (customer.state === "waiting") {
      customer.bubbleAge += dt;
      customer.patience -= dt;
      if (customer.patience <= 0) {
        customer.state = "leaving";
        customer.happy = false;
        addPopup("Too slow!", spotX, 190, "#d62828");
        playSound(140, 0.3, "sawtooth");
      }
    }

    if (customer.state === "leaving") {
      customer.x -= 300 * dt;
      if (customer.x < -80) customer.gone = true;
    }
  }
  customers = customers.filter((customer) => !customer.gone);
}

function finishDay() {
  const fraction = dayEarnings / bestPossible;
  starsEarned = fraction >= 0.8 ? 3 : fraction >= 0.6 ? 2 : fraction >= 0.4 ? 1 : 0;
  starsShown = 0;

  if (starsEarned > (progress.stars[dayNumber] || 0)) progress.stars[dayNumber] = starsEarned;
  if (starsEarned > 0 && dayNumber === progress.day && progress.day < DAYS.length) {
    progress.day += 1; // unlock the next day
  }
  saveProgress();
  setScreen("dayEnd");
  playSound(starsEarned > 0 ? 780 : 200, 0.4, "triangle");
}

function buyUpgrade(upgrade) {
  const level = progress.upgrades[upgrade.id];
  const cost = upgrade.costs[level];
  if (level >= upgrade.costs.length || progress.coins < cost) return;
  progress.coins -= cost;
  shownCoins = progress.coins;
  progress.upgrades[upgrade.id] += 1;
  saveProgress();
  playSound(990, 0.2, "triangle");
}

// ---------------------------------------------------------------------------
// 9. BUTTONS on the title and end-of-day screens. One list is used for both
//    drawing and tapping, so they always line up.
// ---------------------------------------------------------------------------
function currentButtons() {
  if (screen === "title") {
    return [
      { x: 275, y: 330, width: 250, height: 64, label: "Play Day " + progress.day, big: true,
        action: () => startDay(progress.day) },
      { x: 330, y: 520, width: 140, height: 36, label: "Start over",
        action: startOver },
    ];
  }

  if (screen === "dayEnd") {
    const buttons = UPGRADES.map((upgrade, i) => {
      const level = progress.upgrades[upgrade.id];
      const maxed = level >= upgrade.costs.length;
      const cost = upgrade.costs[level];
      return {
        x: 560, y: 223 + i * 52, width: 130, height: 40,
        label: maxed ? "Maxed" : "Buy $" + cost,
        disabled: maxed || progress.coins < cost,
        action: () => buyUpgrade(upgrade),
      };
    });

    const passed = starsEarned > 0;
    const nextDay = passed ? Math.min(dayNumber + 1, DAYS.length) : dayNumber;
    buttons.push({
      x: 450, y: 500, width: 240, height: 56, big: true,
      label: passed ? "Next: Day " + nextDay : "Try Day " + dayNumber + " again",
      action: () => startDay(nextDay),
    });
    buttons.push({
      x: 110, y: 500, width: 160, height: 56, label: "Main menu",
      action: () => setScreen("title"),
    });
    return buttons;
  }
  return [];
}

function startOver() {
  if (!window.confirm("Start over from Day 1? Your coins and upgrades will be lost.")) return;
  Object.assign(progress, defaultProgress());
  shownCoins = 0;
  saveProgress();
}

// ---------------------------------------------------------------------------
// 10. EFFECTS: steam, sparkles, flying coins and other eye candy. They have
//     their own small update, separate from the rules of the game.
// ---------------------------------------------------------------------------
function updateEffects(dt) {
  coinPulse -= dt;

  for (const popup of popups) {
    popup.y -= 30 * dt;
    popup.life -= dt;
  }
  popups = popups.filter((popup) => popup.life > 0);

  for (const ring of tapRings) ring.life -= dt;
  tapRings = tapRings.filter((ring) => ring.life > 0);

  for (const particle of particles) {
    particle.x += particle.speedX * dt;
    particle.y += particle.speedY * dt;
    if (particle.kind === "sparkle") particle.speedY += 140 * dt; // gravity
    particle.life -= dt;
  }
  particles = particles.filter((particle) => particle.life > 0);

  for (const coin of flyingCoins) {
    coin.progress += dt / 0.7; // each coin takes 0.7 seconds to fly
    if (coin.progress >= 1) {
      coin.landed = true;
      coinPulse = 0.2;
      playSound(1300 + Math.random() * 200, 0.05, "sine");
    }
  }
  flyingCoins = flyingCoins.filter((coin) => !coin.landed);

  // Count the displayed total up toward the real one, a little each frame.
  if (shownCoins < progress.coins) {
    const step = Math.max(8, (progress.coins - shownCoins) * 3) * dt;
    shownCoins = Math.min(progress.coins, shownCoins + step);
  } else {
    shownCoins = progress.coins;
  }
}

// Too many particles at once could slow a slower computer down, so cap them.
function addParticle(particle) {
  if (particles.length < 150) particles.push(particle);
}

function emitKitchenSteam(dt) {
  GRILL_SPOTS.forEach((spot, i) => steamFrom(grill[i], spot, dt));
  ROLLER_SPOTS.forEach((spot, i) => steamFrom(roller[i], spot, dt));
  if (fryer && Math.random() < dt * 4) addSteam(FRYER.x + 20 + Math.random() * 80, FRYER.y + 34, false);
}

// "Math.random() < dt * 3" happens about 3 times per second, at any frame rate.
function steamFrom(meat, spot, dt) {
  if (!meat) return;
  const burnt = meat.state === "burnt";
  if (Math.random() < dt * (burnt ? 5 : 3)) {
    addSteam(spot.x + spot.width / 2 + (Math.random() - 0.5) * 20, spot.y + spot.height / 2 - 8, burnt);
  }
}

function addSteam(x, y, smoky) {
  addParticle({
    x: x, y: y,
    speedX: (Math.random() - 0.5) * 12,
    speedY: -28 - Math.random() * 12,
    life: 1.1, maxLife: 1.1,
    size: 5 + Math.random() * 3,
    kind: smoky ? "smoke" : "steam",
  });
}

// "front" sparkles are drawn on top of everything, even the menus.
function burstSparkles(x, y, count, front) {
  for (let i = 0; i < count; i++) {
    const angle = Math.random() * Math.PI * 2;
    const speed = 60 + Math.random() * 120;
    addParticle({
      x: x, y: y,
      speedX: Math.cos(angle) * speed,
      speedY: Math.sin(angle) * speed - 50,
      life: 0.8, maxLife: 0.8,
      size: 4 + Math.random() * 4,
      kind: "sparkle",
      color: randomFrom(["#ffd166", "#ffffff", "#ff8fab", "#8bd3ff"]),
      front: front,
    });
  }
}

function launchCoins(x, y, amount) {
  const count = Math.min(6, Math.ceil(amount / 3));
  for (let i = 0; i < count; i++) {
    // A negative start means "wait a moment", so the coins leave one by one.
    flyingCoins.push({ fromX: x, fromY: y, progress: -i * 0.12 });
  }
}

// Stars on the end-of-day screen pop in one at a time, each with a sparkle.
function popInStars() {
  if (starsShown < starsEarned && screenTime > 0.35 + starsShown * 0.3) {
    burstSparkles(dayEndStarX(starsShown), 145, 14, true);
    playSound(700 + starsShown * 200, 0.2, "triangle");
    starsShown += 1;
  }
}

// ---------------------------------------------------------------------------
// 11. DRAWING TOOLS: small helpers that the drawings below are built from.
// ---------------------------------------------------------------------------

// A path of a rectangle with rounded corners.
function roundRectPath(x, y, width, height, radius) {
  const r = Math.min(radius, width / 2, height / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + width, y, x + width, y + height, r);
  ctx.arcTo(x + width, y + height, x, y + height, r);
  ctx.arcTo(x, y + height, x, y, r);
  ctx.arcTo(x, y, x + width, y, r);
  ctx.closePath();
}

// "fill" can be a color or a gradient. "outline" is optional.
function roundRect(x, y, width, height, radius, fill, outline) {
  roundRectPath(x, y, width, height, radius);
  ctx.fillStyle = fill;
  ctx.fill();
  if (outline) stroke(outline, 2);
}

function circle(x, y, radius, fill, outline) {
  ellipse(x, y, radius, radius, fill, outline);
}

function ellipse(x, y, radiusX, radiusY, fill, outline) {
  ctx.beginPath();
  ctx.ellipse(x, y, Math.max(radiusX, 0.1), Math.max(radiusY, 0.1), 0, 0, Math.PI * 2);
  ctx.fillStyle = fill;
  ctx.fill();
  if (outline) stroke(outline, 2);
}

function stroke(color, width) {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.stroke();
}

function line(x1, y1, x2, y2, color, width) {
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.lineCap = "round";
  stroke(color, width);
}

// A gradient blends smoothly between colors. This is what makes things look
// rounded and shiny instead of flat. "stops" is a list of [position, color].
function gradient(x1, y1, x2, y2, stops) {
  const blend = ctx.createLinearGradient(x1, y1, x2, y2);
  for (const [position, color] of stops) blend.addColorStop(position, color);
  return blend;
}

// The same, but spreading out from a center point, like a glow.
function glow(x, y, radius, innerColor, outerColor) {
  const blend = ctx.createRadialGradient(x, y, 0, x, y, radius);
  blend.addColorStop(0, innerColor);
  blend.addColorStop(1, outerColor);
  return blend;
}

// Make a "#rrggbb" color lighter (amount above 0) or darker (below 0).
function shadeColor(hex, amount) {
  const number = parseInt(hex.slice(1), 16);
  const change = (value) => Math.round(clamp(value + amount * 255, 0, 255));
  const red = change((number >> 16) & 255);
  const green = change((number >> 8) & 255);
  const blue = change(number & 255);
  return "rgb(" + red + "," + green + "," + blue + ")";
}

function text(words, x, y, size, color, align, bold, outline) {
  ctx.font = (bold ? "bold " : "") + size + "px system-ui, sans-serif";
  ctx.textAlign = align || "center";
  if (outline) {
    ctx.strokeStyle = outline;
    ctx.lineWidth = 4;
    ctx.lineJoin = "round";
    ctx.strokeText(words, x, y);
  }
  ctx.fillStyle = color;
  ctx.fillText(words, x, y);
}

function drawStar(x, y, radius, fill, outline) {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const angle = -Math.PI / 2 + (i * Math.PI) / 5;
    const r = i % 2 === 0 ? radius : radius * 0.45; // alternate outer and inner points
    ctx.lineTo(x + Math.cos(angle) * r, y + Math.sin(angle) * r);
  }
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  if (outline) stroke(outline, 2);
}

// Draw something squashed and stretched. "amount" runs from 1 down to 0, and
// the shape wobbles wide-then-tall a few times as it settles.
function withSquash(x, y, amount, drawIt) {
  if (amount <= 0) {
    drawIt();
    return;
  }
  const wobble = Math.sin((1 - amount) * Math.PI * 3) * amount;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(1 + wobble * 0.22, 1 - wobble * 0.18);
  ctx.translate(-x, -y);
  drawIt();
  ctx.restore();
}

// An "ease" makes motion start or stop gently. This one overshoots a little
// and settles back, which makes things feel like they pop into place.
function easeOutBack(t) {
  const overshoot = 1.70158;
  return 1 + (overshoot + 1) * Math.pow(t - 1, 3) + overshoot * Math.pow(t - 1, 2);
}

function drawProgressBar(x, y, width, fraction, color) {
  roundRect(x, y, width, 7, 3.5, "rgba(0, 0, 0, 0.25)");
  if (fraction > 0) roundRect(x, y, width * clamp(fraction, 0, 1), 7, 3.5, color);
}

// ---------------------------------------------------------------------------
// 12. DRAWING EVERYTHING
// ---------------------------------------------------------------------------
function draw() {
  ctx.drawImage(background, 0, 0, WIDTH, HEIGHT);
  if (screen === "title") {
    drawTitle();
    drawParticles(true);
    return;
  }

  customers.forEach(drawCustomer);
  drawCounter();
  drawKitchen();
  drawParticles(false);
  drawTapRings();
  drawHint();
  drawPopups();
  drawHud();
  drawFlyingCoins();
  if (drag) drawDrag();

  if (screen === "paused") drawOverlay("Paused", "Tap anywhere to keep cooking");
  if (screen === "dayEnd") drawDayEnd();
  drawParticles(true);
}

// The street and kitchen floor never change, so we paint them once onto a
// hidden canvas and copy that picture every frame. That's far less work.
const background = buildBackground();

function buildBackground() {
  const hidden = document.createElement("canvas");
  hidden.width = WIDTH * pixelRatio;
  hidden.height = HEIGHT * pixelRatio;
  ctx = hidden.getContext("2d");
  ctx.scale(pixelRatio, pixelRatio);
  drawScenery();
  ctx = screenCtx; // back to painting on the screen
  return hidden;
}

function drawScenery() {
  // Sky
  ctx.fillStyle = gradient(0, 0, 0, 262, [[0, "#6ec3ff"], [1, "#d4f0ff"]]);
  ctx.fillRect(0, 0, WIDTH, 262);

  // Buildings across the street, each with rows of windows
  const buildings = [
    { x: -20, width: 150, top: 100, color: "#f7b9a6" },
    { x: 140, width: 140, top: 120, color: "#ffd6a5" },
    { x: 290, width: 170, top: 92, color: "#bde0fe" },
    { x: 470, width: 130, top: 118, color: "#caffbf" },
    { x: 610, width: 210, top: 104, color: "#e0c3fc" },
  ];
  for (const building of buildings) {
    roundRect(building.x, building.top, building.width, 210 - building.top, 6,
      gradient(0, building.top, 0, 210, [[0, building.color], [1, shadeColor(building.color, -0.12)]]));
    for (let wx = building.x + 18; wx < building.x + building.width - 24; wx += 34) {
      for (let wy = building.top + 16; wy < 190; wy += 30) {
        roundRect(wx, wy, 20, 18, 3, "#fdfdff", shadeColor(building.color, -0.25));
        line(wx + 10, wy, wx + 10, wy + 18, shadeColor(building.color, -0.25), 1.5);
      }
    }
  }

  // Sidewalk with paving lines and a curb
  ctx.fillStyle = gradient(0, 205, 0, 262, [[0, "#e3d5c3"], [1, "#c8b59e"]]);
  ctx.fillRect(0, 205, WIDTH, 57);
  for (let x = 0; x < WIDTH; x += 80) line(x, 210, x - 20, 262, "rgba(120, 95, 70, 0.25)", 2);
  ctx.fillStyle = "#b19c84";
  ctx.fillRect(0, 205, WIDTH, 5);

  // Potted plants at both ends of the sidewalk
  for (const plantX of [28, 772]) {
    ctx.beginPath();
    ctx.moveTo(plantX - 18, 232);
    ctx.lineTo(plantX + 18, 232);
    ctx.lineTo(plantX + 13, 262);
    ctx.lineTo(plantX - 13, 262);
    ctx.closePath();
    ctx.fillStyle = gradient(plantX - 18, 0, plantX + 18, 0, [[0, "#d9773b"], [1, "#a8541f"]]);
    ctx.fill();
    for (const [dx, dy, r] of [[-12, 220, 13], [10, 218, 14], [0, 206, 15]]) {
      circle(plantX + dx, dy, r, gradient(0, dy - r, 0, dy + r, [[0, "#7bd389"], [1, "#3c9a52"]]));
    }
  }

  // Striped awning with a scalloped edge
  ctx.fillStyle = "#c62f3c";
  ctx.fillRect(0, 40, WIDTH, 26);
  for (let x = 0; x < WIDTH; x += 50) {
    const color = (x / 50) % 2 === 0 ? "#e63946" : "#fff3e0";
    ctx.fillStyle = gradient(0, 40, 0, 66, [[0, shadeColor(color, -0.12)], [1, color]]);
    ctx.fillRect(x, 40, 50, 26);
    ellipse(x + 25, 66, 25, 10, color); // the scallop under each stripe
  }
  ctx.fillStyle = "rgba(0, 0, 0, 0.15)";
  ctx.fillRect(0, 40, WIDTH, 4);

  // Kitchen floor: checkered tiles
  for (let y = 300; y < HEIGHT; y += 50) {
    for (let x = 0; x < WIDTH; x += 50) {
      ctx.fillStyle = ((x + y) / 50) % 2 === 0 ? "#fff1dc" : "#ffe4c0";
      ctx.fillRect(x, y, 50, 50);
    }
  }
}

function drawCounter() {
  ctx.fillStyle = gradient(0, 262, 0, 300, [[0, "#e98a4b"], [1, "#c2622b"]]);
  ctx.fillRect(0, 262, WIDTH, 38);
  ctx.fillStyle = "#f7ad74"; // a bright edge where the light catches it
  ctx.fillRect(0, 262, WIDTH, 4);
  for (let x = 40; x < WIDTH; x += 130) {
    line(x, 274, x + 70, 274, "rgba(140, 60, 20, 0.25)", 2); // wood grain
    line(x + 40, 287, x + 120, 287, "rgba(140, 60, 20, 0.2)", 2);
  }
  ctx.fillStyle = "#9b4a1d";
  ctx.fillRect(0, 296, WIDTH, 4);
}

// A station's base: a soft shadow underneath, then a shaded panel on top.
function drawPanel(area, topColor, bottomColor, outline) {
  roundRect(area.x, area.y + 4, area.width, area.height, 12, "rgba(90, 50, 20, 0.15)");
  roundRect(area.x, area.y, area.width, area.height, 12,
    gradient(0, area.y, 0, area.y + area.height, [[0, topColor], [1, bottomColor]]), outline);
}

function drawLabel(area, label, color) {
  text(label, area.x + 10, area.y + 17, 13, color || "#ffffff", "left", true);
}

// Things that aren't on today's menu yet are covered and can't be tapped.
function drawLock(area) {
  roundRect(area.x, area.y, area.width, area.height, 12, "rgba(60, 45, 75, 0.72)");
  text("Later!", area.x + area.width / 2, area.y + area.height / 2 + 5, 14, "#ffffff", "center", true);
}

function drawKitchen() {
  const menu = DAYS[dayNumber - 1].menu;

  // Grill: dark metal, a warm glow under each spot, and grate bars
  drawPanel(GRILL, "#5d5d6a", "#34343c");
  drawLabel(GRILL, "Grill");
  GRILL_SPOTS.forEach((spot, i) => {
    const middleX = spot.x + spot.width / 2;
    const middleY = spot.y + spot.height / 2;
    roundRect(spot.x, spot.y, spot.width, spot.height, 9, "#1f1f26");
    roundRect(spot.x, spot.y, spot.width, spot.height, 9, glow(middleX, middleY, 34, "rgba(255, 110, 40, 0.35)", "rgba(255, 110, 40, 0)"));
    for (let bar = 0; bar < 4; bar++) line(spot.x + 6, spot.y + 12 + bar * 13, spot.x + spot.width - 6, spot.y + 12 + bar * 13, "#3d3d47", 2);
    const meat = grill[i];
    if (meat && !isDraggingMeat(grill, i)) {
      withSquash(middleX, middleY, meat.bounce / 0.25, () => drawGrillPatty(middleX, middleY, meat));
    }
  });
  if (!menu.burger) drawLock(GRILL);

  // Hot dog roller: shiny steel rollers
  drawPanel(ROLLER, "#6b7180", "#454a56");
  drawLabel(ROLLER, "Hot dogs");
  ROLLER_SPOTS.forEach((spot, i) => {
    roundRect(spot.x, spot.y, spot.width, spot.height, 9, "#2f333c");
    for (let bar = 0; bar < 3; bar++) {
      const barY = spot.y + 10 + bar * 14;
      roundRect(spot.x + 4, barY, spot.width - 8, 8, 4, gradient(0, barY, 0, barY + 8, [[0, "#e9edf2"], [1, "#8a93a3"]]));
    }
    const meat = roller[i];
    const middleX = spot.x + spot.width / 2;
    const middleY = spot.y + spot.height / 2;
    if (meat && !isDraggingMeat(roller, i)) {
      withSquash(middleX, middleY, meat.bounce / 0.25, () => drawRollerSausage(middleX, middleY, meat));
    }
  });
  if (!menu.hotdog) drawLock(ROLLER);

  drawBin(PATTY_BIN, "Patties", !menu.burger, () => {
    ellipse(PATTY_BIN.x + 38, PATTY_BIN.y + 40, 20, 15, rawMeatFill(PATTY_BIN.y + 25, PATTY_BIN.y + 55), "#c9615f");
    ellipse(PATTY_BIN.x + 56, PATTY_BIN.y + 32, 20, 15, rawMeatFill(PATTY_BIN.y + 17, PATTY_BIN.y + 47), "#c9615f");
  });
  drawBin(SAUSAGE_BIN, "Sausages", !menu.hotdog, () => {
    drawSausage(SAUSAGE_BIN.x + 46, SAUSAGE_BIN.y + 30, 0.72, "#f3a593");
    drawSausage(SAUSAGE_BIN.x + 46, SAUSAGE_BIN.y + 46, 0.72, "#ec9682");
  });

  // Plates. The chosen one glows gently.
  PLATE_SPOTS.forEach((spot, i) => {
    const selected = i === selectedPlate;
    const pulse = 0.6 + Math.sin(clock * 6) * 0.25;
    roundRect(spot.x, spot.y + 3, spot.width, spot.height, 12, "rgba(90, 50, 20, 0.12)");
    roundRect(spot.x, spot.y, spot.width, spot.height, 12, selected ? "#fff6c2" : "#fffaf3",
      selected ? "rgba(244, 163, 0, " + pulse + ")" : "#efe2d2");
    const plateY = spot.y + 62;
    ellipse(spot.x + spot.width / 2, plateY + 4, 32, 15, "rgba(0, 0, 0, 0.08)");
    ellipse(spot.x + spot.width / 2, plateY, 32, 15, gradient(0, plateY - 15, 0, plateY + 15, [[0, "#ffffff"], [1, "#dcd5cc"]]), "#cfc6ba");
    ellipse(spot.x + spot.width / 2, plateY - 1, 22, 9, "#f4f1ec");

    const plate = plates[i];
    if (!plate || isDragging("plate", i)) return;
    const middleX = spot.x + spot.width / 2;
    withSquash(middleX, plateY, plate.bounce / 0.25, () => {
      if (plate.kind === "burger") drawBurger(middleX, spot.y + 50, 0.85, plate.toppings, plate.meat);
      if (plate.kind === "hotdog") drawHotdog(middleX, spot.y + 54, 0.85, plate.toppings, plate.meat);
    });
  });

  drawBin(BURGER_BUN_BIN, "Burger buns", !menu.burger, () => {
    for (const dx of [-34, 0, 34]) drawBunTop(BURGER_BUN_BIN.x + 80 + dx, BURGER_BUN_BIN.y + 46 - (dx === 0 ? 6 : 0), 0.75);
  });
  drawBin(HOTDOG_BUN_BIN, "Hot dog buns", !menu.hotdog, () => {
    drawHotdog(HOTDOG_BUN_BIN.x + 80, HOTDOG_BUN_BIN.y + 28, 0.85, [], false);
    drawHotdog(HOTDOG_BUN_BIN.x + 80, HOTDOG_BUN_BIN.y + 44, 0.85, [], false);
  });

  TOPPING_BINS.forEach((bin) => {
    const label = bin.name[0].toUpperCase() + bin.name.slice(1);
    drawBin(bin, label, !isToppingUnlocked(bin.name), () => drawToppingIcon(bin));
  });

  drawFryer(menu);
  drawSodaMachine(menu);
  drawTrash();
}

function drawBin(area, label, locked, drawContents) {
  drawPanel(area, "#ffffff", "#f1e8dc", "#e6d8c6");
  roundRect(area.x + 6, area.y + 6, area.width - 12, area.height - 28, 9, "#f3ebe0");
  drawContents();
  text(label, area.x + area.width / 2, area.y + area.height - 8, 12, "#5c4632", "center", true);
  if (locked) drawLock(area);
}

function drawFryer(menu) {
  drawPanel(FRYER, "#d5dbe3", "#8f99a8", "#7d8796");
  drawLabel(FRYER, "Fryer", "#3d4450");
  const oilY = FRYER.y + 30;
  roundRect(FRYER.x + 14, oilY, 92, 50, 10, "#5d6573");
  roundRect(FRYER.x + 18, oilY + 4, 84, 42, 8,
    gradient(0, oilY, 0, oilY + 46, [[0, fryer ? "#ffd36b" : "#f0c060"], [1, "#c98a1a"]]));
  if (fryer) {
    for (let i = 0; i < 6; i++) {
      circle(FRYER.x + 26 + i * 14, oilY + 14 + Math.sin(clock * 12 + i) * 5, 3, "rgba(255, 248, 220, 0.9)"); // bubbles
    }
    // The basket sits in the oil while frying
    roundRect(FRYER.x + 30, oilY + 8, 60, 30, 5, "rgba(80, 80, 90, 0.35)", "#4a4f5a");
    drawProgressBar(FRYER.x + 14, FRYER.y + 84, 92, fryer.time / FRY_SECONDS, "#f4a300");
  }
  if (!menu.fries) drawLock(FRYER);

  // Fries tray, warmed by a heat lamp
  drawPanel(FRIES_TRAY, "#f6e6bb", "#e2c98a", "#d4b670");
  roundRect(FRIES_TRAY.x + 8, FRIES_TRAY.y + 4, FRIES_TRAY.width - 16, 10, 5,
    gradient(0, FRIES_TRAY.y + 4, 0, FRIES_TRAY.y + 14, [[0, "#ff9f43"], [1, "rgba(255, 159, 67, 0)"]]));
  const friesShown = friesReady - (isDragging("fries") ? 1 : 0); // one may be in your hand
  for (let i = 0; i < friesShown; i++) drawFries(FRIES_TRAY.x + 30 + i * 40, FRIES_TRAY.y + 44, 0.8);
  if (friesReady === 0 && menu.fries) text("Fries go here", FRIES_TRAY.x + 107, FRIES_TRAY.y + 48, 14, "#8a6d3b");
  if (!menu.fries) drawLock(FRIES_TRAY);
}

function drawSodaMachine(menu) {
  const area = SODA_MACHINE;
  drawPanel(area, "#3cc3b4", "#1f8a7e", "#187167");
  drawLabel(area, "Soda");
  circle(area.x + 40, area.y + 40, 13, "#ffffff", "#c4f1eb");
  text("S", area.x + 40, area.y + 46, 16, "#1f8a7e", "center", true);
  roundRect(area.x + 34, area.y + 54, 12, 9, 3, "#2d3436"); // nozzle
  roundRect(area.x + 14, area.y + 66, 52, 6, 3, "#167066");  // drip tray

  CUP_SPOTS.forEach((spot, i) => {
    const cup = cups[i];
    if (!cup || isDragging("cup", i)) return;
    const fill = cup.state === "full" ? 1 : cup.time / (SODA_SECONDS * upgradeEffect("soda"));
    const middleX = spot.x + spot.width / 2;
    withSquash(middleX, spot.y + 66, cup.bounce / 0.25, () => drawSoda(middleX, spot.y + 46, 0.85, fill));
  });
}

function drawTrash() {
  const area = TRASH;
  const glowing = trashMode && Math.sin(clock * 10) > 0;
  drawPanel(area, trashMode ? "#ffe08a" : "#d2d7dc", trashMode ? "#ffc94d" : "#a3abb3", glowing ? "#f4a300" : "#8e969e");
  const canX = area.x + 18;
  roundRect(canX, area.y + 24, 50, 50, 6, gradient(canX, 0, canX + 50, 0, [[0, "#8a939c"], [0.5, "#b8c0c8"], [1, "#7a838c"]]));
  for (let i = 1; i < 4; i++) line(canX + i * 12.5, area.y + 30, canX + i * 12.5, area.y + 68, "rgba(60, 60, 70, 0.35)", 2);
  roundRect(area.x + 12, area.y + 15, 62, 11, 5, "#5c636b");
  roundRect(area.x + 34, area.y + 9, 18, 7, 3, "#5c636b");
  text(trashMode ? "Tap food" : "Trash", area.x + area.width / 2, area.y + 88, 12, "#343a40", "center", true);
}

// ---- Food drawings ----

function rawMeatFill(top, bottom) {
  return gradient(0, top, 0, bottom, [[0, "#f6a5a5"], [1, "#d96f6f"]]);
}

function drawGrillPatty(x, y, meat) {
  const looks = {
    cooking: ["#f4a0a0", "#d66a6a", "#c25b5b"],
    cooked: ["#9a5a33", "#5b301a", "#3d1e0e"],
    burnt: ["#4a4040", "#1d1818", "#0c0a0a"],
  }[meat.state];
  ellipse(x, y + 3, 22, 16, "rgba(0, 0, 0, 0.3)");
  ellipse(x, y, 22, 17, gradient(0, y - 17, 0, y + 17, [[0, looks[0]], [1, looks[1]]]), looks[2]);
  // Bumpy meat texture
  for (const [dx, dy] of [[-9, -5], [6, -7], [-3, 4], [10, 3], [-12, 5]]) {
    circle(x + dx, y + dy, 2.2, "rgba(255, 255, 255, 0.12)");
  }
  if (meat.state !== "cooking") {
    for (const offset of [-8, 0, 8]) { // grill marks
      line(x - 13 + offset, y + 9, x - 3 + offset, y - 9, meat.state === "cooked" ? "#3a1c0c" : "#000000", 3);
    }
  }
  if (meat.state === "cooking") {
    drawProgressBar(x - 20, y + 24, 40, meat.time / (PATTY_COOK_SECONDS * upgradeEffect("grill")), "#7ac74f");
  }
  if (meat.state === "cooked") drawBurnWarning(x, y, meat, PATTY_COOK_SECONDS, 25);
}

// Cooked meat flashes a red ring just before it burns.
function drawBurnWarning(x, y, meat, cookSeconds, radius) {
  const readyAt = cookSeconds * upgradeEffect("grill");
  const timeLeft = readyAt + BURN_SECONDS * upgradeEffect("timer") - meat.time;
  if (timeLeft < 2.5 && Math.floor(clock * 6) % 2 === 0) {
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    stroke("#ff3b30", 3);
  }
}

function drawRollerSausage(x, y, meat) {
  const colors = { cooking: "#f3a593", cooked: "#b5462f", burnt: "#2b2422" };
  drawSausage(x, y, 0.75, colors[meat.state]);
  if (meat.state === "cooking") {
    drawProgressBar(x - 20, y + 15, 40, meat.time / (SAUSAGE_COOK_SECONDS * upgradeEffect("grill")), "#7ac74f");
  }
  if (meat.state === "cooked") drawBurnWarning(x, y, meat, SAUSAGE_COOK_SECONDS, 26);
}

function drawSausage(x, y, scale, color) {
  const s = scale;
  roundRect(x - 31 * s, y - 7 * s, 62 * s, 14 * s, 7 * s,
    gradient(0, y - 7 * s, 0, y + 7 * s, [[0, shadeColor(color, 0.15)], [1, shadeColor(color, -0.15)]]),
    shadeColor(color, -0.3));
  line(x - 22 * s, y - 3 * s, x + 18 * s, y - 3 * s, "rgba(255, 255, 255, 0.45)", 2 * s); // shine
}

const BUN_OUTLINE = "rgba(130, 70, 25, 0.6)";

// The top half of a burger bun: a shaded dome with sesame seeds.
function drawBunTop(x, bottomY, s) {
  ctx.beginPath();
  ctx.ellipse(x, bottomY, 29 * s, 17 * s, 0, Math.PI, 0);
  ctx.closePath();
  ctx.fillStyle = gradient(0, bottomY - 17 * s, 0, bottomY, [[0, "#f7c57d"], [1, "#d98b3a"]]);
  ctx.fill();
  stroke(BUN_OUTLINE, 1.5);
  ctx.beginPath(); // a highlight where the light hits
  ctx.ellipse(x - 6 * s, bottomY - 9 * s, 13 * s, 5 * s, -0.2, Math.PI, Math.PI * 1.9);
  stroke("rgba(255, 255, 255, 0.45)", 2.5 * s);
  for (const [dx, dy, tilt] of [[-14, -6, 0.6], [-4, -12, -0.4], [8, -9, 0.3], [16, -4, -0.6], [2, -4, 0.9]]) {
    ctx.beginPath();
    ctx.ellipse(x + dx * s, bottomY + dy * s, 2.2 * s, 1.2 * s, tilt, 0, Math.PI * 2);
    ctx.fillStyle = "#fff4d6";
    ctx.fill();
  }
}

// A burger is drawn from the bottom up, one layer at a time.
function drawBurger(x, y, scale, toppings, hasPatty) {
  const s = scale;
  roundRect(x - 28 * s, y + 6 * s, 56 * s, 12 * s, 6 * s,
    gradient(0, y + 6 * s, 0, y + 18 * s, [[0, "#e9a65c"], [1, "#c47833"]]), BUN_OUTLINE); // bottom bun
  let top = y + 6 * s;

  if (hasPatty) {
    top -= 10 * s;
    roundRect(x - 30 * s, top, 60 * s, 11 * s, 5 * s,
      gradient(0, top, 0, top + 11 * s, [[0, "#7c4626"], [1, "#4a2712"]]), "#341a0a");
    for (const dx of [-18, -6, 8, 20]) circle(x + dx * s, top + 4 * s, 1.6 * s, "rgba(255, 255, 255, 0.15)");
  }

  for (const name of toppings) {
    if (name === "lettuce") {
      top -= 6 * s;
      for (let i = 0; i < 6; i++) circle(x - 26 * s + i * 10.4 * s, top + 4 * s, 5.5 * s, i % 2 ? "#6cc24a" : "#58b03a");
    }
    if (name === "tomato") {
      top -= 6 * s;
      for (const dx of [-13, 13]) {
        roundRect(x + dx * s - 14 * s, top, 28 * s, 6 * s, 3 * s, "#e5483b", "#a8261b");
        circle(x + dx * s, top + 3 * s, 1.4 * s, "#ffd0b5");
      }
    }
    if (name === "onion") {
      top -= 4 * s;
      for (const dx of [-14, 0, 14]) {
        ctx.beginPath();
        ctx.ellipse(x + dx * s, top + 2 * s, 8 * s, 2.5 * s, 0, 0, Math.PI * 2);
        stroke("#c39bd3", 1.8 * s);
      }
    }
    if (name === "ketchup" || name === "mustard") {
      top -= 4 * s;
      const color = TOPPING_COLORS[name];
      roundRect(x - 25 * s, top, 50 * s, 4 * s, 2 * s, color);
      for (const [dx, length] of [[-15, 5], [2, 7], [16, 4]]) { // drips
        roundRect(x + dx * s - 2 * s, top + 2 * s, 4 * s, length * s, 2 * s, color);
      }
    }
  }
  // The top bun only goes on once there's a patty, so it reads as "done".
  if (hasPatty) drawBunTop(x, top + 1 * s, s);
}

function drawHotdog(x, y, scale, toppings, hasSausage) {
  const s = scale;
  roundRect(x - 33 * s, y - 3 * s, 66 * s, 20 * s, 10 * s,
    gradient(0, y - 3 * s, 0, y + 17 * s, [[0, "#f5b867"], [1, "#c97b34"]]), BUN_OUTLINE);
  line(x - 26 * s, y + 3 * s, x + 26 * s, y + 3 * s, "rgba(130, 70, 25, 0.35)", 2 * s); // the bun's split
  if (hasSausage) drawSausage(x, y, s * 1.1, "#b5462f");
  if (toppings.includes("onion")) {
    for (let i = 0; i < 7; i++) {
      roundRect(x - 22 * s + i * 7 * s, y - 4 * s + (i % 2) * 2 * s, 3.5 * s, 3.5 * s, 1, "#f4ecf7", "#c39bd3");
    }
  }
  for (const sauce of ["ketchup", "mustard"]) {
    if (!toppings.includes(sauce)) continue;
    ctx.beginPath();
    const shift = sauce === "mustard" ? 3 : -3;
    for (let i = 0; i <= 8; i++) {
      const pointX = x - 24 * s + i * 6 * s;
      const pointY = y + shift * s + (i % 2 === 0 ? -3 : 3) * s; // a zigzag
      if (i === 0) ctx.moveTo(pointX, pointY);
      else ctx.lineTo(pointX, pointY);
    }
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    stroke(TOPPING_COLORS[sauce], 3 * s);
  }
}

function drawFries(x, y, scale) {
  const s = scale;
  for (let i = 0; i < 7; i++) {
    const fryX = x - 14 * s + i * 4.4 * s;
    const fryTop = y - 24 * s + (i % 3) * 3 * s;
    roundRect(fryX, fryTop, 4 * s, 22 * s, 1.5 * s,
      gradient(0, fryTop, 0, fryTop + 22 * s, [[0, "#ffe27a"], [1, "#f2b632"]]), "rgba(190, 120, 20, 0.6)");
  }
  ctx.beginPath(); // the carton
  ctx.moveTo(x - 18 * s, y - 7 * s);
  ctx.quadraticCurveTo(x, y - 1 * s, x + 18 * s, y - 7 * s);
  ctx.lineTo(x + 12 * s, y + 18 * s);
  ctx.lineTo(x - 12 * s, y + 18 * s);
  ctx.closePath();
  ctx.fillStyle = gradient(x - 18 * s, 0, x + 18 * s, 0, [[0, "#ff5a5f"], [0.5, "#e63946"], [1, "#b8222e"]]);
  ctx.fill();
  stroke("#8f1823", 1.5);
  drawStar(x, y + 7 * s, 5 * s, "#ffd166");
}

function drawSoda(x, y, scale, fill) {
  const s = scale;
  const top = y - 22 * s;
  const bottom = y + 22 * s;
  line(x + 4 * s, top - 2 * s, x + 11 * s, top - 15 * s, "#ff5d8f", 3.5 * s); // straw
  line(x + 6 * s, top - 5 * s, x + 7.5 * s, top - 8 * s, "#ffffff", 3.5 * s);

  // The cup is a little wider at the top than at the bottom.
  const cupPath = () => {
    ctx.beginPath();
    ctx.moveTo(x - 15 * s, top);
    ctx.lineTo(x + 15 * s, top);
    ctx.lineTo(x + 11 * s, bottom);
    ctx.lineTo(x - 11 * s, bottom);
    ctx.closePath();
  };
  cupPath();
  ctx.fillStyle = gradient(x - 15 * s, 0, x + 15 * s, 0, [[0, "#e6edf7"], [0.4, "#ffffff"], [1, "#cfd8e6"]]);
  ctx.fill();

  // The drink fills from the bottom, clipped to the cup's shape.
  const level = bottom - (bottom - top - 4 * s) * clamp(fill, 0, 1);
  ctx.save();
  cupPath();
  ctx.clip();
  ctx.fillStyle = gradient(0, level, 0, bottom, [[0, "#9a5326"], [1, "#5a2a10"]]);
  ctx.fillRect(x - 16 * s, level, 32 * s, bottom - level);
  if (fill >= 1) {
    roundRect(x - 9 * s, level + 2 * s, 7 * s, 6 * s, 1.5, "rgba(230, 245, 255, 0.7)"); // ice
    roundRect(x + 2 * s, level + 4 * s, 7 * s, 6 * s, 1.5, "rgba(230, 245, 255, 0.7)");
  }
  ctx.restore();

  cupPath();
  stroke("#9aa8bd", 1.5);
  ctx.fillStyle = "rgba(58, 134, 255, 0.85)";
  ctx.fillRect(x - 13.5 * s, y - 4 * s, 27 * s, 7 * s); // stripe
  roundRect(x - 16 * s, top - 3 * s, 32 * s, 5 * s, 2.5 * s, "#dfe6f0", "#9aa8bd"); // lid
}

function drawToppingIcon(bin) {
  const x = bin.x + bin.width / 2;
  const y = bin.y + 32;
  if (bin.name === "ketchup" || bin.name === "mustard") {
    const color = TOPPING_COLORS[bin.name];
    roundRect(x - 11, y - 16, 22, 34, 7,
      gradient(x - 11, 0, x + 11, 0, [[0, shadeColor(color, 0.15)], [1, shadeColor(color, -0.15)]]), shadeColor(color, -0.3));
    roundRect(x - 8, y - 22, 16, 8, 3, "#ffffff", "#cccccc"); // cap
    roundRect(x - 2, y - 29, 4, 8, 2, shadeColor(color, -0.2));  // nozzle
    roundRect(x - 9, y - 4, 18, 10, 3, "rgba(255, 255, 255, 0.85)"); // label
    line(x - 6, y - 10, x - 6, y + 12, "rgba(255, 255, 255, 0.35)", 2); // shine
  } else if (bin.name === "onion") {
    ellipse(x, y + 2, 16, 15, gradient(0, y - 13, 0, y + 17, [[0, "#f6ecf9"], [1, "#c9a2d8"]]), "#a678b8");
    for (const r of [10, 5]) {
      ctx.beginPath();
      ctx.ellipse(x, y + 2, r, r * 0.9, 0, 0, Math.PI * 2);
      stroke("rgba(166, 120, 184, 0.7)", 1.5);
    }
    line(x, y - 13, x + 3, y - 21, "#6cc24a", 3); // sprout
  } else if (bin.name === "tomato") {
    circle(x, y + 2, 17, glow(x - 5, y - 4, 22, "#ff8a7a", "#d8332a"), "#a8261b");
    drawStar(x, y - 13, 6, "#4caf50");
    ellipse(x - 7, y - 4, 4, 2.5, "rgba(255, 255, 255, 0.5)"); // shine
  } else {
    for (const [dx, dy, color] of [[-9, 4, "#4ea83a"], [9, 4, "#4ea83a"], [0, -2, "#6cc24a"]]) {
      for (let i = 0; i < 5; i++) circle(x + dx - 8 + i * 4, y + dy + Math.sin(i * 2) * 2, 7, color);
      line(x + dx - 8, y + dy, x + dx + 8, y + dy, "rgba(255, 255, 255, 0.4)", 1.5); // leaf vein
    }
  }
}

function drawCoin(x, y, radius) {
  circle(x, y, radius, glow(x - radius * 0.3, y - radius * 0.3, radius * 1.4, "#fff2a8", "#e8a317"), "#b07a0a");
  text("$", x, y + radius * 0.4, radius * 1.1, "#9c6a06", "center", true);
}

// ---- Customers ----

function drawCustomer(customer) {
  const fraction = customer.patience / customer.maxPatience;
  const mood = !customer.happy ? "angry" :
    customer.state === "leaving" ? "happy" :
    fraction > 0.5 ? "happy" : fraction > 0.25 ? "worried" : "angry";

  // Small movements make a drawing feel alive.
  let offsetX = 0;
  let offsetY = 0;
  if (customer.state === "waiting") {
    offsetY = Math.sin(clock * 2 + customer.phase) * 1.5; // gentle breathing
    if (mood === "angry" && Math.sin(clock * 1.7 + customer.phase) > 0.5) {
      offsetX = Math.sin(clock * 40) * 2; // an impatient fidget, now and then
    }
  } else {
    offsetY = -Math.abs(Math.sin(clock * 10 + customer.phase)) * 5; // a walking bob
  }
  if (customer.bounce > 0) offsetY -= Math.sin((1 - customer.bounce / 0.6) * Math.PI) * 16; // a happy hop
  if (customer.shake > 0) offsetX += Math.sin(clock * 45) * 5; // "no thanks"

  ctx.save();
  ctx.translate(customer.x + offsetX, offsetY);
  drawPerson(customer.look, mood, customer.blinkTimer < 0, customer.state === "waiting");
  ctx.restore();

  if (customer.state === "waiting") drawOrderBubble(customer);
}

// Draws one person centered at x = 0. drawCustomer() moves them into place.
function drawPerson(look, mood, blinking, handsOnCounter) {
  const skinOutline = shadeColor(look.skin, -0.3);

  // Body and shirt collar
  roundRect(-42, 226, 84, 58, 26,
    gradient(0, 226, 0, 284, [[0, shadeColor(look.shirt, 0.12)], [1, shadeColor(look.shirt, -0.15)]]),
    shadeColor(look.shirt, -0.3));
  ctx.beginPath();
  ctx.moveTo(-12, 228);
  ctx.lineTo(12, 228);
  ctx.lineTo(0, 242);
  ctx.closePath();
  ctx.fillStyle = shadeColor(look.shirt, 0.3);
  ctx.fill();
  roundRect(-9, 218, 18, 14, 5, shadeColor(look.skin, -0.08)); // neck

  if (handsOnCounter) {
    circle(-30, 259, 9, look.skin, skinOutline);
    circle(30, 259, 9, look.skin, skinOutline);
  }

  // Ears, then the head with soft shading
  circle(-33, 198, 7, look.skin, skinOutline);
  circle(33, 198, 7, look.skin, skinOutline);
  circle(0, 196, 34, glow(-10, 184, 46, shadeColor(look.skin, 0.1), shadeColor(look.skin, -0.06)), skinOutline);

  drawHair(look);

  // Eyes: closed for a split second when blinking
  for (const side of [-1, 1]) {
    const eyeX = side * 12;
    if (blinking) {
      line(eyeX - 5, 197, eyeX + 5, 197, "#2b2b2b", 2.5);
    } else {
      ellipse(eyeX, 196, 5.5, 6.5, "#ffffff", "rgba(0, 0, 0, 0.15)");
      circle(eyeX, 197.5, 3.4, "#2b2b2b");
      circle(eyeX - 1.2, 195.8, 1.2, "#ffffff");
    }
  }

  // Eyebrows show worry or annoyance
  if (mood === "worried") {
    line(-17, 185, -7, 183, "#3a2a1a", 2.5);
    line(17, 185, 7, 183, "#3a2a1a", 2.5);
  }
  if (mood === "angry") {
    line(-18, 182, -7, 188, "#3a2a1a", 3);
    line(18, 182, 7, 188, "#3a2a1a", 3);
  }

  // Nose and cheeks
  ctx.beginPath();
  ctx.arc(0, 205, 3.5, 0.2 * Math.PI, 0.8 * Math.PI);
  stroke(skinOutline, 2);
  ellipse(-21, 210, 6, 4, "rgba(255, 110, 110, 0.3)");
  ellipse(21, 210, 6, 4, "rgba(255, 110, 110, 0.3)");

  // Mouth
  ctx.beginPath();
  if (mood === "happy") {
    ctx.arc(0, 211, 9, 0.1 * Math.PI, 0.9 * Math.PI);
    ctx.closePath();
    ctx.fillStyle = "#7a2e2e";
    ctx.fill();
    ellipse(0, 217, 4.5, 2.2, "#ff8a8a"); // tongue
  } else if (mood === "worried") {
    ctx.moveTo(-8, 217);
    ctx.quadraticCurveTo(-3, 214, 0, 217);
    ctx.quadraticCurveTo(4, 220, 8, 217);
    stroke("#4a2a2a", 2.5);
  } else {
    ctx.arc(0, 225, 9, 1.2 * Math.PI, 1.8 * Math.PI);
    stroke("#4a2a2a", 3);
  }

  // A little cartoon "grr" mark over the head of a cross customer
  if (mood === "angry") {
    line(20, 158, 32, 170, "#e63946", 3);
    line(32, 158, 20, 170, "#e63946", 3);
  }
}

function drawHair(look) {
  const hairFill = gradient(0, 160, 0, 200, [[0, shadeColor(look.hair, 0.12)], [1, look.hair]]);
  const shine = shadeColor(look.hair, 0.3);

  if (look.hairStyle === "short") {
    ctx.beginPath();
    ctx.arc(0, 192, 36, Math.PI * 1.02, Math.PI * 1.98);
    ctx.quadraticCurveTo(20, 176, 0, 182);
    ctx.quadraticCurveTo(-22, 176, -36, 190);
    ctx.fillStyle = hairFill;
    ctx.fill();
    ctx.beginPath();
    ctx.arc(-6, 178, 14, Math.PI * 1.15, Math.PI * 1.55);
    stroke(shine, 3);
  }
  if (look.hairStyle === "puffy") {
    for (const [dx, dy, r] of [[-28, 182, 13], [-18, 168, 15], [0, 162, 17], [18, 168, 15], [28, 182, 13]]) {
      circle(dx, dy, r, hairFill);
    }
    circle(-8, 160, 4, shine);
  }
  if (look.hairStyle === "cap") {
    const capColor = shadeColor(look.shirt, -0.1);
    ctx.beginPath();
    ctx.arc(0, 190, 35, Math.PI, 0);
    ctx.closePath();
    ctx.fillStyle = gradient(0, 155, 0, 190, [[0, shadeColor(capColor, 0.15)], [1, capColor]]);
    ctx.fill();
    stroke(shadeColor(capColor, -0.25), 2);
    roundRect(4, 182, 46, 9, 4, shadeColor(capColor, -0.08), shadeColor(capColor, -0.25)); // brim
    circle(0, 156, 4, shadeColor(capColor, 0.25)); // button on top
    roundRect(-34, 186, 8, 12, 4, look.hair); // hair peeking out
  }
  if (look.hairStyle === "bald") {
    ellipse(-10, 172, 9, 5, "rgba(255, 255, 255, 0.35)"); // a shiny head
  }
}

function drawOrderBubble(customer) {
  const items = customer.order;
  const width = items.length * 52 + 12;
  const x = customer.x - width / 2;

  // The bubble pops in with a little overshoot when the customer arrives.
  const pop = customer.bubbleAge < 0.3 ? easeOutBack(customer.bubbleAge / 0.3) : 1;
  ctx.save();
  ctx.translate(customer.x, 158);
  ctx.scale(pop, pop);
  ctx.translate(-customer.x, -158);

  roundRect(x + 3, 74, width, 78, 14, "rgba(60, 40, 80, 0.15)"); // shadow
  ctx.beginPath(); // the tail pointing down at the customer
  ctx.moveTo(customer.x - 9, 146);
  ctx.lineTo(customer.x + 9, 146);
  ctx.lineTo(customer.x, 160);
  ctx.closePath();
  ctx.fillStyle = "#ffffff";
  ctx.fill();
  stroke("#d9cbe6", 2);
  roundRect(x, 70, width, 78, 14, "#ffffff", "#d9cbe6");

  items.forEach((item, i) => {
    const itemX = x + 32 + i * 52;
    if (item.kind === "burger") drawBurger(itemX, 102, 0.62, item.toppings, true);
    if (item.kind === "hotdog") drawHotdog(itemX, 106, 0.62, item.toppings, true);
    if (item.kind === "fries") drawFries(itemX, 106, 0.7);
    if (item.kind === "soda") drawSoda(itemX, 110, 0.6, 1);
    if (item.served) { // a green check mark over finished items
      circle(itemX, 106, 15, "rgba(31, 157, 85, 0.92)", "#ffffff");
      ctx.beginPath();
      ctx.moveTo(itemX - 7, 106);
      ctx.lineTo(itemX - 2, 112);
      ctx.lineTo(itemX + 8, 99);
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      stroke("#ffffff", 3);
    }
  });

  // The patience bar shrinks and changes color from green to red.
  const fraction = customer.patience / customer.maxPatience;
  const color = fraction > 0.5 ? "#2ecc71" : fraction > 0.25 ? "#f39c12" : "#e74c3c";
  drawProgressBar(x + 8, 134, width - 16, fraction, color);
  ctx.restore();
}

// ---- Dragging ----

// While something is being dragged, its usual spot is drawn empty.
function isDragging(type, index) {
  return Boolean(drag) && drag.source.type === type && (index === undefined || drag.source.index === index);
}

function isDraggingMeat(slots, index) {
  return isDragging("meat", index) && drag.source.slots === slots;
}

// The dragged item follows the finger, lifted up with a shadow underneath.
function drawDrag() {
  drawDropHighlight();
  const { x, y, source } = drag;
  ellipse(x, y + 28, 26, 8, "rgba(0, 0, 0, 0.18)");
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(1.1, 1.1); // a little bigger, as if picked up toward you
  ctx.translate(-x, -y);

  if (source.type === "plate" && plates[source.index]) {
    const plate = plates[source.index];
    ellipse(x, y + 12, 32, 15, gradient(0, y - 3, 0, y + 27, [[0, "#ffffff"], [1, "#dcd5cc"]]), "#cfc6ba");
    if (plate.kind === "burger") drawBurger(x, y, 0.85, plate.toppings, plate.meat);
    else drawHotdog(x, y + 4, 0.85, plate.toppings, plate.meat);
  }
  if (source.type === "meat") {
    const meat = source.slots[source.index];
    if (meat && source.kind === "burger") drawGrillPatty(x, y, meat);
    if (meat && source.kind === "hotdog") drawRollerSausage(x, y, meat);
  }
  if (source.type === "topping") drawToppingIcon({ name: source.name, x: x - 30, y: y - 32, width: 60 });
  if (source.type === "bun" && source.kind === "burger") drawBunTop(x, y + 8, 0.9);
  if (source.type === "bun" && source.kind === "hotdog") drawHotdog(x, y, 0.85, [], false);
  if (source.type === "fries") drawFries(x, y, 0.85);
  if (source.type === "cup") drawSoda(x, y, 0.85, 1);
  ctx.restore();
}

// Whatever the dragged item is over lights up, so you can see where it'll go.
function drawDropHighlight() {
  const { x, y } = drag;
  const yellow = "rgba(255, 209, 102, 0.95)";
  if (inside(x, y, TRASH)) {
    roundRectPath(TRASH.x - 3, TRASH.y - 3, TRASH.width + 6, TRASH.height + 6, 14);
    stroke("#e63946", 4);
    return;
  }
  const customer = customerAt(x, y);
  if (customer) {
    roundRectPath(customer.x - 62, 64, 124, 226, 18);
    stroke(yellow, 4);
    return;
  }
  const spot = PLATE_SPOTS.find((area) => inside(x, y, area));
  if (spot) {
    roundRectPath(spot.x - 3, spot.y - 3, spot.width + 6, spot.height + 6, 14);
    stroke(yellow, 4);
  }
}

// ---- Top bar, messages and screens ----

function drawHud() {
  ctx.fillStyle = gradient(0, 0, 0, 40, [[0, "#4a3560"], [1, "#2f2140"]]);
  ctx.fillRect(0, 0, WIDTH, 40);
  text("Day " + dayNumber, 16, 27, 19, "#ffffff", "left", true);

  // The coin icon bulges a little each time a coin lands.
  const bulge = 1 + Math.max(coinPulse, 0) * 1.5;
  drawCoin(COIN_TARGET.x, COIN_TARGET.y, 11 * bulge);
  text(String(Math.floor(shownCoins)), WIDTH - 16, 27, 19, "#ffd166", "right", true);

  // How close today's earnings are to each star.
  const barX = 230;
  const barWidth = 300;
  const fraction = bestPossible > 0 ? dayEarnings / bestPossible : 0;
  roundRect(barX, 14, barWidth, 12, 6, "rgba(0, 0, 0, 0.35)");
  if (fraction > 0) {
    roundRect(barX, 14, barWidth * clamp(fraction / 0.8, 0, 1), 12, 6,
      gradient(0, 14, 0, 26, [[0, "#ffe08a"], [1, "#f4a300"]]));
  }
  [0.4, 0.6, 0.8].forEach((mark) => {
    const reached = fraction >= mark;
    drawStar(barX + barWidth * (mark / 0.8), 20, 11, reached ? "#ffd166" : "#6e5c80", reached ? "#b07a0a" : "#4a3a5a");
  });
  text("Today " + dayEarnings, barX - 14, 27, 15, "#ffffff", "right");
  const left = waitingLine.length + customers.filter((c) => c.state !== "leaving").length;
  text(left + " left", barX + barWidth + 30, 27, 15, "#ffffff", "left");
}

function showHint(words, seconds) {
  hintText = words;
  hintTime = seconds;
}

// Hints sit on a dark rounded "pill" so they're easy to read anywhere.
function drawHint() {
  if (hintTime <= 0) return;
  ctx.font = "bold 15px system-ui, sans-serif";
  const width = ctx.measureText(hintText).width + 28;
  roundRect(WIDTH / 2 - width / 2, 268, width, 26, 13, "rgba(47, 33, 64, 0.88)");
  text(hintText, WIDTH / 2, 286, 15, "#ffffff", "center", true);
}

function addPopup(words, x, y, color) {
  popups.push({ text: words, x: x, y: y, color: color, life: 1.5 });
}

function drawPopups() {
  for (const popup of popups) {
    ctx.globalAlpha = clamp(popup.life / 0.5, 0, 1); // fade out at the end
    text(popup.text, popup.x, popup.y, 28, popup.color, "center", true, "#ffffff");
  }
  ctx.globalAlpha = 1;
}

function drawParticles(front) {
  for (const particle of particles) {
    if (Boolean(particle.front) !== front) continue;
    const life = particle.life / particle.maxLife; // 1 when new, 0 when gone
    if (particle.kind === "sparkle") {
      ctx.globalAlpha = life;
      drawSparkle(particle.x, particle.y, particle.size, particle.color);
    } else {
      ctx.globalAlpha = life * (particle.kind === "smoke" ? 0.55 : 0.4);
      const radius = particle.size * (1 + (1 - life) * 1.8); // puffs grow as they rise
      circle(particle.x, particle.y, radius, particle.kind === "smoke" ? "#4a4242" : "#ffffff");
    }
  }
  ctx.globalAlpha = 1;
}

// A four-pointed twinkle shape.
function drawSparkle(x, y, size, color) {
  ctx.beginPath();
  ctx.moveTo(x, y - size);
  ctx.quadraticCurveTo(x, y, x + size, y);
  ctx.quadraticCurveTo(x, y, x, y + size);
  ctx.quadraticCurveTo(x, y, x - size, y);
  ctx.quadraticCurveTo(x, y, x, y - size);
  ctx.fillStyle = color;
  ctx.fill();
}

function drawTapRings() {
  for (const ring of tapRings) {
    const life = ring.life / 0.35;
    ctx.beginPath();
    ctx.arc(ring.x, ring.y, 10 + (1 - life) * 18, 0, Math.PI * 2);
    stroke("rgba(255, 255, 255, " + life * 0.8 + ")", 3);
  }
}

// Coins fly in an arc: a straight line, lifted by a curve in the middle.
function drawFlyingCoins() {
  for (const coin of flyingCoins) {
    if (coin.progress < 0) continue; // still waiting for its turn
    const t = coin.progress;
    const smooth = t * t * (3 - 2 * t); // slow at the start and end
    const x = coin.fromX + (COIN_TARGET.x - coin.fromX) * smooth;
    const y = coin.fromY + (COIN_TARGET.y - coin.fromY) * smooth - Math.sin(Math.PI * t) * 90;
    drawCoin(x, y, 10);
  }
}

function drawButton(button) {
  const base = button.disabled ? "#b8aec4" : button.big ? "#e63946" : "#6a4c93";
  roundRect(button.x, button.y + 5, button.width, button.height, 14, shadeColor(base, -0.28)); // a solid "edge"
  roundRect(button.x, button.y, button.width, button.height, 14,
    gradient(0, button.y, 0, button.y + button.height, [[0, shadeColor(base, 0.14)], [1, base]]));
  roundRect(button.x + 8, button.y + 4, button.width - 16, button.height * 0.32, 10, "rgba(255, 255, 255, 0.18)");
  text(button.label, button.x + button.width / 2, button.y + button.height / 2 + 7,
    button.big ? 24 : 17, "#ffffff", "center", true);
}

function drawOverlay(big, small) {
  ctx.fillStyle = "rgba(47, 33, 64, 0.75)";
  ctx.fillRect(0, 0, WIDTH, HEIGHT);
  text(big, WIDTH / 2, HEIGHT / 2 - 10, 52, "#ffffff", "center", true);
  text(small, WIDTH / 2, HEIGHT / 2 + 32, 20, "#f3e6ff");
}

function drawTitle() {
  ctx.fillStyle = "rgba(47, 33, 64, 0.45)";
  ctx.fillRect(0, 0, WIDTH, HEIGHT);
  roundRect(150, 116, 500, 180, 26, "rgba(60, 30, 20, 0.25)");
  roundRect(150, 110, 500, 180, 26, gradient(0, 110, 0, 290, [[0, "#fff8ec"], [1, "#ffe3c2"]]), "#e9c79e");
  text("SIZZLE STREET", WIDTH / 2, 188, 60, "#e63946", "center", true, "#ffffff");
  text("Burgers · Hot Dogs · Fries · Soda", WIDTH / 2, 230, 20, "#6a4c93", "center", true);

  // The food on the title card bobs up and down.
  drawBurger(245, 258 + Math.sin(clock * 3) * 4, 0.85, ["lettuce", "tomato", "ketchup"], true);
  drawHotdog(555, 262 + Math.sin(clock * 3 + 1.5) * 4, 0.85, ["mustard"], true);
  drawFries(190, 270 + Math.sin(clock * 3 + 3) * 4, 0.7);
  drawSoda(612, 262 + Math.sin(clock * 3 + 4.5) * 4, 0.6, 1);

  drawCoin(WIDTH / 2 - 52, 442, 11);
  text(Math.floor(shownCoins) + " saved", WIDTH / 2 + 12, 449, 20, "#ffffff", "center", true);
  currentButtons().forEach(drawButton);
}

function dayEndStarX(index) {
  return WIDTH / 2 - 60 + index * 60;
}

function drawDayEnd() {
  ctx.fillStyle = "rgba(47, 33, 64, 0.82)";
  ctx.fillRect(0, 0, WIDTH, HEIGHT);
  roundRect(90, 66, 620, 515, 22, "rgba(0, 0, 0, 0.25)");
  roundRect(90, 60, 620, 515, 22, gradient(0, 60, 0, 575, [[0, "#fff8ec"], [1, "#ffe9cc"]]), "#e9c79e");

  const passed = starsEarned > 0;
  text(passed ? "Day " + dayNumber + " done!" : "Not quite!", WIDTH / 2, 108, 36, "#3b2a4a", "center", true);

  // Earned stars pop in one at a time; the rest stay grey.
  for (let i = 0; i < 3; i++) {
    const shown = i < starsShown;
    const age = screenTime - (0.35 + i * 0.3);
    const size = shown ? 24 * easeOutBack(clamp(age / 0.35, 0, 1)) : 24;
    drawStar(dayEndStarX(i), 148, size, shown ? "#f4a300" : "#ddd2e6", shown ? "#b07a0a" : "#c8bad4");
  }
  text("You earned " + dayEarnings + " today  ·  " + progress.coins + " to spend",
    WIDTH / 2, 198, 17, "#6a4c93", "center", true);
  if (!passed) text("Earn at least one star to unlock the next day.", WIDTH / 2, 482, 15, "#d62828", "center", true);

  UPGRADES.forEach((upgrade, i) => {
    const y = 223 + i * 52;
    text(upgrade.name, 120, y + 18, 18, "#3b2a4a", "left", true);
    text(upgrade.description, 120, y + 36, 14, "#7d6b8c", "left");
    for (let level = 0; level < upgrade.costs.length; level++) {
      const owned = level < progress.upgrades[upgrade.id];
      drawStar(470 + level * 26, y + 20, 10, owned ? "#f4a300" : "#e3d8ec", owned ? "#b07a0a" : "#cdbfd9");
    }
  });
  currentButtons().forEach(drawButton);
}

// ---------------------------------------------------------------------------
// HELPERS: numbers, sound and saving progress
// ---------------------------------------------------------------------------
function clamp(value, smallest, largest) {
  return Math.min(Math.max(value, smallest), largest);
}

function randomFrom(list) {
  return list[Math.floor(Math.random() * list.length)];
}

let audio = null;

function startSound() {
  const AudioEngine = window.AudioContext || window.webkitAudioContext;
  if (!audio && AudioEngine) audio = new AudioEngine();
  if (audio && audio.state === "suspended") audio.resume();
}

function playSound(pitch, seconds, waveShape) {
  if (!audio) return;
  const tone = audio.createOscillator();
  const volume = audio.createGain();
  tone.type = waveShape;
  tone.frequency.value = pitch;
  volume.gain.setValueAtTime(0.05, audio.currentTime);
  volume.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + seconds);
  tone.connect(volume);
  volume.connect(audio.destination);
  tone.start();
  tone.stop(audio.currentTime + seconds);
}

// Progress is saved in this browser as text (JSON), under SAVE_KEY from
// section 1. A different browser or device starts fresh, and saving quietly
// does nothing if the browser refuses.
function defaultProgress() {
  return { day: 1, coins: 0, stars: {}, upgrades: { grill: 0, timer: 0, fryer: 0, soda: 0, music: 0 } };
}

function loadProgress() {
  const fresh = defaultProgress();
  try {
    const saved = JSON.parse(localStorage.getItem(SAVE_KEY));
    if (!saved) return fresh;
    return {
      day: clamp(Number(saved.day) || 1, 1, DAYS.length),
      coins: Number(saved.coins) || 0,
      stars: saved.stars || {},
      upgrades: Object.assign(fresh.upgrades, saved.upgrades),
    };
  } catch {
    return fresh;
  }
}

function saveProgress() {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(progress));
  } catch {
    // The browser won't let us save. The game still works.
  }
}

// ---------------------------------------------------------------------------
// 13. THE GAME LOOP
// ---------------------------------------------------------------------------
let lastFrameTime = performance.now();

function gameLoop(now) {
  const dt = Math.min((now - lastFrameTime) / 1000, 0.1);
  lastFrameTime = now;
  update(dt);
  draw();
  requestAnimationFrame(gameLoop);
}

requestAnimationFrame(gameLoop);
