import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ImpactFeedback, IMPACT_STYLES, IMPACT_LIMITS, impactKind, impactScale, selectImpacts } from '../src/impact.js';
import { Renderer } from '../src/renderer.js';
import { createGame, step, attack } from '../src/simulation.js';
import { IMPACT_SAVE_KEY, loadImpactLevel, writeImpactLevel, SAVE_KEY, CONTROLS_KEY } from '../src/save.js';
import { SfxPlayer } from '../src/sfx.js';
import { SFX_CUES } from '../src/sfx-data.js';

const contact = (extra = {}) => ({ type: 'hit', x: 400, y: 430, damage: 16, slot: 0, targetId: 1,
  targetKind: 'grunt', contactId: 'attack-a', impact: 'light', ...extra });
function impactRenderer(level = 'normal', reducedMotion = false) {
  const renderer = Object.assign(Object.create(Renderer.prototype), { effects: [], shake: 0, camera: 500, feedback: new ImpactFeedback() });
  renderer.setFeedback(level, reducedMotion);
  return renderer;
}

test('only confirmed contacts classify; casts, swings, misses and zero damage never trigger added impact', () => {
  for (const type of ['swing', 'special', 'enemy-swing', 'boss-warn', 'drink', 'pain']) assert.equal(impactKind(contact({ type })), null);
  assert.equal(impactKind(contact({ damage: 0 })), null);
  assert.equal(impactKind(contact()), 'light');
  assert.equal(impactKind(contact({ impact: 'heavy' })), 'heavy');
  assert.equal(impactKind(contact({ impact: 'finisher' })), 'finisher');
  assert.equal(impactKind(contact({ source: 'guest' })), 'guest');
  assert.equal(impactKind(contact({ targetKind: 'boss' })), 'boss');
  assert.equal(impactKind(contact({ type: 'guard-break' })), 'guard');
  assert.equal(impactKind(contact({ type: 'hurt', attackerKind: 'boss' })), 'boss');
});

test('guard/body coalescing picks the stronger marker while independent contacts/players remain independent', () => {
  const events = [contact(), contact({ type: 'guard-break' }), contact({ contactId: 'attack-b', slot: 1 })];
  const copy = structuredClone(events);
  const selected = selectImpacts(events);
  assert.equal(selected.length, 2);
  assert.equal(selected[0].kind, 'guard');
  assert.equal(selected[1].event.slot, 1);
  assert.deepEqual(events, copy);
  assert.deepEqual(selectImpacts(events, 'off'), []);
});

test('impact weights and strength are centralized with exact bounded camera/amplitude contracts', () => {
  assert.equal(impactScale('off'), 0);
  assert.equal(impactScale('low'), 0.45);
  assert.equal(impactScale('normal'), 1);
  assert.throws(() => impactScale('ultra'), /Unknown/);
  assert.throws(() => impactScale(['normal']), /Unknown/);
  assert.ok(IMPACT_STYLES.light.radius < IMPACT_STYLES.heavy.radius);
  assert.ok(IMPACT_STYLES.heavy.radius < IMPACT_STYLES.finisher.radius);
  for (const style of Object.values(IMPACT_STYLES)) {
    assert.ok(style.life <= 0.2 && style.shake <= 7 && style.accent <= 1);
  }
});

test('crowds and repeated contacts cannot exceed4 marks and24 particles per rendered frame', () => {
  const renderer = impactRenderer();
  const events = Array.from({ length: 60 }, (_, index) => contact({ targetId: index, impact: 'heavy' }));
  renderer.presentImpacts(selectImpacts(events));
  assert.ok(renderer.effects.filter(effect => effect.kind === 'impact').length <= 4);
  assert.ok(renderer.effects.filter(effect => effect.kind === 'spark').length <= 24);
  assert.ok(renderer.shake <= IMPACT_LIMITS.shake);
  renderer.presentImpacts(selectImpacts(events));
  assert.ok(renderer.effects.filter(effect => effect.kind === 'impact').length <= 4);
  const low = impactRenderer('low');
  low.presentImpacts(selectImpacts(events, 'low'));
  assert.ok(low.effects.filter(effect => effect.kind === 'spark').length <= Math.ceil(24 * 0.45));
  assert.ok(low.shake <= 7 * 0.45);
});

test('active marks and target history are bounded and renderer bookkeeping never mutates contact metadata', () => {
  const feedback = new ImpactFeedback();
  const event = Object.freeze(contact());
  const impact = selectImpacts([event])[0];
  assert.equal(feedback.consume(impact, 12), null);
  for (let index = 0; index < 100; index++) {
    feedback.advance(0);
    feedback.consume(selectImpacts([contact({ targetId: index })])[0]);
  }
  assert.equal(feedback.recent.size, 32);
  assert.throws(() => feedback.advance(NaN), /render delta/);
  feedback.advance(1.1);
  assert.equal(feedback.recent.size, 0);
});

