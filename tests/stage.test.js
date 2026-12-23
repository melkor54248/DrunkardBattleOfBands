import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ARENA_WIDTH, BELT } from '../src/config.js';
import { createGame, step, attack } from '../src/simulation.js';
import { STAGE_RULES, syncStage, propBounds, resolveStageCollision, strikeStageProps, hazardContains } from '../src/stage.js';
import { effectCue } from '../src/sfx-data.js';

function room(hero = 'denim', partner = null, arena = 0) {
  const game = createGame(hero, partner);
  game.arena = arena; game.wave = 4;
  syncStage(game);
  game.enemies = [game.enemies[0]];
  Object.assign(game.enemies[0], { x: arena * ARENA_WIDTH + 1300, y: 410, hp: 10000, cooldown: 1000, speed: 0 });
  game.stage.hazards[0].left = 1000;
  for (const player of game.players) { player.x = arena * ARENA_WIDTH + 300; player.y = 515; }
  game.events = [];
  return game;
}

function contact(game, kind, player = game.player) {
  player.cooldown = 0;
  assert.equal(attack(game, kind, player), true);
  for (let i = 0; i < 120 && player.action && !player.action.resolved; i++) step(game, {}, 1 / 60);
}

function activeRoom(partner = null) {
  const game = room('denim', partner);
  const hazard = game.stage.hazards[0];
  hazard.phase = 'active'; hazard.left = STAGE_RULES.activeSeconds;
  for (const player of game.players) { player.x = hazard.x; player.y = hazard.y; }
  return game;
}

test('one authored interior subarea per venue has two safe fixed cases and one hazard, with stable IDs', () => {
  for (let arena = 0; arena < 4; arena++) {
    const game = room('denim', null, arena);
    assert.equal(game.stage.props.length, 2); assert.equal(game.stage.hazards.length, 1);
    const current = game.stage;
    game.wave = 5; syncStage(game);
    assert.equal(game.stage, current);
    for (const prop of game.stage.props) {
      const b = propBounds(prop);
      assert.ok(b.left > arena * ARENA_WIDTH + 200 && b.right < (arena + 1) * ARENA_WIDTH - 200);
      assert.ok(b.top > BELT.top + 10 && b.bottom < BELT.bottom);
    }
    const hazard = game.stage.hazards[0];
    assert.ok(hazard.y - STAGE_RULES.hazardHalfDepth > BELT.top + 50);
    assert.ok(hazard.y + STAGE_RULES.hazardHalfDepth < BELT.bottom - 50);
    game.wave = 8; syncStage(game);
    assert.deepEqual(game.stage.props, []); assert.deepEqual(game.stage.hazards, []);
  }
  const game = room(); game.stageBreakKeys = ['bad'];
  assert.throws(() => syncStage(game), /Invalid stage break ledger/);
});

test('solid footing resolves swept movement from all four sides without tunneling', () => {
  const game = room(), prop = game.stage.props[0], b = propBounds(prop);
  for (const [previousX, previousY, x, y, axis, expected] of [
    [b.left - 100, prop.y, b.right + 100, prop.y, 'x', b.left],
    [b.right + 100, prop.y, b.left - 100, prop.y, 'x', b.right],
    [prop.x, b.top - 100, prop.x, b.bottom + 100, 'y', b.top],
    [prop.x, b.bottom + 100, prop.x, b.top - 100, 'y', b.bottom],
  ]) {
    const actor = { x, y };
    resolveStageCollision(game, actor, previousX, previousY);
    assert.equal(actor[axis], expected);
  }
  const overlap = { x: prop.x, y: prop.y };
  resolveStageCollision(game, overlap, overlap.x, overlap.y);
  assert.ok(overlap.x <= b.left || overlap.x >= b.right || overlap.y <= b.top || overlap.y >= b.bottom);
  prop.hp = 0;
  const actor = { x: prop.x, y: prop.y };
  resolveStageCollision(game, actor, b.left - 10, prop.y);
  assert.deepEqual(actor, { x: prop.x, y: prop.y });
});

