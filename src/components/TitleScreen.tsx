import React, { useMemo, useState } from 'react';
import type { ControlMode, LoadedAssets } from '../game/types';
import { PixelQuestionIcon } from './HowToPlayModal';

export const PixelSaveIcon: React.FC<{ className?: string }> = ({ className = 'w-4 h-4' }) => (
  <svg
    viewBox="0 0 9 9"
    className={`pixelated ${className}`}
    shapeRendering="crispEdges"
    aria-hidden="true"
  >
    <rect x="0" y="0" width="8" height="9" fill="currentColor" />
    <rect x="8" y="1" width="1" height="8" fill="currentColor" />
    <rect x="2" y="1" width="4" height="3" fill="#0b1020" />
    <rect x="4" y="1" width="1" height="2" fill="currentColor" />
    <rect x="2" y="5" width="5" height="3" fill="#0b1020" />
  </svg>
);

interface TitleScreenProps {
  assets: LoadedAssets;
  muted: boolean;
  controlMode: ControlMode;
  onSelectControlMode: (mode: ControlMode) => void;
  onToggleMute: () => void;
  onOpenHelp: () => void;
  onOpenStages: () => void;
  onSaveGame: () => void;
  onRequestNewGame: () => void;
  onStart: () => void;
}

export const TitleScreen: React.FC<TitleScreenProps> = ({
  assets,
  muted,
  controlMode,
  onSelectControlMode,
  onToggleMute,
  onOpenHelp,
  onOpenStages,
  onSaveGame,
  onRequestNewGame,
  onStart,
}) => {
  const logoUrl = useMemo(() => assets.logo.canvas.toDataURL(), [assets.logo]);
  const playUrl = useMemo(() => assets.playBtn.canvas.toDataURL(), [assets.playBtn]);
  const levelUrl = useMemo(() => assets.levelBtn.canvas.toDataURL(), [assets.levelBtn]);
  const saveUrl = useMemo(() => assets.saveBtn.canvas.toDataURL(), [assets.saveBtn]);
  const newGameUrl = useMemo(() => assets.newGameBtn.canvas.toDataURL(), [assets.newGameBtn]);
  const soundUrl = useMemo(() => assets.soundBtn.canvas.toDataURL(), [assets.soundBtn]);
  const [justSaved, setJustSaved] = useState(false);

  const handleSaveClick = () => {
    onSaveGame();
    setJustSaved(true);
    window.setTimeout(() => setJustSaved(false), 1600);
  };

  return (
    <div className="fixed inset-0 z-20 flex flex-col items-center justify-center px-6 py-10 bg-gradient-to-b from-[#07090e]/55 via-[#07090e]/25 to-[#07090e]/65">
      {/* White Dissolve Overlay completing the Genie's wish transition */}
      <div
        aria-hidden="true"
        className="fixed inset-0 z-40 bg-white pointer-events-none animate-white-dissolve"
      />

      {/* Top-right Pixel Question Mark & Sound UI Toggles */}
      <div className="fixed top-4 right-4 z-30 flex items-center gap-2.5">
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
          aria-label={muted ? 'Unmute menu music' : 'Mute menu music'}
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
      </div>

      {/* Center Hero Lockup over Live Gameplay Demo */}
      <div className="relative z-10 flex flex-col items-center max-w-2xl text-center">
        <img
          src={logoUrl}
          alt="Danger Area"
          referrerPolicy="no-referrer"
          className="pixelated w-[320px] sm:w-[440px] h-auto drop-shadow-[0_12px_28px_rgba(0,0,0,0.85)] mb-6 animate-title-logo"
        />

        {/* Attached PLAY Pixel Button */}
        <button
          type="button"
          onClick={onStart}
          aria-label="Play Danger Area"
          className="group relative cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-emerald-400 transition-transform duration-150 hover:scale-105 active:scale-95 animate-title-play mb-5"
        >
          <img
            src={playUrl}
            alt="PLAY"
            referrerPolicy="no-referrer"
            className="pixelated w-44 sm:w-52 h-auto drop-shadow-[0_10px_24px_rgba(0,0,0,0.85)]"
          />
        </button>

        {/* Pixelated Stages, Save Game & New Game Row */}
        <div className="flex flex-wrap items-center justify-center gap-3 mb-3 animate-title-controls">
          <button
            type="button"
            onClick={onOpenStages}
            aria-label="Select Level"
            className="cursor-pointer transition-transform duration-150 hover:scale-105 active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-sky-400"
          >
            <img
              src={levelUrl}
              alt="LEVEL"
              referrerPolicy="no-referrer"
              className="pixelated h-10 sm:h-11 w-auto drop-shadow-[0_6px_14px_rgba(0,0,0,0.85)]"
            />
          </button>

          <button
            type="button"
            onClick={handleSaveClick}
            aria-label={justSaved ? 'Saved!' : 'Save Game'}
            className="relative cursor-pointer transition-transform duration-150 hover:scale-105 active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-fuchsia-400"
          >
            <img
              src={saveUrl}
              alt="SAVE GAME"
              referrerPolicy="no-referrer"
              className={`pixelated h-10 sm:h-11 w-auto drop-shadow-[0_6px_14px_rgba(0,0,0,0.8)] ${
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
              className="pixelated h-10 sm:h-11 w-auto drop-shadow-[0_6px_14px_rgba(0,0,0,0.8)]"
            />
          </button>
        </div>

        {/* Pixelated Mobile / Computer Mode Selector */}
        <div
          role="group"
          aria-label="Control Mode"
          className="flex flex-wrap items-center justify-center gap-3 animate-title-controls"
        >
          <button
            type="button"
            onClick={() => onSelectControlMode('mobile')}
            className={`flex items-center gap-2 px-4 py-2.5 border-4 font-pixel text-[10px] sm:text-xs cursor-pointer transition-transform active:translate-y-0.5 ${
              controlMode === 'mobile'
                ? 'bg-emerald-600 border-emerald-200 text-white shadow-[0_4px_0_#064e3b]'
                : 'bg-[#0b1020]/90 border-slate-500 text-slate-300 hover:border-slate-300 shadow-[0_4px_0_#020617]'
            }`}
          >
            {/* Pixel Phone Icon */}
            <svg width="14" height="18" viewBox="0 0 7 9" className="pixelated shrink-0" aria-hidden="true">
              <rect x="1" y="0" width="5" height="9" fill="currentColor" />
              <rect x="2" y="1" width="3" height="6" fill="#0b1020" />
              <rect x="3" y="7.5" width="1" height="1" fill="#0b1020" />
            </svg>
            <span>MOBILE</span>
          </button>

          <button
            type="button"
            onClick={() => onSelectControlMode('computer')}
            className={`flex items-center gap-2 px-4 py-2.5 border-4 font-pixel text-[10px] sm:text-xs cursor-pointer transition-transform active:translate-y-0.5 ${
              controlMode === 'computer'
                ? 'bg-amber-600 border-amber-200 text-white shadow-[0_4px_0_#78350f]'
                : 'bg-[#0b1020]/90 border-slate-500 text-slate-300 hover:border-slate-300 shadow-[0_4px_0_#020617]'
            }`}
          >
            {/* Pixel Monitor Icon */}
            <svg width="18" height="16" viewBox="0 0 9 8" className="pixelated shrink-0" aria-hidden="true">
              <rect x="0" y="0" width="9" height="6" fill="currentColor" />
              <rect x="1" y="1" width="7" height="4" fill="#0b1020" />
              <rect x="3" y="6" width="3" height="1" fill="currentColor" />
              <rect x="2" y="7" width="5" height="1" fill="currentColor" />
            </svg>
            <span>COMPUTER</span>
          </button>
        </div>
      </div>
    </div>
  );
};
