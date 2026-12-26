import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ASSISTS, ARENAS } from '../src/config.js';
import { ASSIST_DATA } from '../src/assist-data.js';
import { SPRITE_DATA } from '../src/sprite-data.js';
import { VILLAIN_DATA } from '../src/villain-data.js';
import { assistSprites, loadAssistSprites, releaseAssistSprites, villainIdsForGenre } from '../src/sprites.js';
import { decodeRgba } from './png.js';

const guestProject = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const guestHash = (bytes) => createHash('sha256').update(bytes).digest('hex');
const guestReadJson = (path) => JSON.parse(readFileSync(path, 'utf8'));

test('alliance identities use current names throughout shipped labels and runtime data', () => {
  assert.deepEqual(ASSISTS.map((ally) => ally.name),   ['Crystal Tears', 'Abusive', 'Steel Revenants', 'Redline Riot', 'Ashen Requiem']);
  const shipped = ['index.html', 'src/config.js', 'src/assist-data.js'].map((path) => readFileSync(resolve(guestProject, path), 'utf8')).join('\n');
  assert.doesNotMatch(shipped, /metallica|iron maiden|judas priest|mot[öo]rhead|slayer/i);
  assert.doesNotMatch(shipped, /Iron Bastion|ally-bastion/);
});

test('Abusive has a guitar contact bank and redacted photographic references, with no retired atlas mapping', () => {
  const data = ASSIST_DATA['ally-abusive'];
  assert.equal(data.frames[6].name, 'guitar-windup');
  assert.equal(data.frames[9].name, 'guitar-strike-contact');
  assert.equal(ASSIST_DATA['ally-bastion'], undefined);
  const manifest = guestReadJson(resolve(guestProject, 'generated-assets.json'));
  const asset = manifest.assets.find(entry => entry.id === 'ally-abusive-sprites');
  assert.equal(asset.embedded_path, 'public/assets/generated/ally-abusive-sprites.webp');
  assert.ok(!manifest.assets.some(entry => entry.id === 'ally-bastion-sprites'));
  for (const filename of [asset.provenance,
    'public/assets/generated/concepts/abusive-concept.provenance.json',
    'public/assets/generated/sources/abusive-atlas-source.provenance.json']) {
    const receipt = guestReadJson(resolve(guestProject, filename));
    assert.ok(receipt.requestId);
    assert.ok(receipt.input.image_urls.length > 0);
    assert.ok(receipt.input.image_urls.every(reference => !/^https?:/.test(reference)));
  }
});

test('all five original guests have complete true-alpha custom atlases, real provenance and stable pivots', () => {
  assert.deepEqual(Object.keys(ASSIST_DATA).sort(), ASSISTS.map((ally) => `ally-${ally.id}`).sort());
  const manifest = guestReadJson(resolve(guestProject, 'generated-assets.json'));
  assert.equal(manifest.assets.filter((asset) => asset.family === 'ally').length, 5);
  const catalog = manifest.assets.filter((asset) => asset.sprite);
  assert.ok(catalog.reduce((sum, asset) => sum + readFileSync(resolve(guestProject, asset.path)).length, 0) <= 24 * 1024 * 1024);
  assert.ok(catalog.reduce((sum, asset) => sum + asset.source_size.width * asset.source_size.height * 4, 0) <= 160 * 1024 * 1024);
  let bytes = 0;
  for (const [id, data] of Object.entries(ASSIST_DATA)) {
    const asset = manifest.assets.find((entry) => entry.id === `${id}-sprites`);
    const { url, ...layout } = data;
    assert.equal(url, `./${asset.path}`);
    assert.deepEqual(asset.sprite, layout);
    assert.deepEqual(data.pivot, [128, 240]);
    assert.equal(data.cell, 256);
    assert.equal(data.frames.length, 16);
    const path = resolve(guestProject, asset.path);
    const png = decodeRgba(path);
    assert.equal(png.width, 1024);
    assert.equal(png.height, 1024);
    const hashes = new Set();
    for (let frame = 0; frame < 16; frame++) {
      const ox = frame % 4 * 256, oy = Math.floor(frame / 4) * 256;
      let left = 256, top = 256, right = 0, bottom = 0, occupied = 0;
      const digest = createHash('sha256');
      for (let y = 0; y < 256; y++) {
        const row = ((oy + y) * png.width + ox) * 4;
        digest.update(png.pixels.subarray(row, row + 1024));
        for (let x = 0; x < 256; x++) {
          const pixel = row + x * 4, alpha = png.pixels[pixel + 3];
          if (x === 0 || y === 0 || x === 255 || y === 255) assert.equal(alpha, 0);
          if (alpha > 32) {
            left = Math.min(left, x); top = Math.min(top, y); right = Math.max(right, x + 1); bottom = Math.max(bottom, y + 1);
            occupied++;
          }
          if (alpha > 64) assert.ok(!(png.pixels[pixel] > 170 && png.pixels[pixel + 2] > 170 && png.pixels[pixel + 1] < 80), `${id}/${frame}: magenta spill`);
        }
      }
      hashes.add(digest.digest('hex'));
      assert.ok(occupied > 400);
      assert.deepEqual([left, top, right, bottom], data.frames[frame].contentBox);
      assert.ok(Math.abs(bottom - 240) <= 3);
      assert.ok(Math.min(left, top, 256 - right, 256 - bottom) >= 6);
    }
    assert.ok(hashes.size >= 11, `${id}: intentional reused poses must not replace the authored clip set.`);
    const provenance = guestReadJson(resolve(guestProject, asset.provenance));
    assert.ok(provenance.requestId && provenance.provider === 'fal');
    assert.equal(provenance.sha256, guestHash(png.file));
    assert.equal(provenance.sourceSha256, guestHash(readFileSync(resolve(dirname(path), provenance.sourceFile))));
    for (const extra of provenance.additionalSources) {
      assert.equal(extra.sha256, guestHash(readFileSync(resolve(dirname(path), 'sources', extra.file))));
      assert.ok(extra.provenance.requestId);
    }
    bytes += png.file.length;
  }
  assert.ok(bytes <= 6 * 1024 * 1024);
});

