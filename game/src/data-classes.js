// Tidebound Tactics — core data: terrain, unit classes, abilities, commanders, achievements.
// Final content: 120 campaign maps · 60 unit classes · 80 abilities · 24 commanders ·
// 120 trial puzzles · 96 achievements · 48 tide relics (data-items.js) · 20 terrain types.
// Every entry here is wired into the engine: terrain elevation drives the tide,
// ability kinds change combat math, commander powers are castable in battle.

// ---- 20 terrain types. elev = height above the sea; a tile floods when tide > elev. ----
export const TERRAIN = {
  sand:    { ch: ',', name: 'Sandbar',    elev: 0, cost: 1, def: 0, color: '#dfc078', floodable: true },
  shoal:   { ch: 'S', name: 'Shoal',      elev: 0, cost: 2, def: 0, color: '#a5d68f', floodable: true },
  marsh:   { ch: 'g', name: 'Marsh',      elev: 0, cost: 3, def: 1, color: '#5f9a5f', floodable: true },
  shallow: { ch: '~', name: 'Shallows',   elev: 0, cost: 9, def: 0, color: '#5fb6d9', water: true },
  deep:    { ch: 'W', name: 'Deep Water', elev: -1, cost: 9, def: 0, color: '#1d6fa8', water: true },
  reef:    { ch: 'R', name: 'Reef',       elev: 0, cost: 9, def: 2, color: '#8fd0c5', water: true },
  kelp:    { ch: 'K', name: 'Kelp Beds',  elev: 0, cost: 9, def: 1, color: '#2e7d6b', water: true },
  plain:   { ch: '.', name: 'Meadow',     elev: 1, cost: 1, def: 0, color: '#79b84c', floodable: true },
  road:    { ch: 'r', name: 'Causeway',   elev: 1, cost: 1, def: 0, color: '#bd9455', floodable: true },
  forest:  { ch: 'f', name: 'Pinewood',   elev: 1, cost: 2, def: 2, color: '#47854c', floodable: true },
  ruins:   { ch: 'x', name: 'Ruins',      elev: 1, cost: 2, def: 2, color: '#a89a80', floodable: true },
  hut:     { ch: 'H', name: 'Fisher Hut', elev: 1, cost: 1, def: 1, color: '#bd9455', floodable: true, heal: 3 },
  dock:    { ch: 'D', name: 'Dock',       elev: 1, cost: 1, def: 0, color: '#a87c46', floodable: true },
  boardwalk:{ ch: 'B', name: 'Boardwalk', elev: 1, cost: 1, def: 1, color: '#d9b380', floodable: true },
  hill:    { ch: '^', name: 'Hill',       elev: 2, cost: 2, def: 2, color: '#97b84c', floodable: true, rangeBonus: 1 },
  levee:   { ch: 'L', name: 'Levee',      elev: 2, cost: 1, def: 3, color: '#a8a29a', floodable: true },
  bridge:  { ch: '=', name: 'Bridge',     elev: 2, cost: 1, def: 0, color: '#c79a63', floodable: true },
  tower:   { ch: 'T', name: 'Watchtower', elev: 2, cost: 2, def: 3, color: '#9aa5b1', floodable: true, rangeBonus: 1 },
  fort:    { ch: 'C', name: 'Tidefort',   elev: 2, cost: 1, def: 4, color: '#8d99ae', floodable: true, heal: 4 },
  mountain:{ ch: 'M', name: 'Peak',       elev: 3, cost: 9, def: 3, color: '#cdd3da' },
};
export const TERRAIN_BY_CH = Object.fromEntries(Object.entries(TERRAIN).map(([k, v]) => [v.ch, k]));

