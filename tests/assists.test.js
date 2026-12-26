import test from 'node:test';
import assert from 'node:assert/strict';
import { createGame, step, summonAssist } from '../src/simulation.js';
import { GUEST_MOVES, createGuest, sampleGuest } from '../src/assists.js';
import { ARENA_WIDTH, ARENAS, ASSISTS } from '../src/config.js';

function guestFixture() {
  const game = createGame();
  const enemy = game.enemies[0];
  Object.assign(enemy, { hp: 1000, maxHp: 1000, x: game.player.x + 70, y: game.player.y, speed: 0, cooldown: 100 });
  game.enemies = [enemy];
  game.events = [];
  return { game, enemy };
}
function guestSeconds(game, seconds) {
  while (seconds > 1e-10) {
    const dt = Math.min(1 / 120, seconds);
    step(game, {}, dt);
    seconds -= dt;
  }
}
function endGuest(game, dt = 1 / 120) {
  for (let count = 0; count < 3000 && game.guest; count++) step(game, {}, dt);
  assert.equal(game.guest, null, 'Every guest has a bounded exit.');
}

for (let index = 0; index < 5; index++) {
  test(`guest ${index + 1} enters, approaches, damages exactly on authored contact poses and exits`, () => {
    const { game, enemy } = guestFixture();
    assert.equal(summonAssist(game, index), true);
    assert.equal(enemy.hp, 1000);
    assert.equal(game.guest.phase, 'enter');
    assert.ok(game.guest.x < 0);
    for (let count = 0; count < 300 && game.guest.phase !== 'attack'; count++) step(game, {}, 1 / 120);
    assert.equal(game.guest.phase, 'attack');
    assert.equal(sampleGuest(game.guest).frame, GUEST_MOVES[index].windup);
    const first = GUEST_MOVES[index].contacts[0];
    guestSeconds(game, first.at - 0.001);
    assert.equal(enemy.hp, 1000);
    guestSeconds(game, 0.001);
    assert.equal(enemy.hp, 1000 - first.damage);
    assert.equal(sampleGuest(game.guest).frame, first.frame);
    assert.equal(game.events.filter((event) => event.type === 'assist-contact').length, 1);
    endGuest(game);
    assert.equal(enemy.hp, 1000 - GUEST_MOVES[index].contacts.reduce((sum, contact) => sum + contact.damage, 0));
    const hits = game.events.filter((event) => event.type === 'assist-contact');
    assert.deepEqual(hits.map((hit) => hit.frame), GUEST_MOVES[index].contacts.map((contact) => contact.frame));
    assert.deepEqual(hits.map((hit) => hit.damage), GUEST_MOVES[index].contacts.map((contact) => contact.damage));
  });
}

test('shield and overdrive still start immediately while new attacks wait for the guest', () => {
  const iron = guestFixture(), speed = guestFixture();
  summonAssist(iron.game, 1);
  summonAssist(speed.game, 3);
  assert.equal(iron.game.player.invulnerable, 5);
  assert.equal(speed.game.player.overdrive, 6);
  assert.equal(iron.enemy.hp, 1000);
  assert.equal(speed.enemy.hp, 1000);
});

test('Abusive retains the second slot, shield and exact guitar contact while only presentation changes', () => {
  assert.equal(ASSISTS[1].id, 'abusive');
  assert.equal(ASSISTS[1].name, 'Abusive');
  assert.equal(ASSISTS[1].ability, 'IRON GUARD');
  assert.deepEqual(GUEST_MOVES[1], { windup: 6, duration: 0.5,
    contacts: [{ at: 0.23, frame: 9, damage: 30, force: 280 }] });
  const { game, enemy } = guestFixture();
  assert.equal(summonAssist(game, 1), true);
  assert.equal(game.guest.id, 'ally-abusive');
  assert.equal(game.player.invulnerable, 5);
  assert.equal(game.assistCooldown, 5);
  assert.deepEqual(game.assists, [true, false, true, true, true]);
  assert.equal(summonAssist(game, 1), false);
  endGuest(game);
  assert.equal(enemy.hp, 970);
  assert.deepEqual(game.events.filter(event => event.type === 'assist-contact').map(event => [event.frame, event.damage]), [[9, 30]]);
});

test('Abusive guitar preparation advances6/7/8 then contact9 without mutating gameplay state', () => {
  const { game } = guestFixture();
  const guest = { ...createGuest(game, 1), phase: 'attack', strike: 0 };
  for (const [time, expected] of [[0, 6], [0.079, 6], [0.08, 7], [0.159, 7], [0.16, 8], [0.229, 8]]) {
    guest.phaseTime = time;
    const before = JSON.stringify(guest);
    assert.equal(sampleGuest(guest).frame, expected);
    assert.equal(JSON.stringify(guest), before);
  }
  guest.strike = 1; guest.phaseTime = 0.23;
  assert.equal(sampleGuest(guest).frame, 9);
  guest.phaseTime = 0.36;
  assert.equal(sampleGuest(guest).frame, 5);
  const other = { ...guest, index: 2, strike: 0, phaseTime: 0.16 };
  assert.equal(sampleGuest(other).frame, GUEST_MOVES[2].windup);
});