test('reduced motion gives stationary contact marks, no extra particles/shake and a350ms target limit', () => {
  const renderer = impactRenderer('normal', true);
  const events = [contact({ impact: 'finisher' })];
  renderer.presentImpacts(selectImpacts(events));
  assert.equal(renderer.shake, 0);
  assert.equal(renderer.effects.length, 1);
  assert.equal(renderer.effects[0].static, true);
  assert.equal(renderer.effects[0].vx, 0);
  assert.equal(renderer.effects[0].vy, 0);
  renderer.feedback.advance(0.2);
  renderer.presentImpacts(selectImpacts(events));
  assert.equal(renderer.effects.length, 1);
  renderer.feedback.advance(0.16);
  renderer.presentImpacts(selectImpacts(events));
  assert.equal(renderer.effects.length, 2);
  renderer.event(contact(), true);
  assert.equal(renderer.effects.at(-1).vy, 0);
});

test('Off preserves damage text and signature geometry but cannot shake on a whiff or emit optional marks', () => {
  const renderer = impactRenderer('off');
  renderer.event(contact(), false);
  renderer.presentImpacts(selectImpacts([contact()], 'off'));
  renderer.event({ type: 'special', x: 200, y: 450, signatureId: 'denim', facing: 1 }, false);
  assert.equal(renderer.shake, 0);
  assert.ok(renderer.effects.some(effect => effect.kind === 'text'));
  assert.ok(renderer.effects.some(effect => effect.kind === 'signature'));
  assert.equal(renderer.effects.some(effect => effect.kind === 'impact' || effect.kind === 'spark'), false);
});

test('pause/focus/area/result context changes clear transients without moving logical camera position', () => {
  const renderer = impactRenderer();
  renderer.feedbackContext('playing/0/0');
  renderer.presentImpacts(selectImpacts([contact()]));
  assert.ok(renderer.effects.length > 0);
  renderer.feedbackContext('pause/0/0');
  assert.equal(renderer.effects.length, 0);
  assert.equal(renderer.shake, 0);
  assert.equal(renderer.camera, 500);
  assert.equal(renderer.feedback.recent.size, 0);
  for (const context of ['playing/0/0', 'loading/0/4', 'playing/0/4', 'lost/0/4', 'intro/1/0', 'won/3/11']) {
    renderer.feedbackContext(context);
    assert.equal(renderer.effects.length, 0);
  }
});

test('presentation time advances exactly once per draw even with no particles or combat', () => {
  const renderer = impactRenderer();
  const calls = [];
  renderer.feedback.advance = dt => calls.push(dt);
  renderer.background = () => {};
  renderer.canvas = { width: 1280, height: 720 };
  renderer.colors = { ink: '#222222' };
  renderer.ctx = { setTransform() {}, save() {}, restore() {}, fillRect() {},
    createRadialGradient: () => ({ addColorStop() {} }) };
  renderer.draw(null, 0.016, false);
  renderer.draw(null, 0, true);
  assert.deepEqual(calls, [0.016, 0]);
});

test('spark painting uses at most four alpha batches rather than separate draw calls for every particle', () => {
  const renderer = impactRenderer();
  const calls = { stroke: 0, fill: 0 };
  renderer.colors = { warning: '#ddaa22', paper: '#ffffff' };
  renderer.ctx = { save() {}, restore() {}, beginPath() {}, moveTo() {}, lineTo() {}, arc() {},
    stroke() { calls.stroke++; }, fill() { calls.fill++; } };
  renderer.drawSparks(Array.from({ length: 100 }, (_, index) => ({ x: index, y: 400, vx: 10, vy: -20,
    max: 0.16, life: 0.16 * ((index % 4 + 0.5) / 4) })));
  assert.equal(calls.stroke, 4);
  assert.equal(calls.fill, 4);
});

test('camera feedback uses integer pixel offsets and never exceeds the global amplitude cap', () => {
  const renderer = impactRenderer();
  const offsets = [];
  renderer.shake = 7;
  renderer.background = () => {};
  renderer.canvas = { width: 1280, height: 720 };
  renderer.colors = { ink: '#222222' };
  renderer.ctx = { setTransform() {}, save() {}, restore() {}, fillRect() {}, translate: (x, y) => offsets.push([x, y]),
    createRadialGradient: () => ({ addColorStop() {} }) };
  renderer.draw(null, 0.016, false);
  assert.ok(offsets.length > 0);
  assert.ok(offsets.flat().every(value => Number.isInteger(value) && Math.abs(value) <= 7));
});

test('Normal and Off produce identical simulation clocks, moving targets, damage, buffs, dodge and guest semantics', () => {
  const games = [createGame('denim', 'plaid'), createGame('denim', 'plaid')];
  for (const game of games) {
    game.players.forEach(player => { player.hype = 100; });
  }
  const renderer = impactRenderer();
  for (let frame = 0; frame < 300; frame++) {
    const actions = [
      { right: frame < 60, light: frame % 2 === 0, heavy: frame % 37 === 0, jump: frame === 60, dodge: frame === 90,
        special: frame === 180, assist1: frame === 120 },
      { right: frame < 55, light: frame % 3 === 0, special: frame === 200 },
    ];
    for (const game of games) step(game, actions, 1 / 60);
    for (const event of games[0].events) renderer.event(event, false);
    renderer.presentImpacts(selectImpacts(games[0].events));
    renderer.feedback.advance(1 / 60);
    assert.deepEqual(games[0], games[1]);
    games.forEach(game => { game.events.length = 0; });
  }
  assert.ok(Math.abs(games[0].time - 5) < 1e-10);
});