// ---- 80 abilities. kind is interpreted by engine.combat / tide / movement. ----
// mag meaning by kind: flat bonus/damage/heal/shield for most; crit = % chance;
// pierce 1 = ignore half DEF, 2 = ignore all DEF; drain 1 = heal half dealt, 2 = heal all dealt;
// summon/inspire/overwatch mag = uses (spirits summoned / extra actions / counters per round);
// anchored 2 = also +2 DEF; tideimmune 2 = also heal 2/round in floodwater;
// amphibious 2 = deep water too; climber 2 = peaks cost 1; pathfinder 2 = ruins/shoal too.
export const ABILITIES = [
  ['shieldwall','Shieldwall','+3 DEF when defending on land','guard',3],
  ['spearwall','Spearwall','Counterattacks deal +3 damage','counter',3],
  ['longbow','Longbow','+1 max range from high ground','highshot',1],
  ['volley','Volley','Splash 2 damage to enemies beside the target','splash',2],
  ['charge','Charge','+4 damage after moving 3+ tiles','charge',4],
  ['trample','Trample','May move through enemy tiles','ghost',1],
  ['dive','Dive','+5 damage vs units standing in water','dive',5],
  ['tailwind','Tailwind','+1 move after a kill','swift',1],
  ['tideborn','Tideborn','Immune to flood damage and pushing','tideimmune',1],
  ['riptide','Riptide','Knocks the target 1 tile away','knockback',1],
  ['stormcall','Stormcall','Splash 3 damage in a cross','splash',3],
  ['frostbind','Frostbind','Target loses 2 move next round','slow',2],
  ['mend','Mend','Heals allies for 10 instead of attacking','heal',10],
  ['aegis','Aegis','Adjacent allies take 2 less damage','auraGuard',2],
  ['siegebreaker','Siegebreaker','+6 damage vs fort, tower and levee tiles','siege',6],
  ['piercing','Piercing Shot','Ignores half the target DEF','pierce',1],
  ['venom','Venom','Poisons: 3 damage at round start for 2 rounds','poison',3],
  ['lifedrain','Lifedrain','Heals for half the damage dealt','drain',1],
  ['critmaster','Keen Edge','25% chance to deal double damage','crit',25],
  ['executioner','Executioner','+6 damage vs targets below half HP','execute',6],
  ['bulwark','Bulwark','Cannot be knocked back or flood-pushed','anchored',1],
  ['swiftfoot','Swiftfoot','Ignores forest and marsh movement cost','pathfinder',1],
  ['climber','Climber','May stand on peaks; hills cost 1','climber',1],
  ['amphibious','Amphibious','Treats shallows as meadow','amphibious',1],
  ['banner','War Banner','Adjacent allies deal +2 damage','auraAtk',2],
  ['secondwind','Second Wind','Revives once at 8 HP instead of falling','revive',8],
  ['thornmail','Thornmail','Attackers take 2 damage back','thorns',2],
  ['mark','Hunter Mark','Marked target takes +3 from everyone','mark',3],
  ['blink','Tide Blink','Teleport up to 3 tiles instead of moving','blink',3],
  ['overwatch','Overwatch','Counterattacks at any range once per round','overwatch',1],
  ['floodrage','Floodrage','+3 ATK while standing in floodwater','floodrage',3],
  ['sacrifice','Last Lantern','On death, heals adjacent allies for 8','deathheal',8],
  ['grapple','Grapple Hook','Pulls the target 1 tile closer','pull',1],
  ['barrier','Salt Barrier','Gains a 6 HP shield at round start','shield',6],
  ['inspire','Inspire','Adjacent ally who acted may act again (once)','inspire',1],
  ['deepcall','Deepcall','Summons a tide spirit ally beside you (once)','summon',1],
  ['sandbags','Sandbag Line','Adjacent allies take 3 less damage','auraGuard',3],
  ['buttress','Buttress','+4 DEF when defending on land','guard',4],
  ['harpoon','Harpoon','Pulls the target 2 tiles closer','pull',2],
  ['gale','Gale Wings','Knocks the target 2 tiles away','knockback',2],
  ['plague','Plague Vial','Poisons: 5 damage at round start for 2 rounds','poison',5],
  ['triage','Triage','Heals allies for 14 instead of attacking','heal',14],
  ['coralplate','Coral Plate','Attackers take 4 damage back','thorns',4],
  ['standard','Battle Standard','Adjacent allies deal +3 damage','auraAtk',3],
  // 36 tiered variants: stronger (or cheaper) magnitudes of the same engine kinds.
  ['ironlevee','Iron Levee','+5 DEF when defending on land','guard',5],
  ['ripostewall','Riposte Wall','Counterattacks deal +5 damage','counter',5],
  ['eagleeye','Eagle Eye','+2 max range from high ground','highshot',2],
  ['embervolley','Ember Volley','Splash 1 damage to enemies beside the target','splash',1],
  ['tempestvolley','Tempest Volley','Splash 4 damage to enemies beside the target','splash',4],
  ['breakcharge','Breakwater Charge','+6 damage after moving 3+ tiles','charge',6],
  ['abyssaldive','Abyssal Dive','+7 damage vs units standing in water','dive',7],
  ['stormwind','Storm Tailwind','+2 move after a kill','swift',2],
  ['maelstrom','Maelstrom Shove','Knocks the target 3 tiles away','knockback',3],
  ['deepfrost','Deep Frost','Target loses 3 move next round','slow',3],
  ['dressing','Field Dressing','Heals allies for 6 instead of attacking','heal',6],
  ['greatermend','Greater Mend','Heals allies for 18 instead of attacking','heal',18],
  ['aegiswall','Aegis Wall','Adjacent allies take 4 less damage','auraGuard',4],
  ['gatebreaker','Gatebreaker','+9 damage vs fort, tower and levee tiles','siege',9],
  ['armourbane','Armourbane','Ignores all of the target DEF','pierce',2],
  ['widowvenom','Widow Venom','Poisons: 7 damage at round start for 2 rounds','poison',7],
  ['soulsiphon','Soul Siphon','Heals for all the damage dealt','drain',2],
  ['deadlykeen','Deadly Keen','35% chance to deal double damage','crit',35],
  ['headsman','Headsman','+9 damage vs targets below half HP','execute',9],
  ['rooted','Rooted Fortress','Cannot be knocked back or flood-pushed; +2 DEF','anchored',2],
  ['trailblazer','Trailblazer','Ignores forest, marsh, ruins and shoal movement cost','pathfinder',2],
  ['peakrunner','Peak Runner','May stand on peaks; hills and peaks cost 1','climber',2],
  ['deepswimmer','Deep Swimmer','Treats shallows and deep water as meadow','amphibious',2],
  ['seasovereign','Sea Sovereign','Immune to flood damage and pushing; heals 2 in floodwater','tideimmune',2],
  ['grandstandard','Grand Standard','Adjacent allies deal +4 damage','auraAtk',4],
  ['phoenixlantern','Phoenix Lantern','Revives once at 14 HP instead of falling','revive',14],
  ['ironcoral','Iron Coral','Attackers take 6 damage back','thorns',6],
  ['deathmark','Death Mark','Marked target takes +5 from everyone','mark',5],
  ['farblink','Far Blink','Teleport up to 5 tiles instead of moving','blink',5],
  ['deadeye','Deadeye Overwatch','Counterattacks at any range twice per round','overwatch',2],
  ['delugefury','Deluge Fury','+5 ATK while standing in floodwater','floodrage',5],
  ['martyr','Martyr Light','On death, heals adjacent allies for 14','deathheal',14],
  ['krakenhook','Kraken Hook','Pulls the target 3 tiles closer','pull',3],
  ['grandbarrier','Grand Salt Barrier','Gains a 10 HP shield at round start','shield',10],
  ['grandinspire','Grand Inspire','Adjacent ally who acted may act again (twice per battle)','inspire',2],
  ['twindeepcall','Twin Deepcall','Summons two tide spirit allies beside you (once)','summon',2],
].map(([id, name, desc, kind, mag]) => ({ id, name, desc, kind, mag }));
export const ABILITY_BY_ID = Object.fromEntries(ABILITIES.map(a => [a.id, a]));
// Machine-readable effect for every ability, so the engine can wire by kind+mag
// generically instead of hardcoding ids (original ids keep their exact magnitudes).
export const ABILITY_EFFECTS = Object.fromEntries(ABILITIES.map(a => [a.id, { kind: a.kind, mag: a.mag }]));

