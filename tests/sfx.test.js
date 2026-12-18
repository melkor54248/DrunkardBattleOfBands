import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { SfxPlayer } from '../src/sfx.js';
import { SFX_ASSETS, SFX_CUES, SFX_BUDGET, effectCue } from '../src/sfx-data.js';
import { AudioEngine } from '../src/audio.js';
import { createGame, attack, step } from '../src/simulation.js';
import { ENEMIES } from '../src/config.js';
import { VILLAIN_CAST } from '../src/sprites.js';
import { VILLAIN_VOICE_PROFILES, villainPainProfile } from '../src/voice-profiles.js';

function effectsHarness() {
  const starts = [], stops = [], warnings = [], notices = [], fetched = [];
  const param = () => ({ value: 0, setValueAtTime(v) { this.value = v; }, linearRampToValueAtTime(v) { this.value = v; } });
  const node = () => ({ connect() {}, disconnect() {} });
  const context = { state: 'running', currentTime: 0,
    createGain: () => ({ ...node(), gain: param() }),
    createBufferSource: () => ({ ...node(), playbackRate: { value: 1 }, start(at) { starts.push({ at, source: this }); }, stop() { stops.push(this); } }),
    decodeAudioData: async () => ({ duration: 0.1, length: 4800, numberOfChannels: 1 }) };
  const fetchAudio = async (url) => {
    fetched.push(url);
    return { ok: true, arrayBuffer: async () => new ArrayBuffer(16) };
  };
  const player = new SfxPlayer(context, node(), m => warnings.push(m), (message, blocked) => notices.push({ message, blocked }), fetchAudio);
  player.setScene('playing/0/0', true);
  player.setEnabled(true);
  return { player, context, starts, stops, warnings, notices, fetched };
}
function effectsFixture(partner = null) {
  const game = createGame('denim', partner);
  const enemy = game.enemies[0];
  game.enemies = [enemy];
  Object.assign(enemy, { hp: 10000, maxHp: 10000, x: game.player.x + 45, y: game.player.y, speed: 0, cooldown: 100 });
  game.events = [];
  return game;
}
function effectsAdvance(game, seconds, inputs = {}) {
  while (seconds > 1e-9) { const dt = Math.min(1 / 60, seconds); step(game, inputs, dt); seconds -= dt; }
}

test('complete cue map distinguishes contact weights/signatures and intentionally excludes duplicate visual-only events', () => {
  assert.equal(Object.keys(SFX_ASSETS).length, 40);
  for (const cue of Object.values(SFX_CUES)) {
    assert.ok(cue.priority >= 0 && cue.priority <= 100 && cue.cooldown > 0 && cue.gain <= 1);
    cue.assets.forEach(id => assert.ok(Object.hasOwn(SFX_ASSETS, id)));
  }
  assert.equal(effectCue('hit', { impact: 'finisher' }), 'finisher');
  assert.equal(effectCue('hit', { impact: 'heavy' }), 'heavy');
  assert.equal(effectCue('hit'), 'light');
  for (const signatureId of ['denim', 'plaid', 'beard', 'bandana']) assert.equal(effectCue('special', { signatureId }), signatureId);
  for (const type of ['land', 'assist-contact', 'enemy-swing']) assert.equal(effectCue(type), null);
  assert.throws(() => effectCue('special'), /hero identity/);
  assert.throws(() => effectCue('not-real'), /Unknown/);
});

test('bank loads once with bounded concurrency, mono/duration/decoded limits, no runtime service', async () => {
  const h = effectsHarness();
  let inFlight = 0, peak = 0;
  const fetchAudio = h.player.fetchAudio;
  h.player.fetchAudio = async (...args) => { inFlight++; peak = Math.max(peak, inFlight); await Promise.resolve(); const response = await fetchAudio(...args); inFlight--; return response; };
  assert.equal(await h.player.load(), true);
  assert.equal(peak, SFX_BUDGET.fetches);
  assert.equal(h.player.buffers.size, 40);
  assert.equal(h.player.decodedBytes, 40 * 4800 * 4);
  await h.player.load();
  assert.equal(h.fetched.length, 40);
  assert.ok(h.fetched.every(url => url.startsWith('./public/assets/sfx/')));
});