test('multi-target signatures, guard breaks and guest hits expose actual receiver positions without changing timestamps', () => {
  const game = createGame('denim');
  const enemy = game.enemies[0];
  Object.assign(enemy, { hp: 10000, maxHp: 10000, x: game.player.x + 45, y: game.player.y, speed: 0, cooldown: 100 });
  game.enemies = [enemy];
  game.events = []; game.player.hype = 100;
  attack(game, 'special');
  step(game, {}, 0.1);
  assert.equal(selectImpacts(game.events).length, 0);
  for (let frame = 0; frame < 40; frame++) step(game, {}, 1 / 60);
  const hit = game.events.find(event => event.type === 'hit');
  assert.equal(hit.targetId, enemy.id);
  assert.equal(hit.targetKind, enemy.kind);
  assert.ok(Number.isFinite(hit.x) && Number.isFinite(hit.y));
  assert.equal(hit.source, 'player');
});

test('feedback preference is independently persisted, strict, and does not rewrite audio/scores/bindings', () => {
  const values = new Map([[SAVE_KEY, 'audio-original'], [CONTROLS_KEY, 'controls-original']]);
  const storage = { getItem: key => values.get(key) ?? null, setItem: (key, value) => values.set(key, value) };
  const warnings = [];
  assert.equal(loadImpactLevel(storage, message => warnings.push(message)), 'normal');
  for (const level of ['off', 'low', 'normal']) {
    assert.equal(writeImpactLevel(storage, level, assert.fail), true);
    assert.equal(loadImpactLevel(storage, assert.fail), level);
  }
  assert.equal(values.get(SAVE_KEY), 'audio-original');
  assert.equal(values.get(CONTROLS_KEY), 'controls-original');
  values.set(IMPACT_SAVE_KEY, '{"version":1,"level":["normal"]}');
  const invalid = values.get(IMPACT_SAVE_KEY);
  assert.equal(loadImpactLevel(storage, message => warnings.push(message)), 'normal');
  assert.equal(values.get(IMPACT_SAVE_KEY), invalid);
  assert.equal(warnings.length, 1);
  assert.throws(() => writeImpactLevel(storage, ['normal'], assert.fail), /invalid/);
  assert.equal(writeImpactLevel({ setItem() { throw new Error('quota'); } }, 'low', message => warnings.push(message)), false);
  assert.match(warnings.at(-1), /quota/);
});

test('subtle audio accents reuse approved assets under voice priority and gain limits', () => {
  assert.deepEqual(SFX_CUES['impact-accent'].assets, ['hit-heavy-a', 'hit-heavy-b']);
  assert.ok(SFX_CUES['impact-accent'].priority < SFX_CUES['pain-female'].priority);
  assert.ok(SFX_CUES['impact-accent'].cooldown >= 0.15);
  const player = new SfxPlayer({ state: 'running' }, {}, assert.fail, () => {});
  assert.throws(() => player.play('impact-accent', { gainScale: 2 }), /gain scale/);
  assert.throws(() => player.play('impact-accent', { gainScale: NaN }), /gain scale/);
  assert.throws(() => player.play('impact-accent', { gainScale: null }), /gain scale/);
  assert.equal(player.play('impact-accent', { gainScale: 0 }), false);
  const gains = [];
  const context = { state: 'running', currentTime: 0,
    createBufferSource: () => ({ playbackRate: {}, connect() {}, disconnect() {}, start() {}, stop() {} }),
    createGain: () => ({ connect() {}, disconnect() {}, gain: { setValueAtTime: value => gains.push(value),
      linearRampToValueAtTime: value => gains.push(value) } }) };
  const mixer = new SfxPlayer(context, {}, assert.fail, () => {});
  mixer.ready = true;
  mixer.buffers = new Map(SFX_CUES['impact-accent'].assets.map(id => [id, { duration: 0.2 }]));
  mixer.setEnabled(true); mixer.setScene('playing', true);
  assert.equal(mixer.play('impact-accent', { slot: 0, gainScale: 0.6 }), true);
  assert.equal(mixer.play('impact-accent', { slot: 1, gainScale: 0.6 }), false);
  context.currentTime = 0.16;
  assert.equal(mixer.play('impact-accent', { slot: 1, gainScale: 0.6 }), true);
  assert.ok(Math.max(...gains) <= 0.28 * 0.6 * 0.6 + 1e-12);
  mixer.clear();
});

test('settings expose accessible impact controls and explicitly document that gameplay does not freeze', () => {
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  for (const level of ['off', 'low', 'normal']) assert.ok(html.includes(`data-impact-level="${level}"`));
  assert.match(html, /No gameplay freeze/);
  assert.match(html, /Reduced Motion keeps static marks/);
});
