import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { MUSIC_TRACKS, MUSIC_BUDGET, musicLoopSeconds, musicState } from '../src/music-data.js';
import { MusicPlayer } from '../src/music.js';
import { AudioEngine } from '../src/audio.js';
import { DEFAULT_SAVE, loadSave, writeSave } from '../src/save.js';

const settleMusic = async () => { for (let i = 0; i < 12; i++) await Promise.resolve(); };
const musicTarget = (id = 'disco-venue', extra = {}) => ({ id, paused: false, level: 1, cutoff: 18000, ...extra });
function musicHarness() {
  const starts = [], stops = [], fetches = [], notices = [], warnings = [], elements = [];
  const parameter = () => ({ value: 0, setTargetAtTime(value) { this.value = value; }, setValueAtTime(value) { this.value = value; },
    exponentialRampToValueAtTime(value) { this.value = value; } });
  const node = () => ({ connect() {}, disconnect() { this.disconnected = true; } });
  const context = {
    state: 'running', currentTime: 0, sampleRate: 48000, destination: node(),
    createGain: () => ({ ...node(), gain: parameter() }),
    createBiquadFilter: () => ({ ...node(), frequency: parameter() }),
    createDynamicsCompressor: node,
    createMediaElementSource: node,
    createBufferSource: () => ({ ...node(), start(time, offset) { starts.push({ source: this, time, offset }); },
      stop(time) { stops.push(time); } }),
    decodeAudioData: async (bytes) => {
      const id = Object.keys(MUSIC_TRACKS)[new Uint8Array(bytes)[0]];
      const duration = musicLoopSeconds(MUSIC_TRACKS[id]);
      return { duration, sampleRate: 48000, numberOfChannels: 2, length: Math.round(duration * 48000) };
    },
    resume: async () => { context.state = 'running'; },
  };
  const fetchAudio = async (url, options) => {
    const index = Object.values(MUSIC_TRACKS).findIndex((track) => track.url === url);
    fetches.push({ url, options });
    return { ok: true, arrayBuffer: async () => new Uint8Array([index]).buffer };
  };
  const makeAudio = () => {
    const element = { paused: true, currentTime: 0, plays: 0, events: {},
      addEventListener(type, callback) { this.events[type] = callback; },
      async play() { this.paused = false; this.plays++; },
      pause() { this.paused = true; }, removeAttribute(name) { delete this[name]; }, load() {} };
    elements.push(element);
    return element;
  };
  const player = new MusicPlayer(context, node(), (message) => warnings.push(message),
    (message, blocked) => notices.push({ message, blocked }), { fetchAudio, makeAudio });
  return { player, context, starts, stops, fetches, elements, notices, warnings };
}

test('all four venues route every area, captain and headliner, independent of player count', () => {
  for (const [arena, genre] of ['disco', 'synth', 'edm', 'greek'].entries()) {
    for (let wave = 0; wave < 12; wave++) {
      const game = { arena, wave, players: [{}, {}], enemies: [] };
      const state = musicState({ screen: 'playing', game });
      assert.equal(state.id, `${genre}-${wave === 7 ? 'captain' : wave === 11 ? 'headliner' : 'venue'}`);
      assert.equal(state.paused, false);
      assert.ok(Object.hasOwn(MUSIC_TRACKS, state.id));
    }
  }
});

test('leader health phases change intensity without changing source; dead leaders do not restart venue music', () => {
  const game = { arena: 2, wave: 11, enemies: [{ kind: 'boss', hp: 100, phase: 1 }] };
  const first = musicState({ screen: 'playing', game });
  game.enemies[0].phase = 3;
  const third = musicState({ screen: 'playing', game });
  assert.equal(first.id, third.id);
  assert.ok(third.cutoff > first.cutoff && third.level > first.level);
  game.enemies[0].hp = 0;
  assert.equal(musicState({ screen: 'playing', game }).id, first.id);
});

