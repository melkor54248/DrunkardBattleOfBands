import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ARENAS, ARENA_WIDTH, HEROES, CAMPAIGN_ENEMIES } from '../src/config.js';
import { createGame, step, attack, summonAssist } from '../src/simulation.js';
import { pendingLeaderIntro, completeLeaderIntro } from '../src/leaders.js';
import { strikeStageProps, syncStage } from '../src/stage.js';
import { checkpointFromBoundary, restoreTourCheckpoint, migrateCheckpoint, TourCheckpointStore, TOUR_CHECKPOINT_KEY } from '../src/checkpoints.js';
import { PERFORMANCE_HISTORY_KEY, PerformanceHistory, assertPerformance, assertPerformanceForCheckpoint,
  createPerformance, legacyPerformance, awardScore, rankPerformance, performanceSummary, RANK_RULES_TEXT } from '../src/performance.js';
import { performanceTime } from '../src/performance-ui.js';

function disk(initial = {}) {
  const values = new Map(Object.entries(initial)), writes = [];
  return { values, writes, getItem: key => values.get(key) ?? null,
    setItem(key, value) { values.set(key, value); writes.push(key); } };
}
function completed(id = 'run-1', hero = 'denim', damage = 0, streak = 20) {
  const game = createGame(hero); game.performance.runId = id;
  game.performance.venues = ARENAS.map((entry, arena) => ({
    arena, knownFromStart: true, completed: true, score: 1000 + arena,
    activeSeconds: 30 + arena, damageTaken: arena === 0 ? damage : 0,
    bestStreak: arena === 0 ? streak : 0, allianceCalls: arena, kills: 44,
  }));
  game.arena = 3; game.wave = 11; game.status = 'won'; game.enemies = []; game.cleared = true;
  game.score = 4006 + 1400; game.performance.victoryBonus = 1400;
  game.kills = 176; game.time = 126;
  game.leaderIntroKeys = ARENAS.flatMap((entry, arena) => [`${arena}:7`, `${arena}:11`]);
  return game;
}

test('approved rank formula has deterministic S/A/B/C boundaries and clamps both components without time or assist penalties', () => {
  for (const [damage, streak, maxHp, points, rank] of [
    [0, 20, 140, 100, 'S'], [140, 20, 140, 85, 'S'], [140.001, 20, 140, null, 'A'],
    [0, 5, 140, 70, 'A'], [0.001, 5, 140, null, 'B'],
    [100, 0, 150, 50, 'B'], [100.001, 0, 150, null, 'C'], [560, 0, 140, 0, 'C'],
    [90000, 50, 140, 40, 'C'], [0, 999, 140, 100, 'S'],
  ]) {
    const result = rankPerformance(damage, streak, maxHp);
    if (points !== null) assert.ok(Math.abs(result.points - points) < 1e-10);
    assert.equal(result.rank, rank);
  }
  for (const values of [[-1, 0, 140], [0, -1, 140], [0, 1.5, 140], [NaN, 0, 140], [0, 1, 0]]) {
    assert.throws(() => rankPerformance(...values), /Invalid rank/);
  }
  assert.ok(RANK_RULES_TEXT.includes('alliance calls')); assert.ok(!RANK_RULES_TEXT.includes('faster'));
  assert.equal(performanceTime(61.99), '1:01'); assert.equal(performanceTime(null), 'Unavailable');
});

