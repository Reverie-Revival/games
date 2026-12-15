// PLAY TOGETHER LOBBY: the room page. It keeps the connection to the other devices
// (shared/multiplayer.js) and, when the host picks a game, shows that game in a frame
// on top. Notes between the game and the room go through postMessage (shared/game-link.js).
"use strict";

// ---------------------------------------------------------------------------
// GAMES THAT WORK WITH PLAY TOGETHER. To add one, add a line here, then give the
// game a GameLink (see gloop-patrol/game.js, section 13).
// The page address always comes from this list, never from a message, so
// another device can't make yours open anything else.
// ---------------------------------------------------------------------------
const GAMES = [
  {
    id: "gloop-patrol",
    title: "Gloop Patrol",
    page: "../gloop-patrol/index.html",
    picture: "../thumbs/gloop-patrol/1.jpg",
    info: "1 to 4 players. Team up against the gloops: more players, more gloops!",
  },
  {
    id: "thunder-hero",
    title: "Thunder Hero",
    page: "../thunder-hero/index.html",
    picture: "../thumbs/thunder-hero/1.jpg",
    info: "2 to 4 players. Adventure: run the level together and revive fallen friends. Or Free Fight: battle each other!",
  },
];

const $ = (id) => document.getElementById(id);
const sections = ["setup", "join", "waiting", "room"];

let room = null;          // our connection, once hosting or joined
let isHost = false;
let roomPlayers = [];     // [{ id, name, color, host }]
let gameFrame = null;     // the frame showing the game, while one is running
let gameRole = null;
let myName = loadSetting("play-together-name", "");
let myColor = loadSetting("play-together-color", Multiplayer.COLORS[0]);

function show(which) {
  for (const id of sections) $(id).hidden = id !== which;
}

function say(text) {
  $("message").textContent = text || "";
}

function loadSetting(key, fallback) {
  try { return localStorage.getItem(key) || fallback; } catch (e) { return fallback; }
}

function saveSetting(key, value) {
  try { localStorage.setItem(key, value); } catch (e) { /* private window: fine */ }
}

// ---------------------------------------------------------------------------
// 1. NAME AND COLOUR
// ---------------------------------------------------------------------------
$("name").value = myName;
for (const color of Multiplayer.COLORS) {
  const button = document.createElement("button");
  button.style.background = color;
  button.setAttribute("aria-label", "Colour " + color);
  button.setAttribute("aria-pressed", String(color === myColor));
  button.addEventListener("click", () => {
    myColor = color;
    for (const other of $("colors").children) other.setAttribute("aria-pressed", String(other === button));
  });
  $("colors").appendChild(button);
}

function readSetup() {
  const name = Multiplayer.cleanName($("name").value);
  if (!$("name").value.trim()) {
    say("Type your name first.");
    $("name").focus();
    return false;
  }
  myName = name;
  $("name").value = name;
  saveSetting("play-together-name", myName);
  saveSetting("play-together-color", myColor);
  say("");
  return true;
}

// ---------------------------------------------------------------------------
// 2. HOSTING
// ---------------------------------------------------------------------------
$("host-button").addEventListener("click", async () => {
  if (!readSetup()) return;
  show("waiting");
  $("waiting-text").textContent = "Making a room...";
  try {
    room = await Multiplayer.hostRoom({
      name: myName,
      color: myColor,
      onJoinRequest: showJoinRequest,
      onPlayersChanged: (list) => {
        roomPlayers = list;
        drawRoom();
        tellGame({ kind: "players", players: roomPlayers });
      },
      onMessage: (fromId, data) => tellGame({ kind: "msg", from: fromId, data: data }),
      onProblem: (text) => say(text),
    });
  } catch (err) {
    room = null;
    show("setup");
    say(err.message);
    return;
  }
  isHost = true;
  roomPlayers = room.players();
  $("room-code").textContent = room.code;
  drawRoom();
  show("room");
});

// A join request: a card with "Let in" and "No". It floats on top, even over a game.
function showJoinRequest(request) {
  const card = document.createElement("div");
  card.className = "request";
  const dot = document.createElement("span");
  dot.className = "dot";
  dot.style.cssText = "width:18px;height:18px;border-radius:50%;flex:none;background:" + request.color;
  const who = document.createElement("span");
  who.className = "who";
  who.textContent = request.name + " wants to join"; // textContent: names are shown as plain text
  const yes = document.createElement("button");
  yes.className = "yes";
  yes.textContent = "Let in";
  const no = document.createElement("button");
  no.className = "no";
  no.textContent = "No";
  yes.addEventListener("click", () => { request.letIn(); card.remove(); });
  no.addEventListener("click", () => { request.sayNo(); card.remove(); });
  request.onCancel = () => card.remove();
  card.append(dot, who, yes, no);
  $("requests").appendChild(card);
}

// ---------------------------------------------------------------------------
// 3. JOINING
// ---------------------------------------------------------------------------
$("join-button").addEventListener("click", () => {
  if (!readSetup()) return;
  show("join");
  $("code").focus();
});

$("join-back").addEventListener("click", () => show("setup"));

$("code").addEventListener("input", () => {
  $("code").value = Multiplayer.cleanCode($("code").value);
});
$("code").addEventListener("keydown", (event) => {
  if (event.key === "Enter") $("join-go").click();
});

