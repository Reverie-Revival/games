// GAME KIT: small pieces almost every game needs, written once so each game doesn't
// have to carry its own copy. Load it before game.js:
//   <script src="../shared/game-kit.js?v=1"></script>
//
//   GameKit.sound.tone(440, 0.2, "square")   play a beep: pitch (Hz), seconds, wave shape
//   GameKit.sound.toggle()                    sound on/off (remembered for every game on the shelf)
//   GameKit.sound.on                          true if sound is on
//   GameKit.save.load("my-game-best", 0)      read a saved value (or the fallback if there isn't one)
//   GameKit.save.store("my-game-best", 1200)  save a value (numbers, text, lists or objects)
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

  window.GameKit = { sound: sound, save: save };
})();
