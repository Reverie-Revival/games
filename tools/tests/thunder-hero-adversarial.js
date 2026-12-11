// THUNDER HERO ADVERSARIAL TESTS: each one is a bet that the co-op code breaks.
// Run: jsc tools/tests/thunder-hero-adversarial.js -- <repo folder>
// A line starting with "BUG" means the bet paid off (a real problem). Not part of check.sh until the bugs are fixed.
const ROOT = arguments[0] || ".";
const GAME = readFile(ROOT + "/thunder-hero/game.js");
const FAKE = readFile(ROOT + "/tools/tests/fake-browser.js");
const SEED = "(function () { var seed = 99; Math.random = function () { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296; }; })();";
const TEAM = [{ id: "p1", name: "One", color: "#69c9ff", host: true }, { id: "p2", name: "Two", color: "#ff7ab8" },
  { id: "p3", name: "Three", color: "#7ee081" }, { id: "p4", name: "Four", color: "#ffd84d" }];
let bugs = 0;
function bug(t) { bugs++; print("BUG  " + t); }
function ok(t) { print("ok   " + t); }
function world(role) {
  const g = createGlobalObject();
  g.loadString("var __ROLE__ = " + JSON.stringify(role) + ";\n" + FAKE);
  g.loadString(SEED);
  g.loadString(GAME);
  return g;
}
function key(g, type, name) { (g.__listeners[type] || []).forEach((fn) => fn({ key: name, repeat: false, preventDefault() {} })); }
function frames(g, n) { for (let i = 0; i < n; i++) g.__frame(1000 / 60); }
function attempt(name, fn) { try { fn(); } catch (e) { bug(name + " threw: " + e + " " + (e.stack || "").split("\n")[0]); } }
function hostPlaying(n) {
  const H = world("host");
  H.__handlers.onInit({ role: "host", myId: "p1", players: TEAM.slice(0, n) });
  H.eval('heroKeyDown(heroes[0], "enter"); heroes.forEach((h) => h.ready = true); heroKeyDown(heroes[0], "enter");');
  if (H.eval("state") !== "play") throw new Error("host did not start");
  return H;
}

// 1. Smoothing: a client's heroes should glide, not jump straight to the host's numbers.
attempt("smoothing", () => {
  const H = hostPlaying(2), C = world("client");
  C.__handlers.onInit({ role: "client", myId: "p2", players: TEAM.slice(0, 2) });
  const snap = () => JSON.parse(JSON.stringify(H.eval("buildSnapshot()")));
  C.__handlers.onMessage("host", snap());
  H.eval("heroes[0].player.x += 100");
  C.__handlers.onMessage("host", snap());
  const jumped = C.eval("heroes[0].player.x") === C.eval("heroes[0].player.tx");
  jumped ? bug("client heroes snap to the host's position instead of gliding (20 steps a second)") : ok("client heroes glide");
});

// 2. A client must never be able to start a game by itself (setTeam on a client during select).
attempt("client self-start", () => {
  const C = world("client");
  C.__handlers.onInit({ role: "client", myId: "p2", players: TEAM.slice(0, 2) });
  C.eval('state = "select"; heroes.forEach((h) => h.ready = true);');
  C.__handlers.onPlayers(TEAM.slice(0, 2));
  C.eval("gen") !== 0 || C.eval("state") === "play" ? bug("a client started its own game when the player list changed on the select screen") : ok("client waits for the host");
});

// 3. Host-only keys from a client (start, pause, continue, new hero) must do nothing.
attempt("client powers", () => {
  const H = world("host");
  H.__handlers.onInit({ role: "host", myId: "p1", players: TEAM.slice(0, 2) });
  H.__handlers.onMessage("p2", { t: "k", k: "enter", d: 1 });
  H.eval("state") !== "title" ? bug("a client pressed Enter on the title screen and moved the host on") : ok("client can't start from title");
  const P = hostPlaying(2);
  P.__handlers.onMessage("p2", { t: "k", k: "p", d: 1 });
  P.eval("state") !== "play" ? bug("a client paused the host's game") : ok("client can't pause");
});

