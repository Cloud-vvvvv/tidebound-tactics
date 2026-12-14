// Tidebound Tactics — canvas rendering. All art is code-drawn: terrain
// patterns, silhouette unit sprites (body by moveType, weapon by class),
// attack/heal/flood animation, tide gauge, turn-order strip, forecast
// panel. Logical size 1280x720, scaled by CSS.
import { TERRAIN, ABILITIES, ABILITY_BY_ID, COMMANDERS, ACHIEVEMENTS, MODES, DIFFICULTIES, CLASSES } from './data-classes.js';
import * as DATA from './data-classes.js';
import * as ITEMDATA from './data-items.js';
import { MAPS, CHAPTERS, CHARTED_MAPS, CHARTED_CHAPTERS, ALL_MAPS, TRIALS } from './data-maps.js';
import { alive, forecast, rangeBand, scoreBattle } from './engine.js';
import { key, isFlooded, nextFloodTiles, terrainAt } from './tide.js';

export const W = 1280, H = 720;
export const BOARD = { x: 20, y: 124, tile: 60 };
const INK = '#0b2233', PAPER = '#f4ecd8', GOLD = '#f2c14e', CYAN = '#37d5e8', RED = '#e5484d', BLUE = '#2f7fc4';

function rr(c, x, y, w, h, r = 10) {
  c.beginPath();
  c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r);
  c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath();
}
function text(c, s, x, y, size = 16, color = PAPER, align = 'left', weight = '600') {
  c.fillStyle = color; c.font = `${weight} ${size}px "Segoe UI", system-ui, sans-serif`;
  c.textAlign = align; c.textBaseline = 'middle';
  c.fillText(s, x, y);
}
function wrap(c, s, x, y, maxW, size = 15, color = PAPER, lh = 20, align = 'left') {
  c.font = `600 ${size}px "Segoe UI", system-ui, sans-serif`;
  const words = String(s).split(' '); let line = '', yy = y;
  for (const word of words) {
    if (c.measureText(line + ' ' + word).width > maxW && line) { text(c, line, x, yy, size, color, align); line = word; yy += lh; }
    else line = line ? line + ' ' + word : word;
  }
  if (line) text(c, line, x, yy, size, color, align);
  return yy + lh;
}
export function button(app, x, y, w, h, label, action, opts = {}) {
  const c = app.ctx;
  const hot = app.hover && app.hover.x >= x && app.hover.x <= x + w && app.hover.y >= y && app.hover.y <= y + h;
  c.fillStyle = opts.disabled ? '#33505f' : opts.primary ? (hot ? '#ffd166' : GOLD) : hot ? '#1d5a7a' : '#14425e';
  rr(c, x, y, w, h, 9); c.fill();
  c.strokeStyle = opts.primary ? '#fff3c4' : '#3f7ea6'; c.lineWidth = 1.5; c.stroke();
  text(c, label, x + w / 2, y + h / 2 + 1, opts.size || 16, opts.primary ? INK : PAPER, 'center', '800');
  if (!opts.disabled) app.buttons.push({ x, y, w, h, action });
}
function backdrop(c, t) {
  const g = c.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#0a2e44'); g.addColorStop(0.6, '#0d4258'); g.addColorStop(1, '#082233');
  c.fillStyle = g; c.fillRect(0, 0, W, H);
  // layered tide waves along the bottom
  for (let layer = 0; layer < 3; layer++) {
    c.fillStyle = ['rgba(55,150,200,0.16)', 'rgba(55,180,220,0.13)', 'rgba(120,220,240,0.10)'][layer];
    c.beginPath(); c.moveTo(0, H);
    for (let x = 0; x <= W; x += 16) {
      const y = H - 26 - layer * 22 + Math.sin(x / 90 + t / 900 + layer * 1.7) * 9;
      c.lineTo(x, y);
    }
    c.lineTo(W, H); c.closePath(); c.fill();
  }
}

