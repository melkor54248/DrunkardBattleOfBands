import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ARENA_WIDTH, ARENAS, HEROES, ENEMIES, BELT, ASSISTS, CAMPAIGN_ENEMIES } from '../src/config.js';
import { createGame, step, attack as beginAttack, summonAssist } from '../src/simulation.js';
import { KEY_ACTIONS } from '../src/input.js';
import { DEFAULT_SAVE, SAVE_KEY, loadSave, writeSave, validSave } from '../src/save.js';

function isolated(hero = 'denim') {
  const game = createGame(hero);
  const enemy = game.enemies[0];
  game.enemies = [enemy];
  enemy.x = game.player.x + 70;
  enemy.y = game.player.y;
  enemy.hp = enemy.maxHp = 1000;
  enemy.cooldown = 100;
  enemy.speed = 0;
  return game;
}

function advanceContact(game) {
  for (let frame = 0; frame < 120 && game.player.action && !game.player.action.resolved; frame++) {
    step(game, {}, 1 / 60);
  }
}

function attack(game, kind) {
  const started = beginAttack(game, kind);
  if (started) advanceContact(game);
  return started;
}

function finishGuest(game) {
  for (let frame = 0; frame < 1800 && game.guest; frame++) step(game, {}, 1 / 60);
  assert.equal(game.guest, null);
}

test('four photo-inspired heroes are selectable with distinct tuning', () => {
  assert.equal(HEROES.length, 4);
  assert.deepEqual(HEROES.map((hero) => hero.name), ['ORESTIS', 'SAKIS', 'SAVVAS', 'JOHN']);
  assert.equal(new Set(HEROES.map((hero) => hero.id)).size, 4);
  for (const hero of HEROES) {
    const game = createGame(hero.id);
    assert.equal(game.player.hp, hero.maxHp);
    assert.equal(game.player.instrument, hero.instrument);
    assert.equal(game.arena, 0);
    assert.equal(game.status, 'playing');
  }
  assert.throws(() => createGame('missing'), /Unknown hero/);
});

test('direction and belt lane determine hits', () => {
  const game = isolated(), enemy = game.enemies[0];
  enemy.y += 80;
  attack(game, 'light');
  assert.equal(enemy.hp, 1000);
  game.player.cooldown = 0;
  enemy.y = game.player.y;
  enemy.x = game.player.x - 70;
  attack(game, 'light');
  assert.equal(enemy.hp, 1000);
  game.player.cooldown = 0;
  game.player.comboTime = 0;
  game.player.facing = -1;
  attack(game, 'light');
  assert.equal(enemy.hp, 984);
});

test('three-hit combo has stronger finisher and knockback', () => {
  const game = isolated(), enemy = game.enemies[0];
  for (let i = 0; i < 3; i++) {
    game.player.cooldown = 0;
    attack(game, 'light');
  }
  assert.equal(game.player.combo, 3);
  assert.equal(enemy.hp, 1000 - 16 - 16 - 28);
  assert.ok(enemy.vx > 350 && enemy.vx <= 430);
  assert.equal(game.streak, 3);
});

test('heavy hits multiple targets, but never repeatedly during cooldown', () => {
  const game = isolated();
  game.enemies.push({ ...game.enemies[0], id: 100, x: game.player.x + 110 });
  assert.equal(attack(game, 'heavy'), true);
  assert.deepEqual(game.enemies.map((enemy) => enemy.hp), [966, 966]);
  assert.equal(attack(game, 'heavy'), false);
  assert.equal(game.player.hype, 57);
});

test('Savvas signature requires full Hype and hits behind without recharging its own Hype', () => {
  const game = isolated('beard');
  game.enemies[0].x = game.player.x - 170;
  assert.equal(attack(game, 'special'), false);
  game.player.hype = 100;
  assert.equal(attack(game, 'special'), true);
  assert.equal(game.enemies[0].hp, 961);
  assert.ok(game.enemies[0].vx < -550 && game.enemies[0].vx >= -650);
  assert.equal(game.player.hype, 0);
  assert.ok(game.player.invulnerable > 0);
});

test('diagonal movement is normalized; arena and belt bounds hold', () => {
  const a = createGame(), b = createGame();
  a.enemies.forEach((enemy) => { enemy.cooldown = 100; });
  b.enemies.forEach((enemy) => { enemy.cooldown = 100; });
  const ax = a.player.x, bx = b.player.x;
  step(a, { right: true }, 0.1);
  step(b, { right: true, up: true }, 0.1);
  assert.ok(Math.abs((a.player.x - ax) / Math.SQRT2 - (b.player.x - bx)) < 0.0001);
  a.player.x = -1000; a.player.y = -1000;
  step(a, {}, 1 / 60);
  assert.equal(a.player.x, 65);
  assert.equal(a.player.y, BELT.top + 10);
  assert.throws(() => step(a, {}, 1), RangeError);
});

