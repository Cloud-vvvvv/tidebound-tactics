// Tidebound Tactics — the tide. The sea takes a row every round:
// at each rise, every land tile touching water (or last round's flood) whose
// elevation the tide has reached goes under. Sandbars (elev 0) drown first,
// meadows (1) next, levees/bridges/forts (2) hold longest. Peaks never flood.
// Units caught on newly flooded tiles take damage and are shoved to dry land;
// swimmers, fliers and the tideborn shrug it off.
import { TERRAIN, ABILITY_EFFECTS } from './data-classes.js';

export const key = (x, y) => x + ',' + y;
export const inBounds = (b, x, y) => x >= 0 && y >= 0 && x < b.w && y < b.h;
export const terrainAt = (b, x, y) => TERRAIN[b.tiles[y][x]];
export const isWaterTerrain = (b, x, y) => !!terrainAt(b, x, y).water;
export const isFlooded = (b, x, y) => isWaterTerrain(b, x, y) || b.flooded.has(key(x, y));

// Highest elevation the tide can take at a given tide level.
// Sand (0) falls at level 1, meadow (1) at 2, hills (2) at 4, structures (3) at 6:
// the front still eats a row every round, but high ground buys real time.
export const tideReach = level => [-1, 0, 1, 1, 2, 2, 3][Math.min(6, Math.max(0, level))];
// Built structures (levee, bridge, tower, fort) resist one extra tide level.
const STRUCTURES = new Set(['levee', 'bridge', 'tower', 'fort']);
export const effectiveElev = (b, x, y) => terrainAt(b, x, y).elev + (STRUCTURES.has(b.tiles[y][x]) ? 1 : 0);

// Tiles that will flood on the next rise (the red warning row). This is
// the exact set riseTide will take: lowest ground first, at most one row
// (16 tiles) per rise — the warning never promises a flood that the cap
// then spares.
export function nextFloodTiles(b) {
  if (b.tideDelayed) return [];
  return floodCandidates(b, b.tideLevel + 1)
    .sort((a, c) => effectiveElev(b, a.x, a.y) - effectiveElev(b, c.x, c.y) || a.y - c.y || a.x - c.x)
    .slice(0, 16);
}

function floodCandidates(b, level) {
  const reach = tideReach(level);
  const out = [];
  for (let y = 0; y < b.h; y++) for (let x = 0; x < b.w; x++) {
    const t = terrainAt(b, x, y);
    if (t.water || !t.floodable || b.flooded.has(key(x, y)) || effectiveElev(b, x, y) > reach) continue;
    const touches = [[1,0],[-1,0],[0,1],[0,-1]].some(([dx, dy]) =>
      inBounds(b, x + dx, y + dy) && isFlooded(b, x + dx, y + dy));
    if (touches) out.push({ x, y });
  }
  return out;
}

export function tideImmune(unit) {
  return unit.cls.moveType === 'swim' || unit.cls.moveType === 'fly' ||
    (unit.relicEffects || []).some(e => e.kind === 'floodImmune') ||
    unit.cls.abilities.some(id => ['tideimmune', 'amphibious'].includes(ABILITY_EFFECTS[id]?.kind));
}

// Advance the tide one row. Returns events for the log / animation.
export function riseTide(b, helpers) {
  const events = [];
  if (b.tideDelayed) {
    b.tideDelayed = false;
    events.push({ type: 'tideDelayed', text: 'The levees hold — the tide is delayed a round!' });
    return events;
  }
  b.tideLevel += 1;
  const fresh = nextFloodTiles({ ...b, tideLevel: b.tideLevel - 1, tideDelayed: false });
  const layer = [];
  for (const { x, y } of fresh) { b.flooded.add(key(x, y)); layer.push(key(x, y)); }
  b.floodLayers.push(layer);
  events.push({ type: 'tide', level: b.tideLevel, tiles: fresh,
    text: `THE TIDE RISES — level ${b.tideLevel}, ${fresh.length} tiles go under!` });
  if (b.beacon && fresh.some(t => t.x === b.beacon.x && t.y === b.beacon.y) &&
      (b.objective === 'seize' || b.objective === 'escort'))
    events.push({ type: 'beaconFlooded',
      text: 'The beacon fort floods — it can still be taken, but wading in will hurt. Hurry!' });
  // Units caught in the new flood: damage + shove to dry land, or drown.
  for (const unit of [...b.units]) {
    if (unit.hp <= 0 || !fresh.some(t => t.x === unit.x && t.y === unit.y)) continue;
    if (tideImmune(unit)) { events.push({ type: 'tideSafe', unit, text: `${unit.cls.name} rides the flood unharmed.` }); continue; }
    const anchored = unit.cls.abilities.some(id => ABILITY_EFFECTS[id]?.kind === 'anchored');
    const dmg = unit.cls.moveType === 'siege' ? 5 : 3;
    helpers.damage(b, unit, dmg, 'flood');
    events.push({ type: 'floodHit', unit, dmg, text: `${unit.cls.name} is caught by the flood (-${dmg} HP)!` });
    if (unit.hp > 0 && !anchored) {
      const dry = [[1,0],[-1,0],[0,1],[0,-1]]
        .map(([dx, dy]) => ({ x: unit.x + dx, y: unit.y + dy }))
        .filter(p => inBounds(b, p.x, p.y) && !isFlooded(b, p.x, p.y) && helpers.passable(b, unit, p.x, p.y) && !helpers.unitAt(b, p.x, p.y))
        .sort((a, c) => terrainAt(b, c.x, c.y).elev - terrainAt(b, a.x, a.y).elev)[0];
      if (dry) { unit.x = dry.x; unit.y = dry.y; events.push({ type: 'pushed', unit, text: `${unit.cls.name} scrambles to dry land.` }); }
      else {
        helpers.damage(b, unit, 3, 'flood');
        events.push({ type: 'drowning', unit, text: `${unit.cls.name} has nowhere dry to go (-3 HP)!` });
        if (unit.hp <= 0) { b.stats.drowned += unit.side === 'enemy' ? 1 : 0; events.push({ type: 'drowned', unit, text: `${unit.cls.name} drowns.` }); }
      }
    }
  }
  // Standing in old floodwater still hurts land units each round.
  for (const unit of [...b.units]) {
    if (unit.hp <= 0 || tideImmune(unit)) continue;
    if (b.flooded.has(key(unit.x, unit.y)) && !fresh.some(t => t.x === unit.x && t.y === unit.y)) {
      helpers.damage(b, unit, 1, 'flood');
      events.push({ type: 'floodTick', unit, text: `${unit.cls.name} stands in floodwater (-1 HP).` });
    }
  }
  return events;
}


// Commander power: the tide falls back one layer.
export function ebbTide(b) {
  const layer = b.floodLayers.pop() || [];
  for (const k of layer) b.flooded.delete(k);
  b.tideLevel = Math.max(0, b.tideLevel - 1);
  return layer.length;
}
