import { soundEngine } from './audio';
import { SECTORS } from './levels';
import { Ps1Renderer, renderMinimap, type RenderState } from './renderer';
import type {
  Barrel,
  ControlMode,
  Difficulty,
  Enemy,
  EnemyKind,
  FloorBlood,
  GamePhase,
  HudSnapshot,
  LoadedAssets,
  Particle,
  Pickup,
  Projectile,
  RedExplosion,
  ScreenBlood,
  SectorDef,
  SuitUpgrades,
  WeaponId,
  WeaponState,
} from './types';
import {
  createInitialWeapons,
  getPlayerMaxStats,
  getWeaponStats,
  getSuitUpgradeCost,
  getWeaponUpgradeCost,
  WEAPONS_BY_ID,
} from './weapons';

export class DangerAreaEngine {
  private assets: LoadedAssets;
  private renderer = new Ps1Renderer();
  private canvas: HTMLCanvasElement | null = null;
  private minimapCanvas: HTMLCanvasElement | null = null;
  private rafId = 0;
  private lastTime = 0;
  private onHudSync: (hud: HudSnapshot) => void;
  private lastHudPush = 0;
  private lastHudKey = '';
  private renderState: RenderState | null = null;

  // Game State
  public phase: GamePhase = 'STORY';
  public difficulty: Difficulty = 'tactical';
  public controlMode: ControlMode =
    typeof window !== 'undefined' && ('ontouchstart' in window || navigator.maxTouchPoints > 0)
      ? 'mobile'
      : 'computer';
  private sectorIndex = 0;
  private sector: SectorDef = SECTORS[0];
  private unlockedSectorIndex = 0;
  private hasSave = false;

  // Player State
  private playerX = 5.5;
  private playerY = 21.5;
  private playerAngle = 0;
  private playerPitch = 0;
  private hp = 120;
  private maxHp = 120;
  private shield = 80;
  private maxShield = 80;
  private timeSinceHit = 5;
  private credits = 120;
  private score = 0;
  private kills = 0;
  private combo = 0;
  private comboTimer = 0;

  // Weapons & Upgrades
  private activeWeapon: WeaponId = 'pistol';
  private weapons: Record<WeaponId, WeaponState> = createInitialWeapons();
  private suitUpgrades: SuitUpgrades = { armorLevel: 1, mobilityLevel: 1, naniteLevel: 1 };
  private fireCooldown = 0;
  private reloading = false;
  private reloadTimer = 0;
  private reloadDuration = 1;

  // World Entities
  private enemies: Enemy[] = [];
  private enemiesTotal = 0;
  private bossSpawned = false;
  private pendingBossCount = 1;
  private bossAttackCounter = 0;
  private projectiles: Projectile[] = [];
  private explosions: RedExplosion[] = [];
  private particles: Particle[] = [];
  private pickups: Pickup[] = [];
  private barrels: Barrel[] = [];
  private bloodMap: Map<number, FloorBlood[]> = new Map();
  private screenBlood: ScreenBlood[] = [];
  private nextEntityId = 1;

  // FX / Camera State
  private time = 0;
  private hitstopTimer = 0;
  private shakeTimer = 0;
  private shakeIntensity = 0;
  private damageFlash = 0;
  private muzzleFlash = 0;
  private weaponRecoil = 0;
  private walkBobPhase = 0;
  private walkSpeedRatio = 0;
  private demoTargetId = -1;
  private demoSteerTimer = 0;
  private demoSteerDir = 1;

  // Input State
  private heldKeys = new Set<string>();
  private virtualFiring = false;
  private mouseFiring = false;
  private joyMoveX = 0;
  private joyMoveY = 0;
  private pointerLocked = false;
  private draggingLook = false;
  private lastMouseX = 0;
  private lastMouseY = 0;

  constructor(assets: LoadedAssets, onHudSync: (hud: HudSnapshot) => void) {
    this.assets = assets;
    this.onHudSync = onHudSync;
    soundEngine.sfxEnabled = false;
    try {
      const saved = window.localStorage.getItem('danger_area_unlocked_sector');
      if (saved !== null) {
        const parsed = parseInt(saved, 10);
        if (!Number.isNaN(parsed)) {
          this.unlockedSectorIndex = Math.max(0, Math.min(SECTORS.length - 1, parsed));
        }
      }
      this.hasSave = window.localStorage.getItem('danger_area_save_v1') !== null;
    } catch {
      // ignore storage access issues
    }
    this.loadSector(0);
  }

  public attachCanvases(main: HTMLCanvasElement | null, minimap: HTMLCanvasElement | null) {
    this.canvas = main;
    this.minimapCanvas = minimap;
  }

