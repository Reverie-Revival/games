// map.js - the Solar Conquest map.
//
// This file is just DATA plus one helper. It knows nothing about drawing or rules.
//   - A "zone" is like a continent: a planet (or a belt of rocks). Owning every
//     territory in a zone gives a bonus of extra ships each turn.
//   - A "territory" is a piece of a zone: a moon, a famous landmark, a continent.
//   - Territories that touch inside a zone are worked out automatically from the
//     shapes (see "borders" below). Links BETWEEN zones are listed by hand.
//
// Positions: x, y, r are in "map units" on a 2400 x 1100 map. A territory's seed
// (su, sv) is a spot inside its planet, as a fraction of the radius (-1 to 1).
// Each territory owns every spot that is closest to its seed. That makes patches.
(function () {
  var W = 2400, H = 1100;

  var zones = [
    { id: 'mercury', name: 'Mercury', bonus: 2, kind: 'planet', x: 260, y: 400, r: 85,
      glow: [255, 190, 130], base: [150, 140, 130], territories: [
        { id: 'caloris', name: 'Caloris Basin', su: -0.45, sv: -0.1 },
        { id: 'polar', name: 'Polar Craters', su: 0.15, sv: -0.55 },
        { id: 'scarp', name: 'Discovery Scarp', su: 0.25, sv: 0.45 }
      ] },
    { id: 'venus', name: 'Venus', bonus: 2, kind: 'planet', x: 480, y: 810, r: 105,
      glow: [255, 215, 120], base: [200, 160, 90], territories: [
        { id: 'maxwell', name: 'Maxwell Montes', su: -0.45, sv: -0.4 },
        { id: 'aphrodite', name: 'Aphrodite Terra', su: 0.5, sv: -0.3 },
        { id: 'beta', name: 'Beta Regio', su: -0.4, sv: 0.5 },
        { id: 'lakshmi', name: 'Lakshmi Plateau', su: 0.45, sv: 0.45 }
      ] },
    { id: 'earth', name: 'Earth', bonus: 4, kind: 'planet', x: 700, y: 380, r: 140,
      glow: [120, 190, 255], base: [70, 130, 200], territories: [
        { id: 'namerica', name: 'North America', su: -0.6, sv: -0.25 },
        { id: 'samerica', name: 'South America', su: -0.4, sv: 0.55 },
        { id: 'europe', name: 'Europe', su: 0.0, sv: -0.6 },
        { id: 'africa', name: 'Africa', su: 0.05, sv: 0.2 },
        { id: 'asia', name: 'Asia', su: 0.62, sv: -0.2 },
        { id: 'moon', name: 'The Moon', su: 0.6, sv: 0.6 }
      ] },
    { id: 'mars', name: 'Mars', bonus: 3, kind: 'planet', x: 950, y: 830, r: 105,
      glow: [255, 140, 100], base: [190, 100, 70], territories: [
        { id: 'olympus', name: 'Olympus Mons', su: -0.45, sv: -0.4 },
        { id: 'valles', name: 'Valles Marineris', su: 0.0, sv: 0.05 },
        { id: 'hellas', name: 'Hellas Basin', su: 0.5, sv: 0.4 },
        { id: 'phobos', name: 'Phobos', su: 0.55, sv: -0.4 },
        { id: 'deimos', name: 'Deimos', su: -0.5, sv: 0.5 }
      ] },
    { id: 'belt', name: 'Asteroid Belt', bonus: 3, kind: 'belt', x: 1180, y: 400, r: 115,
      glow: [200, 190, 170], base: [140, 130, 120], territories: [
        { id: 'ceres', name: 'Ceres', su: -0.5, sv: -0.2 },
        { id: 'vesta', name: 'Vesta', su: 0.0, sv: -0.55 },
        { id: 'pallas', name: 'Pallas', su: 0.5, sv: -0.1 },
        { id: 'hygiea', name: 'Hygiea', su: -0.05, sv: 0.5 }
      ] },
    { id: 'jupiter', name: 'Jupiter', bonus: 5, kind: 'planet', x: 1450, y: 810, r: 170,
      glow: [255, 200, 150], base: [200, 150, 110], territories: [
        { id: 'redspot', name: 'Great Red Spot', su: 0.1, sv: 0.2 },
        { id: 'io', name: 'Io', su: -0.55, sv: -0.45 },
        { id: 'europa', name: 'Europa', su: 0.3, sv: -0.6 },
        { id: 'ganymede', name: 'Ganymede', su: 0.65, sv: 0.0 },
        { id: 'callisto', name: 'Callisto', su: -0.5, sv: 0.4 }
      ] },
    { id: 'saturn', name: 'Saturn', bonus: 4, kind: 'planet', x: 1720, y: 380, r: 140, rings: true,
      glow: [255, 230, 160], base: [210, 190, 130], territories: [
        { id: 'titan', name: 'Titan', su: -0.55, sv: -0.1 },
        { id: 'enceladus', name: 'Enceladus', su: -0.1, sv: -0.6 },
        { id: 'rhea', name: 'Rhea', su: 0.5, sv: -0.35 },
        { id: 'iapetus', name: 'Iapetus', su: 0.5, sv: 0.4 },
        { id: 'ringgap', name: 'Ring Gap', su: -0.1, sv: 0.45 }
      ] },
    { id: 'uranus', name: 'Uranus', bonus: 2, kind: 'planet', x: 1980, y: 810, r: 100,
      glow: [150, 240, 240], base: [120, 200, 210], territories: [
        { id: 'titania', name: 'Titania', su: -0.5, sv: -0.2 },
        { id: 'oberon', name: 'Oberon', su: 0.5, sv: -0.2 },
        { id: 'miranda', name: 'Miranda', su: 0.0, sv: 0.55 }
      ] },
    { id: 'neptune', name: 'Neptune', bonus: 2, kind: 'planet', x: 2200, y: 380, r: 95,
      glow: [120, 150, 255], base: [60, 90, 200], territories: [
        { id: 'triton', name: 'Triton', su: -0.5, sv: -0.2 },
        { id: 'nereid', name: 'Nereid', su: 0.5, sv: -0.3 },
        { id: 'darkspot', name: 'Great Dark Spot', su: 0.0, sv: 0.5 }
      ] },
    { id: 'kuiper', name: 'Kuiper Belt', bonus: 3, kind: 'belt', x: 2215, y: 920, r: 100,
      glow: [190, 200, 230], base: [130, 140, 160], territories: [
        { id: 'pluto', name: 'Pluto', su: -0.5, sv: -0.2 },
        { id: 'charon', name: 'Charon', su: -0.05, sv: -0.55 },
        { id: 'eris', name: 'Eris', su: 0.5, sv: 0.0 },
        { id: 'sedna', name: 'Sedna', su: 0.0, sv: 0.5 }
      ] }
  ];

  // Links BETWEEN zones (ship lanes). The third item 'sling' marks the long
  // "Sun Slingshot" lane from Mercury all the way out to Neptune.
  var crossLinks = [
    ['scarp', 'maxwell'],          // Mercury - Venus
    ['caloris', 'namerica'],       // Mercury - Earth
    ['polar', 'nereid', 'sling'],  // Mercury - Neptune (Sun Slingshot)
    ['aphrodite', 'samerica'],     // Venus - Earth
    ['lakshmi', 'deimos'],         // Venus - Mars
    ['moon', 'phobos'],            // Earth - Mars (via the Moon)
    ['africa', 'olympus'],         // Earth - Mars
    ['asia', 'ceres'],             // Earth - Asteroid Belt
    ['phobos', 'hygiea'],          // Mars - Asteroid Belt
    ['hellas', 'callisto'],        // Mars - Jupiter
    ['pallas', 'europa'],          // Asteroid Belt - Jupiter
    ['hygiea', 'io'],              // Asteroid Belt - Jupiter
    ['ganymede', 'titan'],         // Jupiter - Saturn
    ['europa', 'enceladus'],       // Jupiter - Saturn
    ['ganymede', 'titania'],       // Jupiter - Uranus
    ['iapetus', 'oberon'],         // Saturn - Uranus
    ['rhea', 'triton'],            // Saturn - Neptune
    ['oberon', 'triton'],          // Uranus - Neptune
    ['darkspot', 'pluto'],         // Neptune - Kuiper Belt
    ['miranda', 'sedna']           // Uranus - Kuiper Belt
  ];

  // Which territory owns the spot (u, v) inside a zone? The closest seed wins.
  // A little wobble (sin/cos) makes the borders wavy instead of dead straight.
  function nearest(zone, u, v) {
    var best = -1, bestD = 1e9, wob = 0.06 * zone.r;
    for (var i = 0; i < zone.territories.length; i++) {
      var t = zone.territories[i];
      var dx = u - t.su * zone.r, dy = v - t.sv * zone.r;
      var d = Math.sqrt(dx * dx + dy * dy) +
        wob * Math.sin(u * 0.045 + i * 2.1 + v * 0.03) +
        wob * Math.cos(v * 0.04 - i * 1.3 + u * 0.02);
      if (d < bestD) { bestD = d; best = i; }
    }
    return best;
  }

  // ---- Build lookup tables ----
  var terrs = {};   // id -> territory object
  var order = [];   // all territory ids in a fixed order
  var adj = {};     // id -> list of neighbour ids
  var linkList = []; // [idA, idB, kind] for drawing

  zones.forEach(function (z) {
    z.territories.forEach(function (t) {
      if (terrs[t.id]) throw new Error('Duplicate territory id ' + t.id);
      t.zone = z.id;
      terrs[t.id] = t;
      order.push(t.id);
      adj[t.id] = [];
    });
  });

  function link(a, b, kind) {
    if (!terrs[a] || !terrs[b]) throw new Error('Bad link ' + a + ' - ' + b);
    if (adj[a].indexOf(b) < 0) { adj[a].push(b); adj[b].push(a); linkList.push([a, b, kind || 'lane']); }
  }

  // Borders inside each zone: walk across the planet in small steps. Wherever two
  // neighbouring spots belong to different territories, those two territories touch.
  zones.forEach(function (z) {
    var step = 5, counts = {};
    function mark(a, b) {
      if (a === b) return;
      var k = Math.min(a, b) + ',' + Math.max(a, b);
      counts[k] = (counts[k] || 0) + 1;
    }
    for (var u = -z.r; u <= z.r; u += step) {
      for (var v = -z.r; v <= z.r; v += step) {
        if (u * u + v * v > z.r * z.r) continue;
        var a = nearest(z, u, v);
        if ((u + step) * (u + step) + v * v <= z.r * z.r) mark(a, nearest(z, u + step, v));
        if (u * u + (v + step) * (v + step) <= z.r * z.r) mark(a, nearest(z, u, v + step));
      }
    }
    Object.keys(counts).forEach(function (k) {
      if (counts[k] >= 2) {               // a real shared border, not just a corner
        var p = k.split(',');
        link(z.territories[+p[0]].id, z.territories[+p[1]].id, 'inner');
      }
    });
  });

  crossLinks.forEach(function (l) { link(l[0], l[1], l[2] || 'lane'); });

  window.SC = window.SC || {};
  window.SC.MAP = {
    width: W, height: H, zones: zones, terrs: terrs, order: order,
    adj: adj, links: linkList, nearest: nearest
  };
})();