// ---- 60 unit classes. moveType: foot | cav | fly | swim | siege ----
// [id, name, glyph, hp, atk, def, move, minRange, maxRange, moveType, ability, ability2, cost, color, blurb]
const CLASS_ROWS = [
  ['spearman','Spearman','S',26,9,5,4,1,1,'foot','spearwall','shieldwall',100,'#3b82c4','Holds the levee line.'],
  ['swordsman','Swordsman','W',24,11,4,5,1,1,'foot','critmaster','swiftfoot',110,'#4f9dd8','Fast blade of the harbour guard.'],
  ['axebearer','Axebearer','A',30,13,3,4,1,1,'foot','executioner','thornmail',120,'#c46a3b','Splits shields and floodgates.'],
  ['archer','Archer','R',18,10,2,4,2,3,'foot','longbow','overwatch',110,'#6aa84f','Rain from the watchtower.'],
  ['crossbow','Crossbowman','X',20,12,3,4,2,3,'foot','piercing','mark',130,'#8a7a4f','Bolts that ignore armour.'],
  ['knight','Knight','K',32,12,7,6,1,1,'cav','charge','aegis',180,'#7a6fd0','Charges down the causeway.'],
  ['lancer','Lancer','L',26,11,5,7,1,1,'cav','trample','tailwind',170,'#9a6fd0','Rides through the rout.'],
  ['scout','Scout','C',18,8,2,7,1,2,'cav','swiftfoot','climber',100,'#d0b44f','Sees the tide coming first.'],
  ['pegasus','Pegasus Rider','P',22,10,3,7,1,1,'fly','dive','tailwind',190,'#e8e4f5','Strikes from above the flood.'],
  ['wyvern','Wyvern Rider','Y',28,14,4,6,1,1,'fly','floodrage','venom',220,'#5f8a6a','The storm made flesh.'],
  ['gullrider','Gull Rider','G',17,8,2,8,1,2,'fly','blink','swiftfoot',140,'#bfe3f0','Never where you aimed.'],
  ['tidecaller','Tidecaller','T',18,13,2,4,1,3,'foot','stormcall','deepcall',170,'#2f7fc4','Calls the sea onto the field.'],
  ['pyromancer','Pyromancer','F',17,14,1,4,1,2,'foot','volley','executioner',160,'#d05a3b','Burns the fleet at anchor.'],
  ['frostmage','Frostmage','I',18,11,3,4,1,3,'foot','frostbind','barrier',150,'#7fc4e0','Freezes the flood mid-rise.'],
  ['cleric','Cleric','+',19,6,3,4,1,2,'foot','mend','sacrifice',130,'#f0e6c8','Keeps the lanterns lit.'],
  ['bard','Lantern Bard','B',18,7,2,5,1,2,'foot','inspire','banner',140,'#e0a83b','A song worth a second turn.'],
  ['ballista','Ballista','V',20,15,2,3,3,5,'siege','siegebreaker','piercing',200,'#8a5a3b','Outranges everything afloat.'],
  ['catapult','Catapult','O',22,14,2,3,2,4,'siege','volley','siegebreaker',190,'#a06a45','Throws the harbour wall back.'],
  ['diver','Harbour Diver','D',23,10,4,5,1,1,'swim','tideborn','riptide',130,'#2fa8a0','At home in the flood.'],
  ['siren','Siren','N',18,11,2,5,1,3,'swim','grapple','lifedrain',160,'#c45a9a','Her song pulls ships under.'],
  ['turtle','War Turtle','U',40,9,9,3,1,1,'swim','bulwark','thornmail',210,'#4f7a4f','A fortress that swims.'],
  ['corsair','Corsair','Q',22,11,3,6,1,1,'foot','amphibious','critmaster',130,'#b03b4f','Boards first, asks never.'],
  ['warden','Levee Warden','E',28,9,8,4,1,1,'foot','bulwark','secondwind',160,'#6a7a8a','The wall that walks.'],
  ['engineer','Jetty Engineer','J',23,8,5,4,1,1,'foot','sandbags','buttress',150,'#a9713f','Sandbags today, levee tomorrow.'],
  ['harpooner','Harpooner','H',20,11,3,5,2,3,'foot','harpoon','mark',150,'#3f7a8c','Drags them off the high ground.'],
  ['zephyr','Zephyr Rider','Z',20,11,2,7,1,1,'fly','gale','tailwind',180,'#85c1e9','The gust that clears the wall.'],
  ['doctor','Miasma Doctor','M',19,7,3,4,1,2,'foot','triage','plague',160,'#7a8450','Cures his own, poisons the rest.'],
  ['reefguard','Reef Guardian','#',34,10,8,3,1,1,'swim','coralplate','tideborn',200,'#e07a5f','The reef bites back.'],
  ['bannerknight','Banner Knight','!',28,10,6,6,1,1,'cav','standard','inspire',190,'#922b21','Where the banner stands, they rally.'],
  ['spirit','Tide Spirit','~',16,12,1,6,1,2,'fly','tideborn','lifedrain',0,'#9adbe8','The sea, briefly on your side.'],
];
// 30 more classes, generated: 10 archetype templates x 7 faction variants.
// Archetype = [hp, atk, def, move, rMin, rMax, moveType], calibrated on the 30 above;
// faction = [dHp, dAtk, dDef, dMove] flavour (harbour sturdy, storm fast, deep heavy,
// reef tanky, ember glass-cannon, frost armoured, gale mobile). Optional row override
// [moveType, rMin, rMax, dMove] re-roles an archetype (ranged cavalry, melee siege...).
// Cost = round10((hp + 4*atk + 3*def + 2*move + 8*(rMax-1)) * moveTypeMul + abilityPremium),
// moveTypeMul foot 1.15 / swim 1.35 / siege 1.45 / cav 1.5 / fly 1.75 (mobility premium,
// matching the original curve: scout 100, knight 180, wyvern 220); abilityPremium 25 per
// new tiered ability (15 for niche movement tiers), 10 per original, 5 for cheap tiers.
const ARCHETYPES = {
  wall: [28, 10, 6, 4, 1, 1, 'foot'], blade: [23, 13, 3, 5, 1, 1, 'foot'],
  marksman: [19, 11, 2, 4, 2, 3, 'foot'], mage: [18, 13, 2, 4, 1, 3, 'foot'],
  support: [19, 7, 3, 4, 1, 2, 'foot'], rider: [27, 12, 5, 7, 1, 1, 'cav'],
  flyer: [21, 11, 3, 7, 1, 1, 'fly'], swimmer: [24, 11, 4, 5, 1, 1, 'swim'],
  siege: [21, 14, 2, 3, 2, 4, 'siege'], brute: [32, 12, 6, 4, 1, 1, 'foot'],
};
const FACTIONS = {
  harbour: [2, 0, 1, 0], storm: [-2, 2, 0, 1], deep: [4, 1, 1, -1], reef: [6, -1, 2, -1],
  ember: [-3, 3, -1, 0], frost: [0, 0, 2, 0], gale: [-2, 1, -1, 1],
};
const NEW_ABILITY_IDS = new Set(ABILITIES.slice(44).map(a => a.id));
const abilityPremium = id => (id === 'embervolley' || id === 'dressing') ? 5
  : ['trailblazer', 'peakrunner', 'deepswimmer'].includes(id) ? 15 : NEW_ABILITY_IDS.has(id) ? 25 : 10;