test('player knockback/dodge cannot cross a case, and movement can take the clear bypass', () => {
  const game = room(), prop = game.stage.props[0], b = propBounds(prop), player = game.player;
  player.x = b.left - 5; player.y = prop.y; player.vx = 2000;
  step(game, {}, 0.1);
  assert.equal(player.x, b.left);
  player.vx = 0;
  step(game, { dodge: true, right: true }, 1 / 60);
  step(game, {}, 0.1);
  assert.equal(player.x, b.left);
  player.dodge = 0; player.invulnerable = 100;
  for (let i = 0; i < 30; i++) step(game, { up: true }, 1 / 60);
  for (let i = 0; i < 35; i++) step(game, { right: true }, 1 / 60);
  assert.ok(player.x > b.right && player.y < b.top);
});

test('normal attack direction/depth and active contact own prop damage, not startup or repeated frames', () => {
  const game = room(), prop = game.stage.props[0], player = game.player;
  player.x = prop.x - 85; player.y = prop.y; player.facing = 1;
  assert.equal(attack(game, 'heavy'), true);
  step(game, {}, 0.05); assert.equal(prop.hp, 40);
  step(game, {}, 0.1); assert.equal(prop.hp, 6);
  for (let i = 0; i < 20; i++) step(game, {}, 1 / 60);
  assert.equal(prop.hp, 6);
  player.facing = -1; contact(game, 'heavy'); assert.equal(prop.hp, 6);
  player.facing = 1; player.y = prop.y + 90; contact(game, 'heavy'); assert.equal(prop.hp, 6);
  player.y = prop.y; contact(game, 'heavy');
  assert.equal(prop.hp, 0);
  assert.equal(game.score, 50); assert.equal(game.kills, 0); assert.equal(player.hype, 35);
  assert.equal(game.stageBreakKeys.length, 1);
  assert.equal(game.pickups.filter(pickup => pickup.propId === prop.id).length, 1);
  assert.equal(game.events.filter(event => event.type === 'stage-break').length, 1);
});

test('co-op tether correction never puts an actor inside a case or extends the tether', () => {
  const game = room('denim', 'bandana'), b = propBounds(game.stage.props[1]);
  game.players[0].x = b.right + 16; game.players[0].y = 580;
  game.players[1].x = 250; game.players[1].y = 580;
  step(game, [{}, {}], 1 / 60);
  assert.ok(Math.abs(game.players[0].x - game.players[1].x) <= 800);
  for (const player of game.players) {
    assert.ok(player.x <= b.left || player.x >= b.right || player.y <= b.top || player.y >= b.bottom);
  }
});

test('ordinary enemies route around solid cases and cannot attack or destroy them', () => {
  const game = room(), enemy = game.enemies[0], prop = game.stage.props[0];
  enemy.x = 700; enemy.y = 450; enemy.speed = 94; enemy.cooldown = 100;
  game.player.x = 400; game.player.y = 450; game.player.invulnerable = 100;
  for (let frame = 0; frame < 600; frame++) step(game, {}, 1 / 60);
  assert.ok(enemy.x < propBounds(prop).left);
  assert.equal(prop.hp, 40);
  assert.equal(game.score, 0);
});

test('all four real signatures reach cases using their existing contact geometry, without self-Hype', () => {
  for (const id of ['denim', 'plaid', 'beard', 'bandana']) {
    const game = room(id), prop = game.stage.props[0], player = game.player;
    player.x = prop.x - 85; player.y = prop.y; player.facing = 1; player.hype = 100;
    contact(game, 'special');
    assert.ok(prop.hp < STAGE_RULES.propHp); assert.equal(player.hype, 0);
    assert.ok(game.stageBreakKeys.length <= 1);
    assert.ok(game.pickups.filter(pickup => pickup.propId === prop.id).length <= 1);
  }
});