test('bank failures are explicit, drain pending workers, release partial data and permit a deliberate local retry', async () => {
  for (const failure of ['network', 'decode', 'size']) {
    const h = effectsHarness(), fetchAudio = h.player.fetchAudio, decode = h.context.decodeAudioData;
    if (failure === 'network') h.player.fetchAudio = async () => ({ ok: false, status: 404 });
    if (failure === 'decode') h.context.decodeAudioData = async () => { throw new Error('Bad codec'); };
    if (failure === 'size') h.context.decodeAudioData = async () => ({ duration: 5, length: 240000, numberOfChannels: 2 });
    assert.equal(await h.player.load(), false);
    assert.equal(h.warnings.length, 1);
    assert.equal(h.notices.at(-1).blocked, true);
    assert.equal(h.player.buffers.size, 0);
    assert.equal(h.player.decodedBytes, 0);
    assert.equal(h.player.play('hit'), false);
    h.player.fetchAudio = fetchAudio; h.context.decodeAudioData = decode;
    assert.equal(await h.player.load(), true);
    assert.equal(h.notices.at(-1).blocked, false);
  }
});

test('sample variations are bounded/non-repeating and start at contact time with small pitch variation', async () => {
  const h = effectsHarness(); await h.player.load();
  const ids = [];
  for (let index = 0; index < 6; index++) {
    h.context.currentTime = index * 0.1;
    assert.equal(h.player.play('hit', { contactId: String(index), slot: 0 }), true);
    const voice = [...h.player.voices].at(-1);
    ids.push(h.player.variants.get('light'));
    assert.equal(h.starts.at(-1).at, h.context.currentTime);
    assert.ok(voice.source.playbackRate.value >= 0.995 && voice.source.playbackRate.value <= 1.005);
  }
  assert.deepEqual(ids, [1, 2, 3, 1, 2, 3]);
  h.player.clear();
});

test('one multi-target contact coalesces, while the other player and later Sakis contacts remain independent', async () => {
  const h = effectsHarness(); await h.player.load();
  assert.equal(h.player.play('hit', { slot: 0, contactId: 'attack-a' }), true);
  assert.equal(h.player.play('hit', { slot: 0, contactId: 'attack-a' }), false);
  assert.equal(h.player.play('hit', { slot: 1, contactId: 'attack-a' }), true);
  h.context.currentTime = 0.1;
  assert.equal(h.player.play('hit', { slot: 0, contactId: 'attack-a' }), false);
  for (let index = 0; index < 3; index++) {
    h.context.currentTime = 1 + index * 0.084;
    assert.equal(h.player.play('special', { slot: 0, signatureId: 'plaid', contactId: `beat-${index}` }), true);
  }
  h.player.clear();
});

test('shared co-op outcomes do not duplicate and the voice cap protects important cues', async () => {
  const h = effectsHarness(); await h.player.load();
  assert.equal(h.player.play('clear'), true);
  assert.equal(h.player.play('clear'), false);
  h.player.clear();
  for (let index = 0; index < 8; index++) {
    h.context.currentTime = index;
    assert.equal(h.player.play('boss-warn'), true);
  }
  assert.equal(h.player.voices.size, 8);
  assert.equal(h.player.play('swing'), false);
  assert.equal(h.player.play('lost'), true);
  assert.equal(h.player.voices.size, SFX_BUDGET.voices);
  assert.ok([...h.player.voices].some(v => v.priority === 100));
  assert.ok(h.stops.length > 0);
  h.player.clear();
});