// ---------------- unit sprites ----------------
// Silhouette system: the BODY comes from moveType (foot cloak figure, cav
// horse+rider, fly wings, swim fins/tail/shell, siege machine), the WEAPON
// is a big white vector glyph per class family, drawn over a class-colour
// disc with a thick team ring (blue = yours, red = enemy). Bold ink
// outlines keep every unit readable at thumbnail size. Per-id overrides
// cover the known roster; unknown classes (new content) fall back to
// keyword + ability + range inference so they still look right.
const INK2 = '#102a3a', METAL = '#eef6fb', WOOD = '#8a5a34', SKIN = '#f2c99a';
function shade(hex, f) {
  const m = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(String(hex || ''));
  if (!m) return '#7a8a99';
  let h = m[1]; if (h.length === 3) h = [...h].map(ch => ch + ch).join('');
  const n = parseInt(h, 16);
  const ch = v => Math.max(0, Math.min(255, Math.round(f > 1 ? v + (255 - v) * (f - 1) : v * f)));
  return `rgb(${ch(n >> 16)},${ch((n >> 8) & 255)},${ch(n & 255)})`;
}
const SPRITE_OVERRIDES = {
  spearman: ['foot', 'spear'], swordsman: ['foot', 'sword'], axebearer: ['foot', 'axe'],
  archer: ['foot', 'bow'], crossbow: ['foot', 'crossbow'], knight: ['cav', 'lanceShield'],
  lancer: ['cav', 'lance'], scout: ['cav', 'dagger'], pegasus: ['pegasus', 'sword'],
  wyvern: ['wyvern', 'claw'], gullrider: ['gull', 'dagger'], tidecaller: ['foot', 'staffWave'],
  pyromancer: ['foot', 'staffFlame'], frostmage: ['foot', 'staffFrost'], cleric: ['foot', 'mace'],
  bard: ['foot', 'lantern'], ballista: ['ballista', 'none'], catapult: ['catapult', 'none'],
  diver: ['diver', 'harpoon'], siren: ['siren', 'hook'], turtle: ['turtle', 'none'],
  corsair: ['foot', 'cutlass'], warden: ['foot', 'shield'], spirit: ['spirit', 'none'],
  engineer: ['foot', 'hammer'], harpooner: ['foot', 'harpoon'], zephyr: ['fly', 'sword'],
  doctor: ['foot', 'vial'], reefguard: ['swim', 'shield'], bannerknight: ['cav', 'banner'],
};
export function spriteKind(cls) {
  if (!cls) return { body: 'foot', weapon: 'sword' };
  const over = SPRITE_OVERRIDES[cls.id];
  if (over) return { body: over[0], weapon: over[1] };
  const name = `${cls.id || ''} ${cls.name || ''}`.toLowerCase();
  const ab = cls.abilities || [];
  const has = (...ids) => ids.some(id => ab.includes(id));
  // body: moveType first, refined by name keywords
  let body = { foot: 'foot', cav: 'cav', fly: 'fly', swim: 'swim', siege: 'siege' }[cls.moveType] || 'foot';
  if (/turtle|tortoise|crab|shell/.test(name)) body = 'turtle';
  else if (/wyvern|dragon|drake/.test(name)) body = 'wyvern';
  else if (/pegasus|griffin|hippogriff/.test(name)) body = 'pegasus';
  else if (/gull|bird|hawk|eagle|raven|albatross|falcon|roc|owl|kite/.test(name)) body = 'gull';
  else if (/spirit|ghost|wisp|phantom|spectre|specter/.test(name)) body = 'spirit';
  else if (/siren|mermaid|naga/.test(name)) body = 'siren';
  else if (/diver|frogman|otter|seal/.test(name)) body = 'diver';
  else if (/ship|boat|barge|raft|galleon|frigate|sloop/.test(name)) body = 'ship';
  else if (/kraken|octopus|squid|jellyfish|eel|shark|whale|serpent/.test(name)) body = 'siren';
  else if (/ballista|arbalest|scorpion/.test(name)) body = 'ballista';
  else if (/bastion|tower|fortress|keep|redoubt/.test(name)) body = 'tower';
  else if (/\bram\b|gatebreaker|battering/.test(name)) body = 'ram';
  else if (/catapult|trebuchet|mangonel|mortar|cannon|bombard|siege/.test(name)) body = 'catapult';
  // weapon: name keywords, then abilities, then range band
  let weapon = null;
  if (/spear|pike|halberd|trident|harpoon/.test(name)) weapon = cls.moveType === 'swim' ? 'harpoon' : 'spear';
  else if (/crossbow|arbalest/.test(name)) weapon = 'crossbow';
  else if (/bow|archer|ranger|marksman|sniper/.test(name)) weapon = 'bow';
  else if (/axe|berserk|reaver/.test(name)) weapon = 'axe';
  else if (/banner|standard|herald/.test(name)) weapon = 'banner';
  else if (/paladin|templar|crusader/.test(name)) weapon = 'lanceShield';
  else if (/lance|knight|cavalier|hussar/.test(name)) weapon = 'lance';
  else if (/lantern|bard|minstrel|keeper/.test(name)) weapon = 'lantern';
  else if (/pyro|flame|ember|fire|phoenix/.test(name)) weapon = 'staffFlame';
  else if (/frost|ice|winter|snow/.test(name)) weapon = 'staffFrost';
  else if (/duelist|fencer|dancer|swashbuckler/.test(name)) weapon = 'sword';
  else if (/drake|dragon|wyvern|harpy/.test(name)) weapon = 'claw';
  else if (/diver|frogman/.test(name)) weapon = 'harpoon';
  else if (/golem|colossus|titan/.test(name)) weapon = 'shield';
  else if (/cleric|priest|healer|mend|acolyte/.test(name)) weapon = 'mace';
  else if (/corsair|pirate|cutlass|buccaneer/.test(name)) weapon = 'cutlass';
  else if (/warden|guardian|bulwark|sentinel|shield/.test(name)) weapon = 'shield';
  else if (/scout|rogue|assassin|spy|dagger/.test(name)) weapon = 'dagger';
  else if (/storm|wave|caller|mage|wizard|warlock|sage|cultist|sovereign/.test(name)) weapon = 'staffWave';
  else if (/engineer|smith|wright|hammer|wrench|sapper/.test(name)) weapon = 'hammer';
  else if (/banner|standard|herald|flag/.test(name)) weapon = 'banner';
  else if (/doctor|medic|surgeon|plague|apothecary/.test(name)) weapon = 'mace';
  else if (/gun|rifle|pistol|musket|blunderbuss|arquebus/.test(name)) weapon = 'gun';
  else if (/scythe|reaper|harvest/.test(name)) weapon = 'scythe';
  else if (/monk|brawler|pugilist|fist|martial/.test(name)) weapon = 'fist';
  else if (/bomb|alchemist|grenade|vial|plague/.test(name)) weapon = 'vial';
  else if (/net|trapper|whip|chain/.test(name)) weapon = 'hook';
  else if (/valkyrie|amazon|huntress/.test(name)) weapon = 'spear';
  else if (/ninja|shuriken|kunai|shinobi/.test(name)) weapon = 'dagger';
  else if (/druid|beast|shaman|witch|necro|oracle|seer|mystic/.test(name)) weapon = 'staffWave';
  else if (/paladin|templar|crusader/.test(name)) weapon = 'lanceShield';
  else if (/sword|blade|duelist|fencer|samurai|ronin|rapier|katana|sabre|saber/.test(name)) weapon = 'sword';
  if (!weapon) {
    if (has('mend', 'sacrifice', 'triage', 'plague')) weapon = 'mace';
    else if (has('sandbags', 'buttress')) weapon = 'hammer';
    else if (has('standard')) weapon = 'banner';
    else if (has('harpoon')) weapon = 'harpoon';
    else if (has('coralplate')) weapon = 'shield';
    else if (has('inspire', 'banner')) weapon = 'lantern';
    else if (has('stormcall', 'deepcall', 'floodrage')) weapon = 'staffWave';
    else if (has('volley')) weapon = cls.moveType === 'siege' ? 'none' : 'staffFlame';
    else if (has('frostbind', 'barrier')) weapon = 'staffFrost';
    else if (has('spearwall')) weapon = 'spear';
    else if (has('shieldwall', 'bulwark', 'aegis')) weapon = 'shield';
    else if (has('executioner', 'thornmail')) weapon = 'axe';
    else if (has('charge', 'trample')) weapon = 'lance';
    else if (has('piercing', 'mark', 'overwatch')) weapon = 'crossbow';
    else if (has('longbow')) weapon = 'bow';
    else if (has('grapple', 'riptide', 'knockback')) weapon = 'hook';
    else if (has('dive', 'venom')) weapon = 'claw';
    else if (/heal|mend|triage|restore/.test(ab.join(' '))) weapon = 'mace';
    else if (/poison|venom|plague|toxic/.test(ab.join(' '))) weapon = 'vial';
    else if (/flame|fire|ember|burn|pyro/.test(ab.join(' '))) weapon = 'staffFlame';
    else if (/frost|ice|freeze|winter/.test(ab.join(' '))) weapon = 'staffFrost';
    else if (/storm|tide|wave|summon|spirit|deep/.test(ab.join(' '))) weapon = 'staffWave';
    else if (/shield|guard|aegis|wall|plate/.test(ab.join(' '))) weapon = 'shield';
    else if (/charge|lance|joust/.test(ab.join(' '))) weapon = 'lance';
    else if (/shot|snipe|bow|arrow|volley/.test(ab.join(' '))) weapon = 'bow';
    else if (/banner|aura|inspire|rally|song/.test(ab.join(' '))) weapon = 'banner';
    else if (/pull|grapple|harpoon|drag/.test(ab.join(' '))) weapon = 'harpoon';
    else if (/knock|push|gale|shove/.test(ab.join(' '))) weapon = 'hook';
    else if (cls.moveType === 'siege') weapon = 'none';
    else if ((cls.rMin || 1) >= 2) weapon = (cls.rMax || 0) >= 4 ? 'crossbow' : 'bow';
    else if ((cls.rMax || 1) >= 3) weapon = 'staffWave';
    else if ((cls.rMax || 1) === 2) weapon = 'dagger';
    else weapon = cls.moveType === 'cav' ? 'lance' : cls.moveType === 'swim' ? 'harpoon' : 'sword';
  }
  if (['turtle','spirit','ballista','catapult','ship','tower','ram'].includes(body)) weapon = 'none';
  return { body, weapon };
}
function poly(c, pts, fill, lw = 2.2) {
  c.beginPath(); c.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) c.lineTo(pts[i][0], pts[i][1]);
  c.closePath();
  if (fill) { c.fillStyle = fill; c.fill(); }
  c.strokeStyle = INK2; c.lineWidth = lw; c.lineJoin = 'round'; c.stroke();
}
function circ(c, x, y, r, fill, lw = 2.2) {
  c.beginPath(); c.arc(x, y, r, 0, 7);
  if (fill) { c.fillStyle = fill; c.fill(); }
  c.strokeStyle = INK2; c.lineWidth = lw; c.stroke();
}
function limb(c, x1, y1, x2, y2, color, lw = 4.5) {
  c.strokeStyle = INK2; c.lineWidth = lw + 2.4; c.lineCap = 'round';
  c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.stroke();
  c.strokeStyle = color; c.lineWidth = lw;
  c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.stroke();
}
// Big white weapon glyphs, held on the unit's right, tips up. Coordinates
// are in sprite space (disc radius 23).
function drawWeapon(c, weapon, accent) {
  c.lineCap = 'round'; c.lineJoin = 'round';
  const blade = (pts) => poly(c, pts, METAL, 2);
  switch (weapon) {
    case 'spear': case 'harpoon':
      limb(c, 9, 15, 15, -13, WOOD, 4.2);
      blade([[15, -24], [10.5, -12], [19.5, -12]]);
      if (weapon === 'harpoon') { c.strokeStyle = METAL; c.lineWidth = 2.4;
        c.beginPath(); c.moveTo(13, -8); c.lineTo(9, -12); c.moveTo(17, -8); c.lineTo(21, -12); c.stroke(); }
      break;
    case 'lance':
      limb(c, 6, 16, 17, -14, WOOD, 4.4);
      blade([[17, -25], [12.5, -13], [21.5, -13]]);
      poly(c, [[16, -13], [26, -9], [16, -5]], accent, 1.8); // pennant
      break;
    case 'sword': case 'cutlass': case 'dagger': {
      const top = weapon === 'dagger' ? -8 : -19, bend = weapon === 'cutlass' ? 4 : 0;
      limb(c, 9, 13, 12, 4, WOOD, 3.6);
      blade([[12, 5], [13 + bend, top + 6], [15 + bend, top], [17 + bend, top + 7], [16, 5]]);
      limb(c, 7, 5, 18, 3, GOLD, 3);
      break; }
    case 'axe':
      limb(c, 9, 16, 14, -14, WOOD, 3.8);
      poly(c, [[13, -16], [24, -13], [24, -2], [14, -4]], METAL, 2);
      break;
    case 'bow': {
      c.strokeStyle = INK2; c.lineWidth = 5.6;
      c.beginPath(); c.arc(1, -2, 17, -1.08, 1.08); c.stroke();
      c.strokeStyle = WOOD; c.lineWidth = 3.4;
      c.beginPath(); c.arc(1, -2, 17, -1.08, 1.08); c.stroke();
      const tx = 1 + 17 * Math.cos(1.08), ty = 17 * Math.sin(1.08);
      c.strokeStyle = '#ffffff'; c.lineWidth = 1.6;
      c.beginPath(); c.moveTo(tx, -2 - ty); c.lineTo(tx, -2 + ty); c.stroke();
      limb(c, -2, -2, 20, -2, METAL, 2.6); // nocked arrow
      blade([[25, -2], [19, -5.5], [19, 1.5]]);
      break; }
    case 'crossbow':
      limb(c, 4, 8, 19, -6, WOOD, 4.2);
      limb(c, 12, -13, 20, 3, WOOD, 3.6);
      c.strokeStyle = '#ffffff'; c.lineWidth = 1.6;
      c.beginPath(); c.moveTo(12, -13); c.lineTo(15, -4); c.lineTo(20, 3); c.stroke();
      limb(c, 10, 2, 22, -9, METAL, 2.2);
      blade([[25, -11], [20, -12], [21, -7]]);
      break;
    case 'staffWave': case 'staffFlame': case 'staffFrost': case 'staff':
      limb(c, 9, 16, 14, -10, WOOD, 3.6);
      if (weapon === 'staffFlame') {
        poly(c, [[14, -24], [20, -14], [17, -8], [11, -8], [8, -14]], '#ff8c3b', 2);
        poly(c, [[14, -18], [17, -12], [11, -12]], '#ffd166', 1.4);
      } else if (weapon === 'staffFrost') {
        poly(c, [[14, -24], [19, -15], [14, -8], [9, -15]], '#bfeaff', 2);
        limb(c, 10, -16, 18, -16, '#ffffff', 1.8);
      } else {
        circ(c, 14, -15, 6.5, weapon === 'staffWave' ? '#37d5e8' : accent, 2);
        c.strokeStyle = '#ffffff'; c.lineWidth = 2;
        c.beginPath(); c.arc(14, -15, 3.6, 3.4, 6.2); c.stroke();
      }
      break;
    case 'lantern':
      limb(c, 8, 15, 13, -8, WOOD, 3.4);
      limb(c, 13, -8, 18, -8, WOOD, 2.6);
      poly(c, [[13, -8], [23, -8], [21, 4], [15, 4]], '#ffd166', 2);
      circ(c, 18, -2, 3, '#fff3c4', 1.2);
      break;
    case 'mace':
      limb(c, 9, 14, 14, -8, WOOD, 3.8);
      circ(c, 15, -13, 6, METAL, 2);
      poly(c, [[15, -22], [17.5, -16], [12.5, -16]], GOLD, 1.6);
      c.fillStyle = '#e5484d'; // healer cross on the head
      c.fillRect(13.8, -16.5, 2.4, 7); c.fillRect(11.5, -14.2, 7, 2.4);
      break;
    case 'shield':
      poly(c, [[6, -14], [21, -14], [21, 2], [13.5, 13], [6, 2]], METAL, 2.4);
      poly(c, [[9, -11], [18, -11], [18, 1], [13.5, 8], [9, 1]], accent, 1.6);
      circ(c, 13.5, -4, 2.6, GOLD, 1.4);
      break;
    case 'hook':
      limb(c, 9, 15, 14, -8, WOOD, 3.4);
      c.strokeStyle = INK2; c.lineWidth = 5.4;
      c.beginPath(); c.arc(16, -12, 6, 2.6, 6.6); c.stroke();
      c.strokeStyle = METAL; c.lineWidth = 3;
      c.beginPath(); c.arc(16, -12, 6, 2.6, 6.6); c.stroke();
      break;
    case 'hammer':
      limb(c, 8, 16, 14, -10, WOOD, 4);
      poly(c, [[7, -18], [22, -18], [22, -8], [7, -8]], METAL, 2.2);
      poly(c, [[7, -18], [11, -18], [11, -8], [7, -8]], GOLD, 1.4);
      break;
    case 'banner':
      limb(c, 10, 17, 13, -19, WOOD, 3.6);
      poly(c, [[13, -19], [27, -15], [13, -8]], accent, 2);
      poly(c, [[13, -19], [20, -16.5], [13, -13]], GOLD, 1.4);
      circ(c, 13, -20, 2.6, GOLD, 1.4);
      break;
    case 'lanceShield':
      poly(c, [[-21, -10], [-8, -10], [-8, 3], [-14.5, 11], [-21, 3]], METAL, 2.2);
      poly(c, [[-18, -7], [-11, -7], [-11, 2], [-14.5, 7], [-18, 2]], accent, 1.5);
      limb(c, 6, 16, 17, -14, WOOD, 4.4);
      blade([[17, -25], [12.5, -13], [21.5, -13]]);
      break;
    case 'vial':
      limb(c, 9, 14, 13, 2, WOOD, 3.6);
      circ(c, 15, -8, 8, '#7ee83b', 2.2);
      poly(c, [[12, -14], [18, -14], [17, -19], [13, -19]], METAL, 1.8);
      c.fillStyle = 'rgba(255,255,255,0.85)';
      c.beginPath(); c.arc(12, -11, 2.2, 0, 7); c.arc(17, -5, 1.6, 0, 7); c.fill();
      break;
    case 'gun':
      limb(c, 2, 10, 20, -8, WOOD, 4.6);
      limb(c, 12, -1, 23, -12, METAL, 3.2);
      poly(c, [[0, 6], [8, 2], [6, 13], [-1, 14]], WOOD, 1.8);
      circ(c, 24, -13, 2.4, GOLD, 1.2);
      break;
    case 'scythe':
      limb(c, 8, 17, 14, -14, WOOD, 3.8);
      c.strokeStyle = INK2; c.lineWidth = 6;
      c.beginPath(); c.arc(8, -14, 13, -0.5, 1.5); c.stroke();
      c.strokeStyle = METAL; c.lineWidth = 3.6;
      c.beginPath(); c.arc(8, -14, 13, -0.5, 1.5); c.stroke();
      break;
    case 'fist':
      limb(c, 6, 12, 12, 2, SKIN, 5);
      circ(c, 15, -4, 7.5, SKIN, 2.2);
      c.strokeStyle = INK2; c.lineWidth = 1.8;
      for (const ox of [-4, 0, 4]) { c.beginPath(); c.moveTo(15 + ox, -10); c.lineTo(15 + ox, -4); c.stroke(); }
      limb(c, 8, 8, 14, 3, GOLD, 3.4); // wrapped wrist
      break;
    case 'claw':
      for (let i = -1; i <= 1; i++) blade([[13 + i * 5, -4], [16 + i * 6, -17], [18 + i * 5, -3]]);
      break;
    default: break;
  }
}
function classHash(cls) {
  let h = 0; const id = String(cls.id || cls.name || '');
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) >>> 0;
  return h;
}
function drawFigure(c, cls, accent) {
  // Cloak figure (foot / rider torso / generic). Headgear + sash vary by a
  // hash of the class id, so dozens of classes sharing a body+weapon still
  // read as distinct silhouettes with zero per-class art.
  const v = classHash(cls) % 4;
  poly(c, [[-10, 17], [-7, -4], [7, -4], [10, 17]], shade(cls.color, 0.78));
  poly(c, [[-7, -4], [7, -4], [5, 6], [-5, 6]], shade(cls.color, 1.12), 1.6); // chest plate
  limb(c, v % 2 ? -7 : 7, -3, v % 2 ? 6 : -6, 9, v < 2 ? GOLD : '#ffffff', 3.2); // sash
  limb(c, -8, 12, 8, 12, GOLD, 3); // belt
  circ(c, 0, -11, 7, SKIN);
  if (v === 0) { // hood
    c.beginPath(); c.arc(0, -12, 7.4, Math.PI * 0.95, Math.PI * 2.05);
    c.closePath(); c.fillStyle = shade(cls.color, 0.62); c.fill();
    c.strokeStyle = INK2; c.lineWidth = 2; c.stroke();
  } else if (v === 1) { // helmet + plume
    c.beginPath(); c.arc(0, -12, 7.4, Math.PI, Math.PI * 2);
    c.closePath(); c.fillStyle = METAL; c.fill();
    c.strokeStyle = INK2; c.lineWidth = 2; c.stroke();
    poly(c, [[-2, -19], [7, -23], [4, -17], [-1, -16]], shade(cls.color, 0.9), 1.6);
  } else if (v === 2) { // wide-brim hat
    poly(c, [[-5, -15], [5, -15], [3, -21], [-3, -21]], shade(cls.color, 0.62), 1.8);
    c.beginPath(); c.ellipse(0, -14.5, 10.5, 3, 0, 0, 7);
    c.fillStyle = shade(cls.color, 0.72); c.fill();
    c.strokeStyle = INK2; c.lineWidth = 1.8; c.stroke();
  } else { // bandana + topknot
    c.beginPath(); c.arc(0, -12.5, 7.2, Math.PI * 1.02, Math.PI * 1.98);
    c.closePath(); c.fillStyle = RED; c.fill();
    c.strokeStyle = INK2; c.lineWidth = 1.8; c.stroke();
    circ(c, 0, -20, 3, INK2, 1.4);
    poly(c, [[6, -15], [12, -11], [6, -9]], RED, 1.4);
  }
  c.fillStyle = INK2; c.beginPath(); c.arc(-2.4, -10.5, 1.15, 0, 7); c.arc(2.4, -10.5, 1.15, 0, 7); c.fill();
}
function drawHorse(c, cls, coat, mane) {
  limb(c, -11, 8, -13, 18, coat, 4.4); limb(c, 8, 8, 11, 18, coat, 4.4);
  limb(c, -6, 9, -4, 18, shade(coat, 0.8), 4); limb(c, 13, 8, 15, 17, shade(coat, 0.8), 4);
  c.beginPath(); c.ellipse(0, 3, 16, 8.5, 0, 0, 7); // barrel
  c.fillStyle = coat; c.fill(); c.strokeStyle = INK2; c.lineWidth = 2.2; c.stroke();
  poly(c, [[10, -2], [19, -13], [24, -11], [20, -4], [14, 4]], coat); // neck + head
  poly(c, [[16, -12], [14, -18], [19, -14]], mane, 1.6); // ear / mane tuft
  poly(c, [[-15, -2], [-21, 8], [-14, 9]], mane, 1.8); // tail
  poly(c, [[-7, -4], [6, -4], [7, 4], [-6, 4]], cls.color, 1.8); // saddle blanket
  c.fillStyle = INK2; c.beginPath(); c.arc(20, -9, 1.4, 0, 7); c.fill();
}
function drawWings(c, fill, big = 1) {
  for (const s of [-1, 1]) {
    poly(c, [[s * 4, -6], [s * 24 * big, -20 * big], [s * 27 * big, -8], [s * 18 * big, -9],
      [s * 22 * big, 0], [s * 10, -1], [s * 5, 3]], fill, 2);
  }
}
function drawBody(c, cls, kind) {
  const accent = shade(cls.color, 0.85);
  switch (kind.body) {
    case 'cav':
      drawHorse(c, cls, '#8a6844', '#4a3421');
      c.save(); c.translate(-1, -13); c.scale(0.82, 0.82); drawFigure(c, cls, accent); c.restore();
      break;
    case 'pegasus':
      drawWings(c, '#ffffff', 1.05);
      drawHorse(c, cls, '#f4f1fa', '#b9a8e8');
      c.save(); c.translate(-1, -13); c.scale(0.82, 0.82); drawFigure(c, cls, accent); c.restore();
      break;
    case 'wyvern':
      drawWings(c, shade(cls.color, 0.7), 1.12);
      poly(c, [[-4, 16], [-14, 20], [-8, 8]], shade(cls.color, 0.75), 1.8); // tail
      c.beginPath(); c.ellipse(0, 4, 13, 9, 0, 0, 7);
      c.fillStyle = cls.color; c.fill(); c.strokeStyle = INK2; c.lineWidth = 2.2; c.stroke();
      poly(c, [[8, -2], [18, -12], [24, -8], [15, 2]], cls.color); // dragon head
      poly(c, [[14, -11], [12, -18], [18, -13]], GOLD, 1.6); // horn
      poly(c, [[19, -5], [22, -5], [20.5, -1]], '#ffffff', 1.2); // fang
      c.fillStyle = '#ffd166'; c.beginPath(); c.arc(17, -8, 1.8, 0, 7); c.fill();
      c.save(); c.translate(-3, -11); c.scale(0.78, 0.78); drawFigure(c, cls, accent); c.restore();
      break;
    case 'gull':
      drawWings(c, '#ffffff', 1.1);
      c.beginPath(); c.ellipse(0, 5, 12, 8, -0.25, 0, 7);
      c.fillStyle = '#ffffff'; c.fill(); c.strokeStyle = INK2; c.lineWidth = 2.2; c.stroke();
      circ(c, 11, -3, 5.5, '#ffffff');
      poly(c, [[15, -5], [24, -2], [15, 1]], '#f2a03b', 1.8); // beak
      c.fillStyle = INK2; c.beginPath(); c.arc(12, -4, 1.4, 0, 7); c.fill();
      c.save(); c.translate(-3, -10); c.scale(0.72, 0.72); drawFigure(c, cls, accent); c.restore();
      break;
    case 'fly':
      drawWings(c, shade(cls.color, 1.35), 1.05);
      drawFigure(c, cls, accent);
      break;
    case 'spirit':
      poly(c, [[0, -20], [10, -8], [12, 6], [6, 2], [3, 14], [-2, 4], [-7, 13], [-11, 4], [-10, -9]],
        shade(cls.color, 1.25), 2.2);
      c.fillStyle = INK2;
      c.beginPath(); c.arc(-3.6, -8, 1.9, 0, 7); c.arc(3.6, -8, 1.9, 0, 7); c.fill();
      c.beginPath(); c.ellipse(0, -1, 2.4, 3.2, 0, 0, 7); c.fill();
      c.strokeStyle = 'rgba(255,255,255,0.9)'; c.lineWidth = 2.4;
      c.beginPath(); c.arc(0, -6, 8, 3.6, 5.6); c.stroke();
      break;
    case 'diver':
      poly(c, [[-9, 18], [-6, -3], [6, -3], [9, 18]], '#14586e');
      poly(c, [[-6, -3], [6, -3], [4, 7], [-4, 7]], cls.color, 1.6);
      circ(c, 0, -11, 7, SKIN);
      poly(c, [[-7, -14], [7, -14], [7, -8], [-7, -8]], '#12303f', 1.8); // mask
      c.fillStyle = '#9adbe8'; c.fillRect(-5.5, -13, 11, 3.4);
      limb(c, 6, -13, 10, -21, '#e5484d', 3); // snorkel
      poly(c, [[-12, 18], [-4, 18], [-8, 23]], '#f2c14e', 1.6); // fins
      poly(c, [[4, 18], [12, 18], [8, 23]], '#f2c14e', 1.6);
      break;
    case 'siren':
      poly(c, [[-5, 4], [5, 4], [3, 13], [11, 20], [0, 18], [-8, 21], [-3, 12]], '#2fa8a0'); // tail + fin
      poly(c, [[-7, 6], [-6, -5], [6, -5], [7, 6]], shade(cls.color, 0.9));
      circ(c, 0, -12, 6.6, SKIN);
      poly(c, [[-7, -13], [-4, -20], [4, -20], [7, -13], [8, -2], [4, -6], [-4, -6], [-8, -2]],
        shade(cls.color, 0.7), 1.8); // hair
      c.fillStyle = INK2; c.beginPath(); c.arc(-2.2, -11.5, 1.1, 0, 7); c.arc(2.2, -11.5, 1.1, 0, 7); c.fill();
      break;
    case 'turtle':
      poly(c, [[-15, 12], [-17, 19], [-8, 18]], shade(cls.color, 0.8), 1.8); // flippers
      poly(c, [[15, 12], [17, 19], [8, 18]], shade(cls.color, 0.8), 1.8);
      c.beginPath(); c.arc(0, 12, 16, Math.PI, 0); c.closePath(); // shell dome
      c.fillStyle = shade(cls.color, 0.85); c.fill(); c.strokeStyle = INK2; c.lineWidth = 2.4; c.stroke();
      c.strokeStyle = 'rgba(16,42,58,0.65)'; c.lineWidth = 2;
      c.beginPath(); c.arc(0, 12, 10, Math.PI, 0); c.stroke();
      c.beginPath(); c.moveTo(-16, 12); c.lineTo(16, 12); c.stroke();
      poly(c, [[-5, -3], [5, -3], [7, 5], [0, 9], [-7, 5]], shade(cls.color, 1.2), 1.8); // shell plate
      circ(c, 15, 8, 5, shade(cls.color, 1.25)); // head
      c.fillStyle = INK2; c.beginPath(); c.arc(16.5, 7, 1.2, 0, 7); c.fill();
      poly(c, [[-4, -6], [0, -13], [4, -6]], GOLD, 1.6); // war spike
      break;
    case 'ballista': case 'catapult': case 'siege': {
      limb(c, -13, 12, 0, -6, WOOD, 4.6); limb(c, 13, 12, 0, -6, WOOD, 4.6);
      limb(c, -15, 12, 15, 12, WOOD, 4.6);
      for (const wx of [-12, 12]) { circ(c, wx, 16, 6, '#5a3d24', 2.2); circ(c, wx, 16, 2, GOLD, 1.2); }
      if (kind.body === 'catapult') {
        limb(c, 0, 8, 13, -16, WOOD, 5); // throwing arm
        circ(c, 16, -18, 6.5, '#8d99ae', 2.2); // rock
        circ(c, -9, 6, 4.5, '#6a7a8a', 1.8);
      } else {
        limb(c, -3, 2, 17, -14, WOOD, 5); // stock
        limb(c, 6, -20, 20, -2, WOOD, 4); // bow arms
        c.strokeStyle = '#ffffff'; c.lineWidth = 1.8;
        c.beginPath(); c.moveTo(6, -20); c.lineTo(11, -9); c.lineTo(20, -2); c.stroke();
        limb(c, 2, -3, 20, -16, METAL, 2.6); // bolt
        poly(c, [[24, -19], [18, -19], [19, -13]], METAL, 1.6);
      }
      break; }
    case 'ship':
      poly(c, [[-19, 6], [19, 6], [13, 17], [-13, 17]], WOOD);
      poly(c, [[-19, 6], [19, 6], [17, 10], [-17, 10]], shade(cls.color, 0.85), 1.6);
      limb(c, 0, 7, 0, -19, WOOD, 3.6);
      poly(c, [[1, -19], [15, -6], [1, -6]], '#ffffff', 2);
      poly(c, [[-1, -16], [-12, -6], [-1, -6]], shade(cls.color, 1.15), 2);
      poly(c, [[0, -19], [9, -22], [0, -25]], GOLD, 1.6);
      c.strokeStyle = 'rgba(255,255,255,0.85)'; c.lineWidth = 2.4;
      c.beginPath(); c.arc(0, 15, 15, 0.3, Math.PI - 0.3); c.stroke();
      break;
    case 'tower':
      poly(c, [[-13, 18], [-11, -8], [11, -8], [13, 18]], shade(cls.color, 0.9));
      for (const ox of [-11, -3.5, 4]) poly(c, [[ox, -8], [ox + 6, -8], [ox + 6, -15], [ox, -15]], shade(cls.color, 0.75), 1.8);
      poly(c, [[-4, 18], [-4, 6], [0, 2], [4, 6], [4, 18]], INK2, 1.6);
      circ(c, 0, -2, 3, GOLD, 1.4);
      limb(c, 0, -15, 0, -24, WOOD, 2.8);
      poly(c, [[0, -24], [11, -21], [0, -18]], RED, 1.6);
      break;
    case 'ram':
      limb(c, -14, 12, -6, -8, WOOD, 4.4); limb(c, 14, 12, 6, -8, WOOD, 4.4);
      limb(c, -16, -8, 16, -8, WOOD, 4.4);
      limb(c, -17, 3, 17, 3, shade(cls.color, 0.85), 7); // the log
      poly(c, [[17, -2], [24, 3], [17, 8]], METAL, 1.8); // iron head
      for (const wx of [-11, 11]) { circ(c, wx, 16, 6, '#5a3d24', 2.2); circ(c, wx, 16, 2, GOLD, 1.2); }
      break;
    case 'swim':
      poly(c, [[-4, 14], [-13, 21], [-2, 20]], shade(cls.color, 0.8), 1.8); // fin
      poly(c, [[5, 14], [13, 21], [3, 20]], shade(cls.color, 0.8), 1.8);
      drawFigure(c, cls, accent);
      c.strokeStyle = 'rgba(255,255,255,0.85)'; c.lineWidth = 2.4;
      c.beginPath(); c.arc(0, 15, 13, 0.25, Math.PI - 0.25); c.stroke(); // waterline
      break;
    default:
      drawFigure(c, cls, accent);
  }
}
// Draw one unit sprite centred at (cx, cy). s=1 => 46px disc (board);
// smaller s for the turn-order strip and roster. opts: {side, acted,
// alpha, glyph (corner label), boss, escort handled by caller on board}.
export function drawUnitSprite(c, cls, cx, cy, s = 1, opts = {}) {
  const kind = spriteKind(cls);
  c.save();
  c.translate(cx, cy); c.scale(s, s);
  if (opts.alpha != null) c.globalAlpha = opts.alpha;
  const team = opts.side === 'enemy' ? '#d12f3b' : '#1d6fd1';
  circ(c, 0, 0, 23, team, 2.4); // team ring disc
  const grad = c.createRadialGradient(-7, -10, 3, 0, 0, 21);
  grad.addColorStop(0, shade(cls.color, 1.45)); grad.addColorStop(0.55, cls.color);
  grad.addColorStop(1, shade(cls.color, 0.78));
  c.beginPath(); c.arc(0, 0, 18.6, 0, 7); c.fillStyle = grad; c.fill();
  c.strokeStyle = 'rgba(255,255,255,0.85)'; c.lineWidth = 1.6; c.stroke();
  c.save(); c.translate(0, 1); c.scale(1.09, 1.09);
  drawBody(c, cls, kind);
  drawWeapon(c, kind.weapon, shade(cls.color, 0.8));
  c.restore();
  if (opts.acted) { c.beginPath(); c.arc(0, 0, 23, 0, 7); c.fillStyle = 'rgba(18,30,42,0.52)'; c.fill(); }
  if (opts.glyph && cls.glyph) {
    c.beginPath(); c.arc(18, 12.5, 7.5, 0, 7);
    c.fillStyle = 'rgba(8,30,46,0.92)'; c.fill();
    c.strokeStyle = 'rgba(255,255,255,0.9)'; c.lineWidth = 1.4; c.stroke();
    text(c, cls.glyph, 18, 13, 10, '#fff', 'center', '900');
  }
  c.restore();
}

