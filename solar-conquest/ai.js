// ai.js - the computer players.
//
// A computer player uses the SAME rules as a human (rules.js). The screen asks it for
// ONE action at a time (SC.AI.step), so you can watch it play instead of everything
// flashing past. Each step does one thing and says what it did.
//
// Skill levels are just a table of "knobs". Right now there is only Easy; Medium, Hard
// and Brutal will be new rows (and a few smarter choices) added later.
(function () {
  var SC = window.SC, MAP = SC.MAP;

  var LEVELS = {
    easy: {
      label: 'Easy',
      attackTries: [2, 4],     // attacks 2 to 4 times each turn
      needEdge: 0,             // only attacks when it has at least this many MORE ships than the target
      keepHome: 2,             // blitz stops once it has fewer than this many ships (1 stays home)
      focusChance: 0.7,        // how often it attacks with its biggest stack at the weakest neighbour (else random)
      moveShare: 0.5,          // after capturing, moves this share of its spare ships forward
      stackChance: 0.6,        // how often it reinforces its strongest border territory (else random)
      fortify: false           // never bothers to fortify
    }
  };
  SC.AI = { levels: LEVELS };

  function rand(n) { return Math.floor(Math.random() * n); }
  function between(a, b) { return a + rand(b - a + 1); }

  function mine(state) { return SC.territoriesOf(state, state.current); }

  // ---- one action ----
  // Returns what happened: { kind, text, ... } so the screen can show it.
  SC.AI.step = function (state) {
    var p = state.players[state.current];
    var lv = LEVELS[p.ai] || LEVELS.easy;
    var me = state.current;

    // Cards first: trade when forced to (Easy does not plan its trades).
    if (SC.canTradePhase(state) && (SC.mustTrade(state) || (state.hands[me].length >= 3 && state.phase === 'reinforce'))) {
      var set = SC.findSet(state.hands[me]);
      if (set) {
        var r = SC.trade(state, set);
        if (r.ok) return { kind: 'trade', text: p.name + ' traded cards for ' + r.value + ' ships.' };
      }
    }

    if (state.phase === 'setup' || state.phase === 'reinforce' || (state.phase === 'attack' && state.pool > 0)) {
      var list = mine(state).filter(function (id) { return SC.isBorder(state, id); });
      if (!list.length) list = mine(state);
      var id = list[rand(list.length)];
      if (Math.random() < lv.stackChance) {            // often: pile onto its strongest front line
        list.forEach(function (t) { if (state.armies[t] > state.armies[id]) id = t; });
      }
      var n = Math.min(SC.placeable(state), 3);
      var res = SC.place(state, id, n);
      return { kind: 'place', id: id, text: p.name + ' placed ' + res.placed + ' ship' + (res.placed === 1 ? '' : 's') + '.' };
    }

    if (state.phase === 'conquer') {
      var pd = state.pending;
      var mv = SC.moveIn(state, pd.min + Math.floor((pd.max - pd.min) * lv.moveShare));
      return { kind: 'moveIn', text: p.name + ' moved in ' + mv.moved + '.' };
    }

    if (state.phase === 'attack') {
      if (!state.aiTurn || state.aiTurn.turn !== state.turn) {
        state.aiTurn = { turn: state.turn, tries: between(lv.attackTries[0], lv.attackTries[1]) };
      }
      var options = [];
      mine(state).forEach(function (from) {
        if (state.armies[from] < 3) return;
        SC.targetsFrom(state, from).forEach(function (to) {
          if (state.armies[from] - state.armies[to] >= lv.needEdge) options.push([from, to]);
        });
      });
      if (state.aiTurn.tries > 0 && options.length) {
        state.aiTurn.tries--;
        var o = options[rand(options.length)];
        if (Math.random() < lv.focusChance) {
          options.forEach(function (c) {
            var better = state.armies[c[0]] > state.armies[o[0]] ||
              (state.armies[c[0]] === state.armies[o[0]] && state.armies[c[1]] < state.armies[o[1]]);
            if (better) o = c;
          });
        }
        var b = SC.blitz(state, o[0], o[1], null, lv.keepHome);
        var out = { kind: 'attack', from: o[0], to: o[1], roll: b.last, conquered: b.conquered, eliminated: b.eliminated,
          text: p.name + ' attacked ' + MAP.terrs[o[1]].name + (b.conquered ? ' and captured it!' : ' but did not capture it.') };
        return out;
      }
      SC.endAttack(state);
      return { kind: 'endAttack', text: '' };
    }

    if (state.phase === 'fortify') {
      SC.endTurn(state);
      return { kind: 'endTurn', text: '' };
    }
    return { kind: 'none', text: '' };
  };
})();