test('opponent pain is globally bounded, player reactions stay independent and genuine damage layers a body impact', async () => {
  const h = effectsHarness(); await h.player.load();
  assert.equal(h.player.play('pain', { slot: 0, contactId: 'one', voiceProfile: 'male' }), true);
  assert.equal(h.player.play('pain', { slot: 1, contactId: 'two', voiceProfile: 'female' }), false);
  assert.equal(h.player.play('hurt', { slot: 0 }), true);
  assert.equal(h.player.play('hurt', { slot: 1 }), true);
  h.context.currentTime = 0.23;
  assert.equal(h.player.play('pain', { slot: 1, contactId: 'three', voiceProfile: 'female' }), true);
  const calls = [], engine = new AudioEngine(() => {});
  engine.sfx = { play: (type, event) => calls.push({ type, event }) };
  engine.play('hurt', null, { slot: 1 });
  assert.deepEqual(calls.map(call => call.type), ['hurt-impact', 'hurt']);
  assert.equal(calls[0].event.slot, 1);
  h.player.clear();
});

test('all28 villain profiles match the authored cast descriptions, including female bosses and neutral designs', () => {
  let count = 0;
  for (const [genre, cast] of Object.entries(VILLAIN_CAST)) {
    assert.deepEqual(Object.keys(VILLAIN_VOICE_PROFILES[genre]), Object.keys(cast));
    for (const [kind, id] of Object.entries(cast)) {
      count++;
      const profile = villainPainProfile(genre, kind);
      const provenance = JSON.parse(readFileSync(new URL(`../public/assets/generated/${id}-sprites.provenance.json`, import.meta.url)));
      const description = provenance.prompt.split(/\r?\n/)[0];
      if (profile === 'female') assert.match(description, /\b(female|woman)\b/i);
      else if (profile === 'male') assert.match(description, /\b(male|man)\b/i);
      else assert.ok(['edm', 'synth-guard'].includes(id));
    }
  }
  assert.equal(count, 28);
  assert.throws(() => villainPainProfile('NO GENRE', 'grunt'), /Unknown villain voice/);
  const female = effectsFixture();
  Object.assign(female.enemies[0], { kind: 'rusher', genre: 'DISCO' });
  attack(female, 'light'); effectsAdvance(female, 0.3);
  assert.ok(female.events.filter(event => event.type === 'pain').every(event => event.voiceProfile === 'female'));
  assert.ok(female.events.some(event => event.type === 'pain'));
});

test('male/female variants are separate real recordings, rotate four ways, and vocals are never pitch-shifted', async () => {
  const h = effectsHarness(); await h.player.load();
  const male = [], female = [];
  for (let index = 0; index < 4; index++) {
    h.context.currentTime = index;
    h.player.play('pain', { voiceProfile: 'male', contactId: `m${index}` });
    male.push(h.starts.at(-1).source.buffer);
    assert.equal(h.starts.at(-1).source.playbackRate.value, 1);
    h.context.currentTime += 0.3;
    h.player.play('pain', { voiceProfile: 'female', contactId: `f${index}` });
    female.push(h.starts.at(-1).source.buffer);
    assert.equal(h.starts.at(-1).source.playbackRate.value, 1);
  }
  assert.equal(new Set(male).size, 4);
  assert.equal(new Set(female).size, 4);
  assert.ok(male.every(buffer => !female.includes(buffer)));
  assert.throws(() => h.player.play('pain'), /authored voice profile/);
  h.player.clear();
});

test('pause/focus/mute/scene/retry cleanup stops voices and never queues old gameplay cues into menus', async () => {
  const h = effectsHarness(); await h.player.load();
  h.player.play('hit');
  h.player.setEnabled(false);
  assert.equal(h.player.voices.size, 0);
  assert.equal(h.player.play('hit'), false);
  h.player.setEnabled(true);
  h.player.setScene('pause/0/0', false);
  assert.equal(h.player.play('hit'), false);
  assert.equal(h.player.play('ui-back'), true);
  h.player.setScene('lost/0/0', false);
  assert.equal(h.player.voices.size, 0);
  assert.equal(h.player.play('lost'), true);
  h.context.state = 'suspended';
  assert.equal(h.player.play('ui-confirm'), false);
  h.player.clear();
  assert.equal(h.player.voices.size, 0);
});

