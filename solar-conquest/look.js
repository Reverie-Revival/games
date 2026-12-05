// look.js - makes every planet and territory LOOK like itself.
//
// For each pixel of a planet picture we decide: how bright is it (craters, ridges,
// cloud bands) and does it get a tint of its own colour (rusty Mars dust, Europa's
// cracks, Jupiter's red spot...). The player's colour still shows through, but the
// surface has real detail on top.
//
// The noise helpers make smooth "random" blobs: fbm() layers a few sizes of blob
// together, the way real clouds and rock look.
(function () {
  var SC = window.SC, MAP = SC.MAP;

  function hash(ix, iy, seed) {
    var n = Math.sin(ix * 127.1 + iy * 311.7 + seed * 74.7) * 43758.5453;
    return n - Math.floor(n);
  }
  function vnoise(x, y, seed) {
    var ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy;
    fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy);
    var a = hash(ix, iy, seed), b = hash(ix + 1, iy, seed), c = hash(ix, iy + 1, seed), d = hash(ix + 1, iy + 1, seed);
    return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
  }
  function fbm(x, y, seed) {                       // roughly 0..1
    seed = seed || 0;
    return (0.55 * vnoise(x, y, seed) + 0.3 * vnoise(x * 2.1, y * 2.1, seed + 1) + 0.15 * vnoise(x * 4.3, y * 4.3, seed + 2));
  }
  function clamp01(x) { return x < 0 ? 0 : x > 1 ? 1 : x; }
  function rngFrom(seed) { var s = seed % 2147483647; if (s <= 0) s += 2147483646; return function () { s = (s * 16807) % 2147483647; return s / 2147483647; }; }

  // out = { m: brightness multiplier, a: tint strength 0..1, r, g, b: tint colour }
  function tint(o, a, r, g, b) { o.a = a; o.r = r; o.g = g; o.b = b; }
  function mix(o, t, r, g, b, a) {                 // blend the current tint toward another colour
    o.r = o.r + (r - o.r) * t; o.g = o.g + (g - o.g) * t; o.b = o.b + (b - o.b) * t; o.a = o.a + (a - o.a) * t;
  }

  var STY = {};   // territory id -> function (o, x, y, t) where x, y are -1..1 across the planet

  // ---------- Mercury ----------
  function mercuryBase(o, x, y) { o.m = 0.72 + 0.6 * fbm(x * 7, y * 7, 3); tint(o, 0.3, 150, 140, 135); }
  STY.caloris = function (o, x, y, t) {            // a huge round basin with ripples
    mercuryBase(o, x, y);
    var d = Math.sqrt((x - t.su) * (x - t.su) + (y - t.sv) * (y - t.sv));
    if (d < 0.42) { o.m *= 0.85 + 0.2 * Math.sin(d * 38); tint(o, 0.45, 190, 150, 110); }
  };
  STY.polar = function (o, x, y) {                  // icy caps hide in the shadows
    mercuryBase(o, x, y);
    var ice = clamp01((-y - 0.35) / 0.3);
    if (ice > 0) { o.m *= 1 + 0.25 * ice; mix(o, ice, 235, 245, 255, 0.55); }
  };
  STY.scarp = function (o, x, y) {                  // long cliffs
    mercuryBase(o, x, y);
    var c = Math.abs(Math.sin(x * 9 + y * 5 + fbm(x * 3, y * 3, 9) * 3));
    if (c < 0.09) o.m *= 0.55;
  };

  // ---------- Venus ----------
  function venusBase(o, x, y) {
    var w = fbm(x * 3 + Math.sin(y * 5) * 0.7, y * 3 + 2, 5);
    o.m = 0.78 + 0.5 * w; tint(o, 0.2 + 0.45 * w, 250, 225, 150);
  }
  STY.maxwell = function (o, x, y) {                // mountain ridges under the haze
    venusBase(o, x, y);
    o.m *= 0.85 + 0.35 * Math.abs(Math.sin(x * 22 + fbm(x * 4, y * 4, 8) * 4));
  };
  STY.aphrodite = function (o, x, y) { venusBase(o, x, y); mix(o, 0.5, 235, 150, 90, 0.35); };
  STY.beta = function (o, x, y, t) {                // a glowing volcano
    venusBase(o, x, y);
    var d = Math.sqrt((x - t.su) * (x - t.su) + (y - t.sv) * (y - t.sv));
    if (d < 0.2) { o.m *= 1.1 + 0.35 * (1 - d / 0.2); mix(o, 0.6, 255, 120, 50, 0.5); }
  };
  STY.lakshmi = function (o, x, y) { venusBase(o, x, y); o.m *= 1.05; mix(o, 0.5, 255, 245, 190, 0.45); };

  // ---------- Earth ----------
  function land(o, x, y, r, g, b, seed) {           // land colour with clouds drifting over it
    var n = fbm(x * 4 + seed, y * 4, seed);
    o.m = 0.82 + 0.45 * n; tint(o, 0.5 * (0.6 + 0.8 * n), r, g, b);
    var c = clamp01((fbm(x * 3.2 + 7, y * 3.2 + seed, 14) - 0.5) * 3.2);
    if (c > 0) { mix(o, c, 255, 255, 255, 0.72); o.m = o.m * (1 - c) + 1.18 * c; }
  }
  STY.namerica = function (o, x, y) { land(o, x, y, 80, 140, 70, 1); };
  STY.samerica = function (o, x, y) { land(o, x, y, 30, 115, 55, 2); };
  STY.europe = function (o, x, y) { land(o, x, y, 105, 150, 85, 3); };
  STY.africa = function (o, x, y) { land(o, x, y, y > 0.35 ? 60 : 215, y > 0.35 ? 130 : 175, y > 0.35 ? 60 : 100, 4); };
  STY.asia = function (o, x, y) { land(o, x, y, 135, 150, 85, 5); };
  STY.moon = function (o, x, y) { o.m = 0.78 + 0.45 * fbm(x * 9, y * 9, 6); tint(o, 0.75, 150, 150, 156); };

  // ---------- Mars ----------
  function marsBase(o, x, y) {
    o.m = 0.78 + 0.45 * fbm(x * 5 + 3, y * 5, 7); tint(o, 0.3, 215, 110, 70);
    var cap = clamp01((Math.abs(y) - 0.8) / 0.08);                // white polar caps
    if (cap > 0) { mix(o, cap, 250, 250, 255, 0.8); o.m = o.m * (1 - cap) + 1.2 * cap; }
  }
  STY.olympus = function (o, x, y, t) {              // the giant volcano: rings and a crater on top
    marsBase(o, x, y);
    var d = Math.sqrt((x - t.su) * (x - t.su) + (y - t.sv) * (y - t.sv)) / 0.28;
    if (d < 1) { o.m *= 0.9 + 0.22 * Math.sin(d * 16); mix(o, 0.5, 190, 130, 95, 0.4); if (d < 0.14) o.m *= 0.55; }
  };
  STY.valles = function (o, x, y) {                  // the long canyon
    marsBase(o, x, y);
    var d = Math.abs(y - (0.05 + 0.09 * Math.sin(x * 8)));
    if (d < 0.045) { o.m *= 0.45 + d * 6; mix(o, 0.5, 90, 40, 30, 0.5); }
  };
  STY.hellas = function (o, x, y, t) {               // a huge pale basin
    marsBase(o, x, y);
    var d = Math.sqrt((x - t.su) * (x - t.su) + (y - t.sv) * (y - t.sv));
    if (d < 0.3) { o.m *= 1.1; mix(o, 0.7, 235, 205, 165, 0.55); }
  };
  STY.phobos = function (o, x, y) { o.m = 0.7 + 0.45 * fbm(x * 8, y * 8, 11); tint(o, 0.65, 125, 115, 110); };
  STY.deimos = function (o, x, y) { o.m = 0.78 + 0.4 * fbm(x * 8, y * 8, 12); tint(o, 0.6, 150, 135, 120); };

  // ---------- Asteroid belt and Kuiper belt: dark rock, lots of tiny rocks drawn later ----------
  function rock(o, x, y, r, g, b) { o.m = 0.62 + 0.4 * fbm(x * 6, y * 6, 20); tint(o, 0.45, r, g, b); }
  STY.ceres = function (o, x, y) { rock(o, x, y, 120, 115, 110); };
  STY.vesta = function (o, x, y) { rock(o, x, y, 150, 135, 120); };
  STY.pallas = function (o, x, y) { rock(o, x, y, 105, 110, 120); };
  STY.hygiea = function (o, x, y) { rock(o, x, y, 135, 120, 105); };

  // ---------- Jupiter and its moons ----------
  STY.redspot = function (o, x, y, t) {
    var bd = y * 6 + 1.1 * fbm(x * 2.5, y * 6, 21);
    var pat = 0.5 + 0.5 * Math.sin(bd * 2.2);
    o.m = 0.88 + 0.25 * pat;
    tint(o, 0.55, 235 + (165 - 235) * pat, 205 + (105 - 205) * pat, 165 + (70 - 165) * pat);
    var e = ((x - t.su) / 0.24) * ((x - t.su) / 0.24) + ((y - t.sv) / 0.12) * ((y - t.sv) / 0.12);
    if (e < 1) { mix(o, 0.9, 205, 70, 50, 0.9); o.m *= 0.9 + 0.15 * Math.sin(Math.sqrt(e) * 9); }
    else if (e < 1.5) { mix(o, 0.5, 240, 205, 175, 0.6); }
  };
  STY.io = function (o, x, y) {                       // yellow sulfur and volcano spots
    var s = fbm(x * 9, y * 9, 22);
    o.m = 0.85 + 0.3 * s; tint(o, 0.45, 232, 202, 70);
    if (s > 0.62) { o.m *= 0.55; mix(o, 0.7, 215, 90, 30, 0.6); }
  };
  STY.europa = function (o, x, y) {                   // icy shell, cracked
    o.m = 0.95 + 0.15 * fbm(x * 4, y * 4, 23); tint(o, 0.55, 225, 235, 245);
    var v = Math.abs(Math.sin((x * 11 + y * 7) + fbm(x * 4, y * 4, 24) * 4));
    if (v < 0.08) { o.m *= 0.6; mix(o, 0.8, 165, 110, 80, 0.7); }
  };
  STY.ganymede = function (o, x, y) {                 // grooved terrain
    o.m = 0.75 + 0.45 * fbm(x * 4, y * 4, 25); tint(o, 0.42, 165, 155, 145);
    if (Math.abs(Math.sin(x * 15 + fbm(x * 3, y * 3, 26) * 3)) < 0.12) o.m *= 1.28;
  };
  STY.callisto = function (o, x, y) { o.m = 0.72 + 0.3 * fbm(x * 6, y * 6, 27); tint(o, 0.55, 100, 88, 76); };

  // ---------- Saturn and its moons ----------
  STY.ringgap = function (o, x, y) {                  // pale banded body next to the rings
    var pat = Math.sin(y * 9 + fbm(x * 2, y * 4, 30) * 2);
    o.m = 0.92 + 0.14 * pat; tint(o, 0.5, 225 - 35 * (pat * 0.5 + 0.5), 200 - 40 * (pat * 0.5 + 0.5), 150 - 40 * (pat * 0.5 + 0.5));
  };
  STY.titan = function (o, x, y) {                    // thick orange haze
    var n = fbm(x * 3, y * 3, 31);
    o.m = 0.85 + 0.35 * n; tint(o, 0.55, 232, 165, 60);
    if (n > 0.6) mix(o, 0.5, 245, 205, 120, 0.5);
  };
  STY.enceladus = function (o, x, y) {                // bright ice with blue "tiger stripes"
    o.m = 1.05 + 0.12 * fbm(x * 5, y * 5, 32); tint(o, 0.65, 240, 248, 255);
    if (Math.abs(Math.sin(x * 12 + y * 3)) < 0.07) { o.m *= 0.85; mix(o, 0.8, 130, 185, 230, 0.75); }
  };
  STY.rhea = function (o, x, y) { o.m = 0.8 + 0.4 * fbm(x * 7, y * 7, 33); tint(o, 0.5, 172, 170, 168); };
  STY.iapetus = function (o, x, y, t) {               // one side coal-black, one side snow-white
    o.m = 0.85 + 0.3 * fbm(x * 6, y * 6, 34);
    if (x - t.su < -0.02 + 0.08 * Math.sin(y * 7)) tint(o, 0.72, 48, 40, 34); else tint(o, 0.62, 236, 236, 230);
  };

  // ---------- Uranus and Neptune ----------
  function iceGiant(o, x, y, r, g, b, seed) {
    var n = fbm(x * 2, y * 5 + seed, seed);
    o.m = 0.88 + 0.2 * Math.sin(y * 7 + n * 3); tint(o, 0.4, r, g, b);
  }
  STY.titania = function (o, x, y) { iceGiant(o, x, y, 130, 215, 225, 40); o.m *= 0.85 + 0.3 * fbm(x * 7, y * 7, 41); mix(o, 0.35, 165, 160, 155, 0.5); };
  STY.oberon = function (o, x, y) { iceGiant(o, x, y, 130, 215, 225, 42); o.m *= 0.8 + 0.3 * fbm(x * 7, y * 7, 43); mix(o, 0.5, 125, 98, 88, 0.55); };
  STY.miranda = function (o, x, y) {                  // patchwork blocks and canyons
    iceGiant(o, x, y, 130, 215, 225, 44);
    var bx = Math.floor(x * 6), by = Math.floor(y * 6);
    var blk = hash(bx, by, 45);
    o.m *= 0.8 + 0.4 * blk; mix(o, 0.4, 195, 205, 210, 0.45);
    if (Math.abs(Math.sin(x * 10 + y * 4)) < 0.05) o.m *= 0.6;
  };
  function neptuneBase(o, x, y, seed) {
    var n = fbm(x * 2, y * 5 + seed, seed);
    o.m = 0.85 + 0.25 * Math.sin(y * 6 + n * 3); tint(o, 0.45, 60, 100, 210);
    var w = fbm(x * 6, y * 1.6, seed + 3);
    if (w > 0.62) { mix(o, 0.7, 235, 245, 255, 0.55); o.m *= 1.12; }
  }
  STY.triton = function (o, x, y) {
    o.m = 0.95 + 0.15 * fbm(x * 5, y * 5, 50); tint(o, 0.55, 238, 215, 215);
    if (fbm(x * 14, y * 3, 51) > 0.66) { o.m *= 0.65; mix(o, 0.6, 90, 70, 70, 0.6); }   // dark streaks from geysers
  };
  STY.nereid = function (o, x, y) { neptuneBase(o, x, y, 52); o.m *= 0.85 + 0.3 * fbm(x * 8, y * 8, 53); mix(o, 0.4, 150, 160, 190, 0.5); };
  STY.darkspot = function (o, x, y, t) {
    neptuneBase(o, x, y, 54);
    var e = ((x - t.su) / 0.3) * ((x - t.su) / 0.3) + ((y - t.sv) / 0.15) * ((y - t.sv) / 0.15);
    if (e < 1) { mix(o, 0.85, 15, 25, 85, 0.85); o.m *= 0.8; }
    var e2 = ((x - t.su + 0.35) / 0.2) * ((x - t.su + 0.35) / 0.2) + ((y - t.sv + 0.12) / 0.07) * ((y - t.sv + 0.12) / 0.07);
    if (e2 < 1) { mix(o, 0.9, 250, 252, 255, 0.8); o.m *= 1.15; }                       // bright companion cloud
  };

  // ---------- Kuiper Belt ----------
  STY.pluto = function (o, x, y, t) {                 // brown plains with a pale heart
    var n = fbm(x * 5, y * 5, 60);
    o.m = 0.8 + 0.4 * n; tint(o, 0.5, 192, 140, 108);
    var hx = (x - t.su - 0.25) / 0.26, hy = -(y - t.sv - 0.05) / 0.26;
    var a = hx * hx + hy * hy - 1;
    if (a * a * a - hx * hx * hy * hy * hy < 0) { mix(o, 0.9, 242, 228, 212, 0.75); o.m *= 1.15; }
  };
  STY.charon = function (o, x, y, t) {
    o.m = 0.8 + 0.35 * fbm(x * 6, y * 6, 61); tint(o, 0.6, 162, 162, 168);
    if (y < t.sv + 0.12) { mix(o, 0.6, 150, 62, 50, 0.65); }                             // reddish polar cap
  };
  STY.eris = function (o, x, y) { o.m = 1.0 + 0.12 * fbm(x * 4, y * 4, 62); tint(o, 0.66, 236, 236, 242); };
  STY.sedna = function (o, x, y) { o.m = 0.78 + 0.35 * fbm(x * 5, y * 5, 63); tint(o, 0.62, 152, 46, 36); };

  // Fallback for any territory without its own style
  function plain(o) { o.m = 1; o.a = 0; o.r = o.g = o.b = 255; }

  // ---------- craters and rocks: [zone, territory or null for all, count, min size, max size, kind] ----------
  var CRATERS = [
    ['mercury', null, 70, 3, 16, 'crater'],
    ['earth', 'moon', 34, 3, 14, 'crater'],
    ['mars', 'olympus', 6, 3, 8, 'crater'], ['mars', 'valles', 7, 3, 8, 'crater'],
    ['mars', 'hellas', 6, 3, 9, 'crater'],
    ['mars', 'phobos', 16, 3, 9, 'crater'], ['mars', 'deimos', 12, 3, 8, 'crater'],
    ['belt', null, 90, 3, 9, 'rock'], ['kuiper', null, 70, 3, 8, 'rock'],
    ['jupiter', 'callisto', 38, 3, 10, 'crater'], ['jupiter', 'ganymede', 12, 3, 9, 'crater'],
    ['saturn', 'rhea', 26, 3, 9, 'crater'], ['saturn', 'iapetus', 12, 3, 8, 'crater'],
    ['uranus', 'titania', 14, 3, 8, 'crater'], ['uranus', 'oberon', 18, 3, 8, 'crater'],
    ['neptune', 'nereid', 12, 3, 8, 'crater'],
    ['kuiper', 'charon', 12, 3, 8, 'crater'], ['kuiper', 'pluto', 8, 3, 8, 'crater']
  ];

  // Stamp one crater (a dark bowl with a bright rim) or rock (a lit lump) into the brightness map.
  function stamp(P, Q, z, ux, uy, rad, kind, terrIndex) {
    var cx = (ux + z.r) * Q, cy = (uy + z.r) * Q, rp = rad * Q;
    var x0 = Math.max(0, Math.floor(cx - rp - 1)), x1 = Math.min(P.S - 1, Math.ceil(cx + rp + 1));
    var y0 = Math.max(0, Math.floor(cy - rp - 1)), y1 = Math.min(P.S - 1, Math.ceil(cy + rp + 1));
    for (var py = y0; py <= y1; py++) {
      for (var px = x0; px <= x1; px++) {
        var i = py * P.S + px;
        var id = P.ids[i];
        if (id < 0 || (terrIndex >= 0 && id !== terrIndex)) continue;
        var dx = px + 0.5 - cx, dy = py + 0.5 - cy, d = Math.sqrt(dx * dx + dy * dy) / rp;
        if (d > 1.12) continue;
        var lit = (-0.55 * dx - 0.6 * dy) / (rp || 1);     // + on the sun-facing (top-left) side
        var m;
        if (kind === 'rock') {
          if (d > 1) continue;
          m = 1.05 + 0.4 * lit - 0.15 * d * d;
        } else if (d < 0.82) {
          m = 0.76 - 0.14 * lit * d;                         // shaded floor, darkest under the sun-side wall
        } else {
          m = 1.0 + 0.28 * lit;                              // raised rim catches the light
        }
        P.det[i] *= m;
      }
    }
  }

  SC.Look = {
    // Fill P.det (brightness) and P.fa/fr/fg/fb (tint) for a planet picture.
    paint: function (z, P, Q) {
      var S = P.S, N = S * S, i;
      P.det = new Float32Array(N); P.fa = new Uint8Array(N);
      P.fr = new Uint8Array(N); P.fg = new Uint8Array(N); P.fb = new Uint8Array(N);
      for (i = 0; i < N; i++) P.det[i] = 1;

      var styles = z.territories.map(function (t) { return STY[t.id] || plain; });
      var o = { m: 1, a: 0, r: 255, g: 255, b: 255 };
      for (var py = 0; py < S; py++) {
        for (var px = 0; px < S; px++) {
          i = py * S + px;
          var id = P.ids[i];
          if (id < 0) continue;
          var x = ((px + 0.5) / Q - z.r) / z.r, y = ((py + 0.5) / Q - z.r) / z.r;
          o.m = 1; o.a = 0; o.r = o.g = o.b = 255;
          styles[id](o, x, y, z.territories[id]);
          P.det[i] = o.m;
          var a = o.a * 255;
          P.fa[i] = a < 0 ? 0 : a > 255 ? 255 : a;
          P.fr[i] = o.r; P.fg[i] = o.g; P.fb[i] = o.b;
        }
      }

      var rnd = rngFrom(Math.round(z.x * 7 + z.y * 13));
      CRATERS.forEach(function (c) {
        if (c[0] !== z.id) return;
        var ti = -1;
        if (c[1]) z.territories.forEach(function (t, k) { if (t.id === c[1]) ti = k; });
        var done = 0, tries = 0;
        while (done < c[2] && tries++ < c[2] * 40) {
          var ux = (rnd() * 2 - 1) * z.r * 0.95, uy = (rnd() * 2 - 1) * z.r * 0.95;
          if (ux * ux + uy * uy > z.r * z.r * 0.9) continue;
          var px2 = Math.floor((ux + z.r) * Q), py2 = Math.floor((uy + z.r) * Q);
          var id2 = P.ids[py2 * S + px2];
          if (id2 < 0 || (ti >= 0 && id2 !== ti)) continue;
          var rad = c[3] + (c[4] - c[3]) * Math.pow(rnd(), 2.2);
          stamp(P, Q, z, ux, uy, rad, c[5], ti);
          done++;
        }
      });
    }
  };
})();
