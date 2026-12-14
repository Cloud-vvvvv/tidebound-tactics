// Tidebound Tactics — app shell: screens, battle interaction, enemy-phase
// replay animation, campaign persistence, achievements, screenshot staging.
import { COMMANDERS, ACHIEVEMENTS, CLASSES } from './data-classes.js';
import { MAPS, CHAPTERS, CHARTED_MAPS, TRIALS } from './data-maps.js';
import { ITEMS } from './data-items.js';
import {
  createBattle, createTrial, createSkirmish, createEndless, createLadder,
  alive, unitAt, reachable, attackTiles, inRange, applyAttack, applySupport,
  applySummon, castPower, checkEnd, startRound, scoreBattle, hasAb, log,
} from './engine.js';
import { takeTurn } from './ai.js';
import { key } from './tide.js';
import { bindKeyboard, canvasPos } from './input.js';
import { sfx, toggleMute } from './sound.js';
import { renderBattle, renderMenu, renderCampaign, renderList, renderEnd, renderChoice, renderAchievements, renderHelp, BOARD, W, H, createFx, fxSnapshot, fxDiff } from './render.js';
import { stageShot, runPlaytest } from './shots.js';

const canvas = document.getElementById('game');
canvas.width = W; canvas.height = H;
const ctx = canvas.getContext('2d');

const defaultProgress = () => ({
  unlocked: 0, stars: {}, chartedUnlocked: 0, chartedStars: {}, relics: [],
  trials: [], ladder: 0, endlessBest: 0, salvage: 0,
  achievements: [], bonuses: { atk: 0, def: 0, hp: 0, move: 0 }, extraUnit: null,
  counters: { battles: 0, wins: 0, kills: 0, crits: 0, healed: 0, splash: 0, poisoned: 0,
    knockedWater: 0, powers: 0, drowned: 0, floodDamage: 0, routWins: 0, seizeWins: 0,
    defendWins: 0, escortWins: 0, bossWins: 0, flawlessWins: 0, sRanks: 0, skirmishWins: 0,
    hardWins: 0, powersCast: [], classesFielded: [] },
});
function loadProgress() {
  try {
    const raw = localStorage.getItem('tidebound-tactics');
    if (raw) {
      const saved = JSON.parse(raw), base = defaultProgress();
      return { ...base, ...saved,
        bonuses: { ...base.bonuses, ...(saved.bonuses || {}) },
        counters: { ...base.counters, ...(saved.counters || {}) } };
    }
  } catch { /* private mode */ }
  return defaultProgress();
}
function saveProgress() {
  try { localStorage.setItem('tidebound-tactics', JSON.stringify(app.progress)); } catch { /* ignore */ }
}

const app = {
  ctx, screen: 'menu', battle: null, buttons: [], hover: null, hoverUnit: null,
  selected: null, forecastTarget: null, moveTiles: new Map(), attackTiles: [],
  danger: false, dangerTiles: new Set(), cursor: { x: 0, y: 4 }, undo: null,
  commanderIndex: 0, difficulty: 'rising', campaignSel: 0, chartedSel: 0, trialSel: 0, ladderSel: 0,
  skirmishSeed: 20261214, choices: [], banner: '', bannerUntil: 0, busy: false,
  fx: createFx(), shotMode: false, finishPending: false,
  reducedMotion: typeof matchMedia !== 'undefined' &&
    matchMedia('(prefers-reduced-motion: reduce)').matches,
  progress: loadProgress(), battleMeta: {}, lastScore: null,
};
app.campaignSel = Math.max(0, Math.min(MAPS.length - 1, app.progress.unlocked));
app.chartedSel = Math.max(0, Math.min(CHARTED_MAPS.length - 1, app.progress.chartedUnlocked || 0));

function banner(text, ms = 1400) { app.banner = text; app.bannerUntil = performance.now() + ms; }

