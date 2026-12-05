// TOUCH CONTROLS: an on-screen game controller for iPads and phones.
//
// How it works: each button, when touched, sends the SAME key press the keyboard would
// (a fake "keydown" and, when you let go, a fake "keyup"). So a game that already works
// with a keyboard needs no changes to its game rules: it just can't tell the difference.
//
// It only shows up on touch screens (or when the page address ends in ?touch=1 for testing).
// Hold the device in two hands: movement buttons on the left, action buttons on the right.
//
// Use it from a game page:
//   <script src="../shared/touch-controls.js"></script>
//   <script> TouchControls.start({ buttons: [ ... ] }); </script>
// A button looks like:
//   { label: "Jump", key: " ", left: 3, bottom: 3, size: 24 }      (sizes are in "u" = 1% of the screen's short side)
//   Use "right:" or "top:" instead of "left:" or "bottom:" to anchor to another edge.
//   Optional: small: true (a smaller, fainter button), when: ["over"] (only show in those game states).
(function () {
  const wantsTouch =
    /[?&]touch=1/.test(location.search) ||
    (window.matchMedia && matchMedia("(any-pointer: coarse)").matches) ||
    navigator.maxTouchPoints > 0;

  const KEY_CODES = { " ": "Space", Enter: "Enter", Shift: "ShiftLeft", ArrowLeft: "ArrowLeft", ArrowRight: "ArrowRight", ArrowUp: "ArrowUp", ArrowDown: "ArrowDown" };

  function sendKey(type, key) {
    const code = KEY_CODES[key] || (key.length === 1 ? "Key" + key.toUpperCase() : key);
    window.dispatchEvent(new KeyboardEvent(type, { key, code, bubbles: true, cancelable: true }));
  }

  function start(config) {
    if (!wantsTouch) return;
    document.documentElement.classList.add("touch-mode");

    const side = config.sidePanel || 32;   // how wide each button panel is, in u
    const css = document.createElement("style");
    css.textContent = `
      html.touch-mode, html.touch-mode body { overscroll-behavior: none; -webkit-user-select: none; user-select: none;
        -webkit-touch-callout: none; touch-action: none; }
      html.touch-mode .help { display: none; }
      /* Handheld look: the picture sits in the middle in a frame, the buttons live in the side panels. */
      html.touch-mode { --u: calc(min(100vw, 100vh) / 100); --side: calc(${side} * var(--u)); }
      html.touch-mode body { width: 100vw; height: 100vh; min-height: 0; margin: 0; overflow: hidden; background: #070918; }
      html.touch-mode canvas { width: min(calc(100vw - 2 * var(--side)), calc((100vh - 6 * var(--u)) * 16 / 9)) !important;
        height: auto !important; box-shadow: 0 0 0 calc(1 * var(--u)) #2a3168, 0 0 0 calc(1.8 * var(--u)) #0f1330; }
      #tc-layer { position: fixed; inset: 0; pointer-events: none; z-index: 50; }
      .tc-btn { position: absolute; display: flex; align-items: center; justify-content: center; text-align: center;
        width: calc(var(--s) * var(--u)); height: calc(var(--s) * var(--u)); border-radius: 50%;
        background: rgba(40, 52, 120, 0.9); border: 0.5vmin solid rgba(190, 210, 255, 0.6);
        color: #fff; font: 700 calc(var(--s) * var(--u) * 0.2) system-ui, sans-serif; line-height: 1.05;
        pointer-events: auto; touch-action: none; box-sizing: border-box; }
      .tc-btn.arrow { font-size: calc(var(--s) * var(--u) * 0.5); }
      .tc-btn.small { background: rgba(40, 52, 120, 0.8); font-size: calc(var(--s) * var(--u) * 0.26); }
      .tc-btn.pill { border-radius: 999px; width: calc(var(--s) * var(--u) * 2.2); }
      .tc-btn.down { background: rgba(120, 190, 255, 0.85); color: #0d1026; }
      .tc-btn.hidden { display: none; }
      #tc-rotate { position: fixed; inset: 0; z-index: 60; display: none; align-items: center; justify-content: center;
        background: #0d1026; color: #eef0ff; font: 700 6vw system-ui, sans-serif; text-align: center; padding: 10vw; }
      @media (orientation: portrait) { html.touch-mode #tc-rotate { display: flex; } }
    `;
    document.head.appendChild(css);

    const layer = document.createElement("div");
    layer.id = "tc-layer";
    const rotate = document.createElement("div");
    rotate.id = "tc-rotate";
    rotate.textContent = "Turn your device sideways to play";
    document.body.append(layer, rotate);

    const els = [];
    for (const b of config.buttons) {
      const el = document.createElement("div");
      el.className = "tc-btn" + (b.small ? " small" : "") + (b.pill ? " pill" : "") + (/^[←→↑↓]$/.test(b.label) ? " arrow" : "");
      el.textContent = b.label;
      el.style.setProperty("--s", b.size || 16);
      for (const edge of ["left", "right", "top", "bottom"]) {
        if (b[edge] !== undefined) el.style[edge] = "calc(" + b[edge] + " * var(--u))";
      }
      el._b = b;
      layer.appendChild(el);
      els.push(el);
    }

    // Each finger is followed separately, so you can hold Right, tap Jump and slide between buttons.
    const fingers = new Map();        // touch id -> the button element it is pressing now
    const heldCount = new Map();      // button element -> how many fingers are on it
    function press(el) {
      const n = (heldCount.get(el) || 0) + 1;
      heldCount.set(el, n);
      if (n === 1) { sendKey("keydown", el._b.key); el.classList.add("down"); if (navigator.vibrate) navigator.vibrate(8); }
    }
    function release(el) {
      const n = (heldCount.get(el) || 1) - 1;
      heldCount.set(el, n);
      if (n === 0) { sendKey("keyup", el._b.key); el.classList.remove("down"); }
    }
    function buttonAt(x, y) {
      const e = document.elementFromPoint(x, y);
      return e && e.classList && e.classList.contains("tc-btn") ? e : null;
    }
    function onTouch(ev) {
      ev.preventDefault();
      for (const t of ev.changedTouches) {
        const now = ev.type === "touchend" || ev.type === "touchcancel" ? null : buttonAt(t.clientX, t.clientY);
        const before = fingers.get(t.identifier) || null;
        if (now !== before) {
          if (before) release(before);
          if (now) press(now);
          if (now) fingers.set(t.identifier, now); else fingers.delete(t.identifier);
        }
      }
    }
    // Touches that start on the game picture itself (not a button) act as Enter,
    // so a tap starts the game from the title screen.
    function onScreenTap(ev) {
      if (ev.target.classList && ev.target.classList.contains("tc-btn")) return;
      if (config.tapKey && document.body.dataset.state !== "play") {
        sendKey("keydown", config.tapKey); sendKey("keyup", config.tapKey);
      }
    }
    for (const type of ["touchstart", "touchmove", "touchend", "touchcancel"]) {
      layer.addEventListener(type, onTouch, { passive: false });
    }
    document.addEventListener("touchstart", onScreenTap, { passive: true });
    document.addEventListener("gesturestart", (e) => e.preventDefault());   // no pinch-zoom

    // Release everything if the page loses focus, so the hero doesn't run away.
    window.addEventListener("blur", () => { for (const [f, el] of fingers) release(el); fingers.clear(); });

    // Show some buttons only in some game states (the game writes body.dataset.state).
    function refresh() {
      const state = document.body.dataset.state;
      for (const el of els) {
        const when = el._b.when;
        el.classList.toggle("hidden", !!when && !when.includes(state));
      }
      requestAnimationFrame(refresh);
    }
    refresh();
  }

  window.TouchControls = { start };
})();