test('song placement, victory comics, defeat, menu overlays, pause/loading/focus map deliberately', () => {
  for (const screen of ['menu', 'select', 'credits', 'won', 'intro']) {
    assert.equal(musicState({ screen }).id, 'band-song');
    assert.equal(musicState({ screen, focused: false }).paused, true);
  }
  assert.equal(musicState({ screen: 'lost' }).id, null);
  assert.deepEqual(musicState({ screen: 'intro', chapter: { arena: 3, nextArena: null } }), musicState({ screen: 'won' }));
  const encore = musicState({ screen: 'intro', game: { arena: 2 }, chapter: { arena: 1, nextArena: 2 } });
  assert.equal(encore.id, 'synth-venue');
  assert.ok(encore.level < 1);
  const game = { arena: 0, wave: 7, enemies: [] };
  for (const screen of ['pause', 'loading']) assert.equal(musicState({ screen, game }).paused, true);
  for (const screen of ['settings', 'controls', 'help']) {
    assert.equal(musicState({ screen, returnScreen: 'pause', game }).paused, true);
    assert.equal(musicState({ screen, returnScreen: 'menu', game }).id, 'band-song');
  }
});

test('repeated frames and intensity updates never refetch, restart or add sources', async () => {
  const h = musicHarness();
  h.player.update(musicTarget(), true);
  await settleMusic();
  for (let i = 0; i < 600; i++) h.player.update(musicTarget(), true);
  h.player.update(musicTarget('disco-venue', { level: 0.8, cutoff: 10000 }), true);
  assert.equal(h.fetches.length, 1);
  assert.equal(h.starts.length, 1);
  assert.equal(h.starts[0].source.loop, true);
  assert.equal(h.starts[0].source.loopEnd, 38.4);
  assert.equal(h.player.current.gain.gain.value, 0.8);
  h.player.update(musicTarget(null), false);
});

test('pause/focus/mute freeze position and resume it without redecoding', async () => {
  const h = musicHarness();
  h.player.update(musicTarget(), true);
  await settleMusic();
  h.context.currentTime = 7.25;
  h.player.update(musicTarget('disco-venue', { paused: true }), true);
  assert.equal(h.player.current.source, null);
  h.context.currentTime = 100;
  h.player.update(musicTarget(), true);
  assert.equal(h.starts.at(-1).offset, 7.25);
  h.context.currentTime = 102;
  h.player.update(musicTarget(), false);
  h.context.currentTime = 200;
  h.player.update(musicTarget(), true);
  assert.equal(h.starts.at(-1).offset, 9.25);
  assert.equal(h.fetches.length, 1);
  h.player.update(musicTarget(null), false);
});

test('rapid transitions retain at most current/outgoing; silence cancels and releases everything', async () => {
  const h = musicHarness();
  h.player.update(musicTarget(), true);
  await settleMusic();
  const first = h.player.current;
  h.player.update(musicTarget('synth-venue'), true);
  await settleMusic();
  assert.equal(h.player.outgoing, first);
  h.player.update(musicTarget('edm-venue'), true);
  assert.equal(first.disposed, true);
  assert.equal(first.buffer, null);
  await settleMusic();
  assert.equal(h.player.current.id, 'edm-venue');
  h.player.update(musicTarget(null), false);
  assert.equal(h.player.current, null);
  assert.equal(h.player.outgoing, null);
});

test('a stale asynchronous decode cannot win a newer venue or pause transition', async () => {
  const h = musicHarness();
  const originalDecode = h.context.decodeAudioData;
  let release;
  h.context.decodeAudioData = (bytes) => new Promise((resolve) => { release = async () => resolve(await originalDecode(bytes)); });
  h.player.update(musicTarget(), true);
  await settleMusic();
  h.player.update(musicTarget('greek-venue'), true);
  h.context.decodeAudioData = originalDecode;
  await release();
  await settleMusic();
  assert.equal(h.player.current.id, 'greek-venue');
  assert.equal(h.starts.length, 1);
  h.player.update(musicTarget(null), false);
});

test('long band song uses native media decoder, continues through menus, and pauses without rewinding', async () => {
  const h = musicHarness();
  h.player.update(musicTarget('band-song'), true);
  await settleMusic();
  assert.equal(h.fetches.length, 0);
  assert.equal(h.starts.length, 0);
  assert.equal(h.elements.length, 1);
  const song = h.elements[0];
  song.currentTime = 41;
  h.player.update(musicTarget('band-song'), true);
  h.player.update(musicTarget('band-song', { paused: true }), true);
  assert.equal(song.paused, true);
  h.player.update(musicTarget('band-song'), true);
  await settleMusic();
  assert.equal(song.currentTime, 41);
  assert.equal(song.plays, 2);
  h.player.update(musicTarget(null), false);
  assert.equal(song.src, undefined);
});