test('dodge is invulnerable with a cooldown and bounded distance', () => {
  const game = isolated();
  step(game, { dodge: true, right: true }, 1 / 60);
  assert.ok(game.player.invulnerable > 0);
  assert.ok(game.player.dodgeCooldown > 0.9);
  const start = game.player.x;
  for (let i = 0; i < 16; i++) step(game, { dodge: true }, 1 / 60);
  assert.ok(game.player.x - start < 190);
  assert.equal(game.player.dodge, 0);
  assert.ok(game.player.dodgeCooldown > 0.5);
});

test('enemy telegraph snapshots position and allows dodging out of its lane', () => {
  const game = isolated(), enemy = game.enemies[0];
  enemy.cooldown = 0;
  step(game, {}, 1 / 60);
  assert.ok(enemy.windupLeft > 0);
  assert.equal(game.player.hp, game.player.maxHp);
  const targetY = enemy.attackY;
  game.player.y = targetY - 100;
  for (let i = 0; i < 44; i++) step(game, {}, 1 / 60);
  assert.equal(game.player.hp, game.player.maxHp);
});

test('enemy impact damages, then invulnerability prevents overlapping damage', () => {
  const game = isolated(), enemy = game.enemies[0];
  enemy.cooldown = 0;
  step(game, {}, 1 / 60);
  enemy.windupLeft = 0.001;
  step(game, {}, 1 / 60);
  assert.equal(game.player.hp, game.player.maxHp - enemy.damage);
  const hp = game.player.hp;
  enemy.windupLeft = 0.001;
  step(game, {}, 1 / 60);
  assert.equal(game.player.hp, hp);
});

test('jump adds damage and evades attacks during its airborne middle', () => {
  const game = isolated(), enemy = game.enemies[0];
  step(game, { jump: true, light: true }, 1 / 60);
  advanceContact(game);
  assert.equal(enemy.hp, 976);
  game.player.jump = 0.4;
  enemy.windupLeft = 0.001;
  enemy.attackX = game.player.x - 40;
  enemy.attackY = game.player.y;
  enemy.attackFacing = 1;
  step(game, {}, 1 / 60);
  assert.equal(game.player.hp, game.player.maxHp);
});

test('holding jump does not create permanent automatic jumping', () => {
  const game = isolated();
  for (let i = 0; i < 50; i++) step(game, { jump: true }, 1 / 60);
  assert.equal(game.player.jump, 0);
  step(game, {}, 1 / 60);
  step(game, { jump: true }, 1 / 60);
  assert.equal(game.player.jump, 0.7);
});

test('boss radial slam hits behind, but can be interrupted', () => {
  const game = isolated(), enemy = game.enemies[0];
  Object.assign(enemy, ENEMIES.boss, { kind: 'boss', hp: 310, maxHp: 310, cooldown: 0 });
  step(game, {}, 1 / 60);
  enemy.windupLeft = 0.001;
  game.player.x = enemy.attackX + 80;
  step(game, {}, 1 / 60);
  assert.equal(game.player.hp, game.player.maxHp - ENEMIES.boss.damage);
  step(game, {}, 0.1);
  step(game, {}, 0.1);
  step(game, {}, 1 / 60);
  enemy.x = game.player.x + 70;
  enemy.y = game.player.y;
  enemy.windupLeft = 1;
  attack(game, 'heavy');
  assert.equal(enemy.windupLeft, 0);
});

test('score streak multiplier, expiration, and dead-target scoring are bounded', () => {
  const game = isolated();
  game.streak = 11;
  game.streakTime = 2.5;
  attack(game, 'light');
  assert.equal(game.score, 48);
  game.streakTime = 0.001;
  step(game, {}, 1 / 60);
  assert.equal(game.streak, 0);
  game.enemies[0].hp = 0;
  game.player.cooldown = 0;
  const score = game.score;
  attack(game, 'heavy');
  assert.equal(game.score, score);
});

test('water pickup heals only to max, and healthy players can leave it for later', () => {
  const game = isolated(), p = game.player;
  game.pickups.push({ x: p.x, y: p.y, age: 0 });
  step(game, {}, 1 / 60);
  assert.equal(game.pickups.length, 1);
  p.hp -= 10;
  step(game, {}, 1 / 60);
  assert.equal(p.hp, p.maxHp);
  assert.equal(game.pickups.length, 0);
});

