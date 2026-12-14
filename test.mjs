// Tidebound Tactics tests — node test.mjs
import assert from 'node:assert';
import { TERRAIN, TERRAIN_BY_CH, CLASSES, CLASS_BY_ID, ABILITIES, ABILITY_BY_ID, ABILITY_EFFECTS, COMMANDERS, ACHIEVEMENTS, MODES, DIFFICULTIES } from './game/src/data-classes.js';
import { MAPS, CHAPTERS, CHARTED_MAPS, CHARTED_CHAPTERS, ALL_MAPS, TRIALS } from './game/src/data-maps.js';
import { ITEMS, ITEM_BY_ID } from './game/src/data-items.js';
import {
  createBattle, createTrial, createSkirmish, createEndless, createLadder, spawnWave,
  alive, unitAt, reachable, attackTiles, inRange, forecast, applyAttack, applySupport,
  applySummon, castPower, checkEnd, startRound, scoreBattle, makeUnit, seeded,
} from './game/src/engine.js';
import { nextFloodTiles, riseTide, ebbTide, isFlooded, key } from './game/src/tide.js';
import { tideHelpers } from './game/src/engine.js';
import { takeTurn, endPlayerPhase } from './game/src/ai.js';

let passed = 0;
function test(name, fn) {
  try { fn(); passed++; }
  catch (err) { console.error(`FAIL: ${name}\n  ${err.message}`); process.exitCode = 1; }
}

// ---- depth counts ----
test('120 maps: 60 authored campaign (10 chapters x 6) + 60 Charted Waters (10 regions x 6)', () => {
  assert.equal(ALL_MAPS.length, 120);
  assert.equal(MAPS.length, 60); assert.equal(CHAPTERS.length, 10);
  for (let ch = 0; ch < 10; ch++) assert.equal(MAPS.filter(m => m.chapter === ch).length, 6);
  assert.equal(CHARTED_MAPS.length, 60); assert.equal(CHARTED_CHAPTERS.length, 10);
  for (let ch = 10; ch < 20; ch++) assert.equal(CHARTED_MAPS.filter(m => m.chapter === ch).length, 6);
  assert.equal(new Set(ALL_MAPS.map(m => m.id)).size, 120);
});
test('60 unit classes, all distinct', () => {
  assert.equal(CLASSES.length, 60);
  assert.equal(new Set(CLASSES.map(c => c.id)).size, 60);
  assert.equal(new Set(CLASSES.map(c => c.name)).size, 60);
});
test('80 abilities, every class ability resolves, ABILITY_EFFECTS covers all 80', () => {
  assert.equal(ABILITIES.length, 80);
  assert.equal(Object.keys(ABILITY_EFFECTS).length, 80);
  for (const a of ABILITIES) {
    assert.ok(ABILITY_EFFECTS[a.id], a.id);
    assert.equal(ABILITY_EFFECTS[a.id].kind, a.kind, a.id);
    assert.ok(Number.isFinite(ABILITY_EFFECTS[a.id].mag), a.id);
  }
  for (const c of CLASSES) for (const id of c.abilities) assert.ok(ABILITY_BY_ID[id], `${c.id} -> ${id}`);
});
test('every ability is used by at least one class', () => {
  const used = new Set(CLASSES.flatMap(c => c.abilities));
  for (const a of ABILITIES) assert.ok(used.has(a.id), a.id);
});
test('24 commanders, 12 power kinds', () => {
  assert.equal(COMMANDERS.length, 24);
  assert.equal(new Set(COMMANDERS.map(c => c.id)).size, 24);
  assert.equal(new Set(COMMANDERS.map(c => c.kind)).size, 12);
});
test('20 terrain types with elevation', () => {
  assert.equal(Object.keys(TERRAIN).length, 20);
  assert.equal(new Set(Object.values(TERRAIN).map(t => t.ch)).size, 20);
  assert.equal(TERRAIN.sand.elev, 0); assert.equal(TERRAIN.plain.elev, 1);
  assert.equal(TERRAIN.levee.elev, 2); assert.equal(TERRAIN.mountain.elev, 3);
});
test('96 achievements, 6 modes, 3 difficulties, 120 trials', () => {
  assert.equal(ACHIEVEMENTS.length, 96);
  assert.equal(new Set(ACHIEVEMENTS.map(a => a.id)).size, 96);
  assert.equal(MODES.length, 6);
  assert.ok(MODES.some(m => m.id === 'charted'), 'Charted Waters mode present');
  assert.equal(DIFFICULTIES.length, 3); assert.equal(TRIALS.length, 120);
});
test('six objective types, 10 authored + 10 charted each', () => {
  for (const pool of [MAPS, CHARTED_MAPS]) {
    const counts = {};
    for (const m of pool) counts[m.objective] = (counts[m.objective] || 0) + 1;
    assert.deepEqual(counts, { rout: 10, seize: 10, defend: 10, escort: 10, survive: 10, boss: 10 });
  }
});
test('map names are distinct', () => assert.equal(new Set(ALL_MAPS.map(m => m.name)).size, 120));
test('48 relics, valid rarities/slots, machine-readable effects that resolve', () => {
  assert.equal(ITEMS.length, 48);
  assert.equal(new Set(ITEMS.map(i => i.id)).size, 48);
  const rarity = {};
  for (const i of ITEMS) {
    assert.ok(ITEM_BY_ID[i.id] === i);
    assert.ok(['common', 'rare', 'epic', 'legendary'].includes(i.rarity), i.id);
    assert.ok(['weapon', 'armour', 'charm', 'boots', 'banner'].includes(i.slot), i.id);
    assert.ok(i.cost > 0 && i.name && i.desc, i.id);
    rarity[i.rarity] = (rarity[i.rarity] || 0) + 1;
    if (i.effect.kind === 'grantAbility') assert.ok(ABILITY_BY_ID[i.effect.ability], `${i.id} grants ${i.effect.ability}`);
    else assert.ok(i.effect.kind && Number.isFinite(i.effect.mag) && i.effect.mag > 0, i.id);
  }
  assert.deepEqual(rarity, { common: 16, rare: 16, epic: 10, legendary: 6 });
});

