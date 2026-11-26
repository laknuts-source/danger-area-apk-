import type { WeaponId } from './types';

const STORY_MUSIC_URL = '/assets/aistudio/frost_games-retro-world-523926_808ca18c.mp3';
const MENU_MUSIC_URL = '/assets/aistudio/monume-retro-arcade-game-music-629809_849f67e9.mp3';
const GAME_MUSIC_URL = '/assets/aistudio/9jackjack8-la-midnight-retro-suspense-moment-630856_b21b3945.mp3';
const CREDITS_MUSIC_URL = '/assets/aistudio/kulakovka-retro-music-624647_b5be815b.mp3';

export type MusicMode = 'story' | 'menu' | 'game' | 'pause_game' | 'credits' | 'none';

class SoundEngine {
  private ctx: AudioContext | null = null;
  private storyAudio: HTMLAudioElement | null = null;
  private menuAudio: HTMLAudioElement | null = null;
  private gameAudio: HTMLAudioElement | null = null;
  private creditsAudio: HTMLAudioElement | null = null;
  private activeMode: MusicMode = 'none';
  private unlockBound: (() => void) | null = null;
  public muted = false;
  public sfxEnabled = false;

  private ensureCtx(): AudioContext | null {
    if (this.muted || !this.sfxEnabled) return null;
    if (!this.ctx && typeof window !== 'undefined') {
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AC) {
        this.ctx = new AC();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public setMuted(m: boolean) {
    this.muted = m;
    if (this.storyAudio) this.storyAudio.muted = m;
    if (this.menuAudio) this.menuAudio.muted = m;
    if (this.gameAudio) this.gameAudio.muted = m;
    if (this.creditsAudio) this.creditsAudio.muted = m;
  }

  private clearUnlockListeners() {
    if (this.unlockBound && typeof window !== 'undefined') {
      window.removeEventListener('pointerdown', this.unlockBound);
      window.removeEventListener('keydown', this.unlockBound);
      this.unlockBound = null;
    }
  }

  private getOrCreateTrack(kind: 'story' | 'menu' | 'game' | 'credits'): HTMLAudioElement {
    if (kind === 'story') {
      if (!this.storyAudio) {
        const a = new Audio(STORY_MUSIC_URL);
        a.loop = true;
        a.volume = 0.42;
        a.muted = this.muted;
        this.storyAudio = a;
      }
      return this.storyAudio;
    }
    if (kind === 'menu') {
      if (!this.menuAudio) {
        const a = new Audio(MENU_MUSIC_URL);
        a.loop = true;
        a.volume = 0.45;
        a.muted = this.muted;
        this.menuAudio = a;
      }
      return this.menuAudio;
    }
    if (kind === 'credits') {
      if (!this.creditsAudio) {
        const a = new Audio(CREDITS_MUSIC_URL);
        a.loop = false;
        a.volume = 0.45;
        a.muted = this.muted;
        this.creditsAudio = a;
      }
      return this.creditsAudio;
    }
    if (!this.gameAudio) {
      const a = new Audio(GAME_MUSIC_URL);
      a.loop = true;
      a.volume = 0.42;
      a.muted = this.muted;
      this.gameAudio = a;
    }
    return this.gameAudio;
  }

  public onCreditsEnded(cb: () => void): () => void {
    const track = this.getOrCreateTrack('credits');
    const handler = () => cb();
    track.addEventListener('ended', handler);
    return () => track.removeEventListener('ended', handler);
  }

  public setMusicMode(mode: MusicMode) {
    if (typeof window === 'undefined') return;
    this.activeMode = mode;
    this.clearUnlockListeners();

    // Stop non-active tracks cleanly
    if (mode !== 'story' && this.storyAudio) {
      this.storyAudio.pause();
      this.storyAudio.currentTime = 0;
    }
    if (mode !== 'menu' && this.menuAudio) {
      this.menuAudio.pause();
      this.menuAudio.currentTime = 0;
    }
    if (mode !== 'game' && this.gameAudio) {
      this.gameAudio.pause();
      if (mode !== 'pause_game') {
        this.gameAudio.currentTime = 0;
      }
    }
    if (mode !== 'credits' && this.creditsAudio) {
      this.creditsAudio.pause();
      this.creditsAudio.currentTime = 0;
    }

    if (mode === 'none' || mode === 'pause_game') return;

    const target = this.getOrCreateTrack(mode);
    target.muted = this.muted;

    const tryPlay = () => {
      if (this.activeMode !== mode) {
        this.clearUnlockListeners();
        return;
      }
      const p = target.play();
      if (p) {
        p.then(() => {
          this.clearUnlockListeners();
        }).catch(() => {
          if (!this.unlockBound && this.activeMode === mode) {
            this.unlockBound = () => {
              if (this.activeMode === mode) {
                tryPlay();
              } else {
                this.clearUnlockListeners();
              }
            };
            window.addEventListener('pointerdown', this.unlockBound, { passive: true });
            window.addEventListener('keydown', this.unlockBound);
          }
        });
      }
    };

    if (target.paused) {
      tryPlay();
    }
  }

  public playShoot(weapon: WeaponId) {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    if (weapon === 'pistol') {
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(420, now);
      osc.frequency.exponentialRampToValueAtTime(95, now + 0.11);
      gain.gain.setValueAtTime(0.18, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.12);
    } else if (weapon === 'shotgun') {
      this.playNoiseBurst(0.18, 900, 0.24);
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(190, now);
      osc.frequency.exponentialRampToValueAtTime(45, now + 0.17);
      gain.gain.setValueAtTime(0.25, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.18);
    } else if (weapon === 'rifle') {
      osc.type = 'square';
      osc.frequency.setValueAtTime(640, now);
      osc.frequency.exponentialRampToValueAtTime(140, now + 0.08);
      gain.gain.setValueAtTime(0.13, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.085);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.09);
    } else if (weapon === 'railgun') {
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(1180, now);
      osc.frequency.exponentialRampToValueAtTime(160, now + 0.24);
      gain.gain.setValueAtTime(0.2, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.25);
    } else {
      // nova
      this.playNoiseBurst(0.22, 550, 0.22);
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(280, now);
      osc.frequency.exponentialRampToValueAtTime(55, now + 0.26);
      gain.gain.setValueAtTime(0.24, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.27);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.27);
    }
  }

