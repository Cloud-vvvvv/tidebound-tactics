// Tidebound Tactics — 48 tide relics (items bought with salvage, equipped per unit).
// Every effect is machine-readable: effect = { kind, mag } or { kind: 'grantAbility', ability }.
// Wiring vocabulary (same kinds as abilities where possible):
//   stat kinds atk/def/hp/move/range: flat bonus while equipped (apply at unit creation);
//   combat kinds crit/thorns/shield/guard/splash/poison/knockback/slow/mark/auraAtk/
//   auraGuard/execute/siege/swift: same meaning+mag as the ability kind of that name;
//   healOnKill: heal mag HP when this unit kills; floodImmune: no flood damage/push;
//   healInFlood: heal mag HP at round start while standing in floodwater;
//   grantAbility: unit gains that ability id (see ABILITIES in data-classes.js).
// Rarity tiers: common 16 · rare 16 · epic 10 · legendary 6. Cost is in salvage.
// Suggested equip rule: one relic per slot (weapon/armour/boots/charm/banner) per unit.

// [id, name, rarity, slot, effect, cost, desc] — effect 'kind:mag' or 'grant:abilityId'
const ITEM_ROWS = [
  // common
  ['rustyharpoon','Rusty Harpoon','common','weapon','atk:1',120,'+1 ATK'],
  ['saltedleather','Salted Leather','common','armour','def:1',120,'+1 DEF'],
  ['harbourrations','Harbour Rations','common','charm','hp:5',100,'+5 max HP'],
  ['tideboots','Tide Boots','common','boots','move:1',180,'+1 move'],
  ['shellbuckler','Shell Buckler','common','armour','shield:3',160,'Gains a 3 HP shield at round start'],
  ['leechcharm','Leech Charm','common','charm','healOnKill:2',200,'Heals 2 HP on a kill'],
  ['keenhook','Keen Hook','common','weapon','crit:10',180,'10% chance to deal double damage'],
  ['barnacleplate','Barnacle Plate','common','armour','thorns:1',150,'Attackers take 1 damage back'],
  ['sandbagvest','Sandbag Vest','common','armour','guard:2',140,'+2 DEF when defending on land'],
  ['emberflask','Ember Flask','common','weapon','splash:1',160,'Splash 1 damage to enemies beside the target'],
  ['venomvial','Venom Vial','common','weapon','poison:2',170,'Poisons: 2 damage at round start for 2 rounds'],
  ['gustfan','Gust Fan','common','charm','knockback:1',150,'Knocks the target 1 tile away'],
  ['frostchain','Frost Chain','common','weapon','slow:1',160,'Target loses 1 move next round'],
  ['huntersbell','Hunter Bell','common','charm','mark:2',170,'Marked target takes +2 from everyone'],
  ['drycharm','Dry Charm','common','charm','floodImmune:1',220,'Immune to flood damage and pushing'],
  ['rationbanner','Ration Banner','common','banner','auraAtk:1',200,'Adjacent allies deal +1 damage'],
  // rare
  ['captainsharpoon',"Captain's Harpoon",'rare','weapon','atk:2',380,'+2 ATK'],
  ['leviathanplate','Leviathan Plate','rare','armour','def:2',380,'+2 DEF'],
  ['whalerations','Whale Rations','rare','charm','hp:10',320,'+10 max HP'],
  ['stormboots','Storm Boots','rare','boots','swift:1',300,'+1 move after a kill'],
  ['longglass','Long Glass','rare','charm','range:1',480,'+1 max range'],
  ['aegisshell','Aegis Shell','rare','armour','shield:6',420,'Gains a 6 HP shield at round start'],
  ['bloodtidecharm','Bloodtide Charm','rare','charm','healOnKill:4',450,'Heals 4 HP on a kill'],
  ['duelistblade','Duelist Blade','rare','weapon','crit:20',450,'20% chance to deal double damage'],
  ['coralcuirass','Coral Cuirass','rare','armour','thorns:3',400,'Attackers take 3 damage back'],
  ['leveeplate','Levee Plate','rare','armour','guard:4',420,'+4 DEF when defending on land'],
  ['stormflask','Storm Flask','rare','weapon','splash:3',460,'Splash 3 damage to enemies beside the target'],
  ['widowvial','Widow Vial','rare','weapon','poison:5',480,'Poisons: 5 damage at round start for 2 rounds'],
  ['maelstromfan','Maelstrom Fan','rare','charm','knockback:2',440,'Knocks the target 2 tiles away'],
  ['deepfrostchain','Deep Frost Chain','rare','weapon','slow:2',440,'Target loses 2 move next round'],
  ['deathbell','Death Bell','rare','charm','mark:4',500,'Marked target takes +4 from everyone'],
  ['tideward','Tide Ward','rare','charm','healInFlood:3',420,'Heals 3 HP at round start in floodwater'],
  // epic
  ['krakenharpoon','Kraken Harpoon','epic','weapon','atk:3',800,'+3 ATK'],
  ['dragonscale','Dragonscale','epic','armour','def:3',800,'+3 DEF'],
  ['heartofthedeep','Heart of the Deep','epic','charm','hp:16',700,'+16 max HP'],
  ['windwalkers','Windwalkers','epic','boots','move:2',950,'+2 move'],
  ['spotterbanner','Spotter Banner','epic','banner','range:1',850,'+1 max range'],
  ['grandaegis','Grand Aegis','epic','armour','shield:10',900,'Gains a 10 HP shield at round start'],
  ['soulharvest','Soul Harvest','epic','charm','healOnKill:7',900,'Heals 7 HP on a kill'],
  ['executionersaxe',"Executioner's Axe",'epic','weapon','execute:6',850,'+6 damage vs targets below half HP'],
  ['siegehammer','Siege Hammer','epic','weapon','siege:6',850,'+6 damage vs fort, tower and levee tiles'],
  ['aegisbanner','Aegis Banner','epic','banner','auraGuard:3',900,'Adjacent allies take 3 less damage'],
  // legendary
  ['crownofdeep','Crown of the Deep','legendary','charm','grant:seasovereign',1800,'Grants Sea Sovereign: immune to flood, heals in floodwater'],
  ['twinlantern','Twin Lantern','legendary','charm','grant:twindeepcall',2000,'Grants Twin Deepcall: summons two tide spirits (once)'],
  ['armourbaneedge','Armourbane Edge','legendary','weapon','grant:armourbane',1600,'Grants Armourbane: ignores all of the target DEF'],
  ['keenestedge','Keenest Edge','legendary','weapon','grant:deadlykeen',1500,'Grants Deadly Keen: 35% chance to deal double damage'],
  ['tridentoftides','Trident of Tides','legendary','weapon','atk:4',1800,'+4 ATK'],
  ['hullofthefirstship','Hull of the First Ship','legendary','armour','hp:24',1600,'+24 max HP'],
];

export const ITEMS = ITEM_ROWS.map(([id, name, rarity, slot, effect, cost, desc]) => {
  const [kind, value] = effect.split(':');
  return {
    id, name, rarity, slot, cost, desc,
    effect: kind === 'grant' ? { kind: 'grantAbility', ability: value } : { kind, mag: Number(value) },
  };
});
export const ITEM_BY_ID = Object.fromEntries(ITEMS.map(i => [i.id, i]));
