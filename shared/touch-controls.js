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
//   { label: "Jump", key: " ", kind: "face", color: "#4cd964", right: 10, bottom: 10, size: 13 }   (sizes are in "u" = 1% of the screen height)
//   A position can also be text, e.g. left: "calc(50% - 10 * var(--u))". Set fullScreen: true, opacity: 0.6 and aspect (canvas width/height, e.g. 4/3) in start(). tapKey + tapStates: tapping the picture presses that key in those game states.
//   icon: "⚡" puts a big picture above the label.
//   kind: "face" (round coloured), "dpad" (cross arm), "pill" (small grey). deco: "hub" adds a non-touch decoration.
//   Use "right:" or "top:" instead of "left:" or "bottom:" to anchor to another edge.
//   Optional: hero: ["web"] (only show for that hero, from body.dataset.hero), small: true (a smaller, fainter button), when: ["over"] (only show in those game states),
//   href: "../index.html" (a link instead of a key). A Home button is added automatically in home-screen app mode.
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
    if (config.fullScreen) document.documentElement.classList.add("touch-full");
    document.documentElement.style.setProperty("--aspect", String(config.aspect || 16 / 9));

    const side = config.sidePanel || 14;   // how wide each button panel is, in u
    const css = document.createElement("style");
    css.textContent = `
      html.touch-mode, html.touch-mode body { overscroll-behavior: none; -webkit-user-select: none; user-select: none;
        -webkit-touch-callout: none; touch-action: none; }
      html.touch-mode .help { display: none; }
      /* u = 1% of the screen height, or of width/1.9 on squarer screens, so the layout never gets too wide. */
      html.touch-mode { --vh: 100vh; --u: calc(min(100vw / 1.9, var(--vh)) / 100); --side: calc(${side} * var(--u)); }
      @supports (height: 100dvh) { html.touch-mode { --vh: 100dvh; } }
      /* The controller shell: a coloured body with the game in a dark bezel, like a handheld. */
      html.touch-mode body { width: 100vw; height: var(--vh); min-height: 0; margin: 0; overflow: hidden;
        background:
          radial-gradient(ellipse at 50% 0%, rgba(255,255,255,0.18), transparent 55%),
          linear-gradient(180deg, #4b52d8 0%, #343aae 55%, #262b86 100%); }
      html.touch-mode canvas { width: min(calc(100vw - 2 * var(--side) - 4 * var(--u)), calc((var(--vh) - 5 * var(--u)) * 16 / 9)) !important;
        height: auto !important; border-radius: calc(1.2 * var(--u)); background: #000;
        box-shadow: 0 0 0 calc(0.8 * var(--u)) #0a0b18, 0 0 0 calc(1.3 * var(--u)) #7a80f2; }
      /* Full-screen mode: the picture fills the screen and the see-through buttons float over its edges. */
      html.touch-full canvas { width: min(100vw, calc(var(--vh) * var(--aspect, 1.778))) !important; border-radius: 0; box-shadow: none; }
      #tc-layer { position: fixed; left: 0; top: 0; width: 100vw; height: var(--vh); pointer-events: none; z-index: 50; }
      .tc-btn, .tc-deco { position: absolute; display: flex; align-items: center; justify-content: center; text-align: center;
        width: calc(var(--s) * var(--u)); height: calc(var(--s) * var(--u)); box-sizing: border-box;
        font: 800 calc(var(--s) * var(--u) * 0.2) system-ui, sans-serif; line-height: 1.05; color: #fff; }
      .tc-btn { pointer-events: auto; touch-action: none; cursor: pointer;
        box-shadow: 0 calc(0.7 * var(--u)) 0 rgba(0,0,0,0.35), inset 0 calc(0.4 * var(--u)) 0 rgba(255,255,255,0.35); }
      /* round coloured action buttons (A / B / X / Y style) */
      .tc-btn.face { flex-direction: column; border-radius: 50%; border: calc(0.5 * var(--u)) solid rgba(0,0,0,0.3); white-space: pre-line;
        color: #fff; text-shadow: 0 calc(0.2 * var(--u)) 0 rgba(0,0,0,0.55); font-size: calc(var(--s) * var(--u) * 0.18);
        background:
          radial-gradient(ellipse at 35% 22%, rgba(255,255,255,0.9) 0 7%, rgba(255,255,255,0) 32%),
          radial-gradient(circle at 50% 40%, var(--c2, var(--c)) 0%, var(--c) 55%, var(--c3, var(--c)) 100%);
        box-shadow: 0 calc(0.8 * var(--u)) 0 rgba(0,0,0,0.35), 0 0 calc(2.2 * var(--u)) var(--c),
                    inset 0 calc(-0.6 * var(--u)) calc(0.8 * var(--u)) rgba(0,0,0,0.3); }
      .tc-btn.face .ico { display: block; font-size: 1.9em; line-height: 1; }
      /* plus-shaped direction pad */
      .tc-btn.dpad { border-radius: calc(1.6 * var(--u)); background: linear-gradient(180deg, #4a4f6e, #2a2d45);
        border: calc(0.4 * var(--u)) solid #14162a; font-size: calc(var(--s) * var(--u) * 0.5); }
      .tc-deco.hub { border-radius: 50%; background: radial-gradient(circle, #1f2238 0 52%, transparent 54%), conic-gradient(#ff5d5d, #ffd23f, #4cd964, #59b3ff, #ff7ad9, #ff5d5d);
        box-shadow: 0 0 calc(1.5 * var(--u)) rgba(255,255,255,0.35); }
      /* small grey pill buttons (items, pause, sound, start) */
      .tc-btn.pill { border-radius: 999px; background: linear-gradient(180deg, var(--c2, #6b7090), var(--c, #474b6a)); text-shadow: 0 calc(0.2 * var(--u)) 0 rgba(0,0,0,0.5);
        border: calc(0.3 * var(--u)) solid #1b1e36; width: calc(var(--s) * var(--u) * 1.6); height: calc(var(--s) * var(--u) * 0.7);
        font-size: calc(var(--s) * var(--u) * 0.28); }
      .tc-btn.pill.accent { background: linear-gradient(180deg, #ffd84a, #f0a81c); color: #2a1c00; }
      .tc-btn { opacity: ${config.opacity || 0.8}; }
      .tc-btn.hidden { display: none; }
      .tc-btn.down { transform: translateY(calc(0.5 * var(--u))) scale(0.95); filter: brightness(0.8); box-shadow: none; opacity: 1; }
      #tc-rotate { position: fixed; inset: 0; z-index: 60; display: none; align-items: center; justify-content: center;
        background: #262b86; color: #eef0ff; font: 700 6vw system-ui, sans-serif; text-align: center; padding: 10vw; }
      @media (orientation: portrait) { html.touch-mode #tc-rotate { display: flex; } }
    `;
    document.head.appendChild(css);

    const layer = document.createElement("div");
    layer.id = "tc-layer";
    const rotate = document.createElement("div");
    rotate.id = "tc-rotate";
    rotate.textContent = "Turn your device sideways to play";
    document.body.append(layer, rotate);

    // Opened from the iPad home-screen icon there's no browser Back button, so add a small Home button
    // (never inside Play Together, where the room page handles leaving).
    const homeScreenApp = navigator.standalone === true ||
      (window.matchMedia && matchMedia("(display-mode: standalone)").matches);
    const buttons = config.buttons.slice();
    if (homeScreenApp && window.parent === window) {
      buttons.push({ label: "⌂ Home", href: "../index.html", kind: "pill", size: 6.5, top: 1.5, left: 1.5 });
    }

    const els = [];
    for (const b of buttons) {
      const el = document.createElement("div");
      el.className = (b.deco ? "tc-deco " + b.deco : "tc-btn " + (b.kind || "face")) + (b.accent ? " accent" : "");
      if (b.icon) {            // a big picture on top, the name underneath
        const i = document.createElement("span"); i.className = "ico"; i.textContent = b.icon;
        el.append(i, b.label || "");
      } else el.textContent = b.label || "";
      // Round action buttons (not the arrows, and not the small top pills, which sit side by side) are 25% bigger: the kids found them a bit small on iPads.
      const grow = (b.kind === "face") ? 1.25 : 1;
      el.style.setProperty("--s", (b.size || 12) * grow);
      if (b.color) {            // a bright centre and a darker edge make the button look round and shiny
        el.style.setProperty("--c", b.color);
        el.style.setProperty("--c2", "color-mix(in srgb, " + b.color + ", white 40%)");
        el.style.setProperty("--c3", "color-mix(in srgb, " + b.color + ", black 35%)");
      }
      for (const edge of ["left", "right", "top", "bottom"]) {
        if (b[edge] !== undefined) el.style[edge] = typeof b[edge] === "string" ? b[edge] : "calc(" + b[edge] + " * var(--u))";
      }
      el._b = b;
      layer.appendChild(el);
      if (!b.deco) els.push(el);
    }

    // Each finger is followed separately, so you can hold Right, tap Jump and slide between buttons.
    const fingers = new Map();        // touch id -> the button element it is pressing now
    const heldCount = new Map();      // button element -> how many fingers are on it
    function press(el) {
      const n = (heldCount.get(el) || 0) + 1;
      heldCount.set(el, n);
      if (n === 1 && el._b.href) { location.href = el._b.href; return; } // a link, not a key
      if (n === 1) { sendKey("keydown", el._b.key); el.classList.add("down"); if (navigator.vibrate) navigator.vibrate(8); }
    }
    function release(el) {
      const n = (heldCount.get(el) || 1) - 1;
      heldCount.set(el, n);
      if (n === 0 && !el._b.href) { sendKey("keyup", el._b.key); el.classList.remove("down"); }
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
      const st = document.body.dataset.state;
      if (config.tapKey && (config.tapStates ? config.tapStates.includes(st) : st !== "play")) {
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
        const heroes = el._b.hero;   // optional: only show for these heroes (the game writes body.dataset.hero)
        el.classList.toggle("hidden", (!!when && !when.includes(state)) || (!!heroes && !heroes.includes(document.body.dataset.hero)));
      }
      requestAnimationFrame(refresh);
    }
    refresh();
  }

  window.TouchControls = { start };
})();
