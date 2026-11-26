import type {
  Barrel,
  Enemy,
  FloorBlood,
  LoadedAssets,
  Particle,
  Pickup,
  Projectile,
  RedExplosion,
  ScreenBlood,
  SectorDef,
  WeaponId,
} from './types';

export const RENDER_W = 512;
export const RENDER_H = 288;
const TEX_SIZE = 64;

export interface RenderState {
  sector: SectorDef;
  playerX: number;
  playerY: number;
  playerAngle: number;
  playerPitchOffset: number; // head bob / shake Y
  shakeX: number;
  shakeY: number;
  damageFlash: number;
  muzzleFlash: number;
  weaponRecoil: number;
  walkBobPhase: number;
  walkSpeedRatio: number;
  reloading: boolean;
  reloadProgress: number;
  activeWeapon: WeaponId;
  enemies: Enemy[];
  projectiles: Projectile[];
  explosions: RedExplosion[];
  particles: Particle[];
  pickups: Pickup[];
  barrels: Barrel[];
  bloodMap: Map<number, FloorBlood[]>;
  screenBlood: ScreenBlood[];
  time: number;
  useSkyBackdrop: boolean;
  isMenuDemo: boolean;
}

interface WallTex {
  canvas: HTMLCanvasElement;
  pixels: Uint32Array;
}

function buildWallTextures(): WallTex[] {
  const textures: WallTex[] = [];

  for (let type = 1; type <= 6; type++) {
    const c = document.createElement('canvas');
    c.width = TEX_SIZE;
    c.height = TEX_SIZE;
    const ctx = c.getContext('2d')!;

    // Base metallic slab
    if (type === 1) {
      ctx.fillStyle = '#252c3b';
      ctx.fillRect(0, 0, 64, 64);
      ctx.fillStyle = '#1b202c';
      ctx.fillRect(2, 2, 60, 60);
      ctx.fillStyle = '#364156';
      ctx.fillRect(4, 4, 56, 2);
      ctx.fillRect(4, 30, 56, 2);
      // Red danger stripe
      ctx.fillStyle = '#b91c1c';
      ctx.fillRect(0, 48, 64, 6);
      ctx.fillStyle = '#ef4444';
      for (let x = 0; x < 64; x += 8) ctx.fillRect(x, 49, 4, 2);
      // Rivets
      ctx.fillStyle = '#64748b';
      for (let x = 6; x < 64; x += 12) {
        ctx.fillRect(x, 6, 2, 2);
        ctx.fillRect(x, 58, 2, 2);
      }
    } else if (type === 2) {
      // Cyber Grid Wall
      ctx.fillStyle = '#162033';
      ctx.fillRect(0, 0, 64, 64);
      ctx.strokeStyle = '#223354';
      ctx.lineWidth = 2;
      ctx.strokeRect(2, 2, 60, 60);
      ctx.fillStyle = '#0ea5e9';
      ctx.fillRect(10, 10, 44, 2);
      ctx.fillRect(10, 52, 44, 2);
      ctx.fillRect(31, 10, 2, 44);
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(26, 26, 12, 12);
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(29, 29, 6, 6);
    } else if (type === 3) {
      // Bio-conduit emerald wall
      ctx.fillStyle = '#152624';
      ctx.fillRect(0, 0, 64, 64);
      ctx.fillStyle = '#1e3834';
      ctx.fillRect(4, 4, 56, 56);
      ctx.fillStyle = '#10b981';
      ctx.fillRect(14, 0, 6, 64);
      ctx.fillRect(44, 0, 6, 64);
      ctx.fillStyle = '#6ee7b7';
      ctx.fillRect(16, 0, 2, 64);
      ctx.fillRect(46, 0, 2, 64);
      ctx.fillStyle = '#0f1c1a';
      ctx.fillRect(0, 28, 64, 8);
    } else if (type === 4) {
      // Industrial Hazard Shutter
      ctx.fillStyle = '#292524';
      ctx.fillRect(0, 0, 64, 64);
      for (let y = 4; y < 44; y += 6) {
        ctx.fillStyle = '#3f3a36';
        ctx.fillRect(2, y, 60, 3);
      }
      // Yellow/black hazard chevrons
      for (let x = -16; x < 64; x += 12) {
        ctx.fillStyle = '#f59e0b';
        ctx.beginPath();
        ctx.moveTo(x, 48);
        ctx.lineTo(x + 6, 48);
        ctx.lineTo(x + 14, 62);
        ctx.lineTo(x + 8, 62);
        ctx.closePath();
        ctx.fill();
      }
    } else if (type === 5) {
      // Reactor Core Energy Vent
      ctx.fillStyle = '#1f161b';
      ctx.fillRect(0, 0, 64, 64);
      ctx.fillStyle = '#361f26';
      ctx.fillRect(4, 4, 56, 56);
      ctx.fillStyle = '#dc2626';
      ctx.fillRect(18, 12, 28, 40);
      ctx.fillStyle = '#f97316';
      ctx.fillRect(22, 16, 20, 32);
      ctx.fillStyle = '#fef08a';
      ctx.fillRect(28, 20, 8, 24);
      // Horizontal vent bars
      ctx.fillStyle = '#1f161b';
      for (let y = 18; y < 50; y += 7) ctx.fillRect(16, y, 32, 2);
    } else {
      // Alien Citadel Obsidian & Crimson Veins
      ctx.fillStyle = '#1a0d12';
      ctx.fillRect(0, 0, 64, 64);
      ctx.fillStyle = '#2c141c';
      ctx.fillRect(3, 3, 58, 58);
      ctx.fillStyle = '#991b1b';
      ctx.fillRect(8, 12, 48, 3);
      ctx.fillRect(14, 12, 3, 40);
      ctx.fillRect(46, 12, 3, 40);
      ctx.fillStyle = '#ef4444';
      ctx.fillRect(29, 24, 6, 16);
    }

    const imgData = ctx.getImageData(0, 0, TEX_SIZE, TEX_SIZE);
    const pixels = new Uint32Array(imgData.data.buffer);
    textures.push({ canvas: c, pixels });
  }
  return textures;
}

interface SkyTex {
  w: number;
  h: number;
  pixels: Uint32Array;
}

interface BillboardEntry {
  kind: 0 | 1 | 2 | 3 | 4 | 5; // 0=barrel, 1=pickup, 2=enemy, 3=proj, 4=explosion, 5=particle
  dist: number;
  x: number;
  y: number;
  ref: Barrel | Pickup | Enemy | Projectile | RedExplosion | Particle;
}

const SKYLINE_LUT_SIZE = 2048;

export class Ps1Renderer {
  private offCanvas: HTMLCanvasElement;
  private offCtx: CanvasRenderingContext2D;
  private frameImg: ImageData;
  private frameBuf32: Uint32Array;
  private zBuffer: Float32Array;
  private wallTextures: WallTex[];
  private skyTexCache = new WeakMap<HTMLCanvasElement, SkyTex>();
  private targetCtxCache = new WeakMap<HTMLCanvasElement, CanvasRenderingContext2D>();
  private skyXTable = new Int32Array(RENDER_W);
  private skylineLUT = new Uint8Array(SKYLINE_LUT_SIZE);
  private billboardPool: BillboardEntry[] = [];
  private activeBillboards: BillboardEntry[] = [];
  private hitCanvas: HTMLCanvasElement;
  private hitCtx: CanvasRenderingContext2D;

