// THUNDER HERO TEST RUN: plays the game in the terminal, alone and as a team of 3.
// Run with tools/check.sh (or: jsc tools/tests/thunder-hero.js -- <repo folder>).
// Fails (prints FAIL) if the game throws an error, a hero gets stuck, a snapshot is too big,
// or a second device doesn't end up seeing the same game as the host.
const ROOT = arguments[0] || ".";
const GAME = readFile(ROOT + "/thunder-hero/game.js");
const FAKE = readFile(ROOT + "/tools/tests/fake-browser.js");
const PEEK = "globalThis.T = { get state() { return state; }, get heroes() { return heroes; }, get score() { return score; }," +
  " get boss() { return boss; }, get camera() { return camera; }, get coins() { return coinCount; }, get checkpoint() { return checkpoint; }," +
  " get cur() { return cur; }, me: me, asHero: asHero, get gen() { return gen; }, get solids() { return solids; }, get arenas() { return arenas; }, clearFights: function () { boss = null; currentArena = null; projectiles = []; blasts = []; }, hurt: hurtPlayer, revive: reviveHero };";
const SEED_RANDOM = "(function () { var seed = 4242; Math.random = function () { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296; }; })();";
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
// Thunder Hero reads e.key (not e.code), so send keys that way.
function key(g, type, name) {
  (g.__listeners[type] || []).forEach((fn) => fn({ key: name, repeat: false, preventDefault() {} }));
}
function tap(g, name) { key(g, "keyup", name); key(g, "keydown", name); key(g, "keyup", name); }

// 1. Alone: pick a hero, run right jumping and attacking, until the hero is out of hearts, then continue.
{
  const g = world("solo");
  tap(g, "Enter"); // title -> select
  if (g.T.state !== "select") fail("solo: Enter did not open the hero select screen");
  tap(g, "Enter"); // start
  if (g.T.state !== "play") fail("solo: Enter did not start the game");
  const seen = {};
  key(g, "keydown", "ArrowRight");
  let maxX = 0, sawBoss = false;
  for (let i = 0; i < 60 * 240; i++) {
    try { g.__frame(1000 / 60); } catch (e) { fail("solo: " + e + " " + (e.stack || "")); break; }
    seen[g.T.state] = true;
    const p = g.T.heroes[0].player;
    maxX = Math.max(maxX, p.x);
    p.inv = 5;                                   // can't be hurt: we want to see the whole level work
    if (g.T.boss) sawBoss = true;
    if (i % 40 === 0) key(g, "keydown", " ");    // hold jump for a while, like a real player
    if (i % 40 === 25) key(g, "keyup", " ");
    if (i % 15 === 0) tap(g, "x");
    if (i === 60 * 20) p.x = g.T.arenas[0].left - 100;   // skip ahead to the first boss
    if (i === 60 * 120) p.x = g.T.arenas[3].left - 100;
    if (i === 60 * 200) { g.T.clearFights(); for (const a of g.T.arenas) a.done = true; g.T.heroes[0].player.x = 36600; }   // and to the pole at the end
  }
  if (!sawBoss) fail("solo: never met a boss");
  if (!seen.win) fail("solo: never reached the win screen (" + Object.keys(seen).join(",") + ")");
  print("solo: states " + Object.keys(seen).join(", ") + "; furthest x " + Math.round(maxX) + "; score " + g.T.score);
  if (maxX < 500) fail("solo: the hero never got anywhere");
  // Out of hearts alone = game over, and Enter continues.
  {
    const h = world("solo"); tap(h, "Enter"); tap(h, "Enter");
    for (let k = 0; k < 6; k++) { h.T.heroes[0].player.inv = 0; h.T.hurt(); }
    if (h.T.state !== "over") fail("solo: out of hearts did not end the game (" + h.T.state + ")");
    tap(h, "Enter");
    if (h.T.state !== "play") fail("solo: Enter did not continue");
  }
}