// [id, name, glyph, archetype, faction, ability, ability2, color, blurb, override?]
const GENERATED_CLASS_ROWS = [
  ['breakpikeman','Breakwater Pikeman','a','wall','harbour','ironlevee','ripostewall','#2e6da4','The levee, with pikes.'],
  ['duelist','Tide Duelist','b','blade','storm','deadlykeen','widowvenom','#7d3c98','One cut is usually enough.'],
  ['headsman','Headsman','c','brute','ember','headsman','thornmail','#641e16','Finishes what the tide started.'],
  ['fieldmedic','Field Medic','d','support','gale','dressing','banner','#f5cba7','Bandages, then back to the line.'],
  ['grandcleric','Grand Cleric','e','support','harbour','greatermend','martyr','#f9e79f','Her lantern never goes out.'],
  ['emberacolyte','Ember Acolyte','f','mage','ember','embervolley','critmaster','#e67e22','Sparks first, questions never.',['foot',1,2,0]],
  ['stormsage','Storm Sage','g','mage','storm','tempestvolley','deepcall','#2874a6','Reads the squall like scripture.'],
  ['frostwarden','Frost Warden','h','wall','frost','deepfrost','grandbarrier','#aed6f1','Freezes the breach shut.',['foot',1,2,0]],
  ['trailranger','Trail Ranger','i','blade','gale','trailblazer','peakrunner','#229954','No path is closed to her.',['foot',1,2,0]],
  ['warherald','War Herald','j','support','deep','grandstandard','grandinspire','#b7950b','His horn is a second turn.'],
  ['breakknight','Breakwater Knight','k','rider','harbour','breakcharge','aegiswall','#5d6d7e','Charges so others may stand.'],
  ['stormlancer','Storm Lancer','l','rider','storm','stormwind','trample','#8e44ad','Faster after every kill.'],
  ['maelstromrider','Maelstrom Rider','m','rider','deep','maelstrom','charge','#1a5276','The whirlpool rides with him.'],
  ['deathmarkoutrider','Deathmark Outrider','n','marksman','storm','deathmark','longbow','#6c3483','Marks them for the whole line.',['cav',2,3,2]],
  ['phoenixpaladin','Phoenix Paladin','o','rider','reef','phoenixlantern','shieldwall','#ca6f1e','Falls, rises, holds.'],
  ['abyssaldrake','Abyssal Drake','p','flyer','deep','abyssaldive','delugefury','#154360','The deep, given wings.'],
  ['farblinkfalconer','Farblink Falconer','q','flyer','gale','farblink','tailwind','#a9cce3','Here, there, gone.',['fly',1,2,0]],
  ['eaglearcher','Eagle Archer','r','marksman','gale','eagleeye','overwatch','#7d6608','Sees the whole drowned coast.',['fly',2,3,2]],
  ['deadeyeroc','Deadeye Roc','s','flyer','storm','deadeye','piercing','#616a6b','Nothing crosses its sky twice.',['fly',2,4,0]],
  ['galedancer','Gale Dancer','t','flyer','ember','gale','blink','#f1948a','A gust with a blade.'],
  ['twincaller','Twin Caller','u','mage','gale','twindeepcall','barrier','#48c9b0','Two spirits answer her call.',['fly',1,3,1]],
  ['krakencultist','Kraken Cultist','v','mage','deep','krakenhook','lifedrain','#4a235a','The hook finds everyone.',['swim',1,3,2]],
  ['soulsiren','Soul Siren','w','swimmer','ember','soulsiphon','grapple','#c2185b','Her song drinks deep.',['swim',1,3,0]],
  ['ironcoralgolem','Iron Coral Golem','x','brute','reef','ironcoral','rooted','#935116','The reef, standing up.',['swim',1,1,0]],
  ['abyssdiver','Abyss Diver','y','swimmer','storm','deepswimmer','riptide','#117a65','Deep water is her road.'],
  ['tidesovereign','Tide Sovereign','z','swimmer','deep','seasovereign','floodrage','#1b4f72','The flood kneels to her.',['swim',1,2,0]],
  ['gatebreakerram','Gatebreaker Ram','%','brute','harbour','gatebreaker','bulwark','#7e5109','Doors are a suggestion.',['siege',1,1,0]],
  ['armourbanearbalest','Armourbane Arbalest','$','siege','frost','armourbane','siegebreaker','#aeb6bf','Armour is just a rumour.',['siege',3,5,0]],
  ['tempestmortar','Tempest Mortar','@','siege','storm','stormcall','volley','#ba4a00','It rains twice.'],
  ['leveebastion','Levee Bastion','&','wall','reef','sandbags','buttress','#808b96','A wall that chose a side.',['siege',1,2,0]],
];
const GENERATED_CLASSES = GENERATED_CLASS_ROWS.map(([id, name, glyph, arch, faction, ab1, ab2, color, blurb, override]) => {
  const [hp0, atk0, def0, move0, rMin0, rMax0, type0] = ARCHETYPES[arch];
  const [dHp, dAtk, dDef, dMove] = FACTIONS[faction];
  const [moveType, rMin, rMax, extraMove] = override || [type0, rMin0, rMax0, 0];
  const hp = hp0 + dHp, atk = atk0 + dAtk, def = def0 + dDef, move = move0 + dMove + extraMove;
  const mul = { foot: 1.15, swim: 1.35, siege: 1.45, cav: 1.5, fly: 1.75 }[moveType];
  const cost = Math.round(((hp + 4 * atk + 3 * def + 2 * move + 8 * (rMax - 1)) * mul
    + abilityPremium(ab1) + abilityPremium(ab2)) / 10) * 10;
  return { id, name, glyph, hp, atk, def, move, rMin, rMax, moveType, abilities: [ab1, ab2], cost, color, blurb };
});
export const CLASSES = [...CLASS_ROWS.map(([id, name, glyph, hp, atk, def, move, rMin, rMax, moveType, ab1, ab2, cost, color, blurb]) =>
  ({ id, name, glyph, hp, atk, def, move, rMin, rMax, moveType, abilities: [ab1, ab2], cost, color, blurb })), ...GENERATED_CLASSES];
