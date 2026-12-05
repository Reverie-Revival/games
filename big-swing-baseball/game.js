"use strict";
// ============================================================================
// Big Swing Baseball
// Designed by a kid. Pick your team and the computer's team, then
// play baseball: you BAT and you will also PITCH and FIELD.
//
// BUILD STEPS (we build one at a time and playtest each):
//   Step 1 (done):  pick teams, BATTING. The computer pitches to you.
//   Step 2 (done):  you PITCH when the computer bats.
//   Step 3 (later): you FIELD (throw to the right base).
//
// HOW THIS FILE IS ORGANISED (top to bottom):
//   1. Knobs        - numbers you can change to make batting easier/harder
//   2. Teams        - the six teams and their strengths
//   3. Helpers      - small tools: random numbers, drawing text, sound
//   4. Game state   - innings, outs, runners, score
//   5. Pitching     - how the computer throws a pitch
//   6. Batting      - did your swing hit? what kind of hit?
//   7. Rules        - what a single, walk, double play etc. do to the runners
//   8. Pitching     - YOU throw, and the computer batter decides what to do
//   9. Drawing
//  10. Screens and the main loop
// ============================================================================

// ---------- 1. KNOBS --------------------------------------------------------
const W = 960, H = 720;          // canvas size (it scales to fit the window)
const SWING_DELAY = 0.12;        // seconds from pressing Space until the bat crosses the plate
const TIMING_WINDOW = 0.17;      // how many seconds early/late you can be and still touch the ball
const FAIR_WINDOW = 0.10;        // inside this the ball goes fair; outside it goes foul
const BASE_BAT_RADIUS = 0.45;    // how close the bat must be to the ball (1.0 = the edge of the zone)
const BAT_KEY_SPEED = 2.0;       // how fast the arrow keys move the bat
const PITCH_SPEED = 1.12;        // seconds a fastball takes (bigger = slower = easier)
const INNING_CHOICES = [3, 5, 9];

// ---------- 2. TEAMS --------------------------------------------------------
// contact / power / pitching are 1 to 5 stars.
//   contact  = a bigger "sweet spot" for your bat
//   power    = more home runs and doubles
//   pitching = (when the computer is on the mound) faster, trickier pitches
const TEAMS = [
  { name: "Plasma-Hitters", short: "PLASMA",  color: "#7b2fd1", trim: "#e6c9ff", contact: 3, power: 5, pitching: 2,
    blurb: "Blast it into orbit!" },
  { name: "Thunder-Bolts",  short: "BOLTS",   color: "#1f5fd1", trim: "#ffe84d", contact: 4, power: 3, pitching: 3,
    blurb: "Fast, loud and sharp." },
  { name: "Swinging Limes", short: "LIMES",   color: "#3fae2a", trim: "#f4ffb0", contact: 5, power: 2, pitching: 3,
    blurb: "They hit everything." },
  { name: "Red-Flames",     short: "FLAMES",  color: "#d6281f", trim: "#ffd27a", contact: 2, power: 4, pitching: 4,
    blurb: "Hot arms, hot bats." },
  { name: "Shadows",        short: "SHADOWS", color: "#23262e", trim: "#a9b4c8", contact: 3, power: 3, pitching: 5,
    blurb: "You never see it coming." },
  { name: "Lizards",        short: "LIZARDS", color: "#f1f1ea", trim: "#2f7d3a", contact: 4, power: 2, pitching: 4,
    blurb: "Quick, sneaky, hard to fool." },
];

// ---------- 3. HELPERS ------------------------------------------------------
const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");
canvas.width = W;
canvas.height = H;

const rnd = (a, b) => a + Math.random() * (b - a);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;

function txt(s, x, y, size, color, align, weight) {
  ctx.font = (weight || "bold") + " " + size + "px system-ui, sans-serif";
  ctx.textAlign = align || "left";
  ctx.textBaseline = "middle";
  ctx.fillStyle = color;
  ctx.fillText(s, x, y);
}
// Big text with a dark outline so it can be read on top of anything.
function otxt(s, x, y, size, color, align) {
  ctx.font = "bold " + size + "px system-ui, sans-serif";
  ctx.textAlign = align || "center";
  ctx.textBaseline = "middle";
  ctx.lineJoin = "round";
  ctx.lineWidth = Math.max(4, size / 5);
  ctx.strokeStyle = "rgba(0,0,0,0.8)";
  ctx.strokeText(s, x, y);
  ctx.fillStyle = color;
  ctx.fillText(s, x, y);
}
function roundRect(x, y, w, h, r, fill, stroke, lw) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (stroke) { ctx.lineWidth = lw || 2; ctx.strokeStyle = stroke; ctx.stroke(); }
}
function stars(n) { return "★".repeat(n) + "☆".repeat(5 - n); }

