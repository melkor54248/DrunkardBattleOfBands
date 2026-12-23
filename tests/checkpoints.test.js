import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ARENAS, ARENA_WIDTH, HEROES, CAMPAIGN_ENEMIES } from '../src/config.js';
import { createGame, step } from '../src/simulation.js';
import { completeLeaderIntro, pendingLeaderIntro } from '../src/leaders.js';
import { TOUR_CHECKPOINT_KEY, TourCheckpointStore, expectedCheckpointLeaders,
  assertCheckpoint, checkpointFromBoundary, checkpointWithLeaderIntro, restoreTourCheckpoint } from '../src/checkpoints.js';
import { SAVE_KEY, CONTROLS_KEY, COOP_BEST_KEY, IMPACT_SAVE_KEY } from '../src/save.js';
import { DeviceInput } from '../src/device-input.js';
import { defaultControls } from '../src/bindings.js';
import { legacyPerformance } from '../src/performance.js';

function boundary(hero = 'denim', arena = 0, area = 0, terminal = false) {
  const game = createGame(hero, null, { arena, area });
  game.leaderIntroKeys = expectedCheckpointLeaders(arena, area, terminal);
  const progress = terminal ? 12 : arena * 3 + area;
  game.stageBreakKeys = ARENAS.flatMap((entry, index) => index * 3 + 1 < progress ?
    [`${index}:1:case-0`, `${index}:1:case-1`] : []);
  game.player.hp = Math.floor(game.player.maxHp * 0.6); game.player.hype = 67;
  game.score = 12345; game.kills = 10; game.time = 123.45;
  game.assists = [true, false, true, false, true];
  game.performance = legacyPerformance(arena, terminal);
  if (terminal) { game.status = 'won'; game.wave = 11; game.enemies = []; game.cleared = true; }
  return game;
}
const comicList = arena => Array.from({ length: arena }, (_, index) => index);
function checkpoint(hero = 'denim', arena = 0, area = 0) {
  return checkpointFromBoundary(boundary(hero, arena, area), comicList(arena));
}
function storage(initial = {}) {
  const values = new Map(Object.entries(initial)), writes = [];
  return { values, writes, getItem: key => values.get(key) ?? null,
    setItem(key, value) { values.set(key, value); writes.push({ key, value }); },
    removeItem() { throw new Error('Tests prohibit erasing unrelated storage'); } };
}

test('all four heroes restore every safe area with saved resources and a stable primary player', () => {
  for (const hero of HEROES) for (let arena = 0; arena < 4; arena++) for (let area = 0; area < 3; area++) {
    const saved = checkpoint(hero.id, arena, area), game = restoreTourCheckpoint(JSON.parse(JSON.stringify(saved)));
    assert.equal(game.mode, 'solo'); assert.equal(game.players.length, 1); assert.equal(game.player, game.players[0]);
    assert.equal(game.player.id, hero.id); assert.equal(game.arena, arena); assert.equal(game.wave, area * 4);
    assert.equal(game.player.x, arena * ARENA_WIDTH + 150); assert.equal(game.player.y, 515);
    for (const field of ['hp', 'hype']) assert.equal(game.player[field], saved[field]);
    for (const field of ['score', 'kills', 'time']) assert.equal(game[field], saved[field]);
    for (const field of ['assists', 'leaderIntroKeys', 'stageBreakKeys']) {
      assert.deepEqual(game[field], saved[field]); assert.notEqual(game[field], saved[field]);
    }
    assert.equal(game.status, 'playing'); assert.ok(game.enemies.every(enemy => enemy.hp === enemy.maxHp));
    assert.ok(game.enemies.every(enemy => enemy.genre === ARENAS[arena].genre));
    assert.deepEqual(checkpointFromBoundary(game, saved.completedComics), saved);
  }
});

test('checkpoints contain only DTO fields; transient combat, held input and guest state never return', () => {
  const saved = checkpoint(), game = restoreTourCheckpoint(saved), p = game.player;
  for (const field of ['action', 'overdrive', 'invulnerable', 'stun', 'vx', 'vy', 'jump', 'dodge', 'cooldown', 'dodgeCooldown', 'reviveProgress']) {
    assert.ok(p[field] === null || p[field] === 0);
    assert.ok(!Object.hasOwn(saved, field));
  }
  assert.equal(p.jumpHeld, undefined); assert.equal(p.facing, 1);
  assert.equal(game.guest, null); assert.equal(game.assistCooldown, 0);
  assert.equal(game.streak, 0); assert.deepEqual(game.events, []); assert.deepEqual(game.pickups, []);
  assert.deepEqual(game.defeated, []);
  assert.throws(() => checkpointFromBoundary(createGame('denim', 'bandana')), /solo/);
  for (const mutation of [g => { g.wave = 1; }, g => { g.status = 'lost'; },
    g => { g.player.action = {}; }, g => { g.guest = {}; }, g => { g.cleared = true; }]) {
    const unsafe = createGame(); mutation(unsafe);
    assert.throws(() => checkpointFromBoundary(unsafe), /safe area entry/);
  }
  assert.throws(() => checkpointFromBoundary(createGame(), [], null, true), /won tour/);
});

