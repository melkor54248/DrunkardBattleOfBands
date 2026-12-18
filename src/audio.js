import { signatureFor } from './signatures.js';
import { MusicPlayer } from './music.js';

export class AudioEngine {
  constructor(warn, notify = () => {}) {
    this.warn = warn;
    this.notify = notify;
    this.context = null;
    this.failed = false;
    this.focused = true;
    this.state = { id: null, paused: true };
  }

  async unlock(settings) {
    if (this.failed) return;
    try {
      if (!this.context) {
        const AudioContext = window.AudioContext || window.webkitAudioContext;
        if (!AudioContext) {
          this.failed = true;
          throw new Error('Web Audio is not supported');
        }
        this.context = new AudioContext({ sampleRate: 48000 });
        this.master = this.context.createGain();
        this.music = this.context.createGain();
        this.effects = this.context.createGain();
        const compressor = this.context.createDynamicsCompressor();
        this.music.connect(this.master);
        this.effects.connect(this.master);
        this.master.connect(compressor);
        compressor.connect(this.context.destination);
        this.player = new MusicPlayer(this.context, this.music, this.warn, this.notify);
        this.context.onstatechange = () => {
          this.syncMusic();
          if (this.context.state !== 'running' && this.focused) this.notify('Audio interrupted. Click ENABLE AUDIO to resume.', true);
        };
      }
      this.apply(settings);
      this.player.retry();
      if (this.context.state !== 'running' && !this.unlocking) {
        this.unlocking = true;
        let timer;
        try {
          await Promise.race([this.context.resume(), new Promise((resolve) => {
            timer = setTimeout(resolve, 1500);
          })]);
        } finally { clearTimeout(timer); this.unlocking = false; }
      }
      if (this.context.state !== 'running') this.notify('Audio blocked. Click ENABLE AUDIO or use a mouse, touch or keyboard.', true);
      else { this.notify(settings.muted ? 'Audio muted.' : 'Audio ready.', false); this.syncMusic(); }
    } catch (error) {
      this.warn(`Audio unavailable: ${error.message}. You can still play.`);
      this.notify(`Audio unavailable: ${error.message}. ${this.failed ? 'Use a browser with Web Audio support.' : 'Click ENABLE AUDIO to retry.'}`, !this.failed);
    }
  }

  apply(settings) {
    this.settings = { ...settings };
    if (!this.context) return;
    const now = this.context.currentTime;
    this.master.gain.setTargetAtTime(settings.muted ? 0 : settings.master * 0.45, now, 0.03);
    this.music.gain.setTargetAtTime(settings.music, now, 0.03);
    this.effects.gain.setTargetAtTime(settings.effects, now, 0.03);
    this.syncMusic();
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

  setFocus(focused) {
    this.focused = focused;
    this.syncMusic();
  }

  syncMusic() {
    if (!this.settings) return;
    this.player?.update(this.state, this.focused && !this.settings.muted && this.settings.master > 0 && this.settings.music > 0);
  }

  tick(dt, state) {
    this.state = state;
    this.syncMusic();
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
