/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useRef, useState } from 'react';
import { EndingCutscene } from './components/EndingCutscene';
import { HowToPlayModal } from './components/HowToPlayModal';
import { NewGameConfirmModal } from './components/NewGameConfirmModal';
import { OverlayModals } from './components/OverlayModals';
import { PlayerHud } from './components/PlayerHud';
import { StagesModal } from './components/StagesModal';
import { StoryCutscene } from './components/StoryCutscene';
import { TitleScreen } from './components/TitleScreen';
import { soundEngine } from './game/audio';
import { DangerAreaEngine } from './game/engine';
import { RENDER_H, RENDER_W } from './game/renderer';
import { loadAndProcessAssets, loadLoadingGraphic } from './game/spriteProcessor';
import type { BarFillBounds, HudSnapshot, LoadedAssets } from './game/types';

export default function App() {
  const [loadingGraphic, setLoadingGraphic] = useState<{
    emptyUrl: string;
    fullUrl: string;
    barBounds: BarFillBounds;
  } | null>(null);
  const [displayProgress, setDisplayProgress] = useState(0);
  const [loadingDismissed, setLoadingDismissed] = useState(false);
  const [assets, setAssets] = useState<LoadedAssets | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [hud, setHud] = useState<HudSnapshot | null>(null);
  const [muted, setMuted] = useState(false);
  const [showHelp, setShowHelp] = useState(false);
  const [showStages, setShowStages] = useState(false);
  const [showNewGameConfirm, setShowNewGameConfirm] = useState(false);
  const resumeAfterHelpRef = useRef(false);
  const modalOpenRef = useRef(false);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const minimapRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<DangerAreaEngine | null>(null);

  const loadProgressRef = useRef(0);
  const displayProgressRef = useRef(0);

  // 1. Load custom loading graphic immediately, then load & process all sprite sheets
  useEffect(() => {
    let cancelled = false;

    loadLoadingGraphic()
      .then((res) => {
        if (!cancelled) {
          setLoadingGraphic({
            emptyUrl: res.empty.canvas.toDataURL(),
            fullUrl: res.full.canvas.toDataURL(),
            barBounds: res.barBounds,
          });
        }
      })
      .catch(() => {
        // Fallback text still renders if loading graphic fails
      });

    loadAndProcessAssets((p) => {
      if (!cancelled) {
        loadProgressRef.current = p;
      }
    })
      .then((loaded) => {
        if (cancelled) return;
        loadProgressRef.current = 1;
        setAssets(loaded);
        const eng = new DangerAreaEngine(loaded, (snapshot) => {
          setHud(snapshot);
        });
        engineRef.current = eng;
        setHud(eng.getHudSnapshot());
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        setLoadError(err instanceof Error ? err.message : 'Failed to load game assets');
      });

    return () => {
      cancelled = true;
      engineRef.current?.stopLoop();
    };
  }, []);

  // Smoothly animate the LOADING bar progress 0 -> 100% and auto-enter shortly after full
  useEffect(() => {
    if (loadingDismissed) return;
    let raf = 0;
    let doneTimer: number | undefined;
    let last = performance.now();

    const step = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const target = loadProgressRef.current;
      let current = displayProgressRef.current;
      if (current < target) {
        current = Math.min(target, current + Math.max(0.6, (target - current) * 4.5) * dt);
        displayProgressRef.current = current;
        setDisplayProgress(current);
      }
      if (current >= 0.999 && assets && hud) {
        displayProgressRef.current = 1;
        setDisplayProgress(1);
        doneTimer = window.setTimeout(() => {
          setLoadingDismissed(true);
        }, 700);
        return;
      }
      raf = requestAnimationFrame(step);
    };

    raf = requestAnimationFrame(step);
    return () => {
      cancelAnimationFrame(raf);
      if (doneTimer !== undefined) window.clearTimeout(doneTimer);
    };
  }, [assets, hud, loadingDismissed]);

  // 2. Start continuous 60fps loop once loading screen finishes & keep canvas refs attached
  useEffect(() => {
    const eng = engineRef.current;
    if (!eng || !assets || !loadingDismissed) return;
    eng.attachCanvases(canvasRef.current, minimapRef.current);
    eng.startLoop();
    return () => {
      eng.stopLoop();
    };
  }, [assets, loadingDismissed]);

  useEffect(() => {
    if (!loadingDismissed) return;
    engineRef.current?.attachCanvases(canvasRef.current, minimapRef.current);
  }, [hud?.phase, loadingDismissed]);

  // 2b. Sync music track strictly with phase: Story -> Main Menu -> Gameplay -> Ending/Credits
  useEffect(() => {
    const phase = hud?.phase;
    if (phase === 'STORY') {
      soundEngine.setMusicMode('story');
    } else if (phase === 'TITLE') {
      soundEngine.setMusicMode('menu');
    } else if (phase === 'PLAYING' || phase === 'SECTOR_CLEAR') {
      soundEngine.setMusicMode('game');
    } else if (phase === 'PAUSED') {
      soundEngine.setMusicMode('pause_game');
    } else if (phase === 'VICTORY') {
      soundEngine.setMusicMode('credits');
    } else if (phase !== 'ENDING') {
      soundEngine.setMusicMode('none');
    }
  }, [hud?.phase]);

  useEffect(() => {
    return () => {
      soundEngine.setMusicMode('none');
    };
  }, []);

  // 3. Global keyboard, pointer lock & blur listeners
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const eng = engineRef.current;
      if (!eng) return;

      if (
        e.code === 'Space' ||
        e.code === 'KeyF' ||
        e.key === 'f' ||
        e.key === 'F' ||
        e.code === 'ArrowUp' ||
        e.code === 'ArrowDown' ||
        e.code === 'ArrowLeft' ||
        e.code === 'ArrowRight' ||
        e.code === 'Tab'
      ) {
        e.preventDefault();
      }

      if (
        eng.phase === 'TITLE' &&
        !modalOpenRef.current &&
        (e.code === 'Enter' || e.code === 'Space' || e.code === 'KeyF' || e.key === 'f' || e.key === 'F')
      ) {
        soundEngine.setMusicMode('game');
        eng.startNewGame();
        return;
      }

      eng.handleKeyDown(e.code, e.key);
    };

    const onKeyUp = (e: KeyboardEvent) => {
      engineRef.current?.handleKeyUp(e.code, e.key);
    };

    const onBlur = () => {
      engineRef.current?.clearInputs();
    };

    const onPointerLockChange = () => {
      const locked = document.pointerLockElement === canvasRef.current;
      engineRef.current?.setPointerLocked(locked);
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    document.addEventListener('pointerlockchange', onPointerLockChange);

    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
      document.removeEventListener('pointerlockchange', onPointerLockChange);
    };
  }, []);

  const handleToggleMute = () => {
    const next = !muted;
    setMuted(next);
    soundEngine.setMuted(next);
  };

  const handleOpenHelp = () => {
    const eng = engineRef.current;
    if (eng && eng.phase === 'PLAYING') {
      resumeAfterHelpRef.current = true;
      eng.setPhase('PAUSED');
    } else {
      resumeAfterHelpRef.current = false;
    }
    setShowHelp(true);
  };

  const handleCloseHelp = () => {
    setShowHelp(false);
    const eng = engineRef.current;
    if (resumeAfterHelpRef.current && eng && eng.phase === 'PAUSED') {
      eng.setPhase('PLAYING');
    }
    resumeAfterHelpRef.current = false;
  };

  useEffect(() => {
    modalOpenRef.current = showHelp || showStages || showNewGameConfirm;
  }, [showHelp, showStages, showNewGameConfirm]);

  const handleStart = () => {
    soundEngine.setMusicMode('game');
    engineRef.current?.startNewGame();
  };

  const handleConfirmNewGame = () => {
    setShowNewGameConfirm(false);
    soundEngine.setMusicMode('game');
    engineRef.current?.startFreshNewGame();
  };

  const handleSaveGame = () => {
    engineRef.current?.saveGame();
  };

  const handleSelectStage = (sectorIdx: number) => {
    setShowStages(false);
    soundEngine.setMusicMode('game');
    engineRef.current?.startAtSector(sectorIdx);
  };

  if (loadError) {
    return (
      <div className="w-full h-full flex items-center justify-center bg-[#07090e] text-red-400 p-6 text-center">
        <div>
          <h1 className="text-base font-pixel uppercase">Asset Error</h1>
          <p className="text-xs font-mono-hud text-slate-300 mt-3">{loadError}</p>
        </div>
      </div>
    );
  }

  if (!assets || !hud || !loadingDismissed) {
    const pct = Math.min(100, Math.round(displayProgress * 100));
    const ready = Boolean(assets && hud && displayProgress >= 0.99);
    const barRightInset = loadingGraphic
      ? displayProgress <= 0
        ? 100
        : Math.max(
            0,
            Math.min(
              100,
              (1 -
                (loadingGraphic.barBounds.startPct +
                  (loadingGraphic.barBounds.endPct - loadingGraphic.barBounds.startPct) *
                    displayProgress)) *
                100
            )
          )
      : 0;

    return (
      <div className="w-full h-full flex flex-col items-center justify-center bg-[#07090e] text-slate-200 px-6">
        <button
          type="button"
          onClick={() => {
            if (assets && hud) setLoadingDismissed(true);
          }}
          aria-label={ready ? 'Loading complete, click to enter' : `Loading ${pct}%`}
          className={`relative select-none transition-transform duration-150 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-amber-300 ${
            assets && hud
              ? 'cursor-pointer hover:scale-105 active:scale-95'
              : 'cursor-wait'
          }`}
        >
          {loadingGraphic ? (
            <div className="relative w-72 sm:w-96">
              <img
                src={loadingGraphic.emptyUrl}
                alt="LOADING"
                referrerPolicy="no-referrer"
                className="pixelated w-full h-auto block drop-shadow-[0_10px_24px_rgba(0,0,0,0.9)]"
              />
              <img
                src={loadingGraphic.fullUrl}
                alt=""
                aria-hidden="true"
                referrerPolicy="no-referrer"
                style={{ clipPath: `inset(0 ${barRightInset}% 0 0)` }}
                className="pixelated absolute inset-0 w-full h-full object-contain pointer-events-none"
              />
            </div>
          ) : (
            <div className="font-pixel text-base sm:text-lg text-amber-300 animate-pulse">
              LOADING {pct}%
            </div>
          )}
        </button>
      </div>
    );
  }

  return (
    <div className="relative w-full h-full overflow-hidden bg-[#07090e]">
      {/* Isolated Full-Viewport PlayStation Raycaster Canvas */}
      <canvas
        ref={canvasRef}
        width={RENDER_W}
        height={RENDER_H}
        onPointerDown={(e) => {
          try {
            if (!document.pointerLockElement && e.currentTarget.isConnected) {
              e.currentTarget.setPointerCapture(e.pointerId);
            }
          } catch {
            // ignore InvalidStateError when pointer is already locked or inactive
          }
          engineRef.current?.handleMouseDown(e.clientX, e.clientY, e.button);
        }}
        onPointerMove={(e) => {
          engineRef.current?.handleMouseMove(e.movementX, e.movementY, e.clientX, e.clientY);
        }}
        onPointerUp={() => engineRef.current?.handleMouseUp()}
        onPointerCancel={() => engineRef.current?.handleMouseUp()}
        onContextMenu={(e) => e.preventDefault()}
        className="w-full h-full block pixelated cursor-grab active:cursor-grabbing touch-none"
      />

      {/* Subtle PS1 CRT Scanline Overlay */}
      <div className="fixed inset-0 pointer-events-none ps1-scanlines opacity-30" />

      {/* Opening Pixel Story Cutscene (before Main Menu) */}
      {hud.phase === 'STORY' && (
        <StoryCutscene
          assets={assets}
          onComplete={() => engineRef.current?.setPhase('TITLE')}
        />
      )}

      {/* Ending Genie Reunion & Black-Screen Credits Cutscene (after Stage 5 Victory) */}
      {hud.phase === 'ENDING' && (
        <EndingCutscene
          assets={assets}
          kills={hud.kills}
          score={hud.score}
          muted={muted}
          onToggleMute={handleToggleMute}
          onComplete={() => engineRef.current?.setPhase('TITLE')}
        />
      )}

      {/* Title Screen */}
      {hud.phase === 'TITLE' && (
        <TitleScreen
          assets={assets}
          muted={muted}
          controlMode={hud.controlMode}
          onSelectControlMode={(mode) => engineRef.current?.setControlMode(mode)}
          onToggleMute={handleToggleMute}
          onOpenHelp={handleOpenHelp}
          onOpenStages={() => setShowStages(true)}
          onSaveGame={handleSaveGame}
          onRequestNewGame={() => setShowNewGameConfirm(true)}
          onStart={handleStart}
        />
      )}

      {/* First-Person Tactical HUD */}
      {hud.phase === 'PLAYING' && (
        <PlayerHud
          hud={hud}
          assets={assets}
          minimapRef={minimapRef}
          muted={muted}
          onToggleMute={handleToggleMute}
          onOpenHelp={handleOpenHelp}
          onPause={() => engineRef.current?.setPhase('PAUSED')}
          onJoystickMove={(x, y) => engineRef.current?.setJoystick(x, y)}
          onVirtualFire={(firing) => engineRef.current?.setVirtualFire(firing)}
          onReload={() => engineRef.current?.triggerReload()}
        />
      )}

      {/* Pause / Sector Clear / Victory / Game Over Modals */}
      {!showHelp && !showStages && !showNewGameConfirm && (
        <OverlayModals
          hud={hud}
          assets={assets}
          onResume={() => engineRef.current?.setPhase('PLAYING')}
          onNextSector={() => engineRef.current?.nextSector()}
          onRestart={() => engineRef.current?.startAtSector(0)}
          onSaveGame={handleSaveGame}
          onRequestNewGame={() => setShowNewGameConfirm(true)}
          onReturnTitle={() => engineRef.current?.setPhase('TITLE')}
        />
      )}

      {/* Pixelated How to Play Modal (Mobile & Computer controls) */}
      {showHelp && (
        <HowToPlayModal controlMode={hud.controlMode} onClose={handleCloseHelp} />
      )}

      {/* Pixelated Stages Select & Sneak Peek Modal */}
      {showStages && (
        <StagesModal
          assets={assets}
          unlockedSectorIndex={hud.unlockedSectorIndex}
          onSelectStage={handleSelectStage}
          onClose={() => setShowStages(false)}
        />
      )}

      {/* New Game Confirmation Modal with Animated Red Lost! Text */}
      {showNewGameConfirm && (
        <NewGameConfirmModal
          onConfirm={handleConfirmNewGame}
          onCancel={() => setShowNewGameConfirm(false)}
        />
      )}
    </div>
  );
}
