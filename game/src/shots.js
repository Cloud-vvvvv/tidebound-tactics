// Tidebound Tactics — deterministic screenshot staging (?shot=cover|campaign|
// endless|win) and a scripted playthrough (?playtest=1) for headless checks.
// Staging plays real battles with the real AI, then selects a unit so the
// move range, attack range and forecast are on screen.
import { createBattle, createEndless, alive, inRange, reachable, checkEnd, spawnWave, forecast } from './engine.js';
import { takeTurn, endPlayerPhase } from './ai.js';
import { riseTide } from './tide.js';
import { tideHelpers } from './engine.js';
import { BOARD, createFx } from './render.js';
import { MAPS, TRIALS } from './data-maps.js';
import { COMMANDERS, ACHIEVEMENTS } from './data-classes.js';
import { ITEMS } from './data-items.js';

function playRounds(b, rounds) {
  for (let i = 0; i < rounds && !b.result; i++) {
    takeTurn(b, 'player');
    if (!b.result) endPlayerPhase(b);
  }
  for (const u of b.units) u.acted = false;
  b.phase = 'player';
}
function selectForecastable(app, helpers) {
  const b = app.battle;
  let best = null;
  for (const u of alive(b, 'player')) {
    const reach = reachable(b, u).size;
    for (const e of alive(b, 'enemy')) {
      if (!inRange(b, u, e)) continue;
      const score = reach * 3 + forecast(b, u, e).dmg * 4;
      if (!best || score > best.score) best = { u, e, reach, score };
    }
  }
  if (best) {
    helpers.select(best.u);
    app.forecastTarget = best.e;
  } else {
    const u = alive(b, 'player')[0];
    if (u) helpers.select(u);
  }
}

export function stageShot(app, shot, helpers) {
  // Clean, settled frame: no popups/particles/lunges/bob in screenshots.
  app.shotMode = true;
  app.fx = createFx();
  app.finishPending = false;
  if (shot === 'cover') {
    // Coral Ambush, two rounds in: flood eating the shorelines, both armies
    // engaged, a unit selected with move range + attack ring + forecast.
    const coverMap = +(new URLSearchParams(location.search).get('map') ?? 0);
    const b = createBattle({ mapIndex: coverMap, seed: 7, commanderId: 'sella' });
    playRounds(b, 2);
    if (b.tideLevel < 1 && !b.result) riseTide(b, tideHelpers());
    for (const u of b.units) u.acted = false;
    b.phase = 'player';
    b.charge = 100;
    helpers.startBattle(b, { kind: 'campaign', mapIndex: coverMap });
    selectForecastable(app, helpers);
    // Mid-action: a damage number popping on the target, frozen for capture.
    app.shotMode = true; app.posedFx = true; app.fx = createFx();
    const tgt = app.forecastTarget || alive(b, 'enemy')[0];
    if (tgt && app.selected) {
      const dmg = forecast(b, app.selected, tgt).dmg;
      app.fx.popups.push({
        x: BOARD.x + tgt.x * BOARD.tile + BOARD.tile / 2,
        y: BOARD.y + tgt.y * BOARD.tile - 12,
        text: '-' + dmg, color: '#ffffff', size: 27,
        start: performance.now(), dur: 60000, posed: true,
      });
    }
    app.banner = ''; app.bannerUntil = 0;
  } else if (shot === 'campaign') {
    const clearedCount = Math.floor(MAPS.length * 0.62);
    app.progress.unlocked = Math.min(MAPS.length - 1, clearedCount);
    app.progress.stars = {};
    for (let i = 0; i < clearedCount; i++) app.progress.stars[i] = [3, 3, 2, 3, 2][i % 5];
    app.progress.salvage = 1840;
    app.progress.relics = ['rustyharpoon', 'tideward', 'krakenharpoon'];
    app.progress.chartedUnlocked = 17;
    app.progress.chartedStars = {};
    for (let i = 0; i < 17; i++) app.progress.chartedStars[i] = [3, 2, 3][i % 3];
    app.progress.trials = Array.from({ length: Math.floor(TRIALS.length * 0.55) }, (_, i) => i);
    app.progress.ladder = Math.floor(COMMANDERS.length * 0.6);
    app.progress.achievements = ACHIEVEMENTS.slice(0, Math.floor(ACHIEVEMENTS.length * 0.58)).map(a => a.id);
    app.campaignSel = app.progress.unlocked;
    app.campaignChoice = [
      { icon: 'ATK +1', name: 'Sharpened Harpoons', desc: 'Every unit in your force gains +1 ATK for the campaign.', apply: () => {} },
      { icon: 'RECRUIT', name: 'Recruit a Pegasus', desc: 'A Pegasus Rider joins your force on every map.', apply: () => {} },
      (() => { const r = ITEMS[ITEMS.length - 1] || { name: 'Relic', desc: '' };
        return { icon: 'RELIC', name: r.name, desc: `Relic (${r.rarity} ${r.slot}): ${r.desc}. Equips to your force, one per slot per unit.`, apply: () => {} }; })(),
    ];
    app.screen = 'campaign';
  } else if (shot === 'endless') {
    const b = createEndless({ seed: 42, commanderId: 'yuna' });
    playRounds(b, 2);
    spawnWave(b);
    riseTide(b, tideHelpers());
    for (const u of b.units) u.acted = false;
    b.phase = 'player'; b.charge = 72;
    helpers.startBattle(b, { kind: 'endless' });
    selectForecastable(app, helpers);
    app.banner = ''; app.bannerUntil = 0;
  } else if (shot === 'win') {
    let b = null, winMap = 0;
    outer: for (const mi of [0, 10, 15, 20, 25, 30, 40, 45, 60, 80, 100].filter(i => i < MAPS.length)) {
      for (let seed = 7; seed < 40; seed++) {
        const cand = createBattle({ mapIndex: mi, seed, commanderId: 'mara' });
        for (let i = 0; i < 14 && !cand.result; i++) {
          takeTurn(cand, 'player');
          if (!cand.result) endPlayerPhase(cand);
        }
        if (cand.result === 'won' && cand.stats.kills >= 4) { b = cand; winMap = mi; break outer; }
      }
    }
    if (!b) { b = createBattle({ mapIndex: 0, seed: 7 }); b.result = 'won'; b.reason = 'Enemy force routed!'; }
    helpers.startBattle(b, { kind: 'campaign', mapIndex: winMap });
    app.screen = 'end';
    app.banner = ''; app.bannerUntil = 0;
  } else if (shot === 'menu') {
    app.screen = 'menu';
  } else if (shot === 'charted') {
    app.progress.chartedUnlocked = 17;
    app.progress.chartedStars = {};
    for (let i = 0; i < 17; i++) app.progress.chartedStars[i] = [3, 2, 3][i % 3];
    app.progress.relics = ['rustyharpoon', 'tideward'];
    app.chartedSel = 17;
    app.screen = 'charted';
  }
}