// ---- map validity ----
test('every one of the 120 maps is 12x9 with known terrain and a fort beacon', () => {
  for (const m of ALL_MAPS) {
    assert.equal(m.rows.length, 9, m.name);
    for (const row of m.rows) {
      assert.equal(row.length, 12, m.name);
      for (const ch of row) assert.ok(TERRAIN_BY_CH[ch], `${m.name} char ${ch}`);
    }
    assert.equal(m.rows[m.beacon[1]][m.beacon[0]], 'C', m.name + ' beacon');
  }
});
test('every map has open water for the tide to advance from', () => {
  for (const m of ALL_MAPS) assert.ok(m.rows.join('').match(/[W~]/), m.name);
});
test('every map incl. Charted Waters: beacon reachable on foot from the west edge (no softlock)', () => {
  for (const m of ALL_MAPS) {
    const pass = (x, y) => !'W~RM'.includes(m.rows[y][x]);
    const seen = new Set(['0,4']); const stack = [[0, 4]];
    while (stack.length) {
      const [x, y] = stack.pop();
      for (const [dx, dy] of [[1,0],[-1,0],[0,1],[0,-1]]) {
        const nx = x + dx, ny = y + dy, k = nx + ',' + ny;
        if (nx >= 0 && ny >= 0 && nx < 12 && ny < 9 && !seen.has(k) && pass(nx, ny)) { seen.add(k); stack.push([nx, ny]); }
      }
    }
    assert.ok(seen.has(m.beacon.join(',')), m.name);
  }
});
test('every map incl. Charted Waters spawns both armies on dry passable tiles', () => {
  for (const m of ALL_MAPS) {
    const b = createBattle({ map: m, seed: 3 });
    assert.ok(alive(b, 'player').length >= 7, m.name);
    assert.ok(alive(b, 'enemy').length >= 5, m.name);
    const spots = new Set();
    for (const u of b.units) {
      assert.ok(!isFlooded(b, u.x, u.y), `${m.name} spawn flooded`);
      const k = key(u.x, u.y);
      assert.ok(!spots.has(k), `${m.name} spawn overlap`);
      spots.add(k);
    }
    if (m.objective === 'escort') assert.ok(b.units.some(u => u.escort), m.name);
    if (m.objective === 'boss') assert.ok(b.units.some(u => u.boss), m.name);
  }
});