// ---------------- battle animation (FX) ----------------
// Cosmetic only: game logic resolves instantly, FX replay what happened.
// main.js snapshots the battle before an action and calls fxDiff after;
// the diff (HP loss/gain, deaths, position changes, newly flooded tiles)
// drives lunges, projectiles, flash/shake, damage & heal popups, death
// fades and flood splashes — so counters, splash, thorns, lifedrain,
// poison, commander powers and the tide all animate with no engine hooks.
// Shot mode and reduced-motion settle everything instantly.
export function createFx() {
  return { popups: [], particles: [], projectiles: [], ghosts: [],
    lunges: new Map(), flashes: new Map(), slides: new Map() };
}
function ensureFx(app) { if (!app.fx) app.fx = createFx(); return app.fx; }
export function fxSnapshot(b) {
  if (!b) return null;
  const units = new Map();
  for (const u of b.units) units.set(u.uid, { hp: u.hp, x: u.x, y: u.y, cls: u.cls, side: u.side, boss: u.boss });
  return { units, flooded: new Set(b.flooded || []) };
}
const tilePx = (x, y) => ({ x: BOARD.x + x * BOARD.tile + BOARD.tile / 2, y: BOARD.y + y * BOARD.tile + BOARD.tile / 2 });
function burst(fx, x, y, colors, n, speed, now, opts = {}) {
  for (let i = 0; i < n && fx.particles.length < 260; i++) {
    const a = Math.random() * Math.PI * 2, v = speed * (0.35 + Math.random() * 0.85);
    fx.particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - (opts.up || 0),
      g: opts.g ?? 0.00045, start: now + (opts.delay || 0), dur: 420 + Math.random() * 380,
      color: colors[i % colors.length], r: 2 + Math.random() * 3 });
  }
}
export function fxDiff(app, before, opts = {}) {
  const b = app.battle;
  if (!b || !before || app.shotMode) return;
  const fx = ensureFx(app);
  const now = performance.now();
  const reduced = !!app.reducedMotion;
  const att = opts.attacker || null, tgt = opts.target || null;
  const attMoved = att && before.units.get(att.uid) &&
    (before.units.get(att.uid).x !== att.x || before.units.get(att.uid).y !== att.y);
  const hitDelay = reduced ? 0 : attMoved ? 200 : 90; // let the slide land first
  // attacker lunge (melee) or projectile (ranged)
  if (att && tgt && att.hp > 0 && !reduced) {
    const dist = Math.abs(att.x - tgt.x) + Math.abs(att.y - tgt.y);
    const a = tilePx(att.x, att.y), d = tilePx(tgt.x, tgt.y);
    if (dist > 1 || (att.cls.rMin || 1) > 1) {
      const w = spriteKind(att.cls).weapon;
      const kind = w === 'staffFlame' ? 'flame' : w === 'staffFrost' ? 'frost'
        : w.startsWith('staff') ? 'wave' : att.cls.moveType === 'siege' ? 'rock'
        : w === 'crossbow' ? 'bolt' : 'arrow';
      fx.projectiles.push({ x1: a.x, y1: a.y - 14, x2: d.x, y2: d.y - 8, kind,
        start: now + hitDelay, dur: 240 + dist * 45 });
      fx.lunges.set(att.uid, { dx: Math.sign(d.x - a.x) * -5, dy: Math.sign(d.y - a.y) * -5,
        start: now + hitDelay, dur: 260 }); // recoil
    } else {
      const len = Math.hypot(d.x - a.x, d.y - a.y) || 1;
      fx.lunges.set(att.uid, { dx: (d.x - a.x) / len * 17, dy: (d.y - a.y) / len * 17,
        start: now + hitDelay, dur: 340 });
    }
  } else if (att && tgt && att.hp > 0 && reduced) {
    fx.flashes.set(tgt.uid, { start: now, dur: 200 });
  }
  // per-unit diffs: popups, flash, slide, death ghost
  for (const u of b.units) {
    const prev = before.units.get(u.uid);
    const p = tilePx(u.x, u.y);
    if (!prev) { // summoned / spawned
      if (!reduced) burst(fx, p.x, p.y, ['#9adbe8', '#ffffff', GOLD], 16, 0.09, now, { up: 0.05 });
      continue;
    }
    const dhp = u.hp - prev.hp;
    if (dhp < 0) {
      const isCrit = opts.crit && tgt === u;
      fx.popups.push({ x: p.x, y: p.y - 34, text: (isCrit ? 'CRIT ' : '') + dhp,
        color: isCrit ? '#ffd166' : u.side === 'player' ? '#ff8a7a' : '#ffffff',
        size: isCrit ? 27 : 21, start: now + hitDelay, dur: reduced ? 650 : 950 });
      if (!reduced) {
        fx.flashes.set(u.uid, { start: now + hitDelay, dur: 340 });
        burst(fx, p.x, p.y - 6, ['#ffffff', '#ffd166', '#e5484d'], isCrit ? 18 : 10, 0.11, now, { delay: hitDelay });
      }
    } else if (dhp > 0) {
      fx.popups.push({ x: p.x, y: p.y - 34, text: '+' + dhp, color: '#6fe87a',
        size: 20, start: now + hitDelay, dur: reduced ? 650 : 950 });
      if (!reduced) burst(fx, p.x, p.y - 8, ['#6fe87a', '#d8ffd8', GOLD], 10, 0.06, now, { up: 0.09, delay: hitDelay });
    }
    if (prev.hp > 0 && u.hp <= 0) {
      fx.ghosts.push({ cls: prev.cls, side: prev.side, boss: prev.boss, x: u.x, y: u.y,
        start: now + hitDelay, dur: reduced ? 1 : 780 });
      if (!reduced) burst(fx, p.x, p.y, ['#cfe8f5', '#ffffff', shade(prev.cls.color, 1.2)], 20, 0.1, now, { delay: hitDelay });
    } else if (!reduced && u.hp > 0 && (prev.x !== u.x || prev.y !== u.y)) {
      fx.slides.set(u.uid, { fromX: prev.x, fromY: prev.y, start: now, dur: 280 });
    }
  }
  // newly flooded tiles: splash particles
  if (!reduced && b.flooded) {
    let splashes = 0;
    for (const k of b.flooded) {
      if (before.flooded.has(k) || splashes >= 18) continue;
      const [x, y] = k.split(',').map(Number);
      const p = tilePx(x, y);
      burst(fx, p.x, p.y + 14, ['#bfeaff', '#37d5e8', '#ffffff'], 7, 0.07, now, { up: 0.13, g: 0.0006 });
      splashes++;
    }
  }
  if (fx.popups.length > 40) fx.popups.splice(0, fx.popups.length - 40);
}
// Display offset for a unit this frame (slide + lunge + shake) and flash.
function fxUnitState(app, u, t) {
  const fx = app.fx;
  if (!fx || app.shotMode) return { dx: 0, dy: 0, flash: 0 };
  let dx = 0, dy = 0, flash = 0;
  const slide = fx.slides.get(u.uid);
  if (slide) {
    const p = (t - slide.start) / slide.dur;
    if (p >= 1) fx.slides.delete(u.uid);
    else if (p > 0) {
      const e = 1 - Math.pow(1 - p, 3);
      dx += (slide.fromX - u.x) * BOARD.tile * (1 - e);
      dy += (slide.fromY - u.y) * BOARD.tile * (1 - e);
    }
  }
  const lunge = fx.lunges.get(u.uid);
  if (lunge) {
    const p = (t - lunge.start) / lunge.dur;
    if (p >= 1) fx.lunges.delete(u.uid);
    else if (p > 0) { const s = Math.sin(p * Math.PI); dx += lunge.dx * s; dy += lunge.dy * s; }
  }
  const fl = fx.flashes.get(u.uid);
  if (fl) {
    const p = (t - fl.start) / fl.dur;
    if (p >= 1) fx.flashes.delete(u.uid);
    else if (p > 0) { flash = 1 - p; dx += Math.sin(t / 16 + u.uid) * 3.2 * (1 - p); }
  }
  return { dx, dy, flash };
}
function drawFx(app, t) {
  const fx = app.fx, c = app.ctx;
  if (!fx || (app.shotMode && !app.posedFx)) return;
  // (death ghosts are drawn in renderBattle, under the living units)
  // projectiles
  fx.projectiles = fx.projectiles.filter(pr => t - pr.start < pr.dur);
  for (const pr of fx.projectiles) {
    const p = (t - pr.start) / pr.dur;
    if (p < 0) continue;
    const x = pr.x1 + (pr.x2 - pr.x1) * p;
    const y = pr.y1 + (pr.y2 - pr.y1) * p - Math.sin(p * Math.PI) * 26;
    const ang = Math.atan2(pr.y2 - pr.y1, pr.x2 - pr.x1);
    c.save(); c.translate(x, y);
    if (pr.kind === 'arrow' || pr.kind === 'bolt') {
      c.rotate(ang);
      c.strokeStyle = INK2; c.lineWidth = 4.6; c.lineCap = 'round';
      c.beginPath(); c.moveTo(-11, 0); c.lineTo(9, 0); c.stroke();
      c.strokeStyle = '#ffffff'; c.lineWidth = 2.4;
      c.beginPath(); c.moveTo(-11, 0); c.lineTo(9, 0); c.stroke();
      poly(c, [[14, 0], [7, -4], [7, 4]], METAL, 1.4);
      poly(c, [[-11, 0], [-16, -5], [-14, 0], [-16, 5]], RED, 1.2);
    } else {
      const colors = { flame: ['#ff8c3b', '#ffd166'], frost: ['#bfeaff', '#ffffff'],
        wave: ['#37d5e8', '#bfeaff'], rock: ['#8d99ae', '#5f7086'] }[pr.kind] || ['#ffffff', GOLD];
      const grad = c.createRadialGradient(0, 0, 1, 0, 0, 11);
      grad.addColorStop(0, colors[1]); grad.addColorStop(1, colors[0]);
      c.beginPath(); c.arc(0, 0, pr.kind === 'rock' ? 8 : 10, 0, 7);
      c.fillStyle = grad; c.fill();
      c.strokeStyle = INK2; c.lineWidth = 1.8; c.stroke();
    }
    c.restore();
  }
  // particles
  fx.particles = fx.particles.filter(pt => t - pt.start < pt.dur);
  for (const pt of fx.particles) {
    const age = t - pt.start;
    if (age < 0) continue;
    const x = pt.x + pt.vx * age, y = pt.y + pt.vy * age + 0.5 * pt.g * age * age;
    c.globalAlpha = Math.max(0, 1 - age / pt.dur);
    c.fillStyle = pt.color;
    c.beginPath(); c.arc(x, y, pt.r, 0, 7); c.fill();
  }
  c.globalAlpha = 1;
  // damage / heal popups on top
  fx.popups = fx.popups.filter(pp => t - pp.start < pp.dur);
  for (const pp of fx.popups) {
    const age = t - pp.start;
    if (age < 0) continue;
    const p = pp.posed ? 0.25 : age / pp.dur;
    const rise = pp.posed ? 8 : app.reducedMotion ? 0 : p * 30;
    const pop = pp.posed ? 1.15 : age < 130 ? 0.7 + 0.3 * (age / 130) : 1;
    c.globalAlpha = pp.posed ? 1 : p > 0.72 ? Math.max(0, (1 - p) / 0.28) : 1;
    if (pp.posed) { // static impact starburst behind the number
      c.strokeStyle = GOLD; c.lineWidth = 3.5; c.lineCap = 'round';
      for (let i = 0; i < 8; i++) {
        const a = i * Math.PI / 4 + 0.4;
        c.beginPath();
        c.moveTo(pp.x + Math.cos(a) * 17, pp.y - rise + Math.sin(a) * 13);
        c.lineTo(pp.x + Math.cos(a) * 27, pp.y - rise + Math.sin(a) * 21);
        c.stroke();
      }
    }
    c.font = `900 ${Math.round(pp.size * pop)}px "Segoe UI", system-ui, sans-serif`;
    c.textAlign = 'center'; c.textBaseline = 'middle';
    c.lineWidth = 4.5; c.strokeStyle = 'rgba(6,26,40,0.92)';
    c.strokeText(pp.text, pp.x, pp.y - rise);
    c.fillStyle = pp.color;
    c.fillText(pp.text, pp.x, pp.y - rise);
  }
  c.globalAlpha = 1;
}