  public startLoop() {
    if (this.rafId) return;
    this.lastTime = performance.now();
    const tick = (now: number) => {
      const rawDt = (now - this.lastTime) / 1000;
      this.lastTime = now;
      const dt = Math.min(Math.max(rawDt, 0.001), 0.05);
      this.update(dt);
      this.renderFrame();
      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  public stopLoop() {
    if (this.rafId) {
      cancelAnimationFrame(this.rafId);
      this.rafId = 0;
    }
  }

  public setDifficulty(diff: Difficulty) {
    this.difficulty = diff;
    this.pushHud(true);
  }

  public setControlMode(mode: ControlMode) {
    this.controlMode = mode;
    if (mode === 'mobile') {
      this.exitPointerLock();
      this.mouseFiring = false;
    }
    this.pushHud(true);
  }

  public startNewGame(diff?: Difficulty) {
    if (this.hasSave) {
      this.loadSavedGame();
      return;
    }
    this.startAtSector(0, diff);
  }

  public startFreshNewGame(diff?: Difficulty) {
    this.unlockedSectorIndex = 0;
    this.hasSave = false;
    try {
      window.localStorage.removeItem('danger_area_save_v1');
      window.localStorage.removeItem('danger_area_unlocked_sector');
    } catch {
      // ignore
    }
    this.startAtSector(0, diff);
  }

  public saveGame(): boolean {
    try {
      const inProgress = this.phase === 'PAUSED' || this.phase === 'PLAYING';
      const targetSector =
        this.phase === 'SECTOR_CLEAR'
          ? Math.min(SECTORS.length - 1, this.sectorIndex + 1)
          : this.phase === 'TITLE'
            ? this.unlockedSectorIndex
            : this.sectorIndex;
      const payload = {
        unlockedSectorIndex: this.unlockedSectorIndex,
        sectorIndex: targetSector,
        hp: this.phase === 'SECTOR_CLEAR' ? Math.min(this.maxHp, this.hp + 50) : this.hp,
        maxHp: this.maxHp,
        shield: this.phase === 'SECTOR_CLEAR' ? this.maxShield : this.shield,
        maxShield: this.maxShield,
        credits: this.credits,
        score: this.score,
        kills: this.kills,
        combo: this.combo,
        activeWeapon: this.activeWeapon,
        weapons: this.weapons,
        suitUpgrades: this.suitUpgrades,
        difficulty: this.difficulty,
        controlMode: this.controlMode,
        inProgress,
        playerX: this.playerX,
        playerY: this.playerY,
        playerAngle: this.playerAngle,
        bossSpawned: this.bossSpawned,
        pendingBossCount: this.pendingBossCount,
        enemiesTotal: this.enemiesTotal,
        enemies: inProgress ? this.enemies.filter((e) => e.alive) : undefined,
        pickups: inProgress ? this.pickups.filter((p) => !p.collected) : undefined,
        barrels: inProgress ? this.barrels.filter((b) => b.alive) : undefined,
      };
      window.localStorage.setItem('danger_area_save_v1', JSON.stringify(payload));
      window.localStorage.setItem('danger_area_unlocked_sector', String(this.unlockedSectorIndex));
      this.hasSave = true;
      soundEngine.playPickup();
      this.pushHud(true);
      return true;
    } catch {
      return false;
    }
  }

  public loadSavedGame(): boolean {
    try {
      const raw = window.localStorage.getItem('danger_area_save_v1');
      if (!raw) {
        this.startAtSector(0);
        return false;
      }
      const data = JSON.parse(raw) as {
        unlockedSectorIndex?: number;
        sectorIndex?: number;
        hp?: number;
        maxHp?: number;
        shield?: number;
        maxShield?: number;
        credits?: number;
        score?: number;
        kills?: number;
        combo?: number;
        activeWeapon?: WeaponId;
        weapons?: Record<WeaponId, WeaponState>;
        suitUpgrades?: SuitUpgrades;
        difficulty?: Difficulty;
        controlMode?: ControlMode;
        inProgress?: boolean;
        playerX?: number;
        playerY?: number;
        playerAngle?: number;
        bossSpawned?: boolean;
        pendingBossCount?: number;
        enemiesTotal?: number;
        enemies?: Enemy[];
        pickups?: Pickup[];
        barrels?: Barrel[];
      };

      const savedSector = Math.max(0, Math.min(SECTORS.length - 1, data.sectorIndex ?? 0));
      this.unlockedSectorIndex = Math.max(
        savedSector,
        Math.min(SECTORS.length - 1, data.unlockedSectorIndex ?? 0)
      );
      if (data.difficulty) this.difficulty = data.difficulty;
      if (data.controlMode) this.controlMode = data.controlMode;
      this.suitUpgrades = data.suitUpgrades ?? { armorLevel: 1, mobilityLevel: 1, naniteLevel: 1 };
      const maxStats = getPlayerMaxStats(this.suitUpgrades);
      this.maxHp = data.maxHp ?? maxStats.maxHp;
      this.maxShield = data.maxShield ?? maxStats.maxShield;
      this.weapons = data.weapons ?? createInitialWeapons();
      this.activeWeapon = data.activeWeapon ?? 'pistol';
      this.credits = data.credits ?? 120;
      this.score = data.score ?? 0;
      this.kills = data.kills ?? 0;
      this.combo = data.combo ?? 0;
      this.playerPitch = 0;

      this.loadSector(savedSector);

      if (data.inProgress && Array.isArray(data.enemies) && data.enemies.length > 0) {
        this.playerX = data.playerX ?? this.playerX;
        this.playerY = data.playerY ?? this.playerY;
        this.playerAngle = data.playerAngle ?? this.playerAngle;
        this.hp = Math.max(1, Math.min(this.maxHp, data.hp ?? this.maxHp));
        this.shield = Math.max(0, Math.min(this.maxShield, data.shield ?? this.maxShield));
        this.bossSpawned = Boolean(data.bossSpawned);
        this.pendingBossCount = data.pendingBossCount ?? this.pendingBossCount;
        this.enemiesTotal = data.enemiesTotal ?? this.enemiesTotal;
        this.enemies = data.enemies.map((e) =>
          e.kind === 'boss'
            ? {
                ...e,
                scale: Math.max(e.scale, 2.35),
                radius: Math.max(e.radius, 0.78),
                spriteIdx: e.spriteIdx % Math.max(1, this.assets.bossEnemies.length),
              }
            : e
        );
        if (Array.isArray(data.pickups)) this.pickups = data.pickups;
        if (Array.isArray(data.barrels)) this.barrels = data.barrels;
      } else {
        this.hp = this.maxHp;
        this.shield = this.maxShield;
      }

      this.phase = 'PLAYING';
      soundEngine.sfxEnabled = true;
      this.pushHud(true);
      return true;
    } catch {
      this.startAtSector(0);
      return false;
    }
  }

  public startAtSector(sectorIdx: number, diff?: Difficulty) {
    if (diff) this.difficulty = diff;
    const clampedIdx = Math.max(0, Math.min(SECTORS.length - 1, sectorIdx));
    if (clampedIdx > this.unlockedSectorIndex) return;
    this.credits = 120 + clampedIdx * 60;
    this.score = 0;
    this.kills = 0;
    this.combo = 0;
    this.playerPitch = 0;
    this.weapons = createInitialWeapons();
    this.activeWeapon = 'pistol';
    this.weapons.pistol.level = Math.min(5, clampedIdx + 1);
    this.suitUpgrades = { armorLevel: 1, mobilityLevel: 1, naniteLevel: 1 };
    const maxStats = getPlayerMaxStats(this.suitUpgrades);
    this.maxHp = maxStats.maxHp;
    this.hp = this.maxHp;
    this.maxShield = maxStats.maxShield;
    this.shield = this.maxShield;
    this.loadSector(clampedIdx);
    this.phase = 'PLAYING';
    soundEngine.sfxEnabled = true;
    this.pushHud(true);
  }

  public nextSector() {
    if (this.sectorIndex + 1 >= SECTORS.length) {
      this.setPhase('ENDING');
      return;
    }
    const maxStats = getPlayerMaxStats(this.suitUpgrades);
    this.maxHp = maxStats.maxHp;
    this.maxShield = maxStats.maxShield;
    this.hp = Math.min(this.maxHp, this.hp + 50);
    this.shield = this.maxShield;
    this.weapons.pistol.level = Math.min(5, this.sectorIndex + 2);
    this.loadSector(this.sectorIndex + 1);
    this.phase = 'PLAYING';
    soundEngine.sfxEnabled = true;
    this.pushHud(true);
  }

  public setPhase(phase: GamePhase) {
    this.phase = phase;
    soundEngine.sfxEnabled = phase !== 'TITLE' && phase !== 'STORY' && phase !== 'ENDING';
    if (phase === 'TITLE' || phase === 'STORY') {
      this.weapons = createInitialWeapons();
      this.activeWeapon = 'pistol';
      this.playerPitch = 0;
      this.hp = this.maxHp;
      this.shield = this.maxShield;
      this.loadSector(0);
    }
    if (phase !== 'PLAYING') {
      this.clearInputs();
      this.exitPointerLock();
    }
    this.pushHud(true);
  }

  public selectWeapon(id: WeaponId) {
    if (!this.weapons[id].unlocked || this.activeWeapon === id) return;
    this.activeWeapon = id;
    this.reloading = false;
    this.reloadTimer = 0;
    soundEngine.playReload();
    this.pushHud(true);
  }

  public buyOrUpgradeWeapon(id: WeaponId) {
    const w = this.weapons[id];
    const def = WEAPONS_BY_ID[id];
    if (!w.unlocked) {
      if (this.credits < def.unlockCost) return;
      this.credits -= def.unlockCost;
      w.unlocked = true;
      const stats = getWeaponStats(def, 1, this.difficulty);
      w.mag = stats.magSize;
      w.reserve = def.startReserve;
      this.activeWeapon = id;
      soundEngine.playPickup();
    } else if (w.level < 5) {
      const cost = getWeaponUpgradeCost(w.level);
      if (this.credits < cost) return;
      this.credits -= cost;
      w.level += 1;
      const stats = getWeaponStats(def, w.level, this.difficulty);
      w.mag = stats.magSize;
      if (!def.infiniteReserve) w.reserve += stats.magSize * 2;
      soundEngine.playPickup();
    }
    this.pushHud(true);
  }

  public buyAmmoPack(id: WeaponId) {
    const w = this.weapons[id];
    const def = WEAPONS_BY_ID[id];
    if (!w.unlocked || def.infiniteReserve || this.credits < 35) return;
    this.credits -= 35;
    const stats = getWeaponStats(def, w.level, this.difficulty);
    w.reserve += stats.magSize * 2;
    soundEngine.playReload();
    this.pushHud(true);
  }

  public upgradeSuit(key: keyof SuitUpgrades) {
    const curr = this.suitUpgrades[key];
    if (curr >= 5) return;
    const cost = getSuitUpgradeCost(curr);
    if (this.credits < cost) return;
    this.credits -= cost;
    this.suitUpgrades[key] = curr + 1;
    const maxStats = getPlayerMaxStats(this.suitUpgrades);
    this.maxHp = maxStats.maxHp;
    this.maxShield = maxStats.maxShield;
    this.hp = Math.min(this.maxHp, this.hp + 30);
    this.shield = this.maxShield;
    soundEngine.playPickup();
    this.pushHud(true);
  }

  public healFull() {
    if (this.credits < 45) return;
    if (this.hp >= this.maxHp && this.shield >= this.maxShield) return;
    this.credits -= 45;
    this.hp = this.maxHp;
    this.shield = this.maxShield;
    soundEngine.playPickup();
    this.pushHud(true);
  }

  public handleKeyDown(code: string, key?: string) {
    if (code === 'Escape' || code === 'KeyP') {
      if (this.phase === 'PLAYING') this.setPhase('PAUSED');
      else if (this.phase === 'PAUSED') this.setPhase('PLAYING');
      return;
    }

    if (this.phase !== 'PLAYING') return;
    this.heldKeys.add(code);
    if (key) {
      this.heldKeys.add(key.toLowerCase());
      this.heldKeys.add(key.toUpperCase());
    }

    if (code === 'KeyR' || key === 'r' || key === 'R') {
      this.startReload();
    }

    // Instant shot trigger when pressing F key or Spacebar
    if (code === 'KeyF' || code === 'Space' || key === 'f' || key === 'F') {
      this.fireFootWeapon();
    }
  }

  public handleKeyUp(code: string, key?: string) {
    this.heldKeys.delete(code);
    if (key) {
      this.heldKeys.delete(key.toLowerCase());
      this.heldKeys.delete(key.toUpperCase());
    }
  }

  public clearInputs() {
    this.heldKeys.clear();
    this.virtualFiring = false;
    this.mouseFiring = false;
    this.joyMoveX = 0;
    this.joyMoveY = 0;
    this.draggingLook = false;
  }

  public setJoystick(x: number, y: number) {
    this.joyMoveX = Math.max(-1, Math.min(1, x));
    this.joyMoveY = Math.max(-1, Math.min(1, y));
  }

  public setVirtualFire(firing: boolean) {
    this.virtualFiring = firing;
  }

  public triggerReload() {
    if (this.phase === 'PLAYING') {
      this.startReload();
    }
  }

  public handleMouseDown(clientX: number, clientY: number, button: number) {
    if (this.phase !== 'PLAYING' || button !== 0) return;
    if (this.controlMode === 'computer') {
      this.mouseFiring = true;
      if (!this.pointerLocked && this.canvas?.requestPointerLock) {
        try {
          Promise.resolve(this.canvas.requestPointerLock()).catch(() => {
            // ignore pointer lock rejection
          });
        } catch {
          // ignore
        }
      }
    }
    this.draggingLook = true;
    this.lastMouseX = clientX;
    this.lastMouseY = clientY;
  }

  public handleMouseUp() {
    this.draggingLook = false;
    this.mouseFiring = false;
  }

  public handleMouseMove(movementX: number, movementY: number, clientX: number, clientY: number) {
    if (this.phase !== 'PLAYING') return;
    if (this.pointerLocked) {
      this.playerAngle += movementX * 0.0028;
      this.playerPitch = Math.max(-52, Math.min(52, this.playerPitch + movementY * 0.16));
    } else if (this.draggingLook) {
      const dx = clientX - this.lastMouseX;
      const dy = clientY - this.lastMouseY;
      this.lastMouseX = clientX;
      this.lastMouseY = clientY;
      this.playerAngle += dx * 0.0055;
      this.playerPitch = Math.max(-52, Math.min(52, this.playerPitch + dy * 0.26));
    }
  }

  public setPointerLocked(locked: boolean) {
    this.pointerLocked = locked;
    this.pushHud(true);
  }

  private exitPointerLock() {
    if (document.pointerLockElement) {
      try {
        document.exitPointerLock();
      } catch {
        // ignore
      }
    }
  }

  private loadSector(index: number) {
    this.sectorIndex = index;
    this.sector = SECTORS[index];
    this.playerX = this.sector.playerStart.x;
    this.playerY = this.sector.playerStart.y;
    this.playerAngle = this.sector.playerStart.angle;
    this.reloading = false;
    this.projectiles = [];
    this.explosions = [];
    this.particles = [];
    this.pickups = [];
    this.barrels = [];
    this.enemies = [];
    this.bloodMap.clear();
    this.screenBlood = [];

    const grid = this.sector.grid;
    const gh = grid.length;
    const gw = grid[0].length;
    let seed = (index + 1) * 9173;
    const rand = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };

    const isOpenTile = (tx: number, ty: number, minPlayerDist = 6) => {
      if (tx < 2 || ty < 2 || tx >= gw - 2 || ty >= gh - 2) return false;
      if (grid[ty][tx] > 0) return false;
      const d = Math.hypot(tx + 0.5 - this.playerX, ty + 0.5 - this.playerY);
      return d >= minPlayerDist;
    };

    for (let i = 0; i < 18 + index * 4; i++) {
      for (let tries = 0; tries < 25; tries++) {
        const tx = Math.floor(rand() * gw);
        const ty = Math.floor(rand() * gh);
        if (isOpenTile(tx, ty, 5)) {
          this.barrels.push({
            id: this.nextEntityId++,
            x: tx + 0.5,
            y: ty + 0.5,
            hp: 30,
            alive: true,
          });
          break;
        }
      }
    }

    const pickupKinds: Array<'health' | 'shield' | 'ammo' | 'credits'> = [
      'health',
      'shield',
      'ammo',
      'credits',
    ];
    for (let i = 0; i < 20 + index * 3; i++) {
      for (let tries = 0; tries < 25; tries++) {
        const tx = Math.floor(rand() * gw);
        const ty = Math.floor(rand() * gh);
        if (isOpenTile(tx, ty, 4)) {
          const kind = pickupKinds[i % pickupKinds.length];
          this.pickups.push({
            id: this.nextEntityId++,
            kind,
            x: tx + 0.5,
            y: ty + 0.5,
            amount: kind === 'credits' ? 35 : 25,
            bobPhase: rand() * Math.PI * 2,
            collected: false,
          });
          break;
        }
      }
    }

    const target = this.sector.enemyCountTarget;
    const shipTarget = this.sector.hasShips ? Math.max(4, Math.floor(target * 0.16)) : 0;
    const bossTarget = Math.max(1, this.sector.bossCount);
    const groundTarget = Math.max(1, target - shipTarget);
    this.bossSpawned = false;
    this.pendingBossCount = bossTarget;
    this.bossAttackCounter = 0;

    for (let i = 0; i < groundTarget; i++) {
      let sx = 12.5;
      let sy = 12.5;
      for (let tries = 0; tries < 40; tries++) {
        const tx = Math.floor(rand() * gw);
        const ty = Math.floor(rand() * gh);
        if (isOpenTile(tx, ty, 8)) {
          sx = tx + 0.25 + rand() * 0.5;
          sy = ty + 0.25 + rand() * 0.5;
          break;
        }
      }

      const roll = rand();
      let kind: EnemyKind = 'grunt';
      let hp = 55;
      let speed = 2.6;
      let scale = 0.85;
      let damage = 8;
      let credits = 14;

      if (roll > 0.84) {
        kind = 'brute';
        hp = 145 + index * 25;
        speed = 2.1;
        scale = 1.18;
        damage = 15;
        credits = 28;
      } else if (roll > 0.58) {
        kind = 'shooter';
        hp = 72 + index * 14;
        speed = 2.4;
        scale = 0.88;
        damage = 10;
        credits = 18;
      } else if (roll > 0.34) {
        kind = 'rusher';
        hp = 45 + index * 10;
        speed = 3.8;
        scale = 0.78;
        damage = 11;
        credits = 15;
      } else {
        hp = 58 + index * 12;
      }

      this.enemies.push({
        id: this.nextEntityId++,
        kind,
        x: sx,
        y: sy,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        hp,
        maxHp: hp,
        speed,
        radius: kind === 'brute' ? 0.45 : 0.34,
        damage,
        spriteIdx: Math.floor(rand() * this.assets.groundEnemies.length),
        isAir: false,
        scale,
        walkPhase: rand() * Math.PI * 2,
        hitFlash: 0,
        attackCooldown: 0.6 + rand() * 1.4,
        windupTimer: 0,
        scatterTimer: 0,
        alive: true,
        credits,
      });
    }

    for (let i = 0; i < shipTarget; i++) {
      let sx = 20.5;
      let sy = 20.5;
      for (let tries = 0; tries < 40; tries++) {
        const tx = Math.floor(rand() * gw);
        const ty = Math.floor(rand() * gh);
        if (isOpenTile(tx, ty, 12)) {
          sx = tx + 0.5;
          sy = ty + 0.5;
          break;
        }
      }
      const shipHp = 115 + index * 22;
      this.enemies.push({
        id: this.nextEntityId++,
        kind: 'ship',
        x: sx,
        y: sy,
        z: 0.55,
        vx: 0,
        vy: 0,
        vz: 0,
        hp: shipHp,
        maxHp: shipHp,
        speed: 3.4,
        radius: 0.48,
        damage: 13,
        spriteIdx: i % this.assets.airEnemies.length,
        isAir: true,
        scale: 0.72,
        walkPhase: rand() * Math.PI * 2,
        hitFlash: 0,
        attackCooldown: 1.0 + rand() * 1.2,
        windupTimer: 0,
        scatterTimer: 0,
        alive: true,
        credits: 35,
      });
    }

    this.enemiesTotal = this.enemies.length + this.pendingBossCount;
  }

  private spawnStageBosses() {
    this.bossSpawned = true;
    const grid = this.sector.grid;
    const gh = grid.length;
    const gw = grid[0].length;
    const index = this.sectorIndex;

    for (let i = 0; i < this.pendingBossCount; i++) {
      let bestX = Math.max(3.5, Math.min(gw - 4.5, this.playerX + 10));
      let bestY = Math.max(3.5, Math.min(gh - 4.5, this.playerY));
      let bestScore = -1;

      for (let ty = 3; ty < gh - 3; ty += 2) {
        for (let tx = 3; tx < gw - 3; tx += 2) {
          if (grid[ty][tx] > 0) continue;
          const cx = tx + 0.5 + i * 1.4;
          const cy = ty + 0.5;
          if (this.isWall(cx, cy)) continue;
          const d = Math.hypot(cx - this.playerX, cy - this.playerY);
          if (d >= 8 && d <= 16) {
            const score = 20 - Math.abs(d - 11);
            if (score > bestScore) {
              bestScore = score;
              bestX = cx;
              bestY = cy;
            }
          } else if (bestScore < 0 && d > 5) {
            bestX = cx;
            bestY = cy;
          }
        }
      }

      const bossCountInAssets = Math.max(1, this.assets.bossEnemies.length);
      const bossHp = 580 + index * 240;
      this.enemies.push({
        id: this.nextEntityId++,
        kind: 'boss',
        x: bestX,
        y: bestY,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        hp: bossHp,
        maxHp: bossHp,
        speed: 2.55 + index * 0.1,
        radius: 0.78,
        damage: 20 + index * 3,
        spriteIdx: (index + i * Math.max(1, bossCountInAssets - 1)) % bossCountInAssets,
        isAir: false,
        scale: 2.35 + index * 0.1,
        walkPhase: 0,
        hitFlash: 0,
        attackCooldown: 1.2,
        windupTimer: 0,
        scatterTimer: 0,
        alive: true,
        credits: 180 + index * 50,
      });

      this.spawnRedExplosion(bestX, bestY, 0.5, 2.4, true);
    }

    this.addShake(0.28, 6);
  }

  private isWall(x: number, y: number): boolean {
    const mx = Math.floor(x);
    const my = Math.floor(y);
    const grid = this.sector.grid;
    if (my < 0 || my >= grid.length || mx < 0 || mx >= grid[0].length) return true;
    return grid[my][mx] > 0;
  }

  private moveWithCollision(x: number, y: number, dx: number, dy: number, radius: number): [number, number, boolean] {
    let collided = false;
    let nx = x + dx;
    let ny = y;
    const checkBox = (cx: number, cy: number) =>
      this.isWall(cx - radius, cy - radius) ||
      this.isWall(cx + radius, cy - radius) ||
      this.isWall(cx - radius, cy + radius) ||
      this.isWall(cx + radius, cy + radius);

    if (checkBox(nx, ny)) {
      nx = x;
      collided = true;
    }
    ny = y + dy;
    if (checkBox(nx, ny)) {
      ny = y;
      collided = true;
    }
    return [nx, ny, collided];
  }

  private startReload() {
    if (this.reloading) return;
    const w = this.weapons[this.activeWeapon];
    const def = WEAPONS_BY_ID[this.activeWeapon];
    const stats = getWeaponStats(def, w.level, this.difficulty);
    if (w.mag >= stats.magSize) return;
    if (!def.infiniteReserve && w.reserve <= 0) return;
    this.reloading = true;
    this.reloadDuration = stats.reloadTime;
    this.reloadTimer = stats.reloadTime;
    soundEngine.playReload();
  }

  private finishReload() {
    const w = this.weapons[this.activeWeapon];
    const def = WEAPONS_BY_ID[this.activeWeapon];
    const stats = getWeaponStats(def, w.level, this.difficulty);
    const needed = stats.magSize - w.mag;
    if (def.infiniteReserve) {
      w.mag = stats.magSize;
    } else {
      const take = Math.min(needed, w.reserve);
      w.mag += take;
      w.reserve -= take;
    }
    this.reloading = false;
    this.reloadTimer = 0;
  }

  private update(dt: number) {
    this.time += dt;

    if (this.phase === 'TITLE' || this.phase === 'STORY') {
      this.updateTitleDemo(dt);
      return;
    }

    if (this.phase !== 'PLAYING') return;

    if (this.hitstopTimer > 0) {
      this.hitstopTimer -= dt;
      return;
    }

    if (this.fireCooldown > 0) this.fireCooldown -= dt;
    if (this.damageFlash > 0) this.damageFlash = Math.max(0, this.damageFlash - dt * 2.6);
    if (this.muzzleFlash > 0) this.muzzleFlash = Math.max(0, this.muzzleFlash - dt * 11);
    if (this.weaponRecoil > 0) this.weaponRecoil = Math.max(0, this.weaponRecoil - dt * 8.5);
    if (this.shakeTimer > 0) this.shakeTimer = Math.max(0, this.shakeTimer - dt);
    if (this.comboTimer > 0) {
      this.comboTimer -= dt;
      if (this.comboTimer <= 0) this.combo = 0;
    }

    // Fade screen visor blood splatters
    for (let i = this.screenBlood.length - 1; i >= 0; i--) {
      this.screenBlood[i].life -= dt;
      if (this.screenBlood[i].life <= 0) {
        this.screenBlood.splice(i, 1);
      }
    }

    // Shield Regeneration
    this.timeSinceHit += dt;
    const maxStats = getPlayerMaxStats(this.suitUpgrades);
    if (this.timeSinceHit > 2.4 && this.shield < this.maxShield) {
      this.shield = Math.min(this.maxShield, this.shield + maxStats.shieldRegenRate * 1.15 * dt);
    }

    if (this.reloading) {
      this.reloadTimer -= dt;
      if (this.reloadTimer <= 0) {
        this.finishReload();
      }
    }

    this.updateFootMovement(dt);

    // Shooting via Ammo Shoot button, Spacebar, F key, or Left-click in Computer mode
    const wantsFire =
      this.virtualFiring ||
      this.heldKeys.has('Space') ||
      this.heldKeys.has('KeyF') ||
      this.heldKeys.has('f') ||
      this.heldKeys.has('F') ||
      (this.controlMode === 'computer' && this.mouseFiring);
    if (wantsFire) {
      this.fireFootWeapon();
    }

    this.updatePickups(dt);
    this.updateProjectiles(dt);
    this.updateEnemies(dt);

    for (let i = this.explosions.length - 1; i >= 0; i--) {
      this.explosions[i].life -= dt;
      if (this.explosions[i].life <= 0) this.explosions.splice(i, 1);
    }
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z = Math.max(0, p.z + p.vz * dt);
      p.vz -= 7.5 * dt;
      p.life -= dt;
      if (p.life <= 0) this.particles.splice(i, 1);
    }

    const aliveEnemies = this.enemies.reduce((acc, e) => acc + (e.alive ? 1 : 0), 0);
    if (aliveEnemies === 0) {
      if (!this.bossSpawned && this.pendingBossCount > 0) {
        this.spawnStageBosses();
        this.pushHud(true);
        return;
      }
      soundEngine.playSectorClear();
      this.exitPointerLock();
      const nextUnlock = Math.min(SECTORS.length - 1, this.sectorIndex + 1);
      if (nextUnlock > this.unlockedSectorIndex) {
        this.unlockedSectorIndex = nextUnlock;
        try {
          window.localStorage.setItem('danger_area_unlocked_sector', String(this.unlockedSectorIndex));
        } catch {
          // ignore
        }
      }
      if (this.sectorIndex >= SECTORS.length - 1) {
        this.clearInputs();
        soundEngine.sfxEnabled = false;
        this.phase = 'ENDING';
      } else {
        this.phase = 'SECTOR_CLEAR';
      }
      this.pushHud(true);
      return;
    }

    this.pushHud(false);
  }