test('simultaneous co-op impacts destroy/score/drop once; destroyed props clean up collision immediately', () => {
  const game = room('denim', 'bandana'), prop = game.stage.props[0];
  for (const player of game.players) {
    player.x = prop.x - 85; player.y = prop.y; player.facing = 1;
    assert.equal(attack(game, 'heavy', player), true);
  }
  step(game, [{}, {}], 0.1); step(game, [{}, {}], 0.1);
  assert.equal(prop.hp, 0); assert.equal(game.score, 50);
  assert.equal(game.stageBreakKeys.length, 1); assert.equal(game.pickups.length, 1);
  assert.equal(game.events.filter(event => event.type === 'stage-break').length, 1);
  const clone = structuredClone(game); clone.player = clone.players[0];
  clone.stage = null; clone.pickups = []; syncStage(clone);
  assert.equal(clone.stage.props[0].hp, 0); assert.equal(clone.pickups.length, 0);
  assert.equal(clone.score, 50);
  strikeStageProps(clone, clone.player, 100, () => true, () => {});
  assert.equal(clone.stageBreakKeys.filter(id => id === prop.id).length, 1);
});

test('break ledger prevents door/reconstruction farming, while a genuinely new run resets it', () => {
  const game = room(), prop = game.stage.props[0];
  strikeStageProps(game, game.player, 40, entry => entry === prop, (g, type, data) => g.events.push({ type, ...data }));
  game.wave = 8; syncStage(game); game.pickups = [];
  game.wave = 4; syncStage(game);
  assert.equal(game.stage.props[0].hp, 0); assert.equal(game.score, 50); assert.equal(game.pickups.length, 0);
  const replay = room();
  assert.equal(replay.stage.props[0].hp, 40); assert.deepEqual(replay.stageBreakKeys, []);
});

test('case gift uses the existing health pickup exactly once and is not hidden in the solid footprint', () => {
  const game = room(), prop = game.stage.props[0];
  strikeStageProps(game, game.player, 40, entry => entry === prop, () => {});
  const pickup = game.pickups[0];
  assert.ok(pickup.y > propBounds(prop).bottom);
  game.player.hp -= 40; game.player.x = pickup.x; game.player.y = pickup.y;
  step(game, {}, 1 / 60);
  assert.equal(game.player.hp, game.player.maxHp - 12); assert.equal(game.pickups.length, 0);
  step(game, {}, 1 / 60); assert.equal(game.player.hp, game.player.maxHp - 12);
});

test('hazard warning grants at least the full 1.2 seconds even with coarse frame overshoot', () => {
  const game = activeRoom(), hazard = game.stage.hazards[0];
  hazard.phase = 'cooldown'; hazard.left = 0.01;
  step(game, {}, 0.1);
  assert.equal(hazard.phase, 'warning'); assert.equal(hazard.left, 1.2);
  const warnedAt = game.time;
  for (let i = 0; i < 11; i++) step(game, {}, 0.1);
  assert.equal(game.player.hp, game.player.maxHp);
  step(game, {}, 0.1);
  assert.ok(game.time - warnedAt >= 1.2 - 1e-9);
  assert.equal(game.player.hp, game.player.maxHp - 12);
  assert.equal(game.events.filter(event => event.type === 'stage-warn').length, 1);
});

test('actual hazard damage matches its marked rectangle including boundary; no damage just outside', () => {
  for (const [dx, dy, hits] of [[110, 40, true], [110.01, 0, false], [0, 40.01, false]]) {
    const game = activeRoom(), hazard = game.stage.hazards[0];
    game.player.x += dx; game.player.y += dy;
    assert.equal(hazardContains(hazard, game.player), hits);
    step(game, {}, 1 / 60);
    assert.equal(game.player.hp, game.player.maxHp - (hits ? 12 : 0));
  }
});

test('hazards respect jump, dodge, shields and once-per-active-phase player hits', () => {
  for (const protection of ['jump', 'shield', 'dodge']) {
    const game = activeRoom();
    if (protection === 'jump') game.player.jump = 0.4;
    if (protection === 'shield') game.player.invulnerable = 5;
    step(game, protection === 'dodge' ? { dodge: true } : {}, 1 / 60);
    assert.equal(game.player.hp, game.player.maxHp);
  }
  const game = activeRoom();
  for (let i = 0; i < 10; i++) {
    game.player.invulnerable = 0;
    step(game, {}, 1 / 60);
  }
  assert.equal(game.player.hp, game.player.maxHp - 12);
  assert.equal(game.stage.hazards[0].hitSlots.length, 1);
});