test('all waves and gates progress into a genuine final victory', () => {
  const game = createGame();
  let total = 0;
  for (let arena = 0; arena < ARENAS.length; arena++) {
    for (let wave = 0; wave < ARENAS[arena].waves.length; wave++) {
      assert.equal(game.arena, arena);
      assert.equal(game.wave, wave);
      const enemies = [...game.enemies];
      total += enemies.length;
      for (const enemy of enemies) {
        while (enemy.hp > 0) {
          game.player.x = enemy.x - 65;
          game.player.y = enemy.y;
          game.player.facing = 1;
          game.player.cooldown = 0;
          attack(game, 'heavy');
        }
      }
      step(game, {}, 1 / 60);
      if (game.cleared && wave + 1 < ARENAS[arena].waves.length) {
        game.player.x = (arena + 1) * ARENA_WIDTH - 100;
        step(game, { right: true }, 1 / 60);
      }
    }
    if (arena < ARENAS.length - 1) {
      assert.equal(game.cleared, true);
      game.player.hp = 80;
      game.player.x = (arena + 1) * ARENA_WIDTH - 100;
      step(game, { right: true }, 1 / 60);
      assert.equal(game.player.hp, 110);
    }
  }
  assert.equal(game.status, 'won');
  assert.equal(game.kills, total);
  assert.equal(total, CAMPAIGN_ENEMIES);
  assert.ok(game.score > 4000);
});

test('zero health loses exactly once and terminal state freezes simulation', () => {
  const game = isolated(), enemy = game.enemies[0];
  game.player.hp = 1;
  enemy.cooldown = 0;
  step(game, {}, 1 / 60);
  enemy.windupLeft = 0.001;
  step(game, {}, 1 / 60);
  assert.equal(game.status, 'lost');
  const x = game.player.x, time = game.time;
  step(game, { right: true, light: true }, 1 / 60);
  assert.equal(game.player.x, x);
  assert.equal(game.time, time);
  assert.equal(game.events.filter((event) => event.type === 'lost').length, 1);
});

for (const hero of HEROES) {
  test(`${hero.name} can finish the campaign using only legal actions`, () => {
    const game = createGame(hero.id);
    for (let tick = 0; tick < 21600 && game.status === 'playing'; tick++) {
      const p = game.player;
      const target = [...game.enemies].sort((a, b) =>
        Math.hypot(a.x - p.x, (a.y - p.y) * 2) - Math.hypot(b.x - p.x, (b.y - p.y) * 2))[0];
      const actions = { heavy: true, jump: tick % 70 === 0, special: p.hype === 100 };
      if (target) {
        const dx = target.x - p.x, dy = target.y - p.y;
        actions.right = dx > 65;
        actions.left = dx < -65;
        actions.down = dy > 12;
        actions.up = dy < -12;
        if (Math.abs(dx) <= 65 && Math.sign(dx) !== p.facing) {
          actions.right = dx > 0;
          actions.left = dx < 0;
        }
      } else actions.right = true;
      step(game, actions, 1 / 60);
      game.events.length = 0;
    }
    assert.equal(game.status, 'won');
    assert.equal(game.kills, CAMPAIGN_ENEMIES);
    assert.ok(game.player.hp > 0);
    assert.ok(game.score > 4000);
  });
}

test('save round trip, validation, corrupt data, and storage failure are explicit', () => {
  const map = new Map(), warnings = [];
  const storage = { getItem: (key) => map.get(key) ?? null, setItem: (key, value) => map.set(key, value) };
  assert.deepEqual(loadSave(storage, (message) => warnings.push(message)), DEFAULT_SAVE);
  const saved = { ...DEFAULT_SAVE, best: 1234, music: 0.2, muted: true };
  assert.equal(writeSave(storage, saved, (message) => warnings.push(message)), true);
  assert.deepEqual(loadSave(storage, (message) => warnings.push(message)), saved);
  assert.equal(validSave({ ...saved, master: Infinity }), false);
  assert.equal(validSave({ ...saved, best: -1 }), false);
  assert.equal(validSave({ ...saved, version: 2 }), false);
  assert.equal(validSave({ ...saved, muted: 'yes' }), false);
  map.set(SAVE_KEY, '{bad');
  assert.deepEqual(loadSave(storage, (message) => warnings.push(message)), DEFAULT_SAVE);
  assert.equal(map.get(SAVE_KEY), '{bad');
  assert.equal(warnings.length, 1);
  assert.equal(writeSave({ setItem() { throw new Error('quota'); } }, saved, (message) => warnings.push(message)), false);
  assert.equal(warnings.length, 2);
  assert.throws(() => writeSave(storage, { ...saved, best: NaN }, () => {}), TypeError);
});

