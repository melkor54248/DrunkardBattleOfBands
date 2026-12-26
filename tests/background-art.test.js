import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { BACKGROUND_ART_DATA } from '../src/background-art-data.js';
import { BackgroundArt, BACKGROUND_ART_BYTES } from '../src/background-art.js';
import { ARENAS } from '../src/config.js';
import { Renderer } from '../src/renderer.js';
import { SPRITE_DATA } from '../src/sprite-data.js';
import { DRINK_DATA } from '../src/drink-data.js';
import { ASSIST_DATA } from '../src/assist-data.js';
import { VILLAIN_DATA } from '../src/villain-data.js';
import { villainIdsForGenre } from '../src/sprites.js';
import { STAGE_ART_BYTES } from '../src/stage-art.js';

function backgroundFixture() {
  const images = [];
  const art = new BackgroundArt(() => {
    let src = '';
    const image = { naturalWidth: 1480, naturalHeight: 720,
      get src() { return src; }, set src(value) { src = value; },
      ready() { this.onload?.(); }, fail() { this.onerror?.(); } };
    images.push(image);
    return image;
  });
  return { art, images };
}
const hash = (buffer) => createHash('sha256').update(buffer).digest('hex');

test('all twelve rooms have distinct JPEG artwork, exact sizes, provenance and bounded encoding quality', () => {
  const manifest = JSON.parse(readFileSync(new URL('../generated-assets.json', import.meta.url)));
  assert.equal(Object.keys(BACKGROUND_ART_DATA).length, 12);
  const hashes = new Set();
  let encoded = 0;
  for (const [key, data] of Object.entries(BACKGROUND_ART_DATA)) {
    const [arena, area] = key.split(':').map(Number);
    assert.equal(data.name.toUpperCase(), ARENAS[arena].areas[area].name);
    assert.equal(data.width, 1480); assert.equal(data.height, 720);
    const bytes = readFileSync(new URL(`../${data.url}`, import.meta.url));
    assert.equal(bytes.readUInt16BE(0), 0xffd8);
    assert.equal(bytes.readUInt16BE(bytes.length - 2), 0xffd9);
    let dimensions = null, offset = 2;
    while (offset < bytes.length && !dimensions) {
      if (bytes[offset] !== 0xff) break;
      const marker = bytes[offset + 1], length = bytes.readUInt16BE(offset + 2);
      if ([0xc0, 0xc1, 0xc2].includes(marker)) dimensions = [bytes.readUInt16BE(offset + 7), bytes.readUInt16BE(offset + 5)];
      offset += 2 + length;
    }
    assert.deepEqual(dimensions, [1480, 720]);
    const digest = hash(bytes);
    assert.ok(!hashes.has(digest), `Duplicate background: ${key}`); hashes.add(digest);
    const provenance = JSON.parse(readFileSync(new URL(`../${data.url.replace('.jpg', '.provenance.json')}`, import.meta.url)));
    const source = readFileSync(new URL(`../public/assets/generated/backgrounds/${provenance.sourceFile}`, import.meta.url));
    assert.ok(provenance.requestId);
    assert.equal(hash(source), provenance.sourceSha256);
    assert.equal(digest, provenance.sha256);
    assert.ok(provenance.jpeg.psnrDb >= 36);
    assert.equal(provenance.jpeg.quality, 78);
    for (const part of ['architecture', 'floor']) {
      const [left, top, right, bottom] = provenance.composition[`${part}Source`];
      const [, , width, height] = provenance.composition[`${part}Target`];
      assert.ok(Math.abs(width / (right - left) - height / (bottom - top)) < 1e-8, `${key}/${part}: stretched art`);
      assert.ok(left >= 0 && top >= 0 && right <= 1376 && bottom <= 768 + 1e-8);
    }
    const entry = manifest.assets.find(asset => `./${asset.path}` === data.url);
    assert.equal(entry.sha256, digest);
    assert.equal(entry.integration.physics_role, 'decorative');
    assert.equal(entry.background_policy, 'opaque');
    encoded += bytes.length;
  }
  assert.ok(encoded <= 2.1 * 1024 * 1024, `Encoded backgrounds exceed budget: ${encoded}`);
});

test('background loader activates only complete current room and deduplicates same pending/ready loads', async () => {
  const { art, images } = backgroundFixture();
  const load = art.load(0, 0);
  assert.equal(art.state, 'loading'); assert.equal(art.image, null);
  assert.throws(() => art.get(0, 0), /not ready/);
  assert.equal(art.load(0, 0), load);
  images[0].ready(); await load;
  assert.equal(art.get(0, 0), images[0]);
  await art.load(0, 0); assert.equal(images.length, 1);
  assert.throws(() => art.get(0, 1), /not ready/);
});

test('room/venue swaps release old image before allocation and reject stale loads without activation', async () => {
  const { art, images } = backgroundFixture();
  const first = art.load(0, 0);
  const stale = images[0].onload;
  const rejection = assert.rejects(first, /cancelled/);
  const second = art.load(3, 2);
  assert.equal(images[0].src, ''); stale();
  assert.equal(art.image, null);
  images[1].ready(); await second; await rejection;
  assert.equal(art.key, '3:2');
  const third = art.load(0, 0);
  assert.equal(images[1].src, '');
  images[2].ready(); await third;
  assert.equal(art.key, '0:0');
});