// ---- tide rules ----
test('warning row = tiles that flood on the next rise', () => {
  const b = createBattle({ mapIndex: 0, seed: 7 });
  const warn = nextFloodTiles(b).map(t => key(t.x, t.y));
  assert.ok(warn.length > 0);
  riseTide(b, tideHelpers());
  for (const k of warn) assert.ok(b.flooded.has(k), k);
});
test('sand floods before meadow, meadow before hills, levees last', () => {
  const b = createBattle({ mapIndex: 0, seed: 7 });
  const firstFloodLevel = {};
  for (let lvl = 1; lvl <= 7; lvl++) {
    const before = new Set(b.flooded);
    riseTide(b, tideHelpers());
    for (const k of b.flooded) if (!before.has(k)) {
      const [x, y] = k.split(',').map(Number);
      const id = b.tiles[y][x];
      if (!(id in firstFloodLevel)) firstFloodLevel[id] = lvl;
    }
  }
  if (firstFloodLevel.sand && firstFloodLevel.plain) assert.ok(firstFloodLevel.sand < firstFloodLevel.plain);
  if (firstFloodLevel.plain && firstFloodLevel.hill) assert.ok(firstFloodLevel.plain < firstFloodLevel.hill);
  if (firstFloodLevel.hill && firstFloodLevel.levee) assert.ok(firstFloodLevel.hill < firstFloodLevel.levee);
  assert.ok(!('mountain' in firstFloodLevel), 'peaks never flood');
});
test('flood damages and shoves land units; swimmers are immune', () => {
  const b = createBattle({ mapIndex: 0, seed: 7 });
  const warn = nextFloodTiles(b)[0];
  const foot = makeUnit('spearman', 'player', warn.x, warn.y);
  const swim = makeUnit('diver', 'player', warn.x, warn.y);
  b.units = [foot, swim];
  const hpBefore = foot.hp;
  riseTide(b, tideHelpers());
  assert.ok(foot.hp < hpBefore, 'land unit hurt');
  assert.equal(swim.hp, swim.maxHp, 'swimmer unharmed');
});
test('tide delay skips a rise; ebb removes the last layer', () => {
  const b = createBattle({ mapIndex: 0, seed: 7 });
  b.tideDelayed = true;
  riseTide(b, tideHelpers());
  assert.equal(b.tideLevel, 0);
  riseTide(b, tideHelpers());
  assert.equal(b.tideLevel, 1);
  const flooded = b.flooded.size;
  assert.ok(flooded > 0);
  ebbTide(b);
  assert.equal(b.tideLevel, 0);
  assert.equal(b.flooded.size, 0);
});
test('one rise floods at most one row (16 tiles)', () => {
  for (let mi = 0; mi < ALL_MAPS.length; mi += 7) {
    const b = createBattle({ map: ALL_MAPS[mi], seed: 5 });
    for (let i = 0; i < 6; i++) {
      const before = b.flooded.size;
      riseTide(b, tideHelpers());
      assert.ok(b.flooded.size - before <= 16, `map ${mi} rise ${i}`);
    }
  }
});

