import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ASSISTS } from '../src/config.js';
import { createGame, step, summonAssist } from '../src/simulation.js';
import { createGuest, GUEST_MOVES, crystalTargetInRange, CRYSTAL_THUNDER } from '../src/assists.js';
import { crystalThunderPaths } from '../src/thunder.js';
import { ASSIST_DATA } from '../src/assist-data.js';
import { decodeRgba } from './png.js';

function fixture(dx = 500, partner = null) {
  const game = createGame('denim', partner), enemy = game.enemies[0];
  Object.assign(enemy, { hp: 1000, maxHp: 1000, x: game.player.x + dx, y: game.player.y,
    speed: 0, cooldown: 1000 });
  game.enemies = [enemy];
  return { game, enemy };
}
function advance(game, seconds) {
  while (seconds > 1e-10) { const dt = Math.min(seconds, 1 / 120);step(game, {}, dt);seconds -= dt; }
}

test('Crystal Tears replaces first-slot identity while preserving ability, charges, cooldown and authored strikes', () => {
  assert.equal(ASSISTS[0].id, 'crystal-tears');assert.equal(ASSISTS[0].name, 'Crystal Tears');
  assert.equal(ASSISTS[0].ability, 'THUNDER LINE');
  assert.deepEqual(GUEST_MOVES[0].contacts.map(c => [c.at, c.frame, c.damage, c.force]),
    [[0.22, 7, 32, 500], [0.36, 8, 32, 500], [0.49, 11, 31, 500]]);
  const { game } = fixture();
  assert.equal(summonAssist(game, 0), true);
  assert.equal(game.guest.id, 'ally-crystal-tears');
  assert.equal(game.assistCooldown, 5);
  assert.deepEqual(game.assists, [false, true, true, true, true]);
  assert.equal(summonAssist(game, 0), false);
  assert.equal(game.performance.venues[0].allianceCalls, 1);
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.match(html, /<b>Crystal Tears<\/b><small>THUNDER LINE/);
  assert.ok(!Object.hasOwn(ASSIST_DATA, 'ally-riffstorm'));
});

test('exact forward720/depth75/behind16 targeting limits are unchanged for both facing directions', () => {
  for (const facing of [1, -1]) {
    const origin = { x: 900, y: 500, facing };
    const target = (distance, depth = 0) => ({ x: origin.x + facing * distance, y: origin.y + depth, hp: 100 });
    assert.equal(crystalTargetInRange(origin, target(719.999, 74.999)), true);
    assert.equal(crystalTargetInRange(origin, target(720)), false);
    assert.equal(crystalTargetInRange(origin, target(200, 75)), false);
    assert.equal(crystalTargetInRange(origin, target(-16)), true);
    assert.equal(crystalTargetInRange(origin, target(-16.001)), false);
    assert.equal(crystalTargetInRange(origin, { ...target(100), hp: 0 }), false);
  }
});

test('drummer stays at the casting position and hits ranged targets only at32/32/31 contacts', () => {
  const { game, enemy } = fixture(500);
  summonAssist(game, 0);
  while (game.guest.phase !== 'attack') step(game, {}, 1 / 120);
  const guest = game.guest, x = guest.x, origin = structuredClone(guest.castOrigin);
  assert.ok(enemy.x - guest.x > 115, 'Must test actual ranged behavior, not old melee proxy');
  game.player.x += 150;
  advance(game, 0.219);assert.equal(enemy.hp, 1000);
  advance(game, 0.001);assert.equal(enemy.hp, 968);
  advance(game, 0.14);assert.equal(enemy.hp, 936);
  advance(game, 0.13);assert.equal(enemy.hp, 905);
  assert.equal(guest.x, x);assert.deepEqual(guest.castOrigin, origin);
  assert.equal(game.score, 95);
  assert.equal(game.events.filter(e => e.type === 'assist-contact').length, 3);
  assert.equal(guest.thunder.at(-1).frame, 11);
  assert.equal(guest.thunder.at(-1).fromX, x);
});

