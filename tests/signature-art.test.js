import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { SIGNATURE_ART_DATA } from '../src/signature-art-data.js';
import { signatureSpriteFrame } from '../src/signature-art.js';
import { SIGNATURES, signatureAction, SIGNATURE_DRINK_SECONDS } from '../src/signatures.js';
import { createGame } from '../src/simulation.js';
import { signatureSprites, heroSprites, SpriteBank, drawHeroSprite } from '../src/sprites.js';
import { decodeRgba } from './png.js';
import { BACKGROUND_ART_BYTES } from '../src/background-art.js';
import { SPRITE_DATA } from '../src/sprite-data.js';
import { DRINK_DATA } from '../src/drink-data.js';
import { VILLAIN_DATA } from '../src/villain-data.js';
import { ASSIST_DATA } from '../src/assist-data.js';
import { ARENAS } from '../src/config.js';
import { villainIdsForGenre } from '../src/sprites.js';
import { STAGE_ART_BYTES } from '../src/stage-art.js';
import { FrameClock } from '../src/frame-clock.js';
const hash = (value) => createHash('sha256').update(value).digest('hex');
const pixels = (data) => (data.cellWidth ?? data.cell) * data.columns * data.cell * data.rows * 4;

test('frame-clock resets exclude paused work and never backdate through stale RAF timestamps', () => {
  const clock = new FrameClock(0);
  clock.reset(150);
  assert.equal(clock.sample(140), 0);
  assert.equal(clock.previous, 150);
  assert.equal(clock.sample(150), 0);
  assert.ok(Math.abs(clock.sample(150 + 1000 / 60) - 1 / 60) < 1e-10);
  assert.equal(clock.sample(2000), 0.1);
  assert.throws(() => clock.reset(NaN), /finite/);
  assert.throws(() => clock.sample(Infinity), /finite/);
  assert.equal(clock.previous, 2000);
});

test('all four signature banks have real alpha, complete distinct whole poses, registered baselines and provenance', () => {
  assert.deepEqual(Object.keys(SIGNATURE_ART_DATA), Object.keys(SIGNATURES));
  const manifest = JSON.parse(readFileSync(new URL('../generated-assets.json', import.meta.url)));
  for (const [hero, data] of Object.entries(SIGNATURE_ART_DATA)) {
    assert.equal(data.cellWidth, 320); assert.equal(data.cell, 224);
    assert.equal(data.columns, 2); assert.equal(data.rows, hero === 'plaid' ? 3 : 2);
    assert.deepEqual(data.pivot, [160, 212]);
    assert.ok(Math.abs(data.standingHeight * data.drawScale - 220) < 1e-8);
    const png = decodeRgba(new URL(`../${data.url}`, import.meta.url));
    assert.equal(png.width, 640); assert.equal(png.height, data.rows * 224);
    const receipt = JSON.parse(readFileSync(new URL(`../${data.url.replace('.png', '.provenance.json')}`, import.meta.url)));
    assert.equal(receipt.sha256, hash(png.file));
    assert.equal(receipt.pixelSha256, hash(png.pixels));
    assert.ok(receipt.requestId);
    assert.equal(receipt.processing.standingReference, hero === 'plaid' ? 1 : 3);
    const source = readFileSync(new URL(`../public/assets/generated/signatures/${receipt.sourceFile}`, import.meta.url));
    assert.equal(receipt.sourceSha256, hash(source));
    assert.equal(receipt.additionalSources.length, hero === 'plaid' ? 1 : 0);
    for (const extra of receipt.additionalSources) {
      assert.equal(extra.frame, 3);
      assert.ok(extra.generation.requestId);
      const bytes = readFileSync(new URL(`../public/assets/generated/signatures/${extra.file}`, import.meta.url));
      assert.equal(hash(bytes), extra.sha256);
    }
    const entry = manifest.assets.find(asset => asset.id === `signature-${hero}`);
    assert.equal(entry.sha256, hash(png.file));
    const webp = readFileSync(new URL(`../${entry.embedded_path}`, import.meta.url));
    assert.equal(webp.toString('ascii', 0, 4), 'RIFF'); assert.equal(webp.toString('ascii', 8, 12), 'WEBP');
    assert.equal(receipt.embeddedSha256, hash(webp));
    const hashes = new Set();
    for (const frame of data.frames) {
      const [left, top, right, bottom] = frame.contentBox;
      assert.ok(left >= 2 && top >= 2 && right <= 318 && bottom <= 214);
      assert.ok(bottom >= 210, `${hero}/${frame.index}: baseline`);
      const raw = Buffer.alloc(320 * 224 * 4);
      let occupied = 0;
      for (let y = 0; y < 224; y++) for (let x = 0; x < 320; x++) {
        const offset = ((Math.floor(frame.index / 2) * 224 + y) * png.width + frame.index % 2 * 320 + x) * 4;
        png.pixels.copy(raw, (y * 320 + x) * 4, offset, offset + 4);
        const alpha = png.pixels[offset + 3];
        if (alpha > 32) occupied++;
        if (x < 2 || y < 2 || x > 317 || y > 221) assert.equal(alpha, 0, `${hero}/${frame.index}: edge`);
      }
      assert.ok(occupied > 3500);
      const labels = new Uint32Array(320 * 224), queue = new Uint32Array(320 * 224);
      let component = 0, largest = 0, largestSize = 0;
      for (let start = 0; start < labels.length; start++) {
        if (labels[start] || raw[start * 4 + 3] <= 32) continue;
        let read = 0, write = 1; queue[0] = start; labels[start] = ++component;
        while (read < write) {
          const pixel = queue[read++], x = pixel % 320, y = Math.floor(pixel / 320);
          for (const next of [x ? pixel - 1 : -1, x < 319 ? pixel + 1 : -1,
            y ? pixel - 320 : -1, y < 223 ? pixel + 320 : -1]) {
            if (next >= 0 && !labels[next] && raw[next * 4 + 3] > 32) { labels[next] = component; queue[write++] = next; }
          }
        }
        if (write > largestSize) { largest = component; largestSize = write; }
      }
      assert.ok(largestSize >= occupied * 0.8, `${hero}/${frame.index}: detached main silhouette`);
      let feet = 0, connectedFeet = 0;
      for (let pixel = 200 * 320; pixel < labels.length; pixel++) if (raw[pixel * 4 + 3] > 32) {
        feet++; if (labels[pixel] === largest) connectedFeet++;
      }
      assert.ok(feet > 0 && connectedFeet >= feet * 0.99, `${hero}/${frame.index}: boots detached from body`);
      assert.ok(!hashes.has(hash(raw)), `${hero}: duplicate signature poses`);
      hashes.add(hash(raw));
    }
  }
});