test('simulation owns actual HP loss, successful alliance calls, combo and score contacts rather than button presses', () => {
  const game = createGame(); game.performance.runId = 'contacts';
  const enemy = game.enemies[0]; game.enemies = [enemy];
  enemy.speed = 0; enemy.cooldown = 100; enemy.x = game.player.x + 70; enemy.y = game.player.y; enemy.hp = 1000;
  assert.equal(attack(game, 'heavy'), true);
  assert.equal(game.performance.venues[0].score, 0);
  step(game, {}, 0.1); step(game, {}, 0.05);
  assert.equal(game.performance.venues[0].score, game.score);
  assert.equal(game.performance.venues[0].bestStreak, 1);
  const before = game.score;
  game.player.cooldown = 0; game.player.action = null; enemy.y += 100;
  attack(game, 'heavy'); step(game, {}, 0.1); step(game, {}, 0.05);
  assert.equal(game.score, before);
  assert.equal(summonAssist(game, 1), true); assert.equal(summonAssist(game, 1), false);
  assert.equal(game.performance.venues[0].allianceCalls, 1);
  game.guest = null; game.player.invulnerable = 0; game.player.hp = 3; game.player.jump = 0;
  game.player.action = null;
  Object.assign(enemy, { stun: 0, recovery: 0, vx: 0, x: game.player.x - 50, y: game.player.y, attackX: game.player.x - 50,
    attackY: game.player.y, attackFacing: 1, windupLeft: 0.001, pattern: 'jab' });
  step(game, {}, 1 / 60);
  assert.equal(game.status, 'lost');
  assert.equal(game.performance.venues[0].damageTaken, 3, 'Count real HP lost, not overkill');
  const frozen = JSON.stringify(game.performance); step(game, {}, 0.1);
  assert.equal(JSON.stringify(game.performance), frozen);
  assert.equal(performanceSummary(game).rank, null);
});

test('time, alliance usage and presentation/input preferences do not change a rank for identical damage and streak', () => {
  const game = completed(), before = performanceSummary(game).rank;
  for (const venue of game.performance.venues) { venue.activeSeconds += 500; venue.allianceCalls += 3; }
  game.reducedMotion = true; game.impactLevel = 'off'; game.muted = true; game.customBindings = true;
  assert.deepEqual(performanceSummary(game).rank, before);
  const history = new PerformanceHistory(disk(), () => {});
  history.record(game, 1);
  const higherScore = completed('higher-score'); higherScore.score += 100; higherScore.performance.venues[0].score += 100;
  history.record(higherScore, 2);
  assert.equal(history.data.bests[0].id, 'higher-score');
});

test('hazards count actual solo damage once; invulnerability, pickup healing and rejected ally calls add no damage/calls', () => {
  const game = createGame(); game.wave = 4; syncStage(game);
  const hazard = game.stage.hazards[0]; hazard.phase = 'active'; hazard.left = 0.25;
  game.player.x = hazard.x; game.player.y = hazard.y; game.enemies.forEach(enemy => { enemy.cooldown = 100; enemy.speed = 0; });
  step(game, {}, 1 / 60); step(game, {}, 1 / 60);
  assert.equal(game.performance.venues[0].damageTaken, 12);
  game.pickups.push({ x: game.player.x, y: game.player.y, age: 0 });
  step(game, {}, 1 / 60);
  assert.equal(game.player.hp, game.player.maxHp); assert.equal(game.performance.venues[0].damageTaken, 12);
  game.assists[0] = false; assert.equal(summonAssist(game, 0), false);
  assert.equal(game.performance.venues[0].allianceCalls, 0);
});

test('active time follows only fixed-step gameplay, including exit walking; result/paused presentation cannot advance metrics', () => {
  const game = createGame(); game.enemies.forEach(enemy => { enemy.cooldown = 100; });
  for (let frame = 0; frame < 60; frame++) step(game, {}, 1 / 60);
  assert.ok(Math.abs(game.performance.venues[0].activeSeconds - 1) < 1e-9);
  const frozen = JSON.stringify(game.performance);
  performanceSummary(game); performanceSummary(game);
  assert.equal(JSON.stringify(game.performance), frozen);
  game.status = 'lost'; step(game, {}, 0.1);
  assert.equal(JSON.stringify(game.performance), frozen);
});

test('stage case score resolves once in both score and stats, without an extra streak or knockout', () => {
  const game = createGame(); game.wave = 4; syncStage(game);
  const prop = game.stage.props[0];
  for (let hit = 0; hit < 3; hit++) strikeStageProps(game, game.player, 40, entry => entry === prop, () => {});
  assert.equal(game.score, 50); assert.equal(game.performance.venues[0].score, 50);
  assert.equal(game.performance.venues[0].kills, 0); assert.equal(game.performance.venues[0].bestStreak, 0);
});