  private hasWallBetween(x0: number, y0: number, x1: number, y1: number): boolean {
    const dx = x1 - x0;
    const dy = y1 - y0;
    const dist = Math.hypot(dx, dy);
    const steps = Math.ceil(dist / 0.35);
    for (let i = 1; i < steps; i++) {
      const t = i / steps;
      if (this.isWall(x0 + dx * t, y0 + dy * t)) return true;
    }
    return false;
  }

  private rayWallDist(angle: number, maxDist: number): number {
    const dx = Math.cos(angle);
    const dy = Math.sin(angle);
    for (let d = 0.25; d <= maxDist; d += 0.25) {
      if (this.isWall(this.playerX + dx * d, this.playerY + dy * d)) return d;
    }
    return maxDist;
  }

  private updateTitleDemo(dt: number) {
    if (this.fireCooldown > 0) this.fireCooldown -= dt;
    this.damageFlash = 0;
    this.shakeTimer = 0;
    if (this.muzzleFlash > 0) this.muzzleFlash = Math.max(0, this.muzzleFlash - dt * 11);
    if (this.weaponRecoil > 0) this.weaponRecoil = Math.max(0, this.weaponRecoil - dt * 8.5);
    if (this.demoSteerTimer > 0) this.demoSteerTimer -= dt;

    for (let i = this.screenBlood.length - 1; i >= 0; i--) {
      this.screenBlood[i].life -= dt;
      if (this.screenBlood[i].life <= 0) this.screenBlood.splice(i, 1);
    }

    this.reloading = false;
    this.reloadTimer = 0;
    if (this.weapons.pistol.mag <= 1) {
      this.weapons.pistol.mag = 12;
    }

    // Keep locked onto current visible target to prevent rapid target-flicker jitter
    let target: Enemy | null = null;
    if (this.demoTargetId !== -1) {
      const existing = this.enemies.find((e) => e.id === this.demoTargetId && e.alive);
      if (
        existing &&
        Math.hypot(existing.x - this.playerX, existing.y - this.playerY) < 15 &&
        !this.hasWallBetween(this.playerX, this.playerY, existing.x, existing.y)
      ) {
        target = existing;
      } else {
        this.demoTargetId = -1;
      }
    }

    if (!target) {
      let bestDist = Infinity;
      for (const e of this.enemies) {
        if (!e.alive) continue;
        const d = Math.hypot(e.x - this.playerX, e.y - this.playerY);
        if (d < 16 && !this.hasWallBetween(this.playerX, this.playerY, e.x, e.y) && d < bestDist) {
          bestDist = d;
          target = e;
        }
      }
      if (target) this.demoTargetId = target.id;
    }

    // Smooth corridor steering with hysteresis (no left-right oscillation on corners)
    const frontDist = this.rayWallDist(this.playerAngle, 2.4);
    let desiredAngle = this.playerAngle;
    let targetDist = 99;

    if (this.demoSteerTimer > 0) {
      desiredAngle = this.playerAngle + this.demoSteerDir * 1.1;
    } else if (frontDist < 1.85) {
      const leftDist = this.rayWallDist(this.playerAngle - 0.8, 4.0);
      const rightDist = this.rayWallDist(this.playerAngle + 0.8, 4.0);
      this.demoSteerDir = leftDist >= rightDist ? -1 : 1;
      this.demoSteerTimer = 0.65;
      desiredAngle = this.playerAngle + this.demoSteerDir * 1.1;
    } else if (target) {
      targetDist = Math.hypot(target.x - this.playerX, target.y - this.playerY);
      desiredAngle = Math.atan2(target.y - this.playerY, target.x - this.playerX);
    } else {
      desiredAngle = this.playerAngle + Math.sin(this.time * 0.45) * 0.28;
    }

    let diff = desiredAngle - this.playerAngle;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    const maxTurn = 1.65 * dt;
    this.playerAngle += Math.max(-maxTurn, Math.min(maxTurn, diff));

    // Smooth steady patrol & engage movement (hold scenic distance near targets)
    const moveSpd = target && targetDist < 3.6 ? 0 : 3.0;
    if (moveSpd > 0) {
      const mx = Math.cos(this.playerAngle) * moveSpd * dt;
      const my = Math.sin(this.playerAngle) * moveSpd * dt;
      const [nx, ny, collided] = this.moveWithCollision(this.playerX, this.playerY, mx, my, 0.36);
      if (collided && this.demoSteerTimer <= 0) {
        const leftDist = this.rayWallDist(this.playerAngle - 0.9, 4.0);
        const rightDist = this.rayWallDist(this.playerAngle + 0.9, 4.0);
        this.demoSteerDir = leftDist >= rightDist ? -1 : 1;
        this.demoSteerTimer = 0.7;
      }
      this.playerX = nx;
      this.playerY = ny;
      this.walkBobPhase += dt * 7.2;
      this.walkSpeedRatio = Math.min(0.65, this.walkSpeedRatio + dt * 4);
    } else {
      this.walkSpeedRatio = Math.max(0, this.walkSpeedRatio - dt * 5);
    }

    // Fire clean bursts when smoothly aimed at a visible enemy
    if (target && targetDist < 12 && Math.abs(diff) < 0.18 && this.demoSteerTimer <= 0) {
      this.fireFootWeapon();
    }

    this.updateProjectiles(dt);
    this.updateEnemies(dt);

    for (let i = this.explosions.length - 1; i >= 0; i--) {
      this.explosions[i].life -= dt;
      if (this.explosions[i].life <= 0) this.explosions.splice(i, 1);
    }
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z = Math.max(0, p.z + p.vz * dt);
      p.vz -= 7.5 * dt;
      p.life -= dt;
      if (p.life <= 0) this.particles.splice(i, 1);
    }

