import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { inflateSync } from 'node:zlib';
import { createHash } from 'node:crypto';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { HEROES, ARENAS, ENEMIES } from '../src/config.js';
import { MOVES, previewActor } from '../src/animation.js';
import { SPRITE_DATA } from '../src/sprite-data.js';
import { VILLAIN_DATA } from '../src/villain-data.js';
import { SpriteBank, selectSpriteFrame, selectVillainFrame, villainSpriteId, VILLAIN_ROLES, VILLAIN_CAST } from '../src/sprites.js';
import { createGame, step } from '../src/simulation.js';

const spriteProject = resolve(dirname(fileURLToPath(import.meta.url)), '..');

function decodeRgba(path) {
  const file = readFileSync(path);
  assert.equal(file.subarray(0, 8).toString('hex'), '89504e470d0a1a0a');
  const width = file.readUInt32BE(16), height = file.readUInt32BE(20);
  assert.equal(file[24], 8);
  assert.equal(file[25], 6, 'Atlas must use real RGBA, not a baked matte or palette.');
  assert.equal(file[28], 0);
  const chunks = [];
  for (let offset = 8; offset < file.length;) {
    const length = file.readUInt32BE(offset), type = file.toString('ascii', offset + 4, offset + 8);
    if (type === 'IDAT') chunks.push(file.subarray(offset + 8, offset + 8 + length));
    offset += length + 12;
  }
  const compressed = inflateSync(Buffer.concat(chunks));
  assert.equal(compressed.length, (width * 4 + 1) * height);
  const pixels = Buffer.alloc(width * height * 4), stride = width * 4;
  for (let y = 0; y < height; y++) {
    const filter = compressed[y * (stride + 1)];
    assert.ok(filter <= 4);
    for (let x = 0; x < stride; x++) {
      const index = y * stride + x;
      const left = x >= 4 ? pixels[index - 4] : 0;
      const up = y ? pixels[index - stride] : 0;
      const corner = y && x >= 4 ? pixels[index - stride - 4] : 0;
      const p = left + up - corner;
      const distances = [Math.abs(p - left), Math.abs(p - up), Math.abs(p - corner)];
      const paeth = distances[0] <= distances[1] && distances[0] <= distances[2] ? left : distances[1] <= distances[2] ? up : corner;
      const predictor = [0, left, up, Math.floor((left + up) / 2), paeth][filter];
      pixels[index] = (compressed[y * (stride + 1) + 1 + x] + predictor) & 255;
    }
  }
  return { file, pixels, width, height };
}

test('all generated hero and villain atlases have real alpha, complete frames, provenance and stable baselines', () => {
  assert.deepEqual(Object.keys(SPRITE_DATA).sort(), HEROES.map((hero) => hero.id).sort());
  assert.deepEqual(Object.keys(VILLAIN_DATA).sort(), [...Object.values(VILLAIN_CAST).flatMap(Object.values), 'velvet-king'].sort());
  const manifest = JSON.parse(readFileSync(resolve(spriteProject, 'generated-assets.json'), 'utf8'));
  assert.equal(manifest.assets.filter((asset) => asset.sprite).length, 17);
  let decodedBytes = 0, payloadBytes = 0;
  for (const [id, data] of Object.entries({ ...SPRITE_DATA, ...VILLAIN_DATA })) {
    const count = id in SPRITE_DATA ? 16 : 12;
    const accepted = manifest.assets.find((asset) => asset.id === `${id}-sprites`);
    const { url, ...layout } = data;
    assert.ok(accepted, `${id}: missing acceptance contract`);
    assert.equal(url, `./${accepted.path}`);
    assert.deepEqual(accepted.sprite, layout);
    assert.equal(data.frames.length, count);
    assert.deepEqual(data.pivot, [160, 300]);
    const path = resolve(spriteProject, data.url);
    const png = decodeRgba(path);
    assert.equal(png.width, data.cell * data.columns);
    assert.equal(png.height, data.cell * data.rows);
    const provenance = JSON.parse(readFileSync(path.replace('.png', '.provenance.json'), 'utf8'));
    assert.ok(provenance.requestId);
    assert.equal(provenance.sha256, createHash('sha256').update(png.file).digest('hex'));
    assert.ok(existsSync(resolve(dirname(path), provenance.sourceFile)));
    assert.equal(provenance.sourceSha256, createHash('sha256').update(readFileSync(resolve(dirname(path), provenance.sourceFile))).digest('hex'));
    assert.deepEqual(provenance.sprite, layout);
    decodedBytes += png.pixels.length;
    payloadBytes += png.file.length;
    const hashes = new Set();
    for (let frame = 0; frame < count; frame++) {
      const ox = frame % 4 * data.cell, oy = Math.floor(frame / 4) * data.cell;
      let left = data.cell, top = data.cell, right = 0, bottom = 0, occupied = 0;
      const hash = createHash('sha256');
      for (let y = 0; y < data.cell; y++) {
        const rowStart = ((oy + y) * png.width + ox) * 4;
        hash.update(png.pixels.subarray(rowStart, rowStart + data.cell * 4));
        for (let x = 0; x < data.cell; x++) {
          const index = rowStart + x * 4, alpha = png.pixels[index + 3];
          if (x === 0 || y === 0 || x === data.cell - 1 || y === data.cell - 1) assert.equal(alpha, 0);
          if (alpha > 32) {
            left = Math.min(left, x); top = Math.min(top, y);
            right = Math.max(right, x + 1); bottom = Math.max(bottom, y + 1);
            occupied++;
          }
          if (alpha > 64) assert.ok(!(png.pixels[index] > 170 && png.pixels[index + 2] > 170 && png.pixels[index + 1] < 80), `${id}/${frame}: magenta spill`);
        }
      }
      hashes.add(hash.digest('hex'));
      assert.ok(occupied > 600);
      assert.deepEqual([left, top, right, bottom], data.frames[frame].contentBox);
      assert.ok(Math.abs(bottom - 300) <= 3);
      assert.ok(Math.min(left, top, data.cell - right, data.cell - bottom) >= 8);
    }
    assert.ok(hashes.size >= count - 2, `${id}: poses must not be repeated static images`);
  }
  assert.ok(decodedBytes <= 96 * 1024 * 1024, 'Complete offline character catalog budget is 96 MiB decoded; arena-scoped residency is tested separately.');
  assert.ok(payloadBytes <= 12 * 1024 * 1024, 'Complete character catalog download budget is 12 MiB.');
});