test('blocked media playback reports an actionable recovery and retries only on request', async () => {
  const h = musicHarness();
  h.player.makeAudio = () => {
    const song = { paused: true, addEventListener() {}, pause() {}, removeAttribute() {}, load() {},
      play: async () => { throw Object.assign(new Error('gesture required'), { name: 'NotAllowedError' }); } };
    h.elements.push(song);
    return song;
  };
  h.player.update(musicTarget('band-song'), true);
  await settleMusic();
  assert.equal(h.notices.length, 1);
  for (let i = 0; i < 20; i++) h.player.update(musicTarget('band-song'), true);
  assert.equal(h.notices.length, 1);
  const song = h.elements[0];
  song.play = async () => { song.paused = false; };
  h.player.retry();
  await settleMusic();
  assert.equal(song.paused, false);
  h.player.update(musicTarget(null), false);
});

test('pause during native play startup is deliberate cancellation, even when resume precedes rejection', async () => {
  const h = musicHarness();
  let abort;
  const makeAudio = h.player.makeAudio;
  h.player.makeAudio = () => {
    const song = makeAudio();
    const play = song.play.bind(song);
    let first = true;
    song.play = () => {
      if (!first) return play();
      first = false;
      return new Promise((resolve, reject) => { abort = () => reject(Object.assign(new Error('paused'), { name: 'AbortError' })); });
    };
    return song;
  };
  h.player.update(musicTarget('band-song'), true);
  h.player.update(musicTarget('band-song', { paused: true }), true);
  h.player.update(musicTarget('band-song'), true);
  abort();
  await settleMusic();
  assert.equal(h.warnings.length, 0);
  assert.equal(h.notices.filter(notice => notice.blocked).length, 0);
  assert.equal(h.elements[0].paused, false);
  h.player.update(musicTarget(null), false);
});

test('pause while a loop is decoding holds the prepared buffer until explicit resume', async () => {
  const h = musicHarness();
  const decode = h.context.decodeAudioData;
  let release;
  h.context.decodeAudioData = (bytes) => new Promise(resolve => { release = async () => resolve(await decode(bytes)); });
  h.player.update(musicTarget(), true);
  await settleMusic();
  h.player.update(musicTarget('disco-venue', { paused: true }), true);
  await release();
  await settleMusic();
  assert.equal(h.starts.length, 0);
  assert.ok(h.player.current.buffer);
  h.player.update(musicTarget(), true);
  assert.equal(h.starts.length, 1);
  assert.equal(h.fetches.length, 1);
  h.player.update(musicTarget(null), false);
});

test('bad/oversized/unsupported music warns once, stops stale tracks, never blocks effects or loops retries', async () => {
  for (const failure of ['network', 'decode', 'budget']) {
    const h = musicHarness();
    h.player.update(musicTarget(), true);
    await settleMusic();
    if (failure === 'network') h.player.fetchAudio = async () => ({ ok: false, status: 404 });
    if (failure === 'decode') h.context.decodeAudioData = async () => { throw new Error('Unsupported codec'); };
    if (failure === 'budget') h.context.decodeAudioData = async () => ({ numberOfChannels: 2, length: 1e8, duration: 40 });
    h.player.update(musicTarget('edm-venue'), true);
    await settleMusic();
    assert.equal(h.warnings.length, 1);
    assert.equal(h.player.current, null);
    for (let i = 0; i < 60; i++) h.player.update(musicTarget('edm-venue'), true);
    assert.equal(h.warnings.length, 1);
    assert.match(h.warnings[0], /Sound effects and gameplay remain available/);
  }
});

