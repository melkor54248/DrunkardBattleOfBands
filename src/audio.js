import { signatureFor } from './signatures.js';

export class AudioEngine {
  constructor(warn) {
    this.warn = warn;
    this.context = null;
    this.mode = 'menu';
    this.beat = 0;
    this.elapsed = 0;
    this.failed = false;
  }

  async unlock(settings) {
    if (this.failed) return;
    try {
      if (!this.context) {
        const AudioContext = window.AudioContext || window.webkitAudioContext;
        if (!AudioContext) throw new Error('Web Audio is not supported');
        this.context = new AudioContext();
        this.master = this.context.createGain();
        this.music = this.context.createGain();
        this.effects = this.context.createGain();
        const compressor = this.context.createDynamicsCompressor();
        this.music.connect(this.master);
        this.effects.connect(this.master);
        this.master.connect(compressor);
        compressor.connect(this.context.destination);
        this.noise = this.context.createBuffer(1, this.context.sampleRate * 0.2, this.context.sampleRate);
        const data = this.noise.getChannelData(0);
        for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
      }
      if (this.context.state === 'suspended') await this.context.resume();
      this.apply(settings);
    } catch (error) {
      this.failed = true;
      this.warn(`Audio unavailable: ${error.message}. You can still play.`);
    }
  }

  apply(settings) {
    if (!this.context) return;
    const now = this.context.currentTime;
    this.master.gain.setTargetAtTime(settings.muted ? 0 : settings.master * 0.45, now, 0.03);
    this.music.gain.setTargetAtTime(settings.music, now, 0.03);
    this.effects.gain.setTargetAtTime(settings.effects, now, 0.03);
  }

  tone(frequency, duration, type, volume, bus, end = frequency) {
    if (!this.context || this.context.state !== 'running' || this.failed) return;
    const now = this.context.currentTime;
    const oscillator = this.context.createOscillator();
    const gain = this.context.createGain();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(frequency, now);
    oscillator.frequency.exponentialRampToValueAtTime(Math.max(15, end), now + duration);
    gain.gain.setValueAtTime(Math.max(0.001, volume), now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    oscillator.connect(gain);
    gain.connect(bus);
    oscillator.start(now);
    oscillator.stop(now + duration);
    oscillator.onended = () => { oscillator.disconnect(); gain.disconnect(); };
  }

  hiss(volume, duration = 0.1) {
    if (!this.context || this.context.state !== 'running' || this.failed) return;
    const source = this.context.createBufferSource();
    const gain = this.context.createGain();
    source.buffer = this.noise;
    gain.gain.setValueAtTime(volume, this.context.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, this.context.currentTime + duration);
    source.connect(gain);
    gain.connect(this.music);
    source.start();
    source.stop(this.context.currentTime + duration);
    source.onended = () => { source.disconnect(); gain.disconnect(); };
  }

  tick(dt, mode) {
    if (!this.context || mode === 'paused' || mode === 'silent') return;
    if (mode !== this.mode) { this.mode = mode; this.beat = 0; this.elapsed = 0; }
    this.elapsed -= dt;
    if (this.elapsed > 0) return;
    this.elapsed += mode === 'fight' ? 0.125 : 0.19;
    const notes = mode === 'fight' ? [82.41, 82.41, 98, 82.41, 110, 82.41, 92.5, 87.31] : [82.41, 0, 98, 0, 73.42, 0, 87.31, 0];
    const note = notes[this.beat % notes.length];
    if (note) {
      this.tone(note, 0.17, 'sawtooth', 0.1, this.music);
      this.tone(note * 1.5, 0.13, 'square', 0.025, this.music);
    }
    if (this.beat % 4 === 0) this.tone(115, 0.16, 'sine', 0.6, this.music, 30);
    if (this.beat % 4 === 2) this.hiss(0.13, 0.12);
    else this.hiss(0.035, 0.025);
    this.beat++;
  }

  play(type, signatureId = null) {
    if (!this.context) return;
    const sounds = {
      hit: [160, 0.1, 'sawtooth', 0.28, 40], hurt: [110, 0.2, 'square', 0.18, 30],
      swing: [220, 0.08, 'triangle', 0.08, 60], jump: [160, 0.16, 'sine', 0.16, 440],
      dodge: [280, 0.14, 'triangle', 0.12, 70], pickup: [660, 0.25, 'sine', 0.23, 1320],
      special: [55, 0.6, 'sawtooth', 0.35, 330], ko: [220, 0.25, 'square', 0.12, 50],
      assist: [110, 0.8, 'sawtooth', 0.3, 660],
      drink: [1200, 0.06, 'triangle', 0.07, 700], sip: [500, 0.16, 'sine', 0.1, 260],
      revive: [440, 0.5, 'triangle', 0.2, 1320], downed: [110, 0.3, 'square', 0.15, 55],
      wave: [330, 0.25, 'sawtooth', 0.12, 440], clear: [440, 0.4, 'triangle', 0.2, 880],
      won: [220, 1, 'sawtooth', 0.2, 880], lost: [220, 0.8, 'sawtooth', 0.2, 35],
    };
    const sound = type === 'special' && signatureId ? signatureFor(signatureId).sound : sounds[type];
    if (sound) this.tone(sound[0], sound[1], sound[2], sound[3], this.effects, sound[4]);
  }
}