// Sound: tiny beeps and noise made in code (no files). M mutes.
let actx = null, muted = false;
function audio() {
  if (!actx) {
    try { actx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { actx = null; }
  }
  return actx;
}
function beep(freq, dur, type, vol, slideTo) {
  const a = audio(); if (!a || muted) return;
  const o = a.createOscillator(), g = a.createGain();
  o.type = type || "square";
  o.frequency.setValueAtTime(freq, a.currentTime);
  if (slideTo) o.frequency.linearRampToValueAtTime(slideTo, a.currentTime + dur);
  g.gain.setValueAtTime(vol || 0.06, a.currentTime);
  g.gain.linearRampToValueAtTime(0.0001, a.currentTime + dur);
  o.connect(g); g.connect(a.destination);
  o.start(); o.stop(a.currentTime + dur);
}
function noise(dur, vol) {
  const a = audio(); if (!a || muted) return;
  const n = Math.floor(a.sampleRate * dur);
  const buf = a.createBuffer(1, n, a.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n);
  const s = a.createBufferSource(), g = a.createGain();
  s.buffer = buf; g.gain.value = vol || 0.08;
  s.connect(g); g.connect(a.destination); s.start();
}
function sfx(name) {
  if (name === "crack") { noise(0.09, 0.2); beep(220, 0.12, "square", 0.08, 90); }
  else if (name === "whiff") { noise(0.22, 0.05); }
  else if (name === "strike") { beep(520, 0.12, "square", 0.05); }
  else if (name === "ball") { beep(300, 0.12, "triangle", 0.06); }
  else if (name === "out") { beep(200, 0.2, "triangle", 0.07, 120); }
  else if (name === "cheer") { noise(0.9, 0.07); beep(660, 0.25, "triangle", 0.05, 990); }
}

// ---------- 4. GAME STATE ---------------------------------------------------
// Where things are on the screen (batter's-eye view of the strike zone).
const ZX = 480, ZY = 470, ZW = 110, ZH = 130;   // zone centre and half-size in pixels
const RELY = 245;                                // height of the pitcher's hand
// The field view (looking down from above).
const HX = 480, HY = 640, RF = 410, BASE = 95;  // home plate, fence distance, base spacing

// Fielders, as pixel offsets from home plate (x right, y up).
const FIELDERS = [
  { n: "P", x: 0, y: 100 }, { n: "1B", x: 118, y: 96 }, { n: "2B", x: 52, y: 188 },
  { n: "SS", x: -52, y: 188 }, { n: "3B", x: -118, y: 96 },
  { n: "LF", x: -215, y: 300 }, { n: "CF", x: 0, y: 350 }, { n: "RF", x: 215, y: 300 },
  { n: "C", x: 0, y: -16 },
];

let scene = "title";               // "title", "game" or "final"
let G = null;                      // the current game (see newGame)
const T = { step: 0, sel: 0, my: 0, cpu: 1, inn: 0, msg: "" };   // title-screen choices
const bat = { u: 0, v: 0 };        // where your bat is, in zone units (1 = edge of the zone)

function newGame(myIdx, cpuIdx, innings) {
  G = {
    me: TEAMS[myIdx], cpu: TEAMS[cpuIdx], innings: innings,
    inning: 1, half: "top",                 // "top" = you bat, "bottom" = the computer bats
    outs: 0, balls: 0, strikes: 0,
    bases: [false, false, false],           // runners on 1st, 2nd, 3rd
    runs: { me: [], cpu: [] },              // runs per inning
    hits: { me: 0, cpu: 0 }, homers: 0, strikeouts: 0, pitchKs: 0,
    phase: "banner", pt: 0,                 // what's happening now, and for how long
    bannerText: "", bannerSub: "",
    pitch: null, swing: null, flight: null,
    callText: "", callColor: "#fff", resultText: "",
    skipBottom: false, lastType: "", cpuOutcome: null, contactDone: false,
    winner: "",
  };
  scene = "game";
  startHalf();
}
function battingSide() { return G.half === "top" ? "me" : "cpu"; }
function total(side) { return G.runs[side].reduce((a, b) => a + (b || 0), 0); }
function setPhase(p) {
  G.phase = p; G.pt = 0;
  if (p === "ready" || p === "pready") G.swing = null;     // a fresh at-bat pose
}

function startHalf() {
  G.outs = 0; G.balls = 0; G.strikes = 0; G.bases = [false, false, false];
  G.runs[battingSide()][G.inning - 1] = 0;
  G.bannerText = (G.half === "top" ? "Top" : "Bottom") + " of inning " + G.inning +
    (G.inning > G.innings ? " (extra innings!)" : "");
  G.bannerSub = battingSide() === "me" ? "You're batting!" : "The computer is batting";
  setPhase("banner");
}

function endHalf() {
  if (G.half === "top") {
    // The computer bats second, so if it is already ahead in the last inning, the game is over.
    if (G.inning >= G.innings && total("cpu") > total("me")) { G.skipBottom = true; return gameOver(); }
    G.half = "bottom";
  } else {
    if (G.inning >= G.innings && total("me") !== total("cpu")) return gameOver();
    G.inning++;
    G.half = "top";
  }
  startHalf();
}

function gameOver() {
  G.winner = total("me") > total("cpu") ? "me" : "cpu";
  scene = "final";
  if (G.winner === "me") sfx("cheer");
}

// ---------- 5. PITCHING (the computer throws) -------------------------------
// A pitch aims at a spot (tx, ty) measured in zone units: the strike zone is
// the square from -1 to +1 each way. Outside that square is a ball.
function makePitch(stars) {
  const r = Math.random();
  const curveChance = 0.15 + 0.05 * stars, changeChance = 0.15 + 0.03 * stars;
  let type = "Fastball";
  if (r < curveChance) type = "Curveball";
  else if (r < curveChance + changeChance) type = "Changeup";
  const strike = Math.random() < 0.55 + 0.02 * stars;
  let tx, ty;
  if (strike) { tx = rnd(-0.85, 0.85); ty = rnd(-0.85, 0.85); }
  else {
    const a = rnd(0, Math.PI * 2), rad = rnd(1.15, 1.6);
    tx = Math.cos(a) * rad; ty = Math.sin(a) * rad;
  }
  const base = PITCH_SPEED - 0.04 * stars;     // better pitchers throw faster
  let dur = base, bend = 0, drop = 0;
  if (type === "Curveball") { dur = base * 1.2; bend = (Math.random() < 0.5 ? -1 : 1) * (0.5 + 0.1 * stars); drop = 0.5; }
  if (type === "Changeup") dur = base * 1.45;  // slow! swing late
  return { type: type, tx: tx, ty: ty, dur: dur, bend: bend, drop: drop,
           inZone: Math.abs(tx) <= 1 && Math.abs(ty) <= 1 };
}

// Where the ball is on screen, k = 0 (just thrown) to 1 (at the plate).
function pitchScreenPos(p, k) {
  const tx = ZX + p.tx * ZW, ty = ZY + p.ty * ZH;
  return {
    x: lerp(480, tx, k) + p.bend * ZW * Math.sin(Math.PI * k) * 0.7,
    y: lerp(RELY, ty, k) - p.drop * ZH * Math.sin(Math.PI * k) * 0.6,
    r: 4 + 13 * Math.pow(k, 1.7),
  };
}

// ---------- 6. BATTING (did the swing hit?) ---------------------------------
// e = how many seconds the bat crossed the plate after the ball got there
//     (negative = too EARLY, positive = too LATE). 0 is perfect.
// The bat also has to be close to where the ball crosses (location).
function judgeSwing(pitch, sw, e) {
  const ae = Math.abs(e);
  if (ae > TIMING_WINDOW) return { kind: "miss" };
  const R = BASE_BAT_RADIUS + 0.04 * G.me.contact;
  const d = Math.hypot(sw.u - pitch.tx, sw.v - pitch.ty);
  if (d > R) return { kind: "miss" };

  const tq = 1 - ae / TIMING_WINDOW;      // timing quality, 1 = perfect
  const lq = 1 - d / R;                   // location quality, 1 = perfect
  const q = tq * 0.6 + lq * 0.4;          // overall contact quality 0..1
  const spray = clamp(e / FAIR_WINDOW, -1.5, 1.5);   // early = pulled left, late = pushed right
  const angle = spray * 0.7;              // radians away from straight-ahead
  // Bat BELOW the ball = fly ball. Bat ABOVE the ball = ground ball.
  const L = clamp((sw.v - pitch.ty) / 0.55, -1.2, 1.2);

  if (Math.abs(spray) > 1 || (q < 0.3 && Math.random() < 0.5)) {
    return { kind: "foul", angle: angle, dist: rnd(0.25, 0.6), shape: L > 0.3 ? "fly" : "line",
             note: e < 0 ? "a bit early" : "a bit late" };
  }

  const power = G.me.power / 5;
  let result, shape, dist;
  if (L > 1.0) {                          // swung way under it
    result = "popout"; shape = "pop"; dist = 0.2;
  } else if (L > 0.5) {                   // fly ball
    shape = "fly";
    const hr = clamp((q - 0.45) * 1.4 * (0.4 + 0.8 * power), 0, 0.95);
    const r = Math.random();
    if (r < hr) { result = "homer"; dist = 1.12; }
    else if (r < hr + 0.25 * q) { result = "double"; dist = 0.8; }
    else { result = "flyout"; dist = 0.5 + 0.4 * q; }
  } else if (L < -0.45) {                 // ground ball
    shape = "ground";
    if (Math.random() < 0.10 + 0.45 * q) { result = "single"; dist = 0.45; }
    else { result = "groundout"; dist = 0.3; }
  } else {                                // line drive
    shape = "line";
    if (Math.random() < 0.28 + 0.62 * q) {
      const r2 = Math.random();
      if (q > 0.8 && r2 < power * 0.5) { result = "homer"; dist = 1.1; }
      else if (r2 > 0.97) { result = "triple"; dist = 0.95; }
      else if (r2 < 0.08 + 0.35 * q * power) { result = "double"; dist = 0.8; }
      else { result = "single"; dist = 0.5; }
    } else { result = "lineout"; dist = 0.5; }
  }
  if (result === "homer") shape = "hr";
  return { kind: "fair", result: result, shape: shape, angle: angle, dist: dist + rnd(-0.04, 0.04), deep: dist > 0.62 };
}

function isOutResult(r) { return r === "groundout" || r === "flyout" || r === "popout" || r === "lineout"; }

function nearestFielder(x, y, shape) {
  let best = null, bd = 1e9;
  for (const f of FIELDERS) {
    if (f.n === "C") continue;
    if (shape === "ground" && f.y > 200) continue;     // only the infield fields grounders
    const d = Math.hypot(HX + f.x - x, HY - f.y - y);
    if (d < bd) { bd = d; best = f; }
  }
  return { x: HX + best.x, y: HY - best.y };
}

// Start the animation of the ball flying off the bat (field view).
function startFlight(j) {
  let tx = HX + Math.sin(j.angle) * j.dist * RF;
  let ty = HY - Math.cos(j.angle) * j.dist * RF;
  if (j.kind === "fair" && isOutResult(j.result)) {
    const f = nearestFielder(tx, ty, j.shape);
    tx = f.x; ty = f.y;
  }
  const durs = { ground: 0.9, line: 1.1, fly: 1.8, pop: 1.5, hr: 2.0 };
  const heights = { ground: 6, line: 45, fly: 150, pop: 120, hr: 190 };
  G.flight = { j: j, tx: tx, ty: ty, dur: durs[j.shape] || 1.2, hmax: heights[j.shape] || 40, shape: j.shape };
  sfx("crack");
  setPhase("flight");
}

// ---------- 7. RULES (what each play does) ----------------------------------
// Move every runner using advFn(baseNumber) = how many bases that runner moves.
// Runners go from the front (3rd base) to the back so nobody bumps into anybody.
// Returns how many runners scored.
function moveRunners(advFn) {
  const nb = [false, false, false];
  let scored = 0;
  for (let i = 2; i >= 0; i--) {
    if (!G.bases[i]) continue;
    let to = i + advFn(i);
    if (to >= 3) { scored++; continue; }
    if (nb[to]) to = i;        // someone is already there: stay put
    nb[to] = true;
  }
  G.bases = nb;
  return scored;
}

// Apply one finished plate appearance (for either team). Returns {text, runs}.
function applyPlay(kind, opts) {
  opts = opts || {};
  const side = battingSide();
  let runs = 0, text = "";
  const b = G.bases;
  if (kind === "single" || kind === "double" || kind === "triple" || kind === "homer") G.hits[side]++;

  if (kind === "strikeout") {
    G.outs++; text = "Strikeout!";
    if (side === "me") G.strikeouts++; else G.pitchKs++;
  } else if (kind === "walk") {
    text = side === "me" ? "Walk! Take your base." : "Ball four. That's a walk.";
    // Only runners who are forced to move go forward.
    if (!b[0]) b[0] = true;
    else if (!b[1]) b[1] = true;
    else if (!b[2]) b[2] = true;
    else runs = 1;
  } else if (kind === "single") {
    text = "Single!";
    runs = moveRunners(i => (i === 1 ? 2 : 1));
    G.bases[0] = true;
  } else if (kind === "double") {
    text = "Double!";
    runs = moveRunners(() => 2);
    G.bases[1] = true;
  } else if (kind === "triple") {
    text = "Triple!";
    runs = moveRunners(() => 3);
    G.bases[2] = true;
  } else if (kind === "homer") {
    text = "HOME RUN!";
    runs = 1 + b.filter(Boolean).length;
    G.bases = [false, false, false];
    if (side === "me") G.homers++;
  } else if (kind === "groundout") {
    if (G.outs < 2 && b[0] && Math.random() < 0.4) {
      G.outs += 2; text = "Ground ball... double play!";
      G.bases[0] = false;
      if (G.outs < 3) runs = moveRunners(() => 1);
    } else {
      G.outs++; text = "Ground out.";
      if (G.outs < 3) runs = moveRunners(i => (i === 2 ? (Math.random() < 0.6 ? 1 : 0) : 1));
    }
  } else {                                           // flyout, popout, lineout
    G.outs++;
    text = kind === "popout" ? "Pop out." : kind === "lineout" ? "Line out." : "Fly out.";
    if (kind === "flyout" && G.outs < 3 && b[2] && opts.deep) {
      b[2] = false; runs = 1; text = "Sacrifice fly! The runner tags up.";
    }
  }
  G.runs[side][G.inning - 1] += runs;
  if (runs > 0 && kind !== "homer") text += " " + runs + (runs > 1 ? " runs score!" : " run scores!");
  if (kind === "homer" && runs > 1) text += " " + runs + " runs score!";
  if (G.outs >= 3) text += " Three outs!";
  return { text: text, runs: runs };
}

// ---------- 8. PITCHING (YOU throw, the computer batter decides) ------------
// You aim a ring on the strike zone (it wobbles a little, less for good-pitching
// teams), pick a pitch with 1 / 2 / 3, and press Space to throw.
const PITCH_TYPES = ["Fastball", "Curveball", "Changeup"];
const aim = { u: 0, v: 0 };      // where you are aiming, in zone units
let pitchSel = 0;                // which pitch is picked (0, 1 or 2)

// The wobble that makes aiming a bit tricky.
function aimWobble(t) {
  const amp = 0.10 + 0.04 * (5 - G.me.pitching);
  return { u: Math.sin(t * 1.7) * amp, v: Math.cos(t * 2.3) * amp };
}

function throwPitch() {
  const type = PITCH_TYPES[pitchSel], st = G.me.pitching;
  const w = aimWobble(G.pt);
  // Your throw isn't perfect: it lands a little away from where you aimed.
  const err = (0.06 + 0.04 * (5 - st) + (type === "Curveball" ? 0.07 : type === "Changeup" ? 0.03 : 0)) * Math.sqrt(Math.random());
  const a = rnd(0, Math.PI * 2);
  const tx = aim.u + w.u + Math.cos(a) * err, ty = aim.v + w.v + Math.sin(a) * err;
  const base = PITCH_SPEED - 0.04 * st;
  let dur = base, bend = 0, drop = 0;
  if (type === "Curveball") { dur = base * 1.2; bend = (Math.random() < 0.5 ? -1 : 1) * (0.5 + 0.1 * st); drop = 0.5; }
  if (type === "Changeup") dur = base * 1.45;
  G.pitch = { type: type, tx: tx, ty: ty, dur: dur, bend: bend, drop: drop,
              inZone: Math.abs(tx) <= 1 && Math.abs(ty) <= 1 };
  G.cpuOutcome = batterDecision(G.pitch);
  G.lastType = type;
  G.swing = null; G.contactDone = false;
  setPhase("pwind");
}

// Build a "what the ball did" record for a ball hit into play.
function makeHit(result, q) {
  const shapes = { single: Math.random() < 0.5 ? "ground" : "line", double: "line", triple: "line", homer: "hr",
                   groundout: "ground", flyout: "fly", lineout: "line", popout: "pop" };
  const dists = { single: 0.45, double: 0.8, triple: 0.95, homer: 1.12, groundout: 0.3,
                  flyout: 0.5 + 0.4 * q, lineout: 0.5, popout: 0.2 };
  const dist = dists[result] + rnd(-0.04, 0.04);
  return { kind: "fair", result: result, shape: shapes[result], angle: rnd(-0.6, 0.6), dist: dist, deep: dist > 0.62 };
}

// The computer batter looks at your pitch and decides: take it, swing and miss,
// foul it off, or hit it. Good pitches (corners, mixed-up types) fool it more.
function batterDecision(p) {
  const c = G.cpu, mine = G.me.pitching;
  const dc = Math.hypot(p.tx, p.ty);                 // distance from the middle of the zone
  const edge = Math.max(Math.abs(p.tx), Math.abs(p.ty));
  const swingChance = p.inZone ? 0.85 : (edge < 1.3 ? 0.38 : 0.12);
  if (Math.random() > swingChance) return { kind: "take" };

  let cp = 0.66 + 0.07 * (c.contact - 3) - 0.22 * Math.max(0, dc - 0.55) - 0.05 * (mine - 3);
  if (!p.inZone) cp -= 0.18;
  if (p.type === "Curveball") cp -= 0.07;
  if (p.type === "Changeup") cp -= 0.05;
  if (G.lastType && G.lastType !== p.type) cp -= 0.08;       // fooled by a change of pitch!
  cp = clamp(cp, 0.06, 0.85);
  if (Math.random() > cp) return { kind: "miss" };

  const q = clamp(clamp(1 - dc / 1.5, 0, 1) * 0.45 + Math.random() * 0.55 + 0.04 * (c.power - 3), 0, 1);
  if (Math.random() < 0.25) {
    const side = Math.random() < 0.5 ? -1 : 1;
    return { kind: "foul", j: { kind: "foul", angle: side * rnd(0.85, 1.2), dist: rnd(0.25, 0.6),
             shape: Math.random() < 0.5 ? "fly" : "line", note: "" } };
  }
  const power = c.power / 5;
  let result;
  if (Math.random() < clamp(0.28 + 0.50 * q + 0.03 * (c.contact - 3), 0.1, 0.8)) {
    const r = Math.random();
    const hr = clamp((q - 0.5) * (0.3 + 0.9 * power), 0, 0.6);
    if (r < hr) result = "homer";
    else if (r < hr + 0.03) result = "triple";
    else if (r < hr + 0.03 + 0.2 + 0.1 * power) result = "double";
    else result = "single";
  } else {
    const r = Math.random();
    result = r < 0.45 ? "groundout" : r < 0.83 ? "flyout" : r < 0.95 ? "lineout" : "popout";
  }
  return { kind: "play", j: makeHit(result, q) };
}

function walkOffNow() {
  return G.half === "bottom" && G.inning >= G.innings && total("cpu") > total("me");
}

// ---------- 9. UPDATING THE GAME --------------------------------------------
const keys = {};
let pressed = {};
const mouse = { x: 0, y: 0 };

function wasPressed(k) { return !!pressed[k]; }
function swingPressed() { return pressed[" "] || pressed["Enter"]; }

function updateGame(dt) {
  G.pt += dt;
  const side = battingSide();

  // Move the bat (when you bat) or your aim ring (when you pitch) with the arrow keys.
  // The mouse moves it too.
  const mover = side === "me" ? bat : aim;
  if (keys["ArrowLeft"]) mover.u -= BAT_KEY_SPEED * dt;
  if (keys["ArrowRight"]) mover.u += BAT_KEY_SPEED * dt;
  if (keys["ArrowUp"]) mover.v -= BAT_KEY_SPEED * dt;
  if (keys["ArrowDown"]) mover.v += BAT_KEY_SPEED * dt;
  mover.u = clamp(mover.u, -1.7, 1.7);
  mover.v = clamp(mover.v, -1.7, 1.7);
  if (side === "cpu") {                            // pick a pitch with 1, 2, 3
    if (wasPressed("1")) pitchSel = 0;
    if (wasPressed("2")) pitchSel = 1;
    if (wasPressed("3")) pitchSel = 2;
  }

  switch (G.phase) {
    case "banner":
      if (G.pt > 1.7 || (G.pt > 0.3 && swingPressed())) {
        setPhase(side === "me" ? "ready" : "pready");
      }
      break;

    case "ready":                       // "Batter up!" a short breather
      if (G.pt > 0.9 || (G.pt > 0.2 && swingPressed())) setPhase("windup");
      break;

    case "windup":                      // the pitcher winds up. Don't swing yet!
      if (G.pt >= 0.9) {
        G.pitch = makePitch(G.cpu.pitching);
        G.swing = null;
        setPhase("pitch");
      }
      break;

    case "pitch": {
      const p = G.pitch;
      // Press Space (or click) to swing.
      if (!G.swing && swingPressed()) {
        G.swing = { at: G.pt, u: bat.u, v: bat.v, done: false };
        sfx("whiff");
      }
      // The bat reaches the plate SWING_DELAY seconds after you press.
      if (G.swing && !G.swing.done && G.pt >= G.swing.at + SWING_DELAY) {
        G.swing.done = true;
        const e = (G.swing.at + SWING_DELAY) - p.dur;
        const j = judgeSwing(p, G.swing, e);
        if (j.kind === "foul") { G.swing.foul = true; startFlight(j); break; }
        if (j.kind === "fair") { startFlight(j); break; }
        G.swing.miss = true;
      }
      // The ball reaches the catcher.
      if (G.pt >= p.dur + 0.15) {
        if (G.swing) callStrike("Swing and a miss!");
        else if (p.inZone) callStrike("Strike! (looking)");
        else callBall();
      }
      break;
    }

    case "flight": {
      const f = G.flight;
      if (G.pt >= f.dur) {
        if (f.j.kind === "foul") {
          if (G.strikes < 2) G.strikes++;
          G.callText = f.j.note ? "Foul ball (" + f.j.note + ")" : "Foul ball";
          G.callColor = "#ffd166";
          setPhase("called");
        } else {
          finishPlay(f.j.result, { deep: f.j.deep });
        }
      }
      break;
    }

    case "called":                      // ball / strike announcement
      if (G.pt > 1.0 || (G.pt > 0.3 && swingPressed())) setPhase(nextPitchPhase());
      break;

    case "pready":                      // YOU pitch: aim, pick a pitch, press Space
      if (G.pt > 0.5 && swingPressed()) throwPitch();
      break;

    case "pwind":                       // your pitcher winds up
      if (G.pt >= 0.45) {
        setPhase("pthrow");
        if (G.cpuOutcome.kind !== "take") G.swing = { at: G.pitch.dur - SWING_DELAY, u: G.pitch.tx, v: G.pitch.ty };
      }
      break;

    case "pthrow": {                    // the ball is on its way
      const p = G.pitch, o = G.cpuOutcome;
      if (!G.contactDone && G.pt >= p.dur && (o.kind === "play" || o.kind === "foul")) {
        G.contactDone = true;
        startFlight(o.j);
        break;
      }
      if (G.pt >= p.dur + 0.15) {
        if (o.kind === "miss") callStrike("Swing and a miss!");
        else if (p.inZone) callStrike("Strike!");
        else callBall();
      }
      break;
    }

    case "result":                      // what just happened
      if (G.pt > 1.9 || (G.pt > 0.6 && swingPressed())) {
        if (walkOffNow()) gameOver();
        else if (G.outs >= 3) endHalf();
        else setPhase(nextPitchPhase());
      }
      break;

  }
}

// After a pitch is over: you get ready to swing, or ready to pitch.
function nextPitchPhase() { return battingSide() === "me" ? "ready" : "pready"; }

function callStrike(why) {
  G.strikes++;
  sfx("strike");
  if (G.swing) sfx("whiff");
  if (G.strikes >= 3) {
    const swung = why.startsWith("Swing");
    finishPlay("strikeout", {});
    G.resultText = battingSide() === "me"
      ? (swung ? "Strike three! You swung and missed." : "Strike three! Called out.")
      : "Strike three! You struck the batter out.";
    if (G.outs >= 3) G.resultText += " Three outs!";
    return;
  }
  G.callText = why + " Strike " + G.strikes;
  G.callColor = "#ff8a80";
  setPhase("called");
}
function callBall() {
  G.balls++;
  sfx("ball");
  if (G.balls >= 4) { finishPlay("walk", {}); return; }
  G.callText = "Ball " + G.balls;
  G.callColor = "#9ad1ff";
  setPhase("called");
}

// A plate appearance of yours is over.
function finishPlay(kind, opts) {
  const res = applyPlay(kind, opts);
  G.balls = 0; G.strikes = 0;
  G.resultText = res.text;
  G.resultKind = kind;
  if (kind === "homer") sfx("cheer"); else if (isOutResult(kind) || kind === "strikeout") sfx("out");
  setPhase("result");
}

// ---------- 10. DRAWING -----------------------------------------------------
const CROWD = ["#e84a5f", "#ffd166", "#6ec1ff", "#f4f4f4", "#9d7bff", "#7bd88f"];

function drawScoreboard() {
  ctx.fillStyle = "#10162f";
  ctx.fillRect(0, 0, W, 100);
  const cols = Math.max(G.innings, G.inning);
  const colW = Math.min(40, 400 / cols), x0 = 250;
  for (let i = 0; i < cols; i++) {
    const cx = x0 + i * colW + colW / 2;
    if (i === G.inning - 1 && scene === "game") {
      ctx.fillStyle = "rgba(255,209,102,0.22)";
      ctx.fillRect(x0 + i * colW, 8, colW, 84);
    }
    txt(String(i + 1), cx, 24, 16, "#9fb0ff", "center");
  }
  const rx = x0 + cols * colW + 30;
  txt("R", rx, 24, 16, "#9fb0ff", "center");
  txt("H", rx + 50, 24, 16, "#9fb0ff", "center");
  [["me", G.me, 56], ["cpu", G.cpu, 82]].forEach(([side, team, y]) => {
    ctx.fillStyle = team.color; ctx.beginPath(); ctx.arc(30, y, 10, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = team.trim; ctx.lineWidth = 2; ctx.stroke();
    txt(team.short + (side === "me" ? " (YOU)" : ""), 50, y, 18, "#fff", "left");
    for (let i = 0; i < cols; i++) {
      const v = G.runs[side][i];
      let s = v === undefined ? "" : String(v);
      if (side === "cpu" && G.skipBottom && i === G.inning - 1 && v === undefined) s = "X";
      txt(s, x0 + i * colW + colW / 2, y, 18, "#fff", "center");
    }
    txt(String(total(side)), rx, y, 20, "#ffd166", "center");
    txt(String(G.hits[side]), rx + 50, y, 18, "#fff", "center");
  });
}

function drawBaseDiamond(cx, cy, s) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(Math.PI / 4);
  ctx.fillStyle = "rgba(255,255,255,0.12)";
  ctx.fillRect(-s, -s, 2 * s, 2 * s);
  ctx.restore();
  const spots = [[cx + s * 1.4, cy], [cx, cy - s * 1.4], [cx - s * 1.4, cy]];
  const col = G.half === "top" ? G.me.color : G.cpu.color;
  spots.forEach((p, i) => {
    ctx.save();
    ctx.translate(p[0], p[1]);
    ctx.rotate(Math.PI / 4);
    ctx.fillStyle = G.bases[i] ? col : "#e8e8e8";
    ctx.strokeStyle = G.bases[i] ? "#fff" : "#888";
    ctx.lineWidth = 2;
    ctx.fillRect(-9, -9, 18, 18); ctx.strokeRect(-9, -9, 18, 18);
    ctx.restore();
  });
}

// The little panel in the corner: balls, strikes, outs and the runners.
function drawCountPanel() {
  roundRect(14, 540, 230, 166, 12, "rgba(10,20,40,0.78)", "rgba(255,255,255,0.3)", 2);
  const rows = [["B", G.balls, 4, "#7bd88f"], ["S", G.strikes, 3, "#ffd166"], ["OUT", G.outs, 3, "#ff6b6b"]];
  rows.forEach((r, i) => {
    const y = 570 + i * 38;
    txt(r[0], 28, y, 20, "#fff", "left");
    for (let k = 0; k < r[2] - 1; k++) {
      ctx.beginPath(); ctx.arc(88 + k * 26, y, 9, 0, Math.PI * 2);
      ctx.fillStyle = k < r[1] ? r[3] : "rgba(255,255,255,0.15)"; ctx.fill();
    }
  });
  drawBaseDiamond(180, 640, 22);
}

function drawBanner(big, small, color, y) {
  y = y || 330;
  ctx.fillStyle = "rgba(0,0,0,0.45)";
  ctx.fillRect(0, y - 52, W, small ? 112 : 84);
  otxt(big, W / 2, y, 52, color || "#fff");
  if (small) otxt(small, W / 2, y + 48, 26, "#ffe9a8");
}

function drawField() {
  // grass, with a lighter wedge for fair territory
  ctx.fillStyle = "#277a31"; ctx.fillRect(0, 100, W, H - 100);
  ctx.fillStyle = "#3a3f5c";
  ctx.beginPath(); ctx.arc(HX, HY, RF + 44, -Math.PI * 0.8, -Math.PI * 0.2);
  ctx.arc(HX, HY, RF, -Math.PI * 0.2, -Math.PI * 0.8, true); ctx.closePath(); ctx.fill();
  for (let i = 0; i < 90; i++) {                 // crowd specks in the stands
    const a = -Math.PI * 0.78 + (i * 0.0239) % (Math.PI * 0.56);
    const rr = RF + 8 + (i * 13) % 32;
    ctx.fillStyle = CROWD[i % CROWD.length];
    ctx.fillRect(HX + Math.cos(a) * rr, HY + Math.sin(a) * rr, 6, 6);
  }
  ctx.fillStyle = "#35a345";
  ctx.beginPath(); ctx.moveTo(HX, HY); ctx.arc(HX, HY, RF, -Math.PI * 0.75, -Math.PI * 0.25); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = "#1d3b6b"; ctx.lineWidth = 8;                      // the fence
  ctx.beginPath(); ctx.arc(HX, HY, RF, -Math.PI * 0.75, -Math.PI * 0.25); ctx.stroke();
  // infield: dirt, then grass inside it
  ctx.fillStyle = "#b9824f"; ctx.beginPath();
  ctx.moveTo(HX, HY + 22); ctx.lineTo(HX + BASE + 28, HY - BASE);
  ctx.lineTo(HX, HY - 2 * BASE - 28); ctx.lineTo(HX - BASE - 28, HY - BASE); ctx.closePath(); ctx.fill();
  ctx.fillStyle = "#3aa84a"; ctx.beginPath();
  ctx.moveTo(HX, HY - 20); ctx.lineTo(HX + BASE - 24, HY - BASE);
  ctx.lineTo(HX, HY - 2 * BASE + 24); ctx.lineTo(HX - BASE + 24, HY - BASE); ctx.closePath(); ctx.fill();
  ctx.fillStyle = "#b9824f"; ctx.beginPath(); ctx.arc(HX, HY - 100, 15, 0, Math.PI * 2); ctx.fill();
  // foul lines
  ctx.strokeStyle = "#fff"; ctx.lineWidth = 3; ctx.beginPath();
  ctx.moveTo(HX, HY); ctx.lineTo(HX + RF * Math.SQRT1_2, HY - RF * Math.SQRT1_2);
  ctx.moveTo(HX, HY); ctx.lineTo(HX - RF * Math.SQRT1_2, HY - RF * Math.SQRT1_2); ctx.stroke();
  // bases
  [[HX + BASE, HY - BASE], [HX, HY - 2 * BASE], [HX - BASE, HY - BASE]].forEach(p => {
    ctx.save(); ctx.translate(p[0], p[1]); ctx.rotate(Math.PI / 4);
    ctx.fillStyle = "#fff"; ctx.fillRect(-9, -9, 18, 18); ctx.restore();
  });
  ctx.fillStyle = "#fff"; ctx.fillRect(HX - 8, HY - 8, 16, 16);
}

function drawPerson(x, y, color, trim, scale) {
  const s = scale || 1;
  ctx.fillStyle = color; ctx.fillRect(x - 6 * s, y - 2 * s, 12 * s, 14 * s);
  ctx.fillStyle = "#f1c9a0"; ctx.beginPath(); ctx.arc(x, y - 8 * s, 6 * s, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = color; ctx.beginPath(); ctx.arc(x, y - 10 * s, 6.5 * s, Math.PI, Math.PI * 2); ctx.fill();
  ctx.fillStyle = trim; ctx.fillRect(x - 6 * s, y - 10 * s, 13 * s, 2 * s);
}

// Field view: fielders, runners and (when there is one) the ball.
function drawFieldView() {
  drawField();
  const fielding = battingSide() === "me" ? G.cpu : G.me;
  const batting = battingSide() === "me" ? G.me : G.cpu;
  FIELDERS.forEach(f => drawPerson(HX + f.x, HY - f.y, fielding.color, fielding.trim, 1.1));
  const spots = [[HX + BASE, HY - BASE], [HX, HY - 2 * BASE], [HX - BASE, HY - BASE]];
  G.bases.forEach((on, i) => { if (on) drawPerson(spots[i][0], spots[i][1] - 4, batting.color, batting.trim, 1.3); });
  if (G.phase === "flight") drawFlight();
}

function drawFlight() {
  const f = G.flight, t = clamp(G.pt / f.dur, 0, 1);
  const x = lerp(HX, f.tx, t), y = lerp(HY, f.ty, t);
  let h;
  if (f.shape === "ground") h = Math.abs(Math.sin(t * Math.PI * 4)) * 8 * (1 - t);
  else h = Math.sin(t * Math.PI) * f.hmax;
  ctx.fillStyle = "rgba(0,0,0,0.3)";
  ctx.beginPath(); ctx.ellipse(x, y, 8, 4, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.arc(x, y - h, 7, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = "#d33"; ctx.lineWidth = 1.5; ctx.stroke();
  if (f.shape === "hr" && t > 0.9) otxt("HOME RUN!", W / 2, 300, 64, "#ffd166");
}

// The batter's-eye view: pitcher, strike zone, your bat.
function drawPitchView() {
  let g = ctx.createLinearGradient(0, 100, 0, 300);
  g.addColorStop(0, "#7fc4ff"); g.addColorStop(1, "#cfeaff");
  ctx.fillStyle = g; ctx.fillRect(0, 100, W, 130);
  ctx.fillStyle = "#3a3f5c"; ctx.fillRect(0, 130, W, 96);              // stands
  for (let i = 0; i < 140; i++) {
    ctx.fillStyle = CROWD[i % CROWD.length];
    ctx.fillRect((i * 83) % W, 138 + (i * 47) % 78, 8, 8);
  }
  ctx.fillStyle = G.cpu.color; ctx.fillRect(0, 226, W, 22);            // outfield wall
  ctx.fillStyle = G.cpu.trim; ctx.fillRect(0, 226, W, 4);
  ctx.fillStyle = "#2f8f3a"; ctx.fillRect(0, 248, W, H - 248);          // grass
  for (let i = 0; i < 8; i++) if (i % 2) { ctx.fillStyle = "rgba(255,255,255,0.05)"; ctx.fillRect(0, 248 + i * 60, W, 60); }
  ctx.fillStyle = "#b9824f"; ctx.beginPath(); ctx.ellipse(480, 650, 270, 110, 0, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(480, 268, 40, 12, 0, 0, Math.PI * 2); ctx.fill();   // mound
  ctx.fillStyle = "#fff";                                                // home plate
  ctx.beginPath(); ctx.moveTo(450, 640); ctx.lineTo(510, 640); ctx.lineTo(510, 660); ctx.lineTo(480, 676); ctx.lineTo(450, 660); ctx.closePath(); ctx.fill();

  drawPitcher();

  // the strike zone
  let zc = "rgba(255,255,255,0.8)";
  if (G.phase === "called" && G.pitch) zc = G.pitch.inZone ? "#7bd88f" : "#ff8a80";
  ctx.fillStyle = "rgba(255,255,255,0.08)"; ctx.fillRect(ZX - ZW, ZY - ZH, 2 * ZW, 2 * ZH);
  ctx.strokeStyle = zc; ctx.lineWidth = 3; ctx.strokeRect(ZX - ZW, ZY - ZH, 2 * ZW, 2 * ZH);
  ctx.strokeStyle = "rgba(255,255,255,0.25)"; ctx.lineWidth = 1; ctx.beginPath();
  for (let i = 1; i < 3; i++) {
    ctx.moveTo(ZX - ZW + i * ZW * 2 / 3, ZY - ZH); ctx.lineTo(ZX - ZW + i * ZW * 2 / 3, ZY + ZH);
    ctx.moveTo(ZX - ZW, ZY - ZH + i * ZH * 2 / 3); ctx.lineTo(ZX + ZW, ZY - ZH + i * ZH * 2 / 3);
  }
  ctx.stroke();

  drawBatter();
  if (G.phase === "pready") drawAim();

  // the ball
  const p = G.pitch;
  if (p && (G.phase === "pitch" || G.phase === "pthrow")) {
    const k = clamp(G.pt / p.dur, 0, 1), b = pitchScreenPos(p, k);
    ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = "#d33"; ctx.lineWidth = 1.5; ctx.stroke();
    if (G.pt > 0.1) txt(p.type, 760, 360, 26, "#fff", "center");
  }
  if (p && G.phase === "called") {                       // the catcher's mitt shows where it crossed
    const mx = ZX + p.tx * ZW, my = ZY + p.ty * ZH;
    ctx.fillStyle = "#8a5a2b"; ctx.beginPath(); ctx.arc(mx, my, 22, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.arc(mx, my, 9, 0, Math.PI * 2); ctx.fill();
    txt(p.inZone ? "In the zone" : "Outside the zone", 760, 360, 24, p.inZone ? "#7bd88f" : "#ff8a80", "center");
  }
}

function drawPitcher() {
  const c = battingSide() === "me" ? G.cpu : G.me, x = 480, y = 246;   // the team that is fielding
  let arm = 0;                                            // 0 = hands together, 1 = full wind-up
  if (G.phase === "windup") arm = Math.sin(clamp(G.pt / 0.9, 0, 1) * Math.PI);
  if (G.phase === "pwind") arm = Math.sin(clamp(G.pt / 0.45, 0, 1) * Math.PI);
  ctx.fillStyle = c.color; ctx.fillRect(x - 8, y - 6, 16, 24);
  ctx.fillStyle = "#20262e"; ctx.fillRect(x - 8, y + 18, 6, 14); ctx.fillRect(x + 2, y + 18, 6, 14);
  ctx.fillStyle = "#f1c9a0"; ctx.beginPath(); ctx.arc(x, y - 14, 8, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = c.color; ctx.beginPath(); ctx.arc(x, y - 17, 8.5, Math.PI, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = "#f1c9a0"; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.moveTo(x - 8, y - 2); ctx.lineTo(x - 14 - 6 * arm, y + 10 - 36 * arm);
  ctx.moveTo(x + 8, y - 2); ctx.lineTo(x + 14 + 6 * arm, y + 10 - 36 * arm); ctx.stroke();
}

// Your aiming ring when you pitch. It wobbles; time your throw!
function drawAim() {
  const w = aimWobble(G.pt);
  const x = ZX + (aim.u + w.u) * ZW, y = ZY + (aim.v + w.v) * ZH;
  ctx.strokeStyle = "#5de0ff"; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(x, y, 18, 0, Math.PI * 2); ctx.stroke();
  ctx.lineWidth = 2; ctx.beginPath();
  ctx.moveTo(x - 28, y); ctx.lineTo(x - 8, y); ctx.moveTo(x + 8, y); ctx.lineTo(x + 28, y);
  ctx.moveTo(x, y - 28); ctx.lineTo(x, y - 8); ctx.moveTo(x, y + 8); ctx.lineTo(x, y + 28); ctx.stroke();
}

function typeRect(i) { return { x: 720, y: 470 + i * 52, w: 220, h: 44 }; }
function drawPitchControls() {
  for (let i = 0; i < 3; i++) {
    const r = typeRect(i), sel = i === pitchSel;
    roundRect(r.x, r.y, r.w, r.h, 10, sel ? "#1d6b8f" : "rgba(10,20,40,0.75)", sel ? "#5de0ff" : "rgba(255,255,255,0.3)", sel ? 4 : 2);
    txt((i + 1) + "  " + PITCH_TYPES[i], r.x + 16, r.y + 22, 22, "#fff", "left");
  }
  if (G.phase === "pready") {
    txt("YOU'RE PITCHING", 830, 436, 20, "#ffd166", "center");
    txt("Aim the ring, pick a pitch, Space to throw", 480, 700, 18, "#fff", "center", "normal");
  }
}

function drawBatter() {
  const batTeam = battingSide() === "me" ? G.me : G.cpu;
  const col = batTeam.color, trim = batTeam.trim, x = 300, y = 470;
  ctx.fillStyle = "#20262e"; ctx.fillRect(x - 18, y + 62, 13, 70); ctx.fillRect(x + 4, y + 62, 13, 70);
  ctx.fillStyle = col; ctx.fillRect(x - 23, y, 46, 66);
  ctx.fillStyle = trim; ctx.fillRect(x - 23, y + 56, 46, 8);
  ctx.fillStyle = "#f1c9a0"; ctx.beginPath(); ctx.arc(x, y - 18, 16, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = col; ctx.beginPath(); ctx.arc(x, y - 22, 17, Math.PI, Math.PI * 2); ctx.fill();
  ctx.fillRect(x - 17, y - 24, 30, 4);
  // the bat: held up until you swing, then it sweeps to where you aimed
  const hx = x + 26, hy = y + 24;
  const mx = ZX + bat.u * ZW, my = ZY + bat.v * ZH;
  let ang = -1.3, len = 190;
  const sw = G.swing;
  const yours = battingSide() === "me";
  if (sw) {
    const prog = clamp((G.pt - sw.at) / SWING_DELAY, 0, 1);
    const sx = ZX + sw.u * ZW, sy = ZY + sw.v * ZH;
    const target = Math.atan2(sy - hy, sx - hx), dist = Math.hypot(sx - hx, sy - hy);
    ang = lerp(-1.3, target, prog); len = lerp(190, Math.max(190, dist), prog);
  }
  ctx.strokeStyle = "#d9a066"; ctx.lineWidth = 11; ctx.lineCap = "round";
  ctx.beginPath(); ctx.moveTo(hx, hy); ctx.lineTo(hx + Math.cos(ang) * len, hy + Math.sin(ang) * len); ctx.stroke();
  ctx.lineCap = "butt";
  // your aim: a ring showing how big your sweet spot is
  if (!sw && yours) {
    const R = (BASE_BAT_RADIUS + 0.04 * G.me.contact) * 120;
    ctx.strokeStyle = "#ffb347"; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(mx, my, R, 0, Math.PI * 2); ctx.stroke();
    ctx.lineWidth = 1.5; ctx.beginPath();
    ctx.moveTo(mx - 8, my); ctx.lineTo(mx + 8, my); ctx.moveTo(mx, my - 8); ctx.lineTo(mx, my + 8); ctx.stroke();
  }
}

function drawGame() {
  const pitchViewPhases = ["ready", "windup", "pitch", "called", "pready", "pwind", "pthrow"];
  if (pitchViewPhases.includes(G.phase) || G.phase === "banner") {
    drawPitchView();
  } else {
    drawFieldView();
  }
  drawScoreboard();
  drawCountPanel();

  switch (G.phase) {
    case "banner":
      drawBanner(G.bannerText, G.bannerSub, "#fff");
      break;
    case "ready":
      otxt("Batter up!", W / 2, 330, 40, "#fff");
      break;
    case "pwind":
    case "pthrow":
      drawPitchControls();
      break;
    case "called":
      otxt(G.callText, W / 2, 310, 40, G.callColor);
      break;
    case "result": {
      const good = ["single", "double", "triple", "homer", "walk"].includes(G.resultKind);
      drawBanner(G.resultText, "", good ? "#ffd166" : "#fff", 330);
      break;
    }
    case "pready":
      drawPitchControls();
      break;
  }
  if (muted) txt("sound off", W - 14, 114, 14, "#fff", "right");
}

// ---------- 11. SCREENS: title, final, input --------------------------------
function cardRect(i) {
  return { x: 55 + (i % 3) * 290, y: 150 + Math.floor(i / 3) * 255, w: 270, h: 235 };
}
function innRect(i) { return { x: 100 + i * 270, y: 280, w: 240, h: 150 }; }

function drawTitle() {
  ctx.fillStyle = "#12351f"; ctx.fillRect(0, 0, W, H);
  for (let i = 0; i < 12; i++) { ctx.fillStyle = i % 2 ? "rgba(255,255,255,0.03)" : "rgba(0,0,0,0.05)"; ctx.fillRect(0, i * 60, W, 60); }
  otxt("BIG SWING BASEBALL", W / 2, 56, 52, "#ffd166");
  const heads = ["Step 1: Pick YOUR team", "Step 2: Pick the COMPUTER's team", "Step 3: How many innings?"];
  txt(heads[T.step], W / 2, 106, 28, "#fff", "center");
  if (T.step < 2) {
    TEAMS.forEach((tm, i) => {
      const r = cardRect(i);
      const mine = T.step === 1 && i === T.my;
      const sel = i === T.sel;
      roundRect(r.x, r.y, r.w, r.h, 16, mine ? "#2a2a2a" : "#1d4d30", sel ? "#ffd166" : "#3b7a55", sel ? 5 : 2);
      ctx.fillStyle = tm.color; ctx.beginPath(); ctx.arc(r.x + 50, r.y + 50, 30, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = tm.trim; ctx.lineWidth = 4; ctx.stroke();
      txt(tm.name.split(" ").pop()[0], r.x + 50, r.y + 50, 34, tm.trim, "center");
      txt(tm.name, r.x + 94, r.y + 40, 17, "#fff", "left");
      txt(tm.blurb, r.x + 94, r.y + 64, 13, "#c8e6d0", "left", "normal");
      txt("Contact", r.x + 20, r.y + 118, 17, "#fff", "left"); txt(stars(tm.contact), r.x + 120, r.y + 118, 19, "#ffd166", "left");
      txt("Power", r.x + 20, r.y + 150, 17, "#fff", "left");   txt(stars(tm.power), r.x + 120, r.y + 150, 19, "#ffd166", "left");
      txt("Pitching", r.x + 20, r.y + 182, 17, "#fff", "left"); txt(stars(tm.pitching), r.x + 120, r.y + 182, 19, "#ffd166", "left");
      if (mine) txt("Your team", r.x + 135, r.y + 214, 16, "#ff8a80", "center");
    });
    txt("← → ↑ ↓ or click to choose · Enter to pick" + (T.step ? " · Esc to go back" : ""), W / 2, 690, 18, "#c8e6d0", "center", "normal");
  } else {
    INNING_CHOICES.forEach((n, i) => {
      const r = innRect(i), sel = i === T.inn;
      roundRect(r.x, r.y, r.w, r.h, 16, "#1d4d30", sel ? "#ffd166" : "#3b7a55", sel ? 5 : 2);
      txt(String(n), r.x + r.w / 2, r.y + 62, 64, "#ffd166", "center");
      txt(n === 3 ? "innings (quick)" : n === 9 ? "innings (full game)" : "innings", r.x + r.w / 2, r.y + 115, 20, "#fff", "center");
    });
    txt(TEAMS[T.my].name + "  vs  " + TEAMS[T.cpu].name, W / 2, 500, 26, "#fff", "center");
    txt("You bat first, then you pitch. ← → to choose · Enter to PLAY BALL! · Esc to go back", W / 2, 690, 18, "#c8e6d0", "center", "normal");
  }
  if (T.msg) otxt(T.msg, W / 2, 640, 24, "#ff8a80");
}

function titleConfirm() {
  if (T.step === 0) { T.my = T.sel; T.sel = T.my === 0 ? 1 : 0; T.step = 1; T.msg = ""; }
  else if (T.step === 1) {
    if (T.sel === T.my) { T.msg = "Pick a different team than yours!"; return; }
    T.cpu = T.sel; T.step = 2; T.msg = "";
  } else { newGame(T.my, T.cpu, INNING_CHOICES[T.inn]); }
}
function titleBack() { if (T.step > 0) { T.step--; T.sel = T.step === 0 ? T.my : T.cpu; T.msg = ""; } }

function updateTitle() {
  const n = T.step < 2 ? TEAMS.length : INNING_CHOICES.length;
  const move = d => { if (T.step < 2) T.sel = (T.sel + d + n) % n; else T.inn = (T.inn + d + n) % n; T.msg = ""; };
  if (wasPressed("ArrowRight")) move(1);
  if (wasPressed("ArrowLeft")) move(-1);
  if (T.step < 2) {
    if (wasPressed("ArrowDown")) T.sel = (T.sel + 3) % n;
    if (wasPressed("ArrowUp")) T.sel = (T.sel + n - 3) % n;
  }
  if (wasPressed("Enter") || wasPressed(" ")) titleConfirm();
  if (wasPressed("Escape") || wasPressed("Backspace")) titleBack();
}

function drawFinal() {
  drawFieldView();
  drawScoreboard();
  ctx.fillStyle = "rgba(0,0,0,0.65)"; ctx.fillRect(0, 150, W, 400);
  const won = G.winner === "me";
  otxt(won ? "YOU WIN!" : "THE COMPUTER WINS", W / 2, 215, 62, won ? "#ffd166" : "#ff8a80");
  otxt(G.me.name + " " + total("me") + "  -  " + total("cpu") + " " + G.cpu.name, W / 2, 290, 30, "#fff");
  txt("Your hits: " + G.hits.me + "   Home runs: " + G.homers + "   Your strikeouts: " + G.strikeouts +
      "   Batters you struck out: " + G.pitchKs, W / 2, 350, 22, "#cfe6ff", "center");
  if (G.skipBottom) txt("The computer was ahead, so it didn't need to bat in the last inning.", W / 2, 395, 18, "#c8e6d0", "center", "normal");
  txt("Press Enter or click to play again", W / 2, 470, 26, "#ffd166", "center");
}

addEventListener("keydown", e => {
  if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", " ", "Backspace"].includes(e.key)) e.preventDefault();
  if (!e.repeat) pressed[e.key] = true;
  keys[e.key] = true;
  if (e.key === "m" || e.key === "M") muted = !muted;
});
addEventListener("keyup", e => { keys[e.key] = false; });

function pointerPos(e) {
  const r = canvas.getBoundingClientRect();
  return { x: (e.clientX - r.left) * W / r.width, y: (e.clientY - r.top) * H / r.height };
}
function inRect(p, r) { return p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h; }

canvas.addEventListener("pointermove", e => {
  const p = pointerPos(e);
  mouse.x = p.x; mouse.y = p.y;
  if (scene === "title") {
    if (T.step < 2) TEAMS.forEach((_, i) => { if (inRect(p, cardRect(i))) T.sel = i; });
    else INNING_CHOICES.forEach((_, i) => { if (inRect(p, innRect(i))) T.inn = i; });
  } else if (scene === "game") {
    const m = battingSide() === "me" ? bat : aim;
    m.u = clamp((p.x - ZX) / ZW, -1.7, 1.7);
    m.v = clamp((p.y - ZY) / ZH, -1.7, 1.7);
  }
});
canvas.addEventListener("pointerdown", e => {
  const p = pointerPos(e);
  if (scene === "title") {
    let hit = false;
    if (T.step < 2) TEAMS.forEach((_, i) => { if (inRect(p, cardRect(i))) { T.sel = i; hit = true; } });
    else INNING_CHOICES.forEach((_, i) => { if (inRect(p, innRect(i))) { T.inn = i; hit = true; } });
    if (hit) titleConfirm();
  } else if (scene === "game") {
    if (battingSide() === "cpu") {                       // clicking a pitch button picks that pitch
      for (let i = 0; i < 3; i++) if (inRect(p, typeRect(i))) { pitchSel = i; return; }
    }
    const m = battingSide() === "me" ? bat : aim;
    m.u = clamp((p.x - ZX) / ZW, -1.7, 1.7);
    m.v = clamp((p.y - ZY) / ZH, -1.7, 1.7);
    pressed[" "] = true;
  } else if (scene === "final") {
    scene = "title"; T.step = 0; T.sel = T.my;
  }
});

// ---------- 12. MAIN LOOP ---------------------------------------------------
let lastTime = 0;
function frame(now) {
  const dt = Math.min(0.05, (now - lastTime) / 1000 || 0);
  lastTime = now;
  if (scene === "title") { updateTitle(); drawTitle(); }
  else if (scene === "game") { updateGame(dt); if (scene === "game") drawGame(); else drawFinal(); }
  else {
    if (wasPressed("Enter") || wasPressed(" ")) { scene = "title"; T.step = 0; T.sel = T.my; drawTitle(); }
    else drawFinal();
  }
  pressed = {};
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