  constructor() {
    this.offCanvas = document.createElement('canvas');
    this.offCanvas.width = RENDER_W;
    this.offCanvas.height = RENDER_H;
    this.offCtx = this.offCanvas.getContext('2d', { willReadFrequently: true })!;
    this.offCtx.imageSmoothingEnabled = false;
    this.frameImg = this.offCtx.createImageData(RENDER_W, RENDER_H);
    this.frameBuf32 = new Uint32Array(this.frameImg.data.buffer);
    this.zBuffer = new Float32Array(RENDER_W);
    this.wallTextures = buildWallTextures();

    for (let i = 0; i < SKYLINE_LUT_SIZE; i++) {
      const ang = (i / SKYLINE_LUT_SIZE) * Math.PI * 2;
      this.skylineLUT[i] = Math.floor(Math.abs(Math.sin(ang * 9) * 14 + Math.cos(ang * 23) * 8)) + 4;
    }

    this.hitCanvas = document.createElement('canvas');
    this.hitCanvas.width = 128;
    this.hitCanvas.height = 128;
    this.hitCtx = this.hitCanvas.getContext('2d')!;
    this.hitCtx.imageSmoothingEnabled = false;
  }

  private getSkyTex(canvas: HTMLCanvasElement): SkyTex {
    const cached = this.skyTexCache.get(canvas);
    if (cached) return cached;
    const sw = 512;
    const sh = 160;
    const c = document.createElement('canvas');
    c.width = sw;
    c.height = sh;
    const ctx = c.getContext('2d')!;
    ctx.imageSmoothingEnabled = false;
    // Sample upper 76% of the artwork so mountains & glowing sun sit cleanly on the horizon
    ctx.drawImage(canvas, 0, 0, canvas.width, Math.floor(canvas.height * 0.76), 0, 0, sw, sh);
    const data = ctx.getImageData(0, 0, sw, sh).data;
    const pixels = new Uint32Array(data.buffer);
    const tex: SkyTex = { w: sw, h: sh, pixels };
    this.skyTexCache.set(canvas, tex);
    return tex;
  }

  private packColor(hex: string, shade = 1): number {
    const clean = hex.replace('#', '');
    const r = Math.min(255, Math.floor(parseInt(clean.slice(0, 2), 16) * shade));
    const g = Math.min(255, Math.floor(parseInt(clean.slice(2, 4), 16) * shade));
    const b = Math.min(255, Math.floor(parseInt(clean.slice(4, 6), 16) * shade));
    return (255 << 24) | (b << 16) | (g << 8) | r;
  }