test('sample completion disconnects voices, and contact memory stays bounded', async () => {
  const h = effectsHarness(); await h.player.load();
  for (let index = 0; index < 300; index++) {
    h.context.currentTime = index * 0.1;
    h.player.play('hit', { contactId: String(index) });
    [...h.player.voices].forEach(voice => voice.source.onended());
  }
  assert.equal(h.player.voices.size, 0);
  assert.equal(h.player.contacts.size, 128);
});

test('cue metadata follows real contact, not attack acceptance/miss, with independent co-op owners and no damage changes', () => {
  const game = effectsFixture('plaid');
  game.players[1].x = game.player.x; game.players[1].y = game.player.y;
  const before = game.enemies[0].hp;
  assert.equal(attack(game, 'light', game.players[0]), true);
  assert.equal(attack(game, 'heavy', game.players[1]), true);
  assert.equal(game.events.filter(e => e.type === 'hit').length, 0);
  effectsAdvance(game, 0.5);
  const hits = game.events.filter(e => e.type === 'hit');
  assert.deepEqual(new Set(hits.map(e => e.slot)), new Set([0, 1]));
  assert.ok(hits.every(e => e.contactId));
  assert.ok(game.enemies[0].hp < before);
  const miss = effectsFixture(); miss.enemies[0].x += 600;
  attack(miss, 'heavy'); effectsAdvance(miss, 0.5);
  assert.equal(miss.events.filter(e => e.type === 'hit').length, 0);
  assert.equal(miss.events.filter(e => e.type === 'pain').length, 0);
  assert.ok(miss.events.some(e => e.type === 'swing'));
});

test('guards and leader windups expose one truthful sound event at the existing state transition', () => {
  const game = effectsFixture(), enemy = game.enemies[0];
  Object.assign(enemy, ENEMIES.guard, { kind: 'guard', hp: 10000, maxHp: 10000, facing: -1, cooldown: 100 });
  attack(game, 'light'); effectsAdvance(game, 0.2);
  assert.ok(game.events.some(e => e.type === 'block' && e.slot === 0));
  assert.equal(game.events.some(e => e.type === 'hit'), false);
  assert.equal(game.events.some(e => e.type === 'pain'), false);
  game.player.cooldown = 0; game.player.action = null; enemy.counter = 0; enemy.cooldown = 100;
  attack(game, 'heavy'); effectsAdvance(game, 0.5);
  assert.equal(game.events.filter(e => e.type === 'guard-break').length, 1);
  assert.equal(game.events.filter(e => e.type === 'pain').length, game.events.filter(e => e.type === 'hit').length);
  const boss = effectsFixture('plaid'), leader = boss.enemies[0];
  Object.assign(leader, ENEMIES.boss, { kind: 'boss', hp: 330, maxHp: 330, cooldown: 0 });
  step(boss, [{}, {}], 1 / 60);
  assert.equal(boss.events.filter(e => e.type === 'boss-warn').length, 1);
  effectsAdvance(boss, 0.1, [{}, {}]);
  assert.equal(boss.events.filter(e => e.type === 'boss-warn').length, 1);
});

test('audio status aggregation keeps music/effects errors visible until their own recovery', () => {
  const notices = [], engine = new AudioEngine(() => {}, (message, blocked) => notices.push({ message, blocked }));
  engine.notify('Music blocked.', true, 'music');
  engine.notify('Sound effects ready.', false, 'effects');
  assert.equal(notices.at(-1).blocked, true);
  engine.notify('Effects failed.', true, 'effects');
  engine.notify('Music ready.', false, 'music');
  assert.match(notices.at(-1).message, /Effects failed/);
  engine.notify('Effects ready.', false, 'effects');
  assert.equal(notices.at(-1).blocked, false);
});