    this.hp = this.maxHp;
    this.shield = this.maxShield;
    const aliveEnemies = this.enemies.reduce((acc, e) => acc + (e.alive ? 1 : 0), 0);
    if (aliveEnemies <= 8) {
      this.demoTargetId = -1;
      this.demoSteerTimer = 0;
      this.loadSector((this.sectorIndex + 1) % 3);
    }
  }

  private updateFootMovement(dt: number) {
    const turnLeft = this.heldKeys.has('ArrowLeft') || this.heldKeys.has('KeyQ');
    const turnRight = this.heldKeys.has('ArrowRight');
    if (turnLeft) this.playerAngle -= 2.35 * dt;
    if (turnRight) this.playerAngle += 2.35 * dt;
    if (Math.abs(this.joyMoveX) > 0.08) {
      this.playerAngle += this.joyMoveX * 2.25 * dt;
    }

    let forward = -this.joyMoveY;
    let strafe = 0;
    if (this.heldKeys.has('KeyW') || this.heldKeys.has('ArrowUp')) forward += 1;
    if (this.heldKeys.has('KeyS') || this.heldKeys.has('ArrowDown')) forward -= 1;
    if (this.heldKeys.has('KeyD')) strafe += 1;
    if (this.heldKeys.has('KeyA')) strafe -= 1;

    const dirX = Math.cos(this.playerAngle);
    const dirY = Math.sin(this.playerAngle);
    const rightX = -dirY;
    const rightY = dirX;

    let vx = dirX * forward + rightX * strafe;
    let vy = dirY * forward + rightY * strafe;
    const mag = Math.hypot(vx, vy);
    const maxStats = getPlayerMaxStats(this.suitUpgrades);
    const sprinting = this.heldKeys.has('ShiftLeft') || this.heldKeys.has('ShiftRight');
    const moveSpeed = (sprinting ? 7.4 : 5.4) * maxStats.moveSpeedMult;

    if (mag > 0.05) {
      const clampedMag = Math.min(1, mag);
      vx = (vx / mag) * moveSpeed * clampedMag;
      vy = (vy / mag) * moveSpeed * clampedMag;
      const [nx, ny] = this.moveWithCollision(this.playerX, this.playerY, vx * dt, vy * dt, 0.3);
      this.playerX = nx;
      this.playerY = ny;
      this.walkBobPhase += dt * (sprinting ? 14 : 10);
      this.walkSpeedRatio = Math.min(1, this.walkSpeedRatio + dt * 8);
    } else {
      this.walkSpeedRatio = Math.max(0, this.walkSpeedRatio - dt * 8);
    }
  }

  private fireFootWeapon() {
    if (this.reloading || this.fireCooldown > 0) return;
    const w = this.weapons[this.activeWeapon];
    const def = WEAPONS_BY_ID[this.activeWeapon];
    if (w.mag <= 0) {
      this.startReload();
      return;
    }

    const stats = getWeaponStats(def, w.level, this.difficulty);
    const maxStats = getPlayerMaxStats(this.suitUpgrades);
    w.mag -= 1;
    this.fireCooldown = 1 / stats.fireRate;
    this.muzzleFlash = 1.0;
    this.weaponRecoil = 1.0;
    soundEngine.playShoot(this.activeWeapon);
    this.addShake(0.08, this.activeWeapon === 'pistol' ? 1.5 : 3.5);

    if (this.activeWeapon === 'nova') {
      const dirX = Math.cos(this.playerAngle);
      const dirY = Math.sin(this.playerAngle);
      this.projectiles.push({
        id: this.nextEntityId++,
        fromPlayer: true,
        x: this.playerX + dirX * 0.4,
        y: this.playerY + dirY * 0.4,
        z: 0.28,
        vx: dirX * 22,
        vy: dirY * 22,
        vz: 0,
        damage: stats.damage,
        radius: 0.35,
        explosiveRadius: stats.explosiveRadius * maxStats.blastMult,
        knockback: stats.knockback,
        color: '#ef4444',
        life: 2.2,
        isRocket: true,
      });
    } else {
      for (let p = 0; p < def.pellets; p++) {
        const angle = this.playerAngle + (Math.random() - 0.5) * def.spread;
        this.castHitscanRay(
          angle,
          stats.damage,
          stats.knockback,
          stats.explosiveRadius * maxStats.blastMult,
          def.piercing
        );
      }
    }

    if (w.mag === 0) {
      this.startReload();
    }
  }

  private castHitscanRay(
    angle: number,
    damage: number,
    knockback: number,
    explosiveRadius: number,
    piercing: boolean
  ) {
    const dirX = Math.cos(angle);
    const dirY = Math.sin(angle);

    let wallDist = 30;
    for (let d = 0.2; d < 30; d += 0.18) {
      if (this.isWall(this.playerX + dirX * d, this.playerY + dirY * d)) {
        wallDist = d;
        break;
      }
    }

    interface HitCandidate {
      dist: number;
      enemy?: Enemy;
      barrel?: Barrel;
    }
    const candidates: HitCandidate[] = [];

    for (const enemy of this.enemies) {
      if (!enemy.alive) continue;
      const ex = enemy.x - this.playerX;
      const ey = enemy.y - this.playerY;
      const proj = ex * dirX + ey * dirY;
      if (proj <= 0.1 || proj > wallDist) continue;
      const perp = Math.abs(ex * -dirY + ey * dirX);
      const hitRadius = enemy.radius + 0.28;
      if (perp <= hitRadius) {
        candidates.push({ dist: proj, enemy });
      }
    }

    for (const barrel of this.barrels) {
      if (!barrel.alive) continue;
      const bx = barrel.x - this.playerX;
      const by = barrel.y - this.playerY;
      const proj = bx * dirX + by * dirY;
      if (proj <= 0.1 || proj > wallDist) continue;
      const perp = Math.abs(bx * -dirY + by * dirX);
      if (perp <= 0.48) {
        candidates.push({ dist: proj, barrel });
      }
    }

    candidates.sort((a, b) => a.dist - b.dist);

    if (candidates.length === 0) {
      const wx = this.playerX + dirX * Math.max(0.2, wallDist - 0.15);
      const wy = this.playerY + dirY * Math.max(0.2, wallDist - 0.15);
      this.spawnRedExplosion(wx, wy, 0.25, 0.55, false);
      return;
    }

    for (const c of candidates) {
      if (c.barrel) {
        this.detonateBarrel(c.barrel);
        if (!piercing) break;
      } else if (c.enemy) {
        const e = c.enemy;
        this.spawnRedExplosion(e.x, e.y, e.isAir ? e.z : 0.25, explosiveRadius * 0.55, false);
        this.damageEnemy(e, damage, dirX, dirY, knockback);
        if (!piercing) break;
      }
    }
  }

  private detonateBarrel(barrel: Barrel) {
    if (!barrel.alive) return;
    barrel.alive = false;
    this.triggerAreaRedExplosion(barrel.x, barrel.y, 4.5, 160, 11);
  }

  private triggerAreaRedExplosion(
    x: number,
    y: number,
    radius: number,
    damage: number,
    knockback: number
  ) {
    this.spawnRedExplosion(x, y, 0.3, radius * 0.72, true);
    this.addShake(0.26, 8);
    this.hitstopTimer = 0.04;

    for (const barrel of this.barrels) {
      if (barrel.alive && Math.hypot(barrel.x - x, barrel.y - y) < radius) {
        this.detonateBarrel(barrel);
      }
    }

    for (const enemy of this.enemies) {
      if (!enemy.alive) continue;
      const dx = enemy.x - x;
      const dy = enemy.y - y;
      const d = Math.hypot(dx, dy);
      if (d < radius) {
        const falloff = 1 - (d / radius) * 0.55;
        const nx = d > 0.01 ? dx / d : Math.cos(Math.random() * Math.PI * 2);
        const ny = d > 0.01 ? dy / d : Math.sin(Math.random() * Math.PI * 2);
        enemy.vx += nx * knockback * falloff;
        enemy.vy += ny * knockback * falloff;
        if (!enemy.isAir) {
          enemy.vz = 3.6 * falloff;
          enemy.scatterTimer = 0.5;
        }
        this.damageEnemy(enemy, Math.round(damage * falloff), nx, ny, knockback * falloff);
      }
    }
  }

  private spawnRedExplosion(x: number, y: number, z: number, maxRadius: number, bigAudio: boolean) {
    this.explosions.push({
      id: this.nextEntityId++,
      x,
      y,
      z,
      radius: 0.1,
      maxRadius,
      life: 0.34,
      maxLife: 0.34,
      intensity: 1,
    });

    if (bigAudio) {
      soundEngine.playRedExplosion(Math.min(1.5, maxRadius * 0.45));
    }

    const count = bigAudio ? 16 : 6;
    const colors = ['#dc2626', '#ef4444', '#f97316', '#fca5a5'];
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 2 + Math.random() * (bigAudio ? 8 : 4.5);
      this.particles.push({
        x,
        y,
        z,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        vz: 1.5 + Math.random() * 4.5,
        size: bigAudio ? 0.16 : 0.1,
        color: colors[i % colors.length],
        life: 0.35 + Math.random() * 0.3,
        maxLife: 0.65,
      });
    }
  }

  private spawnBloodSplatter(x: number, y: number, z: number, dirX: number, dirY: number, heavy: boolean) {
    // 1. Airborne crimson blood droplet spray
    const bloodColors = ['#7f1d1d', '#991b1b', '#b91c1c', '#dc2626'];
    const count = heavy ? 16 : 8;
    for (let i = 0; i < count; i++) {
      const spreadAng = Math.atan2(dirY, dirX) + (Math.random() - 0.5) * 2.4;
      const spd = 1.6 + Math.random() * (heavy ? 6.5 : 4.0);
      this.particles.push({
        x,
        y,
        z: z + 0.12,
        vx: Math.cos(spreadAng) * spd,
        vy: Math.sin(spreadAng) * spd,
        vz: 1.8 + Math.random() * 4.2,
        size: heavy ? 0.13 : 0.09,
        color: bloodColors[i % bloodColors.length],
        life: 0.32 + Math.random() * 0.3,
        maxLife: 0.62,
      });
    }

    // 2. Persistent 3D floor blood puddle(s)
    const gw = this.sector.grid[0].length;
    const gh = this.sector.grid.length;
    const drops = heavy ? 4 : 2;
    for (let i = 0; i < drops; i++) {
      const bx = x + (Math.random() - 0.5) * (heavy ? 1.1 : 0.6);
      const by = y + (Math.random() - 0.5) * (heavy ? 1.1 : 0.6);
      const mx = Math.floor(bx);
      const my = Math.floor(by);
      if (mx < 1 || my < 1 || mx >= gw - 1 || my >= gh - 1) continue;
      const key = my * gw + mx;
      let list = this.bloodMap.get(key);
      if (!list) {
        list = [];
        this.bloodMap.set(key, list);
      }
      if (list.length < 5) {
        const rad = heavy ? 0.16 + Math.random() * 0.18 : 0.09 + Math.random() * 0.1;
        list.push({
          lx: bx - mx,
          ly: by - my,
          r2: rad * rad,
          shade: 95 + Math.floor(Math.random() * 55),
        });
      }
    }

    // 3. Visor screen blood splatter if close to player
    const distToPlayer = Math.hypot(x - this.playerX, y - this.playerY);
    if (heavy && distToPlayer < 5.5) {
      this.addScreenBloodSplatter();
    }
  }

  private addScreenBloodSplatter() {
    if (this.screenBlood.length > 8) this.screenBlood.shift();
    const edgeRoll = Math.random();
    const sx = edgeRoll < 0.5 ? 0.06 + Math.random() * 0.28 : 0.66 + Math.random() * 0.28;
    const sy = 0.08 + Math.random() * 0.65;
    const baseR = 8 + Math.random() * 11;
    const blobs = [];
    for (let i = 0; i < 6; i++) {
      const ang = Math.random() * Math.PI * 2;
      const d = baseR * (0.6 + Math.random() * 1.1);
      blobs.push({
        dx: Math.cos(ang) * d,
        dy: Math.sin(ang) * d,
        r: 2 + Math.random() * 5.5,
      });
    }
    this.screenBlood.push({
      x: sx,
      y: sy,
      radius: baseR,
      life: 2.4,
      maxLife: 2.4,
      blobs,
    });
  }

  private damageEnemy(enemy: Enemy, amount: number, dirX: number, dirY: number, knockback: number) {
    if (!enemy.alive) return;
    enemy.hp -= amount;
    enemy.hitFlash = 0.12;
    enemy.vx += dirX * knockback * (enemy.kind === 'boss' ? 0.25 : 0.75);
    enemy.vy += dirY * knockback * (enemy.kind === 'boss' ? 0.25 : 0.75);

    this.spawnBloodSplatter(enemy.x, enemy.y, enemy.isAir ? enemy.z : 0.22, dirX, dirY, enemy.hp <= 0);

    if (enemy.hp <= 0) {
      enemy.alive = false;
      this.kills += 1;
      this.combo += 1;
      this.comboTimer = 3.2;
      const bonus = enemy.credits + Math.min(30, this.combo * 2);
      this.credits += bonus;
      this.score += bonus * 10;
      this.spawnRedExplosion(enemy.x, enemy.y, enemy.isAir ? enemy.z : 0.3, enemy.kind === 'boss' ? 2.6 : 1.35, true);
      if (enemy.kind === 'boss' || enemy.isAir) {
        this.hitstopTimer = 0.045;
      }

      const dropRoll = Math.random();
      if (dropRoll < 0.42) {
        const kind =
          dropRoll < 0.16 ? 'health' : dropRoll < 0.28 ? 'shield' : dropRoll < 0.37 ? 'ammo' : 'credits';
        this.pickups.push({
          id: this.nextEntityId++,
          kind,
          x: enemy.x,
          y: enemy.y,
          amount: kind === 'credits' ? 25 : 22,
          bobPhase: Math.random() * Math.PI * 2,
          collected: false,
        });
      }
    }
  }

  private updateProjectiles(dt: number) {
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.projectiles.splice(i, 1);
        continue;
      }

      const nx = p.x + p.vx * dt;
      const ny = p.y + p.vy * dt;
      if (this.isWall(nx, ny)) {
        if (p.explosiveRadius > 1.2) {
          this.triggerAreaRedExplosion(p.x, p.y, p.explosiveRadius, p.damage, p.knockback);
        } else {
          this.spawnRedExplosion(p.x, p.y, p.z, 0.5, false);
        }
        this.projectiles.splice(i, 1);
        continue;
      }

      p.x = nx;
      p.y = ny;

      if (p.fromPlayer) {
        let hit = false;
        for (const barrel of this.barrels) {
          if (barrel.alive && Math.hypot(barrel.x - p.x, barrel.y - p.y) < 0.6) {
            this.detonateBarrel(barrel);
            hit = true;
            break;
          }
        }
        if (!hit) {
          for (const enemy of this.enemies) {
            if (!enemy.alive) continue;
            if (Math.hypot(enemy.x - p.x, enemy.y - p.y) < enemy.radius + p.radius + 0.15) {
              if (p.explosiveRadius > 1.2) {
                this.triggerAreaRedExplosion(p.x, p.y, p.explosiveRadius, p.damage, p.knockback);
              } else {
                this.spawnRedExplosion(p.x, p.y, p.z, 0.9, false);
                const spd = Math.hypot(p.vx, p.vy) || 1;
                this.damageEnemy(enemy, p.damage, p.vx / spd, p.vy / spd, p.knockback);
              }
              hit = true;
              break;
            }
          }
        }
        if (hit) {
          this.projectiles.splice(i, 1);
        }
      } else {
        if (Math.hypot(this.playerX - p.x, this.playerY - p.y) < 0.45) {
          this.damagePlayer(p.damage);
          this.spawnRedExplosion(p.x, p.y, 0.25, 0.5, false);
          this.projectiles.splice(i, 1);
        }
      }
    }
  }

  private updateEnemies(dt: number) {
    const aliveCount = this.enemies.reduce((a, e) => a + (e.alive ? 1 : 0), 0);
    const huntAll = aliveCount <= 12;

    for (const enemy of this.enemies) {
      if (!enemy.alive) continue;

      if (enemy.hitFlash > 0) enemy.hitFlash = Math.max(0, enemy.hitFlash - dt);
      if (enemy.attackCooldown > 0) enemy.attackCooldown -= dt;

      if (enemy.scatterTimer > 0) {
        enemy.scatterTimer -= dt;
        if (!enemy.isAir) {
          enemy.z = Math.max(0, enemy.z + enemy.vz * dt);
          enemy.vz -= 12 * dt;
          if (enemy.z === 0) enemy.vz = 0;
        }
      }

      const dx = this.playerX - enemy.x;
      const dy = this.playerY - enemy.y;
      const dist = Math.hypot(dx, dy);

      if (enemy.kind === 'boss') {
        const enraged = enemy.hp <= enemy.maxHp * 0.5;
        const dirX = dist > 0.01 ? dx / dist : 1;
        const dirY = dist > 0.01 ? dy / dist : 0;

        if (enemy.windupTimer > 0) {
          enemy.windupTimer -= dt;
          enemy.vx *= Math.pow(0.05, dt);
          enemy.vy *= Math.pow(0.05, dt);

          if (enemy.windupTimer <= 0) {
            this.bossAttackCounter += 1;
            const pattern = this.bossAttackCounter % 3;
            const baseAng = Math.atan2(dy, dx);

            if (pattern === 1 && dist > 3.0 && dist < 12.5) {
              // Shockwave Leap Charge toward player
              enemy.vx = dirX * (enraged ? 13.5 : 11.0);
              enemy.vy = dirY * (enraged ? 13.5 : 11.0);
              enemy.vz = 4.6;
              enemy.scatterTimer = 0.45;
              this.spawnRedExplosion(enemy.x, enemy.y, 0.3, 1.5, true);
            } else if (pattern === 2 || enraged) {
              // Full 360 Radial Ring Nova
              const bolts = enraged ? 10 : 8;
              const pSpd = enraged ? 9.8 : 8.2;
              for (let s = 0; s < bolts; s++) {
                const ang = baseAng + (s / bolts) * Math.PI * 2;
                this.projectiles.push({
                  id: this.nextEntityId++,
                  fromPlayer: false,
                  x: enemy.x,
                  y: enemy.y,
                  z: 0.35,
                  vx: Math.cos(ang) * pSpd,
                  vy: Math.sin(ang) * pSpd,
                  vz: 0,
                  damage: Math.round(enemy.damage * 0.85),
                  radius: 0.26,
                  explosiveRadius: 0,
                  knockback: 0,
                  color: '#f59e0b',
                  life: 2.6,
                });
              }
              this.spawnRedExplosion(enemy.x, enemy.y, 0.35, 1.4, true);
            } else {
              // 5-way Crimson Fan Barrage
              const spreadCount = 5;
              const pSpd = enraged ? 10.6 : 9.4;
              for (let s = 0; s < spreadCount; s++) {
                const ang = baseAng + (s - (spreadCount - 1) / 2) * 0.2;
                this.projectiles.push({
                  id: this.nextEntityId++,
                  fromPlayer: false,
                  x: enemy.x,
                  y: enemy.y,
                  z: 0.38,
                  vx: Math.cos(ang) * pSpd,
                  vy: Math.sin(ang) * pSpd,
                  vz: 0,
                  damage: enemy.damage,
                  radius: 0.28,
                  explosiveRadius: 0,
                  knockback: 0,
                  color: '#ef4444',
                  life: 2.6,
                });
              }
            }
          }
        } else if (dist > 0.01) {
          let desiredSpeed = enemy.speed * (enraged ? 1.32 : 1.0);
          if (dist < 1.4) desiredSpeed = 0;
          if (enemy.scatterTimer <= 0) {
            const weave = Math.sin(this.time * 2.2 + enemy.id) * 0.4;
            const targetVx = (dirX - dirY * weave) * desiredSpeed;
            const targetVy = (dirY + dirX * weave) * desiredSpeed;
            enemy.vx += (targetVx - enemy.vx) * Math.min(1, dt * 5);
            enemy.vy += (targetVy - enemy.vy) * Math.min(1, dt * 5);
          }

          if (dist < 1.65 && enemy.attackCooldown <= 0 && enemy.scatterTimer <= 0) {
            enemy.attackCooldown = 1.0;
            this.damagePlayer(enemy.damage);
          } else if (dist < 22 && enemy.attackCooldown <= 0 && enemy.scatterTimer <= 0) {
            enemy.windupTimer = enraged ? 0.38 : 0.52;
            enemy.attackCooldown = enraged ? 1.4 : 2.15;
          }
        }
      } else {
        const aggroRange = huntAll ? 999 : 24;
        if (dist < aggroRange && dist > 0.01) {
          const dirX = dx / dist;
          const dirY = dy / dist;

          let desiredSpeed = enemy.speed;
          if ((enemy.kind === 'shooter' || enemy.kind === 'ship') && dist < 8.5) {
            desiredSpeed = enemy.speed * 0.45;
          }
          if (dist < 1.1 && !enemy.isAir) {
            desiredSpeed = 0;
          }

          if (enemy.scatterTimer <= 0) {
            const strafe =
              enemy.kind === 'shooter' || enemy.kind === 'ship'
                ? Math.sin(this.time * 2 + enemy.id) * 0.65
                : 0;
            const targetVx = (dirX + -dirY * strafe) * desiredSpeed;
            const targetVy = (dirY + dirX * strafe) * desiredSpeed;
            enemy.vx += (targetVx - enemy.vx) * Math.min(1, dt * 5);
            enemy.vy += (targetVy - enemy.vy) * Math.min(1, dt * 5);
          }

          if (dist < 1.35 && !enemy.isAir && enemy.attackCooldown <= 0 && enemy.scatterTimer <= 0) {
            enemy.attackCooldown = 1.1;
            this.damagePlayer(enemy.damage);
          } else if (
            (enemy.kind === 'shooter' || enemy.kind === 'ship') &&
            dist < 20 &&
            dist > 2.2 &&
            enemy.attackCooldown <= 0 &&
            enemy.scatterTimer <= 0
          ) {
            enemy.attackCooldown = 1.9 + Math.random() * 0.8;
            const pSpd = 9.2;
            const ang = Math.atan2(dy, dx);
            this.projectiles.push({
              id: this.nextEntityId++,
              fromPlayer: false,
              x: enemy.x,
              y: enemy.y,
              z: enemy.isAir ? enemy.z : 0.25,
              vx: Math.cos(ang) * pSpd,
              vy: Math.sin(ang) * pSpd,
              vz: 0,
              damage: enemy.damage,
              radius: 0.2,
              explosiveRadius: 0,
              knockback: 0,
              color: enemy.isAir ? '#22c55e' : '#ef4444',
              life: 2.5,
            });
          }
        } else {
          enemy.vx *= Math.pow(0.2, dt);
          enemy.vy *= Math.pow(0.2, dt);
        }
      }

      if (enemy.isAir) {
        const nx = Math.max(2, Math.min(this.sector.grid[0].length - 2, enemy.x + enemy.vx * dt));
        const ny = Math.max(2, Math.min(this.sector.grid.length - 2, enemy.y + enemy.vy * dt));
        enemy.x = nx;
        enemy.y = ny;
      } else {
        const [nx, ny] = this.moveWithCollision(
          enemy.x,
          enemy.y,
          enemy.vx * dt,
          enemy.vy * dt,
          enemy.radius
        );
        enemy.x = nx;
        enemy.y = ny;
        const spd = Math.hypot(enemy.vx, enemy.vy);
        enemy.walkPhase += dt * (4.5 + spd * 2.8);
      }
    }
  }

  private updatePickups(dt: number) {
    for (const pk of this.pickups) {
      if (pk.collected) continue;
      pk.bobPhase += dt * 4;
      if (Math.hypot(pk.x - this.playerX, pk.y - this.playerY) < 1.35) {
        pk.collected = true;
        soundEngine.playPickup();
        if (pk.kind === 'health') {
          this.hp = Math.min(this.maxHp, this.hp + pk.amount + (this.suitUpgrades.naniteLevel - 1) * 6);
        } else if (pk.kind === 'shield') {
          this.shield = Math.min(this.maxShield, this.shield + pk.amount);
        } else if (pk.kind === 'credits') {
          this.credits += pk.amount;
        } else if (pk.kind === 'ammo') {
          for (const w of Object.values(this.weapons)) {
            if (w.unlocked && !WEAPONS_BY_ID[w.id].infiniteReserve) {
              const stats = getWeaponStats(WEAPONS_BY_ID[w.id], w.level, this.difficulty);
              w.reserve += stats.magSize;
            }
          }
        }
      }
    }
  }

  private damagePlayer(rawAmount: number) {
    if (this.phase === 'TITLE' || this.phase === 'STORY') {
      return;
    }
    let amount = Math.max(2, Math.round(rawAmount * 0.75));
    this.timeSinceHit = 0;
    this.damageFlash = 1.0;
    this.addShake(0.14, 5);
    this.addScreenBloodSplatter();
    soundEngine.playPlayerHit();

    if (this.shield > 0) {
      const absorbed = Math.min(this.shield, amount);
      this.shield -= absorbed;
      amount -= absorbed;
    }
    this.hp = Math.max(0, this.hp - amount);

    if (this.hp <= 0) {
      this.exitPointerLock();
      this.phase = 'GAME_OVER';
      this.pushHud(true);
    }
  }

  private addShake(duration: number, intensity: number) {
    if (this.phase === 'TITLE' || this.phase === 'STORY') return;
    this.shakeTimer = Math.max(this.shakeTimer, duration);
    this.shakeIntensity = Math.max(this.shakeIntensity, intensity);
  }

  private renderFrame() {
    if (!this.canvas) return;
    const shakeX =
      this.shakeTimer > 0 ? Math.round((Math.random() - 0.5) * 2 * this.shakeIntensity) : 0;
    const shakeY =
      this.shakeTimer > 0 ? Math.round((Math.random() - 0.5) * 2 * this.shakeIntensity) : 0;
    const bobOffset = Math.sin(this.walkBobPhase * 2) * 3.5 * this.walkSpeedRatio;
    const reloadProg = this.reloading ? 1 - this.reloadTimer / Math.max(0.1, this.reloadDuration) : 0;
    const isMenu = this.phase === 'TITLE' || this.phase === 'STORY';

    let rs = this.renderState;
    if (!rs) {
      rs = {
        sector: this.sector,
        playerX: this.playerX,
        playerY: this.playerY,
        playerAngle: this.playerAngle,
        playerPitchOffset: bobOffset + this.playerPitch,
        shakeX,
        shakeY,
        damageFlash: this.damageFlash,
        muzzleFlash: this.muzzleFlash,
        weaponRecoil: this.weaponRecoil,
        walkBobPhase: this.walkBobPhase,
        walkSpeedRatio: this.walkSpeedRatio,
        reloading: this.reloading,
        reloadProgress: reloadProg,
        activeWeapon: this.activeWeapon,
        enemies: this.enemies,
        projectiles: this.projectiles,
        explosions: this.explosions,
        particles: this.particles,
        pickups: this.pickups,
        barrels: this.barrels,
        bloodMap: this.bloodMap,
        screenBlood: this.screenBlood,
        time: this.time,
        useSkyBackdrop: !isMenu,
        isMenuDemo: isMenu,
      };
      this.renderState = rs;
    } else {
      rs.sector = this.sector;
      rs.playerX = this.playerX;
      rs.playerY = this.playerY;
      rs.playerAngle = this.playerAngle;
      rs.playerPitchOffset = bobOffset + this.playerPitch;
      rs.shakeX = shakeX;
      rs.shakeY = shakeY;
      rs.damageFlash = this.damageFlash;
      rs.muzzleFlash = this.muzzleFlash;
      rs.weaponRecoil = this.weaponRecoil;
      rs.walkBobPhase = this.walkBobPhase;
      rs.walkSpeedRatio = this.walkSpeedRatio;
      rs.reloading = this.reloading;
      rs.reloadProgress = reloadProg;
      rs.activeWeapon = this.activeWeapon;
      rs.enemies = this.enemies;
      rs.projectiles = this.projectiles;
      rs.explosions = this.explosions;
      rs.particles = this.particles;
      rs.pickups = this.pickups;
      rs.barrels = this.barrels;
      rs.bloodMap = this.bloodMap;
      rs.screenBlood = this.screenBlood;
      rs.time = this.time;
      rs.useSkyBackdrop = !isMenu;
      rs.isMenuDemo = isMenu;
    }

    this.renderer.render(this.canvas, this.assets, rs);

    if (this.minimapCanvas && this.phase === 'PLAYING') {
      renderMinimap(
        this.minimapCanvas,
        this.sector,
        this.playerX,
        this.playerY,
        this.playerAngle,
        this.enemies
      );
    }
  }

  public getHudSnapshot(): HudSnapshot {
    let aliveEnemies = 0;
    let bossActive = false;
    let bossHp = 0;
    let bossMaxHp = 0;
    for (let i = 0; i < this.enemies.length; i++) {
      const e = this.enemies[i];
      if (!e.alive) continue;
      aliveEnemies++;
      if (e.kind === 'boss') {
        bossActive = true;
        bossHp += Math.max(0, Math.ceil(e.hp));
        bossMaxHp += e.maxHp;
      }
    }

    return {
      phase: this.phase,
      sectorIndex: this.sectorIndex,
      sectorName: this.sector.name,
      sectorSubtitle: this.sector.subtitle,
      hp: Math.ceil(this.hp),
      maxHp: this.maxHp,
      shield: Math.ceil(this.shield),
      maxShield: this.maxShield,
      credits: this.credits,
      score: this.score,
      kills: this.kills,
      enemiesRemaining: aliveEnemies + (this.bossSpawned ? 0 : this.pendingBossCount),
      enemiesTotal: this.enemiesTotal,
      combo: this.combo,
      comboProgress: this.combo > 0 ? Math.max(0, Math.min(1, this.comboTimer / 3.2)) : 0,
      activeWeapon: this.activeWeapon,
      weapons: {
        pistol: { ...this.weapons.pistol },
        shotgun: { ...this.weapons.shotgun },
        rifle: { ...this.weapons.rifle },
        railgun: { ...this.weapons.railgun },
        nova: { ...this.weapons.nova },
      },
      reloading: this.reloading,
      reloadProgress: this.reloading ? 1 - this.reloadTimer / Math.max(0.1, this.reloadDuration) : 0,
      suitUpgrades: { ...this.suitUpgrades },
      difficulty: this.difficulty,
      controlMode: this.controlMode,
      pointerLocked: this.pointerLocked,
      unlockedSectorIndex: this.unlockedSectorIndex,
      bossActive,
      bossHp,
      bossMaxHp,
      hasSave: this.hasSave,
    };
  }

  private pushHud(force: boolean) {
    if (!force && this.phase !== 'PLAYING') return;
    const now = performance.now();
    if (!force && now - this.lastHudPush < 75) return;

    let aliveEnemies = 0;
    let bossHp = 0;
    for (let i = 0; i < this.enemies.length; i++) {
      const e = this.enemies[i];
      if (!e.alive) continue;
      aliveEnemies++;
      if (e.kind === 'boss') bossHp += Math.max(0, Math.ceil(e.hp));
    }
    const w = this.weapons[this.activeWeapon];
    const comboStep = this.combo > 0 ? Math.round((this.comboTimer / 3.2) * 32) : 0;
    const key = `${this.phase}|${this.sectorIndex}|${Math.ceil(this.hp)}|${Math.ceil(this.shield)}|${this.credits}|${this.score}|${this.kills}|${aliveEnemies}|${this.combo}|${comboStep}|${this.activeWeapon}|${w.mag}|${w.reserve}|${this.reloading ? 1 : 0}|${bossHp}`;
    if (!force && key === this.lastHudKey) return;
    this.lastHudKey = key;
    this.lastHudPush = now;
    this.onHudSync(this.getHudSnapshot());
  }
}