  public render(targetCanvas: HTMLCanvasElement, assets: LoadedAssets, state: RenderState) {
    const halfH = Math.floor(RENDER_H / 2 + state.playerPitchOffset);
    const dirX = Math.cos(state.playerAngle);
    const dirY = Math.sin(state.playerAngle);
    const fovScale = 0.66;
    const planeX = -dirY * fovScale;
    const planeY = dirX * fovScale;

    // Nearest red explosion flash intensity for dynamic red ambient lighting
    let redGlow = Math.min(0.45, state.muzzleFlash * 0.25);
    for (const ex of state.explosions) {
      const dx = ex.x - state.playerX;
      const dy = ex.y - state.playerY;
      const d2 = dx * dx + dy * dy;
      if (d2 < 80) {
        redGlow = Math.min(0.65, redGlow + (ex.life / ex.maxLife) * (1 - d2 / 80) * 0.45);
      }
    }

    // 1. Skybox & Textured/Grid Floor into 32-bit pixel buffer
    const skyTop = state.sector.skyTop;
    const skyBottom = state.sector.skyBottom;
    const skyTopR = parseInt(skyTop.slice(1, 3), 16);
    const skyTopG = parseInt(skyTop.slice(3, 5), 16);
    const skyTopB = parseInt(skyTop.slice(5, 7), 16);
    const skyBotR = parseInt(skyBottom.slice(1, 3), 16);
    const skyBotG = parseInt(skyBottom.slice(3, 5), 16);
    const skyBotB = parseInt(skyBottom.slice(5, 7), 16);

    const floorBase = this.packColor(state.sector.floorColor);
    const roadBase = this.packColor(state.sector.roadColor);
    const floorR = floorBase & 0xff;
    const floorG = (floorBase >> 8) & 0xff;
    const floorB = (floorBase >> 16) & 0xff;
    const roadR = roadBase & 0xff;
    const roadG = (roadBase >> 8) & 0xff;
    const roadB = (roadBase >> 16) & 0xff;

    const grid = state.sector.grid;
    const gridH = grid.length;
    const gridW = grid[0].length;

    const rayDirX0 = dirX - planeX;
    const rayDirY0 = dirY - planeY;
    const rayDirX1 = dirX + planeX;
    const rayDirY1 = dirY + planeY;
    const raySpanX = rayDirX1 - rayDirX0;
    const raySpanY = rayDirY1 - rayDirY0;
    const posZ = 0.5 * RENDER_H;

    const skyList = state.useSkyBackdrop ? assets.skyBackgrounds : null;
    const skyTex =
      skyList && skyList.length > 0
        ? this.getSkyTex(skyList[(state.sector.id - 1) % skyList.length].canvas)
        : null;
    const skyPeriod = skyTex ? skyTex.w * 2 : 1024;
    const skyAngleOffset = skyTex
      ? Math.floor((((state.playerAngle % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2)) / (Math.PI * 2) * skyPeriod)
      : 0;
    const redBoost = (redGlow * 75) | 0;

    if (skyTex) {
      const sw = skyTex.w;
      const span = sw * 0.65;
      for (let x = 0; x < RENDER_W; x++) {
        const p = (skyAngleOffset + ((x * span / RENDER_W) | 0)) % skyPeriod;
        this.skyXTable[x] = p < sw ? p : skyPeriod - 1 - p;
      }
    }

    const buf32 = this.frameBuf32;
    const bloodMap = state.bloodMap;
    const hasBlood = bloodMap.size > 0;
    const invHalfH = 1 / Math.max(1, halfH);

    for (let y = 0; y < RENDER_H; y++) {
      const rowOffset = y * RENDER_W;
      if (y < halfH) {
        if (skyTex) {
          const sy = Math.min(skyTex.h - 1, Math.max(0, ((y * invHalfH) * skyTex.h) | 0));
          const srcRow = sy * skyTex.w;
          const skyPixels = skyTex.pixels;
          const skyX = this.skyXTable;
          if (redBoost > 0) {
            for (let x = 0; x < RENDER_W; x++) {
              const col = skyPixels[srcRow + skyX[x]];
              const r = (col & 0xff) + redBoost;
              buf32[rowOffset + x] = (col & 0xffffff00) | (r > 255 ? 255 : r);
            }
          } else {
            for (let x = 0; x < RENDER_W; x++) {
              buf32[rowOffset + x] = skyPixels[srcRow + skyX[x]];
            }
          }
        } else {
          const t = y * invHalfH;
          const clampedT = t < 0 ? 0 : t > 1 ? 1 : t;
          const r = Math.min(255, (skyTopR + (skyBotR - skyTopR) * clampedT + redGlow * 90) | 0);
          const g = (skyTopG + (skyBotG - skyTopG) * clampedT) | 0;
          const b = (skyTopB + (skyBotB - skyTopB) * clampedT) | 0;
          const col = (255 << 24) | (b << 16) | (g << 8) | r;
          buf32.fill(col, rowOffset, rowOffset + RENDER_W);
        }
      } else {
        const p = y - halfH;
        const rowDist = posZ / (p > 1 ? p : 1);
        const stepX = (rowDist * raySpanX) / RENDER_W;
        const stepY = (rowDist * raySpanY) / RENDER_W;
        let fx = state.playerX + rowDist * rayDirX0;
        let fy = state.playerY + rowDist * rayDirY0;
        const fogRaw = 1 - rowDist / 26;
        const fog = fogRaw < 0.22 ? 0.22 : fogRaw > 1 ? 1 : fogRaw;
        const fog256 = (fog * 256) | 0;
        const redAddRow = (redGlow * 75 * fog) | 0;

        let prevTileKey = -1;
        let cachedTileBlood: FloorBlood[] | undefined;

        for (let x = 0; x < RENDER_W; x++) {
          const mx = fx | 0;
          const my = fy | 0;
          const inBounds = mx >= 0 && mx < gridW && my >= 0 && my < gridH;
          const tile = inBounds ? grid[my][mx] : 0;
          const subX = fx - mx;
          const subY = fy - my;

          let r: number;
          let g: number;
          let b: number;

          if (tile === -1) {
            if (
              (Math.abs(subX - 0.5) < 0.06 && subY < 0.55) ||
              (Math.abs(subY - 0.5) < 0.06 && subX < 0.55)
            ) {
              r = 165;
              g = 125;
              b = 45;
            } else {
              r = roadR;
              g = roadG;
              b = roadB;
            }
          } else if (subX < 0.05 || subY < 0.05) {
            r = (floorR * 166) >> 8;
            g = (floorG * 166) >> 8;
            b = (floorB * 166) >> 8;
          } else {
            r = floorR;
            g = floorG;
            b = floorB;
          }

          if (hasBlood && inBounds) {
            const tileKey = my * gridW + mx;
            if (tileKey !== prevTileKey) {
              prevTileKey = tileKey;
              cachedTileBlood = bloodMap.get(tileKey);
            }
            if (cachedTileBlood) {
              for (let bi = 0; bi < cachedTileBlood.length; bi++) {
                const bl = cachedTileBlood[bi];
                const ddx = subX - bl.lx;
                const ddy = subY - bl.ly;
                if (ddx * ddx + ddy * ddy < bl.r2) {
                  r = bl.shade;
                  g = 6;
                  b = 10;
                  break;
                }
              }
            }
          }

          let fr = ((r * fog256) >> 8) + redAddRow;
          if (fr > 255) fr = 255;
          const fg = (g * fog256) >> 8;
          const fb = (b * fog256) >> 8;
          buf32[rowOffset + x] = (255 << 24) | (fb << 16) | (fg << 8) | fr;
          fx += stepX;
          fy += stepY;
        }
      }
    }

    // Distant sci-fi skyline / stars in skyband (LUT-accelerated)
    const skylineCol = (255 << 24) | (24 << 16) | (14 << 8) | (18 + ((redGlow * 60) | 0));
    const winCol = (255 << 24) | (90 << 16) | (60 << 8) | 235;
    const invTwoPi = SKYLINE_LUT_SIZE / (Math.PI * 2);
    for (let x = 0; x < RENDER_W; x += 2) {
      const camX = (2 * x) / RENDER_W - 1;
      const worldAngle = Math.atan2(dirY + planeY * camX, dirX + planeX * camX);
      const lutIdx = (((worldAngle * invTwoPi) | 0) & (SKYLINE_LUT_SIZE - 1));
      const bHeight = this.skylineLUT[lutIdx];
      const topY = halfH > bHeight ? halfH - bHeight : 0;
      for (let y = topY; y < halfH; y++) {
        const idx = y * RENDER_W + x;
        buf32[idx] = skylineCol;
        if (x + 1 < RENDER_W) buf32[idx + 1] = skylineCol;
      }
      if (bHeight > 12 && ((lutIdx & 7) === 0)) {
        const wy = halfH - bHeight + 4;
        if (wy >= 0) {
          buf32[wy * RENDER_W + x] = winCol;
        }
      }
    }

    // 2. DDA Raycasted Walls into pixel buffer
    for (let x = 0; x < RENDER_W; x++) {
      const cameraX = (2 * x) / RENDER_W - 1;
      const rayDirX = dirX + planeX * cameraX;
      const rayDirY = dirY + planeY * cameraX;

      let mapX = state.playerX | 0;
      let mapY = state.playerY | 0;

      const deltaDistX = rayDirX === 0 ? 1e30 : Math.abs(1 / rayDirX);
      const deltaDistY = rayDirY === 0 ? 1e30 : Math.abs(1 / rayDirY);

      let stepX = 0;
      let stepY = 0;
      let sideDistX = 0;
      let sideDistY = 0;

      if (rayDirX < 0) {
        stepX = -1;
        sideDistX = (state.playerX - mapX) * deltaDistX;
      } else {
        stepX = 1;
        sideDistX = (mapX + 1.0 - state.playerX) * deltaDistX;
      }
      if (rayDirY < 0) {
        stepY = -1;
        sideDistY = (state.playerY - mapY) * deltaDistY;
      } else {
        stepY = 1;
        sideDistY = (mapY + 1.0 - state.playerY) * deltaDistY;
      }

      let hit = 0;
      let side = 0;
      let steps = 0;
      while (hit === 0 && steps < 64) {
        steps++;
        if (sideDistX < sideDistY) {
          sideDistX += deltaDistX;
          mapX += stepX;
          side = 0;
        } else {
          sideDistY += deltaDistY;
          mapY += stepY;
          side = 1;
        }
        if (mapX < 0 || mapX >= gridW || mapY < 0 || mapY >= gridH) {
          hit = 1;
          break;
        }
        if (grid[mapY][mapX] > 0) {
          hit = grid[mapY][mapX];
        }
      }

      const perpWallDist =
        side === 0
          ? Math.max(0.08, sideDistX - deltaDistX)
          : Math.max(0.08, sideDistY - deltaDistY);

      this.zBuffer[x] = perpWallDist;

      const lineHeight = (RENDER_H / perpWallDist) | 0;
      let drawStart = ((-lineHeight >> 1) + halfH) | 0;
      let drawEnd = ((lineHeight >> 1) + halfH) | 0;
      if (drawStart < 0) drawStart = 0;
      if (drawEnd >= RENDER_H) drawEnd = RENDER_H - 1;

      let wallX =
        side === 0
          ? state.playerY + perpWallDist * rayDirY
          : state.playerX + perpWallDist * rayDirX;
      wallX -= Math.floor(wallX);

      let texX = (wallX * TEX_SIZE) | 0;
      if (side === 0 && rayDirX > 0) texX = TEX_SIZE - texX - 1;
      if (side === 1 && rayDirY < 0) texX = TEX_SIZE - texX - 1;
      if (texX < 0) texX = 0;
      else if (texX >= TEX_SIZE) texX = TEX_SIZE - 1;

      const texIdx = hit - 1 < 0 ? 0 : hit - 1 >= this.wallTextures.length ? this.wallTextures.length - 1 : hit - 1;
      const texPixels = this.wallTextures[texIdx].pixels;

      const step = TEX_SIZE / Math.max(1, lineHeight);
      let texPos = (drawStart - halfH + lineHeight * 0.5) * step;
      if (texPos < 0) texPos = 0;
      const sideDim = side === 1 ? 0.74 : 1.0;
      const fogRaw = 1.0 - perpWallDist / 30;
      const distFog = (fogRaw < 0.18 ? 0.18 : fogRaw > 1.0 ? 1.0 : fogRaw) * sideDim;
      const distFog256 = (distFog * 256) | 0;
      const redWallAdd = (redGlow * 95 * distFog) | 0;

      for (let y = drawStart; y <= drawEnd; y++) {
        const texY = (texPos | 0) & 63;
        texPos += step;
        const c32 = texPixels[(texY << 6) + texX];
        let r = (((c32 & 0xff) * distFog256) >> 8) + redWallAdd;
        if (r > 255) r = 255;
        const g = (((c32 >> 8) & 0xff) * distFog256) >> 8;
        const b = (((c32 >> 16) & 0xff) * distFog256) >> 8;
        buf32[y * RENDER_W + x] = (255 << 24) | (b << 16) | (g << 8) | r;
      }
    }

    // Flush 32-bit raycast buffer to offscreen canvas
    this.offCtx.putImageData(this.frameImg, 0, 0);

    // 3. Billboard Sprite Pass (sorted back-to-front using pooled entries -> zero closure allocations)
    const activeItems = this.activeBillboards;
    activeItems.length = 0;
    let poolIdx = 0;
    const invDet = 1.0 / (planeX * dirY - dirX * planeY);

    const pushPoolItem = (
      kind: 0 | 1 | 2 | 3 | 4 | 5,
      wx: number,
      wy: number,
      ref: Barrel | Pickup | Enemy | Projectile | RedExplosion | Particle
    ) => {
      const dx = wx - state.playerX;
      const dy = wy - state.playerY;
      const dist = dx * dx + dy * dy;
      if (dist < 0.04) return;
      let entry = this.billboardPool[poolIdx];
      if (!entry) {
        entry = { kind, dist, x: wx, y: wy, ref };
        this.billboardPool[poolIdx] = entry;
      } else {
        entry.kind = kind;
        entry.dist = dist;
        entry.x = wx;
        entry.y = wy;
        entry.ref = ref;
      }
      poolIdx++;
      activeItems.push(entry);
    };

    for (let i = 0; i < state.barrels.length; i++) {
      const barrel = state.barrels[i];
      if (barrel.alive) pushPoolItem(0, barrel.x, barrel.y, barrel);
    }
    for (let i = 0; i < state.pickups.length; i++) {
      const pk = state.pickups[i];
      if (!pk.collected) pushPoolItem(1, pk.x, pk.y, pk);
    }
    for (let i = 0; i < state.enemies.length; i++) {
      const enemy = state.enemies[i];
      if (enemy.alive) pushPoolItem(2, enemy.x, enemy.y, enemy);
    }
    for (let i = 0; i < state.projectiles.length; i++) {
      const proj = state.projectiles[i];
      pushPoolItem(3, proj.x, proj.y, proj);
    }
    for (let i = 0; i < state.explosions.length; i++) {
      const ex = state.explosions[i];
      pushPoolItem(4, ex.x, ex.y, ex);
    }
    for (let i = 0; i < state.particles.length; i++) {
      const pt = state.particles[i];
      pushPoolItem(5, pt.x, pt.y, pt);
    }

    activeItems.sort((a, b) => b.dist - a.dist);

    for (let i = 0; i < activeItems.length; i++) {
      const item = activeItems[i];
      const spriteX = item.x - state.playerX;
      const spriteY = item.y - state.playerY;
      const transformX = invDet * (dirY * spriteX - dirX * spriteY);
      const transformY = invDet * (-planeY * spriteX + planeX * spriteY);
      if (transformY <= 0.15) continue;
      const sx = ((RENDER_W / 2) * (1 + transformX / transformY)) | 0;
      if (sx < -220 || sx > RENDER_W + 220) continue;
      const ty = transformY;

      if (item.kind === 0) {
        const size = Math.max(5, Math.floor((RENDER_H / ty) * 0.5));
        const bw = Math.max(4, Math.floor(size * (assets.redBarrel.width / assets.redBarrel.height)));
        const floorY = halfH + (RENDER_H / ty) * 0.5;
        const drawY = Math.floor(floorY - size);
        const left = Math.floor(sx - bw / 2);
        if (!this.isStripVisible(left, bw, ty)) continue;

        const shadowW = Math.max(4, Math.floor(bw * 0.86));
        this.offCtx.fillStyle = 'rgba(0,0,0,0.45)';
        this.offCtx.fillRect(
          Math.floor(sx - shadowW / 2),
          Math.floor(floorY - 2),
          shadowW,
          Math.max(2, Math.floor(size * 0.08))
        );
        this.drawClippedSprite(assets.redBarrel.canvas, left, drawY, bw, size, ty);
      } else if (item.kind === 1) {
        const pk = item.ref as Pickup;
        const size = Math.max(5, Math.floor((RENDER_H / ty) * 0.32));
        const bob = Math.sin(pk.bobPhase) * (size * 0.16);
        const drawY = Math.floor(halfH + (RENDER_H / ty) * 0.44 - size + bob);
        const left = Math.floor(sx - size / 2);
        if (!this.isStripVisible(left, size, ty)) continue;

        if (pk.kind === 'ammo') {
          this.drawClippedSprite(assets.bulletIcon.canvas, left, drawY, size, size, ty);
        } else if (pk.kind === 'health') {
          this.offCtx.fillStyle = '#f8fafc';
          this.offCtx.fillRect(left, drawY, size, size);
          this.offCtx.fillStyle = '#ef4444';
          this.offCtx.fillRect(left + size * 0.38, drawY + size * 0.15, size * 0.24, size * 0.7);
          this.offCtx.fillRect(left + size * 0.15, drawY + size * 0.38, size * 0.7, size * 0.24);
        } else if (pk.kind === 'shield') {
          this.offCtx.fillStyle = '#0ea5e9';
          this.offCtx.fillRect(left, drawY, size, size);
          this.offCtx.fillStyle = '#e0f2fe';
          this.offCtx.fillRect(left + size * 0.2, drawY + size * 0.2, size * 0.6, size * 0.6);
        } else {
          this.offCtx.fillStyle = pk.kind === 'weapon' ? '#f97316' : '#facc15';
          this.offCtx.fillRect(left, drawY, size, size);
          this.offCtx.fillStyle = '#1e293b';
          this.offCtx.fillRect(left + size * 0.25, drawY + size * 0.25, size * 0.5, size * 0.5);
        }
      } else if (item.kind === 2) {
        const enemy = item.ref as Enemy;
        const spr = enemy.isAir
          ? assets.airEnemies[enemy.spriteIdx % assets.airEnemies.length]
          : enemy.kind === 'boss'
            ? assets.bossEnemies[enemy.spriteIdx % assets.bossEnemies.length]
            : assets.groundEnemies[enemy.spriteIdx % assets.groundEnemies.length];

        const baseScale = enemy.scale;
        const spriteH = Math.max(6, Math.floor((RENDER_H / ty) * baseScale));
        const spriteW = Math.max(6, Math.floor(spriteH * (spr.width / spr.height)));
        let spriteTopY = Math.floor(halfH - (RENDER_H / ty) * (enemy.isAir ? enemy.z + 0.35 : 0.42));

        if (enemy.isAir) {
          const hover = Math.sin(state.time * 4.5 + enemy.id) * (spriteH * 0.08);
          const drawY = Math.floor(halfH - (RENDER_H / ty) * enemy.z - spriteH * 0.5 + hover);
          spriteTopY = drawY;
          if (this.isStripVisible(sx - spriteW * 0.2, spriteW * 0.4, ty)) {
            this.offCtx.fillStyle = 'rgba(239, 68, 68, 0.55)';
            this.offCtx.fillRect(
              Math.floor(sx - spriteW * 0.14),
              drawY + spriteH - 2,
              Math.max(2, Math.floor(spriteW * 0.28)),
              Math.max(3, Math.floor(spriteH * 0.22))
            );
          }
          this.drawClippedSprite(
            spr.canvas,
            sx - spriteW / 2,
            drawY,
            spriteW,
            spriteH,
            ty,
            enemy.hitFlash > 0
          );
        } else {
          const isBoss = enemy.kind === 'boss';
          const moving = enemy.vx * enemy.vx + enemy.vy * enemy.vy > 0.0625;
          const phase = enemy.walkPhase;
          const bobY = isBoss ? 0 : moving ? Math.abs(Math.sin(phase)) * (spriteH * 0.06) : 0;
          const scatterLift = (RENDER_H / ty) * enemy.z;
          const floorY = halfH + (RENDER_H / ty) * 0.5 - scatterLift;
          const drawY = Math.floor(floorY - spriteH - bobY);
          spriteTopY = drawY;

          const shadowW = Math.max(4, Math.floor(spriteW * (isBoss ? 0.82 : 0.72)));
          if (this.isStripVisible(sx - shadowW / 2, shadowW, ty)) {
            this.offCtx.fillStyle = isBoss ? 'rgba(153, 27, 27, 0.62)' : 'rgba(0,0,0,0.42)';
            this.offCtx.fillRect(
              Math.floor(sx - shadowW / 2),
              Math.floor(halfH + (RENDER_H / ty) * 0.5 - 2),
              shadowW,
              Math.max(2, Math.floor(spriteH * 0.07))
            );
          }

          if (isBoss && this.isStripVisible(sx - spriteW * 0.5, spriteW, ty)) {
            const charging = enemy.windupTimer > 0;
            const enraged = enemy.hp <= enemy.maxHp * 0.5;
            const pulse = 0.5 + 0.5 * Math.sin(state.time * (charging ? 18 : 7));
            const auraR = Math.max(8, Math.floor(spriteW * (charging ? 0.62 : 0.5)));
            this.offCtx.fillStyle = charging
              ? `rgba(251, 191, 36, ${(0.28 + pulse * 0.25).toFixed(2)})`
              : enraged
                ? `rgba(239, 68, 68, ${(0.24 + pulse * 0.22).toFixed(2)})`
                : `rgba(220, 38, 38, ${(0.15 + pulse * 0.13).toFixed(2)})`;
            this.offCtx.beginPath();
            this.offCtx.arc(sx, drawY + spriteH * 0.52, auraR, 0, Math.PI * 2);
            this.offCtx.fill();
          }

          if (isBoss || enemy.scatterTimer > 0) {
            this.drawClippedSprite(spr.canvas, sx - spriteW / 2, drawY, spriteW, spriteH, ty, enemy.hitFlash > 0);
          } else {
            this.drawWalkingEnemySprite(
              spr.canvas,
              sx - spriteW / 2,
              drawY,
              spriteW,
              spriteH,
              ty,
              phase,
              moving,
              enemy.hitFlash > 0
            );
          }
        }

        if (enemy.hp < enemy.maxHp || enemy.kind === 'boss') {
          const isBoss = enemy.kind === 'boss';
          const segCount = isBoss ? 10 : 6;
          const segW = isBoss ? Math.max(2, Math.min(5, Math.floor((spriteW * 0.65) / segCount))) : 2;
          const barInnerW = segCount * segW + (segCount - 1);
          const barW = barInnerW + 2;
          const barH = isBoss ? 6 : 4;
          const barX = Math.floor(sx - barW / 2);
          const barY = Math.max(3, Math.floor(spriteTopY - barH - 3));
          const hpRatio = Math.max(0, Math.min(1, enemy.hp / enemy.maxHp));
          const litSegs = enemy.hp > 0 ? Math.max(1, Math.ceil(hpRatio * segCount)) : 0;

          if (this.isStripVisible(barX, barW, ty)) {
            this.offCtx.fillStyle = '#020617';
            this.offCtx.fillRect(barX, barY, barW, barH);
            this.offCtx.fillStyle = isBoss ? '#450a0a' : '#1e293b';
            this.offCtx.fillRect(barX + 1, barY + 1, barInnerW, barH - 2);

            for (let s = 0; s < segCount; s++) {
              const segX = barX + 1 + s * (segW + 1);
              if (s < litSegs) {
                this.offCtx.fillStyle = isBoss
                  ? hpRatio > 0.5
                    ? '#f59e0b'
                    : hpRatio > 0.25
                      ? '#f97316'
                      : '#ef4444'
                  : '#ef4444';
                this.offCtx.fillRect(segX, barY + 1, segW, barH - 2);
                this.offCtx.fillStyle = isBoss ? '#fde68a' : '#fca5a5';
                this.offCtx.fillRect(segX, barY + 1, segW, 1);
              } else {
                this.offCtx.fillStyle = '#0f172a';
                this.offCtx.fillRect(segX, barY + 1, segW, barH - 2);
              }
            }
          }
        }
      } else if (item.kind === 3) {
        const proj = item.ref as Projectile;
        const size = Math.max(3, Math.floor((RENDER_H / ty) * (proj.isRocket ? 0.24 : 0.14)));
        const py = Math.floor(halfH - (RENDER_H / ty) * (proj.z - 0.15) - size / 2);
        const left = Math.floor(sx - size / 2);
        if (!this.isStripVisible(left, size, ty)) continue;
        this.offCtx.fillStyle = proj.color;
        this.offCtx.fillRect(left, py, size, size);
        this.offCtx.fillStyle = '#ffffff';
        this.offCtx.fillRect(
          left + Math.floor(size * 0.25),
          py + Math.floor(size * 0.25),
          Math.max(1, Math.floor(size * 0.5)),
          Math.max(1, Math.floor(size * 0.5))
        );
      } else if (item.kind === 4) {
        const ex = item.ref as RedExplosion;
        const progress = 1 - ex.life / ex.maxLife;
        const rWorld = ex.maxRadius * (0.35 + progress * 0.85);
        const pxRadius = Math.max(4, Math.floor((RENDER_H / ty) * rWorld * 0.55));
        const cy = Math.floor(halfH + (RENDER_H / ty) * (0.28 - ex.z));
        if (!this.isStripVisible(sx - pxRadius, pxRadius * 2, ty)) continue;

        const alpha = Math.max(0, Math.min(1, ex.life / ex.maxLife));
        this.offCtx.fillStyle = `rgba(185, 28, 28, ${(alpha * 0.65).toFixed(2)})`;
        this.offCtx.beginPath();
        this.offCtx.arc(sx, cy, pxRadius, 0, Math.PI * 2);
        this.offCtx.fill();

        this.offCtx.fillStyle = `rgba(239, 68, 68, ${(alpha * 0.9).toFixed(2)})`;
        this.offCtx.beginPath();
        this.offCtx.arc(sx, cy, pxRadius * 0.7, 0, Math.PI * 2);
        this.offCtx.fill();

        this.offCtx.fillStyle = `rgba(254, 202, 202, ${(alpha * 0.95).toFixed(2)})`;
        this.offCtx.beginPath();
        this.offCtx.arc(sx, cy, pxRadius * 0.34, 0, Math.PI * 2);
        this.offCtx.fill();
      } else {
        const pt = item.ref as Particle;
        const s = Math.max(2, Math.floor((RENDER_H / ty) * pt.size));
        const py = Math.floor(halfH + (RENDER_H / ty) * (0.38 - pt.z));
        if (!this.isStripVisible(sx - s / 2, s, ty)) continue;
        this.offCtx.fillStyle = pt.color;
        this.offCtx.fillRect(Math.floor(sx - s / 2), py, s, s);
      }
    }

    // 4. First-Person Weapon Viewmodel
    this.drawFirstPersonWeapon(assets, state);

    // 5. Screen Visor Blood Splatter Overlay
    for (let i = 0; i < state.screenBlood.length; i++) {
      const sb = state.screenBlood[i];
      const alpha = Math.max(0, Math.min(0.85, (sb.life / sb.maxLife) * 0.85));
      const bx = sb.x * RENDER_W;
      const by = sb.y * RENDER_H;
      this.offCtx.fillStyle = `rgba(165, 10, 18, ${alpha.toFixed(2)})`;
      this.offCtx.beginPath();
      this.offCtx.arc(bx, by, sb.radius, 0, Math.PI * 2);
      this.offCtx.fill();
      for (let bi = 0; bi < sb.blobs.length; bi++) {
        const blob = sb.blobs[bi];
        this.offCtx.beginPath();
        this.offCtx.arc(bx + blob.dx, by + blob.dy, blob.r, 0, Math.PI * 2);
        this.offCtx.fill();
      }
    }

    // 6. Damage Red Screen Vignette
    if (state.damageFlash > 0.01) {
      this.offCtx.fillStyle = `rgba(220, 38, 38, ${(Math.min(0.5, state.damageFlash * 0.45)).toFixed(2)})`;
      this.offCtx.fillRect(0, 0, RENDER_W, RENDER_H);
    }

    // Blit pixelated offscreen buffer onto full viewport target canvas using cached opaque context
    let tCtx = this.targetCtxCache.get(targetCanvas);
    if (!tCtx) {
      tCtx = targetCanvas.getContext('2d', { alpha: false }) ?? undefined;
      if (tCtx) {
        tCtx.imageSmoothingEnabled = false;
        this.targetCtxCache.set(targetCanvas, tCtx);
      }
    }
    if (tCtx) {
      if (state.shakeX !== 0 || state.shakeY !== 0) {
        tCtx.fillStyle = '#07090e';
        tCtx.fillRect(0, 0, targetCanvas.width, targetCanvas.height);
      }
      tCtx.drawImage(
        this.offCanvas,
        state.shakeX,
        state.shakeY,
        RENDER_W,
        RENDER_H,
        0,
        0,
        targetCanvas.width,
        targetCanvas.height
      );
    }
  }

  private isStripVisible(left: number, width: number, dist: number): boolean {
    const startX = Math.max(0, Math.floor(left));
    const endX = Math.min(RENDER_W - 1, Math.floor(left + width));
    if (endX < startX) return false;
    for (let x = startX; x <= endX; x += 2) {
      if (dist < this.zBuffer[x]) return true;
    }
    return dist < this.zBuffer[endX];
  }

  private drawClippedSprite(
    img: HTMLCanvasElement,
    dx: number,
    dy: number,
    dw: number,
    dh: number,
    dist: number,
    hitFlash = false
  ) {
    if (dw <= 0 || dh <= 0) return;
    const startX = Math.max(0, Math.floor(dx));
    const endX = Math.min(RENDER_W - 1, Math.floor(dx + dw));
    if (endX < startX) return;

    let srcCanvas = img;
    if (hitFlash) {
      const hw = Math.min(128, img.width);
      const hh = Math.min(128, img.height);
      this.hitCtx.clearRect(0, 0, 128, 128);
      this.hitCtx.globalCompositeOperation = 'source-over';
      this.hitCtx.drawImage(img, 0, 0, img.width, img.height, 0, 0, hw, hh);
      this.hitCtx.globalCompositeOperation = 'source-atop';
      this.hitCtx.fillStyle = 'rgba(255, 80, 80, 0.78)';
      this.hitCtx.fillRect(0, 0, hw, hh);
      this.hitCtx.globalCompositeOperation = 'source-over';
      srcCanvas = this.hitCanvas;
    }

    const srcW = hitFlash ? Math.min(128, img.width) : img.width;
    const srcH = hitFlash ? Math.min(128, img.height) : img.height;

    // Draw contiguous visible horizontal spans for crisp speed
    let spanStart = -1;
    for (let x = startX; x <= endX; x++) {
      const visible = dist < this.zBuffer[x];
      if (visible && spanStart === -1) {
        spanStart = x;
      } else if (!visible && spanStart !== -1) {
        this.blitSpan(srcCanvas, srcW, srcH, dx, dy, dw, dh, spanStart, x - 1);
        spanStart = -1;
      }
    }
    if (spanStart !== -1) {
      this.blitSpan(srcCanvas, srcW, srcH, dx, dy, dw, dh, spanStart, endX);
    }
  }

  private blitSpan(
    src: HTMLCanvasElement,
    srcW: number,
    srcH: number,
    dx: number,
    dy: number,
    dw: number,
    dh: number,
    x0: number,
    x1: number
  ) {
    const rawSx = ((x0 - dx) / dw) * srcW;
    const sx = Math.max(0, Math.min(srcW - 0.1, rawSx));
    const sw = Math.max(0.1, Math.min(srcW - sx, ((x1 - x0 + 1) / dw) * srcW));
    this.offCtx.drawImage(src, sx, 0, sw, srcH, x0, dy, x1 - x0 + 1, dh);
  }

  private drawWalkingEnemySprite(
    img: HTMLCanvasElement,
    dx: number,
    dy: number,
    dw: number,
    dh: number,
    dist: number,
    walkPhase: number,
    moving: boolean,
    hitFlash: boolean
  ) {
    if (dw < 8 || dh < 10 || !moving) {
      this.drawClippedSprite(img, dx, dy, dw, dh, dist, hitFlash);
      return;
    }

    // Split upper torso (68%) & animated left/right legs (32%)
    const splitRatio = 0.68;
    const torsoDw = dw;
    const torsoDh = Math.floor(dh * splitRatio);
    const legDh = Math.max(2, dh - torsoDh);
    const halfDw = Math.floor(dw / 2);

    const strideAmpY = Math.max(1, dh * 0.11);
    const strideAmpX = Math.max(1, dw * 0.07);
    const sinP = Math.sin(walkPhase);
    const leftLift = Math.max(0, sinP) * strideAmpY;
    const rightLift = Math.max(0, -sinP) * strideAmpY;
    const leftShiftX = sinP * strideAmpX;
    const rightShiftX = -sinP * strideAmpX;
    const torsoLeanX = sinP * (dw * 0.03);

    let srcCanvas = img;
    let srcW = img.width;
    let srcH = img.height;
    if (hitFlash) {
      const hw = Math.min(128, img.width);
      const hh = Math.min(128, img.height);
      this.hitCtx.clearRect(0, 0, 128, 128);
      this.hitCtx.globalCompositeOperation = 'source-over';
      this.hitCtx.drawImage(img, 0, 0, img.width, img.height, 0, 0, hw, hh);
      this.hitCtx.globalCompositeOperation = 'source-atop';
      this.hitCtx.fillStyle = 'rgba(255, 80, 80, 0.78)';
      this.hitCtx.fillRect(0, 0, hw, hh);
      this.hitCtx.globalCompositeOperation = 'source-over';
      srcCanvas = this.hitCanvas;
      srcW = hw;
      srcH = hh;
    }

    const sSplitY = Math.floor(srcH * splitRatio);
    const sLegH = srcH - sSplitY;
    const sHalfW = Math.floor(srcW / 2);

    // Draw visibility-clipped torso
    this.drawSubRectClipped(
      srcCanvas,
      0,
      0,
      srcW,
      sSplitY,
      dx + torsoLeanX,
      dy,
      torsoDw,
      torsoDh,
      dist
    );

    // Left leg
    this.drawSubRectClipped(
      srcCanvas,
      0,
      sSplitY,
      sHalfW,
      sLegH,
      dx + leftShiftX,
      dy + torsoDh - leftLift,
      halfDw,
      legDh,
      dist
    );

    // Right leg
    this.drawSubRectClipped(
      srcCanvas,
      sHalfW,
      sSplitY,
      srcW - sHalfW,
      sLegH,
      dx + halfDw + rightShiftX,
      dy + torsoDh - rightLift,
      dw - halfDw,
      legDh,
      dist
    );
  }

  private drawSubRectClipped(
    src: HTMLCanvasElement,
    sx0: number,
    sy0: number,
    sw0: number,
    sh0: number,
    dx: number,
    dy: number,
    dw: number,
    dh: number,
    dist: number
  ) {
    if (dw <= 0 || dh <= 0 || sw0 <= 0 || sh0 <= 0) return;
    const startX = Math.max(0, Math.floor(dx));
    const endX = Math.min(RENDER_W - 1, Math.floor(dx + dw));
    if (endX < startX) return;

    let spanStart = -1;
    for (let x = startX; x <= endX; x++) {
      const visible = dist < this.zBuffer[x];
      if (visible && spanStart === -1) {
        spanStart = x;
      } else if (!visible && spanStart !== -1) {
        const rawSubX = sx0 + ((spanStart - dx) / dw) * sw0;
        const subX = Math.max(sx0, Math.min(sx0 + sw0 - 0.1, rawSubX));
        const subW = Math.max(0.1, Math.min(sx0 + sw0 - subX, ((x - spanStart) / dw) * sw0));
        this.offCtx.drawImage(src, subX, sy0, subW, sh0, spanStart, dy, x - spanStart, dh);
        spanStart = -1;
      }
    }
    if (spanStart !== -1) {
      const rawSubX = sx0 + ((spanStart - dx) / dw) * sw0;
      const subX = Math.max(sx0, Math.min(sx0 + sw0 - 0.1, rawSubX));
      const subW = Math.max(0.1, Math.min(sx0 + sw0 - subX, ((endX - spanStart + 1) / dw) * sw0));
      this.offCtx.drawImage(src, subX, sy0, subW, sh0, spanStart, dy, endX - spanStart + 1, dh);
    }
  }

  private drawFirstPersonWeapon(assets: LoadedAssets, state: RenderState) {
    const ctx = this.offCtx;
    const bobX = Math.cos(state.walkBobPhase) * 6 * state.walkSpeedRatio;
    const bobY = Math.abs(Math.sin(state.walkBobPhase)) * 7 * state.walkSpeedRatio;
    const recoilY = state.weaponRecoil * 22;
    const recoilX = state.weaponRecoil * 10;
    const reloadDip = state.reloading ? Math.sin(state.reloadProgress * Math.PI) * 58 : 0;

    // Crosshair
    const cx = RENDER_W / 2;
    const cy = RENDER_H / 2 - 12;
    ctx.fillStyle = state.muzzleFlash > 0 ? '#ef4444' : 'rgba(248, 250, 252, 0.8)';
    ctx.fillRect(cx - 6, cy - 1, 4, 2);
    ctx.fillRect(cx + 3, cy - 1, 4, 2);
    ctx.fillRect(cx - 1, cy - 6, 2, 4);
    ctx.fillRect(cx - 1, cy + 3, 2, 4);

    // Red Muzzle Flash
    if (state.muzzleFlash > 0) {
      const flashR = 18 + state.muzzleFlash * 22;
      const fx = state.activeWeapon === 'pistol' ? RENDER_W * 0.63 : RENDER_W * 0.56;
      const fy = RENDER_H * 0.56;
      ctx.fillStyle = 'rgba(220, 38, 38, 0.55)';
      ctx.beginPath();
      ctx.arc(fx, fy, flashR, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(251, 146, 60, 0.85)';
      ctx.beginPath();
      ctx.arc(fx, fy, flashR * 0.55, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fef2f2';
      ctx.beginPath();
      ctx.arc(fx, fy, flashR * 0.25, 0, Math.PI * 2);
      ctx.fill();
    }

    if (state.activeWeapon === 'pistol') {
      // Attached First-Person Pistol Sprite (bg removed!)
      const pSpr = assets.fpPistol;
      if (state.isMenuDemo) {
        const drawW = 186;
        const drawH = Math.floor(drawW * (pSpr.height / pSpr.width));
        const x = Math.floor(RENDER_W - drawW + 12 + bobX * 0.25 + recoilX * 0.3);
        const y = Math.floor(RENDER_H - drawH - 2 + bobY * 0.2 + recoilY * 0.3);
        ctx.drawImage(pSpr.canvas, x, y, drawW, drawH);
        return;
      }
      const drawW = 165;
      const drawH = Math.floor(drawW * (pSpr.height / pSpr.width));
      const x = Math.floor(RENDER_W - drawW + 18 + bobX + recoilX);
      const y = Math.floor(RENDER_H - drawH - 22 + bobY + recoilY + reloadDip);
      ctx.drawImage(pSpr.canvas, x, y, drawW, drawH);
      return;
    }

    // Custom PS1 Pixel Viewmodels for Shotgun, Pulse Rifle, Railgun, Red Nova
    const baseX = Math.floor(RENDER_W * 0.58 + bobX + recoilX);
    const baseY = Math.floor(RENDER_H - 96 + bobY + recoilY + reloadDip);

    if (state.activeWeapon === 'shotgun') {
      // Heavy double-barrel scatter plasma shotgun
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(baseX, baseY + 18, 92, 68);
      ctx.fillStyle = '#475569';
      ctx.fillRect(baseX + 10, baseY + 8, 56, 30);
      ctx.fillStyle = '#ea580c';
      ctx.fillRect(baseX + 20, baseY + 26, 36, 12);
      ctx.fillStyle = '#94a3b8';
      ctx.fillRect(baseX + 16, baseY, 18, 18);
      ctx.fillRect(baseX + 42, baseY, 18, 18);
    } else if (state.activeWeapon === 'rifle') {
      // Pulse Assault Rifle
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(baseX - 10, baseY + 20, 108, 66);
      ctx.fillStyle = '#334155';
      ctx.fillRect(baseX + 8, baseY + 4, 62, 28);
      ctx.fillStyle = '#f97316';
      ctx.fillRect(baseX + 18, baseY + 12, 34, 6);
      ctx.fillStyle = '#64748b';
      ctx.fillRect(baseX + 28, baseY - 12, 16, 20);
    } else if (state.activeWeapon === 'railgun') {
      // Hyper-Rail Carbine
      ctx.fillStyle = '#18181b';
      ctx.fillRect(baseX - 16, baseY + 16, 120, 70);
      ctx.fillStyle = '#ef4444';
      ctx.fillRect(baseX + 8, baseY - 16, 8, 52);
      ctx.fillRect(baseX + 38, baseY - 16, 8, 52);
      ctx.fillStyle = '#fecaca';
      ctx.fillRect(baseX + 22, baseY - 8, 10, 44);
    } else {
      // Red Nova Launcher
      ctx.fillStyle = '#271216';
      ctx.fillRect(baseX - 18, baseY + 6, 128, 82);
      ctx.fillStyle = '#7f1d1d';
      ctx.fillRect(baseX + 2, baseY - 14, 72, 42);
      ctx.fillStyle = '#ef4444';
      ctx.fillRect(baseX + 14, baseY - 4, 48, 20);
      ctx.fillStyle = '#fca5a5';
      ctx.fillRect(baseX + 30, baseY + 2, 16, 8);
    }
  }
}

const minimapBgCache = new Map<string, HTMLCanvasElement>();
const minimapCtxCache = new WeakMap<HTMLCanvasElement, CanvasRenderingContext2D>();

export function renderMinimap(
  canvas: HTMLCanvasElement,
  sector: SectorDef,
  playerX: number,
  playerY: number,
  playerAngle: number,
  enemies: Enemy[]
) {
  let ctx = minimapCtxCache.get(canvas);
  if (!ctx) {
    ctx = canvas.getContext('2d') ?? undefined;
    if (!ctx) return;
    minimapCtxCache.set(canvas, ctx);
  }
  const w = canvas.width;
  const h = canvas.height;
  const grid = sector.grid;
  const gh = grid.length;
  const gw = grid[0].length;
  const scale = Math.min(w / gw, h / gh);
  const ox = (w - gw * scale) / 2;
  const oy = (h - gh * scale) / 2;

  const cacheKey = `${sector.id}:${w}x${h}`;
  let bg = minimapBgCache.get(cacheKey);
  if (!bg) {
    bg = document.createElement('canvas');
    bg.width = w;
    bg.height = h;
    const bCtx = bg.getContext('2d')!;
    bCtx.fillStyle = 'rgba(7, 10, 18, 0.9)';
    bCtx.fillRect(0, 0, w, h);
    const cell = Math.ceil(scale);
    for (let y = 0; y < gh; y++) {
      for (let x = 0; x < gw; x++) {
        const t = grid[y][x];
        if (t > 0) {
          bCtx.fillStyle = '#334155';
          bCtx.fillRect(ox + x * scale, oy + y * scale, cell, cell);
        } else if (t === -1) {
          bCtx.fillStyle = '#182030';
          bCtx.fillRect(ox + x * scale, oy + y * scale, cell, cell);
        }
      }
    }
    minimapBgCache.set(cacheKey, bg);
  }

  ctx.clearRect(0, 0, w, h);
  ctx.drawImage(bg, 0, 0);

  // Enemies on radar (red dots, amber for bosses)
  for (let i = 0; i < enemies.length; i++) {
    const e = enemies[i];
    if (!e.alive) continue;
    ctx.fillStyle = e.kind === 'boss' ? '#f59e0b' : '#ef4444';
    const sz = e.kind === 'boss' ? 4 : 2.5;
    ctx.fillRect(ox + e.x * scale - sz / 2, oy + e.y * scale - sz / 2, sz, sz);
  }

  // Player arrow
  const px = ox + playerX * scale;
  const py = oy + playerY * scale;
  ctx.save();
  ctx.translate(px, py);
  ctx.rotate(playerAngle);
  ctx.fillStyle = '#22c55e';
  ctx.beginPath();
  ctx.moveTo(5, 0);
  ctx.lineTo(-3.5, -3.5);
  ctx.lineTo(-2, 0);
  ctx.lineTo(-3.5, 3.5);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}