function refreshSelection() {
  const b = app.battle, u = app.selected;
  app.moveTiles = new Map(); app.attackTiles = [];
  if (b && u && u.hp > 0 && !u.acted) {
    app.moveTiles = app.movedThisTurn ? new Map([[key(u.x, u.y), { x: u.x, y: u.y, cost: 0 }]]) : reachable(b, u);
    // attack ring from the unit's current tile (it follows after a move)
    app.attackTiles = attackTiles(b, u);
  }
  refreshDanger();
}
function refreshDanger() {
  app.dangerTiles = new Set();
  if (!app.danger || !app.battle) return;
  for (const e of alive(app.battle, 'enemy'))
    for (const t of attackTiles(app.battle, e)) app.dangerTiles.add(key(t.x, t.y));
}
function select(unit) {
  app.selected = unit; app.forecastTarget = null; app.movedThisTurn = false;
  if (unit) { app.cursor = { x: unit.x, y: unit.y }; sfx.select(); }
  refreshSelection();
}

function startBattle(battle, meta = {}) {
  app.battle = battle; app.battleMeta = meta; app.screen = 'battle';
  app.selected = null; app.forecastTarget = null; app.undo = null; app.busy = false;
  app.fx = createFx(); app.finishPending = false;
  banner(battle.map.name.toUpperCase(), 1200);
  refreshDanger();
}
const playerRoster = map => app.progress.extraUnit ? [...map.players, app.progress.extraUnit] : map.players;
function startCampaign(idx = app.campaignSel) {
  const map = MAPS[idx];
  startBattle(createBattle({
    map, seed: 1000 + idx * 77, difficulty: app.difficulty,
    commanderId: COMMANDERS[app.commanderIndex].id,
    players: playerRoster(map), bonuses: app.progress.bonuses, relics: app.progress.relics,
  }), { kind: 'campaign', mapIndex: idx });
}
function startCharted(idx = app.chartedSel) {
  const map = CHARTED_MAPS[idx];
  startBattle(createBattle({
    map, mode: 'charted', seed: 5000 + idx * 131, difficulty: app.difficulty,
    commanderId: COMMANDERS[app.commanderIndex].id,
    players: playerRoster(map), bonuses: app.progress.bonuses, relics: app.progress.relics,
  }), { kind: 'charted', mapIndex: idx });
}
function startTrial(idx = app.trialSel) {
  startBattle(createTrial(idx, { difficulty: app.difficulty, commanderId: COMMANDERS[app.commanderIndex].id }),
    { kind: 'trial', trialIndex: idx });
}
function startLadder(rung = app.ladderSel) {
  startBattle(createLadder(rung, { difficulty: app.difficulty, commanderId: COMMANDERS[app.commanderIndex].id }),
    { kind: 'ladder', rung });
}

function afterAction() {
  const b = app.battle;
  checkEnd(b);
  if (app.selected && (app.selected.hp <= 0 || app.selected.acted)) {
    app.selected = null; app.forecastTarget = null; app.movedThisTurn = false;
  }
  refreshSelection();
  if (b.result) finishBattle();
}

function boardClick(x, y) {
  const b = app.battle;
  if (!b || app.busy || b.phase !== 'player' || b.result) return;
  const tx = Math.floor((x - BOARD.x) / BOARD.tile), ty = Math.floor((y - BOARD.y) / BOARD.tile);
  if (tx < 0 || ty < 0 || tx >= b.w || ty >= b.h) return;
  app.cursor = { x: tx, y: ty };
  const clicked = unitAt(b, tx, ty);
  const sel = app.selected;
  // attack / support targeting
  if (sel && clicked && clicked !== sel) {
    if (clicked.side === 'enemy' && inRange(b, sel, clicked)) {
      if (app.forecastTarget === clicked) {
        const before = fxSnapshot(b);
        const res = applyAttack(b, sel, clicked);
        fxDiff(app, before, { attacker: sel, target: clicked, crit: res.crit });
        if (res.crit) sfx.crit();
        else if ((sel.cls.rMin || 1) > 1) sfx.shoot();
        else sfx.attack();
        if (res.killed) setTimeout(() => sfx.death(), 160);
        app.forecastTarget = null; app.undo = null;
        afterAction();
      } else { app.forecastTarget = clicked; sfx.select(); }
      return;
    }
    if (clicked.side === 'player' && (hasAb(sel, 'mend') || hasAb(sel, 'triage') || hasAb(sel, 'inspire')) &&
        Math.abs(clicked.x - sel.x) + Math.abs(clicked.y - sel.y) <= 2) {
      const before = fxSnapshot(b);
      if (applySupport(b, sel, clicked)) {
        fxDiff(app, before, { attacker: sel, target: clicked });
        sfx.heal(); app.undo = null; afterAction(); return;
      }
    }
  }
  // move
  if (sel && !app.movedThisTurn && app.moveTiles.has(key(tx, ty)) && !clicked) {
    const before = fxSnapshot(b);
    app.undo = { unit: sel, x: sel.x, y: sel.y };
    sel.movedTiles = Math.abs(tx - sel.x) + Math.abs(ty - sel.y);
    sel.x = tx; sel.y = ty;
    app.movedThisTurn = true; app.forecastTarget = null;
    fxDiff(app, before, {});
    sfx.move();
    log(b, `${sel.cls.name} moves to ${'ABCDEFGHIJKL'[tx]}${ty + 1}.`);
    checkEnd(b);
    refreshSelection();
    if (b.result) finishBattle();
    return;
  }
  if (clicked && clicked.side === 'player' && !clicked.acted) { select(clicked); return; }
  if (clicked) { app.hoverUnit = clicked; return; }
  select(null);
}

