export type GamePhase =
  | 'LOADING'
  | 'STORY'
  | 'TITLE'
  | 'PLAYING'
  | 'PAUSED'
  | 'UPGRADE'
  | 'SECTOR_CLEAR'
  | 'ENDING'
  | 'VICTORY'
  | 'GAME_OVER';

export type Difficulty = 'cadet' | 'tactical' | 'nightmare';

export type ControlMode = 'mobile' | 'computer';

export type WeaponId = 'pistol' | 'shotgun' | 'rifle' | 'railgun' | 'nova';

export interface WeaponDef {
  id: WeaponId;
  slot: number;
  name: string;
  shortName: string;
  description: string;
  unlockCost: number;
  baseDamage: number;
  baseFireRate: number;
  baseMagSize: number;
  baseReloadTime: number;
  pellets: number;
  spread: number;
  knockback: number;
  explosiveRadius: number;
  piercing: boolean;
  infiniteReserve: boolean;
  startReserve: number;
  color: string;
}

export interface WeaponState {
  id: WeaponId;
  unlocked: boolean;
  level: number;
  mag: number;
  reserve: number;
}

export interface SuitUpgrades {
  armorLevel: number; // 1..5 max HP & shield
  mobilityLevel: number; // 1..5 move speed & splash radius
  naniteLevel: number; // 1..5 shield regen & pickup bonus
}

export interface SpriteAsset {
  canvas: HTMLCanvasElement;
  width: number;
  height: number;
  accentColor: string;
}

export interface BarFillBounds {
  startPct: number;
  endPct: number;
}

export interface LoadedAssets {
  logo: SpriteAsset;
  playBtn: SpriteAsset;
  levelBtn: SpriteAsset;
  saveBtn: SpriteAsset;
  newGameBtn: SpriteAsset;
  resumeBtn: SpriteAsset;
  exitBtn: SpriteAsset;
  winTitle: SpriteAsset;
  nextBtn: SpriteAsset;
  healthBarEmpty: SpriteAsset;
  healthBarFull: SpriteAsset;
  healthFillBounds: BarFillBounds;
  shieldBarEmpty: SpriteAsset;
  shieldBarFull: SpriteAsset;
  shieldFillBounds: BarFillBounds;
  bulletIcon: SpriteAsset;
  reloadIcon: SpriteAsset;
  soundBtn: SpriteAsset;
  pauseBtn: SpriteAsset;
  skullIcon: SpriteAsset;
  genieSprite: SpriteAsset;
  manSprite: SpriteAsset;
  fpPistol: SpriteAsset;
  gameOverTitle: SpriteAsset;
  gameOverRestart: SpriteAsset;
  gameOverExit: SpriteAsset;
  groundEnemies: SpriteAsset[];
  airEnemies: SpriteAsset[];
  bossEnemies: SpriteAsset[];
  redBarrel: SpriteAsset;
  skyBackgrounds: SpriteAsset[];
  thanksForPlayingLogo: SpriteAsset;
  storyBgFirst: SpriteAsset;
  storyBgLast: SpriteAsset;
}

export type EnemyKind = 'grunt' | 'rusher' | 'shooter' | 'brute' | 'ship' | 'boss';

export interface Enemy {
  id: number;
  kind: EnemyKind;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  hp: number;
  maxHp: number;
  speed: number;
  radius: number;
  damage: number;
  spriteIdx: number;
  isAir: boolean;
  scale: number;
  walkPhase: number;
  hitFlash: number;
  attackCooldown: number;
  windupTimer: number;
  scatterTimer: number;
  alive: boolean;
  credits: number;
}

export interface Projectile {
  id: number;
  fromPlayer: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  damage: number;
  radius: number;
  explosiveRadius: number;
  knockback: number;
  color: string;
  life: number;
  isRocket?: boolean;
}

export interface RedExplosion {
  id: number;
  x: number;
  y: number;
  z: number;
  radius: number;
  maxRadius: number;
  life: number;
  maxLife: number;
  intensity: number;
}

export interface Particle {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  size: number;
  color: string;
  life: number;
  maxLife: number;
}

export interface FloorBlood {
  lx: number;
  ly: number;
  r2: number;
  shade: number;
}

export interface ScreenBlood {
  x: number; // 0..1 normalized screen
  y: number; // 0..1 normalized screen
  radius: number;
  life: number;
  maxLife: number;
  blobs: Array<{ dx: number; dy: number; r: number }>;
}

export type PickupKind = 'health' | 'shield' | 'ammo' | 'credits' | 'weapon';

export interface Pickup {
  id: number;
  kind: PickupKind;
  x: number;
  y: number;
  amount: number;
  weaponId?: WeaponId;
  bobPhase: number;
  collected: boolean;
}

export interface Barrel {
  id: number;
  x: number;
  y: number;
  hp: number;
  alive: boolean;
}

export interface SectorDef {
  id: number;
  name: string;
  subtitle: string;
  skyTop: string;
  skyBottom: string;
  floorColor: string;
  roadColor: string;
  fogColor: string;
  grid: number[][];
  playerStart: { x: number; y: number; angle: number };
  carSpawns: Array<{ x: number; y: number; angle: number; spriteIdx: number; name: string }>;
  enemyCountTarget: number;
  hasShips: boolean;
  bossCount: number;
}

export interface HudSnapshot {
  phase: GamePhase;
  sectorIndex: number;
  sectorName: string;
  sectorSubtitle: string;
  hp: number;
  maxHp: number;
  shield: number;
  maxShield: number;
  credits: number;
  score: number;
  kills: number;
  enemiesRemaining: number;
  enemiesTotal: number;
  combo: number;
  comboProgress: number;
  activeWeapon: WeaponId;
  weapons: Record<WeaponId, WeaponState>;
  reloading: boolean;
  reloadProgress: number;
  suitUpgrades: SuitUpgrades;
  difficulty: Difficulty;
  controlMode: ControlMode;
  pointerLocked: boolean;
  unlockedSectorIndex: number;
  bossActive: boolean;
  bossHp: number;
  bossMaxHp: number;
  hasSave: boolean;
}
