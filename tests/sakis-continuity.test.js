import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { decodeRgba } from './png.js';
import { SPRITE_DATA } from '../src/sprite-data.js';
import { selectSpriteFrame } from '../src/sprites.js';
import { createGame, attack, step } from '../src/simulation.js';
import { MOVES } from '../src/animation.js';
import { SIGNATURES, signatureAction } from '../src/signatures.js';

const read = path => readFileSync(new URL(`../${path}`, import.meta.url));
const hash = bytes => createHash('sha256').update(bytes).digest('hex');
const metadata = JSON.parse(read('public/assets/generated/plaid-sprites.provenance.json'));
const repair = metadata.attackContinuityRepair;
const baselinePath = `public/assets/generated/${repair.baselineFile}`;
const baseline = decodeRgba(new URL(`../${baselinePath}`, import.meta.url));
const corrected = decodeRgba(new URL('../public/assets/generated/plaid-sprites.png', import.meta.url));
const at = (frame, x, y) => ((Math.floor(frame / 4) * 320 + y) * 1280 + frame % 4 * 320 + x) * 4;

function waistRun(image, frame, y) {
  let x = 150;
  assert.ok(image.pixels[at(frame, x, y) + 3] > 200, `Frame${frame}: torso absent at row${y}`);
  let left = x, right = x;
  while (left > 0 && image.pixels[at(frame, left - 1, y) + 3] > 32) left--;
  while (right < 319 && image.pixels[at(frame, right + 1, y) + 3] > 32) right++;
  return [left, right];
}

test('Sakis repair restores authored torso/hip/legs instead of the hard neutral lower-body replacement', () => {
  assert.deepEqual(repair.repairedFrames, [8, 10, 11]);
  assert.deepEqual(metadata.sharedLowerBodyFrames, []);
  assert.deepEqual(metadata.historicalSharedLowerBodyFrames, [8, 10, 11]);
  assert.equal(hash(baseline.file), repair.baselineSha256);
  assert.equal(hash(corrected.file), repair.sha256);
  assert.equal(hash(read('public/assets/generated/sources/plaid-atlas-v2.png')), repair.sourceSha256);
  assert.equal(corrected.width, 1280); assert.equal(corrected.height, 1280);
  assert.deepEqual(SPRITE_DATA.plaid.pivot, [160, 300]);
  for (const frame of repair.repairedFrames) {
    const previous = waistRun(baseline, frame, 203), spliced = waistRun(baseline, frame, 204);
    assert.ok(Math.max(...previous.map((edge, index) => Math.abs(edge - spliced[index]))) >= 8,
      'Regression fixture must reproduce the real abrupt body splice');
    for (let y = 193; y < 221; y++) {
      const a = waistRun(corrected, frame, y - 1), b = waistRun(corrected, frame, y);
      assert.ok(Math.max(...a.map((edge, index) => Math.abs(edge - b[index]))) <= 3,
        `Frame${frame}: body separates at row${y}`);
    }
  }
});

test('all13 unrelated poses and every head/arm pixel above the repair band remain exact', () => {
  for (let frame = 0; frame < 16; frame++) {
    const limit = repair.repairedFrames.includes(frame) ? 192 : 320;
    for (let y = 0; y < limit; y++) {
      const start = at(frame, 0, y);
      assert.ok(corrected.pixels.subarray(start, start + 320 * 4).equals(baseline.pixels.subarray(start, start + 320 * 4)),
        `Unexpected edit outside attack lower-body correction: frame${frame}/row${y}`);
    }
  }
});

test('repaired figures keep a connected torso and both complete boots within the existing cell baseline', () => {
  for (const frame of repair.repairedFrames) {
    const seen = new Uint8Array(320 * 320), queue = new Int32Array(320 * 320);
    let tail = 1; queue[0] = 180 * 320 + 150; seen[queue[0]] = 1;
    for (let cursor = 0; cursor < tail; cursor++) {
      const pixel = queue[cursor], x = pixel % 320, y = Math.floor(pixel / 320);
      for (const next of [x > 0 ? pixel - 1 : -1, x < 319 ? pixel + 1 : -1, pixel - 320, pixel + 320]) {
        if (next < 0 || next >= seen.length || seen[next]) continue;
        const nx = next % 320, ny = Math.floor(next / 320);
        if (corrected.pixels[at(frame, nx, ny) + 3] <= 32) continue;
        seen[next] = 1; queue[tail++] = next;
      }
    }
    const feet = [0, 0];
    for (let y = 287; y < 301; y++) for (let x = 0; x < 320; x++) if (seen[y * 320 + x]) feet[x < 150 ? 0 : 1]++;
    assert.ok(feet.every(count => count >= 30), `Frame${frame}: body/boot disconnected`);
    assert.equal(SPRITE_DATA.plaid.frames[frame].contentBox[3], 301);
    for (let x = 0; x < 320; x++) {
      assert.equal(corrected.pixels[at(frame, x, 319) + 3], 0);
      assert.equal(corrected.pixels[at(frame, 0, x) + 3], 0);
      assert.equal(corrected.pixels[at(frame, 319, x) + 3], 0);
    }
  }
});

test('ordinary combo/heavy retain original frames; Blast Beat selects dedicated stick contacts at unchanged timing', () => {
  for (const [move, frame] of [['jab', 7], ['cross', 8], ['kick', 9], ['heavy', 11]]) {
    const game = createGame('plaid'), player = game.player;
    game.enemies.forEach(enemy => { enemy.cooldown = 100; enemy.x = 1300; });
    if (move === 'cross') { player.combo = 1; player.comboTime = 1; }
    if (move === 'kick') { player.combo = 2; player.comboTime = 1; }
    assert.equal(attack(game, move === 'heavy' ? 'heavy' : 'light'), true);
    assert.equal(player.action.move, move);
    assert.equal(player.action.activeAt, MOVES[move].activeAt);
    step(game, {}, MOVES[move].activeAt > 0.1 ? 0.1 : MOVES[move].activeAt);
    if (move === 'heavy') step(game, {}, MOVES[move].activeAt - 0.1);
    assert.equal(selectSpriteFrame(player, game.time), frame);
  }
  const game = createGame('plaid'), player = game.player;
  player.action = signatureAction(player, 1);
  for (let index = 0; index < player.action.contacts.length; index++) {
    player.action.elapsed = player.action.contacts[index].at + 0.001;
    assert.equal(selectSpriteFrame(player, 0), [1, 3, 5][index]);
  }
  assert.equal(SIGNATURES.plaid.cost, 100);
});