  public playCarCannon() {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(340, now);
    osc.frequency.exponentialRampToValueAtTime(75, now + 0.12);
    gain.gain.setValueAtTime(0.18, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.13);
  }

  public playRedExplosion(scale = 1) {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    this.playNoiseBurst(Math.min(0.45, 0.22 * scale), 420, Math.min(0.32, 0.2 * scale));

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(140, now);
    osc.frequency.exponentialRampToValueAtTime(28, now + 0.3);
    gain.gain.setValueAtTime(Math.min(0.35, 0.24 * scale), now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.32);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.32);
  }

  public playReload() {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    [380, 560].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(freq, now + i * 0.08);
      gain.gain.setValueAtTime(0.09, now + i * 0.08);
      gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.08 + 0.07);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + i * 0.08);
      osc.stop(now + i * 0.08 + 0.07);
    });
  }

  public playCarEnter(entering: boolean) {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(entering ? 90 : 180, now);
    osc.frequency.exponentialRampToValueAtTime(entering ? 240 : 70, now + 0.22);
    gain.gain.setValueAtTime(0.16, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.24);
  }

  public playRamImpact() {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    this.playNoiseBurst(0.18, 600, 0.26);
  }

  public playPickup() {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    [520, 780].forEach((f, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, now + idx * 0.055);
      gain.gain.setValueAtTime(0.11, now + idx * 0.055);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.055 + 0.11);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.055);
      osc.stop(now + idx * 0.055 + 0.11);
    });
  }

  public playPlayerHit() {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(160, now);
    osc.frequency.exponentialRampToValueAtTime(55, now + 0.14);
    gain.gain.setValueAtTime(0.16, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.15);
  }

  public playSectorClear() {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    [392, 493.88, 587.33, 783.99].forEach((f, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, now + idx * 0.09);
      gain.gain.setValueAtTime(0.14, now + idx * 0.09);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.09 + 0.28);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.09);
      osc.stop(now + idx * 0.09 + 0.28);
    });
  }

  private playNoiseBurst(duration: number, cutoff: number, volume: number) {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const bufferSize = Math.floor(ctx.sampleRate * duration);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / bufferSize);
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = cutoff;

    const gain = ctx.createGain();
    gain.gain.value = volume;

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    noise.start();
  }
}

export const soundEngine = new SoundEngine();