test('signature pose frames track exact authored contacts including Overdrive, retsina and return to neutral', () => {
  for (const hero of Object.keys(SIGNATURES)) for (const speed of [1, 0.6]) {
    const actor = createGame(hero).player, action = signatureAction(actor, speed);
    action.elapsed = SIGNATURE_DRINK_SECONDS - 1e-5;
    assert.equal(signatureSpriteFrame(action), null);
    for (const [index, contact] of action.contacts.entries()) {
      action.elapsed = contact.at - 1e-5;
      assert.equal(signatureSpriteFrame(action), hero === 'plaid' ? index * 2 : 0);
      action.elapsed = contact.at;
      assert.equal(signatureSpriteFrame(action), hero === 'plaid' ? index * 2 + 1 : 1);
    }
    const last = action.contacts.at(-1).at;
    action.elapsed = last + (action.duration - last) * 0.8;
    assert.equal(signatureSpriteFrame(action), hero === 'plaid' ? null : 3);
    action.elapsed = last + (action.duration - last) * 0.95;
    assert.equal(signatureSpriteFrame(action), null);
  }
});

test('actual hero draw uses dedicated rectangular cells for each contact and both directions, without touching actors', () => {
  const savedState = signatureSprites.state, savedImages = new Map(signatureSprites.images);
  try {
    signatureSprites.state = 'ready';
    for (const hero of Object.keys(SIGNATURES)) {
      const image = { hero }; signatureSprites.images.set(hero, image);
      for (const facing of [-1, 1]) {
        const actor = createGame(hero).player; actor.facing = facing; actor.action = signatureAction(actor);
        for (const [index, contact] of actor.action.contacts.entries()) {
          actor.action.elapsed = contact.at;
          const before = structuredClone(actor), calls = [];
          const ctx = { globalAlpha: 1, save() {}, restore() {}, translate() {},
            scale: (...args) => calls.push(['scale', ...args]), drawImage: (...args) => calls.push(['image', ...args]) };
          const frame = hero === 'plaid' ? index * 2 + 1 : 1;
          assert.equal(drawHeroSprite(ctx, actor, 0), frame);
          const draw = calls.find(call => call[0] === 'image');
          assert.deepEqual(draw.slice(1, 6), [image, frame % 2 * 320, Math.floor(frame / 2) * 224, 320, 224]);
          assert.ok(Math.sign(calls.find(call => call[0] === 'scale')[1]) === facing);
          assert.deepEqual(actor, before);
        }
      }
    }
  } finally { signatureSprites.state = savedState; signatureSprites.images.clear(); for (const [id, value] of savedImages) signatureSprites.images.set(id, value); }
});