function endTurn() {
  const b = app.battle;
  if (!b || app.busy || b.phase !== 'player' || b.result) return;
  select(null); app.undo = null;
  if (b.mode === 'trial') {
    checkEnd(b);
    if (!b.result) { b.result = 'lost'; b.reason = 'The turn ended — the tide took the puzzle.'; b.phase = 'over'; }
    finishBattle(); return;
  }
  // Replay the enemy phase step by step: plan on a clone, apply on the real
  // battle so the player watches each enemy move and strike.
  app.busy = true; b.phase = 'enemy';
  banner('ENEMY TURN', 700);
  const clone = structuredClone(b);
  clone.stats.powersCast = new Set(b.stats.powersCast);
  const plan = takeTurn(clone, 'enemy');
  let i = 0;
  const step = () => {
    if (i >= plan.length || b.result) {
      if (!b.result) {
        const beforeLevel = b.tideLevel;
        const before = fxSnapshot(b);
        startRound(b);
        fxDiff(app, before, {});
        if (b.tideLevel > beforeLevel) { sfx.flood(); banner(`THE TIDE RISES — LEVEL ${b.tideLevel}`, 1300); }
        else banner(`ROUND ${b.round}`, 800);
      }
      app.busy = false;
      refreshDanger();
      if (b.result) finishBattle();
      return;
    }
    const action = plan[i++];
    const before = fxSnapshot(b);
    if (action.type === 'power') { castPower(b, 'enemy'); fxDiff(app, before, {}); sfx.power(); }
    else if (action.type === 'summon') {
      const unit = b.units.find(u => u.uid === action.unit.uid);
      if (unit && unit.hp > 0) {
        unit.x = action.unit.x; unit.y = action.unit.y;
        applySummon(b, unit);
      }
      fxDiff(app, before, {}); sfx.power();
    }
    else {
      const unit = b.units.find(u => u.uid === action.unit.uid);
      if (unit && unit.hp > 0) {
        unit.movedTiles = Math.abs(action.unit.x - unit.x) + Math.abs(action.unit.y - unit.y);
        unit.x = action.unit.x; unit.y = action.unit.y;
        if (action.type === 'attack') {
          const target = b.units.find(u => u.uid === action.target.uid);
          if (target && target.hp > 0 && inRange(b, unit, target)) {
            const res = applyAttack(b, unit, target);
            fxDiff(app, before, { attacker: unit, target, crit: res.crit });
            if (res.crit) sfx.crit();
            else if ((unit.cls.rMin || 1) > 1) sfx.shoot();
            else sfx.attack();
            if (res.killed) setTimeout(() => sfx.death(), 160);
          } else { fxDiff(app, before, {}); unit.acted = true; }
        } else if (action.type === 'support') {
          const target = b.units.find(u => u.uid === action.target.uid);
          if (target) { applySupport(b, unit, target); fxDiff(app, before, { attacker: unit, target }); sfx.heal(); }
          unit.acted = true;
        } else { fxDiff(app, before, {}); unit.acted = true; }
      }
    }
    checkEnd(b);
    setTimeout(step, 330);
  };
  setTimeout(step, 650);
}

