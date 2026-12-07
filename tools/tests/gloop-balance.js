// GLOOP PATROL BALANCE RUN: teams of 1 to 4 simple bots play with NO cheats; we see how far each team gets.
// Not part of check.sh (it takes about a minute). Run: jsc tools/tests/gloop-balance.js -- <repo folder> [trials]
// The bots aim at the lowest gloop and sidestep shots. They are steady but not clever, so read the numbers as
// "which team size is harder", not "how a person would do".
const ROOT = arguments[0] || ".";
const TRIALS = Number(arguments[1]) || 3;
let GAME = readFile(ROOT + "/gloop-patrol/game.js");
// Optional 4th argument: a JSON table to try instead of the game's own TEAM_SCALING (for tuning without editing the game).
if (arguments[3]) GAME = GAME.replace(/const TEAM_SCALING = \[[\s\S]*?\n\];/, "const TEAM_SCALING = " + arguments[3] + ";");
const FAKE = readFile(ROOT + "/tools/tests/fake-browser.js");
const KIT = readFile(ROOT + "/shared/game-kit.js");
const PEEK = "globalThis.T = { get screen() { return screen; }, get level() { return level; }, get score() { return score; }," +
  " get players() { return players; }, get gloops() { return gloops; }, get bosses() { return bosses; }, get shots() { return enemyShots; } };";
const NAMES = ["One", "Two", "Three", "Four"], COLORS = ["#69c9ff", "#ff7ab8", "#7ee081", "#ffd84d"];
function press(g, code) { g.__key("keyup", code); g.__key("keydown", code); }
function seedRandom(seed) { let s = seed; Math.random = () => { s = (s * 1664525 + 1013904223) % 4294967296; return s / 4294967296; }; }

function aim(g, p, slot) {
  const T = g.T, cx = p.x + p.width / 2;
  const targets = [...T.gloops, ...T.bosses];
  let tx = 400;
  if (targets.length) {
    // each bot takes a different slice of the targets so they don't all chase the same one
    const sorted = targets.slice().sort((a, b) => (b.y - a.y) || (a.x - b.x));
    const t = sorted[slot % Math.min(sorted.length, 4)];
    tx = t.x + t.width / 2;
  }
  // Pick the spot near the target with the least danger from falling shots (and nearby bosses' beams/fans).
  let best = tx, bestCost = Infinity;
  for (let x = 20; x <= 780; x += 20) {
    let cost = Math.abs(x - tx) * 0.02 + Math.abs(x - cx) * 0.01;
    const threats = T.shots.concat(T.gloops.filter((q) => q.state === "swooping").map((q) => ({ x: q.x + q.width / 2, y: q.y + q.height })));
    for (const s of threats) {
      const dy = p.y - s.y;
      const sx = s.x + (s.speedX || 0) * (Math.max(dy, 0) / (s.speedY || 260)); // where it will be when it reaches our height
      if (dy > -20 && dy < 260 && Math.abs(sx - x) < 36) cost += 100 * (1 - dy / 300);
    }
    if (cost < bestCost) { bestCost = cost; best = x; }
  }
  tx = best;
  return Math.max(10, Math.min(790 - p.width, tx - p.width / 2));
}

function play(size, seed, measure) {
  seedRandom(seed);
  const team = [];
  for (let i = 0; i < size; i++) team.push({ id: "p" + (i + 1), name: NAMES[i], color: COLORS[i], host: i === 0 });
  const g = createGlobalObject();
  g.loadString("var __ROLE__ = " + JSON.stringify(size === 1 ? "solo" : "host") + ";\n" + FAKE);
  g.loadString(KIT); g.loadString(GAME); g.loadString(PEEK);
  const log = { hits: 0, perLevel: {}, secs: {} };
  g.T.log = log;
  if (measure) g.loadString("var __h = hitPlayer; hitPlayer = function (p) { if (p.shields <= 0 && p.safeTime <= 0) { T.log.hits++; T.log.perLevel[level] = (T.log.perLevel[level] || 0) + 1; } __h(p); };");
  if (size > 1) g.__handlers.onInit({ role: "host", myId: "p1", players: team });
  const frames = 60 * 60 * 15; // at most 15 minutes of game time
  let started = false;
  for (let i = 0; i < frames; i++) {
    g.__frame(1000 / 60);
    const s = g.T.screen;
    if (s === "gameOver") break;
    if (measure) {
      for (const p of g.T.players) if (p.lives < 3) p.lives = 3; // nobody dies: we just count hits
      if (s === "playing") log.secs[g.T.level] = (log.secs[g.T.level] || 0) + 1 / 60;
      if (g.T.level > measure) break;
    }
    if ((s === "title" || s === "choosing") && i % 30 === 0) {
      press(g, "Space");
      for (let k = 1; k < size; k++) g.__handlers.onMessage("p" + (k + 1), { t: "key", c: "Space" });
    }
    if (s !== "playing") { g.__key("keyup", "Space"); continue; }
    g.T.players.forEach((p, k) => {
      const want = aim(g, p, k);
      if (k === 0) {
        g.__key("keyup", "ArrowLeft"); g.__key("keyup", "ArrowRight");
        if (want < p.x - 4) g.__key("keydown", "ArrowLeft"); else if (want > p.x + 4) g.__key("keydown", "ArrowRight");
        g.__key("keydown", "Space");
      } else if (i % 2 === 0) {
        const step = Math.max(-5, Math.min(5, want - p.x)); // a real device moves smoothly too
        g.__handlers.onMessage(p.id, { t: "in", x: p.x + step, f: 1 });
      }
    });
  }
  return { level: g.T.level, score: g.T.score, over: g.T.screen === "gameOver", log: log };
}

if (arguments[2] === "measure") {
  // Nobody can die. For each team size, count hits taken per player on each level (lower = easier), and seconds per level.
  const LEVELS = 9;
  print("Hits per player per level (levels 1-" + LEVELS + "), and seconds each level took, averaged over " + TRIALS + " tries");
  for (let size = 1; size <= 4; size++) {
    const hits = [], secs = [];
    for (let L = 1; L <= LEVELS; L++) { hits[L] = 0; secs[L] = 0; }
    for (let t = 0; t < TRIALS; t++) {
      const r = play(size, 1000 * size + t * 77 + 5, LEVELS);
      for (let L = 1; L <= LEVELS; L++) { hits[L] += (r.log.perLevel[L] || 0) / size / TRIALS; secs[L] += (r.log.secs[L] || 0) / TRIALS; }
    }
    const tot = hits.slice(1).reduce((a, b) => a + b, 0);
    print(size + "p hits/player: " + hits.slice(1).map((h) => h.toFixed(1)).join(" ") + "  | total " + tot.toFixed(1) +
      "  | secs: " + secs.slice(1).map((x) => Math.round(x)).join(" "));
  }
} else {
print("Bots, no cheats, " + TRIALS + " tries per team size (level reached; 'alive' = still going after 15 minutes)");
for (let size = 1; size <= 4; size++) {
  const runs = [];
  for (let t = 0; t < TRIALS; t++) runs.push(play(size, 1000 * size + t * 77 + 5));
  const avg = runs.reduce((a, r) => a + r.level, 0) / runs.length;
  print(size + " player" + (size > 1 ? "s" : " ") + ": levels " + runs.map((r) => r.level + (r.over ? "" : " alive")).join(", ") +
    "  | average " + avg.toFixed(1) + "  | scores " + runs.map((r) => r.score).join(", "));
}
}