// Content-depth readout, derived from the data tables so it always matches
// the shipped game (maps/classes/abilities/commanders/trials/achievements,
// plus items/relics if that table exists under any of its likely names).
export function depthCounts() {
  const items = ITEMDATA.ITEMS || ITEMDATA.RELICS || DATA.ITEMS || DATA.RELICS || [];
  return [
    [`${ALL_MAPS.length}`, 'MAPS'], [`${CLASSES.length}`, 'CLASSES'],
    [`${ABILITIES.length}`, 'ABILITIES'], [`${COMMANDERS.length}`, 'COMMANDERS'],
    [`${TRIALS.length}`, 'PUZZLES'],
    ...(Array.isArray(items) && items.length ? [[`${items.length}`, 'RELICS']] : []),
    [`${ACHIEVEMENTS.length}`, 'ACHIEVEMENTS'],
  ];
}
export function depthLine() {
  return depthCounts().map(([n, label]) => `${n} ${label}`).join(' · ');
}
// HUD footer strip: big gold numbers, small labels — reads as game UI and
// as depth at thumbnail size.
function drawDepthStrip(c, x, y, w) {
  const counts = depthCounts();
  c.fillStyle = 'rgba(6,26,40,0.94)'; rr(c, x, y, w, 34, 9); c.fill();
  c.strokeStyle = '#2a6a8f'; c.lineWidth = 1.6; c.stroke();
  const cell = w / counts.length;
  counts.forEach(([n, label], i) => {
    const cx = x + cell * i + cell / 2;
    if (i) { c.fillStyle = 'rgba(120,190,225,0.35)'; c.fillRect(x + cell * i, y + 7, 1.5, 20); }
    c.font = '900 19px "Segoe UI", system-ui, sans-serif';
    const nw = c.measureText(n).width;
    c.font = '800 10.5px "Segoe UI", system-ui, sans-serif';
    const lw = c.measureText(label).width;
    text(c, n, cx - (nw + lw + 5) / 2 + nw / 2, y + 18, 19, GOLD, 'center', '900');
    text(c, label, cx + (nw + lw + 5) / 2 - lw / 2, y + 19, 10.5, '#9fd8ee', 'center', '800');
  });
}