test('keyboard schemes map to the same named actions', () => {
  assert.equal(KEY_ACTIONS.KeyW, KEY_ACTIONS.ArrowUp);
  assert.equal(KEY_ACTIONS.KeyA, KEY_ACTIONS.ArrowLeft);
  assert.equal(KEY_ACTIONS.KeyJ, 'light');
  assert.equal(KEY_ACTIONS.KeyK, 'heavy');
  assert.equal(KEY_ACTIONS.KeyL, 'dodge');
  assert.equal(KEY_ACTIONS.Space, 'jump');
  assert.equal(KEY_ACTIONS.KeyE, 'special');
  for (let i = 1; i <= 5; i++) assert.equal(KEY_ACTIONS[`Digit${i}`], `assist${i}`);
});

test('all four genre factions have explicit visual identities and spawn with their genre', () => {
  assert.deepEqual(ARENAS.map((arena) => arena.genre), ['DISCO', 'SYNTH-POP', 'EDM', 'GREEK POP']);
  const game = createGame();
  for (const enemy of game.enemies) assert.equal(enemy.genre, 'DISCO');
  assert.equal(ASSISTS.length, 5);
});

test('Crystal Tears assist is a long directional lane attack with one charge', () => {
  const game = isolated(), enemy = game.enemies[0];
  enemy.x = game.player.x + 450;
  assert.equal(summonAssist(game, 0), true);
  assert.equal(enemy.hp, 1000, 'Summoning must not deal invisible immediate damage.');
  finishGuest(game);
  assert.equal(enemy.hp, 905);
  assert.equal(game.assists[0], false);
  game.assistCooldown = 0;
  assert.equal(summonAssist(game, 0), false);
  const rear = isolated();
  rear.enemies[0].x = rear.player.x - 100;
  summonAssist(rear, 0);
  assert.equal(rear.enemies[0].hp, 1000);
});

test('Iron Bastion shield prevents an impact and decays with simulation time', () => {
  const game = isolated(), enemy = game.enemies[0];
  summonAssist(game, 1);
  assert.equal(game.player.invulnerable, 5);
  enemy.windupLeft = 0.001;
  enemy.attackX = game.player.x + 50;
  enemy.attackY = game.player.y;
  enemy.attackFacing = -1;
  step(game, {}, 0.1);
  assert.equal(game.player.hp, game.player.maxHp);
  assert.ok(Math.abs(game.player.invulnerable - 4.9) < 0.001);
});

test('Steel Revenants damages and interrupts nearby enemies with a long stun', () => {
  const game = isolated(), enemy = game.enemies[0];
  enemy.windupLeft = 0.7;
  summonAssist(game, 2);
  for (let frame = 0; frame < 180 && enemy.hp === 1000; frame++) step(game, {}, 1 / 120);
  assert.equal(enemy.hp, 980);
  assert.equal(enemy.windupLeft, 0);
  assert.ok(enemy.stun > 2.98 && enemy.stun <= 3);
});

test('Redline Riot boosts movement and attack recovery, then expires', () => {
  const game = isolated(), control = isolated();
  summonAssist(game, 3);
  const start = game.player.x;
  step(game, { right: true }, 0.1);
  step(control, { right: true }, 0.1);
  assert.ok(Math.abs((game.player.x - start) / (control.player.x - start) - 1.55) < 0.001);
  beginAttack(game, 'heavy');
  assert.equal(game.player.cooldown, 0.58 * 0.6);
  game.enemies[0].cooldown = 100;
  for (let i = 0; i < 62; i++) step(game, {}, 0.1);
  assert.equal(game.player.overdrive, 0);
});

test('Ashen Requiem hits every living opponent regardless of distance or facing', () => {
  const game = isolated();
  game.enemies.push({ ...game.enemies[0], id: 100, x: 1400, y: 400 });
  summonAssist(game, 4);
  finishGuest(game);
  assert.deepEqual(game.enemies.map((enemy) => enemy.hp), [958, 958]);
  assert.ok(game.events.some((event) => event.type === 'assist' && event.index === 4));
});

test('assists share five-second recovery, refill at arena gates, and freeze in terminal states', () => {
  const game = isolated();
  step(game, { assist2: true }, 1 / 60);
  assert.equal(game.assists[1], false);
  assert.equal(summonAssist(game, 2), false);
  game.cleared = true;
  game.wave = ARENAS[0].waves.length - 1;
  game.enemies = [];
  game.player.x = ARENA_WIDTH - 100;
  step(game, { right: true }, 1 / 60);
  assert.equal(game.arena, 1);
  assert.ok(game.assists.every(Boolean));
  assert.equal(game.assistCooldown, 0);
  assert.ok(game.enemies.every((enemy) => enemy.genre === 'SYNTH-POP'));
  game.status = 'lost';
  assert.equal(summonAssist(game, 0), false);
  assert.throws(() => summonAssist(game, -1), RangeError);
});
