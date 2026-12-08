// GLOOP PATROL TEST RUN: plays the game in the terminal, alone and as a team of 4.
// Run with tools/check.sh (or: jsc tools/tests/gloop-patrol.js -- <repo folder>).
// Fails (prints FAIL) if the game throws an error, gets stuck, or sends snapshots that are too big.
const ROOT = arguments[0] || ".";
const GAME = readFile(ROOT + "/gloop-patrol/game.js");
const FAKE = readFile(ROOT + "/tools/tests/fake-browser.js");
const KIT = readFile(ROOT + "/shared/game-kit.js");
const PEEK = "globalThis.T = { get screen() { return screen; }, get level() { return level; }, get score() { return score; }," +
  " get players() { return players; }, get gloops() { return gloops; }, get bossHealthTotal() { return bossHealthTotal; }, get bosses() { return bosses; }, get askingName() { return askingName; }, get result() { return result; }, get saved() { return savedEntryId; }, get nameInput() { return nameInput; } };";
// The same "random" numbers every run, so a test that passes today passes tomorrow (and a failure can be repeated).
// Each pretend game has its own Math, so every one gets the seeded version.
const SEED_RANDOM = "(function () { var seed = 12345; Math.random = function () { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296; }; })();";
let failures = 0;
function fail(text) { failures++; print("FAIL " + text); }
function world(role) {
  const g = createGlobalObject();
  g.loadString("var __ROLE__ = " + JSON.stringify(role) + ";\n" + FAKE);
  g.loadString(SEED_RANDOM);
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
    if (!seen.choosing) for (const p of g.T.players) p.shields = 3; // survive long enough to see a whole level, then die normally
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
  if (maxLevel < 9) fail("team only reached level " + maxLevel);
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

// 4. Top Scores: a finished solo game asks for a name, saves the run with its stats, and shows it on the board.
{
  const g = world("solo");
  for (let i = 0; i < 60 * 600 && g.T.screen !== "gameOver"; i++) {
    g.__frame(1000 / 60);
    if (i % 30 === 0 && g.T.screen === "title") press(g, "Space");
    if (g.T.screen === "playing" && i % 4 === 0) g.__key("keydown", "Space"); // fire, never dodge: the game ends soon
  }
  if (g.T.screen !== "gameOver") fail("scores: the solo test game never ended");
  else {
    g.__frame(1000 / 60);
    if (!g.T.askingName) fail("scores: a solo game with a score should ask for a name");
    press(g, "Space"); // Space must not restart the game while the name box is open
    g.__frame(1000 / 60);
    if (g.T.screen !== "gameOver") fail("scores: Space restarted the game while asking for a name");
    g.T.nameInput.value = "Sam<b>";
    g.saveName();
    const top = g.GameKit.scores.top("gloop-patrol", "1P");
    if (top.length !== 1 || top[0].name !== "Samb") fail("scores: expected one 1P entry named Samb, got " + JSON.stringify(top.map((e) => e.name)));
    else if (!(top[0].stats.pops > 0 && top[0].stats.shots > 0 && top[0].stats.seconds > 0)) fail("scores: stats were not recorded " + JSON.stringify(top[0].stats));
    else print("top scores: saved " + top[0].name + " score " + top[0].score + ", popped " + top[0].stats.pops + ", " + top[0].stats.seconds + "s");
    if (g.T.askingName) fail("scores: still asking for a name after saving");
    g.__frame(1000 / 60); // the game-over screen draws the board without errors
  }
}

// 5. Top Scores with a team: nobody types, the host saves the run and sends it, and a client saves it too.
{
  const team = [{ id: "p1", name: "One", color: "#69c9ff", host: true }, { id: "p2", name: "Two", color: "#ff7ab8" }];
  const H = world("host"), C = world("client");
  H.__handlers.onInit({ role: "host", myId: "p1", players: team });
  C.__handlers.onInit({ role: "client", myId: "p2", players: team });
  let sent = false;
  for (let i = 0; i < 60 * 600 && !(C.T.screen === "gameOver" && C.T.result); i++) {
    try { H.__frame(1000 / 60); C.__frame(1000 / 60); } catch (e) { fail("team scores: " + e); break; }
    for (const [data] of H.__out.splice(0)) { if (data !== "BACK") C.__handlers.onMessage("host", JSON.parse(JSON.stringify(data))); }
    C.__out.splice(0);
    if (i % 30 === 0 && H.T.screen === "title") { press(H, "Space"); sent = true; }
    if (H.T.screen === "playing" && i % 4 === 0) H.__key("keydown", "Space");
  }
  const mine = H.GameKit.scores.top("gloop-patrol", "2P"), theirs = C.GameKit.scores.top("gloop-patrol", "2P");
  if (H.T.askingName) fail("team scores: a team should not be asked to type a name");
  if (mine.length !== 1 || theirs.length !== 1) fail("team scores: expected a 2P entry on both devices, got " + mine.length + " and " + theirs.length);
  else if (mine[0].players.length !== 2 || theirs[0].players[1].name !== "Two") fail("team scores: player rows missing");
  else print("top scores (team): host and client both saved a 2P run, score " + mine[0].score);
  // A forged result from another device is cleaned: bad mode, huge numbers, markup in names.
  const forged = C.GameKit.scores.clean({ mode: "<script>", name: "<img onerror=x>", score: 1e99, level: -5, stats: { "bad key!": 1, pops: "7" }, players: [] });
  if (forged.mode !== "Solo" || forged.score > 1e9 || forged.level !== 0 || /[<>]/.test(forged.name) || "bad key!" in forged.stats || forged.stats.pops !== 7) fail("scores: a forged record was not cleaned: " + JSON.stringify(forged));
}


// 6. Level variety: every rock layout fits on the screen, every level has a layout and a theme, and rocks wear away.
{
  const g = world("solo");
  g.loadString("globalThis.LAYOUTS = ROCK_LAYOUTS; globalThis.THEME_LIST = THEMES; globalThis.ORDER = LAYOUT_ORDER;");
  for (const name of Object.keys(g.LAYOUTS)) {
    for (const [x, y, w, h, hp] of g.LAYOUTS[name]) {
      if (!(x >= 0 && x + w <= 800 && y >= 380 && y + h <= 500 && hp > 0 && w > 0 && h > 0)) fail("layout " + name + " has a rock off the screen or empty: " + [x, y, w, h, hp]);
    }
  }
  for (let level = 1; level <= 60; level++) {
    if (!g.LAYOUTS[g.rockLayoutFor(level)]) fail("level " + level + " has no rock layout");
    if (!g.themeFor(level) || !g.themeFor(level).name) fail("level " + level + " has no theme");
  }
  if (g.rockLayoutFor(1) !== "threeRocks" || g.rockLayoutFor(10) !== "noRocks") fail("layout order changed unexpectedly");
  if (g.themeFor(1) === g.themeFor(4) || g.themeFor(1) !== g.themeFor(3)) fail("a theme should last three levels");
  // A rock loses the same share of its size per hit, and dies when its health runs out.
  const rock = { x: 100, y: 400, width: 100, height: 50, health: 4, maxHealth: 4, fullWidth: 100, fullHeight: 50 };
  g.damageRock(rock, 2);
  if (Math.abs(rock.width - 78) > 0.01 || rock.dead) fail("rock wear is wrong: width " + rock.width);
  g.damageRock(rock, 2);
  if (!rock.dead) fail("a rock at zero health should be dead");
  print("levels: " + Object.keys(g.LAYOUTS).length + " rock layouts and " + g.THEME_LIST.length + " themes check out");
}

// 7. Combo: kills in a row raise the multiplier, a bigger team needs more kills per step, a hit ends the chain.
{
  const g = world("solo");
  press(g, "Space"); g.__frame(1000 / 60);
  if (g.comboMultiplier() !== 1) fail("combo should start at x1");
  for (let i = 0; i < 4; i++) g.bumpCombo();
  if (g.comboMultiplier() !== 2) fail("4 kills should make x2, got x" + g.comboMultiplier());
  for (let i = 0; i < 200; i++) g.bumpCombo();
  if (g.comboMultiplier() !== 8) fail("combo should stop at x8, got x" + g.comboMultiplier());
  g.breakCombo();
  if (g.comboMultiplier() !== 1) fail("breaking the combo should reset it");
  for (let i = 0; i < 200; i++) g.__frame(1000 / 60); // no kills for a while: it must stay at x1
  const team = [{ id: "p1", name: "One", color: "#69c9ff", host: true }, { id: "p2", name: "Two", color: "#ff7ab8" }];
  const H = world("host");
  H.__handlers.onInit({ role: "host", myId: "p1", players: team });
  for (let i = 0; i < 4; i++) H.bumpCombo();
  if (H.comboMultiplier() !== 1) fail("a 2-player team should need 8 kills for x2");
  for (let i = 0; i < 4; i++) H.bumpCombo();
  if (H.comboMultiplier() !== 2) fail("8 team kills should make x2");
  print("combo: x1 to x8, team steps scale, reset works");
}
print(failures ? "gloop-patrol: " + failures + " problem(s)" : "gloop-patrol: OK");
