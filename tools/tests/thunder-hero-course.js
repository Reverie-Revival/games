// THUNDER HERO COURSE TEST (slice 2): climbable walls, cracked blocks, high ledges.
// Part of tools/check.sh (jsc ... -- <repo folder>).
const ROOT = arguments[0] || ".";
const GAME = readFile(ROOT + "/thunder-hero/game.js");
const FAKE = readFile(ROOT + "/tools/tests/fake-browser.js");
const PEEK = "globalThis.T = { get state() { return state; }, get heroes() { return heroes; }, get solids() { return solids; }, get items() { return items; }, get coinCount() { return coinCount; }, get coins() { return coins; }," +
  " set enemies(v) { enemies = v; }, get arenas() { return arenas; } };";
const SEED_RANDOM = "(function () { var seed = 11; Math.random = function () { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296; }; })();";
const GROUND = 370;
let failures = 0;
function fail(text) { failures++; print("FAIL " + text); }
function world(role) {
  const g = createGlobalObject();
  g.loadString("var __ROLE__ = " + JSON.stringify(role) + ";\n" + FAKE);
  g.loadString(SEED_RANDOM);
  g.loadString(GAME);
  g.loadString(PEEK);
  return g;
}
function key(g, type, name) { (g.__listeners[type] || []).forEach((fn) => fn({ key: name, repeat: false, preventDefault() {} })); }
function down(g, n) { key(g, "keydown", n); }
function up(g, n) { key(g, "keyup", n); }
function tap(g, n) { up(g, n); down(g, n); up(g, n); }
function frames(g, n) { for (let i = 0; i < n; i++) g.__frame(1000 / 60); }
function stage(digit) {            // an empty flat stage with no enemies
  const g = world("solo");
  tap(g, "Enter"); tap(g, digit); tap(g, "Enter");
  if (g.T.state !== "play") fail("could not start as hero " + digit);
  g.T.enemies = [];
  for (const o of g.T.solids) o.dead = true;
  frames(g, 3);
  return g;
}
const P = (g) => g.T.heroes[0].player;

// 1. The course has towers, ledges and cracked blocks, built so every hero can get over the walls.
{
  const g = world("solo");
  tap(g, "Enter"); tap(g, "1"); tap(g, "Enter");
  const by = {};
  for (const s of g.T.solids) by[s.kind] = (by[s.kind] || 0) + 1;
  print("course: " + Object.keys(by).map((k) => k + " " + by[k]).join(", "));
  if ((by.wall || 0) < 3) fail("course: expected several climbable walls, found " + (by.wall || 0));
  if ((by.crack || 0) < 3) fail("course: expected several cracked blocks, found " + (by.crack || 0));
  for (const w of g.T.solids.filter((s) => s.kind === "wall")) {
    const step = g.T.solids.find((s) => s.kind === "plat" && s.y === GROUND - 85 && s.x + s.w < w.x && w.x - (s.x + s.w) < 60);
    if (!step) fail("course: the wall at x " + Math.round(w.x) + " has no step up to it");
    const ledge = g.T.solids.find((s) => s.kind === "plat" && s.y === GROUND - 285 && s.x > w.x && s.x - w.x < 100);
    if (!ledge) fail("course: the wall at x " + Math.round(w.x) + " has no ledge beside it");
    for (const a of g.T.arenas) if (w.x > a.left - 500 && w.x < a.right + 100) fail("course: a wall is too near a boss arena");
  }
}

// 2. Web Runner clings to a wall, climbs it, kicks off it, and pulls up onto the top.
{
  const g = stage("4"), p = P(g);
  const wall = { kind: "wall", x: p.x + 70, y: GROUND - 170, w: 52, h: 170, hurts: false };
  g.T.solids.push(wall);
  down(g, "ArrowRight"); down(g, "ArrowUp");
  let clung = false, topY = p.y;
  for (let i = 0; i < 90; i++) {
    g.__frame(1000 / 60); if (p.cling) clung = true; topY = Math.min(topY, p.y);
    if (p.onGround && Math.abs(p.y + p.h - wall.y) < 3) { up(g, "ArrowRight"); up(g, "ArrowUp"); }   // made it to the top
  }
  if (!clung) fail("climb: Web Runner never clung to the wall");
  if (!(topY < GROUND - 120)) fail("climb: Web Runner did not climb up the wall (top y " + Math.round(topY) + ")");
  up(g, "ArrowUp"); up(g, "ArrowRight");
  frames(g, 30);
  if (Math.abs(p.y + p.h - wall.y) > 3 || !p.onGround) fail("climb: did not end up standing on top of the wall (feet " + Math.round(p.y + p.h) + " vs " + wall.y + ")");
  // Kick off the wall.
  p.x = wall.x - p.w - 1; p.y = GROUND - 110; p.vy = 0; p.onGround = false;
  down(g, "ArrowRight"); frames(g, 3);
  if (!p.cling) fail("climb: did not cling in mid-air against the wall");
  tap(g, " "); frames(g, 4);
  if (!(p.vx < -150)) fail("climb: jumping off the wall did not kick away (vx " + Math.round(p.vx) + ")");
  up(g, "ArrowRight");
}

// 3. The other heroes can't cling, so a wall just blocks them.
for (const digit of ["1", "2", "3", "5"]) {
  const g = stage(digit), p = P(g), startY = p.y;
  g.T.solids.push({ kind: "wall", x: p.x + 70, y: GROUND - 170, w: 52, h: 170, hurts: false });
  down(g, "ArrowRight"); down(g, "ArrowUp"); frames(g, 90);
  if (p.y < startY - 10 && !p.flying) fail("climb: hero " + digit + " should not be able to climb a wall");
  up(g, "ArrowUp"); up(g, "ArrowRight");
  if (p.x > g.T.solids[g.T.solids.length - 1].x) fail("climb: hero " + digit + " walked through a wall");
}

// 4. Cracked blocks: Big Smash punches one open (coins and a power-up); one light hammer hit does not.
{
  const g = stage("5"), p = P(g);
  const c = { kind: "crack", x: p.x + 60, y: GROUND - 80, w: 46, h: 80, hurts: false };
  g.T.solids.push(c);
  p.face = 1; const items0 = g.T.items.length;
  tap(g, "x"); frames(g, 40);
  if (!c.dead) fail("crack: Big Smash's punch did not break a cracked block");
  if (g.T.items.length <= items0) fail("crack: no power-up came out");
  const h = stage("1"), q = P(h);
  const c2 = { kind: "crack", x: q.x + 60, y: GROUND - 80, w: 46, h: 80, hurts: false };
  h.T.solids.push(c2);
  q.face = 1; tap(h, "x"); frames(h, 40);
  if (c2.dead) fail("crack: a single light hammer hit should not break a cracked block");
  for (let i = 0; i < 3; i++) { tap(h, "x"); frames(h, 14); }      // the 3-hit combo's finisher hits hard
  if (!c2.dead) fail("crack: Thunder Hero's 3-hit combo should break it");
}

print(failures === 0 ? "Thunder Hero course: ok" : "Thunder Hero course: " + failures + " problem(s)");