test('player-only hazards do not attack enemies/guests/fans or score; co-op resolves each living player', () => {
  const game = activeRoom('bandana'), hazard = game.stage.hazards[0], enemy = game.enemies[0];
  enemy.x = hazard.x; enemy.y = hazard.y;
  const hp = enemy.hp;
  step(game, [{}, {}], 1 / 60);
  assert.deepEqual(game.players.map(player => player.maxHp - player.hp), [12, 12]);
  assert.equal(enemy.hp, hp); assert.equal(game.score, 0); assert.equal(game.kills, 0);
  assert.equal(game.defeated.length, 0);
});

test('simultaneous enemy and hazard contacts share existing invulnerability, never double damage', () => {
  const game = activeRoom(), enemy = game.enemies[0];
  Object.assign(enemy, { x: game.player.x - 50, y: game.player.y, attackX: game.player.x - 50,
    attackY: game.player.y, attackFacing: 1, windupLeft: 0.001, pattern: 'jab' });
  step(game, {}, 1 / 60);
  assert.equal(game.player.hp, game.player.maxHp - enemy.damage);
  assert.equal(game.events.filter(event => event.type === 'hurt').length, 1);
});

test('hazard defeat/downing uses normal lifecycle; losing and zero delta do not keep advancing stage state', () => {
  const solo = activeRoom(); solo.player.hp = 6;
  step(solo, {}, 1 / 60); assert.equal(solo.status, 'lost');
  const frozen = structuredClone(solo.stage);
  step(solo, {}, 0.1); assert.deepEqual(solo.stage, frozen);
  const coop = activeRoom('bandana'); coop.players[1].hp = 6;
  step(coop, [{}, {}], 1 / 60); assert.equal(coop.status, 'playing'); assert.equal(coop.players[1].downed, true);
  const zero = activeRoom();
  step(zero, {}, 0); assert.equal(zero.player.hp, zero.player.maxHp);
});

test('remaining props never gate room clear/exit; hazards disable while leaving a cleared room', () => {
  const game = activeRoom();
  game.wave = 7; game.enemies = []; game.cleared = false;
  step(game, {}, 1 / 60);
  assert.equal(game.cleared, true); assert.equal(game.player.hp, game.player.maxHp);
  assert.equal(game.stage.props.filter(prop => prop.hp > 0).length, 2);
  game.player.x = ARENA_WIDTH - 90; game.player.y = 510;
  step(game, {}, 1 / 60);
  assert.equal(game.wave, 8); assert.deepEqual(game.stage.props, []); assert.deepEqual(game.stage.hazards, []);
});

test('stage events reuse existing Foley, and source/offline wiring contains static critical warnings', () => {
  assert.equal(effectCue('stage-hit'), 'light'); assert.equal(effectCue('stage-hit', { heavy: true }), 'heavy');
  assert.equal(effectCue('stage-break'), 'guard-break'); assert.equal(effectCue('stage-warn'), 'boss-warn');
  assert.equal(effectCue('stage-active'), 'heavy');
  const renderer = readFileSync(new URL('../src/renderer.js', import.meta.url), 'utf8');
  const main = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');
  const build = readFileSync(new URL('../tools/build.js', import.meta.url), 'utf8');
  assert.ok(renderer.includes('STAGE_RULES.hazardHalfWidth'));
  assert.ok(renderer.includes('STAGE_RULES.hazardHalfDepth'));
  assert.ok(renderer.includes('LIVE / LEAVE ZONE')); assert.ok(renderer.includes('BREAK CASE'));
  assert.ok(main.includes("'stage-warn', 'stage-break'"));
  assert.match(build, /'config', 'performance', 'performance-ui', 'stage'/);
});
