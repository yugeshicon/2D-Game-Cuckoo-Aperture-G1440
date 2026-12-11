/**
 * G1440: Cuckoo Aperture — Procedural Web Audio Synthesizer
 * Generates horological clock ticks, brass chimes, shutter clicks, steam vents, and alerts
 * with zero external audio file dependencies.
 */
(function (global) {
  'use strict';

  class HorologyAudio {
    constructor() {
      this.ctx = null;
      this.enabled = true;
      this.lastFocusTickAt = 0;
    }

    setEnabled(enabled) {
      this.enabled = Boolean(enabled);
    }

    ensureContext() {
      if (!this.enabled) return null;
      if (!this.ctx) {
        const AudioCtx = global.AudioContext || global.webkitAudioContext;
        if (!AudioCtx) return null;
        try {
          this.ctx = new AudioCtx();
        } catch (err) {
          return null;
        }
      }
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return this.ctx;
    }

    playTone({ freq = 440, endFreq = null, type = 'sine', duration = 0.12, gain = 0.12, delay = 0 }) {
      const ctx = this.ensureContext();
      if (!ctx) return;

      const now = ctx.currentTime + delay;
      const osc = ctx.createOscillator();
      const amp = ctx.createGain();

      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      if (endFreq !== null) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);
      }

      amp.gain.setValueAtTime(0.0001, now);
      amp.gain.linearRampToValueAtTime(gain, now + 0.012);
      amp.gain.exponentialRampToValueAtTime(0.0001, now + duration);

      osc.connect(amp);
      amp.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + duration + 0.02);
    }

    playTick(isChimeBeat) {
      if (!this.enabled) return;
      if (isChimeBeat) {
        // Warm brass chime pulse at pendulum nadir
        this.playTone({ freq: 587.33, endFreq: 585, type: 'triangle', duration: 0.28, gain: 0.09 });
        this.playTone({ freq: 880, endFreq: 876, type: 'sine', duration: 0.24, gain: 0.05, delay: 0.01 });
      } else {
        this.playTone({ freq: 240, endFreq: 140, type: 'triangle', duration: 0.045, gain: 0.045 });
      }
    }

    playJump() {
      this.playTone({ freq: 195, endFreq: 340, type: 'sine', duration: 0.11, gain: 0.09 });
    }

    playFocusPulse(sharpness) {
      const now = performance.now();
      if (now - this.lastFocusTickAt < 95) return;
      this.lastFocusTickAt = now;
      const pitch = 320 + sharpness * 440;
      this.playTone({ freq: pitch, endFreq: pitch * 1.04, type: 'triangle', duration: 0.05, gain: 0.045 });
    }

    playCapture(isResonant) {
      this.playTone({ freq: 523.25, type: 'triangle', duration: 0.18, gain: 0.14 });
      this.playTone({ freq: 659.25, type: 'triangle', duration: 0.22, gain: 0.12, delay: 0.06 });
      this.playTone({ freq: 783.99, type: 'sine', duration: 0.28, gain: 0.13, delay: 0.12 });
      if (isResonant) {
        this.playTone({ freq: 1046.5, type: 'sine', duration: 0.42, gain: 0.14, delay: 0.18 });
      }
    }

    playMissFocus() {
      this.playTone({ freq: 210, endFreq: 130, type: 'sawtooth', duration: 0.14, gain: 0.07 });
    }

    playVentBell() {
      this.playTone({ freq: 740, endFreq: 732, type: 'sine', duration: 0.36, gain: 0.14 });
      this.playTone({ freq: 1108.73, endFreq: 1100, type: 'triangle', duration: 0.3, gain: 0.08, delay: 0.02 });
    }

    playCuckooWarn() {
      this.playTone({ freq: 659.25, type: 'sine', duration: 0.09, gain: 0.06 });
      this.playTone({ freq: 523.25, type: 'sine', duration: 0.12, gain: 0.06, delay: 0.1 });
    }

    playHazardHit() {
      this.playTone({ freq: 150, endFreq: 55, type: 'sawtooth', duration: 0.24, gain: 0.14 });
    }

    playWin(isFinal) {
      const notes = isFinal
        ? [523.25, 659.25, 783.99, 1046.5, 1318.51]
        : [523.25, 659.25, 783.99, 1046.5];
      notes.forEach((freq, idx) => {
        this.playTone({ freq, type: 'triangle', duration: 0.36, gain: 0.13, delay: idx * 0.09 });
      });
    }

    playLose() {
      [330, 277.18, 220, 164.81].forEach((freq, idx) => {
        this.playTone({ freq, type: 'sawtooth', duration: 0.24, gain: 0.09, delay: idx * 0.11 });
      });
    }

    playUiClick() {
      this.playTone({ freq: 480, endFreq: 600, type: 'sine', duration: 0.055, gain: 0.06 });
    }
  }

  global.G1440Audio = HorologyAudio;
})(window);
