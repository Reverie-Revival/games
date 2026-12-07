// MULTIPLAYER: connects devices to each other for Play Together.
//
// One person HOSTS a room and gets a 5-letter code. Everyone else types the code to JOIN,
// and the host lets each person in. After that, the devices talk straight to each other.
//
// Under the hood this uses PeerJS (shared/vendor/peerjs), a library we checked and froze.
// PeerJS only introduces the devices; it doesn't carry the game. All of OUR safety rules
// live in this file, so every game gets them for free:
//   - Room codes and secret tokens come from the browser's strong random number maker.
//   - The host must let each person in. Nobody gets game messages before that.
//   - Messages are plain text (JSON) only. Anything else is hung up on straight away.
//   - Messages are checked for shape and size, and someone flooding messages is removed.
//   - Names are cleaned to letters, numbers and spaces, and shown as text only.
//   - Calls (camera or microphone) are always hung up on. Our games never use them.
//   - Players can't connect to each other, only to the host.
//
// Use from a page (after loading shared/vendor/peerjs/peerjs.min.js):
//   Multiplayer.hostRoom({ name, color, onJoinRequest, onPlayersChanged, onMessage, onProblem }) -> Promise of a room
//   Multiplayer.joinRoom(code, { name, color, onWaiting, onPlayersChanged, onStartGame, onStopGame, onMessage, onClosed }) -> Promise of a room
(function () {
  "use strict";

  // ---- Settings -----------------------------------------------------------------
  const ID_PREFIX = "rrgameshelf-room-";        // our corner of the PeerJS matchmaker
  const CODE_LETTERS = "ABCDEFGHJKMNPRSTUVWXYZ"; // no I, L, O or Q: easy to read and type
  const CODE_LENGTH = 5;                         // 22^5 = over 5 million possible codes
  const MAX_PLAYERS = 4;
  const HELLO_SECONDS = 10;      // a new connection must say hello this fast
  const SILENT_SECONDS = 12;     // no word from someone for this long = they've gone
  const MAX_CLIENT_MESSAGE = 2000;    // characters: player messages are tiny
  const MAX_CLIENT_PER_SECOND = 100;  // more than this is flooding
  const MAX_SEND = 15500;             // PeerJS's plain-text limit is about 16,000

  const COLORS = ["#69c9ff", "#ff7ab8", "#7ee081", "#ffd84d", "#b48cff", "#ff9f43"];

  // The three outside services PeerJS uses, written out here so they're easy to see:
  // the free PeerJS matchmaker, Google's address-lookup (STUN) server and the PeerJS relay (TURN).
  const PEER_OPTIONS = {
    host: "0.peerjs.com",
    port: 443,
    path: "/",
    secure: true,
    key: "peerjs",
    debug: 0,
    config: {
      iceServers: [
        { urls: "stun:stun.l.google.com:19302" },
        {
          urls: ["turn:eu-0.turn.peerjs.com:3478", "turn:us-0.turn.peerjs.com:3478"],
          username: "peerjs",
          credential: "peerjsp",
        },
      ],
    },
  };

  // ---- Small helpers ----------------------------------------------------------
  function randomText(letters, length) {
    const numbers = new Uint32Array(length);
    crypto.getRandomValues(numbers); // strong randomness, unlike Math.random()
    let text = "";
    for (const n of numbers) text += letters[n % letters.length];
    return text;
  }

  function makePeer(id) {
    const token = randomText("abcdefghijklmnopqrstuvwxyz0123456789", 24);
    return new Peer(id, Object.assign({ token: token }, PEER_OPTIONS));
  }

  function cleanName(name) {
    const text = String(name == null ? "" : name).replace(/[^A-Za-z0-9 ]/g, "").replace(/\s+/g, " ").trim();
    return text.slice(0, 12) || "Player";
  }

  function cleanColor(color) {
    return COLORS.includes(color) ? color : COLORS[0];
  }

  function cleanCode(text) {
    return String(text || "").toUpperCase().split("").filter((c) => CODE_LETTERS.includes(c)).join("").slice(0, CODE_LENGTH);
  }

  function cleanText(text, longest) {
    return String(text == null ? "" : text).replace(/[^\x20-\x7E]/g, "").slice(0, longest);
  }

  function isPlainObject(value) {
    return !!value && typeof value === "object" && Object.getPrototypeOf(value) === Object.prototype;
  }

  function sizeOf(data) {
    try { return JSON.stringify(data).length; } catch (e) { return Infinity; }
  }

  function cleanPlayerList(list) {
    if (!Array.isArray(list)) return [];
    return list.slice(0, MAX_PLAYERS).filter((p) => isPlainObject(p) && /^p[1-9]$/.test(p.id)).map((p) => ({
      id: p.id, name: cleanName(p.name), color: cleanColor(p.color), host: p.host === true,
    }));
  }

  function friendlyError(err) {
    const type = err && err.type;
    if (type === "peer-unavailable") return "No room with that code. Check the letters and try again.";
    if (type === "browser-incompatible") return "This browser can't do Play Together. Try Safari or Chrome.";
    if (type === "unavailable-id") return "That room code is taken. Try again.";
    if (type === "network" || type === "server-error" || type === "socket-error" || type === "socket-closed") {
      return "Couldn't reach the matchmaker. Check the internet connection and try again.";
    }
    return "Something went wrong connecting. Try again.";
  }

  function hangUpCalls(peer) {
    peer.on("call", (call) => call.close());
  }

  // ---- HOSTING ----------------------------------------------------------------
  function hostRoom(options) {
    return new Promise((resolve, reject) => {
      let tries = 0;

      function attempt() {
        const code = randomText(CODE_LETTERS, CODE_LENGTH);
        const peer = makePeer(ID_PREFIX + code);
        let opened = false;
        peer.on("open", () => {
          opened = true;
          resolve(runHostRoom(peer, code, options));
        });
        peer.on("error", (err) => {
          if (opened) return; // runHostRoom handles errors after this
          peer.destroy();
          if (err && err.type === "unavailable-id" && tries++ < 5) attempt();
          else reject(new Error(friendlyError(err)));
        });
      }

      attempt();
    });
  }

  function runHostRoom(peer, code, options) {
    const me = { id: "p1", name: cleanName(options.name), color: cleanColor(options.color), isHost: true };
    const players = [me];
    const visitors = new Set(); // every open connection, let in or not

    let closed = false;
    let currentGame = null;

    const publicList = () => players.map((p) => ({ id: p.id, name: p.name, color: p.color, host: !!p.isHost }));

    function sendTo(visitor, message) {
      if (!visitor.conn.open) return;
      if (sizeOf(message) > MAX_SEND) {
        console.warn("Play Together: a message was too big to send");
        return;
      }
      visitor.conn.send(message);
    }

    function sendToPlayers(message) {
      for (const visitor of visitors) if (visitor.stage === "in") sendTo(visitor, message);
    }

    function playersChanged() {
      sendToPlayers({ t: "players", players: publicList() });
      if (options.onPlayersChanged) options.onPlayersChanged(publicList());
    }

    function hangUp(visitor) {
      try { visitor.conn.close(); } catch (e) { /* already closed */ }
      gone(visitor);
    }

    function gone(visitor) {
      if (!visitors.has(visitor)) return;
      visitors.delete(visitor);
      clearTimeout(visitor.helloTimer);
      if (visitor.stage === "asking" && visitor.request && visitor.request.onCancel) visitor.request.onCancel();
      if (visitor.stage === "in") {
        players.splice(players.indexOf(visitor.player), 1);
        playersChanged();
      }
      visitor.stage = "gone";
    }

    function refuse(visitor, why) {
      if (visitor.stage === "gone") return;
      visitor.stage = "refused";
      sendTo(visitor, { t: "refused", why: why });
      setTimeout(() => hangUp(visitor), 400);
    }

    function letIn(visitor) {
      if (closed || visitor.stage !== "asking" || !visitor.conn.open) return;
      if (players.length >= MAX_PLAYERS) {
        refuse(visitor, "The room is full (4 players).");
        return;
      }
      // If someone already has that colour, pick the first free one.
      let color = visitor.request.color;
      const used = players.map((p) => p.color);
      if (used.includes(color)) color = COLORS.find((c) => !used.includes(c)) || color;

      // Player numbers p2 to p9: the first one nobody is using.
      let number = 2;
      while (players.some((p) => p.id === "p" + number)) number += 1;
      const player = { id: "p" + number, name: visitor.request.name, color: color };
      visitor.player = player;
      visitor.stage = "in";
      players.push(player);
      sendTo(visitor, { t: "welcome", you: player.id, players: publicList(), game: currentGame });
      playersChanged();
    }

    function onData(visitor, data) {
      // Flood check: count messages each second.
      const now = Date.now();
      visitor.lastHeard = now;
      if (now - visitor.windowStart > 1000) {
        visitor.windowStart = now;
        visitor.count = 0;
      }
      visitor.count += 1;
      if (visitor.count > MAX_CLIENT_PER_SECOND) {
        hangUp(visitor);
        return;
      }

      if (!isPlainObject(data) || typeof data.t !== "string" || sizeOf(data) > MAX_CLIENT_MESSAGE) return;

      if (visitor.stage === "hello") {
        if (data.t !== "hello") return;
        clearTimeout(visitor.helloTimer);
        if (players.length >= MAX_PLAYERS) {
          refuse(visitor, "The room is full (4 players).");
          return;
        }
        visitor.stage = "asking";
        visitor.request = {
          name: cleanName(data.name),
          color: cleanColor(data.color),
          letIn: () => letIn(visitor),
          sayNo: () => refuse(visitor, "The host said not this time."),
          onCancel: null, // the page can set this to hear if they leave while asking
        };
        if (options.onJoinRequest) options.onJoinRequest(visitor.request);
        else refuse(visitor, "This room isn't taking new players.");
        return;
      }

      if (visitor.stage === "in" && data.t === "game" && options.onMessage) {
        options.onMessage(visitor.player.id, data.d);
      }
      // "pong" and anything else just counts as "still here".
    }

    peer.on("connection", (conn) => {
      if (closed || conn.serialization !== "json") {
        conn.close();
        return;
      }
      const visitor = { conn: conn, stage: "hello", lastHeard: Date.now(), windowStart: Date.now(), count: 0 };
      visitors.add(visitor);
      visitor.helloTimer = setTimeout(() => {
        if (visitor.stage === "hello") hangUp(visitor);
      }, HELLO_SECONDS * 1000);
      conn.on("data", (data) => onData(visitor, data));
      conn.on("close", () => gone(visitor));
      conn.on("error", () => gone(visitor));
    });
    hangUpCalls(peer);

    // If the link to the matchmaker drops, players already in keep playing. Try to get it back
    // so new people can still join.
    peer.on("disconnected", () => {
      setTimeout(() => {
        try { if (!closed && peer.disconnected && !peer.destroyed) peer.reconnect(); } catch (e) { /* try later */ }
      }, 3000);
    });
    peer.on("error", (err) => {
      if (options.onProblem && !closed) options.onProblem(friendlyError(err));
    });

    // Every 2 seconds: say "ping" so players know we're here, and drop anyone gone silent.
    const heartbeat = setInterval(() => {
      const now = Date.now();
      for (const visitor of [...visitors]) {
        if (visitor.stage === "in" || visitor.stage === "asking") {
          if (now - visitor.lastHeard > SILENT_SECONDS * 1000) hangUp(visitor);
          else sendTo(visitor, { t: "ping" });
        }
      }
    }, 2000);

    return {
      code: code,
      myId: me.id,
      isHost: true,
      players: publicList,
      // Game data: to "all" players, or to one player's id.
      send(to, data) {
        const message = { t: "game", d: data };
        if (to === "all") sendToPlayers(message);
        else for (const visitor of visitors) if (visitor.stage === "in" && visitor.player.id === to) sendTo(visitor, message);
      },
      startGame(gameId) {
        currentGame = gameId;
        sendToPlayers({ t: "start", game: gameId });
      },
      stopGame() {
        currentGame = null;
        sendToPlayers({ t: "stop" });
      },
      removePlayer(id) {
        for (const visitor of [...visitors]) if (visitor.stage === "in" && visitor.player.id === id) refuse(visitor, "The host took you out of the room.");
      },
      close() {
        if (closed) return;
        closed = true;
        clearInterval(heartbeat);
        sendToPlayers({ t: "closed" });
        setTimeout(() => peer.destroy(), 300);
      },
    };
  }

  // ---- JOINING ----------------------------------------------------------------
  function joinRoom(codeText, options) {
    const code = cleanCode(codeText);
    return new Promise((resolve, reject) => {
      if (code.length !== CODE_LENGTH) {
        reject(new Error("Room codes have " + CODE_LENGTH + " letters."));
        return;
      }

      // Our own name on the matchmaker is long and random, so nobody can find us there.
      const peer = makePeer("rrgameshelf-player-" + randomText("abcdefghijklmnopqrstuvwxyz0123456789", 20));
      let stage = "connecting"; // then "asking", "in" or "done"
      let conn = null;
      let lastHeard = Date.now();
      let heartbeat = null;

      peer.on("connection", (other) => other.close()); // players only talk to the host
      hangUpCalls(peer);

      function finish() {
        stage = "done";
        clearTimeout(giveUp);
        clearInterval(heartbeat);
        setTimeout(() => peer.destroy(), 300);
      }

      function fail(text) {
        if (stage === "done") return;
        const wasIn = stage === "in";
        finish();
        if (wasIn) { if (options.onClosed) options.onClosed(text); }
        else reject(new Error(text));
      }

      const giveUp = setTimeout(() => {
        if (stage === "connecting") fail("Couldn't reach that room. Check the code and try again.");
      }, 15000);

      peer.on("error", (err) => {
        // Once we're in, losing the matchmaker doesn't matter: we talk to the host directly.
        if (stage === "in" && err && (err.type === "network" || err.type === "server-error" || err.type === "socket-error" || err.type === "socket-closed" || err.type === "disconnected")) return;
        fail(friendlyError(err));
      });

      peer.on("open", () => {
        conn = peer.connect(ID_PREFIX + code, { serialization: "json", reliable: true });
        conn.on("open", () => {
          stage = "asking";
          lastHeard = Date.now();
          conn.send({ t: "hello", name: cleanName(options.name), color: cleanColor(options.color) });
          if (options.onWaiting) options.onWaiting();
        });
        conn.on("data", onData);
        conn.on("close", () => fail(stage === "in" ? "The host left the room." : "The room closed."));
        conn.on("error", () => fail("Lost connection to the host."));
      });

      function send(message) {
        if (conn && conn.open) conn.send(message);
      }

      function onData(data) {
        lastHeard = Date.now();
        if (!isPlainObject(data) || typeof data.t !== "string") return;

        if (data.t === "ping") { send({ t: "pong" }); return; }
        if (data.t === "refused") { fail(cleanText(data.why, 100) || "The host said not this time."); return; }
        if (data.t === "closed") { fail("The host closed the room."); return; }

        if (data.t === "welcome" && stage === "asking") {
          stage = "in";
          clearTimeout(giveUp);
          peer.disconnect(); // we don't need the matchmaker any more
          heartbeat = setInterval(() => {
            if (Date.now() - lastHeard > SILENT_SECONDS * 1000) fail("Lost connection to the host.");
          }, 2000);
          const myId = /^p[1-9]$/.test(data.you) ? data.you : "p9";
          resolve({
            code: code,
            myId: myId,
            isHost: false,
            players: cleanPlayerList(data.players),
            game: typeof data.game === "string" ? data.game : null,
            send(gameData) { send({ t: "game", d: gameData }); },
            leave() { send({ t: "bye" }); fail("You left the room."); },
          });
          return;
        }

        if (stage !== "in") return;
        if (data.t === "players" && options.onPlayersChanged) options.onPlayersChanged(cleanPlayerList(data.players));
        if (data.t === "start" && typeof data.game === "string" && options.onStartGame) options.onStartGame(data.game);
        if (data.t === "stop" && options.onStopGame) options.onStopGame();
        if (data.t === "game" && options.onMessage) options.onMessage(data.d);
      }
    });
  }

  window.Multiplayer = {
    hostRoom: hostRoom,
    joinRoom: joinRoom,
    COLORS: COLORS,
    CODE_LENGTH: CODE_LENGTH,
    MAX_PLAYERS: MAX_PLAYERS,
    cleanName: cleanName,
    cleanCode: cleanCode,
  };
})();