// ---------------- battle ----------------
function drawTerrain(c, b, t) {
  const { x: bx, y: by, tile } = BOARD;
  for (let y = 0; y < b.h; y++) for (let x = 0; x < b.w; x++) {
    const px = bx + x * tile, py = by + y * tile;
    // Generic over any terrain definition: colour/elev/water/heal/rangeBonus
    // drive the look, so new terrain types render sensibly even before they
    // get a bespoke texture below. Guarded against unknown ids.
    const terr = terrainAt(b, x, y) || { name: 'Unknown', elev: 0, def: 0, color: '#7a8a99' };
    const id = b.tiles[y][x];
    const isBoardwalk = id === 'boardwalk' || terr.ch === 'B' || /boardwalk/i.test(terr.name || '');
    const isKelp = id === 'kelp' || terr.ch === 'K' || /kelp/i.test(terr.name || '');
    c.fillStyle = terr.color || '#7a8a99'; c.fillRect(px, py, tile, tile);
    // checker shading for readability
    if ((x + y) % 2) { c.fillStyle = 'rgba(0,0,0,0.055)'; c.fillRect(px, py, tile, tile); }
    c.save(); c.beginPath(); c.rect(px, py, tile, tile); c.clip();
    const cx = px + tile / 2, cy = py + tile / 2;
    if (isBoardwalk) {
      // vertical planks with gaps, side rails and nail heads — distinct
      // from the horizontal bridge/dock decking
      c.fillStyle = 'rgba(90,58,30,0.55)';
      for (let i = 0; i < 4; i++) c.fillRect(px + 3 + i * 15, py + 2, 11, tile - 4);
      c.fillStyle = 'rgba(255,230,190,0.35)';
      for (let i = 0; i < 4; i++) c.fillRect(px + 3 + i * 15, py + 2, 3, tile - 4);
      c.fillStyle = '#6a4526';
      c.fillRect(px, py + 1, tile, 5); c.fillRect(px, py + tile - 6, tile, 5);
      c.fillStyle = '#3d2a16';
      for (let i = 0; i < 4; i++) for (const ny of [10, tile - 12]) {
        c.beginPath(); c.arc(px + 8.5 + i * 15, py + ny, 1.8, 0, 7); c.fill();
      }
    } else if (isKelp) {
      // swaying kelp strands with air bladders over the water base
      c.strokeStyle = 'rgba(255,255,255,0.35)'; c.lineWidth = 2;
      c.beginPath();
      for (let wx = px + 4; wx <= px + tile - 4; wx += 6)
        c.lineTo(wx, py + 12 + Math.sin((wx + t / 30) / 8) * 2);
      c.stroke();
      for (const ox of [-19, -8, 3, 14, 22]) {
        const sway = Math.sin(t / 620 + x * 1.7 + ox) * 3.5;
        c.strokeStyle = '#1e6b3a'; c.lineWidth = 4.5; c.lineCap = 'round';
        c.beginPath(); c.moveTo(cx + ox, py + tile - 3);
        c.quadraticCurveTo(cx + ox - 6 + sway, cy + 6, cx + ox + sway, py + 9); c.stroke();
        c.strokeStyle = '#3f9a52'; c.lineWidth = 2;
        c.beginPath(); c.moveTo(cx + ox, py + tile - 3);
        c.quadraticCurveTo(cx + ox - 6 + sway, cy + 6, cx + ox + sway, py + 9); c.stroke();
        c.fillStyle = '#a8d86a';
        c.beginPath(); c.arc(cx + ox + sway * 0.7, cy - 4, 3.2, 0, 7); c.fill();
        c.beginPath(); c.arc(cx + ox - 3 + sway * 0.4, cy + 12, 2.6, 0, 7); c.fill();
      }
    } else if (id === 'forest') {
      c.fillStyle = '#2e6b34';
      for (const [ox, oy, s] of [[-14, 8, 15], [12, 10, 17], [0, -8, 19]]) {
        c.beginPath(); c.moveTo(cx + ox, cy + oy - s); c.lineTo(cx + ox - s * 0.62, cy + oy + s * 0.7);
        c.lineTo(cx + ox + s * 0.62, cy + oy + s * 0.7); c.closePath(); c.fill();
      }
    } else if (id === 'mountain') {
      c.fillStyle = '#8d99ae';
      c.beginPath(); c.moveTo(cx, py + 6); c.lineTo(px + 6, py + tile - 6); c.lineTo(px + tile - 6, py + tile - 6); c.closePath(); c.fill();
      c.fillStyle = '#ffffff';
      c.beginPath(); c.moveTo(cx, py + 6); c.lineTo(cx - 9, py + 22); c.lineTo(cx + 9, py + 22); c.closePath(); c.fill();
    } else if (id === 'hill') {
      c.strokeStyle = 'rgba(90,110,40,0.75)'; c.lineWidth = 3;
      c.beginPath(); c.arc(cx, cy + 14, 20, Math.PI, 0); c.stroke();
      c.beginPath(); c.arc(cx, cy + 16, 11, Math.PI, 0); c.stroke();
    } else if (terr.water) {
      c.strokeStyle = 'rgba(255,255,255,0.55)'; c.lineWidth = 2.5;
      for (let i = 0; i < 3; i++) {
        const wy = py + 14 + i * 17, off = Math.sin(t / 500 + x + i) * 4;
        c.beginPath();
        for (let wx = px + 5; wx <= px + tile - 5; wx += 6) c.lineTo(wx, wy + Math.sin((wx + off) / 7) * 2.4);
        c.stroke();
      }
      if (id === 'reef') { c.fillStyle = '#e88ca0'; c.beginPath(); c.arc(cx - 10, cy + 8, 6, 0, 7); c.arc(cx + 9, cy - 4, 5, 0, 7); c.fill(); }
    } else if (id === 'bridge' || id === 'dock') {
      c.strokeStyle = 'rgba(90,58,30,0.8)'; c.lineWidth = 3;
      for (let i = 1; i < 4; i++) { c.beginPath(); c.moveTo(px, py + i * 15); c.lineTo(px + tile, py + i * 15); c.stroke(); }
      c.fillStyle = '#7a4f28'; c.fillRect(px, py + 3, tile, 5); c.fillRect(px, py + tile - 8, tile, 5);
    } else if (id === 'levee') {
      c.fillStyle = '#7d766c';
      for (let i = 0; i < 4; i++) c.fillRect(px + 4 + i * 14, py + 18 + (i % 2) * 14, 12, 11);
      c.fillStyle = '#cfc8ba'; c.fillRect(px, py + 12, tile, 5);
    } else if (id === 'fort' || id === 'tower') {
      c.fillStyle = id === 'fort' ? '#5f7086' : '#7c8a9c';
      c.fillRect(cx - 17, cy - 6, 34, 24);
      for (let i = -1; i <= 1; i++) c.fillRect(cx + i * 13 - 5, cy - 16, 10, 12);
      c.fillStyle = '#26313d'; c.fillRect(cx - 5, cy + 4, 10, 14);
    } else if (id === 'hut') {
      c.fillStyle = '#8a5a34'; c.fillRect(cx - 14, cy - 2, 28, 18);
      c.fillStyle = '#b03b4f'; c.beginPath(); c.moveTo(cx - 18, cy - 2); c.lineTo(cx, cy - 18); c.lineTo(cx + 18, cy - 2); c.closePath(); c.fill();
    } else if (id === 'ruins') {
      c.fillStyle = '#8f887a';
      c.fillRect(cx - 16, cy - 12, 7, 26); c.fillRect(cx + 9, cy - 6, 7, 20); c.fillRect(cx - 18, cy - 16, 38, 6);
    } else if (id === 'marsh') {
      c.strokeStyle = '#3f7a44'; c.lineWidth = 2.5;
      for (const ox of [-16, -5, 7, 17]) { c.beginPath(); c.moveTo(cx + ox, cy + 16); c.quadraticCurveTo(cx + ox - 4, cy, cx + ox + 3, cy - 14); c.stroke(); }
    } else if (id === 'road') {
      c.fillStyle = 'rgba(150,120,80,0.5)';
      c.beginPath(); c.arc(cx - 12, cy + 8, 4, 0, 7); c.arc(cx + 10, cy - 9, 5, 0, 7); c.fill();
    } else if (id === 'sand' || id === 'shoal') {
      c.fillStyle = 'rgba(160,120,60,0.45)';
      for (const [ox, oy] of [[-16, -10], [4, -16], [16, 2], [-8, 12], [12, 16]]) {
        c.beginPath(); c.arc(cx + ox, cy + oy, 2.2, 0, 7); c.fill();
      }
      c.strokeStyle = 'rgba(255,255,255,0.5)'; c.lineWidth = 2;
      c.beginPath(); c.arc(cx + 8, cy - 6, 7, 0.4, 2.4); c.stroke();
    } else if (id === 'plain') {
      c.strokeStyle = 'rgba(46,110,52,0.38)'; c.lineWidth = 2.2; c.lineCap = 'round';
      const seed = ((x * 7 + y * 13) % 5) - 2;
      for (const ox of [-15 + seed * 2, 2 - seed, 16 + seed]) {
        c.beginPath(); c.moveTo(cx + ox, cy + 15);
        c.lineTo(cx + ox - 3, cy + 7); c.moveTo(cx + ox + 3, cy + 15); c.lineTo(cx + ox + 6, cy + 8); c.stroke();
      }
    } else {
      // unknown / future terrain: mark its gameplay fields generically
      if (terr.heal) {
        c.fillStyle = 'rgba(255,255,255,0.85)';
        c.fillRect(cx - 2.5, cy - 10, 5, 20); c.fillRect(cx - 10, cy - 2.5, 20, 5);
      } else if (terr.rangeBonus) {
        c.strokeStyle = 'rgba(255,255,255,0.8)'; c.lineWidth = 3;
        for (let i = 0; i < 2; i++) {
          c.beginPath(); c.moveTo(cx - 10, cy + 8 - i * 10); c.lineTo(cx, cy - 2 - i * 10);
          c.lineTo(cx + 10, cy + 8 - i * 10); c.stroke();
        }
      } else if ((terr.def || 0) >= 2) {
        c.strokeStyle = 'rgba(8,34,51,0.4)'; c.lineWidth = 2.5;
        c.strokeRect(px + 9, py + 9, tile - 18, tile - 18);
      }
    }
    // flood overlay: the sea over the land
    if (b.flooded.has(key(x, y))) {
      c.fillStyle = 'rgba(20,100,180,0.74)'; c.fillRect(px, py, tile, tile);
      c.strokeStyle = 'rgba(190,235,255,0.8)'; c.lineWidth = 2;
      const wy = py + 20 + Math.sin(t / 420 + x * 1.3 + y) * 3;
      c.beginPath();
      for (let wx = px + 4; wx <= px + tile - 4; wx += 6) c.lineTo(wx, wy + Math.sin(wx / 8) * 2.2);
      c.stroke();
    }
    c.restore();
    c.strokeStyle = 'rgba(8,34,51,0.35)'; c.lineWidth = 1; c.strokeRect(px + 0.5, py + 0.5, tile - 1, tile - 1);
    // elevation pips (why this tile floods when it does) — white pips on a
    // dark pill so they stay legible on pale sand, snow and floodwater
    if (!terr.water && (terr.elev || 0) > 0) {
      const pips = Math.min(5, terr.elev);
      c.fillStyle = 'rgba(6,26,40,0.72)';
      rr(c, px + 2, py + tile - 11, pips * 7 + 3, 9, 4); c.fill();
      c.fillStyle = '#ffffff';
      for (let i = 0; i < pips; i++) c.fillRect(px + 5 + i * 7, py + tile - 8.5, 4.5, 4);
    }
  }
}

function drawBeacon(c, b) {
  const { x: bx, y: by, tile } = BOARD;
  // beacon flag
  const px = bx + b.beacon.x * tile, py = by + b.beacon.y * tile;
  c.strokeStyle = '#fff'; c.lineWidth = 3;
  c.beginPath(); c.moveTo(px + 30, py + 8); c.lineTo(px + 30, py + 34); c.stroke();
  c.fillStyle = GOLD;
  c.beginPath(); c.moveTo(px + 30, py + 8); c.lineTo(px + 50, py + 14); c.lineTo(px + 30, py + 21); c.closePath(); c.fill();
  c.fillStyle = 'rgba(6,26,40,0.85)'; rr(c, px + 2, py + 42, 56, 16, 4); c.fill();
  text(c, 'BEACON', px + 30, py + 50, 10, GOLD, 'center', '900');
}

function drawUnit(c, u, app, t) {
  const { x: bx, y: by, tile } = BOARD;
  const st = fxUnitState(app, u, t);
  const cx = bx + u.x * tile + tile / 2 + st.dx;
  const baseY = by + u.y * tile + tile / 2 - 2 + st.dy;
  const flying = u.cls.moveType === 'fly';
  const bob = app.reducedMotion || app.shotMode ? 0
    : Math.sin(t / (flying ? 300 : 430) + u.uid * 1.7) * (flying ? 2.6 : 1.3);
  const cy = baseY + bob - (flying ? 3 : 0);
  // shadow (stays on the tile while the sprite lunges/bobs)
  c.fillStyle = 'rgba(0,0,0,0.30)';
  c.beginPath(); c.ellipse(bx + u.x * tile + tile / 2 + st.dx * 0.6,
    by + u.y * tile + tile / 2 + 24, flying ? 15 : 19, 5.5, 0, 0, 7); c.fill();
  drawUnitSprite(c, u.cls, cx, cy, u.boss ? 1.24 : 1.13,
    { side: u.side, acted: u.acted && u.side === 'player', glyph: true });
  if (st.flash > 0) { // hit flash
    c.beginPath(); c.arc(cx, cy, 24, 0, 7);
    c.fillStyle = `rgba(255,240,220,${0.75 * st.flash})`; c.fill();
    c.strokeStyle = `rgba(229,72,77,${st.flash})`; c.lineWidth = 3.5; c.stroke();
  }
  if (u.boss) {
    c.fillStyle = GOLD; c.strokeStyle = INK2; c.lineWidth = 1.8; c.lineJoin = 'round';
    c.beginPath();
    c.moveTo(cx - 13, cy - 25); c.lineTo(cx - 13, cy - 36); c.lineTo(cx - 6, cy - 29);
    c.lineTo(cx, cy - 39); c.lineTo(cx + 6, cy - 29); c.lineTo(cx + 13, cy - 36);
    c.lineTo(cx + 13, cy - 25); c.closePath(); c.fill(); c.stroke();
    c.fillStyle = RED; c.beginPath(); c.arc(cx, cy - 29, 2.6, 0, 7); c.fill();
  }
  if (u.escort) {
    c.fillStyle = 'rgba(6,26,40,0.88)'; rr(c, cx - 27, cy - 40, 54, 16, 5); c.fill();
    c.strokeStyle = GOLD; c.lineWidth = 1.6; c.stroke();
    text(c, 'ESCORT', cx, cy - 31.5, 10.5, GOLD, 'center', '900');
  }
  if (u.shield > 0) {
    c.strokeStyle = CYAN; c.lineWidth = 3.5; c.lineCap = 'round';
    c.beginPath(); c.arc(cx, cy, 27.5, -2.5, -0.6); c.stroke();
    c.beginPath(); c.arc(cx, cy, 27.5, 0.6, 2.5); c.stroke();
  }
  // status pips: poison / slow / marked
  let sx = cx - 24;
  const statusPip = (draw) => {
    c.beginPath(); c.arc(sx, cy - 20, 7, 0, 7);
    c.fillStyle = 'rgba(6,26,40,0.9)'; c.fill();
    c.strokeStyle = 'rgba(255,255,255,0.85)'; c.lineWidth = 1.3; c.stroke();
    draw(sx, cy - 20); sx += 15;
  };
  if (u.poison > 0) statusPip((x, y) => {
    c.fillStyle = '#7ee83b';
    c.beginPath(); c.moveTo(x, y - 4.5);
    c.quadraticCurveTo(x + 3.6, y + 1, x, y + 4.2);
    c.quadraticCurveTo(x - 3.6, y + 1, x, y - 4.5); c.fill();
  });
  if (u.slow > 0) statusPip((x, y) => {
    c.strokeStyle = '#bfeaff'; c.lineWidth = 1.8; c.lineCap = 'round';
    for (let i = 0; i < 3; i++) {
      const a = i * Math.PI / 3;
      c.beginPath(); c.moveTo(x - Math.cos(a) * 4, y - Math.sin(a) * 4);
      c.lineTo(x + Math.cos(a) * 4, y + Math.sin(a) * 4); c.stroke();
    }
  });
  if (u.marked > 0) statusPip((x, y) => {
    c.strokeStyle = '#ff5a8a'; c.lineWidth = 1.8;
    c.beginPath(); c.arc(x, y, 3.6, 0, 7); c.stroke();
    c.beginPath(); c.moveTo(x, y - 5.5); c.lineTo(x, y + 5.5);
    c.moveTo(x - 5.5, y); c.lineTo(x + 5.5, y); c.stroke();
  });
  // HP bar + number (anchored to the tile, not the bobbing sprite)
  const w = 50, frac = Math.max(0, Math.min(1, u.hp / u.maxHp));
  const hy = by + u.y * tile + tile - 12;
  c.fillStyle = 'rgba(4,18,30,0.82)'; rr(c, cx - w / 2 - 1, hy - 1, w + 2, 11, 4); c.fill();
  c.fillStyle = frac > 0.5 ? '#57cc5e' : frac > 0.25 ? '#f2c14e' : '#e5484d';
  if (frac > 0) { rr(c, cx - w / 2, hy, Math.max(4, w * frac), 9, 3.5); c.fill(); }
  c.font = '900 10px "Segoe UI", system-ui, sans-serif';
  c.textAlign = 'center'; c.textBaseline = 'middle';
  c.lineWidth = 3; c.strokeStyle = 'rgba(4,18,30,0.9)';
  c.strokeText(`${u.hp}`, cx, hy + 5);
  c.fillStyle = '#fff'; c.fillText(`${u.hp}`, cx, hy + 5);
  if (app.selected === u) {
    const pulse = app.reducedMotion || app.shotMode ? 0 : Math.sin(t / 200) * 2;
    c.strokeStyle = '#ffffff'; c.lineWidth = 3.5;
    c.beginPath(); c.arc(cx, cy, 30 + pulse, 0, 7); c.stroke();
    c.strokeStyle = GOLD; c.lineWidth = 2;
    c.beginPath(); c.arc(cx, cy, 34 + pulse, 0, 7); c.stroke();
  }
  if (app.forecastTarget === u) {
    c.strokeStyle = RED; c.lineWidth = 4;
    c.beginPath(); c.arc(cx, cy, 30, 0, 7); c.stroke();
    c.fillStyle = 'rgba(90,10,18,0.92)'; rr(c, cx - 30, cy - 46, 60, 17, 5); c.fill();
    c.strokeStyle = RED; c.lineWidth = 1.6; c.stroke();
    text(c, 'TARGET', cx, cy - 37.5, 11, '#ffb3ab', 'center', '900');
  }
}

