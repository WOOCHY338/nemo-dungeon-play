import { config, profiles } from './balance-config.js';

export function rng(seed) {
  let s = seed >>> 0;
  return () => { s += 0x6D2B79F5; let t = s; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}
export const xpRequired = (level, c = config) => c.xp.base + c.xp.perLevel * (level - 1);
export function levelFor(xp, c = config) {
  let level = 1;
  while (level < c.maxLevel && xp >= xpRequired(level, c)) xp -= xpRequired(level++, c);
  return level;
}
export function damage(raw, armor, c = config) { return Math.max(1, raw * (1 - Math.min(c.armorCap, armor / (armor + c.armorDenominator)))); }
export function stats(level, gear, weapon = 'sword', c = config) {
  if (!Number.isInteger(level) || level < 1 || level > c.maxLevel || !c.weapons[weapon] || gear.length !== 6 || gear.some(g=>!Number.isInteger(g)||g<0||g>(c.upgrade?.level.length??c.tiers.length))) throw new RangeError('Invalid level, weapon or six equipment tiers.');
  const w = c.weapons[weapon];
  // Weapon scaling retains comparable DPS across different attack intervals.
  return { maxHp: c.hp.base + c.hp.perLevel * (level - 1),
    attack: (w.damage + (c.attackPerLevel * (level - 1) + c.gearAttack * gear[0]) * w.interval / c.weapons.sword.interval) * (c.attackMultiplier??1) * (w.power??1),
    interval: w.interval, armor: 2 + gear.slice(1).reduce((a, b) => a + b * c.gearArmor, 0), cost: w.cost };
}
