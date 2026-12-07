// GAME KIT: small pieces almost every game needs, written once so each game doesn't
// have to carry its own copy. Load it before game.js:
//   <script src="../shared/game-kit.js?v=1"></script>
//
//   GameKit.sound.tone(440, 0.2, "square")   play a beep: pitch (Hz), seconds, wave shape
//   GameKit.sound.toggle()                    sound on/off (remembered for every game on the shelf)
//   GameKit.sound.on                          true if sound is on
//   GameKit.save.load("my-game-best", 0)      read a saved value (or the fallback if there isn't one)
//   GameKit.save.store("my-game-best", 1200)  save a value (numbers, text, lists or objects)
//   GameKit.scores.*                          Top Scores and stats, shown on the shelf's Top Scores page
//                                             (see the SCORES section below for how a game uses it)
//
// Sounds are made by the browser's sound engine on the spot, so there are no sound files.
// Browsers only allow sound after the player presses a key or touches the screen, so the
// kit quietly starts the sound engine on the first press.
(function () {
  "use strict";

  // ---- Saving ------------------------------------------------------------------
  // Browsers can refuse saved data (in private windows, say). "try" means the game keeps
  // working anyway; it just won't remember. Start every key with the game's folder name,
  // so games never overwrite each other's saves.
  const save = {
    load(key, fallback) {
      try {
        const text = localStorage.getItem(key);
        return text === null ? fallback : JSON.parse(text);
      } catch (e) {
        return fallback;
      }
    },
    store(key, value) {
      try {
        localStorage.setItem(key, JSON.stringify(value));
      } catch (e) {
        // Nothing to do. See the note above.
      }
    },
  };

  // ---- Sound -------------------------------------------------------------------
  const SOUND_KEY = "game-shelf-sound-on"; // shared by every game on the shelf
  let engine = null;
  let on = save.load(SOUND_KEY, true) !== false;

  function wake() {
    const Engine = window.AudioContext || window.webkitAudioContext;
    if (!engine && Engine) engine = new Engine();
    if (engine && engine.state === "suspended") engine.resume();
  }

  // The first key press or touch wakes the sound engine (the browser's rule).
  if (window.addEventListener) {
    window.addEventListener("keydown", wake);
    window.addEventListener("pointerdown", wake);
    window.addEventListener("touchstart", wake);
  }

  const sound = {
    get on() { return on; },
    toggle() {
      on = !on;
      save.store(SOUND_KEY, on);
      return on;
    },
    wake: wake,
    // One beep that fades out. volume is 0 to 1 (0.05 is a gentle default).
    tone(pitch, seconds, shape, volume) {
      if (!engine || !on) return;
      const now = engine.currentTime;
      const tone = engine.createOscillator();
      const loudness = engine.createGain();
      tone.type = shape || "square";
      tone.frequency.value = pitch;
      loudness.gain.setValueAtTime(volume || 0.05, now);
      loudness.gain.exponentialRampToValueAtTime(0.001, now + seconds); // fade out
      tone.connect(loudness);
      loudness.connect(engine.destination);
      tone.start();
      tone.stop(now + seconds);
    },
  };

  // ---- Top Scores and stats ----------------------------------------------------
  // One shared way to remember records, so the shelf's Top Scores page (records/index.html) can show
  // every game the same way. Everything stays in THIS browser (no accounts, no internet): a tablet
  // keeps its own records, separate from the laptop's.
  //
  // A game finishes a run and calls:
  //   GameKit.scores.add("my-game", {
  //     mode: "1P",              which list it belongs to ("1P", "2P" ... or "Solo"): each mode has its own board
  //     name: "Sam",             what the player typed (a team can use everyone's names)
  //     score: 1200, level: 7,   the two numbers the boards are sorted by
  //     stats: { seconds: 300, pops: 120, ... },   any other numbers worth keeping (whole numbers, letters only in names)
  //     players: [ { name, score, stats } ... ]    optional: one row per player in a team
  //   });
  // Before asking for a name, GameKit.scores.qualifies("my-game", "1P", score, level) says whether this
  // run would make a list. Even a run that doesn't make a list still counts in the totals ("career").
  //
  // Everything that goes in is cleaned first (lengths, number ranges, letters only), because a record
  // can also arrive from another device in Play Together.
  const SCORE_KEY_PREFIX = "game-shelf-scores-";
  const LIST_SIZE = 10;       // names kept on each board
  const NAME_LENGTH = 12;

  function cleanNumber(value) {
    const n = Number(value);
    return Number.isFinite(n) ? Math.max(0, Math.min(Math.round(n), 1e9)) : 0;
  }
  function cleanName(value) {
    // Text only, no angle brackets or control characters, and a sensible length.
    return String(value == null ? "" : value).replace(/[<>&"'\u0000-\u001f]/g, "").trim().slice(0, NAME_LENGTH);
  }
  function cleanStats(stats) {
    const out = {};
    if (!stats || typeof stats !== "object") return out;
    for (const key of Object.keys(stats).slice(0, 24)) {
      if (/^[a-zA-Z]{1,20}$/.test(key)) out[key] = cleanNumber(stats[key]);
    }
    return out;
  }
  function cleanEntry(entry) {
    entry = entry && typeof entry === "object" ? entry : {};
    const mode = /^[a-zA-Z0-9]{1,6}$/.test(entry.mode) ? entry.mode : "Solo";
    const players = Array.isArray(entry.players) ? entry.players.slice(0, 4).map((p) => ({
      name: cleanName(p && p.name), score: cleanNumber(p && p.score), stats: cleanStats(p && p.stats),
    })) : [];
    return {
      mode: mode, name: cleanName(entry.name), score: cleanNumber(entry.score), level: cleanNumber(entry.level),
      stats: cleanStats(entry.stats), players: players,
    };
  }

  // Sort orders: bigger first, ties broken by the other number, then older entry first.
  const byScore = (a, b) => b.score - a.score || b.level - a.level || a.id - b.id;
  const byLevel = (a, b) => b.level - a.level || b.score - a.score || a.id - b.id;

  function readBook(game) {
    const book = save.load(SCORE_KEY_PREFIX + game, null);
    return book && typeof book === "object" && book.entries && book.career ? book : { entries: {}, career: {} };
  }
  function topOf(list, order) { return list.slice().sort(order).slice(0, LIST_SIZE); }

  const scores = {
    LIST_SIZE: LIST_SIZE,
    NAME_LENGTH: NAME_LENGTH,
    key(game) { return SCORE_KEY_PREFIX + game; },
    clean: cleanEntry,
    cleanName: cleanName,
    // { entries: { "1P": [..] }, career: { "1P": { plays: 4, stats totals... } } }
    get(game) { return readBook(game); },
    // The best entries of one mode, sorted "score" (default) or "level".
    top(game, mode, by) {
      const list = readBook(game).entries[mode] || [];
      return topOf(list, by === "level" ? byLevel : byScore);
    },
    // Would this run get onto either board? (A zero score never does.)
    qualifies(game, mode, scoreValue, levelValue) {
      if (!(scoreValue > 0)) return false;
      const list = readBook(game).entries[mode] || [];
      const test = { score: cleanNumber(scoreValue), level: cleanNumber(levelValue), id: Infinity };
      const all = list.concat([test]);
      return topOf(all, byScore).includes(test) || topOf(all, byLevel).includes(test);
    },
    // Save a finished run. Returns the entry's id (so the game can highlight it), or 0 if it didn't
    // make a board. The totals always count it.
    add(game, rawEntry) {
      const entry = cleanEntry(rawEntry);
      const book = readBook(game);
      const career = book.career[entry.mode] || { plays: 0, stats: {} };
      career.plays = cleanNumber(career.plays) + 1;
      career.stats = career.stats || {};
      for (const key of Object.keys(entry.stats)) career.stats[key] = cleanNumber(career.stats[key]) + entry.stats[key];
      career.stats.score = cleanNumber(career.stats.score) + entry.score;
      book.career[entry.mode] = career;

      const list = book.entries[entry.mode] || [];
      entry.id = Date.now() + Math.floor(Math.random() * 1000);
      entry.when = Date.now();
      list.push(entry);
      // Keep only what is still on at least one board.
      const keep = topOf(list, byScore).concat(topOf(list, byLevel));
      book.entries[entry.mode] = list.filter((e) => keep.includes(e));
      save.store(SCORE_KEY_PREFIX + game, book);
      return book.entries[entry.mode].includes(entry) ? entry.id : 0;
    },
    // The name last typed on this device, to save typing next time (shared by every game).
    lastName() { return cleanName(save.load("game-shelf-last-name", "")); },
    rememberName(name) { save.store("game-shelf-last-name", cleanName(name)); },
  };

  window.GameKit = { sound: sound, save: save, scores: scores };
})();