test('real subarea exit saves door healing/refill once; repeated Continue cannot mint health, Hype, score or gifts', () => {
  const game = createGame(); game.wave = 3; game.enemies = []; game.cleared = true;
  game.player.hp = 80; game.player.hype = 42; game.player.x = ARENA_WIDTH - 100;
  game.score = 777; game.assists.fill(false);
  step(game, {}, 1 / 60);
  assert.equal(game.wave, 4); assert.equal(game.player.hp, 98);
  assert.deepEqual(game.assists, [true, false, false, false, false]);
  game.performance = legacyPerformance(0);
  const saved = checkpointFromBoundary(game);
  for (let i = 0; i < 10; i++) {
    const restored = restoreTourCheckpoint(saved);
    assert.equal(restored.player.hp, 98); assert.equal(restored.player.hype, 42);
    assert.equal(restored.score, 777); assert.deepEqual(restored.assists, game.assists);
    assert.deepEqual(restored.pickups, []);
    assert.deepEqual(checkpointFromBoundary(restored), saved);
  }
});

test('real venue exit persists next destination after healing/refills, with one pending chapter and no second reward', () => {
  const game = boundary('beard', 0, 2);
  game.wave = 11; game.leaderIntroKeys.push('0:11');
  game.player.x = ARENA_WIDTH - 100; game.player.hp = 80;
  game.enemies = []; game.cleared = true; game.assists.fill(false);
  game.performance.venues[0].completed = true;
  step(game, {}, 1 / 60);
  assert.equal(game.arena, 1); assert.equal(game.wave, 0); assert.equal(game.player.hp, 110);
  assert.ok(game.assists.every(Boolean));
  const pending = checkpointFromBoundary(game, [], 0);
  assert.equal(pending.kind, 'venue-comic'); assert.equal(pending.pendingComic, 0);
  const restored = restoreTourCheckpoint(pending);
  assert.equal(restored.player.hp, 110); assert.equal(restored.score, pending.score);
  const watched = checkpointFromBoundary(restored, [0]);
  assert.equal(watched.kind, 'area'); assert.equal(watched.pendingComic, null);
  assert.deepEqual(watched.completedComics, [0]);
  assert.equal(restoreTourCheckpoint(watched).player.hp, 110);
});

test('prop break ledger and completed introductions survive boundaries but current-area props and encounters start fresh', () => {
  const saved = checkpoint('plaid', 1, 1), game = restoreTourCheckpoint(saved);
  assert.deepEqual(game.stageBreakKeys, ['0:1:case-0', '0:1:case-1']);
  assert.ok(game.stage.props.every(prop => prop.hp === 40 && prop.brokenAt === null));
  assert.equal(game.stage.hazards[0].phase, 'cooldown');
  assert.equal(game.stage.hazards[0].left, 3);
  assert.deepEqual(game.leaderIntroKeys, ['0:7', '0:11']);
  game.wave = 6; game.enemies = []; step(game, {}, 1 / 60);
  const intro = pendingLeaderIntro(game);
  assert.equal(intro.key, '1:7'); completeLeaderIntro(game, intro.key);
  assert.equal(pendingLeaderIntro(game), null);
  const after = boundary('plaid', 1, 2);
  const resumed = restoreTourCheckpoint(checkpointFromBoundary(after, [0]));
  assert.ok(resumed.leaderIntroKeys.includes('1:7'));
  assert.equal(resumed.stage.props.length, 0);
});

test('defeat leaves the immutable entry snapshot intact; retry rolls back partial-area score/resources only', () => {
  const saved = checkpoint('bandana', 2, 1), original = JSON.stringify(saved);
  const game = restoreTourCheckpoint(saved);
  game.player.hp = 0; game.status = 'lost'; game.score += 999;
  game.assists.fill(false); game.stageBreakKeys.push('2:1:case-0');
  assert.equal(JSON.stringify(saved), original);
  const retry = restoreTourCheckpoint(saved);
  assert.equal(retry.player.hp, saved.hp); assert.equal(retry.score, saved.score);
  assert.deepEqual(retry.assists, saved.assists);
  assert.ok(!retry.stageBreakKeys.includes('2:1:case-0'));
});

