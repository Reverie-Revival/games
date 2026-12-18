// HERO BRAWL: a Smash-style fighting mode for the Thunder Hero heroes.
//
// Loaded after game.js, which gives us the heroes (HEROES), how they look (drawHero), sounds and sparks.
// game.js only does three small things for us: it shows our menu after the title screen, hands us the
// keys while a Brawl screen is showing, and calls Brawl.update() / Brawl.draw() instead of its own.
//
// How a fight works:
//   * Everyone starts with 1,000 health and 3 lives. Hits knock you back, harder the more hurt you are.
//   * Run out of health, or fall off the stage, and you lose a life and come back with full health.
//   * Orbs drift down now and then. Break one (it has 50 hidden health) to get what is inside:
//     +50 health, or +5% damage for 90 seconds.
//   * Hold Z to charge your hero's finisher (same charge times as the Adventure). When the bar is full, press Z.
//   * Heroes who can fly (Thunder Hero, Iron Spark): double-tap Up to take off, like in the Adventure.
//   * Up to 8 fighters (people + computers). Free for all, or Teams (up to 4 teams, you choose who is on which).
//   * Last fighter (or last team) standing wins.
//
// Sections: 1 settings  2 moves  3 arenas  4 match state  5 fighting rules  6 computer players  7 update
//           8 keys and menus (8B: Play Together)  9 drawing  10 hooks for game.js
(function () {
  "use strict";

  // -------------------------------------------------------------------------
  // 1. SETTINGS: numbers you can safely change.
  // -------------------------------------------------------------------------
  const B = {
    health: 1000,              // everyone starts (and restarts) with this much
    lives: 3,
    orbFirst: 25,              // seconds until the first orb falls...
    orbEvery: 60,              // ...then one about every minute, alternating health and power
    orbHealth: 50,             // how much damage breaks an orb
    healAmount: 50,            // a health orb gives this much
    boostPercent: 5,           // a power orb adds this much % damage to every attack...
    boostSeconds: 90,          // ...for this long (1.5 minutes)
    respawnWait: 0.9,          // seconds before you come back
    respawnShield: 2.5,        // safe seconds after coming back
    knockExtra: 1.5,           // a nearly beaten fighter is knocked back up to this much more (1.5 = +150%)
    chargeScale: 1,            // 1 = the same charge time as the Adventure (10 to 20 seconds). 0.5 = twice as fast
    finisherDamage: 300,       // damage a finisher does to everyone in range
    finisherRange: 420,
    countdown: 2.4,
  };
  const MAX_FIGHTERS = 8;                                           // people + computers
  const COLORS = ["#69c9ff", "#ff7ab8", "#7ee081", "#ffd84d", "#ff9f43", "#b57bff", "#4dd9d0", "#e8e8e8"];   // you, then the computers
  const TEAMS = [                                                   // team games: pick a team for each fighter
    { name: "Red", color: "#ff6b6b" }, { name: "Blue", color: "#69c9ff" },
    { name: "Green", color: "#7ee081" }, { name: "Gold", color: "#ffd84d" },
  ];
  const LEVELS = [   // the computer's difficulty: how fast it reacts and how well it fights
    { name: "Easy",   react: 0.5,  attack: 0.45, special: 0.1,  recover: 0.45, speed: 0.85, orbs: false, charge: 0.6 },
    { name: "Medium", react: 0.28, attack: 0.75, special: 0.3,  recover: 0.85, speed: 1,    orbs: true,  charge: 0.85 },
    { name: "Hard",   react: 0.12, attack: 0.95, special: 0.5,  recover: 1,    speed: 1.05, orbs: true,  charge: 1 },
  ];

  // -------------------------------------------------------------------------
  // 2. MOVES: what each hero's attack (X) and special (V) do. The finisher (Z) is the same for everyone.
  //    dmg = damage   knock = how hard it pushes   cd = seconds before you can do it again
  // -------------------------------------------------------------------------
  const MOVES = {
    thunder: {
      attack:  { kind: "melee", dmg: 24, reach: 58, cd: 0.4,  knock: 330, dur: 0.22 },                                  // hammer swing
      special: { kind: "shot", shot: "spear", dmg: 70, speed: 650, cd: 1.8, knock: 420, life: 0.9 },                    // thunder bolt
    },
    star: {
      attack:  { kind: "melee", dmg: 18, reach: 50, cd: 0.28, knock: 280, dur: 0.18 },                                  // shield bash
      special: { kind: "shot", shot: "shield", dmg: 45, speed: 560, cd: 1.6, knock: 380, life: 0.9, returns: true },    // throw: flies out and comes back
    },
    iron: {
      attack:  { kind: "shot", shot: "repulsor", dmg: 12, speed: 900, cd: 0.22, knock: 120, life: 0.7 },                // rapid beams (hold X)
      special: { kind: "shot", shot: "blast", dmg: 90, speed: 520, cd: 2.2, knock: 560, life: 0.9, size: 22 },          // big blast
    },
    web: {
      attack:  { kind: "shot", shot: "web", dmg: 9, speed: 800, cd: 0.2, knock: 70, life: 0.6, slow: 0.9 },             // webs that slow you down
      special: { kind: "shot", shot: "web", dmg: 30, speed: 700, cd: 1.8, knock: 100, life: 0.8, stun: 1.0, size: 14 }, // snare: freezes you for a moment
    },
    smash: {
      attack:  { kind: "melee", dmg: 40, reach: 62, cd: 0.65, knock: 520, dur: 0.3 },                                   // heavy punch
      special: { kind: "quake", dmg: 55, radius: 120, cd: 2.4, knock: 480 },                                            // ground slam
    },
  };

  // -------------------------------------------------------------------------
  // 3. ARENAS. A surface is [left, right, top]: you can stand on top of it, jump up through it from
  //    below, and fall off its sides. The screen is 800 wide. "spawn" is where each fighter starts and
  //    "respawn" is where you come back after losing a life.
  // -------------------------------------------------------------------------
  const ARENAS = [
    { name: "Easy", tag: "Just grass",
      surfaces: [[40, 760, 370]], spawn: [[200, 300], [600, 300], [400, 300], [300, 300], [120, 300], [680, 300], [500, 300], [350, 300]], respawn: [400, 200] },
    { name: "Moderate", tag: "One hole in the middle",
      surfaces: [[40, 355, 370], [445, 760, 370]], spawn: [[150, 300], [650, 300], [250, 300], [550, 300], [90, 300], [710, 300], [320, 300], [480, 300]], respawn: [200, 200] },
    { name: "Medium", tag: "Three holes",
      surfaces: [[40, 190, 370], [270, 360, 370], [440, 530, 370], [610, 760, 370]],
      spawn: [[110, 300], [690, 300], [315, 300], [485, 300], [70, 300], [730, 300], [160, 300], [640, 300]], respawn: [115, 200] },
    { name: "Hard", tag: "Three wide holes, edges close in",
      surfaces: [[90, 215, 370], [315, 365, 370], [435, 485, 370], [585, 710, 370]],
      spawn: [[150, 300], [650, 300], [340, 300], [460, 300], [120, 300], [680, 300], [190, 300], [610, 300]], respawn: [150, 200] },
    { name: "Extra Hard", tag: "Hop from block to block in the sky", sky: true,
      surfaces: [[70, 190, 350], [330, 470, 350], [610, 730, 350], [190, 290, 280], [510, 610, 280], [340, 460, 210]],
      spawn: [[130, 290], [670, 290], [400, 290], [400, 150], [90, 290], [710, 290], [240, 230], [560, 230]], respawn: [400, 120] },
  ];

  // -------------------------------------------------------------------------
  // 4. THE MATCH STATE
  // -------------------------------------------------------------------------
  const settings = {
    arena: 0, hero: 0, count: 1, opp: [1, 2, 3, 4, 0, 1, 2], level: 1, row: 0,
    teamMode: false, myTeam: 0, oppTeam: [1, 1, 1, 1, 1, 1, 1],         // Teams: which team you and each computer are on
  };
  let fight = null;               // the match being played (null in the menus)
  let modeRow = 0;
  let matchId = 0;                // goes up with every match, so other devices know to start a fresh one
  const picks = {};               // Play Together: each player's hero choice, by player id: { idx, ready }
  let pickView = [];              // what a client was told about the picks: [id, hero number, ready]

  function owns(s) { return s === "mode" || s === "bsetup" || s === "bpick" || s === "brawl" || s === "bover"; }
  const arenaOf = () => ARENAS[fight ? fight.arena : settings.arena];
  const isMine = (f) => f.ownerId === net.myId;              // is this fighter the one on this device?
  const hostHero = (h) => h === me() && isHost();            // the host's hero decides the menus
  const humanCount = () => (together ? heroes.length : 1);
  // At most 8 fighters in a match, and at least 2 (so a lone player always gets a computer to fight).
  const maxCpu = () => Math.max(0, MAX_FIGHTERS - humanCount());
  const minCpu = () => Math.min(maxCpu(), humanCount() >= 2 ? 0 : 1);
  function clampCount() { settings.count = Math.max(minCpu(), Math.min(maxCpu(), settings.count)); }

  // Team helpers. In Free for all every fighter is their own team; in Teams you choose.
  const teamOf = (i) => (settings.teamMode ? i : -1);
  const pickOf = (h) => picks[h.id] || (picks[h.id] = { idx: 0, ready: false, team: heroes.indexOf(h) % 2 });
  const teamsOk = () => {                     // a team game needs at least two different teams
    if (!settings.teamMode) return true;
    const set = new Set();
    if (together) for (const h of heroes.slice(0, 4)) set.add(pickOf(h).team); else set.add(settings.myTeam);
    for (let i = 0; i < settings.count; i++) set.add(settings.oppTeam[i]);
    return set.size >= 2;
  };

  function makeFighter(index, heroId, owner, name, color, team) {
    const human = !!owner;
    const f = {
      index, team: team === undefined || team < 0 ? index : team, human, owner, ownerId: owner ? owner.id : "", heroId, name, color,
      edge: { jump: false, dash: false, fin: false },       // button presses (one frame each)
      level: settings.level,
      x: 0, y: 0, vx: 0, vy: 0, w: 26, h: 44, face: 1, onGround: false, airJumps: 0, coyote: 0,
      dashT: 0, dashDir: 1, dashCD: 0, flying: false, fuel: FLY_SECONDS, tapT: 9, charge: 0,
      health: B.health, lives: B.lives, out: false, inv: 0, stun: 0, slow: 0, respawnT: 0,
      atkCD: 0, spCD: 0, swing: null, fin: null, gold: false, boostPct: 0, boostT: 0,
      think: Math.random() * 0.3, cmd: {}, dealt: 0, flash: 0,
    };
    // a record in game.js's format, so drawHero() can draw this fighter
    f.rec = makeHero("brawl" + index, f.name, f.color);
    f.rec.heroId = heroId;
    f.rec.bag = {};
    for (const k of HOTBAR) f.rec.bag[k] = 0;
    f.rec.bag.hammer = 1;
    f.rec.player = {};
    return f;
  }

  function placeFighter(f, point, shield) {
    f.x = point[0] - f.w / 2;
    f.y = point[1] - f.h;
    f.vx = 0;
    f.vy = 0;
    f.airJumps = HEROES[f.heroId].airJumps;
    f.inv = shield || 0;
    f.stun = 0;
    f.swing = null;
    f.fin = null;
    f.dashT = 0;
    f.flying = false;
    f.fuel = FLY_SECONDS;
  }

  function startFight() {
    clampCount();
    const people = together ? heroes.slice(0, 4) : [me()];
    const T = settings.teamMode;
    const specs = people.map((h) => {
      const team = T ? (together ? pickOf(h).team : settings.myTeam) : -1;
      return {
        id: together ? HERO_IDS[pickOf(h).idx] : HERO_IDS[settings.hero],
        owner: h, name: together ? h.name : "You", color: T ? TEAMS[team].color : together ? h.color : COLORS[0], team,
      };
    });
    for (let i = 0; i < settings.count; i++) {
      const team = T ? settings.oppTeam[i] : -1;
      specs.push({ id: HERO_IDS[settings.opp[i]], owner: null, name: "CPU " + (i + 1), color: T ? TEAMS[team].color : COLORS[(people.length + i) % MAX_FIGHTERS], team });
    }
    matchId++;
    fight = {
      id: matchId, arena: settings.arena, teamMode: T,
      fighters: specs.map((sp, i) => makeFighter(i, sp.id, sp.owner, sp.name, sp.color, sp.team)),
      shots: [], orbs: [], texts: [], time: 0, countdown: B.countdown, paused: false,
      nextOrb: B.orbFirst, orbCount: 0, over: false, overT: 0, winner: null, shake: 0, flash: 0, banner: null,
    };
    const A = ARENAS[fight.arena];
    fight.fighters.forEach((f, i) => placeFighter(f, A.spawn[i % A.spawn.length], 0));
    camera = 0;
    state = "brawl";
  }

  // -------------------------------------------------------------------------
  // 5. THE RULES OF FIGHTING
  // -------------------------------------------------------------------------
  function floatText(x, y, text, color, big) {
    fight.texts.push({ x, y, text, color, t: big ? 2 : 1.1, big });
    if (net.role === "host" && net.events.length < 40) net.events.push(["t", Math.round(x), Math.round(y), String(text).slice(0, 40), color, big ? 1 : 0]);
  }
  const bigMessage = (text, color) => floatText(WIDTH / 2, 100 + 24 * fight.texts.filter((t) => t.big).length, text, color, true);   // stacked, so two never overlap
  const centerX = (f) => f.x + f.w / 2;
  const centerY = (f) => f.y + f.h / 2;
  const alive = (f) => !f.out && f.respawnT <= 0;
  const isEnemy = (a, b) => a !== b && a.team !== b.team;

  function hurt(v, dmg, dir, knock, attacker, extra) {
    if (v.out || v.respawnT > 0 || v.inv > 0 || v.fin) return false;
    dmg *= attacker ? 1 + attacker.boostPct / 100 : 1;
    v.health -= dmg;
    if (attacker) attacker.dealt += dmg;
    const weak = 1 + (1 - Math.max(0, v.health) / B.health) * B.knockExtra;     // more hurt = flies further
    v.vx = dir * knock * weak;
    v.vy = -Math.min(560, knock * 0.6 * weak);
    v.onGround = false;
    v.dashT = 0;
    v.flying = false;
    v.swing = null;
    v.stun = Math.max(v.stun, Math.min(0.4, 0.1 + dmg / 300));
    v.flash = 0.15;
    if (extra && extra.slow) v.slow = Math.max(v.slow, extra.slow);
    if (extra && extra.stun) v.stun = Math.max(v.stun, extra.stun);
    sparks(centerX(v), centerY(v), 8, ["#ffffff", "#ffe45e", v.color]);
    sounds.smash();
    fight.shake = Math.max(fight.shake, Math.min(0.3, dmg / 300));
    floatText(centerX(v), v.y - 6, String(Math.round(dmg)), "#ffffff");
    if (v.health <= 0) loseLife(v);
    return true;
  }

  function loseLife(f) {
    if (f.out) return;
    f.lives--;
    f.health = B.health;
    f.swing = null;
    f.fin = null;
    f.gold = false;
    f.charge = 0;
    f.flying = false;
    sparks(Math.max(30, Math.min(WIDTH - 30, centerX(f))), Math.max(30, Math.min(HEIGHT - 30, centerY(f))), 14, ["#ffffff", f.color]);
    sounds.hurt();
    fight.shake = 0.35;
    if (f.lives <= 0) {
      f.out = true;
      sounds.over();
      bigMessage(f.name + " is out!", f.color);
    } else {
      f.respawnT = B.respawnWait;
      bigMessage(f.name + " lost a life (" + f.lives + " left)", f.color);
    }
  }

  function damageOrb(orb, dmg, owner) {
    if (orb.dead) return false;
    orb.hp -= dmg;
    orb.flash = 0.12;
    if (orb.hp > 0) return true;
    orb.dead = true;
    sounds.power();
    sparks(orb.x, orb.y, 14, ["#ffffff", orb.kind === "heal" ? "#ff7a9a" : "#ffb347"]);
    if (!owner || owner.out) return true;
    if (orb.kind === "heal") {
      owner.health = Math.min(B.health, owner.health + B.healAmount);
      floatText(centerX(owner), owner.y - 14, "+" + B.healAmount + " health", "#7dff9a");
    } else if (orb.kind === "power") {
      owner.boostPct += B.boostPercent;
      owner.boostT = B.boostSeconds;
      floatText(centerX(owner), owner.y - 14, "+" + B.boostPercent + "% damage", "#ffb347");
    }
    return true;
  }

  function hitRect(r, dmg, dir, knock, attacker, hitList, extra) {      // a rectangle that hurts enemies and breaks orbs
    for (const v of fight.fighters) {
      if (!isEnemy(attacker, v) || hitList.includes(v)) continue;
      if (r.x < v.x + v.w && r.x + r.w > v.x && r.y < v.y + v.h && r.y + r.h > v.y && hurt(v, dmg, dir, knock, attacker, extra)) hitList.push(v);
    }
    for (const o of fight.orbs) {
      if (hitList.includes(o) || o.dead) continue;
      if (Math.abs(o.x - (r.x + r.w / 2)) < r.w / 2 + o.r && Math.abs(o.y - (r.y + r.h / 2)) < r.h / 2 + o.r) {
        damageOrb(o, dmg, attacker);
        hitList.push(o);
      }
    }
  }

  function useMove(f, m, slot) {
    if (slot === "attack") f.atkCD = m.cd; else f.spCD = m.cd;
    if (m.kind === "melee") {
      f.swing = { t: 0, dur: m.dur, reach: m.reach, dir: f.face, step: 1, hit: [], dmg: m.dmg, knock: m.knock };
      sounds.swing(1);
    } else if (m.kind === "shot") {
      fight.shots.push({
        kind: m.shot, x: centerX(f) + f.face * 18, y: f.y + 22, vx: f.face * m.speed, owner: f, dmg: m.dmg, knock: m.knock,
        life: m.life, size: m.size || 8, slow: m.slow, stun: m.stun, returns: !!m.returns, turned: false, hit: [], spin: 0,
      });
      (m.shot === "spear" || m.shot === "blast" ? sounds.spear : sounds.spark)();
    } else {                                                   // quake: a shock wave on both sides
      sounds.slam();
      rings.push({ x: centerX(f), y: f.y + f.h, r: 10, life: 0.4, color: "#8dff7a" });
      const hit = [];
      hitRect({ x: centerX(f) - m.radius, y: f.y + f.h - 60, w: m.radius * 2, h: 70 }, m.dmg, 0, m.knock, f, hit);
      for (const v of hit) if (v.health !== undefined) { v.vx = Math.sign(centerX(v) - centerX(f) || 1) * Math.abs(v.vx); }
    }
  }

  const chargeTime = (f) => FINISHERS[f.heroId].charge * CHARGE_TIME_SCALE * B.chargeScale;   // seconds holding Z

  // Hold Z to fill the bar (a person's own Z, or a computer "holding" it). A full bar is ready to unleash.
  function chargeUp(f, held, dt) {
    if (f.charge < 1 && held) {
      f.charge = Math.min(1, f.charge + dt / chargeTime(f) * (f.human ? 1 : LEVELS[f.level].charge));
      if (f.charge >= 1) {
        sounds.power();
        floatText(centerX(f), f.y - 14, "FINISHER READY! Press Z", "#ffe45e");
      }
    }
    f.gold = f.charge >= 1;
  }

  function startFinisher(f) {
    f.charge = 0;
    f.gold = false;
    f.fin = { t: 0, dur: 1.3, did: false };
    f.inv = Math.max(f.inv, 1.4);
    fight.banner = { text: FINISHERS[f.heroId].name + "!", color: FINISHERS[f.heroId].color, t: 1.4 };
    sounds.finBoom();
  }

  function stepFinisher(f, dt) {
    f.fin.t += dt;
    f.vx = 0;
    f.vy = 0;
    if (!f.fin.did && f.fin.t >= 0.6) {
      f.fin.did = true;
      fight.flash = 0.7;
      fight.shake = 0.5;
      sounds.finBolt();
      for (const v of fight.fighters) {
        if (!isEnemy(f, v) || v.out || Math.abs(centerX(v) - centerX(f)) > B.finisherRange) continue;
        hurt(v, B.finisherDamage, Math.sign(centerX(v) - centerX(f)) || 1, 700, f);
      }
      for (const o of fight.orbs) if (Math.abs(o.x - centerX(f)) < B.finisherRange) damageOrb(o, 999, f);
      sparks(centerX(f), centerY(f), 30, [FINISHERS[f.heroId].color, "#ffffff"], 420);
    }
    if (f.fin.t >= f.fin.dur) f.fin = null;
  }

  // One fighter, one frame: read their buttons (cmd), then move.
  function stepFighter(f, cmd, dt) {
    const H = HEROES[f.heroId], M = MOVES[f.heroId];
    for (const k of ["inv", "stun", "slow", "atkCD", "spCD", "dashCD", "flash"]) if (f[k] > 0) f[k] -= dt;
    if (f.boostT > 0 && (f.boostT -= dt) <= 0) f.boostPct = 0;
    if (f.fin) { stepFinisher(f, dt); return; }
    const canAct = f.stun <= 0;
    f.tapT += dt;
    chargeUp(f, canAct && !!cmd.charge, dt);
    const dir = (cmd.right ? 1 : 0) - (cmd.left ? 1 : 0);
    if (canAct && dir) f.face = dir;
    const run = RUN_SPEED * H.speed * (f.human ? 1 : LEVELS[f.level].speed) * (f.slow > 0 ? 0.5 : 1);
    if (f.dashT > 0) { f.dashT -= dt; f.vx = f.dashDir * DASH_SPEED * (H.dashSpeed || 1); }
    else if (canAct) f.vx += (dir * run - f.vx) * Math.min(1, dt * (f.onGround ? 14 : 5));
    else f.vx *= 1 - Math.min(1, dt * 2.5);                       // knocked back: slide

    let jump = cmd.jump;
    if (H.fly) {                                   // Thunder Hero and Iron Spark: double-tap Up to fly, again to land
      const wantsFly = canAct && !f.flying && f.fuel > 0.5 && (cmd.fly || (jump && f.tapT < FLY_TAP_TIME));
      if (canAct && jump && f.flying) { if (f.tapT < FLY_TAP_TIME) f.flying = false; jump = false; }
      else if (wantsFly) {
        f.flying = true; f.vy = Math.min(f.vy, -150); f.onGround = false; f.coyote = 0; jump = false;
        sounds.dash();
        rings.push({ x: centerX(f), y: f.y + f.h, r: 8, life: 0.35, color: f.heroId === "iron" ? "#ffb347" : "#ffe45e" });
      }
      if (cmd.jump) f.tapT = 0;
      if (f.flying) { f.fuel -= dt; if (f.fuel <= 0) { f.fuel = 0; f.flying = false; } }
      else if (f.onGround) f.fuel = Math.min(FLY_SECONDS, f.fuel + dt * FLY_REFILL);
    }
    if (canAct && jump) {
      if (f.onGround || f.coyote > 0) { f.vy = -JUMP_POWER * H.jump; f.coyote = 0; f.onGround = false; sounds.jump(); }
      else if (f.airJumps > 0) { f.vy = -JUMP_POWER * 0.88 * H.jump; f.airJumps--; sounds.jump(); }
    }
    if (canAct && cmd.dash && f.dashCD <= 0) {
      f.dashT = DASH_TIME * (H.dashTime || 1);
      f.dashDir = f.face;
      f.dashCD = DASH_COOLDOWN * H.dashCD;
      sounds.dash();
    }
    if (canAct && cmd.attack && f.atkCD <= 0) useMove(f, M.attack, "attack");
    if (canAct && cmd.special && f.spCD <= 0) useMove(f, M.special, "special");
    if (canAct && cmd.fin && f.charge >= 1) { startFinisher(f); return; }

    // gravity, then land on surfaces (only from above, so you can jump up through them)
    const before = f.y + f.h;
    if (f.flying) {                                // flying: Up climbs, Down dives, otherwise hover
      f.vy += (((cmd.down ? 1 : 0) - (cmd.up ? 1 : 0)) * FLY_SPEED - f.vy) * Math.min(1, dt * 10);
    } else {
      f.vy = Math.min(f.vy + GRAVITY * (f.dashT > 0 ? 0.2 : 1) * dt, 1000);
      if (cmd.down && !f.onGround && f.vy > -100) f.vy = Math.max(f.vy, 750);   // fast fall
    }
    f.x += f.vx * dt;
    f.y += f.vy * dt;
    f.onGround = false;
    if (f.vy >= 0) {
      for (const s of arenaOf().surfaces) {
        if (f.x + f.w > s[0] && f.x < s[1] && before <= s[2] + 4 && f.y + f.h >= s[2]) {
          f.y = s[2] - f.h; f.vy = 0; f.onGround = true; f.flying = false; break;
        }
      }
    }
    if (f.onGround) { f.airJumps = H.airJumps; f.coyote = 0.1; } else f.coyote -= dt;

    if (f.swing) {                                                // the melee hit lands in the middle of the swing
      const s = f.swing;
      s.t += dt;
      if (s.t >= s.dur * 0.25 && s.t <= s.dur) {
        const r = { x: s.dir > 0 ? f.x + f.w : f.x - s.reach, y: f.y - 6, w: s.reach, h: f.h + 12 };
        hitRect(r, s.dmg, s.dir, s.knock, f, s.hit);
      }
      if (s.t >= s.dur) f.swing = null;
    }
    // the blast zone: off the sides, or far below
    if (f.y > HEIGHT + 60 || f.x < -140 || f.x > WIDTH + 140 || f.y < -520) loseLife(f);
  }

  function stepShots(dt) {
    fight.shots = fight.shots.filter((s) => {
      s.x += s.vx * dt;
      s.life -= dt;
      s.spin += dt * 20;
      if (s.returns && !s.turned && s.life < 0.45) { s.turned = true; s.vx = -s.vx; s.hit = []; }
      if (s.life <= 0 || s.x < -60 || s.x > WIDTH + 60) return false;
      const r = { x: s.x - s.size, y: s.y - s.size * 0.7, w: s.size * 2, h: s.size * 1.4 };
      const before = s.hit.length;
      hitRect(r, s.dmg, Math.sign(s.vx) || 1, s.knock, s.owner, s.hit, { slow: s.slow, stun: s.stun });
      if (s.hit.length > before && !s.returns) return false;     // used up (a thrown shield keeps going)
      return true;
    });
  }

  function stepOrbs(dt) {
    const F = fight;
    if (F.time >= F.nextOrb) {
      spawnOrb(F.orbCount % 2 === 0 ? "heal" : "power");
      F.orbCount++;
      F.nextOrb += B.orbEvery;
    }
    for (const o of F.orbs) {
      if (o.flash > 0) o.flash -= dt;
      if (!o.landed) {
        const before = o.y + o.r;
        o.y += 60 * dt;
        o.x += Math.sin(F.time * 2 + o.sway) * 14 * dt;
        for (const s of arenaOf().surfaces) {
          if (o.x > s[0] && o.x < s[1] && before <= s[2] && o.y + o.r >= s[2]) { o.y = s[2] - o.r; o.landed = true; }
        }
        if (o.y > HEIGHT + 40) o.dead = true;
      } else if ((o.rest -= dt) <= 0) o.dead = true;
    }
    F.orbs = F.orbs.filter((o) => !o.dead);
  }

  function spawnOrb(kind) {
    const s = randomFrom(arenaOf().surfaces);
    const x = s[0] + 20 + Math.random() * Math.max(1, s[1] - s[0] - 40);
    fight.orbs.push({ kind, x, y: -20, r: 16, hp: B.orbHealth, landed: false, rest: 14, flash: 0, sway: Math.random() * 6, dead: false });
  }
  function randomFrom(list) { return list[Math.floor(Math.random() * list.length)]; }

  // -------------------------------------------------------------------------
  // 6. COMPUTER PLAYERS: look around now and then, then hold buttons until the next look.
  // -------------------------------------------------------------------------
  const surfaceTop = () => Math.min(...arenaOf().surfaces.map((s) => s[2]));
  const lowestSurface = () => Math.max(...arenaOf().surfaces.map((s) => s[2]));
  function groundAt(x, y) { return arenaOf().surfaces.some((s) => x >= s[0] && x <= s[1] && Math.abs(s[2] - y) < 8); }
  function nearestSurface(x) {
    let best = null, bestD = 1e9;
    for (const s of arenaOf().surfaces) {
      const d = x < s[0] ? s[0] - x : x > s[1] ? x - s[1] : 0;
      if (d < bestD) { bestD = d; best = s; }
    }
    return best;
  }

  function think(f) {
    const L = LEVELS[f.level], c = f.cmd, M = MOVES[f.heroId];
    c.left = c.right = c.attack = c.special = c.down = c.up = c.fly = false;
    const fx = centerX(f), feet = f.y + f.h;
    const canFly = !!HEROES[f.heroId].fly;
    c.charge = true;                                   // computers keep charging their finisher, like people do
    // Fallen off? Get back to the nearest piece of stage.
    if (!f.onGround && (feet > lowestSurface() + 20 || fx < 20 || fx > WIDTH - 20)) {
      const s = nearestSurface(fx), tx = (s[0] + s[1]) / 2;
      if (fx < tx - 10) c.right = true; else if (fx > tx + 10) c.left = true;
      if (canFly && Math.random() < L.recover + 0.1) {                 // flyers just fly back up
        if (!f.flying && f.fuel > 0.5) c.fly = true;
        c.up = feet > s[2] - 40;
        return;
      }
      if (Math.random() < L.recover && (f.airJumps > 0 || f.coyote > 0)) c.jump = true;
      return;
    }
    const enemies = fight.fighters.filter((o) => isEnemy(f, o) && alive(o));
    if (!enemies.length) return;
    let target = enemies.reduce((a, b) => (Math.abs(centerX(a) - fx) + Math.abs(centerY(a) - centerY(f)) * 0.5 <
      Math.abs(centerX(b) - fx) + Math.abs(centerY(b) - centerY(f)) * 0.5 ? a : b));
    let tx = centerX(target), ty = centerY(target);
    if (L.orbs) {                                      // go for an orb when nobody is close
      const orb = fight.orbs.find((o) => !o.dead && Math.abs(o.x - fx) < 300 && Math.abs(o.y - centerY(f)) < 220);
      if (orb && Math.abs(tx - fx) > 160) { tx = orb.x; ty = orb.y; target = null; }
    }
    const dx = tx - fx, dy = ty - centerY(f);
    if (canFly) {                                      // fly up to someone high above, then come down to fight
      if (!f.flying && dy < -140 && f.fuel > 3 && Math.random() < 0.5) c.fly = true;
      if (f.flying) { c.up = dy < -25; c.down = dy > 25 || f.fuel < 1.5; }
    }
    const attackM = M.attack, specM = M.special;
    const melee = attackM.kind === "melee";
    const want = target ? (melee ? attackM.reach * 0.8 : 230) : 20;
    const go = dx > 0 ? 1 : -1;
    if (Math.abs(dx) > want) { if (go > 0) c.right = true; else c.left = true; }
    else if (target && !melee && Math.abs(dx) < 110 && Math.random() < 0.5) { if (go > 0) c.left = true; else c.right = true; }
    if (!c.left && !c.right) f.face = go;            // standing and fighting: face them
    // don't walk off the edge (unless it is a gap to jump over)
    if (f.onGround && (c.left || c.right)) {
      const dir = c.right ? 1 : -1;
      if (!groundAt(fx + dir * 34, feet)) { if (Math.random() < L.recover) c.jump = true; else if (Math.random() < 0.5) c.left = c.right = false; }
    }
    if (!f.flying && dy < -70 && (f.onGround || f.airJumps > 0) && Math.random() < 0.5) c.jump = true;     // they are above us
    if (target) {
      const lined = Math.abs(dy) < 55;
      if (melee ? Math.abs(dx) < attackM.reach + 10 && lined : Math.abs(dx) < 450 && lined && go === f.face) c.attack = Math.random() < L.attack;
      if (specM.kind === "quake" ? Math.abs(dx) < 110 && lined : Math.abs(dx) > 90 && Math.abs(dx) < 430 && lined && go === f.face) c.special = Math.random() < L.special;
      if (f.gold && Math.abs(dx) < B.finisherRange - 40) c.fin = true;
    }
    if (f.level >= 1 && f.dashCD <= 0 && Math.abs(dx) > 220 && Math.random() < 0.2) c.dash = true;
  }

  function humanCommand(f) {
    const k = f.owner.keys, held = (...names) => names.some((n) => k[n]);
    const c = {
      left: held("arrowleft", "a"), right: held("arrowright", "d"), down: held("arrowdown", "s"),
      up: held("arrowup", "w", " "), charge: held("z"), attack: held("x"), special: held("v"), jump: f.edge.jump, dash: f.edge.dash, fin: f.edge.fin,
    };
    f.edge.jump = f.edge.dash = f.edge.fin = false;
    return c;
  }

  // -------------------------------------------------------------------------
  // 7. UPDATE: one frame of the match
  // -------------------------------------------------------------------------
  function update(dt) {
    clock += dt;
    if (state !== "brawl" || !fight) { updateEffects(dt); return; }
    const F = fight;
    if (F.paused) return;
    if (F.shake > 0) F.shake -= dt;
    if (F.flash > 0) F.flash -= dt * 1.5;
    if (F.banner && (F.banner.t -= dt) <= 0) F.banner = null;
    for (const t of F.texts) { t.t -= dt; if (!t.big) t.y -= 30 * dt; }
    F.texts = F.texts.filter((t) => t.t > 0);
    updateEffects(dt);
    if (F.countdown > 0) { F.countdown -= dt; for (const f of F.fighters) f.edge.jump = f.edge.dash = f.edge.fin = false; return; }
    F.time += dt;

    if (!F.over) {
      for (const f of F.fighters) {
        if (f.out) continue;
        if (f.respawnT > 0) {                                     // waiting to come back
          if ((f.respawnT -= dt) <= 0) { placeFighter(f, arenaOf().respawn, B.respawnShield); sparks(centerX(f), centerY(f), 12, ["#ffffff", f.color]); }
          continue;
        }
        let cmd;
        if (f.human) cmd = humanCommand(f);
        else { if ((f.think -= dt) <= 0) { f.think = LEVELS[f.level].react * (0.7 + Math.random() * 0.6); think(f); } cmd = f.cmd; }
        stepFighter(f, cmd, dt);
        if (!f.human) cmd.jump = cmd.dash = cmd.fin = cmd.fly = false;
      }
      stepShots(dt);
      stepOrbs(dt);
      const standing = F.fighters.filter((f) => !f.out);
      const teamsLeft = new Set(standing.map((f) => f.team)).size;
      if (teamsLeft <= 1 || !standing.some((f) => f.human)) {              // one fighter/team left, or every person is out
        F.over = true;
        F.winner = teamsLeft === 1 ? (standing.find((f) => f.human) || standing[0]) : null;
        (F.winner && F.winner.human ? sounds.win : sounds.over)();
      }
    } else if ((F.overT += dt) > 2.2) {
      state = "bover";
    }
  }

  // -------------------------------------------------------------------------
  // 8. KEYS AND MENUS (called by game.js for a key press while one of our screens is showing)
  // -------------------------------------------------------------------------
  function setupRows() {
    const rows = ["arena"];
    if (!together) rows.push("hero");                // with Play Together everyone picks their own hero afterwards
    rows.push("mode");                               // Free for all or Teams
    if (settings.teamMode && !together) rows.push("myteam");
    rows.push("count");
    for (let i = 0; i < settings.count; i++) rows.push("opp" + i);
    rows.push("level", "go");
    return rows;
  }
  const wrap = (v, n) => (v + n) % n;
  const allPicked = () => heroes.length > 0 && heroes.every((h) => picks[h.id] && picks[h.id].ready);

  // h is the hero record of whoever pressed the key (on the host's device, or sent over from another device).
  function key(name, h) {
    const confirm = name === "enter" || name === " ";
    const step = (name === "arrowright" || name === "d" ? 1 : 0) - (name === "arrowleft" || name === "a" ? 1 : 0);
    if (state === "mode") {
      if (!hostHero(h)) return;
      if (name === "arrowup" || name === "w") modeRow = wrap(modeRow - 1, 3);
      if (name === "arrowdown" || name === "s") modeRow = wrap(modeRow + 1, 3);
      if (confirm && modeRow === 0) { state = "select"; unreadyAll(); }
      else if (confirm && modeRow === 1) { state = "bsetup"; settings.row = 0; clampCount(); }
      else if (name === "n") state = "title";
    } else if (state === "bsetup") {
      if (!hostHero(h)) return;
      const rows = setupRows();
      settings.row = Math.min(settings.row, rows.length - 1);
      const row = rows[settings.row];
      if (name === "arrowup" || name === "w") settings.row = wrap(settings.row - 1, rows.length);
      if (name === "arrowdown" || name === "s") settings.row = wrap(settings.row + 1, rows.length);
      if (step) {
        if (row === "arena") settings.arena = wrap(settings.arena + step, ARENAS.length);
        else if (row === "hero") settings.hero = wrap(settings.hero + step, HERO_IDS.length);
        else if (row === "mode") settings.teamMode = !settings.teamMode;
        else if (row === "myteam") settings.myTeam = wrap(settings.myTeam + step, TEAMS.length);
        else if (row === "count") { settings.count += step; clampCount(); }
        else if (row === "level") settings.level = wrap(settings.level + step, LEVELS.length);
        else if (row.startsWith("opp")) { const i = Number(row.slice(3)); settings.opp[i] = wrap(settings.opp[i] + step, HERO_IDS.length); }
      }
      if (/^[1-5]$/.test(name) && row === "arena") settings.arena = Number(name) - 1;
      if (name === "t" && settings.teamMode) {                    // T changes the team of the row you are on
        if (row === "hero" || row === "myteam") settings.myTeam = wrap(settings.myTeam + 1, TEAMS.length);
        else if (row.startsWith("opp")) { const i = Number(row.slice(3)); settings.oppTeam[i] = wrap(settings.oppTeam[i] + 1, TEAMS.length); }
      }
      if (confirm) {
        if (!teamsOk()) return;                                  // a team game needs two teams (the screen says so)
        if (together) {                                          // now everyone picks a hero
          state = "bpick";
          for (const o of heroes) { const old = pickOf(o); picks[o.id] = { idx: old.idx, ready: false, team: old.team }; }
        } else startFight();
      } else if (name === "n" || name === "escape") state = "mode";
    } else if (state === "bpick") {
      const pick = pickOf(h);
      const before = pick.idx, teamBefore = pick.team;
      if (step) pick.idx = wrap(pick.idx + step, HERO_IDS.length);
      if (/^[1-5]$/.test(name)) pick.idx = Number(name) - 1;
      if (settings.teamMode) {                                   // Up / Down or T: change your team
        if (name === "t" || name === "arrowdown" || name === "s") pick.team = wrap(pick.team + 1, TEAMS.length);
        if (name === "arrowup" || name === "w") pick.team = wrap(pick.team - 1, TEAMS.length);
      }
      if (pick.idx !== before || pick.team !== teamBefore) pick.ready = false;
      if (confirm) pick.ready = true;
      if (hostHero(h) && name === "n") state = "bsetup";
      else if (allPicked() && teamsOk()) startFight();
    } else if (state === "brawl") {
      const f = fight && fight.fighters.find((x) => x.owner === h);
      if (f) {
        if (name === " " || name === "arrowup" || name === "w") f.edge.jump = true;
        if (name === "shift" || name === "c") f.edge.dash = true;
        if (name === "z") f.edge.fin = true;
      }
      if (!hostHero(h) || !fight) return;
      if (name === "p" && !fight.over && fight.countdown <= 0) fight.paused = !fight.paused;
      if (name === "n" && fight.paused) { fight = null; state = "bsetup"; }
    } else if (state === "bover") {
      if (!hostHero(h)) return;
      if (confirm) startFight();
      else if (name === "n") { fight = null; state = "bsetup"; }
    }
  }

  // The list of players changed (Play Together): keep the menus and the match in step.
  function teamChanged() {
    if (!together) return;
    clampCount();
    if (!isHost()) return;
    if (state === "bpick" && allPicked() && teamsOk()) startFight();
    if (fight && (state === "brawl" || state === "bover")) {
      for (const f of fight.fighters) {
        if (f.owner && !f.out && !heroes.includes(f.owner)) { f.out = true; f.owner = null; bigMessage(f.name + " left the game", f.color); }
      }
    }
  }

  // -------------------------------------------------------------------------
  // 8B. PLAY TOGETHER: the host runs the match and sends a snapshot about 20 times a second (game.js
  //     sends it). Other devices only draw it, and pass their key presses to the host (game.js does that).
  // -------------------------------------------------------------------------
  const SHOT_KINDS = ["spear", "shield", "repulsor", "blast", "web"];
  const ORB_KINDS = ["heal", "power"];
  const r1 = (v) => Math.round(v * 10) / 10;

  function snapshot(stateIndex) {
    const r = Math.round;
    const bw = {
      st: [settings.arena, settings.count, settings.level, settings.row, modeRow, settings.teamMode ? 1 : 0, settings.myTeam],
      op: settings.opp.slice(), ot: settings.oppTeam.slice(),
    };
    if (state === "bpick") bw.pk = heroes.map((h) => [h.id, picks[h.id] ? picks[h.id].idx : 0, picks[h.id] && picks[h.id].ready ? 1 : 0, pickOf(h).team]);
    if (fight && (state === "brawl" || state === "bover")) {
      const F = fight;
      bw.f = {
        id: F.id, a: F.arena, tm: F.teamMode ? 1 : 0, c: r1(F.countdown), t: r1(F.time), p: F.paused ? 1 : 0, o: F.over ? 1 : 0,
        w: F.winner ? F.fighters.indexOf(F.winner) : -1, sk: F.shake > 0 ? 1 : 0, fl: Math.round(F.flash * 100) / 100,
        bn: F.banner ? [F.banner.text, F.banner.color, r1(F.banner.t)] : 0,
        fs: F.fighters.map((f) => [f.ownerId, HERO_IDS.indexOf(f.heroId), r(f.x), r(f.y), r(f.vx), f.face, f.onGround ? 1 : 0, r(f.health), f.lives,
          f.out ? 1 : 0, f.respawnT > 0 ? 1 : 0, r1(f.inv), f.flash > 0 ? 1 : 0, r(f.boostPct), r(f.boostT), Math.round(f.charge * 100) / 100,
          f.swing ? [Math.round(f.swing.t * 100) / 100, f.swing.dur, f.swing.reach, f.swing.dir] : 0, r(f.dealt),
          f.flying ? 1 : 0, r1(f.fuel), f.team]),
        sh: F.shots.slice(0, 40).map((x) => [SHOT_KINDS.indexOf(x.kind), r(x.x), r(x.y), r(x.vx), x.size, r1(x.spin)]),
        or: F.orbs.slice(0, 8).map((o) => [ORB_KINDS.indexOf(o.kind), r(o.x), r(o.y), o.r, o.flash > 0 ? 1 : 0]),
      };
    }
    return { t: "snap", s: stateIndex, bw, ev: net.events.splice(0) };
  }

  // Client: turn a snapshot into the same `fight` the host has, so the drawing code is shared.
  function apply(m) {
    const bw = m && m.bw;
    if (!bw || typeof bw !== "object") return;
    const num = (v) => (Number.isFinite(v) ? v : 0);
    const int = (v, lo, hi) => Math.max(lo, Math.min(hi, Math.round(num(v))));
    const list = (v) => (Array.isArray(v) ? v : []);
    const st = list(bw.st);
    settings.arena = int(st[0], 0, ARENAS.length - 1);
    settings.count = int(st[1], 0, MAX_FIGHTERS - 1);
    settings.level = int(st[2], 0, LEVELS.length - 1);
    for (let i = 0; i < MAX_FIGHTERS - 1; i++) {
      settings.opp[i] = int(list(bw.op)[i], 0, HERO_IDS.length - 1);
      settings.oppTeam[i] = int(list(bw.ot)[i], 0, TEAMS.length - 1);
    }
    settings.row = int(st[3], 0, 30);
    modeRow = int(st[4], 0, 2);
    settings.teamMode = st[5] === 1;
    settings.myTeam = int(st[6], 0, TEAMS.length - 1);
    pickView = list(bw.pk).slice(0, 4).map((a) => [String(list(a)[0]), int(list(a)[1], 0, HERO_IDS.length - 1), list(a)[2] === 1, int(list(a)[3], 0, TEAMS.length - 1)]);
    const f = bw.f;
    if (!f || typeof f !== "object" || !Array.isArray(f.fs) || f.fs.length < 2 || f.fs.length > MAX_FIGHTERS) { fight = null; net.gotSnapshot = true; return; }

    if (!fight || fight.id !== f.id) {                               // a new match
      const humans = f.fs.filter((e) => Array.isArray(e) && e[0]).length;
      fight = {
        id: f.id, arena: int(f.a, 0, ARENAS.length - 1), teamMode: f.tm === 1, shots: [], orbs: [], texts: [], time: 0, countdown: 0, paused: false, over: false,
        overT: 0, winner: null, shake: 0, flash: 0, banner: null,
        fighters: f.fs.map((e, i) => {
          const a = list(e), person = heroes.find((h) => h.id === a[0]);
          const hero = HERO_IDS[int(a[1], 0, HERO_IDS.length - 1)];
          const team = f.tm === 1 ? int(a[20], 0, TEAMS.length - 1) : -1;
          const nf = makeFighter(i, hero, person || (a[0] ? { id: String(a[0]), keys: {} } : null),
            person ? person.name : "CPU " + (i - humans + 1),
            team >= 0 ? TEAMS[team].color : person ? person.color : COLORS[i % MAX_FIGHTERS], team);
          nf.ownerId = a[0] ? String(a[0]) : "";
          nf.tx = NaN;
          return nf;
        }),
      };
    }
    const F = fight;
    F.countdown = num(f.c);
    F.time = num(f.t);
    F.paused = f.p === 1;
    F.over = f.o === 1;
    F.shake = f.sk ? 0.1 : 0;
    F.flash = num(f.fl);
    F.banner = Array.isArray(f.bn) ? { text: String(f.bn[0]).slice(0, 40), color: /^#[0-9a-f]{3,8}$/i.test(f.bn[1]) ? f.bn[1] : "#ffffff", t: num(f.bn[2]) } : null;
    F.fighters.forEach((nf, i) => {
      const a = list(f.fs[i]);
      nf.tx = num(a[2]); nf.ty = num(a[3]);
      if (!Number.isFinite(nf.x) || Math.abs(nf.tx - nf.x) > 200 || Math.abs(nf.ty - nf.y) > 200) { nf.x = nf.tx; nf.y = nf.ty; }
      nf.vx = num(a[4]); nf.face = a[5] === -1 ? -1 : 1; nf.onGround = a[6] === 1;
      nf.health = num(a[7]); nf.lives = int(a[8], 0, B.lives); nf.out = a[9] === 1; nf.respawnT = a[10] === 1 ? 1 : 0;
      nf.inv = num(a[11]); nf.flash = a[12] === 1 ? 0.1 : 0; nf.boostPct = num(a[13]); nf.boostT = num(a[14]); nf.charge = Math.max(0, Math.min(1, num(a[15]))); nf.gold = nf.charge >= 1;
      const sw = list(a[16]);
      nf.swing = sw.length === 4 ? { t: num(sw[0]), dur: num(sw[1]) || 0.2, reach: num(sw[2]), dir: sw[3] === -1 ? -1 : 1, step: 1, hit: [] } : null;
      nf.dealt = num(a[17]); nf.flying = a[18] === 1; nf.fuel = num(a[19]);
    });
    F.winner = F.fighters[int(f.w, -1, MAX_FIGHTERS - 1)] || null;
    F.shots = list(f.sh).slice(0, 40).map((a) => ({ kind: SHOT_KINDS[int(list(a)[0], 0, 4)], x: num(list(a)[1]), y: num(list(a)[2]), vx: num(list(a)[3]), size: num(list(a)[4]) || 8, spin: num(list(a)[5]) }));
    F.orbs = list(f.or).slice(0, 8).map((a) => ({ kind: ORB_KINDS[int(list(a)[0], 0, 1)], x: num(list(a)[1]), y: num(list(a)[2]), r: num(list(a)[3]) || 16, flash: list(a)[4] === 1 ? 0.1 : 0 }));
    net.gotSnapshot = true;
    replayEvents(m.ev);
  }

  // Client: floating numbers and messages the host passed on.
  function event(e) {
    if (!fight || e[0] !== "t") return;
    const color = typeof e[4] === "string" && /^#[0-9a-f]{3,8}$/i.test(e[4]) ? e[4] : "#ffffff";
    fight.texts.push({ x: Number(e[1]) || 0, y: Number(e[2]) || 0, text: String(e[3]).slice(0, 40), color, t: e[5] === 1 ? 2 : 1.1, big: e[5] === 1 });
  }

  // Client: between snapshots, glide the fighters and shots along.
  function updateClient(dt) {
    updateEffects(dt);
    if (!fight) return;
    const ease = Math.min(1, dt * 16);
    for (const f of fight.fighters) {
      if (Number.isFinite(f.tx)) { f.x += (f.tx - f.x) * ease; f.y += (f.ty - f.y) * ease; }
    }
    if (!fight.paused) for (const o of fight.shots) o.x += o.vx * dt;
    for (const t of fight.texts) { t.t -= dt; if (!t.big) t.y -= 30 * dt; }
    fight.texts = fight.texts.filter((t) => t.t > 0);
  }

  // -------------------------------------------------------------------------
  // 9. DRAWING
  // -------------------------------------------------------------------------
  function text(s, x, y, size, color, align) {
    ctx.textAlign = align || "center";
    ctx.font = "bold " + size + "px system-ui";
    ctx.fillStyle = color;
    ctx.fillText(s, x, y);
  }

  function drawStage(A, scale) {
    // the pit under and around the stage
    ctx.fillStyle = A.sky ? "#e9f3ff" : "#241a3a";
    if (A.sky) {
      const g = ctx.createLinearGradient(0, 390, 0, HEIGHT);
      g.addColorStop(0, "rgba(255,255,255,0)");
      g.addColorStop(1, "#ffffff");
      ctx.fillStyle = g;
    }
    ctx.fillRect(0, 370 + (A.sky ? 20 : 0), WIDTH, HEIGHT);
    for (const s of A.surfaces) {
      const w = s[1] - s[0];
      if (s[2] >= GROUND) {                                          // ground: grass on dirt, down to the bottom
        ctx.fillStyle = "#8a5a2b";
        ctx.fillRect(s[0], s[2], w, HEIGHT - s[2] + 4);
        ctx.fillStyle = "#74481f";
        for (let x = s[0] + 12; x < s[1] - 20; x += 46) { ctx.fillRect(x, s[2] + 34, 18, 8); ctx.fillRect(x + 22, s[2] + 56, 14, 7); }
        ctx.fillStyle = "#58b947";
        ctx.fillRect(s[0] - 2, s[2], w + 4, 14);
      } else {                                                       // a floating block
        ctx.fillStyle = "#8a5a2b";
        ctx.beginPath(); ctx.roundRect(s[0], s[2], w, 26, [0, 0, 10, 10]); ctx.fill();
        ctx.fillStyle = "#58b947";
        ctx.fillRect(s[0] - 2, s[2], w + 4, 10);
      }
    }
  }

  function drawOrb(o) {
    const pulse = 1 + Math.sin(clock * 6) * 0.06;
    const color = o.kind === "heal" ? "#ff6f91" : "#ffa94d";
    const glow = ctx.createRadialGradient(o.x, o.y, 2, o.x, o.y, o.r * 2);
    glow.addColorStop(0, o.flash > 0 ? "#ffffff" : color);
    glow.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(o.x, o.y, o.r * 2 * pulse, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = o.flash > 0 ? "#ffffff" : color;
    ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(o.x, o.y, o.r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    text(o.kind === "heal" ? "♥" : "⚔", o.x, o.y + 7, 18, "#ffffff");
  }

  function drawShotBrawl(s) {
    if (s.kind === "blast") {
      ctx.fillStyle = "rgba(127, 227, 255, 0.4)";
      ctx.beginPath(); ctx.arc(s.x, s.y, s.size + 8, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#e8fbff";
      ctx.beginPath(); ctx.arc(s.x, s.y, s.size - 4, 0, Math.PI * 2); ctx.fill();
    } else if (s.kind === "shield") {
      ctx.save(); ctx.translate(s.x, s.y); ctx.rotate(s.spin);
      ctx.fillStyle = "#d33a3a"; ctx.beginPath(); ctx.arc(0, 0, 15, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#ffffff"; ctx.beginPath(); ctx.arc(0, 0, 10, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#2a5bd7"; ctx.beginPath(); ctx.arc(0, 0, 6, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    } else {
      drawShot(s);                                                   // spear, repulsor and web look just like in the adventure
    }
  }

  function drawFighter(f) {
    if (f.out || f.respawnT > 0) return;
    // fill in the record that drawHero() reads
    f.rec.player = {
      x: f.x, y: f.y, w: f.w, h: f.h, face: f.face, vx: f.vx, vy: f.vy, onGround: f.onGround,
      inv: f.inv, swing: f.swing, slamming: false, shield: false, boots: 0, suit: 0, fin: null, rot: 0,
      flying: f.flying, fuel: f.fuel,
    };
    f.rec.charge = f.charge;                                        // a full bar makes the "finisher ready" glow
    asHero(f.rec, () => { drawHero(); drawSwingSlash(player); drawChargeAura(player); });
    const x = centerX(f), y = f.y - 14;
    ctx.font = "bold 12px system-ui";
    const w = ctx.measureText(f.name).width + 10;
    ctx.fillStyle = "rgba(0,0,0,0.5)";
    ctx.fillRect(x - w / 2, y - 12, w, 16);
    text(f.name, x, y, 12, f.color);
    ctx.fillStyle = f.color;
    ctx.beginPath(); ctx.moveTo(x - 5, y + 6); ctx.lineTo(x + 5, y + 6); ctx.lineTo(x, y + 12); ctx.fill();
    if (f.flash > 0) {                                              // white flash when hit
      ctx.globalAlpha = 0.6;
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(f.x - 2, f.y, f.w + 4, f.h);
      ctx.globalAlpha = 1;
    }
  }

  function drawHud() {
    const F = fight;
    const pw = 192;                                               // up to 4 panels across; 5 to 8 fighters use a second row
    F.fighters.forEach((f, i) => {
      const x = 8 + (i % 4) * (pw + 8), y = 6 + Math.floor(i / 4) * 52;
      ctx.fillStyle = "rgba(10, 14, 40, 0.65)";
      ctx.beginPath(); ctx.roundRect(x, y, pw, 48, 8); ctx.fill();
      ctx.strokeStyle = f.color; ctx.lineWidth = 2; ctx.stroke();
      const teamTag = F.teamMode ? TEAMS[f.team].name + " · " : "";
      text(teamTag + f.name + (together && isMine(f) ? " (you)" : "") + "  ·  " + HEROES[f.heroId].name, x + 8, y + 14, 11, f.color, "left");
      const frac = Math.max(0, f.health) / B.health;
      ctx.fillStyle = "rgba(0,0,0,0.5)";
      ctx.fillRect(x + 8, y + 19, pw - 16, 13);
      ctx.fillStyle = f.out ? "#555" : frac > 0.5 ? "#4fd96b" : frac > 0.25 ? "#ffd23f" : "#ff5d5d";
      ctx.fillRect(x + 8, y + 19, (pw - 16) * frac, 13);
      text(f.out ? "OUT" : String(Math.max(0, Math.round(f.health))), x + pw / 2, y + 30, 11, "#ffffff");
      for (let l = 0; l < B.lives; l++) {                           // lives
        ctx.fillStyle = l < f.lives ? f.color : "rgba(255,255,255,0.2)";
        ctx.beginPath(); ctx.arc(x + 14 + l * 14, y + 40, 4.5, 0, Math.PI * 2); ctx.fill();
      }
      if (!f.out) {                                                 // finisher charge (hold Z)
        const ready = f.charge >= 1;
        ctx.fillStyle = "rgba(0,0,0,0.5)"; ctx.fillRect(x + 62, y + 36, 62, 7);
        ctx.fillStyle = ready ? "#ffe45e" : "#7fb2ff"; ctx.fillRect(x + 62, y + 36, 62 * f.charge, 7);
      }
      if (f.boostPct > 0) text("+" + f.boostPct + "% " + Math.ceil(f.boostT) + "s", x + pw - 8, y + 43, 10, "#ffb347", "right");
      else if (f.gold && Math.floor(clock * 4) % 2 === 0) text("★ READY (Z)", x + pw - 8, y + 43, 10, "#ffe45e", "right");
    });
  }

  function drawFight() {
    const F = fight, A = ARENAS[F.arena];
    ctx.save();
    ctx.clearRect(0, 0, WIDTH, HEIGHT);
    camera = 0;
    drawBackground();
    if (F.shake > 0) ctx.translate((Math.random() - 0.5) * 8, (Math.random() - 0.5) * 8);
    drawStage(A);
    for (const o of F.orbs) drawOrb(o);
    for (const s of F.shots) drawShotBrawl(s);
    for (const f of F.fighters) drawFighter(f);
    drawEffects();
    for (const t of F.texts) { ctx.globalAlpha = Math.min(1, t.t * 2); text(t.text, t.x, t.y, 16, t.color); }
    ctx.globalAlpha = 1;
    ctx.restore();
    if (F.flash > 0) { ctx.fillStyle = "rgba(255,255,255," + Math.min(0.8, F.flash) + ")"; ctx.fillRect(0, 0, WIDTH, HEIGHT); }
    drawHud();
    if (F.banner) text(F.banner.text, WIDTH / 2, 150, 44, F.banner.color);
    if (F.countdown > 0) text(F.countdown > 0.8 ? "READY?" : "FIGHT!", WIDTH / 2, 190, 64, "#ffe45e");
    else if (F.time < 0.7) text("FIGHT!", WIDTH / 2, 190, 64, "#ffe45e");
    if (F.over) text(F.winner ? (F.teamMode ? "Team " + TEAMS[F.winner.team].name : F.winner.name) + " wins!" : "Knock-out!", WIDTH / 2, 190, 56, F.winner ? F.winner.color : "#ffffff");
    if (F.paused) {
      ctx.fillStyle = "rgba(10, 14, 40, 0.72)"; ctx.fillRect(0, 0, WIDTH, HEIGHT);
      text("PAUSED", WIDTH / 2, 190, 54, "#ffe45e");
      text(isHost() ? "P to keep fighting  ·  N to quit to the setup screen" : "The host paused the game", WIDTH / 2, 235, 18, "#eef0ff");
    }
  }

  function drawPreviewHero(id, x, y, scale) {
    const saved = heroId;
    heroId = id;
    const dummy = { x: -13, y: -44, w: 26, h: 44, face: 1, vx: 0, vy: 0, onGround: true, inv: 0, swing: null, slamming: false, boots: 0, suit: 0, shield: false, preview: true };
    ctx.save(); ctx.translate(x, y); ctx.scale(scale, scale);
    drawHero(dummy);
    ctx.restore();
    heroId = saved;
  }

  function drawModeScreen() {
    ctx.fillStyle = "rgba(10, 14, 40, 0.92)"; ctx.fillRect(0, 0, WIDTH, HEIGHT);
    text("CHOOSE A MODE", WIDTH / 2, 62, 40, "#ffe45e");
    const cards = [
      ["ADVENTURE", "Run the course and fight the bosses. 1 to 4 players.", "#6fa8ff"],
      ["FREE FIGHT", "Smash-style battle on one of 5 arenas. Up to 8 fighters, solo or in teams.", "#ff7a7a"],
      ["TOURNAMENT", "Coming soon!", "#777"],
    ];
    cards.forEach((c, i) => {
      const y = 100 + i * 98, sel = i === modeRow;
      ctx.fillStyle = sel ? "#2a3168" : "#161a3a";
      ctx.beginPath(); ctx.roundRect(120, y, 560, 84, 12); ctx.fill();
      ctx.strokeStyle = sel ? "#ffe45e" : "rgba(255,255,255,0.2)"; ctx.lineWidth = sel ? 4 : 2; ctx.stroke();
      text(c[0], 150, y + 38, 28, c[2], "left");
      text(c[1], 150, y + 66, 15, "#cfd4f5", "left");
    });
    text(isHost() ? "↑ ↓ to choose        Enter to go" : "The host is choosing...", WIDTH / 2, 420, 18, "#eef0ff");
  }

  function drawArenaPreview(A, x, y, w) {
    const s = w / WIDTH;
    ctx.save();
    ctx.beginPath(); ctx.rect(x, y, w, HEIGHT * s); ctx.clip();
    ctx.translate(x, y); ctx.scale(s, s);
    const g = ctx.createLinearGradient(0, 0, 0, 370);
    g.addColorStop(0, "#3a7bd5"); g.addColorStop(1, "#a9dcff");
    ctx.fillStyle = g; ctx.fillRect(0, 0, WIDTH, HEIGHT);
    drawStage(A);
    ctx.restore();
    ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 2; ctx.strokeRect(x, y, w, HEIGHT * s);
  }

  function drawSetup() {
    ctx.fillStyle = "rgba(10, 14, 40, 0.94)"; ctx.fillRect(0, 0, WIDTH, HEIGHT);
    text("FREE FIGHT", WIDTH / 2, 40, 34, "#ffe45e");
    const rows = setupRows();
    settings.row = Math.min(settings.row, rows.length - 1);
    const labels = { arena: "Arena", hero: "Your hero", mode: "Game type", myteam: "Your team", count: "Computer fighters", level: "Difficulty" };
    const A = ARENAS[settings.arena];
    const rowH = Math.min(42, Math.floor(350 / rows.length)), boxH = rowH - 5, fs = rowH < 30 ? 13 : 15;
    rows.forEach((r, i) => {
      const y = 60 + i * rowH, sel = i === settings.row, ty = y + boxH / 2 + 5;
      ctx.fillStyle = sel ? "#2a3168" : "#161a3a";
      ctx.beginPath(); ctx.roundRect(30, y, 440, boxH, 8); ctx.fill();
      if (sel) { ctx.strokeStyle = "#ffe45e"; ctx.lineWidth = 3; ctx.stroke(); }
      if (r === "go") { text("▶  FIGHT!", 250, ty + 2, rowH < 30 ? 18 : 22, "#7dff9a"); return; }
      let label = labels[r], value = "", teamValue = -1;
      if (r === "arena") value = (settings.arena + 1) + ". " + A.name;
      else if (r === "hero") { value = HEROES[HERO_IDS[settings.hero]].name; if (settings.teamMode) teamValue = settings.myTeam; }
      else if (r === "mode") value = settings.teamMode ? "Teams" : "Free for all";
      else if (r === "myteam") value = TEAMS[settings.myTeam].name;
      else if (r === "count") value = String(settings.count);
      else if (r === "level") value = LEVELS[settings.level].name;
      else { const k = Number(r.slice(3)); label = "CPU " + (k + 1) + " hero"; value = HEROES[HERO_IDS[settings.opp[k]]].name; if (settings.teamMode) teamValue = settings.oppTeam[k]; }
      text(label, 44, ty, fs, "#cfd4f5", "left");
      if (teamValue >= 0 && r !== "myteam") {                          // team colour chip (press T to change)
        ctx.fillStyle = TEAMS[teamValue].color;
        ctx.beginPath(); ctx.roundRect(300, y + 3, 56, boxH - 6, 6); ctx.fill();
        text(TEAMS[teamValue].name, 328, ty - 1, 12, "#101428");
      }
      text((sel ? "◀  " : "") + value + (sel ? "  ▶" : ""), 456, ty, fs + 2, r === "myteam" ? TEAMS[settings.myTeam].color : "#ffffff", "right");
    });
    // right side: the arena, and who is fighting
    drawArenaPreview(A, 500, 64, 270);
    text(A.tag, 635, 64 + 152 + 18, 14, "#cfd4f5");
    const ids = together ? [] : [HERO_IDS[settings.hero]];
    const teams = together ? [] : [settings.myTeam];
    for (let i = 0; i < settings.count; i++) { ids.push(HERO_IDS[settings.opp[i]]); teams.push(settings.oppTeam[i]); }
    const perRow = Math.min(4, Math.max(1, ids.length)), sc = ids.length > 4 ? 0.95 : 1.3;
    ids.forEach((id, i) => {
      const cx = 500 + 270 / (perRow * 2) * (1 + (i % perRow) * 2), baseY = ids.length > 4 ? 318 + Math.floor(i / 4) * 66 : 356;
      const label = together ? "CPU " + (i + 1) : i === 0 ? "You" : "CPU " + i;
      drawPreviewHero(id, cx, baseY, sc);
      text(label, cx, baseY + 14, 12, settings.teamMode ? TEAMS[teams[i]].color : COLORS[(together ? humanCount() + i : i) % MAX_FIGHTERS]);
    });
    if (together) text(humanCount() + " player" + (humanCount() === 1 ? "" : "s") + " + " + settings.count + " computer" + (settings.count === 1 ? "" : "s"), 635, 262, 15, "#ffffff");
    if (!teamsOk()) text("Teams needs at least 2 different teams!", 635, 282, 14, "#ff7a7a");
    const help = settings.teamMode ? "↑ ↓ pick a row    ← → change it    T team    Enter " : "↑ ↓ pick a row    ← → change it    Enter ";
    text(isHost() ? help + (together ? "to pick heroes" : "to fight") + "    N back" : "The host is choosing the arena...", WIDTH / 2, 436, 14, "#eef0ff");
  }

  function drawPick() {
    ctx.fillStyle = "rgba(10, 14, 40, 0.94)"; ctx.fillRect(0, 0, WIDTH, HEIGHT);
    text("PICK YOUR HEROES", WIDTH / 2, 48, 36, "#ffe45e");
    const rows = isHost() ? heroes.map((h) => [h.id, pickOf(h).idx, !!pickOf(h).ready, pickOf(h).team]) : pickView;
    rows.forEach(([id, idx, ready, team], i) => {
      const person = heroes.find((h) => h.id === id);
      const y = 76 + i * 76, mine = id === net.myId;
      ctx.fillStyle = mine ? "#2a3168" : "#161a3a";
      ctx.beginPath(); ctx.roundRect(30, y, 440, 68, 10); ctx.fill();
      if (mine) { ctx.strokeStyle = "#ffe45e"; ctx.lineWidth = 3; ctx.stroke(); }
      drawPreviewHero(HERO_IDS[idx], 70, y + 62, 1.1);
      text(person ? person.name : "Player", 110, y + 28, 18, settings.teamMode ? TEAMS[team].color : person ? person.color : "#ffffff", "left");
      text((mine ? "◀  " : "") + HEROES[HERO_IDS[idx]].name + (mine ? "  ▶" : ""), 110, y + 54, 16, "#ffffff", "left");
      if (settings.teamMode) {
        ctx.fillStyle = TEAMS[team].color;
        ctx.beginPath(); ctx.roundRect(330, y + 8, 124, 24, 6); ctx.fill();
        text("Team " + TEAMS[team].name, 392, y + 25, 14, "#101428");
      }
      text(ready ? "✓ READY" : "...", 456, y + 56, 16, ready ? "#7dff9a" : "#cfd4f5", "right");
    });
    const A = ARENAS[settings.arena];
    drawArenaPreview(A, 500, 78, 270);
    text(A.name + ": " + A.tag, 635, 78 + 152 + 20, 14, "#cfd4f5");
    text(settings.count + " computer" + (settings.count === 1 ? "" : "s") + ", " + LEVELS[settings.level].name, 635, 270, 15, "#ffffff");
    if (settings.teamMode) {
      const bad = rows.every((r) => r[2]) && !teamsOk();
      text(bad ? "Teams needs at least 2 different teams!" : "Teams: computers are on " + [...new Set(settings.oppTeam.slice(0, settings.count))].map((t) => TEAMS[t].name).join(", "), 635, 292, 13, bad ? "#ff7a7a" : "#cfd4f5");
    }
    text(settings.teamMode ? "← → hero    ↑ ↓ or T  your team    Enter  when you're ready" : "← →  or  1-5  to choose your hero        Enter  when you're ready", WIDTH / 2, 438, 15, "#eef0ff");
  }

  function drawOver() {
    const F = fight;
    ctx.fillStyle = "rgba(10, 14, 40, 0.78)"; ctx.fillRect(0, 0, WIDTH, HEIGHT);
    const you = F.fighters.find(isMine) || F.fighters[0];
    const won = F.winner && (F.teamMode ? F.winner.team === you.team : isMine(F.winner));
    const winName = F.winner ? (F.teamMode ? "TEAM " + TEAMS[F.winner.team].name.toUpperCase() : F.winner.name) : "";
    text(won ? (F.teamMode ? "YOUR TEAM WINS!" : "YOU WIN!") : F.winner ? winName + " WINS" : "KNOCK-OUT", WIDTH / 2, 130, 56, won ? "#7dff9a" : "#ff7a7a");
    text("Damage you dealt: " + Math.round(you.dealt), WIDTH / 2, 190, 20, "#eef0ff");
    text("Your lives left: " + you.lives + " of " + B.lives, WIDTH / 2, 222, 20, "#eef0ff");
    text("Match time: " + Math.floor(F.time / 60) + ":" + String(Math.floor(F.time % 60)).padStart(2, "0"), WIDTH / 2, 254, 20, "#eef0ff");
    text(isHost() ? "Enter: fight again     N: change the setup" : "Waiting for the host...", WIDTH / 2, 330, 20, "#ffe45e");
  }

  function draw() {
    if (state === "mode" || state === "bsetup") {
      ctx.save(); ctx.clearRect(0, 0, WIDTH, HEIGHT); camera = 0; drawBackground(); ctx.restore();
      if (state === "mode") drawModeScreen(); else drawSetup();
    } else if (state === "bpick") {
      ctx.save(); ctx.clearRect(0, 0, WIDTH, HEIGHT); camera = 0; drawBackground(); ctx.restore();
      drawPick();
    } else if (fight) {
      drawFight();
      if (state === "bover") drawOver();
    }
  }

  // -------------------------------------------------------------------------
  // 10. HOOKS for game.js
  // -------------------------------------------------------------------------
  window.Brawl = {
    owns, key, update, draw, snapshot, apply, event, updateClient, teamChanged,
    debug: { settings, ARENAS, MOVES, LEVELS, B, get fight() { return fight; }, startFight },
  };
})();
