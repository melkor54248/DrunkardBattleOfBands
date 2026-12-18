import { SFX_ASSETS, SFX_CUES, SFX_BUDGET, effectCue } from './sfx-data.js';

export class SfxPlayer {
  constructor(context, bus, warn, notify, fetchAudio = (...args) => fetch(...args)) {
    this.context = context;
    this.bus = bus;
    this.warn = warn;
    this.notify = notify;
    this.fetchAudio = fetchAudio;
    this.buffers = new Map();
    this.voices = new Set();
    this.recent = new Map();
    this.contacts = new Set();
    this.variants = new Map();
    this.enabled = false;
    this.combat = false;
    this.ready = false;
    this.decodedBytes = 0;
  }

  load() {
    if (this.ready) return Promise.resolve(true);
    if (this.loading) return this.loading;
    this.failed = false;
    this.notify('Preparing sound effects.', false);
    this.loading = this.loadBank().catch(error => {
      this.abort.abort();
      this.buffers.clear();
      this.decodedBytes = 0;
      this.failed = true;
      const message = `Sound effects unavailable: ${error.message}. Music and gameplay remain available. Click ENABLE AUDIO to retry.`;
      this.warn(message);
      this.notify(message, true);
      return false;
    }).finally(() => { this.loading = null; });
    return this.loading;
  }

  async loadBank() {
    this.abort = new AbortController();
    const entries = Object.entries(SFX_ASSETS).values();
    let firstFailure;
    const worker = async () => {
      try {
        for (const [id, url] of entries) {
          if (this.failed) return;
          const response = await this.fetchAudio(url, { signal: this.abort.signal });
          if (!response.ok) throw new Error(`${id}: HTTP ${response.status}`);
          const encoded = await response.arrayBuffer();
          if (encoded.byteLength > 65536) throw new Error(`${id}: encoded sample exceeds 64 KiB`);
          const buffer = await this.context.decodeAudioData(encoded);
          const bytes = buffer.length * buffer.numberOfChannels * 4;
          if (this.failed) return;
          if (buffer.numberOfChannels !== 1 || buffer.duration > SFX_BUDGET.sampleSeconds ||
              this.decodedBytes + bytes > SFX_BUDGET.decodedBytes) throw new Error(`${id}: decoded sample budget/format exceeded`);
          this.buffers.set(id, buffer);
          this.decodedBytes += bytes;
        }
      } catch (error) {
        firstFailure ||= error;
        this.failed = true;
        this.abort.abort();
        throw error;
      }
    };
    await Promise.allSettled(Array.from({ length: SFX_BUDGET.fetches }, worker));
    if (firstFailure) throw firstFailure;
    this.ready = true;
    this.notify('Sound effects ready.', false);
    return true;
  }

  setEnabled(enabled) {
    this.enabled = enabled;
    if (!enabled) this.clear();
  }

  setScene(key, combat) {
    if (key !== this.scene) { this.clear(); this.scene = key; }
    this.combat = combat;
  }

  clear() {
    for (const voice of [...this.voices]) this.stop(voice);
    this.recent.clear();
    this.contacts.clear();
  }

  stop(voice) {
    if (!this.voices.delete(voice)) return;
    voice.source.stop();
    voice.source.disconnect();
    voice.gain.disconnect();
  }

  play(type, event = {}) {
    const key = effectCue(type, event);
    const gainScale = event.gainScale === undefined ? 1 : event.gainScale;
    if (!Number.isFinite(gainScale) || gainScale < 0 || gainScale > 1) throw new RangeError('Effect gain scale must be between zero and one.');
    if (gainScale === 0) return false;
    if (!key || !this.enabled || this.context.state !== 'running') return false;
    const cue = SFX_CUES[key];
    if (cue.scope === 'combat' && !this.combat) return false;
    if (!this.ready) {
      if (!this.failed && !this.loadingNotice) {
        this.loadingNotice = true;
        this.notify('Sound effects are loading; gameplay is not blocked.', false);
      }
      return false;
    }
    const now = this.context.currentTime;
    const owner = cue.shared ? 'shared' : Number.isInteger(event.slot) ? event.slot : 'shared';
    const retrigger = `${cue.retriggerGroup || key}/${owner}`;
    if (now - (this.recent.get(retrigger) ?? -Infinity) < cue.cooldown) return false;
    const contact = event.contactId ? `${key}/${owner}/${event.contactId}` : null;
    if (contact && this.contacts.has(contact)) return false;
    if (this.voices.size >= SFX_BUDGET.voices) {
      const victim = [...this.voices].sort((a, b) => a.priority - b.priority || a.started - b.started)[0];
      if (victim.priority > cue.priority) return false;
      this.stop(victim);
    }
    const variantKey = cue.variantGroup || key;
    const variant = (this.variants.get(variantKey) || 0) % cue.assets.length;
    this.variants.set(variantKey, variant + 1);
    const source = this.context.createBufferSource();
    const gain = this.context.createGain();
    source.buffer = this.buffers.get(cue.assets[variant]);
    source.playbackRate.value = cue.vocal ? 1 : [0.995, 1, 1.005][(this.sequence || 0) % 3];
    this.sequence = (this.sequence || 0) + 1;
    gain.gain.setValueAtTime(0, now);
    gain.gain.linearRampToValueAtTime(cue.gain * gainScale * 0.6, now + 0.003);
    gain.gain.setValueAtTime(cue.gain * gainScale * 0.6, now + Math.max(0.004, source.buffer.duration / source.playbackRate.value - 0.012));
    gain.gain.linearRampToValueAtTime(0, now + source.buffer.duration / source.playbackRate.value);
    source.connect(gain);
    gain.connect(this.bus);
    const voice = { source, gain, priority: cue.priority, started: now };
    this.voices.add(voice);
    source.onended = () => {
      this.voices.delete(voice);
      source.disconnect();
      gain.disconnect();
    };
    this.recent.set(retrigger, now);
    if (contact) {
      this.contacts.add(contact);
      if (this.contacts.size > 128) this.contacts.delete(this.contacts.values().next().value);
    }
    source.start(now);
    return true;
  }
}
