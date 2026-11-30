// Web Audio API Synthesizer & Speech Handler for Dirty-Hands Counter OS

class AudioEngine {
  private ctx: AudioContext | null = null;
  private audioEnabled: boolean = true;

  private getContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume();
    }
    return this.ctx;
  }

  public setAudioEnabled(enabled: boolean) {
    this.audioEnabled = enabled;
    if (!enabled && typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch (_) {}
    }
  }

  public getAudioEnabled(): boolean {
    return this.audioEnabled;
  }

  public playTone(kind: 'open' | 'warn' | 'commit') {
    if (!this.audioEnabled) return;
    try {
      const ctx = this.getContext();
      if (!ctx) return;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain);
      gain.connect(ctx.destination);

      if (kind === 'open') {
        osc.type = 'sine';
        osc.frequency.setValueAtTime(440, now);
        osc.frequency.exponentialRampToValueAtTime(660, now + 0.14);
        gain.gain.setValueAtTime(0.05, now);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.22);
        osc.start(now);
        osc.stop(now + 0.23);
      } else if (kind === 'warn') {
        osc.type = 'sine';
        osc.frequency.setValueAtTime(520, now);
        osc.frequency.exponentialRampToValueAtTime(390, now + 0.16);
        gain.gain.setValueAtTime(0.055, now);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.25);
        osc.start(now);
        osc.stop(now + 0.26);
      } else if (kind === 'commit') {
        osc.type = 'sine';
        osc.frequency.setValueAtTime(523.25, now);
        osc.frequency.setValueAtTime(783.99, now + 0.08);
        gain.gain.setValueAtTime(0.06, now);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.34);
        osc.start(now);
        osc.stop(now + 0.35);
      }
    } catch (_) {}
  }

  public playWarningPing() {
    this.playTone('warn');
  }

  public playCommitChime() {
    this.playTone('commit');
  }

  public playTick() {
    if (!this.audioEnabled) return;
    try {
      const ctx = this.getContext();
      if (!ctx) return;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.type = 'sine';
      osc.frequency.setValueAtTime(800, now);
      gain.gain.setValueAtTime(0.015, now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.03);
      osc.start(now);
      osc.stop(now + 0.035);
    } catch (_) {}
  }

  public playFootPedal(isDown: boolean) {
    if (!this.audioEnabled) return;
    try {
      const ctx = this.getContext();
      if (!ctx) return;

      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const filter = ctx.createBiquadFilter();

      filter.type = 'bandpass';
      filter.frequency.value = isDown ? 380 : 540;
      filter.Q.value = 4.0;

      osc.type = isDown ? 'square' : 'triangle';
      osc.frequency.setValueAtTime(isDown ? 180 : 280, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(40, ctx.currentTime + 0.04);

      gain.gain.setValueAtTime(0.18, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.05);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);

      osc.start();
      osc.stop(ctx.currentTime + 0.055);
    } catch (_) {}
  }

  public speakPrompt(text: string, onDone?: () => void, lang?: 'hi-IN' | 'en-IN') {
    if (!this.audioEnabled || typeof window === 'undefined' || !('speechSynthesis' in window)) {
      if (onDone) setTimeout(onDone, 350);
      return;
    }
    try {
      window.speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(text);
      const isHindi =
        lang === 'hi-IN' ||
        /[\u0900-\u097F]|kaun|kisko|kya|baki|hai|purana|udhaar|karein|boliye|kiska|patta|liye|liya/i.test(text);
      u.lang = isHindi ? 'hi-IN' : (lang || 'en-IN');
      u.rate = 1.02;

      // Select best voice (Hindi or Indian English)
      const voices = window.speechSynthesis.getVoices();
      if (voices && voices.length > 0) {
        if (isHindi) {
          const hiVoice = voices.find(
            (v) =>
              v.lang.includes('hi') ||
              v.name.includes('Hindi') ||
              v.name.includes('Hemant') ||
              v.name.includes('Kalpana') ||
              v.name.includes('Swara')
          );
          if (hiVoice) {
            u.voice = hiVoice;
          } else {
            const inVoice = voices.find(
              (v) =>
                v.lang === 'en-IN' ||
                v.name.includes('India') ||
                v.name.includes('Rishi') ||
                v.name.includes('Veena')
            );
            if (inVoice) u.voice = inVoice;
          }
        } else {
          const inVoice = voices.find(
            (v) =>
              v.lang === 'en-IN' ||
              v.name.includes('India') ||
              v.name.includes('Rishi') ||
              v.name.includes('Veena')
          );
          if (inVoice) u.voice = inVoice;
        }
      }

      let doneCalled = false;
      const finish = () => {
        if (doneCalled) return;
        doneCalled = true;
        if (onDone) onDone();
      };
      u.onend = () => setTimeout(finish, 120);
      u.onerror = finish;
      window.speechSynthesis.speak(u);
      setTimeout(finish, 3500);
    } catch (_) {
      if (onDone) onDone();
    }
  }
}

export const soundEngine = new AudioEngine();
