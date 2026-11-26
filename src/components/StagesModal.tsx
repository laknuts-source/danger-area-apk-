import React, { useEffect, useRef } from 'react';
import { SECTORS } from '../game/levels';
import type { LoadedAssets, SectorDef } from '../game/types';

interface StagesModalProps {
  assets: LoadedAssets;
  unlockedSectorIndex: number;
  onSelectStage: (sectorIndex: number) => void;
  onClose: () => void;
}

export const PixelStagesIcon: React.FC<{ className?: string }> = ({ className = 'w-4 h-4' }) => (
  <svg
    viewBox="0 0 9 9"
    className={`pixelated ${className}`}
    shapeRendering="crispEdges"
    aria-hidden="true"
  >
    <rect x="0" y="0" width="4" height="4" fill="currentColor" />
    <rect x="1" y="1" width="2" height="2" fill="#090e1c" />
    <rect x="5" y="0" width="4" height="4" fill="currentColor" />
    <rect x="6" y="1" width="2" height="2" fill="#090e1c" />
    <rect x="0" y="5" width="4" height="4" fill="currentColor" />
    <rect x="1" y="6" width="2" height="2" fill="#090e1c" />
    <rect x="5" y="5" width="4" height="4" fill="currentColor" />
  </svg>
);

const PixelLockIcon: React.FC<{ className?: string }> = ({ className = 'w-7 h-7' }) => (
  <svg
    viewBox="0 0 11 13"
    className={`pixelated ${className}`}
    shapeRendering="crispEdges"
    aria-hidden="true"
  >
    {/* Shackle */}
    <rect x="3" y="0" width="5" height="1" fill="currentColor" />
    <rect x="2" y="1" width="2" height="4" fill="currentColor" />
    <rect x="7" y="1" width="2" height="4" fill="currentColor" />
    {/* Lock body */}
    <rect x="1" y="5" width="9" height="7" fill="currentColor" />
    <rect x="2" y="6" width="7" height="5" fill="#7f1d1d" />
    {/* Keyhole */}
    <rect x="5" y="7" width="1" height="1" fill="#fef08a" />
    <rect x="4" y="8" width="3" height="1" fill="#fef08a" />
    <rect x="5" y="9" width="1" height="2" fill="#fef08a" />
  </svg>
);

