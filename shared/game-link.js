// GAME LINK: lets a game talk to the Play Together room it is running inside.
//
// The Play Together page (play-together/index.html) keeps the connection to the other devices
// and shows the game in a frame on top. The game and the room pass notes with postMessage,
// the browser's safe way for a page and a frame to talk.
//
// A game opened on its own (not from Play Together) is just a normal one-player game:
// GameLink.inRoom() is false and send() does nothing.
//
// Use from a game:
//   GameLink.start({ onInit(info), onMessage(fromId, data), onPlayers(players) });
//     info = { role: "host" or "client", myId, players: [{ id, name, color, host }] }
//   GameLink.send(data, to)   the host sends to "all" or one id; a player always sends to the host
//   GameLink.backToRoom()     host only: everyone goes back to the room
(function () {
  "use strict";
  const params = new URLSearchParams(location.search);
  const askedRole = params.get("together");
  const inRoom = (askedRole === "host" || askedRole === "client") && window.parent !== window;
  // Pages opened as files (file://) have no real web address, so "*" is the only choice there.
  const partner = location.protocol === "file:" || !location.origin || location.origin === "null" ? "*" : location.origin;
  let handlers = {};

  function post(message) {
    message.playTogether = 1;
    window.parent.postMessage(message, partner);
  }

  window.addEventListener("message", (event) => {
    if (!inRoom || event.source !== window.parent) return; // only notes from our own room
    if (partner !== "*" && event.origin !== partner) return;
    const m = event.data;
    if (!m || m.playTogether !== 1) return;
    if (m.kind === "init" && handlers.onInit) handlers.onInit(m);
    if (m.kind === "msg" && handlers.onMessage) handlers.onMessage(m.from, m.data);
    if (m.kind === "players" && handlers.onPlayers) handlers.onPlayers(m.players);
  });

  window.GameLink = {
    inRoom: () => inRoom,
    role: () => (inRoom ? askedRole : "solo"),
    start(newHandlers) {
      handlers = newHandlers || {};
      if (inRoom) post({ kind: "ready" });
    },
    send(data, to) {
      if (inRoom) post({ kind: "send", to: to || "host", data: data });
    },
    backToRoom() {
      if (inRoom) post({ kind: "back" });
    },
  };
})();
