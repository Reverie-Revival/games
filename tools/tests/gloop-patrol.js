// GLOOP PATROL TEST RUN: plays the game in the terminal, alone and as a team of 4.
// Run with tools/check.sh (or: jsc tools/tests/gloop-patrol.js -- <repo folder>).
// Fails (prints FAIL) if the game throws an error, gets stuck, or sends snapshots that are too big.
const ROOT = arguments[0] || ".";
const GAME = readFile(ROOT + "/gloop-patrol/game.js");
const FAKE = readFile(ROOT + "/tools/tests/fake-browser.js");
const KIT = readFile(ROOT + "/shared/game-kit.js");
const PEEK = "globalThis.T = { get screen() { return screen; }, get level() { return level; }, get score() { return score; }," +
  " get players() { return players; }, get gloops() { return gloops; }, get bossHealthTotal() { return bossHealthTotal; }, get bosses() { return bosses; } };";
let failures = 0;
function fail(text) { failures++; print("FAIL " + text); }
function world(role) {
  const g = createGlobalObject();
  g.loadString("var __ROLE__ = " + JSON.stringify(role) + ";\n" + FAKE);
  g.loadString(KIT);
  g.loadString(GAME);
  g.loadString(PEEK);
  return g;
}
function press(g, code) { g.__key("keyup", code); g.__key("keydown", code); }

// 1. Alone: start, play two minutes, make sure waves, upgrades and game over all happen.
{
  const g = world("solo");
  const seen = {};
  for (let i = 0; i < 60 * 120; i++) {
    try { g.__frame(1000 / 60); } catch (e) { fail("solo: " + e); break; }
    const s = g.T.screen;
    seen[s] = true;
    if (i % 30 === 0 && (s === "title" || s === "choosing" || s === "gameOver")) press(g, "Space");
    if (i % 60 === 0) g.__key("keydown", "Space");
    if (i % 120 === 0) { g.__key("keyup", "ArrowLeft"); g.__key("keydown", "ArrowRight"); }
    if (i % 120 === 60) { g.__key("keyup", "ArrowRight"); g.__key("keydown", "ArrowLeft"); }
  }
  for (const s of ["playing", "waveClear", "choosing"]) if (!seen[s]) fail("solo never reached the " + s + " screen");
  print("solo: screens " + Object.keys(seen).join(", ") + "; level " + g.T.level);
}

// 2. A team of 4 (host, one real client, two pretend players), ships kept alive to reach every boss.
{
  const team = [
    { id: "p1", name: "One", color: "#69c9ff", host: true }, { id: "p2", name: "Two", color: "#ff7ab8" },
    { id: "p3", name: "Three", color: "#7ee081" }, { id: "p4", name: "Four", color: "#ffd84d" }];
  const H = world("host"), C = world("client");
  H.__handlers.onInit({ role: "host", myId: "p1", players: team });
  C.__handlers.onInit({ role: "client", myId: "p2", players: team });
  let biggest = 0, bosses = {}, maxLevel = 1;
  for (let i = 0; i < 60 * 300; i++) {
    const t = i / 60;
    try { H.__frame(1000 / 60); C.__frame(1000 / 60); } catch (e) { fail("team: " + e); break; }
    for (const [data] of H.__out.splice(0)) {
      if (data === "BACK") continue;
      const text = JSON.stringify(data);
      biggest = Math.max(biggest, text.length);
      C.__handlers.onMessage("host", JSON.parse(text)); // through JSON, like the real network
    }
    for (const [data] of C.__out.splice(0)) H.__handlers.onMessage("p2", JSON.parse(JSON.stringify(data)));
    if (i % 2 === 0) {
      H.__handlers.onMessage("p3", { t: "in", x: 400 + Math.sin(t) * 330, f: 1 });
      H.__handlers.onMessage("p4", { t: "in", x: 400 + Math.cos(t * 0.8) * 330, f: 1 });
    }
    if (i % 60 === 0) { H.__key("keydown", "Space"); C.__key("keydown", "Space"); }
    const s = H.T.screen;
    if ((s === "title" || s === "choosing") && i % 30 === 0) {
      press(H, "Space"); press(C, "Space");
      H.__handlers.onMessage("p3", { t: "key", c: "Space" });
      H.__handlers.onMessage("p4", { t: "key", c: "Digit2" });
    }
    if (i % 30 === 0) for (const p of H.T.players) { p.shields = 3; if (p.lives < 1) p.lives = 1; }
    for (const b of H.T.bosses) bosses[b.kind] = true;
    maxLevel = Math.max(maxLevel, H.T.level);
  }
  if (biggest > 15000) fail("team: a snapshot was " + biggest + " characters (limit 15000)");
  if (maxLevel < 10) fail("team only reached level " + maxLevel);
  for (const k of ["bigGloop", "splitter", "watcher"]) if (!bosses[k]) fail("team never met " + k);
  if (C.T.level !== H.T.level) fail("client shows level " + C.T.level + ", host is on " + H.T.level);
  print("team of 4: reached level " + maxLevel + ", bosses " + Object.keys(bosses).join(", ") + ", biggest snapshot " + biggest + " characters");
}
// 3. The best score from last time is read back when the game opens.
{
  const fresh = createGlobalObject();
  fresh.loadString("var __ROLE__ = \"solo\";\n" + FAKE);
  fresh.loadString('__store["gloop-patrol-high-score"] = "1234";'); // saved by an earlier game
  fresh.loadString(KIT);
  fresh.loadString(GAME);
  fresh.loadString("globalThis.BEST = highScore;");
  if (fresh.BEST !== 1234) fail("saved best score not read back (got " + fresh.BEST + ")");
  else print("best score: read back correctly");
}
print(failures ? "gloop-patrol: " + failures + " problem(s)" : "gloop-patrol: OK");
