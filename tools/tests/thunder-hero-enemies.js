// THUNDER HERO ENEMIES TEST: little enemies, gems and the coin bonus (slice 1 of the bigger course).
// Part of tools/check.sh (jsc ... -- <repo folder>).
const ROOT = arguments[0] || ".";
const GAME = readFile(ROOT + "/thunder-hero/game.js");
const FAKE = readFile(ROOT + "/tools/tests/fake-browser.js");
const PEEK = "globalThis.T = { get state() { return state; }, get heroes() { return heroes; }, get enemies() { return enemies; }, set enemies(v) { enemies = v; }," +
  " get enemyShots() { return enemyShots; }, get gems() { return gems; }, get gemCount() { return gemCount; }, get totalGems() { return totalGems; }," +
  " get coinCount() { return coinCount; }, set coinCount(v) { coinCount = v; }, get coins() { return coins; }, get solids() { return solids; }, get arenas() { return arenas; }," +
  " get camera() { return camera; }, ENEMY_TYPES: ENEMY_TYPES, mk: function (kind, x, y) { var T = ENEMY_TYPES[kind]; return { kind: kind, x: x, y: y === undefined ? GROUND - T.h : y, w: T.w, h: T.h, hp: T.hp, dir: -1, home: x, baseY: y === undefined ? GROUND - T.h : y, t: 0, inv: 0, cd: 0.1, flash: 0, dead: false }; }," +
  " GROUND: GROUND, buildLevel: buildLevel, get lives() { return heroes[0].lives; } };";
const SEED_RANDOM = "(function () { var seed = 5; Math.random = function () { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296; }; })();";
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
function solo(digit) {
  const g = world("solo");
  tap(g, "Enter"); tap(g, digit); tap(g, "Enter");
  if (g.T.state !== "play") fail("could not start as hero " + digit);
  return g;
}
// An empty stage around the hero for a clean test: no other enemies, nothing in the way.
function arena(g) { g.T.enemies = []; for (const o of g.T.solids) o.dead = true; frames(g, 3); }
const P = (g) => g.T.heroes[0].player;

// 1. The course has enemies of every kind, none near bosses, the same every time; gems are reachable.
{
  const g = solo("1"), list = g.T.enemies.slice();
  const kinds = {};
  for (const e of list) kinds[e.kind] = (kinds[e.kind] || 0) + 1;
  print("enemies: " + list.length + " (" + Object.keys(kinds).map((k) => k + " " + kinds[k]).join(", ") + "); gems: " + g.T.gems.length + " of " + g.T.totalGems);
  if (list.length < 40) fail("enemies: expected plenty along the course, found " + list.length);
  for (const k of ["grumbler", "buzzbot", "spikeback", "zapper"]) if (!kinds[k]) fail("enemies: no " + k + " anywhere");
  for (const e of list) {
    for (const a of g.T.arenas) if (e.x > a.left - 300 && e.x < a.right + 150) { fail("enemies: one is too close to a boss arena (x " + Math.round(e.x) + ")"); break; }
    if (e.y < 0 || e.y > g.T.GROUND) fail("enemies: one is off the map (y " + e.y + ")");
  }
  // Early on it is easier than late: count in the first and last quarter.
  const early = list.filter((e) => e.x < 9000).length, late = list.filter((e) => e.x > 27000).length;
  if (!(late > early * 0.9)) fail("enemies: the end should be at least as busy as the start (" + early + " vs " + late + ")");
  const g2 = solo("1");
  if (JSON.stringify(g2.T.enemies.map((e) => [e.kind, e.x])) !== JSON.stringify(list.map((e) => [e.kind, e.x]))) fail("enemies: two games built different courses");
  if (g.T.gems.length < 10) fail("gems: expected about one per stage (" + g.T.gems.length + ")");
  for (const gem of g.T.gems) {
    const plat = g.T.solids.find((o) => o.kind === "plat" && gem.x > o.x && gem.x < o.x + o.w && Math.abs(o.y - (gem.y + 132)) < 3);
    if (!plat) fail("gems: a gem at x " + Math.round(gem.x) + " has no platform to jump from");
  }
}

// 2. Stomp a Grumbler: it pops into coins and the hero bounces. Walking into one from the side hurts.
{
  const g = solo("1"); arena(g);
  const p = P(g), e = g.T.mk("grumbler", p.x + 100); e.dir = 1; e.home = e.x; g.T.enemies = [e];
  p.x = e.x + 4; p.y = e.y - p.h - 80; p.vy = 0; p.inv = 0;
  const coins0 = g.T.coinCount;
  frames(g, 60);
  if (!e.dead && g.T.enemies.indexOf(e) >= 0) fail("stomp: a Grumbler survived a stomp");
  if (g.T.coinCount <= coins0) fail("stomp: no coins dropped (or picked up)");
  if (g.T.lives !== 3) fail("stomp: the hero was hurt landing on top (" + g.T.lives + ")");
  const side = g.T.mk("grumbler", p.x + 6); g.T.enemies = [side]; p.x = side.x - 20; p.y = side.y; p.vy = 0; p.inv = 0; p.vx = 0;
  frames(g, 10);
  if (g.T.lives !== 2) fail("side: walking into a Grumbler should cost a heart (" + g.T.lives + ")");
}