test('guests plus a ready final arena fit 64 MiB, and dropping guests before arena overlap preserves the same budget', () => {
  const size = (data) => data.cell * data.cell * data.columns * data.rows * 4;
  const heroes = Object.values(SPRITE_DATA).reduce((sum, data) => sum + size(data), 0);
  const guests = Object.values(ASSIST_DATA).reduce((sum, data) => sum + size(data), 0);
  assert.equal(guests, 20 * 1024 * 1024);
  for (const current of ARENAS) for (let area = 0; area < 3; area++) {
    const rivals = villainIdsForGenre(current.genre, area).reduce((sum, id) => sum + size(VILLAIN_DATA[id]), 0);
    assert.ok(heroes + rivals + guests <= 64 * 1024 * 1024);
    for (const next of ARENAS) for (let nextArea = 0; nextArea < 3; nextArea++) {
      const pair = new Set([...villainIdsForGenre(current.genre, area), ...villainIdsForGenre(next.genre, nextArea)]);
      assert.ok([...pair].reduce((sum, id) => sum + size(VILLAIN_DATA[id]), heroes) <= 64 * 1024 * 1024);
    }
  }
});

test('guest art releases before venue swaps and cancelled loads cannot refill a replacement bank', async () => {
  const originalImage = globalThis.Image;
  const pending = [];
  class GuestImage {
    naturalWidth = 1024;
    naturalHeight = 1024;
    set src(value) { this.url = value; if (value) pending.push(this); }
    get src() { return this.url; }
  }
  globalThis.Image = GuestImage;
  try {
    releaseAssistSprites();
    const first = loadAssistSprites();
    const cancelled = assert.rejects(first, /cancelled/);
    const obsolete = [...pending];
    releaseAssistSprites();
    await cancelled;
    assert.ok(obsolete.every((image) => image.src === '' && image.onload === null));
    assert.equal(assistSprites.state, 'idle');
    const next = loadAssistSprites();
    for (const image of pending.slice(5)) image.onload();
    await next;
    assert.equal(assistSprites.images.size, 5);
    const loaded = [...assistSprites.images.values()];
    releaseAssistSprites();
    assert.ok(loaded.every((image) => image.src === ''));
    assert.equal(assistSprites.images.size, 0);
  } finally {
    releaseAssistSprites();
    if (originalImage === undefined) delete globalThis.Image;
    else globalThis.Image = originalImage;
  }
});

test('campaign guest selection retains only one atlas, reuses readiness and recovers after failure/cancellation', async () => {
  const originalImage = globalThis.Image;
  const pending = [];
  globalThis.Image = class {
    naturalWidth = 1024;
    naturalHeight = 1024;
    set src(value) { this.url = value; if (value) pending.push(this); }
    get src() { return this.url; }
  };
  try {
    releaseAssistSprites();
    assert.throws(() => loadAssistSprites('unknown'), /Unknown guest/);
    for (const id of Object.keys(ASSIST_DATA)) {
      const previous = [...assistSprites.images.values()];
      const loaded = loadAssistSprites(id);
      assert.equal(assistSprites.images.size, 0);
      assert.ok(previous.every(image => image.src === ''));
      pending.at(-1).onload();
      await loaded;
      assert.deepEqual([...assistSprites.images.keys()], [id]);
      const count = pending.length;
      await loadAssistSprites(id);
      assert.equal(pending.length, count);
    }
    const failure = loadAssistSprites(    'ally-crystal-tears');
    pending.at(-1).onerror();
    await assert.rejects(failure, /Cannot load generated artwork/);
    const retry = loadAssistSprites(    'ally-crystal-tears');
    pending.at(-1).onload(); await retry;
    assert.deepEqual([...assistSprites.images.keys()], [    'ally-crystal-tears']);
    const obsolete = loadAssistSprites('ally-abusive');
    const cancelled = assert.rejects(obsolete, /cancelled/);
    const oldImage = pending.at(-1);
    const replacement = loadAssistSprites('ally-requiem');
    pending.at(-1).onload(); await replacement; await cancelled;
    assert.equal(oldImage.onload, null); assert.equal(oldImage.src, '');
    assert.deepEqual([...assistSprites.images.keys()], ['ally-requiem']);
  } finally {
    releaseAssistSprites();
    if (originalImage === undefined) delete globalThis.Image; else globalThis.Image = originalImage;
  }
});
