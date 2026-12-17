import test from 'node:test';
import assert from 'node:assert/strict';
import { ARENAS, ARENA_WIDTH, ENEMIES, WAVES_PER_AREA, CAMPAIGN_ENEMIES, areaIndex, areaRoles } from '../src/config.js';
import { createGame, step, attack } from '../src/simulation.js';
import { encoreForProgress } from '../src/encores.js';

function fighter(kind, genre = 'DISCO') {
  const game = createGame('beard');
  const enemy = game.enemies[0];
  Object.assign(enemy, ENEMIES[kind], { kind, genre, hp: ENEMIES[kind].hp, maxHp: ENEMIES[kind].hp,
    x: game.player.x + 65, y: game.player.y, speed: 0, cooldown: 0, facing: -1 });
  game.enemies = [enemy];
  game.player.invulnerable = 100;
  return { game, enemy };
}
function until(game, predicate, limit = 500) {
  for (let i = 0; i < limit && !predicate(); i++) step(game, {}, 1 / 120);
  assert.ok(predicate(), 'Expected combat transition within bounded simulation time.');
}

test('four venues each contain three named subareas, 12 mixed encounters, two new regulars, a middle captain and a final headliner', () => {
  assert.equal(ARENAS.length, 4);
  assert.equal(CAMPAIGN_ENEMIES, 176);
  const names = new Set();
  for (const arena of ARENAS) {
    assert.equal(arena.areas.length, 3);
    assert.equal(arena.waves.length, 12);
    for (const area of arena.areas) {
      assert.ok(area.name && area.detail && area.mood);
      assert.ok(!names.has(area.name)); names.add(area.name);
    }
    assert.equal(arena.waves.flat().filter((kind) => kind === 'miniboss').length, 1);
    assert.equal(arena.waves.flat().filter((kind) => kind === 'boss').length, 1);
    assert.ok(arena.waves[7].includes('miniboss'));
    assert.ok(arena.waves.at(-1).includes('boss'));
    assert.ok(arena.waves.flat().includes('guard'));
    assert.ok(arena.waves.flat().includes('flanker'));
    for (const wave of arena.waves) {
      assert.ok(wave.length >= 3 && wave.length <= 4);
      assert.ok(new Set(wave).size >= 2);
      for (const role of wave) assert.ok(ENEMIES[role]);
    }
    for (let area = 0; area < 3; area++) assert.deepEqual(new Set(areaRoles(arena.genre, area)),
      new Set(arena.waves.slice(area * WAVES_PER_AREA, (area + 1) * WAVES_PER_AREA).flat()));
  }
  assert.throws(() => areaRoles('UNKNOWN', 0), RangeError);
  assert.throws(() => areaRoles('DISCO', 3), RangeError);
});

test('interior doors preserve venue identity/comic routing, heal once, restore one alliance and reset temporary motion', () => {
  const game = createGame();
  for (let area = 0; area < 2; area++) {
    game.wave = (area + 1) * WAVES_PER_AREA - 1;
    game.enemies = [];
    game.cleared = false;
    step(game, {}, 1 / 60);
    assert.ok(game.cleared);
    assert.equal(game.status, 'playing');
    game.player.hp = 60;
    game.assists.fill(false);
    Object.assign(game.player, { x: ARENA_WIDTH - 100, vx: 90, action: { move: 'heavy', elapsed: 0, duration: 0.58, activeAt: 0.14, resolved: false, facing: 1, damage: 42 } });
    step(game, { right: true }, 1 / 60);
    assert.equal(game.arena, 0);
    assert.equal(areaIndex(game), area + 1);
    assert.equal(game.player.hp, 78);
    assert.equal(game.assists.filter(Boolean).length, 1);
    assert.equal(game.player.action, null);
    assert.equal(game.player.vx, 0);
    assert.equal(game.guest, null);
    assert.equal(encoreForProgress(0, game), null);
    step(game, {}, 1 / 60);
    assert.equal(game.player.hp, 78);
  }
});