function finishBattle() {
  const b = app.battle;
  if (app.screen === 'end' || app.finishPending) return;
  // Let the killing blow land on screen before the results panel covers it.
  if (!app.shotMode && !app.reducedMotion && app.screen === 'battle' &&
      app.fx && (app.fx.popups.length || app.fx.ghosts.length)) {
    app.finishPending = true;
    setTimeout(() => {
      app.finishPending = false;
      if (app.battle === b && app.screen === 'battle') finishBattle();
    }, 720);
    return;
  }
  const score = scoreBattle(b);
  app.lastScore = score;
  const p = app.progress, c = p.counters;
  c.battles++; c.kills += b.stats.kills; c.crits += b.stats.crits; c.healed += b.stats.healed;
  c.splash += b.stats.splash; c.poisoned += b.stats.poisoned; c.knockedWater += b.stats.knockedWater;
  c.powers += b.stats.powers; c.drowned += b.stats.drowned; c.floodDamage += b.stats.floodDamage;
  for (const id of b.stats.powersCast) if (!c.powersCast.includes(id)) c.powersCast.push(id);
  p.salvage += score.salvage;
  if (b.result === 'won') {
    c.wins++;
    if (b.objective === 'rout') c.routWins++;
    if (b.objective === 'seize') c.seizeWins++;
    if (b.objective === 'defend') c.defendWins++;
    if (b.objective === 'escort') c.escortWins++;
    if (b.objective === 'boss') c.bossWins++;
    if (b.stats.deaths === 0) c.flawlessWins++;
    if (score.rank === 'S') c.sRanks++;
    if (b.mode === 'skirmish') c.skirmishWins++;
    if (app.difficulty === 'storm') c.hardWins++;
    for (const u of b.units)
      if (u.side === 'player' && !u.escort && !c.classesFielded.includes(u.clsId))
        c.classesFielded.push(u.clsId);
    if (app.battleMeta.kind === 'campaign') {
      const idx = app.battleMeta.mapIndex;
      p.stars[idx] = Math.max(p.stars[idx] || 0, score.stars);
      p.unlocked = Math.max(p.unlocked, Math.min(MAPS.length - 1, idx + 1));
    }
    if (app.battleMeta.kind === 'charted') {
      const idx = app.battleMeta.mapIndex;
      p.chartedStars[idx] = Math.max(p.chartedStars[idx] || 0, score.stars);
      p.chartedUnlocked = Math.max(p.chartedUnlocked || 0, Math.min(CHARTED_MAPS.length - 1, idx + 1));
    }
    if (app.battleMeta.kind === 'trial' && !p.trials.includes(app.battleMeta.trialIndex))
      p.trials.push(app.battleMeta.trialIndex);
    if (app.battleMeta.kind === 'ladder') p.ladder = Math.max(p.ladder, app.battleMeta.rung + 1);
    sfx.win();
  } else sfx.lose();
  if (b.mode === 'endless') p.endlessBest = Math.max(p.endlessBest, b.round);
  unlockAchievements(b, score);
  saveProgress();
  app.screen = 'end';
}