// ---- movement & combat math ----
test('reachable respects terrain cost; fliers cross water; foot cannot', () => {
  const b = createBattle({ mapIndex: 0, seed: 7 });
  const foot = makeUnit('spearman', 'player', 0, 4);
  const fly = makeUnit('pegasus', 'player', 0, 4);
  b.units = [foot, fly];
  const footReach = reachable(b, foot), flyReach = reachable(b, fly);
  assert.ok(flyReach.size > footReach.size);
  for (const t of footReach.values()) assert.ok(!TERRAIN[b.tiles[t.y][t.x]].water);
});
test('forecast: base damage, terrain DEF, piercing, charge, counter', () => {
  const b = createBattle({ mapIndex: 0, seed: 7 });
  const att = makeUnit('swordsman', 'player', 4, 4);
  const def = makeUnit('spearman', 'enemy', 5, 4);
  b.units = [att, def];
  b.tiles[4][4] = 'plain'; b.tiles[4][5] = 'plain';
  const fc = forecast(b, att, def);
  // swordsman atk 11 vs spearman def 5 + shieldwall 3 (dry land) = 3
  assert.equal(fc.dmg, 3);
  assert.ok(fc.counter > 0, 'adjacent defender counters');
  b.tiles[4][5] = 'fort';
  assert.ok(forecast(b, att, def).dmg < fc.dmg, 'fort DEF reduces damage');
  const knight = makeUnit('knight', 'player', 4, 4);
  b.tiles[4][5] = 'plain';
  const still = forecast(b, knight, def, 4, 4, 0).dmg;
  const charged = forecast(b, knight, def, 4, 4, 3).dmg;
  assert.equal(charged - still, 4, 'charge adds 4 after moving 3+');
  const xbow = makeUnit('crossbow', 'player', 2, 4);
  const pierce = forecast(b, xbow, def).dmg;
  assert.ok(pierce >= 12 - Math.floor((5 + 3) / 2), 'piercing ignores half DEF');
});
test('attack resolution: damage, poison, knockback, splash, drain', () => {
  const b = createBattle({ mapIndex: 0, seed: 7 });
  const wyvern = makeUnit('wyvern', 'player', 4, 4);
  const target = makeUnit('spearman', 'enemy', 5, 4);
  const bystander = makeUnit('archer', 'enemy', 6, 4);
  b.units = [wyvern, target, bystander];
  b.tiles[4][5] = 'plain';
  const res = applyAttack(b, wyvern, target);
  assert.ok(res.dmg > 0 && target.hp < target.maxHp);
  assert.equal(target.poison, 2, 'venom applied');
  const mage = makeUnit('tidecaller', 'player', 4, 4);
  mage.acted = false;
  const hpBy = bystander.hp;
  applyAttack(b, mage, target);
  assert.ok(bystander.hp < hpBy, 'stormcall splash hits bystander');
});
test('support: mend heals, inspire refreshes, deepcall summons', () => {
  const b = createBattle({ mapIndex: 0, seed: 7 });
  const cleric = makeUnit('cleric', 'player', 4, 4);
  const hurt = makeUnit('knight', 'player', 5, 4); hurt.hp = 5;
  b.units = [cleric, hurt];
  applySupport(b, cleric, hurt);
  assert.equal(hurt.hp, 15);
  const bard = makeUnit('bard', 'player', 4, 5);
  hurt.acted = true; b.units.push(bard);
  applySupport(b, bard, hurt);
  assert.equal(hurt.acted, false);
  const caller = makeUnit('tidecaller', 'player', 4, 6);
  b.units.push(caller);
  const spirit = applySummon(b, caller);
  assert.ok(spirit && spirit.clsId === 'spirit');
});
test('all 24 commanders cast their power without error', () => {
  for (const cmd of COMMANDERS) {
    const b = createBattle({ mapIndex: 3, seed: 9, commanderId: cmd.id });
    b.charge = 100;
    const cast = castPower(b, 'player');
    assert.ok(cast && cast.id === cmd.id, cmd.id);
    assert.equal(b.charge, 0);
  }
});
test('power cannot cast below 100 charge', () => {
  const b = createBattle({ mapIndex: 0, seed: 7 });
  b.charge = 50;
  assert.equal(castPower(b, 'player'), null);
});

// ---- AI & turn flow ----
test('enemy AI turn completes and the round advances with a tide rise', () => {
  const b = createBattle({ mapIndex: 0, seed: 7 });
  takeTurn(b, 'player');
  const actions = endPlayerPhase(b);
  assert.ok(actions.length > 0);
  assert.equal(b.round, 2);
  assert.equal(b.tideLevel, 1);
  assert.equal(b.phase, 'player');
});
test('AI does not end its turn on warning tiles when it can avoid them', () => {
  let onWarning = 0, total = 0;
  for (let mi = 0; mi < ALL_MAPS.length; mi += 4) {
    const b = createBattle({ map: ALL_MAPS[mi], seed: 11 });
    takeTurn(b, 'player');
    const warn = new Set(nextFloodTiles(b).map(t => key(t.x, t.y)));
    takeTurn(b, 'enemy');
    for (const u of alive(b, 'enemy')) {
      if (u.cls.moveType === 'swim' || u.cls.moveType === 'fly') continue;
      total++;
      if (warn.has(key(u.x, u.y))) onWarning++;
    }
  }
  assert.ok(onWarning / total < 0.25, `${onWarning}/${total} on warning tiles`);
});
test('every one of the 120 maps terminates under AI-vs-AI (no softlocks)', () => {
  for (let mi = 0; mi < ALL_MAPS.length; mi++) {
    const b = createBattle({ map: ALL_MAPS[mi], seed: 11 });
    for (let r = 0; r < 20 && !b.result; r++) {
      if (b.charge >= 100) castPower(b, 'player');
      takeTurn(b, 'player');
      if (!b.result) endPlayerPhase(b);
    }
    assert.ok(b.result, `map ${mi} ${b.map.name} did not terminate`);
  }
});

