/**
 * Synthétiseur 8-bit léger 100% Web Audio API (aucun asset audio externe).
 * Gère proprement la libération des nœuds et la fermeture de l'AudioContext.
 */
export class RetroSoundEngine {
  private ctx: AudioContext | null = null;
  private compressor: DynamicsCompressorNode | null = null;
  private muted = false;
  private noiseBuffer: AudioBuffer | null = null;
  private lastPlayed = new Map<string, number>();

  public isMuted(): boolean {
    return this.muted;
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
  }

  public toggleMute(): boolean {
    this.muted = !this.muted;
    return this.muted;
  }

  private canPlay(key: string, minIntervalMs = 38): boolean {
    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    const prev = this.lastPlayed.get(key) ?? -Infinity;
    if (now - prev < minIntervalMs) return false;
    this.lastPlayed.set(key, now);
    return true;
  }

  private ensureContext(): AudioContext | null {
    if (this.muted || typeof window === 'undefined') return null;

    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;

    if (!AudioCtx) return null;

    if (!this.ctx || this.ctx.state === 'closed') {
      this.ctx = new AudioCtx();
      this.noiseBuffer = null;
      const comp = this.ctx.createDynamicsCompressor();
      comp.threshold.setValueAtTime(-14, this.ctx.currentTime);
      comp.knee.setValueAtTime(12, this.ctx.currentTime);
      comp.ratio.setValueAtTime(6, this.ctx.currentTime);
      comp.attack.setValueAtTime(0.003, this.ctx.currentTime);
      comp.release.setValueAtTime(0.12, this.ctx.currentTime);
      comp.connect(this.ctx.destination);
      this.compressor = comp;
    }

    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }

    return this.ctx;
  }

  private getNoiseBuffer(ctx: AudioContext): AudioBuffer {
    if (this.noiseBuffer && this.noiseBuffer.sampleRate === ctx.sampleRate) {
      return this.noiseBuffer;
    }
    const length = Math.floor(ctx.sampleRate * 0.65);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    this.noiseBuffer = buffer;
    return buffer;
  }

  private playTone(
    freqStart: number,
    freqEnd: number,
    duration: number,
    type: OscillatorType,
    volume: number,
    delay = 0,
  ): void {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(20, freqStart), now);
    osc.frequency.exponentialRampToValueAtTime(
      Math.max(20, freqEnd),
      now + duration,
    );

    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    osc.connect(gain);
    gain.connect(this.compressor ?? ctx.destination);

    osc.onended = () => {
      osc.disconnect();
      gain.disconnect();
    };

    osc.start(now);
    osc.stop(now + duration + 0.01);
  }

  private playNoise(
    duration: number,
    filterFreq: number,
    volume: number,
    delay = 0,
  ): void {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime + delay;
    const buffer = this.getNoiseBuffer(ctx);
    const clampedDuration = Math.min(duration, buffer.duration);
    const source = ctx.createBufferSource();
    source.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(filterFreq, now);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + clampedDuration);

    source.connect(filter);
    filter.connect(gain);
    gain.connect(this.compressor ?? ctx.destination);

    source.onended = () => {
      source.disconnect();
      filter.disconnect();
      gain.disconnect();
    };

    source.start(now);
    source.stop(now + clampedDuration);
  }

  public playJump(): void {
    if (!this.canPlay('jump', 50)) return;
    this.playTone(230, 580, 0.11, 'square', 0.08);
  }

  public playShoot(): void {
    if (!this.canPlay('shoot', 38)) return;
    this.playTone(840, 210, 0.085, 'sawtooth', 0.065);
  }

  public playBrickBreak(combo = 1): void {
    if (!this.canPlay('brickBreak', 38)) return;
    const pitchBoost = Math.min(1.65, 1 + Math.max(0, combo - 1) * 0.045);
    this.playTone(460 * pitchBoost, 140 * pitchBoost, 0.1, 'square', 0.09);
    this.playNoise(0.09, Math.min(2800, 950 * pitchBoost), 0.09);
  }

  public playSlam(): void {
    if (!this.canPlay('slam', 70)) return;
    this.playTone(155, 36, 0.25, 'triangle', 0.16);
    this.playTone(110, 32, 0.2, 'sawtooth', 0.09);
    this.playNoise(0.22, 380, 0.14);
  }

  public playChainBlast(): void {
    if (!this.canPlay('chainBlast', 45)) return;
    this.playTone(260, 48, 0.22, 'sawtooth', 0.13);
    this.playNoise(0.28, 720, 0.15);
  }

  public playTakssirActivate(): void {
    if (!this.canPlay('takssir', 90)) return;
    this.playTone(220, 660, 0.22, 'sawtooth', 0.11, 0);
    this.playTone(330, 880, 0.24, 'square', 0.1, 0.05);
    this.playNoise(0.24, 1400, 0.12);
  }

  public playPowerUp(): void {
    if (!this.canPlay('powerUp', 50)) return;
    const notes = [523.25, 659.25, 783.99];
    notes.forEach((freq, idx) => {
      this.playTone(freq, freq * 1.04, 0.08, 'square', 0.08, idx * 0.055);
    });
  }

  public playScreenShatter(): void {
    if (!this.canPlay('shatter', 120)) return;
    this.playTone(145, 42, 0.28, 'sawtooth', 0.14, 0);
    this.playTone(1320, 420, 0.16, 'square', 0.08, 0.01);
    this.playNoise(0.52, 2400, 0.16, 0);
    this.playNoise(0.38, 1100, 0.12, 0.06);
  }

  public playMeteorAlert(): void {
    if (!this.canPlay('meteorAlert', 80)) return;
    this.playTone(880, 880, 0.065, 'square', 0.06, 0);
    this.playTone(1046, 1046, 0.075, 'square', 0.06, 0.1);
  }

  public playBossHit(): void {
    if (!this.canPlay('bossHit', 40)) return;
    this.playTone(190, 58, 0.16, 'sawtooth', 0.12);
    this.playNoise(0.14, 520, 0.11);
  }

  public playVictory(): void {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((freq, idx) => {
      this.playTone(freq, freq * 1.02, 0.14, 'square', 0.09, idx * 0.11);
    });
  }

  public playGameOver(): void {
    const notes = [392, 349.23, 311.13, 196];
    notes.forEach((freq, idx) => {
      this.playTone(
        freq,
        freq * 0.88,
        idx === notes.length - 1 ? 0.28 : 0.13,
        'sawtooth',
        0.09,
        idx * 0.12,
      );
    });
  }

  public dispose(): void {
    this.noiseBuffer = null;
    this.lastPlayed.clear();
    if (this.compressor) {
      this.compressor.disconnect();
      this.compressor = null;
    }
    if (this.ctx) {
      const ctxToClose = this.ctx;
      this.ctx = null;
      if (ctxToClose.state !== 'closed') {
        void ctxToClose.close().catch(() => {});
      }
    }
  }
}