const LevelSneakPeek: React.FC<{
  sector: SectorDef;
  sectorIdx: number;
  assets: LoadedAssets;
  locked: boolean;
}> = ({ sector, sectorIdx, assets, locked }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const w = canvas.width;
    const h = canvas.height;
    ctx.imageSmoothingEnabled = false;

    const horizonY = Math.floor(h * 0.54);

    // 1. Pixel Skybox Artwork
    const skySpr = assets.skyBackgrounds[(sector.id - 1) % assets.skyBackgrounds.length];
    if (skySpr) {
      ctx.drawImage(
        skySpr.canvas,
        0,
        0,
        skySpr.width,
        Math.floor(skySpr.height * 0.78),
        0,
        0,
        w,
        horizonY
      );
      ctx.fillStyle = `${sector.fogColor}55`;
      ctx.fillRect(0, 0, w, horizonY);
    } else {
      const grad = ctx.createLinearGradient(0, 0, 0, horizonY);
      grad.addColorStop(0, sector.skyTop);
      grad.addColorStop(1, sector.skyBottom);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, horizonY);
    }

    // 2. Perspective Road & Floor
    ctx.fillStyle = sector.floorColor;
    ctx.fillRect(0, horizonY, w, h - horizonY);

    ctx.fillStyle = sector.roadColor;
    ctx.beginPath();
    ctx.moveTo(w * 0.36, horizonY);
    ctx.lineTo(w * 0.64, horizonY);
    ctx.lineTo(w * 0.94, h);
    ctx.lineTo(w * 0.06, h);
    ctx.closePath();
    ctx.fill();

    // Dashed highway stripe
    ctx.fillStyle = '#ca8a04';
    for (let i = 0; i < 4; i++) {
      const t0 = i / 4;
      const y0 = horizonY + 4 + t0 * (h - horizonY - 6);
      const segH = 3 + t0 * 6;
      const segW = 2 + t0 * 4;
      ctx.fillRect(Math.floor(w / 2 - segW / 2), Math.floor(y0), Math.ceil(segW), Math.ceil(segH));
    }

    // 3. Left/Right Perspective Tech Walls
    const wallPalette = ['#252c3b', '#162033', '#152624', '#292524', '#2c141c'];
    const accentPalette = ['#ef4444', '#10b981', '#f59e0b', '#38bdf8', '#dc2626'];
    const wallColor = wallPalette[sectorIdx % wallPalette.length];
    const accentColor = accentPalette[sectorIdx % accentPalette.length];

    ctx.fillStyle = wallColor;
    ctx.beginPath();
    ctx.moveTo(0, 12);
    ctx.lineTo(w * 0.24, horizonY - 14);
    ctx.lineTo(w * 0.24, horizonY + 4);
    ctx.lineTo(0, h - 8);
    ctx.closePath();
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(w, 12);
    ctx.lineTo(w * 0.76, horizonY - 14);
    ctx.lineTo(w * 0.76, horizonY + 4);
    ctx.lineTo(w, h - 8);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = accentColor;
    ctx.fillRect(0, horizonY - 4, Math.floor(w * 0.24), 2);
    ctx.fillRect(Math.floor(w * 0.76), horizonY - 4, Math.ceil(w * 0.24), 2);

    // 4. Sneak Peek Enemies / Ships / Bosses
    if (sector.hasShips && assets.airEnemies.length > 0) {
      const shipA = assets.airEnemies[sectorIdx % assets.airEnemies.length];
      const shipB = assets.airEnemies[(sectorIdx + 1) % assets.airEnemies.length];
      ctx.drawImage(shipA.canvas, Math.floor(w * 0.28), 10, 26, Math.floor(26 * (shipA.height / shipA.width)));
      ctx.drawImage(shipB.canvas, Math.floor(w * 0.62), 14, 22, Math.floor(22 * (shipB.height / shipB.width)));
    }

    if (assets.groundEnemies.length > 0) {
      const g1 = assets.groundEnemies[(sectorIdx * 3) % assets.groundEnemies.length];
      const g2 = assets.groundEnemies[(sectorIdx * 3 + 2) % assets.groundEnemies.length];
      const h1 = 30;
      const w1 = Math.max(12, Math.floor(h1 * (g1.width / g1.height)));
      ctx.drawImage(g1.canvas, Math.floor(w * 0.36 - w1 / 2), horizonY - 6, w1, h1);

      const h2 = 34;
      const w2 = Math.max(14, Math.floor(h2 * (g2.width / g2.height)));
      ctx.drawImage(g2.canvas, Math.floor(w * 0.64 - w2 / 2), horizonY - 4, w2, h2);

      if (sector.bossCount > 0 && assets.bossEnemies.length > 0) {
        const boss = assets.bossEnemies[sectorIdx % assets.bossEnemies.length];
        const bh = 62;
        const bw = Math.max(24, Math.floor(bh * (boss.width / boss.height)));
        const roadGroundY = horizonY + 38;
        ctx.fillStyle = 'rgba(153, 27, 27, 0.5)';
        ctx.fillRect(Math.floor(w * 0.5 - bw * 0.4), roadGroundY - 3, Math.floor(bw * 0.8), 4);
        ctx.drawImage(boss.canvas, Math.floor(w * 0.5 - bw / 2), roadGroundY - bh, bw, bh);
      }
    }

    // 5. Mini Tactical Map Blueprint Inset (bottom-left corner)
    const mapSize = 28;
    const mx = 4;
    const my = h - mapSize - 4;
    ctx.fillStyle = 'rgba(5, 8, 16, 0.88)';
    ctx.fillRect(mx - 1, my - 1, mapSize + 2, mapSize + 2);
    const grid = sector.grid;
    const gh = grid.length;
    const gw = grid[0].length;
    const step = mapSize / gw;
    for (let gy = 0; gy < gh; gy += 2) {
      for (let gx = 0; gx < gw; gx += 2) {
        const cell = grid[gy][gx];
        if (cell > 0) {
          ctx.fillStyle = '#64748b';
          ctx.fillRect(
            Math.floor(mx + gx * step),
            Math.floor(my + gy * step),
            Math.max(1, Math.ceil(step * 2)),
            Math.max(1, Math.ceil(step * 2))
          );
        } else if (cell === -1) {
          ctx.fillStyle = '#1e293b';
          ctx.fillRect(
            Math.floor(mx + gx * step),
            Math.floor(my + gy * step),
            Math.max(1, Math.ceil(step * 2)),
            Math.max(1, Math.ceil(step * 2))
          );
        }
      }
    }

    // Dim veil when locked (sneak peek still visible behind locked pixel sign!)
    if (locked) {
      ctx.fillStyle = 'rgba(4, 6, 14, 0.58)';
      ctx.fillRect(0, 0, w, h);
    }
  }, [assets, locked, sector, sectorIdx]);

  return (
    <canvas
      ref={canvasRef}
      width={192}
      height={108}
      className="pixelated w-full h-full block object-cover"
    />
  );
};

