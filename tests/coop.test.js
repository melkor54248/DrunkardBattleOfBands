import test from 'node:test';
import assert from 'node:assert/strict';
import { createGame, step, attack, summonAssist, PARTY_TETHER, REVIVE_SECONDS } from '../src/simulation.js';
import { ARENA_WIDTH, CAMPAIGN_ENEMIES } from '../src/config.js';
import { COOP_KEYS, CoopInput, coopDeviceError, supportsLocalCoop } from '../src/coop-input.js';
import { SAVE_KEY, COOP_BEST_KEY, DEFAULT_SAVE, loadSave, writeSave, loadCoopBest, writeCoopBest } from '../src/save.js';

function party() {
  const game = createGame('denim', 'bandana');
  game.enemies = [game.enemies[0]];
  Object.assign(game.enemies[0], { hp: 10000, x: 1200, y: 515, speed: 0, stun: 100, cooldown: 100 });
  return game;
}
function advance(game, inputs, frames = 1) {
  for (let frame = 0; frame < frames; frame++) step(game, inputs, 1 / 60);
}
function impact(game, slots = [0]) {
  const enemy = game.enemies[0];
  Object.assign(enemy, { x: 500, y: 515, attackX: 500, attackY: 515, attackFacing: 1,
    pattern: 'jab', windupLeft: 0.001, windupDuration: 1, stun: 0, recovery: 0, damage: 9 });
  for (const member of game.players) {
    member.x = slots.includes(member.slot) ? 540 + member.slot * 20 : 1000;
    member.y = 515; member.invulnerable = 0;
  }
  step(game, [{}, {}], 1 / 60);
  enemy.stun = 100;
}

test('co-op creates distinct heroes with a stable solo alias and mode; invalid parties fail explicitly', () => {
  const game = party();
  assert.equal(game.mode, 'coop');
  assert.equal(game.player, game.players[0]);
  assert.deepEqual(game.players.map((member) => member.id), ['denim', 'bandana']);
  assert.equal(createGame().mode, 'solo');
  assert.equal(createGame().players.length, 1);
  assert.throws(() => createGame('denim', 'denim'), /different heroes/);
  assert.throws(() => createGame('denim', 'missing'), /Unknown partner/);
  assert.throws(() => attack(game, 'heavy', {}), /owner/);
  assert.throws(() => summonAssist(game, 0, {}), /owner/);
});

test('movement, attack contact, Hype, cooldown and special consumption belong only to their player; no friendly fire', () => {
  const game = party(), [p1, p2] = game.players;
  advance(game, [{ right: true }, { left: true }]);
  assert.ok(p1.x > 240 && p2.x < 330);
  p1.x = 100; p2.x = 500; p2.y = 515; p2.facing = 1;
  const enemy = game.enemies[0];
  enemy.x = 570; enemy.y = p2.y;
  const hp = game.players.map((member) => member.hp), hype = p1.hype;
  assert.equal(attack(game, 'heavy', p2), true);
  assert.equal(p1.cooldown, 0);
  advance(game, [{}, {}], 12);
  assert.ok(enemy.hp < 10000);
  assert.equal(p1.hype, hype);
  assert.ok(p2.hype > 35);
  assert.deepEqual(game.players.map((member) => member.hp), hp);
  p2.cooldown = 0; p2.hype = 100;
  assert.equal(attack(game, 'special', p2), true);
  assert.equal(p2.hype, 0);
  assert.equal(p1.hype, hype);
  assert.equal(attack(game, 'special', p1), false);
});

test('simultaneous attacks score a knockout once and do not spend a second shared alliance', () => {
  const game = party(), [p1, p2] = game.players, enemy = game.enemies[0];
  Object.assign(p1, { x: 400, y: 515 }); Object.assign(p2, { x: 400, y: 515 });
  Object.assign(enemy, { x: 465, hp: 1 });
  advance(game, [{ heavy: true }, { heavy: true }], 12);
  assert.equal(game.kills, 1);
  const ally = party();
  assert.equal(summonAssist(ally, 1, ally.players[1]), true);
  assert.equal(ally.guest.ownerSlot, 1);
  assert.equal(ally.players[1].invulnerable, 5);
  assert.equal(ally.player.invulnerable, 0);
  assert.equal(summonAssist(ally, 3, ally.player), false);
  assert.equal(ally.assists[3], true);
  assert.equal(ally.player.overdrive, 0);
});

