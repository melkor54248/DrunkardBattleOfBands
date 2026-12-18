import { MusicPlayer } from './music.js';
import { SfxPlayer } from './sfx.js';

export class AudioEngine {
  constructor(warn, notify = () => {}) {
    this.warn = warn;
    this.notices = new Map();
    this.notify = (message, blocked, source = 'audio') => {
      if (blocked) this.notices.set(source, message);
      else this.notices.delete(source);
      notify(this.notices.size ? [...this.notices.values()].join(' ') : message, this.notices.size > 0);
    };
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
        this.player = new MusicPlayer(this.context, this.music, this.warn, (message, blocked) => this.notify(message, blocked, 'music'));
        this.sfx = new SfxPlayer(this.context, this.effects, this.warn, (message, blocked) => this.notify(message, blocked, 'effects'));
        this.context.onstatechange = () => {
          this.syncMusic();
          if (this.context.state !== 'running' && this.focused) this.notify('Audio interrupted. Click ENABLE AUDIO to resume.', true);
        };
      }
      this.apply(settings);
      this.notify('Preparing music.', false, 'music');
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
      else {
        this.notify(settings.muted ? 'Audio muted.' : 'Audio ready.', false);
        this.syncMusic();
        if (!settings.muted && settings.master > 0 && settings.effects > 0) void this.sfx.load();
      }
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

  setFocus(focused) {
    this.focused = focused;
    this.syncMusic();
  }

  syncMusic() {
    if (!this.settings) return;
    this.player?.update(this.state, this.focused && !this.settings.muted && this.settings.master > 0 &&
      this.settings.music > 0 && this.context.state === 'running');
    this.sfx?.setEnabled(this.focused && !this.settings.muted && this.settings.master > 0 &&
      this.settings.effects > 0 && this.context.state === 'running');
  }

  tick(dt, state) {
    this.state = state;
    this.syncMusic();
  }

  setScene(key, combat) { this.sfx?.setScene(key, combat); this.scene = { key, combat }; }

  play(type, signatureId = null, event = {}) {
    if (this.scene) this.sfx?.setScene(this.scene.key, this.scene.combat);
    if (type === 'hurt') this.sfx?.play('hurt-impact', event);
    return this.sfx?.play(type, { ...event, signatureId: signatureId ?? event.signatureId }) ?? false;
  }
}