export const StagesModal: React.FC<StagesModalProps> = ({
  assets,
  unlockedSectorIndex,
  onSelectStage,
  onClose,
}) => {
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [onClose]);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Stages"
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-[#04060d]/88"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-4xl max-h-[92vh] flex flex-col bg-[#090e1c] border-4 border-slate-200 shadow-[0_0_0_4px_#020617]"
      >
        {/* Top Pixel Bar */}
        <div className="flex items-center justify-between gap-4 px-4 sm:px-6 py-4 border-b-4 border-slate-700 bg-[#0b1224]">
          <div className="flex items-center gap-3">
            <span className="w-8 h-8 bg-sky-600 border-2 border-sky-200 text-white flex items-center justify-center shrink-0">
              <PixelStagesIcon className="w-4 h-4" />
            </span>
            <div>
              <h2 className="font-pixel text-sm sm:text-base text-white tracking-wide">
                STAGES
              </h2>
              <p className="font-pixel text-[8px] sm:text-[9px] text-amber-300 mt-1">
                {unlockedSectorIndex < SECTORS.length - 1
                  ? `FINISH STAGE ${String(unlockedSectorIndex + 1).padStart(2, '0')} TO UNLOCK STAGE ${String(unlockedSectorIndex + 2).padStart(2, '0')}`
                  : 'ALL STAGES UNLOCKED'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close Stages"
            className="font-pixel text-xs px-3 py-2 bg-slate-800 hover:bg-red-600 border-2 border-slate-400 hover:border-red-200 text-white cursor-pointer active:translate-y-0.5"
          >
            X
          </button>
        </div>

        {/* Stage List with Level Sneak Peeks */}
        <div className="overflow-y-auto p-4 sm:p-5 grid grid-cols-1 md:grid-cols-2 gap-4">
          {SECTORS.map((sector, idx) => {
            const locked = idx > unlockedSectorIndex;
            const stageNum = String(idx + 1).padStart(2, '0');
            const shortTitle = (sector.name.split('·')[1] ?? sector.name).trim().toUpperCase();

            return (
              <div
                key={sector.id}
                className={`flex flex-col border-4 p-3 ${
                  locked
                    ? 'bg-[#0b0d17] border-slate-700'
                    : 'bg-[#0d1629] border-emerald-400 shadow-[0_0_0_2px_#020617]'
                }`}
              >
                {/* Sneak Peek Viewport */}
                <div className="relative w-full aspect-[16/9] border-2 border-slate-600 bg-[#050812] overflow-hidden mb-3">
                  <LevelSneakPeek
                    sector={sector}
                    sectorIdx={idx}
                    assets={assets}
                    locked={locked}
                  />

                  {/* Stage Tag */}
                  <div
                    className={`absolute top-2 left-2 px-2 py-1 border-2 font-pixel text-[9px] ${
                      locked
                        ? 'bg-[#090d16]/95 border-slate-500 text-slate-300'
                        : 'bg-emerald-700 border-emerald-200 text-white'
                    }`}
                  >
                    STAGE {stageNum}
                  </div>

                  {/* Locked Pixel Sign Stamp */}
                  {locked && (
                    <div className="absolute inset-0 flex flex-col items-center justify-center p-2 pointer-events-none">
                      <div className="bg-[#18070a]/95 border-4 border-red-500 shadow-[0_0_0_3px_#020617] px-4 py-2.5 flex flex-col items-center gap-1.5">
                        <PixelLockIcon className="w-7 h-7 text-amber-300" />
                        <span className="font-pixel text-[10px] sm:text-xs text-red-400 tracking-wider">
                          LOCKED
                        </span>
                      </div>
                    </div>
                  )}
                </div>

                {/* Stage Pixel Info & Action */}
                <div className="flex flex-col flex-1 justify-between gap-3">
                  <div>
                    <h3
                      className={`font-pixel text-[10px] sm:text-xs leading-snug ${
                        locked ? 'text-slate-400' : 'text-white'
                      }`}
                    >
                      {shortTitle}
                    </h3>

                    <div className="flex flex-wrap items-center gap-2 mt-2 font-pixel text-[8px]">
                      <span className="px-2 py-1 bg-[#070b14] border border-slate-600 text-red-400">
                        {sector.enemyCountTarget} ENEMIES
                      </span>
                      {sector.hasShips && (
                        <span className="px-2 py-1 bg-[#070b14] border border-slate-600 text-sky-300">
                          SAUCERS
                        </span>
                      )}
                      {sector.bossCount > 0 && (
                        <span className="px-2 py-1 bg-[#070b14] border border-amber-500/80 text-amber-300">
                          BOSS X{sector.bossCount}
                        </span>
                      )}
                    </div>
                  </div>

                  {locked ? (
                    <div className="w-full py-2.5 px-3 bg-[#17090d] border-2 border-red-800/80 text-center font-pixel text-[9px] text-red-300">
                      CLEAR STAGE {String(idx).padStart(2, '0')} TO UNLOCK
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => onSelectStage(idx)}
                      className="w-full py-2.5 px-3 bg-emerald-600 hover:bg-emerald-500 border-2 border-emerald-200 text-white font-pixel text-[10px] cursor-pointer active:translate-y-0.5"
                    >
                      PLAY STAGE {stageNum} ▶
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