export function renderBattle(app, t) {
  const c = app.ctx, b = app.battle;
  backdrop(c, t);
  const { x: bx, y: by, tile } = BOARD;
  // top bar: map, objective, round
  c.fillStyle = 'rgba(6,26,40,0.92)'; c.fillRect(0, 0, W, 64);
  text(c, 'TIDEBOUND TACTICS', 20, 22, 19, GOLD, 'left', '900');
  text(c, `${b.map.name} · ${b.mode.toUpperCase()}${b.mode === 'endless' ? ' WAVE ' + b.wave : ''}`, 20, 46, 14, '#bfe3f0');
  c.fillStyle = '#7a1f2b'; rr(c, 330, 8, 620, 48, 10); c.fill();
  c.strokeStyle = GOLD; c.lineWidth = 2; c.stroke();
  text(c, 'OBJECTIVE: ' + b.objectiveText.toUpperCase(), 640, 32, 18, '#fff', 'center', '900');
  text(c, `ROUND ${b.round}${b.rounds < 900 ? ' / ' + b.rounds : ''}`, 1060, 22, 19, '#fff', 'center', '900');
  text(c, b.phase === 'player' ? 'YOUR TURN' : b.phase === 'enemy' ? 'ENEMY TURN' : 'BATTLE OVER', 1060, 46, 14,
    b.phase === 'player' ? '#57cc5e' : RED, 'center', '900');
  text(c, `Salvage ${app.progress.salvage + b.salvage}`, 1210, 32, 14, GOLD, 'center', '800');

  // turn-order strip
  const order = [...alive(b, 'player'), ...alive(b, 'enemy')];
  text(c, 'TURN ORDER', bx, 82, 12, '#9fd8ee', 'left', '900');
  order.slice(0, 12).forEach((u, i) => {
    const x = bx + 96 + i * 36, y = 82;
    if (app.selected === u) {
      c.strokeStyle = GOLD; c.lineWidth = 2.5;
      c.beginPath(); c.arc(x, y, 17.5, 0, 7); c.stroke();
    }
    drawUnitSprite(c, u.cls, x, y, 0.66, { side: u.side, acted: u.acted });
    if (u.boss) text(c, 'BOSS', x, y - 19, 8.5, GOLD, 'center', '900');
  });
  text(c, `YOU ${alive(b, 'player').length} vs ENEMY ${alive(b, 'enemy').length}${order.length > 12 ? ' +' + (order.length - 12) : ''}`, bx + 720, 82, 14, '#fff', 'right', '900');

  // board frame + terrain
  c.fillStyle = '#06263c'; rr(c, bx - 8, by - 8, b.w * tile + 16, b.h * tile + 16, 12); c.fill();
  drawTerrain(c, b, t);

  // danger zone
  if (app.danger) {
    c.fillStyle = 'rgba(220,40,160,0.30)';
    for (const k of app.dangerTiles) {
      const [x, y] = k.split(',').map(Number);
      c.fillRect(bx + x * tile + 2, by + y * tile + 2, tile - 4, tile - 4);
    }
  }
  // next-flood warning row
  const warn = nextFloodTiles(b);
  for (const { x, y } of warn) {
    const px = bx + x * tile, py = by + y * tile;
    c.strokeStyle = `rgba(255,140,0,${0.55 + Math.sin(t / 240) * 0.3})`; c.lineWidth = 3;
    c.beginPath();
    c.moveTo(px + 4, py + tile - 4); c.lineTo(px + tile - 4, py + 4);
    c.moveTo(px + 4, py + 22); c.lineTo(px + 22, py + 4);
    c.moveTo(px + tile - 22, py + tile - 4); c.lineTo(px + tile - 4, py + tile - 22);
    c.stroke();
    c.fillStyle = '#ff8c00'; c.beginPath(); c.arc(px + tile - 11, py + 11, 9.5, 0, 7); c.fill();
    c.strokeStyle = '#ffffff'; c.lineWidth = 2.2; c.stroke();
    text(c, '!', px + tile - 11, py + 12, 14, '#fff', 'center', '900');
  }
  // move + attack range of the selected unit
  if (app.selected && app.selected.hp > 0 && !app.selected.acted) {
    for (const tilePos of app.moveTiles.values()) {
      const px = bx + tilePos.x * tile, py = by + tilePos.y * tile;
      c.fillStyle = 'rgba(20,190,230,0.48)'; c.fillRect(px + 2, py + 2, tile - 4, tile - 4);
      c.fillStyle = 'rgba(255,255,255,0.85)';
      c.beginPath(); c.arc(px + tile / 2, py + tile / 2, 4, 0, 7); c.fill();
    }
    for (const tilePos of app.attackTiles) {
      const px = bx + tilePos.x * tile, py = by + tilePos.y * tile;
      c.fillStyle = 'rgba(229,72,77,0.10)'; c.fillRect(px + 2, py + 2, tile - 4, tile - 4);
      c.strokeStyle = 'rgba(229,72,77,0.75)'; c.lineWidth = 2.5;
      c.strokeRect(px + 5, py + 5, tile - 10, tile - 10);
    }
  }
  // cursor
  if (app.cursor) {
    c.strokeStyle = '#fff'; c.lineWidth = 2.5;
    c.strokeRect(bx + app.cursor.x * tile + 1, by + app.cursor.y * tile + 1, tile - 2, tile - 2);
  }
  // death ghosts first (under the living), then units, then FX on top
  if (app.fx && !app.shotMode) {
    const fx = app.fx;
    fx.ghosts = fx.ghosts.filter(g => t - g.start < g.dur);
    for (const g of fx.ghosts) {
      const p = Math.max(0, (t - g.start) / g.dur);
      if (p <= 0) continue;
      const pos = tilePx(g.x, g.y);
      drawUnitSprite(c, g.cls, pos.x, pos.y - 2 + p * 10, 1 - p * 0.25,
        { side: g.side, alpha: (1 - p) * 0.85, acted: true });
    }
  }
  drawBeacon(c, b);
  for (const u of alive(b)) drawUnit(c, u, app, t);
  drawFx(app, t);
  // forecast arrow
  if (app.selected && app.forecastTarget) {
    const a = app.selected, d = app.forecastTarget;
    const ax = bx + a.x * tile + 30, ay = by + a.y * tile + 28;
    const dx2 = bx + d.x * tile + 30, dy2 = by + d.y * tile + 28;
    c.strokeStyle = 'rgba(255,255,255,0.9)'; c.lineWidth = 6.5; c.setLineDash([8, 6]);
    c.beginPath(); c.moveTo(ax, ay); c.lineTo(dx2, dy2); c.stroke();
    c.strokeStyle = RED; c.lineWidth = 4;
    c.beginPath(); c.moveTo(ax, ay); c.lineTo(dx2, dy2); c.stroke();
    c.setLineDash([]);
    const ang = Math.atan2(dy2 - ay, dx2 - ax);
    c.save(); c.translate(dx2 - Math.cos(ang) * 26, dy2 - Math.sin(ang) * 26); c.rotate(ang);
    poly(c, [[10, 0], [-6, -7], [-6, 7]], RED, 1.8);
    c.restore();
  }
  drawDepthStrip(c, bx - 8, by + b.h * tile + 16, b.w * tile + 16);
  renderSidePanel(app, t, warn.length);
  if (app.banner && t < app.bannerUntil) {
    c.fillStyle = 'rgba(6,26,40,0.78)'; rr(c, 240, 300, 800, 84, 16); c.fill();
    c.strokeStyle = GOLD; c.lineWidth = 3; c.stroke();
    text(c, app.banner, 640, 342, 34, '#fff', 'center', '900');
  }
}

function renderSidePanel(app, t, warnCount) {
  const c = app.ctx, b = app.battle;
  const x = 756, w = 504;
  c.fillStyle = 'rgba(6,26,40,0.94)'; rr(c, x, 72, w, 636, 14); c.fill();
  c.strokeStyle = '#2a6a8f'; c.lineWidth = 2; c.stroke();
  // tide gauge
  text(c, 'TIDE GAUGE', x + 18, 94, 14, '#9fd8ee', 'left', '900');
  const gx = x + 18, gy = 108, gw = 300, gh = 22;
  c.fillStyle = '#0d2f45'; rr(c, gx, gy, gw, gh, 6); c.fill();
  const frac = Math.min(1, b.tideLevel / 6);
  const grad = c.createLinearGradient(gx, 0, gx + gw, 0);
  grad.addColorStop(0, '#37b6e8'); grad.addColorStop(1, '#1d4fa8');
  c.fillStyle = grad; if (frac > 0) { rr(c, gx, gy, gw * frac, gh, 6); c.fill(); }
  for (let i = 1; i < 6; i++) { c.fillStyle = 'rgba(255,255,255,0.5)'; c.fillRect(gx + gw * i / 6, gy + 3, 2, gh - 6); }
  text(c, `LEVEL ${b.tideLevel}`, gx + gw / 2, gy + gh / 2 + 1, 14, '#fff', 'center', '900');
  if (b.tideDelayed) text(c, 'TIDE DELAYED', x + w - 18, 119, 15, '#57cc5e', 'right', '900');
  else text(c, `TIDE RISES IN 1 — ${warnCount} TILES`, x + w - 18, 119, 15, '#ff7a6a', 'right', '900');
  text(c, 'Orange ! tiles flood next round. Sand first, then meadow, hills, levees last.', x + 18, 146, 13, '#bfe3f0');

  // commander + power
  const cmd = b.commander;
  text(c, `${cmd.name} — ${cmd.title}`, x + 18, 172, 16, GOLD, 'left', '900');
  button(app, x + 18, 186, w - 36, 44, `POWER: ${cmd.power}  (${b.charge}%)`, 'power',
    { primary: b.charge >= 100, disabled: b.charge < 100 || b.phase !== 'player', size: 16 });
  c.fillStyle = '#0d2f45'; rr(c, x + 18, 236, w - 36, 10, 5); c.fill();
  c.fillStyle = GOLD; if (b.charge > 0) { rr(c, x + 18, 236, (w - 36) * b.charge / 100, 10, 5); c.fill(); }
  wrap(c, cmd.powerDesc, x + 18, 260, w - 36, 13, '#bfe3f0', 17);

  // selected / hovered unit card, or forecast
  let yy = 300;
  const u = app.selected || app.hoverUnit;
  if (app.selected && app.forecastTarget) {
    const fc = forecast(b, app.selected, app.forecastTarget);
    c.fillStyle = '#4a1420'; rr(c, x + 18, yy - 14, w - 36, 118, 12); c.fill();
    c.strokeStyle = RED; c.lineWidth = 2; c.stroke();
    text(c, 'FORECAST — click target again to attack', x + 34, yy + 4, 14, '#ffb3ab', 'left', '900');
    drawUnitSprite(c, app.selected.cls, x + 52, yy + 34, 0.72, { side: app.selected.side });
    drawUnitSprite(c, app.forecastTarget.cls, x + w - 52, yy + 34, 0.72, { side: app.forecastTarget.side });
    text(c, `${app.selected.cls.name}  ->  ${app.forecastTarget.cls.name}`, x + w / 2, yy + 30, 18, '#fff', 'center', '900');
    text(c, `Damage ${fc.dmg}${fc.splash ? ` + splash ${fc.splash}` : ''}   Crit ${fc.critChance}%   ${fc.kill ? 'LETHAL!' : `Enemy HP ${app.forecastTarget.hp} -> ${Math.max(0, app.forecastTarget.hp - fc.dmg)}`}`,
      x + 34, yy + 56, 16, GOLD, 'left', '800');
    text(c, fc.counter ? `Counterattack ${fc.counter}${fc.counterKill ? ' — YOU WOULD FALL!' : ''}` : 'No counterattack',
      x + 34, yy + 80, 16, fc.counterKill ? RED : '#bfe3f0', 'left', '800');
    yy += 122;
  } else if (u) {
    const terr = terrainAt(b, u.x, u.y) || { name: 'Unknown', elev: 0, def: 0 };
    c.fillStyle = u.side === 'player' ? '#103d5e' : '#4a1a22'; rr(c, x + 18, yy - 14, w - 36, 118, 12); c.fill();
    c.strokeStyle = u.side === 'player' ? BLUE : RED; c.lineWidth = 2; c.stroke();
    drawUnitSprite(c, u.cls, x + w - 46, yy + 10, 0.68, { side: u.side, acted: u.acted && u.side === 'player' });
    text(c, `${u.cls.name}${u.boss ? '  BOSS' : ''}${u.escort ? '  ESCORT' : ''}  (${u.side === 'player' ? 'YOURS' : 'ENEMY'})`,
      x + 34, yy + 4, 18, '#fff', 'left', '900');
    const band = rangeBand(b, u);
    text(c, `HP ${u.hp}/${u.maxHp}${u.shield ? ` (+${u.shield} shield)` : ''}   ATK ${u.cls.atk + u.atkBonus}   DEF ${u.cls.def + u.defBonus}   MOV ${u.cls.move}   RNG ${band.rMin}-${band.rMax}   ${u.cls.moveType.toUpperCase()}`,
      x + 34, yy + 30, 15, GOLD, 'left', '800');
    text(c, `On ${terr.name} (elev ${terr.elev}, DEF +${terr.def})${isFlooded(b, u.x, u.y) ? ' — FLOODED' : ''}`,
      x + 34, yy + 54, 14, '#bfe3f0', 'left', '700');
    const abs = u.cls.abilities.map(id => ABILITY_BY_ID[id]).filter(Boolean);
    wrap(c, abs.map(a => `${a.name}: ${a.desc}`).join('  ·  '), x + 34, yy + 78, w - 68, 13, PAPER, 17);
    yy += 122;
  } else {
    wrap(c, 'Click a blue unit: cyan = move range, red = attack range. Click a red target once for the forecast, again to strike. End the turn and the tide takes another row.',
      x + 18, yy + 6, w - 36, 15, PAPER, 21);
    yy += 122;
  }

  // action buttons
  const bw = (w - 48) / 3;
  button(app, x + 18, yy, bw, 46, 'END TURN (E)', 'endTurn', { primary: true, disabled: b.phase !== 'player', size: 15 });
  button(app, x + 24 + bw, yy, bw, 46, 'UNDO (U)', 'undo', { disabled: !app.undo, size: 15 });
  button(app, x + 30 + bw * 2, yy, bw, 46, app.danger ? 'DANGER: ON' : 'DANGER (G)', 'danger', { size: 15 });
  yy += 58;
  button(app, x + 18, yy, bw, 40, 'WAIT', 'wait', { disabled: !app.selected, size: 15 });
  button(app, x + 24 + bw, yy, bw, 40, 'SPECIAL', 'special', { disabled: !app.selected, size: 15 });
  button(app, x + 30 + bw * 2, yy, bw, 40, 'MENU', 'menu', { size: 15 });
  yy += 54;
  // log
  text(c, 'BATTLE LOG', x + 18, yy, 12, '#9fd8ee', 'left', '900'); yy += 18;
  for (const line of b.log.slice(-4)) { yy = wrap(c, '· ' + line, x + 18, yy, w - 36, 13.5, '#d8ecf5', 18); }
}