test('targets moving outside the original call lane cannot receive remote damage; new enemies are not added', () => {
  const { game, enemy } = fixture(500);
  const guest = createGuest(game, 0);
  assert.deepEqual(guest.targetIds, [enemy.id]);
  game.guest = guest;
  while (guest.phase !== 'attack') step(game, {}, 1 / 120);
  enemy.y = guest.castOrigin.y + 76;
  advance(game, 0.5);
  assert.equal(enemy.hp, 1000);assert.equal(guest.thunder.length, 0);
  assert.equal(game.events.filter(e => e.type === 'assist-contact').length, 0);
  game.enemies.push({ ...enemy, id: 90000, y: game.player.y });
  assert.deepEqual(guest.targetIds, [enemy.id]);
});

test('thunder paths originate at actual stick tips, are deterministic, fade and never follow an exiting guest', () => {
  const data = ASSIST_DATA['ally-crystal-tears'], bolt = {
    frame: 11, fromX: 200, fromY: 500, facing: -1, x: 50, y: 400, time: 1, seed: 2,
  };
  const guest = { index: 0, x: 200, y: 500, thunder: [bolt] };
  const paths = crystalThunderPaths(guest, 1.05, data);
  assert.equal(paths.length, 2);assert.equal(paths[0].points.length, 9);
  assert.deepEqual(paths, crystalThunderPaths(guest, 1.05, data));
  const scale = 1.04 * 320 / data.cell;
  assert.deepEqual(paths[0].points[0], [200 - (data.thunderTips[11][0][0] - 128) * scale,
    500 + (data.thunderTips[11][0][1] - 240) * scale]);
  assert.deepEqual(paths[0].points.at(-1), [50, 400]);
  guest.x = 1000;guest.y = 600;
  assert.deepEqual(paths, crystalThunderPaths(guest, 1.05, data));
  const reduced = crystalThunderPaths(guest, 1.05, data, true)[0];
  assert.deepEqual(reduced.points[4], [(reduced.points[0][0] + 50) / 2, (reduced.points[0][1] + 400) / 2]);
  assert.deepEqual(crystalThunderPaths(guest, 1 + CRYSTAL_THUNDER.seconds, data), []);
});

test('guest thunder cannot damage a teammate or advance after defeat; third dual beams still apply only31damage', () => {
  const { game, enemy } = fixture(200, 'plaid');
  const hp = game.players.map(p => p.hp);
  summonAssist(game, 0, game.players[1]);
  for (let i = 0; i < 250; i++) step(game, [{}, {}], 1 / 120);
  assert.deepEqual(game.players.map(p => p.hp), hp);
  assert.equal(enemy.hp, 905);
  assert.equal(game.events.filter(e => e.type === 'assist-contact').length, 3);
  const snapshot = game.score;game.status = 'lost';
  step(game, {}, 0.1);assert.equal(game.score, snapshot);
});

test('all casting-tip coordinates refer to visible generated stick pixels and two final tips are distinct', () => {
  const data = ASSIST_DATA['ally-crystal-tears'];
  const png = decodeRgba(new URL(`../${data.url}`, import.meta.url));
  for (const [frame, tips] of Object.entries(data.thunderTips)) for (const [x, y] of tips) {
    let visible = false;
    for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) {
      const offset = ((Math.floor(Number(frame) / 4) * 256 + y + dy) * png.width +
        Number(frame) % 4 * 256 + x + dx) * 4;
      if (png.pixels[offset + 3] > 32) visible = true;
    }
    assert.ok(visible, `Drumstick emission tip is not on art: ${frame}/${x},${y}`);
  }
  assert.equal(data.thunderTips[11].length, 2);
  assert.notDeepEqual(data.thunderTips[11][0], data.thunderTips[11][1]);
});