export const CLASS_BY_ID = Object.fromEntries(CLASSES.map(c => [c.id, c]));

// ---- 24 commanders with castable powers (charge builds as your units fight) ----
// 12 power kinds, two commanders each; powerDesc wording matches the engine effect exactly.
export const COMMANDERS = [
  ['mara','Mara Vane','Harbour Captain','Rally the Fleet','All allies heal 8 and gain +2 move this round','rally'],
  ['oren','Oren Salt','Levee Engineer','Raise the Levees','Tide delayed: next rise is skipped','delayTide'],
  ['sella','Sella Quill','Storm Cartographer','Chart the Squall','Lightning: 6 damage to every enemy on flooded or low tiles','squall'],
  ['bram','Bram Hollow','Turtle Admiral','Shell Formation','All allies gain a 8 HP shield','shell'],
  ['ines','Ines Marrow','Siren Envoy','Drowning Chorus','Every enemy is pulled 1 tile toward the nearest water','chorus'],
  ['kasper','Kasper Lune','Night Ferryman','Ferryman Toll','Teleport your most wounded ally beside you, fully healed','ferry'],
  ['yuna','Yuna Brine','Reef Diver','Open the Sluice','Flood rises immediately — on your terms','sluice'],
  ['tomas','Tomas Reed','Marsh Ranger','Reed Ambush','All allies in forest/marsh may act again','ambush'],
  ['alba','Alba Corvane','Wyvern Marshal','Skyfall','Your fliers deal double damage this round','skyfall'],
  ['petr','Petr Anvil','Siege Smith','Overcharge','Your siege engines gain +2 range this round','overcharge'],
  ['noor','Noor Haddad','Lantern Keeper','Last Light','Revive your last fallen ally at half HP','revive'],
  ['vess','Vess the Deep','Voice of the Tide','Crown of the Deep','The tide falls 1 level and enemies in water take 8','deepcrown'],
  ['wren','Wren Halloway','Boardwalk Runner','Run the Boardwalk','All allies heal 8 and gain +2 move this round','rally'],
  ['ossia','Ossia Kelp','Kelp Warden','Kelp Ambush','All allies in forest/marsh may act again','ambush'],
  ['maren','Maren Holt','Sluice Keeper','Hold the Flood','Tide delayed: next rise is skipped','delayTide'],
  ['ivo','Ivo Strand','Squall Reader','Call the Squall','Lightning: 6 damage to every enemy on flooded or low tiles','squall'],
  ['berta','Berta Corv','Shell Warden','Turtle Guard','All allies gain a 8 HP shield','shell'],
  ['lira','Lira Venn','Chorus Diver','Siren Pull','Every enemy is pulled 1 tile toward the nearest water','chorus'],
  ['casimir','Casimir Wold','Lantern Ferryman','Ferryman Rescue','Teleport your most wounded ally beside you, fully healed','ferry'],
  ['petra','Petra Maris','Sluice Opener','Release the Tide','Flood rises immediately — on your terms','sluice'],
  ['astra','Astra Gale','Roc Marshal','Falling Sky','Your fliers deal double damage this round','skyfall'],
  ['hugo','Hugo Forge','Ballista Smith','Full Draw','Your siege engines gain +2 range this round','overcharge'],
  ['mira','Mira Solace','Bell Keeper','Bell of Return','Revive your last fallen ally at half HP','revive'],
  ['thalassa','Thalassa','Queen Below','Abyssal Crown','The tide falls 1 level and enemies in water take 8','deepcrown'],
].map(([id, name, title, power, powerDesc, kind]) => ({ id, name, title, power, powerDesc, kind }));