function unlockAchievements(b, score) {
  const p = app.progress, c = p.counters;
  const cleared = Object.keys(p.stars).length + Object.keys(p.chartedStars || {}).length;
  const armyCount = moveType => alive(b, 'player').filter(u => u.cls.moveType === moveType).length;
  const checks = {
    'first-blood': c.wins >= 1, 'rout-master': c.routWins >= 10, 'seize-the-day': c.seizeWins >= 5,
    'hold-the-line': c.defendWins >= 5, 'escort-duty': c.escortWins >= 5, 'boss-slayer': c.bossWins >= 8,
    'dry-feet': b.result === 'won' && !b.stats.floodHurtPlayer,
    'swimmer': b.result === 'won' && alive(b, 'player').filter(u => u.cls.moveType === 'swim').length >= 3,
    'sky-army': b.result === 'won' && alive(b, 'player').filter(u => u.cls.moveType === 'fly').length >= 3,
    'tide-rider': c.floodDamage >= 200, 'drowner': c.drowned >= 10,
    'survivor': p.endlessBest >= 10, 'endless-20': p.endlessBest >= 20,
    // puzzle-N / ladder-N / chapter-N are derived generically below
    'flawless': c.flawlessWins >= 1, 'flawless-10': c.flawlessWins >= 10,
    's-rank': c.sRanks >= 1, 's-rank-10': c.sRanks >= 10,
    'crit-fisher': c.crits >= 25, 'healer': c.healed >= 300, 'splash': c.splash >= 150,
    'poisoner': c.poisoned >= 30, 'knockback': c.knockedWater >= 15,
    'power-10': c.powers >= 10, 'power-all': c.powersCast.length >= COMMANDERS.length,
    'skirmish-10': c.skirmishWins >= 10, 'hard-win': c.hardWins >= 1,
    'hard-chapter': c.hardWins >= Math.max(1, Math.round(MAPS.length / Math.max(1, CHAPTERS.length))),
    'undo-never': b.result === 'won' && !b.stats.undoUsed,
    'danger-dancer': b.result === 'won' && app.danger,
    'rich': p.salvage >= 5000, 'veteran': c.battles >= 50,
    'century': c.kills >= 100, 'thousand': c.kills >= 500,
    'relic-1': (p.relics || []).length >= 1, 'relic-24': (p.relics || []).length >= 24,
    'class-30': (c.classesFielded || []).length >= 30,
    'cav-army': b.result === 'won' && armyCount('cav') >= 3,
    'siege-army': b.result === 'won' && armyCount('siege') >= 3,
    'full-muster': b.result === 'won' &&
      new Set(alive(b, 'player').map(u => u.cls.moveType)).size >= 4,
    'new-blood': b.result === 'won' && alive(b, 'player')
      .filter(u => CLASSES.findIndex(x => x.id === u.clsId) >= 24).length >= 3,
  };
  // Generic numeric achievements, derived from the data tables so content
  // expansion needs no new wiring: puzzle-N, ladder-N, chapter-N (cleared
  // maps needed = maps in chapters before N, from MAPS itself), plus
  // counter families keyed by id prefix.
  const chapterThreshold = n => MAPS.filter(m => m.chapter < n).length;
  const generic = id => {
    let m;
    if ((m = /^puzzle-(\d+)$/.exec(id))) return p.trials.length >= Math.min(+m[1], TRIALS.length);
    if ((m = /^ladder-(\d+)$/.exec(id))) return p.ladder >= Math.min(+m[1], COMMANDERS.length);
    if ((m = /^chapter-(\d+)$/.exec(id))) return cleared >= chapterThreshold(+m[1]);
    if ((m = /^endless-(\d+)$/.exec(id))) return p.endlessBest >= +m[1];
    if ((m = /^flawless-(\d+)$/.exec(id))) return c.flawlessWins >= +m[1];
    if ((m = /^s-rank-(\d+)$/.exec(id))) return c.sRanks >= +m[1];
    if ((m = /^skirmish-(\d+)$/.exec(id))) return c.skirmishWins >= +m[1];
    if ((m = /^power-(\d+)$/.exec(id))) return c.powers >= +m[1];
    if ((m = /^rout-(\d+)$/.exec(id))) return c.routWins >= +m[1];
    if ((m = /^seize-(\d+)$/.exec(id))) return c.seizeWins >= +m[1];
    if ((m = /^defend-(\d+)$/.exec(id))) return c.defendWins >= +m[1];
    if ((m = /^escort-(\d+)$/.exec(id))) return c.escortWins >= +m[1];
    if ((m = /^boss-(\d+)$/.exec(id))) return c.bossWins >= +m[1];
    if ((m = /^hard-(\d+)$/.exec(id))) return c.hardWins >= +m[1];
    if ((m = /^kills?-(\d+)$/.exec(id))) return c.kills >= +m[1];
    if ((m = /^wins?-(\d+)$/.exec(id))) return c.wins >= +m[1];
    if ((m = /^battles-(\d+)$/.exec(id))) return c.battles >= +m[1];
    if ((m = /^maps-(\d+)$/.exec(id))) return cleared >= +m[1];
    if ((m = /^salvage-(\d+)$/.exec(id))) return p.salvage >= +m[1];
    if ((m = /^crit-(\d+)$/.exec(id))) return c.crits >= +m[1];
    if ((m = /^heal-(\d+)$/.exec(id))) return c.healed >= +m[1];
    if ((m = /^splash-(\d+)$/.exec(id))) return c.splash >= +m[1];
    if ((m = /^poison-(\d+)$/.exec(id))) return c.poisoned >= +m[1];
    if ((m = /^knock-(\d+)$/.exec(id))) return c.knockedWater >= +m[1];
    if ((m = /^flood-(\d+)$/.exec(id))) return c.floodDamage >= +m[1];
    if ((m = /^drown-(\d+)$/.exec(id))) return c.drowned >= +m[1];
    return false;
  };
  for (const a of ACHIEVEMENTS)
    if ((checks[a.id] || generic(a.id)) && !p.achievements.includes(a.id)) p.achievements.push(a.id);
}

