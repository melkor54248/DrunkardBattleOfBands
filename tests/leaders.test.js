import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createGame, step } from '../src/simulation.js';
import { ARENAS, ARENA_WIDTH, LEADER_PHASE_THRESHOLDS, leaderPhaseAtHealth } from '../src/config.js';
import { currentLeader, pendingLeaderIntro, completeLeaderIntro } from '../src/leaders.js';
import { VILLAIN_DATA } from '../src/villain-data.js';
import { drawLeaderPortrait } from '../src/renderer.js';
import { musicState } from '../src/music-data.js';
import { DeviceInput } from '../src/device-input.js';
import { defaultControls } from '../src/bindings.js';

const expectedLeaders = [
  ['PLATFORM TITAN', 'MIRRORBALL MONARCH'],
  ['PRISM SENTINEL', 'NEON REGENT'],
  ['STACKBREAKER', 'CIRCUIT SOVEREIGN'],
  ['GOLDEN MAESTRO', 'THE VELVET KING'],
];
function leaderFixture(arena = 0, wave = 7, partner = null) {
  const game = createGame('denim', partner);
  game.arena = arena; game.wave = wave - 1; game.enemies = []; game.events = []; game.cleared = false;
  for (const player of game.players) player.x = arena * ARENA_WIDTH + 240 + player.slot * 50;
  step(game, game.players.map(() => ({})), 1 / 60);
  assert.equal(game.wave, wave);
  return game;
}

test('all eight real leader spawns expose their canonical name, venue, faction, role and existing portrait', () => {
  for (let arena = 0; arena < 4; arena++) {
    for (const [index, wave] of [7, 11].entries()) {
      const game = leaderFixture(arena, wave), leader = pendingLeaderIntro(game);
      assert.equal(leader.name, expectedLeaders[arena][index]);
      assert.equal(leader.venue, ARENAS[arena].name);
      assert.equal(leader.genre, ARENAS[arena].genre);
      assert.equal(leader.band, ARENAS[arena].band);
      assert.equal(leader.role, index === 0 ? 'VENUE CAPTAIN' : 'HEADLINER');
      assert.equal(leader.key, `${arena}:${wave}`);
      assert.ok(Object.hasOwn(VILLAIN_DATA, leader.spriteId));
      assert.equal(leader.hp, leader.maxHp);
      assert.equal(leader.phase, 1);
    }
  }
});

test('phase thresholds remain strict below68 and35 percent, including cooperative health scaling', () => {
  assert.deepEqual(LEADER_PHASE_THRESHOLDS, [0.68, 0.35]);
  for (const [hp, phase] of [[100, 1], [68, 1], [67.99, 2], [35, 2], [34.99, 3], [0, 3], [-10, 3]]) {
    assert.equal(leaderPhaseAtHealth(hp, 100), phase);
  }
  assert.throws(() => leaderPhaseAtHealth(NaN, 100), /health/);
  assert.throws(() => leaderPhaseAtHealth(20, 0), /health/);
  const game = leaderFixture(0, 11, 'plaid'), enemy = currentLeader(game).enemy;
  assert.equal(enemy.maxHp, Math.ceil(330 * 1.45));
  for (const ratio of [1, 0.68, 0.679, 0.35, 0.349]) {
    enemy.hp = enemy.maxHp * ratio;
    step(game, [{}, {}], 0);
    const data = currentLeader(game);
    assert.equal(data.phase, enemy.phase);
    assert.equal(data.phase, leaderPhaseAtHealth(enemy.hp, enemy.maxHp));
    assert.ok(Math.abs(data.percent - ratio * 100) < 1e-10);
  }
});

test('Fight and Skip share an idempotent completion ledger and never award health, score or progress', () => {
  const game = leaderFixture(), leader = pendingLeaderIntro(game), before = structuredClone(game);
  assert.equal(completeLeaderIntro(game, leader.key), true);
  assert.equal(pendingLeaderIntro(game), null);
  assert.equal(completeLeaderIntro(game, leader.key), false);
  assert.deepEqual(game.leaderIntroKeys, ['0:7']);
  const { leaderIntroKeys, ...afterState } = game;
  const { leaderIntroKeys: beforeKeys, ...beforeState } = before;
  assert.deepEqual(afterState, beforeState);
});