test('guest origin and contact Hype follow P2, while score and charges remain shared', () => {
  const game = party(), [p1, p2] = game.players;
  p1.x = 100; p2.x = 600; p2.y = 515;
  game.enemies[0].x = 680;
  const hype = p1.hype;
  assert.equal(summonAssist(game, 0, p2), true);
  assert.equal(game.guest.ownerSlot, 1);
  advance(game, [{}, {}], 240);
  assert.ok(game.score > 0);
  assert.ok(p2.hype > 35);
  assert.equal(p1.hype, hype);
  assert.equal(game.assists[0], false);
});

test('enemies choose a living nearby player, commit a telegraph and can hit either hero in its actual lane', () => {
  const game = party(), [p1, p2] = game.players, enemy = game.enemies[0];
  Object.assign(enemy, { x: 600, y: 515, stun: 0, cooldown: 0 });
  p1.x = 100; p2.x = 650; p2.y = 515;
  advance(game, [{}, {}]);
  assert.equal(enemy.targetSlot, 1);
  const origin = enemy.attackX;
  p1.x = 650; p1.y = 515; p2.x = 850;
  enemy.windupLeft = 0.001;
  advance(game, [{}, {}]);
  assert.equal(enemy.attackX, origin);
  assert.ok(p1.hp < p1.maxHp);
  assert.equal(p2.hp, p2.maxHp);
  const both = party();
  impact(both, [0, 1]);
  assert.equal(both.players[0].hp, both.players[0].maxHp - 9);
  assert.equal(both.players[1].hp, both.players[1].maxHp - 9);
});

test('downed teammate cannot act, consume resources or trigger defeat; revival needs two uninterrupted nearby seconds', () => {
  const game = party(), [p1, p2] = game.players;
  p1.hp = 1;
  impact(game);
  assert.equal(p1.downed, true);
  assert.equal(game.status, 'playing');
  assert.equal(attack(game, 'heavy', p1), false);
  assert.equal(summonAssist(game, 0, p1), false);
  p1.overdrive = 0.1;
  const x = p1.x;
  advance(game, [{ right: true, special: true, assist1: true }, {}], 10);
  assert.equal(p1.x, x);
  assert.equal(p1.overdrive, 0, 'Downed buffs still expire with shared simulation time');
  p2.x = p1.x + 45; p2.y = p1.y;
  advance(game, [{}, { revive: true }], 60);
  assert.ok(p1.reviveProgress > 0.9 && p1.reviveProgress < REVIVE_SECONDS);
  advance(game, [{}, {}]);
  assert.equal(p1.reviveProgress, 0);
  advance(game, [{}, { revive: true }], 121);
  assert.equal(p1.downed, false);
  assert.equal(p1.dead, false);
  assert.equal(p1.hp, Math.ceil(p1.maxHp * 0.35));
  assert.ok(p1.invulnerable > 1.9);
  assert.equal(game.events.filter((event) => event.type === 'revive').length, 1);
});

test('distance and damage interrupt revival; both down loses once and freezes all party timers', () => {
  const game = party(), [p1, p2] = game.players;
  p1.hp = 1; impact(game);
  p2.x = p1.x + 40; p2.y = p1.y;
  advance(game, [{}, { revive: true }], 40);
  p2.x = p1.x + 200;
  advance(game, [{}, { revive: true }]);
  assert.equal(p1.reviveProgress, 0);
  p2.x = p1.x + 40;
  advance(game, [{}, { revive: true }], 40);
  impact(game, [0, 1]);
  assert.equal(p1.reviveProgress, 0);
  p2.hp = 1; impact(game, [0, 1]);
  assert.equal(game.status, 'lost');
  assert.equal(game.events.filter((event) => event.type === 'lost').length, 1);
  const before = JSON.stringify(game);
  advance(game, [{ light: true }, { revive: true }], 100);
  assert.equal(JSON.stringify(game), before);
});