test('raster contact frames agree exactly with simulation move timing including Overdrive', () => {
  for (const [move, frame] of Object.entries({ jab: 7, cross: 8, kick: 9, heavy: 11, special: 11 })) {
    for (const speed of [1, 0.6]) {
      const timing = MOVES[move];
      const action = { move, duration: timing.duration * speed, activeAt: timing.activeAt * speed, elapsed: timing.activeAt * speed - 0.0001 };
      assert.notEqual(selectSpriteFrame({ action }), frame);
      action.elapsed = action.activeAt;
      assert.equal(selectSpriteFrame({ action }), frame);
    }
  }
});

test('walking uses four authored frames driven by ground displacement, not elapsed time', () => {
  const selected = new Set();
  for (let step = 0; step < 4; step++) {
    const actor = { moving: true, walkPhase: step / 4 * Math.PI * 2 + 0.01 };
    selected.add(selectSpriteFrame(actor, 0));
    assert.equal(selectSpriteFrame(actor, 0), selectSpriteFrame(actor, 100));
  }
  assert.equal(selected.size, 4);
  assert.equal(selectSpriteFrame({ moving: false }, 0), 0);
});

test('jump, dodge, recoil, landing and knockdown select their authored poses', () => {
  assert.equal(selectSpriteFrame({ jump: 0.4 }), 12);
  assert.equal(selectSpriteFrame({ dodge: 0.1 }), 13);
  assert.equal(selectSpriteFrame({ landing: 0.1 }), 13);
  assert.equal(selectSpriteFrame({ stun: 0.2 }), 14);
  assert.equal(selectSpriteFrame({ dead: true, deathTime: 0.2 }), 15);
  assert.equal(selectSpriteFrame({ dead: true, deathTime: 0 }), 14);
  for (const hero of HEROES) for (const clip of ['idle', 'walk', 'combo', 'heavy', 'special', 'jump', 'dodge', 'hurt', 'knockdown']) {
    for (let i = 0; i < 180; i++) {
      const index = selectSpriteFrame(previewActor(hero, clip, i / 120), i / 120);
      assert.ok(Number.isInteger(index) && index >= 0 && index < 16);
    }
  }
});

test('image bank waits for every atlas, validates dimensions and caches a successful load', async () => {
  let loaded = 0;
  class GoodImage {
    naturalWidth = 1280;
    naturalHeight = 1280;
    set src(value) { this.url = value; queueMicrotask(() => { loaded++; this.onload(); }); }
  }
  const bank = new SpriteBank(() => new GoodImage());
  assert.throws(() => bank.get('denim'), /not ready/);
  const first = bank.load();
  assert.equal(bank.state, 'loading');
  assert.equal(bank.load(), first);
  await first;
  assert.equal(bank.state, 'ready');
  assert.equal(loaded, 4);
  assert.ok(bank.get('denim').url.endsWith('denim-sprites.png'));
  await bank.load();
  assert.equal(loaded, 4);
});