// 4. Hostile or broken messages to the host.
attempt("hostile host messages", () => {
  const H = hostPlaying(3);
  const junk = [{ t: "k", k: "enter", d: "1" }, { t: "k", k: ["x"], d: 1 }, { t: "k", k: "__proto__", d: 1 }, { t: "k", k: "x", d: { a: 1 } },
    { t: "release" }, { t: 5 }, [], "hi", 7, { t: "snap" }, { t: "k", k: "x", d: 1, extra: new Array(10).join("z") }];
  for (const m of junk) H.__handlers.onMessage("p2", m);
  H.__handlers.onMessage("__proto__", { t: "k", k: "x", d: 1 });
  H.__handlers.onMessage("constructor", { t: "k", k: "x", d: 1 });
  frames(H, 30);
  ok("host shrugged off junk messages");
});

// 5. Hostile snapshots to a client, then drawing them.
attempt("hostile snapshots", () => {
  const C = world("client");
  C.__handlers.onInit({ role: "client", myId: "p2", players: TEAM.slice(0, 2) });
  const evil = [
    { t: "snap", s: 2, h: "nope", bo: "x", pr: 5, bl: [null, 3, "a"], co: [[1]], it: [[99, "a", null]], dd: "z", ca: 77, ev: [["s", "constructor"], ["k", 1, 2, 3, "red"], null, 5] },
    { t: "snap", s: 2, gen: 1, fx: 80, h: [{ i: "p1", p: { x: "a", y: null, swing: 7, fin: "no" }, hi: "zzz", bag: "x", sh: [1, "a"], ax: [null] }, null, 4], bo: { kind: "spikeshell", x: "q", decoys: 3, w: -5 } },
    { t: "snap", s: 2, gen: 1, fx: 1e9, h: [], bo: { kind: "nonexistent", x: 5, y: 5, w: 10, h: 10 } },
    { t: "snap", s: 2, gen: 2, fx: 80, h: [], bo: { kind: "spikeshell", x: 100, y: 100, w: 60, h: 60, hp: 5, max: 5, decoys: [{ x: 1 }], arena: { left: 0 } } },
    { t: "snap", s: 99 }, { t: "snap" }, null, "str",
  ];
  evil.forEach((m, i) => {
    try { C.__handlers.onMessage("host", JSON.parse(JSON.stringify(m))); C.__frame(17); }
    catch (e) { bug("hostile snapshot #" + i + " crashed the client: " + e + " | " + (e.stack || "").split("\n")[0]); }
  });
});

// 6. A hero joins and one leaves in the middle of a game, including the hero the boss is chasing.
attempt("join/leave mid-game", () => {
  const H = hostPlaying(3);
  H.eval("heroes.forEach((h) => { h.player.x = arenas[0].left + 200; })");
  frames(H, 200);
  H.eval("boss") ; // boss fight is on
  H.__handlers.onPlayers(TEAM.slice(0, 4));   // p4 joins
  frames(H, 30);
  H.__handlers.onPlayers([TEAM[0], TEAM[1], TEAM[3]]);   // p3 leaves
  frames(H, 120);
  H.__handlers.onPlayers([TEAM[0]]);          // only the host is left
  frames(H, 60);
  ok("join and leave during a boss fight");
  const lateJoiner = H.eval("heroes.length");
  if (lateJoiner !== 1) bug("expected 1 hero left, got " + lateJoiner);
});

// 7. A hero who goes down mid-throw leaves a frozen axe or spear in the air.
attempt("frozen projectiles", () => {
  const H = hostPlaying(2);
  H.eval('asHero(heroes[1], () => { bag.axe = 1; selected = HOTBAR.indexOf("axe"); throwAxe(); shots.push({ kind: "spark", x: 50, y: 50, vx: 0, dmg: 1, stun: 0, life: 99 }); });');
  H.eval("heroes[1].player.inv = 0; for (let k = 0; k < 4; k++) { heroes[1].player.inv = 0; asHero(heroes[1], hurtPlayer); }");
  frames(H, 120);
  const left = H.eval("heroes[1].axes.length + heroes[1].shots.length");
  left > 0 ? bug("a downed hero's axe/shot is still frozen in the world (" + left + " things) and sent to everyone") : ok("no frozen projectiles");
});

// 8. Grave position: knocked out in mid-air.
attempt("grave in the air", () => {
  const H = hostPlaying(2);
  H.eval("heroes[1].player.y = 100; heroes[1].player.inv = 0; for (let k = 0; k < 4; k++) { heroes[1].player.inv = 0; asHero(heroes[1], hurtPlayer); }");
  const gy = H.eval("heroes[1].grave.y");
  gy < 360 ? bug("grave floats in the air at y=" + Math.round(gy) + " (ground is 370)") : ok("grave is on the ground");
});

