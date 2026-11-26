import React, { useMemo, useState } from 'react';
import type { HudSnapshot, LoadedAssets } from '../game/types';

interface OverlayModalsProps {
  hud: HudSnapshot;
  assets: LoadedAssets;
  onResume: () => void;
  onNextSector: () => void;
  onRestart: () => void;
  onSaveGame: () => void;
  onRequestNewGame: () => void;
  onReturnTitle: () => void;
}

export const OverlayModals: React.FC<OverlayModalsProps> = ({
  hud,
  assets,
  onResume,
  onNextSector,
  onRestart,
  onSaveGame,
  onRequestNewGame,
  onReturnTitle,
}) => {
  const [justSaved, setJustSaved] = useState(false);

  const handleSave = () => {
    onSaveGame();
    setJustSaved(true);
    window.setTimeout(() => setJustSaved(false), 1600);
  };
  const saveUrl = useMemo(
    () => assets.saveBtn.canvas.toDataURL(),
    [assets.saveBtn]
  );
  const newGameUrl = useMemo(
    () => assets.newGameBtn.canvas.toDataURL(),
    [assets.newGameBtn]
  );
  const resumeUrl = useMemo(
    () => assets.resumeBtn.canvas.toDataURL(),
    [assets.resumeBtn]
  );
  const exitUrl = useMemo(
    () => assets.exitBtn.canvas.toDataURL(),
    [assets.exitBtn]
  );
  const winTitleUrl = useMemo(
    () => assets.winTitle.canvas.toDataURL(),
    [assets.winTitle]
  );
  const nextBtnUrl = useMemo(
    () => assets.nextBtn.canvas.toDataURL(),
    [assets.nextBtn]
  );
  const gameOverTitleUrl = useMemo(
    () => assets.gameOverTitle.canvas.toDataURL(),
    [assets.gameOverTitle]
  );
  const gameOverRestartUrl = useMemo(
    () => assets.gameOverRestart.canvas.toDataURL(),
    [assets.gameOverRestart]
  );
  const gameOverExitUrl = useMemo(
    () => assets.gameOverExit.canvas.toDataURL(),
    [assets.gameOverExit]
  );

  if (hud.phase === 'PAUSED') {
    return (
      <div className="fixed inset-0 z-30 flex items-center justify-center p-4 bg-[#06080e]/88">
        <div className="w-full max-w-md bg-[#0a0f1d] border-4 border-slate-400 shadow-[0_0_0_4px_#020617] p-6 text-center">
          <h2 className="text-lg sm:text-xl font-pixel uppercase tracking-wider text-white">
            PAUSED
          </h2>
          <p className="text-xs text-slate-300 mt-2 font-mono-hud">
            {hud.enemiesRemaining} ENEMIES LEFT
          </p>

          <div className="flex flex-col items-center gap-3 mt-6">
            <button
              type="button"
              onClick={onResume}
              aria-label="Resume"
              className="cursor-pointer transition-transform duration-150 hover:scale-105 active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-red-400"
            >
              <img
                src={resumeUrl}
                alt="RESUME"
                referrerPolicy="no-referrer"
                className="pixelated h-12 sm:h-14 w-auto drop-shadow-[0_6px_14px_rgba(0,0,0,0.85)]"
              />
            </button>
            <div className="flex items-center justify-center gap-3 py-1">
              <button
                type="button"
                onClick={handleSave}
                aria-label={justSaved ? 'Saved!' : 'Save Game'}
                className="relative cursor-pointer transition-transform duration-150 hover:scale-105 active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-fuchsia-400"
              >
                <img
                  src={saveUrl}
                  alt="SAVE GAME"
                  referrerPolicy="no-referrer"
                  className={`pixelated h-10 sm:h-11 w-auto drop-shadow-[0_4px_12px_rgba(0,0,0,0.75)] ${
                    justSaved ? 'brightness-110' : ''
                  }`}
                />
                {justSaved && (
                  <span className="absolute -top-3 left-1/2 -translate-x-1/2 bg-emerald-600 border-2 border-emerald-200 text-white font-pixel text-[8px] px-2 py-0.5 shadow-[0_2px_0_#064e3b] whitespace-nowrap pointer-events-none">
                    SAVED!
                  </span>
                )}
              </button>
              <button
                type="button"
                onClick={onRequestNewGame}
                aria-label="New Game"
                className="cursor-pointer transition-transform duration-150 hover:scale-105 active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-slate-200"
              >
                <img
                  src={newGameUrl}
                  alt="NEW GAME"
                  referrerPolicy="no-referrer"
                  className="pixelated h-10 sm:h-11 w-auto drop-shadow-[0_4px_12px_rgba(0,0,0,0.75)]"
                />
              </button>
            </div>
            <button
              type="button"
              onClick={onReturnTitle}
              aria-label="Exit to Main Menu"
              className="cursor-pointer transition-transform duration-150 hover:scale-105 active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-red-400"
            >
              <img
                src={exitUrl}
                alt="EXIT"
                referrerPolicy="no-referrer"
                className="pixelated h-11 sm:h-12 w-auto drop-shadow-[0_6px_14px_rgba(0,0,0,0.85)]"
              />
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (hud.phase === 'SECTOR_CLEAR') {
    return (
      <div className="fixed inset-0 z-30 flex flex-col items-center justify-center p-6 bg-[#06080e]/90">
        <div className="w-full max-w-lg flex flex-col items-center text-center">
          <img
            src={winTitleUrl}
            alt="WIN!"
            referrerPolicy="no-referrer"
            className="w-[260px] sm:w-[340px] h-auto drop-shadow-[0_12px_28px_rgba(250,204,21,0.45)]"
          />

          <div className="w-full grid grid-cols-3 gap-3 my-6 font-pixel bg-[#0a0f1d]/95 border-4 border-slate-400 shadow-[0_0_0_4px_#020617] p-4">
            <div>
              <div className="text-[9px] uppercase text-slate-400 mb-1.5">KILLS</div>
              <div className="text-base sm:text-lg text-white">{hud.kills}</div>
            </div>
            <div>
              <div className="text-[9px] uppercase text-slate-400 mb-1.5">CREDITS</div>
              <div className="text-base sm:text-lg text-amber-400">{hud.credits}</div>
            </div>
            <div>
              <div className="text-[9px] uppercase text-slate-400 mb-1.5">SCORE</div>
              <div className="text-base sm:text-lg text-emerald-400">{hud.score}</div>
            </div>
          </div>

          <button
            type="button"
            onClick={onNextSector}
            aria-label="Next"
            className="cursor-pointer transition-transform duration-150 hover:scale-105 active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-emerald-400"
          >
            <img
              src={nextBtnUrl}
              alt="NEXT"
              referrerPolicy="no-referrer"
              className="w-48 sm:w-56 h-auto drop-shadow-[0_10px_22px_rgba(34,197,94,0.4)]"
            />
          </button>

          <button
            type="button"
            onClick={handleSave}
            aria-label={justSaved ? 'Saved!' : 'Save Game'}
            className="relative mt-4 cursor-pointer transition-transform duration-150 hover:scale-105 active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-fuchsia-400"
          >
            <img
              src={saveUrl}
              alt="SAVE GAME"
              referrerPolicy="no-referrer"
              className={`pixelated h-11 sm:h-12 w-auto drop-shadow-[0_6px_14px_rgba(0,0,0,0.8)] ${
                justSaved ? 'brightness-110' : ''
              }`}
            />
            {justSaved && (
              <span className="absolute -top-3 left-1/2 -translate-x-1/2 bg-emerald-600 border-2 border-emerald-200 text-white font-pixel text-[8px] px-2 py-0.5 shadow-[0_2px_0_#064e3b] whitespace-nowrap pointer-events-none">
                SAVED!
              </span>
            )}
          </button>
        </div>
      </div>
    );
  }

  if (hud.phase === 'VICTORY') {
    return (
      <div className="fixed inset-0 z-30 flex flex-col items-center justify-center p-6 bg-[#06080e]/92">
        <div className="w-full max-w-lg flex flex-col items-center text-center">
          <img
            src={winTitleUrl}
            alt="WIN!"
            referrerPolicy="no-referrer"
            className="w-[280px] sm:w-[360px] h-auto drop-shadow-[0_12px_28px_rgba(250,204,21,0.45)]"
          />

          <div className="w-full grid grid-cols-2 gap-3 my-6 font-pixel bg-[#0a0f1d]/95 border-4 border-slate-400 shadow-[0_0_0_4px_#020617] p-4">
            <div>
              <div className="text-[9px] uppercase text-slate-400 mb-1.5">KILLS</div>
              <div className="text-lg sm:text-xl text-red-400">{hud.kills}</div>
            </div>
            <div>
              <div className="text-[9px] uppercase text-slate-400 mb-1.5">SCORE</div>
              <div className="text-lg sm:text-xl text-amber-400">{hud.score}</div>
            </div>
          </div>

          <div className="w-full flex gap-3">
            <button
              type="button"
              onClick={onRestart}
              className="flex-1 py-3 px-4 bg-red-600 hover:bg-red-500 border-2 border-red-300 text-white font-pixel text-xs uppercase tracking-wide cursor-pointer active:translate-y-0.5"
            >
              PLAY AGAIN
            </button>
            <button
              type="button"
              onClick={onReturnTitle}
              className="flex-1 py-3 px-4 bg-slate-800 hover:bg-slate-700 border-2 border-slate-500 text-slate-100 font-pixel text-xs uppercase tracking-wide cursor-pointer active:translate-y-0.5"
            >
              MAIN MENU
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (hud.phase === 'GAME_OVER') {
    return (
      <div className="fixed inset-0 z-30 flex flex-col items-center justify-center p-6 bg-[#0b0305]/92">
        <div className="flex flex-col items-center max-w-xl w-full text-center">
          <img
            src={gameOverTitleUrl}
            alt="GAME OVER!"
            referrerPolicy="no-referrer"
            className="pixelated w-[320px] sm:w-[440px] h-auto drop-shadow-[0_14px_30px_rgba(220,38,38,0.55)]"
          />

          <div className="flex items-center justify-center gap-6 sm:gap-10 mt-6">
            <button
              type="button"
              onClick={onRestart}
              aria-label="Restart"
              className="cursor-pointer transition-transform duration-150 hover:scale-110 active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-red-400"
            >
              <img
                src={gameOverRestartUrl}
                alt="RESTART"
                referrerPolicy="no-referrer"
                className="pixelated h-10 sm:h-12 w-auto drop-shadow-[0_6px_14px_rgba(0,0,0,0.8)]"
              />
            </button>

            <span className="text-3xl font-display font-bold text-white/70 select-none" aria-hidden="true">
              /
            </span>

            <button
              type="button"
              onClick={onReturnTitle}
              aria-label="Exit"
              className="cursor-pointer transition-transform duration-150 hover:scale-110 active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-red-400"
            >
              <img
                src={gameOverExitUrl}
                alt="EXIT"
                referrerPolicy="no-referrer"
                className="pixelated h-10 sm:h-12 w-auto drop-shadow-[0_6px_14px_rgba(0,0,0,0.8)]"
              />
            </button>
          </div>

          <div className="mt-6 font-pixel text-[10px] sm:text-xs text-slate-300 tracking-wider">
            KILLS {hud.kills} · SCORE {hud.score}
          </div>
        </div>
      </div>
    );
  }

  return null;
};
