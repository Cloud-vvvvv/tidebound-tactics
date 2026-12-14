// Tidebound Tactics — enemy AI. Each unit scores every tile it can reach
// against every target it could hit from there: damage, kills and escort
// hunting count for it; counterattacks and standing in tomorrow's flood
// count against it. Healers heal, ranged units keep their distance, and
// nobody sane ends a turn on a tile the tide has marked. The AI also plays
// the objective: the envoy runs for the beacon, seize forces race it,
// defenders hold near it, and boss hunters focus the boss.
import { alive, reachable, inRange, forecast, applyAttack, applySupport, applySummon, castPower, log, checkEnd, hasAb, hasKind, terrainAt, startRound, passable } from './engine.js';
import { key, isFlooded, nextFloodTiles } from './tide.js';

// True path distance (in tiles) from every tile to the beacon for a unit,
// so objective runners route around channels instead of greedy-stalling
// against a shoreline. Flooded land still counts: it is wadeable.
function beaconDistances(b, unit) {
  const dist = new Map([[key(b.beacon.x, b.beacon.y), 0]]);
  const queue = [{ x: b.beacon.x, y: b.beacon.y }];
  while (queue.length) {
    const cur = queue.shift();
    const d = dist.get(key(cur.x, cur.y));
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const x = cur.x + dx, y = cur.y + dy;
      if (x < 0 || y < 0 || x >= b.w || y >= b.h || dist.has(key(x, y))) continue;
      if (!passable(b, unit, x, y)) continue;
      dist.set(key(x, y), d + 1);
      queue.push({ x, y });
    }
  }
  return dist;
}

