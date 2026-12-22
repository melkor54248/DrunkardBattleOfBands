import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { HEROES, ARENAS, ENEMIES } from '../src/config.js';
import { MOVES, previewActor } from '../src/animation.js';
import { SPRITE_DATA } from '../src/sprite-data.js';
import { VILLAIN_DATA } from '../src/villain-data.js';
import { SpriteBank, selectSpriteFrame, selectVillainFrame, villainSpriteId, VILLAIN_ROLES, VILLAIN_CAST } from '../src/sprites.js';
import { createGame, step } from '../src/simulation.js';
import { decodeRgba } from './png.js';
import { drawFighter } from '../src/renderer.js';
import { heroSprites, villainSprites } from '../src/sprites.js';

const spriteProject = resolve(dirname(fileURLToPath(import.meta.url)), '..');

test('all villain casts share the hero baseline scale and retain role sizes at the same belt depth', () => {
  const heroState = heroSprites.state, heroImages = heroSprites.images;
  const villainState = villainSprites.state, villainBank = villainSprites.current;
  const scales = [];
  const ctx = new Proxy({ globalAlpha: 1, scale: (x, y) => scales.push([x, y]),
    createLinearGradient: () => ({ addColorStop() {} }), createRadialGradient: () => ({ addColorStop() {} }) },
  { get: (target, key) => key in target ? target[key] : () => {} });
  const colors = new Proxy({}, { get: () => '#222222' });
  try {
    heroSprites.state = 'ready'; heroSprites.images = new Map(HEROES.map(hero => [hero.id, {}]));
    villainSprites.state = 'ready'; villainSprites.current = { get: () => ({}) };
    for (const y of [400, 515, 625]) {
      const depth = 0.93 + (y - 390) / 235 * 0.12;
      const game = createGame(); game.player.y = y;
      drawFighter(ctx, game.player, colors, 0, true);
      assert.ok(Math.abs(scales.at(-1)[1] - 1.04 * depth) < 1e-10);
      const heroBox = SPRITE_DATA.denim.frames[0].contentBox;
      const heroHeight = (heroBox[3] - heroBox[1]) * scales.at(-1)[1];
      for (const [genre, cast] of Object.entries(VILLAIN_CAST)) {
        for (const [kind, id] of Object.entries(cast)) {
          const actor = { ...game.enemies[0], ...ENEMIES[kind], kind, genre, y,
            hp: ENEMIES[kind].hp, maxHp: ENEMIES[kind].hp, facing: 1 };
          drawFighter(ctx, actor, colors, 0, false);
          const scale = scales.at(-1)[1], data = VILLAIN_DATA[id], box = data.frames[0].contentBox;
          assert.ok(Math.abs(scale - 1.04 * depth * actor.size * 320 / data.cell) < 1e-10);
          const ratio = (box[3] - box[1]) * scale / heroHeight;
          assert.ok(ratio >= actor.size * 0.94 && ratio <= actor.size * 1.02, `${id}: visual height mismatch`);
        }
      }
    }
  } finally {
    heroSprites.state = heroState; heroSprites.images = heroImages;
    villainSprites.state = villainState; villainSprites.current = villainBank;
  }
});

