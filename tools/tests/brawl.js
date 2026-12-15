// HERO BRAWL TEST RUN: plays Free Fight in the terminal.
// Run with tools/check.sh (or: jsc tools/tests/brawl.js -- <repo folder>).
const ROOT = arguments[0] || ".";
const GAME = readFile(ROOT + "/thunder-hero/game.js");
const BRAWL = readFile(ROOT + "/thunder-hero/brawl.js");
const FAKE = readFile(ROOT + "/tools/tests/fake-browser.js");
const PEEK = "globalThis.T = { get state() { return state; }, set state(v) { state = v; }, get heroes() { return heroes; } };";
const SEED = "(function () { var seed = 777; Math.random = function () { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296; }; })();";
let failures = 0;
function fail(t) { failures++; print("FAIL " + t); }
function world(role) {
  const g = createGlobalObject();
  g.loadString("var __ROLE__ = " + JSON.stringify(role || "solo") + ";\n" + FAKE);
  g.loadString(SEED);
  g.loadString(GAME);
  g.loadString(BRAWL);
  g.loadString(PEEK);
  return g;
}
function key(g, type, name) { (g.__listeners[type] || []).forEach((fn) => fn({ key: name, repeat: false, preventDefault() {} })); }
function tap(g, name) { key(g, "keyup", name); key(g, "keydown", name); key(g, "keyup", name); }
function frames(g, n) { for (let i = 0; i < n; i++) g.__frame(1000 / 60); }
function fightOf(g) { return g.Brawl.debug.fight; }
function startWith(g, arena, level, count, hero) {
  const s = g.Brawl.debug.settings;
  s.arena = arena; s.level = level; s.count = count; s.hero = hero;
  g.Brawl.debug.startFight();
  frames(g, 160);   // through READY? FIGHT!
}

// 1. The menus: title -> mode -> setup -> fight
{
  const g = world();
  tap(g, "Enter");
  if (g.T.state !== "mode") fail("title Enter did not open the mode menu (" + g.T.state + ")");
  tap(g, "ArrowDown"); tap(g, "ArrowDown"); tap(g, "ArrowUp");
  tap(g, "Enter");
  if (g.T.state !== "bsetup") fail("Free Fight did not open the setup screen (" + g.T.state + ")");
  tap(g, "ArrowRight"); tap(g, "ArrowDown"); tap(g, "ArrowRight");
  tap(g, "Enter");
  if (g.T.state !== "brawl") fail("Enter on the setup screen did not start the fight (" + g.T.state + ")");
  const s = g.Brawl.debug.settings;
  if (s.arena !== 1 || s.hero !== 1) fail("setup arrows did not change arena/hero");
  frames(g, 10);
  // Adventure still works from the mode menu
  const h = world();
  tap(h, "Enter"); tap(h, "Enter");
  if (h.T.state !== "select") fail("Adventure did not open hero select (" + h.T.state + ")");
}

// 2. Every arena, difficulty, opponent count and hero: no crashes, matches finish.
{
  let matches = 0, finished = 0;
  for (let arena = 0; arena < 5; arena++) {
    for (let level = 0; level < 3; level++) {
      const g = world();
      const count = 1 + ((arena + level) % 3), hero = (arena + level) % 5;
      try {
        startWith(g, arena, level, count, hero);
        const F = fightOf(g);
        let sawOrb = false, sawGold = false, sawShot = false;
        for (let i = 0; i < 60 * 130 && g.T.state === "brawl"; i++) {
          g.__frame(1000 / 60);
          // the human wanders and swings so the computers have someone to fight
          if (i % 50 === 0) key(g, "keydown", i % 100 === 0 ? "ArrowRight" : "ArrowLeft");
          if (i % 50 === 20) { key(g, "keyup", "ArrowRight"); key(g, "keyup", "ArrowLeft"); }
          if (i % 40 === 0) key(g, "keydown", " ");
          key(g, "keydown", "x"); if (i % 3 === 0) key(g, "keyup", "x");
          if (i % 70 === 0) { key(g, "keydown", "v"); key(g, "keyup", "v"); }
          if (i % 200 === 0) { key(g, "keydown", "z"); key(g, "keyup", "z"); }
          if (F.orbs.length) sawOrb = true;
          if (F.orbs.some((o) => o.kind === "gold")) sawGold = true;
          if (F.shots.length) sawShot = true;
        }
        frames(g, 60 * 4);
        matches++;
        if (g.T.state === "bover") finished++;
        if (!sawOrb && F.time > 40) fail("arena " + arena + ": no orb fell in " + Math.round(F.time) + "s");
        for (const f of F.fighters) {
          if (f.health > 1000.01 || f.lives < 0 || f.lives > 3) fail("arena " + arena + ": " + f.name + " has bad numbers: health " + f.health + " lives " + f.lives);
          if (!Number.isFinite(f.x) || !Number.isFinite(f.y)) fail("arena " + arena + ": " + f.name + " has a broken position");
        }
      } catch (e) { fail("arena " + arena + " level " + level + ": " + e + " " + (e.stack || "").split("\n")[0]); }
    }
  }
  print("matches: " + matches + " played, " + finished + " reached the result screen");
  if (finished < 8) fail("too few matches finished (" + finished + " of " + matches + ")");
}