test('co-op retains existing shared score but does not collect, rank or persist solo statistics', () => {
  const game = createGame('denim', 'bandana');
  assert.equal(game.performance, null); awardScore(game, 100);
  step(game, {}, 1 / 60); assert.equal(performanceSummary(game), null);
  const storage = disk(), store = new PerformanceHistory(storage, () => {});
  assert.equal(store.record(game), false); assert.equal(storage.writes.length, 0);
});

test('version1 checkpoint migration retains saved gameplay and explicitly marks earlier metrics unavailable without writing storage', () => {
  const game = createGame(); const current = checkpointFromBoundary(game);
  const legacy = { ...current, version: 1 }; delete legacy.performance;
  legacy.arena = 1; legacy.area = 1; legacy.score = 9999; legacy.kills = 50; legacy.time = 456;
  legacy.leaderIntroKeys = ['0:7', '0:11']; legacy.stageBreakKeys = ['0:1:case-0']; legacy.completedComics = [0];
  const original = JSON.stringify(legacy), storage = disk({ [TOUR_CHECKPOINT_KEY]: original, settings: 'untouched' }), warnings = [];
  const store = new TourCheckpointStore(storage, message => warnings.push(message));
  assert.equal(store.canContinue, true); assert.equal(store.checkpoint.version, 2);
  assert.equal(storage.getItem(TOUR_CHECKPOINT_KEY), original); assert.equal(storage.writes.length, 0);
  const restored = restoreTourCheckpoint(store.checkpoint); restored.status = 'lost';
  const summary = performanceSummary(restored);
  assert.equal(restored.score, 9999); assert.equal(restored.player.hp, legacy.hp);
  assert.equal(summary.venues[0].score, null); assert.equal(summary.venues[1].damageTaken, null); assert.equal(summary.rank, null);
  assert.deepEqual(restored.stageBreakKeys, legacy.stageBreakKeys);
  assert.equal(warnings.length, 0);
  for (const mutation of [value => { value.arena = 1000000000; }, value => { value.extra = 1; },
    value => { value.version = 99; }, value => { value.area = 4; }]) {
    const invalid = structuredClone(legacy); mutation(invalid); assert.throws(() => migrateCheckpoint(invalid));
  }
  const history = new PerformanceHistory(storage, () => {});
  restored.status = 'won'; restored.performance = legacyPerformance(3, true); restored.performance.runId = 'legacy-tour';
  assert.equal(history.record(restored), false);
});

test('strict performance DTO rejects malformed rules, future venue rows, bad totals and duplicate states', () => {
  const cp = checkpointFromBoundary(createGame());
  for (const mutation of [
    value => { value.version = 99; }, value => { value.extra = 1; }, value => { value.runId = '<html>'; },
    value => { value.preset = 'hidden-assist'; }, value => { value.gameplayAssists = ['auto']; },
    value => { value.venues[0].score = -1; }, value => { value.venues[0].activeSeconds = Infinity; },
    value => { value.venues[0].damageTaken = NaN; }, value => { value.venues[0].bestStreak = 0.5; },
    value => { value.venues.push(structuredClone(value.venues[0])); }, value => { value.venues[0].score = null; },
  ]) {
    const value = createPerformance(); mutation(value); assert.throws(() => assertPerformance(value));
  }
  const future = createPerformance(1);
  assert.throws(() => assertPerformanceForCheckpoint(future, cp), /destination/);
  const wrongScore = createPerformance(); wrongScore.venues[0].score = 1;
  assert.throws(() => assertPerformanceForCheckpoint(wrongScore, cp), /totals/);
  const missingVenue = legacyPerformance(2);
  missingVenue.venues.splice(1, 1);
  assert.throws(() => assertPerformanceForCheckpoint(missingVenue, { ...cp, arena: 2 }), /skipped/);
});

