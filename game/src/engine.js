// Tidebound Tactics — battle engine. Pure logic, no DOM: the same code runs
// in the browser and under node in test.mjs. Deterministic seeded RNG.
import { TERRAIN, TERRAIN_BY_CH, CLASS_BY_ID, ABILITY_BY_ID, ABILITY_EFFECTS, COMMANDERS, DIFFICULTIES } from './data-classes.js';
import { MAPS, ALL_MAPS, TRIALS } from './data-maps.js';
import { ITEM_BY_ID } from './data-items.js';
import { key, inBounds, terrainAt, isFlooded, isWaterTerrain, riseTide, ebbTide, nextFloodTiles } from './tide.js';

export { key, inBounds, terrainAt, isFlooded, nextFloodTiles };

// ---- deterministic RNG (mulberry32) ----
export function rngNext(b) {
  b.rngState = (b.rngState + 0x6D2B79F5) >>> 0;
  let t = b.rngState;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
export function seeded(seed) { const b = { rngState: seed >>> 0 }; return () => rngNext(b); }

let uidSeq = 1;
export function makeUnit(clsId, side, x, y, opts = {}) {
  const baseCls = CLASS_BY_ID[clsId];
  // Tide relics: one per slot per unit. Stat kinds fold into the bonuses,
  // grantAbility adds the ability, every other kind rides along as a
  // relicEffect that abMag() reads exactly like an ability kind.
  const relics = [], seenSlots = new Set();
  for (const r of opts.relics || []) {
    const item = typeof r === 'string' ? ITEM_BY_ID[r] : r;
    if (!item || seenSlots.has(item.slot)) continue;
    seenSlots.add(item.slot); relics.push(item);
  }
  const granted = relics.filter(r => r.effect.kind === 'grantAbility').map(r => r.effect.ability);
  const cls = granted.length ? { ...baseCls, abilities: [...baseCls.abilities, ...granted] } : baseCls;
  const relicMag = kind => relics.reduce((s, r) => s + (r.effect.kind === kind ? r.effect.mag : 0), 0);
  const hp = Math.round(cls.hp * (opts.hpMul || 1)) + (opts.hpBonus || 0) + relicMag('hp');
  return {
    uid: uidSeq++, cls, clsId, side, x, y, hp, maxHp: hp,
    relics: relics.map(r => r.id),
    relicEffects: relics.filter(r => r.effect.kind !== 'grantAbility').map(r => r.effect),
    atkBonus: (opts.atkBonus || 0) + relicMag('atk'),
    defBonus: (opts.defBonus || 0) + relicMag('def'),
    moveBonus: (opts.moveBonus || 0) + relicMag('move'),
    boss: !!opts.boss, escort: !!opts.escort, acted: false, movedTiles: 0,
    shield: 0, poison: 0, poisonDmg: 0, slow: 0, slowAmt: 0, marked: 0, markedDmg: 0, inspiredCount: 0, revived: false, overwatchUsed: 0,
    startX: x, startY: y,
  };
}
export const unitAt = (b, x, y) => b.units.find(u => u.hp > 0 && u.x === x && u.y === y);
export const alive = (b, side) => b.units.filter(u => u.hp > 0 && (!side || u.side === side));
export const hasAb = (u, id) => u.cls.abilities.includes(id);
// Abilities wire by kind+mag (ABILITY_EFFECTS): tiered variants share the
// engine path with their own magnitude. A unit with two abilities of one
// kind uses the stronger; auras take the max adjacent bonus, never stack.
export const abMag = (u, kind) => Math.max(0,
  ...u.cls.abilities.map(id => {
    const e = ABILITY_EFFECTS[id]; return e && e.kind === kind ? e.mag : 0;
  }),
  ...(u.relicEffects || []).map(e => e.kind === kind ? e.mag : 0));
export const hasKind = (u, kind) => abMag(u, kind) > 0;

export function passable(b, unit, x, y) {
  if (!inBounds(b, x, y)) return false;
  const t = terrainAt(b, x, y);
  if (unit.cls.moveType === 'fly') return true;
  if (t === TERRAIN.mountain) return hasKind(unit, 'climber');
  if (t.water) return unit.cls.moveType === 'swim' || abMag(unit, 'amphibious') >= (t === TERRAIN.deep ? 2 : 1);
  return true;
}
export function moveCost(b, unit, x, y) {
  const t = terrainAt(b, x, y);
  if (unit.cls.moveType === 'fly') return 1;
  if (unit.cls.moveType === 'swim' && t.water) return 1;
  let c = t.cost;
  if (abMag(unit, 'pathfinder') >= 1 && (t === TERRAIN.forest || t === TERRAIN.marsh)) c = 1;
  if (abMag(unit, 'pathfinder') >= 2 && (t === TERRAIN.ruins || t === TERRAIN.shoal)) c = 1;
  if (hasKind(unit, 'climber') && t === TERRAIN.hill) c = 1;
  if (abMag(unit, 'climber') >= 2 && t === TERRAIN.mountain) c = 1;
  if (hasKind(unit, 'amphibious') && t.water) c = 1;
  if (b.flooded.has(key(x, y)) && unit.cls.moveType !== 'swim') c += 1;
  if (unit.cls.moveType === 'cav' && (t === TERRAIN.forest || t === TERRAIN.marsh)) c += 1;
  return c;
}
export const movePoints = u => Math.max(1, u.cls.move + u.moveBonus - (u.slow > 0 ? (u.slowAmt || 2) : 0));

// Dijkstra reachable tiles for a unit (includes its own tile at cost 0).
export function reachable(b, unit) {
  const budget = movePoints(unit);
  const dist = new Map([[key(unit.x, unit.y), { x: unit.x, y: unit.y, cost: 0, from: null }]]);
  const queue = [{ x: unit.x, y: unit.y, cost: 0 }];
  while (queue.length) {
    queue.sort((a, c) => a.cost - c.cost);
    const cur = queue.shift();
    if (cur.cost > (dist.get(key(cur.x, cur.y))?.cost ?? 99)) continue;
    for (const [dx, dy] of [[1,0],[-1,0],[0,1],[0,-1]]) {
      const x = cur.x + dx, y = cur.y + dy;
      if (!passable(b, unit, x, y)) continue;
      const occ = unitAt(b, x, y);
      if (occ && occ.side !== unit.side && !hasKind(unit, 'ghost')) continue;
      const cost = cur.cost + moveCost(b, unit, x, y);
      if (cost > budget) continue;
      const k = key(x, y);
      if (cost < (dist.get(k)?.cost ?? 99)) {
        dist.set(k, { x, y, cost, from: key(cur.x, cur.y) });
        queue.push({ x, y, cost });
      }
    }
  }
  // Blink: teleport ring instead of walking.
  const blinkRange = abMag(unit, 'blink');
  if (blinkRange) {
    for (let y = 0; y < b.h; y++) for (let x = 0; x < b.w; x++) {
      const d = Math.abs(x - unit.x) + Math.abs(y - unit.y);
      if (d >= 1 && d <= blinkRange && passable(b, unit, x, y) && !dist.has(key(x, y)))
        dist.set(key(x, y), { x, y, cost: d, from: key(unit.x, unit.y), blink: true });
    }
  }
  // Cannot end on an occupied tile.
  for (const [k, v] of [...dist]) {
    const occ = unitAt(b, v.x, v.y);
    if (occ && occ !== unit) dist.delete(k);
  }
  return dist;
}

export function rangeBand(b, unit, x = unit.x, y = unit.y) {
  let rMax = unit.cls.rMax;
  const t = terrainAt(b, x, y);
  if (t.rangeBonus && unit.cls.rMax > 1) rMax += t.rangeBonus;
  if (t.elev >= 2) rMax += abMag(unit, 'highshot');
  if (b.siegeRangeBonus && unit.side === 'player' && unit.cls.moveType === 'siege') rMax += 2;
  rMax += abMag(unit, 'range'); // Long Glass / Spotter Banner relics
  return { rMin: unit.cls.rMin, rMax };
}
export function attackTiles(b, unit, x = unit.x, y = unit.y) {
  const { rMin, rMax } = rangeBand(b, unit, x, y);
  const out = [];
  for (let ty = 0; ty < b.h; ty++) for (let tx = 0; tx < b.w; tx++) {
    const d = Math.abs(tx - x) + Math.abs(ty - y);
    if (d >= rMin && d <= rMax) out.push({ x: tx, y: ty });
  }
  return out;
}
export const inRange = (b, unit, target, x = unit.x, y = unit.y) => {
  const d = Math.abs(target.x - x) + Math.abs(target.y - y);
  const { rMin, rMax } = rangeBand(b, unit, x, y);
  return d >= rMin && d <= rMax;
};

// ---- combat math (forecast == resolution base; crit is the only roll) ----
export function forecast(b, att, def, fromX = att.x, fromY = att.y, movedTiles = att.movedTiles) {
  const dt = terrainAt(b, def.x, def.y);
  let atk = att.cls.atk + att.atkBonus;
  if (movedTiles >= 3) atk += abMag(att, 'charge');
  if (isFlooded(b, def.x, def.y)) atk += abMag(att, 'dive');
  if (def.hp <= def.maxHp / 2) atk += abMag(att, 'execute');
  if (dt === TERRAIN.fort || dt === TERRAIN.tower || dt === TERRAIN.levee) atk += abMag(att, 'siege');
  if (isFlooded(b, fromX, fromY)) atk += abMag(att, 'floodrage');
  if (b.skyfall && att.side === 'player' && att.cls.moveType === 'fly') atk *= 2;
  // auras: adjacent aura bonuses take the max, they never stack
  let auraAtk = 0;
  for (const u of alive(b, att.side)) {
    if (u === att || Math.abs(u.x - fromX) + Math.abs(u.y - fromY) !== 1) continue;
    auraAtk = Math.max(auraAtk, abMag(u, 'auraAtk'));
  }
  atk += auraAtk;
  let defStat = def.cls.def + def.defBonus + dt.def;
  if (!isFlooded(b, def.x, def.y)) defStat += abMag(def, 'guard');
  if (abMag(def, 'anchored') >= 2) defStat += 2; // Rooted Fortress
  let auraGuard = 0;
  for (const u of alive(b, def.side)) {
    if (u === def || Math.abs(u.x - def.x) + Math.abs(u.y - def.y) !== 1) continue;
    auraGuard = Math.max(auraGuard, abMag(u, 'auraGuard'));
  }
  defStat += auraGuard;
  if (abMag(att, 'pierce') >= 2) defStat = 0;
  else if (abMag(att, 'pierce') === 1) defStat = Math.floor(defStat / 2);
  let dmg = Math.max(1, atk - defStat);
  if (def.marked > 0) dmg += def.markedDmg || 3;
  const critChance = abMag(att, 'crit') || 5;
  // counterattack forecast
  let counter = 0;
  if (def.hp - dmg > 0 && (inRange(b, def, { x: fromX, y: fromY }) || def.overwatchUsed < abMag(def, 'overwatch'))) {
    let cAtk = def.cls.atk + def.atkBonus + abMag(def, 'counter');
    const at = terrainAt(b, fromX, fromY);
    counter = Math.max(1, cAtk - (att.cls.def + att.defBonus + at.def));
  }
  return { dmg, counter, critChance, kill: dmg >= def.hp + def.shield, counterKill: counter >= att.hp + att.shield,
    splash: abMag(att, 'splash') };
}

export function damage(b, unit, amount, source = 'attack') {
  let left = amount;
  if (unit.shield > 0 && source === 'attack') {
    const absorbed = Math.min(unit.shield, left);
    unit.shield -= absorbed; left -= absorbed;
  }
  unit.hp -= left;
  if (source === 'flood' && unit.side === 'enemy') b.stats.floodDamage += amount;
  if (unit.hp <= 0) onDeath(b, unit, source);
  return left;
}
function onDeath(b, unit, source) {
  if (abMag(unit, 'revive') && !unit.revived) {
    unit.revived = true; unit.hp = abMag(unit, 'revive');
    log(b, `${unit.cls.name} refuses to fall — Second Wind!`);
    return;
  }
  unit.hp = 0;
  log(b, `${unit.cls.name} (${unit.side === 'player' ? 'yours' : 'enemy'}) falls${source === 'flood' ? ' to the sea' : ''}.`);
  if (unit.side === 'enemy') { b.stats.kills++; b.salvage += 15; }
  else b.stats.deaths++;
  if (abMag(unit, 'deathheal')) {
    for (const u of alive(b, unit.side))
      if (Math.abs(u.x - unit.x) + Math.abs(u.y - unit.y) === 1) heal(b, u, abMag(unit, 'deathheal'));
    log(b, `The Last Lantern flares — adjacent allies heal ${abMag(unit, 'deathheal')}.`);
  }
}
export function heal(b, unit, amount) {
  const before = unit.hp;
  unit.hp = Math.min(unit.maxHp, unit.hp + amount);
  if (unit.side === 'player') b.stats.healed += unit.hp - before;
  return unit.hp - before;
}
export function log(b, text) { b.log.push(text); if (b.log.length > 60) b.log.shift(); b.lastEvent = text; }

// Resolve an attack. Returns event summary for UI/sound.
export function applyAttack(b, att, def) {
  const fc = forecast(b, att, def);
  let dmg = fc.dmg, crit = false;
  if (rngNext(b) * 100 < fc.critChance) { dmg *= 2; crit = true; if (att.side === 'player') b.stats.crits++; }
  const dealt = damage(b, def, dmg, 'attack');
  log(b, `${att.cls.name} hits ${def.cls.name} for ${dmg}${crit ? ' CRITICAL' : ''}.`);
  if (att.side === 'player') b.charge = Math.min(100, b.charge + 14);
  else b.enemyCharge = Math.min(100, b.enemyCharge + 14);
  // on-hit riders
  if (def.hp > 0) {
    if (abMag(att, 'poison')) { def.poison = 2; def.poisonDmg = Math.max(def.poisonDmg, abMag(att, 'poison')); if (att.side === 'player') b.stats.poisoned++; }
    if (abMag(att, 'slow')) { def.slow = 1; def.slowAmt = Math.max(def.slowAmt, abMag(att, 'slow')); }
    if (abMag(att, 'mark')) { def.marked = 2; def.markedDmg = Math.max(def.markedDmg, abMag(att, 'mark')); }
    if (abMag(att, 'knockback')) shove(b, att, def, 1, abMag(att, 'knockback'));
    if (abMag(att, 'pull')) shove(b, att, def, -1, abMag(att, 'pull'));
  }
  if (fc.splash > 0) {
    for (const u of alive(b, def.side)) {
      if (u !== def && Math.abs(u.x - def.x) + Math.abs(u.y - def.y) === 1) {
        damage(b, u, fc.splash, 'attack');
        if (att.side === 'player') b.stats.splash += fc.splash;
      }
    }
    log(b, `Splash damage ${fc.splash} to enemies beside the target.`);
  }
  if (abMag(att, 'drain') && dealt > 0) heal(b, att, abMag(att, 'drain') >= 2 ? dealt : Math.floor(dealt / 2));
  const thorns = abMag(def, 'thorns');
  if (thorns && att.hp > 0) damage(b, att, thorns, 'attack');
  // counterattack
  let counterDmg = 0;
  if (def.hp > 0 && att.hp > 0 && fc.counter > 0) {
    if (abMag(def, 'overwatch')) def.overwatchUsed++;
    counterDmg = fc.counter;
    damage(b, att, counterDmg, 'attack');
    log(b, `${def.cls.name} counters for ${counterDmg}.`);
  }
  att.acted = true;
  if (def.hp <= 0) {
    att.moveBonus += abMag(att, 'swift');
    if (abMag(att, 'healOnKill') && att.hp > 0) heal(b, att, abMag(att, 'healOnKill'));
  }
  checkEnd(b);
  return { dmg, crit, counterDmg, killed: def.hp <= 0 };
}
function shove(b, att, def, dir, dist = 1) {
  if (hasKind(def, 'anchored')) return;
  const dx = Math.sign(def.x - att.x) * dir, dy = Math.sign(def.y - att.y) * dir;
  if (!dx && !dy) return;
  let moved = 0;
  for (let i = 0; i < dist; i++) {
    const nx = def.x + dx, ny = def.y + dy;
    if (!inBounds(b, nx, ny) || unitAt(b, nx, ny) || !passable(b, def, nx, ny)) break;
    def.x = nx; def.y = ny; moved++;
  }
  if (moved) {
    if (isFlooded(b, def.x, def.y) && att.side === 'player') b.stats.knockedWater++;
    log(b, `${def.cls.name} is ${dir > 0 ? 'knocked back' : 'pulled in'}${moved > 1 ? ` ${moved} tiles` : ''}!`);
  }
}

// Special non-attack actions: heal / inspire / summon.
export function applySupport(b, unit, target) {
  if (b.result || !target || target.hp <= 0) return null;
  if (Math.abs(target.x - unit.x) + Math.abs(target.y - unit.y) > 2) return null;
  if (abMag(unit, 'heal') && target.side === unit.side && target !== unit) {
    const amt = heal(b, target, abMag(unit, 'heal'));
    log(b, `${unit.cls.name} mends ${target.cls.name} (+${amt} HP).`);
    unit.acted = true; return { kind: 'heal', amt };
  }
  if (abMag(unit, 'inspire') && target.side === unit.side && target.acted &&
      (target.inspiredCount || 0) < abMag(unit, 'inspire')) {
    target.acted = false; target.inspiredCount = (target.inspiredCount || 0) + 1;
    log(b, `${unit.cls.name} inspires ${target.cls.name} to act again!`);
    unit.acted = true; return { kind: 'inspire' };
  }
  return null;
}
export function applySummon(b, unit) {
  const count = abMag(unit, 'summon');
  if (!count || unit.summoned) return null;
  let spirit = null;
  for (let i = 0; i < count; i++) {
    const spot = [[1,0],[-1,0],[0,1],[0,-1]].map(([dx, dy]) => ({ x: unit.x + dx, y: unit.y + dy }))
      .find(p => inBounds(b, p.x, p.y) && !unitAt(b, p.x, p.y) && passable(b, { cls: CLASS_BY_ID.spirit }, p.x, p.y));
    if (!spot) break;
    spirit = makeUnit('spirit', unit.side, spot.x, spot.y);
    b.units.push(spirit);
  }
  if (!spirit) return null;
  unit.summoned = true; unit.acted = true;
  log(b, `${unit.cls.name} calls ${count > 1 ? 'Tide Spirits' : 'a Tide Spirit'} from the flood!`);
  return spirit;
}

// ---- commander powers ----
export function castPower(b, side = 'player') {
  if (b.result) return null;
  const commander = side === 'player' ? b.commander : b.enemyCommander;
  if (!commander) return null;
  if (side === 'player' && b.charge < 100) return null;
  if (side === 'enemy' && b.enemyCharge < 100) return null;
  if (side === 'player') { b.charge = 0; b.stats.powers++; b.stats.powersCast.add(commander.id); }
  else b.enemyCharge = 0;
  const mine = alive(b, side), foes = alive(b, side === 'player' ? 'enemy' : 'player');
  log(b, `${commander.name}: ${commander.power}!`);
  switch (commander.kind) {
    case 'rally': mine.forEach(u => { heal(b, u, 8); u.moveBonus += 2; }); break;
    case 'delayTide': b.tideDelayed = true; break;
    case 'squall': foes.forEach(u => { if (isFlooded(b, u.x, u.y) || terrainAt(b, u.x, u.y).elev <= 0) damage(b, u, 6, 'attack'); }); break;
    case 'shell': mine.forEach(u => { u.shield += 8; }); break;
    case 'chorus': foes.forEach(u => {
      const toward = [[1,0],[-1,0],[0,1],[0,-1]].map(([dx, dy]) => ({ x: u.x + dx, y: u.y + dy }))
        .find(p => inBounds(b, p.x, p.y) && isFlooded(b, p.x, p.y) && !unitAt(b, p.x, p.y) && passable(b, u, p.x, p.y));
      if (toward && !hasKind(u, 'anchored')) { u.x = toward.x; u.y = toward.y; }
    }); break;
    case 'ferry': {
      const hurt = [...mine].sort((a, c) => a.hp / a.maxHp - c.hp / c.maxHp)[0];
      const anchor = mine[0];
      if (hurt && anchor && hurt !== anchor) {
        const spot = [[1,0],[-1,0],[0,1],[0,-1]].map(([dx, dy]) => ({ x: anchor.x + dx, y: anchor.y + dy }))
          .find(p => inBounds(b, p.x, p.y) && !unitAt(b, p.x, p.y) && passable(b, hurt, p.x, p.y));
        if (spot) { hurt.x = spot.x; hurt.y = spot.y; }
        hurt.hp = hurt.maxHp;
      }
      break; }
    case 'sluice': riseTide(b, tideHelpers()); break;
    case 'ambush': mine.forEach(u => { const t = terrainAt(b, u.x, u.y); if (t === TERRAIN.forest || t === TERRAIN.marsh) u.acted = false; }); break;
    case 'skyfall': b.skyfall = true; break;
    case 'overcharge': b.siegeRangeBonus = true; break;
    case 'revive': {
      const fallen = b.units.find(u => u.side === side && u.hp <= 0);
      if (fallen) { fallen.hp = Math.ceil(fallen.maxHp / 2); fallen.acted = true; }
      break; }
    case 'deepcrown': ebbTide(b); foes.forEach(u => { if (isFlooded(b, u.x, u.y)) damage(b, u, 8, 'attack'); }); break;
  }
  checkEnd(b);
  return commander;
}
export const tideHelpers = () => ({ damage, passable, unitAt });

// ---- battle setup ----
function spawnTiles(b, side, count, clsId) {
  const edge = side === 'player' ? [0, 1, 2] : [b.w - 1, b.w - 2, b.w - 3];
  const inward = side === 'player' ? [3, 4, 5] : [b.w - 4, b.w - 5, b.w - 6];
  const probe = { cls: CLASS_BY_ID[clsId] };
  const collect = cols => {
    const out = [];
    for (const x of cols) for (let y = 0; y < b.h; y++) {
      if (passable(b, probe, x, y) && !unitAt(b, x, y) && !isFlooded(b, x, y)) out.push({ x, y });
    }
    return out;
  };
  let spots = collect(edge);
  if (spots.length < count) spots = spots.concat(collect(inward));
  // spread vertically: sort by distance from centre rows alternately
  spots.sort((a, c) => Math.abs(a.y - 4) - Math.abs(c.y - 4) || a.x - c.x);
  const picked = [];
  for (const s of spots) { if (!picked.some(p => p.x === s.x && p.y === s.y)) picked.push(s); if (picked.length >= count) break; }
  return picked;
}

export function createBattle(opts = {}) {
  const mode = opts.mode || 'campaign';
  const map = opts.map || MAPS[opts.mapIndex ?? 0];
  const diff = DIFFICULTIES.find(d => d.id === opts.difficulty) || DIFFICULTIES[1];
  const b = {
    mode, map, w: 12, h: 9,
    tiles: map.rows.map(row => [...row].map(ch => TERRAIN_BY_CH[ch])),
    flooded: new Set(), floodLayers: [], tideLevel: 0, tideDelayed: diff.tideDelay > 0,
    round: 1, phase: 'player', units: [], log: [], lastEvent: '',
    rngState: (opts.seed ?? 7) >>> 0, charge: opts.charge ?? 35, enemyCharge: 20,
    commander: COMMANDERS.find(c => c.id === opts.commanderId) || COMMANDERS[0],
    enemyCommander: opts.enemyCommanderId ? COMMANDERS.find(c => c.id === opts.enemyCommanderId) : null,
    difficulty: diff, objective: opts.objective || map.objective, rounds: opts.rounds || map.rounds,
    beacon: { x: map.beacon[0], y: map.beacon[1] }, salvage: 0, skyfall: false, siegeRangeBonus: false,
    stats: { kills: 0, deaths: 0, floodDamage: 0, drowned: 0, crits: 0, healed: 0, splash: 0,
      poisoned: 0, knockedWater: 0, powers: 0, powersCast: new Set(), undoUsed: false, floodHurtPlayer: false },
    result: null, reason: '', wave: opts.wave || 1, trial: opts.trial || null,
    objectiveText: mode === 'endless' ? 'Survive the endless tide — waves every 3 rounds'
      : mode === 'trial' ? 'Win THIS turn or the tide takes it'
      : mode === 'ladder' ? 'Rout the rival commander\'s force'
      : mode === 'skirmish' ? 'Rout the enemy force before the map sinks'
      : map.objectiveText,
    bonuses: opts.bonuses || {},
  };
  if (diff.tideDelay > 0) log(b, 'Calm Seas: the first tide rise is delayed.');
  const playerCls = opts.players || map.players;
  const enemyCls = opts.enemies || map.enemies;
  const pSpots = spawnTiles(b, 'player', playerCls.length + 1, 'spearman');
  // Owned relics equip across the force: round-robin, never two of one slot
  // on the same unit (makeUnit enforces it again).
  const relicLoadout = playerCls.map(() => []);
  (opts.relics || []).forEach((r, i) => {
    const item = typeof r === 'string' ? ITEM_BY_ID[r] : r;
    if (!item || !playerCls.length) return;
    for (let k = 0; k < playerCls.length; k++) {
      const slot = relicLoadout[(i + k) % playerCls.length];
      if (!slot.some(x => x.slot === item.slot)) { slot.push(item); break; }
    }
  });
  playerCls.forEach((clsId, i) => {
    const s = pSpots[i] || { x: 0, y: i % 9 };
    b.units.push(makeUnit(clsId, 'player', s.x, s.y, {
      atkBonus: b.bonuses.atk || 0, defBonus: b.bonuses.def || 0,
      hpBonus: b.bonuses.hp || 0, moveBonus: b.bonuses.move || 0,
      relics: relicLoadout[i],
    }));
  });
  if (b.objective === 'escort') {
    const s = pSpots[playerCls.length] || { x: 0, y: 4 };
    const esc = makeUnit(map.escort || 'cleric', 'player', s.x, s.y, { hpBonus: 16, defBonus: 2, moveBonus: 1 });
    esc.escort = true; esc.cls = { ...esc.cls, name: 'Envoy (escort)' };
    b.units.push(esc);
  }
  const eSpots = spawnTiles(b, 'enemy', enemyCls.length, 'spearman');
  enemyCls.forEach((clsId, i) => {
    const s = eSpots[i] || { x: 11, y: i % 9 };
    const isBoss = b.objective === 'boss' && i === enemyCls.length - 1;
    // Chapter-tier scaling: later chapters/regions field tougher foes,
    // not just more of them (more bodies feed charge and splash).
    const tier = map.chapter >= 10 ? map.chapter - 10 : map.chapter;
    b.units.push(makeUnit(clsId, 'enemy', s.x, s.y, {
      hpMul: diff.enemyHp * (isBoss ? 1.35 : 1) * (opts.enemyHpMul || 1) * (1 + tier * 0.012),
      atkBonus: diff.enemyAtk + (isBoss ? 1 : 0) + (opts.enemyAtkBonus || 0),
      boss: isBoss,
    }));
  });
  log(b, `${map.name}: ${map.objectiveText}. The tide rises every round — hold high ground!`);
  return b;
}

export function createTrial(trialIndex, opts = {}) {
  const trial = TRIALS[trialIndex];
  const map = ALL_MAPS[trial.mapIndex % ALL_MAPS.length];
  const b = createBattle({ ...opts, mode: 'trial', map, trial, seed: trial.seed,
    players: trial.players, enemies: trial.enemies,
    objective: trial.goal, rounds: 1, bonuses: { atk: 6, ...(opts.bonuses || {}) } });
  // Pre-rise the tide so puzzles start under pressure, and weaken trial foes
  // so a single perfect turn can actually finish them.
  for (let i = 0; i < trial.tide; i++) riseTide(b, tideHelpers());
  for (const u of alive(b, 'enemy')) { u.hp = Math.ceil(u.hp * 0.2); u.maxHp = u.hp; u.revived = true; } // no Second Wind in a one-turn puzzle
  // Stage the puzzle: foes in mid-field, each inside some player's
  // move+range envelope, so one perfect turn can genuinely finish it.
  const midSpots = [];
  for (let x = 4; x <= 6; x++) for (let y = 1; y < 8; y++)
    if (passable(b, { cls: CLASS_BY_ID.spearman }, x, y)) midSpots.push({ x, y });
  alive(b, 'enemy').forEach((u, i) => {
    const s = midSpots[(i * 4 + 2) % Math.max(1, midSpots.length)];
    if (s && !unitAt(b, s.x, s.y)) { u.x = s.x; u.y = s.y; }
  });
  for (const foe of alive(b, 'enemy')) {
    const reachableFoe = alive(b, 'player').some(p =>
      [...reachable(b, p).values()].some(t => inRange(b, p, foe, t.x, t.y)));
    if (!reachableFoe) {
      const p = alive(b, 'player')[0];
      const spot = [[3,0],[3,1],[3,-1],[4,0],[2,0]].map(([dx, dy]) => ({ x: p.x + dx, y: p.y + dy }))
        .find(q => inBounds(b, q.x, q.y) && !unitAt(b, q.x, q.y) && passable(b, foe, q.x, q.y));
      if (spot) { foe.x = spot.x; foe.y = spot.y; }
    }
  }
  if (trial.goal === 'seize') {
    const hero = alive(b, 'player')[0];
    const blocker = unitAt(b, b.beacon.x, b.beacon.y);
    if (blocker && blocker !== hero) {
      outer2: for (let y = 0; y < b.h; y++) for (let x = b.w - 1; x >= 0; x--) {
        if ((x === b.beacon.x && y === b.beacon.y) || unitAt(b, x, y)) continue;
        if (!passable(b, blocker, x, y) || isFlooded(b, x, y)) continue;
        blocker.x = x; blocker.y = y; break outer2;
      }
    }
    // Place the hero on dry ground from which the beacon is truly reachable.
    outer: for (const d of [2, 3, 1]) {
      for (let y = 0; y < b.h; y++) for (let x = 0; x < b.w; x++) {
        if (Math.abs(x - b.beacon.x) + Math.abs(y - b.beacon.y) !== d) continue;
        if (unitAt(b, x, y) || !passable(b, hero, x, y) || isFlooded(b, x, y)) continue;
        const ox = hero.x, oy = hero.y; hero.x = x; hero.y = y;
        if (reachable(b, hero).has(key(b.beacon.x, b.beacon.y))) break outer;
        hero.x = ox; hero.y = oy;
      }
    }
  }
  log(b, `Trial: ${trial.name} — win THIS turn or the tide takes it.`);
  return b;
}

export function createSkirmish(seed, opts = {}) {
  const rand = seeded(seed);
  const map = ALL_MAPS[Math.floor(rand() * ALL_MAPS.length)];
  const pool = Object.keys(CLASS_BY_ID).filter(id => id !== 'spirit');
  const enemies = Array.from({ length: 6 + Math.floor(rand() * 3) }, () => pool[Math.floor(rand() * pool.length)]);
  return createBattle({ ...opts, mode: 'skirmish', map, seed, enemies, objective: 'rout', rounds: 12 });
}

export function createEndless(opts = {}) {
  const map = MAPS[18]; // an island-ish chapter III map as the sinking arena
  const b = createBattle({ ...opts, mode: 'endless', map, objective: 'survive', rounds: 999,
    players: opts.players || ['spearman','archer','cleric','knight','diver','tidecaller'],
    enemies: ['corsair','spearman','archer','diver','scout'] });
  log(b, 'Endless Tide: waves come with the water. Survive!');
  return b;
}
export function spawnWave(b) {
  b.wave++;
  const pool = ['corsair','diver','siren','wyvern','axebearer','tidecaller','lancer','spirit','zephyr','reefguard','harpooner'];
  const rand = seeded(b.rngState + b.wave * 131);
  const count = Math.min(8, 3 + b.wave);
  let spawned = 0;
  for (let i = 0; i < count; i++) {
    const clsId = pool[Math.floor(rand() * pool.length)];
    // East edge first (dry, passable for THIS class — no axebearers spawning
    // in deep water), then anywhere dry: a wave must never silently vanish
    // because the shoreline flooded, or endless stalls with no enemies.
    let spot = spawnTiles(b, 'enemy', 1, clsId)[0];
    if (!spot) {
      const probe = { cls: CLASS_BY_ID[clsId] };
      outer: for (let x = b.w - 1; x >= 0; x--) for (let y = 0; y < b.h; y++) {
        if (passable(b, probe, x, y) && !unitAt(b, x, y) && !isFlooded(b, x, y)) { spot = { x, y }; break outer; }
      }
    }
    if (!spot) break;
    b.units.push(makeUnit(clsId, 'enemy', spot.x, spot.y,
      { hpMul: 1 + b.wave * 0.08, atkBonus: Math.floor(b.wave / 3) }));
    spawned++;
  }
  log(b, `Wave ${b.wave} rides in on the tide (${spawned} enemies)!`);
}

export function createLadder(rung, opts = {}) {
  const map = ALL_MAPS[(rung * 5) % ALL_MAPS.length];
  const rival = COMMANDERS[rung % COMMANDERS.length];
  const b = createBattle({ ...opts, mode: 'ladder', map, objective: 'rout', rounds: 12,
    enemyCommanderId: rival.id, enemyHpMul: 1 + rung * 0.05, enemyAtkBonus: Math.floor(rung / 4) });
  log(b, `Ladder rung ${rung + 1}: ${rival.name}, ${rival.title} — power: ${rival.power}.`);
  return b;
}

// ---- turn flow ----
export function checkEnd(b) {
  if (b.result) return b.result;
  const players = alive(b, 'player'), enemies = alive(b, 'enemy');
  const escort = b.units.find(u => u.escort);
  const win = reason => { b.result = 'won'; b.reason = reason; b.phase = 'over'; };
  const lose = reason => { b.result = 'lost'; b.reason = reason; b.phase = 'over'; };
  if (players.length === 0) lose('Your whole force was swept away.');
  else if (escort && escort.hp <= 0) lose('The envoy drowned — the escort failed.');
  else if (b.objective === 'rout' && enemies.length === 0) win('Enemy force routed!');
  else if ((b.objective === 'defend' || b.objective === 'survive') && b.mode !== 'endless' && enemies.length === 0)
    win('Attackers routed — the beacon holds!');
  else if (b.objective === 'boss' && !enemies.some(u => u.boss)) win('The boss falls!');
  else if (b.objective === 'seize' && players.some(u => u.x === b.beacon.x && u.y === b.beacon.y)) win('Beacon seized!');
  else if (b.objective === 'escort' && escort && escort.x === b.beacon.x && escort.y === b.beacon.y) win('Envoy delivered safely!');
  else if ((b.objective === 'defend' || b.objective === 'survive') && b.mode !== 'endless' && b.round > b.rounds) win('You held until the tide turned!');
  else if (b.mode !== 'endless' && b.objective !== 'defend' && b.objective !== 'survive' && b.round > b.rounds)
    lose(`Round ${b.rounds} passed — the sea took the field.`);
  if (b.result) log(b, b.reason);
  return b.result;
}

export function startRound(b) {
  if (b.result) return [];
  b.round++;
  b.skyfall = false; b.siegeRangeBonus = false;
  for (const u of b.units) {
    u.acted = false; u.movedTiles = 0; u.overwatchUsed = 0;
    if (u.poison > 0 && u.hp > 0) { const pd = u.poisonDmg || 3; damage(b, u, pd, 'attack'); u.poison--; if (u.poison === 0) u.poisonDmg = 0; log(b, `${u.cls.name} suffers poison (-${pd}).`); }
    if (u.slow > 0) { u.slow--; if (u.slow === 0) u.slowAmt = 0; }
    if (u.marked > 0) { u.marked--; if (u.marked === 0) u.markedDmg = 0; }
    if (abMag(u, 'shield') && u.hp > 0) u.shield = Math.max(u.shield, abMag(u, 'shield'));
    if (abMag(u, 'tideimmune') >= 2 && u.hp > 0 && isFlooded(b, u.x, u.y)) heal(b, u, 2); // Sea Sovereign
    const t = terrainAt(b, u.x, u.y);
    if (t.heal && u.hp > 0) heal(b, u, t.heal);
  }
  // Tide Ward relics: heal at round start while standing in floodwater.
  const floodHealed = new Set();
  for (const u of b.units)
    if (u.hp > 0 && abMag(u, 'healInFlood') && isFlooded(b, u.x, u.y)) {
      heal(b, u, abMag(u, 'healInFlood')); floodHealed.add(u.uid);
    }
  const events = riseTide(b, tideHelpers());
  for (const e of events) log(b, e.text);
  if (events.some(e => e.type === 'floodHit' && e.unit.side === 'player')) b.stats.floodHurtPlayer = true;
  for (const u of b.units)
    if (u.hp > 0 && !floodHealed.has(u.uid) && abMag(u, 'healInFlood') && isFlooded(b, u.x, u.y))
      heal(b, u, abMag(u, 'healInFlood'));
  if (b.mode === 'endless' && b.round % 3 === 0) spawnWave(b);
  b.phase = 'player';
  checkEnd(b);
  return events;
}

export function scoreBattle(b) {
  const players = alive(b, 'player');
  const hpLeft = players.reduce((s, u) => s + u.hp, 0);
  const hpMax = b.units.filter(u => u.side === 'player').reduce((s, u) => s + u.maxHp, 0) || 1;
  const parts = {
    kills: b.stats.kills * 120,
    flood: b.stats.floodDamage * 6 + b.stats.drowned * 200,
    survival: Math.round(600 * hpLeft / hpMax),
    speed: b.mode === 'endless' ? 0 : Math.max(0, (b.rounds - b.round + 1)) * 60,
    flawless: b.stats.deaths === 0 ? 400 : 0,
    objective: b.result === 'won' ? 800 : 0,
    endless: b.mode === 'endless' ? b.round * 150 : 0,
  };
  const total = Object.values(parts).reduce((a, c) => a + c, 0);
  const rank = total >= 2600 ? 'S' : total >= 2000 ? 'A' : total >= 1400 ? 'B' : total >= 800 ? 'C' : 'D';
  const stars = b.result !== 'won' ? 0 : rank === 'S' || rank === 'A' ? 3 : rank === 'B' ? 2 : 1;
  return { parts, total, rank, stars, salvage: b.salvage + (b.result === 'won' ? 100 : 25) };
}

export { ABILITY_BY_ID, COMMANDERS };