// 3. The rules, one at a time.
{
  const g = world();
  startWith(g, 0, 0, 1, 0);
  const F = fightOf(g), me = F.fighters[0], cpu = F.fighters[1];
  cpu.think = 99; cpu.cmd = {};   // keep the computer still
  if (me.health !== 1000 || me.lives !== 3) fail("fighters should start with 1000 health and 3 lives");
  // damage and knock-back
  cpu.inv = 0; cpu.x = 500; cpu.y = 326; cpu.onGround = true;
  const first = cpu.vx;
  g.eval("0");
  const hurtBefore = cpu.health;
  g.Brawl.debug.fight.fighters[1].health = 1000;
  // fall off the side: lose a life, full health again
  me.health = 400; me.x = -200;
  frames(g, 5);
  if (me.lives !== 2) fail("falling off should cost a life (lives " + me.lives + ")");
  if (me.health !== 1000) fail("a life lost should refill health (" + me.health + ")");
  frames(g, 90);
  if (me.respawnT > 0 || me.out) fail("fighter should be back on stage after the wait");
  if (me.inv <= 0) fail("fighter should be safe for a moment after coming back");
  // run out of lives
  me.lives = 1; me.inv = 0; me.health = 1; me.respawnT = 0;
  me.x = 300; me.y = 326;
  frames(g, 2);
  me.y = 900;
  frames(g, 3);
  if (!me.out) fail("losing the last life should put the fighter out");
  frames(g, 60 * 5);
  if (g.T.state !== "bover") fail("the match should end when you are out (" + g.T.state + ")");
  tap(g, "Enter");
  if (g.T.state !== "brawl") fail("Enter on the result screen should fight again (" + g.T.state + ")");
}

// 4. Orbs: break a health orb, a power orb and a gold orb.
{
  const g = world();
  startWith(g, 0, 0, 1, 0);
  const F = fightOf(g), me = F.fighters[0], cpu = F.fighters[1];
  cpu.think = 99; cpu.cmd = {}; cpu.x = 700; cpu.inv = 99;
  me.health = 500;
  const orb = (kind, x) => ({ kind, x, y: 330, r: 16, hp: 50, landed: true, rest: 20, flash: 0, sway: 0, dead: false });
  me.x = 200; me.face = 1;
  F.orbs.push(orb("heal", 240));
  key(g, "keydown", "x");
  frames(g, 90); key(g, "keyup", "x");
  if (me.health < 550) fail("a health orb should give +50 (health " + me.health + ")");
  F.orbs.length = 0; F.orbs.push(orb("power", 240)); me.atkCD = 0;
  key(g, "keydown", "x"); frames(g, 90); key(g, "keyup", "x");
  if (me.boostPct !== 5 || me.boostT < 80) fail("a power orb should give +5% for 90s (" + me.boostPct + "%, " + me.boostT + "s)");
  F.orbs.length = 0; F.orbs.push(orb("gold", 240)); me.atkCD = 0;
  key(g, "keydown", "x"); frames(g, 90); key(g, "keyup", "x");
  if (!me.gold) fail("a gold orb should unlock the finisher");
  cpu.inv = 0; cpu.x = 380; cpu.health = 1000;
  tap(g, "z"); frames(g, 100);
  if (cpu.health > 760) fail("the finisher should do big damage (cpu health " + cpu.health + ")");
  if (me.gold) fail("the finisher should use up the gold orb");
}