export function takeTurn(b, side, onAction) {
  const actions = [];
  const foes = () => alive(b, side === 'player' ? 'enemy' : 'player');
  const emit = action => { actions.push(action); if (onAction) onAction(action); };
  if (b.result) return actions;
  if (side === 'enemy' && b.enemyCommander && b.enemyCharge >= 100) {
    castPower(b, 'enemy');
    emit({ type: 'power' });
  }
  if (side === 'player' && b.charge >= 100) {
    castPower(b, 'player');
    emit({ type: 'power' });
  }
  const warning = new Set(nextFloodTiles(b).map(t => key(t.x, t.y)));
  const escortUnit = b.units.find(u => u.escort && u.hp > 0);
  // Objective distance field, computed once per turn for the runners.
  let beaconDist = null;
  const objectiveRunner = side === 'player' && (b.objective === 'seize' || b.objective === 'escort');
  if (objectiveRunner) {
    const probe = escortUnit && b.objective === 'escort' ? escortUnit : alive(b, side)[0];
    if (probe) beaconDist = beaconDistances(b, probe);
  }
  const distToBeacon = (x, y) => beaconDist?.get(key(x, y)) ?? (Math.abs(x - b.beacon.x) + Math.abs(y - b.beacon.y));

  // The envoy acts first: bodyguards moving first camp the tiles ahead of
  // it and ring it in, deadlocking the escort for the rest of the battle.
  const ordered = alive(b, side).sort((a, c) => (c.escort ? 1 : 0) - (a.escort ? 1 : 0));
  for (const unit of ordered) {
    if (b.result) break;
    if (unit.hp <= 0 || unit.acted) continue;
    const reach = reachable(b, unit);

    // The envoy's whole job is reaching the beacon alive: run the true
    // path, prefer dry high ground, and keep away from hunters.
    if (unit.escort && side === 'player') {
      let bestTile = null, bestScore = -Infinity;
      // Never outrun the screen: while foes live, the envoy stays within
      // 3 tiles of an ally (the beacon tile itself is always allowed).
      const allies0 = alive(b, side).filter(u => u !== unit);
      const screened = [...reach.values()].filter(tile =>
        (tile.x === b.beacon.x && tile.y === b.beacon.y) || !foes().length || !allies0.length ||
        Math.min(...allies0.map(u => Math.abs(u.x - tile.x) + Math.abs(u.y - tile.y))) <= 3);
      for (const tile of (screened.length ? screened : reach.values())) {
        // Progress must dominate: late in an escort map the whole field is
        // flooded/warned, and an envoy that refuses wet tiles camps next
        // to the beacon until the round limit — a timeout, not safety.
        const onBeacon = tile.x === b.beacon.x && tile.y === b.beacon.y;
        let score = -distToBeacon(tile.x, tile.y) * 20
          + terrainAt(b, tile.x, tile.y).elev * 2 + terrainAt(b, tile.x, tile.y).def;
        if (!onBeacon && warning.has(key(tile.x, tile.y))) score -= 18;
        if (!onBeacon && isFlooded(b, tile.x, tile.y)) score -= 6;
        for (const foe of foes()) {
          const d = Math.abs(foe.x - tile.x) + Math.abs(foe.y - tile.y);
          if (d <= foe.cls.move + foe.cls.rMax) score -= 10;
          if (d <= 1) score -= 12;
        }
        const allies = alive(b, side).filter(u => u !== unit);
        if (allies.length) {
          const nearestAlly = Math.min(...allies.map(u => Math.abs(u.x - tile.x) + Math.abs(u.y - tile.y)));
          if (nearestAlly > 3) score -= (nearestAlly - 3) * 10;
        }
        if (score > bestScore) { bestScore = score; bestTile = tile; }
      }
      if (bestTile) moveTo(b, unit, bestTile);
      unit.acted = true;
      emit({ type: 'move', unit });
      checkEnd(b);
      continue;
    }

    // Seize: if the beacon is reachable this turn, take it — that is the win.
    if (side === 'player' && b.objective === 'seize' && reach.has(key(b.beacon.x, b.beacon.y))) {
      moveTo(b, unit, reach.get(key(b.beacon.x, b.beacon.y)));
      unit.acted = true;
      emit({ type: 'move', unit });
      checkEnd(b);
      continue;
    }

    // Healers / bards support first if someone needs it, from the safest
    // tile that still reaches the patient.
    if (hasKind(unit, 'heal') || hasKind(unit, 'inspire')) {
      const needy = alive(b, side).filter(u => u !== unit &&
        ((hasKind(unit, 'heal') && u.hp < u.maxHp * (u.escort ? 0.85 : 0.6)) || (hasKind(unit, 'inspire') && u.acted)));
      let bestSupport = null;
      for (const tile of reach.values()) {
        const inReach = needy.filter(u => Math.abs(u.x - tile.x) + Math.abs(u.y - tile.y) <= 2);
        if (!inReach.length) continue;
        const target = inReach.sort((a, c) => (c.escort ? 1 : 0) - (a.escort ? 1 : 0) || a.hp / a.maxHp - c.hp / c.maxHp)[0];
        let score = terrainAt(b, tile.x, tile.y).def * 2 + terrainAt(b, tile.x, tile.y).elev
          + (target.escort ? 25 : 0);
        if (warning.has(key(tile.x, tile.y))) score -= 40;
        if (isFlooded(b, tile.x, tile.y)) score -= 10;
        if (!bestSupport || score > bestSupport.score) bestSupport = { score, tile, target };
      }
      if (bestSupport) {
        moveTo(b, unit, bestSupport.tile);
        if (!b.result) applySupport(b, unit, bestSupport.target);
        emit({ type: 'support', unit, target: bestSupport.target });
        continue;
      }
    }
    // Best attack from any reachable tile.
    let best = null;
    for (const tile of reach.values()) {
      const moved = Math.abs(tile.x - unit.x) + Math.abs(tile.y - unit.y);
      for (const target of foes()) {
        if (!inRange(b, unit, target, tile.x, tile.y)) continue;
        const fc = forecast(b, unit, target, tile.x, tile.y, moved);
        let score = fc.dmg * 3 + (fc.kill ? 60 : 0) - fc.counter * 2 - (fc.counterKill ? 50 : 0);
        if (target.escort) score += 6;
        if (target.boss) score += side === 'player' && b.objective === 'boss' ? 30 : 10;
        if (hasKind(target, 'heal')) score += 8;
        if (fc.splash > 0) score += fc.splash * 2 * foes().filter(u => u !== target &&
          Math.abs(u.x - target.x) + Math.abs(u.y - target.y) === 1).length;
        if (escortUnit && side === 'player' && b.objective === 'escort' &&
            Math.abs(target.x - escortUnit.x) + Math.abs(target.y - escortUnit.y) <= 3) score += 25;
        score += (1 - target.hp / target.maxHp) * 12;
        if (warning.has(key(tile.x, tile.y))) score -= 35;
        if (isFlooded(b, tile.x, tile.y)) score -= 8;
        score += terrainAt(b, tile.x, tile.y).def * 2;
        if (side === 'player' && b.objective === 'seize') score -= distToBeacon(tile.x, tile.y) * 2;
        if (side === 'player' && b.objective === 'escort' && tile.x === b.beacon.x && tile.y === b.beacon.y) score -= 60;
        if (!best || score > best.score) best = { score, tile, target };
      }
    }
    // A tidecaller with no strong attack calls its spirit instead — a free
    // extra unit beats a weak poke, especially early.
    if (hasKind(unit, 'summon') && !unit.summoned && (!best || best.score < 30)) {
      const spirit = applySummon(b, unit);
      if (spirit) { emit({ type: 'summon', unit, target: spirit }); continue; }
    }
    if (best && best.score > -20) {
      moveTo(b, unit, best.tile);
      if (b.result) { emit({ type: 'move', unit }); continue; }
      const res = applyAttack(b, unit, best.target);
      emit({ type: 'attack', unit, target: best.target, res });
      continue;
    }
    // No attack: advance toward the nearest foe (or the objective),
    // preferring high, dry, unmarked ground.
    const targets = foes();
    if (!targets.length) break;
    let bestTile = null, bestScore = -Infinity;
    for (const tile of reach.values()) {
      const nearest = Math.min(...targets.map(t => Math.abs(t.x - tile.x) + Math.abs(t.y - tile.y)));
      let score = -nearest * 4 + terrainAt(b, tile.x, tile.y).elev * 3 + terrainAt(b, tile.x, tile.y).def;
      if (warning.has(key(tile.x, tile.y))) score -= 40;
      if (isFlooded(b, tile.x, tile.y)) score -= 10;
      if (unit.cls.rMax > 1 && nearest < unit.cls.rMin) score -= 15;
      if (side === 'enemy' && b.objective === 'seize')
        score -= (Math.abs(tile.x - b.beacon.x) + Math.abs(tile.y - b.beacon.y)) * 2;
      if (side === 'player' && b.objective === 'seize') score -= distToBeacon(tile.x, tile.y) * 6;
      if (side === 'player' && (b.objective === 'defend' || b.objective === 'survive'))
        score -= (Math.abs(tile.x - b.beacon.x) + Math.abs(tile.y - b.beacon.y)) * 1.5;
      if (side === 'player' && b.objective === 'escort' && tile.x === b.beacon.x && tile.y === b.beacon.y) score -= 60;
      if (side === 'player' && b.objective === 'escort' && escortUnit &&
          distToBeacon(tile.x, tile.y) < distToBeacon(escortUnit.x, escortUnit.y) &&
          Math.abs(tile.x - escortUnit.x) + Math.abs(tile.y - escortUnit.y) <= 2) score -= 30;
      if (escortUnit && b.objective === 'escort') {
        const dEscort = Math.abs(tile.x - escortUnit.x) + Math.abs(tile.y - escortUnit.y);
        // Bodyguards stay near the envoy; hunters converge on it.
        score -= side === 'player' ? dEscort * 4 : dEscort * 3;
      }
      if (score > bestScore) { bestScore = score; bestTile = tile; }
    }
    if (bestTile) moveTo(b, unit, bestTile);
    unit.acted = true;
    emit({ type: 'move', unit });
    checkEnd(b);
  }
  return actions;
}

function moveTo(b, unit, tile) {
  unit.movedTiles = Math.abs(tile.x - unit.x) + Math.abs(tile.y - unit.y);
  unit.x = tile.x; unit.y = tile.y;
  if (b.objective === 'seize' || b.objective === 'escort') checkEnd(b);
}

export function endPlayerPhase(b, onAction) {
  if (b.result) return [];
  if (b.mode === 'trial') {
    checkEnd(b);
    if (!b.result) { b.result = 'lost'; b.reason = 'The turn ended — the tide took the puzzle.'; b.phase = 'over'; log(b, b.reason); }
    return [];
  }
  b.phase = 'enemy';
  const actions = takeTurn(b, 'enemy', onAction);
  if (!b.result) startRound(b);
  return actions;
}