test('missing/bad images fail explicitly and retry succeeds; invalid room never discards a ready bank', async () => {
  const { art, images } = backgroundFixture();
  const first = art.load(0, 0); images[0].fail();
  await assert.rejects(first, /Cannot load illustrated background/);
  assert.equal(art.state, 'error'); assert.equal(images[0].src, '');
  const bad = art.load(0, 0); images[1].naturalHeight = 721; images[1].ready();
  await assert.rejects(bad, /Invalid background dimensions/);
  const retry = art.load(0, 0); images[2].ready(); await retry;
  await assert.rejects(art.load(0, 9), /Unknown background room/);
  assert.equal(art.get(0, 0), images[2]);
});

test('menu cancellation releases pending/ready bytes and late callbacks cannot revive them', async () => {
  const { art, images } = backgroundFixture();
  const pending = art.load(0, 1), late = images[0].onload;
  art.release();
  await assert.rejects(pending, /cancelled/); late();
  assert.equal(art.state, 'idle'); assert.equal(art.image, null); assert.equal(images[0].src, '');
  const load = art.load(0, 1); images[1].ready(); await load;
  art.release();
  assert.equal(images[1].src, ''); assert.equal(art.key, null);
});

test('current-room backgrounds and stage/guest images fit unchanged64MiB, released before any rival overlap', () => {
  const bytes = (data) => data.cell * data.columns * data.cell * data.rows * 4;
  const heroes = Object.values(SPRITE_DATA).reduce((sum, data) => sum + bytes(data), 0) +
    Object.values(DRINK_DATA).reduce((sum, data) => sum + bytes(data), 0);
  let worst = 0;
  const casts = [];
  for (const arena of ARENAS) for (let area = 0; area < 3; area++) {
    const cast = villainIdsForGenre(arena.genre, area).reduce((sum, id) => sum + bytes(VILLAIN_DATA[id]), 0);
    casts.push(cast);
    for (const guest of Object.values(ASSIST_DATA)) worst = Math.max(worst,
      heroes + cast + bytes(guest) + (area === 1 ? STAGE_ART_BYTES : 0) + BACKGROUND_ART_BYTES);
  }
  assert.ok(worst <= 64 * 1024 * 1024, `Ready set: ${worst}`);
  for (const old of casts) for (const next of casts) assert.ok(heroes + old + next <= 64 * 1024 * 1024);
  const main = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');
  const load = main.slice(main.indexOf('async function loadArenaRivals'), main.indexOf('function renderIntro'));
  assert.ok(load.indexOf('backgroundArt.release()') < load.indexOf('await villainSprites.load'));
  assert.ok(load.indexOf('renderer.backdrops.clear()') < load.indexOf('await villainSprites.load'));
  assert.ok(load.indexOf('await backgroundArt.load') > load.indexOf('await villainSprites.load'));
});

test('renderer uses room art instead of procedural cache, keeps camera bounds and Reduced Motion frozen', () => {
  const calls = [], image = {};
  const ctx = new Proxy({ drawImage: (...args) => calls.push(args),
    createLinearGradient: () => ({ addColorStop() {} }), createRadialGradient: () => ({ addColorStop() {} }) }, {
    get: (target, name) => target[name] || (() => {}),
  });
  const colors = Object.fromEntries(['ink', 'paper', 'warning', 'link', 'accent', 'success'].map(key => [key, '#444']));
  const renderer = { ctx, colors, camera: 1000, backdrops: new Map(),
    backgroundArt: { get(arena, area) { assert.equal(arena, 0); assert.equal(area, 0); return image; } },
    makeBackdrop() { throw Error('Generated room should not rebuild procedural backdrop'); } };
  Renderer.prototype.background.call(renderer, 0, 0, true, 0);
  assert.deepEqual(calls[0], [image, -200, 0]);
  assert.equal(renderer.backdrops.size, 0);
  renderer.camera = -50;
  calls.length = 0;
  Renderer.prototype.background.call(renderer, 100, 0, true, 0);
  assert.deepEqual(calls[0], [image, -0, 0]);
});

test('Reduced Motion produces identical background drawing at different active times, while normal effects animate', () => {
  const trace = (time, reducedMotion) => {
    const calls = [];
    const gradient = () => ({ addColorStop: (...args) => calls.push(['stop', ...args]) });
    const ctx = new Proxy({ createLinearGradient: gradient, createRadialGradient: gradient }, {
      get: (target, name) => target[name] || ((...args) => calls.push([name, ...args])),
      set: (target, name, value) => { calls.push(['set', name, typeof value === 'object' ? 'gradient' : value]); return true; },
    });
    const image = 'background';
    const renderer = { ctx, camera: 80, colors: { warning: '#aaa', link: '#888', paper: '#eee' },
      backgroundArt: { get() { return image; } }, backdrops: new Map() };
    Renderer.prototype.background.call(renderer, time, 0, reducedMotion, 0);
    return calls;
  };
  assert.deepEqual(trace(0, true), trace(120, true));
  assert.notDeepEqual(trace(0, false), trace(120, false));
});

test('synchronous image setup errors reject and leave a retryable explicit error state', async () => {
  const image = { set src(value) { if (value) throw new TypeError('image setup denied'); } };
  const art = new BackgroundArt(() => image);
  await assert.rejects(art.load(0, 0), /image setup denied/);
  assert.equal(art.state, 'error');
  assert.equal(art.pending, null);
});