// 5. Play Together: a host and a second device, three players in the room, one computer.
{
  const team = [{ id: "p1", name: "One", color: "#69c9ff", host: true }, { id: "p2", name: "Two", color: "#ff7ab8" }, { id: "p3", name: "Three", color: "#7ee081" }];
  const H = world("host"), C = world("client");
  H.__handlers.onInit({ role: "host", myId: "p1", players: team });
  C.__handlers.onInit({ role: "client", myId: "p2", players: team });
  let biggest = 0;
  function pump() {
    for (const [data] of H.__out.splice(0)) {
      if (data === "BACK") continue;
      const text = JSON.stringify(data);
      biggest = Math.max(biggest, text.length);
      C.__handlers.onMessage("host", JSON.parse(text));
    }
    for (const [data] of C.__out.splice(0)) H.__handlers.onMessage("p2", JSON.parse(JSON.stringify(data)));
  }
  const run = (n) => { for (let i = 0; i < n; i++) { H.__frame(1000 / 60); pump(); C.__frame(1000 / 60); } };
  try {
    tap(H, "Enter"); run(5);
    if (H.T.state !== "mode" || C.T.state !== "mode") fail("online: the mode menu should show on every device (" + H.T.state + "/" + C.T.state + ")");
    tap(C, "Enter"); tap(C, "ArrowDown"); run(5);
    if (H.T.state !== "mode") fail("online: a client must not be able to use the mode menu");
    tap(H, "ArrowDown"); tap(H, "Enter"); run(5);
    if (H.T.state !== "bsetup" || C.T.state !== "bsetup") fail("online: Free Fight should open the setup screen everywhere (" + H.T.state + "/" + C.T.state + ")");
    tap(H, "ArrowDown"); tap(H, "ArrowRight"); tap(H, "ArrowRight"); run(5);   // computer count: at most 4 fighters in all
    if (H.Brawl.debug.settings.count !== 1) fail("online: 3 players leave room for only 1 computer (count " + H.Brawl.debug.settings.count + ")");
    tap(H, "Enter"); run(5);
    if (H.T.state !== "bpick" || C.T.state !== "bpick") fail("online: hero picking should follow the setup (" + H.T.state + "/" + C.T.state + ")");
    tap(C, "3"); tap(C, "Enter"); run(5);
    tap(H, "Enter"); run(5);
    if (H.T.state !== "bpick") fail("online: the fight must wait until everyone is ready");
    H.__handlers.onMessage("p3", { t: "k", k: "5", d: 1 }); H.__handlers.onMessage("p3", { t: "k", k: "enter", d: 1 });
    run(5);
    if (H.T.state !== "brawl" || C.T.state !== "brawl") fail("online: the fight should start when all are ready (" + H.T.state + "/" + C.T.state + ")");
    const HF = H.Brawl.debug.fight;
    if (!HF || HF.fighters.length !== 4) fail("online: expected 3 players + 1 computer");
    else {
      const heroes = HF.fighters.map((f) => f.heroId).join(",");
      if (heroes.indexOf("iron") < 0 || heroes.indexOf("smash") < 0) fail("online: players should get the heroes they picked (" + heroes + ")");
    }
    run(200);                                                        // READY? FIGHT!
    // The second device's keys must move that player's fighter on the host.
    key(C, "keydown", "ArrowRight"); run(40);
    const mine = HF.fighters[1];
    if (mine.vx <= 50) fail("online: holding Right on a second device should run its fighter (vx " + mine.vx + ")");
    key(C, "keydown", "x"); key(C, "keyup", "ArrowRight"); run(60); key(C, "keyup", "x");
    // hurting a fighter on the host shows up on the client
    HF.fighters[2].health = 640; run(10);
    const CF = C.Brawl.debug.fight;
    if (!CF || CF.fighters.length !== 4) fail("online: the second device should see all 4 fighters");
    else {
      if (Math.abs(CF.fighters[2].health - 640) > 400) fail("online: client health out of step");
      for (let i = 0; i < 4; i++) if (Math.abs(CF.fighters[i].tx - HF.fighters[i].x) > 60) fail("online: client fighter " + i + " is in the wrong place");
    }
    // someone leaves mid-match
    H.__handlers.onPlayers([team[0], team[1]]); C.__handlers.onPlayers([team[0], team[1]]); run(30);
    if (!HF.fighters[2].out) fail("online: a player who left should be out of the match");
    // hostile snapshots must not crash the client
    const evil = [{ t: "snap", s: 9, bw: { st: "x", f: { id: 5, fs: [[1], [2]] } } }, { t: "snap", s: 9, bw: { f: { id: 99, fs: "no" } } },
      { t: "snap", s: 9, bw: { st: [99, -4, 7, 1, 1, 1, 1e9, 8], pk: [5, "a"], f: { id: 100, a: 77, fs: [[null, 99, "a", {}], ["p1", -3, 1e9, 1e9], [], [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, [1, 2], "z"]], sh: [[99, 1], 5, null], or: [[9], "x"], w: 77 } }, ev: [["t", "a", null, {}, 5, 1], ["t"], null] }];
    for (const m of evil) { try { C.__handlers.onMessage("host", JSON.parse(JSON.stringify(m))); C.__frame(17); } catch (e) { fail("online: hostile snapshot crashed the client: " + e + " " + (e.stack || "").split("\n")[0]); } }
    if (biggest > 15000) fail("online: snapshot too big (" + biggest + ")");
    print("online: 4 fighters over a room, biggest snapshot " + biggest + " characters");
    // a hostile message from another device must not break the host
    for (const m of [{ t: "k", k: "enter", d: 1 }, { t: "k", k: "p", d: 1 }, { t: "k", k: "n", d: 1 }, null, 5]) H.__handlers.onMessage("p2", m);
    if (H.T.state !== "brawl") fail("online: a client changed the host's screen (" + H.T.state + ")");
  } catch (e) { fail("online: " + e + " " + (e.stack || "").split("\n")[0]); }
}

print(failures === 0 ? "Hero Brawl: ok" : failures + " FAIL");