const CHOICE_POOL = [
  { icon: 'ATK +1', name: 'Sharpened Harpoons', desc: 'Every unit in your force gains +1 ATK for the campaign.', apply: p => { p.bonuses.atk++; } },
  { icon: 'DEF +1', name: 'Salt-Cured Armour', desc: 'Every unit gains +1 DEF for the campaign.', apply: p => { p.bonuses.def++; } },
  { icon: 'HP +5', name: 'Harbour Rations', desc: 'Every unit gains +5 max HP for the campaign.', apply: p => { p.bonuses.hp += 5; } },
  { icon: 'MOV +1', name: 'Tide Charts', desc: 'Every unit gains +1 move for the campaign.', apply: p => { p.bonuses.move++; } },
  { icon: '+300', name: 'Salvage Cache', desc: 'Gain 300 salvage from the drowned vault.', apply: p => { p.salvage += 300; } },
  { icon: 'RECRUIT', name: 'Recruit a Diver', desc: 'A Harbour Diver joins your force on every map.', apply: p => { p.extraUnit = 'diver'; } },
  { icon: 'RECRUIT', name: 'Recruit a Pegasus', desc: 'A Pegasus Rider joins your force on every map.', apply: p => { p.extraUnit = 'pegasus'; } },
];
// One of the three between-map rewards is a real tide relic the player does
// not own yet, rarity-weighted (common 50 / rare 30 / epic 15 / legendary 5).
function relicChoice(seed) {
  const owned = new Set(app.progress.relics || []);
  const pool = ITEMS.filter(i => !owned.has(i.id));
  if (!pool.length) return null;
  const roll = ((seed * 2654435761) >>> 0) % 100;
  const rarity = roll < 50 ? 'common' : roll < 80 ? 'rare' : roll < 95 ? 'epic' : 'legendary';
  const tier = pool.filter(i => i.rarity === rarity);
  const item = (tier.length ? tier : pool)[seed % (tier.length ? tier.length : pool.length)];
  return {
    icon: 'RELIC', name: item.name,
    desc: `Relic (${item.rarity} ${item.slot}): ${item.desc}. Equips to your force, one per slot per unit.`,
    apply: p => { if (!p.relics.includes(item.id)) p.relics.push(item.id); },
  };
}
function showChoices() {
  const seed = (app.battleMeta.mapIndex ?? 0) * 3 + app.progress.counters.wins +
    (app.battleMeta.kind === 'charted' ? 1000 : 0);
  const relic = relicChoice(seed);
  app.choices = [CHOICE_POOL[seed % CHOICE_POOL.length],
    CHOICE_POOL[(seed + 2) % CHOICE_POOL.length],
    relic || CHOICE_POOL[(seed + 4) % CHOICE_POOL.length]];
  app.screen = 'choice';
}
function nextCampaignMap() {
  if (app.battleMeta.kind === 'charted') {
    const idx = Math.min(CHARTED_MAPS.length - 1, (app.battleMeta.mapIndex ?? 0) + 1);
    app.chartedSel = idx;
    startCharted(idx);
    return;
  }
  const idx = Math.min(MAPS.length - 1, (app.battleMeta.mapIndex ?? 0) + 1);
  app.campaignSel = idx;
  startCampaign(idx);
}

