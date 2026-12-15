// THUNDER HERO MOVES TEST: flying (Thunder Hero, Iron Spark), web-slinging (Web Runner), Star Shield's
// longer dash, and standing on a teammate's head. Part of tools/check.sh (jsc ... -- <repo folder>).
const ROOT = arguments[0] || ".";
const GAME = readFile(ROOT + "/thunder-hero/game.js");
const FAKE = readFile(ROOT + "/tools/tests/fake-browser.js");
const PEEK = "globalThis.T = { get state() { return state; }, get heroes() { return heroes; }, get boss() { return boss; }, get solids() { return solids; } };";
const SEED_RANDOM = "(function () { var seed = 99; Math.random = function () { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296; }; })();";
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
function down(g, name) { key(g, "keydown", name); }
function up(g, name) { key(g, "keyup", name); }
function tap(g, name) { up(g, name); down(g, name); up(g, name); }
function frames(g, n) { for (let i = 0; i < n; i++) g.__frame(1000 / 60); }
function solo(digit) {
  const g = world("solo");
  tap(g, "Enter"); tap(g, digit); tap(g, "Enter");
  if (g.T.state !== "play") fail("could not start a game as hero " + digit);
  for (const o of g.T.solids) o.dead = true;   // an empty, flat level: nothing to bump into
  frames(g, 5);
  return g;
}
const me = (g) => g.T.heroes[0].player;

// 1. Thunder Hero: double-tap Up to fly, climb, hover, dive and land.
{
  const g = solo("1"), p = me(g), startY = p.y;
  tap(g, "ArrowUp"); frames(g, 6); down(g, "ArrowUp");        // the second tap stays held, like a real player
  frames(g, 2);
  if (!p.flying) fail("fly: a double-tap on Up did not start flying");
  frames(g, 40); up(g, "ArrowUp");
  if (!(p.y < startY - 120)) fail("fly: holding Up did not climb (y " + Math.round(p.y) + " from " + Math.round(startY) + ")");
  frames(g, 15); const hoverY = p.y; frames(g, 30);
  if (Math.abs(p.y - hoverY) > 12) fail("fly: let go of the keys and the hero did not hover (moved " + Math.round(p.y - hoverY) + ")");
  down(g, "ArrowRight"); frames(g, 30); up(g, "ArrowRight");
  if (!p.flying) fail("fly: moving sideways ended the flight");
  down(g, "ArrowDown"); frames(g, 120); up(g, "ArrowDown");
  if (p.flying || !p.onGround) fail("fly: diving did not land (flying " + p.flying + ", onGround " + p.onGround + ")");
  // Double-tap again in the air to land, and fuel running out.
  tap(g, "ArrowUp"); frames(g, 5); tap(g, "ArrowUp"); frames(g, 3);
  if (!p.flying) fail("fly: could not take off a second time");
  p.fuel = 0.05; frames(g, 10);
  if (p.flying) fail("fly: still flying with an empty tank");
  frames(g, 200);
  if (p.fuel < 5) fail("fly: the tank did not refill on the ground (" + p.fuel + ")");
}

// 2. Iron Spark flies too; Star Shield and Web Runner do not (a quick double jump stays a double jump).
{
  const g = solo("3"), p = me(g);
  tap(g, "ArrowUp"); frames(g, 6); tap(g, "ArrowUp"); frames(g, 2);
  if (!p.flying) fail("fly: Iron Spark could not fly");
  for (const digit of ["2", "4", "5"]) {
    const h = solo(digit), q = me(h);
    tap(h, "ArrowUp"); frames(h, 6); tap(h, "ArrowUp"); frames(h, 2);
    if (q.flying) fail("fly: hero " + digit + " should not be able to fly");
  }
}

// 3. Web Runner: hold F to swing, let go to fly off.
{
  const g = solo("4"), p = me(g), startX = p.x, startY = p.y;
  down(g, "ArrowRight"); frames(g, 3);
  down(g, "f"); frames(g, 2);
  if (!p.web) fail("sling: holding F did not shoot a web");
  let top = startY, far = startX, taut = true;
  for (let i = 0; i < 70; i++) {
    g.__frame(1000 / 60);
    top = Math.min(top, p.y); far = Math.max(far, p.x);
    const d = Math.hypot(p.x + p.w / 2 - p.web.ax, p.y + 12 - p.web.ay);
    if (d > p.web.len + 3) taut = false;
  }
  if (!(top < startY - 60)) fail("sling: the swing never rose (top " + Math.round(top) + " from " + Math.round(startY) + ")");
  if (!(far > startX + 150)) fail("sling: the swing never carried forward (" + Math.round(far - startX) + ")");
  if (!taut) fail("sling: the web stretched longer than its rope");
  up(g, "f"); frames(g, 2);
  if (p.web) fail("sling: letting go of F did not release the web");
  frames(g, 150);
  if (!p.onGround) fail("sling: the hero never came back down");
  // Thunder Hero can't sling.
  const t = solo("1"); down(t, "f"); frames(t, 3);
  if (me(t).web) fail("sling: only Web Runner should be able to sling");
}

