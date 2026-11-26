import React, { useEffect, useMemo, useRef, useState } from 'react';
import { soundEngine } from '../game/audio';
import type { LoadedAssets } from '../game/types';

interface EndingBeat {
  speaker: 'genie' | 'man';
  label: string;
  text: string;
}

const ENDING_BEATS: EndingBeat[] = [
  {
    speaker: 'man',
    label: 'MAN',
    text: 'Thank you, Genie, for making me save the day! Goodbye!',
  },
  {
    speaker: 'genie',
    label: 'GENIE',
    text: 'Anything for you, monster slayer. Farewell, friend!',
  },
];

interface CreditEntry {
  role: string;
  name: string;
}

const CREDIT_ENTRIES: CreditEntry[] = [
  { role: 'Creator', name: 'Lashya Jayasuriya' },
  { role: 'Main Menu Song by', name: 'Monume' },
  { role: 'Story Mode Song by', name: 'Frost Gaming' },
  { role: 'Default Play Song by', name: 'The Music Vibez' },
  { role: 'End Credits Song by', name: 'Kulakova' },
];

interface EndingCutsceneProps {
  assets: LoadedAssets;
  kills: number;
  score: number;
  muted: boolean;
  onToggleMute: () => void;
  onComplete: () => void;
}

export const EndingCutscene: React.FC<EndingCutsceneProps> = ({
  assets,
  kills,
  score,
  muted,
  onToggleMute,
  onComplete,
}) => {
  const logoUrl = useMemo(() => assets.logo.canvas.toDataURL(), [assets.logo]);
  const thanksLogoUrl = useMemo(
    () => assets.thanksForPlayingLogo.canvas.toDataURL(),
    [assets.thanksForPlayingLogo]
  );
  const bgLastUrl = useMemo(() => assets.storyBgLast.canvas.toDataURL(), [assets.storyBgLast]);
  const genieUrl = useMemo(() => assets.genieSprite.canvas.toDataURL(), [assets.genieSprite]);
  const manUrl = useMemo(() => assets.manSprite.canvas.toDataURL(), [assets.manSprite]);
  const soundUrl = useMemo(() => assets.soundBtn.canvas.toDataURL(), [assets.soundBtn]);
  const monsterUrls = useMemo(() => {
    const pool = [...assets.groundEnemies, ...assets.bossEnemies];
    const picks: string[] = [];
    const step = Math.max(1, Math.floor(pool.length / 3));
    for (let i = 0; i < 3 && i * step < pool.length; i++) {
      picks.push(pool[i * step].canvas.toDataURL());
    }
    return picks;
  }, [assets.groundEnemies, assets.bossEnemies]);

  const [stage, setStage] = useState<'dialogue' | 'credits' | 'finale'>('dialogue');
  const [beatIndex, setBeatIndex] = useState(0);
  const [charCount, setCharCount] = useState(0);
  const [fadeToBlack, setFadeToBlack] = useState(false);
  const [creditsReady, setCreditsReady] = useState(false);
  const [finaleFlash, setFinaleFlash] = useState(false);
  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;

  const currentBeat = ENDING_BEATS[beatIndex];
  const isTyping = stage === 'dialogue' && charCount < currentBeat.text.length;

  useEffect(() => {
    if (stage === 'dialogue') {
      soundEngine.setMusicMode('story');
    } else if (stage === 'credits') {
      soundEngine.setMusicMode('credits');
    } else {
      soundEngine.setMusicMode('menu');
    }
  }, [stage]);

  useEffect(() => {
    if (stage !== 'dialogue') return;
    setCharCount(0);
  }, [beatIndex, stage]);

  useEffect(() => {
    if (stage !== 'dialogue' || !isTyping) return;
    const timer = window.setTimeout(() => {
      setCharCount((c) => c + 1);
    }, 34);
    return () => window.clearTimeout(timer);
  }, [charCount, isTyping, stage]);

  const startFinale = () => {
    setStage((prev) => (prev === 'finale' ? prev : 'finale'));
  };

  useEffect(() => {
    if (stage !== 'credits') return;
    const readyTimer = window.setTimeout(() => {
      setCreditsReady(true);
    }, 18200);
    const unsubEnded = soundEngine.onCreditsEnded(() => {
      startFinale();
    });
    return () => {
      window.clearTimeout(readyTimer);
      unsubEnded();
    };
  }, [stage]);

  useEffect(() => {
    if (stage !== 'finale') return;
    setFinaleFlash(false);
    const shootTimer = window.setTimeout(() => {
      soundEngine.playShoot('pistol');
    }, 1620);
    const boomTimer = window.setTimeout(() => {
      soundEngine.playRedExplosion(1.1);
    }, 2020);
    const fanfareTimer = window.setTimeout(() => {
      soundEngine.playSectorClear();
    }, 2480);
    const flashTimer = window.setTimeout(() => {
      setFinaleFlash(true);
    }, 3550);
    const doneTimer = window.setTimeout(() => {
      onCompleteRef.current();
    }, 4250);

    return () => {
      window.clearTimeout(shootTimer);
      window.clearTimeout(boomTimer);
      window.clearTimeout(fanfareTimer);
      window.clearTimeout(flashTimer);
      window.clearTimeout(doneTimer);
    };
  }, [stage]);

  const triggerCreditsTransition = () => {
    if (fadeToBlack) return;
    setFadeToBlack(true);
    window.setTimeout(() => {
      setStage('credits');
      setFadeToBlack(false);
    }, 650);
  };

  const triggerImmediateMenuExit = () => {
    if (finaleFlash) return;
    setFinaleFlash(true);
    window.setTimeout(() => {
      onComplete();
    }, 550);
  };

  const handleAdvanceDialogue = () => {
    if (fadeToBlack) return;
    if (isTyping) {
      setCharCount(currentBeat.text.length);
      return;
    }
    if (beatIndex + 1 < ENDING_BEATS.length) {
      setBeatIndex((i) => i + 1);
    } else {
      triggerCreditsTransition();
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
        if (stage === 'dialogue') {
          handleAdvanceDialogue();
        } else if (stage === 'credits' && creditsReady) {
          startFinale();
        } else if (stage === 'finale') {
          triggerImmediateMenuExit();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  if (stage === 'finale') {
    const leadMonster = monsterUrls[0];
    const extraMonsters = monsterUrls.slice(1);
    return (
      <div className="fixed inset-0 z-40 bg-[#050816] flex flex-col justify-between p-4 sm:p-8 select-none overflow-hidden animate-story-fade-in">
        <img
          src={bgLastUrl}
          alt=""
          aria-hidden="true"
          referrerPolicy="no-referrer"
          className="pixelated absolute inset-0 w-full h-full object-cover opacity-50 pointer-events-none"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-b from-[#040611]/80 via-[#080d22]/45 to-[#03050c]/90 pointer-events-none"
        />

        {/* Top Sound & Skip to Main Menu */}
        <div className="relative z-20 flex items-center justify-end gap-2.5">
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
              className={`pixelated w-7 h-7 block ${muted ? 'opacity-45' : 'opacity-100'}`}
            />
            {muted && (
              <span
                aria-hidden="true"
                className="absolute inset-1.5 flex items-center justify-center pointer-events-none"
              >
                <span className="block w-7 h-1 bg-red-500 rotate-45 rounded" />
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={triggerImmediateMenuExit}
            className="font-pixel text-[10px] sm:text-xs text-slate-200 hover:text-amber-300 px-3 py-2 bg-[#0b1020] border-2 border-slate-500 hover:border-amber-300 cursor-pointer"
          >
            MAIN MENU &gt;&gt;
          </button>
        </div>

        {/* Action Finale Stage: Man, Genie & Monsters rise up, pull cool moves, shoot monster, warp to Main Menu */}
        <div className="relative z-10 flex-1 flex items-center justify-center max-w-4xl w-full mx-auto">
          {/* Left Heroes: Genie & Man */}
          <div className="relative flex items-end gap-3 sm:gap-8 mr-auto pl-2 sm:pl-10">
            <img
              src={genieUrl}
              alt="Genie"
              referrerPolicy="no-referrer"
              className="pixelated h-32 sm:h-48 w-auto drop-shadow-[0_0_24px_rgba(56,189,248,0.8)] animate-finale-genie"
            />
            <div className="relative flex items-center">
              <img
                src={manUrl}
                alt="Man"
                referrerPolicy="no-referrer"
                className="pixelated h-28 sm:h-44 w-auto drop-shadow-[0_0_20px_rgba(251,191,36,0.75)] animate-finale-man"
              />
              {/* Blaster Energy Shot flying from Man toward the Monsters */}
              <div
                aria-hidden="true"
                className="absolute left-full top-1/2 -translate-y-1/2 pointer-events-none animate-finale-bolt"
              >
                <div className="flex items-center">
                  <div className="w-8 sm:w-12 h-2.5 sm:h-3 bg-gradient-to-r from-amber-200 via-yellow-400 to-red-500 shadow-[0_0_16px_rgba(251,191,36,0.95)] border border-white" />
                </div>
              </div>
            </div>
          </div>

          {/* Right Squad: Lead Monster getting blasted + Flanking Monsters scattering */}
          <div className="relative flex items-end gap-2 sm:gap-5 ml-auto pr-2 sm:pr-10">
            {leadMonster && (
              <div className="relative flex items-center justify-center">
                <img
                  src={leadMonster}
                  alt="Monster"
                  referrerPolicy="no-referrer"
                  className="pixelated h-28 sm:h-44 w-auto drop-shadow-[0_0_16px_rgba(239,68,68,0.7)] animate-finale-monster-hit"
                />
                {/* Pixel Explosion Burst on Impact */}
                <svg
                  viewBox="0 0 16 16"
                  shapeRendering="crispEdges"
                  aria-hidden="true"
                  className="pixelated absolute w-24 h-24 sm:w-36 sm:h-36 pointer-events-none animate-finale-boom"
                >
                  <rect x="7" y="0" width="2" height="3" fill="#fef08a" />
                  <rect x="7" y="13" width="2" height="3" fill="#fef08a" />
                  <rect x="0" y="7" width="3" height="2" fill="#fef08a" />
                  <rect x="13" y="7" width="3" height="2" fill="#fef08a" />
                  <rect x="2" y="2" width="2" height="2" fill="#fb923c" />
                  <rect x="12" y="2" width="2" height="2" fill="#fb923c" />
                  <rect x="2" y="12" width="2" height="2" fill="#fb923c" />
                  <rect x="12" y="12" width="2" height="2" fill="#fb923c" />
                  <rect x="4" y="4" width="8" height="8" fill="#ef4444" />
                  <rect x="5" y="5" width="6" height="6" fill="#f97316" />
                  <rect x="6" y="6" width="4" height="4" fill="#fef9c3" />
                </svg>
              </div>
            )}
            {extraMonsters.map((mUrl, idx) => (
              <img
                key={idx}
                src={mUrl}
                alt="Monster"
                referrerPolicy="no-referrer"
                className="pixelated h-22 sm:h-32 w-auto drop-shadow-[0_0_12px_rgba(239,68,68,0.5)] animate-finale-monster-scatter"
              />
            ))}
          </div>
        </div>

        {/* Bottom Caption */}
        <div className="relative z-10 text-center pb-4">
          <span className="font-pixel text-[10px] sm:text-xs text-amber-300 tracking-widest drop-shadow-[0_2px_6px_rgba(0,0,0,0.95)]">
            MONSTER SLAYER RETURNS!
          </span>
        </div>

        {/* Luminous White Main Menu Transition Bloom */}
        <div
          aria-hidden="true"
          className={`fixed inset-0 z-50 pointer-events-none bg-white transition-all duration-700 ease-in ${
            finaleFlash ? 'opacity-100 scale-105' : 'opacity-0 scale-100'
          }`}
        />
      </div>
    );
  }

  if (stage === 'credits') {
    return (
      <div className="fixed inset-0 z-40 bg-black flex flex-col justify-between p-4 sm:p-8 select-none overflow-hidden animate-story-fade-in">
        {/* Top-right Sound & Continue/Skip */}
        <div className="relative z-20 flex items-center justify-end gap-2.5">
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
              className={`pixelated w-7 h-7 block ${muted ? 'opacity-45' : 'opacity-100'}`}
            />
            {muted && (
              <span
                aria-hidden="true"
                className="absolute inset-1.5 flex items-center justify-center pointer-events-none"
              >
                <span className="block w-7 h-1 bg-red-500 rotate-45 rounded" />
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={startFinale}
            className="font-pixel text-[10px] sm:text-xs text-slate-200 hover:text-amber-300 px-3 py-2 bg-[#0b1020] border-2 border-slate-500 hover:border-amber-300 cursor-pointer"
          >
            {creditsReady ? 'CONTINUE ▶' : 'SKIP >>'}
          </button>
        </div>

        {/* Scrolling End Credits Roll on Black Screen */}
        <div className="relative z-10 flex-1 flex items-center justify-center overflow-y-auto overflow-x-hidden">
          <div className="w-full max-w-2xl text-center animate-credits-scroll px-4 py-4 my-auto">
            <img
              src={logoUrl}
              alt="Danger Area"
              referrerPolicy="no-referrer"
              className="pixelated w-[220px] sm:w-[300px] h-auto mx-auto mb-3 drop-shadow-[0_10px_24px_rgba(239,68,68,0.35)]"
            />
            <div className="font-pixel text-xs sm:text-sm text-amber-300 tracking-[0.25em] mb-7 pb-3 border-b-2 border-slate-800">
              CREDITS
            </div>

            <div className="space-y-5">
              {CREDIT_ENTRIES.map((entry) => (
                <div key={entry.role} className="flex flex-col items-center gap-1.5">
                  <span className="font-pixel text-[9px] sm:text-[11px] uppercase tracking-wider text-sky-400">
                    {entry.role}
                  </span>
                  <span className="font-pixel text-xs sm:text-base text-white tracking-wide">
                    {entry.name}
                  </span>
                </div>
              ))}
            </div>

            <div className="mt-7 pt-5 border-t-2 border-slate-800 flex items-center justify-center gap-6 font-pixel text-[10px] sm:text-xs text-slate-300">
              <span>KILLS {kills}</span>
              <span className="text-slate-600">|</span>
              <span className="text-amber-400">SCORE {score}</span>
            </div>

            {/* Thank You For Playing Pixel Logo */}
            <img
              src={thanksLogoUrl}
              alt="THANK YOU FOR PLAYING"
              referrerPolicy="no-referrer"
              className="pixelated w-48 sm:w-64 h-auto mx-auto mt-6 drop-shadow-[0_0_16px_rgba(251,191,36,0.45)]"
            />

            {/* Bottom Credits Screenshots */}
            <div className="mt-6 grid grid-cols-3 gap-2.5 sm:gap-4 max-w-xl mx-auto">
              {[
                {
                  src: '/assets/aistudio/Screenshot_20261126_174103_Chrome_7d76cc83.jpg',
                  alt: 'Danger Area battle screenshot 1',
                },
                {
                  src: '/assets/aistudio/Screenshot_20261126_174054_Chrome_830e01a9.jpg',
                  alt: 'Danger Area battle screenshot 2',
                },
                {
                  src: '/assets/aistudio/Screenshot_20261126_190650_Chrome_54bdacbf.jpg',
                  alt: 'Danger Area battle screenshot 3',
                },
              ].map((shot) => (
                <div
                  key={shot.src}
                  className="bg-[#090d16] border-2 border-slate-500 p-1 shadow-[0_4px_14px_rgba(0,0,0,0.85)]"
                >
                  <img
                    src={shot.src}
                    alt={shot.alt}
                    referrerPolicy="no-referrer"
                    className="pixelated w-full aspect-square object-cover block"
                  />
                </div>
              ))}
            </div>

            {creditsReady && (
              <div className="mt-7">
                <button
                  type="button"
                  onClick={startFinale}
                  className="px-6 py-3 bg-emerald-600 hover:bg-emerald-500 border-2 border-emerald-200 text-white font-pixel text-xs cursor-pointer active:translate-y-0.5"
                >
                  CONTINUE ▶
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  const shownText = currentBeat.text.slice(0, charCount);

  return (
    <div
      onClick={handleAdvanceDialogue}
      role="presentation"
      className="fixed inset-0 z-40 flex flex-col justify-between p-4 sm:p-8 bg-[#050816] cursor-pointer select-none overflow-hidden animate-story-fade-in"
    >
      <img
        src={bgLastUrl}
        alt=""
        aria-hidden="true"
        referrerPolicy="no-referrer"
        className="pixelated absolute inset-0 w-full h-full object-cover pointer-events-none"
      />
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-gradient-to-b from-[#050816]/35 via-transparent to-[#050816]/80 pointer-events-none"
      />
      {/* Top Sound & Skip Controls */}
      <div className="flex justify-end items-center gap-2.5 relative z-10">
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onToggleMute();
          }}
          aria-label={muted ? 'Unmute audio' : 'Mute audio'}
          className="relative p-1.5 bg-[#090d16]/85 border-2 border-slate-600 hover:border-slate-400 rounded cursor-pointer transition-transform active:scale-95"
        >
          <img
            src={soundUrl}
            alt="Sound"
            referrerPolicy="no-referrer"
            className={`pixelated w-7 h-7 block ${muted ? 'opacity-45' : 'opacity-100'}`}
          />
          {muted && (
            <span
              aria-hidden="true"
              className="absolute inset-1.5 flex items-center justify-center pointer-events-none"
            >
              <span className="block w-7 h-1 bg-red-500 rotate-45 rounded" />
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            triggerCreditsTransition();
          }}
          className="font-pixel text-[10px] sm:text-xs text-slate-300 hover:text-amber-300 px-3 py-2 bg-[#0b1020] border-2 border-slate-500 cursor-pointer"
        >
          SKIP &gt;&gt;
        </button>
      </div>

      {/* Center Stage: Genie & Man Reunion & Waving Goodbye */}
      <div className="relative z-10 flex-1 flex items-end justify-center gap-8 sm:gap-20 pb-6 sm:pb-10 max-w-3xl w-full mx-auto">
        <div
          className={`flex flex-col items-center transition-all duration-500 ${
            currentBeat.speaker === 'genie'
              ? 'scale-105 opacity-100 drop-shadow-[0_0_24px_rgba(56,189,248,0.55)]'
              : 'scale-95 opacity-80'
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
          className={`relative flex flex-col items-center transition-all duration-500 ${
            currentBeat.speaker === 'man'
              ? 'scale-105 opacity-100 drop-shadow-[0_0_20px_rgba(251,191,36,0.45)]'
              : 'scale-95 opacity-80'
          }`}
        >
          <span
            aria-hidden="true"
            className="mb-1 px-2 py-0.5 bg-amber-500/90 border-2 border-amber-100 text-[#050816] font-pixel text-[8px] sm:text-[9px] animate-bounce shadow-[0_2px_0_#78350f]"
          >
            BYE!
          </span>
          <img
            src={manUrl}
            alt="Man waving goodbye"
            referrerPolicy="no-referrer"
            className="pixelated h-32 sm:h-48 w-auto animate-man-wave"
          />
        </div>
      </div>

      {/* Bottom Retro Pixel Dialogue Box */}
      <div className="relative z-10 w-full max-w-3xl mx-auto pb-2 sm:pb-4">
        <div className="relative bg-[#080d1d] border-4 border-slate-100 shadow-[0_0_0_4px_#04060d] p-4 sm:p-6 min-h-[124px] sm:min-h-[144px] flex flex-col justify-between">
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
              {isTyping ? '...' : beatIndex + 1 < ENDING_BEATS.length ? 'NEXT ▶' : 'CREDITS ▶'}
            </span>
          </div>
        </div>
      </div>

      {/* Black Fade Overlay into End Credits */}
      <div
        aria-hidden="true"
        className={`fixed inset-0 z-50 pointer-events-none bg-black transition-opacity duration-600 ease-in ${
          fadeToBlack ? 'opacity-100' : 'opacity-0'
        }`}
      />
    </div>
  );
};