test('checkpoint captures deep performance data and retry/leader metadata do not accumulate failed-attempt metrics', () => {
  const game = createGame(); game.performance.runId = 'retry-run'; game.enemies.forEach(enemy => { enemy.cooldown = 100; });
  const saved = checkpointFromBoundary(game), before = JSON.stringify(saved);
  awardScore(game, 999); game.performance.venues[0].damageTaken = 90; game.performance.venues[0].allianceCalls = 3;
  step(game, {}, 0.1);
  assert.equal(JSON.stringify(saved), before);
  const restored = restoreTourCheckpoint(saved);
  assert.equal(restored.score, 0); assert.equal(restored.performance.venues[0].score, 0);
  assert.equal(restored.performance.venues[0].damageTaken, 0); assert.equal(restored.performance.venues[0].allianceCalls, 0);
  assert.equal(restored.performance.runId, 'retry-run');
});

test('history stores10completed runs plus one explained best per hero, idempotently across final-comic reload/results', () => {
  const storage = disk({ preferences: 'keep' }), store = new PerformanceHistory(storage, () => {});
  for (let index = 0; index < 14; index++) assert.ok(store.record(completed(`tour-${index}`, HEROES[index % 4].id), index));
  assert.equal(store.data.recent.length, 10); assert.equal(store.data.recent[0].id, 'tour-4');
  assert.equal(store.data.bests.length, 4);
  const recent = completed('tour-13', 'plaid'); const writes = storage.writes.length;
  assert.ok(store.record(recent, 99)); assert.equal(storage.writes.length, writes);
  const reloaded = new PerformanceHistory(storage, () => {});
  assert.ok(reloaded.record(recent, 100)); assert.equal(storage.writes.length, writes);
  const best = reloaded.data.bests.find(entry => entry.heroId === 'denim');
  assert.equal(best.id, 'tour-0', 'Exact ties keep original best');
  const worse = completed('worse', 'denim', 500); worse.score += 999;
  worse.performance.venues[0].score += 999;
  reloaded.record(worse, 101);
  assert.equal(reloaded.data.bests.find(entry => entry.heroId === 'denim').id, best.id);
  assert.equal(storage.getItem('preferences'), 'keep');
  const reordered = JSON.parse(storage.getItem(PERFORMANCE_HISTORY_KEY));
  reordered.bests = reordered.bests.map(entry => Object.fromEntries(Object.entries(entry).reverse()));
  storage.setItem(PERFORMANCE_HISTORY_KEY, JSON.stringify(reordered));
  assert.equal(new PerformanceHistory(storage, () => {}).blocked, false, 'JSON property order is not schema content');
});

test('corrupt/unsupported history and storage failures are explicit, bounded and never erase previous records/settings', () => {
  for (const raw of ['{broken', '{"version":99,"recent":[],"bests":[]}', 'x'.repeat(65537),
    JSON.stringify({ version: 1, recent: [{ id: 'bad' }], bests: [] })]) {
    const storage = disk({ [PERFORMANCE_HISTORY_KEY]: raw, settings: 'keep' }), warnings = [];
    const store = new PerformanceHistory(storage, message => warnings.push(message));
    assert.ok(store.blocked); assert.equal(store.record(completed()), false);
    assert.equal(storage.getItem(PERFORMANCE_HISTORY_KEY), raw); assert.equal(storage.getItem('settings'), 'keep');
    assert.equal(storage.writes.length, 0); assert.equal(warnings.length, 1);
  }
  const storage = disk(), warnings = [], store = new PerformanceHistory(storage, message => warnings.push(message));
  store.record(completed('first'));
  const original = storage.getItem(PERFORMANCE_HISTORY_KEY), set = storage.setItem;
  storage.setItem = () => { throw Error('TestQuota'); };
  assert.equal(store.record(completed('next')), false);
  assert.equal(storage.getItem(PERFORMANCE_HISTORY_KEY), original); assert.ok(store.message.includes('TestQuota'));
  storage.setItem = set; assert.ok(store.record(completed('next'))); assert.equal(store.message, '');
  storage.setItem(PERFORMANCE_HISTORY_KEY, '{"other":"tab"}');
  assert.equal(store.record(completed('third')), false); assert.ok(store.message.includes('Another tab'));
  const unavailable = new PerformanceHistory(null, message => warnings.push(message));
  assert.equal(unavailable.record(completed('offline')), false);
  const partial = createGame(); partial.status = 'lost'; partial.performance.runId = 'failed';
  assert.equal(store.record(partial), false);
});