test('completing a pre-fight intro records only seen metadata, never mid-area score, damage, props or charges', () => {
  const saved = checkpoint('beard', 1, 1), original = JSON.stringify(saved);
  const seen = checkpointWithLeaderIntro(saved, '1:7');
  assert.equal(JSON.stringify(saved), original);
  assert.deepEqual(seen, { ...saved, leaderIntroKeys: [...saved.leaderIntroKeys, '1:7'] });
  assert.equal(checkpointWithLeaderIntro(seen, '1:7'), seen);
  const retry = restoreTourCheckpoint(seen);
  assert.equal(retry.player.hp, saved.hp); assert.equal(retry.score, saved.score);
  retry.wave = 6; retry.enemies = []; step(retry, {}, 1 / 60);
  assert.equal(pendingLeaderIntro(retry), null);
  assert.throws(() => checkpointWithLeaderIntro(saved, '1:11'), /does not belong/);
  assert.throws(() => checkpointWithLeaderIntro(checkpoint(), '0:7'), /does not belong/);
});

test('final victory stores the already awarded bonus, resumes only its comic and retires Continue after completion', () => {
  const game = boundary('denim', 3, 2);
  game.wave = 11; game.enemies = []; game.leaderIntroKeys.push('3:11');
  game.score = 5000; game.kills = CAMPAIGN_ENEMIES; game.player.hp = 50;
  step(game, {}, 1 / 60);
  assert.equal(game.status, 'won'); assert.equal(game.score, 5500);
  const pending = checkpointFromBoundary(game, [0, 1, 2], 3);
  assert.equal(pending.kind, 'final-comic');
  for (let i = 0; i < 5; i++) {
    const restored = restoreTourCheckpoint(pending);
    step(restored, { light: true, right: true }, 0.1);
    assert.equal(restored.score, 5500); assert.equal(restored.status, 'won');
  }
  const completed = checkpointFromBoundary(game, [0, 1, 2, 3], null, true);
  assert.equal(completed.kind, 'completed'); assert.equal(completed.pendingComic, null);
  assert.throws(() => restoreTourCheckpoint(completed), /already complete/);
  const store = new TourCheckpointStore(storage(), () => {});
  store.save(completed);
  assert.equal(store.canContinue, false);
  assert.equal(new TourCheckpointStore(store.storage, () => {}).canContinue, false);
});

test('invalid/corrupt/unsupported saves remain untouched with explicit recovery and no unrelated settings erasure', () => {
  const mutations = [
    cp => { cp.version = 99; }, cp => { cp.campaign = 'unknown'; }, cp => { cp.heroId = '__proto__'; },
    cp => { cp.arena = 4; }, cp => { cp.area = -1; }, cp => { cp.area = 1.5; },
    cp => { cp.hp = 0; }, cp => { cp.hp = Infinity; }, cp => { cp.hp = 9999; },
    cp => { cp.hype = -1; }, cp => { cp.hype = 101; }, cp => { cp.score = NaN; },
    cp => { cp.kills = CAMPAIGN_ENEMIES + 1; }, cp => { cp.time = -1; },
    cp => { cp.assists = [true]; }, cp => { cp.assists[0] = 1; },
    cp => { cp.stageBreakKeys = ['0:1:case-0']; }, cp => { cp.stageBreakKeys = ['bad']; },
    cp => { cp.leaderIntroKeys = ['0:7']; }, cp => { cp.completedComics = [0]; },
    cp => { cp.pendingComic = 0; }, cp => { cp.kind = 'final-comic'; },
    cp => { cp.extra = {}; }, cp => { delete cp.hp; },
  ];
  const settings = { [SAVE_KEY]: 'settings', [CONTROLS_KEY]: 'controls', [COOP_BEST_KEY]: 'coop', [IMPACT_SAVE_KEY]: 'impact' };
  for (const invalid of ['{broken', 'null', '[]', '{}', 'x'.repeat(8193), ...mutations.map(mutate => {
    const cp = checkpoint(); mutate(cp); assert.throws(() => assertCheckpoint(cp)); return JSON.stringify(cp);
  })]) {
    const disk = storage({ ...settings, [TOUR_CHECKPOINT_KEY]: invalid }), warnings = [];
    const store = new TourCheckpointStore(disk, message => warnings.push(message));
    assert.equal(store.status, 'invalid'); assert.equal(store.canContinue, false);
    assert.equal(store.needsReplacementConfirmation, true); assert.equal(warnings.length, 1);
    assert.equal(disk.getItem(TOUR_CHECKPOINT_KEY), invalid); assert.equal(disk.writes.length, 0);
    assert.ok(store.save(checkpoint()));
    for (const [key, value] of Object.entries(settings)) assert.equal(disk.getItem(key), value);
  }
});