function doAction(action) {
  const b = app.battle;
  if (app.finishPending) return;
  if (action === 'mute') { banner(toggleMute() ? 'SOUND OFF' : 'SOUND ON', 700); return; }
  sfx.click();
  if (action === 'noop') return;
  if (action === 'menu') { app.screen = 'menu'; return; }
  if (action === 'help') { app.screen = 'help'; return; }
  if (action === 'achievements') { app.screen = 'achievements'; return; }
  if (action === 'cmdPrev') { app.commanderIndex = (app.commanderIndex + COMMANDERS.length - 1) % COMMANDERS.length; return; }
  if (action === 'cmdNext') { app.commanderIndex = (app.commanderIndex + 1) % COMMANDERS.length; return; }
  if (action.startsWith('diff:')) { app.difficulty = action.slice(5); return; }
  if (action.startsWith('mode:')) {
    const mode = action.slice(5);
    app.screen = mode === 'endless' ? 'endlessInfo' : mode;
    return;
  }
  if (action.startsWith('map:')) { app.campaignSel = +action.slice(4); return; }
  if (action.startsWith('cmap:')) { app.chartedSel = +action.slice(5); return; }
  if (action.startsWith('cchapter:')) {
    const ci = +action.slice(9);
    const first = CHARTED_MAPS.findIndex(m => m.chapter - 10 === ci);
    if (first >= 0) app.chartedSel = first;
    return;
  }
  if (action.startsWith('chapter:')) {
    const ci = +action.slice(8);
    const first = MAPS.findIndex(m => m.chapter === ci);
    if (first >= 0) app.campaignSel = first;
    return;
  }
  if (action.startsWith('trialPage:')) { app.trialPage = +action.slice(10); return; }
  if (action.startsWith('ladderPage:')) { app.ladderPage = +action.slice(11); return; }
  if (action.startsWith('achPage:')) { app.achPage = +action.slice(8); return; }
  if (action.startsWith('trial:')) { app.trialSel = +action.slice(6); return; }
  if (action.startsWith('rung:')) { app.ladderSel = +action.slice(5); return; }
  if (action === 'startCampaign') return startCampaign();
  if (action === 'startCharted') return startCharted();
  if (action === 'startTrial') return startTrial();
  if (action === 'startLadder') return startLadder();
  if (action === 'startSkirmish') return startBattle(
    createSkirmish(app.skirmishSeed, { difficulty: app.difficulty, commanderId: COMMANDERS[app.commanderIndex].id, relics: app.progress.relics }),
    { kind: 'skirmish' });
  if (action === 'newSeed') { app.skirmishSeed = Math.floor(Math.random() * 90000000) + 1000; return; }
  if (action === 'startEndless') return startBattle(
    createEndless({ difficulty: app.difficulty, commanderId: COMMANDERS[app.commanderIndex].id, bonuses: app.progress.bonuses, relics: app.progress.relics }),
    { kind: 'endless' });
  if (action === 'endTurn') return endTurn();
  if (action === 'undo') {
    if (app.undo && b) {
      const before = fxSnapshot(b);
      app.undo.unit.x = app.undo.x; app.undo.unit.y = app.undo.y;
      fxDiff(app, before, {});
      app.undo.unit.movedTiles = 0; app.undo = null; app.movedThisTurn = false;
      b.stats.undoUsed = true;
      refreshSelection();
    }
    return;
  }
  if (action === 'danger') { app.danger = !app.danger; refreshDanger(); return; }
  if (action === 'power') {
    const before = b ? fxSnapshot(b) : null;
    if (b && castPower(b, 'player')) {
      fxDiff(app, before, {});
      sfx.power(); banner(b.commander.power.toUpperCase() + '!', 1100); afterAction();
    }
    else sfx.error();
    return;
  }
  if (action === 'wait') {
    if (app.selected) { app.selected.acted = true; app.undo = null; afterAction(); }
    return;
  }
  if (action === 'special') {
    const before = fxSnapshot(b);
    if (app.selected && applySummon(b, app.selected)) { fxDiff(app, before, {}); sfx.power(); afterAction(); }
    else if (app.selected) banner('SPECIAL: click an ally to heal / triage / inspire', 1100);
    return;
  }
  if (action === 'choice') return showChoices();
  if (action.startsWith('choice:')) {
    const pool = (app.campaignChoice && app.campaignChoice.length) ? app.campaignChoice : app.choices;
    const picked = pool[+action.slice(7)];
    if (picked) picked.apply(app.progress);
    if (app.battle) unlockAchievements(app.battle, app.lastScore || { rank: 'D' });
    app.campaignChoice = null;
    saveProgress();
    return nextCampaignMap();
  }
  if (action === 'skipChoice') return nextCampaignMap();
  if (action === 'nextAfterWin') {
    if (app.battleMeta.kind === 'trial') { app.trialSel = Math.min(TRIALS.length - 1, app.trialSel + 1); app.trialPage = Math.floor(app.trialSel / 40); return startTrial(); }
    if (app.battleMeta.kind === 'ladder') { app.ladderSel = Math.min(COMMANDERS.length - 1, app.ladderSel + 1); app.ladderPage = Math.floor(app.ladderSel / 12); return startLadder(); }
    return;
  }
  if (action === 'retry') {
    const m = app.battleMeta;
    if (m.kind === 'campaign') return startCampaign(m.mapIndex);
    if (m.kind === 'charted') return startCharted(m.mapIndex);
    if (m.kind === 'trial') return startTrial(m.trialIndex);
    if (m.kind === 'ladder') return startLadder(m.rung);
    if (m.kind === 'endless') return doAction('startEndless');
    return doAction('startSkirmish');
  }
}