test('full legal-input tours aggregate every venue once and preserve all metric totals across checkpoint replay', () => {
  for (const hero of HEROES) {
    let game = createGame(hero.id); game.performance.runId = `legal-${hero.id}`;
    let completedComics = [], savedEntries = 0;
    for (let tick = 0; tick < 180000 && game.status === 'playing'; tick++) {
      const leader = pendingLeaderIntro(game);
      if (leader) completeLeaderIntro(game, leader.key);
      const p = game.player, target = [...game.enemies].sort((a, b) =>
        Math.hypot(a.x - p.x, (a.y - p.y) * 2) - Math.hypot(b.x - p.x, (b.y - p.y) * 2))[0];
      const input = { heavy: true, jump: tick % 70 === 0, special: p.hype === 100 };
      if (target) {
        const dx = target.x - p.x, dy = target.y - p.y;
        input.right = dx > 65; input.left = dx < -65; input.down = dy > 12; input.up = dy < -12;
        if (Math.abs(dx) <= 65 && Math.sign(dx) !== p.facing) { input.right = dx > 0; input.left = dx < 0; }
      } else input.right = true;
      const beforeArena = game.arena, beforeArea = Math.floor(game.wave / 4);
      step(game, input, 1 / 60); game.events = [];
      if (game.status === 'playing' && (game.arena !== beforeArena || Math.floor(game.wave / 4) !== beforeArea)) {
        if (game.arena !== beforeArena) completedComics.push(beforeArena);
        const snapshot = checkpointFromBoundary(game, completedComics);
        const restored = restoreTourCheckpoint(snapshot);
        assert.deepEqual(restored.performance, game.performance);
        assert.notEqual(restored.performance, game.performance);
        if (savedEntries++ % 2 === 0) game = restored;
      }
    }
    assert.equal(game.status, 'won', hero.name); assert.equal(game.kills, CAMPAIGN_ENEMIES);
    const summary = performanceSummary(game);
    assert.ok(summary.rank, hero.name); assert.equal(summary.venues.length, 4);
    assert.equal(summary.totals.kills, game.kills); assert.equal(summary.totals.score + summary.victoryBonus, game.score);
    assert.ok(Math.abs(summary.totals.activeSeconds - game.time) < 1e-5);
    const terminal = checkpointFromBoundary(game, [0, 1, 2], 3);
    const restored = restoreTourCheckpoint(terminal), score = restored.score;
    for (let i = 0; i < 10; i++) step(restored, {}, 0.1);
    assert.deepEqual(performanceSummary(restored), summary); assert.equal(restored.score, score);
    const store = new PerformanceHistory(disk(), () => {});
    assert.ok(store.record(game)); assert.ok(store.record(restored)); assert.equal(store.data.recent.length, 1);
  }
});

test('results expose formula, partial states and records without network telemetry or coercive speed targets', () => {
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  const ui = readFileSync(new URL('../src/performance-ui.js', import.meta.url), 'utf8');
  for (const id of ['performance-summary', 'performance-save-status', 'performance-screen', 'performance-history']) {
    assert.ok(html.includes(`id="${id}"`));
  }
  for (const text of ['HP lost', 'Active time', 'Best hit streak', 'Alliance calls', 'Unavailable', 'HOW THE RANK WORKS']) assert.ok(ui.includes(text));
  assert.ok(ui.includes('textContent')); assert.ok(!ui.includes('innerHTML'));
  const module = readFileSync(new URL('../src/performance.js', import.meta.url), 'utf8');
  assert.ok(!module.includes('fetch(')); assert.ok(!module.includes('sendBeacon'));
});