$("join-go").addEventListener("click", async () => {
  const code = Multiplayer.cleanCode($("code").value);
  if (code.length !== Multiplayer.CODE_LENGTH) {
    say("Room codes have " + Multiplayer.CODE_LENGTH + " letters.");
    return;
  }
  say("");
  show("waiting");
  $("waiting-text").textContent = "Looking for room " + code + "...";
  try {
    room = await Multiplayer.joinRoom(code, {
      name: myName,
      color: myColor,
      onWaiting: () => { $("waiting-text").textContent = "Found it! Waiting for the host to let you in..."; },
      onPlayersChanged: (list) => {
        roomPlayers = list;
        drawRoom();
        tellGame({ kind: "players", players: roomPlayers });
      },
      onStartGame: (gameId) => openGame(gameId, "client"),
      onStopGame: () => closeGame(),
      onMessage: (data) => tellGame({ kind: "msg", from: "host", data: data }),
      onClosed: (text) => {
        closeGame();
        room = null;
        show("setup");
        say(text);
      },
    });
  } catch (err) {
    room = null;
    show("join");
    say(err.message);
    return;
  }
  isHost = false;
  roomPlayers = room.players;
  $("room-code").textContent = room.code;
  drawRoom();
  show("room");
  if (room.game) openGame(room.game, "client"); // a game is already running: jump in
});

$("waiting-cancel").addEventListener("click", () => location.reload());

// ---------------------------------------------------------------------------
// 4. THE ROOM
// ---------------------------------------------------------------------------
function drawRoom() {
  if (!room) return;
  const list = $("player-list");
  list.textContent = "";
  for (const p of roomPlayers) {
    const item = document.createElement("li");
    const dot = document.createElement("span");
    dot.className = "dot";
    dot.style.background = p.color;
    dot.style.color = p.color;
    const name = document.createElement("span");
    name.textContent = p.name;
    const tag = document.createElement("span");
    tag.className = "tag";
    tag.textContent = (p.id === room.myId ? "you" : "") + (p.host ? (p.id === room.myId ? " · host" : "host") : "");
    item.append(dot, name, tag);
    if (isHost && !p.host) {
      const remove = document.createElement("button");
      remove.textContent = "Remove";
      remove.addEventListener("click", () => room.removePlayer(p.id));
      item.appendChild(remove);
    }
    list.appendChild(item);
  }

  $("host-games").hidden = !isHost;
  $("client-wait").hidden = isHost;
  if (isHost) {
    $("code-box").hidden = false;
    const games = $("game-list");
    games.textContent = "";
    for (const game of GAMES) {
      const card = document.createElement("div");
      card.className = "game";
      const picture = document.createElement("img");
      picture.src = game.picture;
      picture.alt = "";
      const about = document.createElement("div");
      about.className = "about";
      const title = document.createElement("p");
      title.className = "title";
      title.textContent = game.title;
      const info = document.createElement("p");
      info.className = "info";
      info.textContent = game.info;
      about.append(title, info);
      const start = document.createElement("button");
      start.className = "big";
      start.textContent = "▶ Start";
      start.addEventListener("click", () => {
        room.startGame(game.id);
        openGame(game.id, "host");
      });
      card.append(picture, about, start);
      games.appendChild(card);
    }
  }
}

$("leave").addEventListener("click", () => {
  if (room && isHost) room.close();
  if (room && !isHost) room.leave();
  setTimeout(() => location.reload(), 400);
});

// Closing the page: tell everyone, so they aren't left waiting.
window.addEventListener("pagehide", () => {
  if (room && isHost) room.close();
});

// ---------------------------------------------------------------------------
// 5. THE GAME FRAME: the game runs on top, and notes go back and forth.
// ---------------------------------------------------------------------------
// Pages opened as files (file://) have no real web address, so "*" is the only choice there.
const partner = location.protocol === "file:" || !location.origin || location.origin === "null" ? "*" : location.origin;

function openGame(gameId, role) {
  const game = GAMES.find((g) => g.id === gameId);
  if (!game) {
    say("The host picked a game this page doesn't know yet. Try reloading.");
    return;
  }
  closeGame();
  gameRole = role;
  gameFrame = document.createElement("iframe");
  gameFrame.src = game.page + "?together=" + role;
  gameFrame.title = game.title;
  gameFrame.allow = "autoplay";
  $("game-holder").appendChild(gameFrame);
  $("game-holder").hidden = false;
  gameFrame.addEventListener("load", () => {
    gameFrame.focus();
    if (gameFrame.contentWindow) gameFrame.contentWindow.focus();
  });
}

function closeGame() {
  if (gameFrame) gameFrame.remove();
  gameFrame = null;
  gameRole = null;
  $("game-holder").hidden = true;
}

function tellGame(message) {
  if (!gameFrame || !gameFrame.contentWindow) return;
  message.playTogether = 1;
  gameFrame.contentWindow.postMessage(message, partner);
}

window.addEventListener("message", (event) => {
  if (!gameFrame || event.source !== gameFrame.contentWindow) return; // only our own game frame
  if (partner !== "*" && event.origin !== partner) return;
  const m = event.data;
  if (!m || m.playTogether !== 1 || !room) return;

  if (m.kind === "ready") {
    tellGame({ kind: "init", role: gameRole, myId: room.myId, players: roomPlayers });
  }
  if (m.kind === "send") {
    if (isHost) room.send(m.to === "all" ? "all" : String(m.to), m.data);
    else room.send(m.data);
  }
  if (m.kind === "back" && isHost) {
    room.stopGame();
    closeGame();
  }
});

show("setup");