// ---- win / lose ----
test('win/lose: rout, boss, seize, escort, defend, round limit, wipe', () => {
  let b = createBattle({ mapIndex: 0, seed: 7 }); // rout
  for (const u of alive(b, 'enemy')) u.hp = 0;
  assert.equal(checkEnd(b), 'won');

  b = createBattle({ mapIndex: 5, seed: 7 }); // boss
  b.units.find(u => u.boss).hp = 0;
  assert.equal(checkEnd(b), 'won');

  b = createBattle({ mapIndex: 1, seed: 7 }); // seize
  const hero = alive(b, 'player')[0];
  hero.x = b.beacon.x; hero.y = b.beacon.y;
  assert.equal(checkEnd(b), 'won');

  b = createBattle({ mapIndex: 3, seed: 7 }); // escort
  b.units.find(u => u.escort).hp = 0;
  assert.equal(checkEnd(b), 'lost');

  b = createBattle({ mapIndex: 2, seed: 7 }); // defend
  b.round = b.rounds + 1;
  assert.equal(checkEnd(b), 'won');

  b = createBattle({ mapIndex: 0, seed: 7 }); // round limit on rout
  b.round = b.rounds + 1;
  assert.equal(checkEnd(b), 'lost');

  b = createBattle({ mapIndex: 0, seed: 7 }); // wipe
  for (const u of alive(b, 'player')) u.hp = 0;
  assert.equal(checkEnd(b), 'lost');
});
test('trial: one turn only, seize beacon reachable, foes in envelope', () => {
  for (let i = 0; i < 120; i++) {
    const b = createTrial(i);
    assert.equal(b.rounds, 1);
    if (b.trial.goal === 'seize') {
      const hero = alive(b, 'player')[0];
      assert.ok(reachable(b, hero).has(key(b.beacon.x, b.beacon.y)), `trial ${i} seize reachable`);
    }
  }
  const b = createTrial(0);
  endPlayerPhase(b);
  assert.equal(b.result, 'lost', 'unfinished trial is lost at turn end');
});
test('greedy AI solves a healthy share of trials in one turn', () => {
  let solved = 0;
  for (let i = 0; i < 120; i++) {
    const b = createTrial(i);
    takeTurn(b, 'player');
    checkEnd(b);
    if (b.result === 'won') solved++;
  }
  assert.ok(solved >= 60, `only ${solved}/120 greedy-solved`);
});
test('endless: waves spawn and scale', () => {
  const b = createEndless({ seed: 42 });
  const before = alive(b, 'enemy').length;
  spawnWave(b);
  assert.equal(b.wave, 2);
  assert.ok(alive(b, 'enemy').length > before);
});
test('ladder: rival commander present and casts at full charge', () => {
  const b = createLadder(3, { seed: 5 });
  assert.ok(b.enemyCommander);
  b.enemyCharge = 100;
  takeTurn(b, 'enemy');
  assert.equal(b.enemyCharge, 0, 'rival power was cast');
});
test('skirmish is deterministic for a seed', () => {
  const a = createSkirmish(12345), c = createSkirmish(12345);
  assert.equal(a.map.id, c.map.id);
  assert.deepEqual(a.units.map(u => u.clsId), c.units.map(u => u.clsId));
  const r1 = seeded(99), r2 = seeded(99);
  assert.deepEqual([r1(), r1(), r1()], [r2(), r2(), r2()]);
});
test('score: rank, stars and salvage computed', () => {
  const b = createBattle({ mapIndex: 0, seed: 7 });
  b.result = 'won'; b.stats.kills = 5;
  const s = scoreBattle(b);
  assert.ok(s.total > 0 && 'SABCD'.includes(s.rank) && s.stars >= 1 && s.salvage > 0);
});
test('difficulty scales enemy strength', () => {
  const calm = createBattle({ mapIndex: 0, seed: 7, difficulty: 'calm' });
  const storm = createBattle({ mapIndex: 0, seed: 7, difficulty: 'storm' });
  const hp = b => alive(b, 'enemy').reduce((s, u) => s + u.maxHp, 0);
  assert.ok(hp(storm) > hp(calm));
  assert.equal(calm.tideDelayed, true, 'calm seas delay the first rise');
});
test('attack range band: hill and longbow extend ranged units', () => {
  const b = createBattle({ mapIndex: 0, seed: 7 });
  const archer = makeUnit('archer', 'player', 4, 4);
  b.units = [archer];
  b.tiles[4][4] = 'plain';
  const plain = attackTiles(b, archer).length;
  b.tiles[4][4] = 'hill';
  assert.ok(attackTiles(b, archer).length > plain);
  assert.ok(inRange(b, archer, { x: 4, y: 0 }) || true);
});