test('nearest injured living hero collects water; ties prefer lower health ratio and never auto-revive', () => {
  const game = party(), [p1, p2] = game.players;
  p1.x = 400; p2.x = 410; p1.y = p2.y = 515;
  p1.hp -= 40; p2.hp -= 60;
  game.pickups.push({ x: 410, y: 515, age: 0 });
  advance(game, [{}, {}]);
  assert.equal(p1.hp, p1.maxHp - 40);
  assert.equal(p2.hp, p2.maxHp - 32);
  p1.x = p2.x; p1.hp = 130; p2.hp = 50;
  game.pickups.push({ x: p1.x, y: 515, age: 0 });
  advance(game, [{}, {}]);
  assert.equal(p2.hp, 78);
  p2.hp = 0; p2.downed = true; p1.hp = p1.maxHp;
  game.pickups.push({ x: p1.x, y: 515, age: 0 });
  advance(game, [{}, {}]);
  assert.equal(p2.hp, 0);
  assert.equal(game.pickups.length, 1);
});

test('party tether clamps only the moving hero, including knockback, and keeps a downed body reachable', () => {
  const game = party(), [p1, p2] = game.players;
  p1.x = 100; p2.x = 100 + PARTY_TETHER;
  advance(game, [{}, { right: true }], 80);
  assert.equal(p1.x, 100);
  assert.equal(p2.x, 100 + PARTY_TETHER);
  p1.hp = 0; p1.downed = true;
  p2.vx = 1000; p2.stun = 1;
  advance(game, [{}, { right: true }], 20);
  assert.ok(p2.x - p1.x <= PARTY_TETHER);
  advance(game, [{}, { left: true }], 200);
  assert.ok(p2.x < 400);
});

test('both living heroes must reach a door; rewards and campaign advance happen once per party', () => {
  const game = party(), [p1, p2] = game.players;
  game.enemies = []; game.wave = 3; game.cleared = true;
  p1.x = ARENA_WIDTH - 100; p2.x = 700;
  p1.hp = 80; p2.hp = 70;
  game.assists[0] = false;
  advance(game, [{}, {}]);
  assert.equal(game.wave, 3);
  p2.x = p1.x; p2.hp = 0; p2.downed = true;
  advance(game, [{}, {}]);
  assert.equal(game.wave, 3);
  p2.hp = 70; p2.downed = false;
  advance(game, [{}, {}]);
  assert.equal(game.wave, 4);
  assert.equal(p1.hp, 98); assert.equal(p2.hp, 88);
  assert.equal(game.assists[0], true);
  assert.equal(p1.x, 150); assert.equal(p2.x, 200);
  advance(game, [{}, {}]);
  assert.equal(p1.hp, 98); assert.equal(p2.hp, 88);
});

test('co-op scaling is mode-specific; final victory sums remaining party HP exactly once, including a downed partner', () => {
  const solo = createGame(), coop = createGame('denim', 'bandana');
  for (const [index, enemy] of solo.enemies.entries()) assert.equal(coop.enemies[index].hp, Math.ceil(enemy.hp * 1.25));
  for (const game of [solo, coop]) {
    game.wave = 10; game.enemies = [];
    step(game, {}, 1 / 60);
  }
  const leader = solo.enemies.find((enemy) => enemy.kind === 'boss');
  const coopLeader = coop.enemies.find((enemy) => enemy.kind === 'boss');
  assert.equal(coopLeader.hp, Math.ceil(leader.hp * 1.45));
  for (const partnerHp of [20, 0]) {
    const game = createGame('denim', 'bandana');
    game.arena = 3; game.wave = 11; game.enemies = [];
    for (const member of game.players) { member.x = 4800; member.y = 515; }
    game.player.hp = 70;
    game.players[1].hp = partnerHp; game.players[1].downed = partnerHp === 0;
    advance(game, [{}, {}]);
    assert.equal(game.status, 'won');
    assert.equal(game.score, (70 + partnerHp) * 10);
    advance(game, [{}, {}], 10);
    assert.equal(game.score, (70 + partnerHp) * 10);
  }
});