canvas.addEventListener('pointermove', ev => {
  app.hover = canvasPos(canvas, ev);
  if (app.screen === 'battle' && app.battle) {
    const tx = Math.floor((app.hover.x - BOARD.x) / BOARD.tile);
    const ty = Math.floor((app.hover.y - BOARD.y) / BOARD.tile);
    app.hoverUnit = unitAt(app.battle, tx, ty) || null;
  }
});
canvas.addEventListener('pointerdown', ev => {
  const pos = canvasPos(canvas, ev);
  const btn = [...app.buttons].reverse().find(b =>
    pos.x >= b.x && pos.x <= b.x + b.w && pos.y >= b.y && pos.y <= b.y + b.h);
  if (btn) { doAction(btn.action); return; }
  if (app.screen === 'battle') boardClick(pos.x, pos.y);
});
bindKeyboard(action => {
  if (action === 'mute') { doAction('mute'); return; }
  if (app.finishPending) return;
  if (app.screen !== 'battle') { if (action === 'back') app.screen = 'menu'; return; }
  const b = app.battle;
  if (action === 'left') app.cursor.x = Math.max(0, app.cursor.x - 1);
  else if (action === 'right') app.cursor.x = Math.min(b.w - 1, app.cursor.x + 1);
  else if (action === 'up') app.cursor.y = Math.max(0, app.cursor.y - 1);
  else if (action === 'down') app.cursor.y = Math.min(b.h - 1, app.cursor.y + 1);
  else if (action === 'confirm') boardClick(BOARD.x + app.cursor.x * BOARD.tile + 30, BOARD.y + app.cursor.y * BOARD.tile + 30);
  else if (action === 'endTurn') endTurn();
  else if (action === 'undo') doAction('undo');
  else if (action === 'danger') doAction('danger');
  else if (action === 'power') doAction('power');
  else if (action === 'wait') doAction('wait');
  else if (action === 'back') { if (app.selected) select(null); else app.screen = 'menu'; }
  else if (action === 'cycle') {
    const ready = alive(b, 'player').filter(u => !u.acted);
    if (ready.length) select(ready[(ready.indexOf(app.selected) + 1) % ready.length]);
  }
});

function frame(t) {
  app.buttons = [];
  if (app.screen === 'battle') renderBattle(app, t);
  else if (app.screen === 'campaign') renderCampaign(app, t);
  else if (app.screen === 'charted') renderCampaign(app, t, true);
  else if (app.screen === 'end') renderEnd(app, t);
  else if (app.screen === 'choice') renderChoice(app, t);
  else if (app.screen === 'achievements') renderAchievements(app, t);
  else if (app.screen === 'help') renderHelp(app, t);
  else if (['trial', 'ladder', 'skirmish', 'endlessInfo'].includes(app.screen)) renderList(app, t);
  else renderMenu(app, t);
  requestAnimationFrame(frame);
}

// Screenshot staging + scripted playthrough hooks (see shots.js).
const params = new URLSearchParams(location.search);
if (params.get('shot')) stageShot(app, params.get('shot'), { startBattle, startCampaign, select, refreshSelection });
if (params.get('motion') === 'reduce') app.reducedMotion = true;
if (params.get('playtest')) runPlaytest(app, { startCampaign, endTurn, boardClick, select });
window.__tidebound = { app, doAction, boardClick, endTurn, startCampaign, startCharted, startTrial, startLadder };
requestAnimationFrame(frame);