test('all generated hero and villain atlases have real alpha, complete frames, provenance and stable baselines', () => {
  assert.deepEqual(Object.keys(SPRITE_DATA).sort(), HEROES.map((hero) => hero.id).sort());
  assert.deepEqual(Object.keys(VILLAIN_DATA).sort(), Object.values(VILLAIN_CAST).flatMap(Object.values).sort());
  const manifest = JSON.parse(readFileSync(resolve(spriteProject, 'generated-assets.json'), 'utf8'));
  assert.equal(manifest.assets.filter((asset) => asset.sprite && asset.family !== 'ally').length, 32);
  let decodedBytes = 0, payloadBytes = 0;
  for (const [id, data] of Object.entries({ ...SPRITE_DATA, ...VILLAIN_DATA })) {
    const count = id in SPRITE_DATA ? 16 : 12;
    const accepted = manifest.assets.find((asset) => asset.id === `${id}-sprites`);
    const { url, ...layout } = data;
    assert.ok(accepted, `${id}: missing acceptance contract`);
    assert.equal(url, `./${accepted.path}`);
    assert.deepEqual(accepted.sprite, layout);
    assert.equal(data.frames.length, count);
    const compact = data.cell === 256;
    const pivot = compact ? [128, 240] : [160, 300];
    assert.deepEqual(data.pivot, pivot);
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
      assert.ok(Math.abs(bottom - pivot[1]) <= 3);
      assert.ok(Math.min(left, top, data.cell - right, data.cell - bottom) >= (compact ? 6 : 8));
    }
    assert.ok(hashes.size >= count - 2, `${id}: poses must not be repeated static images`);
  }
  assert.ok(decodedBytes <= 140 * 1024 * 1024, 'Hero/rival catalog budget is140MiB; live residency is tested per subarea.');
  assert.ok(payloadBytes <= 20 * 1024 * 1024, 'Hero/rival PNG download budget is20MiB.');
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
    set src(value) { this.url = value; if (value) queueMicrotask(() => this.onload?.()); }
  }
  const badSize = new SpriteBank(() => new BadImage());
  await assert.rejects(badSize.load(), /dimensions/);
  assert.equal(badSize.state, 'error');
  assert.throws(() => badSize.get('denim'), /not ready/);
  const missing = new SpriteBank(() => ({ set src(value) { this.url = value; if (value) queueMicrotask(() => this.onerror?.()); } }));
  await assert.rejects(missing.load(), /Cannot load/);
  assert.equal(missing.state, 'error');
});

test('each genre selects its own villain and the final boss always uses the distinct boss atlas', () => {
  const expected = ['disco', 'synth', 'edm', 'greek-pop'];
  for (let index = 0; index < ARENAS.length; index++) {
    for (const kind of ['grunt', 'rusher', 'bruiser']) {
      assert.equal(villainSpriteId({ kind, genre: ARENAS[index].genre }), kind === 'grunt' ? expected[index] : `${expected[index]}-${kind}`);
    }
    assert.equal(villainSpriteId({ kind: 'boss', genre: ARENAS[index].genre }), index === 3 ? 'velvet-king' : `${expected[index]}-boss`);
  }
  assert.throws(() => villainSpriteId({ kind: 'grunt', genre: 'UNKNOWN' }), /Unknown villain genre/);
  assert.throws(() => villainSpriteId({ kind: 'unknown', genre: 'DISCO' }), /Unknown villain role/);
  assert.throws(() => villainSpriteId({ kind: 'toString', genre: 'DISCO' }), /Unknown villain role/);
  assert.throws(() => selectVillainFrame({ kind: '__proto__' }), /Unknown villain role/);
  assert.ok(VILLAIN_ROLES.rusher.width < VILLAIN_ROLES.grunt.width);
  assert.ok(VILLAIN_ROLES.bruiser.width > VILLAIN_ROLES.grunt.width);
  assert.equal(new Set(Object.values(VILLAIN_ROLES).map((role) => role.label)).size, 7);
});

test('villain windup and contact frames match actual simulation impacts for every combat role', () => {
  for (const kind of Object.keys(ENEMIES)) {
    const game = createGame(), enemy = game.enemies[0];
    Object.assign(enemy, ENEMIES[kind], { kind, x: game.player.x + 50, y: game.player.y, cooldown: 0 });
    game.enemies = [enemy];
    step(game, {}, 1 / 60);
    const heavy = ['bruiser', 'miniboss', 'boss'].includes(kind);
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

test('full-catalog validation checks atlas dimensions for all28 villain images', async () => {
  let count = 0;
  const bank = new SpriteBank(() => ({
    naturalWidth: 1280, naturalHeight: 960,
    set src(value) {
      const data = Object.values(VILLAIN_DATA).find((entry) => entry.url === value);
      this.naturalWidth = data.cell * data.columns;
      this.naturalHeight = data.cell * data.rows;
      this.url = value; queueMicrotask(() => { count++; this.onload(); });
    },
  }), VILLAIN_DATA);
  await bank.load();
  assert.equal(count, 28);
  assert.equal(bank.state, 'ready');
  assert.ok(bank.get('edm').url.endsWith('edm-sprites.png'));
});