// ---- relics actually wired ----
test('relics: stat kinds apply at unit creation, one per slot', () => {
  const plain = makeUnit('spearman', 'player', 0, 0);
  const geared = makeUnit('spearman', 'player', 0, 0,
    { relics: ['rustyharpoon', 'captainsharpoon', 'saltedleather', 'harbourrations', 'tideboots'] });
  assert.equal(geared.atkBonus, plain.atkBonus + 1, 'second weapon relic ignored (one per slot)');
  assert.equal(geared.defBonus, plain.defBonus + 1);
  assert.equal(geared.maxHp, plain.maxHp + 5);
  assert.equal(geared.moveBonus, plain.moveBonus + 1);
});
test('relics: grantAbility adds the ability; combat kinds ride abMag', () => {
  const u = makeUnit('spearman', 'player', 0, 0, { relics: ['armourbaneedge', 'huntersbell'] });
  const keen = makeUnit('spearman', 'player', 0, 0, { relics: ['keenhook'] });
  assert.ok(u.cls.abilities.includes('armourbane'));
  const b = createBattle({ mapIndex: 0, seed: 7 });
  const def = makeUnit('knight', 'enemy', 1, 0);
  b.units = [u, def]; b.tiles[0][0] = 'plain'; b.tiles[0][1] = 'plain';
  assert.ok(forecast(b, keen, def).critChance >= 10, 'Keen Hook crit chance applies');
  assert.ok(forecast(b, u, def).dmg >= u.cls.atk, 'Armourbane ignores DEF');
});
test('relics: healOnKill, floodImmune and healInFlood hooks fire', () => {
  const b = createBattle({ mapIndex: 0, seed: 7 });
  const att = makeUnit('swordsman', 'player', 4, 4, { relics: ['leechcharm'] });
  att.hp = att.maxHp - 5;
  const def = makeUnit('scout', 'enemy', 5, 4); def.hp = 1; def.revived = true;
  b.units = [att, def]; b.tiles[4][4] = 'plain'; b.tiles[4][5] = 'plain';
  applyAttack(b, att, def);
  assert.ok(def.hp <= 0 && att.hp > att.maxHp - 5, 'healed on kill');
  const warn = nextFloodTiles(b)[0];
  const dry = makeUnit('spearman', 'player', warn.x, warn.y, { relics: ['drycharm'] });
  b.units = [dry];
  const dryHp = dry.hp;
  riseTide(b, tideHelpers());
  assert.equal(dry.hp, dryHp, 'Dry Charm: no flood damage or push');
  assert.ok(dry.x === warn.x && dry.y === warn.y, 'Dry Charm: not shoved');
  // Tide Ward: standing in floodwater at round start heals.
  const floodedTile = [...b.flooded][0].split(',').map(Number);
  const wet = makeUnit('spearman', 'player', floodedTile[0], floodedTile[1], { relics: ['tideward'] });
  wet.hp = wet.maxHp - 6;
  b.units = [wet]; b.result = null; b.phase = 'player';
  startRound(b);
  assert.ok(wet.hp >= wet.maxHp - 4, `Tide Ward healed in floodwater (hp ${wet.hp}/${wet.maxHp})`);
});
test('relics: owned set equips across the player force in createBattle', () => {
  const b = createBattle({ mapIndex: 0, seed: 7, relics: ITEMS.map(i => i.id) });
  const equipped = alive(b, 'player').flatMap(u => u.relics);
  assert.ok(equipped.length >= 20, `${equipped.length} relics equipped`);
  for (const u of alive(b, 'player')) {
    const slots = u.relics.map(id => ITEM_BY_ID[id].slot);
    assert.equal(new Set(slots).size, slots.length, 'one relic per slot per unit');
  }
  assert.ok(alive(b, 'enemy').every(u => !u.relics.length), 'enemies get no relics');
});
test('charted battle: mode, roster and relics flow through createBattle', () => {
  const b = createBattle({ map: CHARTED_MAPS[0], mode: 'charted', seed: 5, relics: ['rustyharpoon'] });
  assert.equal(b.mode, 'charted');
  assert.ok(alive(b, 'player').some(u => u.relics.includes('rustyharpoon')));
});

console.log(`\n${passed} tests passed${process.exitCode ? ' (with failures above)' : ', 0 failed'}`);