test('Abusive preserves strict280/150 initial targeting and shields only the co-op caller', () => {
  for (const facing of [-1, 1]) {
    const { game, enemy } = guestFixture();
    game.player.facing = facing;
    enemy.x = game.player.x + facing * 279;
    enemy.y = game.player.y + 149;
    assert.deepEqual(createGuest(game, 1).targetIds, [enemy.id]);
    enemy.x = game.player.x + facing * 280;
    assert.deepEqual(createGuest(game, 1).targetIds, []);
    enemy.x = game.player.x + facing * 279; enemy.y = game.player.y + 150;
    assert.deepEqual(createGuest(game, 1).targetIds, []);
  }
  const game = createGame('denim', 'bandana'), [p1, p2] = game.players;
  const enemy = game.enemies[0];
  Object.assign(enemy, { hp: 1000, maxHp: 1000, x: p2.x + 70, y: p2.y, speed: 0, cooldown: 100 });
  game.enemies = [enemy];
  const p1Protection = p1.invulnerable;
  assert.equal(summonAssist(game, 1, p2), true);
  assert.equal(game.guest.ownerSlot, 1);
  assert.equal(p1.invulnerable, p1Protection);
  assert.equal(p2.invulnerable, 5);
  assert.deepEqual(game.assists, [true, false, true, true, true]);
  endGuest(game);
  assert.equal(enemy.hp, 970);
});

test('one visible guest owns the stage even if cooldown is manually reset; charges remain intact on rejection', () => {
  const { game } = guestFixture();
  summonAssist(game, 0);
  game.assistCooldown = 0;
  assert.equal(summonAssist(game, 1), false);
  assert.equal(game.assists[1], true);
  endGuest(game);
  assert.equal(summonAssist(game, 1), true);
});

test('dead targets are never damaged twice and a new wave is not silently added to the guest target list', () => {
  const { game, enemy } = guestFixture();
  enemy.hp = 5;
  const oldId = enemy.id;
  summonAssist(game, 0);
  endGuest(game);
  assert.equal(game.kills, 1);
  assert.equal(game.events.filter((event) => event.type === 'assist-contact').length, 1);
  assert.ok(game.events.filter((event) => event.type === 'assist-contact').every((event) => event.targetId === oldId));
  assert.equal(game.wave, 1);
});

test('range and facing select a finite call-time roster, while Ashen Requiem reaches far and rear current-wave opponents', () => {
  const forward = guestFixture();
  forward.enemy.x = forward.game.player.x - 100;
  summonAssist(forward.game, 0);
  assert.deepEqual(forward.game.guest.targetIds, []);
  endGuest(forward.game);
  assert.equal(forward.enemy.hp, 1000);
  const all = guestFixture();
  all.game.enemies.push({ ...all.enemy, id: 100, x: 1390, y: 410 });
  all.enemy.x = all.game.player.x - 100;
  summonAssist(all.game, 4);
  endGuest(all.game);
  assert.deepEqual(all.game.enemies.map((enemy) => enemy.hp), [958, 958]);
});

test('pose sampling is pure, movement has actual displacement, and coarse steps cannot duplicate contacts', () => {
  const { game } = guestFixture();
  summonAssist(game, 4);
  const original = JSON.stringify(game.guest);
  assert.deepEqual(sampleGuest(game.guest), sampleGuest(game.guest));
  assert.equal(JSON.stringify(game.guest), original);
  const x = game.guest.x;
  step(game, {}, 1 / 60);
  assert.ok(game.guest.x > x);
  const coarse = guestFixture();
  summonAssist(coarse.game, 0);
  endGuest(coarse.game, 0.1);
  assert.equal(coarse.enemy.hp, 905);
  assert.equal(coarse.game.events.filter((event) => event.type === 'assist-contact').length, 3);
});

test('gate and lethal interruption clean up the guest so it cannot strike the next venue or a terminal run', () => {
  const { game } = guestFixture();
  summonAssist(game, 0);
  game.enemies = [];
  game.cleared = true;
  game.wave = ARENAS[0].waves.length - 1;
  game.player.x = ARENA_WIDTH - 100;
  step(game, {}, 1 / 60);
  assert.equal(game.arena, 1);
  assert.equal(game.guest, null);
  const death = guestFixture();
  summonAssist(death.game, 0);
  death.game.player.hp = 1;
  Object.assign(death.enemy, { windupLeft: 0.001, attackX: death.game.player.x + 50, attackY: death.game.player.y, attackFacing: -1 });
  step(death.game, {}, 1 / 60);
  assert.equal(death.game.status, 'lost');
  assert.equal(death.game.guest, null);
});

test('unknown guest requests and phases fail explicitly', () => {
  const { game } = guestFixture();
  assert.throws(() => createGuest(game, 99), RangeError);
  assert.throws(() => sampleGuest({ index: 99 }), RangeError);
  assert.throws(() => sampleGuest({ index: 0, phase: 'unknown' }), /Unknown guest phase/);
});

test('a target crossing behind the committed strike is missed, not damaged through the guest back', () => {
  const { game, enemy } = guestFixture();
  summonAssist(game, 1);
  for (let count = 0; count < 300 && game.guest.phase !== 'attack'; count++) step(game, {}, 1 / 120);
  game.guest.phaseTime = GUEST_MOVES[1].contacts[0].at - 1 / 120;
  enemy.x = game.guest.x - 100;
  step(game, {}, 1 / 120);
  assert.equal(enemy.hp, 1000);
  assert.equal(game.guest.strike, 1);
  endGuest(game);
  assert.equal(enemy.hp, 1000);
});