test('broken or incorrectly sized generated artwork rejects rather than pretending to load', async () => {
  class BadImage {
    naturalWidth = 32;
    naturalHeight = 32;
    set src(value) { this.url = value; queueMicrotask(() => this.onload()); }
  }
  const badSize = new SpriteBank(() => new BadImage());
  await assert.rejects(badSize.load(), /dimensions/);
  assert.equal(badSize.state, 'error');
  assert.throws(() => badSize.get('denim'), /not ready/);
  const missing = new SpriteBank(() => ({ set src(value) { this.url = value; queueMicrotask(() => this.onerror()); } }));
  await assert.rejects(missing.load(), /Cannot load/);
  assert.equal(missing.state, 'error');
});

test('each genre selects its own villain and the final boss always uses the distinct boss atlas', () => {
  const expected = ['disco', 'synth', 'edm', 'greek-pop'];
  for (let index = 0; index < ARENAS.length; index++) {
    for (const kind of ['grunt', 'rusher', 'bruiser']) {
      assert.equal(villainSpriteId({ kind, genre: ARENAS[index].genre }), kind === 'grunt' ? expected[index] : `${expected[index]}-${kind}`);
    }
    assert.equal(villainSpriteId({ kind: 'boss', genre: ARENAS[index].genre }), 'velvet-king');
  }
  assert.throws(() => villainSpriteId({ kind: 'grunt', genre: 'UNKNOWN' }), /Unknown villain genre/);
  assert.throws(() => villainSpriteId({ kind: 'unknown', genre: 'DISCO' }), /Unknown villain role/);
  assert.throws(() => villainSpriteId({ kind: 'toString', genre: 'DISCO' }), /Unknown villain role/);
  assert.throws(() => selectVillainFrame({ kind: '__proto__' }), /Unknown villain role/);
  assert.ok(VILLAIN_ROLES.rusher.width < VILLAIN_ROLES.grunt.width);
  assert.ok(VILLAIN_ROLES.bruiser.width > VILLAIN_ROLES.grunt.width);
  assert.equal(new Set(Object.values(VILLAIN_ROLES).map((role) => role.label)).size, 4);
});

test('villain windup and contact frames match actual simulation impacts for every combat role', () => {
  for (const kind of Object.keys(ENEMIES)) {
    const game = createGame(), enemy = game.enemies[0];
    Object.assign(enemy, ENEMIES[kind], { kind, x: game.player.x + 50, y: game.player.y, cooldown: 0 });
    game.enemies = [enemy];
    step(game, {}, 1 / 60);
    const heavy = kind === 'bruiser' || kind === 'boss';
    assert.equal(selectVillainFrame(enemy), heavy ? 8 : 6);
    const hp = game.player.hp;
    enemy.windupLeft = 0.001;
    step(game, {}, 1 / 60);
    assert.equal(game.player.hp, hp - ENEMIES[kind].damage);
    assert.equal(selectVillainFrame(enemy), heavy ? 9 : 7);
    enemy.stun = 0.4;
    assert.equal(selectVillainFrame(enemy), 10);
    enemy.dead = true; enemy.deathTime = 0.2;
    assert.equal(selectVillainFrame(enemy), 11);
  }
});

test('villain walk frames follow ground phase while idle pacing distinguishes roles', () => {
  const frames = new Set();
  for (let i = 0; i < 4; i++) {
    const actor = { kind: 'grunt', moving: true, walkPhase: i * Math.PI / 2 + 0.01 };
    frames.add(selectVillainFrame(actor, 0));
    assert.equal(selectVillainFrame(actor, 0), selectVillainFrame(actor, 100));
  }
  assert.equal(frames.size, 4);
  assert.notEqual(selectVillainFrame({ kind: 'rusher' }, 0.4), selectVillainFrame({ kind: 'bruiser' }, 0.4));
  assert.equal(selectVillainFrame({ kind: 'grunt', moving: true, stun: 1 }), 10);
});

test('full-catalog validation checks compact dimensions for all thirteen villain images', async () => {
  let count = 0;
  const bank = new SpriteBank(() => ({
    naturalWidth: 1280, naturalHeight: 960,
    set src(value) { this.url = value; queueMicrotask(() => { count++; this.onload(); }); },
  }), VILLAIN_DATA);
  await bank.load();
  assert.equal(count, 13);
  assert.equal(bank.state, 'ready');
  assert.ok(bank.get('edm').url.endsWith('edm-sprites.png'));
});
