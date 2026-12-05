// game.js - the SCREEN of Solar Conquest: drawing the map, reading clicks, showing
// buttons. All the actual rules live in rules.js; this file just asks them to do things
// and then redraws what changed.
(function () {
  var SC = window.SC, MAP = SC.MAP;
  function $(id) { return document.getElementById(id); }

  var W = MAP.width, H = MAP.height;
  var Q = 1.5;                       // planet pictures are drawn at 1.5 pixels per map unit
  var canvas = $('map'), ctx = canvas.getContext('2d');
  var game = null;                   // the rules state (null until a game starts)
  var ui = {
    sel: null,        // selected territory (attack from / move from)
    target: null,     // chosen target (attack at / move to)
    cands: {},        // territories that can be picked next, as a lookup table
    hover: null, amount: 1, roll: null, note: '', moveN: 1,
    lastCurrent: -1, lastPhase: '',
    names: false,     // show every territory name on the map (hover always shows one)
    hint: null,       // {from, to}: the attack a computer player just made
    fast: false,      // computer players move quickly
    picked: []        // cards picked in the card window
  };
  var view = { scale: 1, ox: 0, oy: 0, dpr: 1 };
  var bg = null;                     // pre-drawn star background
  var planets = {};                  // per zone: pixel data for the planet picture
  var anchors = {};                  // per territory: where its ship badge sits (map units)

  // ===================================================================
  // 1. BUILDING THE PLANET PICTURES
  // Each planet is a little image made pixel by pixel: every pixel asks
  // "which territory am I in?" (map.js answers) and gets that player's colour,
  // shaded like a ball lit from the top-left.
  // ===================================================================
  function buildPlanet(z) {
    var S = Math.ceil(2 * z.r * Q);
    var c = document.createElement('canvas'); c.width = c.height = S;
    var P = { S: S, canvas: c, g: c.getContext('2d'), key: '' };
    P.img = P.g.createImageData(S, S);
    P.ids = new Int8Array(S * S);
    P.light = new Float32Array(S * S);
    P.border = new Uint8Array(S * S);
    var sumU = [], sumV = [], cnt = [];
    z.territories.forEach(function () { sumU.push(0); sumV.push(0); cnt.push(0); });
    var banded = (z.id === 'jupiter' || z.id === 'saturn' || z.id === 'uranus' || z.id === 'neptune');

    for (var py = 0; py < S; py++) {
      for (var px = 0; px < S; px++) {
        var i = py * S + px;
        var u = (px + 0.5) / Q - z.r, v = (py + 0.5) / Q - z.r, d2 = u * u + v * v;
        var inside;
        if (z.kind === 'belt') {            // belts get a lumpy, ragged edge
          var th = Math.atan2(v, u);
          var edge = z.r * (0.86 + 0.07 * Math.sin(5 * th + 1) + 0.05 * Math.sin(9 * th + 2));
          inside = d2 <= edge * edge;
        } else inside = d2 <= z.r * z.r;
        if (!inside) { P.ids[i] = -1; continue; }

        var id = MAP.nearest(z, u, v);
        P.ids[i] = id; sumU[id] += u; sumV[id] += v; cnt[id]++;

        if (z.kind === 'belt') {            // rocky speckle
          var n = Math.sin(px * 12.9898 + py * 78.233) * 43758.5453; n -= Math.floor(n);
          P.light[i] = 0.72 + 0.28 * n + 0.08 * Math.sin(u * 0.11) * Math.cos(v * 0.13);
        } else {                            // ball shading
          var nx = u / z.r, ny = v / z.r, nz = Math.sqrt(Math.max(0, 1 - nx * nx - ny * ny));
          var dot = -0.5 * nx - 0.55 * ny + 0.67 * nz;
          var L = 0.30 + 0.85 * Math.max(0, dot);
          if (banded) L *= 1 + 0.07 * Math.sin(v * 0.13);
          P.light[i] = L;
        }
      }
    }
    // Borders: a pixel next to a different territory gets marked.
    for (var y = 0; y < S - 1; y++) {
      for (var x = 0; x < S - 1; x++) {
        var k = y * S + x, a = P.ids[k];
        if (a < 0) continue;
        var r = P.ids[k + 1], d = P.ids[k + S];
        if (r >= 0 && r !== a) { P.border[k] = 1; P.border[k + 1] = 1; }
        if (d >= 0 && d !== a) { P.border[k] = 1; P.border[k + S] = 1; }
      }
    }
    z.territories.forEach(function (t, i) {
      anchors[t.id] = { x: z.x + sumU[i] / cnt[i], y: z.y + sumV[i] / cnt[i] };
    });
    SC.Look.paint(z, P, Q);          // craters, clouds, volcanoes... (see look.js)
    planets[z.id] = P;
  }

  // How a territory should look right now: brighter, dimmer, outlined...
  function flagOf(id) {
    var add = 0, mul = 1, out = 0;
    if (ui.hint) {                                     // show a computer player's attack
      mul = 0.6;
      if (id === ui.hint.from) { mul = 1; add = 40; out = 1; }
      if (id === ui.hint.to) { mul = 1; add = 60; out = 2; }
    }
    if (ui.sel) {
      mul = 0.6;                                        // dim everything while choosing
      if (id === ui.sel) { mul = 1; add = 40; out = 1; }
      else if (ui.cands[id]) { mul = 1; add = 25; }
      if (id === ui.target) { mul = 1; add = 60; out = 2; }
    }
    if (ui.hover === id) { add += 22; if (mul < 0.85) mul = 0.85; }
    return { add: add, mul: mul, out: out };
  }

  function ownerRGB(id) {
    var o = game ? game.owner[id] : -1;
    return o >= 0 ? SC.COLORS[game.players[o].color].rgb : null;
  }

  // Redraw a planet's picture, but only if something about it changed.
  function renderPlanet(z) {
    var P = planets[z.id], key = '', cols = [], f = [];
    z.territories.forEach(function (t, i) {
      var fl = flagOf(t.id), o = ownerRGB(t.id);
      cols[i] = o || z.base; f[i] = fl;
      key += (o ? o.join('.') : 'n') + ',' + fl.add + ',' + fl.mul + ',' + fl.out + ';';
    });
    if (key === P.key) return;
    P.key = key;
    var data = P.img.data, N = P.S * P.S;
    for (var i = 0; i < N; i++) {
      var id = P.ids[i], j = i * 4;
      if (id < 0) { data[j + 3] = 0; continue; }
      var fl = f[id];
      if (P.border[i]) {
        if (fl.out === 1) { data[j] = 255; data[j + 1] = 255; data[j + 2] = 255; data[j + 3] = 255; continue; }
        if (fl.out === 2) { data[j] = 255; data[j + 1] = 220; data[j + 2] = 90; data[j + 3] = 255; continue; }
      }
      var s = P.light[i] * P.det[i] * fl.mul * (P.border[i] ? 0.5 : 1), c = cols[id];
      var fa = P.fa[i] / 392, ia = 1 - fa;      // mix the player's colour with the surface tint
      data[j] = (c[0] * ia + P.fr[i] * fa) * s + fl.add;
      data[j + 1] = (c[1] * ia + P.fg[i] * fa) * s + fl.add;
      data[j + 2] = (c[2] * ia + P.fb[i] * fa) * s + fl.add;
      data[j + 3] = 255;
    }
    P.g.putImageData(P.img, 0, 0);
  }

  // ===================================================================
  // 2. DRAWING THE WHOLE SCENE
  // ===================================================================
  function resize() {
    var r = $('stage').getBoundingClientRect();
    view.dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(r.width * view.dpr);
    canvas.height = Math.round(r.height * view.dpr);
    view.scale = Math.min(r.width / W, r.height / H);
    view.ox = (r.width - W * view.scale) / 2;
    view.oy = (r.height - H * view.scale) / 2;
    bg = makeBackground(canvas.width, canvas.height);
    draw();
  }

  // A deep-space backdrop with stars. Uses a fixed "random" recipe so it doesn't flicker.
  function makeBackground(w, h) {
    var c = document.createElement('canvas'); c.width = w; c.height = h;
    var g = c.getContext('2d');
    var grad = g.createLinearGradient(0, 0, w, h);
    grad.addColorStop(0, '#080b1c'); grad.addColorStop(1, '#03040b');
    g.fillStyle = grad; g.fillRect(0, 0, w, h);
    var seed = 12345;
    function rnd() { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }
    for (var n = 0; n < 4; n++) {      // faint colour clouds
      var cx = rnd() * w, cy = rnd() * h, rr = (0.2 + rnd() * 0.25) * w;
      var cl = g.createRadialGradient(cx, cy, 0, cx, cy, rr);
      cl.addColorStop(0, ['rgba(90,60,160,.16)', 'rgba(40,90,170,.14)', 'rgba(150,60,110,.10)', 'rgba(40,130,140,.10)'][n]);
      cl.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = cl; g.fillRect(0, 0, w, h);
    }
    for (var s = 0; s < 320; s++) {
      var a = 0.25 + rnd() * 0.75, sz = (rnd() < 0.08 ? 2.2 : 1.1) * view.dpr;
      g.fillStyle = 'rgba(255,255,' + (220 + Math.floor(rnd() * 35)) + ',' + a + ')';
      g.fillRect(rnd() * w, rnd() * h, sz, sz);
    }
    return c;
  }

  function draw() {
    if (!bg) return;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(bg, 0, 0);
    ctx.setTransform(view.dpr * view.scale, 0, 0, view.dpr * view.scale, view.dpr * view.ox, view.dpr * view.oy);
    drawSun();
    drawLinks();
    MAP.zones.forEach(drawZone);
    if (game) MAP.order.forEach(drawBadge);
    // the Sun Slingshot label sits above its curve
    ctx.font = 'bold 26px system-ui, sans-serif'; ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(255,210,120,.9)';
    ctx.fillText('Sun Slingshot', 1230, 70);
  }

  function drawSun() {
    var cx = -170, cy = 560;
    var corona = ctx.createRadialGradient(cx, cy, 200, cx, cy, 620);
    corona.addColorStop(0, 'rgba(255,170,60,.40)'); corona.addColorStop(1, 'rgba(255,120,30,0)');
    ctx.fillStyle = corona; ctx.beginPath(); ctx.arc(cx, cy, 620, 0, 7); ctx.fill();
    var disc = ctx.createRadialGradient(cx + 60, cy, 20, cx, cy, 340);
    disc.addColorStop(0, '#fffbe0'); disc.addColorStop(0.5, '#ffd95a');
    disc.addColorStop(0.85, '#ff9a2e'); disc.addColorStop(1, '#ff6a1e');
    ctx.fillStyle = disc; ctx.beginPath(); ctx.arc(cx, cy, 340, 0, 7); ctx.fill();
  }

  function drawLinks() {
    MAP.links.forEach(function (l) {
      if (l[2] === 'inner') return;
      var a = anchors[l[0]], b = anchors[l[1]];
      var lit = ui.sel && (l[0] === ui.sel || l[1] === ui.sel) && (ui.cands[l[0]] || ui.cands[l[1]]);
      ctx.beginPath(); ctx.moveTo(a.x, a.y);
      if (l[2] === 'sling') {
        ctx.quadraticCurveTo(1230, -170, b.x, b.y);
        ctx.strokeStyle = lit ? 'rgba(255,240,150,1)' : 'rgba(255,190,90,.75)';
        ctx.lineWidth = 6; ctx.setLineDash([]);
        ctx.shadowColor = 'rgba(255,170,60,.9)'; ctx.shadowBlur = 16;
      } else {
        ctx.lineTo(b.x, b.y);
        ctx.strokeStyle = lit ? 'rgba(255,240,150,1)' : 'rgba(150,175,255,.55)';
        ctx.lineWidth = lit ? 5 : 3; ctx.setLineDash([10, 9]);
      }
      ctx.stroke(); ctx.setLineDash([]); ctx.shadowBlur = 0;
    });
  }

  function drawRing(z, front) {
    ctx.save();
    ctx.translate(z.x, z.y); ctx.rotate(-0.32); ctx.scale(1, 0.3);
    [[1.55, 0.14, 'rgba(225,205,160,.75)'], [1.82, 0.07, 'rgba(200,180,140,.55)']].forEach(function (rg) {
      ctx.beginPath();
      if (front) ctx.arc(0, 0, z.r * rg[0], 0, Math.PI); else ctx.arc(0, 0, z.r * rg[0], Math.PI, 2 * Math.PI);
      ctx.strokeStyle = rg[2]; ctx.lineWidth = z.r * rg[1] * 1.6; ctx.stroke();
    });
    ctx.restore();
  }

  function drawZone(z) {
    renderPlanet(z);
    if (z.kind === 'planet') {         // soft glow around planets
      var halo = ctx.createRadialGradient(z.x, z.y, z.r * 0.9, z.x, z.y, z.r * 1.5);
      halo.addColorStop(0, 'rgba(' + z.glow.join(',') + ',.38)'); halo.addColorStop(1, 'rgba(' + z.glow.join(',') + ',0)');
      ctx.fillStyle = halo; ctx.beginPath(); ctx.arc(z.x, z.y, z.r * 1.5, 0, 7); ctx.fill();
    }
    if (z.rings) drawRing(z, false);
    ctx.drawImage(planets[z.id].canvas, z.x - z.r, z.y - z.r, 2 * z.r, 2 * z.r);
    if (z.kind === 'planet') {          // sunlight on one side, a soft shadow on the other, a thin glowing rim
      ctx.save();
      ctx.beginPath(); ctx.arc(z.x, z.y, z.r, 0, 7); ctx.clip();
      var sx = z.x - 0.42 * z.r, sy = z.y - 0.46 * z.r;
      var sheen = ctx.createRadialGradient(sx, sy, 0, sx, sy, 0.95 * z.r);
      sheen.addColorStop(0, 'rgba(255,255,255,.30)'); sheen.addColorStop(0.5, 'rgba(255,255,255,.07)'); sheen.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = sheen; ctx.fillRect(z.x - z.r, z.y - z.r, 2 * z.r, 2 * z.r);
      var shade = ctx.createRadialGradient(z.x + 0.5 * z.r, z.y + 0.55 * z.r, 0.2 * z.r, z.x + 0.5 * z.r, z.y + 0.55 * z.r, 1.25 * z.r);
      shade.addColorStop(0, 'rgba(0,0,20,0)'); shade.addColorStop(1, 'rgba(0,0,25,.5)');
      ctx.fillStyle = shade; ctx.fillRect(z.x - z.r, z.y - z.r, 2 * z.r, 2 * z.r);
      var rim = ctx.createRadialGradient(z.x, z.y, z.r * 0.86, z.x, z.y, z.r);
      rim.addColorStop(0, 'rgba(' + z.glow.join(',') + ',0)'); rim.addColorStop(1, 'rgba(' + z.glow.join(',') + ',.5)');
      ctx.fillStyle = rim; ctx.fillRect(z.x - z.r, z.y - z.r, 2 * z.r, 2 * z.r);
      ctx.restore();
    }
    if (z.rings) drawRing(z, true);

    // Name + bonus. The name turns the colour of whoever owns the whole zone.
    var holder = null;
    if (game) {
      var o = game.owner[z.territories[0].id];
      if (z.territories.every(function (t) { return game.owner[t.id] === o; })) holder = o;
    }
    ctx.font = 'bold 32px system-ui, sans-serif'; ctx.textAlign = 'center';
    var label = z.name + '  +' + z.bonus;
    ctx.lineWidth = 7; ctx.strokeStyle = 'rgba(2,4,12,.9)'; ctx.lineJoin = 'round';
    var ly = z.y + z.r + 36 + (z.rings ? 14 : 0);
    ctx.strokeText(label, z.x, ly);
    ctx.fillStyle = holder !== null ? 'rgb(' + SC.COLORS[game.players[holder].color].rgb.join(',') + ')' : '#e6ebff';
    ctx.fillText(label, z.x, ly);
  }

  // Ship pieces above the number badge: Space Station = 10, Cruiser = 5, Scout = 1.
  function drawBadge(id) {
    var a = anchors[id], n = game.armies[id], o = game.owner[id];
    var rgb = SC.COLORS[game.players[o].color].rgb;
    var col = 'rgb(' + rgb.join(',') + ')';
    var s = Math.min(3, Math.floor(n / 10)), c = Math.floor((n % 10) / 5), sc = n % 5;
    var parts = [], i;
    for (i = 0; i < s; i++) parts.push(['s', 20]);
    for (i = 0; i < c; i++) parts.push(['c', 17]);
    for (i = 0; i < sc; i++) parts.push(['o', 11]);
    var total = 0; parts.forEach(function (p) { total += p[1]; });
    var x = a.x - total / 2, y = a.y - 38;
    if (parts.length) {
      ctx.fillStyle = 'rgba(3,6,18,.55)';
      roundRect(x - 5, y - 12, total + 10, 24, 9); ctx.fill();
    }
    parts.forEach(function (p) {
      var px = x + p[1] / 2;
      ctx.lineWidth = 2.5; ctx.strokeStyle = '#fff'; ctx.fillStyle = col;
      if (p[0] === 's') {               // station: a ring with a hub
        ctx.beginPath(); ctx.arc(px, y, 8, 0, 7); ctx.stroke();
        ctx.beginPath(); ctx.arc(px, y, 3.5, 0, 7); ctx.fill();
      } else if (p[0] === 'c') {        // cruiser: arrow shape
        ctx.beginPath(); ctx.moveTo(px, y - 9); ctx.lineTo(px + 7, y + 8); ctx.lineTo(px, y + 4); ctx.lineTo(px - 7, y + 8); ctx.closePath();
        ctx.fill(); ctx.stroke();
      } else {                           // scout: small dot
        ctx.beginPath(); ctx.arc(px, y, 4, 0, 7); ctx.fill(); ctx.lineWidth = 1.5; ctx.stroke();
      }
      x += p[1];
    });
    // number badge
    ctx.beginPath(); ctx.arc(a.x, a.y, 22, 0, 7);
    ctx.fillStyle = 'rgba(4,8,22,.88)'; ctx.fill();
    ctx.lineWidth = id === ui.sel ? 6 : 4; ctx.strokeStyle = id === ui.sel ? '#fff' : col; ctx.stroke();
    ctx.fillStyle = '#fff'; ctx.font = 'bold 25px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(String(n), a.x, a.y + 1); ctx.textBaseline = 'alphabetic';
    if (ui.names || id === ui.hover || id === ui.sel || id === ui.target || (ui.hint && (id === ui.hint.from || id === ui.hint.to))) {   // territory name under the badge
      ctx.font = 'bold 17px system-ui, sans-serif'; ctx.lineJoin = 'round';
      ctx.lineWidth = 5; ctx.strokeStyle = 'rgba(2,4,14,.92)';
      ctx.strokeText(MAP.terrs[id].name, a.x, a.y + 43);
      ctx.fillStyle = '#f2f5ff'; ctx.fillText(MAP.terrs[id].name, a.x, a.y + 43);
    }
  }

  function roundRect(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
  }

  // ===================================================================
  // 3. MOUSE: which territory is under the pointer?
  // ===================================================================
  function territoryAt(clientX, clientY) {
    var r = canvas.getBoundingClientRect();
    var lx = (clientX - r.left - view.ox) / view.scale, ly = (clientY - r.top - view.oy) / view.scale;
    for (var k = 0; k < MAP.zones.length; k++) {
      var z = MAP.zones[k], dx = lx - z.x, dy = ly - z.y;
      if (dx * dx + dy * dy > z.r * z.r) continue;
      var P = planets[z.id];
      var px = Math.floor((dx + z.r) * Q), py = Math.floor((dy + z.r) * Q);
      var id = P.ids[py * P.S + px];
      if (id >= 0) return z.territories[id].id;
    }
    return null;
  }

  canvas.addEventListener('mousemove', function (e) {
    var id = territoryAt(e.clientX, e.clientY);
    if (id !== ui.hover) { ui.hover = id; draw(); }
    showTip(id, e);
  });
  canvas.addEventListener('mouseleave', function () { ui.hover = null; $('tip').hidden = true; draw(); });
  canvas.addEventListener('contextmenu', function (e) {
    e.preventDefault();
    if (!game || isAI()) return;
    var id = territoryAt(e.clientX, e.clientY);
    if (id) { var r = SC.unplace(game, id); if (r.ok) refresh(); else flash(r.why); }
  });
  canvas.addEventListener('click', function (e) {
    if (!game || isAI() || !$('pass').hidden) return;
    var id = territoryAt(e.clientX, e.clientY);
    if (id) onTerritoryClick(id);
  });

  function showTip(id, e) {
    var tip = $('tip');
    if (!id) { tip.hidden = true; return; }
    var t = MAP.terrs[id], z = zoneOf(id), html = '<b>' + t.name + '</b><br>' + z.name + ' (bonus +' + z.bonus + ')';
    if (game) html += '<br>' + game.players[game.owner[id]].name + ' &middot; ' + game.armies[id] + ' ships';
    tip.innerHTML = html; tip.hidden = false;
    var r = $('stage').getBoundingClientRect();
    tip.style.left = Math.min(e.clientX - r.left + 16, r.width - 190) + 'px';
    tip.style.top = Math.min(e.clientY - r.top + 16, r.height - 70) + 'px';
  }

  function zoneOf(id) {
    return MAP.zones.filter(function (z) { return z.id === MAP.terrs[id].zone; })[0];
  }

  // ===================================================================
  // 4. WHAT A CLICK DOES, DEPENDING ON THE PHASE
  // ===================================================================
  function isAI() { return game && game.phase !== 'gameover' && !!game.players[game.current].ai; }
  function humans() { return game.players.filter(function (p) { return !p.ai; }).length; }

  function clearSel() { ui.sel = null; ui.target = null; ui.cands = {}; }

  function setCands() {
    ui.cands = {};
    if (!ui.sel) return;
    var list = game.phase === 'fortify' ? SC.connectedOwn(game, ui.sel) : SC.targetsFrom(game, ui.sel);
    list.forEach(function (id) { ui.cands[id] = true; });
  }

  function onTerritoryClick(id) {
    var g = game, mine = g.owner[id] === g.current;
    if (g.phase === 'setup' || g.phase === 'reinforce' || (g.phase === 'attack' && g.pool > 0)) {
      if (!mine) return flash('Place ships on your own territories (the ones with your colour).');
      var r = SC.place(g, id, ui.amount);
      if (!r.ok) flash(r.why);
      refresh();
    } else if (g.phase === 'attack') {
      if (mine) {
        if (id === ui.sel) { clearSel(); }
        else if (g.armies[id] < 2) { flash('You need 2 or more ships to attack from here.'); return; }
        else if (!SC.canAttackFrom(g, id)) { flash('No enemy is next to this territory.'); return; }
        else { ui.sel = id; ui.target = null; setCands(); }
      } else if (ui.sel && ui.cands[id]) { ui.target = id; }
      else if (ui.sel) { flash('Pick an enemy territory that is joined to your selected one.'); return; }
      refresh();
    } else if (g.phase === 'fortify') {
      if (mine && ui.sel && ui.cands[id]) { ui.target = id; ui.moveN = 1; }
      else if (mine && id === ui.sel) { clearSel(); }
      else if (mine) {
        if (g.armies[id] < 2) { flash('You need 2 or more ships to move some away.'); return; }
        ui.sel = id; ui.target = null; setCands();
      } else return flash('Fortify only moves ships between your own territories.');
      refresh();
    }
  }

  // ===================================================================
  // 5. THE BOTTOM PANEL, TOP BAR AND SCOREBOARD
  // ===================================================================
  function nm(i) { return '<b style="color:rgb(' + SC.COLORS[game.players[i].color].rgb.join(',') + ')">' + esc(game.players[i].name) + '</b>'; }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function tn(id) { return '<b>' + MAP.terrs[id].name + '</b>'; }

  function addBtn(text, cls, fn) {
    var b = document.createElement('button');
    b.textContent = text; if (cls) b.className = cls;
    b.addEventListener('click', fn);
    $('panel').appendChild(b);
    return b;
  }

  function amountButtons() {
    [[1, 'Scout'], [5, 'Cruiser'], [10, 'Station']].forEach(function (a) {
      addBtn('Place ' + a[0] + ' (' + a[1] + ')', ui.amount === a[0] ? 'sel' : '', function () { ui.amount = a[0]; renderHUD(); });
    });
  }

  function renderHUD() {
    var g = game, p = g.players[g.current], rgb = SC.COLORS[p.color].rgb;
    var chip = $('turnChip');
    chip.textContent = p.name + (g.phase === 'setup' ? ' - setup' : '');
    chip.style.background = 'rgb(' + rgb.join(',') + ')';
    [].forEach.call(document.querySelectorAll('#steps span'), function (s) {
      s.className = (s.getAttribute('data-step') === g.phase || (g.phase === 'conquer' && s.getAttribute('data-step') === 'attack')) ? 'on' : '';
    });

    $('panel').innerHTML = '';
    var msg = '';
    var hand = g.hands[g.current], mustT = SC.mustTrade(g);
    var cb = $('cardsBtn');
    cb.textContent = 'Cards (' + hand.length + ')';
    cb.className = mustT && !p.ai ? 'alert' : '';
    cb.disabled = !!p.ai || g.phase === 'gameover';
    if (p.ai) {
      msg = nm(g.current) + ' <span style="color:#9aa7d8">(computer)</span> is playing...';
      addBtn(ui.fast ? 'Speed: fast' : 'Speed: normal', '', function () { ui.fast = !ui.fast; renderHUD(); });
    } else if (mustT) {
      msg = nm(g.current) + ': you are holding ' + hand.length + ' cards. You <b>must</b> trade a set before going on.';
      addBtn('Open my cards', 'go', function () { openCards(); });
    } else if (g.phase === 'setup') {
      msg = nm(g.current) + ': place up to <b>' + SC.placeable(g) + '</b> ships on your territories (' + p.reserve + ' left in total). Click a territory.';
      amountButtons();
      addBtn('Auto-place my ships', '', function () { SC.autoPlace(game); refresh(); });
      addBtn('Auto-place for everyone', '', function () { var n = 0; while (game.phase === 'setup' && n++ < 400) SC.autoPlace(game); refresh(); });
    } else if (g.phase === 'reinforce' || (g.phase === 'attack' && g.pool > 0)) {
      msg = nm(g.current) + ': <b>' + g.pool + '</b> new ships to place. Click your territories. (Right-click takes one back.)';
      if (SC.findSet(hand) && SC.canTradePhase(g)) addBtn('Trade cards for ' + SC.tradeValue(g) + ' ships', 'next', function () { openCards(); });
      amountButtons();
      addBtn('Auto-place the rest', '', function () { SC.autoPlace(game); refresh(); });
    } else if (g.phase === 'attack') {
      if (ui.sel && ui.target) {
        msg = nm(g.current) + ': attack ' + tn(ui.target) + ' (' + g.armies[ui.target] + ') from ' + tn(ui.sel) + ' (' + g.armies[ui.sel] + ')?';
        addBtn('Attack!', 'go', function () { doAttack(false); });
        addBtn('Blitz! (keep rolling)', 'go', function () { doAttack(true); });
      } else if (ui.sel) {
        msg = 'Attacking from ' + tn(ui.sel) + '. Now click a glowing enemy territory it is joined to.';
      } else {
        msg = nm(g.current) + ': click one of your territories (2+ ships) to attack from, or finish attacking.';
      }
      addBtn('End attacks → Fortify', 'next', function () { SC.endAttack(game); clearSel(); refresh(); });
    } else if (g.phase === 'conquer') {
      var pd = g.pending;
      if (ui.moveN < pd.min || ui.moveN > pd.max) ui.moveN = pd.max;
      msg = nm(g.current) + ' captured ' + tn(pd.to) + '! How many ships move in from ' + tn(pd.from) + '?';
      var lab = document.createElement('span'); lab.id = 'moveLabel'; lab.textContent = ui.moveN + ' ships';
      var rng = document.createElement('input'); rng.type = 'range'; rng.min = pd.min; rng.max = pd.max; rng.value = ui.moveN;
      rng.disabled = pd.min === pd.max;
      rng.addEventListener('input', function () { ui.moveN = +rng.value; lab.textContent = ui.moveN + ' ships'; });
      $('panel').appendChild(rng); $('panel').appendChild(lab);
      addBtn('Move in', 'go', function () { finishConquer(); });
    } else if (g.phase === 'fortify') {
      if (ui.sel && ui.target) {
        var maxN = g.armies[ui.sel] - 1; if (ui.moveN > maxN || ui.moveN < 1) ui.moveN = maxN;
        msg = 'Move ships from ' + tn(ui.sel) + ' to ' + tn(ui.target) + '. Your turn ends afterwards.';
        var lab2 = document.createElement('span'); lab2.textContent = ui.moveN + ' ships';
        var rng2 = document.createElement('input'); rng2.type = 'range'; rng2.min = 1; rng2.max = maxN; rng2.value = ui.moveN;
        rng2.addEventListener('input', function () { ui.moveN = +rng2.value; lab2.textContent = ui.moveN + ' ships'; });
        $('panel').appendChild(rng2); $('panel').appendChild(lab2);
        addBtn('Move ships', 'go', function () {
          var r = SC.fortify(game, ui.sel, ui.target, ui.moveN);
          if (!r.ok) flash(r.why); else { clearSel(); ui.note = 'Moved ' + r.moved + ' ships.'; }
          refresh();
        });
      } else if (ui.sel) {
        msg = 'Moving from ' + tn(ui.sel) + '. Click a glowing territory of yours to send ships there.';
      } else {
        msg = nm(g.current) + ': optional last move. Click a territory with 2+ ships to move some, or just end your turn.';
      }
      addBtn('End turn', 'next', function () { SC.endTurn(game); clearSel(); refresh(); });
    } else if (g.phase === 'gameover') {
      msg = nm(g.winner) + ' wins!';
    }
    $('msg').innerHTML = msg;

    // dice
    var d = $('dice'), html = '';
    if (ui.roll) {
      var r = ui.roll, pairs = Math.min(r.atk.length, r.def.length);
      html += '<div class="diceRow"><span class="who">Attacker</span>' + r.atk.map(function (v, i) {
        return '<span class="die atk ' + (i < pairs ? (v > r.def[i] ? 'win' : 'lose') : 'lose') + '">' + v + '</span>';
      }).join('') + '</div>';
      html += '<div class="diceRow"><span class="who">Defender</span>' + r.def.map(function (v, i) {
        return '<span class="die ' + (i < pairs ? (v >= r.atk[i] ? 'win' : 'lose') : 'lose') + '">' + v + '</span>';
      }).join('') + '</div>';
    }
    html += '<div id="diceNote">' + esc(ui.note) + '</div>';
    d.innerHTML = html;

    // scoreboard
    $('board').innerHTML = g.players.map(function (pl, i) {
      var rgbp = SC.COLORS[pl.color].rgb;
      return '<div class="pl' + (i === g.current ? ' cur' : '') + (pl.alive ? '' : ' dead') + '"><i style="background:rgb(' + rgbp.join(',') + ')"></i>' +
        '<div><b>' + esc(pl.name) + (pl.ai ? ' \ud83e\udd16' : '') + '</b><br><span>' + SC.territoriesOf(g, i).length + ' terr. &middot; ' + SC.totalShips(g, i) + ' ships &middot; ' + g.hands[i].length + ' cards</span></div></div>';
    }).join('');
  }

  function doAttack(blitz) {
    var from = ui.sel, to = ui.target;
    var r = blitz ? SC.blitz(game, from, to) : SC.attack(game, from, to);
    if (!r.ok) { flash(r.why); return; }
    var last = blitz ? r.last : r;
    ui.roll = last ? { atk: last.atk, def: last.def } : null;
    if (blitz) ui.note = 'Blitz: ' + r.rounds + ' rounds. You lost ' + r.atkLoss + ', they lost ' + r.defLoss + '.';
    else ui.note = 'You lost ' + r.atkLoss + ', they lost ' + r.defLoss + '.';
    if (r.eliminated !== undefined) flash(game.players[r.eliminated].name + ' was wiped out!');
    if (game.phase === 'conquer') { ui.moveN = game.pending.max; }
    else if (game.armies[from] < 2) { clearSel(); ui.note += ' Out of ships there.'; }
    refresh();
  }

  function finishConquer() {
    var from = game.pending.from;
    SC.moveIn(game, ui.moveN);
    ui.target = null;
    if (game.phase === 'attack' && game.armies[from] >= 2 && SC.canAttackFrom(game, from)) { ui.sel = from; setCands(); }
    else clearSel();
    refresh();
  }

  var flashTimer = 0;
  function flash(text) {
    var t = $('toast'); t.textContent = text; t.hidden = false;
    clearTimeout(flashTimer); flashTimer = setTimeout(function () { t.hidden = true; }, 1800);
  }

  // Redraw everything after the state changed.
  function refresh() {
    if (game.phase !== 'attack' && game.phase !== 'fortify') clearSel();
    if (ui.sel && game.owner[ui.sel] !== game.current) clearSel();
    if (ui.sel) setCands();
    var turnChanged = game.current !== ui.lastCurrent, wasSetup = ui.lastPhase === 'setup' && game.phase === 'reinforce';
    if (turnChanged) {                               // a new player's turn
      if (ui.lastCurrent !== -1 && game.phase !== 'gameover') {
        var who = game.players[game.current];
        flash((game.lastDraw ? game.players[game.lastDraw.player].name + ' earned a card. ' : '') + (who.ai ? who.name + ' (computer)' : 'Pass to ' + who.name));
      }
      clearSel(); ui.roll = null; ui.note = ''; ui.hint = null;
    }
    if ((turnChanged || wasSetup) && game.phase === 'reinforce' && !isAI() && humans() > 1 && ui.lastCurrent !== -1) {
      $('passText').textContent = 'Pass to ' + game.players[game.current].name;
      $('pass').hidden = false;                      // hide the cards until the right player is looking
    }
    ui.lastCurrent = game.current; ui.lastPhase = game.phase;
    renderHUD();
    draw();
    if (!isAI() && SC.mustTrade(game) && $('cards').hidden && $('pass').hidden) openCards();
    scheduleAI();
    if (game.phase === 'gameover') {
      $('winText').textContent = game.players[game.winner].name;
      $('winText').style.color = 'rgb(' + SC.COLORS[game.players[game.winner].color].rgb.join(',') + ')';
      $('winner').hidden = false;
    }
  }

  // ===================================================================
  // 6. SETUP SCREEN AND START
  // ===================================================================
  var count = 2, names = SC.COLORS.map(function (c) { return c.name; });
  var kinds = ['human', 'easy', 'human', 'human', 'human', 'human'];   // who controls each colour

  function renderSetup() {
    $('countBtns').innerHTML = '';
    for (var n = 2; n <= 6; n++) {
      (function (n) {
        var b = document.createElement('button'); b.textContent = n; if (n === count) b.className = 'sel';
        b.addEventListener('click', function () { count = n; renderSetup(); });
        $('countBtns').appendChild(b);
      })(n);
    }
    $('nameRows').innerHTML = '';
    for (var i = 0; i < count; i++) {
      var row = document.createElement('div'); row.className = 'nameRow';
      row.innerHTML = '<i style="background:rgb(' + SC.COLORS[i].rgb.join(',') + ')"></i>';
      var inp = document.createElement('input'); inp.value = names[i]; inp.maxLength = 14;
      (function (i, inp) { inp.addEventListener('input', function () { names[i] = inp.value; }); })(i, inp);
      row.appendChild(inp);
      var sel = document.createElement('select');
      sel.innerHTML = '<option value="human">Human</option><option value="easy">Computer: Easy</option>';
      sel.value = kinds[i];
      (function (i, sel) { sel.addEventListener('change', function () { kinds[i] = sel.value; }); })(i, sel);
      row.appendChild(sel); $('nameRows').appendChild(row);
    }
  }

  function startGame() {
    var list = [];
    for (var i = 0; i < count; i++) list.push((names[i] || '').trim() || SC.COLORS[i].name);
    game = SC.newGame(list, null, kinds.slice(0, count).map(function (k) { return k === 'human' ? null : k; }));
    clearSel(); ui.hint = null; ui.roll = null; ui.note = ''; ui.lastCurrent = -1; ui.lastPhase = ''; ui.amount = 1;
    clearTimeout(aiTimer);
    $('setup').hidden = true; $('winner').hidden = true; $('pass').hidden = true; $('cards').hidden = true;
    refresh();
    flash(game.players[game.current].name + ' places first');
  }

  $('startBtn').addEventListener('click', startGame);
  $('againBtn').addEventListener('click', function () { $('winner').hidden = true; $('setup').hidden = false; });
  $('helpBtn').addEventListener('click', function () { $('help').hidden = false; });
  $('helpClose').addEventListener('click', function () { $('help').hidden = true; });
  window.addEventListener('resize', resize);
  $('namesBtn').addEventListener('click', function () {
    ui.names = !ui.names; $('namesBtn').textContent = 'Names: ' + (ui.names ? 'on' : 'off'); draw();
  });
  $('passBtn').addEventListener('click', function () { $('pass').hidden = true; scheduleAI(); if (SC.mustTrade(game)) openCards(); });

  // ===================================================================
  // 7. CARDS WINDOW
  // ===================================================================
  var CARD_ICONS = ['\ud83d\udef0\ufe0f', '\ud83e\udd16', '\ud83d\ude80', '\u2604\ufe0f'];   // probe, rover, rocket, comet

  function openCards() {
    if (!game || isAI()) return;
    ui.picked = []; renderCards(); $('cards').hidden = false;
  }

  function renderCards() {
    var hand = game.hands[game.current], must = SC.mustTrade(game);
    var info = 'Next trade-in is worth <b>' + SC.tradeValue(game) + '</b> ships. A set is 3 of a kind or one of each; a Comet counts as anything. ';
    info += SC.canTradePhase(game) ? 'Own a territory on a traded card and it gets +2 ships.' : 'You can trade while reinforcing.';
    if (must) info += ' <b style="color:#ff9a8a">You must trade now.</b>';
    $('cardInfo').innerHTML = info;
    var box = $('hand'); box.innerHTML = '';
    if (!hand.length) box.innerHTML = '<span class="note">No cards yet. Capture a territory during your turn to earn one.</span>';
    hand.forEach(function (c, i) {
      var d = document.createElement('div');
      d.className = 'cardface t' + c.type + (ui.picked.indexOf(i) >= 0 ? ' picked' : '');
      var mineOwn = c.terr && game.owner[c.terr] === game.current;
      d.innerHTML = '<div class="ico">' + CARD_ICONS[c.type] + '</div><b>' + SC.CARD_TYPES[c.type] + '</b><small>' +
        (c.terr ? MAP.terrs[c.terr].name : 'Wild card') + '</small><small>' + (mineOwn ? '\u2605 yours: +2' : '') + '</small>';
      d.addEventListener('click', function () {
        var at = ui.picked.indexOf(i);
        if (at >= 0) ui.picked.splice(at, 1); else if (ui.picked.length < 3) ui.picked.push(i);
        renderCards();
      });
      box.appendChild(d);
    });
    var ok = ui.picked.length === 3 && SC.isSet(ui.picked.map(function (i) { return hand[i]; })) && SC.canTradePhase(game);
    $('tradeBtn').disabled = !ok;
    $('tradeBtn').textContent = ok ? 'Trade for ' + SC.tradeValue(game) + ' ships' : 'Pick a set of 3';
    $('cardsClose').disabled = must;
  }

  $('cardsBtn').addEventListener('click', openCards);
  $('cardsClose').addEventListener('click', function () { if (!SC.mustTrade(game)) $('cards').hidden = true; });
  $('tradeBtn').addEventListener('click', function () {
    var r = SC.trade(game, ui.picked);
    if (!r.ok) { flash(r.why); return; }
    ui.picked = [];
    flash('+' + r.value + ' ships' + (r.bonusTerr ? ' (and +2 on ' + MAP.terrs[r.bonusTerr].name + ')' : ''));
    renderCards();
    if (!SC.mustTrade(game) && !SC.findSet(game.hands[game.current])) $('cards').hidden = true;
    refresh();
  });

  // ===================================================================
  // 8. COMPUTER PLAYERS: one action at a time so you can watch
  // ===================================================================
  var aiTimer = 0, aiLast = '';
  function scheduleAI() {
    clearTimeout(aiTimer);
    if (!game || game.phase === 'gameover' || !isAI()) return;
    var delay = ui.fast ? 60 : (aiLast === 'attack' ? 1100 : aiLast === 'place' ? 380 : 450);
    aiTimer = setTimeout(aiStep, delay);
  }
  function aiStep() {
    if (!game || !isAI()) return;
    var wasPhase = game.phase;
    var r = SC.AI.step(game);
    aiLast = r.kind;
    ui.hint = null;
    if (r.kind === 'attack') {
      ui.hint = { from: r.from, to: r.to };
      ui.roll = r.roll ? { atk: r.roll.atk, def: r.roll.def } : null;
      ui.note = r.text;
      if (r.eliminated !== undefined) flash(game.players[r.eliminated].name + ' was wiped out!');
    } else if (r.text) ui.note = r.text;
    refresh();
  }

  // ---- start up ----
  MAP.zones.forEach(buildPlanet);
  renderSetup();
  resize();
})();
