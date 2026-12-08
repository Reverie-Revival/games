// TOP SCORES PAGE: shows the records every game has saved in this browser.
// To add a game: add one block to GAMES below. Games that use GameKit.scores (shared/game-kit.js) need only
// an id, a title, an accent colour and their modes; "columns" and "career" say which stats to show.
// Everything is put on the page as plain text (never as HTML), so a typed name can't do anything sneaky.
"use strict";

// Ways to turn a saved number into what we show.
const FORMATS = {
  number: (value) => String(value || 0),
  time: (value) => Math.floor((value || 0) / 60) + ":" + String(Math.round(value || 0) % 60).padStart(2, "0"),
  hours: (value) => {
    const minutes = Math.round((value || 0) / 60);
    return minutes >= 120 ? Math.round(minutes / 6) / 10 + " h" : minutes + " min";
  },
};

const GAMES = [
  {
    id: "gloop-patrol",
    title: "Gloop Patrol",
    accent: "#8fd3ff",
    modes: ["1P", "2P", "3P", "4P"],
    modeNames: { "1P": "1 Player", "2P": "2 Players", "3P": "3 Players", "4P": "4 Players" },
    // Each column: heading, where to read it, how to show it.
    columns: [
      { head: "Score", from: (e) => e.score, format: "number", strong: true },
      { head: "Level", from: (e) => e.level, format: "number" },
      { head: "Time", from: (e) => e.stats.seconds, format: "time" },
      { head: "Popped", from: (e) => e.stats.pops, format: "number" },
      { head: "Accuracy", from: (e) => accuracy(e.stats), format: "percent" },
      { head: "Bosses", from: (e) => e.stats.bosses, format: "number" },
      { head: "Items", from: (e) => e.stats.items, format: "number" },
      { head: "Combo", from: (e) => e.stats.bestCombo, format: "times" },
    ],
    boards: [
      { title: "Top Scores", by: "score" },
      { title: "Furthest Level", by: "level" },
    ],
    // Totals across every game played in this mode.
    career: [
      { label: "Games played", from: (c) => c.plays },
      { label: "Time played", from: (c) => c.stats.seconds, format: "hours" },
      { label: "Gloops popped", from: (c) => c.stats.pops },
      { label: "Accuracy", from: (c) => accuracy(c.stats), format: "percent" },
      { label: "Bosses beaten", from: (c) => c.stats.bosses },
      { label: "Items caught", from: (c) => c.stats.items },
      { label: "Ships lost", from: (c) => c.stats.shipsLost },
      { label: "Star Bombs used", from: (c) => c.stats.bombsUsed },
      { label: "Best score", from: (c, best) => best.score },
      { label: "Furthest level", from: (c, best) => best.level },
    ],
  },
  {
    // Lily Pad Leap keeps its own older list (Top Frogs), so it is read in its own shape.
    id: "lily-pad-leap",
    title: "Lily Pad Leap",
    accent: "#b8f28c",
    modes: ["Solo"],
    modeNames: { Solo: "Top Frogs" },
    legacyKey: "lily-pad-leap-top-frogs",
    columns: [
      { head: "Points", from: (e) => e.score, format: "number", strong: true },
      { head: "Level", from: (e) => e.level, format: "lilyLevel" },
    ],
    boards: [
      { title: "Most Points", by: "score" },
      { title: "Furthest Level", by: "level" },
    ],
    career: [],
  },
];

FORMATS.times = (value) => (value > 0 ? "×" + value : "–");
FORMATS.percent = (value) => (value || 0) + "%";
FORMATS.lilyLevel = (value) => "Stage " + Math.ceil(value / 5) + " · Level " + (((value - 1) % 5) + 1);

function accuracy(stats) {
  return stats.shots > 0 ? Math.min(100, Math.round((100 * stats.hitShots) / stats.shots)) : 0;
}

// ---- Reading what is saved ------------------------------------------------------------------
function blankStats(entry) {
  entry.stats = entry.stats || {};
  entry.players = entry.players || [];
  return entry;
}