// 2. A team of 3: host + a real second device + a third player, boss fights included.
{
  const team = [
    { id: "p1", name: "One", color: "#69c9ff", host: true }, { id: "p2", name: "Two", color: "#ff7ab8" },
    { id: "p3", name: "Three", color: "#7ee081" }];
  const H = world("host"), C = world("client");
  H.__handlers.onInit({ role: "host", myId: "p1", players: team });
  C.__handlers.onInit({ role: "client", myId: "p2", players: team });
  let biggest = 0, sawBoss = false, sawDown = false, sawRevive = false, snaps = 0;
  const seen = {};
  // Deliver everything the host and the client said to each other, through JSON like the real network.
  function pump() {
    for (const [data] of H.__out.splice(0)) {
      if (data === "BACK") continue;
      const text = JSON.stringify(data);
      biggest = Math.max(biggest, text.length);
      snaps++;
      C.__handlers.onMessage("host", JSON.parse(text));
    }
    for (const [data] of C.__out.splice(0)) H.__handlers.onMessage("p2", JSON.parse(JSON.stringify(data)));
  }
  tap(H, "Enter"); // title -> select
  H.__frame(17); pump();
  key(C, "keydown", "2"); key(C, "keyup", "2"); pump();
  tap(C, "Enter"); pump();
  tap(H, "Enter"); pump();
  if (H.T.state !== "select") fail("team: the game started before everyone was ready (" + H.T.state + ")");
  H.__handlers.onMessage("p3", { t: "k", k: "enter", d: 1 });
  if (H.T.state !== "play") fail("team: the game didn't start when all were ready (" + H.T.state + ")");
  // Bad messages must be ignored, not crash.
  H.__handlers.onMessage("p2", { t: "k", k: "constructor", d: 1 });
  H.__handlers.onMessage("p2", null);
  H.__handlers.onMessage("p9", { t: "k", k: "x", d: 1 });
  key(C, "keydown", "ArrowRight"); key(H, "keydown", "ArrowRight");
  H.__handlers.onMessage("p3", { t: "k", k: "arrowright", d: 1 });
  for (let i = 0; i < 60 * 300; i++) {
    try { H.__frame(1000 / 60); pump(); C.__frame(1000 / 60); } catch (e) { fail("team: " + e + " " + (e.stack || "")); break; }
    seen[H.T.state] = true;
    if (H.T.boss) sawBoss = true;
    if (H.T.heroes.some((h) => h.down)) sawDown = true;
    if (sawDown && H.T.heroes.every((h) => !h.down) && H.T.state === "play") sawRevive = true;
    if (i % 40 === 0) { key(H, "keydown", " "); key(C, "keydown", " "); H.__handlers.onMessage("p3", { t: "k", k: " ", d: 1 }); }
    if (i % 40 === 25) { key(H, "keyup", " "); key(C, "keyup", " "); H.__handlers.onMessage("p3", { t: "k", k: " ", d: 0 }); }
    if (i % 12 === 0) { tap(H, "x"); tap(C, "x"); }
    for (const h of H.T.heroes) if (i < 60 * 8 || i > 60 * 40) h.player.inv = Math.max(h.player.inv, 3);   // safe, except for a window where we test falling
    if (i === 60 * 10) for (const h of H.T.heroes) { h.player.x = H.T.arenas[0].left - 80; }
    if (i === 60 * 12) { H.T.heroes[1].player.inv = 0; for (let k = 0; k < 4; k++) { H.T.heroes[1].player.inv = 0; H.T.asHero(H.T.heroes[1], H.T.hurt); } }
    if (i === 60 * 13 && !H.T.heroes[1].down) fail("team: hero 2 did not go down");
    if (i === 60 * 14 && H.T.heroes[1].down) H.T.heroes[0].player.x = H.T.heroes[1].grave.x - 13;   // stand at the grave
    if (i === 60 * 200) { H.T.clearFights(); for (const a of H.T.arenas) a.done = true; for (const h of H.T.heroes) h.player.x = 36600; }   // to the pole
    if (H.T.state === "over") tap(H, "Enter");
  }
  print("team: states " + Object.keys(seen).join(", ") + "; biggest snapshot " + biggest + " chars; " + snaps + " snapshots; boss " + sawBoss + "; down " + sawDown + "; revived " + sawRevive);
  if (biggest > 15000) fail("team: a snapshot was too big (" + biggest + ")");
  if (!seen.play) fail("team: never played");
  if (!sawBoss) fail("team: never met a boss");
  if (!sawDown) fail("team: nobody went down");
  if (!sawRevive) fail("team: nobody was revived");
  if (!seen.win) fail("team: never won");
  for (const h of H.T.heroes) {
    const mine = C.T.heroes.find((o) => o.id === h.id);
    if (!mine || !mine.player || Math.abs(mine.player.tx - h.player.x) > 40) fail("team: the client lost track of " + h.id);
  }
  if (Math.abs(C.T.camera - H.T.camera) > 60) fail("team: client camera is off (" + C.T.camera + " vs " + H.T.camera + ")");
}

print(failures === 0 ? "Thunder Hero: ok" : failures + " FAIL");