test('effects/music switches remain independent while mute, focus, master zero and interruption stop both', () => {
  const engine = new AudioEngine(() => {});
  const enabled = {};
  engine.context = { state: 'running' };
  engine.player = { update: (state, value) => { enabled.music = value; } };
  engine.sfx = { setEnabled: value => { enabled.effects = value; } };
  engine.settings = { muted: false, master: 1, music: 0, effects: 1 };
  engine.syncMusic();
  assert.deepEqual(enabled, { music: false, effects: true });
  engine.settings.music = 1; engine.settings.effects = 0; engine.syncMusic();
  assert.deepEqual(enabled, { music: true, effects: false });
  engine.settings.effects = 1; engine.settings.muted = true; engine.syncMusic();
  assert.deepEqual(enabled, { music: false, effects: false });
  engine.settings.muted = false; engine.settings.master = 0; engine.syncMusic();
  assert.deepEqual(enabled, { music: false, effects: false });
  engine.settings.master = 1; engine.setFocus(false);
  assert.deepEqual(enabled, { music: false, effects: false });
  engine.setFocus(true); engine.context.state = 'suspended'; engine.syncMusic();
  assert.deepEqual(enabled, { music: false, effects: false });
});

test('invulnerability and airborne evasion never invent player hurt/pain reactions', () => {
  for (const protection of ['shield', 'jump', 'none']) {
    const game = effectsFixture(), enemy = game.enemies[0];
    Object.assign(enemy, { windupLeft: 0.01, attackX: enemy.x, attackY: enemy.y, attackFacing: -1, pattern: 'jab' });
    if (protection === 'shield') game.player.invulnerable = 1;
    if (protection === 'jump') game.player.jump = 0.3;
    step(game, {}, 0.02);
    assert.equal(game.events.filter(event => event.type === 'hurt').length, protection === 'none' ? 1 : 0);
  }
});

test('all40 original sample files, mono authoring metrics, provenance, generation cap and runtime budgets validate', () => {
  const report = JSON.parse(readFileSync(new URL('../public/assets/sfx/authoring-report.json', import.meta.url)));
  let total = 0, decoded = 0;
  const hashes = new Set();
  for (const [id, url] of Object.entries(SFX_ASSETS)) {
    const bytes = readFileSync(new URL(`../${url}`, import.meta.url));
    const metadata = JSON.parse(readFileSync(new URL(`../${url.replace(/\.mp3$/, '.provenance.json')}`, import.meta.url)));
    const hash = createHash('sha256').update(bytes).digest('hex');
    assert.equal(hash, metadata.encodedSha256);
    assert.equal(hash, report.tracks[id].encodedSha256);
    assert.ok(!hashes.has(hash)); hashes.add(hash);
    assert.ok(metadata.peak <= 0.5 && metadata.rms > 0.001);
    assert.ok(metadata.seconds <= SFX_BUDGET.sampleSeconds);
    assert.ok(metadata.provenance.requestId && metadata.provenance.prompt);
    assert.equal(metadata.provenance.input.duration_seconds, 2);
    assert.equal(metadata.catalogLicenseType, 'commercial');
    assert.equal(metadata.provenance.seed, null);
    total += bytes.length;
    decoded += Math.ceil(metadata.seconds * 48000) * 4;
  }
  assert.equal(total, report.encodedBytes);
  assert.equal(decoded, report.decodedBytesAt48000);
  assert.ok(total <= SFX_BUDGET.encodedBytes && decoded <= SFX_BUDGET.decodedBytes);
  assert.equal(report.cost.approvedCapUsd, 0.5);
  assert.equal(report.cost.attempts.length, 58);
  assert.ok(report.cost.painApproval.includes('both players and opponents'));
  for (const id of ['hurt-a', 'hurt-b']) assert.equal(report.tracks[id].vocalReaction, true);
  for (const profile of ['male', 'female', 'neutral']) {
    for (const id of SFX_CUES[`pain-${profile}`].assets) assert.equal(report.tracks[id].voiceProfile, profile);
  }
  assert.ok(report.cost.reservedUsd <= 0.5 + 1e-6);
  assert.equal(report.cost.actualBilledUsd, null);
});
