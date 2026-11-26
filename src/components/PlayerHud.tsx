import React, { useMemo } from 'react';
import type { HudSnapshot, LoadedAssets } from '../game/types';
import { WEAPONS_BY_ID } from '../game/weapons';
import { PixelQuestionIcon } from './HowToPlayModal';
import { VirtualJoystick } from './VirtualJoystick';

interface PlayerHudProps {
  hud: HudSnapshot;
  assets: LoadedAssets;
  minimapRef: React.RefObject<HTMLCanvasElement | null>;
  muted: boolean;
  onToggleMute: () => void;
  onOpenHelp: () => void;
  onPause: () => void;
  onJoystickMove: (x: number, y: number) => void;
  onVirtualFire: (firing: boolean) => void;
  onReload: () => void;
}

export const PlayerHud: React.FC<PlayerHudProps> = ({
  hud,
  assets,
  minimapRef,
  muted,
  onToggleMute,
  onOpenHelp,
  onPause,
  onJoystickMove,
  onVirtualFire,
  onReload,
}) => {
  const bulletUrl = useMemo(() => assets.bulletIcon.canvas.toDataURL(), [assets.bulletIcon]);
  const reloadUrl = useMemo(() => assets.reloadIcon.canvas.toDataURL(), [assets.reloadIcon]);
  const soundUrl = useMemo(() => assets.soundBtn.canvas.toDataURL(), [assets.soundBtn]);
  const pauseUrl = useMemo(() => assets.pauseBtn.canvas.toDataURL(), [assets.pauseBtn]);
  const skullUrl = useMemo(() => assets.skullIcon.canvas.toDataURL(), [assets.skullIcon]);
  const healthEmptyUrl = useMemo(() => assets.healthBarEmpty.canvas.toDataURL(), [assets.healthBarEmpty]);
  const healthFullUrl = useMemo(() => assets.healthBarFull.canvas.toDataURL(), [assets.healthBarFull]);
  const shieldEmptyUrl = useMemo(() => assets.shieldBarEmpty.canvas.toDataURL(), [assets.shieldBarEmpty]);
  const shieldFullUrl = useMemo(() => assets.shieldBarFull.canvas.toDataURL(), [assets.shieldBarFull]);

  const activeDef = WEAPONS_BY_ID[hud.activeWeapon];
  const activeState = hud.weapons[hud.activeWeapon];

  const hpFrac = Math.max(0, Math.min(1, hud.hp / Math.max(1, hud.maxHp)));
  const shieldFrac = Math.max(0, Math.min(1, hud.shield / Math.max(1, hud.maxShield)));

  const hpRightInset =
    hpFrac <= 0
      ? 100
      : Math.max(
          0,
          Math.min(
            100,
            (1 -
              (assets.healthFillBounds.startPct +
                (assets.healthFillBounds.endPct - assets.healthFillBounds.startPct) * hpFrac)) *
              100
          )
        );

  const shieldRightInset =
    shieldFrac <= 0
      ? 100
      : Math.max(
          0,
          Math.min(
            100,
            (1 -
              (assets.shieldFillBounds.startPct +
                (assets.shieldFillBounds.endPct - assets.shieldFillBounds.startPct) * shieldFrac)) *
              100
          )
        );

  return (
    <div className="absolute inset-0 z-10 overflow-hidden pointer-events-none flex flex-col justify-between p-3 sm:p-4">
      {/* Top Perimeter Bar */}
      <div className="flex flex-wrap items-start justify-between gap-2 sm:gap-4 w-full min-w-0">
        <div className="flex flex-col items-start gap-2 min-w-0 shrink-0">
          <div className="bg-[#080c18]/95 border-2 border-slate-500 shadow-[0_0_0_2px_#020617] px-3 py-2 flex items-center gap-3 font-pixel text-[11px] sm:text-xs">
            <div className="flex items-center gap-2 text-red-400">
              <img
                src={skullUrl}
                alt="Enemies"
                referrerPolicy="no-referrer"
                className="pixelated w-5 h-5 object-contain block"
              />
              <span>
                {hud.enemiesRemaining}/{hud.enemiesTotal}
              </span>
            </div>
            <span className="text-slate-600" aria-hidden="true">|</span>
            <span className="text-amber-300">{hud.credits}</span>
          </div>

          {/* Pixelated Combo Meter (no text — pure stepped arcade pixel blocks + decay bar) */}
          <div
            role="meter"
            aria-label={`Combo ${hud.combo}x`}
            aria-valuemin={0}
            aria-valuemax={8}
            aria-valuenow={Math.min(8, hud.combo)}
            className={`bg-[#070a14]/95 border-2 shadow-[0_0_0_2px_#020617] p-1.5 flex flex-col gap-1 transition-opacity duration-150 ${
              hud.combo > 0 ? 'border-amber-400 opacity-100' : 'border-slate-700/80 opacity-65'
            }`}
          >
            <div className="flex items-center gap-1">
              {/* Pixel Flame Icon */}
              <svg
                width="14"
                height="14"
                viewBox="0 0 7 7"
                className={`pixelated shrink-0 ${hud.combo > 0 ? 'text-orange-400' : 'text-slate-600'}`}
                aria-hidden="true"
              >
                <rect x="3" y="0" width="1" height="2" fill="currentColor" />
                <rect x="2" y="1" width="3" height="2" fill="currentColor" />
                <rect x="1" y="3" width="5" height="3" fill="currentColor" />
                <rect x="2" y="6" width="3" height="1" fill="currentColor" />
                <rect x="3" y="4" width="1" height="2" fill={hud.combo > 0 ? '#fef08a' : '#1e293b'} />
              </svg>

              <div className="flex items-center gap-0.5">
                {Array.from({ length: 8 }).map((_, idx) => {
                  const lit = hud.combo > idx;
                  const blockColor =
                    idx < 2
                      ? 'bg-amber-400 border-amber-200'
                      : idx < 4
                        ? 'bg-orange-500 border-orange-200'
                        : idx < 6
                          ? 'bg-red-500 border-red-200'
                          : 'bg-rose-500 border-rose-200';
                  return (
                    <span
                      key={idx}
                      className={`block w-2.5 h-3 border ${
                        lit ? `${blockColor} shadow-[0_0_6px_rgba(251,146,60,0.65)]` : 'bg-slate-900 border-slate-700'
                      }`}
                    />
                  );
                })}
              </div>
            </div>

            {/* Segmented Decay Timer Bar */}
            <div className="w-full h-1.5 bg-slate-900 border border-slate-700 overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-amber-400 via-orange-500 to-red-500 transition-[width] duration-75"
                style={{ width: `${Math.round((hud.combo > 0 ? hud.comboProgress : 0) * 100)}%` }}
              />
            </div>
          </div>
        </div>

        {/* Center Boss Pixel Health Bar (appears at end of each stage when Boss spawns) */}
        {hud.bossActive && hud.bossMaxHp > 0 && (() => {
          const bossSegments = 20;
          const bossRatio = Math.max(0, Math.min(1, hud.bossHp / hud.bossMaxHp));
          const litBossSegs = hud.bossHp > 0 ? Math.max(1, Math.ceil(bossRatio * bossSegments)) : 0;
          return (
            <div className="order-last sm:order-none w-full sm:w-auto sm:flex-1 max-w-full sm:max-w-sm mx-auto bg-[#14060a]/95 border-2 border-amber-400 shadow-[0_0_0_2px_#020617] px-2.5 py-1.5">
              <div className="flex items-center justify-between gap-2 font-pixel text-[9px] sm:text-[10px] text-amber-300 mb-1.5">
                <span className="flex items-center gap-1.5">
                  <svg
                    width="14"
                    height="12"
                    viewBox="0 0 7 6"
                    className="pixelated text-amber-400 shrink-0"
                    aria-hidden="true"
                  >
                    <rect x="0" y="1" width="1" height="4" fill="currentColor" />
                    <rect x="3" y="0" width="1" height="5" fill="currentColor" />
                    <rect x="6" y="1" width="1" height="4" fill="currentColor" />
                    <rect x="1" y="2" width="1" height="3" fill="currentColor" />
                    <rect x="5" y="2" width="1" height="3" fill="currentColor" />
                    <rect x="2" y="3" width="3" height="2" fill="currentColor" />
                    <rect x="0" y="5" width="7" height="1" fill="#ef4444" />
                  </svg>
                  <span>BOSS</span>
                </span>
                <span className="text-red-300">
                  {hud.bossHp}/{hud.bossMaxHp}
                </span>
              </div>
              <div
                role="progressbar"
                aria-label="Boss Health"
                aria-valuemin={0}
                aria-valuemax={hud.bossMaxHp}
                aria-valuenow={hud.bossHp}
                className="flex items-center gap-0.5 bg-[#090306] border-2 border-red-950 p-0.5 shadow-[inset_0_0_0_1px_#020617]"
              >
                {Array.from({ length: bossSegments }).map((_, idx) => {
                  const lit = idx < litBossSegs;
                  const segColor =
                    idx < 6
                      ? 'bg-red-500 border-t-red-200 border-red-700'
                      : idx < 13
                        ? 'bg-orange-500 border-t-orange-200 border-orange-700'
                        : 'bg-amber-400 border-t-amber-100 border-amber-600';
                  return (
                    <span
                      key={idx}
                      className={`block flex-1 h-3 border ${
                        lit ? `${segColor} shadow-[0_0_4px_rgba(245,158,11,0.55)]` : 'bg-slate-950 border-slate-800'
                      }`}
                    />
                  );
                })}
              </div>
            </div>
          );
        })()}

        {/* Top Right Attached Pixel Help, Sound & Pause UI Buttons */}
        <div className="flex items-center gap-2 sm:gap-2.5 pointer-events-auto shrink-0 ml-auto">
          <button
            type="button"
            onClick={onOpenHelp}
            aria-label="How to Play"
            className="p-1.5 w-11 h-11 flex items-center justify-center bg-[#090d16]/90 border-2 border-slate-500 hover:border-amber-400 text-amber-300 shadow-[0_0_0_2px_#020617] cursor-pointer transition-transform active:scale-95"
          >
            <PixelQuestionIcon className="w-6 h-6" />
          </button>

          <button
            type="button"
            onClick={onToggleMute}
            aria-label={muted ? 'Unmute audio' : 'Mute audio'}
            className="relative p-1.5 bg-[#090d16]/85 border-2 border-slate-600 hover:border-slate-400 rounded cursor-pointer transition-transform active:scale-95"
          >
            <img
              src={soundUrl}
              alt="Sound"
              referrerPolicy="no-referrer"
              className={`pixelated w-8 h-8 block ${muted ? 'opacity-45' : 'opacity-100'}`}
            />
            {muted && (
              <span
                aria-hidden="true"
                className="absolute inset-1.5 flex items-center justify-center pointer-events-none"
              >
                <span className="block w-8 h-1 bg-red-500 rotate-45 rounded" />
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={onPause}
            aria-label="Pause game"
            className="p-1 bg-[#090d16]/85 border-2 border-slate-600 hover:border-amber-400 rounded cursor-pointer transition-transform active:scale-95"
          >
            <img
              src={pauseUrl}
              alt="Pause"
              referrerPolicy="no-referrer"
              className="pixelated w-9 h-9 block"
            />
          </button>
        </div>
      </div>

      {/* Bottom PlayStation Tactical First-Person HUD */}
      <div className="flex items-end justify-between gap-2 sm:gap-3 w-full min-w-0">
        {/* Bottom Left: Virtual Joystick (Mobile) + Radar Minimap + Vitals */}
        <div className="flex flex-col items-start gap-2 sm:gap-2.5 min-w-0 shrink">
          {hud.controlMode === 'mobile' && (
            <div className="pointer-events-auto">
              <VirtualJoystick onChange={onJoystickMove} />
            </div>
          )}

          <div className="flex items-end gap-2 sm:gap-2.5 min-w-0">
            <div className="hidden sm:block bg-[#090d16]/95 border border-slate-700/80 p-1 rounded shrink-0">
              <canvas
                ref={minimapRef}
                width={92}
                height={92}
                className="block rounded-sm"
              />
            </div>

            <div className="flex flex-col gap-1.5 min-w-0">
              {/* Attached Shield Bar UI */}
              <div className="relative w-36 sm:w-48 max-w-full select-none">
                <img
                  src={shieldEmptyUrl}
                  alt="Shield"
                  referrerPolicy="no-referrer"
                  className="pixelated w-full h-auto block drop-shadow-[0_3px_8px_rgba(0,0,0,0.75)]"
                />
                <img
                  src={shieldFullUrl}
                  alt=""
                  aria-hidden="true"
                  referrerPolicy="no-referrer"
                  style={{ clipPath: `inset(0 ${shieldRightInset}% 0 0)` }}
                  className="pixelated absolute inset-0 w-full h-full object-contain pointer-events-none transition-[clip-path] duration-100"
                />
                <span className="absolute right-2.5 top-1/2 -translate-y-1/2 font-mono-hud text-[11px] font-bold text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.95)]">
                  {hud.shield}/{hud.maxShield}
                </span>
              </div>

              {/* Attached Green-Arrow Red Health Bar UI */}
              <div className="relative w-40 sm:w-52 max-w-full select-none">
                <img
                  src={healthEmptyUrl}
                  alt="Health"
                  referrerPolicy="no-referrer"
                  className="w-full h-auto block drop-shadow-[0_4px_10px_rgba(0,0,0,0.75)]"
                />
                <img
                  src={healthFullUrl}
                  alt=""
                  aria-hidden="true"
                  referrerPolicy="no-referrer"
                  style={{ clipPath: `inset(0 ${hpRightInset}% 0 0)` }}
                  className="absolute inset-0 w-full h-full object-contain pointer-events-none transition-[clip-path] duration-100"
                />
                <span className="absolute right-3 top-1/2 -translate-y-1/2 font-mono-hud text-[11px] font-bold text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.95)]">
                  {hud.hp}/{hud.maxHp}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Bottom Right: Mobile Touch Reload/Shoot Buttons OR Computer Pixel Ammo Display */}
        {hud.controlMode === 'mobile' ? (
          <div className="flex items-end gap-2.5 sm:gap-3 pointer-events-auto shrink-0">
            <button
              type="button"
              onClick={onReload}
              aria-label="Reload Weapon"
              className="relative w-12 h-12 sm:w-14 sm:h-14 active:scale-95 flex items-center justify-center touch-none cursor-pointer"
            >
              <svg
                viewBox="0 0 16 16"
                shapeRendering="crispEdges"
                className="pixelated absolute inset-0 w-full h-full pointer-events-none drop-shadow-[0_3px_0_rgba(2,6,23,0.95)]"
                aria-hidden="true"
              >
                <path d="M5 0h6v1h2v1h1v1h1v2h1v6h-1v2h-1v1h-1v1h-2v1H5v-1H3v-1H2v-1H1v-2H0V5h1V3h1V2h1V1h2z" fill="#020617" />
                <path d="M5 1h6v1h2v1h1v2h1v6h-1v2h-1v1h-2v1H5v-1H3v-1H2v-2H1V5h1V3h1V2h2z" fill="#38bdf8" />
                <path d="M5 2h6v1h2v2h1v6h-1v2h-2v1H5v-1H3v-2H2V5h1V3h2z" fill="#090d16" />
              </svg>
              <img
                src={reloadUrl}
                alt="Reload"
                referrerPolicy="no-referrer"
                className={`pixelated relative z-10 w-6 h-6 sm:w-7 sm:h-7 ${hud.reloading ? 'animate-spin' : ''}`}
              />
            </button>

            <button
              type="button"
              aria-label="Shoot Ammo"
              onPointerDown={(e) => {
                e.stopPropagation();
                e.preventDefault();
                try {
                  if (e.currentTarget.isConnected) {
                    e.currentTarget.setPointerCapture(e.pointerId);
                  }
                } catch {
                  // ignore InvalidStateError for synthetic or inactive pointers
                }
                onVirtualFire(true);
              }}
              onPointerUp={(e) => {
                e.stopPropagation();
                onVirtualFire(false);
              }}
              onPointerCancel={() => onVirtualFire(false)}
              className="relative w-16 h-16 sm:w-20 sm:h-20 active:scale-95 text-white flex flex-col items-center justify-center touch-none cursor-pointer"
            >
              <svg
                viewBox="0 0 24 24"
                shapeRendering="crispEdges"
                className="pixelated absolute inset-0 w-full h-full pointer-events-none drop-shadow-[0_4px_0_rgba(69,10,10,0.95)]"
                aria-hidden="true"
              >
                <path
                  d="M7 0h10v1h3v1h2v2h1v3h1v10h-1v3h-1v2h-2v1h-3v1H7v-1H4v-1H2v-2H1v-3H0V7h1V4h1V2h2V1h3z"
                  fill="#090d16"
                />
                <path
                  d="M7 1h10v1h3v2h2v3h1v10h-1v3h-2v2h-3v1H7v-1H4v-2H2v-3H1V7h1V4h2V2h3z"
                  fill="#fca5a5"
                />
                <path
                  d="M7 2h10v1h2v2h2v2h1v10h-1v2h-2v2h-2v1H7v-1H5v-2H3v-2H2V7h1V5h2V3h2z"
                  fill="#dc2626"
                />
                <rect x="5" y="20" width="14" height="2" fill="#991b1b" />
                <rect x="20" y="7" width="2" height="12" fill="#991b1b" />
              </svg>
              <img
                src={bulletUrl}
                alt="Shoot"
                referrerPolicy="no-referrer"
                className="pixelated relative z-10 w-4 h-7 sm:w-5 sm:h-9"
              />
              <span className="relative z-10 font-pixel text-[9px] sm:text-[10px] leading-none mt-1 sm:mt-1.5 drop-shadow-[0_1px_0_#450a0a]">
                {activeState.mag}/{activeDef.infiniteReserve ? 'INF' : activeState.reserve}
              </span>
            </button>
          </div>
        ) : (
          <div className="flex flex-col items-end gap-1 shrink min-w-0 max-w-full">
            <div className="bg-[#090d16]/95 border-2 border-slate-500 shadow-[0_0_0_2px_#020617] px-3 py-2 sm:px-3.5 sm:py-2.5 flex items-center gap-2.5 sm:gap-3">
              <img
                src={bulletUrl}
                alt="Ammo"
                referrerPolicy="no-referrer"
                className="pixelated w-4 h-7 shrink-0"
              />
              <div className="font-pixel text-[10px] sm:text-xs text-white whitespace-nowrap">
                {hud.reloading ? (
                  <span className="text-sky-300">RELOAD...</span>
                ) : (
                  <span>
                    {activeState.mag}/{activeDef.infiniteReserve ? 'INF' : activeState.reserve}
                  </span>
                )}
              </div>
            </div>
            <span className="font-pixel text-[7px] sm:text-[9px] text-slate-300 bg-[#090d16]/95 px-2 py-0.5 border border-slate-600 shadow-[0_0_0_1px_#020617] tracking-wider text-right max-w-full">
              F / SPACE / CLICK TO SHOOT
            </span>
          </div>
        )}
      </div>
    </div>
  );
};
