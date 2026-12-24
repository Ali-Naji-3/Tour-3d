// Inline-six sound made in the browser: one looped 720° cycle of six firing pulses, pitched by rpm.
import { FIRING } from './engine.js';

const BASE = 1000; // rpm the loop is rendered at

export class EngineSound {
  constructor() { this.ctx = null; }

  start() {
    if (this.ctx) return;
    const ctx = (this.ctx = new AudioContext());
    const out = (this.out = ctx.createGain());
    out.gain.value = 0;
    const squash = ctx.createDynamicsCompressor();
    out.connect(squash).connect(ctx.destination);

    const cycle = 120 / BASE, n = Math.round(ctx.sampleRate * cycle * 4), buf = ctx.createBuffer(1, n, ctx.sampleRate);
    const d = buf.getChannelData(0), pulse = (cycle / 6) * ctx.sampleRate;
    const level = [1, 0.86, 0.95, 0.9, 1.04, 0.88];
    for (let k = 0; k < 24; k++) {
      const cyl = FIRING[k % 6] - 1, amp = level[cyl] * (0.96 + 0.08 * Math.random());
      const at = Math.round(k * pulse), len = Math.round(pulse * 2.6);
      for (let i = 0; i < len; i++) {
        const t = i / ctx.sampleRate, env = Math.exp(-t * 120) * Math.min(1, i / 40);
        const v = Math.sin(2 * Math.PI * 92 * t) + 0.55 * Math.sin(2 * Math.PI * 187 * t + 0.6) + 0.35 * (Math.random() * 2 - 1);
        d[(at + i) % n] += amp * env * v * 0.55;
      }
    }
    this.loop = ctx.createBufferSource();
    this.loop.buffer = buf;
    this.loop.loop = true;
    const drive = ctx.createWaveShaper(), curve = new Float32Array(512);
    for (let i = 0; i < 512; i++) curve[i] = Math.tanh((i / 256 - 1) * 2.4);
    drive.curve = curve;
    this.tone = ctx.createBiquadFilter();
    this.tone.type = 'lowpass';
    this.tone.Q.value = 0.8;
    this.loop.connect(drive).connect(this.tone).connect(out);
    this.loop.start();

    const noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate), nd = noise.getChannelData(0);
    for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
    this.noise = noise;
    const air = ctx.createBufferSource();
    air.buffer = noise; air.loop = true;
    this.airBand = ctx.createBiquadFilter();
    this.airBand.type = 'bandpass'; this.airBand.Q.value = 5;
    this.airGain = ctx.createGain(); this.airGain.gain.value = 0;
    air.connect(this.airBand).connect(this.airGain).connect(out);
    air.start();
    this.whine = ctx.createOscillator();
    this.whineGain = ctx.createGain(); this.whineGain.gain.value = 0;
    this.whine.connect(this.whineGain).connect(out);
    this.whine.start();
  }

  // rpm, throttle 0..1, boost 0..1
  set(on, rpm, throttle, boost) {
    if (!this.ctx) return;
    if (on && this.ctx.state === 'suspended') this.ctx.resume();
    const t = this.ctx.currentTime, k = 0.06;
    this.out.gain.setTargetAtTime(on ? 0.34 + throttle * 0.22 : 0, t, on ? 0.12 : 0.2);
    this.loop.playbackRate.setTargetAtTime(Math.max(0.2, rpm / BASE), t, 0.03);
    this.tone.frequency.setTargetAtTime(420 + rpm * 0.35 + throttle * 1900, t, k);
    this.airBand.frequency.setTargetAtTime(1800 + boost * 4200, t, k);
    this.airGain.gain.setTargetAtTime(boost * 0.16, t, k);
    this.whine.frequency.setTargetAtTime(2400 + boost * 5200, t, k);
    this.whineGain.gain.setTargetAtTime(boost * 0.012, t, k);
  }

  // Bypass valve when the throttle shuts under boost.
  vent(boost) {
    if (!this.ctx || boost < 0.35) return;
    const c = this.ctx, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(), t = c.currentTime;
    s.buffer = this.noise;
    f.type = 'bandpass'; f.Q.value = 1.4;
    f.frequency.setValueAtTime(4200, t);
    f.frequency.exponentialRampToValueAtTime(900, t + 0.45);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.5 * boost, t + 0.03);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.5);
    s.connect(f).connect(g).connect(this.out);
    s.start(t); s.stop(t + 0.55);
  }
}