test('master/music/effects/mute keep schema, independent routing and preference persistence', async () => {
  const h = musicHarness();
  const oldWindow = globalThis.window;
  globalThis.window = { AudioContext: function () { return h.context; } };
  try {
    const engine = new AudioEngine((message) => assert.fail(message));
    const settings = { ...DEFAULT_SAVE, muted: true, music: 0.2, effects: 0.8 };
    await engine.unlock(settings);
    assert.equal(engine.master.gain.value, 0);
    assert.equal(engine.music.gain.value, 0.2);
    assert.equal(engine.effects.gain.value, 0.8);
    engine.apply({ ...settings, muted: false, master: 0.5 });
    assert.equal(engine.master.gain.value, 0.225);
    const store = new Map();
    const storage = { getItem: (key) => store.get(key) ?? null, setItem: (key, value) => store.set(key, value) };
    writeSave(storage, settings, assert.fail);
    assert.deepEqual(loadSave(storage, assert.fail), settings);
  } finally { globalThis.window = oldWindow; }
});

test('unsupported Web Audio warns explicitly without throwing or changing gameplay settings', async () => {
  const oldWindow = globalThis.window;
  globalThis.window = {};
  const warnings = [], notices = [];
  try {
    const engine = new AudioEngine((message) => warnings.push(message), (message, blocked) => notices.push(blocked));
    await engine.unlock(DEFAULT_SAVE);
    assert.match(warnings[0], /Web Audio is not supported/);
    assert.equal(notices.at(-1), false);
    await engine.unlock(DEFAULT_SAVE);
    assert.equal(warnings.length, 1);
  } finally { globalThis.window = oldWindow; }
});

test('a browser resume promise that never settles times out visibly without blocking play', { timeout: 4000 }, async () => {
  const h = musicHarness();
  h.context.state = 'suspended';
  h.context.resume = () => new Promise(() => {});
  const oldWindow = globalThis.window;
  globalThis.window = { AudioContext: function () { return h.context; } };
  const notices = [];
  try {
    const engine = new AudioEngine(assert.fail, (message, blocked) => notices.push({ message, blocked }));
    await engine.unlock(DEFAULT_SAVE);
    assert.equal(notices.at(-1).blocked, true);
    assert.match(notices.at(-1).message, /ENABLE AUDIO/);
    assert.equal(engine.unlocking, false);
  } finally { globalThis.window = oldWindow; }
});

test('all music has local assets, provenance, mix/loop checks and measured payload/decode budgets', () => {
  const report = JSON.parse(readFileSync(new URL('../public/assets/music/authoring-report.json', import.meta.url)));
  let total = 0;
  const hashes = new Set();
  for (const [id, track] of Object.entries(MUSIC_TRACKS)) {
    const bytes = readFileSync(new URL(`../${track.url}`, import.meta.url));
    const metadata = JSON.parse(readFileSync(new URL(`../${track.url.replace(/\.mp3$/, '.provenance.json')}`, import.meta.url)));
    const hash = createHash('sha256').update(bytes).digest('hex');
    assert.equal(hash, metadata.encodedSha256);
    assert.equal(hash, report.tracks[id].encodedSha256);
    assert.ok(!hashes.has(hash), 'Each arrangement must be a different recording');
    hashes.add(hash);
    assert.ok(metadata.truePeakDb <= -1);
    assert.ok(Math.abs(metadata.integratedLufs + 18) <= 1);
    if (track.kind !== 'song') {
      assert.ok(Math.abs(metadata.seconds - musicLoopSeconds(track)) < 0.001);
      assert.ok(musicLoopSeconds(track) * 48000 * 2 * 4 <= MUSIC_BUDGET.decodedBytes / 2);
      assert.ok(metadata.seamStep <= Math.max(0.015, metadata.maxInternalStep * 0.5));
      assert.ok(metadata.provenance.requestId && metadata.provenance.prompt);
      assert.equal(metadata.provenance.seed, null);
      assert.ok(bytes.length <= 1024 * 1024);
    } else assert.equal(metadata.provenance.distributionPermissionConfirmed, true);
    total += bytes.length;
  }
  assert.equal(total, report.encodedBytes);
  assert.ok(total <= MUSIC_BUDGET.encodedBytes);
  assert.equal(report.cost.attempts.length, 13);
  assert.ok(report.cost.reservedUsd <= report.cost.approvedCapUsd);
  assert.equal(report.cost.approvedCapUsd, 1);
  assert.equal(report.cost.actualBilledUsd, null);
});