for (const heroes of [['denim', 'bandana'], ['plaid', 'beard']]) {
  test(`full legal-input co-op tour completes for ${heroes.join(' + ')} without artificial heals or enemy deletion`, () => {
    const game = createGame(...heroes);
    for (let tick = 0; tick < 24000 && game.status === 'playing'; tick++) {
      const inputs = game.players.map((member) => {
        const fallen = game.players.find((other) => other.downed);
        const target = fallen || [...game.enemies].sort((a, b) =>
          Math.hypot(a.x - member.x, (a.y - member.y) * 2) - Math.hypot(b.x - member.x, (b.y - member.y) * 2))[0];
        const actions = { heavy: !fallen, jump: !fallen && tick % 70 === 0, special: !fallen && member.hype === 100, revive: Boolean(fallen && !member.downed) };
        if (target) {
          const dx = target.x - member.x, dy = target.y - member.y;
          actions.right = dx > (fallen ? 70 : 65); actions.left = dx < -(fallen ? 70 : 65);
          actions.down = dy > 12; actions.up = dy < -12;
          if (fallen && (Math.abs(dx) >= 100 || Math.abs(dy) >= 50)) actions.revive = false;
          if (!fallen && Math.abs(dx) <= 65 && Math.sign(dx) !== member.facing) { actions.right = dx > 0; actions.left = dx < 0; }
        } else actions.right = true;
        return actions;
      });
      step(game, inputs, 1 / 60);
      game.events.length = 0;
    }
    assert.equal(game.status, 'won', `arena ${game.arena}, wave ${game.wave}, HP ${game.players.map((member) => member.hp)}`);
    assert.equal(game.kills, CAMPAIGN_ENEMIES);
    assert.ok(game.score > 4000);
    assert.ok(game.players.some((member) => member.hp > 0));
  });
}

function controlsFixture() {
  const listeners = new Map(), pads = [], pauses = [], menus = [];
  let time = 0;
  const host = { addEventListener(type, callback) {
    if (!listeners.has(type)) listeners.set(type, []);
    listeners.get(type).push(callback);
  } };
  const input = new CoopInput((reason) => { pauses.push(reason); input.active = false; }, (action) => menus.push(action),
    { window: host, now: () => time, getPads: () => pads });
  const emit = (type, code, properties = {}) => {
    const event = { code, preventDefault() {}, target: null, repeat: false, ...properties };
    for (const callback of listeners.get(type) || []) callback(event);
  };
  return { input, pads, pauses, menus, emit, advance: (ms) => { time += ms; } };
}
function controller() {
  return { connected: true, mapping: 'standard', axes: [0, 0, 0, 0], buttons: Array.from({ length: 16 }, () => ({ pressed: false, value: 0 })) };
}

test('PC gate excludes phones/tablets including desktop-UA iPad, not touch-capable Windows laptops or narrow PC windows', () => {
  assert.equal(supportsLocalCoop({ userAgent: 'Windows', maxTouchPoints: 10 }), true);
  assert.equal(supportsLocalCoop({ platform: 'MacIntel', maxTouchPoints: 0 }), true);
  for (const userAgent of ['Android', 'iPhone', 'iPad', 'Mobile']) assert.equal(supportsLocalCoop({ userAgent }), false);
  assert.equal(supportsLocalCoop({ platform: 'MacIntel', maxTouchPoints: 5 }), false);
  assert.equal(supportsLocalCoop({ mobile: true }), false);
});

test('split keyboard has no duplicate physical bindings; simultaneous movement and taps stay in their own slot', () => {
  const { input, emit, advance } = controlsFixture();
  assert.equal(Object.keys(COOP_KEYS[0]).some((key) => key in COOP_KEYS[1]), false);
  input.active = true;
  for (const key of ['KeyW', 'KeyF', 'ArrowRight', 'KeyK', 'Digit0']) emit('keydown', key);
  emit('keyup', 'KeyF');
  assert.deepEqual(input.sample(), [{ up: true, light: true }, { right: true, heavy: true, assist5: true }]);
  advance(121);
  assert.deepEqual(input.sample(), [{ up: true }, { right: true, heavy: true, assist5: true }]);
  emit('keyup', 'KeyK'); emit('keyup', 'Digit0');
  input.clear();
  emit('keydown', 'KeyW');
  assert.deepEqual(input.sample(), [{}, {}]);
  emit('keyup', 'KeyW'); emit('keydown', 'KeyW');
  assert.deepEqual(input.sample()[0], { up: true });
});

test('device assignment rejects missing, duplicate and unmapped controllers, but supports split keyboard and mixed devices', () => {
  const { input, pads, emit } = controlsFixture();
  assert.match(coopDeviceError(['pad0', 'pad0'], []), /only one/);
  assert.match(coopDeviceError(['pad0', 'keyboard'], []), /connect/);
  assert.throws(() => input.configure(['pad0', 'keyboard']), /connect/);
  pads[0] = controller();
  pads[0].mapping = '';
  assert.match(input.devicesError(['pad0', 'keyboard']), /mapping/);
  pads[0].mapping = 'standard';
  input.configure(['pad0', 'keyboard']);
  input.active = true; input.poll();
  emit('keydown', 'KeyW'); emit('keydown', 'ArrowRight');
  pads[0].axes[0] = -1; pads[0].buttons[2].pressed = true;
  input.poll();
  assert.deepEqual(input.sample(), [{ left: true, light: true, moveX: -1, moveY: 0 }, { right: true }]);
});