test('hurt/death/dodge priority cannot draw a signature even when a stale action object is present', () => {
  const previous = heroSprites.state, images = new Map(heroSprites.images);
  try {
    heroSprites.state = 'ready';heroSprites.images.set('denim', {});
    for (const overrides of [{ stun: 1 }, { hp: 0 }, { dodge: 1 }, { landing: 1 }]) {
      const actor = createGame('denim').player;actor.action = signatureAction(actor);actor.action.elapsed = 0.74;
      Object.assign(actor, overrides);
      const ctx = { globalAlpha: 1, save() {}, restore() {}, translate() {}, scale() {}, drawImage() {} };
      assert.doesNotThrow(() => drawHeroSprite(ctx, actor, 0));
    }
  } finally { heroSprites.state = previous;heroSprites.images.clear();for (const [id, value] of images) heroSprites.images.set(id,value); }
});

test('signature bank cancellation and bad dimensions use existing explicit SpriteBank errors', async () => {
  let image;
  const bank = new SpriteBank(() => { image = { src: '' }; return image; }, { denim: SIGNATURE_ART_DATA.denim });
  const controller = new AbortController(), load = bank.load(controller.signal);
  controller.abort(new Error('deliberate cancellation'));
  await assert.rejects(load, /deliberate cancellation/);
  assert.equal(image.src, '');
  const bad = new SpriteBank(() => { image = { naturalWidth: 448, naturalHeight: 448, src: '' };return image; },
    { denim: SIGNATURE_ART_DATA.denim });
  const invalid = bad.load();image.onload();
  await assert.rejects(invalid, /Invalid sprite atlas dimensions/);
});

test('all signature art fits existing live64MiB gate and is released before arbitrary rival overlap', () => {
  const heroes = [...Object.values(SPRITE_DATA), ...Object.values(DRINK_DATA)].reduce((sum, data) => sum + pixels(data), 0);
  const signatures = Object.values(SIGNATURE_ART_DATA).reduce((sum, data) => sum + pixels(data), 0);
  for (const arena of ARENAS) for (const area of [0, 1, 2]) {
    const rivals = villainIdsForGenre(arena.genre, area).reduce((sum, id) => sum + pixels(VILLAIN_DATA[id]), 0);
    for (const guest of Object.values(ASSIST_DATA)) assert.ok(heroes + rivals + signatures +
      BACKGROUND_ART_BYTES + pixels(guest) + (area === 1 ? STAGE_ART_BYTES : 0) <= 64 * 1024 * 1024);
  }
  const main = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');
  const load = main.slice(main.indexOf('async function loadArenaRivals'), main.indexOf('function renderIntro'));
  assert.ok(load.indexOf('releaseSignatureSprites()') < load.indexOf('await villainSprites.load'));
  assert.ok(load.indexOf('await loadSignatureSprites()') > load.indexOf('await villainSprites.load'));
});

test('offline variants retain original source hashes and explicit exact-pixel optimization receipt', () => {
  const root = new URL('../', import.meta.url), manifest = JSON.parse(readFileSync(new URL('generated-assets.json', root)));
  const entry = manifest.assets.find(asset => asset.path === 'public/assets/generated/intro/intro-01-silence-v1.png');
  const receipt = JSON.parse(readFileSync(new URL(entry.embedded_provenance, root)));
  assert.equal(hash(readFileSync(new URL(entry.path, root))), receipt.sourceSha256);
  assert.equal(hash(readFileSync(new URL(entry.embedded_path, root))), receipt.sha256);
  assert.match(receipt.method, /Pixel-preserving lossless/);
  const build = readFileSync(new URL('tools/build.js', root), 'utf8');
  assert.match(build, /asset\.embedded_path \|\| asset\.path/);
  assert.match(build, /'image\/webp'/);
});
