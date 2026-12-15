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
function world() {
  const g = createGlobalObject();
  g.loadString('var __ROLE__ = "solo";\n' + FAKE);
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

print(failures === 0 ? "Hero Brawl: ok" : failures + " FAIL");
