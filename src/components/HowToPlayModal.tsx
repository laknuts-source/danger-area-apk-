import React, { useEffect } from 'react';
import type { ControlMode } from '../game/types';

interface HowToPlayModalProps {
  controlMode: ControlMode;
  onClose: () => void;
}

export const PixelQuestionIcon: React.FC<{ className?: string }> = ({ className = 'w-6 h-6' }) => (
  <svg
    viewBox="0 0 9 11"
    className={`pixelated ${className}`}
    shapeRendering="crispEdges"
    aria-hidden="true"
  >
    {/* Top curve */}
    <rect x="2" y="1" width="5" height="1" fill="currentColor" />
    <rect x="1" y="2" width="2" height="2" fill="currentColor" />
    <rect x="6" y="2" width="2" height="3" fill="currentColor" />
    {/* Hook down to stem */}
    <rect x="4" y="5" width="3" height="1" fill="currentColor" />
    <rect x="3" y="6" width="2" height="2" fill="currentColor" />
    {/* Bottom dot */}
    <rect x="3" y="9" width="2" height="2" fill="currentColor" />
  </svg>
);

export const HowToPlayModal: React.FC<HowToPlayModalProps> = ({ controlMode, onClose }) => {
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Escape' || e.code === 'Enter' || e.code === 'Space') {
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
      aria-label="How to Play"
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#04060d]/85"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-2xl max-h-[90vh] overflow-y-auto bg-[#090e1c] border-4 border-slate-200 shadow-[0_0_0_4px_#020617] p-5 sm:p-6 text-left"
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-4 pb-4 border-b-2 border-slate-700">
          <div className="flex items-center gap-3">
            <span className="w-8 h-8 bg-amber-500 border-2 border-amber-200 text-[#090e1c] flex items-center justify-center shrink-0">
              <PixelQuestionIcon className="w-5 h-5" />
            </span>
            <h2 className="font-pixel text-sm sm:text-base text-white tracking-wide">
              HOW TO PLAY
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close How to Play"
            className="font-pixel text-xs px-3 py-2 bg-slate-800 hover:bg-red-600 border-2 border-slate-400 hover:border-red-200 text-white cursor-pointer active:translate-y-0.5"
          >
            X
          </button>
        </div>

        {/* Mobile & Computer Panels */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 my-5">
          {/* Mobile Controls */}
          <div
            className={`p-4 border-4 ${
              controlMode === 'mobile'
                ? 'bg-emerald-950/45 border-emerald-400'
                : 'bg-[#0c1326] border-slate-600'
            }`}
          >
            <div className="flex items-center gap-2.5 mb-3 pb-2 border-b-2 border-slate-700/80">
              <svg
                width="14"
                height="18"
                viewBox="0 0 7 9"
                className="pixelated shrink-0 text-emerald-300"
                shapeRendering="crispEdges"
                aria-hidden="true"
              >
                <rect x="1" y="0" width="5" height="9" fill="currentColor" />
                <rect x="2" y="1" width="3" height="6" fill="#090e1c" />
                <rect x="3" y="7" width="1" height="1" fill="#090e1c" />
              </svg>
              <h3 className="font-pixel text-xs text-emerald-300">MOBILE</h3>
            </div>

            <ul className="space-y-3 font-mono-hud text-xs text-slate-200">
              <li className="flex flex-col gap-0.5">
                <span className="font-pixel text-[10px] text-amber-300">JOYSTICK</span>
                <span>MOVE FORWARD, BACK &amp; TURN</span>
              </li>
              <li className="flex flex-col gap-0.5">
                <span className="font-pixel text-[10px] text-amber-300">DRAG SCREEN</span>
                <span>LOOK AROUND WITHOUT FIRING</span>
              </li>
              <li className="flex flex-col gap-0.5">
                <span className="font-pixel text-[10px] text-amber-300">AMMO BUTTON</span>
                <span>TAP OR HOLD TO SHOOT</span>
              </li>
              <li className="flex flex-col gap-0.5">
                <span className="font-pixel text-[10px] text-amber-300">RELOAD ICON</span>
                <span>RELOAD WEAPON MAG</span>
              </li>
            </ul>
          </div>

          {/* Computer Controls */}
          <div
            className={`p-4 border-4 ${
              controlMode === 'computer'
                ? 'bg-amber-950/40 border-amber-400'
                : 'bg-[#0c1326] border-slate-600'
            }`}
          >
            <div className="flex items-center gap-2.5 mb-3 pb-2 border-b-2 border-slate-700/80">
              <svg
                width="18"
                height="16"
                viewBox="0 0 9 8"
                className="pixelated shrink-0 text-amber-300"
                shapeRendering="crispEdges"
                aria-hidden="true"
              >
                <rect x="0" y="0" width="9" height="6" fill="currentColor" />
                <rect x="1" y="1" width="7" height="4" fill="#090e1c" />
                <rect x="3" y="6" width="3" height="1" fill="currentColor" />
                <rect x="2" y="7" width="5" height="1" fill="currentColor" />
              </svg>
              <h3 className="font-pixel text-xs text-amber-300">COMPUTER</h3>
            </div>

            <ul className="space-y-3 font-mono-hud text-xs text-slate-200">
              <li className="flex flex-col gap-0.5">
                <span className="font-pixel text-[10px] text-sky-300">W A S D / ARROWS</span>
                <span>MOVE, STRAFE &amp; SHIFT TO SPRINT</span>
              </li>
              <li className="flex flex-col gap-0.5">
                <span className="font-pixel text-[10px] text-sky-300">MOUSE</span>
                <span>AIM CAMERA (CLICK TO LOCK)</span>
              </li>
              <li className="flex flex-col gap-0.5">
                <span className="font-pixel text-[10px] text-sky-300">LEFT CLICK / SPACE / F</span>
                <span>SHOOT ENEMIES &amp; BARRELS</span>
              </li>
              <li className="flex flex-col gap-0.5">
                <span className="font-pixel text-[10px] text-sky-300">R / P / ESC</span>
                <span>RELOAD AMMO / PAUSE GAME</span>
              </li>
            </ul>
          </div>
        </div>

        {/* Footer Goal + Close Button */}
        <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-4 border-t-2 border-slate-700">
          <p className="font-mono-hud text-xs text-slate-300">
            ELIMINATE ALL MONSTERS TO WIN EACH SECTOR.
          </p>
          <button
            type="button"
            onClick={onClose}
            className="w-full sm:w-auto px-6 py-2.5 bg-emerald-600 hover:bg-emerald-500 border-2 border-emerald-200 text-white font-pixel text-xs cursor-pointer active:translate-y-0.5"
          >
            GOT IT
          </button>
        </div>
      </div>
    </div>
  );
};