function entriesFor(game, mode, by) {
  let list;
  if (game.legacyKey) {
    list = GameKit.save.load(game.legacyKey, []);
    list = (Array.isArray(list) ? list : []).filter((e) => e && typeof e.name === "string")
      .map((e) => ({ name: e.name, score: Number(e.score) || 0, level: Number(e.level) || 0, id: Number(e.id) || 0 }));
  } else {
    list = GameKit.scores.get(game.id).entries[mode] || [];
  }
  const order = by === "level"
    ? (a, b) => b.level - a.level || b.score - a.score || a.id - b.id
    : (a, b) => b.score - a.score || b.level - a.level || a.id - b.id;
  return list.map(blankStats).sort(order).slice(0, 10);
}

function careerFor(game, mode) {
  const career = GameKit.scores.get(game.id).career[mode];
  if (!career) return null;
  career.stats = career.stats || {};
  const all = GameKit.scores.get(game.id).entries[mode] || [];
  const best = {
    score: Math.max(0, ...all.map((e) => e.score)),
    level: Math.max(0, ...all.map((e) => e.level)),
  };
  return { career: career, best: best };
}

// ---- Drawing the page -----------------------------------------------------------------------
function element(tag, text, className) {
  const node = document.createElement(tag);
  if (text !== undefined) node.textContent = text;
  if (className) node.className = className;
  return node;
}

let current = { game: GAMES[0], mode: GAMES[0].modes[0] };

function readAddress() {
  const params = new URLSearchParams(location.search);
  const game = GAMES.find((g) => g.id === params.get("game")) || GAMES[0];
  const mode = game.modes.includes(params.get("mode")) ? params.get("mode") : game.modes[0];
  current = { game: game, mode: mode };
}

function tabButton(label, pressed, onClick) {
  const button = element("button", label);
  button.type = "button";
  button.setAttribute("aria-pressed", pressed ? "true" : "false");
  button.addEventListener("click", onClick);
  return button;
}

function renderTabs() {
  const gameTabs = document.getElementById("game-tabs");
  const modeTabs = document.getElementById("mode-tabs");
  gameTabs.replaceChildren();
  modeTabs.replaceChildren();
  for (const game of GAMES) {
    gameTabs.append(tabButton(game.title, game === current.game, () => {
      current = { game: game, mode: game.modes[0] };
      render();
    }));
  }
  if (current.game.modes.length > 1) {
    for (const mode of current.game.modes) {
      modeTabs.append(tabButton(current.game.modeNames[mode] || mode, mode === current.mode, () => {
        current.mode = mode;
        render();
      }));
    }
  }
}

function entryName(entry) {
  const names = entry.players.length > 1 ? entry.players.map((p) => p.name).join(", ") : entry.name;
  return names || "Player";
}

function renderBoard(game, mode, board) {
  const section = element("div", undefined, "board");
  section.append(element("h2", board.title + (game.modes.length > 1 ? " · " + (game.modeNames[mode] || mode) : "")));
  const list = entriesFor(game, mode, board.by);
  if (list.length === 0) {
    section.append(element("p", "Nothing here yet. Be the first!", "empty"));
    return section;
  }
  const table = element("table");
  const head = element("tr");
  for (const heading of ["#", "Name"].concat(game.columns.map((c) => c.head))) head.append(element("th", heading));
  table.append(head);
  list.forEach((entry, index) => {
    const row = element("tr");
    row.append(element("td", String(index + 1)), element("td", entryName(entry)));
    for (const column of game.columns) {
      row.append(element("td", FORMATS[column.format](column.from(entry)), column.strong ? "big" : ""));
    }
    table.append(row);
  });
  section.append(table);
  return section;
}

function renderCareer(game, mode) {
  const holder = document.getElementById("career");
  holder.replaceChildren();
  const found = game.career.length ? careerFor(game, mode) : null;
  if (!found) return;
  const box = element("div", undefined, "career");
  box.append(element("h2", "All-time totals" + (game.modes.length > 1 ? " · " + (game.modeNames[mode] || mode) : "")));
  const grid = element("div", undefined, "stat-grid");
  for (const item of game.career) {
    const stat = element("div", undefined, "stat");
    stat.append(element("b", FORMATS[item.format || "number"](item.from(found.career, found.best))), element("span", item.label));
    grid.append(stat);
  }
  box.append(grid);
  holder.append(box);
}

function render() {
  document.documentElement.style.setProperty("--accent", current.game.accent);
  renderTabs();
  const boards = document.getElementById("boards");
  boards.replaceChildren();
  for (const board of current.game.boards) boards.append(renderBoard(current.game, current.mode, board));
  renderCareer(current.game, current.mode);
}

readAddress();
render();