// 9. Boss death: a downed hero should not come back with more hearts than the survivors.
attempt("boss revive hearts", () => {
  const H = hostPlaying(2);
  H.eval("heroes.forEach((h) => { h.player.x = arenas[0].left + 200; h.player.inv = 99; });");
  frames(H, 200);
  H.eval("heroes[1].player.inv = 0; for (let k = 0; k < 4; k++) { heroes[1].player.inv = 0; asHero(heroes[1], hurtPlayer); }");
  H.eval("heroes[0].lives = 1; asHero(heroes[0], () => { lives = 1; }); boss.intro = 0; asHero(heroes[0], () => damageBoss(999));");
  frames(H, 120);
  const a = H.eval("heroes[0].lives"), b = H.eval("heroes[1].lives");
  b > a ? bug("revived hero has " + b + " hearts but the one who stayed up has " + a) : ok("hearts fair after a boss (" + a + " vs " + b + ")");
});

// 10. The team runs on and the grave scrolls off the left edge: the fallen hero must rejoin, not be stuck down.
attempt("unreachable grave", () => {
  const H = hostPlaying(2);
  H.eval("heroes[1].player.inv = 0; for (let k = 0; k < 4; k++) { heroes[1].player.inv = 0; asHero(heroes[1], hurtPlayer); }");
  H.eval("heroes[0].player.x = 1500; heroes[0].player.inv = 99;");
  frames(H, 240);
  H.eval("heroes[1].down") ? bug("a downed hero stayed down after the team moved far past the grave") : ok("fallen hero rejoins at the screen edge");
});

// 10b. A teammate standing at the grave revives a fallen hero with one heart (and only after the wait).
attempt("grave revive", () => {
  const H = hostPlaying(2);
  H.eval("heroes[1].player.inv = 0; for (let k = 0; k < 4; k++) { heroes[1].player.inv = 0; asHero(heroes[1], hurtPlayer); }");
  H.eval("heroes[0].player.inv = 99; heroes[0].player.x = heroes[1].grave.x - 13;");
  frames(H, 40);
  if (!H.eval("heroes[1].down")) return bug("revived far too quickly");
  frames(H, 120);
  H.eval("heroes[1].down") || H.eval("heroes[1].lives") !== 1 ? bug("standing at the grave did not revive with 1 heart") : ok("grave revive works");
});

// 11. Snapshot size with four heroes shooting everything at a boss.
attempt("snapshot size", () => {
  const H = hostPlaying(4);
  H.eval("heroes.forEach((h) => { h.player.x = arenas[2].left + 200; h.player.inv = 99; });");
  frames(H, 120);
  H.eval('heroes.forEach((h) => asHero(h, () => { for (let i = 0; i < 40; i++) shots.push({ kind: "spear", x: i * 10, y: 100, vx: 500, dmg: 1, stun: 0.1, life: 5 }); for (let i = 0; i < 6; i++) axes.push({ kind: "axe", x: i, y: 5, dir: 1, phase: "out", t: 0, spin: 0, hit: false }); }));');
  H.eval("for (let i = 0; i < 80; i++) projectiles.push({ kind: 'fire', x: 100 + i * 5, y: 200, vx: 10, vy: 0, r: 13 });");
  H.eval("for (let i = 0; i < 30; i++) blasts.push({ x: i * 20, r: 46, life: 1, age: 0 });");
  const size = JSON.stringify(H.eval("buildSnapshot()")).length;
  size > 15500 ? bug("worst-case snapshot is " + size + " characters; the room refuses anything over 15500") : ok("worst-case snapshot " + size + " characters");
});

// 12. Key state when a hero leaves / blur: a released key must not leave a hero running forever.
attempt("stuck keys", () => {
  const H = hostPlaying(2);
  H.__handlers.onMessage("p2", { t: "k", k: "arrowright", d: 1 });
  H.__handlers.onMessage("p2", { t: "release" });
  frames(H, 60);
  const vx = H.eval("heroes[1].player.vx");
  Math.abs(vx) > 20 ? bug("hero still running after a release message") : ok("release stops the hero");
});

print(bugs === 0 ? "No bugs found" : bugs + " BUG(S) FOUND (tests left red on purpose)");