// ---------------- menu / select screens ----------------
export function renderMenu(app, t) {
  const c = app.ctx;
  backdrop(c, t);
  text(c, 'TIDEBOUND', 640, 84, 76, '#fff', 'center', '900');
  text(c, 'T A C T I C S', 640, 142, 40, GOLD, 'center', '900');
  text(c, 'The sea takes a row every round. Hold the high ground — or drown trying.', 640, 174, 19, '#bfe3f0', 'center', '700');
  drawDepthStrip(c, 190, 196, 900);
  MODES.forEach((m, i) => {
    const cw = 190, x = 40 + i * 202, y = 244;
    const hot = app.hover && app.hover.x >= x && app.hover.x <= x + cw && app.hover.y >= y && app.hover.y <= y + 150;
    c.fillStyle = hot ? '#175d82' : '#0f4260'; rr(c, x, y, cw, 150, 14); c.fill();
    c.strokeStyle = GOLD; c.lineWidth = hot ? 3 : 1.5; c.stroke();
    text(c, m.name, x + cw / 2, y + 32, m.name.length > 13 ? 18 : 21, '#fff', 'center', '900');
    wrap(c, m.desc, x + cw / 2, y + 62, cw - 22, 14, '#bfe3f0', 19, 'center');
    app.buttons.push({ x, y, w: cw, h: 150, action: 'mode:' + m.id });
  });
  // commander + difficulty selectors
  const cmd = COMMANDERS[app.commanderIndex];
  c.fillStyle = 'rgba(6,26,40,0.9)'; rr(c, 70, 424, 740, 128, 14); c.fill();
  c.strokeStyle = '#2a6a8f'; c.stroke();
  text(c, 'COMMANDER', 94, 448, 13, '#9fd8ee', 'left', '900');
  button(app, 94, 468, 44, 52, '<', 'cmdPrev', { size: 22 });
  button(app, 742, 468, 44, 52, '>', 'cmdNext', { size: 22 });
  text(c, `${cmd.name} — ${cmd.title}`, 440, 462, 24, GOLD, 'center', '900');
  text(c, `Power: ${cmd.power}`, 440, 492, 17, '#fff', 'center', '800');
  wrap(c, cmd.powerDesc, 440, 518, 600, 14.5, '#bfe3f0', 18, 'center');
  text(c, 'DIFFICULTY', 850, 448, 13, '#9fd8ee', 'left', '900');
  DIFFICULTIES.forEach((d, i) => {
    button(app, 850, 468 + i * 0, 0, 0, '', 'noop', { disabled: true });
    const y = 424 + i * 44;
    button(app, 850, y, 360, 38, (app.difficulty === d.id ? '● ' : '') + d.name, 'diff:' + d.id,
      { primary: app.difficulty === d.id, size: 16 });
  });
  button(app, 70, 576, 270, 52, `ACHIEVEMENTS (${app.progress.achievements.length}/${ACHIEVEMENTS.length})`, 'achievements', { size: 16 });
  button(app, 356, 576, 270, 52, 'HOW TO PLAY', 'help', { size: 16 });
  button(app, 642, 576, 270, 52, `RELICS ${(app.progress.relics || []).length}/${ITEMDATA.ITEMS.length} · SALVAGE ${app.progress.salvage}`, 'noop', { disabled: true, size: 15 });
  button(app, 928, 576, 282, 52, 'CONTINUE CAMPAIGN', 'mode:campaign', { primary: true, size: 16 });
  text(c, 'Mouse: select / move / forecast / attack · Keys: arrows+Enter, E end turn, U undo, G danger zone, P power, Tab next unit',
    640, 664, 15, '#8fd0e8', 'center', '700');
}

export function renderCampaign(app, t, charted = false) {
  const c = app.ctx;
  backdrop(c, t);
  const maps = charted ? CHARTED_MAPS : MAPS;
  const chapters = charted ? CHARTED_CHAPTERS : CHAPTERS;
  const starsObj = (charted ? app.progress.chartedStars : app.progress.stars) || {};
  const unlockedVal = (charted ? app.progress.chartedUnlocked : app.progress.unlocked) || 0;
  const chapterOf = m => charted ? m.chapter - 10 : m.chapter;
  const selIdx = Math.max(0, Math.min(maps.length - 1, (charted ? app.chartedSel : app.campaignSel) || 0));
  const map = maps[selIdx], chap = chapters[chapterOf(map)] || chapters[0];
  const cleared = Object.keys(starsObj).length;
  const totalStars = Object.values(starsObj).reduce((a, s) => a + s, 0);
  text(c, charted ? `CHARTED WATERS — ${maps.length} MAPS · ${chapters.length} REGIONS`
    : `CAMPAIGN — ${maps.length} MAPS · ${chapters.length} CHAPTERS`, 40, 40, 30, '#fff', 'left', '900');
  text(c, `Cleared ${cleared}/${maps.length} maps · ${totalStars}/${maps.length * 3} stars · Salvage ${app.progress.salvage} · Relics ${(app.progress.relics || []).length}/${ITEMDATA.ITEMS.length} · The tide rises every round`,
    40, 70, 15, '#bfe3f0');
  // chapter / region tabs (scales to any chapter count)
  const tabY = 88, tabW = Math.min(118, 1200 / chapters.length);
  chapters.forEach((ch, ci) => {
    const x = 40 + ci * tabW;
    const mapsIn = maps.map((m, i) => [m, i]).filter(([m]) => chapterOf(m) === ci);
    const done = mapsIn.filter(([, i]) => starsObj[i]).length;
    const locked = mapsIn.length && mapsIn[0][1] > unlockedVal;
    const active = ci === chapterOf(map);
    c.fillStyle = active ? '#175d82' : locked ? '#122c3d' : '#0f4260';
    rr(c, x, tabY, tabW - 6, 40, 9); c.fill();
    c.strokeStyle = active ? GOLD : '#2a6a8f'; c.lineWidth = active ? 3 : 1.5; c.stroke();
    text(c, ch.num, x + (tabW - 6) / 2, tabY + 14, 14, locked ? '#5a7a8d' : '#fff', 'center', '900');
    text(c, locked ? 'LOCKED' : `${done}/${mapsIn.length}`, x + (tabW - 6) / 2, tabY + 30, 10.5,
      done === mapsIn.length && done ? GOLD : '#9fd8ee', 'center', '800');
    if (!locked) app.buttons.push({ x, y: tabY, w: tabW - 6, h: 40, action: (charted ? 'cchapter:' : 'chapter:') + ci });
  });
  // map cards for the selected chapter
  const chapterMaps = maps.map((m, i) => [m, i]).filter(([m]) => chapterOf(m) === chapterOf(map));
  const cols = chapterMaps.length > 6 ? 4 : 3;
  const cw = 740 / cols, chh = chapterMaps.length > 6 ? 88 : 108;
  chapterMaps.forEach(([m, idx], i) => {
    const x = 40 + (i % cols) * cw, y = 142 + Math.floor(i / cols) * (chh + 10);
    const unlocked = idx <= unlockedVal;
    const stars = starsObj[idx] || 0;
    const sel = selIdx === idx;
    c.fillStyle = sel ? '#175d82' : unlocked ? '#0f4260' : '#122c3d';
    rr(c, x, y, cw - 10, chh, 11); c.fill();
    c.strokeStyle = sel ? GOLD : '#2a6a8f'; c.lineWidth = sel ? 3.5 : 1.5; c.stroke();
    text(c, `${chapterOf(map) + 1}-${i + 1}`, x + 16, y + 20, 17, unlocked ? '#fff' : '#5a7a8d', 'left', '900');
    text(c, m.objective.toUpperCase(), x + cw - 26, y + 20, 12, unlocked ? GOLD : '#5a7a8d', 'right', '900');
    wrap(c, unlocked ? m.name : 'Locked', x + 16, y + 44, cw - 42, 15, unlocked ? PAPER : '#5a7a8d', 18);
    text(c, unlocked ? '★'.repeat(stars) + '☆'.repeat(3 - stars) : 'LOCKED',
      x + 16, y + chh - 16, 15, stars ? GOLD : '#5a7a8d', 'left', '800');
    if (m.boss) text(c, 'BOSS', x + cw - 26, y + chh - 16, 12, RED, 'right', '900');
    if (unlocked) app.buttons.push({ x, y, w: cw - 10, h: chh, action: (charted ? 'cmap:' : 'map:') + idx });
  });
  // detail panel
  const x = 800, w = 440;
  c.fillStyle = 'rgba(6,26,40,0.94)'; rr(c, x, 142, w, 316, 14); c.fill();
  c.strokeStyle = '#2a6a8f'; c.stroke();
  text(c, `${charted ? 'REGION' : 'CHAPTER'} ${chap.num} — ${chap.name.toUpperCase()}`, x + 22, 168, 15, '#9fd8ee', 'left', '900');
  wrap(c, chap.desc, x + 22, 192, w - 44, 14.5, '#bfe3f0', 19);
  text(c, map.name, x + 22, 240, 27, '#fff', 'left', '900');
  text(c, map.objectiveText, x + 22, 270, 16, GOLD, 'left', '800');
  text(c, `Your force: ${map.players.length} units · Enemy: ${map.enemies.length}${map.boss ? ' + BOSS' : ''}`, x + 22, 300, 15, PAPER);
  text(c, `Tide: rises every round · Salvage reward ${map.salvage}`, x + 22, 326, 15, PAPER);
  wrap(c, 'Enemy: ' + map.enemies.join(', '), x + 22, 352, w - 44, 14, '#ffb3ab', 19);
  const cmd = COMMANDERS[app.commanderIndex % COMMANDERS.length];
  text(c, `Commander: ${cmd.name} (${cmd.power})`, x + 22, 404, 15, PAPER);
  const bonus = app.progress.bonuses;
  text(c, `Bonuses: ATK +${bonus.atk || 0} · DEF +${bonus.def || 0} · HP +${bonus.hp || 0} · MOV +${bonus.move || 0}`,
    x + 22, 424, 14, '#8fd0e8');
  const relicNames = (app.progress.relics || []).map(id => ITEMDATA.ITEM_BY_ID[id]?.name).filter(Boolean);
  wrap(c, relicNames.length ? `Relics (${relicNames.length}/${ITEMDATA.ITEMS.length}): ${relicNames.join(', ')}`
    : `Relics: none yet — win a map and choose one of ${ITEMDATA.ITEMS.length} tide relics as your reward.`,
    x + 22, 442, w - 44, 12.5, GOLD, 15);
  // bottom strip: between-map reward choice (staged / real) or depth progress
  const stripY = 472;
  if (app.campaignChoice && app.campaignChoice.length) {
    text(c, 'VICTORY REWARD — CHOOSE ONE BEFORE THE NEXT MAP', 40, stripY + 6, 16, GOLD, 'left', '900');
    app.campaignChoice.forEach((choice, i) => {
      const cx2 = 40 + i * 408, cy2 = stripY + 24;
      const hot = app.hover && app.hover.x >= cx2 && app.hover.x <= cx2 + 392 && app.hover.y >= cy2 && app.hover.y <= cy2 + 148;
      c.fillStyle = hot ? '#175d82' : '#0f4260'; rr(c, cx2, cy2, 392, 148, 14); c.fill();
      c.strokeStyle = GOLD; c.lineWidth = hot ? 3.5 : 2; c.stroke();
      text(c, choice.icon, cx2 + 196, cy2 + 34, 30, GOLD, 'center', '900');
      wrap(c, choice.name, cx2 + 196, cy2 + 72, 360, 20, '#fff', 24, 'center');
      wrap(c, choice.desc, cx2 + 196, cy2 + 104, 350, 14.5, '#bfe3f0', 18, 'center');
      app.buttons.push({ x: cx2, y: cy2, w: 392, h: 148, action: 'choice:' + i });
    });
  } else {
    const bars = [
      ['CAMPAIGN', Object.keys(app.progress.stars).length, MAPS.length],
      ['CHARTED WATERS', Object.keys(app.progress.chartedStars || {}).length, CHARTED_MAPS.length],
      ['STARS', Object.values(app.progress.stars).reduce((a, s) => a + s, 0) +
        Object.values(app.progress.chartedStars || {}).reduce((a, s) => a + s, 0), ALL_MAPS.length * 3],
      ['PUZZLES', app.progress.trials.length, TRIALS.length],
      ['LADDER', app.progress.ladder, COMMANDERS.length],
      ['ACHIEVEMENTS', app.progress.achievements.length, ACHIEVEMENTS.length],
      ['RELICS', (app.progress.relics || []).length, ITEMDATA.ITEMS.length],
      ['ALL MAPS', Object.keys(app.progress.stars).length +
        Object.keys(app.progress.chartedStars || {}).length, ALL_MAPS.length],
    ];
    c.fillStyle = 'rgba(6,26,40,0.92)'; rr(c, 40, stripY, 1200, 172, 14); c.fill();
    c.strokeStyle = '#2a6a8f'; c.stroke();
    text(c, 'YOUR PROGRESS', 62, stripY + 26, 15, '#9fd8ee', 'left', '900');
    drawDepthStrip(c, 62, stripY + 42, 1156);
    bars.forEach(([label, val, max], i) => {
      const bx2 = 62 + (i % 4) * 292, by2 = stripY + 98 + Math.floor(i / 4) * 38;
      text(c, label, bx2, by2, 13, PAPER, 'left', '800');
      text(c, `${val}/${max}`, bx2 + 268, by2, 14, GOLD, 'right', '900');
      c.fillStyle = '#0d2f45'; rr(c, bx2, by2 + 10, 268, 9, 4); c.fill();
      if (max > 0 && val > 0) {
        c.fillStyle = GOLD; rr(c, bx2, by2 + 10, Math.max(8, 268 * Math.min(1, val / max)), 9, 4); c.fill();
      }
    });
  }
  button(app, 40, 658, 200, 48, 'BACK', 'menu', { size: 16 });
  button(app, 880, 658, 360, 48, 'START BATTLE', charted ? 'startCharted' : 'startCampaign', { primary: true, size: 19 });
}

