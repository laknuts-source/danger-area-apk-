import React, { useEffect, useMemo, useState } from 'react';
import type { LoadedAssets } from '../game/types';

interface StoryBeat {
  speaker: 'genie' | 'man';
  label: string;
  text: string;
}

const STORY_BEATS: StoryBeat[] = [
  {
    speaker: 'genie',
    label: 'GENIE',
    text: 'Your last wish?',
  },
  {
    speaker: 'man',
    label: 'MAN',
    text: 'I wish to be a monster slayer.',
  },
  {
    speaker: 'genie',
    label: 'GENIE',
    text: 'Your wish is my command.',
  },
];

interface StoryCutsceneProps {
  assets: LoadedAssets;
  onComplete: () => void;
}

export const StoryCutscene: React.FC<StoryCutsceneProps> = ({ assets, onComplete }) => {
  const bgUrl = useMemo(() => assets.storyBgFirst.canvas.toDataURL(), [assets.storyBgFirst]);
  const genieUrl = useMemo(() => assets.genieSprite.canvas.toDataURL(), [assets.genieSprite]);
  const manUrl = useMemo(() => assets.manSprite.canvas.toDataURL(), [assets.manSprite]);

  const [beatIndex, setBeatIndex] = useState(0);
  const [charCount, setCharCount] = useState(0);
  const [whiteFlash, setWhiteFlash] = useState(false);

  const currentBeat = STORY_BEATS[beatIndex];
  const isTyping = charCount < currentBeat.text.length;

  useEffect(() => {
    setCharCount(0);
  }, [beatIndex]);

  useEffect(() => {
    if (!isTyping) return;
    const timer = window.setTimeout(() => {
      setCharCount((c) => c + 1);
    }, 34);
    return () => window.clearTimeout(timer);
  }, [charCount, isTyping]);

  const triggerWhiteTransition = () => {
    if (whiteFlash) return;
    setWhiteFlash(true);
    window.setTimeout(() => {
      onComplete();
    }, 700);
  };

  const handleAdvance = () => {
    if (whiteFlash) return;
    if (isTyping) {
      setCharCount(currentBeat.text.length);
      return;
    }
    if (beatIndex + 1 < STORY_BEATS.length) {
      setBeatIndex((i) => i + 1);
    } else {
      triggerWhiteTransition();
    }
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        e.code === 'Space' ||
        e.code === 'Enter' ||
        e.code === 'KeyF' ||
        e.key === 'f' ||
        e.key === 'F'
      ) {
        e.preventDefault();
        handleAdvance();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  const shownText = currentBeat.text.slice(0, charCount);

  return (
    <div
      onClick={handleAdvance}
      role="presentation"
      className="fixed inset-0 z-30 flex flex-col justify-between p-4 sm:p-8 bg-[#050816] cursor-pointer select-none overflow-hidden"
    >
      <img
        src={bgUrl}
        alt=""
        aria-hidden="true"
        referrerPolicy="no-referrer"
        className="pixelated absolute inset-0 w-full h-full object-cover pointer-events-none"
      />
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-gradient-to-b from-[#050816]/45 via-[#050816]/20 to-[#050816]/75 pointer-events-none"
      />
      {/* Top Skip Button */}
      <div className="flex justify-end relative z-10">
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            triggerWhiteTransition();
          }}
          className="font-pixel text-[10px] sm:text-xs text-slate-300 hover:text-amber-300 px-3 py-2 bg-[#0b1020] border-2 border-slate-500 cursor-pointer"
        >
          SKIP &gt;&gt;
        </button>
      </div>

      {/* Center Stage: Genie & Man Facing Each Other */}
      <div className="relative z-10 flex-1 flex items-end justify-center gap-8 sm:gap-20 pb-6 sm:pb-10 max-w-3xl w-full mx-auto">
        <div
          className={`flex flex-col items-center transition-all duration-500 ${
            whiteFlash
              ? 'scale-125 brightness-200 drop-shadow-[0_0_55px_rgba(255,255,255,1)]'
              : currentBeat.speaker === 'genie'
                ? 'scale-105 opacity-100 drop-shadow-[0_0_24px_rgba(56,189,248,0.55)]'
                : 'scale-95 opacity-60'
          }`}
        >
          <img
            src={genieUrl}
            alt="Genie"
            referrerPolicy="no-referrer"
            className="pixelated h-36 sm:h-52 w-auto animate-[bounce_3.2s_ease-in-out_infinite]"
          />
        </div>

        <div
          className={`flex flex-col items-center transition-all duration-500 ${
            whiteFlash
              ? 'scale-110 brightness-150'
              : currentBeat.speaker === 'man'
                ? 'scale-105 opacity-100 drop-shadow-[0_0_20px_rgba(251,191,36,0.45)]'
                : 'scale-95 opacity-60'
          }`}
        >
          <img
            src={manUrl}
            alt="Man"
            referrerPolicy="no-referrer"
            className="pixelated h-32 sm:h-48 w-auto -scale-x-100"
          />
        </div>
      </div>

      {/* Bottom Retro Pixel Dialogue Box */}
      <div className="relative z-10 w-full max-w-3xl mx-auto pb-2 sm:pb-4">
        <div className="relative bg-[#080d1d] border-4 border-slate-100 shadow-[0_0_0_4px_#04060d] p-4 sm:p-6 min-h-[124px] sm:min-h-[144px] flex flex-col justify-between">
          {/* Speaker Pixel Nameplate */}
          <div
            className={`inline-block self-start -mt-9 sm:-mt-10 mb-3 px-3 py-1.5 border-2 font-pixel text-[10px] sm:text-xs tracking-wider ${
              currentBeat.speaker === 'genie'
                ? 'bg-sky-700 border-sky-200 text-sky-100'
                : 'bg-amber-700 border-amber-200 text-amber-100'
            }`}
          >
            {currentBeat.label}
          </div>

          <p className="font-pixel text-xs sm:text-base leading-relaxed text-white tracking-wide">
            {shownText}
            <span className="inline-block w-2.5 h-4 bg-amber-300 ml-1 align-middle animate-pulse" />
          </p>

          <div className="flex justify-end mt-4">
            <span className="font-pixel text-[10px] text-amber-300 animate-pulse">
              {isTyping ? '...' : beatIndex + 1 < STORY_BEATS.length ? 'NEXT ▶' : 'ENTER ▶'}
            </span>
          </div>
        </div>
      </div>

      {/* Cool Luminous White Transition Bloom into Main Menu */}
      <div
        aria-hidden="true"
        className={`fixed inset-0 z-50 pointer-events-none bg-white transition-all duration-700 ease-in ${
          whiteFlash ? 'opacity-100 scale-105' : 'opacity-0 scale-100'
        }`}
      />
    </div>
  );
};
