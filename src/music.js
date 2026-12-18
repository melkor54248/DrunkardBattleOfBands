import { MUSIC_TRACKS, MUSIC_BUDGET, musicLoopSeconds } from './music-data.js';

export class MusicPlayer {
  constructor(context, bus, warn, notify, { fetchAudio = (...args) => fetch(...args), makeAudio = () => new Audio() } = {}) {
    this.context = context;
    this.bus = bus;
    this.warn = warn;
    this.notify = notify;
    this.fetchAudio = fetchAudio;
    this.makeAudio = makeAudio;
    this.target = { id: null, paused: true };
    this.enabled = false;
    this.current = null;
    this.outgoing = null;
    this.loading = false;
    this.failed = new Set();
    this.revision = 0;
  }

  update(state, enabled) {
    if (state.id && !Object.hasOwn(MUSIC_TRACKS, state.id)) throw new RangeError(`Unknown music track: ${state.id}`);
    const signature = [state.id, state.paused, state.level, state.cutoff, enabled, this.context.state].join('/');
    if (signature === this.signature) return;
    this.signature = signature;
    if (state.id !== this.target.id) {
      this.revision++;
      this.abort?.abort();
    }
    this.target = state;
    this.enabled = enabled;
    if (!state.id) {
      this.dispose(this.current);
      this.dispose(this.outgoing);
      this.current = this.outgoing = null;
      return;
    }
    if (!this.canPlay()) {
      this.pause(this.current);
      this.dispose(this.outgoing);
      this.outgoing = null;
      return;
    }
    if (this.current?.id === state.id) {
      this.parameters(this.current);
      this.start(this.current);
    } else if (!this.loading && !this.failed.has(state.id)) void this.load();
  }

  canPlay() { return this.enabled && !this.target.paused && this.context.state === 'running'; }

  retry() {
    this.failed.clear();
    if (this.current) this.current.blocked = false;
    this.signature = '';
    this.update(this.target, this.enabled);
  }

  parameters(record) {
    const now = this.context.currentTime;
    record.gain.gain.setTargetAtTime(this.target.level, now, 0.08);
    record.filter.frequency.setTargetAtTime(this.target.cutoff, now, 0.08);
  }

  async load() {
    const { id } = this.target;
    const revision = this.revision;
    const track = MUSIC_TRACKS[id];
    this.loading = true;
    this.dispose(this.outgoing);
    this.outgoing = null;
    let record;
    try {
      if (track.kind === 'song') {
        const element = this.makeAudio();
        element.preload = 'auto';
        element.loop = true;
        element.src = track.url;
        record = { id, element, node: this.context.createMediaElementSource(element), offset: 0 };
        element.addEventListener('error', () => {
          if (!record.disposed) this.failure(id, new Error('Cannot decode or load the local band recording'));
        });
      } else {
        this.abort = new AbortController();
        const response = await this.fetchAudio(track.url, { signal: this.abort.signal });
        if (!response.ok) throw new Error(`Local music returned HTTP ${response.status}`);
        const encoded = await response.arrayBuffer();
        if (encoded.byteLength > 1024 * 1024) throw new Error('Music loop exceeds its 1 MiB encoded budget');
        const buffer = await this.context.decodeAudioData(encoded);
        const bytes = buffer.length * buffer.numberOfChannels * 4;
        if (buffer.numberOfChannels > 2 || bytes > MUSIC_BUDGET.decodedBytes / 2 ||
            Math.abs(buffer.duration - musicLoopSeconds(track)) > 0.1) throw new Error('Decoded music exceeds its duration/memory contract');
        record = { id, buffer, offset: 0, loopEnd: Math.min(buffer.duration, musicLoopSeconds(track)) };
      }
      if (revision !== this.revision) {
        this.dispose(record);
        return;
      }
      record.filter = this.context.createBiquadFilter();
      record.filter.type = 'lowpass';
      record.gain = this.context.createGain();
      record.gain.gain.setValueAtTime(0, this.context.currentTime);
      record.filter.connect(record.gain);
      record.gain.connect(this.bus);
      record.node?.connect(record.filter);
      this.outgoing = this.current;
      this.current = record;
      if (this.canPlay()) {
        this.parameters(record);
        this.start(record);
        if (this.outgoing) {
          const previous = this.outgoing;
          previous.gain.gain.setTargetAtTime(0, this.context.currentTime, 0.07);
          previous.timer = setTimeout(() => {
            this.dispose(previous);
            if (this.outgoing === previous) this.outgoing = null;
          }, MUSIC_BUDGET.crossfadeSeconds * 1000);
          previous.source?.stop(this.context.currentTime + MUSIC_BUDGET.crossfadeSeconds);
        }
      } else {
        this.dispose(this.outgoing);
        this.outgoing = null;
      }
    } catch (error) {
      this.dispose(record);
      if (revision === this.revision && error.name !== 'AbortError') this.failure(id, error);
    } finally {
      this.loading = false;
      this.abort = null;
      if (this.canPlay() && this.current?.id !== this.target.id && !this.failed.has(this.target.id)) void this.load();
    }
  }

  start(record) {
    if (record.element) {
      if (!record.element.paused || record.pending || record.blocked) return;
      record.pending = true;
      const revision = this.revision;
      const playSequence = record.playSequence = (record.playSequence || 0) + 1;
      record.element.play().then(() => {
        if (!this.canPlay() || revision !== this.revision) record.element.pause();
        else this.notify('Music ready.', false);
      }).catch((error) => {
        if (record.disposed || revision !== this.revision || playSequence !== record.playSequence) return;
        if (error.name === 'AbortError' && !this.canPlay()) return;
        record.blocked = true;
        if (error.name === 'NotAllowedError') this.notify('Music blocked. Click ENABLE AUDIO to start it.', true);
        else this.failure(record.id, error);
      }).finally(() => {
        record.pending = false;
        if (!record.disposed && record === this.current && this.canPlay() && !record.blocked) this.start(record);
      });
      return;
    }
    if (record.source) return;
    const source = this.context.createBufferSource();
    source.buffer = record.buffer;
    source.loop = true;
    source.loopStart = 0;
    source.loopEnd = record.loopEnd;
    source.connect(record.filter);
    record.startedAt = this.context.currentTime;
    record.source = source;
    source.onended = () => source.disconnect();
    source.start(0, record.offset);
    this.notify('Music ready.', false);
  }

  pause(record) {
    if (!record) return;
    if (record.pending) record.playSequence++;
    record.element?.pause();
    if (record.source) {
      record.offset = (record.offset + this.context.currentTime - record.startedAt) % record.loopEnd;
      record.source.stop();
      record.source.disconnect();
      record.source = null;
    }
  }

  dispose(record) {
    if (!record || record.disposed) return;
    this.pause(record);
    record.disposed = true;
    clearTimeout(record.timer);
    if (record.element) {
      record.element.removeAttribute('src');
      record.element.load();
    }
    record.node?.disconnect();
    record.filter?.disconnect();
    record.gain?.disconnect();
    record.buffer = null;
  }

  failure(id, error) {
    if (this.target.id !== id || this.failed.has(id)) return;
    this.failed.add(id);
    this.dispose(this.current);
    this.dispose(this.outgoing);
    this.current = this.outgoing = null;
    const message = `Music unavailable (${id}): ${error.message}. Sound effects and gameplay remain available. Click ENABLE AUDIO to retry.`;
    this.warn(message);
    this.notify(message, true);
  }
}
