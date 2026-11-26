import type { Difficulty, SuitUpgrades, WeaponDef, WeaponId, WeaponState } from './types';

export const WEAPON_LIST: WeaponDef[] = [
  {
    id: 'pistol',
    slot: 1,
    name: 'M9 Tactical Pistol',
    shortName: 'M9 Pistol',
    description: 'Reliable sidearm with infinite cells and crisp precision.',
    unlockCost: 0,
    baseDamage: 44,
    baseFireRate: 5.4,
    baseMagSize: 20,
    baseReloadTime: 0.85,
    pellets: 1,
    spread: 0.015,
    knockback: 2.8,
    explosiveRadius: 0.9,
    piercing: false,
    infiniteReserve: true,
    startReserve: 999,
    color: '#ff4d4d',
  },
  {
    id: 'shotgun',
    slot: 2,
    name: 'Scatter Plasma Shotgun',
    shortName: 'Scattergun',
    description: 'Fires 7 superheated plasma pellets that scatter alien packs.',
    unlockCost: 120,
    baseDamage: 18,
    baseFireRate: 1.5,
    baseMagSize: 8,
    baseReloadTime: 1.25,
    pellets: 7,
    spread: 0.14,
    knockback: 6.5,
    explosiveRadius: 1.2,
    piercing: false,
    infiniteReserve: false,
    startReserve: 48,
    color: '#ff6b2b',
  },
  {
    id: 'rifle',
    slot: 3,
    name: 'Pulse Assault Rifle',
    shortName: 'Pulse Rifle',
    description: 'High-velocity automatic carbine built for sustained swarm clearing.',
    unlockCost: 220,
    baseDamage: 26,
    baseFireRate: 9.2,
    baseMagSize: 36,
    baseReloadTime: 1.15,
    pellets: 1,
    spread: 0.035,
    knockback: 2.2,
    explosiveRadius: 0.85,
    piercing: false,
    infiniteReserve: false,
    startReserve: 180,
    color: '#f97316',
  },
  {
    id: 'railgun',
    slot: 4,
    name: 'Hyper-Rail Carbine',
    shortName: 'Hyper-Rail',
    description: 'Piercing crimson particle lance that punches through entire rows.',
    unlockCost: 340,
    baseDamage: 95,
    baseFireRate: 2.1,
    baseMagSize: 10,
    baseReloadTime: 1.35,
    pellets: 1,
    spread: 0.004,
    knockback: 7.5,
    explosiveRadius: 1.8,
    piercing: true,
    infiniteReserve: false,
    startReserve: 45,
    color: '#ef4444',
  },
  {
    id: 'nova',
    slot: 5,
    name: 'Red Nova Launcher',
    shortName: 'Red Nova',
    description: 'Detonates heavy crimson plasma warheads, scattering everything nearby.',
    unlockCost: 480,
    baseDamage: 155,
    baseFireRate: 1.35,
    baseMagSize: 6,
    baseReloadTime: 1.45,
    pellets: 1,
    spread: 0.01,
    knockback: 12.0,
    explosiveRadius: 4.2,
    piercing: false,
    infiniteReserve: false,
    startReserve: 30,
    color: '#dc2626',
  },
];

export const WEAPONS_BY_ID: Record<WeaponId, WeaponDef> = {
  pistol: WEAPON_LIST[0],
  shotgun: WEAPON_LIST[1],
  rifle: WEAPON_LIST[2],
  railgun: WEAPON_LIST[3],
  nova: WEAPON_LIST[4],
};

export function createInitialWeapons(): Record<WeaponId, WeaponState> {
  return {
    pistol: { id: 'pistol', unlocked: true, level: 1, mag: 20, reserve: 999 },
    shotgun: { id: 'shotgun', unlocked: false, level: 1, mag: 8, reserve: 48 },
    rifle: { id: 'rifle', unlocked: false, level: 1, mag: 36, reserve: 180 },
    railgun: { id: 'railgun', unlocked: false, level: 1, mag: 10, reserve: 45 },
    nova: { id: 'nova', unlocked: false, level: 1, mag: 6, reserve: 30 },
  };
}

export function getWeaponStats(def: WeaponDef, level: number, difficulty: Difficulty) {
  const lvlMult = 1 + (level - 1) * 0.24;
  const diffDmgMult = difficulty === 'cadet' ? 1.35 : difficulty === 'tactical' ? 1.15 : 1.0;
  return {
    damage: Math.round(def.baseDamage * lvlMult * diffDmgMult),
    fireRate: def.baseFireRate * (1 + (level - 1) * 0.1),
    magSize: Math.round(def.baseMagSize * (1 + (level - 1) * 0.2)),
    reloadTime: Math.max(0.45, def.baseReloadTime * Math.pow(0.9, level - 1)),
    explosiveRadius: def.explosiveRadius * (1 + (level - 1) * 0.12),
    knockback: def.knockback * (1 + (level - 1) * 0.12),
  };
}

export function getWeaponUpgradeCost(level: number): number {
  return 90 + (level - 1) * 85;
}

export function getSuitUpgradeCost(level: number): number {
  return 100 + (level - 1) * 90;
}

export function getPlayerMaxStats(suit: SuitUpgrades) {
  return {
    maxHp: 120 + (suit.armorLevel - 1) * 35,
    maxShield: 80 + (suit.armorLevel - 1) * 30,
    shieldRegenRate: 8 + (suit.naniteLevel - 1) * 4.5,
    moveSpeedMult: 1 + (suit.mobilityLevel - 1) * 0.1,
    blastMult: 1 + (suit.mobilityLevel - 1) * 0.12,
  };
}