test('guard blocks frontal jabs, telegraphs a counter and heavy attacks break its guard without changing score on a block', () => {
  const { game, enemy } = fighter('guard');
  enemy.cooldown = 2;
  const hp = enemy.hp;
  attack(game, 'light');
  until(game, () => game.player.action.resolved);
  assert.equal(enemy.hp, hp);
  assert.equal(game.score, 0);
  assert.ok(game.events.some((event) => event.type === 'block'));
  assert.ok(enemy.windupLeft > 0);
  game.player.action = null; game.player.cooldown = 0;
  attack(game, 'heavy');
  until(game, () => game.player.action.resolved);
  assert.ok(enemy.hp < hp);
  assert.ok(enemy.guardBroken > 2);
  assert.equal(enemy.windupLeft, 0);
});

test('unprotected rear attacks and specials bypass a guard and synth duelists visibly retreat between attacks', () => {
  const rear = fighter('guard');
  rear.enemy.facing = 1;
  attack(rear.game, 'light');
  step(rear.game, {}, 0.05);
  assert.ok(rear.enemy.hp < ENEMIES.guard.hp);
  const special = fighter('guard');
  special.game.player.hype = 100;
  attack(special.game, 'special');
  const contact = special.game.player.action.activeAt;
  for (let elapsed = 0; elapsed < contact + 0.02; elapsed += 1 / 60) step(special.game, {}, 1 / 60);
  assert.ok(special.enemy.hp < ENEMIES.guard.hp);
  const synth = fighter('guard', 'SYNTH-POP');
  synth.enemy.speed = 87; synth.enemy.cooldown = 1.2;
  synth.enemy.x = synth.game.player.x + 100;
  const x = synth.enemy.x;
  step(synth.game, {}, 0.1);
  assert.ok(synth.enemy.x > x);
});

test('flankers approach along the depth axis and synth/EDM lunges stay snapshot-telegraphed with escape lanes', () => {
  const flank = fighter('flanker');
  flank.enemy.speed = 135; flank.enemy.x += 300;
  const y = flank.enemy.y;
  step(flank.game, {}, 0.1);
  assert.notEqual(flank.enemy.y, y);
  const dash = fighter('flanker', 'EDM');
  dash.enemy.x = dash.game.player.x + 210;
  step(dash.game, {}, 1 / 120);
  assert.equal(dash.enemy.pattern, 'charge');
  const targetY = dash.enemy.targetY;
  dash.game.player.y = Math.min(625, targetY + 100);
  until(dash.game, () => dash.enemy.dashLeft > 0);
  assert.equal(dash.enemy.targetY, targetY, 'The charge cannot retarget after its windup.');
  const x = dash.enemy.x;
  step(dash.game, {}, 0.1);
  assert.ok(dash.enemy.x < x);
  dash.game.player.cooldown = 0; dash.game.player.hype = 100;
  attack(dash.game, 'special'); step(dash.game, {}, 0.1);
  if (dash.enemy.hp <= 0 || dash.enemy.stun > 0) assert.equal(dash.enemy.dashLeft, 0);
});

test('every mini-boss and boss exposes three health phases and multiple distinct snapshot patterns', () => {
  for (const arena of ARENAS) for (const kind of ['miniboss', 'boss']) {
    const patterns = new Set();
    const { game, enemy } = fighter(kind, arena.genre);
    for (const [phase, ratio] of [[1, 1], [2, 0.6], [3, 0.25]]) {
      for (let attackCount = 0; attackCount < phase; attackCount++) {
        Object.assign(enemy, { hp: enemy.maxHp * ratio, attackCount, x: game.player.x + 65, y: game.player.y,
          cooldown: 0, windupLeft: 0, recovery: 0, stun: 0, dashLeft: 0 });
        step(game, {}, 1 / 120);
        assert.equal(enemy.phase, phase);
        assert.ok(enemy.windupLeft >= 0.9, 'Phases do not hide attacks behind unreadably short windups.');
        patterns.add(enemy.pattern);
        const origin = [enemy.attackX, enemy.attackY, enemy.attackFacing];
        game.player.y += 15;
        step(game, {}, 1 / 120);
        assert.deepEqual([enemy.attackX, enemy.attackY, enemy.attackFacing], origin);
      }
    }
    assert.equal(patterns.size, 3, `${arena.genre}/${kind} must use all three authored attacks.`);
  }
});