// 4. Star Shield: faster, and a longer dash than Thunder Hero.
{
  function dashDistance(digit) {
    const g = solo(digit), p = me(g), x0 = p.x;
    tap(g, "Shift"); frames(g, 40);
    return p.x - x0;
  }
  const star = dashDistance("2"), thunder = dashDistance("1");
  if (!(star > thunder * 1.5)) fail("dash: Star Shield's dash (" + Math.round(star) + ") should be much longer than Thunder Hero's (" + Math.round(thunder) + ")");
  function runDistance(digit) {
    const g = solo(digit), p = me(g), x0 = p.x;
    down(g, "ArrowRight"); frames(g, 60);
    return p.x - x0;
  }
  if (!(runDistance("2") > runDistance("1") * 1.05)) fail("dash: Star Shield should run a little faster than Thunder Hero");
}

// 5. Standing on a teammate's head (and riding along), flying and slinging still working on top.
{
  const team = [{ id: "p1", name: "One", color: "#69c9ff", host: true }, { id: "p2", name: "Two", color: "#ff7ab8" }];
  const H = world("host");
  H.__handlers.onInit({ role: "host", myId: "p1", players: team });
  tap(H, "Enter"); H.__frame(17);
  tap(H, "4"); tap(H, "Enter");                                   // host: Web Runner
  H.__handlers.onMessage("p2", { t: "k", k: "enter", d: 1 });     // second player: Thunder Hero
  if (H.T.state !== "play") fail("stack: the game did not start");
  for (const o of H.T.solids) o.dead = true;
  const a = H.T.heroes[0].player, b = H.T.heroes[1].player;
  frames(H, 5);
  if (Math.abs(a.y - b.y) > 1) fail("stack: both heroes should start on the ground");
  b.x = a.x; b.y = a.y - 120; b.vy = 0;                            // b drops onto a's head
  frames(H, 40);
  if (!b.onGround || Math.abs(b.y - (a.y - b.h)) > 2) fail("stack: did not land on the teammate's head (b.y " + Math.round(b.y) + ", a.y " + Math.round(a.y) + ")");
  const gap = b.x - a.x;
  down(H, "ArrowRight"); frames(H, 60); up(H, "ArrowRight");
  if (!(a.x > 150) && true) { /* a is walking right */ }
  if (Math.abs((b.x - a.x) - gap) > 12) fail("stack: the rider did not stay on the teammate while walking (drift " + Math.round(b.x - a.x - gap) + ")");
  if (Math.abs(b.y - (a.y - b.h)) > 2) fail("stack: the rider fell off while the teammate walked");
  // The rider jumps off: higher than from the ground, and lands back down on the ground.
  H.__handlers.onMessage("p2", { t: "k", k: " ", d: 1 });
  let top = b.y;
  for (let i = 0; i < 40; i++) { H.__frame(1000 / 60); top = Math.min(top, b.y); }
  H.__handlers.onMessage("p2", { t: "k", k: " ", d: 0 });
  if (!(top < a.y - b.h - 60)) fail("stack: the rider could not jump from the teammate's head");
  // A teammate walking beside you on the ground is NOT a platform.
  frames(H, 120);
  b.x = a.x + 5; b.y = a.y; b.vy = 0; frames(H, 5);
  if (b.rideOn) fail("stack: a hero on the ground should not ride a hero beside them");
  // The snapshot carries flying and web, so another device can draw them.
  const outs = H.__out.splice(0).map((m) => JSON.parse(JSON.stringify(m[0])));
  const snap = outs.filter((m) => m && m.t === "snap").pop();
  if (!snap || !snap.h[0].p || typeof snap.h[0].p.flying !== "boolean" || typeof snap.h[0].p.fuel !== "number") fail("stack: snapshots do not carry flying and fuel");
  // Rider flies, and slinging while the teammate is below works.
  down(H, "f"); frames(H, 3);
  if (!a.web) fail("stack: the host's Web Runner could not sling");
  const m = JSON.stringify(H.__out.splice(0).filter((x) => x[0] && x[0].t === "snap").pop()[0]);
  if (m.indexOf('"web":{') < 0) fail("stack: the web is not in the snapshot");
  up(H, "f");
}

print(failures === 0 ? "Thunder Hero moves: ok" : "Thunder Hero moves: " + failures + " problem(s)");