// 3. Weapons: a hammer swing kills a Grumbler; a Spikeback needs two hits and hurts to stomp.
{
  const g = solo("1"); arena(g);
  const p = P(g), e = g.T.mk("grumbler", p.x + 60); e.home = e.x; g.T.enemies = [e];
  p.face = 1; tap(g, "x"); frames(g, 30);
  if (g.T.enemies.length !== 0) fail("hammer: a swing did not beat a Grumbler");
  const s = g.T.mk("spikeback", p.x + 60); s.home = s.x; s.dir = 1; g.T.enemies = [s];
  tap(g, "x"); frames(g, 30);
  if (g.T.enemies.length !== 1 || g.T.enemies[0].hp !== 1) fail("hammer: a Spikeback should lose one hit's worth, not die (hp " + (g.T.enemies[0] && g.T.enemies[0].hp) + ")");
  p.inv = 0; p.x = s.x + 4; p.y = s.y - p.h - 60; p.vy = 0;
  const lives = g.T.lives; frames(g, 20);
  if (g.T.lives >= lives) fail("spikeback: stomping a Spikeback should hurt");
}

// 4. Web Runner's webs and Iron Spark's beams also work on enemies.
for (const digit of ["4", "3"]) {
  const g = solo(digit); arena(g);
  const p = P(g), e = g.T.mk("grumbler", p.x + 160); e.home = e.x; g.T.enemies = [e];
  p.face = 1; down(g, "x"); frames(g, 60); up(g, "x");
  if (g.T.enemies.length !== 0) fail("ranged: hero " + digit + " could not shoot a Grumbler");
}

// 5. A Zap Turret fires at the hero when they're near; a zap hurts, and a swing swats it away.
{
  const g = solo("1"); arena(g);
  const p = P(g), z = g.T.mk("zapper", p.x + 300); g.T.enemies = [z]; p.inv = 0;
  frames(g, 40);
  if (g.T.enemyShots.length === 0 && g.T.lives === 3) fail("zapper: the turret never fired");
  frames(g, 240);
  if (g.T.lives >= 3) fail("zapper: zaps should be able to hurt");
}

// 6. Coin bonus: 100 coins = a heart container for everyone.
{
  const g = solo("1"); arena(g);
  const h = g.T.heroes[0];
  g.T.coinCount = 100; frames(g, 3);
  if (h.maxLives !== 4) fail("coins: 100 coins should add a heart container (max " + h.maxLives + ")");
  g.T.coinCount = 250; frames(g, 3);
  if (h.maxLives !== 5) fail("coins: 200 coins should add another (max " + h.maxLives + ")");
  g.T.coinCount = 9999; frames(g, 3);
  if (h.maxLives !== 6) fail("coins: hearts should stop at 6 (max " + h.maxLives + ")");
}

// 7. Pick up a gem: it counts, scores, and disappears.
{
  const g = solo("1"); arena(g);
  const gem = g.T.gems[0], p = P(g), n = g.T.gems.length;
  p.x = gem.x - p.w / 2; p.y = gem.y - 20; p.vy = 0;
  frames(g, 3);
  if (g.T.gemCount !== 1 || g.T.gems.length !== n - 1) fail("gems: touching a gem did not collect it");
}

// 8. A second device sees the same enemies, zaps and gems, and the snapshot stays small.
{
  const team = [{ id: "p1", name: "One", color: "#69c9ff", host: true }, { id: "p2", name: "Two", color: "#ff7ab8" }];
  const H = world("host"), C = world("client");
  H.__handlers.onInit({ role: "host", myId: "p1", players: team });
  C.__handlers.onInit({ role: "client", myId: "p2", players: team });
  let biggest = 0;
  function pump() {
    for (const [data] of H.__out.splice(0)) {
      if (data === "BACK") continue;
      const text = JSON.stringify(data); biggest = Math.max(biggest, text.length);
      C.__handlers.onMessage("host", JSON.parse(text));
    }
  }
  tap(H, "Enter"); H.__frame(17); pump();
  tap(H, "Enter"); H.__handlers.onMessage("p2", { t: "k", k: "enter", d: 1 });
  const e = H.T.mk("buzzbot", 600, 250); e.home = 600; H.T.enemies = [e];
  H.T.heroes[0].player.x = 500; H.T.heroes[1].player.x = 520;
  for (let i = 0; i < 40; i++) { H.__frame(1000 / 60); pump(); C.__frame(1000 / 60); }
  if (C.T.enemies.length === 0) fail("online: the second device sees no enemies");
  else if (Math.abs(C.T.enemies[0].x - H.T.enemies[0].x) > 60) fail("online: the second device's enemy is in the wrong place");
  if (biggest > 6000) fail("online: snapshot too big (" + biggest + ")");
  print("online: second device sees " + C.T.enemies.length + " enemies; biggest snapshot " + biggest);
}

print(failures === 0 ? "Thunder Hero enemies: ok" : "Thunder Hero enemies: " + failures + " problem(s)");