test('a shared co-op tour introduces eight leaders once, while a replay has a fresh ledger', () => {
  const keys = [];
  for (let arena = 0; arena < 4; arena++) for (const wave of [7, 11]) {
    const game = leaderFixture(arena, wave, 'plaid');
    game.leaderIntroKeys = [...keys];
    const leader = pendingLeaderIntro(game);
    assert.ok(leader);
    completeLeaderIntro(game, leader.key);
    keys.push(leader.key);
    assert.equal(pendingLeaderIntro(game), null);
  }
  assert.equal(new Set(keys).size, 8);
  assert.deepEqual(createGame().leaderIntroKeys, []);
});

test('serialized in-memory run restoration preserves completed or pending intros without inventing checkpoint loading', () => {
  const game = leaderFixture(2, 11);
  const pendingClone = structuredClone(game);
  assert.equal(pendingLeaderIntro(pendingClone).key, '2:11');
  completeLeaderIntro(game, '2:11');
  const restored = structuredClone(game);
  assert.equal(pendingLeaderIntro(restored), null);
  assert.equal(currentLeader(restored).name, 'CIRCUIT SOVEREIGN');
  delete pendingClone.leaderIntroKeys;
  assert.equal(pendingLeaderIntro(pendingClone).key, '2:11');
});

test('intro completion rejects stale encounters and malformed ledgers rather than granting duplicate progress', () => {
  const game = leaderFixture();
  assert.throws(() => completeLeaderIntro(game, '1:11'), /obsolete/);
  for (const invalid of ['0:7', ['bad'], ['0:7', '0:7']]) {
    game.leaderIntroKeys = invalid;
    assert.throws(() => pendingLeaderIntro(game), /ledger/);
  }
});

test('defeat, victory, absent/dead leaders and remaining support enemies cannot leave a ghost health bar', () => {
  assert.equal(currentLeader(null), null);
  for (const status of ['lost', 'won']) {
    const game = leaderFixture(); game.status = status;
    assert.equal(currentLeader(game), null);
    assert.equal(pendingLeaderIntro(game), null);
    assert.throws(() => completeLeaderIntro(game, '0:7'), /obsolete/);
  }
  const game = leaderFixture();
  currentLeader(game).enemy.hp = 0;
  assert.ok(game.enemies.some(enemy => !['boss', 'miniboss'].includes(enemy.kind) && enemy.hp > 0));
  assert.equal(currentLeader(game), null);
  assert.equal(pendingLeaderIntro(game), null);
});

test('leader identity and health/phase integrity reject contradictory state', () => {
  const duplicate = leaderFixture();
  duplicate.enemies.push({ ...currentLeader(duplicate).enemy, id: 10000 });
  assert.throws(() => currentLeader(duplicate), /exactly one/);
  const wrongVenue = leaderFixture(); currentLeader(wrongVenue).enemy.genre = 'EDM';
  assert.throws(() => currentLeader(wrongVenue), /venue/);
  const wrongRole = leaderFixture(); currentLeader(wrongRole).enemy.kind = 'boss';
  assert.throws(() => currentLeader(wrongRole), /venue/);
  const badPhase = leaderFixture(); currentLeader(badPhase).enemy.phase = 4;
  assert.throws(() => currentLeader(badPhase), /HUD state/);
  const badMax = leaderFixture(); currentLeader(badMax).enemy.maxHp = 0;
  assert.throws(() => currentLeader(badMax), /HUD state/);
});

test('portrait render failure is explicit and source artwork is reused without generation', () => {
  assert.throws(() => drawLeaderPortrait({ getContext: () => null }, currentLeader(leaderFixture()).enemy), /unavailable/);
  const main = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');
  assert.match(main, /Portrait unavailable\. Encounter information and controls remain available/);
  assert.match(main, /drawLeaderPortrait/);
});