test('checkpoint ledger validation rejects duplicates, future records and contradictory pending/completed chapters', () => {
  for (const mutate of [
    cp => cp.stageBreakKeys.push(cp.stageBreakKeys[0]),
    cp => cp.stageBreakKeys.push('3:1:case-0'),
    cp => cp.leaderIntroKeys.push(cp.leaderIntroKeys[0]),
    cp => cp.leaderIntroKeys.pop(),
    cp => cp.completedComics.push(0),
    cp => { cp.kind = 'venue-comic'; cp.pendingComic = 1; },
    cp => { cp.kind = 'completed'; },
  ]) {
    const cp = checkpoint('denim', 2, 0); mutate(cp); assert.throws(() => assertCheckpoint(cp));
  }
});

test('single-key writes preserve previous checkpoint on quota/privacy failure and detect conflicting tab writes', () => {
  const disk = storage(), warnings = [], store = new TourCheckpointStore(disk, message => warnings.push(message));
  const first = checkpoint(); assert.ok(store.save(first));
  const original = disk.getItem(TOUR_CHECKPOINT_KEY), oldSet = disk.setItem;
  disk.setItem = () => { throw new Error('QuotaExceeded'); };
  assert.equal(store.save(checkpoint('plaid')), false);
  assert.equal(disk.getItem(TOUR_CHECKPOINT_KEY), original); assert.deepEqual(store.checkpoint, first);
  assert.ok(store.message.includes('QuotaExceeded'));
  disk.setItem = oldSet;
  assert.ok(store.save(checkpoint('plaid'))); assert.equal(store.message, '');
  disk.setItem(TOUR_CHECKPOINT_KEY, JSON.stringify(checkpoint('beard')));
  const otherTab = disk.getItem(TOUR_CHECKPOINT_KEY);
  assert.equal(store.save(first), false); assert.ok(store.message.includes('Another tab'));
  assert.equal(disk.getItem(TOUR_CHECKPOINT_KEY), otherTab);
  const missing = new TourCheckpointStore(null, message => warnings.push(message));
  assert.equal(missing.status, 'unavailable'); assert.equal(missing.canContinue, false);
  assert.equal(missing.save(first), false);
  const denied = new TourCheckpointStore({ getItem() { throw new Error('SecurityError'); } }, message => warnings.push(message));
  assert.equal(denied.status, 'unavailable'); assert.ok(denied.message.includes('SecurityError'));
  assert.throws(() => store.save({ version: 99 }), /Unsupported/);
});

test('checkpoint UI integrates explicit Continue/New Tour/Retry, frozen artwork flow and no per-frame persistence', () => {
  const main = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  for (const id of ['continue-button', 'play-button', 'checkpoint-note', 'retry-checkpoint',
    'new-tour-screen', 'new-tour-cancel', 'new-tour-confirm']) assert.ok(html.includes(`id="${id}"`));
  assert.ok(main.includes('restoreTourCheckpoint(checkpoint)'));
  assert.ok(main.includes('if (game?.mode !== \'solo\') return;'));
  assert.ok(main.includes('saveTourBoundary(chapter?.arena ?? null)'));
  assert.ok(main.includes('saveTourBoundary(null, comicChapter.nextArena === null)'));
  assert.ok(main.includes('else void loadArenaRivals();'));
  assert.ok(main.includes('Co-op leaves it untouched'));
});

test('a fresh input instance after reload rejects orphan key repeats until release and a new press', () => {
  for (const [code, action] of [['KeyJ', 'light'], ['KeyK', 'heavy'], ['ArrowUp', 'up']]) {
    const handlers = {};
    const input = new DeviceInput(() => {}, () => {},
      { window: { addEventListener(type, handler) { handlers[type] = handler; } }, now: () => 0, getPads: () => [] },
      { controls: defaultControls(), mode: 'solo' });
    input.active = true; input.context = 'playing';
    const event = repeat => ({ code, repeat, target: { closest: () => null }, preventDefault() {}, stopImmediatePropagation() {} });
    input.keyDown(event(true));
    assert.ok(!input.sample()[0][action], `${code}: inherited repeat fired after reload`);
    input.clear(); input.keyDown(event(true));
    assert.ok(!input.sample()[0][action]);
    handlers.keyup({ code });
    input.keyDown(event(false));
    assert.equal(input.sample()[0][action], true);
  }
});
