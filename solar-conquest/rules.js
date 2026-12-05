// rules.js - the RULES of Solar Conquest. No drawing and no buttons in here.
//
// Why keep it separate? The computer players (coming later) can use these same
// functions to decide their moves, and a fancier screen can replace the drawing
// without touching a single rule.
//
// The whole game lives in one "state" object. Every action below changes it and
// returns { ok: true, ... } or { ok: false, why: '...' } so the screen can explain
// a refused move in plain words.
//
// Turn flow:  setup  ->  reinforce -> attack -> (conquer) -> fortify -> next player
(function () {
  var SC = window.SC;
  var MAP = SC.MAP;

  SC.COLORS = [
    { name: 'Red', rgb: [229, 72, 77] },
    { name: 'Blue', rgb: [62, 123, 250] },
    { name: 'Green', rgb: [48, 164, 108] },
    { name: 'Yellow', rgb: [245, 197, 24] },
    { name: 'Purple', rgb: [150, 90, 205] },
    { name: 'Orange', rgb: [247, 120, 30] }
  ];

  // Starting ships per player, by number of players (same numbers as Risk).
  SC.START = { 2: 40, 3: 35, 4: 30, 5: 25, 6: 20 };
  // Cards: one for each territory (3 kinds in rotation) plus 2 wild Comets.
  SC.CARD_TYPES = ['Probe', 'Rover', 'Rocket', 'Comet'];
  var TRADE_VALUES = [4, 6, 8, 10, 12, 15];   // then +5 each time after that

  var SETUP_CHUNK = 5;   // during setup you place up to 5 ships, then it's the next player's go

  function pick(rng) { return (rng || Math.random)(); }

  function shuffle(list, rng) {
    var a = list.slice();
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(pick(rng) * (i + 1));
      var t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }

  function say(state, text) {
    state.log.push(text);
    if (state.log.length > 80) state.log.shift();
  }

  function fail(why) { return { ok: false, why: why }; }

  // ---- Making a game ----
  // names: ['Mia', 'Sam', ...] (2 to 6 players). Territories are dealt out evenly
  // at random; every territory starts with 1 ship.
  // kinds: optional list like [null, 'easy', 'easy'] - null is a human, otherwise the
  // computer level for that player.
  SC.newGame = function (names, rng, kinds) {
    var n = names.length;
    var state = {
      players: names.map(function (nm, i) {
        return { name: nm, color: i, alive: true, reserve: 0, ai: (kinds && kinds[i]) || null };
      }),
      hands: names.map(function () { return []; }), deck: [], discard: [],
      tradeCount: 0, forced: false, lastDraw: null,
      owner: {}, armies: {}, placed: {},
      phase: 'setup', current: 0, pool: 0, setupLeft: SETUP_CHUNK,
      conquered: false, earnedCard: false, pending: null, winner: null, turn: 1,
      log: []
    };
    var cards = MAP.order.map(function (id, i) { return { type: i % 3, terr: id }; });
    cards.push({ type: 3, terr: null }, { type: 3, terr: null });
    state.deck = shuffle(cards, rng);
    shuffle(MAP.order, rng).forEach(function (id, i) {
      state.owner[id] = i % n;
      state.armies[id] = 1;
    });
    state.players.forEach(function (p, i) {
      p.reserve = SC.START[n] - SC.territoriesOf(state, i).length;
    });
    state.current = Math.floor(pick(rng) * n);
    state.firstPlayer = state.current;   // whoever places first also takes the first real turn
    say(state, 'Territories dealt. ' + state.players[state.current].name + ' places first.');
    return state;
  };

  SC.territoriesOf = function (state, p) {
    return MAP.order.filter(function (id) { return state.owner[id] === p; });
  };

  SC.totalShips = function (state, p) {
    var sum = 0;
    SC.territoriesOf(state, p).forEach(function (id) { sum += state.armies[id]; });
    return sum;
  };

  // Zones where one player owns every territory -> [{zone, bonus}]
  SC.zonesHeldBy = function (state, p) {
    return MAP.zones.filter(function (z) {
      return z.territories.every(function (t) { return state.owner[t.id] === p; });
    });
  };

  // New ships at the start of your turn: territories / 3 (at least 3) + zone bonuses.
  SC.reinforcementsFor = function (state, p) {
    var base = Math.max(3, Math.floor(SC.territoriesOf(state, p).length / 3));
    var bonus = 0;
    SC.zonesHeldBy(state, p).forEach(function (z) { bonus += z.bonus; });
    return base + bonus;
  };

  SC.isBorder = function (state, id) {
    return MAP.adj[id].some(function (o) { return state.owner[o] !== state.owner[id]; });
  };

  // ---- Placing ships (setup and reinforce phases) ----
  function placeable(state) {
    return state.phase === 'setup' ? Math.min(state.setupLeft, state.players[state.current].reserve)
      : (state.phase === 'reinforce' || state.phase === 'attack') ? state.pool : 0;
  }
  SC.placeable = placeable;

  SC.place = function (state, id, n) {
    var okPhase = state.phase === 'setup' || state.phase === 'reinforce' || (state.phase === 'attack' && state.pool > 0);
    if (!okPhase) return fail('You can\'t place ships right now.');
    if (SC.mustTrade(state)) return fail('Trade in some cards first: you are holding too many.');
    if (state.owner[id] !== state.current) return fail('Place ships on your own territories.');
    n = Math.min(n, placeable(state));
    if (n < 1) return fail('No ships left to place.');
    state.armies[id] += n;
    state.placed[id] = (state.placed[id] || 0) + n;
    if (state.phase === 'setup') {
      state.players[state.current].reserve -= n;
      state.setupLeft -= n;
      if (state.setupLeft <= 0 || state.players[state.current].reserve <= 0) advanceSetup(state);
    } else {
      state.pool -= n;
      if (state.pool <= 0 && state.phase === 'reinforce') { state.phase = 'attack'; state.placed = {}; say(state, state.players[state.current].name + ' is ready to attack.'); }
      else if (state.pool <= 0) state.placed = {};
    }
    return { ok: true, placed: n };
  };

  // Take back one ship placed THIS turn (right-click on the map).
  SC.unplace = function (state, id) {
    if (state.phase !== 'setup' && state.phase !== 'reinforce') return fail('Nothing to take back.');
    if (state.owner[id] !== state.current || !state.placed[id]) return fail('You only get back ships placed this turn.');
    state.armies[id] -= 1; state.placed[id] -= 1;
    if (state.phase === 'setup') { state.players[state.current].reserve += 1; state.setupLeft += 1; }
    else state.pool += 1;
    return { ok: true };
  };

  // Setup: after your chunk it is the next player with ships left to place.
  function advanceSetup(state) {
    state.placed = {};
    var n = state.players.length;
    for (var i = 1; i <= n; i++) {
      var p = (state.current + i) % n;
      if (state.players[p].reserve > 0) {
        state.current = p; state.setupLeft = SETUP_CHUNK; return;
      }
    }
    // Everyone has placed everything: the real game starts.
    say(state, 'Setup done. The battle for the solar system begins!');
    startTurn(state, state.firstPlayer);
  }

  function startTurn(state, p) {
    state.current = p; state.phase = 'reinforce';
    state.pool = SC.reinforcementsFor(state, p);
    state.conquered = false; state.earnedCard = false; state.pending = null; state.placed = {};
    say(state, state.players[p].name + ' gets ' + state.pool + ' new ships.');
  }

  // Computer or lazy-human helper: place everything for the current player,
  // favouring territories that touch an enemy.
  SC.autoPlace = function (state, rng) {
    var guard = 500;
    while ((state.phase === 'setup' || state.phase === 'reinforce') && guard-- > 0) {
      var me = state.current;
      var mine = SC.territoriesOf(state, me);
      var border = mine.filter(function (id) { return SC.isBorder(state, id); });
      var list = border.length ? border : mine;
      var id = list[Math.floor(pick(rng) * list.length)];
      var before = state.phase;
      SC.place(state, id, 1);
      if (state.phase !== before || state.current !== me) break;   // chunk or turn finished
    }
  };

  // ---- Attacking ----
  SC.targetsFrom = function (state, id) {
    if (state.owner[id] !== state.current || state.armies[id] < 2) return [];
    return MAP.adj[id].filter(function (o) { return state.owner[o] !== state.current; });
  };

  SC.canAttackFrom = function (state, id) { return SC.targetsFrom(state, id).length > 0; };

  function roll(count, rng) {
    var d = [];
    for (var i = 0; i < count; i++) d.push(1 + Math.floor(pick(rng) * 6));
    return d.sort(function (a, b) { return b - a; });
  }

  // One round of dice. Attacker rolls up to 3 dice (always leaving 1 ship behind),
  // the defender up to 2. Highest vs highest, second vs second. TIES GO TO THE DEFENDER.
  SC.attack = function (state, from, to, rng) {
    if (state.phase !== 'attack') return fail('It isn\'t the attack phase.');
    if (state.owner[from] !== state.current) return fail('Attack from one of your own territories.');
    if (state.owner[to] === state.current) return fail('You can\'t attack your own territory.');
    if (MAP.adj[from].indexOf(to) < 0) return fail('Those two aren\'t connected by a lane.');
    if (state.armies[from] < 2) return fail('You need at least 2 ships to attack (1 must stay home).');
    if (SC.mustTrade(state) || state.pool > 0) return fail('Trade in cards and place your bonus ships first.');

    var atkDice = Math.min(3, state.armies[from] - 1);
    var defDice = Math.min(2, state.armies[to]);
    var a = roll(atkDice, rng), d = roll(defDice, rng);
    var atkLoss = 0, defLoss = 0;
    for (var i = 0; i < Math.min(a.length, d.length); i++) {
      if (a[i] > d[i]) defLoss++; else atkLoss++;
    }
    state.armies[from] -= atkLoss;
    state.armies[to] -= defLoss;
    var result = { ok: true, atk: a, def: d, atkLoss: atkLoss, defLoss: defLoss, conquered: false, atkDice: atkDice };

    if (state.armies[to] <= 0) {
      var loser = state.owner[to];
      state.owner[to] = state.current;
      state.armies[to] = 0;
      state.conquered = true; state.earnedCard = true;   // one card per turn (cards come in the next step)
      state.phase = 'conquer';
      state.pending = { from: from, to: to, min: Math.min(atkDice, state.armies[from] - 1), max: state.armies[from] - 1 };
      result.conquered = true;
      say(state, state.players[state.current].name + ' captured ' + MAP.terrs[to].name + '!');
      if (SC.territoriesOf(state, loser).length === 0) {
        state.players[loser].alive = false;
        result.eliminated = loser;
        // The winner takes every card the wiped-out player was holding.
        state.hands[state.current] = state.hands[state.current].concat(state.hands[loser]);
        state.hands[loser] = [];
        say(state, state.players[loser].name + ' has been wiped out!');
      }
    }
    return result;
  };

  // Keep rolling until the territory falls or the attacker is down to 1 ship.
  // (stopAt: optionally stop when the attacker has fewer than this many ships.)
  SC.blitz = function (state, from, to, rng, stopAt) {
    var total = { ok: true, rounds: 0, atkLoss: 0, defLoss: 0, conquered: false, last: null };
    while (state.phase === 'attack' && state.armies[from] >= Math.max(2, stopAt || 2) && state.owner[to] !== state.current) {
      var r = SC.attack(state, from, to, rng);
      if (!r.ok) return r;
      total.rounds++; total.atkLoss += r.atkLoss; total.defLoss += r.defLoss; total.last = r;
      if (r.conquered) { total.conquered = true; total.eliminated = r.eliminated; break; }
    }
    return total;
  };

  // After capturing, move ships into the new territory (at least as many as dice rolled).
  SC.moveIn = function (state, n) {
    if (state.phase !== 'conquer') return fail('Nothing to move in.');
    var p = state.pending;
    n = Math.max(p.min, Math.min(p.max, n));
    state.armies[p.from] -= n;
    state.armies[p.to] += n;
    state.pending = null;
    // Did that capture end the game?
    var me = state.current;
    if (SC.territoriesOf(state, me).length === MAP.order.length) {
      state.phase = 'gameover'; state.winner = me;
      say(state, state.players[me].name + ' rules the solar system!');
    } else {
      state.phase = 'attack';
      if (state.hands[me].length >= 6) state.forced = true;   // took lots of cards: must trade now
    }
    return { ok: true, moved: n };
  };

  SC.endAttack = function (state) {
    if (state.phase !== 'attack') return fail('It isn\'t the attack phase.');
    if (SC.mustTrade(state) || state.pool > 0) return fail('Trade in cards and place your bonus ships first.');
    state.phase = 'fortify';
    return { ok: true };
  };

  // ---- Fortify: one move of ships along a chain of YOUR territories ----
  SC.connectedOwn = function (state, from) {
    var me = state.owner[from], seen = {}, stack = [from], out = [];
    seen[from] = true;
    while (stack.length) {
      var cur = stack.pop();
      MAP.adj[cur].forEach(function (o) {
        if (!seen[o] && state.owner[o] === me) { seen[o] = true; out.push(o); stack.push(o); }
      });
    }
    return out;
  };

  SC.fortify = function (state, from, to, n) {
    if (state.phase !== 'fortify') return fail('It isn\'t the fortify phase.');
    if (state.owner[from] !== state.current || state.owner[to] !== state.current) return fail('Both must be yours.');
    if (SC.connectedOwn(state, from).indexOf(to) < 0) return fail('There is no chain of your territories between them.');
    n = Math.min(n, state.armies[from] - 1);
    if (n < 1) return fail('You must leave 1 ship behind.');
    state.armies[from] -= n; state.armies[to] += n;
    say(state, state.players[state.current].name + ' moved ' + n + ' ships to ' + MAP.terrs[to].name + '.');
    SC.endTurn(state);
    return { ok: true, moved: n };
  };

  SC.endTurn = function (state) {
    if (state.phase !== 'fortify' && state.phase !== 'attack') return fail('You can\'t end the turn yet.');
    if (state.pool > 0 || SC.mustTrade(state)) return fail('Place your bonus ships first.');
    state.lastDraw = null;
    if (state.earnedCard) {                      // captured something this turn: draw a card
      var card = drawCard(state);
      if (card) {
        state.hands[state.current].push(card);
        state.lastDraw = { player: state.current };
        say(state, state.players[state.current].name + ' earned a card.');
      }
    }
    var n = state.players.length;
    for (var i = 1; i <= n; i++) {
      var p = (state.current + i) % n;
      if (state.players[p].alive) { state.turn++; startTurn(state, p); return { ok: true, next: p }; }
    }
    return fail('No players left.');
  };
  // ---- Cards ----
  function drawCard(state) {
    if (!state.deck.length && state.discard.length) { state.deck = shuffle(state.discard); state.discard = []; }
    return state.deck.pop() || null;
  }

  // A set is 3 of the same kind, or one of each kind, and a Comet counts as anything.
  SC.isSet = function (cards) {
    if (cards.length !== 3) return false;
    if (cards.some(function (c) { return c.type === 3; })) return true;
    var t = cards.map(function (c) { return c.type; });
    var same = t[0] === t[1] && t[1] === t[2];
    var diff = t[0] !== t[1] && t[1] !== t[2] && t[0] !== t[2];
    return same || diff;
  };

  // Find any tradeable set in a hand -> [i, j, k] or null (prefers sets without Comets).
  SC.findSet = function (hand) {
    for (var pass = 0; pass < 2; pass++) {
      for (var i = 0; i < hand.length; i++) for (var j = i + 1; j < hand.length; j++) for (var k = j + 1; k < hand.length; k++) {
        var trio = [hand[i], hand[j], hand[k]];
        var wilds = trio.filter(function (c) { return c.type === 3; }).length;
        if ((pass === 0 && wilds === 0 || pass === 1) && SC.isSet(trio)) return [i, j, k];
      }
    }
    return null;
  };

  // Ships you'd get for the NEXT trade-in: 4, 6, 8, 10, 12, 15, then +5 each time.
  SC.tradeValue = function (state) {
    var n = state.tradeCount;
    return n < TRADE_VALUES.length ? TRADE_VALUES[n] : 15 + 5 * (n - 5);
  };

  SC.canTradePhase = function (state) {
    return state.phase === 'reinforce' || (state.phase === 'attack' && state.forced);
  };

  // Holding 5+ cards at the start of your turn (or 6+ after wiping someone out)
  // means you MUST trade before you can do anything else.
  SC.mustTrade = function (state) {
    var h = state.hands[state.current];
    if (!h) return false;
    if (state.phase === 'reinforce') return h.length >= 5;
    return state.phase === 'attack' && state.forced && h.length >= 5;
  };

  // Trade 3 cards (given as positions in your hand) for ships. If you own a territory
  // shown on one of the cards, that territory gets 2 extra ships.
  SC.trade = function (state, idxs) {
    if (!SC.canTradePhase(state)) return fail('You can only trade cards while reinforcing.');
    var hand = state.hands[state.current];
    var uniq = idxs.filter(function (v, i) { return idxs.indexOf(v) === i && hand[v]; });
    if (uniq.length !== 3) return fail('Pick exactly 3 cards.');
    var cards = uniq.map(function (i) { return hand[i]; });
    if (!SC.isSet(cards)) return fail('A set is 3 of the same kind, or one of each kind. A Comet counts as anything.');
    var value = SC.tradeValue(state), bonusTerr = null;
    cards.forEach(function (c) { if (!bonusTerr && c.terr && state.owner[c.terr] === state.current) bonusTerr = c.terr; });
    uniq.sort(function (a, b) { return b - a; }).forEach(function (i) { state.discard.push(hand.splice(i, 1)[0]); });
    state.tradeCount++;
    state.pool += value;
    if (bonusTerr) state.armies[bonusTerr] += 2;
    if (state.forced && hand.length < 5) state.forced = false;
    say(state, state.players[state.current].name + ' traded cards for ' + value + ' ships' + (bonusTerr ? ' (+2 on ' + MAP.terrs[bonusTerr].name + ')' : '') + '.');
    return { ok: true, value: value, bonusTerr: bonusTerr };
  };
})();