test('boss-intro music is a quiet version of the correct encounter track, not a menu restart or combat clock', () => {
  for (let arena = 0; arena < 4; arena++) for (const wave of [7, 11]) {
    const game = leaderFixture(arena, wave);
    const intro = musicState({ screen: 'boss-intro', game });
    const fight = musicState({ screen: 'playing', game });
    assert.equal(intro.id, fight.id);
    assert.equal(intro.paused, false);
    assert.ok(intro.level < fight.level);
    assert.equal(musicState({ screen: 'boss-intro', game, focused: false }).paused, true);
  }
});

test('held gamepad confirm cannot dismiss a newly entered introduction before neutral/repress', () => {
  let pad = { connected: true, mapping: 'standard', id: 'Xbox test pad',
    buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })), axes: [0, 0, 0, 0] };
  const handlers = {}, actions = [];
  const input = new DeviceInput(() => {}, action => actions.push(action),
    { window: { addEventListener: (type, handler) => { handlers[type] = handler; } }, now: () => 0, getPads: () => [pad] },
    { controls: defaultControls() });
  input.active = true; input.context = 'playing';
  input.poll();
  pad.buttons[0] = { pressed: true, value: 1 };
  input.poll();
  input.active = false; input.context = 'comic'; input.clear(); actions.length = 0;
  input.poll();
  assert.equal(actions.length, 0);
  pad.buttons[0] = { pressed: false, value: 0 }; input.poll();
  pad.buttons[0] = { pressed: true, value: 1 }; input.poll();
  assert.deepEqual(actions, ['activate']);
});

test('held keyboard Enter/Space cannot activate the newly focused Fight button before release/repress', () => {
  for (const code of ['Enter', 'Space']) {
    const handlers = {};
    const input = new DeviceInput(() => {}, () => {},
      { window: { addEventListener: (type, handler) => { handlers[type] = handler; } }, now: () => 0, getPads: () => [] },
      { controls: defaultControls(), mode: 'coop' });
    const event = (repeat, interactive) => ({ code, repeat, prevented: false, target: { closest: () => interactive ? {} : null },
      preventDefault() { this.prevented = true; }, stopImmediatePropagation() {} });
    input.active = true; input.context = 'playing';
    input.keyDown(event(false, false));
    input.active = false; input.context = 'comic'; input.clear();
    const held = event(true, true);
    input.keyDown(held);
    assert.equal(held.prevented, true);
    const blockedWithoutRepeat = event(false, true);
    input.keyDown(blockedWithoutRepeat);
    assert.equal(blockedWithoutRepeat.prevented, true);
    handlers.keyup({ code });
    const deliberate = event(false, true);
    input.keyDown(deliberate);
    assert.equal(deliberate.prevented, false);
  }
});

test('leader story arrows use named navigation without enabling gameplay inputs', () => {
  const actions = [];
  const input = new DeviceInput(() => {}, action => actions.push(action),
    { window: { addEventListener() {} }, now: () => 0, getPads: () => [] }, { controls: defaultControls() });
  input.active = false; input.context = 'leader-story';
  for (const code of ['ArrowRight', 'ArrowLeft']) input.keyDown({ code, repeat: false, target: { closest: () => ({}) },
    preventDefault() {}, stopImmediatePropagation() {} });
  assert.deepEqual(actions, ['right', 'left']);
  assert.deepEqual(input.sample(), [{}, {}]);
});
test('intro/HUD markup provides fixed actions, accessible health/phase and no mandatory reading timer', () => {
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  for (const id of ['boss-intro-screen', 'leader-fight', 'leader-skip', 'leader-hud', 'leader-health', 'leader-phase-status']) {
    assert.ok(html.includes(`id="${id}"`));
  }
  assert.match(html, /No reading timer/);
  assert.match(html, /aria-valuemin="0"/);
  assert.match(html, /role="status" aria-live="polite"/);
  assert.ok(html.indexOf('id="leader-hud"') < html.indexOf('id="play-area"'));
});