export function renderList(app, t) {
  const c = app.ctx;
  backdrop(c, t);
  const pager = (page, pages, action) => {
    if (pages <= 1) return;
    button(app, 760, 592, 150, 52, '< PREV', action + ':' + Math.max(0, page - 1),
      { disabled: page <= 0, size: 15 });
    text(c, `PAGE ${page + 1}/${pages}`, 985, 618, 15, GOLD, 'center', '900');
    button(app, 1060, 592, 150, 52, 'NEXT >', action + ':' + Math.min(pages - 1, page + 1),
      { disabled: page >= pages - 1, size: 15 });
  };
  if (app.screen === 'trial') {
    text(c, `TRIAL PUZZLES — ${TRIALS.length} ONE-TURN PUZZLES`, 40, 44, 30, '#fff', 'left', '900');
    text(c, `Win this turn or the tide takes it. Solved: ${app.progress.trials.length}/${TRIALS.length}`,
      40, 76, 16, '#bfe3f0');
    const per = 40, pages = Math.ceil(TRIALS.length / per);
    const page = Math.max(0, Math.min(pages - 1, app.trialPage ?? Math.floor(app.trialSel / per)));
    TRIALS.slice(page * per, page * per + per).forEach((trial, j) => {
      const i = page * per + j;
      const x = 40 + (j % 8) * 152, y = 104 + Math.floor(j / 8) * 92;
      const solved = app.progress.trials.includes(i);
      const sel = app.trialSel === i;
      c.fillStyle = sel ? '#175d82' : '#0f4260'; rr(c, x, y, 142, 82, 10); c.fill();
      c.strokeStyle = sel ? GOLD : '#2a6a8f'; c.lineWidth = sel ? 3 : 1.5; c.stroke();
      text(c, `#${i + 1} ${trial.goal.toUpperCase()}`, x + 71, y + 20, 13, GOLD, 'center', '900');
      wrap(c, trial.name, x + 71, y + 42, 132, 13.5, '#fff', 16, 'center');
      if (solved) text(c, 'SOLVED ✓', x + 71, y + 70, 12, '#57cc5e', 'center', '900');
      app.buttons.push({ x, y, w: 142, h: 82, action: 'trial:' + i });
    });
    button(app, 40, 592, 200, 52, 'BACK', 'menu');
    button(app, 260, 592, 360, 52, `START TRIAL #${app.trialSel + 1}`, 'startTrial', { primary: true, size: 18 });
    pager(page, pages, 'trialPage');
  } else if (app.screen === 'ladder') {
    text(c, `COMMANDER LADDER — ${COMMANDERS.length} RUNGS`, 40, 44, 30, '#fff', 'left', '900');
    text(c, `Beat each rival commander — they cast their powers too. Highest rung beaten: ${app.progress.ladder}/${COMMANDERS.length}`,
      40, 76, 16, '#bfe3f0');
    const per = 12, pages = Math.ceil(COMMANDERS.length / per);
    const page = Math.max(0, Math.min(pages - 1, app.ladderPage ?? Math.floor(app.ladderSel / per)));
    COMMANDERS.slice(page * per, page * per + per).forEach((cmd, j) => {
      const i = page * per + j;
      const x = 40 + (j % 3) * 408, y = 104 + Math.floor(j / 3) * 112;
      const unlocked = i <= app.progress.ladder;
      const sel = app.ladderSel === i;
      c.fillStyle = sel ? '#175d82' : unlocked ? '#0f4260' : '#122c3d'; rr(c, x, y, 392, 100, 12); c.fill();
      c.strokeStyle = sel ? GOLD : '#2a6a8f'; c.lineWidth = sel ? 3 : 1.5; c.stroke();
      text(c, `RUNG ${i + 1} — ${cmd.name}`, x + 18, y + 24, 18, unlocked ? '#fff' : '#5a7a8d', 'left', '900');
      text(c, `${cmd.title} · Power: ${cmd.power}`, x + 18, y + 50, 14.5, unlocked ? GOLD : '#5a7a8d', 'left', '800');
      wrap(c, unlocked ? cmd.powerDesc : 'Locked — beat the rung below.', x + 18, y + 74, 360, 13.5, '#bfe3f0', 17);
      if (unlocked) app.buttons.push({ x, y, w: 392, h: 100, action: 'rung:' + i });
    });
    button(app, 40, 592, 200, 52, 'BACK', 'menu');
    button(app, 260, 592, 360, 52, `CHALLENGE RUNG ${app.ladderSel + 1}`, 'startLadder', { primary: true, size: 18 });
    pager(page, pages, 'ladderPage');
  } else if (app.screen === 'skirmish') {
    text(c, 'SKIRMISH — SEEDED BATTLEFIELD', 640, 120, 36, '#fff', 'center', '900');
    wrap(c, 'A rout battle on a seeded map with a seeded enemy force. Same seed, same battle — challenge a friend to beat your score.',
      640, 176, 760, 17, '#bfe3f0', 24, 'center');
    text(c, `SEED ${app.skirmishSeed}`, 640, 280, 44, GOLD, 'center', '900');
    drawDepthStrip(c, 290, 330, 700);
    button(app, 440, 396, 400, 58, 'START SKIRMISH', 'startSkirmish', { primary: true, size: 20 });
    button(app, 440, 468, 400, 52, 'NEW SEED', 'newSeed', { size: 17 });
    button(app, 440, 532, 400, 52, 'BACK', 'menu', { size: 17 });
  } else if (app.screen === 'endlessInfo') {
    text(c, 'ENDLESS TIDE', 640, 120, 44, '#fff', 'center', '900');
    wrap(c, 'Waves ride in every 3 rounds and the sea takes a row every round. Your score is how long the island — and you — stay above water.',
      640, 190, 780, 18, '#bfe3f0', 26, 'center');
    text(c, `Best survival: ${app.progress.endlessBest || 0} rounds`, 640, 272, 22, GOLD, 'center', '900');
    drawDepthStrip(c, 290, 306, 700);
    button(app, 440, 372, 400, 58, 'FACE THE TIDE', 'startEndless', { primary: true, size: 20 });
    button(app, 440, 444, 400, 52, 'BACK', 'menu', { size: 17 });
  }
}

export function renderEnd(app, t) {
  const c = app.ctx, b = app.battle;
  renderBattle(app, t);
  app.buttons = [];
  c.fillStyle = 'rgba(4,18,30,0.66)'; c.fillRect(0, 0, W, H);
  const won = b.result === 'won';
  const score = scoreBattle(b);
  c.fillStyle = 'rgba(6,26,40,0.96)'; rr(c, 300, 56, 680, 560, 18); c.fill();
  c.strokeStyle = won ? GOLD : RED; c.lineWidth = 3; c.stroke();
  text(c, won ? 'VICTORY' : 'THE SEA PREVAILS', 640, 112, 62, won ? GOLD : '#ff7a6a', 'center', '900');
  text(c, b.reason, 640, 156, 18, '#fff', 'center', '800');
  if (won) text(c, '★'.repeat(score.stars) + '☆'.repeat(3 - score.stars), 640, 192, 50, GOLD, 'center', '900');
  text(c, `RANK ${score.rank}   ·   SCORE ${score.total}`, 640, 240, 40, '#fff', 'center', '900');
  const rows = [
    ['Enemies defeated', b.stats.kills, score.parts.kills],
    ['Flood damage dealt / drowned', `${b.stats.floodDamage} / ${b.stats.drowned}`, score.parts.flood],
    ['Force survival', `${alive(b, 'player').length} standing`, score.parts.survival],
    ['Speed (round ' + b.round + ')', '', score.parts.speed],
    ['Flawless bonus', b.stats.deaths === 0 ? 'YES' : '—', score.parts.flawless],
    ['Objective', won ? 'COMPLETE' : 'FAILED', score.parts.objective],
  ];
  if (b.mode === 'endless') rows.push(['Rounds survived', b.round, score.parts.endless]);
  let y = 288;
  for (const [label, val, pts] of rows) {
    text(c, label, 380, y, 16, '#bfe3f0', 'left', '700');
    text(c, String(val), 720, y, 16, PAPER, 'right', '700');
    text(c, '+' + pts, 900, y, 16, GOLD, 'right', '900');
    y += 30;
  }
  if (!won) {
    wrap(c, `Why you fell: ${b.reason} You lasted ${b.round} rounds, defeated ${b.stats.kills} enemies, and the tide reached level ${b.tideLevel}. High ground, levees and the orange warning row is life.`,
      640, y + 8, 600, 15, '#ffb3ab', 20, 'center');
    y += 56;
  }
  text(c, `Salvage earned: ${score.salvage}`, 640, y + 14, 21, GOLD, 'center', '900');
  const by = 616;
  if (won && (b.mode === 'campaign' || b.mode === 'charted')) button(app, 330, by - 64, 300, 52, 'CHOOSE REWARD', 'choice', { primary: true, size: 17 });
  else if (won && (b.mode === 'trial' || b.mode === 'ladder')) button(app, 330, by - 64, 300, 52, 'NEXT', 'nextAfterWin', { primary: true, size: 17 });
  else button(app, 330, by - 64, 300, 52, 'RETRY BATTLE', 'retry', { primary: true, size: 17 });
  button(app, 650, by - 64, 300, 52, 'MAIN MENU', 'menu', { size: 17 });
}

export function renderChoice(app, t) {
  const c = app.ctx;
  backdrop(c, t);
  text(c, 'THE TIDE GIVES BACK', 640, 92, 42, '#fff', 'center', '900');
  text(c, 'Choose one reward before the next map. Bonuses stack for the whole campaign.', 640, 136, 17, '#bfe3f0', 'center');
  app.choices.forEach((choice, i) => {
    const x = 110 + i * 370, y = 196;
    const hot = app.hover && app.hover.x >= x && app.hover.x <= x + 340 && app.hover.y >= y && app.hover.y <= y + 300;
    c.fillStyle = hot ? '#175d82' : '#0f4260'; rr(c, x, y, 340, 300, 16); c.fill();
    c.strokeStyle = GOLD; c.lineWidth = hot ? 3.5 : 2; c.stroke();
    text(c, choice.icon, x + 170, y + 62, 44, GOLD, 'center', '900');
    wrap(c, choice.name, x + 170, y + 122, 300, 23, '#fff', 28, 'center');
    wrap(c, choice.desc, x + 170, y + 196, 290, 16, '#bfe3f0', 22, 'center');
    app.buttons.push({ x, y, w: 340, h: 300, action: 'choice:' + i });
  });
  button(app, 490, 548, 300, 52, 'SKIP — NEXT MAP', 'skipChoice', { size: 16 });
}

export function renderAchievements(app, t) {
  const c = app.ctx;
  backdrop(c, t);
  text(c, `ACHIEVEMENTS ${app.progress.achievements.length}/${ACHIEVEMENTS.length}`, 40, 44, 30, '#fff', 'left', '900');
  const per = 40, pages = Math.ceil(ACHIEVEMENTS.length / per);
  const page = Math.max(0, Math.min(pages - 1, app.achPage || 0));
  ACHIEVEMENTS.slice(page * per, page * per + per).forEach((a, j) => {
    const x = 40 + (j % 4) * 304, y = 84 + Math.floor(j / 4) * 56;
    const got = app.progress.achievements.includes(a.id);
    c.fillStyle = got ? '#14532d' : 'rgba(10,40,60,0.85)'; rr(c, x, y, 292, 48, 9); c.fill();
    c.strokeStyle = got ? '#57cc5e' : '#2a6a8f'; c.stroke();
    text(c, (got ? '✓ ' : '· ') + a.name, x + 12, y + 15, 14.5, got ? '#d8ffd8' : PAPER, 'left', '900');
    text(c, a.desc, x + 12, y + 34, 12, '#9fc4d8', 'left', '600');
  });
  button(app, 40, 656, 200, 48, 'BACK', 'menu');
  if (pages > 1) {
    button(app, 760, 656, 150, 48, '< PREV', 'achPage:' + Math.max(0, page - 1), { disabled: page <= 0, size: 15 });
    text(c, `PAGE ${page + 1}/${pages}`, 985, 680, 15, GOLD, 'center', '900');
    button(app, 1060, 656, 150, 48, 'NEXT >', 'achPage:' + Math.min(pages - 1, page + 1),
      { disabled: page >= pages - 1, size: 15 });
  }
}

export function renderHelp(app, t) {
  const c = app.ctx;
  backdrop(c, t);
  text(c, 'HOW TO PLAY', 40, 44, 32, '#fff', 'left', '900');
  const lines = [
    ['The twist', 'Every round the tide rises and floods the next row of low tiles touching the water. Orange ! tiles flood next round. Caught units take damage and are shoved to dry land — or drown. Swimmers and fliers ignore it.'],
    ['Your turn', 'Click a blue unit: cyan tiles are its move range, red frames its attack range. Click a tile to move (U undoes), click an enemy once for the damage forecast, again to attack. WAIT ends a unit; SPECIAL heals/inspires/summons.'],
    ['Terrain', 'Elevation pips show flood order: sand first, meadow, hills, then levees/bridges/forts last. Forest, ruins, levees and forts give DEF. Hills and towers extend ranged attacks. Huts and forts heal.'],
    ['Commander', 'Fighting charges your commander power. At 100% cast it (P) — delay the tide, flood on your terms, rally, revive and more. Ladder rivals cast theirs too.'],
    ['Objectives', 'Rout, seize the beacon, defend, escort the envoy, survive, or kill the boss — before the round limit, because the map itself is sinking.'],
    ['Relics & Charted Waters', 'Win a campaign or Charted Waters map and pick one of three rewards — one is always a tide relic (48 to collect). Relics equip across your force, one per slot per unit: stat boosts, granted abilities, flood immunity, healing on kills and more. Charted Waters adds 60 maps in 10 regions beyond the 60-map campaign.'],
    ['Keys', 'Arrows/WASD cursor · Enter select · Tab/N next unit · E end turn · U undo · G danger zone · P power · M mute · Esc back.'],
  ];
  let y = 92;
  for (const [head, body] of lines) {
    text(c, head, 40, y, 18, GOLD, 'left', '900');
    y = wrap(c, body, 40, y + 26, 760, 15.5, PAPER, 21) + 12;
  }
  // class roster icon wall on the right (scales to any roster size)
  text(c, `${CLASSES.length} UNIT CLASSES`, 850, 92, 16, GOLD, 'left', '900');
  const cols = CLASSES.length > 36 ? 6 : 4;
  const cellW = 390 / cols, rows = Math.ceil(CLASSES.length / cols);
  const cellH = Math.min(64, 540 / Math.max(1, rows));
  CLASSES.forEach((cls, i) => {
    const cx2 = 850 + (i % cols) * cellW + cellW / 2;
    const cy2 = 122 + Math.floor(i / cols) * cellH;
    drawUnitSprite(c, cls, cx2, cy2, Math.min(0.62, cellH / 72), { side: i % 2 ? 'enemy' : 'player' });
    const label = cls.name.length > 13 ? cls.name.slice(0, 12) + '…' : cls.name;
    text(c, label, cx2, cy2 + cellH / 2 - 2, cols > 4 ? 9.5 : 11, PAPER, 'center', '700');
  });
  button(app, 40, 656, 200, 48, 'BACK', 'menu');
}