test('two gamepads have independent axes, actions and alliance selection; disconnect pauses and clears both streams', () => {
  const { input, pads, pauses, menus, emit } = controlsFixture();
  pads.push(controller(), controller());
  input.configure(['pad0', 'pad1']); input.active = true; input.poll();
  pads[0].axes[0] = -0.8; pads[1].axes[1] = 0.7;
  pads[1].buttons[4].pressed = true;
  input.poll();
  pads[1].buttons[4].pressed = false; pads[1].buttons[5].pressed = true;
  input.poll();
  assert.deepEqual(input.selectedAllies, [0, 1]);
  assert.deepEqual(input.sample(), [{ left: true, moveX: (-0.8 + 0.24) / 0.76, moveY: 0 },
    { down: true, assist2: true, moveX: 0, moveY: (0.7 - 0.24) / 0.76 }]);
  pads[1] = null;
  input.poll();
  assert.equal(pauses.length, 1);
  assert.deepEqual(input.sample(), [{}, {}]);
  pads[1] = controller(); pads[1].buttons[2].pressed = true;
  pads[1].buttons[0].pressed = true;
  input.poll();
  assert.deepEqual(menus, [], 'A held during reconnection must not activate Resume');
  pads[1].buttons[0].pressed = false;
  input.active = true; input.clear(); input.poll();
  assert.deepEqual(input.sample(), [{}, {}]);
  pads[0].axes[0] = 0; pads[1].buttons[2].pressed = false; input.poll();
  pads[1].buttons[2].pressed = true; input.poll();
  assert.equal(input.sample()[1].light, true);
  emit('gamepaddisconnected', null, { gamepad: { index: 3 } });
  assert.equal(input.active, true, 'An unassigned controller must not interrupt combat');
  emit('gamepaddisconnected', null, { gamepad: { index: 1 } });
  assert.equal(input.active, false, 'Native disconnect must pause even before the next pad poll');
  assert.equal(pauses.length, 2);
});

test('gamepad menus use edges, require release after screen changes, and do not fight keyboard ownership', () => {
  const { input, pads, menus } = controlsFixture();
  pads.push(controller()); input.poll();
  pads[0].buttons[13].pressed = true; input.poll(); input.poll();
  assert.deepEqual(menus, ['down']);
  input.clear(); input.poll();
  assert.deepEqual(menus, ['down']);
  pads[0].buttons[13].pressed = false; input.poll();
  pads[0].buttons[0].pressed = true; input.poll();
  assert.deepEqual(menus, ['down', 'activate']);
  assert.throws(() => input.queue(2, 'heavy'), /player/);
  assert.throws(() => input.queue(0, 'misspelled'), /action/);
});

test('co-op best never migrates or contaminates solo preferences; corrupt/quota failures are explicit', () => {
  const map = new Map(), warnings = [];
  const storage = { getItem: (key) => map.get(key) ?? null, setItem: (key, value) => map.set(key, value) };
  const warn = (message) => warnings.push(message);
  writeSave(storage, { ...DEFAULT_SAVE, best: 123 }, warn);
  const old = map.get(SAVE_KEY);
  assert.equal(loadCoopBest(storage, warn), 0);
  assert.equal(writeCoopBest(storage, 456, warn), true);
  assert.equal(loadCoopBest(storage, warn), 456);
  assert.equal(map.get(SAVE_KEY), old);
  assert.equal(loadSave(storage, warn).best, 123);
  assert.equal(warnings.length, 0);
  map.set(COOP_BEST_KEY, '{"version":99,"best":1}');
  assert.equal(loadCoopBest(storage, warn), 0);
  assert.equal(warnings.length, 1);
  assert.throws(() => writeCoopBest(storage, -1, warn), /Invalid/);
  assert.equal(writeCoopBest({ setItem() { throw new Error('quota'); } }, 10, warn), false);
  assert.match(warnings.at(-1), /quota/);
});