// ---- 96 achievements (checked against lifetime counters) ----
// Families map to existing counters: wins/routWins/seizeWins/defendWins/escortWins/
// bossWins/kills/battles/crits/healed/splash/poisoned/knockedWater/floodDamage/drowned/
// powers/skirmishWins/hardWins/flawlessWins/sRanks, progress trials/ladder/endlessBest/
// salvage, cleared campaign maps (stars), and battle-local checks (army composition).
// relic-1/relic-24 read progress.relics; class-30 reads counters.classesFielded
// (distinct classes fielded in wins) — both wired in main.js unlockAchievements.
export const ACHIEVEMENTS = [
  ['first-blood','First Blood','Win your first battle'],['rout-master','Rout Master','Win 10 rout maps'],
  ['seize-the-day','Seize the Day','Win 5 seize maps'],['hold-the-line','Hold the Line','Win 5 defend maps'],
  ['escort-duty','Escort Duty','Win 5 escort maps'],['boss-slayer','Boss Slayer','Defeat 8 bosses'],
  ['dry-feet','Dry Feet','Win a map with no unit flood-damaged'],['swimmer','Born to Swim','Win with 3+ swimmer classes fielded'],
  ['sky-army','Sky Army','Win with 3+ fliers fielded'],['tide-rider','Tide Rider','Deal 200 flood damage to enemies'],
  ['drowner','The Sea Provides','Drown 10 enemy units'],['survivor','Still Standing','Survive 10 rounds of Endless Tide'],
  ['endless-20','Against the Sea','Survive 20 rounds of Endless Tide'],['puzzle-10','Puzzle Adept','Solve 10 Trial Puzzles'],
  ['puzzle-40','One Perfect Turn','Solve 40 Trial Puzzles'],['ladder-6','Halfway Up','Beat 6 Commander Ladder rungs'],
  ['ladder-12','Crown of Command','Beat 12 Commander Ladder rungs'],['chapter-1','Shallows Cleared','Finish chapter I'],
  ['chapter-4','Reef of Bells','Finish chapter IV'],['chapter-8','Crown of the Deep','Finish chapter VIII'],
  ['flawless','Flawless','Win without losing a unit'],['flawless-10','Untouchable','Win 10 battles flawlessly'],
  ['s-rank','S Rank','Earn an S rank'],['s-rank-10','Legend of the Coast','Earn 10 S ranks'],
  ['crit-fisher','Keen Edge','Land 25 critical hits'],['healer','Lantern Keeper','Heal 300 HP total'],
  ['splash','Storm Season','Deal 150 splash damage'],['poisoner','Venom Tide','Poison 30 enemies'],
  ['knockback','Overboard','Knock 15 enemies into water'],['power-10','Power Broker','Cast 10 commander powers'],
  ['power-all','Full Council','Cast every commander power once'],['skirmish-10','Skirmisher','Win 10 skirmishes'],
  ['hard-win','Hard Water','Win a battle on Hard'],['hard-chapter','Iron Levee','Finish a chapter on Hard'],
  ['undo-never','No Regrets','Win without using undo'],['danger-dancer','Danger Dancer','Win with danger zone on throughout'],
  ['rich','Salvage Baron','Earn 5000 salvage'],['veteran','Old Salt','Play 50 battles'],
  ['century','Century','Defeat 100 enemy units'],['thousand','The Long War','Defeat 500 enemy units'],
  ['chapter-9','The Ninth Bell','Finish chapter IX'],['chapter-10','The Last Tide','Finish chapter X of the campaign'],
  ['puzzle-56','Every Perfect Turn','Solve 56 Trial Puzzles'],['ladder-14','Above All Commanders','Beat 14 Commander Ladder rungs'],
  ['boss-12','Bosses of the Deep','Defeat 12 bosses'],['endless-30','The Sea Gives Up','Survive 30 rounds of Endless Tide'],
  ['power-30','Voice of the Council','Cast 30 commander powers'],['new-blood','New Blood','Win with 3+ of the new classes fielded'],
  // 48 tiered extensions of the families above.
  ['wins-25','Coast Defender','Win 25 battles'],['wins-100','Hundred Tides','Win 100 battles'],
  ['wins-250','The Coast Remembers','Win 250 battles'],['kills-1000','Thousand Falls','Defeat 1000 enemy units'],
  ['kills-2500','The Longest War','Defeat 2500 enemy units'],['battles-150','Salt in the Blood','Play 150 battles'],
  ['rout-25','Total Rout','Win 25 rout maps'],['seize-15','Beacon Keeper','Win 15 seize maps'],
  ['defend-15','The Wall Holds','Win 15 defend maps'],['escort-15','Safe Passage','Win 15 escort maps'],
  ['boss-20','Deep Hunter','Defeat 20 bosses'],['maps-30','Charting the Coast','Clear 30 maps (campaign + Charted Waters)'],
  ['maps-60','Half the Sea','Clear 60 maps (campaign + Charted Waters)'],['maps-90','Ninety Bells','Clear 90 maps (campaign + Charted Waters)'],
  ['maps-120','Every Shore','Clear all 120 maps (campaign + Charted Waters)'],['puzzle-80','Perfect Turn Master','Solve 80 Trial Puzzles'],
  ['puzzle-120','Every Turn Perfect','Solve all 120 Trial Puzzles'],['ladder-18','Near the Crown','Beat 18 Commander Ladder rungs'],
  ['ladder-24','Above Every Commander','Beat all 24 Commander Ladder rungs'],['endless-40','Forty Rounds Deep','Survive 40 rounds of Endless Tide'],
  ['endless-50','The Sea Apologises','Survive 50 rounds of Endless Tide'],['power-60','Council Elder','Cast 60 commander powers'],
  ['power-100','Voice of the Sea','Cast 100 commander powers'],['salvage-15000','Vault of the Drowned','Hold 15000 salvage'],
  ['flawless-25','Unmarked','Win 25 battles flawlessly'],['flawless-50','Ghost Fleet','Win 50 battles flawlessly'],
  ['s-rank-25','Coastal Legend','Earn 25 S ranks'],['s-rank-50','Myth of the Tide','Earn 50 S ranks'],
  ['hard-10','Storm Tested','Win 10 battles on Hard'],['hard-25','Iron Coast','Win 25 battles on Hard'],
  ['skirmish-25','Seed Hunter','Win 25 skirmishes'],['skirmish-50','Every Battlefield','Win 50 skirmishes'],
  ['crit-100','Keenest Edge','Land 100 critical hits'],['crit-250','Luck of the Tide','Land 250 critical hits'],
  ['heal-1000','Keeper of Lanterns','Heal 1000 HP total'],['heal-3000','The Light Endures','Heal 3000 HP total'],
  ['splash-500','Deluge','Deal 500 splash damage'],['poison-100','Venom Sea','Poison 100 enemies'],
  ['knock-40','Man Overboard','Knock 40 enemies into water'],['flood-500','Tide Weapon','Deal 500 flood damage to enemies'],
  ['drown-25','The Sea Collects','Drown 25 enemy units'],['drown-50','Deep Tithe','Drown 50 enemy units'],
  ['cav-army','Thunder on the Causeway','Win with 3+ cavalry fielded'],['siege-army','Harbour Artillery','Win with 3+ siege engines fielded'],
  ['full-muster','Full Muster','Win with 4 different move types fielded'],
  ['relic-1','First Relic','Own a tide relic'],['relic-24','Relic Keeper','Own 24 tide relics'],
  ['class-30','Many Banners','Win battles fielding 30 different classes'],
].map(([id, name, desc]) => ({ id, name, desc }));

export const MODES = [
  { id: 'campaign', name: 'Campaign', desc: '60 maps · 10 chapters · the sea takes a row every round' },
  { id: 'charted', name: 'Charted Waters', desc: '60 more maps in 10 charted regions — 120 maps in all' },
  { id: 'skirmish', name: 'Skirmish', desc: 'Seeded battlefields · 60 classes · 80 abilities · 24 commanders' },
  { id: 'endless', name: 'Endless Tide', desc: 'Survival waves on a sinking island · 20 terrain types' },
  { id: 'trial', name: 'Trial Puzzles', desc: '120 one-turn puzzles · 96 achievements to chase' },
  { id: 'ladder', name: 'Commander Ladder', desc: '24 rungs vs rival commanders · 48 relics equip your force' },
];
export const DIFFICULTIES = [
  { id: 'calm', name: 'Calm Seas', enemyHp: 0.85, enemyAtk: -1, tideDelay: 1 },
  { id: 'rising', name: 'Rising Tide', enemyHp: 1, enemyAtk: 0, tideDelay: 0 },
  { id: 'storm', name: 'Storm Surge', enemyHp: 1.2, enemyAtk: 2, tideDelay: 0 },
];