export function runPlaytest(app, helpers) {
  const errors = [];
  window.addEventListener('error', e => errors.push(String(e.message)));
  helpers.startCampaign(0);
  const b = app.battle;
  const startRound = b.round;
  // Exercise a real player attack through the click path (forecast click,
  // then confirm click) so attack animation/sound code runs headlessly.
  try {
    outer: for (const u of alive(b, 'player')) {
      for (const e of alive(b, 'enemy')) {
        if (!inRange(b, u, e)) continue;
        helpers.select(u);
        const px = BOARD.x + e.x * BOARD.tile + BOARD.tile / 2;
        const py = BOARD.y + e.y * BOARD.tile + BOARD.tile / 2;
        helpers.boardClick(px, py);
        helpers.boardClick(px, py);
        break outer;
      }
    }
  } catch (err) { errors.push(String(err && err.message || err)); }
  // Then end turns through the real enemy-phase replay until the round
  // advances twice.
  const unit = alive(b, 'player')[0];
  app.selected = unit;
  let checks = 0;
  const timer = setInterval(() => {
    checks++;
    if (app.busy) return;
    if (b.result || b.round >= startRound + 2 || checks > 40) {
      clearInterval(timer);
      checkEnd(b);
      const ok = errors.length === 0 && (b.round >= startRound + 2 || !!b.result);
      const msg = `PLAYTEST ${ok ? 'OK' : 'FAIL'} round=${b.round} tide=${b.tideLevel} ` +
        `players=${alive(b, 'player').length} enemies=${alive(b, 'enemy').length} result=${b.result || 'ongoing'} errors=${errors.length}`;
      document.getElementById('status').textContent = msg;
      document.title = msg;
      console.log(msg);
    } else {
      helpers.endTurn();
    }
  }, 400);
}
